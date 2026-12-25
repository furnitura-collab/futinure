"""
Joyida sotuv: xodim mijoz nomidan olib ketish buyurtmasini yaratadi (idempotent, kalit — mijoz + Idempotency-Key).

    order, replayed = await create.place(db, body, key, actor)   # admin ko'rinishidagi buyurtma

Mijoz checkout'i bilan bir xil: narx — mijoz narx guruhi, to'sqinlik qiluvchi muammoli qatorlar rad etiladi.
Farqi: ism majburiy emas (xodim mijozni telefoni bilan taniydi), menejer — yaratgan xodim, savat tegilmaydi.
"""

from decimal import Decimal
from typing import Any

from sqlalchemy import select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import AuthUser
from app.core.errors import AppError
from app.db import transaction
from app.models import Order, OrderItem, OrderStatusHistory, User
from app.modules.cart.service import BLOCKING_ISSUES
from app.modules.catalog.pricing import PricedLines, price_lines
from app.modules.orders import admin
from app.modules.orders.schemas import CreateOrderInput
from app.modules.orders.service_create import new_order
from app.modules.pos.schemas import PosItem, PosOrderInput
from app.services.audit import audit
from app.services.outbox import add_event


async def quote(db: AsyncSession, customer_id: str | None, items: list[PosItem]) -> PricedLines:
    _no_duplicates(items)
    return await price_lines(db, customer_id, [(i.variant_id, i.qty) for i in items])


async def place(db: AsyncSession, body: PosOrderInput, key: str, actor: AuthUser) -> tuple[dict[str, Any], bool]:
    if existing := await _find(db, body.customer_id, key):
        return await admin.detail(db, existing, actor), True
    try:
        async with transaction(db):
            order_id = await _build(db, body, key, actor)
    except IntegrityError:
        # Bir xil kalitli parallel so'rov — ikkinchisi unique cheklovga uriladi
        if existing := await _find(db, body.customer_id, key):
            return await admin.detail(db, existing, actor), True
        raise
    if order_id is None:
        existing = await _find(db, body.customer_id, key)
        assert existing is not None
        return await admin.detail(db, existing, actor), True
    return await admin.detail(db, order_id, actor), False


async def _build(db: AsyncSession, body: PosOrderInput, key: str, actor: AuthUser) -> str | None:
    await db.execute(text("SELECT pg_advisory_xact_lock(hashtextextended(:k, 0))"), {"k": f"{body.customer_id}:{key}"})
    if await _find(db, body.customer_id, key):
        return None
    role = await db.scalar(select(User.role).where(User.id == body.customer_id, User.is_active.is_(True)))
    if role != "CUSTOMER":
        raise AppError.not_found("Mijoz")
    priced = await quote(db, body.customer_id, body.items)
    bad = [
        {"variantId": ln.variant_id, "sku": ln.sku, "issues": issues}
        for ln in priced.lines
        if (issues := [x for x in ln.issues if x["code"] in BLOCKING_ISSUES])
    ]
    if bad:
        raise AppError("INVALID_ITEMS", "Ba'zi tovarlarni qo'shib bo'lmaydi", 422, {"lines": bad})

    customer = AuthUser(body.customer_id, "CUSTOMER")
    destination = CreateOrderInput.model_validate({"deliveryType": "PICKUP", "warehouseId": body.warehouse_id})
    order = await new_order(
        db,
        customer,
        destination,
        key,
        customer_comment=body.comment or None,
        items_total=priced.items_total,
        grand_total=priced.items_total,
        total_weight_kg=Decimal(repr(priced.total_weight_kg)),
        total_volume_m3=Decimal(repr(priced.total_volume_m3)),
        manager_id=actor.id,
    )
    # Tarixda yaratuvchi — xodim (mijoz emas)
    await db.execute(
        update(OrderStatusHistory)
        .where(OrderStatusHistory.order_id == order.id)
        .values(actor_id=actor.id)
        .execution_options(synchronize_session=False)
    )
    add_items(db, order.id, priced)
    await db.flush()
    after = {"number": order.number, "total": priced.items_total, "via": "pos", "customerId": body.customer_id}
    await audit(db, actor_id=actor.id, entity="order", entity_id=order.id, action="create", after=after)
    await add_event(db, "order.created", {"orderId": order.id})
    return order.id


def add_items(db: AsyncSession, order_id: str, priced: PricedLines) -> None:
    for ln in priced.lines:
        db.add(
            OrderItem(
                order_id=order_id,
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


def _no_duplicates(items: list[PosItem]) -> None:
    ids = [i.variant_id for i in items]
    if len(set(ids)) != len(ids):
        raise AppError("DUPLICATE_ITEM", "Bir tovar ikki marta qo'shilgan", 422)


async def _find(db: AsyncSession, customer_id: str, key: str) -> str | None:
    return await db.scalar(select(Order.id).where(Order.customer_id == customer_id, Order.idempotency_key == key))
