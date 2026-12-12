"""全站枚举字典。与前端 src/lib/utils.js 中的状态字典保持一致。"""

from enum import StrEnum


class UserRole(StrEnum):
    STUDENT = "student"
    ADMIN = "admin"


class UserStatus(StrEnum):
    ACTIVE = "active"      # 正常
    LIMITED = "limited"    # 受限（可浏览、不可发布）
    BANNED = "banned"      # 封禁


class VerifyMethod(StrEnum):
    STUDENT_NO_EMAIL = "student_no_email"  # 学号 + 校园邮箱
    ADMIN_ASSIGN = "admin_assign"          # 管理员改绑


class VerifyStatus(StrEnum):
    PASSED = "passed"
    FAILED = "failed"


class ItemStatus(StrEnum):
    DRAFT = "draft"            # 草稿
    PENDING = "pending"        # 待审核
    ON_SALE = "on_sale"        # 在售
    RESERVED = "reserved"      # 已预订
    SOLD = "sold"              # 已售出
    OFF_SHELF = "off_shelf"    # 已下架
    REJECTED = "rejected"      # 审核未通过


class ConditionLevel(StrEnum):
    NEW = "全新"
    ALMOST_NEW = "几乎全新"
    SLIGHT_WEAR = "轻微使用痕迹"
    OBVIOUS_WEAR = "明显使用痕迹"


class TradeStatus(StrEnum):
    INTENT = "intent"          # 意向登记
    CONFIRMED = "confirmed"    # 待成交确认
    COMPLETED = "completed"    # 已完成
    CANCELLED = "cancelled"    # 已取消
    EXPIRED = "expired"        # 超时失效


class ReportStatus(StrEnum):
    PENDING = "pending"        # 待受理
    PROCESSING = "processing"  # 处理中
    DONE = "done"              # 已完成
    REJECTED = "rejected"      # 不予受理


class ReportTargetType(StrEnum):
    ITEM = "item"
    USER = "user"


class AuditAction(StrEnum):
    APPROVE = "approve"
    REJECT = "reject"


class CreditSource(StrEnum):
    REPORT = "report"      # 举报处置
    REVIEW = "review"      # 评价
    TRADE = "trade"        # 交易
    MANUAL = "manual"      # 人工调整


class AdminModule(StrEnum):
    REVIEW = "review"      # 商品审核 UR-07
    REPORT = "report"      # 举报处置 UR-08
    CATEGORY = "category"  # 分类维护 UR-09
    STATS = "stats"        # 运营统计 UR-10
