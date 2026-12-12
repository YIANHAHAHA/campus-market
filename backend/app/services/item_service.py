"""商品发布、检索与状态流转（UR-02 / UR-03）。"""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from tortoise.expressions import Q
from tortoise.transactions import in_transaction

from app.core.errors import conflict, forbidden, not_found, param_invalid, state_invalid
from app.core.response import now, page_data
from app.core.serializers import item_brief, item_detail, item_mine
from app.models import AccUser, GoodsCategory, GoodsFavorite, GoodsImage, GoodsItem, TradeOrder
from app.models.enums import ConditionLevel, ItemStatus, TradeStatus, UserStatus
from app.schemas import ItemCreateIn, ItemStatusIn, ItemUpdateIn

# 前台可见状态：待审核、草稿、驳回、下架都不出现在检索结果里
PUBLIC_STATUS = (ItemStatus.ON_SALE, ItemStatus.RESERVED)
# 允许编辑的状态
EDITABLE_STATUS = (
    ItemStatus.DRAFT,
    ItemStatus.PENDING,
    ItemStatus.REJECTED,
    ItemStatus.ON_SALE,
    ItemStatus.OFF_SHELF,
)
SORT_FIELDS = {"published_at", "created_at", "price", "views", "favorite_count"}


def _sort_expr(sort: str) -> str:
    """把 `published_at:desc` 解析成 Tortoise 的 order_by 表达式。"""
    raw = (sort or "").strip()
    field, _, direction = raw.partition(":")
    if field not in SORT_FIELDS:
        return "-published_at"
    return f"-{field}" if direction.lower() != "asc" else field


async def _resolve_category(category_id: int | None, name: str | None) -> GoodsCategory:
    if category_id:
        cat = await GoodsCategory.get_or_none(id=category_id)
    elif name:
        cat = await GoodsCategory.get_or_none(name=name.strip())
    else:
        cat = None
    if cat is None:
        raise param_invalid({"category_id": "分类不存在或已停用"})
    if not cat.enabled:
        raise state_invalid("该分类已停用，请选择其它分类")
    return cat


async def list_items(
    *,
    page: int,
    page_size: int,
    offset: int,
    q: str | None = None,
    category_id: int | None = None,
    place: str | None = None,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
    condition: str | None = None,
    sort: str = "published_at:desc",
    seller_id: int | None = None,
    viewer: AccUser | None = None,
) -> dict[str, Any]:
    qs = GoodsItem.filter(is_deleted=False, status__in=PUBLIC_STATUS)
    if q:
        keyword = q.strip()
        if keyword:
            qs = qs.filter(Q(title__icontains=keyword) | Q(description__icontains=keyword))
    if category_id:
        qs = qs.filter(category_id=category_id)
    if place:
        qs = qs.filter(trade_place=place)
    if min_price is not None:
        qs = qs.filter(price__gte=min_price)
    if max_price is not None:
        qs = qs.filter(price__lte=max_price)
    if condition:
        qs = qs.filter(condition_level=condition)
    if seller_id:
        qs = qs.filter(seller_id=seller_id)

    total = await qs.count()
    rows = (
        await qs.select_related("category")
        .order_by(_sort_expr(sort), "-id")
        .offset(offset)
        .limit(page_size)
    )

    favorited_ids: set[int] = set()
    if viewer and rows:
        favorited_ids = set(
            await GoodsFavorite.filter(
                user_id=viewer.id, item_id__in=[r.id for r in rows]
            ).values_list("item_id", flat=True)
        )

    items = [item_brief(r, favorited=r.id in favorited_ids) for r in rows]
    return page_data(items, total, page, page_size)


async def get_item(item_id: int, viewer: AccUser | None) -> dict[str, Any]:
    item = (
        await GoodsItem.filter(id=item_id, is_deleted=False)
        .select_related("seller", "category")
        .first()
    )
    if item is None:
        raise not_found("商品不存在或已删除")

    is_owner = bool(viewer and viewer.id == item.seller_id)
    is_admin = bool(viewer and viewer.role == "admin")
    # 未上架商品仅卖家与管理员可见
    if item.status not in PUBLIC_STATUS and not (is_owner or is_admin):
        raise not_found("商品不存在或已删除")

    if not is_owner:
        await GoodsItem.filter(id=item_id).update(views=item.views + 1)
        item.views += 1

    images = await GoodsImage.filter(item_id=item_id).order_by("sort", "id")
    favorited = False
    if viewer:
        favorited = await GoodsFavorite.exists(user_id=viewer.id, item_id=item_id)

    return item_detail(
        item,
        images=images,
        seller=item.seller,
        favorited=favorited,
        category_name=item.category.name if item.category else None,
        can_edit=is_owner,
    )


