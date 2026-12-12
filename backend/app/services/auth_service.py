"""账号与身份认证（UR-01 / FR-01）。"""

from __future__ import annotations

from typing import Any

from tortoise.expressions import Q

from app.core import security
from app.core.constants import COLLEGES
from app.core.errors import conflict, forbidden, param_invalid, unauthorized
from app.core.response import now
from app.core.serializers import user_self
from app.models import AccUser, AccVerify, GoodsFavorite, GoodsItem, TradeOrder
from app.models.enums import UserRole, UserStatus, VerifyMethod, VerifyStatus
from app.schemas import AdminLoginIn, LoginIn, RegisterIn


async def register(payload: RegisterIn) -> dict[str, Any]:
    """注册：一学号一账号、一邮箱一账号，核验通过后直接签发令牌。"""
    exists = await AccUser.filter(
        Q(student_no=payload.student_no) | Q(email=payload.email)
    ).first()
    if exists is not None:
        if exists.student_no == payload.student_no:
            raise conflict("该学号已注册，请直接登录")
        raise conflict("该邮箱已被使用，请更换后重试")

    user = await AccUser.create(
        student_no=payload.student_no,
        real_name=payload.real_name,
        nickname=payload.nickname,
        email=payload.email,
        password_hash=security.hash_password(payload.password),
        college=payload.college,
        grade=payload.grade or "—",
        trade_place=payload.trade_place or "",
        avatar_text=payload.nickname[:1],
        credit_score=100,
        role=UserRole.STUDENT,
        status=UserStatus.ACTIVE,
        verified=True,
    )

    # 核验留痕：学号 + 校园邮箱匹配成功
    await AccVerify.create(
        user_id=user.id,
        student_no=payload.student_no,
        email=payload.email,
        method=VerifyMethod.STUDENT_NO_EMAIL,
        status=VerifyStatus.PASSED,
        remark="学号与校园邮箱域名匹配，自动通过",
        verified_at=now(),
    )

    token, expires_in = security.create_access_token(user.id, user.role)
    return {"token": token, "expiresIn": expires_in, "user": user_self(user)}


async def _find_account(account: str) -> AccUser | None:
    """按「学号或校园邮箱」查账号。

    不能写成 ``Q(student_no=account) | Q(email=account)``：一旦 account 是邮箱，
    它也会被塞进 student_no 字段（max_length=20）做值校验，Tortoise 直接抛
    ValidationError 变成 500。所以按 '@' 分流，并先按字段上限挡掉超长输入。
    """
    account = (account or "").strip()
    if not account:
        return None

    fields_map = AccUser._meta.fields_map
    if "@" in account:
        limit = getattr(fields_map["email"], "max_length", 255) or 255
        if len(account) > limit:
            return None
        return await AccUser.filter(email=account, is_deleted=False).first()

    limit = getattr(fields_map["student_no"], "max_length", 255) or 255
    if len(account) > limit:
        return None
    return await AccUser.filter(student_no=account, is_deleted=False).first()


async def login(payload: LoginIn, *, ip: str = "") -> dict[str, Any]:
    """学生登录。管理员账号走独立入口，此处明确拒绝。"""
    user = await _find_account(payload.student_no)
    if user is None or not security.verify_password(payload.password, user.password_hash):
        # 不区分「账号不存在」与「密码错误」，避免账号枚举
        raise unauthorized("学号或密码错误")

    if user.role == UserRole.ADMIN:
        raise forbidden("该账号为管理员账号，请从管理端入口登录")
    if user.status == UserStatus.BANNED:
        raise forbidden("账号已被封禁，如有疑问请联系管理员")

    user.last_login_at = now()
    await user.save(update_fields=["last_login_at", "updated_at"])

    token, expires_in = security.create_access_token(user.id, user.role)
    return {"token": token, "expiresIn": expires_in, "user": user_self(user)}


async def admin_login(payload: AdminLoginIn) -> dict[str, Any]:
    """管理端登录：角色必须为 admin，学生账号明确拒绝。"""
    user = await _find_account(payload.student_no)
    if user is None or not security.verify_password(payload.password, user.password_hash):
        raise unauthorized("账号或密码错误")

    if user.role != UserRole.ADMIN:
        raise forbidden("该账号为学生账号，无管理权限，请从学生入口登录")

    user.last_login_at = now()
    await user.save(update_fields=["last_login_at", "updated_at"])

    token, expires_in = security.create_access_token(user.id, user.role)
    return {"token": token, "expiresIn": expires_in, "user": user_self(user)}


def logout(token: str) -> dict[str, Any]:
    security.revoke_token(token)
    return {"revoked": True}


async def me(user: AccUser) -> dict[str, Any]:
    """当前账号 + 核验状态 + 信用分 + 三个计数。"""
    verify = (
        await AccVerify.filter(user_id=user.id, status=VerifyStatus.PASSED)
        .order_by("-created_at")
        .first()
    )
    data = user_self(user)
    data["verify"] = (
        {
            "status": verify.status,
            "method": verify.method,
            "verified_at": verify.verified_at.isoformat(timespec="seconds")
            if verify.verified_at
            else None,
        }
        if verify
        else None
    )
    data["stats"] = {
        "items": await GoodsItem.filter(seller_id=user.id, is_deleted=False).count(),
        "favorites": await GoodsFavorite.filter(user_id=user.id).count(),
        "trades": await TradeOrder.filter(
            Q(buyer_id=user.id) | Q(seller_id=user.id)
        ).count(),
    }
    return data


async def change_password(user: AccUser, old: str, new: str) -> dict[str, Any]:
    # 原密码错误属于参数校验失败（40001），不能用 40101：
    # 40101 在前端约定为「令牌失效」，会触发全局登出，用户会被踢出当前会话。
    if not security.verify_password(old, user.password_hash):
        raise param_invalid({"old_password": "原密码不正确"}, "原密码不正确")
    user.password_hash = security.hash_password(new)
    await user.save(update_fields=["password_hash", "updated_at"])
    return {"changed": True}


async def colleges() -> list[str]:
    return list(COLLEGES)
