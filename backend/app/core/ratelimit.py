"""账号维度限流（5.2.5）。

- 已登录：按账号 60 次/分钟
- 匿名：按 IP 20 次/分钟
- 登录与发消息单独收紧到 10 次/分钟

单机内存实现，够课程项目与单实例部署使用；多实例部署应换成 Redis。
"""

from __future__ import annotations

import time
from collections import defaultdict, deque

from fastapi import Request

from app.config import settings
from app.core.errors import ApiError, ErrorCode
from app.core.security import decode_token

# (scope:kind, identity) → 最近若干次请求的时间戳
_BUCKETS: dict[tuple[str, str], deque[float]] = defaultdict(deque)


def _identity(request: Request) -> tuple[str, str]:
    """优先取令牌里的账号，取不到再退回客户端 IP。"""
    auth = request.headers.get("Authorization", "")
    if auth.lower().startswith("bearer "):
        payload = decode_token(auth[7:].strip())
        if payload and payload.get("sub"):
            return "user", str(payload["sub"])
    forwarded = request.headers.get("X-Forwarded-For", "")
    ip = forwarded.split(",")[0].strip() if forwarded else ""
    if not ip:
        ip = request.client.host if request.client else "unknown"
    return "ip", ip


class RateLimit:
    """依赖：`Depends(RateLimit("login", settings.RATE_LIMIT_STRICT))`。"""

    def __init__(self, scope: str, limit: int | None = None, window: int = 60) -> None:
        self.scope = scope
        self.limit = limit
        self.window = window

    async def __call__(self, request: Request) -> None:
        kind, who = _identity(request)
        limit = self.limit
        if limit is None:
            limit = (
                settings.RATE_LIMIT_USER if kind == "user" else settings.RATE_LIMIT_ANON
            )

        bucket = _BUCKETS[(f"{self.scope}:{kind}", who)]
        now_ts = time.time()
        boundary = now_ts - self.window
        while bucket and bucket[0] < boundary:
            bucket.popleft()

        if len(bucket) >= limit:
            retry_after = max(1, int(bucket[0] + self.window - now_ts) + 1)
            raise ApiError(
                ErrorCode.RATE_LIMITED,
                f"操作过于频繁，请 {retry_after} 秒后重试",
                headers={"Retry-After": str(retry_after)},
            )
        bucket.append(now_ts)

        # 顺手清理长期不用的桶，避免内存无限增长
        if len(_BUCKETS) > 4096:
            stale = [k for k, v in _BUCKETS.items() if not v or v[-1] < boundary]
            for k in stale:
                _BUCKETS.pop(k, None)


def reset() -> None:
    """测试用：清空所有计数。"""
    _BUCKETS.clear()
