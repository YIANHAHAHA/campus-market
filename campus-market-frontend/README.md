# 校园集市 · 校园二手交易平台（前端）

面向本校认证学生的校内二手闲置流转平台前端，依据《软件项目核心文档合订本》第 1～2 章（编制说明、需求分析文档 XQ-URD-001）设计实现。

- 技术栈：React 18 + Hooks（无 class 组件、无 Redux）+ React Router 6 + Vite
- 样式：原生 CSS（设计变量 + 分模块样式），无 UI 框架依赖
- 数据：**全量对接 FastAPI 后端**（`/api/v1`，见 `src/api/`），localStorage 只保留 JWT 令牌，不再缓存业务数据
- 接口层：`client.js`（fetch 封装 / 令牌注入 / 错误归一）+ `mappers.js`（后端字段 → 页面字段）+ `index.js`（按域归类的 API 方法）

## 一、运行

```bash
cd campus-market-frontend
npm install
npm run dev      # http://127.0.0.1:5178
npm run build    # 生产构建
```

演示账号（登录页有「点击填充」按钮）：

| 角色 | 入口 | 账号 | 密码 |
| --- | --- | --- | --- |
| 学生 | `/login` | `20221101`（或任意已注册学号 / 校园邮箱） | `123456` |
| 管理员 | `/admin/login` | `ADMIN001` | `zxcv1234.` |

> 密码由后端 bcrypt 校验，必须与数据库一致；学生演示账号统一 `123456`，管理员演示账号为 `zxcv1234.`（两者刻意不同）。前端不再接受「任意 ≥6 位」。管理员账号登录学生入口会收到后端的 40301 提示并被引导到管理端入口。

学生与管理员为**两个独立登录入口**，互不共用表单：

- `/login` 只接受学生账号。误填管理员账号会提示「该账号为管理员账号，请从管理端入口登录」，页脚提供「管理员入口」跳转。
- `/admin/login` 只接受管理员账号。误填学生账号会提示「该账号为学生账号，无管理权限，请从学生入口登录」。已是管理员访问该页会直接跳转后台。
- 已登录学生访问 `/login` 时，卡片内会提示当前登录身份并提供「退出」按钮，避免「顶栏显示已登录、页面却在登录」的歧义。
- 退出登录按角色分流：管理员回 `/admin/login`，学生回 `/login`。

也可以直接用学号注册新账号（演示环境不做真实短信/邮箱核验）。

## 二、页面与路由

### 学生端

| 路由 | 页面 | 对应需求 |
| --- | --- | --- |
| `/` | 首页：分类入口、最新上架、平台公告、安全须知 | UR-03 |
| `/search` | 检索列表：关键词 + 分类 + 价格区间 + 成色 + 交易地点 + 排序 + 分页 | UR-03 |
| `/item/:id` | 商品详情：实拍图、价格、成色、卖家信用、收藏、私信、登记意向、举报 | UR-03/04/05/06 |
| `/publish` | 发布 / 编辑闲置（`?id=`）：标题、分类、价格、成色、地点、图片、描述，实时预览 | UR-02 |
| `/my/items` | 我的闲置：按状态分组，编辑、撤回、下架、标记售出、重新上架、删除 | UR-02 |
| `/my/favorites` | 我的收藏 | UR-03 |
| `/messages` | 站内私信：会话列表 + 聊天窗口，支持从商品详情直达 | UR-04 |
| `/my/trades` | 交易与评价：意向登记、确认成交、取消、双向互评 | UR-05 |
| `/me` | 个人中心：资料维护、收到的评价、我的举报、账号与安全 | UR-01/05/06 |
| `/login`、`/register` | 学生登录 / 注册（独立于管理端），学号 + 校园邮箱核验 | UR-01 |

### 管理端（独立登录入口 + 独立后台外壳）

| 路由 | 页面 | 对应需求 |
| --- | --- | --- |
| `/admin/login` | 管理员登录：独立页面，不套用前台头部与页脚，深绿品牌区 + 表单区 | UR-07 |
| `/admin/review` | 商品审核：通过 / 驳回（附原因）、超时提醒、已驳回记录 | UR-07 |
| `/admin/reports` | 举报工单：受理、处置（下架商品 / 限制账号）、结论反馈、状态流转 | UR-08 |
| `/admin/categories` | 分类维护：新增、改名、改图标、启用 / 停用 | UR-09 |
| `/admin/stats` | 运营统计：发布趋势、分类分布、交易状态、TOP5、健康度 | UR-10 |

管理端使用自带的深色顶栏（品牌 + 返回前台 + 当前管理员 + 退出）与左侧菜单，不复用学生端的导航与页脚。非管理员访问 `/admin/*` 会被 `RequireAdmin` 拦到 `/admin/login`；已登录的学生会看到全屏「无访问权限」页，可一键退出并转管理员登录。

## 三、目录结构

