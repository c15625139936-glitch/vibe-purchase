只完成 S11，创建 packages/hooks-business，依赖 request/request-react/model/model-core/utils/contracts/env-config/log/runtime-core/runtime-mock。
实现：
- keys.ts：表名+资源+稳定参数串；listPrefix/detailPrefix
- write-schema.ts：复用 model-core 的 create/update schema
- entity-api.ts：模型 → REST list/detail/create/update/remove，响应 fromRow
- errors.ts：zod flatten → AppError.fields
- create-entity-hooks.ts：useList/useDetail/useCreate/useUpdate/useRemove + keys + writeSchema
- procurement-hooks.ts：supplier/materialCategory/material/pricing/contract/contractItem 六套
- contract-actions.ts：useSubmit（带 Idempotency-Key）、useExportTemplate（返回 {filename, content}，页面负责 Blob 下载）
- auth-hooks.ts：useRegister/useLogin/useMe
- AuthProvider.tsx：status anonymous/checking/authenticated/unavailable；token 只从 tokenStore 读写
- business-runtime.ts：mode mock|server 的唯一装配点；server 用 createHttpClient；mock 用 createMockRuntime
- ProcurementHooksProvider.tsx / index.ts
测试：列表过滤、创建补默认值、唯一 409、更新部分字段、未知筛选不透传、写校验不发请求、失效后列表自动多一行。
完成后跑 typecheck/test/build。
