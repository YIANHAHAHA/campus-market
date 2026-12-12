"""
商品域（UR-02 发布管理 / UR-03 检索浏览 / UR-09 分类维护）

    goods_category  分类字典（UR-09 管理员维护）
    goods_item      商品主体（UR-02 发布与状态流转）
    goods_image     商品配图，一对多（UR-02 配图）
    goods_favorite  收藏关系，多对多中间表（UR-03 收藏）

分表理由：
- 分类是字典表，被商品引用且需独立启停（UR-09），不塞进商品表做冗余字符串；
- 配图是「一商品多图」的可变长集合，独立成表才能保序、单图替换而不动主表；
- 收藏是用户与商品的多对多关系，必须独立成表并加联合唯一索引防重复收藏。
"""

from tortoise import fields, models

from app.models.enums import ConditionLevel, ItemStatus


class GoodsCategory(models.Model):
    """商品分类字典。停用后不再出现在前台筛选，但历史商品保留原分类。"""

    id = fields.BigIntField(primary_key=True)
    name = fields.CharField(max_length=32, unique=True, description="分类名称")
    emoji = fields.CharField(max_length=8, default="📦", description="分类图标")
    sort = fields.IntField(default=0, description="展示排序，越小越靠前")
    enabled = fields.BooleanField(default=True, description="是否启用")
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)

    class Meta:
        table = "goods_category"
        indexes = [("enabled", "sort")]
        ordering = ["sort", "id"]

    def __str__(self) -> str:
        return self.name


class GoodsItem(models.Model):
    """商品主体。状态机见 docs：draft→pending→on_sale→reserved→sold，可转 off_shelf / rejected。"""

    id = fields.BigIntField(primary_key=True)
    seller: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="items", on_delete=fields.OnDelete.RESTRICT,
        description="卖家",
    )
    category: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.GoodsCategory", related_name="items", on_delete=fields.OnDelete.RESTRICT,
        description="分类",
    )
    title = fields.CharField(max_length=120, description="商品标题")
    description = fields.TextField(default="", description="详细描述")
    price = fields.DecimalField(max_digits=10, decimal_places=2, description="售价")
    original_price = fields.DecimalField(
        max_digits=10, decimal_places=2, null=True, description="原价，用于展示折扣",
    )
    condition_level = fields.CharEnumField(
        ConditionLevel, max_length=16, default=ConditionLevel.SLIGHT_WEAR,
        description="成色",
    )
    trade_place = fields.CharField(max_length=64, default="", description="交易地点：7 个校内预设地点之一，或自定义文本")
    status = fields.CharEnumField(
        ItemStatus, max_length=16, default=ItemStatus.PENDING, description="商品状态",
    )
    reject_reason = fields.CharField(max_length=255, default="", description="驳回原因")
    cover_url = fields.CharField(
        max_length=255, default="", description="首图地址（冗余，避免列表页 N+1）",
    )
    views = fields.IntField(default=0, description="浏览量")
    favorite_count = fields.IntField(default=0, description="收藏数（冗余计数）")

    published_at = fields.DatetimeField(null=True, description="上架时间，检索默认按其降序")
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)
    is_deleted = fields.BooleanField(default=False, description="软删除，保留业务记录")

    class Meta:
        table = "goods_item"
        # 支撑 UR-03 的核心查询：在售 + 分类筛选 + 发布时间排序 + 卖家维度
        indexes = [
            ("status", "published_at"),
            ("category_id", "status"),
            ("seller_id", "status"),
            ("is_deleted", "status"),
        ]
        ordering = ["-published_at", "-created_at"]

    def __str__(self) -> str:
        return self.title


class GoodsImage(models.Model):
    """商品配图。sort 保证前台画廊顺序稳定。"""

    id = fields.BigIntField(primary_key=True)
    item: fields.ForeignKeyRelation[GoodsItem] = fields.ForeignKeyField(
        "models.GoodsItem", related_name="images", on_delete=fields.OnDelete.CASCADE,
        description="所属商品",
    )
    url = fields.CharField(max_length=255, description="图片地址")
    sort = fields.IntField(default=0, description="排序")
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "goods_image"
        indexes = [("item_id", "sort")]
        ordering = ["sort", "id"]


class GoodsFavorite(models.Model):
    """收藏关系。联合唯一索引保证同一用户对同一商品只收藏一次。"""

    id = fields.BigIntField(primary_key=True)
    user: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="favorites", on_delete=fields.OnDelete.CASCADE,
    )
    item: fields.ForeignKeyRelation[GoodsItem] = fields.ForeignKeyField(
        "models.GoodsItem", related_name="favorites", on_delete=fields.OnDelete.CASCADE,
    )
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "goods_favorite"
        unique_together = (("user_id", "item_id"),)
        indexes = [("user_id", "created_at")]
        ordering = ["-created_at"]
