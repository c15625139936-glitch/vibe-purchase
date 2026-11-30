只完成 S14。
packages/components 依赖 utils（peer react）：
- DataTable（列定义、空态、loading、rowKey）
- StatusTag（labels 映射注入，不在组件里写业务枚举）
- MoneyText（默认 precision 2，支持 4）
- TOKENS_CSS（设计变量常量，不引全局 CSS）
packages/biz-components 依赖 hooks-business/model/utils（peer react/antd）：
- ProcurementProvider / useProcurementHooks
- SupplierSelect / MaterialSelect / MaterialCategorySelect / PricingSelect：
  对象数组受控，label 规则明确，支持回填
- SupplierName / MaterialName：名称 + 详情
- SupplierQueryPanel / MaterialQueryPanel
- .stories.tsx 用真 mock 链路；不写假 props
单测：DataTable 空态/行渲染、MoneyText 精度、StatusTag 映射、选择器回填。
完成后跑两包 typecheck/test/build。
