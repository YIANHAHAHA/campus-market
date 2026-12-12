"""管理端：商品审核、举报处置、操作日志（UR-07 / UR-08 / FR-07 / FR-08）。"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from tortoise.expressions import Q
from tortoise.transactions import in_transaction

from app.config import settings
from app.core.errors import not_found, state_invalid
from app.core.response import now, page_data
from app.core.serializers import admin_log, audit, report, user_card
from app.models import (
    AccUser,
    GoodsItem,
    GovCreditLog,
    GovItemAudit,
    GovReport,
    SysAdminLog,
)
from app.models.enums import (
    AdminModule,
    AuditAction,
    CreditSource,
    ItemStatus,
    ReportStatus,
    ReportTargetType,
)
from app.schemas import ItemReviewIn, ReportHandleIn


async def _log(
    admin: AccUser,
    module: AdminModule,
    action: str,
    *,
    target_type: str = "",
    target_id: int | None = None,
    detail: str = "",
    ip: str = "",
) -> None:
    await SysAdminLog.create(
        admin_id=admin.id,
        module=module,
        action=action,
        target_type=target_type,
        target_id=target_id,
        detail=detail[:500],
        ip=ip,
    )


# ---------------- 商品审核 ----------------
async def review_queue(
    *,
    status: str | None = "pending",
    timeout_only: bool = False,
    keyword: str | None = None,
    page: int,
    page_size: int,
    offset: int,
) -> dict[str, Any]:
    qs = GoodsItem.filter(is_deleted=False)
    if status:
        qs = qs.filter(status=status)
    else:
        qs = qs.filter(status__in=(ItemStatus.PENDING, ItemStatus.ON_SALE, ItemStatus.REJECTED))
    if keyword:
        qs = qs.filter(Q(title__icontains=keyword) | Q(description__icontains=keyword))
    if timeout_only:
        deadline = now() - timedelta(hours=settings.REVIEW_SLA_HOURS)
        qs = qs.filter(status=ItemStatus.PENDING, created_at__lt=deadline)

    total = await qs.count()
    rows = (
        await qs.select_related("seller", "category")
        .order_by("created_at")
        .offset(offset)
        .limit(page_size)
    )

    from app.core.serializers import item_mine

    items = []
    deadline = now() - timedelta(hours=settings.REVIEW_SLA_HOURS)
    for r in rows:
        data = item_mine(r)
        data["seller"] = user_card(r.seller) if r.seller else None
        data["category"] = r.category.name if r.category else None
        data["timeout"] = bool(r.status == ItemStatus.PENDING and r.created_at < deadline)
        data["waiting_minutes"] = int((now() - r.created_at).total_seconds() // 60)
        items.append(data)

    data = page_data(items, total, page, page_size)
    data["counts"] = {
        "pending": await GoodsItem.filter(
            status=ItemStatus.PENDING, is_deleted=False
        ).count(),
        "timeout": await GoodsItem.filter(
            status=ItemStatus.PENDING, is_deleted=False, created_at__lt=deadline
        ).count(),
        "today_approved": await GovItemAudit.filter(
            action=AuditAction.APPROVE, created_at__gte=now().replace(hour=0, minute=0, second=0, microsecond=0)
        ).count(),
        "today_rejected": await GovItemAudit.filter(
            action=AuditAction.REJECT, created_at__gte=now().replace(hour=0, minute=0, second=0, microsecond=0)
        ).count(),
    }
    return data


async def review_item(
    admin: AccUser, item_id: int, payload: ItemReviewIn, *, ip: str = ""
) -> dict[str, Any]:
    item = await GoodsItem.filter(id=item_id, is_deleted=False).select_related("category").first()
    if item is None:
        raise not_found("商品不存在或已删除")
    if item.status != ItemStatus.PENDING:
        raise state_invalid("只有待审核的商品可以审核")

    if payload.action == "reject" and not payload.reason:
        raise state_invalid("驳回必须填写原因")

    from_status = item.status
    if payload.action == "approve":
        item.status = ItemStatus.ON_SALE
        item.published_at = now()
        item.reject_reason = ""
        action = AuditAction.APPROVE
    else:
        item.status = ItemStatus.REJECTED
        item.reject_reason = payload.reason
        action = AuditAction.REJECT

    async with in_transaction() as conn:
        await item.save(using_db=conn)
        await GovItemAudit.create(
            item_id=item.id,
            auditor_id=admin.id,
            action=action,
            reason=payload.reason,
            from_status=str(from_status),
            to_status=str(item.status),
            using_db=conn,
        )

    await _log(
        admin,
        AdminModule.REVIEW,
        f"{'approve' if payload.action == 'approve' else 'reject'}_item",
        target_type="item",
        target_id=item.id,
        detail=f"《{item.title}》审核{'通过' if payload.action == 'approve' else '驳回：' + payload.reason}",
        ip=ip,
    )

    from app.core.serializers import item_mine

    data = item_mine(item)
    data["audit"] = {
        "action": action,
        "reason": payload.reason,
        "at": now().isoformat(timespec="seconds"),
    }
    return data


async def item_audits(item_id: int) -> list[dict[str, Any]]:
    rows = await GovItemAudit.filter(item_id=item_id).order_by("-created_at")
    auditor_ids = {r.auditor_id for r in rows}
    auditors = {u.id: u for u in await AccUser.filter(id__in=auditor_ids)} if auditor_ids else {}
    return [audit(r, auditor=auditors.get(r.auditor_id)) for r in rows]


# ---------------- 举报处置 ----------------
async def report_queue(
    *,
    status: str | None = None,
    target_type: str | None = None,
    page: int,
    page_size: int,
    offset: int,
) -> dict[str, Any]:
    qs = GovReport.all()
    if status:
        qs = qs.filter(status=status)
    if target_type:
        qs = qs.filter(target_type=target_type)

    total = await qs.count()
    rows = await qs.order_by("-created_at").offset(offset).limit(page_size)

    reporter_ids = {r.reporter_id for r in rows}
    handler_ids = {r.handler_id for r in rows if r.handler_id}
    reporters = {u.id: u for u in await AccUser.filter(id__in=reporter_ids)} if reporter_ids else {}
    handlers = {u.id: u for u in await AccUser.filter(id__in=handler_ids)} if handler_ids else {}

    item_ids = [r.target_id for r in rows if r.target_type == ReportTargetType.ITEM]
    user_ids = [r.target_id for r in rows if r.target_type == ReportTargetType.USER]
    items = {i.id: i for i in await GoodsItem.filter(id__in=item_ids)} if item_ids else {}
    users = {u.id: u for u in await AccUser.filter(id__in=user_ids)} if user_ids else {}

    items_out = []
    for r in rows:
        title = None
        if r.target_type == ReportTargetType.ITEM and r.target_id in items:
            title = items[r.target_id].title
        elif r.target_type == ReportTargetType.USER and r.target_id in users:
            title = users[r.target_id].nickname
        data = report(
            r,
            reporter=reporters.get(r.reporter_id),
            handler=handlers.get(r.handler_id) if r.handler_id else None,
            target_title=title,
        )
        if r.target_type == ReportTargetType.USER and r.target_id in users:
            data["target_user"] = user_card(users[r.target_id])
        items_out.append(data)

    data = page_data(items_out, total, page, page_size)
    counts = {s.value: 0 for s in ReportStatus}
    for row in await GovReport.all().values("status"):
        key = str(row["status"])
        counts[key] = counts.get(key, 0) + 1
    data["counts"] = counts
    return data


async def handle_report(
    admin: AccUser, report_id: int, payload: ReportHandleIn, *, ip: str = ""
) -> dict[str, Any]:
    rp = await GovReport.get_or_none(id=report_id)
    if rp is None:
        raise not_found("举报工单不存在")
    if rp.status == ReportStatus.DONE and payload.status == "done":
        raise state_invalid("该工单已结案")

    rp.status = ReportStatus(payload.status)
    if payload.result:
        rp.result = payload.result
    if payload.status in (ReportStatus.DONE, ReportStatus.REJECTED):
        rp.handler_id = admin.id
        rp.handled_at = now()
    elif payload.status == ReportStatus.PROCESSING:
        rp.handler_id = admin.id

    async with in_transaction() as conn:
        await rp.save(using_db=conn)

        # 处置同时调整被举报方信用分
        if payload.credit_change and payload.status == ReportStatus.DONE:
            target_user_id = None
            if rp.target_type == ReportTargetType.USER:
                target_user_id = rp.target_id
            elif rp.target_type == ReportTargetType.ITEM:
                item = await GoodsItem.get_or_none(id=rp.target_id)
                target_user_id = item.seller_id if item else None

            if target_user_id:
                target = await AccUser.get_or_none(id=target_user_id)
                if target:
                    before = target.credit_score
                    after = max(0, min(100, before + payload.credit_change))
                    target.credit_score = after
                    await target.save(using_db=conn, update_fields=["credit_score", "updated_at"])
                    await GovCreditLog.create(
                        user_id=target.id,
                        change=after - before,
                        before_score=before,
                        after_score=after,
                        reason=f"举报处置：{rp.reason}",
                        source=CreditSource.REPORT,
                        source_id=rp.id,
                        operator_id=admin.id,
                        using_db=conn,
                    )

    await _log(
        admin,
        AdminModule.REPORT,
        "handle_report",
        target_type=rp.target_type,
        target_id=rp.target_id,
        detail=f"工单 #{rp.id} 置为 {payload.status}；结论：{payload.result or '—'}",
        ip=ip,
    )

    reporter = await AccUser.get_or_none(id=rp.reporter_id)
    handler = await AccUser.get_or_none(id=rp.handler_id) if rp.handler_id else None
    return report(rp, reporter=reporter, handler=handler)


# ---------------- 操作日志 ----------------
async def logs(
    *,
    module: str | None = None,
    admin_id: int | None = None,
    page: int,
    page_size: int,
    offset: int,
) -> dict[str, Any]:
    qs = SysAdminLog.all()
    if module:
        qs = qs.filter(module=module)
    if admin_id:
        qs = qs.filter(admin_id=admin_id)

    total = await qs.count()
    rows = await qs.order_by("-created_at").offset(offset).limit(page_size)
    ids = {r.admin_id for r in rows}
    admins = {u.id: u for u in await AccUser.filter(id__in=ids)} if ids else {}
    return page_data(
        [admin_log(r, admin=admins.get(r.admin_id)) for r in rows],
        total,
        page,
        page_size,
    )


async def log_action(
    admin: AccUser,
    module: AdminModule,
    action: str,
    *,
    target_type: str = "",
    target_id: int | None = None,
    detail: str = "",
    ip: str = "",
) -> None:
    """供分类维护等接口复用。"""
    await _log(
        admin,
        module,
        action,
        target_type=target_type,
        target_id=target_id,
        detail=detail,
        ip=ip,
    )
