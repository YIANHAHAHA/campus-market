"""响应序列化。

统一在 service / router 层把 ORM 对象转成与前端字段一致的 snake_case 字典，
避免 Pydantic 与 Tortoise 外键字段反复转换。
"""

from __future__ import annotations

from typing import Any, Iterable

from app.core.response import iso, money
from app.models import (
    AccUser,
    GoodsCategory,
    GoodsImage,
    GoodsItem,
    GovCreditLog,
    GovItemAudit,
    GovReport,
    MsgConversation,
    MsgMessage,
    SysAdminLog,
    TradeOrder,
    TradeReview,
)
from app.models.enums import UserRole


# ---------------- 账号 ----------------
def user_card(user: AccUser) -> dict[str, Any]:
    """对外可见的用户信息：不含学号、邮箱、真实姓名。"""
    return {
        "id": user.id,
        "nickname": user.nickname,
        "avatar_text": user.avatar_text or (user.nickname[:1] if user.nickname else "?"),
        "college": user.college,
        "grade": user.grade,
        "credit_score": user.credit_score,
        "verified": user.verified,
        "bio": user.bio,
        "status": user.status,
        "joined_at": iso(user.created_at),
    }


def user_self(user: AccUser) -> dict[str, Any]:
    """本人或管理员可见：含学号、邮箱、真实姓名、常驻地点。"""
    data = user_card(user)
    data.update(
        {
            "student_no": user.student_no,
            "real_name": user.real_name,
            "email": user.email,
            "trade_place": user.trade_place,
            "role": user.role,
            "last_login_at": iso(user.last_login_at),
            "updated_at": iso(user.updated_at),
        }
    )
    return data


def user_admin(user: AccUser) -> dict[str, Any]:
    data = user_self(user)
    data["is_deleted"] = user.is_deleted
    return data


# ---------------- 分类 ----------------
def category(
    cat: GoodsCategory, item_count: int | None = None, on_sale_count: int | None = None
) -> dict[str, Any]:
    data = {
        "id": cat.id,
        "name": cat.name,
        "emoji": cat.emoji,
        "sort": cat.sort,
        "enabled": cat.enabled,
        "created_at": iso(cat.created_at),
        "updated_at": iso(cat.updated_at),
    }
    if item_count is not None:
        data["item_count"] = item_count
    if on_sale_count is not None:
        data["on_sale_count"] = on_sale_count
    return data


# ---------------- 商品 ----------------
def image(img: GoodsImage) -> dict[str, Any]:
    return {"id": img.id, "url": img.url, "sort": img.sort}


def item_brief(item: GoodsItem, *, favorited: bool = False) -> dict[str, Any]:
    category_name = getattr(item, "_category_name", None)
    if category_name is None:
        # 只有 select_related 预取过，item.category 才是模型实例；否则是 QuerySet
        rel = getattr(item, "category", None)
        if isinstance(rel, GoodsCategory):
            category_name = rel.name
    return {
        "id": item.id,
        "seller_id": item.seller_id,
        "category_id": item.category_id,
        "category": category_name,
        "title": item.title,
        "price": money(item.price),
        "original_price": money(item.original_price),
        "condition": item.condition_level,
        "cover_url": item.cover_url,
        "trade_place": item.trade_place,
        "status": item.status,
        "views": item.views,
        "favorite_count": item.favorite_count,
        "favorited": favorited,
        "published_at": iso(item.published_at),
        "created_at": iso(item.created_at),
    }


def item_detail(
    item: GoodsItem,
    *,
    images: Iterable[GoodsImage] = (),
    seller: AccUser | None = None,
    favorited: bool = False,
    category_name: str | None = None,
    can_edit: bool = False,
) -> dict[str, Any]:
    data = item_brief(item, favorited=favorited)
    if category_name:
        data["category"] = category_name
    data.update(
        {
            "description": item.description,
            "reject_reason": item.reject_reason,
            "images": [image(i) for i in images],
            "image_urls": [i.url for i in images],
            "updated_at": iso(item.updated_at),
            "can_edit": can_edit,
        }
    )
    if seller is not None:
        data["seller"] = user_card(seller)
    return data


def item_mine(item: GoodsItem) -> dict[str, Any]:
    data = item_brief(item)
    data.update(
        {
            "reject_reason": item.reject_reason,
            "updated_at": iso(item.updated_at),
            "cover_url": item.cover_url,
        }
    )
    return data


# ---------------- 沟通 ----------------
def message(msg: MsgMessage) -> dict[str, Any]:
    return {
        "id": msg.id,
        "conversation_id": msg.conversation_id,
        "sender_id": msg.sender_id,
        "content": msg.content,
        "is_read": msg.is_read,
        "created_at": iso(msg.created_at),
    }


