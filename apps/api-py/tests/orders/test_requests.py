"""Yozma murojaat: mijoz mahsulotni yozib yuboradi → sotuvchi tovar qo'shadi → buyurtmalarda ko'rinadi."""

import uuid
from types import SimpleNamespace
from typing import Any

from sqlalchemy import select

from app.models import Notification
from app.modules.notifications import dispatcher
from tests.orders.helpers import get_ok
from tests.support import Ctx, UserCtx, user_with_token

TEXT = "Oq LDSP 16 mm, 12 list, Kronospan bo'lsa yaxshi"


async def send(ctx: Ctx, auth: dict[str, str], body: dict[str, Any], key: str | None = None):
    headers = {**auth, "Idempotency-Key": key or str(uuid.uuid4())}
    return await ctx.http.post("/api/v1/orders/requests", headers=headers, json=body)


async def test_request_lifecycle(ctx: Ctx, c: SimpleNamespace, customer: UserCtx, auth: dict[str, str], pickup: dict[str, Any]):
    manager = (await user_with_token(ctx, "MANAGER")).auth
    key = str(uuid.uuid4())
    res = await send(ctx, auth, {**pickup, "text": TEXT, "paymentChoice": "CASH"}, key)
    assert res.status_code == 201, res.text
    req = res.json()
    # Olib ketishda to'lov usuli saqlanmaydi — mijoz joyida to'laydi
    assert (req["status"], req["requestText"], req["paymentChoice"], req["items"]) == ("NEW", TEXT, None, [])
    # Takroriy yuborish — o'sha murojaat
    again = await send(ctx, auth, {**pickup, "text": TEXT}, key)
    assert (again.status_code, again.json()["id"]) == (200, req["id"])

    requests = await get_ok(ctx, auth, "/api/v1/orders?kind=requests")
    assert [o["id"] for o in requests["items"]] == [req["id"]]
    assert (await get_ok(ctx, auth, "/api/v1/orders"))["items"] == []

    # Tovarsiz qabul qilib bo'lmaydi
    accept = {"to": "PREPARING", "terms": {"paymentTerms": "ON_DELIVERY", "allowedMethods": ["CASH"]}}
    res = await ctx.http.post(f"/api/v1/admin/orders/{req['id']}/transition", headers=manager, json=accept)
    assert (res.status_code, res.json()["error"]["code"]) == (409, "ORDER_EMPTY")

    # Mijoz o'zi tovar qo'sha olmaydi; sotuvchi qo'shadi — mijozning narx guruhi bilan
    items = {"items": [{"variantId": c.white.id, "qty": "12"}, {"variantId": c.hinge_v.id, "qty": "4"}]}
    url = f"/api/v1/admin/orders/{req['id']}/items"
    assert (await ctx.http.put(url, headers=auth, json=items)).status_code == 403
    res = await ctx.http.put(url, headers=manager, json=items)
    assert res.status_code == 200, res.text
    assert res.json()["itemsTotal"] == 12 * 380_000 + 4 * 14_000

    orders = await get_ok(ctx, auth, "/api/v1/orders")
    assert [(o["id"], o["itemsCount"]) for o in orders["items"]] == [(req["id"], 2)]
    assert (await get_ok(ctx, auth, "/api/v1/orders?kind=requests"))["items"] == []

    await dispatcher.drain()
    note = await ctx.first(select(Notification).where(Notification.user_id == customer.user.id))
    assert note is not None and note.type == "order.request_accepted"

    res = await ctx.http.post(f"/api/v1/admin/orders/{req['id']}/transition", headers=manager, json=accept)
    assert res.status_code == 200, res.text
    # Qabul qilingandan keyin tovarlar o'zgarmaydi
    res = await ctx.http.put(url, headers=manager, json=items)
    assert (res.status_code, res.json()["error"]["code"]) == (409, "ITEMS_ONLY_NEW")


async def test_request_validation(ctx: Ctx, c: SimpleNamespace, auth: dict[str, str], pickup: dict[str, Any]):
    manager = (await user_with_token(ctx, "MANAGER")).auth
    assert (await send(ctx, auth, {**pickup, "text": "ab"})).status_code == 422
    assert (await send(ctx, auth, {"deliveryType": "DELIVERY", "text": TEXT})).status_code == 422
    req = (await send(ctx, auth, {**pickup, "text": TEXT})).json()
    url = f"/api/v1/admin/orders/{req['id']}/items"
    dup = {"items": [{"variantId": c.white.id, "qty": "1"}, {"variantId": c.white.id, "qty": "2"}]}
    assert (await ctx.http.put(url, headers=manager, json=dup)).json()["error"]["code"] == "DUPLICATE_ITEM"
    res = await ctx.http.put(url, headers=manager, json={"items": [{"variantId": str(uuid.uuid4()), "qty": "1"}]})
    assert (res.status_code, res.json()["error"]["code"]) == (422, "INVALID_ITEMS")
