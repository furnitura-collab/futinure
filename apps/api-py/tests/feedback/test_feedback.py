"""Taklif va murojaatlar: mijoz yozadi va o'zinikini ko'radi, xodim filtrlaydi va javob beradi."""

from types import SimpleNamespace
from typing import Any

import httpx
from sqlalchemy import select

from app.models import Notification, OutboxEvent
from app.modules.notifications import dispatcher

URL = "/api/v1/feedback"
ADMIN = "/api/v1/admin/feedback"


def expect(res: httpx.Response, status: int) -> Any:
    assert res.status_code == status, res.text
    return res.json()


async def _send(s: SimpleNamespace, who: Any = None, **body: Any) -> dict[str, Any]:
    return expect(await s.ctx.http.post(URL, headers=(who or s.customer).auth, json=body), 201)


async def test_customer_creates_and_lists_own(s: SimpleNamespace):
    ctx = s.ctx
    a = await _send(s, type="SUGGESTION", text="  Yetkazishni kechqurun ham qiling  ")
    assert (a["type"], a["status"], a["reply"], a["order"]) == ("SUGGESTION", "NEW", None, None)
    assert a["text"] == "Yetkazishni kechqurun ham qiling"
    assert "repliedBy" not in a
    b = await _send(s, type="COMPLAINT", text="Plita singan keldi", orderId=s.order.id)
    assert b["order"] == {"id": s.order.id, "number": "M-FB-77"}
    await _send(s, s.other, type="QUESTION", text="Boshqa mijoz savoli")

    page = expect(await ctx.http.get(URL, headers=s.customer.auth), 200)
    assert [x["id"] for x in page["items"]] == [b["id"], a["id"]]
    assert page["total"] == 2
    page = expect(await ctx.http.get(URL, headers=s.customer.auth, params={"limit": 1, "page": 2}), 200)
    assert ([x["id"] for x in page["items"]], page["total"]) == ([a["id"]], 2)

    events = await ctx.all(select(OutboxEvent.type))
    assert events.count("feedback.created") == 3
    await dispatcher.drain()
    assert any("Plita singan keldi" in m for m in ctx.telegram.messages)


async def test_customer_validation(s: SimpleNamespace):
    http = s.ctx.http
    for body in (
        {"type": "PRAISE", "text": "Zo'r"},
        {"type": "QUESTION", "text": "  a "},
        {"type": "QUESTION", "text": "x" * 2001},
        {"type": "QUESTION", "text": "Savol", "orderId": "yoq"},
    ):
        expect(await http.post(URL, headers=s.customer.auth, json=body), 422)
    # Boshqa mijozning buyurtmasi — topilmaydi
    expect(await http.post(URL, headers=s.other.auth, json={"type": "QUESTION", "text": "Savol", "orderId": s.order.id}), 404)


async def test_admin_list_filters(s: SimpleNamespace):
    http = s.ctx.http
    a = await _send(s, type="SUGGESTION", text="Katalogga qidiruv qo'shing")
    b = await _send(s, type="COMPLAINT", text="Haydovchi kechikdi", orderId=s.order.id)
    c = await _send(s, s.other, type="QUESTION", text="Narx qancha?")
    expect(await http.patch(f"{ADMIN}/{c['id']}", headers=s.manager.auth, json={"status": "RESOLVED"}), 200)

    async def ids(**q: str) -> list[str]:
        page = expect(await http.get(ADMIN, headers=s.manager.auth, params=q), 200)
        return [x["id"] for x in page["items"]]

    assert await ids() == [c["id"], b["id"], a["id"]]
    assert await ids(type="COMPLAINT") == [b["id"]]
    assert await ids(status="NEW") == [b["id"], a["id"]]
    assert await ids(status="RESOLVED", type="QUESTION") == [c["id"]]
    assert await ids(q="qidiruv") == [a["id"]]
    assert await ids(q="M-FB-77") == [b["id"]]
    assert set(await ids(q=s.customer.user.phone[-7:])) == {a["id"], b["id"]}
    first = expect(await http.get(ADMIN, headers=s.manager.auth, params={"type": "COMPLAINT"}), 200)["items"][0]
    assert first["customer"]["id"] == s.customer.user.id
    assert first["order"]["number"] == "M-FB-77"
    for q in ({"status": "DONE"}, {"type": "X"}, {"q": "a"}):
        expect(await http.get(ADMIN, headers=s.manager.auth, params=q), 422)


async def test_reply_notifies_customer(s: SimpleNamespace):
    ctx = s.ctx
    f = await _send(s, type="QUESTION", text="Shanba kuni ishlaysizmi?")
    await dispatcher.drain()
    res = expect(await ctx.http.patch(f"{ADMIN}/{f['id']}", headers=s.manager.auth, json={"reply": "  Ha, 9 dan 15 gacha "}), 200)
    # Javob yozilgan yangi murojaat — ko'rib chiqilmoqda
    assert (res["status"], res["reply"], res["repliedBy"]) == ("IN_PROGRESS", "Ha, 9 dan 15 gacha", s.manager.user.id)
    assert res["repliedAt"]
    await dispatcher.drain()
    rows = await ctx.all(select(Notification).where(Notification.user_id == s.customer.user.id))
    assert [(n.type, n.body, n.payload["feedbackId"]) for n in rows] == [("feedback.replied", "Ha, 9 dan 15 gacha", f["id"])]
    assert len(ctx.push.sent) == 1

    # Faqat holat o'zgarsa — yangi bildirishnoma yo'q; mijoz javobni ro'yxatda ko'radi
    res = expect(await ctx.http.patch(f"{ADMIN}/{f['id']}", headers=s.manager.auth, json={"status": "RESOLVED"}), 200)
    assert (res["status"], res["reply"]) == ("RESOLVED", "Ha, 9 dan 15 gacha")
    await dispatcher.drain()
    assert await ctx.count(Notification, Notification.user_id == s.customer.user.id) == 1
    mine = expect(await ctx.http.get(URL, headers=s.customer.auth), 200)["items"][0]
    assert (mine["status"], mine["reply"]) == ("RESOLVED", "Ha, 9 dan 15 gacha")

    expect(await ctx.http.patch(f"{ADMIN}/{f['id']}", headers=s.manager.auth, json={"status": "BAD"}), 422)
    expect(await ctx.http.patch(f"{ADMIN}/01900000-0000-7000-8000-000000000000", headers=s.manager.auth, json={}), 404)


async def test_permissions(s: SimpleNamespace):
    http = s.ctx.http
    f = await _send(s, type="QUESTION", text="Savol bor")
    for who in (s.customer, s.warehouse):
        expect(await http.get(ADMIN, headers=who.auth), 403)
        expect(await http.patch(f"{ADMIN}/{f['id']}", headers=who.auth, json={"status": "RESOLVED"}), 403)
    # Xodim mijoz yo'lidan murojaat yubora olmaydi
    expect(await http.post(URL, headers=s.manager.auth, json={"type": "QUESTION", "text": "Savol"}), 403)
    expect(await http.get(URL), 401)
