"""
Yozma murojaat: mijoz mahsulotni katalogdan tanlamay, nomini yozib yuboradi (chat buyurtma ichida).

    await requests.create(db, customer, body, key)        # NEW buyurtma, tovarsiz, request_text bilan
    await requests.set_items(db, order_id, body, actor)   # sotuvchi tovarlarni qo'shadi → oddiy buyurtma

Tovar qo'shilguncha (items_total = 0) mijoz uni "Murojaatlar"da ko'radi, keyin — buyurtmalarida.
"""

from decimal import Decimal
from typing import Any

from sqlalchemy import delete, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import AuthUser
from app.core.errors import AppError
from app.db import transaction
from app.models import Order, OrderItem
from app.modules.cart.service import BLOCKING_ISSUES
from app.modules.catalog.pricing import price_lines
from app.modules.orders.lock import conflict, lock_order
from app.modules.orders.schemas import CreateRequestInput, SetItemsInput
from app.modules.orders.service_create import begin, idempotent, new_order
from app.services.audit import audit
from app.services.outbox import add_event

# Sotuvchi tovar qo'shganda: omborda yetmasligi to'sqinlik qilmaydi (buyurtmaga keltiriladi)
_ITEM_BLOCKING = tuple(c for c in BLOCKING_ISSUES if c != "OUT_OF_STOCK")


async def create(db: AsyncSession, customer: AuthUser, body: CreateRequestInput, key: str) -> tuple[dict[str, Any], bool]:
    async def build() -> str | None:
        if await begin(db, customer, key):
            return None
        order = await new_order(db, customer, body, key, request_text=body.text)
        await audit(
            db, actor_id=customer.id, entity="order", entity_id=order.id, action="request", after={"number": order.number}
        )
        await add_event(db, "order.created", {"orderId": order.id})
        return order.id

    return await idempotent(db, customer, key, build)


async def set_items(db: AsyncSession, order_id: str, body: SetItemsInput, actor: AuthUser) -> None:
    """
    Murojaatga tovarlar (butun ro'yxat almashtiriladi). Narx — mijozning joriy narxi (narx guruhi bilan).
    Shartlar tozalanadi: summa o'zgardi, menejer ularni qayta belgilaydi.
    """
    variant_ids = [i.variant_id for i in body.items]
    if len(set(variant_ids)) != len(variant_ids):
        raise AppError("DUPLICATE_ITEM", "Bir tovar ikki marta qo'shilgan", 422)
    async with transaction(db):
        locked = await lock_order(db, order_id, body.expected_version)
        order = locked.order
        if order.request_text is None:
            raise AppError("NOT_A_REQUEST", "Tovarlar faqat yozma murojaatga qo'shiladi", 409)
        if order.status != "NEW":
            raise AppError(
                "ITEMS_ONLY_NEW", "Tovarlarni faqat yangi buyurtmada o'zgartirish mumkin", 409, {"status": order.status}
            )

        priced = await price_lines(db, order.customer_id, [(i.variant_id, i.qty) for i in body.items])
        bad = [
            {"variantId": ln.variant_id, "sku": ln.sku, "issues": issues}
            for ln in priced.lines
            if (issues := [x for x in ln.issues if x["code"] in _ITEM_BLOCKING])
        ]
        if bad:
            raise AppError("INVALID_ITEMS", "Ba'zi tovarlarni qo'shib bo'lmaydi", 422, {"lines": bad})

        await db.execute(delete(OrderItem).where(OrderItem.order_id == order.id))
        for ln in priced.lines:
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
        # Chegirma tozalanadi (shartlar bilan birga qayta belgilanadi)
        grand_total = priced.items_total + order.services_total + order.delivery_fee
        result = await db.execute(
            update(Order)
            .where(Order.id == order.id, Order.version == order.version)
            .values(
                items_total=priced.items_total,
                discount_total=0,
                grand_total=grand_total,
                total_weight_kg=Decimal(repr(priced.total_weight_kg)),
                total_volume_m3=Decimal(repr(priced.total_volume_m3)),
                payment_terms=None,
                advance_amount=0,
                allowed_methods=[],
                manager_id=order.manager_id or actor.id,
                version=Order.version + 1,
            )
            .execution_options(synchronize_session=False)
        )
        if result.rowcount == 0:  # type: ignore[attr-defined]
            raise conflict()
        after = {"items": len(priced.lines), "total": priced.items_total}
        await audit(db, actor_id=actor.id, entity="order", entity_id=order.id, action="items:set", after=after)
        await add_event(db, "order.items_set", {"orderId": order.id, "first": order.items_total == 0})
