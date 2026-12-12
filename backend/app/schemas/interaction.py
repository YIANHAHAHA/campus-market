"""私信、交易、评价、举报、资料修改相关请求体。"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.core.constants import COLLEGES, PLACES, REPORT_REASONS, REVIEW_TAGS

TradeAction = Literal["confirm", "complete", "cancel"]
ReportTargetType = Literal["item", "user"]
ReportHandleStatus = Literal["processing", "done", "rejected"]


# ---------------- 资料 ----------------
class ProfileUpdateIn(BaseModel):
    nickname: str | None = Field(None, min_length=1, max_length=32)
    bio: str | None = Field(None, max_length=255)
    avatar_text: str | None = Field(None, max_length=4)
    college: str | None = None
    grade: str | None = Field(None, max_length=16)
    trade_place: str | None = Field(None, max_length=64)

    @field_validator("college")
    @classmethod
    def _check_college(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        if v not in COLLEGES:
            raise ValueError("请选择有效的二级学院")
        return v

    @field_validator("trade_place")
    @classmethod
    def _check_place(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        if not v:
            return ""
        if v not in PLACES and len(v) > 64:
            raise ValueError("自定义地点不超过 64 字")
        return v


# ---------------- 私信 ----------------
class ConversationCreateIn(BaseModel):
    item_id: int = Field(..., ge=1, description="围绕哪个商品发起会话")


class MessageCreateIn(BaseModel):
    content: str = Field(..., min_length=1, max_length=1000)

    @field_validator("content")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("消息内容不能为空")
        return v


# ---------------- 交易 ----------------
class TradeCreateIn(BaseModel):
    item_id: int = Field(..., ge=1)
    note: str = Field("", max_length=255, description="约定时间地点等备注")


class TradeUpdateIn(BaseModel):
    action: TradeAction = Field(..., description="confirm 确认成交 / complete 完成交割 / cancel 取消")
    note: str | None = Field(None, max_length=255)
    cancel_reason: str = Field("", max_length=255)


class ReviewCreateIn(BaseModel):
    trade_id: int = Field(..., ge=1)
    rating: int = Field(..., ge=1, le=5)
    content: str = Field("", max_length=500)
    tags: list[str] = Field(default_factory=list)

    @field_validator("tags")
    @classmethod
    def _check_tags(cls, v: list[str]) -> list[str]:
        cleaned = []
        for t in v:
            t = (t or "").strip()
            if not t:
                continue
            if t not in REVIEW_TAGS:
                raise ValueError(f"标签须为：{'、'.join(REVIEW_TAGS)}")
            if t not in cleaned:
                cleaned.append(t)
        return cleaned[:5]


# ---------------- 举报 ----------------
class ReportCreateIn(BaseModel):
    target_type: ReportTargetType = Field(..., description="item 商品 / user 用户")
    target_id: int = Field(..., ge=1)
    reason: str = Field(..., description="举报理由")
    detail: str = Field("", max_length=500)

    @field_validator("reason")
    @classmethod
    def _check_reason(cls, v: str) -> str:
        v = (v or "").strip()
        if v not in REPORT_REASONS:
            raise ValueError(f"举报理由须为：{'、'.join(REPORT_REASONS)}")
        return v


class ReportHandleIn(BaseModel):
    status: ReportHandleStatus = Field(..., description="processing 受理 / done 处置完成 / rejected 不予受理")
    result: str = Field("", max_length=500, description="处置结论，反馈给举报人")
    credit_change: int | None = Field(
        None, ge=-20, le=20, description="可选：对被举报人调整信用分，正加负减"
    )


# ---------------- 审核 ----------------
class ItemReviewIn(BaseModel):
    action: Literal["approve", "reject"] = Field(..., description="approve 通过 / reject 驳回")
    reason: str = Field("", max_length=255, description="驳回时必填")

    @field_validator("reason")
    @classmethod
    def _strip(cls, v: str) -> str:
        return (v or "").strip()


__all__ = [
    "ProfileUpdateIn",
    "ConversationCreateIn",
    "MessageCreateIn",
    "TradeCreateIn",
    "TradeUpdateIn",
    "ReviewCreateIn",
    "ReportCreateIn",
    "ReportHandleIn",
    "ItemReviewIn",
]
