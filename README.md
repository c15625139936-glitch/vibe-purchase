# vibe-purchase

采购域管理系统的参考实现：pnpm monorepo，19 个工作区包，React + Vite 前端、Node BFF 中间层、model 驱动的 REST CRUD，内存库开箱即跑。

覆盖 5 个业务域 + 认证：供应商、物料分类、物料、定价、合同（含合同明细、提交流转、CSV 导出）。

![工作台](docs/assets/dashboard.png)

## 这是一个什么项目

**是**：一套完整可运行的分层架构样例。表结构由 `model` 单点定义，仓库层、API 路由、OpenAPI 文档、前端 hooks、页面表单都从这份定义派生；路由与鉴权、幂等键、错误体、日志 requestId 都按工程约定落地。

**不是**：生产系统。数据存在进程内存里，没有外部数据库、没有迁移执行器、没有部署编排。适合用来读架构、跑通联调、或者当新项目的骨架。

## 截图

| 合同 | 定价 |
| --- | --- |
| ![合同](docs/assets/contracts.png) | ![定价](docs/assets/pricing.png) |

登录页（`/login`）：![登录](docs/assets/login.png)

## 快速开始

前置：Node >= 22、pnpm 11.x。

```bash
corepack enable
corepack prepare pnpm@11.7.0 --activate

pnpm install
```

开两个终端：

```bash
# 终端 A：构建并启动 BFF，监听 3000，启动时自动灌入固定种子数据
pnpm dev:server
```

```bash
# 终端 B：前端 dev server，监听 5173，/api 代理到 3000
pnpm dev
```

打开 http://localhost:5173 ，注册一个账号（用户名 ≥3 字符，密码 ≥8 位）即可进入工作台。表格里应该已经有 2 家供应商、2 条物料、2 份合同。

想用纯前端 mock 模式（不启 BFF）：把 `apps/web/.env.development` 里的 `VITE_API_MODE` 改成 `mock`。注意 mock runtime 只覆盖业务数据，登录注册仍走 `/api`。

## 验证

```bash
pnpm verify
```

这一条依次执行：构建全部包 → 全仓类型检查 → 20 个测试文件 / 352 条用例 → 分层依赖与命名约定检查（23 个包）。

```bash
# 端到端（首次需要先装浏览器，约 150MB）
pnpm --filter @vibe-purchase/e2e install:browsers
pnpm test:e2e
```

端到端用例会自己拉起 BFF（3987）和前端（4987，走生产构建 + preview），覆盖登录/注册、看板、业务 CRUD、合同提交流转与导出、菜单导航共 12 条。为了让"精确行数"类断言稳定，e2e 里的 BFF 用 `SEED_MOCK=0` 跑空库。

仓库自带 GitHub Actions（`.github/workflows/ci.yml`），两个 job：`verify`（`pnpm install --frozen-lockfile && pnpm verify`，约 1.5 分钟）和 `e2e`（`needs: verify`，装 chromium 后跑 `pnpm test:e2e`，失败时把 `test-results` 与 `playwright-report` 作为 artifact 上传）。

> 顺序有讲究：`typecheck` 读取的是各包 `dist/*.d.ts`，所以必须先 `build`。`pnpm verify` 已经按 build → typecheck → test → check:conventions 排好。

## 工程结构

19 个包，依赖方向被 `scripts/check-conventions.mjs` 强制。

```
apps/
  web          React 19 + Vite 前端，8 个页面（登录/注册/工作台/供应商/物料分类/物料/定价/合同）
  server       BFF：鉴权、幂等、CORS、OpenAPI、错误体统一，挂 @vibe-purchase/api
  storybook    组件故事
  e2e          Playwright 用例（auth / business / dashboard / navigation）
packages/
  types        基础类型，零内部依赖
  utils        纯函数工具
  log          结构化日志（requestId）
  env-config   环境变量校验（zod）
  contracts    前后端共享的 zod schema：登录注册、合同号、金额精度等
  model-core   模型 DSL 与行/列转换（snake ↔ camel）、create/update schema
  model        5 张表的唯一定义（列、索引、外键、唯一键）
  db-core      存储抽象、查询计划、错误映射
  repo         通用 CRUD 仓储 + 领域仓储（合同、定价、供应商、物料）
  mock         内存 store、mock transport、固定种子数据集
  request      传输层：超时、重试、token 注入
  request-react React Query 封装
  runtime-core 能力容器（capability / health / dispose，带循环依赖检测）
  runtime-mock mock 运行时的组合根
  hooks-business 业务 hooks：实体 API、写校验、登录态
  components   UI 原子组件
  biz-components 业务组件（表单、表格、页头）
  api          registry 驱动的动态路由 + OpenAPI 生成
  pdf          合同 PDF 导出
```

数据流一句话：`model` 定义表 → `repo` 出仓储 → `api` 出路由 → `server` 挂 HTTP；前端 `hooks-business` 拿 `request` 发请求，`runtime-*` 决定走 mock 还是 BFF。

## API

BFF 起来后：

- `GET /health` —— 健康检查（无需鉴权）
- `GET /api/docs` —— 内置 Swagger UI
- `GET /api/openapi.json` —— OpenAPI 3 文档，14 条路径
- `POST /api/auth/register`、`POST /api/auth/login`、`GET /api/auth/me`
- `GET|POST /api/suppliers`、`/api/materials`、`/api/material-categories`、`/api/pricing`、`/api/contracts`，以及 `GET|PUT|DELETE /api/{resource}/{id}`
- `POST /api/contracts/{id}/submit`、`GET /api/contracts/export`

除 `/health`、`/api/docs`、注册登录外都需要 `Authorization: Bearer <token>`。有副作用的 POST 要求幂等键，缺失返回 400。

## 数据与种子

`packages/model` 是表结构唯一真源，`packages/mock/dataset.ts` 是一份固定的种子数据（2 供应商 / 2 分类 / 2 物料 / 2 定价 / 2 合同 / 2 明细，外键引用严格对齐）。BFF 启动时按外键拓扑顺序灌进内存库，关闭方式：

```bash
SEED_MOCK=0 pnpm dev:server
```

进程重启即回到初始状态——这是刻意为之，方便反复演示。

## 已知限制

- **无持久化**：内存库，重启丢数据；没有对接真实数据库的 adapter。
- **无在线 Demo**：仓库里没有任何部署配置（无 Dockerfile、vercel/netlify/render 配置，也无部署工作流），所以目前没有可访问的演示地址。本地按上面两条命令即可完整复现。
- **认证是示例级**：token 是自签字符串，没有刷新与吊销逻辑，用户存在内存里。
- **mock 模式不覆盖认证**：`VITE_API_MODE=mock` 只让业务数据走内存，注册登录仍请求 `/api`。
- **前端包体偏大**：`index-*.js` 约 758KB（gzip 238KB），未做路由级手动分包。

## 文档

- `START-HERE.md` —— 用 Trae 分 18 个阶段复刻本项目的操作手册
- `docs/domain.md` —— 领域口径：字段含义、编码规则、金额精度、状态机（306 行）
- `docs/trae-prompts/` —— 18 个阶段提示词
- `AGENTS.md` —— 继续开发前必读的硬约束（分层依赖、命名、存储规则）