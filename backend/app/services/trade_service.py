"""交易意向、成交与互评（UR-05 / FR-05）。

状态机：intent → confirmed → completed，intent/confirmed 可转 cancelled，
超过 TTL 未确认的 intent 由后台任务置为 expired。
"""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from tortoise.expressions import Q
from tortoise.transactions import in_transaction

from app.config import settings
from app.core.errors import conflict, forbidden, not_found, state_invalid
from app.core.response import now, page_data
from app.core.serializers import review, trade
from app.models import AccUser, GoodsItem, TradeOrder, TradeReview
from app.models.enums import CreditSource, ItemStatus, TradeStatus
from app.schemas import ReviewCreateIn, TradeCreateIn, TradeUpdateIn

# 进行中的交易状态
ACTIVE = (TradeStatus.INTENT, TradeStatus.CONFIRMED)


async def create_intent(user: AccUser, payload: TradeCreateIn) -> dict[str, Any]:
    """登记交易意向：商品置为已预订，其它买家不能再下单。"""
    item = await GoodsItem.get_or_none(id=payload.item_id, is_deleted=False)
    if item is None:
        raise not_found("商品不存在或已删除")
    if item.seller_id == user.id:
        raise state_invalid("不能购买自己发布的商品")
    if item.status != ItemStatus.ON_SALE:
        raise state_invalid("该商品当前不可交易，可能已被预订或下架")

    if await TradeOrder.exists(item_id=item.id, status__in=ACTIVE):
        raise conflict("该商品已有进行中的交易，请稍后再试")

    async with in_transaction() as conn:
        order = await TradeOrder.create(
            item_id=item.id,
            buyer_id=user.id,
            seller_id=item.seller_id,
            status=TradeStatus.INTENT,
            note=payload.note,
            using_db=conn,
        )
        await GoodsItem.filter(id=item.id).using_db(conn).update(status=ItemStatus.RESERVED)

    return await get_trade(user, order.id)


async def get_trade(user: AccUser, trade_id: int) -> dict[str, Any]:
    order = await TradeOrder.get_or_none(id=trade_id)
    if order is None:
        raise not_found("交易记录不存在")
    if user.id not in (order.buyer_id, order.seller_id) and user.role != "admin":
        raise forbidden("无权查看该交易")

    item = await GoodsItem.get_or_none(id=order.item_id)
    buyer = await AccUser.get_or_none(id=order.buyer_id)
    seller = await AccUser.get_or_none(id=order.seller_id)

    reviewed = await TradeReview.exists(trade_id=order.id, from_user_id=user.id)
    can_review = order.status == TradeStatus.COMPLETED and not reviewed
    return trade(
        order,
        item=item,
        buyer=buyer,
        seller=seller,
        reviewed=reviewed,
        can_review=can_review,
    )


async def update_trade(user: AccUser, trade_id: int, payload: TradeUpdateIn) -> dict[str, Any]:
    order = await TradeOrder.get_or_none(id=trade_id)
    if order is None:
        raise not_found("交易记录不存在")
    if user.id not in (order.buyer_id, order.seller_id):
        raise forbidden("无权操作该交易")

    action = payload.action
    is_seller = user.id == order.seller_id
    is_buyer = user.id == order.buyer_id

    if action == "confirm":
        if not is_seller:
            raise forbidden("仅卖家可确认成交")
        if order.status != TradeStatus.INTENT:
            raise state_invalid("只有意向登记中的交易可以确认")
        order.status = TradeStatus.CONFIRMED
        order.confirmed_at = now()
        if payload.note is not None:
            order.note = payload.note

    elif action == "complete":
        if order.status != TradeStatus.CONFIRMED:
            raise state_invalid("只有已确认的交易可以完成交割")
        order.status = TradeStatus.COMPLETED
        order.completed_at = now()
        async with in_transaction() as conn:
            await order.save(using_db=conn, update_fields=["status", "completed_at", "updated_at"])
            await GoodsItem.filter(id=order.item_id).using_db(conn).update(
                status=ItemStatus.SOLD
            )
        await _adjust_credit(
            order.seller_id, +1, "交易顺利完成", CreditSource.TRADE, order.id
        )
        await _adjust_credit(
            order.buyer_id, +1, "交易顺利完成", CreditSource.TRADE, order.id
        )
        return await get_trade(user, order.id)

    elif action == "cancel":
        if order.status not in ACTIVE:
            raise state_invalid("该交易已结束，无法取消")
        order.status = TradeStatus.CANCELLED
        order.cancelled_at = now()
        order.cancel_reason = payload.cancel_reason or ("买家取消" if is_buyer else "卖家取消")
        async with in_transaction() as conn:
            await order.save(
                using_db=conn,
                update_fields=["status", "cancelled_at", "cancel_reason", "updated_at"],
            )
            # 商品回到在售，重新开放给其他买家
            await GoodsItem.filter(
                id=order.item_id, status=ItemStatus.RESERVED
            ).using_db(conn).update(status=ItemStatus.ON_SALE, published_at=now())
        return await get_trade(user, order.id)

    await order.save()
    return await get_trade(user, order.id)


