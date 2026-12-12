"""Tortoise ORM 初始化。支持 MySQL（正式）与 SQLite（免装库演示）两种引擎。"""

from pathlib import Path

from tortoise import Tortoise

from app.config import settings


def tortoise_config() -> dict:
    if settings.is_sqlite:
        Path(settings.SQLITE_PATH).parent.mkdir(parents=True, exist_ok=True)
        connection = {
            "engine": "tortoise.backends.sqlite",
            "credentials": {"file_path": settings.SQLITE_PATH},
        }
    else:
        connection = {
            "engine": "tortoise.backends.mysql",
            "credentials": {
                "host": settings.DB_HOST,
                "port": settings.DB_PORT,
                "user": settings.DB_USER,
                "password": settings.DB_PASSWORD,
                "database": settings.DB_NAME,
                "charset": settings.DB_CHARSET,
                "minsize": settings.DB_POOL_MIN,
                "maxsize": settings.DB_POOL_MAX,
            },
        }

    return {
        "connections": {"default": connection},
        "apps": {
            "models": {
                "models": ["app.models"],
                "default_connection": "default",
            }
        },
        "use_tz": False,
        "timezone": "Asia/Shanghai",
    }


async def init_db(create_schema: bool = False) -> None:
    """初始化连接。create_schema=True 时按模型建表（等价于 generate_schemas）。

    Tortoise ORM 1.x 把连接状态放进 ContextVar，而 FastAPI 的 lifespan 与请求
    运行在不同任务里，必须打开全局回退，否则请求侧会报「No TortoiseContext」。
    """
    await Tortoise.init(config=tortoise_config(), _enable_global_fallback=True)
    if create_schema:
        await Tortoise.generate_schemas(safe=True)


async def close_db() -> None:
    await Tortoise.close_connections()
