"""Kassa (POS): katalog, mijoz qidiruvi, narxlash va joyida sotuv. Murojaatga tovar — PUT /admin/orders/{id}/items"""

from typing import Annotated

from fastapi import Depends, Header

from app.auth.permissions import Can
from app.core.errors import AppError
from app.core.http import DumpedJSON, api_router
from app.db import Db
from app.modules.catalog.schemas import query_model
from app.modules.orders.schemas import IDEMPOTENCY_KEY_RE, body_of
from app.modules.pos import catalog, create
from app.modules.pos.schemas import PosCatalogQuery, PosCustomerQuery, PosOrderInput, PosQuoteInput

OrdersManage = Can("orders.manage")

router = api_router("/admin/pos", tags=["admin-pos"])


@router.get("/products")
async def products(_: OrdersManage, db: Db, q: Annotated[PosCatalogQuery, Depends(query_model(PosCatalogQuery))]):
    """Variantlar (bitta qator — bitta variant): mijoz narxi, aniq qoldiq"""
    return await catalog.variants(db, q)


@router.get("/customers")
async def customers(_: OrdersManage, db: Db, q: Annotated[PosCustomerQuery, Depends(query_model(PosCustomerQuery))]):
    return await catalog.customers(db, q.q)


@router.post("/quote")
async def quote(_: OrdersManage, body: Annotated[PosQuoteInput, Depends(body_of(PosQuoteInput))], db: Db):
    """Savat narxi mijoz uchun (narx guruhi, pog'onalar) + qoldiq muammolari — hech narsa yozilmaydi"""
    return (await create.quote(db, body.customer_id, body.items)).as_dict()


@router.post("/orders", status_code=201)
async def place(
    u: OrdersManage,
    body: Annotated[PosOrderInput, Depends(body_of(PosOrderInput))],
    db: Db,
    key: Annotated[str | None, Header(alias="idempotency-key")] = None,
):
    """Joyida sotuv: mijoz nomidan olib ketish buyurtmasi (NEW). Header `Idempotency-Key` majburiy"""
    if not key or not IDEMPOTENCY_KEY_RE.match(key):
        raise AppError("IDEMPOTENCY_KEY_REQUIRED", "Idempotency-Key header kerak (8–64 belgi)", 400)
    order, replayed = await create.place(db, body, key, u)
    if replayed:
        return DumpedJSON(order, status_code=200, headers={"Idempotent-Replayed": "true"})
    return DumpedJSON(order, status_code=201)
