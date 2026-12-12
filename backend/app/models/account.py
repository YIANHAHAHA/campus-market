"""
账号与身份域（UR-01 校内账号注册与身份认证）

    acc_user    账号主体：学生与管理员共用一张表，用 role 区分
    acc_verify  校内身份核验记录：学号与校园邮箱的匹配核验留痕

分表理由：UR-01 要求「一学号一账号、校外人员禁止注册」，核验动作需要可追溯，
因此把「账号」与「核验记录」拆开——账号是主数据，核验是流水，二者生命周期不同。
"""

from tortoise import fields, models

from app.models.enums import UserRole, UserStatus, VerifyMethod, VerifyStatus


class AccUser(models.Model):
    """账号主体。学生与管理员共用，避免两套登录体系带来的鉴权分叉。"""

    id = fields.BigIntField(primary_key=True)
    # 学号：学生为 8 位数字，管理员为 ADMIN001；全局唯一保证「一学号一账号」
    student_no = fields.CharField(max_length=20, unique=True, description="学号／管理员账号")
    real_name = fields.CharField(max_length=32, description="真实姓名，仅管理员可见")
    nickname = fields.CharField(max_length=32, description="对外展示昵称")
    email = fields.CharField(max_length=120, unique=True, description="校园邮箱")
    password_hash = fields.CharField(max_length=128, description="bcrypt 哈希，不存明文")
    college = fields.CharField(max_length=64, description="所属学院／部门（注册时从 9 个二级学院中选择）")
    grade = fields.CharField(max_length=16, default="—", description="年级")
    trade_place = fields.CharField(max_length=64, default="", description="常驻交易地点，发布商品时默认带出")
    avatar_text = fields.CharField(max_length=4, default="", description="头像占位文字")

    credit_score = fields.SmallIntField(default=100, description="信用分，0-100")
    role = fields.CharEnumField(UserRole, max_length=16, default=UserRole.STUDENT)
    status = fields.CharEnumField(UserStatus, max_length=16, default=UserStatus.ACTIVE)
    bio = fields.CharField(max_length=255, default="", description="个人简介")
    verified = fields.BooleanField(default=False, description="校内身份是否已核验")

    last_login_at = fields.DatetimeField(null=True)
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)
    # 2.4.3 数据口径：业务记录软删除、长期留存
    is_deleted = fields.BooleanField(default=False)

    class Meta:
        table = "acc_user"
        indexes = [("role", "status"), ("is_deleted",)]
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.nickname}({self.student_no})"


class AccVerify(models.Model):
    """校内身份核验流水。每次注册核验或管理员改绑都留一条。"""

    id = fields.BigIntField(primary_key=True)
    user: fields.ForeignKeyRelation[AccUser] = fields.ForeignKeyField(
        "models.AccUser", related_name="verifies", on_delete=fields.OnDelete.CASCADE,
        description="被核验账号",
    )
    student_no = fields.CharField(max_length=20, description="提交的学号")
    email = fields.CharField(max_length=120, description="提交的校园邮箱")
    method = fields.CharEnumField(VerifyMethod, max_length=24, default=VerifyMethod.STUDENT_NO_EMAIL)
    status = fields.CharEnumField(VerifyStatus, max_length=16, default=VerifyStatus.PASSED)
    remark = fields.CharField(max_length=255, default="", description="核验说明／失败原因")
    verified_at = fields.DatetimeField(null=True)
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "acc_verify"
        indexes = [("user_id", "created_at"), ("status",)]
        ordering = ["-created_at"]
