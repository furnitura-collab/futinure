"""
Kassa katalogi: variantlar ro'yxati (qidiruv, kategoriya) — tanlangan mijoz narxi va aniq qoldiq bilan.

    await catalog.variants(db, q)       # {"items": [...], "total", "page", "limit"} — bitta variant = bitta qator
    await catalog.customers(db, "Ali")  # mijoz tanlash (ism, kompaniya, telefon)
"""

import re
from typing import Any

from sqlalchemy import or_, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.serialize import decimal_str
from app.domain.availability import available_milli
from app.domain.quantity import from_milli
from app.models import CustomerProfile, PriceGroup, Product, ProductVariant, User
from app.modules.catalog.category_tree import category_with_descendants
from app.modules.catalog.pricing import price_group_of, price_of, variant_pricing_options, variant_stock_level
from app.modules.catalog.service_products import like_pattern
from app.modules.pos.schemas import PosCatalogQuery

CUSTOMER_LIMIT = 10


async def variants(db: AsyncSession, query: PosCatalogQuery) -> dict[str, Any]:
    where = ["v.is_active", "p.is_active", "EXISTS (SELECT 1 FROM categories c WHERE c.id = p.category_id AND c.is_active)"]
    params: dict[str, Any] = {"limit": query.limit, "offset": (query.page - 1) * query.limit}
    if query.category_id:
        params["category_ids"] = await category_with_descendants(db, query.category_id)
        where.append("p.category_id = ANY(CAST(:category_ids AS uuid[]))")
    if query.q:
        params["like"] = like_pattern(query.q)
        where.append("(p.name_uz ILIKE :like OR p.name_ru ILIKE :like OR v.sku ILIKE :like)")
    rows = (
        await db.execute(
            text(
                "SELECT v.id, COUNT(*) OVER () AS total FROM product_variants v JOIN products p ON p.id = v.product_id "
                f"WHERE {' AND '.join(where)} ORDER BY p.name_uz, v.sku LIMIT :limit OFFSET :offset"
            ),
            params,
        )
    ).all()
    ids = [str(r.id) for r in rows]
    total = int(rows[0].total) if rows else 0
    group_id = await price_group_of(db, query.customer_id)
    loaded = (
        await db.scalars(
            select(ProductVariant)
            .where(ProductVariant.id.in_(ids))
            .options(*variant_pricing_options(group_id), selectinload(ProductVariant.product).selectinload(Product.images))
        )
    ).all()
    by_id = {v.id: v for v in loaded}
    items = [_row(by_id[i]) for i in ids if i in by_id]
    return {"items": items, "total": total, "page": query.page, "limit": query.limit}


def _row(v: ProductVariant) -> dict[str, Any]:
    p = v.product
    min_qty = decimal_str(p.min_qty)
    # Narx eng kam miqdor uchun (pog'onali narx savatda — miqdor bilan qayta hisoblanadi)
    price = price_of(v, min_qty if float(min_qty) > 0 else "1")
    return {
        "variantId": v.id,
        "productId": p.id,
        "sku": v.sku,
        "nameUz": p.name_uz,
        "nameRu": p.name_ru,
        "attributes": v.attributes,
        "unit": p.unit,
        "categoryId": p.category_id,
        "imageUrl": p.images[0].url if p.images else None,
        "unitPrice": price.unit_price,
        "basePrice": v.base_price,
        "priceReason": price.reason,
        "availableQty": from_milli(available_milli(v.stock_qty, v.reserved_qty)),
        "stockLevel": variant_stock_level(v),
        "onOrder": v.availability == "ON_ORDER",
        "minQty": min_qty,
        "qtyStep": decimal_str(p.qty_step),
    }


async def customers(db: AsyncSession, q: str) -> list[dict[str, Any]]:
    like = f"%{q}%"
    ors: list[Any] = [User.full_name.ilike(like), CustomerProfile.company_name.ilike(like)]
    if len(digits := re.sub(r"\D", "", q)) >= 4:
        ors.append(User.phone.like(f"%{digits}%"))
    rows = (
        await db.execute(
            select(User.id, User.full_name, User.phone, CustomerProfile.company_name, PriceGroup.id, PriceGroup.name)
            .outerjoin(CustomerProfile, CustomerProfile.user_id == User.id)
            .outerjoin(PriceGroup, PriceGroup.id == CustomerProfile.price_group_id)
            .where(User.role == "CUSTOMER", User.is_active.is_(True), or_(*ors))
            .order_by(User.full_name.asc().nulls_last(), User.phone)
            .limit(CUSTOMER_LIMIT)
        )
    ).all()
    return [
        {
            "id": r[0],
            "fullName": r[1],
            "phone": r[2],
            "companyName": r[3],
            "priceGroup": {"id": r[4], "name": r[5]} if r[4] else None,
        }
        for r in rows
    ]
