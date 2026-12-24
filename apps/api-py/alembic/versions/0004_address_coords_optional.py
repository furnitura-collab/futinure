"""Manzil koordinatalari ixtiyoriy: mijoz joylashuvni bermasa NULL saqlanadi (avval Toshkent markazi yozilardi
va haydovchi xaritada noto'g'ri nuqtaga borardi). NULL bo'lsa haydovchi xaritasi manzil matni bo'yicha qidiradi.

Revision ID: 0004_address_coords_optional
Revises: 0003_drop_credit
Create Date: 2026-12-24
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004_address_coords_optional"
down_revision: str | None = "0003_drop_credit"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column("addresses", "lat", existing_type=sa.Float(), nullable=True)
    op.alter_column("addresses", "lng", existing_type=sa.Float(), nullable=True)


def downgrade() -> None:
    # Koordinatasiz manzillar Toshkent markaziga qaytadi (avvalgi xulq)
    op.execute("UPDATE addresses SET lat = 41.311, lng = 69.279 WHERE lat IS NULL OR lng IS NULL")
    op.alter_column("addresses", "lat", existing_type=sa.Float(), nullable=False)
    op.alter_column("addresses", "lng", existing_type=sa.Float(), nullable=False)
