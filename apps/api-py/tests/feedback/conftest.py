from types import SimpleNamespace

import pytest

from app.models import DeviceToken, Order
from tests.support import Ctx, user_with_token


@pytest.fixture
async def s(ctx: Ctx) -> SimpleNamespace:
    """Mijoz (push tokeni bilan), ikkinchi mijoz, menejer, omborchi va mijozning bitta buyurtmasi"""
    customer = await user_with_token(ctx, "CUSTOMER")
    other = await user_with_token(ctx, "CUSTOMER")
    manager = await user_with_token(ctx, "MANAGER")
    warehouse = await user_with_token(ctx, "WAREHOUSE")
    await ctx.add(DeviceToken(user_id=customer.user.id, token="ExponentPushToken[mijoz]", platform="ios"))
    order = Order(number="M-FB-77", customer_id=customer.user.id, delivery_type="PICKUP", idempotency_key="fb-1")
    await ctx.add(order)
    return SimpleNamespace(ctx=ctx, customer=customer, other=other, manager=manager, warehouse=warehouse, order=order)
