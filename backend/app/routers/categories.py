"""分类字典（API-05）。"""

from __future__ import annotations

from fastapi import APIRouter

from app.core.response import ok
from app.services import category_service

router = APIRouter(tags=["分类"])


@router.get("/categories", summary="API-05 启用中的分类字典")
async def list_categories():
    return ok({"items": await category_service.list_enabled()})
