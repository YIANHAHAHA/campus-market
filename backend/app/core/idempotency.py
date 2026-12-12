"""写接口幂等（5.2.5）。

客户端以 X-Request-Id 作为幂等键，同一键 10 分钟内重复提交直接返回首次结果。
收藏、意向登记、评价与举报依赖该机制防重复。
"""

from __future__ import annotations

import time
from typing import Any, Awaitable, Callable

from fastapi import Request

from app.config import settings

# (user_id, request_id, method, path) → (过期时间戳, 首次结果)
_STORE: dict[tuple, tuple[float, Any]] = {}
_MAX_ENTRIES = 2048


def _key(request: Request, user_id: int | None) -> tuple | None:
    rid = request.headers.get("X-Request-Id", "").strip()
    if not rid:
        return None
    return (user_id, rid, request.method, request.url.path)


async def run_once(
    request: Request,
    user_id: int | None,
    handler: Callable[[], Awaitable[Any]],
) -> Any:
    """有幂等键则复用首次结果，没有则直接执行。"""
    key = _key(request, user_id)
    if key is None:
        return await handler()

    now_ts = time.time()
    hit = _STORE.get(key)
    if hit and hit[0] > now_ts:
        return hit[1]

    result = await handler()
    _STORE[key] = (now_ts + settings.IDEMPOTENCY_TTL_SECONDS, result)

    if len(_STORE) > _MAX_ENTRIES:
        for k in [k for k, v in _STORE.items() if v[0] < now_ts]:
            _STORE.pop(k, None)
    return result


def reset() -> None:
    """测试用：清空幂等缓存。"""
    _STORE.clear()
