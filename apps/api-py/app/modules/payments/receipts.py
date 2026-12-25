"""
Cheklar: mijozning yuklagan fayli va mavjud to'lovga chekni keyin biriktirish.

    await own_receipt(db, customer_id, upload_id)            # mijozniki, hali biriktirilmagan — aks holda 404/409
    await attach_receipt(db, customer, order_id, payment_id, body)
"""

from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import AuthUser
from app.core.errors import AppError
from app.db import transaction
from app.models import Payment, Upload
from app.services.audit import audit
from app.services.storage import RECEIPT_PURPOSE

# Chek faqat o'tkazmada bo'ladi (naqd — yo'q); rad etilgan to'lovga biriktirish ma'nosiz
NO_RECEIPT_METHODS = ("CASH",)


def can_attach_receipt(p: Any) -> bool:
    """p: .receipt_upload_id, .method, .status"""
    return p.receipt_upload_id is None and p.method not in NO_RECEIPT_METHODS and p.status != "REJECTED"


async def own_receipt(db: AsyncSession, customer_id: str, upload_id: str) -> str:
    """Mijoz yuklagan, hali hech bir to'lovga biriktirilmagan chek (id)"""
    receipt = (
        await db.execute(
            select(Upload.id, Payment.id.label("payment_id"))
            .outerjoin(Payment, Payment.receipt_upload_id == Upload.id)
            .where(Upload.id == upload_id, Upload.owner_id == customer_id, Upload.purpose == RECEIPT_PURPOSE)
            .limit(1)
        )
    ).first()
    if not receipt:
        raise AppError.not_found("Chek")
    if receipt.payment_id:
        raise AppError("RECEIPT_ALREADY_USED", "Bu chek boshqa to'lovga biriktirilgan", 409)
    return str(receipt.id)


async def attach_receipt(db: AsyncSession, customer: AuthUser, order_id: str, payment_id: str, upload_id: str) -> dict[str, Any]:
    """
    Haydovchi/menejer yozgan to'lovga (masalan, topshirishda Click yoki karta o'tkazmasi) mijoz chekni keyin biriktiradi —
    menejer uni to'lovlar sahifasida ko'radi. Summa va holat o'zgarmaydi.
    """
    from app.modules.payments.service_common import _load, payment_json

    async with transaction(db):
        p = await db.scalar(
            select(Payment)
            .where(Payment.id == payment_id, Payment.order_id == order_id, Payment.customer_id == customer.id)
            .with_for_update()
        )
        if not p:
            raise AppError.not_found("To'lov")
        if p.receipt_upload_id is not None:
            raise AppError("RECEIPT_ALREADY_ATTACHED", "Bu to'lovga chek allaqachon biriktirilgan", 409)
        if not can_attach_receipt(p):
            details = {"status": p.status, "method": p.method}
            raise AppError("RECEIPT_NOT_APPLICABLE", "Bu to'lovga chek biriktirilmaydi", 409, details)
        p.receipt_upload_id = await own_receipt(db, customer.id, upload_id)
        await db.flush()
        after = {"uploadId": upload_id}
        await audit(db, actor_id=customer.id, entity="payment", entity_id=p.id, action="receipt:attach", after=after)
        loaded = await _load(db, p.id)
        assert loaded is not None
        return payment_json(loaded)
