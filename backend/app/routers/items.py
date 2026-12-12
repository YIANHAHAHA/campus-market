"""商品检索、发布与状态流转接口（API-06 ~ API-14）。"""

from __future__ import annotations

from decimal import Decimal

from fastapi import APIRouter, Query, Request

from app.core import idempotency
from app.core.response import ok
from app.deps import CurrentUser, OptionalUser, Page
from app.schemas import ItemCreateIn, ItemStatusIn, ItemUpdateIn
from app.services import item_service

router = APIRouter(tags=["商品"])


@router.get("/items", summary="API-06 商品检索、筛选、排序与分页")
async def list_items(
    page: Page,
    viewer: OptionalUser,
    q: str | None = Query(None, max_length=60, description="标题／描述关键词"),
    category_id: int | None = Query(None, alias="categoryId", ge=1),
    place: str | None = Query(None, max_length=64, description="交易地点，支持自定义地点"),
    min_price: Decimal | None = Query(None, alias="minPrice", ge=0),
    max_price: Decimal | None = Query(None, alias="maxPrice", ge=0),
    condition: str | None = Query(None, max_length=16, description="成色"),
    sort: str = Query("published_at:desc", description="如 price:asc / published_at:desc"),
    seller_id: int | None = Query(None, alias="sellerId", ge=1),
):
    data = await item_service.list_items(
        page=page.page,
        page_size=page.page_size,
        offset=page.offset,
        q=q,
        category_id=category_id,
        place=place,
        min_price=min_price,
        max_price=max_price,
        condition=condition,
        sort=sort,
        seller_id=seller_id,
        viewer=viewer,
    )
    return ok(data)


@router.get("/items/{item_id}", summary="API-07 商品详情、配图、卖家与收藏态")
async def get_item(item_id: int, viewer: OptionalUser):
    return ok(await item_service.get_item(item_id, viewer))


@router.post("/items", summary="API-08 发布商品，进入待审核队列")
async def create_item(payload: ItemCreateIn, user: CurrentUser, request: Request):
    async def handler():
        return await item_service.create_item(user, payload)

    data = await idempotency.run_once(request, user.id, handler)
    return ok(data, "已提交审核")


@router.patch("/items/{item_id}", summary="API-09 编辑商品并重新送审")
async def update_item(item_id: int, payload: ItemUpdateIn, user: CurrentUser):
    return ok(await item_service.update_item(user, item_id, payload), "已保存，等待重新审核")


@router.patch("/items/{item_id}/status", summary="API-10 下架、重新上架、标记预订或售出")
async def change_status(item_id: int, payload: ItemStatusIn, user: CurrentUser):
    data = await item_service.change_status(user, item_id, payload)
    return ok(data, "状态已更新")


@router.delete("/items/{item_id}", summary="API-11 删除闲置（软删除）")
async def delete_item(item_id: int, user: CurrentUser):
    return ok(await item_service.delete_item(user, item_id), "已删除")


@router.get("/me/items", summary="API-12 我的闲置，按状态分组")
async def my_items(user: CurrentUser, status: str | None = Query(None, max_length=16)):
    return ok(await item_service.my_items(user, status))


@router.post("/items/{item_id}/favorite", summary="API-13 收藏或取消收藏（幂等）")
async def toggle_favorite(item_id: int, user: CurrentUser, request: Request):
    async def handler():
        return await item_service.toggle_favorite(user, item_id)

    data = await idempotency.run_once(request, user.id, handler)
    return ok(data, "已收藏" if data.get("favorited") else "已取消收藏")


@router.get("/me/favorites", summary="API-14 我的收藏列表")
async def my_favorites(page: Page, user: CurrentUser):
    return ok(await item_service.my_favorites(user, page.page, page.page_size, page.offset))
