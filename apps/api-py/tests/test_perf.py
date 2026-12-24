"""Tezlik: keep-alive (Render uxlamasin), gzip siqish, hashli statik fayllar uzoq keshlanadi."""

from pathlib import Path

import httpx
import pytest

from app.config import get_settings
from app.main import create_app
from app.modules.health import keepalive
from tests.support import Ctx


@pytest.fixture
def prod(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "NODE_ENV", "production")
    monkeypatch.delenv("RENDER_EXTERNAL_URL", raising=False)


def test_keepalive_off_outside_production(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RENDER_EXTERNAL_URL", "https://x.onrender.com")
    assert keepalive.target_url() is None


def test_keepalive_uses_render_url(prod: None, monkeypatch: pytest.MonkeyPatch) -> None:
    assert keepalive.target_url() is None  # manzil yo'q — o'chiq
    monkeypatch.setenv("RENDER_EXTERNAL_URL", "https://x.onrender.com/")
    assert keepalive.target_url() == "https://x.onrender.com/api/v1/health"
    monkeypatch.setattr(get_settings(), "KEEPALIVE_URL", "https://api.example.uz")
    assert keepalive.target_url() == "https://api.example.uz/api/v1/health"
    monkeypatch.setattr(get_settings(), "KEEPALIVE_INTERVAL_S", 0)
    assert keepalive.target_url() is None


async def test_keepalive_ping_never_raises() -> None:
    def handler(req: httpx.Request) -> httpx.Response:
        if req.url.host == "down":
            raise httpx.ConnectError("down")
        return httpx.Response(200 if req.url.host == "ok" else 503)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        assert await keepalive.ping(client, "http://ok/api/v1/health") is True
        assert await keepalive.ping(client, "http://bad/api/v1/health") is False
        assert await keepalive.ping(client, "http://down/api/v1/health") is False


async def test_api_responses_gzipped(ctx: Ctx) -> None:
    res = await ctx.http.get("/api/v1/openapi.json", headers={"Accept-Encoding": "gzip"})
    assert res.status_code == 200
    assert res.headers["content-encoding"] == "gzip"
    assert res.json()["openapi"]


async def test_hashed_web_assets_immutable(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    files = {
        "admin/index.html": "<html></html>",
        "admin/assets/index-abc123.js": "x" * 2000,
        "admin/favicon.svg": "<svg/>",
        "app/index.html": "<html></html>",
        "app/_expo/static/js/web/entry-abc.js": "y" * 2000,
        "app/favicon.ico": "i",
    }
    for rel, body in files.items():
        (tmp_path / rel).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / rel).write_text(body)
    monkeypatch.setattr(get_settings(), "WEB_DIR", str(tmp_path))
    transport = httpx.ASGITransport(app=create_app())
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
        immutable = "public, max-age=31536000, immutable"
        js = await http.get("/admin/assets/index-abc123.js", headers={"Accept-Encoding": "gzip"})
        assert js.headers["cache-control"] == immutable
        assert js.headers["content-encoding"] == "gzip" and js.text == "x" * 2000
        assert (await http.get("/_expo/static/js/web/entry-abc.js")).headers["cache-control"] == immutable
        assert (await http.get("/admin/favicon.svg")).headers["cache-control"] == "public, max-age=3600"
        assert (await http.get("/favicon.ico")).headers["cache-control"] == "public, max-age=3600"
        page = await http.get("/admin/orders", headers={"Accept": "text/html"})
        assert page.headers["cache-control"] == "no-cache"
