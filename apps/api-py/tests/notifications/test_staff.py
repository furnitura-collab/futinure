"""Xodimlarga bildirishnoma (admin panel qo'ng'iroqchasi)"""

import uuid
from types import SimpleNamespace

from app.modules.notifications.event_common import OutboxEnvelope, _order
from app.modules.notifications.event_staff import staff_order_created
from app.services import realtime as RT
from tests.notifications.helpers import PNG, TERMS, drain, fields, go, next_event, notifications, place_order, token
from tests.support import assert_matches, user_with_token


async def test_new_order_to_managers_not_warehouse_once(s: SimpleNamespace):
    ctx = s.ctx
    admin = await user_with_token(ctx, "SUPER_ADMIN")
    warehouse = await user_with_token(ctx, "WAREHOUSE")
    o = await place_order(s)
    await drain()
    [n] = await notifications(s, s.manager_user.user.id)
    expected = {"type": "staff.order_created", "title": f"Yangi buyurtma {o['number']}", "payload": {"orderId": o["id"]}}
    assert_matches(fields(n), expected)
    assert n.body.endswith("4 620 000 so'm")
    assert len(await notifications(s, admin.user.id)) == 1
    assert await notifications(s, warehouse.user.id) == []
    # Xodimlarga push ketmaydi (faqat mijozga)
    assert all(m.to == "ExponentPushToken[mijoz]" for m in ctx.push.sent)

    # Takroriy qayta ishlash (at-least-once) — dublikat yo'q
    env = OutboxEnvelope(id=n.event_id, type="order.created", payload={"orderId": o["id"]}, created_at=n.created_at)
    await staff_order_created(ctx.db, env, await _order(ctx.db, o["id"]))
    assert len(await notifications(s, s.manager_user.user.id)) == 1


async def test_written_request_notification(s: SimpleNamespace):
    ctx = s.ctx
    res = await ctx.http.post(
        "/api/v1/orders/requests",
        headers={**s.customer.auth, "Idempotency-Key": str(uuid.uuid4())},
        json={"text": "MDF 18 mm oq, 10 list", "deliveryType": "PICKUP", "warehouseId": s.warehouse_id},
    )
    assert res.status_code == 201, res.text
    await drain()
    [n] = await notifications(s, s.manager_user.user.id)
    assert n.type == "staff.request_created"
    assert n.body.endswith("MDF 18 mm oq, 10 list")


async def test_pending_payment_receipt_to_managers(s: SimpleNamespace):
    ctx = s.ctx
    o = await place_order(s)
    assert (await go(s, o["id"], {"to": "PREPARING", "terms": TERMS})).status_code == 200
    up = await ctx.http.post("/api/v1/uploads/receipts", headers=s.customer.auth, files={"file": ("c.png", PNG, "image/png")})
    p = await ctx.http.post(
        f"/api/v1/orders/{o['id']}/payments",
        headers=s.customer.auth,
        json={"amount": 1_000_000, "method": "CARD_TRANSFER", "receiptUploadId": up.json()["id"]},
    )
    assert p.status_code == 201
    await drain()
    n = (await notifications(s, s.manager_user.user.id))[-1]
    assert_matches(
        fields(n),
        {
            "type": "staff.payment_created",
            "title": "Yangi chek: 1 000 000 so'm",
            "payload": {"paymentId": p.json()["id"], "orderId": o["id"]},
        },
    )
    assert n.body.endswith(f" · {o['number']}")


async def test_customer_chat_collapsed_and_read_with_chat(s: SimpleNamespace, connect):
    ctx = s.ctx
    o = await place_order(s)
    await drain()
    staff = await connect(token(s.manager))
    live = next_event(staff, RT.NOTIFICATION)
    for text in ("Salom", "Qachon tayyor?"):
        res = await ctx.http.post(f"/api/v1/orders/{o['id']}/messages", headers=s.customer.auth, json={"text": text})
        assert res.status_code == 201
        await drain()
    assert_matches(await live, {"type": "staff.chat_message", "payload": {"orderId": o["id"]}})
    chats = [n for n in await notifications(s, s.manager_user.user.id) if n.type == "staff.chat_message"]
    assert len(chats) == 1 and chats[0].body.endswith("Salom")

    # Xodim chatni o'qidi — bildirishnoma ham o'qilgan; keyingi xabar — yangi bildirishnoma
    assert (await ctx.http.post(f"/api/v1/orders/{o['id']}/messages/read", headers=s.manager)).status_code == 200
    await drain()
    res = await ctx.http.get("/api/v1/notifications", headers=s.manager)
    assert res.status_code == 200
    assert res.json()["unread"] == 1  # faqat "yangi buyurtma"
    await ctx.http.post(f"/api/v1/orders/{o['id']}/messages", headers=s.customer.auth, json={"text": "Yana savol"})
    await drain()
    assert (await ctx.http.get("/api/v1/notifications", headers=s.manager)).json()["unread"] == 2
