"""Expo push yuboruvchi — httpx.MockTransport bilan (haqiqiy qurilmalarga hech narsa ketmaydi)"""

import json
import logging
from typing import Any

import httpx
import pytest

from app.services.senders import ExpoPush, PushMessage
from tests.support import Ctx, user_with_token


def msgs(n: int) -> list[PushMessage]:
    return [PushMessage(to=f"ExponentPushToken[t{i}]", title="Sarlavha", body="Matn", data={"orderId": "o1"}) for i in range(n)]


def ok(body: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [{"status": "ok", "id": f"id-{i}"} for i in range(len(body))]


async def test_chunks_of_100_and_payload_shape():
    calls: list[list[dict[str, Any]]] = []

    def handler(req: httpx.Request) -> httpx.Response:
        body = json.loads(req.content)
        calls.append(body)
        return httpx.Response(200, json={"data": ok(body)})

    invalid = await ExpoPush(httpx.MockTransport(handler)).send(msgs(150))
    assert invalid == []
    assert [len(c) for c in calls] == [100, 50]
    first = calls[0][0]
    assert first == {
        "to": "ExponentPushToken[t0]",
        "title": "Sarlavha",
        "body": "Matn",
        "data": {"orderId": "o1"},
        "sound": "default",
        "channelId": "default",
        "priority": "high",
    }


async def test_device_not_registered_returned_other_errors_logged(caplog: pytest.LogCaptureFixture):
    def handler(req: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "data": [
                    {"status": "error", "message": "gone", "details": {"error": "DeviceNotRegistered"}},
                    {"status": "error", "message": "too big", "details": {"error": "MessageTooBig"}},
                    {"status": "ok", "id": "x"},
                ]
            },
        )

    with caplog.at_level(logging.WARNING, logger="senders"):
        invalid = await ExpoPush(httpx.MockTransport(handler)).send(msgs(3))
    assert invalid == ["ExponentPushToken[t0]"]
    assert "MessageTooBig" in caplog.text


async def test_http_and_network_errors_do_not_raise(caplog: pytest.LogCaptureFixture):
    seen = 0

    def handler(req: httpx.Request) -> httpx.Response:
        nonlocal seen
        seen += 1
        if seen == 1:
            raise httpx.ConnectError("offline")
        return httpx.Response(503, text="unavailable")

    with caplog.at_level(logging.ERROR, logger="senders"):
        assert await ExpoPush(httpx.MockTransport(handler)).send(msgs(150)) == []
    assert seen == 2  # birinchi bo'lak xatosi ikkinchisini to'xtatmadi
    assert "503" in caplog.text


async def test_device_register_validates_expo_token(ctx: Ctx):
    u = await user_with_token(ctx, "CUSTOMER")
    bad = await ctx.http.post("/api/v1/me/devices", headers=u.auth, json={"token": "fcm-raw-token-123", "platform": "android"})
    assert bad.status_code == 422
    good = await ctx.http.post(
        "/api/v1/me/devices", headers=u.auth, json={"token": "ExponentPushToken[abcDEF123]", "platform": "android"}
    )
    assert good.status_code == 204
    gone = await ctx.http.delete("/api/v1/me/devices/ExponentPushToken%5BabcDEF123%5D", headers=u.auth)
    assert gone.status_code == 204