async def create_item(user: AccUser, payload: ItemCreateIn) -> dict[str, Any]:
    if user.status != UserStatus.ACTIVE:
        raise forbidden("账号当前状态受限，暂不能发布商品")
    category = await _resolve_category(payload.category_id, payload.category)

    status = ItemStatus.DRAFT if payload.draft else ItemStatus.PENDING
    async with in_transaction() as conn:
        item = await GoodsItem.create(
            seller_id=user.id,
            category_id=category.id,
            title=payload.title,
            description=payload.description,
            price=payload.price,
            original_price=payload.original_price,
            condition_level=ConditionLevel(payload.condition),
            trade_place=payload.trade_place,
            status=status,
            cover_url=payload.image_urls[0] if payload.image_urls else "",
            published_at=None,
            using_db=conn,
        )
        if payload.image_urls:
            await GoodsImage.bulk_create(
                [
                    GoodsImage(item_id=item.id, url=url, sort=i)
                    for i, url in enumerate(payload.image_urls)
                ],
                using_db=conn,
            )
    return await get_item(item.id, user)


async def update_item(user: AccUser, item_id: int, payload: ItemUpdateIn) -> dict[str, Any]:
    item = await GoodsItem.get_or_none(id=item_id, is_deleted=False)
    if item is None:
        raise not_found("商品不存在或已删除")
    if item.seller_id != user.id:
        raise forbidden("只能编辑自己发布的商品")
    if item.status not in EDITABLE_STATUS:
        raise state_invalid("当前状态不允许编辑，请先下架或等待交易结束")

    data = payload.model_dump(exclude_unset=True)

    if data.get("category_id"):
        cat = await GoodsCategory.get_or_none(id=data["category_id"])
        if cat is None or not cat.enabled:
            raise param_invalid({"category_id": "分类不存在或已停用"})
        item.category_id = cat.id
    if "title" in data and data["title"]:
        item.title = data["title"]
    if "description" in data and data["description"] is not None:
        item.description = data["description"]
    if "price" in data and data["price"] is not None:
        item.price = data["price"]
    if "original_price" in data:
        item.original_price = data["original_price"]
    if "condition" in data and data["condition"]:
        item.condition_level = ConditionLevel(data["condition"])
    if "trade_place" in data and data["trade_place"]:
        item.trade_place = data["trade_place"]

    if "image_urls" in data and data["image_urls"] is not None:
        urls = data["image_urls"]
        await GoodsImage.filter(item_id=item.id).delete()
        if urls:
            await GoodsImage.bulk_create(
                [GoodsImage(item_id=item.id, url=u, sort=i) for i, u in enumerate(urls)]
            )
        item.cover_url = urls[0] if urls else ""

    # 已上架或已下架的商品，编辑后重新进入待审核队列（UR-02）
    if item.status in (ItemStatus.ON_SALE, ItemStatus.OFF_SHELF):
        item.status = ItemStatus.PENDING
        item.published_at = None
    item.reject_reason = ""
    await item.save()
    return await get_item(item.id, user)


async def change_status(user: AccUser, item_id: int, payload: ItemStatusIn) -> dict[str, Any]:
    item = await GoodsItem.get_or_none(id=item_id, is_deleted=False)
    if item is None:
        raise not_found("商品不存在或已删除")
    if item.seller_id != user.id:
        raise forbidden("只能操作自己发布的商品")

    action = payload.action
    allowed: dict[str, tuple[ItemStatus, ...]] = {
        "off_shelf": (ItemStatus.ON_SALE, ItemStatus.RESERVED),
        "on_sale": (ItemStatus.OFF_SHELF,),
        "reserved": (ItemStatus.ON_SALE,),
        "sold": (ItemStatus.ON_SALE, ItemStatus.RESERVED),
        # 草稿箱流程（文档未列，前端「提交审核 / 撤回」需要）
        "submit": (ItemStatus.DRAFT, ItemStatus.REJECTED, ItemStatus.OFF_SHELF),
        "draft": (ItemStatus.PENDING, ItemStatus.REJECTED),
    }
    if item.status not in allowed[action]:
        raise state_invalid("当前状态不允许该操作")

    if action == "off_shelf":
        # 有进行中的交易时不允许下架，避免买家意向悬空
        active = await TradeOrder.exists(
            item_id=item.id, status__in=(TradeStatus.INTENT, TradeStatus.CONFIRMED)
        )
        if active:
            raise state_invalid("该商品有进行中的交易，请先取消交易再下架")
        item.status = ItemStatus.OFF_SHELF
    elif action == "on_sale":
        item.status = ItemStatus.ON_SALE
        item.published_at = now()
    elif action == "reserved":
        item.status = ItemStatus.RESERVED
    elif action == "sold":
        item.status = ItemStatus.SOLD
    elif action == "submit":
        item.status = ItemStatus.PENDING
        item.reject_reason = ""
    elif action == "draft":
        item.status = ItemStatus.DRAFT

    await item.save()
    return await get_item(item.id, user)


