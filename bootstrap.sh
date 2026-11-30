#!/usr/bin/env bash
# 在空目录中初始化 vibe-purchase 的根配置。
# 用法：bash bootstrap.sh
set -euo pipefail

if [[ -e package.json ]]; then
  echo "✗ 当前目录已有 package.json。请换一个空目录，或先备份。"
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "✗ 未找到 node，请先安装 Node.js 22+"
  exit 1
fi
if ! command -v pnpm >/dev/null 2>&1; then
  echo "✗ 未找到 pnpm，请先执行 corepack enable && corepack prepare pnpm@11.7.0 --activate"
  exit 1
fi

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [[ "${NODE_MAJOR}" -lt 22 ]]; then
  echo "✗ Node 版本过低：$(node -v)，需要 >= 22"
  exit 1
fi

mkdir -p apps packages scripts docs .trae/rules

cat > package.json <<'EOF'
{
  "name": "vibe-purchase",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@11.7.0",
  "engines": {
    "node": ">=22"
  },
  "scripts": {
    "build": "pnpm -r build",
    "dev": "pnpm --filter @vibe-purchase/web dev",
    "test": "pnpm -r test",
    "typecheck": "pnpm -r typecheck",
    "clean": "pnpm -r clean",
    "check:conventions": "node scripts/check-conventions.mjs",
    "verify": "pnpm typecheck && pnpm test && pnpm check:conventions",
    "test:e2e": "pnpm --filter @vibe-purchase/e2e test:e2e",
    "test:e2e:ui": "pnpm --filter @vibe-purchase/e2e test:e2e:ui"
  },
  "devDependencies": {
    "typescript": "catalog:"
  }
}
EOF

cat > pnpm-workspace.yaml <<'EOF'
packages:
  - "apps/*"
  - "packages/*"

# 版本只在 catalog 里写一次，各包用 "catalog:" 引用
catalog:
  typescript: ^5.9.3
  vitest: ^3.2.4
  "@types/node": ^22.15.0
  zod: ^3.25.76
  "@supabase/supabase-js": ^2.50.0
  react: ^19.1.0
  react-dom: ^19.1.0
  "@types/react": ^19.1.0
  "@types/react-dom": ^19.1.0
  "@testing-library/react": ^16.3.0
  "@testing-library/dom": ^10.4.0
  jsdom: ^26.0.0
  antd: ^5.29.3
  "@ant-design/icons": ^5.6.1
  react-router-dom: ^7.9.0
  storybook: ^10.6.9
  "@storybook/react": ^10.6.9
  "@storybook/react-vite": ^10.6.9
  vite: ^7.1.0
  "@vitejs/plugin-react": ^4.6.0
EOF

cat > tsconfig.base.json <<'EOF'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "declaration": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "isolatedModules": true,
    "verbatimModuleSyntax": true,
    "types": ["node"]
  }
}
EOF

cat > .npmrc <<'EOF'
strict-peer-dependencies=false
link-workspace-packages=true
prefer-workspace-packages=true
save-workspace-protocol=rolling
shared-workspace-lockfile=true
EOF

cat > .gitignore <<'EOF'
node_modules
dist
coverage
.turbo
*.log
.env
.env.local
test-results
playwright-report
storybook-static
EOF

cat > .trae/rules/project_rules.md <<'EOF'
# vibe-purchase 项目规则

