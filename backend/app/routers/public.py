"""公开统计：首页展示用的轻量数字，无需登录即可读取。"""

from __future__ import annotations

from fastapi import APIRouter

from app.core.response import now, ok
from app.models import AccUser, GoodsItem, TradeOrder, TradeReview
from app.models.enums import ItemStatus, TradeStatus, UserRole

router = APIRouter(tags=["系统"])


@router.get("/stats/public", summary="首页公开统计（辅助接口）")
async def public_stats():
    today = now().replace(hour=0, minute=0, second=0, microsecond=0)
    data = {
        "users": await AccUser.filter(is_deleted=False, role=UserRole.STUDENT).count(),
        "items": await GoodsItem.filter(is_deleted=False, status=ItemStatus.ON_SALE).count(),
        "completed": await TradeOrder.filter(status=TradeStatus.COMPLETED).count(),
        "reviews": await TradeReview.all().count(),
        "today": await GoodsItem.filter(
            is_deleted=False, status=ItemStatus.ON_SALE, created_at__gte=today
        ).count(),
    }
    return ok(data)
