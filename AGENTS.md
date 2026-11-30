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
