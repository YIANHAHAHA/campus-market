"""举报接口（API-25 ~ API-26）。"""

from __future__ import annotations

from fastapi import APIRouter, Request

from app.core import idempotency
from app.core.response import ok
from app.deps import CurrentUser, Page
from app.schemas import ReportCreateIn
from app.services import report_service

router = APIRouter(tags=["举报"])


@router.post("/reports", summary="API-25 提交举报，重复工单拦截")
async def create_report(payload: ReportCreateIn, user: CurrentUser, request: Request):
    async def handler():
        return await report_service.create(user, payload)

    data = await idempotency.run_once(request, user.id, handler)
    return ok(data, "举报已提交，管理员会尽快处理")


@router.get("/me/reports", summary="API-26 我的举报与处置结论")
async def my_reports(page: Page, user: CurrentUser):
    return ok(await report_service.my_reports(user, page.page, page.page_size, page.offset))
