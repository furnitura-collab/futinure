"""Kassa (POS) sxemalari: katalog qidiruvi, narxlash va xodim nomidan olib ketish buyurtmasi."""

from typing import Annotated

from pydantic import Field

from app.core.schemas import PositiveQty, Schema, Uuid, trimmed
from app.modules.orders.schemas_common import zlist


class PosItem(Schema):
    variant_id: Uuid
    qty: PositiveQty


class PosCatalogQuery(Schema):
    page: Annotated[int, Field(ge=1)] = 1
    limit: Annotated[int, Field(ge=1, le=60)] = 30
    q: trimmed(1, 100) | None = None  # type: ignore[valid-type]
    category_id: Uuid | None = None
    # Narx shu mijoz uchun (narx guruhi); bo'lmasa — chakana
    customer_id: Uuid | None = None


class PosCustomerQuery(Schema):
    q: trimmed(2, 100)  # type: ignore[valid-type]


class PosQuoteInput(Schema):
    customer_id: Uuid | None = None
    items: zlist(PosItem, 1, 100)  # type: ignore[valid-type]


class PosOrderInput(Schema):
    """Joyida sotuv: mijoz omborda — olib ketish buyurtmasi, to'lov topshirishda yoziladi"""

    customer_id: Uuid
    warehouse_id: Uuid
    items: zlist(PosItem, 1, 100)  # type: ignore[valid-type]
    comment: trimmed(0, 1000) | None = None  # type: ignore[valid-type]