async def delete_item(user: AccUser, item_id: int) -> dict[str, Any]:
    item = await GoodsItem.get_or_none(id=item_id, is_deleted=False)
    if item is None:
        raise not_found("商品不存在或已删除")
    if item.seller_id != user.id:
        raise forbidden("只能删除自己发布的商品")

    active = await TradeOrder.exists(
        item_id=item.id, status__in=(TradeStatus.INTENT, TradeStatus.CONFIRMED)
    )
    if active:
        raise state_invalid("该商品有进行中的交易，无法删除")

    # 软删除：保留业务记录，检索与详情不再返回
    item.is_deleted = True
    item.status = ItemStatus.OFF_SHELF
    await item.save(update_fields=["is_deleted", "status", "updated_at"])
    return {"deleted": True, "id": item.id}


async def my_items(user: AccUser, status: str | None = None) -> dict[str, Any]:
    """我的闲置：返回状态计数 + 列表，前端按状态分组渲染。"""
    base = GoodsItem.filter(seller_id=user.id, is_deleted=False)
    counts = {s.value: 0 for s in ItemStatus}
    for row in await base.values("status"):
        key = str(row["status"])
        counts[key] = counts.get(key, 0) + 1

    qs = base
    if status:
        if status not in counts:
            raise param_invalid({"status": "状态取值非法"})
        qs = qs.filter(status=status)
    rows = await qs.order_by("-created_at").limit(200)
    return {
        "counts": counts,
        "total": sum(counts.values()),
        "items": [item_mine(r) for r in rows],
    }


async def toggle_favorite(user: AccUser, item_id: int) -> dict[str, Any]:
    """收藏／取消收藏（幂等）。返回最终状态，前端据此切换图标。"""
    item = await GoodsItem.get_or_none(id=item_id, is_deleted=False)
    if item is None:
        raise not_found("商品不存在或已删除")
    if item.seller_id == user.id:
        raise state_invalid("不能收藏自己发布的商品")

    async with in_transaction() as conn:
        fav = await GoodsFavorite.get_or_none(user_id=user.id, item_id=item_id, using_db=conn)
        if fav is None:
            await GoodsFavorite.create(user_id=user.id, item_id=item_id, using_db=conn)
            await GoodsItem.filter(id=item_id).using_db(conn).update(
                favorite_count=item.favorite_count + 1
            )
            favorited, count = True, item.favorite_count + 1
        else:
            await fav.delete(using_db=conn)
            new_count = max(0, item.favorite_count - 1)
            await GoodsItem.filter(id=item_id).using_db(conn).update(favorite_count=new_count)
            favorited, count = False, new_count

    return {"item_id": item_id, "favorited": favorited, "favorite_count": count}


async def my_favorites(user: AccUser, page: int, page_size: int, offset: int) -> dict[str, Any]:
    qs = GoodsFavorite.filter(user_id=user.id)
    total = await qs.count()
    rows = (
        await qs.order_by("-created_at")
        .offset(offset)
        .limit(page_size)
        .prefetch_related("item__category")
    )

    items: list[dict[str, Any]] = []
    for fav in rows:
        item = fav.item
        if item is None or item.is_deleted:
            continue
        data = item_brief(item, favorited=True)
        data["favorited_at"] = fav.created_at.isoformat(timespec="seconds")
        items.append(data)

    return page_data(items, total, page, page_size)


async def check_duplicate_title(user: AccUser, title: str) -> bool:
    return await GoodsItem.exists(seller_id=user.id, title=title, is_deleted=False)
