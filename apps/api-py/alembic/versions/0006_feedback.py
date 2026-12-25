"""Taklif va murojaatlar: mijoz yozadi (SUGGESTION, COMPLAINT, QUESTION), xodim holatini o'zgartiradi va javob beradi
(NEW → IN_PROGRESS → RESOLVED). Javob yozilganda mijozga bildirishnoma ketadi.

Revision ID: 0006_feedback
Revises: 0005_payment_choice_requests
Create Date: 2026-12-25
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

from alembic import op

revision: str = "0006_feedback"
down_revision: str | None = "0005_payment_choice_requests"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "feedback",
        sa.Column("id", UUID(as_uuid=False), primary_key=True),
        sa.Column("customer_id", UUID(as_uuid=False), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("order_id", UUID(as_uuid=False), sa.ForeignKey("orders.id", ondelete="SET NULL"), nullable=True),
        sa.Column("type", sa.Text(), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("status", sa.Text(), nullable=False, server_default="NEW"),
        sa.Column("reply", sa.Text(), nullable=True),
        sa.Column("replied_by", UUID(as_uuid=False), nullable=True),
        sa.Column("replied_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("type IN ('SUGGESTION', 'COMPLAINT', 'QUESTION')", name="feedback_type_check"),
        sa.CheckConstraint("status IN ('NEW', 'IN_PROGRESS', 'RESOLVED')", name="feedback_status_check"),
    )
    op.create_index("feedback_customer_id_created_at_idx", "feedback", ["customer_id", "created_at"])
    op.create_index("feedback_status_created_at_idx", "feedback", ["status", "created_at"])


def downgrade() -> None:
    op.drop_table("feedback")
