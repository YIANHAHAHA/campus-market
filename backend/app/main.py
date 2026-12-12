"""FastAPI 应用装配。"""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import settings
from app.core.errors import ApiError, ErrorCode, HTTP_STATUS
from app.core.response import fail, new_request_id, now_iso, request_id_var
from app.database import close_db, init_db
from app.routers import admin, auth, categories, conversations, items, public, reports, trades, users

logger = logging.getLogger("campus_market")

# HTTP 状态 → 业务错误码（框架自身抛出的 404/405 等）
_HTTP_TO_CODE = {
    400: ErrorCode.PARAM_INVALID,
    401: ErrorCode.UNAUTHORIZED,
    403: ErrorCode.FORBIDDEN,
    404: ErrorCode.NOT_FOUND,
    409: ErrorCode.CONFLICT,
    429: ErrorCode.RATE_LIMITED,
    500: ErrorCode.SERVER_ERROR,
}


async def _expire_loop() -> None:
    """后台任务：定期把超时未确认的交易意向置为失效。"""
    from app.services import trade_service

    while True:
        try:
            await asyncio.sleep(max(60, settings.BG_TASK_INTERVAL))
            count = await trade_service.expire_stale_trades()
            if count:
                logger.info("已自动失效 %d 条超时交易意向", count)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # 后台任务不能因单次异常退出
            logger.warning("交易超时清理失败：%s", exc)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db(create_schema=False)
    Path(settings.MEDIA_DIR).mkdir(parents=True, exist_ok=True)
    task = None
    if settings.BG_TASK_INTERVAL > 0:
        task = asyncio.create_task(_expire_loop())
    logger.info(
        "服务启动：%s v%s，引擎 %s",
        settings.APP_NAME,
        settings.APP_VERSION,
        "sqlite" if settings.is_sqlite else "mysql",
    )
    yield
    if task:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass
    await close_db()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "校园二手交易平台后端。接口清单见《软件项目核心文档合订本》第 5 章，"
        "统一响应结构为 code / message / requestId / data。"
    ),
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)


# ---------------- 中间件 ----------------
@app.middleware("http")
async def request_context(request: Request, call_next):
    """注入 requestId，并在响应头回传 X-Request-Id。"""
    rid = request.headers.get("X-Request-Id") or new_request_id()
    token = request_id_var.set(rid)
    try:
        response = await call_next(request)
    finally:
        request_id_var.reset(token)
    response.headers["X-Request-Id"] = rid
    response.headers["X-Server-Time"] = now_iso()
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-Id", "X-Server-Time", "Retry-After"],
)


# ---------------- 异常处理 ----------------
@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError):
    data = {"fields": exc.fields} if exc.fields else exc.data
    return JSONResponse(
        status_code=exc.http_status,
        content=fail(exc.code, exc.message, data=data),
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    """Pydantic 校验失败统一转成 40001，并在 fields 里给出字段级原因。"""
    fields: dict[str, str] = {}
    for err in exc.errors():
        loc = [str(p) for p in err.get("loc", []) if p not in ("body", "query", "path")]
        key = ".".join(loc) or "body"
        msg = err.get("msg", "格式不正确")
        msg = msg.replace("Value error, ", "").replace("String should ", "应为")
        fields.setdefault(key, msg)
    first = next(iter(fields.values()), "参数缺失或格式非法")
    return JSONResponse(
        status_code=HTTP_STATUS[ErrorCode.PARAM_INVALID],
        content=fail(ErrorCode.PARAM_INVALID, first, data={"fields": fields}),
    )


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    code = _HTTP_TO_CODE.get(exc.status_code, ErrorCode.PARAM_INVALID)
    message = exc.detail if isinstance(exc.detail, str) else "请求失败"
    if exc.status_code == 404 and message == "Not Found":
        message = "接口不存在"
    if exc.status_code == 405:
        message = "请求方法不被支持"
    return JSONResponse(
        status_code=exc.status_code,
        content=fail(code, message),
        headers=getattr(exc, "headers", None),
    )


@app.exception_handler(Exception)
async def unhandled_handler(request: Request, exc: Exception):
    logger.exception("未捕获异常：%s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content=fail(ErrorCode.SERVER_ERROR, "服务内部错误，请稍后重试"),
    )


# ---------------- 路由 ----------------
API = settings.API_PREFIX
for module in (auth, users, categories, items, conversations, trades, reports, admin, public):
    app.include_router(module.router, prefix=API)


@app.get("/health", tags=["系统"], summary="健康检查")
async def health():
    from tortoise import Tortoise

    db_ok = False
    try:
        conn = Tortoise.get_connection("default")
        await conn.execute_query("SELECT 1")
        db_ok = True
    except Exception:
        db_ok = False
    return {
        "code": 0 if db_ok else ErrorCode.SERVER_ERROR,
        "message": "ok" if db_ok else "database unreachable",
        "requestId": request_id_var.get(),
        "data": {
            "app": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "engine": "sqlite" if settings.is_sqlite else "mysql",
            "database": "up" if db_ok else "down",
            "serverTime": now_iso(),
        },
    }


@app.get("/", include_in_schema=False)
async def root():
    return {
        "code": 0,
        "message": "ok",
        "requestId": request_id_var.get(),
        "data": {
            "name": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "docs": "/docs",
            "api": API,
        },
    }


# 静态资源：商品图片等上传文件
_media = Path(settings.MEDIA_DIR)
_media.mkdir(parents=True, exist_ok=True)
app.mount(settings.MEDIA_URL, StaticFiles(directory=str(_media)), name="media")
