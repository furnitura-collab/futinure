from types import SimpleNamespace

import pytest

from tests.support import Ctx, seed_catalog, user_with_token


@pytest.fixture
async def c(ctx: Ctx) -> SimpleNamespace:
    return await seed_catalog(ctx)


@pytest.fixture
async def auth(ctx: Ctx, c: SimpleNamespace) -> dict[str, str]:
    # Import narx va qoldiqni o'zgartiradi — standart jadvalda faqat super admin (catalog.edit + prices + stock)
    return (await user_with_token(ctx, "SUPER_ADMIN")).auth
