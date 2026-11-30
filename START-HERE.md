# 从这里开始：Trae 分阶段复刻 vibe-purchase

这套 starter 把“终端命令”和“Trae 提示词”分开：

- `trae-prompt.sh`：把当前阶段的提示词复制到剪贴板。
- `trae-check.sh`：跑当前阶段验收命令；Trae 说完成不算，脚本绿了才算。
- `docs/trae-prompts/`：18 个阶段的原提示词，可直接打开复制。

> 每个阶段只开一个新对话；先让 Trae 出计划，再让它改文件。

---

## 0. 安装工具（只需一次）

### macOS

```bash
xcode-select --install || true
brew install node@22 git || true
brew link --overwrite node@22 || true

corepack enable
corepack prepare pnpm@11.7.0 --activate

node -v
pnpm -v
git --version
```

要求：Node >= 22，pnpm 11.x。

### Windows

```powershell
winget install OpenJS.NodeJS.LTS
npm install -g pnpm@11.7.0
node -v
pnpm -v
git --version
```

Trae 里安装/启用 Agent 或 Builder 模式，并允许它执行终端命令。

---

## 1. 建空目录并解压 starter

```bash
mkdir -p "$HOME/Projects/vibe-purchase"
cd "$HOME/Projects/vibe-purchase"
unzip "$HOME/Downloads/trae-starter.zip" -d .
```

解压后应该是：

```text
vibe-purchase/
├── START-HERE.md
├── bootstrap.sh
├── trae-prompt.sh
├── trae-check.sh
└── docs/trae-prompts/
```

执行初始化：

```bash
chmod +x bootstrap.sh trae-prompt.sh trae-check.sh
bash bootstrap.sh
pnpm install
```

用 Trae 打开当前目录：

```bash
open -a Trae .
# Windows: 在 Trae 里 File → Open Folder → 选择 vibe-purchase
```

在 Trae 的 Rules 面板确认已加载 `.trae/rules/project_rules.md`；如果没有，手动把该文件内容加入项目规则。

---

## 2. 每个阶段的固定动作

以 S00 为例：

```bash
./trae-prompt.sh 00
```

它会提示“已复制到剪贴板”。回到 Trae：

1. 新建对话，粘贴提示词。
2. 如果提示词没有要求先出计划，追加一句：`先阅读仓库并给出计划，不要改文件；我确认后再执行。`
3. 确认计划后，让它执行。
4. 回到终端跑验收：

```bash
./trae-check.sh 00
```

5. 查看 diff，提交：

```bash
git diff --stat
git add -A
git commit -m "docs: 领域建模与状态机"
```

然后进入 S01，重复。

---

## 3. 18 个阶段的命令与提交信息

| 阶段 | 复制提示词 | 验收 | 建议提交信息 |
|---|---|---|---|
| S00 领域建模 | `./trae-prompt.sh 00` | `./trae-check.sh 00` | `docs: 领域建模与状态机` |
| S01 骨架 + types | `./trae-prompt.sh 01` | `./trae-check.sh 01` | `chore: pnpm monorepo 骨架` |
| S02 utils/log/env | `./trae-prompt.sh 02` | `./trae-check.sh 02` | `feat: 基础工具/日志/环境配置` |
| S03 contracts | `./trae-prompt.sh 03` | `./trae-check.sh 03` | `feat: 前后端 zod 契约` |
| S04 model-core | `./trae-prompt.sh 04` | `./trae-check.sh 04` | `feat: defineModel 与行映射` |
| S05 model 六表 | `./trae-prompt.sh 05` | `./trae-check.sh 05` | `feat: 六张业务表定义` |
| S06 db-core | `./trae-prompt.sh 06` | `./trae-check.sh 06` | `feat: 查询计划/DDL/迁移机制` |
| S07 runtime + request | `./trae-prompt.sh 07` | `./trae-check.sh 07` | `feat: runtime 生命周期与 HTTP` |
| S08 mock | `./trae-prompt.sh 08` | `./trae-check.sh 08` | `feat: 内存 mock 与同形 transport` |
| S09 repo | `./trae-prompt.sh 09` | `./trae-check.sh 09` | `feat: 通用仓储与领域覆盖` |
| S10 runtime-mock + request-react | `./trae-prompt.sh 10` | `./trae-check.sh 10` | `feat: mock runtime 与查询缓存` |
| S11 hooks-business | `./trae-prompt.sh 11` | `./trae-check.sh 11` | `feat: 业务 hooks 与鉴权` |
| S12 api | `./trae-prompt.sh 12` | `./trae-check.sh 12` | `feat: 资源代理与 OpenAPI` |
| S13 server | `./trae-prompt.sh 13` | `./trae-check.sh 13` | `feat: BFF 鉴权/幂等/导出` |
| S14 components | `./trae-prompt.sh 14` | `./trae-check.sh 14` | `feat: 展示与业务组件` |
| S15 web | `./trae-prompt.sh 15` | `./trae-check.sh 15` | `feat: 六个业务页面` |
| S16 storybook + pdf | `./trae-prompt.sh 16` | `./trae-check.sh 16` | `feat: 组件站与合同模板` |
| S17 e2e + 文档 | `./trae-prompt.sh 17` | `./trae-check.sh 17` | `test: 13 条 Playwright P0` |

