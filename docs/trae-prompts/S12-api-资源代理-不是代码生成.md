只完成 S12，创建 packages/api，依赖 repo/model/model-core/contracts/types/log/env-config/db-core。
实现：
- context.ts：IAppContext（env/log/db/models/repos/actor/req）+ createRootContext + withRequest
- core/resource.ts：IResourcePolicy（actions/maxLimit/writeFields/readFields/searchFields）；
  createResourceRegistry 只接受显式 resources；URL 别名 → table
- core/router.ts：匹配 /api/:resource[/:id[/:action]]
- core/query.ts：limit/offset/sort/字段过滤/关键字 → IListParams
- core/handlers.ts：list/get/create/update/remove 默认句柄；create 201+Location；remove 204
- resources.ts：suppliers、material-categories、materials、pricing、contracts、contract-items（只读）
- api.ts：动作矩阵、override + next()、错误映射、_meta（非 prod）
- openapi.ts：从 resources + model + auth 生成 OpenAPI 3.0.3；合同 submit/export 动作
- errors.ts / types.ts / index.ts
单测：分页/过滤/CRUD/未知表 404/未暴露动作 404/override 优先级/action 矩阵/OpenAPI 路径数。
完成后跑 typecheck/test/build，并生成 docs/openapi.json。
