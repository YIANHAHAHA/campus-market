"""业务字典常量。与前端 src/data/mock.js 的 COLLEGES / PLACES / CONDITIONS 保持一致。"""

from __future__ import annotations

# 9 个二级学院：注册与资料页共用同一份清单
COLLEGES: tuple[str, ...] = (
    "人工智能学院",
    "教师教育学院",
    "马克思主义学院",
    "食品工程学院",
    "文法学院",
    "体育学院",
    "音乐与舞蹈学院",
    "智能建造学院",
    "地理与旅游学院",
)

# 7 个校内预设交易地点；自定义地点为其它任意文本（不超过 64 字）
PLACES: tuple[str, ...] = (
    "图书馆前",
    "一食堂前",
    "二食堂前",
    "1号楼前",
    "2号楼前",
    "5号楼前",
    "菜鸟驿站前",
)

CONDITIONS: tuple[str, ...] = ("全新", "几乎全新", "轻微使用痕迹", "明显使用痕迹")

REPORT_REASONS: tuple[str, ...] = (
    "违规内容",
    "虚假交易",
    "描述不实",
    "辱骂骚扰",
    "疑似诈骗",
    "其他",
)

REVIEW_TAGS: tuple[str, ...] = ("描述相符", "沟通顺畅", "准时", "态度友好", "价格合理")

# 商品状态中文名，用于提示语与统计
ITEM_STATUS_TEXT = {
    "draft": "草稿",
    "pending": "待审核",
    "on_sale": "在售",
    "reserved": "已预订",
    "sold": "已售出",
    "off_shelf": "已下架",
    "rejected": "审核未通过",
}

TRADE_STATUS_TEXT = {
    "intent": "意向登记",
    "confirmed": "待成交确认",
    "completed": "已完成",
    "cancelled": "已取消",
    "expired": "已失效",
}
