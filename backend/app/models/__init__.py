"""
数据模型总入口。按需求域分模块，Tortoise 初始化时只需引入本模块。

域划分与需求映射：

| 需求域       | 表前缀   | 表                                                          | 对应需求 |
| ------------ | -------- | ----------------------------------------------------------- | -------- |
| 账号与身份域 | acc_     | acc_user, acc_verify                                        | UR-01    |
| 商品域       | goods_   | goods_category, goods_item, goods_image, goods_favorite     | UR-02/03/09 |
| 沟通域       | msg_     | msg_conversation, msg_message                               | UR-04    |
| 交易域       | trade_   | trade_order, trade_review                                   | UR-05    |
| 治理域       | gov_     | gov_report, gov_item_audit, gov_credit_log                  | UR-06/07/08 |
| 系统支撑域   | sys_     | sys_admin_log                                               | UR-07/08/09/10 |
"""

from app.models.account import AccUser, AccVerify
from app.models.goods import GoodsCategory, GoodsFavorite, GoodsImage, GoodsItem
from app.models.governance import GovCreditLog, GovItemAudit, GovReport
from app.models.message import MsgConversation, MsgMessage
from app.models.system import SysAdminLog
from app.models.trade import TradeOrder, TradeReview

__all__ = [
    # 账号与身份域
    "AccUser",
    "AccVerify",
    # 商品域
    "GoodsCategory",
    "GoodsItem",
    "GoodsImage",
    "GoodsFavorite",
    # 沟通域
    "MsgConversation",
    "MsgMessage",
    # 交易域
    "TradeOrder",
    "TradeReview",
    # 治理域
    "GovReport",
    "GovItemAudit",
    "GovCreditLog",
    # 系统支撑域
    "SysAdminLog",
]
