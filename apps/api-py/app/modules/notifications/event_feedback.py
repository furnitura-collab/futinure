"""Hodisalar: taklif va murojaatlar."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models import Feedback
from app.modules.notifications.event_common import EntityNotFound, OutboxEnvelope, _customer_card, _tg, _who
from app.modules.notifications.messages import _t
from app.modules.notifications.service import NotifyInput, notify
from app.services import realtime as rt
from app.services.senders import escape_html

FEEDBACK_REPLIED = _t(
    ("Murojaatingizga javob", "Ответ на ваше обращение", "Reply to your feedback"),
    ("{reply}", "{reply}", "{reply}"),
)

_HEAD = {"SUGGESTION": "💡 <b>Yangi taklif</b>", "COMPLAINT": "⚠️ <b>Yangi shikoyat</b>", "QUESTION": "❓ <b>Yangi savol</b>"}
PREVIEW = 300


async def _load(db: AsyncSession, feedback_id: str) -> Feedback:
    f = await db.get(Feedback, feedback_id)
    if not f:
        raise EntityNotFound("No Feedback found")
    return f


def _data(f: Feedback) -> dict[str, object]:
    return {"id": f.id, "type": f.type, "status": f.status, "customerId": f.customer_id, "orderId": f.order_id}


async def _feedback_created(db: AsyncSession, e: OutboxEnvelope) -> None:
    f = await _load(db, e.payload["feedbackId"])
    customer = await _customer_card(db, f.customer_id)
    await rt.to_staff(rt.FEEDBACK_CREATED, {**_data(f), "customer": customer})
    text = f.text if len(f.text) <= PREVIEW else f.text[:PREVIEW] + "…"
    head = _HEAD.get(f.type, _HEAD["QUESTION"])
    await _tg(f"{head}\n{_who(customer)}\n{escape_html(text)}\n{get_settings().ADMIN_URL}/feedback")


async def _feedback_replied(db: AsyncSession, e: OutboxEnvelope) -> None:
    f = await _load(db, e.payload["feedbackId"])
    data = {**_data(f), "reply": f.reply}
    await rt.to_user(f.customer_id, rt.FEEDBACK_UPDATED, data)
    await rt.to_staff(rt.FEEDBACK_UPDATED, data)
    if not f.reply:
        return
    await notify(
        db,
        NotifyInput(
            event_id=e.id,
            user_id=f.customer_id,
            type="feedback.replied",
            template=FEEDBACK_REPLIED,
            params={"reply": f.reply if len(f.reply) <= PREVIEW else f.reply[:PREVIEW] + "…"},
            payload={"feedbackId": f.id, "orderId": f.order_id},
        ),
    )
