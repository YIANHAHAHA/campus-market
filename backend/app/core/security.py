"""密码哈希与 JWT 签发／校验。"""

from __future__ import annotations

import time
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
import jwt

from app.config import settings

# 令牌吊销表：jti → 过期时间戳。生产环境应换成 Redis，此处为单机实现。
_REVOKED: dict[str, float] = {}


def hash_password(raw: str) -> str:
    return bcrypt.hashpw(raw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(raw: str, hashed: str) -> bool:
    if not hashed:
        return False
    try:
        return bcrypt.checkpw(raw.encode("utf-8"), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_access_token(user_id: int, role: str) -> tuple[str, int]:
    """返回 (token, 有效期秒数)。管理员令牌有效期更短。"""
    minutes = (
        settings.ADMIN_TOKEN_EXPIRE_MINUTES
        if role == "admin"
        else settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=minutes)
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "role": role,
        "jti": uuid.uuid4().hex,
        "exp": expire,
        "iat": now,
    }
    token = jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)
    return token, minutes * 60


def decode_token(token: str) -> dict | None:
    try:
        payload = jwt.decode(
            token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM]
        )
    except jwt.PyJWTError:
        return None
    if payload.get("jti") and payload["jti"] in _REVOKED:
        return None
    return payload


def revoke_token(token: str) -> bool:
    """退出登录：把 jti 记入吊销表，直到其自然过期。"""
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET,
            algorithms=[settings.JWT_ALGORITHM],
            options={"verify_exp": False},
        )
    except jwt.PyJWTError:
        return False
    jti = payload.get("jti")
    if not jti:
        return False
    _REVOKED[jti] = float(payload.get("exp") or time.time() + 3600)
    _prune_revoked()
    return True


def _prune_revoked() -> None:
    now_ts = time.time()
    for jti in [k for k, exp in _REVOKED.items() if exp < now_ts]:
        _REVOKED.pop(jti, None)