```
public/images/items/         # 15 件演示商品的实拍图（本地存放，离线可用）
src/
├─ main.jsx                 # 入口，挂载 Provider / Router，引入全部样式
├─ App.jsx                  # 路由表 + RequireAuth / RequireAdmin 路由守卫 + 启动加载态
├─ api/
│  ├─ client.js             # fetch 封装：注入 Bearer 令牌、统一解包 {code,data}、ApiError、401 兜底
│  ├─ mappers.js            # 后端 ISO 时间 / DECIMAL 字符串 → 前端毫秒时间戳 / number
│  └─ index.js              # authApi / itemApi / categoryApi / chatApi / tradeApi / reportApi / adminApi / userApi / statsApi，以及 loadWorkspace / loadPublic
├─ components/
│  ├─ Layout.jsx            # 前台顶部导航（搜索、消息、用户菜单）、页脚、移动端 TabBar
│  ├─ ItemCard.jsx          # 商品卡片
│  ├─ PlaceSelect.jsx       # 交易地点选择器：7 个校内预设 + 自定义输入
│  └─ ui.jsx                # Icon / Avatar / Cover / Badge / Modal / Stars / Pagination / Toasts
├─ pages/                   # 学生端页面
│  ├─ AdminLogin.jsx        # 管理员独立登录页（不套用前台布局）
│  └─ admin/                # 管理端页面 + AdminLayout（独立深色顶栏 + 左侧菜单）
├─ store/AppContext.jsx     # 全局状态（useReducer + Context）、全部业务 actions（async 调后端，返回 {ok,data|message}）
├─ data/mock.js             # 纯静态字典：分类视觉、成色、交易地点、学院、举报原因、评价标签、安全须知
├─ lib/
│  ├─ utils.js              # 时间/金额格式化、状态字典、分类视觉、表单校验
│  └─ image.js              # 本地图片压缩为 dataURL（演示用，接后端后改 FormData 上传）
└─ styles/                  # base / layout / components / pages / mobile / admin
```

## 四、业务规则落地（依据 2.4.3）

| 规则 | 实现位置 |
| --- | --- |
| 仅本校认证学生注册，一学号一账号 | `Auth.jsx` 前端校验学号 8 位 + `@campus.edu.cn` 邮箱，学号/邮箱唯一由后端 `acc_user` 唯一索引兜底（40901） |
| 所属学院从固定清单选择 | `mock.js` 的 `COLLEGES`：人工智能、教师教育、马克思主义、食品工程、文法、体育、音乐与舞蹈、智能建造、地理与旅游，共 9 个二级学院；注册页与个人资料页共用同一份清单 |
| 交易地点预设 + 自定义 | `mock.js` 的 `PLACES`（图书馆前、一食堂前、二食堂前、1号楼前、2号楼前、5号楼前、菜鸟驿站前）+ `PlaceSelect.jsx` 自定义输入；搜索页筛选项会自动带上商品里出现过的自定义地点 |
| 商品提交后进审核，通过才上架 | 发布 → `pending`；管理端通过 → `on_sale`，驳回 → `rejected` 并回显原因 |
| 商品状态口径 | `draft` 草稿 / `pending` 待审核 / `on_sale` 在售 / `reserved` 已预订 / `sold` 已售出 / `off_shelf` 已下架 / `rejected` 审核未通过 |
| 检索默认按发布时间降序 | `Search.jsx` 默认「综合」（时间 + 热度），可切换最新 / 价格升降 |
| 意向仅备忘，平台不担保 | 详情页与交易页均有明确提示；登记意向不改资金流 |
| 双方确认成交后开放互评，每笔仅一次 | 交易 `completed` 后出现评价入口，`hasReviewed` 拦截重复提交 |
| 仅意向双方可私信，记录留痕 | 会话由「买家 + 商品 + 卖家」唯一确定，消息不可撤回 |
| 重复举报自动拦截 | 后端 `POST /reports` 检测同用户同对象的进行中工单，返回 40901，前端提示「已存在处理中的工单」 |
| 业务记录软删除、留存 | 后端 `is_deleted` 标记，删除后不再出现在列表，记录与审核留痕保留 |

## 五、视觉与交互约定

