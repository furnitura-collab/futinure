"""Topshirishda olingan pul usuli: yetkazishda haydovchi yozadi, olib ketishda — menejer yoki omborchi."""

import uuid
from types import SimpleNamespace

from sqlalchemy import select

from app.models import Order, Payment
from tests.deliveries.helpers import DELIVERY_DATE, DUE, assign, driver_api, go, order, ready
from tests.support import user_with_token


async def test_customer_choice_reaches_driver_and_driver_records_method(s: SimpleNamespace):
    ctx = s.ctx
    await ctx.http.put(f"/api/v1/cart/items/{s.c.white.id}", headers=s.customer.auth, json={"qty": 1})
    body = {"deliveryType": "DELIVERY", "addressId": s.address_id, "paymentChoice": "CARD"}
    res = await ctx.http.post("/api/v1/orders", headers={**s.customer.auth, "Idempotency-Key": str(uuid.uuid4())}, json=body)
    assert res.status_code == 201 and res.json()["paymentChoice"] == "CARD"

    id = await order(s)
    assert (await assign(s, id, {"driverId": s.driver.user.id, "scheduledDate": DELIVERY_DATE.isoformat()})).status_code == 200
    await ready(s, id)
    assert (await driver_api(s, f"{id}/start", {})).status_code == 200
    res = await driver_api(s, f"{id}/deliver", {"receiverName": "Aziz", "cashCollected": DUE, "collectedMethod": "CLICK"})
    assert res.status_code == 200, res.text
    # Naqd emas — haydovchida pul yo'q
    assert res.json()["cashCollected"] is None
    payment = await ctx.first(select(Payment).where(Payment.order_id == id))
    assert payment is not None and (payment.method, payment.status, payment.amount) == ("CLICK", "PENDING", DUE)


async def test_pickup_handover_records_payment(s: SimpleNamespace):
    ctx = s.ctx
    id = await order(s, delivery_type="PICKUP")
    await ready(s, id)
    total = (await ctx.get(Order, id)).grand_total

    # Ortiqcha summa — hech narsa o'zgarmaydi
    over = {"to": "DELIVERED", "receiverName": "Aziz", "payment": {"amount": total + 1, "method": "PAYME"}}
    res = await go(s, id, over)
    assert (res.status_code, res.json()["error"]["code"]) == (422, "AMOUNT_EXCEEDS_DUE")
    assert (await ctx.get(Order, id)).status == "READY"
    # To'lov faqat topshirishda
    res = await go(s, id, {"to": "CANCELLED", "comment": "test", "payment": {"amount": 1, "method": "CASH"}})
    assert res.status_code == 422

    res = await go(s, id, {"to": "DELIVERED", "receiverName": "Aziz", "payment": {"amount": total, "method": "PAYME"}})
    assert res.status_code == 200, res.text
    payment = await ctx.first(select(Payment).where(Payment.order_id == id))
    assert payment is not None and (payment.method, payment.status) == ("PAYME", "CONFIRMED")
    # Menejer o'zi qabul qildi — buyurtma to'liq to'langan, yakunlandi
    assert (await ctx.get(Order, id)).status == "COMPLETED"


async def test_warehouse_handover_payment_waits_for_manager(s: SimpleNamespace):
    ctx = s.ctx
    warehouse = (await user_with_token(ctx, "WAREHOUSE")).auth
    id = await order(s, delivery_type="PICKUP")
    await ready(s, id)
    body = {"to": "DELIVERED", "receiverName": "Aziz", "payment": {"amount": 100_000, "method": "CASH"}}
    res = await go(s, id, body, warehouse)
    assert res.status_code == 200, res.text
    payment = await ctx.first(select(Payment).where(Payment.order_id == id))
    assert payment is not None and (payment.status, payment.amount) == ("PENDING", 100_000)
    assert (await ctx.get(Order, id)).status == "DELIVERED"
