"""Hodisalar: buyurtma va yetkazish."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.format import format_money
from app.models import Order
from app.modules.notifications.event_common import _MISSING, OutboxEnvelope, _link, _order, _role_of, _tg, _who
from app.modules.notifications.event_staff import staff_order_created
from app.modules.notifications.messages import DELIVERY_FAILED, READY_FOR_PICKUP, STATUS_TEXT, TEXTS
from app.modules.notifications.service import NotifyInput, Som, notify
from app.services import realtime as rt
from app.services.senders import escape_html

# ───── hodisalar ─────


async def _order_created(db: AsyncSession, e: OutboxEnvelope) -> None:
    x = await _order(db, e.payload["orderId"])
    o = x.o
    card = {
        "id": o.id,
        "number": o.number,
        "status": o.status,
        "grandTotal": o.grand_total,
        "customer": x.customer,
        "createdAt": o.created_at,
    }
    await rt.to_staff(rt.ORDER_CREATED, card)
    await staff_order_created(db, e, x)
    where = "🏬 Olib ketadi" if o.delivery_type == "PICKUP" else "🚚 Yetkazish"
    if o.request_text:
        text = escape_html(o.request_text[:500])
        await _tg(f"📝 <b>Yozma murojaat {o.number}</b>\n{_who(x.customer)}\n💬 {text}\n{where}\n{_link(o.id)}")
        return
    await _tg(
        f"🆕 <b>Yangi buyurtma {o.number}</b>\n{_who(x.customer)}\n{x.active_items} xil tovar, {format_money(o.grand_total)}\n"
        f"{where}\n{_link(o.id)}"
    )


async def _order_status_changed(db: AsyncSession, e: OutboxEnvelope) -> None:
    p = e.payload
    x = await _order(db, p["orderId"])
    o = x.o
    to, frm, comment = p.get("to"), p.get("from"), p.get("comment")
    data = {"orderId": o.id, "number": o.number, "from": frm, "to": to, "version": o.version}
    await rt.to_order_viewers(rt.ORDER_STATUS_CHANGED, data)
    await rt.to_user(o.customer_id, rt.ORDER_STATUS_CHANGED, data)
    await rt.to_order(o.id, rt.ORDER_STATUS_CHANGED, data)

    failed = frm == "OUT_FOR_DELIVERY" and to == "READY"
    if failed:
        await _tg(f"🚫 <b>Yetkazilmadi: {o.number}</b>\n{_who(x.customer)}\n💬 {escape_html(comment or '')}\n{_link(o.id)}")

    actor_id = p.get("actorId", _MISSING)
    actor_role = await _role_of(db, actor_id) if isinstance(actor_id, str) and actor_id else None

    # Mijozning o'z harakati — unga emas, xodimlarga xabar
    if actor_role == "CUSTOMER":
        if to == "CANCELLED":
            note = f"\n💬 {escape_html(comment)}" if comment else ""
            await _tg(f"❌ Mijoz buyurtmani bekor qildi: <b>{o.number}</b>\n{_who(x.customer)}{note}\n{_link(o.id)}")
        return

    # COMPLETED haqida mijozga to'lov xabari boradi
    if to == "COMPLETED":
        return

    if failed:
        template = DELIVERY_FAILED
    elif to == "READY" and o.delivery_type == "PICKUP":
        template = READY_FOR_PICKUP
    else:
        template = STATUS_TEXT.get(to or "")
    if not template:
        return
    await notify(
        db,
        NotifyInput(
            event_id=e.id,
            user_id=o.customer_id,
            type="order.delivery_failed" if failed else f"order.{(to or '').lower()}",
            template=template,
            params={"number": o.number, "total": Som(o.grand_total), "comment": comment or ""},
            payload={"orderId": o.id},
        ),
    )


async def _order_terms_set(db: AsyncSession, e: OutboxEnvelope) -> None:
    """Yangi buyurtmaga shartlar saqlandi: ilovalar yangilanadi; oldindan to'lovda mijozga — qancha to'lash kerak"""
    x = await _order(db, e.payload["orderId"])
    o = x.o
    data = {"orderId": o.id, "number": o.number, "version": o.version}
    await rt.to_staff(rt.ORDER_TERMS_SET, data)
    await rt.to_user(o.customer_id, rt.ORDER_TERMS_SET, data)
    await rt.to_order(o.id, rt.ORDER_TERMS_SET, data)
    amount = o.grand_total if o.payment_terms == "PREPAID" else o.advance_amount if o.payment_terms == "ADVANCE" else 0
    if amount <= 0:
        return
    await notify(
        db,
        NotifyInput(
            event_id=e.id,
            user_id=o.customer_id,
            type="order.terms_set",
            template=TEXTS["termsSet"],
            params={"number": o.number, "amount": Som(amount)},
            payload={"orderId": o.id},
        ),
    )


async def _order_items_set(db: AsyncSession, e: OutboxEnvelope) -> None:
    """Murojaatga tovarlar qo'shildi: ilovalar yangilanadi; birinchi marta — mijozga xabar"""
    x = await _order(db, e.payload["orderId"])
    o = x.o
    data = {"orderId": o.id, "number": o.number, "version": o.version}
    await rt.to_staff(rt.ORDER_TERMS_SET, data)
    await rt.to_user(o.customer_id, rt.ORDER_TERMS_SET, data)
    await rt.to_order(o.id, rt.ORDER_TERMS_SET, data)
    if not e.payload.get("first"):
        return
    await notify(
        db,
        NotifyInput(
            event_id=e.id,
            user_id=o.customer_id,
            type="order.request_accepted",
            template=TEXTS["requestAccepted"],
            params={"number": o.number, "total": Som(o.grand_total)},
            payload={"orderId": o.id},
        ),
    )


async def _delivery_assigned(db: AsyncSession, e: OutboxEnvelope) -> None:
    p = e.payload
    o = await db.get(Order, p["orderId"])
    if not o:
        return
    driver_id, previous = p.get("driverId"), p.get("previousDriverId")
    data = {"orderId": o.id, "driverId": driver_id}
    await rt.to_staff(rt.DELIVERY_ASSIGNED, data)
    if previous:
        await rt.to_user(previous, rt.DELIVERY_ASSIGNED, data)
    if not driver_id:
        return
    await rt.to_user(driver_id, rt.DELIVERY_ASSIGNED, data)
    snap = o.address_snapshot
    address = (snap.get("addressText") if isinstance(snap, dict) else None) or ""
    await notify(
        db,
        NotifyInput(
            # Bir buyurtma bir haydovchiga qayta biriktirilsa ham har safar xabar (hodisa id'si bo'yicha)
            event_id=e.id,
            user_id=driver_id,
            type="delivery.assigned",
            template=TEXTS["deliveryAssigned"],
            params={"number": o.number, "address": address},
            payload={"orderId": o.id},
        ),
    )
