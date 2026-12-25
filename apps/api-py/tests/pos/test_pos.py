"""Kassa (POS): katalog va narx mijoz narx guruhi bilan, joyida sotuv (xodim nomidan), murojaatga tovar."""

import uuid
from types import SimpleNamespace
from typing import Any

import pytest

from tests.orders.helpers import get_ok
from tests.support import Ctx, UserCtx, user_with_token

API = "/api/v1/admin/pos"


async def place(ctx: Ctx, auth: dict[str, str], body: dict[str, Any], key: str | None = None):
    headers = {**auth, "Idempotency-Key": key or str(uuid.uuid4())}
    return await ctx.http.post(f"{API}/orders", headers=headers, json=body)


async def test_catalog_and_quote_use_customer_price(ctx: Ctx, c: SimpleNamespace, customer: UserCtx):
    manager = (await user_with_token(ctx, "MANAGER")).auth
    cid = customer.user.id
    rows = await get_ok(ctx, manager, f"{API}/products?q=W980&customerId={cid}")
    assert [(r["sku"], r["unitPrice"], r["availableQty"]) for r in rows["items"]] == [("KR-W980-16", 380_000, "120")]
    retail = await get_ok(ctx, manager, f"{API}/products?q=W980")
    assert retail["items"][0]["unitPrice"] == 395_000
    # Kategoriya (avlodlari bilan); nofaol kategoriya tovari chiqmaydi
    plates = await get_ok(ctx, manager, f"{API}/products?categoryId={c.plitalar.id}")
    assert sorted(r["sku"] for r in plates["items"]) == ["KR-0190-16", "KR-W980-16"]
    assert "OLD-1" not in [r["sku"] for r in (await get_ok(ctx, manager, f"{API}/products?limit=60"))["items"]]

    items = [{"variantId": c.white.id, "qty": "12"}, {"variantId": c.black.id, "qty": "8"}]
    res = await ctx.http.post(f"{API}/quote", headers=manager, json={"customerId": cid, "items": items})
    assert res.status_code == 200, res.text
    q = res.json()
    assert [ln["unitPrice"] for ln in q["lines"]] == [380_000, 420_000]
    assert q["itemsTotal"] == 12 * 380_000 + 8 * 420_000
    assert q["lines"][1]["issues"] == [{"code": "EXCEEDS_AVAILABLE", "available": "6"}]
    # Mijozsiz — chakana (pog'ona: 10+ dona 385 000)
    res = await ctx.http.post(f"{API}/quote", headers=manager, json={"items": items[:1]})
    assert res.json()["lines"][0]["unitPrice"] == 385_000
    dup = {"items": [items[0], items[0]]}
    assert (await ctx.http.post(f"{API}/quote", headers=manager, json=dup)).json()["error"]["code"] == "DUPLICATE_ITEM"


async def test_customer_search(ctx: Ctx, c: SimpleNamespace, customer: UserCtx):
    manager = (await user_with_token(ctx, "MANAGER")).auth
    found = await get_ok(ctx, manager, f"{API}/customers?q={customer.user.phone[-7:]}")
    assert [(r["id"], r["priceGroup"]["name"]) for r in found] == [(customer.user.id, "Usta")]
    by_name = await get_ok(ctx, manager, f"{API}/customers?q=CUSTOMER")
    assert customer.user.id in [r["id"] for r in by_name]
    # Xodimlar mijoz sifatida chiqmaydi
    assert await get_ok(ctx, manager, f"{API}/customers?q=MANAGER") == []


