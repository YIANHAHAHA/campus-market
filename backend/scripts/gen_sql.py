"""生成可直接在 Navicat 执行的 MySQL 脚本。

产物（backend/sql/）：
    01_schema_mysql.sql  建库 + 14 张表的 DDL（含注释、索引、外键）
    02_seed_mysql.sql    演示数据 INSERT（与前端 mock 一致，来自 sqlite 库）

用法：
    DB_ENGINE=sqlite py scripts/gen_sql.py
"""

from __future__ import annotations

import asyncio
import re
import sqlite3
import sys
from datetime import date, datetime, time
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from tortoise import Tortoise  # noqa: E402
from tortoise.backends.mysql.client import MySQLClient  # noqa: E402
from tortoise.backends.mysql.schema_generator import MySQLSchemaGenerator  # noqa: E402

from app.config import settings  # noqa: E402
from app.database import close_db, init_db  # noqa: E402

SQL_DIR = ROOT / "sql"

# 父表在前，保证 INSERT 时外键已存在
TABLE_ORDER = [
    "acc_user",
    "acc_verify",
    "goods_category",
    "goods_item",
    "goods_image",
    "goods_favorite",
    "msg_conversation",
    "msg_message",
    "trade_order",
    "trade_review",
    "gov_report",
    "gov_item_audit",
    "gov_credit_log",
    "sys_admin_log",
]

HEADER = """-- =============================================================
-- 校园二手交易平台 · MySQL 建库脚本
-- 由 backend/scripts/gen_sql.py 依据 Tortoise ORM 模型自动生成
-- 适用：MySQL 8.0 / Navicat 直接运行
-- 执行顺序：先 01_schema_mysql.sql，再 02_seed_mysql.sql
-- =============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `{db}` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE `{db}`;

"""


def mysql_ddl() -> str:
    """按依赖顺序生成 14 张表的 CREATE TABLE。"""
    fake = SimpleNamespace(
        charset=settings.DB_CHARSET,
        capabilities=MySQLClient.capabilities,
        connection_name="default",
        database=settings.DB_NAME,
    )
    gen = MySQLSchemaGenerator(fake)

    models = {m._meta.db_table: m for m in Tortoise.apps.get_models_iterable()}
    pending = dict(models)
    done: set[str] = set()
    ordered: list[str] = []
    while pending:
        progressed = False
        for table, model in list(pending.items()):
            info = gen._get_table_sql(model, safe=True)
            refs = {r for r in info["references"] if r != table}
            if refs.issubset(done):
                ordered.append(info["table_creation_string"])
                done.add(table)
                pending.pop(table)
                progressed = True
        if not progressed:  # 循环外键兜底
            for table, model in pending.items():
                ordered.append(gen._get_table_sql(model, safe=True)["table_creation_string"])
            break

    body = "\n\n".join(s.rstrip().rstrip(";") + ";" for s in ordered)
    body = body.replace("\\n", " / ")
    footer = "\n\nSET FOREIGN_KEY_CHECKS = 1;\n"
    return HEADER.format(db=settings.DB_NAME) + body + footer


def _lit(v) -> str:
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float, Decimal)):
        return str(v)
    if isinstance(v, (datetime, date, time)):
        return "'" + str(v)[:19].replace("T", " ") + "'"
    if isinstance(v, (bytes, bytearray)):
        return "0x" + bytes(v).hex()
    s = str(v)
    # sqlite 里部分时间列以文本存储且带 +08:00 时区后缀，MySQL DATETIME 不接受
    if re.match(r"^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}", s):
        s = s[:19].replace("T", " ")
    s = s.replace("\\", "\\\\").replace("'", "''").replace("\r", "\\r").replace("\n", "\\n")
    return "'" + s + "'"


def mysql_seed() -> str:
    """把 sqlite 里的演示数据导出成 INSERT 语句。"""
    con = sqlite3.connect(settings.SQLITE_PATH)
    con.row_factory = sqlite3.Row
    out = [
        "-- =============================================================",
        "-- 校园二手交易平台 · 演示数据",
        "-- 由 backend/scripts/gen_sql.py 从本地 sqlite 库导出",
        "-- 学生演示账号密码 123456，管理员 ADMIN001 密码 zxcv1234（bcrypt 哈希，勿明文比对）",
        "-- =============================================================",
        "",
        "SET NAMES utf8mb4;",
        "SET FOREIGN_KEY_CHECKS = 0;",
        f"USE `{settings.DB_NAME}`;",
        "",
    ]
    total = 0
    for table in TABLE_ORDER:
        try:
            rows = con.execute(f"SELECT * FROM `{table}`").fetchall()
        except sqlite3.OperationalError:
            continue
        if not rows:
            out.append(f"-- {table}: 无数据\n")
            continue
        cols = rows[0].keys()
        col_sql = ", ".join(f"`{c}`" for c in cols)
        out.append(f"-- {table}（{len(rows)} 行）")
        out.append(f"DELETE FROM `{table}`;")
        for r in rows:
            vals = ", ".join(_lit(r[c]) for c in cols)
            out.append(f"INSERT INTO `{table}` ({col_sql}) VALUES ({vals});")
        out.append("")
        total += len(rows)
    con.close()
    out.append("SET FOREIGN_KEY_CHECKS = 1;")
    out.append("")
    print(f"[3/3] 共导出 {total} 行数据")
    return "\n".join(out)


async def main() -> None:
    SQL_DIR.mkdir(parents=True, exist_ok=True)
    print("[1/3] 连接模型（sqlite 侧）")
    await init_db()

    print("[2/3] 生成 MySQL DDL")
    ddl = mysql_ddl()
    (SQL_DIR / "01_schema_mysql.sql").write_text(ddl, encoding="utf-8")
    print(f"  sql/01_schema_mysql.sql（{len(ddl.splitlines())} 行）")

    seed = mysql_seed()
    (SQL_DIR / "02_seed_mysql.sql").write_text(seed, encoding="utf-8")
    print(f"  sql/02_seed_mysql.sql（{len(seed.splitlines())} 行）")

    await close_db()


if __name__ == "__main__":
    asyncio.run(main())
