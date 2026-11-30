只完成 S10，创建 packages/runtime-mock 与 packages/request-react。
runtime-mock 依赖 runtime-core/db-core/mock/request/log/env-config/types/contracts/model：
- createMockRuntimeDefinition({ scenario, seed, latencyMs, getToken })
- providers: db（内存 store）、http（request + model transport）、log、clock
- createMockRuntime 组合根；health 报告 mock/db ok；不写业务规则
request-react 依赖 request（peer react）：
- createQueryCache：TTL、并发去重、invalidatePrefix、subscribe 广播、refs 计数取消
- useQuery(key, fetcher, { ttlMs, enabled }) → data/error/loading/refetch
- useMutation({ mutationFn, invalidates }) → mutate/mutateAsync/pending/error，连点只让最后一次写状态
- QueryCacheProvider；toAppError 把 HttpError/RuntimeError 归一成 kind/status/retryAfterMs
单测：同 key 并发只发一次、TTL 命中、前缀失效广播、取消引用计数、mutation 失效。
完成后跑两包 typecheck/test/build。
