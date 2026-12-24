"""Buyurtmada mijoz tanlagan to'lov usuli va yozma murojaat.

payment_choice — yetkazishda mijoz tanlaydi: CASH (naqd, yetkazganda), CARD (karta/Click/Payme, yetkazganda),
PREPAID (oldindan o'tkazma, chek yuklanadi). Olib ketishda NULL — mijoz joyida xohlagan usulda to'laydi.
request_text — mijoz katalogdan tanlamay, mahsulotni yozib yuborgan murojaat. Sotuvchi tovarlarni qo'shgach
(items_total > 0) oddiy buyurtmaga aylanadi.

Revision ID: 0005_payment_choice_requests
Revises: 0004_address_coords_optional
Create Date: 2026-12-24
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005_payment_choice_requests"
down_revision: str | None = "0004_address_coords_optional"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("payment_choice", sa.Text(), nullable=True))
    op.create_check_constraint("orders_payment_choice_check", "orders", "payment_choice IN ('CASH', 'CARD', 'PREPAID')")
    op.add_column("orders", sa.Column("request_text", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("orders", "request_text")
    op.drop_constraint("orders_payment_choice_check", "orders", type_="check")
    op.drop_column("orders", "payment_choice")
