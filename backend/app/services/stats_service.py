"""运营统计聚合（UR-10 / FR-10）。"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from tortoise.expressions import Q

from app.core.response import iso, now, now_iso
from app.models import (
    AccUser,
    GoodsCategory,
    GoodsItem,
    GovItemAudit,
    GovReport,
    MsgMessage,
    TradeOrder,
    TradeReview,
)
from app.models.enums import AuditAction, ItemStatus, ReportStatus, TradeStatus, UserRole


def _day_start(days_ago: int = 0):
    base = now().replace(hour=0, minute=0, second=0, microsecond=0)
    return base - timedelta(days=days_ago)


async def overview() -> dict[str, Any]:
    today = _day_start()
    week_ago = _day_start(6)

    items_total = await GoodsItem.filter(is_deleted=False).count()
    by_status = {s.value: 0 for s in ItemStatus}
    for row in await GoodsItem.filter(is_deleted=False).values("status"):
        key = str(row["status"])
        by_status[key] = by_status.get(key, 0) + 1

    trades_by_status = {s.value: 0 for s in TradeStatus}
    for row in await TradeOrder.all().values("status"):
        key = str(row["status"])
        trades_by_status[key] = trades_by_status.get(key, 0) + 1

    reports_by_status = {s.value: 0 for s in ReportStatus}
    for row in await GovReport.all().values("status"):
        key = str(row["status"])
        reports_by_status[key] = reports_by_status.get(key, 0) + 1

    gmv_row = await TradeOrder.filter(status=TradeStatus.COMPLETED).values_list(
        "item_id", flat=True
    )
    gmv = 0
    if gmv_row:
        prices = await GoodsItem.filter(id__in=list(gmv_row)).values_list("price", flat=True)
        gmv = sum(float(p) for p in prices)

    return {
        "serverTime": now_iso(),
        "users": {
            "total": await AccUser.filter(is_deleted=False, role=UserRole.STUDENT).count(),
            "verified": await AccUser.filter(
                is_deleted=False, role=UserRole.STUDENT, verified=True
            ).count(),
            "today": await AccUser.filter(created_at__gte=today).count(),
            "week": await AccUser.filter(created_at__gte=week_ago).count(),
        },
        "items": {
            "total": items_total,
            "today": await GoodsItem.filter(is_deleted=False, created_at__gte=today).count(),
            "week": await GoodsItem.filter(is_deleted=False, created_at__gte=week_ago).count(),
            "by_status": by_status,
            "pending": by_status.get(ItemStatus.PENDING.value, 0),
        },
        "trades": {
            "total": await TradeOrder.all().count(),
            "completed": trades_by_status.get(TradeStatus.COMPLETED.value, 0),
            "by_status": trades_by_status,
            "gmv": f"{gmv:.2f}",
            "today": await TradeOrder.filter(created_at__gte=today).count(),
        },
        "messages": {
            "total": await MsgMessage.all().count(),
            "today": await MsgMessage.filter(created_at__gte=today).count(),
        },
        "reviews": {
            "total": await TradeReview.all().count(),
            "today": await TradeReview.filter(created_at__gte=today).count(),
        },
        "reports": {
            "total": await GovReport.all().count(),
            "open": reports_by_status.get(ReportStatus.PENDING.value, 0)
            + reports_by_status.get(ReportStatus.PROCESSING.value, 0),
            "by_status": reports_by_status,
            "today": await GovReport.filter(created_at__gte=today).count(),
        },
    }


async def trend(days: int = 7) -> dict[str, Any]:
    """近 N 天的新增商品、新增用户、成交数与举报数。"""
    start = _day_start(days - 1)
    buckets: dict[str, dict[str, int]] = {}
    for i in range(days):
        d = (start + timedelta(days=i)).date().isoformat()
        buckets[d] = {"date": d, "items": 0, "users": 0, "trades": 0, "reports": 0}

    for row in await GoodsItem.filter(created_at__gte=start).values("created_at"):
        key = row["created_at"].date().isoformat()
        if key in buckets:
            buckets[key]["items"] += 1
    for row in await AccUser.filter(created_at__gte=start).values("created_at"):
        key = row["created_at"].date().isoformat()
        if key in buckets:
            buckets[key]["users"] += 1
    for row in await TradeOrder.filter(created_at__gte=start).values("created_at"):
        key = row["created_at"].date().isoformat()
        if key in buckets:
            buckets[key]["trades"] += 1
    for row in await GovReport.filter(created_at__gte=start).values("created_at"):
        key = row["created_at"].date().isoformat()
        if key in buckets:
            buckets[key]["reports"] += 1

    return {"days": days, "items": list(buckets.values()), "serverTime": now_iso()}


async def categories() -> dict[str, Any]:
    cats = await GoodsCategory.all().order_by("sort", "id")
    counts: dict[int, int] = {}
    sold: dict[int, int] = {}
    for row in await GoodsItem.filter(is_deleted=False).values("category_id", "status"):
        cid = row["category_id"]
        counts[cid] = counts.get(cid, 0) + 1
        if str(row["status"]) == ItemStatus.SOLD.value:
            sold[cid] = sold.get(cid, 0) + 1

    total = sum(counts.values()) or 1
    items = []
    for c in cats:
        n = counts.get(c.id, 0)
        items.append(
            {
                "id": c.id,
                "name": c.name,
                "emoji": c.emoji,
                "enabled": c.enabled,
                "count": n,
                "sold": sold.get(c.id, 0),
                "ratio": round(n * 100 / total, 1),
            }
        )
    return {"items": items, "serverTime": now_iso()}


async def hot_items(limit: int = 10) -> dict[str, Any]:
    rows = (
        await GoodsItem.filter(is_deleted=False)
        .select_related("category")
        .order_by("-views")
        .limit(limit)
    )
    return {
        "items": [
            {
                "id": r.id,
                "title": r.title,
                "price": f"{r.price:.2f}",
                "views": r.views,
                "favorite_count": r.favorite_count,
                "status": r.status,
                "category": r.category.name if r.category else None,
                "cover_url": r.cover_url,
            }
            for r in rows
        ],
        "serverTime": now_iso(),
    }


async def review_sla(days: int = 7) -> dict[str, Any]:
    """审核时效：近 N 天通过／驳回数量与平均等待时长。"""
    start = _day_start(days - 1)
    rows = await GovItemAudit.filter(created_at__gte=start).values(
        "action", "created_at", "item_id"
    )
    approve = sum(1 for r in rows if str(r["action"]) == AuditAction.APPROVE.value)
    reject = sum(1 for r in rows if str(r["action"]) == AuditAction.REJECT.value)

    item_ids = list({r["item_id"] for r in rows})
    created_map = {}
    if item_ids:
        for row in await GoodsItem.filter(id__in=item_ids).values("id", "created_at"):
            created_map[row["id"]] = row["created_at"]

    waits = []
    for r in rows:
        created = created_map.get(r["item_id"])
        if created and r["created_at"] >= created:
            waits.append((r["created_at"] - created).total_seconds() / 60)

    return {
        "days": days,
        "approve": approve,
        "reject": reject,
        "total": len(rows),
        "avg_wait_minutes": round(sum(waits) / len(waits), 1) if waits else 0,
        "max_wait_minutes": round(max(waits), 1) if waits else 0,
        "serverTime": now_iso(),
    }


async def report_reasons() -> dict[str, Any]:
    counts: dict[str, int] = {}
    for row in await GovReport.all().values("reason"):
        key = str(row["reason"])
        counts[key] = counts.get(key, 0) + 1
    items = sorted(
        [{"reason": k, "count": v} for k, v in counts.items()],
        key=lambda x: -x["count"],
    )
    return {"items": items, "total": sum(counts.values()), "serverTime": now_iso()}


async def full() -> dict[str, Any]:
    """统计页一次性拉全量，减少前端请求数。"""
    return {
        "overview": await overview(),
        "trend": await trend(7),
        "categories": (await categories())["items"],
        "hotItems": (await hot_items(8))["items"],
        "reviewSla": await review_sla(7),
        "reportReasons": (await report_reasons())["items"],
        "serverTime": now_iso(),
    }
