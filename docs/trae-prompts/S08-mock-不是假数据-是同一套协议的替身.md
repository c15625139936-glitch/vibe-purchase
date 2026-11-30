只完成 S08，创建 packages/mock，依赖 request/contracts/db-core/types/model/model-core。
实现：
- sample.ts：按 registry 拓扑逐表生成；fixture 声明优先，否则按 spec 类型生成；
  生成完整行后 model.schema.parse，不合法抛 FIXTURE_SPEC 并指出表/行
- store.ts：内存 CRUD；withDefaults 只补“补上能过 schema”的默认值
  （gen_random_uuid/now/引号字面量/value 且 safeParse 通过）；
  唯一键 409、外键不存在 400、删除被引用 403、找不到 404
- model-transport.ts：TTransport，GET/POST/PATCH/PUT/DELETE 映射到 store；
  列表支持字段过滤、limit/offset、total
- memory-db.ts：实现 db-core IDbClient，走同一套查询计划
- transport.ts / dataset.ts / index.ts
单测：五表样本全过 schema、外键命中、同 seed 稳定、CRUD 五种状态码各一条。
完成后跑 typecheck/test/build。
