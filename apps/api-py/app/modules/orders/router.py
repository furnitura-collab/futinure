"""Buyurtmalar: mijoz yo'llari va admin (ro'yxat, kanban, shartlar, status o'tishlari)"""

from typing import Annotated

from fastapi import Depends, Header

from app.auth.deps import AuthUser, require_roles
from app.auth.permissions import Can
from app.core.errors import AppError
from app.core.http import DumpedJSON, api_router
from app.core.params import UuidPath
from app.db import Db
from app.modules.catalog.schemas import query_model
from app.modules.orders import acceptance, admin, requests, service, workflow
from app.modules.orders.schemas import (
    IDEMPOTENCY_KEY_RE,
    AdminOrderListQuery,
    AssignOrderInput,
    CancelOrderInput,
    CreateOrderInput,
    CreateRequestInput,
    OrderListQuery,
    SetItemsInput,
    SetTermsInput,
    TransitionInput,
    body_of,
    create_order_rule,
    create_request_rule,
    set_terms_rule,
    transition_rule,
)

OrdersView = Can("orders.view")
OrdersManage = Can("orders.manage")
Operator = Can("orders.view", "DRIVER")

router = api_router(tags=["orders"])

Customer = Annotated[AuthUser, Depends(require_roles("CUSTOMER"))]


# ───────────── Mijoz ─────────────


@router.post("/orders", status_code=201)
async def create(
    u: Customer,
    body: Annotated[CreateOrderInput, Depends(body_of(CreateOrderInput, create_order_rule))],
    db: Db,
    key: Annotated[str | None, Header(alias="idempotency-key")] = None,
):
    """
    Header `Idempotency-Key` majburiy: ilova har "Buyurtma berish" bosilishida bitta kalit yaratadi
    va tarmoq xatosida aynan shu kalit bilan qayta yuboradi.
    """
    return _created(await service.create(db, u, body, _key(key)))


@router.post("/orders/requests", status_code=201)
async def create_request(
    u: Customer,
    body: Annotated[CreateRequestInput, Depends(body_of(CreateRequestInput, create_request_rule))],
    db: Db,
    key: Annotated[str | None, Header(alias="idempotency-key")] = None,
):
    """Yozma murojaat: mahsulot nomi matn bilan; sotuvchi tovarlarni qo'shgach buyurtmaga aylanadi"""
    return _created(await requests.create(db, u, body, _key(key)))


def _key(key: str | None) -> str:
    if not key or not IDEMPOTENCY_KEY_RE.match(key):
        raise AppError("IDEMPOTENCY_KEY_REQUIRED", "Idempotency-Key header kerak (8–64 belgi)", 400)
    return key


def _created(result: tuple[dict, bool]) -> DumpedJSON:
    order, replayed = result
    if replayed:
        return DumpedJSON(order, status_code=200, headers={"Idempotent-Replayed": "true"})
    return DumpedJSON(order, status_code=201)


@router.get("/orders")
async def list_orders(u: Customer, db: Db, q: Annotated[OrderListQuery, Depends(query_model(OrderListQuery))]):
    return await service.list_orders(db, u.id, q)


@router.get("/orders/{id}")
async def detail(u: Customer, id: UuidPath, db: Db):
    return await service.detail(db, u.id, id)


@router.post("/orders/{id}/cancel")
async def cancel(u: Customer, id: UuidPath, body: Annotated[CancelOrderInput, Depends(body_of(CancelOrderInput))], db: Db):
    return await service.cancel(db, u, id, body.reason)


# ───────────── Admin ─────────────


@router.get("/admin/orders")
async def admin_list(u: OrdersView, db: Db, q: Annotated[AdminOrderListQuery, Depends(query_model(AdminOrderListQuery))]):
    return await admin.list_orders(db, q, u.role)


@router.get("/admin/orders/kanban")
async def admin_kanban(u: OrdersView, db: Db, q: Annotated[AdminOrderListQuery, Depends(query_model(AdminOrderListQuery))]):
    return await admin.kanban(db, q, u.role)


@router.get("/admin/orders/managers")
async def admin_managers(u: OrdersManage, db: Db):
    return await admin.managers(db)


@router.get("/admin/orders/{id}")
async def admin_detail(u: OrdersView, id: UuidPath, db: Db):
    return await admin.detail(db, id, u, scoped=True)


@router.patch("/admin/orders/{id}/assign")
async def admin_assign(
    u: OrdersManage, id: UuidPath, body: Annotated[AssignOrderInput, Depends(body_of(AssignOrderInput))], db: Db
):
    return await admin.assign(db, id, body.manager_id, u)


@router.put("/admin/orders/{id}/terms")
async def admin_terms(
    u: OrdersManage, id: UuidPath, body: Annotated[SetTermsInput, Depends(body_of(SetTermsInput, set_terms_rule))], db: Db
):
    """Yangi buyurtmaga shartlar (status o'zgarmaydi) — oldindan to'lovda mijoz avansni shundan keyin to'laydi"""
    await acceptance.save_terms(db, id, body, u)
    return await admin.detail(db, id, u)


@router.put("/admin/orders/{id}/items")
async def admin_items(u: OrdersManage, id: UuidPath, body: Annotated[SetItemsInput, Depends(body_of(SetItemsInput))], db: Db):
    """Yozma murojaatga tovarlar (faqat NEW). Shartlar tozalanadi — qabul qilishda qayta belgilanadi"""
    await requests.set_items(db, id, body, u)
    return await admin.detail(db, id, u)


@router.post("/admin/orders/{id}/transition")
async def admin_transition(
    u: Operator, id: UuidPath, body: Annotated[TransitionInput, Depends(body_of(TransitionInput, transition_rule))], db: Db
):
    """
    Barcha status o'tishlari. Omborchi va haydovchi ham ishlatadi —
    kim nima qila olishini state machine hal qiladi.
    """
    await workflow.run_transition(db, id, body, u)
    return await admin.detail(db, id, u)