async def test_walk_in_sale(ctx: Ctx, c: SimpleNamespace, customer: UserCtx, warehouse_id: str):
    staff = await user_with_token(ctx, "MANAGER")
    body = {
        "customerId": customer.user.id,
        "warehouseId": warehouse_id,
        "items": [{"variantId": c.white.id, "qty": "12"}, {"variantId": c.hinge_v.id, "qty": "4"}],
        "comment": "Joyida",
    }
    assert (await ctx.http.post(f"{API}/orders", headers=staff.auth, json=body)).status_code == 400
    key = str(uuid.uuid4())
    res = await place(ctx, staff.auth, body, key)
    assert res.status_code == 201, res.text
    o = res.json()
    assert (o["status"], o["deliveryType"], o["pickupWarehouse"]["id"]) == ("NEW", "PICKUP", warehouse_id)
    assert (o["itemsTotal"], o["grandTotal"], o["customerComment"]) == (12 * 380_000 + 4 * 14_000,) * 2 + ("Joyida",)
    assert o["manager"]["id"] == staff.user.id
    assert o["statusHistory"][0]["actor"]["id"] == staff.user.id
    assert o["paymentChoice"] is None and o["requestText"] is None
    # Takror — o'sha buyurtma
    again = await place(ctx, staff.auth, body, key)
    assert (again.status_code, again.json()["id"]) == (200, o["id"])
    # Mijoz o'z buyurtmalarida ko'radi
    mine = await get_ok(ctx, customer.auth, "/api/v1/orders")
    assert [x["id"] for x in mine["items"]] == [o["id"]]


async def test_walk_in_sale_validation(ctx: Ctx, c: SimpleNamespace, customer: UserCtx, warehouse_id: str):
    manager = await user_with_token(ctx, "MANAGER")
    base = {"customerId": customer.user.id, "warehouseId": warehouse_id}
    res = await place(ctx, manager.auth, {**base, "items": [{"variantId": str(uuid.uuid4()), "qty": "1"}]})
    assert (res.status_code, res.json()["error"]["code"]) == (422, "INVALID_ITEMS")
    res = await place(ctx, manager.auth, {**base, "items": [{"variantId": c.hinge_v.id, "qty": "3"}]})
    assert res.json()["error"]["details"]["lines"][0]["issues"][0]["code"] == "NOT_MULTIPLE_OF_STEP"
    one = [{"variantId": c.white.id, "qty": "1"}]
    res = await place(ctx, manager.auth, {**base, "customerId": manager.user.id, "items": one})
    assert res.status_code == 404
    res = await place(ctx, manager.auth, {**base, "warehouseId": str(uuid.uuid4()), "items": one})
    assert res.status_code == 404
    assert (await place(ctx, manager.auth, {**base, "items": []})).status_code == 422


@pytest.mark.parametrize("role", ["WAREHOUSE", "DRIVER", "CUSTOMER"])
async def test_pos_forbidden(ctx: Ctx, c: SimpleNamespace, customer: UserCtx, warehouse_id: str, role: str):
    auth = (await user_with_token(ctx, role)).auth
    items = [{"variantId": c.white.id, "qty": "1"}]
    assert (await ctx.http.get(f"{API}/products", headers=auth)).status_code == 403
    assert (await ctx.http.get(f"{API}/customers?q=ali", headers=auth)).status_code == 403
    assert (await ctx.http.post(f"{API}/quote", headers=auth, json={"items": items})).status_code == 403
    body = {"customerId": customer.user.id, "warehouseId": warehouse_id, "items": items}
    assert (await place(ctx, auth, body)).status_code == 403


async def test_request_items_from_pos(ctx: Ctx, c: SimpleNamespace, auth: dict[str, str], pickup: dict[str, Any]):
    """Murojaat rejimi: kassa narxni ko'rsatadi, saqlash — mavjud PUT /admin/orders/{id}/items (versiya bilan)"""
    manager = (await user_with_token(ctx, "MANAGER")).auth
    headers = {**auth, "Idempotency-Key": str(uuid.uuid4())}
    req = (await ctx.http.post("/api/v1/orders/requests", headers=headers, json={**pickup, "text": "Oq LDSP 2 list"})).json()
    order = await get_ok(ctx, manager, f"/api/v1/admin/orders/{req['id']}")
    items = [{"variantId": c.white.id, "qty": "2"}]
    quote = {"customerId": order["customer"]["id"], "items": items}
    q = (await ctx.http.post(f"{API}/quote", headers=manager, json=quote)).json()
    url = f"/api/v1/admin/orders/{req['id']}/items"
    res = await ctx.http.put(url, headers=manager, json={"items": items, "expectedVersion": order["version"]})
    assert res.status_code == 200, res.text
    assert res.json()["itemsTotal"] == q["itemsTotal"] == 2 * 380_000
    stale = await ctx.http.put(url, headers=manager, json={"items": items, "expectedVersion": order["version"]})
    assert stale.status_code == 409
