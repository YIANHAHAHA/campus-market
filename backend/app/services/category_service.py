"""分类字典维护（UR-09 / FR-09）。"""

from __future__ import annotations

from typing import Any

from tortoise.functions import Count

from app.core.errors import conflict, not_found
from app.core.serializers import category
from app.models import GoodsCategory, GoodsItem
from app.schemas import CategoryCreateIn, CategoryUpdateIn


async def list_enabled() -> list[dict[str, Any]]:
    """前台分类：只返回启用项，按 sort 升序。"""
    rows = await GoodsCategory.filter(enabled=True).order_by("sort", "id")
    return [category(c) for c in rows]


async def list_all() -> list[dict[str, Any]]:
    """管理端分类：含停用项，并带上各分类下的商品数。"""
    rows = await GoodsCategory.all().order_by("sort", "id")
    counts: dict[int, int] = {}
    on_sale: dict[int, int] = {}
    for row in await GoodsItem.filter(is_deleted=False).values("category_id", "status"):
        cid = row["category_id"]
        counts[cid] = counts.get(cid, 0) + 1
        if str(row["status"]) == "on_sale":
            on_sale[cid] = on_sale.get(cid, 0) + 1
    return [
        category(c, item_count=counts.get(c.id, 0), on_sale_count=on_sale.get(c.id, 0)) for c in rows
    ]


async def create(payload: CategoryCreateIn) -> dict[str, Any]:
    if await GoodsCategory.exists(name=payload.name):
        raise conflict("分类名称已存在")
    cat = await GoodsCategory.create(
        name=payload.name, emoji=payload.emoji, sort=payload.sort, enabled=payload.enabled
    )
    return category(cat, item_count=0)


async def update(category_id: int, payload: CategoryUpdateIn) -> dict[str, Any]:
    cat = await GoodsCategory.get_or_none(id=category_id)
    if cat is None:
        raise not_found("分类不存在")

    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"] and data["name"] != cat.name:
        if await GoodsCategory.exists(name=data["name"]):
            raise conflict("分类名称已存在")
        cat.name = data["name"]
    if "emoji" in data and data["emoji"]:
        cat.emoji = data["emoji"]
    if "sort" in data and data["sort"] is not None:
        cat.sort = data["sort"]
    if "enabled" in data and data["enabled"] is not None:
        cat.enabled = data["enabled"]
    await cat.save()

    count = await GoodsItem.filter(category_id=cat.id, is_deleted=False).count()
    return category(cat, item_count=count)


async def stats() -> list[dict[str, Any]]:
    """分类维度商品数，供统计页使用。"""
    rows = await GoodsItem.filter(is_deleted=False).annotate(
        total=Count("id")
    ).group_by("category_id").values("category_id", "total")
    return rows