def conversation(
    conv: MsgConversation,
    *,
    item: GoodsItem | None = None,
    peer: AccUser | None = None,
    unread: int | None = None,
) -> dict[str, Any]:
    data = {
        "id": conv.id,
        "item_id": conv.item_id,
        "buyer_id": conv.buyer_id,
        "seller_id": conv.seller_id,
        "last_message": conv.last_message,
        "last_message_at": iso(conv.last_message_at),
        "buyer_unread": conv.buyer_unread,
        "seller_unread": conv.seller_unread,
        "created_at": iso(conv.created_at),
    }
    if item is not None:
        data["item"] = {
            "id": item.id,
            "title": item.title,
            "price": money(item.price),
            "cover_url": item.cover_url,
            "status": item.status,
        }
    if peer is not None:
        data["peer"] = user_card(peer)
    if unread is not None:
        data["unread"] = unread
    return data


# ---------------- 交易 ----------------
def trade(
    order: TradeOrder,
    *,
    item: GoodsItem | None = None,
    buyer: AccUser | None = None,
    seller: AccUser | None = None,
    reviewed: bool = False,
    can_review: bool = False,
) -> dict[str, Any]:
    data = {
        "id": order.id,
        "item_id": order.item_id,
        "buyer_id": order.buyer_id,
        "seller_id": order.seller_id,
        "status": order.status,
        "note": order.note,
        "confirmed_at": iso(order.confirmed_at),
        "completed_at": iso(order.completed_at),
        "cancelled_at": iso(order.cancelled_at),
        "cancel_reason": order.cancel_reason,
        "created_at": iso(order.created_at),
        "updated_at": iso(order.updated_at),
        "reviewed": reviewed,
        "can_review": can_review,
    }
    if item is not None:
        data["item"] = {
            "id": item.id,
            "title": item.title,
            "price": money(item.price),
            "cover_url": item.cover_url,
            "status": item.status,
            "trade_place": item.trade_place,
        }
    if buyer is not None:
        data["buyer"] = user_card(buyer)
    if seller is not None:
        data["seller"] = user_card(seller)
    return data


def review(rv: TradeReview, *, from_user: AccUser | None = None) -> dict[str, Any]:
    data = {
        "id": rv.id,
        "trade_id": rv.trade_id,
        "from_user_id": rv.from_user_id,
        "to_user_id": rv.to_user_id,
        "rating": rv.rating,
        "content": rv.content,
        "tags": [t for t in (rv.tags or "").split(",") if t],
        "created_at": iso(rv.created_at),
    }
    if from_user is not None:
        data["from_user"] = user_card(from_user)
    return data


# ---------------- 治理 ----------------
def report(
    rp: GovReport,
    *,
    reporter: AccUser | None = None,
    handler: AccUser | None = None,
    target_title: str | None = None,
) -> dict[str, Any]:
    data = {
        "id": rp.id,
        "reporter_id": rp.reporter_id,
        "target_type": rp.target_type,
        "target_id": rp.target_id,
        "reason": rp.reason,
        "detail": rp.detail,
        "status": rp.status,
        "result": rp.result,
        "handled_at": iso(rp.handled_at),
        "created_at": iso(rp.created_at),
    }
    if reporter is not None:
        data["reporter"] = user_card(reporter)
    if handler is not None:
        data["handler"] = user_card(handler)
    if target_title is not None:
        data["target_title"] = target_title
    return data


def audit(record: GovItemAudit, *, auditor: AccUser | None = None) -> dict[str, Any]:
    data = {
        "id": record.id,
        "item_id": record.item_id,
        "auditor_id": record.auditor_id,
        "action": record.action,
        "reason": record.reason,
        "from_status": record.from_status,
        "to_status": record.to_status,
        "created_at": iso(record.created_at),
    }
    if auditor is not None:
        data["auditor"] = user_card(auditor)
    return data


def credit_log(log: GovCreditLog) -> dict[str, Any]:
    return {
        "id": log.id,
        "user_id": log.user_id,
        "change": log.change,
        "before_score": log.before_score,
        "after_score": log.after_score,
        "reason": log.reason,
        "source": log.source,
        "source_id": log.source_id,
        "created_at": iso(log.created_at),
    }


def admin_log(log: SysAdminLog, *, admin: AccUser | None = None) -> dict[str, Any]:
    data = {
        "id": log.id,
        "admin_id": log.admin_id,
        "module": log.module,
        "action": log.action,
        "target_type": log.target_type,
        "target_id": log.target_id,
        "detail": log.detail,
        "ip": log.ip,
        "created_at": iso(log.created_at),
    }
    if admin is not None:
        data["admin"] = {"id": admin.id, "nickname": admin.nickname}
    return data


def is_admin(user: AccUser | None) -> bool:
    return bool(user and user.role == UserRole.ADMIN)
