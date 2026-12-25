"""Hodisalardan xodimlarga bildirishnoma: yangi buyurtma/murojaat, kutilayotgan to'lov, mijozdan chat xabari."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Order
from app.modules.notifications.event_common import OutboxEnvelope, _Order, _Payment
from app.modules.notifications.messages_staff import STAFF_TEXTS
from app.modules.notifications.service import Som
from app.modules.notifications.staff import StaffNotify, customer_label, notify_staff


async def staff_order_created(db: AsyncSession, e: OutboxEnvelope, x: _Order) -> None:
    o = x.o
    who = customer_label(x.customer)
    if o.request_text:
        n = StaffNotify(
            event_id=e.id,
            permission="orders.manage",
            type="staff.request_created",
            template=STAFF_TEXTS["request"],
            params={"number": o.number, "customer": who, "text": o.request_text[:120]},
            payload={"orderId": o.id},
        )
    else:
        n = StaffNotify(
            event_id=e.id,
            permission="orders.manage",
            type="staff.order_created",
            template=STAFF_TEXTS["order"],
            params={"number": o.number, "customer": who, "total": Som(o.grand_total)},
            payload={"orderId": o.id},
        )
    await notify_staff(db, n)


async def staff_payment_created(db: AsyncSession, e: OutboxEnvelope, x: _Payment) -> None:
    """Faqat tasdiq kutayotgan to'lov — menejer ko'rib chiqishi kerak"""
    p = x.p
    if p.status != "PENDING":
        return
    await notify_staff(
        db,
        StaffNotify(
            event_id=e.id,
            permission="payments.manage",
            type="staff.payment_created",
            template=STAFF_TEXTS["receipt" if p.receipt_upload_id else "collected"],
            params={
                "amount": Som(p.amount),
                "customer": customer_label(x.customer),
                "order": f" · {x.order['number']}" if x.order else "",
            },
            payload={"paymentId": p.id, "orderId": p.order_id},
        ),
    )


async def staff_chat_message(db: AsyncSession, e: OutboxEnvelope, order: Order, who: str, text: str | None) -> None:
    """Bir buyurtma chati — o'qilmagan bitta bildirishnoma (har xabarga yangisi emas)"""
    await notify_staff(
        db,
        StaffNotify(
            event_id=e.id,
            permission="orders.chat",
            type="staff.chat_message",
            template=STAFF_TEXTS["chat"],
            params={"number": order.number, "customer": who, "text": (text or "📎")[:120]},
            payload={"orderId": order.id},
            collapse_order_id=order.id,
        ),
    )
