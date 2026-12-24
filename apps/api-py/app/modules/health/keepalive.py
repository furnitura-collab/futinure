"""
Keep-alive: Render bepul tarifi 15 daqiqa kirish so'rovi bo'lmasa serverni uxlatadi (keyin birinchi so'rov ~1 daqiqa).
Server o'z public manziliga (Render beradi: RENDER_EXTERNAL_URL) har KEEPALIVE_INTERVAL_S da /health so'raydi —
so'rov Render proksisi orqali kiradi, server uyg'oq qoladi. /health bazaga va Redis'ga ham tegadi: Supabase
(7 kun faolsizlikda pauza) va Upstash ham faol qoladi. Zaxira: .github/workflows/keepalive.yml (uxlab qolsa uyg'otadi).
"""

import asyncio
import logging
import os

import httpx

from app.config import get_settings

log = logging.getLogger("app.keepalive")


def target_url() -> str | None:
    env = get_settings()
    base = env.KEEPALIVE_URL or os.environ.get("RENDER_EXTERNAL_URL")
    if env.NODE_ENV != "production" or not base or env.KEEPALIVE_INTERVAL_S <= 0:
        return None
    return base.rstrip("/") + "/api/v1/health"


async def ping(client: httpx.AsyncClient, url: str) -> bool:
    try:
        r = await client.get(url)
        if r.status_code != 200:
            log.warning("keep-alive: %s → %s", url, r.status_code)
        return r.status_code == 200
    except httpx.HTTPError as e:
        log.warning("keep-alive: %s → %s", url, e.__class__.__name__)
        return False


async def run_forever() -> None:
    url = target_url()
    if not url:
        return
    interval = get_settings().KEEPALIVE_INTERVAL_S
    log.info("keep-alive: har %s s — %s", interval, url)
    async with httpx.AsyncClient(timeout=30, headers={"User-Agent": "mebel-keepalive"}) as client:
        while True:
            await asyncio.sleep(interval)
            await ping(client, url)
