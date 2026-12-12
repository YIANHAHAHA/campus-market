"""注册、登录相关请求体。"""

from __future__ import annotations

import re

from pydantic import BaseModel, Field, field_validator, model_validator

from app.config import settings
from app.core.constants import COLLEGES, PLACES

STUDENT_NO_RE = re.compile(r"^\d{8}$")
EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
PHONE_LIKE_RE = re.compile(r"^1[3-9]\d{9}$")


class RegisterIn(BaseModel):
    student_no: str = Field(..., description="8 位学号")
    real_name: str = Field(..., min_length=2, max_length=32, description="真实姓名")
    nickname: str = Field(..., min_length=1, max_length=32, description="对外昵称")
    email: str = Field(..., description="校园邮箱，须为 @campus.edu.cn")
    password: str = Field(..., min_length=6, max_length=64)
    college: str = Field(..., description="所属学院，须在 9 个二级学院之内")
    grade: str = Field("", max_length=16, description="年级，如 2022 级")
    trade_place: str = Field("", max_length=64, description="常驻交易地点")

    @field_validator("student_no")
    @classmethod
    def _check_student_no(cls, v: str) -> str:
        v = v.strip()
        if not STUDENT_NO_RE.match(v):
            raise ValueError("学号必须为 8 位数字")
        return v

    @field_validator("email")
    @classmethod
    def _check_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("邮箱格式不正确")
        domain = settings.CAMPUS_EMAIL_DOMAIN.lower()
        if domain and not v.endswith("@" + domain):
            raise ValueError(f"请使用校内邮箱（@{domain}）")
        return v

    @field_validator("real_name", "nickname")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v

    @field_validator("college")
    @classmethod
    def _check_college(cls, v: str) -> str:
        v = v.strip()
        if v not in COLLEGES:
            raise ValueError("请选择有效的二级学院")
        return v

    @field_validator("trade_place")
    @classmethod
    def _check_place(cls, v: str) -> str:
        v = (v or "").strip()
        if v and v not in PLACES and len(v) > 64:
            raise ValueError("自定义地点不超过 64 字")
        return v


class LoginIn(BaseModel):
    student_no: str = Field(..., description="学号；管理员为 ADMIN001")
    password: str = Field(..., min_length=1, max_length=64)

    @field_validator("student_no")
    @classmethod
    def _strip_no(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("请输入学号")
        return v


class AdminLoginIn(LoginIn):
    """管理端登录：账号为 ADMIN001 这类管理员号。"""


class ChangePasswordIn(BaseModel):
    old_password: str = Field(..., min_length=1, max_length=64)
    new_password: str = Field(..., min_length=6, max_length=64)

    @model_validator(mode="after")
    def _diff(self):
        if self.old_password == self.new_password:
            raise ValueError("新密码不能与旧密码相同")
        return self
