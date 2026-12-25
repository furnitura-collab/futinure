"""Mijoz taklif va murojaatlari (taklif, shikoyat, savol) va xodim javobi."""

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, Tz, Uuid, created_at, fk, pk, updated_at

if TYPE_CHECKING:
    from app.models.orders import Order
    from app.models.users import User

# Baza enumi emas (text + CHECK) — @mebel/shared FEEDBACK_TYPES / FEEDBACK_STATUSES bilan bir xil
FEEDBACK_TYPES = ("SUGGESTION", "COMPLAINT", "QUESTION")
FEEDBACK_STATUSES = ("NEW", "IN_PROGRESS", "RESOLVED")


class Feedback(Base):
    __tablename__ = "feedback"

    id: Mapped[str] = pk()
    customer_id: Mapped[str] = fk("users.id", ondelete="CASCADE", name="customer_id")
    # Ixtiyoriy: murojaat qaysi buyurtma haqida
    order_id: Mapped[str | None] = fk("orders.id", nullable=True, ondelete="SET NULL", name="order_id")
    type: Mapped[str] = mapped_column(Text)
    text: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(Text, default="NEW")
    reply: Mapped[str | None] = mapped_column(Text)
    replied_by: Mapped[str | None] = mapped_column("replied_by", Uuid)
    replied_at: Mapped[datetime | None] = mapped_column("replied_at", Tz)
    created_at: Mapped[datetime] = created_at()
    updated_at: Mapped[datetime] = updated_at()

    customer: Mapped[User] = relationship(lazy="raise")
    order: Mapped[Order | None] = relationship(lazy="raise")