async def my_trades(
    user: AccUser, role: str, page: int, page_size: int, offset: int
) -> dict[str, Any]:
    qs = TradeOrder.all()
    if role == "buy":
        qs = qs.filter(buyer_id=user.id)
    elif role == "sell":
        qs = qs.filter(seller_id=user.id)
    else:
        qs = qs.filter(Q(buyer_id=user.id) | Q(seller_id=user.id))

    total = await qs.count()
    rows = await qs.order_by("-created_at").offset(offset).limit(page_size)

    item_ids = {r.item_id for r in rows}
    items = {i.id: i for i in await GoodsItem.filter(id__in=item_ids)}
    peer_ids = set()
    for r in rows:
        peer_ids.add(r.seller_id if r.buyer_id == user.id else r.buyer_id)
    peers = {u.id: u for u in await AccUser.filter(id__in=peer_ids)}

    my_reviews = {
        rv.trade_id: rv
        for rv in await TradeReview.filter(from_user_id=user.id, trade_id__in=[r.id for r in rows])
    } if rows else {}
    peer_reviews = {
        rv.trade_id: rv
        for rv in await TradeReview.filter(to_user_id=user.id, trade_id__in=[r.id for r in rows])
    } if rows else {}

    result = []
    for r in rows:
        is_buyer = r.buyer_id == user.id
        peer = peers.get(r.seller_id if is_buyer else r.buyer_id)
        data = trade(
            r,
            item=items.get(r.item_id),
            buyer=peer if is_buyer else None,
            seller=None if is_buyer else peer,
            reviewed=r.id in my_reviews,
            can_review=r.status == TradeStatus.COMPLETED and r.id not in my_reviews,
        )
        # 双方互评内容一次性带出，前端「交易与评价」页无需再查评价表
        if r.id in my_reviews:
            data["my_review"] = review(my_reviews[r.id])
        if r.id in peer_reviews:
            data["peer_review"] = review(peer_reviews[r.id])
        result.append(data)

    data = page_data(result, total, page, page_size)
    counts = {s.value: 0 for s in TradeStatus}
    for row in await qs.values("status"):
        counts[str(row["status"])] = counts.get(str(row["status"]), 0) + 1
    data["counts"] = counts
    return data


async def create_review(user: AccUser, payload: ReviewCreateIn) -> dict[str, Any]:
    """互评：仅已完成交易、每笔每人一次。"""
    order = await TradeOrder.get_or_none(id=payload.trade_id)
    if order is None:
        raise not_found("交易记录不存在")
    if user.id not in (order.buyer_id, order.seller_id):
        raise forbidden("只有交易双方可以评价")
    if order.status != TradeStatus.COMPLETED:
        raise state_invalid("交易完成后才能评价")

    if await TradeReview.exists(trade_id=order.id, from_user_id=user.id):
        raise conflict("你已评价过这笔交易")

    to_user_id = order.seller_id if user.id == order.buyer_id else order.buyer_id
    rv = await TradeReview.create(
        trade_id=order.id,
        from_user_id=user.id,
        to_user_id=to_user_id,
        rating=payload.rating,
        content=payload.content,
        tags=",".join(payload.tags),
    )

    # 评分映射到信用分：5 星 +1，2 星 -2，1 星 -3，3~4 星不变
    delta = {5: 1, 4: 0, 3: 0, 2: -2, 1: -3}.get(payload.rating, 0)
    if delta:
        await _adjust_credit(
            to_user_id, delta, f"收到 {payload.rating} 星评价", CreditSource.REVIEW, rv.id
        )

    author = await AccUser.get_or_none(id=user.id)
    return review(rv, from_user=author)


async def _adjust_credit(
    user_id: int, delta: int, reason: str, source: CreditSource, source_id: int | None
) -> int:
    """调整信用分并写流水，分数钳制在 0~100。"""
    from app.models import GovCreditLog

    user = await AccUser.get_or_none(id=user_id)
    if user is None:
        return 0
    before = user.credit_score
    after = max(0, min(100, before + delta))
    if after != before:
        user.credit_score = after
        await user.save(update_fields=["credit_score", "updated_at"])
    await GovCreditLog.create(
        user_id=user_id,
        change=after - before,
        before_score=before,
        after_score=after,
        reason=reason,
        source=source,
        source_id=source_id,
    )
    return after


async def expire_stale_trades() -> int:
    """把超过 TTL 仍未确认的意向置为失效，并释放商品。"""
    deadline = now() - timedelta(hours=settings.TRADE_INTENT_TTL_HOURS)
    stale = await TradeOrder.filter(status=TradeStatus.INTENT, created_at__lt=deadline)
    count = 0
    for order in stale:
        order.status = TradeStatus.EXPIRED
        order.cancelled_at = now()
        order.cancel_reason = "超时未确认，自动失效"
        await order.save(update_fields=["status", "cancelled_at", "cancel_reason", "updated_at"])
        await GoodsItem.filter(id=order.item_id, status=ItemStatus.RESERVED).update(
            status=ItemStatus.ON_SALE, published_at=now()
        )
        count += 1
    return count


async def user_credit_logs(user: AccUser, limit: int = 20) -> list[dict[str, Any]]:
    from app.core.serializers import credit_log
    from app.models import GovCreditLog

    rows = await GovCreditLog.filter(user_id=user.id).order_by("-created_at").limit(limit)
    return [credit_log(r) for r in rows]
