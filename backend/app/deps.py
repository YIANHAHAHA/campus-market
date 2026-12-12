"""FastAPI 依赖：当前用户、管理员、分页参数、客户端 IP。"""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends, Query, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings
from app.core import security
from app.core.errors import forbidden, unauthorized
from app.core.response import clamp_page
from app.models import AccUser
from app.models.enums import UserRole, UserStatus

bearer = HTTPBearer(auto_error=False, description="Bearer <access_token>")


async def _resolve_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None,
) -> AccUser:
    if credentials is None or not credentials.credentials:
        raise unauthorized("缺少访问令牌，请先登录")
    payload = security.decode_token(credentials.credentials)
    if not payload or not payload.get("sub"):
        raise unauthorized("登录已过期，请重新登录")
    user = await AccUser.get_or_none(id=int(payload["sub"]), is_deleted=False)
    if user is None:
        raise unauthorized("账号不存在或已注销")
    if user.status == UserStatus.BANNED:
        raise forbidden("账号已被封禁，如有疑问请联系管理员")
    request.state.user = user
    return user


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> AccUser:
    """学生端接口：需要有效令牌。"""
    return await _resolve_user(request, credentials)


async def get_current_admin(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> AccUser:
    """管理端接口：令牌角色必须为 admin，否则 40301。"""
    user = await _resolve_user(request, credentials)
    if user.role != UserRole.ADMIN:
        raise forbidden("该操作仅限管理员")
    return user


async def get_optional_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> AccUser | None:
    """匿名可访问但登录后有额外信息的接口（如商品详情里的收藏态）。"""
    if credentials is None:
        return None
    payload = security.decode_token(credentials.credentials)
    if not payload or not payload.get("sub"):
        return None
    return await AccUser.get_or_none(id=int(payload["sub"]), is_deleted=False)


class Pagination:
    """分页参数：page 从 1 起，pageSize 默认 20、上限 50。"""

    def __init__(
        self,
        page: int = Query(1, ge=1, description="页码，从 1 起"),
        page_size: int = Query(
            settings.PAGE_SIZE_DEFAULT,
            ge=1,
            le=settings.PAGE_SIZE_MAX,
            alias="pageSize",
            description="每页条数，上限 50",
        ),
    ) -> None:
        self.page, self.page_size = clamp_page(
            page, page_size, settings.PAGE_SIZE_DEFAULT, settings.PAGE_SIZE_MAX
        )

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For", "")
    if forwarded:
        return forwarded.split(",")[0].strip()[:45]
    return (request.client.host if request.client else "")[:45]


CurrentUser = Annotated[AccUser, Depends(get_current_user)]
CurrentAdmin = Annotated[AccUser, Depends(get_current_admin)]
OptionalUser = Annotated[AccUser | None, Depends(get_optional_user)]
Page = Annotated[Pagination, Depends(Pagination)]
ClientIP = Annotated[str, Depends(client_ip)]
