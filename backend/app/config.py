"""全局配置：从 .env 读取，缺省值可直接本地跑起来。"""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ---------- 应用 ----------
    APP_NAME: str = "校园二手交易平台 API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    API_PREFIX: str = "/api/v1"

    # ---------- 数据库 ----------
    # mysql：正式环境，配合 Navicat 查看；sqlite：不装库也能跑通全流程
    DB_ENGINE: str = "mysql"
    DB_HOST: str = "127.0.0.1"
    DB_PORT: int = 3306
    DB_USER: str = "root"
    DB_PASSWORD: str = ""
    DB_NAME: str = "campus_market"
    DB_CHARSET: str = "utf8mb4"
    DB_ECHO: bool = False
    # 连接池
    DB_POOL_MIN: int = 1
    DB_POOL_MAX: int = 10
    # sqlite 数据文件（DB_ENGINE=sqlite 时生效）
    SQLITE_PATH: str = str(BASE_DIR / "campus_market.sqlite3")

    # ---------- JWT ----------
    JWT_SECRET: str = "campus-market-dev-secret-change-me"
    JWT_ALGORITHM: str = "HS256"
    # 学生令牌有效期（分钟）
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7
    # 管理员令牌有效期（分钟），管理端更短
    ADMIN_TOKEN_EXPIRE_MINUTES: int = 60 * 2

    # ---------- 业务 ----------
    # 意向登记后多少小时未确认成交自动失效
    TRADE_INTENT_TTL_HOURS: int = 72
    # 待审核商品超过多少小时标记为超时提醒
    REVIEW_SLA_HOURS: int = 2
    # 校内邮箱域名（注册校验）
    CAMPUS_EMAIL_DOMAIN: str = "campus.edu.cn"
    # 后台清理任务间隔（秒），0 表示关闭
    BG_TASK_INTERVAL: int = 600

    # ---------- 分页 ----------
    PAGE_SIZE_DEFAULT: int = 20
    PAGE_SIZE_MAX: int = 50

    # ---------- 限流（次 / 分钟） ----------
    RATE_LIMIT_USER: int = 60
    RATE_LIMIT_ANON: int = 20
    RATE_LIMIT_STRICT: int = 10

    # ---------- 幂等 ----------
    IDEMPOTENCY_TTL_SECONDS: int = 600

    # ---------- 静态资源 ----------
    MEDIA_DIR: str = str(BASE_DIR / "media")
    MEDIA_URL: str = "/media"

    # ---------- CORS ----------
    CORS_ORIGINS: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:5178,http://127.0.0.1:5178,"
        "http://localhost:5179,http://127.0.0.1:5179"
    )

    @property
    def is_sqlite(self) -> bool:
        return self.DB_ENGINE.lower() == "sqlite"

    @property
    def database_url(self) -> str:
        if self.is_sqlite:
            return f"sqlite://{self.SQLITE_PATH}"
        return (
            f"mysql://{self.DB_USER}:{self.DB_PASSWORD}@{self.DB_HOST}:{self.DB_PORT}"
            f"/{self.DB_NAME}?charset={self.DB_CHARSET}"
        )

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
