"""用户主页与评价（API-24、API-06 的卖家维度）。"""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.core.response import ok
from app.deps import Page
from app.services import user_service

router = APIRouter(tags=["用户"])


@router.get("/users", summary="批量获取用户公开资料（辅助接口）")
async def batch_users(ids: str = Query("", description="逗号分隔的用户 ID，最多 100 个")):
    parsed = [int(x) for x in ids.split(",") if x.strip().isdigit()][:100]
    return ok({"items": await user_service.batch_users(parsed)})


@router.get("/users/{user_id}", summary="用户公开资料")
async def get_user(user_id: int):
    return ok(await user_service.get_user(user_id))


@router.get("/users/{user_id}/reviews", summary="API-24 用户收到的评价与评分分布")
async def user_reviews(
    user_id: int,
    page: Page,
    rating: int | None = Query(None, ge=1, le=5, description="按星级筛选"),
):
    data = await user_service.user_reviews(user_id, page.page, page.page_size, page.offset)
    if rating:
        data["items"] = [i for i in data["items"] if i["rating"] == rating]
    return ok(data)
