"""
治理域（UR-06 举报与申诉 / UR-07 商品审核 / UR-08 违规治理）

    gov_report      举报工单（UR-06 提交、UR-08 处置）
    gov_item_audit  商品审核留痕（UR-07）
    gov_credit_log  信用分变动流水（UR-06/08 处置结果的可追溯依据）

分表理由：
- 举报是「用户 → 平台」的工单，审核是「平台 → 商品」的质检，方向相反、状态机不同，
  合并会让 status 字段承载两套语义，因此拆成两张表；
- 审核记录独立于商品表，才能保留每次「通过 / 驳回」的历史（2.4.3 要求留痕）；
- 信用分不能只存当前值，必须有变动流水，否则处置争议无法回溯。
"""

from tortoise import fields, models

from app.models.enums import AuditAction, CreditSource, ReportStatus, ReportTargetType


class GovReport(models.Model):
    """举报工单。重复举报在应用层拦截：同用户 + 同对象 + 进行中工单只允许一条。"""

    id = fields.BigIntField(primary_key=True)
    reporter: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="reports_filed", on_delete=fields.OnDelete.CASCADE,
        description="举报人",
    )
    target_type = fields.CharEnumField(ReportTargetType, max_length=16, description="举报对象类型")
    target_id = fields.BigIntField(description="对象 ID：商品 ID 或用户 ID")
    reason = fields.CharField(max_length=32, description="举报理由")
    detail = fields.CharField(max_length=500, default="", description="补充说明与佐证")
    status = fields.CharEnumField(ReportStatus, max_length=16, default=ReportStatus.PENDING)
    result = fields.CharField(max_length=500, default="", description="处置结论，反馈给举报人")

    handler: fields.ForeignKeyRelation | None = fields.ForeignKeyField(
        "models.AccUser", related_name="reports_handled", null=True,
        on_delete=fields.OnDelete.SET_NULL, description="受理管理员",
    )
    handled_at = fields.DatetimeField(null=True)
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)

    class Meta:
        table = "gov_report"
        # 支撑 UR-08 工单列表（按状态 + 时间）与重复举报查重（举报人 + 对象）
        indexes = [
            ("status", "created_at"),
            ("target_type", "target_id"),
            ("reporter_id", "target_type", "target_id"),
        ]
        ordering = ["-created_at"]


class GovItemAudit(models.Model):
    """商品审核留痕。每次通过／驳回都追加一条，不覆盖历史。"""

    id = fields.BigIntField(primary_key=True)
    item: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.GoodsItem", related_name="audits", on_delete=fields.OnDelete.CASCADE,
    )
    auditor: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="audits_done", on_delete=fields.OnDelete.RESTRICT,
        description="审核管理员",
    )
    action = fields.CharEnumField(AuditAction, max_length=16)
    reason = fields.CharField(max_length=255, default="", description="驳回原因")
    from_status = fields.CharField(max_length=16, default="", description="审核前状态")
    to_status = fields.CharField(max_length=16, default="", description="审核后状态")
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "gov_item_audit"
        indexes = [("item_id", "created_at"), ("auditor_id", "created_at")]
        ordering = ["-created_at"]


class GovCreditLog(models.Model):
    """信用分变动流水。after_score 与 acc_user.credit_score 保持同步。"""

    id = fields.BigIntField(primary_key=True)
    user: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="credit_logs", on_delete=fields.OnDelete.CASCADE,
    )
    change = fields.SmallIntField(description="变动值，正加负减")
    before_score = fields.SmallIntField()
    after_score = fields.SmallIntField()
    reason = fields.CharField(max_length=128, description="变动原因")
    source = fields.CharEnumField(CreditSource, max_length=16, default=CreditSource.MANUAL)
    source_id = fields.BigIntField(null=True, description="来源单据 ID")
    operator: fields.ForeignKeyRelation | None = fields.ForeignKeyField(
        "models.AccUser", related_name="credit_ops", null=True, on_delete=fields.OnDelete.SET_NULL,
    )
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "gov_credit_log"
        indexes = [("user_id", "created_at"), ("source", "source_id")]
        ordering = ["-created_at"]
