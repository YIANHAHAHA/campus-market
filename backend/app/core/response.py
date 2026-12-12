"""统一响应结构（表 5-2）。

所有响应固定包含 code / message / requestId / data 四个顶层字段；
列表接口的 data 额外带 total / page / pageSize / items / serverTime。
"""

from __future__ import annotations

import uuid
from contextvars import ContextVar
from datetime import date, datetime
from decimal import Decimal
from typing import Any
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Asia/Shanghai")

# 由 RequestIdMiddleware 写入，供 ok() 读取
request_id_var: ContextVar[str] = ContextVar("request_id", default="")

# 与前端约定的时间格式：ISO 8601 带时区
ISO_FORMAT = "%Y-%m-%dT%H:%M:%S%z"


def new_request_id() -> str:
    return uuid.uuid4().hex[:16]


def now() -> datetime:
    """当前本地时间（naive，与 use_tz=False 的存储口径一致）。"""
    return datetime.now(TZ).replace(tzinfo=None)


def now_iso() -> str:
    return datetime.now(TZ).isoformat(timespec="seconds")


def iso(dt: datetime | date | None) -> str | None:
    """datetime → 2026-12-05T10:30:00+08:00；日期 → 2026-12-05。"""
    if dt is None:
        return None
    if isinstance(dt, datetime):
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=TZ)
        return dt.isoformat(timespec="seconds")
    return dt.isoformat()


def money(value: Decimal | float | int | None) -> str | None:
    """金额统一以字符串传输，保留两位小数，避免浮点误差。"""
    if value is None:
        return None
    return f"{Decimal(str(value)):.2f}"


def ok(data: Any = None, message: str = "ok") -> dict[str, Any]:
    return {
        "code": 0,
        "message": message,
        "requestId": request_id_var.get(),
        "data": data,
    }


def fail(code: int, message: str, request_id: str | None = None, data: Any = None) -> dict[str, Any]:
    return {
        "code": code,
        "message": message,
        "requestId": request_id if request_id is not None else request_id_var.get(),
        "data": data,
    }


def page_data(items: list[Any], total: int, page: int, page_size: int) -> dict[str, Any]:
    return {
        "total": total,
        "page": page,
        "pageSize": page_size,
        "items": items,
        "serverTime": now_iso(),
    }


def list_ok(items: list[Any]) -> dict[str, Any]:
    """不分页的列表响应，仍带 serverTime。"""
    return {"items": items, "serverTime": now_iso()}


def clamp_page(page: int, page_size: int, default: int, maximum: int) -> tuple[int, int]:
    """分页参数纠偏：page 从 1 起，pageSize 超上限按上限截断并回显。"""
    page = max(1, int(page or 1))
    page_size = int(page_size or default)
    if page_size <= 0:
        page_size = default
    page_size = min(page_size, maximum)
    return page, page_size
