只完成 S09，创建 packages/repo，依赖 db-core/contracts/types/log/model/model-core。
实现：
- core/model-repository.ts：IModelRepository<T> list/get/create/update/remove；
  字段白名单、排序白名单、分页上限、fromRow/toRow、写入校验、唯一键/外键预检、错误映射
- createRepositories({ models, maxLimit }) → byTable + supplier/material/materialCategory/pricing/contract/contractItem
- domain/contract-repository.ts：submit 状态机 draft→submitted（只允许 draft；二次提交 409）；
  list/get 自动拼装 items（一次查询明细，前端不再逐合同请求）；
  replaceItems/submit 快照/事务当前不实现，留扩展
- domain/pricing-repository.ts：创建/更新校验同供应商+物料区间不重叠，字段级 409；findEffective 按日期取生效价
- domain/supplier-repository.ts：findByCreditCode 查重（通用仓储同时做 unique 预检）
- domain/material-repository.ts：当前就是通用 CRUD，不在这一层塞“停用不可建价”
- 删除引用阻塞由 db/mock 的 RESTRICT + 错误映射兜底；不要为了 403 在页面写判断
- testing/pglite-client.ts：pglite 驱动，跑真实 SQL
单测：五模型 CRUD 表驱动、唯一/外键、合同 submit 409、定价重叠、pglite 真库建表+CRUD。
完成后跑 typecheck/test/build。
