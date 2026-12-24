"""Mijoz bo'yicha qidiruv sharti (ism, kompaniya nomi, telefon) — buyurtmalar va to'lovlar ro'yxatida bir xil."""

import re
from typing import Any

from sqlalchemy import exists, select
from sqlalchemy.sql.elements import ColumnElement

from app.models import CustomerProfile, User


def customer_match(customer_id: ColumnElement[Any], q: str) -> list[Any]:
    """customer_id ustuni (Order.customer_id, Payment.customer_id) bo'yicha OR shartlari ro'yxati"""
    like = f"%{q}%"
    customer = select(User.id).where(User.id == customer_id)
    ors: list[Any] = [
        customer.where(User.full_name.ilike(like)).exists(),
        exists().where(CustomerProfile.user_id == customer_id, CustomerProfile.company_name.ilike(like)),
    ]
    # Telefon — kamida 4 raqam (aks holda deyarli hamma mos keladi)
    if len(digits := re.sub(r"\D", "", q)) >= 4:
        ors.append(customer.where(User.phone.like(f"%{digits}%")).exists())
    return ors
