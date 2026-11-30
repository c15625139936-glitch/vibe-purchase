只完成 S05，创建 packages/model，依赖 model-core + zod。
创建 6 个模型：supplier、material_category、material、pricing、contract、contract_item。
每个模型一个目录，含 <entity>.ts 与 <entity>-fixture.ts（纯声明，不 import faker/mock）。
registry.ts 导出 models = defineModelRegistry({...}) 与 SCHEMA_NAME。

字段与口径按 docs/domain.md：
- supplier.code SUP\d{4}、creditCode length 18 unique、grade/status 枚举；
- category.code CAT\d{4}、parentId optional、parentId 外键自引用；
- material.code unique、categoryId 外键、spec optional；
- pricing.unitPrice /^\d{1,8}\.\d{4}$/、日期 YYYY-MM-DD、supplier/material 外键；
- contract.contractNo、totalAmount 2 位、typeCode/status 枚举、部分索引 idx_contract_po_supplier；
- contract_item (contractId,lineNo) 复合唯一、amount 2 位、quantity 3 位、unitPrice 4 位。
索引按查询路径建：status、grade、categoryId、supplierId、typeCode。
完成后跑 typecheck/test/build；测试要证明六表 schema parse 与外键拓扑顺序。
