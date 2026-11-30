只完成 S06，创建 packages/db-core，依赖 types/utils/log/env-config + model-core（仅 type）。
实现：
- query-plan.ts：IFilter/IFilterOp/IListQuery/IQueryPlan/planQuery，limit/offset 归一，MAX_PAGE_SIZE 导出
- client.ts：IDbClient { select, insert, update, remove }，TResult 错误归一（conflict/notfound/validation/permission/query）
- model.ts / ddl.ts：Spec → CREATE TABLE / CREATE INDEX，按外键拓扑排序，numeric 精度、varchar size、默认值
- migration.ts：快照 diff，只生成加法；删列/删表/改类型/NOT NULL 无默认进 destructive 并抛错
- index-coverage.ts：assertIndexCoverage(filters, indexes)，只认最左前缀
- 内存 IDbClient 由 mock 包实现，db-core 不内置业务表
单测：过滤/排序/分页、错误分类、DDL 五表、diff 加法/破坏性变更、索引前缀。
完成后跑 typecheck/test/build 与约定检查。
