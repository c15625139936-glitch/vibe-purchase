只完成 S07，创建 packages/runtime-core 与 packages/request。
runtime-core 依赖 env-config/log：
- createRuntime(definition, { env, logger })
- provider 惰性创建、按 key 缓存、ctx.capability(key) 取依赖、循环检测 RESOLVE_CYCLE
- health() 逐项报告、dispose() 逆序销毁且之后拒取
- 不依赖 mock/repo/components，不认识业务
request 依赖 log：
- createHttpClient({ baseUrl, transport?, timeoutMs, retries, getToken, logger })
- createFetchTransport；AbortController 超时；requestId 贯穿
- 只对 GET/PUT/DELETE 与 408/429/5xx 重试；POST 默认不重试
- HttpError 带 code/status/requestId/retryAfterMs；错误归一
单测：惰性只建一次、循环检测、health、dispose 后拒取；超时/重试/不重试 POST/错误形状。
完成后跑两包 typecheck/test/build。
