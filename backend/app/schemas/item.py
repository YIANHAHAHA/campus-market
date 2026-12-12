"""商品、分类相关请求体。"""

from __future__ import annotations

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.constants import CONDITIONS, PLACES

ItemAction = Literal["off_shelf", "on_sale", "reserved", "sold", "submit", "draft"]


class ItemCreateIn(BaseModel):
    title: str = Field(..., min_length=2, max_length=120)
    description: str = Field("", max_length=2000)
    price: Decimal = Field(..., gt=0, le=Decimal("999999.99"), description="售价，元")
    original_price: Decimal | None = Field(None, ge=0, le=Decimal("999999.99"))
    category_id: int | None = Field(None, ge=1, description="分类 ID")
    category: str | None = Field(None, max_length=32, description="分类名称，二选一")
    condition: str = Field("轻微使用痕迹", description="成色")
    trade_place: str = Field(..., min_length=1, max_length=64, description="交易地点")
    image_urls: list[str] = Field(default_factory=list, max_length=9)
    draft: bool = Field(False, description="true 时存为草稿，不进入审核队列")

    @field_validator("title", "description")
    @classmethod
    def _strip(cls, v: str) -> str:
        return (v or "").strip()

    @field_validator("condition")
    @classmethod
    def _check_condition(cls, v: str) -> str:
        v = (v or "").strip()
        if v not in CONDITIONS:
            raise ValueError(f"成色须为：{'、'.join(CONDITIONS)}")
        return v

    @field_validator("trade_place")
    @classmethod
    def _check_place(cls, v: str) -> str:
        v = (v or "").strip()
        if not v:
            raise ValueError("请选择交易地点")
        return v

    @field_validator("image_urls")
    @classmethod
    def _check_images(cls, v: list[str]) -> list[str]:
        cleaned = [u.strip() for u in v if u and u.strip()]
        for u in cleaned:
            if len(u) > 255:
                raise ValueError("图片地址过长")
        return cleaned

    @model_validator(mode="after")
    def _need_category(self):
        if not self.category_id and not self.category:
            raise ValueError("请选择商品分类")
        if self.original_price is not None and self.original_price and self.original_price < self.price:
            # 原价低于售价不算错误，仅提示层面处理，这里放行
            pass
        return self


class ItemUpdateIn(BaseModel):
    """编辑商品。任何字段变更后都会重新进入待审核队列。"""

    title: str | None = Field(None, min_length=2, max_length=120)
    description: str | None = Field(None, max_length=2000)
    price: Decimal | None = Field(None, gt=0, le=Decimal("999999.99"))
    original_price: Decimal | None = Field(None, ge=0, le=Decimal("999999.99"))
    category_id: int | None = Field(None, ge=1)
    condition: str | None = None
    trade_place: str | None = Field(None, min_length=1, max_length=64)
    image_urls: list[str] | None = Field(None, max_length=9)

    @field_validator("condition")
    @classmethod
    def _check_condition(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        if v not in CONDITIONS:
            raise ValueError(f"成色须为：{'、'.join(CONDITIONS)}")
        return v

    @field_validator("image_urls")
    @classmethod
    def _check_images(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        return [u.strip() for u in v if u and u.strip()]


class ItemStatusIn(BaseModel):
    action: ItemAction = Field(..., description="off_shelf 下架 / on_sale 上架 / reserved 预订 / sold 售出")
    note: str = Field("", max_length=255)


class ItemQuery(BaseModel):
    """检索参数，供 OpenAPI 文档展示。"""

    q: str | None = None
    category_id: int | None = None
    place: str | None = None
    min_price: Decimal | None = None
    max_price: Decimal | None = None
    condition: str | None = None
    sort: str = "published_at:desc"


class CategoryCreateIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=32)
    emoji: str = Field("📦", max_length=8)
    sort: int = Field(0, ge=0, le=9999)
    enabled: bool = True

    @field_validator("name")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("分类名称不能为空")
        return v


class CategoryUpdateIn(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=32)
    emoji: str | None = Field(None, max_length=8)
    sort: int | None = Field(None, ge=0, le=9999)
    enabled: bool | None = None

    @field_validator("name")
    @classmethod
    def _strip(cls, v: str | None) -> str | None:
        return v.strip() if v is not None else None


__all__ = [
    "ItemCreateIn",
    "ItemUpdateIn",
    "ItemStatusIn",
    "ItemQuery",
    "CategoryCreateIn",
    "CategoryUpdateIn",
    "PLACES",
]
