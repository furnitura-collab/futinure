"""To'lovlar ro'yxati filtrlari: usul, qidiruv (buyurtma raqami, mijoz telefoni), sana oralig'i."""

from app.domain.dates import business_date
from tests.payments.helpers import Env, expect
from tests.support import Ctx

URL = "/api/v1/admin/payments"


async def _ids(env: Env, **query: str) -> set[str]:
    res = expect(await env.ctx.http.get(URL, headers=env.manager, params=query), 200)
    return {p["id"] for p in res.json()["items"]}


async def test_payment_list_filters(ctx: Ctx, env: Env):
    order_id = await env.order([(env.c.white.id, 2)], {"paymentTerms": "PREPAID"})
    card = expect(await env.report(order_id, 1000), 201).json()["id"]
    body = {"customerId": env.customer.user.id, "amount": 500, "method": "CASH"}
    cash = expect(await ctx.http.post(URL, headers=env.manager, json=body), 201).json()["id"]

    assert await _ids(env, method="CASH") == {cash}
    assert await _ids(env, method="CARD_TRANSFER") == {card}

    number = (await env.get_order(order_id)).number
    assert await _ids(env, q=number) == {card}
    phone_tail = env.customer.user.phone[-7:]
    assert await _ids(env, q=phone_tail) == {card, cash}
    assert await _ids(env, q="hech-kim-yoq") == set()

    today = business_date()
    assert await _ids(env, **{"from": today, "to": today}) == {card, cash}
    assert await _ids(env, **{"from": "2020-01-01", "to": "2020-01-31"}) == set()


async def test_payment_list_bad_filters_422(ctx: Ctx, env: Env):
    for query in ({"method": "BITCOIN"}, {"from": "31.12.2026"}, {"q": "a"}):
        expect(await ctx.http.get(URL, headers=env.manager, params=query), 422)