## 命名与结构
- 内部包统一 @vibe-purchase/*；每个包只从 src/index.ts 暴露。
- 文件 kebab-case；React 组件 PascalCase.tsx；hooks 用 use 前缀。
- 接口 I、类型 T、枚举 E 前缀；常量 UPPER_SNAKE_CASE 放文件顶部。
- 导入三段式：外部库 → 内部包 → 相对路径，段间空行。

## 依赖方向
- types/utils/log/env-config 零内部依赖；utils 不许引 types。
- model-core 只依赖 zod，不出现业务表名/字段名/枚举。
- model 只依赖 model-core；db-core 只 import type IModelSpec，不 import model。
- components 不依赖 contracts/repo/request；repo 不依赖 components/request。
- mock 可依赖 db-core，但不依赖 repo；runtime-core 不依赖任何业务包。
- 任何包不许依赖 apps/*；apps/server 不许被包引用。
- apps/web 不许直接依赖 mock、runtime-mock、@supabase/*。

## 业务口径
- 金额用字符串或整数分，禁止浮点累加；格式化走 utils.formatMoney。
- 合同总额 2 位小数；单价 4 位小数；数量最多 3 位小数。
- 合同号 /^(NDA|PO)-\d{4}-\d{6}$/；供应商编码 SUP+4 位；品类编码 CAT+4 位。
- 状态机、事务、幂等、区间重叠、引用阻塞放 repo/server，页面 disabled 不算规则。

## 工程纪律
- 每阶段结束跑：typecheck、test、build、check:conventions。
- 不新增依赖除非说明理由；不引入 turbo。
- 任何 catch 不许空实现；页面错误必须渲染。
- 修改模型必须重出迁移并跑 pglite 测试。
EOF

cat > AGENTS.md <<'EOF'
# AGENTS.md · 本仓库对 AI 与人的共同约束

> 这是接续开发的硬约束，不是风格建议。新需求先读这里，再读 README。
> 能被脚本判定的规则落到 scripts/check-conventions.mjs。

## 一、风格规则
1. 文件 kebab-case；组件 PascalCase.tsx；hooks 用 use 前缀。
2. 内部包统一 @vibe-purchase/*，只从 src/index.ts 暴露。
3. 导入三段式：外部库 → 内部包 → 相对路径，段间空行。
4. 接口 I、类型 T、枚举 E 前缀；常量 UPPER_SNAKE_CASE。
5. 错误用 TResult 或 try-catch，禁止静默失败。
6. 注释写业务口径与复杂算法，不写“这里加一”。
7. 不建 utils/helpers/common 垃圾桶目录。
8. 金额一律字符串或整数分，禁止浮点累加。

## 二、依赖方向（脚本会拦）
- types/utils/log/env-config：零内部依赖。
- contracts → types。
- model-core → zod（只允许 zod）。
- model → model-core。
- db-core → types/utils/log/env-config/model-core（仅 type）。
- request → log；request-react → request。
- mock → request/contracts/db-core/types/model/model-core；mock 不依赖 repo。
- repo → db-core/contracts/types/log/model/model-core/mock。
- runtime-core → log/env-config；runtime-mock → runtime-core/db-core/mock/request/log/env-config/types/contracts/model。
- hooks-business → request/request-react/model/model-core/utils/mock/contracts/env-config/log/runtime-core/runtime-mock。
- components → utils；biz-components → hooks-business/model/utils/mock/request。
- api → repo/model/model-core/contracts/types/log/env-config/db-core/mock。
- pdf → utils/log。
- 任何包不许依赖 apps/*；apps/server 不许被包引用。
- apps/web 不许出现 @supabase/*、SUPABASE_ANON_KEY、mock、runtime-mock。

## 三、存储与 BFF
1. model 是表结构唯一真源；DDL/快照/种子都从它派生。
2. 应用启动不建表；迁移只由外部执行器执行。
3. 迁移只自动生成加法；删列/删表/改类型进 destructive 并抛错。
4. 金额/数量用 numeric 精度；编码用 varchar(n)；禁止 float/double。
5. 部分索引必须命名。
6. 浏览器不直连数据库；只走 /api/*。
7. 有副作用的 POST 必须收幂等键；缺失 400。
8. 错误响应统一 code/message/requestId。

## 四、提交前自检
```bash
pnpm check:conventions
pnpm -r typecheck
pnpm -r test
pnpm -r build
```
四条全绿才算改完；只看 dev 页面正常不算。
EOF

if [[ ! -d .git ]]; then
  git init -b main >/dev/null
fi

echo "✓ 根配置已创建"
echo "下一步："
echo "  1) pnpm install"
echo "  2) 用 Trae 打开当前目录"
echo "  3) ./trae-prompt.sh 00，把提示词粘贴给 Trae"
echo "  4) ./trae-check.sh 00"
echo "  5) git add -A && git commit -m \"docs: 领域建模\""
