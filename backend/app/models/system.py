"""
系统支撑域（UR-07/08/09/10 的审计底座 + 2.4.3 数据口径）

    sys_admin_log  管理端操作日志：审核、处置、分类维护、导出统计统一落库

分表理由：管理动作跨多个业务域（商品、举报、分类），用一张独立日志表统一记录，
既满足「处置留痕、管理员不可篡改」的口径，也便于 UR-10 统计「管理员工作量」。
"""

from tortoise import fields, models

from app.models.enums import AdminModule


class SysAdminLog(models.Model):
    """管理端操作日志。只追加，不修改、不删除。"""

    id = fields.BigIntField(primary_key=True)
    admin: fields.ForeignKeyRelation = fields.ForeignKeyField(
        "models.AccUser", related_name="admin_logs", on_delete=fields.OnDelete.RESTRICT,
    )
    module = fields.CharEnumField(AdminModule, max_length=16, description="所属模块")
    action = fields.CharField(max_length=32, description="动作，如 approve_item / handle_report")
    target_type = fields.CharField(max_length=16, default="", description="对象类型")
    target_id = fields.BigIntField(null=True, description="对象 ID")
    detail = fields.CharField(max_length=500, default="", description="操作说明")
    ip = fields.CharField(max_length=45, default="", description="来源 IP")
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "sys_admin_log"
        indexes = [("admin_id", "created_at"), ("module", "created_at")]
        ordering = ["-created_at"]