一次不要跑两个阶段。`trae-check.sh` 会先跑 typecheck/test/build，最后跑依赖方向检查；任何一步红了就修，不要继续。

---

## 4. 阶段中的手工验收

脚本能证明“编译、单测、构建、依赖方向”，不能证明页面真的可用。以下三个节点必须打开浏览器看：

### S15 完成后

```bash
VITE_MOCK_MODE=on pnpm --filter @vibe-purchase/web dev
```

浏览器检查：

1. `/register` 注册首个用户，注册后直接进工作台。
2. 左侧六个菜单都能点开。
3. 供应商、品类、物料、定价、合同各新建一条，再编辑、删除。
4. 合同提交后按钮变为不可再次提交。
5. 合同行内导出能下载 `contract-template-<合同号>.html`。
6. 退出后直接访问 `/contracts`，登录成功应回到合同页，不是工作台。

### S13 完成后

```bash
pnpm --filter @vibe-purchase/server build
APP_ENV=local PORT=8787 pnpm --filter @vibe-purchase/server start
```

另开终端：

```bash
curl -s http://127.0.0.1:8787/health
curl -s http://127.0.0.1:8787/api/suppliers
```

第二个请求应为 401，并带 `WWW-Authenticate: Bearer`。然后打开 `http://127.0.0.1:8787/api/docs` 看 Swagger。

### S17 完成后

```bash
pnpm --filter @vibe-purchase/e2e exec playwright install chromium
./trae-check.sh 17
```

目标是 13 条 P0 全部通过。E2E 会自动 build 服务端与前端，再起 8787 + 4173 两个进程，不需要你手工启动。

---

## 5. 全部完成后的总验收

```bash
./trae-check.sh all
```

它等价于：

```bash
pnpm typecheck
pnpm test
pnpm check:conventions
pnpm -r build
pnpm test:e2e
```

再做一次生产预览：

```bash
pnpm --filter @vibe-purchase/server build
APP_ENV=local PORT=8787 pnpm --filter @vibe-purchase/server start

# 另开终端
VITE_MOCK_MODE=off VITE_API_BASE_URL=http://127.0.0.1:8787/api/ \
  pnpm --filter @vibe-purchase/web build
pnpm --filter @vibe-purchase/web preview
```

打开 `http://127.0.0.1:4173`，从注册开始走一遍全链路。

---

## 6. 出问题时的定位顺序

1. **先看 `./trae-check.sh <阶段>` 的第一条红字**，不要从最后一条倒推。
2. `Cannot find module '@vibe-purchase/xxx'`：库包没 build，先 `pnpm -r build`。
3. `check:conventions` 报依赖方向：改 `package.json` 或 import，不要改脚本放行。
4. 页面 500 且提示 Zod：先查 mock 种子字段是否缺 `updatedAt`。
5. E2E 登录报“runtime server 已销毁”：配置里只跑 build + preview，不要跑 `vite dev`。
6. E2E 找不到按钮：Antd 两个汉字会插空格，用 `/编\s*辑/`、`/删\s*除/`、`/提\s*交/`。
