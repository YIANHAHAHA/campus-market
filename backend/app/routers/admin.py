"""管理端接口（API-28 ~ API-37）。

所有接口在依赖层完成 role=admin 的二次校验，越权一律 40301。
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request

from app.config import settings
from app.core.ratelimit import RateLimit
from app.core.response import ok
from app.deps import ClientIP, CurrentAdmin, Page, client_ip
from app.models.enums import AdminModule
from app.schemas import (
    AdminLoginIn,
    CategoryCreateIn,
    CategoryUpdateIn,
    ItemReviewIn,
    ReportHandleIn,
)
from app.services import admin_service, auth_service, category_service, stats_service

router = APIRouter(prefix="/admin", tags=["管理端"])


@router.post("/auth/login", summary="API-28 管理员登录，签发管理员令牌")
async def admin_login(
    payload: AdminLoginIn,
    _: None = Depends(RateLimit("admin_login", settings.RATE_LIMIT_STRICT)),
):
    data = await auth_service.admin_login(payload)
    return ok(data, "登录成功")


@router.get("/auth/me", summary="管理端当前账号（辅助接口）")
async def admin_me(admin: CurrentAdmin):
    return ok(await auth_service.me(admin))


# ---------------- 商品审核 ----------------
@router.get("/items", summary="API-29 审核队列，支持状态与超时筛选")
async def review_queue(
    page: Page,
    admin: CurrentAdmin,
    status: str | None = Query("pending", max_length=16, description="留空则返回待审/在售/驳回"),
    timeout_only: bool = Query(False, alias="timeoutOnly", description="只看超时未审"),
    keyword: str | None = Query(None, max_length=60),
):
    return ok(
        await admin_service.review_queue(
            status=status,
            timeout_only=timeout_only,
            keyword=keyword,
            page=page.page,
            page_size=page.page_size,
            offset=page.offset,
        )
    )


@router.post("/items/{item_id}/review", summary="API-30 审核通过或驳回并留痕")
async def review_item(item_id: int, payload: ItemReviewIn, admin: CurrentAdmin, ip: ClientIP):
    data = await admin_service.review_item(admin, item_id, payload, ip=ip)
    return ok(data, "已通过审核" if payload.action == "approve" else "已驳回")


@router.get("/items/{item_id}/audits", summary="商品审核留痕（辅助接口）")
async def item_audits(item_id: int, admin: CurrentAdmin):
    return ok({"items": await admin_service.item_audits(item_id)})


# ---------------- 举报处置 ----------------
@router.get("/reports", summary="API-31 举报工单列表与详情")
async def report_queue(
    page: Page,
    admin: CurrentAdmin,
    status: str | None = Query(None, max_length=16),
    target_type: str | None = Query(None, alias="targetType", max_length=16),
):
    return ok(
        await admin_service.report_queue(
            status=status,
            target_type=target_type,
            page=page.page,
            page_size=page.page_size,
            offset=page.offset,
        )
    )


@router.patch("/reports/{report_id}", summary="API-32 受理、处置与结论反馈")
async def handle_report(report_id: int, payload: ReportHandleIn, admin: CurrentAdmin, ip: ClientIP):
    data = await admin_service.handle_report(admin, report_id, payload, ip=ip)
    return ok(data, "工单已更新")


# ---------------- 分类维护 ----------------
@router.get("/categories", summary="API-33 分类列表，含停用项")
async def admin_categories(admin: CurrentAdmin):
    return ok({"items": await category_service.list_all()})


@router.post("/categories", summary="API-34 新增分类")
async def create_category(payload: CategoryCreateIn, admin: CurrentAdmin, ip: ClientIP):
    data = await category_service.create(payload)
    await admin_service.log_action(
        admin,
        AdminModule.CATEGORY,
        "create_category",
        target_type="category",
        target_id=data["id"],
        detail=f"新增分类「{payload.name}」",
        ip=ip,
    )
    return ok(data, "分类已创建")


@router.patch("/categories/{category_id}", summary="API-35 改名、图标、排序与启停")
async def update_category(
    category_id: int, payload: CategoryUpdateIn, admin: CurrentAdmin, ip: ClientIP
):
    data = await category_service.update(category_id, payload)
    await admin_service.log_action(
        admin,
        AdminModule.CATEGORY,
        "update_category",
        target_type="category",
        target_id=category_id,
        detail=f"更新分类「{data['name']}」：{payload.model_dump(exclude_unset=True)}",
        ip=ip,
    )
    return ok(data, "分类已更新")


# ---------------- 统计与日志 ----------------
@router.get("/stats", summary="API-36 运营统计聚合")
async def stats(
    admin: CurrentAdmin,
    scope: str = Query("full", pattern="^(full|overview|trend|categories|hot|sla|reasons)$"),
    days: int = Query(7, ge=1, le=30),
):
    if scope == "overview":
        data = await stats_service.overview()
    elif scope == "trend":
        data = await stats_service.trend(days)
    elif scope == "categories":
        data = await stats_service.categories()
    elif scope == "hot":
        data = await stats_service.hot_items()
    elif scope == "sla":
        data = await stats_service.review_sla(days)
    elif scope == "reasons":
        data = await stats_service.report_reasons()
    else:
        data = await stats_service.full()
    return ok(data)


@router.get("/logs", summary="API-37 管理操作日志")
async def logs(
    page: Page,
    admin: CurrentAdmin,
    module: str | None = Query(None, max_length=16),
    admin_id: int | None = Query(None, alias="adminId", ge=1),
):
    return ok(
        await admin_service.logs(
            module=module,
            admin_id=admin_id,
            page=page.page,
            page_size=page.page_size,
            offset=page.offset,
        )
    )


@router.get("/users", summary="用户检索（辅助接口，用于举报处置定位）")
async def search_users(
    admin: CurrentAdmin,
    keyword: str = Query("", max_length=32),
    limit: int = Query(10, ge=1, le=50),
):
    from app.services import user_service

    return ok({"items": await user_service.search_users(keyword, limit)})


__all__ = ["router", "client_ip"]
