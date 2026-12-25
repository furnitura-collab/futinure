"""Olib ketish vaqti: ombor ish vaqtidan soat oynalari, bugungi o'tgan oyna rad etiladi."""

import uuid
from datetime import UTC, datetime
from types import SimpleNamespace
from typing import Any

import pytest
from sqlalchemy import update

from app.domain.dates import add_days, business_date
from app.domain.pickup_slots import parse_work_hours, pickup_slots, slot_open
from app.models import Warehouse
from app.modules.orders import service_create
from tests.orders.helpers import create, fill_cart, get_ok
from tests.support import Ctx

# Toshkentda 12:30 (UTC+5)
NOON = datetime(2026, 12, 25, 7, 30, tzinfo=UTC)


def test_parse_work_hours_free_text_and_default():
    assert parse_work_hours("Du–Sha 08:00–18:00") == (480, 1080)
    assert parse_work_hours("9.30 - 17.00") == (570, 1020)
    assert parse_work_hours(None) == (540, 1080)
    assert parse_work_hours("har kuni") == (540, 1080)
    assert parse_work_hours("18:00-08:00") == (540, 1080)  # teskari — standart


def test_slots_two_hours_last_clipped():
    assert pickup_slots("08:00–18:00") == ["08:00-10:00", "10:00-12:00", "12:00-14:00", "14:00-16:00", "16:00-18:00"]
    assert pickup_slots(None) == ["09:00-11:00", "11:00-13:00", "13:00-15:00", "15:00-17:00", "17:00-18:00"]
    # 30 daqiqadan qisqa qoldiq qo'shilmaydi
    assert pickup_slots("09:00-11:20") == ["09:00-11:00"]


def test_slot_open_today_needs_an_hour_left():
    today = business_date(NOON)
    assert today == "2026-12-25"
    assert not slot_open("11:00-13:00", today, NOON)  # 30 daqiqa qoldi
    assert slot_open("13:00-15:00", today, NOON)
    assert slot_open("09:00-11:00", add_days(today, 1), NOON)
    assert not slot_open("13:00-15:00", add_days(today, -1), NOON)


def _body(pickup: dict[str, Any], **extra: Any) -> dict[str, Any]:
    return {**pickup, "deliveryDate": add_days(business_date(), 1), **extra}


async def test_create_with_slot_stored_and_returned(ctx: Ctx, c: SimpleNamespace, auth, pickup):
    await fill_cart(ctx, c, auth)
    res = await create(ctx, auth, _body(pickup, deliverySlot="11:00-13:00"))
    assert res.status_code == 201, res.text
    o = res.json()
    assert o["deliverySlot"] == "11:00-13:00"
    listed = await get_ok(ctx, auth, "/api/v1/orders")
    assert listed["items"][0]["deliverySlot"] == "11:00-13:00"


async def test_slot_must_fit_warehouse_hours(ctx: Ctx, c: SimpleNamespace, auth, pickup, warehouse_id):
    await ctx.db.execute(update(Warehouse).where(Warehouse.id == warehouse_id).values(work_hours="Du–Sha 08:00–18:00"))
    await ctx.db.commit()
    await fill_cart(ctx, c, auth)
    res = await create(ctx, auth, _body(pickup, deliverySlot="09:00-11:00"))
    assert res.status_code == 422, res.text
    err = res.json()["error"]
    assert err["code"] == "INVALID_PICKUP_SLOT"
    assert err["details"]["slots"][0] == "08:00-10:00"
    assert (await create(ctx, auth, _body(pickup, deliverySlot="08:00-10:00"))).status_code == 201


async def test_slot_format_and_date_required(ctx: Ctx, c: SimpleNamespace, auth, pickup):
    await fill_cart(ctx, c, auth)
    res = await create(ctx, auth, _body(pickup, deliverySlot="9-11"))
    assert res.status_code == 422, res.text
    res = await create(ctx, auth, {**pickup, "deliverySlot": "11:00-13:00"})
    assert res.status_code == 422, res.text
    assert "DATE_REQUIRED_FOR_SLOT" in res.text


async def test_today_past_slot_rejected(ctx: Ctx, c: SimpleNamespace, auth, pickup, monkeypatch: pytest.MonkeyPatch):
    at = datetime.now(UTC).replace(hour=7, minute=30)  # Toshkentda 12:30
    today = business_date(at)
    if today != business_date():
        pytest.skip("Toshkentda tun yarmidan o'tgan — soxta vaqt boshqa kunga tushadi")
    real = service_create.slot_open
    monkeypatch.setattr(service_create, "slot_open", lambda s, d: real(s, d, at))
    await fill_cart(ctx, c, auth)
    res = await create(ctx, auth, {**pickup, "deliveryDate": today, "deliverySlot": "09:00-11:00"})
    assert res.status_code == 422, res.text
    assert res.json()["error"]["code"] == "PICKUP_SLOT_PAST"


async def test_written_request_keeps_slot(ctx: Ctx, auth, pickup):
    headers = {**auth, "Idempotency-Key": str(uuid.uuid4())}
    body = _body(pickup, text="Oq LDSP 16 mm, 12 list", deliverySlot="15:00-17:00")
    res = await ctx.http.post("/api/v1/orders/requests", headers=headers, json=body)
    assert res.status_code == 201, res.text
    assert res.json()["deliverySlot"] == "15:00-17:00"
