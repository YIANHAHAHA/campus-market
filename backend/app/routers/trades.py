"""交易与互评接口（API-20 ~ API-23）。"""

from __future__ import annotations

from fastapi import APIRouter, Query, Request

from app.core import idempotency
from app.core.response import ok
from app.deps import CurrentUser, Page
from app.schemas import ReviewCreateIn, TradeCreateIn, TradeUpdateIn
from app.services import trade_service

router = APIRouter(tags=["交易"])


@router.post("/trades", summary="API-20 登记交易意向并锁定商品")
async def create_trade(payload: TradeCreateIn, user: CurrentUser, request: Request):
    async def handler():
        return await trade_service.create_intent(user, payload)

    data = await idempotency.run_once(request, user.id, handler)
    return ok(data, "已登记意向，等待卖家确认")


@router.patch("/trades/{trade_id}", summary="API-21 确认成交、完成或取消")
async def update_trade(trade_id: int, payload: TradeUpdateIn, user: CurrentUser):
    data = await trade_service.update_trade(user, trade_id, payload)
    message = {
        "confirm": "已确认成交",
        "complete": "交易已完成",
        "cancel": "交易已取消",
    }.get(payload.action, "已更新")
    return ok(data, message)


@router.get("/me/trades", summary="API-22 我的交易（买入／卖出）")
async def my_trades(
    page: Page,
    user: CurrentUser,
    role: str = Query("all", pattern="^(all|buy|sell)$", description="all / buy / sell"),
):
    return ok(await trade_service.my_trades(user, role, page.page, page.page_size, page.offset))


@router.post("/reviews", summary="API-23 提交互评，每笔每人一次")
async def create_review(payload: ReviewCreateIn, user: CurrentUser, request: Request):
    async def handler():
        return await trade_service.create_review(user, payload)

    data = await idempotency.run_once(request, user.id, handler)
    return ok(data, "评价已提交")


@router.get("/me/credit-logs", summary="我的信用分变动流水（辅助接口）")
async def my_credit_logs(user: CurrentUser, limit: int = Query(20, ge=1, le=50)):
    return ok({"items": await trade_service.user_credit_logs(user, limit)})
