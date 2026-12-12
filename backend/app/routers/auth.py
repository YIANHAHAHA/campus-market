"""认证与账号接口（API-01 ~ API-04、API-27）。"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.config import settings
from app.core.ratelimit import RateLimit
from app.core.response import ok
from app.deps import CurrentUser, client_ip
from app.schemas import ChangePasswordIn, LoginIn, ProfileUpdateIn, RegisterIn
from app.services import auth_service, user_service

router = APIRouter(tags=["认证与账号"])


def _raw_token(request: Request) -> str:
    auth = request.headers.get("Authorization", "")
    return auth[7:].strip() if auth.lower().startswith("bearer ") else ""


@router.post("/auth/register", summary="API-01 注册并核验学号与校园邮箱")
async def register(
    payload: RegisterIn,
    _: None = Depends(RateLimit("register", settings.RATE_LIMIT_STRICT)),
):
    data = await auth_service.register(payload)
    return ok(data, "注册成功")


@router.post("/auth/login", summary="API-02 学生登录，签发访问令牌")
async def login(
    payload: LoginIn,
    request: Request,
    _: None = Depends(RateLimit("login", settings.RATE_LIMIT_STRICT)),
):
    data = await auth_service.login(payload, ip=client_ip(request))
    return ok(data, "登录成功")


@router.post("/auth/logout", summary="API-03 退出登录并吊销令牌")
async def logout(request: Request):
    data = auth_service.logout(_raw_token(request))
    return ok(data, "已退出登录")


@router.get("/auth/me", summary="API-04 当前账号、核验状态与信用分")
async def me(user: CurrentUser):
    return ok(await auth_service.me(user))


@router.patch("/me", summary="API-27 修改昵称、简介与头像文字")
async def update_me(payload: ProfileUpdateIn, user: CurrentUser):
    return ok(await user_service.update_profile(user, payload), "资料已更新")


@router.post("/auth/password", summary="修改密码（辅助接口）")
async def change_password(payload: ChangePasswordIn, user: CurrentUser):
    data = await auth_service.change_password(user, payload.old_password, payload.new_password)
    return ok(data, "密码已修改")


@router.get("/auth/colleges", summary="二级学院清单（辅助接口）")
async def colleges():
    return ok({"items": await auth_service.colleges()})
