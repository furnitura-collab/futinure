"""Mijoz buyurtmalari: yaratish (idempotent)."""

import logging
from collections.abc import Awaitable, Callable
from decimal import Decimal
from typing import Any

from sqlalchemy import null, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import AuthUser
from app.core.errors import AppError
from app.core.serialize import row
from app.db import transaction
from app.domain.dates import business_date, to_date
from app.domain.pickup_slots import pickup_slots, slot_open
from app.models import Address, CartItem, Order, OrderItem, OrderStatusHistory, User, Warehouse
from app.modules.cart.service import blocking_issues, view
from app.modules.orders.schemas import MAX_DELIVERY_DAYS_AHEAD, CreateOrderInput
from app.modules.orders.service_detail import detail
from app.modules.orders.terms import valid_delivery_date
from app.services.audit import audit
from app.services.outbox import add_event

log = logging.getLogger("OrdersService")


# ───────────── Yaratish ─────────────


async def create(db: AsyncSession, customer: AuthUser, body: CreateOrderInput, key: str) -> tuple[dict[str, Any], bool]:
    """
    Savatdan buyurtma. Idempotent: bir xil kalit bilan qayta so'rov — o'sha buyurtma qaytadi.
    Qaytaradi: (buyurtma, replayed) — replayed=True bo'lsa yangi buyurtma yaratilmadi.
    """
    return await idempotent(db, customer, key, lambda: _from_cart(db, customer, body, key))


async def idempotent(
    db: AsyncSession, customer: AuthUser, key: str, build: Callable[[], Awaitable[str | None]]
) -> tuple[dict[str, Any], bool]:
    """build() tranzaksiya ichida buyurtma yaratadi (id) yoki shu kalitli buyurtma allaqachon bo'lsa None qaytaradi"""
    existing = await _find_by_key(db, customer.id, key)
    if existing:
        return existing, True
    try:
        async with transaction(db):
            order_id = await build()
    except IntegrityError:
        # Ikki parallel so'rov bir xil kalit bilan: ikkinchisi unique cheklovga uriladi
        order = await _find_by_key(db, customer.id, key)
        if order:
            return order, True
        raise
    if order_id is None:
        order = await _find_by_key(db, customer.id, key)
        assert order is not None
        return order, True
    log.info("Yangi buyurtma %s", order_id)
    return await detail(db, customer.id, order_id), False


async def begin(db: AsyncSession, customer: AuthUser, key: str) -> bool:
    """Bir xil kalitli parallel so'rovlar navbatga turadi. True — shu kalitli buyurtma allaqachon bor"""
    await db.execute(text("SELECT pg_advisory_xact_lock(hashtextextended(:k, 0))"), {"k": f"{customer.id}:{key}"})
    if await db.scalar(select(Order.id).where(Order.customer_id == customer.id, Order.idempotency_key == key)):
        return True
    full_name = (await db.execute(select(User.full_name).where(User.id == customer.id))).scalar_one()
    if not full_name:
        raise AppError("PROFILE_INCOMPLETE", "Buyurtmadan oldin ismingizni kiriting", 422)
    return False


async def _from_cart(db: AsyncSession, customer: AuthUser, body: CreateOrderInput, key: str) -> str | None:
    if await begin(db, customer, key):
        return None
    # Savat qatorlarini qulflaymiz: boshqa kalit bilan parallel buyurtma shu savatni ikkinchi marta ololmaydi
    await db.execute(text("SELECT 1 FROM cart_items WHERE user_id = CAST(:id AS uuid) FOR UPDATE"), {"id": customer.id})
    cart = await view(db, customer.id)
    if cart.count == 0:
        raise AppError("CART_EMPTY", "Savat bo'sh", 409)
    if cart.has_blocking_issues:
        raise AppError(
            "CART_HAS_ISSUES",
            "Savatdagi ba'zi tovarlarni tuzating",
            409,
            {
                "lines": [
                    {"variantId": ln.variant_id, "sku": ln.sku, "issues": ln.issues} for ln in cart.lines if blocking_issues(ln)
                ]
            },
        )

    order = await new_order(
        db,
        customer,
        body,
        key,
        customer_comment=body.comment,
        items_total=cart.items_total,
        grand_total=cart.items_total,
        total_weight_kg=Decimal(repr(cart.total_weight_kg)),
        total_volume_m3=Decimal(repr(cart.total_volume_m3)),
    )
    for ln in cart.lines:
        db.add(
            OrderItem(
                order_id=order.id,
                variant_id=ln.variant_id,
                sku=ln.sku,
                name_uz=ln.name_uz,
                name_ru=ln.name_ru,
                unit=ln.unit,
                attributes=ln.attributes if ln.attributes is not None else {},
                requested_qty=Decimal(ln.qty),
                qty=Decimal(ln.qty),
                unit_price=ln.unit_price,
                line_total=ln.line_total,
            )
        )
        await db.flush()
    await db.execute(CartItem.__table__.delete().where(CartItem.user_id == customer.id))
    after = {"number": order.number, "total": cart.items_total}
    await audit(db, actor_id=customer.id, entity="order", entity_id=order.id, action="create", after=after)
    await add_event(db, "order.created", {"orderId": order.id})
    return order.id


