只完成 S04，创建 packages/model-core，dependencies 只允许 zod。
实现：
- types.ts：TColumnType、IColumnSpec、IIndexSpec、IModelSpec、IModelField
- infer-sql.ts：uuid→uuid、max(n<=255)→varchar(n)、datetime→timestamptz、
  int→int、boolean→boolean、enum→text、array/object→jsonb；
  z.number() 非 int、z.union() 必须报错，不许静默落 text
- define-model.ts：校验表名/字段名 snake/camel；列覆盖优先；fromRow 先按列名再按逻辑名；
  toRow 跳过 virtual 与 undefined；部分索引必须显式命名
- registry.ts：按外键拓扑排序，检测未知引用与环
- fixture.ts：defineFixture 的规格类型，字段名编译期约束
- write-schema.ts：create（去掉主键/服务端字段/默认值判定）、update（全可选）
- errors.ts / index.ts
单测覆盖：推断失败、列覆盖、行映射双兼容、注册表拓扑、写 schema 必填/可选。
完成后跑 typecheck/test/build 与约定检查。
