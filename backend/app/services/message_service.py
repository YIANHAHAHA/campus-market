"""站内私信（UR-04 / FR-04）。"""

from __future__ import annotations

from typing import Any

from tortoise.expressions import Q
from tortoise.transactions import in_transaction

from app.core.errors import forbidden, not_found, state_invalid
from app.core.response import now, now_iso, page_data
from app.core.serializers import conversation, message
from app.models import AccUser, GoodsItem, MsgConversation, MsgMessage
from app.models.enums import ItemStatus
from app.schemas import ConversationCreateIn, MessageCreateIn

# 可发起私信的商品状态：已下架、待审核的商品不开放沟通
CHATTABLE = (ItemStatus.ON_SALE, ItemStatus.RESERVED, ItemStatus.SOLD)


async def list_conversations(user: AccUser) -> dict[str, Any]:
    rows = (
        await MsgConversation.filter(Q(buyer_id=user.id) | Q(seller_id=user.id))
        .order_by("-last_message_at", "-id")
        .limit(100)
    )
    if not rows:
        return {"items": [], "unread": 0}

    item_ids = {c.item_id for c in rows}
    peer_ids = set()
    for c in rows:
        peer_ids.add(c.seller_id if c.buyer_id == user.id else c.buyer_id)

    items = {i.id: i for i in await GoodsItem.filter(id__in=item_ids)}
    peers = {u.id: u for u in await AccUser.filter(id__in=peer_ids)}

    result = []
    unread_total = 0
    for c in rows:
        is_buyer = c.buyer_id == user.id
        unread = c.buyer_unread if is_buyer else c.seller_unread
        unread_total += unread
        peer_id = c.seller_id if is_buyer else c.buyer_id
        result.append(
            conversation(
                c,
                item=items.get(c.item_id),
                peer=peers.get(peer_id),
                unread=unread,
            )
        )
    return {"items": result, "unread": unread_total, "serverTime": now_iso()}


async def create_conversation(user: AccUser, payload: ConversationCreateIn) -> dict[str, Any]:
    """按商品创建或复用会话：同一买家对同一商品只会有一条。"""
    item = await GoodsItem.get_or_none(id=payload.item_id, is_deleted=False)
    if item is None:
        raise not_found("商品不存在或已删除")
    if item.seller_id == user.id:
        raise state_invalid("不能与自己发起会话")
    if item.status not in CHATTABLE:
        raise state_invalid("该商品当前状态暂不支持沟通")

    conv = await MsgConversation.get_or_none(
        item_id=item.id, buyer_id=user.id, seller_id=item.seller_id
    )
    if conv is None:
        conv = await MsgConversation.create(
            item_id=item.id,
            buyer_id=user.id,
            seller_id=item.seller_id,
            last_message="",
            last_message_at=now(),
        )

    peer = await AccUser.get_or_none(id=item.seller_id)
    return conversation(conv, item=item, peer=peer, unread=conv.buyer_unread)


async def _get_conversation_for(user: AccUser, conversation_id: int) -> MsgConversation:
    conv = await MsgConversation.get_or_none(id=conversation_id)
    if conv is None:
        raise not_found("会话不存在")
    if user.id not in (conv.buyer_id, conv.seller_id):
        raise forbidden("无权查看该会话")
    return conv


async def list_messages(
    user: AccUser, conversation_id: int, page: int, page_size: int, offset: int
) -> dict[str, Any]:
    conv = await _get_conversation_for(user, conversation_id)
    qs = MsgMessage.filter(conversation_id=conv.id)
    total = await qs.count()
    # 按时间升序分页：先取最近 N 条，再反转为升序
    rows = await qs.order_by("-created_at", "-id").offset(offset).limit(page_size)
    items = [message(m) for m in reversed(rows)]

    item = await GoodsItem.get_or_none(id=conv.item_id)
    peer_id = conv.seller_id if user.id == conv.buyer_id else conv.buyer_id
    peer = await AccUser.get_or_none(id=peer_id)

    data = page_data(items, total, page, page_size)
    data["conversation"] = conversation(
        conv,
        item=item,
        peer=peer,
        unread=conv.buyer_unread if user.id == conv.buyer_id else conv.seller_unread,
    )
    return data


async def send_message(
    user: AccUser, conversation_id: int, payload: MessageCreateIn
) -> dict[str, Any]:
    conv = await _get_conversation_for(user, conversation_id)
    is_buyer = user.id == conv.buyer_id

    async with in_transaction() as conn:
        msg = await MsgMessage.create(
            conversation_id=conv.id,
            sender_id=user.id,
            content=payload.content,
            is_read=False,
            using_db=conn,
        )
        conv.last_message = payload.content[:120]
        conv.last_message_at = now()
        if is_buyer:
            conv.seller_unread = conv.seller_unread + 1
        else:
            conv.buyer_unread = conv.buyer_unread + 1
        await conv.save(
            using_db=conn,
            update_fields=["last_message", "last_message_at", "seller_unread", "buyer_unread", "updated_at"],
        )

    return message(msg)


async def mark_read(user: AccUser, conversation_id: int) -> dict[str, Any]:
    """标记会话已读：把自己一侧的未读数清零，并把对方发的消息置为已读。"""
    conv = await _get_conversation_for(user, conversation_id)
    is_buyer = user.id == conv.buyer_id

    async with in_transaction() as conn:
        await MsgMessage.filter(conversation_id=conv.id, is_read=False).exclude(
            sender_id=user.id
        ).using_db(conn).update(is_read=True)

        if is_buyer:
            conv.buyer_unread = 0
            await conv.save(using_db=conn, update_fields=["buyer_unread", "updated_at"])
        else:
            conv.seller_unread = 0
            await conv.save(using_db=conn, update_fields=["seller_unread", "updated_at"])

    return {
        "conversation_id": conv.id,
        "buyer_unread": conv.buyer_unread,
        "seller_unread": conv.seller_unread,
    }


async def unread_count(user: AccUser) -> int:
    rows = await MsgConversation.filter(
        Q(buyer_id=user.id) | Q(seller_id=user.id)
    ).values("buyer_id", "buyer_unread", "seller_unread")
    total = 0
    for r in rows:
        total += r["buyer_unread"] if r["buyer_id"] == user.id else r["seller_unread"]
    return total