async def new_order(db: AsyncSession, customer: AuthUser, body: Any, key: str, **fields: Any) -> Order:
    """Buyurtma yozuvi (raqam, manzil/ombor, to'lov tanlovi) va tarixning birinchi qatori"""
    delivery = await _resolve_delivery(db, customer.id, body)
    nextval = (await db.execute(text("SELECT nextval('order_number_seq')"))).scalar_one()
    order = Order(
        number=f"MO-{business_date()[:4]}-{nextval:06d}",
        customer_id=customer.id,
        status="NEW",
        delivery_type=body.delivery_type,
        # Olib ketishda to'lov usuli tanlanmaydi — mijoz joyida to'laydi, menejer olganini yozadi
        payment_choice=body.payment_choice if body.delivery_type == "DELIVERY" else None,
        **delivery,
        idempotency_key=key,
        **fields,
    )
    db.add(order)
    await db.flush()
    db.add(OrderStatusHistory(order_id=order.id, from_status=None, to_status="NEW", actor_id=customer.id))
    await db.flush()
    return order


async def _resolve_delivery(db: AsyncSession, customer_id: str, body: Any) -> dict[str, Any]:
    delivery_date = None
    if body.delivery_date:
        if not valid_delivery_date(body.delivery_date):
            raise AppError("INVALID_DELIVERY_DATE", f"Sana bugundan {MAX_DELIVERY_DAYS_AHEAD} kungacha bo'lishi kerak", 422)
        delivery_date = to_date(body.delivery_date)

    if body.delivery_type == "DELIVERY":
        address = await db.scalar(select(Address).where(Address.id == body.address_id, Address.user_id == customer_id))
        if not address:
            raise AppError.not_found("Manzil")
        snapshot = row(address, exclude=("id", "user_id", "created_at"))
        return {"address_snapshot": snapshot, "pickup_warehouse_id": None, "delivery_date": delivery_date}
    warehouse = (
        await db.execute(
            select(Warehouse.id, Warehouse.work_hours).where(Warehouse.id == body.warehouse_id, Warehouse.is_active.is_(True))
        )
    ).one_or_none()
    if not warehouse:
        raise AppError.not_found("Ombor")
    slot = body.delivery_slot
    if slot:
        check_pickup_slot(slot, body.delivery_date, warehouse.work_hours)
    return {
        "address_snapshot": null(),
        "pickup_warehouse_id": warehouse.id,
        "delivery_date": delivery_date,
        "delivery_slot": slot,
    }


def check_pickup_slot(slot: str, iso_date: str, work_hours: str | None) -> None:
    """Oyna ombor ish vaqtidan bo'lishi va (bugun bo'lsa) hali o'tmagan bo'lishi kerak"""
    slots = pickup_slots(work_hours)
    if slot not in slots:
        raise AppError("INVALID_PICKUP_SLOT", "Bu vaqt ombor ish vaqtiga to'g'ri kelmaydi", 422, {"slots": slots})
    if not slot_open(slot, iso_date):
        raise AppError("PICKUP_SLOT_PAST", "Bu vaqt o'tib ketgan — boshqa vaqtni tanlang", 422)


async def _find_by_key(db: AsyncSession, customer_id: str, key: str) -> dict[str, Any] | None:
    order_id = await db.scalar(select(Order.id).where(Order.customer_id == customer_id, Order.idempotency_key == key))
    return await detail(db, customer_id, order_id) if order_id else None
