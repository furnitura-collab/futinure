"""Taklif va murojaat sxemalari — packages/shared/src/schemas/feedback.ts nusxasi."""

from app.core.schemas import Schema, Uuid, trimmed
from app.models import FEEDBACK_STATUSES, FEEDBACK_TYPES
from app.modules.orders.schemas_common import PageLimit, PageNo, zenum

TEXT_MIN, TEXT_MAX = 3, 2000
REPLY_MAX = 2000
# Mijoz bir vaqtda ko'pi bilan shuncha javobsiz (NEW) murojaat qoldira oladi — spamga qarshi
MAX_OPEN_PER_CUSTOMER = 10


class FeedbackInput(Schema):
    type: zenum(*FEEDBACK_TYPES)  # type: ignore[valid-type]
    text: trimmed(TEXT_MIN, TEXT_MAX)  # type: ignore[valid-type]
    order_id: Uuid | None = None


class FeedbackUpdate(Schema):
    """Xodim: holat va/yoki javob. Javob bo'sh satr — o'chiriladi"""

    status: zenum(*FEEDBACK_STATUSES) | None = None  # type: ignore[valid-type]
    reply: trimmed(0, REPLY_MAX) | None = None  # type: ignore[valid-type]


class FeedbackPage(Schema):
    page: PageNo = 1
    limit: PageLimit = 20


class AdminFeedbackQuery(FeedbackPage):
    status: zenum(*FEEDBACK_STATUSES) | None = None  # type: ignore[valid-type]
    type: zenum(*FEEDBACK_TYPES) | None = None  # type: ignore[valid-type]
    # Matn, mijoz ismi, kompaniya, telefon yoki buyurtma raqami
    q: trimmed(2, 100) | None = None  # type: ignore[valid-type]
