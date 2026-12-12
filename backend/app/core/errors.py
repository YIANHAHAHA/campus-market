"""业务错误码与统一异常。

错误码五位：首位 4 客户端 / 5 服务端，第二位细分原因（0 参数、1 认证、3 权限、4 资源、9 限流），
后三位为具体错误。与文档表 5-3 一一对应。
"""

from __future__ import annotations

from typing import Any


class ErrorCode:
    OK = 0
    PARAM_INVALID = 40001      # 参数缺失或格式非法
    STATE_INVALID = 40002      # 当前状态不允许该操作
    UNAUTHORIZED = 40101       # 未登录或令牌失效
    FORBIDDEN = 40301          # 无权限：角色或归属不符
    NOT_FOUND = 40401          # 资源不存在或已删除
    CONFLICT = 40901           # 唯一约束冲突
    RATE_LIMITED = 42901       # 触发限流
    SERVER_ERROR = 50001       # 服务内部错误


# 错误码 → HTTP 状态码
HTTP_STATUS: dict[int, int] = {
    ErrorCode.OK: 200,
    ErrorCode.PARAM_INVALID: 400,
    ErrorCode.STATE_INVALID: 400,
    ErrorCode.UNAUTHORIZED: 401,
    ErrorCode.FORBIDDEN: 403,
    ErrorCode.NOT_FOUND: 404,
    ErrorCode.CONFLICT: 409,
    ErrorCode.RATE_LIMITED: 429,
    ErrorCode.SERVER_ERROR: 500,
}

# 错误码 → 默认文案
DEFAULT_MESSAGE: dict[int, str] = {
    ErrorCode.PARAM_INVALID: "参数缺失或格式非法",
    ErrorCode.STATE_INVALID: "当前状态不允许该操作",
    ErrorCode.UNAUTHORIZED: "未登录或登录已过期",
    ErrorCode.FORBIDDEN: "无权限执行该操作",
    ErrorCode.NOT_FOUND: "资源不存在或已删除",
    ErrorCode.CONFLICT: "数据已存在，请勿重复提交",
    ErrorCode.RATE_LIMITED: "操作过于频繁，请稍后再试",
    ErrorCode.SERVER_ERROR: "服务内部错误，请稍后重试",
}


class ApiError(Exception):
    """业务异常。在 service 层抛出，由全局处理器转成统一响应。"""

    def __init__(
        self,
        code: int,
        message: str | None = None,
        *,
        fields: dict[str, str] | None = None,
        headers: dict[str, str] | None = None,
        data: Any = None,
    ) -> None:
        self.code = code
        self.message = message or DEFAULT_MESSAGE.get(code, "请求失败")
        self.fields = fields
        self.headers = headers
        self.data = data
        super().__init__(self.message)

    @property
    def http_status(self) -> int:
        return HTTP_STATUS.get(self.code, 400)


# ---------- 便捷构造 ----------
def param_invalid(fields: dict[str, str], message: str = "参数缺失或格式非法") -> ApiError:
    return ApiError(ErrorCode.PARAM_INVALID, message, fields=fields)


def state_invalid(message: str) -> ApiError:
    return ApiError(ErrorCode.STATE_INVALID, message)


def unauthorized(message: str = "未登录或登录已过期") -> ApiError:
    return ApiError(ErrorCode.UNAUTHORIZED, message)


def forbidden(message: str = "无权限执行该操作") -> ApiError:
    return ApiError(ErrorCode.FORBIDDEN, message)


def not_found(message: str = "资源不存在或已删除") -> ApiError:
    return ApiError(ErrorCode.NOT_FOUND, message)


def conflict(message: str = "数据已存在，请勿重复提交") -> ApiError:
    return ApiError(ErrorCode.CONFLICT, message)
