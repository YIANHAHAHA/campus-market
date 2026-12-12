"""灌入演示数据。

数据源：campus-market-frontend/src/data/mock.js 导出的 mock_dump.json，
保证后端库里看到的商品、用户、会话、交易与前端演示完全一致。

用法：
    py scripts/seed.py                 # 追加（已存在则跳过，按唯一键判断）
    py scripts/seed.py --reset         # 先清空业务表再灌
    py scripts/seed.py --engine sqlite # 指定引擎（默认读 .env）
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

DUMP = Path(__file__).resolve().parent / "mock_dump.json"

# 学生演示账号的统一密码
DEMO_PASSWORD = "123456"
# 管理员演示账号的密码（与学生分开，避免学生口令外泄即拿到管理权限）
ADMIN_PASSWORD = "zxcv1234."

# 清空顺序：先子表后父表，避免外键约束报错
RESET_ORDER = [
    "SysAdminLog",
    "GovCreditLog",
    "GovItemAudit",
    "GovReport",
    "TradeReview",
    "TradeOrder",
    "MsgMessage",
    "MsgConversation",
    "GoodsFavorite",
    "GoodsImage",
    "GoodsItem",
    "GoodsCategory",
    "AccVerify",
    "AccUser",
]


def ts(ms: int | None) -> datetime | None:
    """JS 毫秒时间戳 → 本地 naive datetime（MySQL DATETIME 无时区）。"""
    if not ms:
        return None
    return datetime.fromtimestamp(ms / 1000)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="灌入校园二手交易平台演示数据")
    parser.add_argument("--engine", choices=["mysql", "sqlite"], help="覆盖 .env 的 DB_ENGINE")
    parser.add_argument("--reset", action="store_true", help="灌数据前清空业务表")
    return parser.parse_args()


async def clear_all() -> None:
    from app import models

    for name in RESET_ORDER:
        model = getattr(models, name)
        await model.all().delete()
    print("  已清空 14 张业务表")


async def seed_users(data: dict) -> dict[int, "object"]:
    from app.core import security
    from app.models import AccUser, AccVerify
    from app.models.enums import UserRole, UserStatus, VerifyMethod, VerifyStatus

    pwd = security.hash_password(DEMO_PASSWORD)
    admin_pwd = security.hash_password(ADMIN_PASSWORD)
    users: dict[int, object] = {}
    for u in data["USERS"]:
        obj, created = await AccUser.get_or_create(
            id=u["id"],
            defaults=dict(
                student_no=u["student_no"],
                real_name=u["real_name"],
                nickname=u["nickname"],
                email=u["email"],
                password_hash=admin_pwd if u["role"] == "admin" else pwd,
                college=u["college"],
                grade=u.get("grade", "—"),
                trade_place=u.get("trade_place", ""),
                avatar_text=u.get("avatar_text", u["nickname"][:1]),
                credit_score=u.get("credit_score", 100),
                role=UserRole.ADMIN if u["role"] == "admin" else UserRole.STUDENT,
                status=UserStatus(u.get("status", "active")),
                bio=u.get("bio", ""),
                verified=bool(u.get("verified", True)),
                created_at=ts(u.get("joined_at")),
                updated_at=ts(u.get("joined_at")),
            ),
        )
        users[u["id"]] = obj
        if created:
            await AccVerify.create(
                user_id=obj.id,
                student_no=obj.student_no,
                email=obj.email,
                method=VerifyMethod.STUDENT_NO_EMAIL,
                status=VerifyStatus.PASSED,
                remark="演示数据：学号与校园邮箱域名匹配，自动通过",
                verified_at=ts(u.get("joined_at")),
            )
    print(f"  账号 {len(users)} 个（学生 {sum(1 for u in data['USERS'] if u['role']=='student')}，"
          f"管理员 {sum(1 for u in data['USERS'] if u['role']=='admin')}），"
          f"学生密码 {DEMO_PASSWORD}，管理员密码 {ADMIN_PASSWORD}")
    return users


async def seed_categories(data: dict) -> dict[str, "object"]:
    from app.models import GoodsCategory

    cats: dict[str, object] = {}
    for c in data["CATEGORIES"]:
        obj, _ = await GoodsCategory.get_or_create(
            id=c["id"],
            defaults=dict(name=c["name"], emoji=c["emoji"], sort=c["sort"], enabled=c["enabled"]),
        )
        cats[c["name"]] = obj
    print(f"  分类 {len(cats)} 个")
    return cats


async def seed_items(data: dict, users: dict, cats: dict) -> dict[int, "object"]:
    from app.models import GoodsImage, GoodsItem
    from app.models.enums import ConditionLevel, ItemStatus

    items: dict[int, object] = {}
    for it in data["ITEMS"]:
        obj, created = await GoodsItem.get_or_create(
            id=it["id"],
            defaults=dict(
                seller_id=it["seller_id"],
                category_id=cats[it["category"]].id,
                title=it["title"],
                description=it["description"],
                price=it["price"],
                original_price=it.get("original_price"),
                condition_level=ConditionLevel(it["condition"]),
                trade_place=it["trade_place"],
                status=ItemStatus(it["status"]),
                reject_reason=it.get("reject_reason", ""),
                cover_url=(it.get("image_urls") or [""])[0],
                views=it.get("views", 0),
                favorite_count=it.get("favorite_count", 0),
                published_at=ts(it.get("created_at")),
                created_at=ts(it.get("created_at")),
                updated_at=ts(it.get("updated_at")),
            ),
        )
        items[it["id"]] = obj
        if created:
            for i, url in enumerate(it.get("image_urls") or []):
                await GoodsImage.create(item_id=obj.id, url=url, sort=i)
    print(f"  商品 {len(items)} 件（在售 {sum(1 for x in data['ITEMS'] if x['status']=='on_sale')}，"
          f"待审核 {sum(1 for x in data['ITEMS'] if x['status']=='pending')}）")
    return items


async def seed_favorites(data: dict) -> None:
    from app.models import GoodsFavorite

    n = 0
    for f in data["FAVORITES"]:
        _, created = await GoodsFavorite.get_or_create(
            user_id=f["user_id"], item_id=f["item_id"],
            defaults=dict(created_at=ts(f.get("created_at"))),
        )
        n += 1 if created else 0
    print(f"  收藏 {n} 条")


async def seed_conversations(data: dict) -> None:
    from app.models import MsgConversation, MsgMessage

    for c in data["CONVERSATIONS"]:
        msgs = c.get("messages", [])
        last = msgs[-1] if msgs else None
        conv, created = await MsgConversation.get_or_create(
            id=c["id"],
            defaults=dict(
                item_id=c["item_id"],
                buyer_id=c["buyer_id"],
                seller_id=c["seller_id"],
                last_message=(last["content"][:120] if last else ""),
                last_message_at=ts(c.get("updated_at")),
                buyer_unread=sum(1 for m in msgs if not m["read"] and m["sender_id"] == c["seller_id"]),
                seller_unread=sum(1 for m in msgs if not m["read"] and m["sender_id"] == c["buyer_id"]),
                created_at=ts(msgs[0]["created_at"]) if msgs else None,
                updated_at=ts(c.get("updated_at")),
            ),
        )
        if created:
            for m in msgs:
                # 消息 id 在 mock 里是「会话内序号」，全局会撞车，这里交给自增主键
                await MsgMessage.create(
                    conversation_id=conv.id,
                    sender_id=m["sender_id"],
                    content=m["content"],
                    is_read=m["read"],
                    created_at=ts(m["created_at"]),
                )
    print(f"  会话 {len(data['CONVERSATIONS'])} 条，消息 "
          f"{sum(len(c.get('messages', [])) for c in data['CONVERSATIONS'])} 条")


async def seed_trades(data: dict) -> None:
    from app.models import TradeOrder
    from app.models.enums import TradeStatus

    n = 0
    for t in data["TRADES"]:
        _, created = await TradeOrder.get_or_create(
            id=t["id"],
            defaults=dict(
                item_id=t["item_id"],
                buyer_id=t["buyer_id"],
                seller_id=t["seller_id"],
                status=TradeStatus(t["status"]),
                note=t.get("note", ""),
                confirmed_at=ts(t.get("created_at")) if t["status"] in ("confirmed", "completed") else None,
                completed_at=ts(t.get("completed_at")),
                created_at=ts(t.get("created_at")),
                updated_at=ts(t.get("completed_at") or t.get("created_at")),
            ),
        )
        n += 1 if created else 0
    print(f"  交易 {n} 条（意向 / 待确认 / 已完成各一）")


async def seed_reviews(data: dict) -> None:
    from app.models import TradeReview

    n = 0
    for r in data["REVIEWS"]:
        # mock 中 id=3/4 指向历史交易 91/92，本次种子未建这两笔，跳过以免外键悬空
        exists = await TradeReview.filter(trade_id=r["trade_id"], from_user_id=r["from_user_id"]).exists()
        if exists:
            continue
        try:
            await TradeReview.create(
                id=r["id"],
                trade_id=r["trade_id"],
                from_user_id=r["from_user_id"],
                to_user_id=r["to_user_id"],
                rating=r["rating"],
                content=r["content"],
                tags=",".join(r.get("tags", [])),
                created_at=ts(r.get("created_at")),
            )
            n += 1
        except Exception as exc:  # 交易不存在时跳过，不中断种子
            print(f"    跳过评价 {r['id']}：{type(exc).__name__}")
    print(f"  评价 {n} 条")


async def seed_reports(data: dict) -> None:
    from app.models import GovReport
    from app.models.enums import ReportStatus, ReportTargetType

    admin = 99
    n = 0
    for r in data["REPORTS"]:
        obj, created = await GovReport.get_or_create(
            id=r["id"],
            defaults=dict(
                reporter_id=r["reporter_id"],
                target_type=ReportTargetType(r["target_type"]),
                target_id=r["target_id"],
                reason=r["reason"],
                detail=r.get("detail", ""),
                status=ReportStatus(r["status"]),
                result=r.get("result", ""),
                handler_id=admin if r["status"] in ("processing", "done") else None,
                handled_at=ts(r.get("created_at")) if r["status"] == "done" else None,
                created_at=ts(r.get("created_at")),
                updated_at=ts(r.get("created_at")),
            ),
        )
        n += 1 if created else 0
    print(f"  举报 {n} 条（待受理 / 处理中 / 已完成各一）")


async def seed_audits_and_logs(data: dict) -> None:
    """审核留痕、信用分流水、管理端日志：由演示数据反推，保证页面对得上。"""
    from app.models import AccUser, GoodsItem, GovCreditLog, GovItemAudit, GovReport, SysAdminLog
    from app.models.enums import AdminModule, AuditAction, CreditSource

    if await GovItemAudit.all().count() == 0:
        # 111 号商品：曾因图片模糊驳回，补充后通过
        await GovItemAudit.create(
            item_id=111, auditor_id=99, action=AuditAction.REJECT,
            reason="第 2 张图看不清机身划痕，请补拍后再提交",
            from_status="pending", to_status="rejected",
        )
        await GovItemAudit.create(
            item_id=111, auditor_id=99, action=AuditAction.APPROVE, reason="",
            from_status="pending", to_status="on_sale",
        )
        # 115 号：描述含外部联系方式，驳回
        await GovItemAudit.create(
            item_id=115, auditor_id=99, action=AuditAction.REJECT,
            reason="描述中含微信号，请移除站外联系方式后重新提交",
            from_status="pending", to_status="rejected",
        )

    if await GovCreditLog.all().count() == 0:
        logs = [
            # (user_id, change, reason, source, source_id)
            (1, -2, "商品描述与实际不符，举报核实成立", CreditSource.REPORT, 3),
            (1, -2, "约定时间未到场，买家反馈", CreditSource.TRADE, 2),
            (2, -1, "首次违规，警告处理", CreditSource.MANUAL, None),
            (3, -8, "多次发布信息不完整的商品", CreditSource.REPORT, 3),
            (4, -10, "发布违规商品，审核驳回", CreditSource.REPORT, 1),
            (4, -12, "多次爽约，恶意占用交易名额", CreditSource.REPORT, 2),
            (5, -5, "交易纠纷，协商后部分退款", CreditSource.TRADE, 2),
        ]
        for uid, change, reason, source, sid in logs:
            user = await AccUser.get(id=uid)
            after = user.credit_score
            before = after - change
            await GovCreditLog.create(
                user_id=uid, change=change, before_score=before, after_score=after,
                reason=reason, source=source, source_id=sid,
                operator_id=99 if source in (CreditSource.REPORT, CreditSource.MANUAL) else None,
            )

    if await SysAdminLog.all().count() == 0:
        await SysAdminLog.create(
            admin_id=99, module=AdminModule.REVIEW, action="approve_item",
            target_type="item", target_id=111, detail="审核通过，商品进入在售",
        )
        await SysAdminLog.create(
            admin_id=99, module=AdminModule.REVIEW, action="reject_item",
            target_type="item", target_id=115, detail="驳回：描述含站外联系方式",
        )
        await SysAdminLog.create(
            admin_id=99, module=AdminModule.REPORT, action="handle_report",
            target_type="report", target_id=3, detail="已联系卖家修改描述，商品保持上架",
        )
        await SysAdminLog.create(
            admin_id=99, module=AdminModule.CATEGORY, action="update_category",
            target_type="category", target_id=8, detail="调整「其他杂货」排序至末位",
        )
    print("  审核留痕 3 条、信用分流水 7 条、管理日志 4 条")


async def main() -> None:
    args = parse_args()
    if args.engine:
        os.environ["DB_ENGINE"] = args.engine

    from app.database import close_db, init_db

    if not DUMP.exists():
        raise SystemExit(f"缺少数据文件 {DUMP}，请先在前端目录导出 mock 数据")

    data = json.loads(DUMP.read_text(encoding="utf-8"))
    print(f"[1/3] 连接数据库（{'sqlite' if os.environ.get('DB_ENGINE', 'mysql') == 'sqlite' else 'mysql'}）")
    await init_db(create_schema=False)

    print("[2/3] 写入演示数据")
    if args.reset:
        await clear_all()
    users = await seed_users(data)
    cats = await seed_categories(data)
    await seed_items(data, users, cats)
    await seed_favorites(data)
    await seed_conversations(data)
    await seed_trades(data)
    await seed_reviews(data)
    await seed_reports(data)
    await seed_audits_and_logs(data)

    from tortoise import Tortoise

    conn = Tortoise.get_connection("default")
    rows = await conn.execute_query_dict(
        "SELECT 'acc_user' t, COUNT(*) c FROM acc_user UNION ALL "
        "SELECT 'goods_item', COUNT(*) FROM goods_item UNION ALL "
        "SELECT 'goods_image', COUNT(*) FROM goods_image UNION ALL "
        "SELECT 'msg_message', COUNT(*) FROM msg_message UNION ALL "
        "SELECT 'trade_order', COUNT(*) FROM trade_order UNION ALL "
        "SELECT 'trade_review', COUNT(*) FROM trade_review UNION ALL "
        "SELECT 'gov_report', COUNT(*) FROM gov_report"
    )
    print("[3/3] 行数：" + "，".join(f"{r['t']}={r['c']}" for r in rows))
    await close_db()
    print("完成。启动服务：py -m uvicorn app.main:app --reload --port 8000")


if __name__ == "__main__":
    # aiosqlite 的后台线程在异常路径下可能拖住解释器退出，这里显式收尾
    try:
        asyncio.run(main())
    except Exception:
        import traceback

        traceback.print_exc()
        sys.stdout.flush()
        os._exit(1)
    sys.stdout.flush()
    os._exit(0)
