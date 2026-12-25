"""Chekni keyin biriktirish: topshirishda olingan (cheksiz) o'tkazmaga mijoz chek yuklaydi, menejer ko'radi."""

from typing import Any

from tests.payments.helpers import Env, expect
from tests.support import Ctx, user_with_token


async def _collected(ctx: Ctx, env: Env, method: str) -> tuple[str, str]:
    """Topshirilgan buyurtma va menejer yozgan (chek yo'q) to'lov"""
    order_id = await env.order([(env.c.white.id, 12)], {"paymentTerms": "ON_DELIVERY"})
    await env.deliver(order_id)
    body = {"customerId": env.customer.user.id, "orderId": order_id, "amount": 4_620_000, "method": method}
    payment = expect(await ctx.http.post("/api/v1/admin/payments", headers=env.manager, json=body), 201).json()
    return order_id, payment["id"]


async def _attach(ctx: Ctx, env: Env, order_id: str, payment_id: str, upload_id: str, auth: Any = None):
    url = f"/api/v1/orders/{order_id}/payments/{payment_id}/receipt"
    return await ctx.http.post(url, headers=auth or env.customer.auth, json={"receiptUploadId": upload_id})


async def _customer_payment(ctx: Ctx, env: Env, order_id: str) -> dict[str, Any]:
    o = expect(await ctx.http.get(f"/api/v1/orders/{order_id}", headers=env.customer.auth), 200).json()
    return o["payments"][0]


async def test_attach_receipt_to_collected_payment(ctx: Ctx, env: Env):
    order_id, payment_id = await _collected(ctx, env, "CLICK")
    before = await _customer_payment(ctx, env, order_id)
    assert (before["status"], before["hasReceipt"], before["canAttachReceipt"]) == ("CONFIRMED", False, True)

    upload_id = await env.receipt()
    res = expect(await _attach(ctx, env, order_id, payment_id, upload_id), 200).json()
    assert res["receipt"]["id"] == upload_id
    assert res["status"] == "CONFIRMED" and res["amount"] == 4_620_000
    after = await _customer_payment(ctx, env, order_id)
    assert (after["hasReceipt"], after["canAttachReceipt"]) == (True, False)

    # Menejer: buyurtma sahifasida chek turi bilan, faylning o'zi ham ochiladi
    admin = expect(await ctx.http.get(f"/api/v1/admin/orders/{order_id}", headers=env.manager), 200).json()
    assert admin["payments"][0]["receipt"] == {"id": upload_id, "mimeType": "image/png"}
    expect(await ctx.http.get(f"/api/v1/payments/{payment_id}/receipt", headers=env.manager), 200)
    listed = expect(await ctx.http.get(f"/api/v1/admin/payments?orderId={order_id}", headers=env.manager), 200).json()
    assert listed["items"][0]["receipt"]["mimeType"] == "image/png"

    # Ikkinchi marta — 409
    again = expect(await _attach(ctx, env, order_id, payment_id, await env.receipt()), 409)
    assert again.json()["error"]["code"] == "RECEIPT_ALREADY_ATTACHED"


async def test_cash_payment_not_applicable(ctx: Ctx, env: Env):
    order_id, payment_id = await _collected(ctx, env, "CASH")
    assert (await _customer_payment(ctx, env, order_id))["canAttachReceipt"] is False
    res = expect(await _attach(ctx, env, order_id, payment_id, await env.receipt()), 409)
    assert res.json()["error"]["code"] == "RECEIPT_NOT_APPLICABLE"


async def test_foreign_order_payment_and_receipt(ctx: Ctx, env: Env):
    order_id, payment_id = await _collected(ctx, env, "CARD_TRANSFER")
    other = await user_with_token(ctx, "CUSTOMER")
    # Boshqa mijoz — to'lov topilmaydi
    expect(await _attach(ctx, env, order_id, payment_id, await env.receipt(other.auth), other.auth), 404)
    # Boshqa mijozning cheki — 404
    expect(await _attach(ctx, env, order_id, payment_id, await env.receipt(other.auth)), 404)
    # Ishlatilgan chek — 409
    used = await env.receipt()
    o2, p2 = await _collected(ctx, env, "CARD_TRANSFER")
    expect(await _attach(ctx, env, o2, p2, used), 200)
    res = expect(await _attach(ctx, env, order_id, payment_id, used), 409)
    assert res.json()["error"]["code"] == "RECEIPT_ALREADY_USED"
    # Xodim — 403
    expect(await _attach(ctx, env, order_id, payment_id, used, env.manager), 403)
