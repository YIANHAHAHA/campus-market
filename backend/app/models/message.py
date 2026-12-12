"""
沟通域（UR-04 站内私信沟通）

    msg_conversation  会话：由「商品 + 买家 + 卖家」唯一确定
    msg_message       消息明细

分表理由：2.4.3 消息口径要求「仅意向双方可私信、聊天记录留痕」。
会话是线程容器（含未读数、最后一条消息等聚合字段），消息是流水，
两者读写特征差异大（会话低频更新、消息高频追加），拆开才能各自优化。
"""

from tortoise import fields, models


class MsgConversation(models.Model):
    """会话。同一买家对同一商品只会有一条，重复发起则复用。"""

    id = fields.BigIntField(primary_key=True)
    item: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.GoodsItem", related_name="conversations", on_delete=fields.OnDelete.CASCADE,
    )
    buyer: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="buy_conversations", on_delete=fields.OnDelete.CASCADE,
    )
    seller: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="sell_conversations", on_delete=fields.OnDelete.CASCADE,
    )
    # 冗余聚合字段，会话列表页免去逐条聚合查询
    last_message = fields.CharField(max_length=255, default="", description="最后一条消息摘要")
    last_message_at = fields.DatetimeField(null=True, description="最后消息时间")
    buyer_unread = fields.IntField(default=0, description="买家未读数")
    seller_unread = fields.IntField(default=0, description="卖家未读数")
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)

    class Meta:
        table = "msg_conversation"
        unique_together = (("item_id", "buyer_id", "seller_id"),)
        indexes = [("buyer_id", "last_message_at"), ("seller_id", "last_message_at")]
        ordering = ["-last_message_at", "-id"]


class MsgMessage(models.Model):
    """消息明细。不可撤回，满足留痕要求。"""

    id = fields.BigIntField(primary_key=True)
    conversation: fields.ForeignKeyRelation[MsgConversation] = fields.ForeignKeyField(
        "models.MsgConversation", related_name="messages", on_delete=fields.OnDelete.CASCADE,
    )
    sender: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="messages", on_delete=fields.OnDelete.CASCADE,
    )
    content = fields.CharField(max_length=1000, description="消息内容")
    is_read = fields.BooleanField(default=False, description="对方是否已读")
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "msg_message"
        indexes = [("conversation_id", "created_at")]
        ordering = ["created_at", "id"]
