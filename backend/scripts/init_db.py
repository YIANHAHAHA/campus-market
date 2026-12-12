"""建库 + 建表。

用法：
    py scripts/init_db.py                 # 建库建表（MySQL）
    py scripts/init_db.py --engine sqlite # 用 SQLite 建表，免装 MySQL
    py scripts/init_db.py --drop          # 先删掉同名库再重建（谨慎）
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="初始化校园二手交易平台数据库")
    parser.add_argument("--engine", choices=["mysql", "sqlite"], help="覆盖 .env 的 DB_ENGINE")
    parser.add_argument("--drop", action="store_true", help="重建前先删除已有库")
    return parser.parse_args()


async def ensure_mysql_database(drop: bool = False) -> None:
    """连到 MySQL 实例（不指定库）建库。"""
    import aiomysql

    from app.config import settings

    conn = await aiomysql.connect(
        host=settings.DB_HOST,
        port=settings.DB_PORT,
        user=settings.DB_USER,
        password=settings.DB_PASSWORD,
        charset=settings.DB_CHARSET,
        autocommit=True,
    )
    try:
        async with conn.cursor() as cur:
            if drop:
                await cur.execute(f"DROP DATABASE IF EXISTS `{settings.DB_NAME}`")
                print(f"  已删除旧库 {settings.DB_NAME}")
            await cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{settings.DB_NAME}` "
                "DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
            await cur.execute(
                "SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=%s",
                (settings.DB_NAME,),
            )
            row = await cur.fetchone()
            print(f"  数据库 {settings.DB_NAME}：{'已存在' if row else '创建失败'}")
    finally:
        conn.close()


async def main() -> None:
    args = parse_args()
    if args.engine:
        os.environ["DB_ENGINE"] = args.engine

    # 配置在导入时读取环境变量，必须放在设置 os.environ 之后
    from app.config import settings
    from app.database import close_db, init_db
    from tortoise import Tortoise

    print(f"[1/3] 引擎：{'sqlite' if settings.is_sqlite else 'mysql'}")
    if settings.is_sqlite:
        path = Path(settings.SQLITE_PATH)
        if args.drop and path.exists():
            path.unlink()
            print(f"  已删除旧文件 {path.name}")
        path.parent.mkdir(parents=True, exist_ok=True)
    else:
        print(f"  目标：{settings.DB_USER}@{settings.DB_HOST}:{settings.DB_PORT}/{settings.DB_NAME}")
        await ensure_mysql_database(drop=args.drop)

    print("[2/3] 连接并建表")
    await init_db(create_schema=True)

    conn = Tortoise.get_connection("default")
    rows = await conn.execute_query_dict(
        "SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA=%s ORDER BY TABLE_NAME"
        if not settings.is_sqlite
        else "SELECT name AS t FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
        [settings.DB_NAME] if not settings.is_sqlite else [],
    )
    tables = [r["t"] for r in rows]
    print(f"  共 {len(tables)} 张表：{', '.join(tables)}")

    print("[3/3] 关闭连接")
    await close_db()
    print("完成。下一步：py scripts/seed.py 灌入演示数据")


if __name__ == "__main__":
    asyncio.run(main())
