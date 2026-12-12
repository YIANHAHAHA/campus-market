# 校园二手交易平台 · 后端

FastAPI + Tortoise ORM 实现，对应《软件项目核心文档合订本》第 5 章接口设计与第 6 章数据库设计。
支持 MySQL（正式）与 SQLite（免安装演示）两种引擎，一套代码切换。

## 技术栈

| 层次 | 选型 |
| --- | --- |
| Web 框架 | FastAPI 0.141 |
| ORM | Tortoise ORM 1.1（异步） |
| 数据库 | MySQL 8.0（aiomysql）/ SQLite（aiosqlite） |
| 鉴权 | JWT（PyJWT）+ bcrypt 口令哈希 |
| 校验 | Pydantic v2 |
| 文档 | OpenAPI 自动生成，`/docs` 可交互调试 |

## 目录结构

```
backend/
├─ app/
│  ├─ main.py            应用装配、异常处理、健康检查
│  ├─ config.py          配置（.env）
│  ├─ database.py        Tortoise 初始化（双引擎）
│  ├─ deps.py            登录态、管理员权限、分页依赖
│  ├─ models/            14 张表的 ORM 模型（6 大域）
│  ├─ schemas/           请求体校验
│  ├─ services/          业务逻辑（状态机、信用分、审核留痕）
│  ├─ routers/           路由层，统一挂在 /api/v1
│  └─ core/              响应封装、错误码、安全、限流、幂等、序列化
├─ scripts/
│  ├─ init_db.py         建表（--engine sqlite|mysql --drop）
│  ├─ seed.py            灌入演示数据（--reset 先清空）
│  ├─ gen_sql.py         生成 Navicat 可执行的 MySQL 脚本
│  └─ e2e_test.py        端到端联调（29 项断言）
├─ sql/
│  ├─ 01_schema_mysql.sql  建库 + 14 张表 DDL
│  └─ 02_seed_mysql.sql    演示数据 INSERT
├─ media/                上传文件静态目录
└─ requirements.txt
```

## 快速开始（SQLite，零依赖）

```bash
cd backend
pip install -r requirements.txt

# 1. 建表
DB_ENGINE=sqlite py scripts/init_db.py --engine sqlite

# 2. 灌演示数据（约 1 分钟，bcrypt 逐账号哈希）
DB_ENGINE=sqlite py scripts/seed.py --reset

# 3. 启动
DB_ENGINE=sqlite py -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

- 接口文档：http://127.0.0.1:8000/docs
- 健康检查：http://127.0.0.1:8000/health （`database: up` 表示连接正常）
- 前端已配置 `/api` 代理到 8000，Vite 起在 5178 即可联调。

## 使用 MySQL（Navicat）

1. Navicat 连接本机 MySQL，新建库 `campus_market`（或直接跑脚本，里面含建库语句）。
2. 依次执行 `sql/01_schema_mysql.sql`、`sql/02_seed_mysql.sql`。
3. 复制 `.env.example` 为 `.env`，改 `DB_ENGINE=mysql` 与 `DB_PASSWORD`。
4. `py -m uvicorn app.main:app --port 8000 --reload`。

脚本由模型自动生成，改了模型后重新执行 `DB_ENGINE=sqlite py scripts/gen_sql.py` 即可同步。

## 演示账号

| 角色 | 账号 | 密码 | 说明 |
| --- | --- | --- | --- |
| 学生 | 20221101 | 123456 | 陈小豪，商品最多 |
| 学生 | 20213102 | 123456 | 林小雨 |
| 学生 | 20201109 | 123456 | 一鸣，状态 limited（受限） |
| 管理员 | ADMIN001 | zxcv1234. | 张老师，审核 / 举报 / 统计 |

## 接口概览

统一响应：`{ code, message, requestId, data }`，`code=0` 为成功。

文档第 5 章清单为 **37 个接口**（学生端 27 + 管理端 10）；实现共 **41 个路径 / 47 个操作**，差额来自三类：同一路径的不同方法（如 `/trades/{id}` 的 PATCH/POST）、健康检查 `/health`、以及联调必需的辅助接口（`/users?ids=` 批量用户卡片、`/stats/public` 首页公开计数、`/users/{id}/reviews` 某人收到的评价）。

| 模块 | 主要接口 |
| --- | --- |
| 认证 | 注册、登录、退出、当前账号、改密、学院字典 |
| 用户 | `GET /users?ids=1,2,3` 批量用户卡片（列表页补卖家昵称/头像，上限 100）、`GET /users/{id}/reviews`（某人收到的评价 + 评分分布） |
| 商品 | 检索筛选、详情、发布、编辑、删除、上下架、我的闲置、收藏 |
| 沟通 | 会话列表、创建会话、消息拉取、发送、已读 |
| 交易 | 登记意向、确认/完成/取消、我的交易、互评、信用流水 |
| 治理 | 举报提交、我的举报、审核队列、审核留痕、工单处置、分类维护、运营统计、操作日志 |
| 公开 | `GET /stats/public` 首页计数（在售 / 认证同学 / 今日上新 / 已成交），免登录 |

商品状态操作 `PATCH /items/{id}/status` 支持 6 个动作：`submit`（草稿→待审核）、`draft`（撤回为草稿）、`off_shelf`、`on_sale`、`reserved`、`sold`，非法流转返回 40901。

错误码：`40001` 参数非法、`40101` 未登录/令牌失效、`40301` 无权限、`40401` 不存在、`40901` 状态冲突、`42901` 触发限流、`50001` 服务异常。

## 与前端联调

前端 `campus-market-frontend` 已全量接入本服务，页面不再使用任何 Mock 数据：

- 启动：先起本服务（8000），再起 Vite（5178，`/api` 由代理转发）。
- 登录后令牌存 localStorage 的 `campus-market:token`，请求自动带 `Authorization: Bearer`。
- 前端启动时调 `loadWorkspace()` 一次拉齐「我的」数据（我的闲置/收藏/会话/交易/评价/举报/统计），未登录时只调 `loadPublic()`（商品 + 分类 + `/stats/public` + 卖家批量）。
- 字段差异（ISO 时间、DECIMAL 字符串）由前端 `src/api/mappers.js` 统一转换，后端保持字符串精度不丢。

自检脚本 `campus-market-frontend/scripts/ui_test.mjs` 用无头浏览器跑「注册 → 发布 → 退出 → 重新登录」，当前 5 项全部通过。

## 自检

```bash
py scripts/e2e_test.py
```

覆盖「注册 → 发布 → 审核 → 检索 → 收藏 → 私信 → 意向 → 成交 → 互评 → 举报 → 统计 → 退出」全链路，
SQLite 与 MySQL 两种引擎下均 29 项全部通过。

注意：自检会真实写入账号与商品。跑完建议执行 `py scripts/seed.py --reset` 恢复演示基线
（清空 14 张表后重灌 6 用户 / 15 商品 / 3 交易 / 2 评价 / 3 举报）。
