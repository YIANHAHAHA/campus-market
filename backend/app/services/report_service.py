"""举报与申诉（UR-06 / FR-06）。"""

from __future__ import annotations

from typing import Any

from app.core.errors import conflict, not_found, state_invalid
from app.core.response import page_data
from app.core.serializers import report
from app.models import AccUser, GoodsItem, GovReport
from app.models.enums import ReportStatus, ReportTargetType
from app.schemas import ReportCreateIn

# 未结案状态：同一用户对同一对象只允许一条
OPEN_STATUS = (ReportStatus.PENDING, ReportStatus.PROCESSING)


async def create(user: AccUser, payload: ReportCreateIn) -> dict[str, Any]:
    if payload.target_type == ReportTargetType.ITEM:
        item = await GoodsItem.get_or_none(id=payload.target_id, is_deleted=False)
        if item is None:
            raise not_found("被举报的商品不存在")
        if item.seller_id == user.id:
            raise state_invalid("不能举报自己发布的商品")
    else:
        target = await AccUser.get_or_none(id=payload.target_id, is_deleted=False)
        if target is None:
            raise not_found("被举报的用户不存在")
        if target.id == user.id:
            raise state_invalid("不能举报自己")

    exists = await GovReport.exists(
        reporter_id=user.id,
        target_type=payload.target_type,
        target_id=payload.target_id,
        status__in=OPEN_STATUS,
    )
    if exists:
        raise conflict("你已提交过该对象的举报，正在处理中")

    rp = await GovReport.create(
        reporter_id=user.id,
        target_type=payload.target_type,
        target_id=payload.target_id,
        reason=payload.reason,
        detail=payload.detail,
        status=ReportStatus.PENDING,
    )
    return report(rp)


async def my_reports(user: AccUser, page: int, page_size: int, offset: int) -> dict[str, Any]:
    qs = GovReport.filter(reporter_id=user.id)
    total = await qs.count()
    rows = await qs.order_by("-created_at").offset(offset).limit(page_size)

    item_ids = [r.target_id for r in rows if r.target_type == ReportTargetType.ITEM]
    titles = {}
    if item_ids:
        titles = {
            i.id: i.title for i in await GoodsItem.filter(id__in=item_ids)
        }

    items = [
        report(r, target_title=titles.get(r.target_id) if r.target_type == ReportTargetType.ITEM else None)
        for r in rows
    ]
    data = page_data(items, total, page, page_size)
    data["counts"] = await _counts(user.id)
    return data


async def _counts(reporter_id: int) -> dict[str, int]:
    counts = {s.value: 0 for s in ReportStatus}
    for row in await GovReport.filter(reporter_id=reporter_id).values("status"):
        key = str(row["status"])
        counts[key] = counts.get(key, 0) + 1
    return counts
