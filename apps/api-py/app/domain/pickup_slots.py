"""
Olib ketish vaqti (soat oynasi) — packages/shared/src/pickup-slots.ts bilan bir xil.

Ombor ish vaqti erkin matn ("Du–Sha 08:00–18:00"): undan birinchi "HH:MM–HH:MM" olinadi, topilmasa — 09:00–18:00.
Oynalar 2 soatlik, oxirgisi ish vaqti tugashida kesiladi: "08:00-10:00", ..., "16:00-18:00".
Bugungi oyna tugashiga kamida 1 soat qolgan bo'lsa tanlanadi (Toshkent vaqti).
"""

import re
from datetime import UTC, datetime

from app.domain.dates import BUSINESS_TZ, business_date

DEFAULT_WORK_HOURS = (9 * 60, 18 * 60)
SLOT_MINUTES = 120
# Oyna tugashiga shuncha daqiqa qolmasa — bugun tanlanmaydi
MIN_LEAD_MINUTES = 60
# 30 daqiqadan qisqa (kesilgan) oxirgi oyna qo'shilmaydi
MIN_SLOT_MINUTES = 30

SLOT_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$")
_HOURS_RE = re.compile(r"(\d{1,2})[:.](\d{2})\s*[-–—]\s*(\d{1,2})[:.](\d{2})")


def parse_work_hours(text: str | None) -> tuple[int, int]:
    """(boshlanish, tugash) — kun boshidan daqiqalar"""
    m = _HOURS_RE.search(text or "")
    if m:
        h1, m1, h2, m2 = (int(x) for x in m.groups())
        start, end = h1 * 60 + m1, h2 * 60 + m2
        if h1 < 24 and h2 < 24 and m1 < 60 and m2 < 60 and start < end:
            return start, end
    return DEFAULT_WORK_HOURS


def _hhmm(minutes: int) -> str:
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def slot_end(slot: str) -> int:
    m = SLOT_RE.match(slot)
    assert m, slot
    return int(m.group(3)) * 60 + int(m.group(4))


def pickup_slots(work_hours: str | None) -> list[str]:
    start, end = parse_work_hours(work_hours)
    out = []
    t = start
    while end - t >= MIN_SLOT_MINUTES:
        out.append(f"{_hhmm(t)}-{_hhmm(min(t + SLOT_MINUTES, end))}")
        t += SLOT_MINUTES
    return out


def minutes_now(at: datetime | None = None) -> int:
    local = (at or datetime.now(UTC)).astimezone(BUSINESS_TZ)
    return local.hour * 60 + local.minute


def slot_open(slot: str, iso_date: str, at: datetime | None = None) -> bool:
    """Kelajak kuni — doim; bugun — oyna tugashiga MIN_LEAD_MINUTES qolgan bo'lsa; o'tgan kun — yo'q"""
    today = business_date(at)
    if iso_date != today:
        return iso_date > today
    return slot_end(slot) - minutes_now(at) >= MIN_LEAD_MINUTES
