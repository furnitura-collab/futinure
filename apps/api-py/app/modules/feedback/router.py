"""Taklif va murojaatlar: mijoz (POST/GET /feedback), xodim (GET/PATCH /admin/feedback)."""

from typing import Annotated

from fastapi import Depends

from app.auth.deps import AuthUser, require_roles
from app.auth.permissions import Can
from app.core.http import api_router
from app.core.params import UuidPath
from app.db import Db
from app.modules.catalog.schemas import query_model
from app.modules.feedback import service
from app.modules.feedback.schemas import AdminFeedbackQuery, FeedbackInput, FeedbackPage, FeedbackUpdate
from app.modules.orders.schemas import body_of

router = api_router(tags=["feedback"])

Customer = Annotated[AuthUser, Depends(require_roles("CUSTOMER"))]
FeedbackView = Can("feedback.view")
FeedbackManage = Can("feedback.manage")


@router.post("/feedback", status_code=201)
async def create(u: Customer, body: Annotated[FeedbackInput, Depends(body_of(FeedbackInput))], db: Db):
    return await service.create(db, u, body)


@router.get("/feedback")
async def my_list(u: Customer, db: Db, q: Annotated[FeedbackPage, Depends(query_model(FeedbackPage))]):
    return await service.my_list(db, u, q)


@router.get("/admin/feedback")
async def admin_list(u: FeedbackView, db: Db, q: Annotated[AdminFeedbackQuery, Depends(query_model(AdminFeedbackQuery))]):
    return await service.admin_list(db, q)


@router.patch("/admin/feedback/{id}")
async def admin_update(
    u: FeedbackManage, id: UuidPath, body: Annotated[FeedbackUpdate, Depends(body_of(FeedbackUpdate))], db: Db
):
    return await service.update(db, id, body, u)
