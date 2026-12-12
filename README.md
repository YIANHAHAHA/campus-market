# 校园二手交易平台 · Campus Market

面向校内学生的二手交易 Web 应用：学生发布闲置、检索商品、收藏与私信、线上交易与互评，管理员审核商品、处置举报、维护分类与查看运营数据。

前端 React 18 + Vite，后端 FastAPI + Tortoise ORM，数据库 MySQL / MariaDB（本地可退回 SQLite）。

## 功能概览

**学生端**

- 商品发布（最多 9 张图，标题 2–120 字，价格上限 999999.99）
- 首页推荐、分类筛选、关键词检索、分页（默认 20 / 上限 50）
- 收藏、私信会话、交易意向（72 小时失效）→ 确认 → 完成
- 交易互评（1–5 星，信用分浮动 `{5:+1, 4:0, 3:0, 2:-2, 1:-3}`）
- 举报违规商品、个人中心与账号安全（修改密码）

**管理端**

- 登录入口独立（令牌 2 小时，学生令牌 7 天）
- 商品审核与驳回、举报工单处置、分类维护
- 运营统计（发布 / 成交 / 治理）
- 账号与安全（修改密码）

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | React 18、Vite 5、React Router 6、原生 CSS |
| 后端 | FastAPI、Uvicorn、Pydantic v2、Tortoise ORM、PyJWT、bcrypt |
| 数据库 | MariaDB 10.11 / MySQL 8.0（生产）、SQLite（本地演示） |
| 部署 | Nginx + systemd（单机），见 [部署方案.md](部署方案.md) |

## 目录结构

```
.
├── backend/                  # FastAPI 后端
│   ├── app/                  # 路由、服务、模型、核心工具
│   ├── sql/                  # 01_schema_mysql.sql  02_seed_mysql.sql
│   ├── scripts/              # init_db / seed / gen_sql / e2e_test
│   ├── .env.example
│   └── requirements.txt
├── campus-market-frontend/   # React 前端
│   ├── src/
│   └── public/images/items/  # 18 张演示商品图
├── deploy/                   # 发布脚本（release.ps1 / release.sh）
└── 部署方案.md                # 完整部署、发版与运维文档
```

## 本地运行

### 后端

```bash
cd backend
python -m venv .venv
.venv/bin/pip install -r requirements.txt        # Windows: .venv\Scripts\pip install -r requirements.txt
cp .env.example .env                             # 默认 DB_ENGINE=sqlite，免装数据库
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

首次启动 SQLite 会自动建表；若要灌演示数据：

```bash
python scripts/seed.py            # 追加
python scripts/seed.py --reset    # 清空重灌
```

健康检查：<http://127.0.0.1:8000/health>，接口文档：<http://127.0.0.1:8000/docs>

### 前端

```bash
cd campus-market-frontend
npm install
npm run dev        # http://localhost:5178，/api 已代理到 127.0.0.1:8000
```

## 演示账号

| 角色 | 入口 | 账号 | 密码 |
|---|---|---|---|
| 学生 | `/login` | `20221101` | `123456` |
| 学生 | `/login` | `20213102` / `20231003` / `20201109` / `20220744` | `123456` |
| 管理员 | `/admin/login` | `ADMIN001` | `zxcv1234.` |

> 管理员密码末尾带一个英文句点，与学生密码刻意分开。生产部署后请自行修改。

## 数据库

`backend/sql/` 下两个脚本，顺序不可颠倒：

| 文件 | 内容 |
|---|---|
| `01_schema_mysql.sql` | 14 张表 + 索引 + 外键 |
| `02_seed_mysql.sql` | 演示数据：6 用户 / 8 分类 / 15 商品 / 18 图片 / 会话与交易 |

```bash
mysql -uroot -p < backend/sql/01_schema_mysql.sql
mysql -uroot -p < backend/sql/02_seed_mysql.sql
```

## 部署

完整流程见 **[部署方案.md](部署方案.md)**，包含架构、端口与目录约定、数据库/后端/前端分步命令、验收清单、发版与回滚、备份与安全加固、故障排查对照表。

速览：

```bash
# 服务器（Debian 12）
apt -y install python3-venv python3-pip default-mysql-server nginx
# ... 建库导数据、写 .env、装依赖、起 systemd、配 nginx
```

```powershell
# 本机发版
powershell -ExecutionPolicy Bypass -File .\deploy\release.ps1 -Server <服务器IP>
```

```bash
# 服务器发布（后端有改动加 --api）
bash /srv/campus-market/release.sh
```

## 说明

本仓库不含 `backend/.env`、本地 SQLite 文件、日志、`node_modules`、构建产物与数据库密码，详见 `.gitignore`。
