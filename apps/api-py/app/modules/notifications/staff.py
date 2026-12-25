"""
Xodimlarga bildirishnoma (admin panel qo'ng'iroqchasi): ruxsati bor faol xodimlarning har biriga bittadan.
Bir hodisa — bir xodimga bir marta ((event_id, user_id) unikal). So'rovlar: xodimlar ro'yxati + bitta INSERT.
Push yuborilmaydi — xodimlar admin paneldan (yoki "Mebel Xodim" WebView) ishlaydi, real-time yetarli.
"""

from dataclasses import dataclass, field
from typing import Any

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.permissions import can
from app.core.serialize import row
from app.db import transaction
from app.domain.format import format_money
from app.models import Notification, User, new_id, utcnow
from app.modules.notifications.messages import Template, render
from app.modules.notifications.service import Som
from app.services import realtime

STAFF_ROLES = ("SUPER_ADMIN", "MANAGER", "WAREHOUSE")


@dataclass
class StaffNotify:
    event_id: str
    # Kimga: shu ruxsati bor rollar (joriy jadval bo'yicha — super admin o'zgartirgan bo'lishi mumkin)
    permission: str
    type: str
    template: Template
    params: dict[str, str | Som]
    payload: dict[str, Any] = field(default_factory=dict)
    # Berilsa — shu buyurtma bo'yicha shu turdagi o'qilmagan xabari bor xodimga yangisi yozilmaydi (chat oqimi)
    collapse_order_id: str | None = None


async def notify_staff(db: AsyncSession, n: StaffNotify) -> int:
    """Qaytaradi: yangi yozilgan bildirishnomalar soni"""
    roles = [r for r in STAFF_ROLES if can(r, n.permission)]
    if not roles:
        return 0
    q = select(User.id, User.locale).where(User.role.in_(roles), User.is_active.is_(True))
    if n.collapse_order_id:
        unread = select(Notification.user_id).where(
            Notification.type == n.type,
            Notification.read_at.is_(None),
            Notification.payload["orderId"].astext == n.collapse_order_id,
        )
        q = q.where(User.id.not_in(unread))
    users = (await db.execute(q)).all()
    if not users:
        return 0

    now = utcnow()
    values = []
    for user_id, locale in users:
        params = {k: v if isinstance(v, str) else format_money(v.amount, locale) for k, v in n.params.items()}
        title, body = render(n.template, locale, params)
        values.append(
            {
                "id": new_id(),
                "event_id": n.event_id,
                "user_id": user_id,
                "type": n.type,
                "title": title,
                "body": body,
                "payload": n.payload,
                "created_at": now,
            }
        )
    async with transaction(db):
        created = list(await db.scalars(insert(Notification).values(values).on_conflict_do_nothing().returning(Notification)))
    for x in created:
        await realtime.to_user(x.user_id, realtime.NOTIFICATION, row(x, exclude=("event_id",)))
    return len(created)


async def read_order_chat(db: AsyncSession, order_id: str) -> int:
    """Xodim chatni o'qidi (o'qilganlik xodimlar uchun umumiy) — shu buyurtma chat bildirishnomalari ham o'qilgan"""
    async with transaction(db):
        res = await db.execute(
            update(Notification)
            .where(
                Notification.type == "staff.chat_message",
                Notification.read_at.is_(None),
                Notification.payload["orderId"].astext == order_id,
            )
            .values(read_at=utcnow())
        )
    return res.rowcount or 0  # type: ignore[attr-defined]


def customer_label(c: dict[str, Any]) -> str:
    """Kartochkadan qisqa nom: ism, firma yoki telefon"""
    company = (c.get("customerProfile") or {}).get("companyName")
    return ", ".join(x for x in (c.get("fullName"), company) if x) or c.get("phone") or ""
