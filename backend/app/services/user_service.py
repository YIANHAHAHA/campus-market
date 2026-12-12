"""账号资料与用户主页（FR-01 / FR-05）。"""

from __future__ import annotations

from typing import Any

from tortoise.expressions import Q

from app.core.errors import not_found
from app.core.response import iso, page_data
from app.core.serializers import review, user_card
from app.models import AccUser, GoodsItem, TradeReview
from app.schemas import ProfileUpdateIn


async def update_profile(user: AccUser, payload: ProfileUpdateIn) -> dict[str, Any]:
    fields: list[str] = []
    data = payload.model_dump(exclude_unset=True)

    if "nickname" in data and data["nickname"]:
        user.nickname = data["nickname"].strip()
        fields.append("nickname")
    if "bio" in data and data["bio"] is not None:
        user.bio = data["bio"].strip()
        fields.append("bio")
    if "avatar_text" in data and data["avatar_text"] is not None:
        user.avatar_text = data["avatar_text"].strip()[:4] or user.nickname[:1]
        fields.append("avatar_text")
    if "college" in data and data["college"]:
        user.college = data["college"]
        fields.append("college")
    if "grade" in data and data["grade"] is not None:
        user.grade = data["grade"].strip() or "—"
        fields.append("grade")
    if "trade_place" in data and data["trade_place"] is not None:
        user.trade_place = data["trade_place"].strip()
        fields.append("trade_place")

    if fields:
        await user.save(update_fields=fields + ["updated_at"])

    from app.core.serializers import user_self

    return user_self(user)


async def user_reviews(
    user_id: int, page: int, page_size: int, offset: int
) -> dict[str, Any]:
    """用户收到的评价 + 评分分布 + 在售商品数。"""
    target = await AccUser.get_or_none(id=user_id, is_deleted=False)
    if target is None:
        raise not_found("用户不存在")

    qs = TradeReview.filter(to_user_id=user_id)
    total = await qs.count()
    rows = await qs.order_by("-created_at").offset(offset).limit(page_size)

    # 评分分布 1~5 星
    dist = {i: 0 for i in range(1, 6)}
    all_ratings = await TradeReview.filter(to_user_id=user_id).values_list("rating", flat=True)
    for r in all_ratings:
        dist[int(r)] = dist.get(int(r), 0) + 1
    avg = round(sum(all_ratings) / len(all_ratings), 2) if all_ratings else 0.0

    # 评价人信息一次性取回，避免 N+1
    from_ids = {r.from_user_id for r in rows}
    authors = {
        u.id: u for u in await AccUser.filter(id__in=from_ids)
    } if from_ids else {}

    items = [review(r, from_user=authors.get(r.from_user_id)) for r in rows]
    data = page_data(items, total, page, page_size)
    data.update(
        {
            "user": user_card(target),
            "summary": {
                "count": total,
                "average": avg,
                "distribution": {str(k): v for k, v in dist.items()},
                "on_sale": await GoodsItem.filter(
                    seller_id=user_id, status="on_sale", is_deleted=False
                ).count(),
                "sold": await GoodsItem.filter(
                    seller_id=user_id, status="sold", is_deleted=False
                ).count(),
            },
            "serverTime": iso(None) or data["serverTime"],
        }
    )
    return data


async def get_user(user_id: int) -> dict[str, Any]:
    user = await AccUser.get_or_none(id=user_id, is_deleted=False)
    if user is None:
        raise not_found("用户不存在")
    return user_card(user)


async def batch_users(user_ids: list[int]) -> list[dict[str, Any]]:
    """批量取公开资料（辅助接口）。前端渲染商品卡片、会话对端时一次取齐。"""
    if not user_ids:
        return []
    rows = await AccUser.filter(id__in=list(dict.fromkeys(user_ids)), is_deleted=False)
    return [user_card(u) for u in rows]


async def search_users(keyword: str, limit: int = 10) -> list[dict[str, Any]]:
    """管理端按昵称／学号找人，用于举报处置时定位用户。"""
    qs = AccUser.filter(is_deleted=False)
    if keyword:
        qs = qs.filter(Q(nickname__icontains=keyword) | Q(student_no__icontains=keyword))
    rows = await qs.order_by("-created_at").limit(limit)
    return [user_card(u) for u in rows]
