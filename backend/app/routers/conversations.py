"""站内私信接口（API-15 ~ API-19）。"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.config import settings
from app.core.ratelimit import RateLimit
from app.core.response import ok
from app.deps import CurrentUser, Page
from app.schemas import ConversationCreateIn, MessageCreateIn
from app.services import message_service

router = APIRouter(tags=["私信"])


@router.get("/conversations", summary="API-15 会话列表与未读数")
async def list_conversations(user: CurrentUser):
    return ok(await message_service.list_conversations(user))


@router.post("/conversations", summary="API-16 按商品创建或复用会话")
async def create_conversation(payload: ConversationCreateIn, user: CurrentUser):
    return ok(await message_service.create_conversation(user, payload))


@router.get("/conversations/{conversation_id}/messages", summary="API-17 按时间升序分页拉取消息")
async def list_messages(conversation_id: int, page: Page, user: CurrentUser):
    data = await message_service.list_messages(
        user, conversation_id, page.page, page.page_size, page.offset
    )
    return ok(data)


@router.post("/conversations/{conversation_id}/messages", summary="API-18 发送消息")
async def send_message(
    conversation_id: int,
    payload: MessageCreateIn,
    user: CurrentUser,
    request: Request,
    _: None = Depends(RateLimit("message", settings.RATE_LIMIT_STRICT)),
):
    data = await message_service.send_message(user, conversation_id, payload)
    return ok(data, "已发送")


@router.post("/conversations/{conversation_id}/read", summary="API-19 标记会话已读并清零未读数")
async def mark_read(conversation_id: int, user: CurrentUser):
    return ok(await message_service.mark_read(user, conversation_id))
