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
