"""
交易域（UR-05 交易记录与互评）

    trade_order   交易意向 / 成交记录
    trade_review  双向互评

分表理由：2.4.3 交易口径要求「意向仅做备忘、双方确认成交后开放互评、每笔交易仅一次评价」。
交易是流程实体（有状态机与时间点），评价是交易的附属结果且带「每人每笔一次」的唯一约束，
拆开既符合范式，也让唯一索引直接落在 (trade_id, from_user_id) 上。
"""

from tortoise import fields, models

from app.models.enums import TradeStatus


class TradeOrder(models.Model):
    """交易记录。状态：intent → confirmed → completed，可 cancelled / expired。"""

    id = fields.BigIntField(primary_key=True)
    item: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.GoodsItem", related_name="trades", on_delete=fields.OnDelete.RESTRICT,
    )
    buyer: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="buy_trades", on_delete=fields.OnDelete.RESTRICT,
    )
    seller: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="sell_trades", on_delete=fields.OnDelete.RESTRICT,
    )
    status = fields.CharEnumField(TradeStatus, max_length=16, default=TradeStatus.INTENT)
    note = fields.CharField(max_length=255, default="", description="交易备注／约定时间地点")
    confirmed_at = fields.DatetimeField(null=True, description="双方确认成交时间")
    completed_at = fields.DatetimeField(null=True, description="交割完成时间")
    cancelled_at = fields.DatetimeField(null=True)
    cancel_reason = fields.CharField(max_length=255, default="")
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)

    class Meta:
        table = "trade_order"
        indexes = [
            ("buyer_id", "status"),
            ("seller_id", "status"),
            ("item_id", "status"),
            ("status", "created_at"),
        ]
        ordering = ["-created_at"]


class TradeReview(models.Model):
    """互评。联合唯一索引 (trade_id, from_user_id) 保证每笔交易每人只评一次。"""

    id = fields.BigIntField(primary_key=True)
    trade: fields.ForeignKeyRelation[TradeOrder] = fields.ForeignKeyField(
        "models.TradeOrder", related_name="reviews", on_delete=fields.OnDelete.CASCADE,
    )
    from_user: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="reviews_written", on_delete=fields.OnDelete.CASCADE,
    )
    to_user: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="reviews_received", on_delete=fields.OnDelete.CASCADE,
    )
    rating = fields.SmallIntField(description="评分 1-5")
    content = fields.CharField(max_length=500, default="", description="评价内容")
    tags = fields.CharField(max_length=255, default="", description="标签，逗号分隔")
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "trade_review"
        unique_together = (("trade_id", "from_user_id"),)
        indexes = [("to_user_id", "created_at")]
        ordering = ["-created_at"]
