"""Taklif va murojaatlar: mijoz yozadi va o'zinikini ko'radi; xodim ro'yxat, holat va javob."""

from typing import Any

from sqlalchemy import exists, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.auth.deps import AuthUser
from app.core.errors import AppError
from app.core.serialize import row
from app.db import transaction
from app.models import Feedback, Order, User, utcnow
from app.modules.customers.search import customer_match
from app.modules.feedback.schemas import (
    MAX_OPEN_PER_CUSTOMER,
    AdminFeedbackQuery,
    FeedbackInput,
    FeedbackPage,
    FeedbackUpdate,
)
from app.services.audit import audit
from app.services.outbox import add_event

_ORDER = selectinload(Feedback.order)
_CUSTOMER = selectinload(Feedback.customer).selectinload(User.customer_profile)


def _order_json(f: Feedback) -> dict[str, Any] | None:
    o = f.order
    return o and {"id": o.id, "number": o.number}


def customer_json(f: Feedback) -> dict[str, Any]:
    return row(f, exclude=("replied_by",), order=_order_json(f))


def admin_json(f: Feedback) -> dict[str, Any]:
    c = f.customer
    profile = c.customer_profile
    return row(
        f,
        order=_order_json(f),
        customer={
            "id": c.id,
            "phone": c.phone,
            "fullName": c.full_name,
            "customerProfile": profile and {"companyName": profile.company_name},
        },
    )


async def _page(db: AsyncSession, conds: list[Any], page: int, limit: int, *opts: Any) -> tuple[list[Feedback], int]:
    rows = await db.scalars(
        select(Feedback)
        .options(*opts)
        .where(*conds)
        .order_by(Feedback.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .execution_options(populate_existing=True)
    )
    items = list(rows)
    # Birinchi sahifa to'liq bo'lmasa — sanash so'rovi kerak emas
    if page == 1 and len(items) < limit:
        return items, len(items)
    total = await db.scalar(select(func.count()).select_from(Feedback).where(*conds)) or 0
    return items, total


# ───────────── Mijoz ─────────────


async def create(db: AsyncSession, u: AuthUser, body: FeedbackInput) -> dict[str, Any]:
    async with transaction(db):
        if body.order_id:
            own = await db.scalar(select(Order.id).where(Order.id == body.order_id, Order.customer_id == u.id))
            if not own:
                raise AppError.not_found("Buyurtma")
        open_count = await db.scalar(
            select(func.count()).select_from(Feedback).where(Feedback.customer_id == u.id, Feedback.status == "NEW")
        )
        if (open_count or 0) >= MAX_OPEN_PER_CUSTOMER:
            raise AppError("TOO_MANY_FEEDBACK", "Avvalgi murojaatlaringiz hali ko'rib chiqilmoqda", 429)
        f = Feedback(customer_id=u.id, order_id=body.order_id, type=body.type, text=body.text, status="NEW")
        db.add(f)
        await db.flush()
        await add_event(db, "feedback.created", {"feedbackId": f.id})
        feedback_id = f.id
    f = (await db.scalars(select(Feedback).options(_ORDER).where(Feedback.id == feedback_id))).one()
    return customer_json(f)


async def my_list(db: AsyncSession, u: AuthUser, q: FeedbackPage) -> dict[str, Any]:
    items, total = await _page(db, [Feedback.customer_id == u.id], q.page, q.limit, _ORDER)
    return {"items": [customer_json(f) for f in items], "total": total, "page": q.page, "limit": q.limit}


# ───────────── Xodim ─────────────


async def admin_list(db: AsyncSession, q: AdminFeedbackQuery) -> dict[str, Any]:
    conds: list[Any] = []
    if q.status:
        conds.append(Feedback.status == q.status)
    if q.type:
        conds.append(Feedback.type == q.type)
    if q.q:
        order_no = exists().where(Order.id == Feedback.order_id, Order.number.ilike(f"%{q.q}%"))
        conds.append(or_(Feedback.text.ilike(f"%{q.q}%"), order_no, *customer_match(Feedback.customer_id, q.q)))
    items, total = await _page(db, conds, q.page, q.limit, _ORDER, _CUSTOMER)
    return {"items": [admin_json(f) for f in items], "total": total, "page": q.page, "limit": q.limit}


async def update(db: AsyncSession, feedback_id: str, body: FeedbackUpdate, actor: AuthUser) -> dict[str, Any]:
    changes = body.set_fields()
    async with transaction(db):
        f = await db.scalar(select(Feedback).where(Feedback.id == feedback_id).with_for_update())
        if not f:
            raise AppError.not_found("Murojaat")
        before = {"status": f.status, "reply": f.reply}
        if changes.get("status"):
            f.status = changes["status"]
        replied = False
        if "reply" in changes:
            reply = changes["reply"] or None
            replied = reply is not None and reply != f.reply
            f.reply = reply
            f.replied_by = actor.id if reply else None
            f.replied_at = utcnow() if reply else None
            # Javob yozilgan yangi murojaat — ko'rib chiqilmoqda
            if replied and f.status == "NEW" and not changes.get("status"):
                f.status = "IN_PROGRESS"
        after = {"status": f.status, "reply": f.reply}
        if after != before:
            await audit(db, actor_id=actor.id, entity="feedback", entity_id=f.id, action="update", before=before, after=after)
        if replied:
            await add_event(db, "feedback.replied", {"feedbackId": f.id})
    f = (await db.scalars(select(Feedback).options(_ORDER, _CUSTOMER).where(Feedback.id == feedback_id))).one()
    return admin_json(f)