- 主色 `#0f9b7a`（校园青绿），强调色 `#f97316`（价格 / 折扣），背景 `#f3f6f4`
- 商品图：15 件演示商品均配**真实照片**（本地存放在 `public/images/items/`，按 `101.jpg`、`103b.jpg` 命名）。`goods_image` 表存相对路径，列表接口下发 `cover_url`、详情接口下发 `image_urls`，`mappers.js` 会把 `cover_url` 回填到 `image_urls[0]`；`Cover` 组件优先渲染 `image_urls[0]`，加载失败或字段缺失时回退到「品类图标 + 渐变」占位，不会出现浏览器破图标。详情页支持多图，`image_urls` 长度大于 1 时自动出现缩略图条并可切换主图。
- 图片来源：Pexels（[Pexels License](https://www.pexels.com/license/)，可免费用于商业与非商业项目，无需署名）。仅用于课程演示，替换为真实商品图时直接覆盖同名文件或改 `image_urls` 即可。
- 响应式断点：1100px / 980px / 760px / 720px（720px 以下切换为移动端布局 + 底部导航；管理端登录页折叠为单列、后台菜单转为横向滚动）
- 所有交互均有 Toast 反馈；危险操作（下架、删除、处置）走二次确认弹窗

## 六、与后端联调

### 启动顺序

```bash
# 1) 后端（MySQL 已灌数据）
cd backend
py -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

# 2) 前端
cd campus-market-frontend
npm run dev        # http://127.0.0.1:5178，/api 由 Vite 代理到 8000
```

`vite.config.js` 已配置 `/api` → `http://127.0.0.1:8000`，前端代码里只写 `/api/v1/...` 相对路径，不出现后端地址。

### 数据来源与登录态

| 项目 | 说明 |
| --- | --- |
| 业务数据 | 全部来自 `GET /api/v1/...`，页面不做任何本地兜底；后端不通时首页展示 `bootError`，不会静默显示空数据 |
| 令牌 | localStorage 只存一个键 `campus-market:token`，由 `client.js` 自动加到 `Authorization: Bearer` |
| 启动流程 | `AppContext` 挂载时：有令牌 → `loadWorkspace(role)` 拉取「我的」全部数据 + 公共数据；无令牌 → `loadPublic()` 只拉首页/检索需要的公开数据 |
| 加载态 | `state.ready` 为 false 时 `App.jsx` 显示「正在加载校园集市…」，避免守卫在数据到达前误判未登录 |
| 令牌失效 | 任意接口返回 40101 时 `client.js` 触发 `setUnauthorizedHandler`，清令牌并回到对应登录页 |
| 字段转换 | 后端下发 ISO 时间串与 DECIMAL 字符串，`mappers.js` 统一转毫秒时间戳与 number，页面代码无感知 |
| 并发补数 | 列表只带 `seller_id`，页面用 `GET /users?ids=1,2,3` 一次批量取昵称/头像，避免 N+1 |

### 自助排查

- 后端是否通：浏览器打开 `http://127.0.0.1:8000/health`，`database: up` 即正常。
- 接口是否通：打开 `http://127.0.0.1:8000/docs` 直接调。
- 前端是否连上：DevTools → Network 过滤 `api/v1`，能看到请求即已接入。
- 数据想回到初始状态：`cd backend && py scripts/seed.py --reset`（清空 14 张表后重灌 6 用户/15 商品）。
- 个人中心 → 账号与安全 → 「重新加载数据」相当于重新执行一次 `boot()`，用于验证数据确实来自后端。

## 七、前端 action 与后端接口对照

`AppContext` 里的 action 名保持不变，内部改成 async 调接口；页面只多了一句 `if (!res.ok) toast(res.message)`。

| 前端 action | 后端接口 |
| --- | --- |
| `login({account,password,admin})` | `POST /auth/login`、`POST /admin/auth/login` |
| `register(payload)` | `POST /auth/register`（学号 8 位 + `@campus.edu.cn`，重复由后端 40901 拦截） |
| `logout()` | `POST /auth/logout` 后清本地令牌 |
| `createItem` / `updateItem` / `deleteItem` | `POST /items`、`PATCH /items/{id}`、`DELETE /items/{id}` |
| `changeItemStatus(id, action)` | `PATCH /items/{id}/status`，action ∈ `submit`/`draft`/`off_shelf`/`on_sale`/`reserved`/`sold` |
| `toggleFavorite(id)` | `POST /items/{id}/favorite` |
| `startConversation(itemId)` / `sendMessage` | `POST /conversations`、`POST /conversations/{id}/messages` |
| `createTrade` / `updateTradeStatus` | `POST /trades`、`PATCH /trades/{id}`（`confirm`/`complete`/`cancel`） |
| `submitReview` | `POST /trades/{id}/review`（同一笔每方一次，重复由后端 40901 拦） |
| `reportItem` / `submitReport` | `POST /reports` |
| `reviewItem(id, approve\\|reject, reason)` | `POST /admin/items/{id}/review` |
| `updateReport(id, ...)` | `PATCH /admin/reports/{id}` |
| `saveCategory` / `toggleCategory` | `POST /admin/categories`、`PATCH /admin/categories/{id}` |
| `refreshStats()` | `GET /admin/stats` |
| `boot()` 内的公开数据 | `GET /items`、`GET /categories`、`GET /stats/public`、`GET /users?ids=` |

## 八、当前简化点（后续待补）

1. 令牌存 localStorage，未做刷新令牌与过期前静默续期；过期后需重新登录（401 已能正确回到登录页）。
2. 图片发布时压成 dataURL 提交，后端存 media 相对路径；正式环境应改为对象存储直传（前端 `lib/image.js` 换成 FormData 即可）。
3. 意向超时自动失效、审核超时提醒依赖后端定时任务，前端只做展示。
4. 管理员对用户的限制 / 封禁只有后端字段与文案，缺少独立的用户管理页。
5. 消息为请求-响应模式，未接 WebSocket，切换会话或刷新才能看到新消息。
6. 前端未做请求级缓存与乐观更新，列表操作后统一用后端返回值重排。
