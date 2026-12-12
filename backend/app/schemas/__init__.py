"""请求体与查询参数的统一出口。"""

from app.schemas.auth import (
    AdminLoginIn,
    ChangePasswordIn,
    LoginIn,
    RegisterIn,
)
from app.schemas.interaction import (
    ConversationCreateIn,
    ItemReviewIn,
    MessageCreateIn,
    ProfileUpdateIn,
    ReportCreateIn,
    ReportHandleIn,
    ReviewCreateIn,
    TradeCreateIn,
    TradeUpdateIn,
)
from app.schemas.item import (
    CategoryCreateIn,
    CategoryUpdateIn,
    ItemCreateIn,
    ItemQuery,
    ItemStatusIn,
    ItemUpdateIn,
)

__all__ = [
    "RegisterIn",
    "LoginIn",
    "AdminLoginIn",
    "ChangePasswordIn",
    "ProfileUpdateIn",
    "ConversationCreateIn",
    "MessageCreateIn",
    "TradeCreateIn",
    "TradeUpdateIn",
    "ReviewCreateIn",
    "ReportCreateIn",
    "ReportHandleIn",
    "ItemReviewIn",
    "ItemCreateIn",
    "ItemUpdateIn",
    "ItemStatusIn",
    "ItemQuery",
    "CategoryCreateIn",
    "CategoryUpdateIn",
]
