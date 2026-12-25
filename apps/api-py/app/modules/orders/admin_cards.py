"""Admin buyurtmalari: kartalar (ro'yxat va kanban)."""

from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.auth.permissions import visible_order_statuses
from app.domain.dates import day_range
from app.models import ChatMessage, CustomerProfile, Order, OrderItem, User
from app.modules.customers.search import customer_match
from app.modules.orders.schemas import AdminOrderListQuery

KANBAN_STATUSES = ("NEW", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED")
KANBAN_LIMIT = 50


# ───────────── Karta (ro'yxat va kanban) ─────────────


def _unread_for_staff(order_ids: list[str]) -> Any:
    """Xodimlar o'qimagan (mijoz yozgan) xabarlar soni"""
    sender = aliased(User)
    return (
        select(ChatMessage.order_id, func.count())
        .join(sender, sender.id == ChatMessage.sender_id)
        .where(ChatMessage.order_id.in_(order_ids), ChatMessage.read_by_staff_at.is_(None), sender.role == "CUSTOMER")
        .group_by(ChatMessage.order_id)
    )


async def _cards(db: AsyncSession, orders: list[Order]) -> list[dict[str, Any]]:
    ids = [o.id for o in orders]
    user_ids = {o.customer_id for o in orders} | {o.manager_id for o in orders if o.manager_id}
    # Foydalanuvchi va mijoz profili bitta so'rovda (baza uzoqda — har so'rov qimmat)
    users = {
        u.id: u
        for u in (
            await db.execute(
                select(
                    User.id,
                    User.phone,
                    User.full_name,
                    CustomerProfile.user_id.label("profile_id"),
                    CustomerProfile.type,
                    CustomerProfile.company_name,
                )
                .outerjoin(CustomerProfile, CustomerProfile.user_id == User.id)
                .where(User.id.in_(user_ids))
            )
        ).all()
    }
    counts = dict(
        (
            await db.execute(
                select(OrderItem.order_id, func.count())
                .where(OrderItem.order_id.in_(ids), OrderItem.status == "ACTIVE")
                .group_by(OrderItem.order_id)
            )
        ).all()
    )
    unread = dict((await db.execute(_unread_for_staff(ids))).all())

    out = []
    for o in orders:
        c = users[o.customer_id]
        m = users.get(o.manager_id) if o.manager_id else None
        out.append(
            {
                "id": o.id,
                "number": o.number,
                "status": o.status,
                "version": o.version,
                "deliveryType": o.delivery_type,
                "grandTotal": o.grand_total,
                "paidTotal": o.paid_total,
                "paymentTerms": o.payment_terms,
                "advanceAmount": o.advance_amount,
                "paymentChoice": o.payment_choice,
                "requestText": o.request_text,
                "deliveryDate": o.delivery_date,
                "deliverySlot": o.delivery_slot,
                "createdAt": o.created_at,
                "updatedAt": o.updated_at,
                "customer": {
                    "id": c.id,
                    "phone": c.phone,
                    "fullName": c.full_name,
                    "customerProfile": {"type": c.type, "companyName": c.company_name} if c.profile_id else None,
                },
                "manager": {"id": m.id, "fullName": m.full_name} if m else None,
                "itemsCount": counts.get(o.id, 0),
                "unreadMessages": unread.get(o.id, 0),
                "balanceDue": o.grand_total - o.paid_total,
            }
        )
    return out


def _where(q: AdminOrderListQuery, role: str) -> list[Any]:
    conds: list[Any] = []
    # Rol doirasi (omborchi — faqat qabul qilingan, yetkazilmagan buyurtmalar)
    if (visible := visible_order_statuses(role)) is not None:
        conds.append(Order.status.in_(visible))
    if q.status:
        conds.append(Order.status == q.status)
    if q.manager_id:
        conds.append(Order.manager_id.is_(None) if q.manager_id == "none" else Order.manager_id == q.manager_id)
    if q.customer_id:
        conds.append(Order.customer_id == q.customer_id)
    if q.date_from or q.date_to:
        gte, lt = day_range(q.date_from, q.date_to)
        if gte:
            conds.append(Order.created_at >= gte)
        if lt:
            conds.append(Order.created_at < lt)
    if q.q:
        conds.append(or_(Order.number.ilike(f"%{q.q}%"), *customer_match(Order.customer_id, q.q)))
    return conds


async def _fetch(db: AsyncSession, conds: list[Any], order_by: Any, offset: int | None, limit: int) -> list[Order]:
    stmt = select(Order).where(*conds).order_by(order_by).limit(limit).execution_options(populate_existing=True)
    if offset:
        stmt = stmt.offset(offset)
    return list((await db.scalars(stmt)).all())


async def _count(db: AsyncSession, conds: list[Any]) -> int:
    return await db.scalar(select(func.count()).select_from(Order).where(*conds)) or 0


async def list_orders(db: AsyncSession, q: AdminOrderListQuery, role: str) -> dict[str, Any]:
    conds = _where(q, role)
    orders = await _fetch(db, conds, Order.created_at.desc(), (q.page - 1) * q.limit, q.limit)
    total = await _count(db, conds)
    return {"items": await _cards(db, orders), "total": total, "page": q.page, "limit": q.limit}


async def kanban(db: AsyncSession, q: AdminOrderListQuery, role: str) -> list[dict[str, Any]]:
    """Kanban: har ustunda eng uzoq kutayotganlar birinchi; barcha ustunlar va ularning soni — bitta so'rovda"""
    visible = visible_order_statuses(role)
    columns = [s for s in KANBAN_STATUSES if visible is None or s in visible]
    ranked = (
        select(
            Order.id,
            func.row_number().over(partition_by=Order.status, order_by=Order.updated_at.asc()).label("rn"),
            func.count().over(partition_by=Order.status).label("total"),
        )
        .where(*_where(q, role), Order.status.in_(columns))
        .subquery()
    )
    rows = (
        await db.execute(
            select(Order, ranked.c.total)
            .join(ranked, ranked.c.id == Order.id)
            .where(ranked.c.rn <= KANBAN_LIMIT)
            .order_by(Order.updated_at.asc())
            .execution_options(populate_existing=True)
        )
    ).all()
    totals = {o.status: total for o, total in rows}
    cards = await _cards(db, [o for o, _ in rows])
    return [{"status": s, "total": totals.get(s, 0), "items": [c for c in cards if c["status"] == s]} for s in columns]
