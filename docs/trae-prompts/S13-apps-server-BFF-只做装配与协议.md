只完成 S13，创建 apps/server，依赖 api/repo/contracts/db-core/env-config/log/mock/model/model-core/runtime-core/runtime-mock/types。
实现：
- config.ts：loadServerEnv，默认 SUPABASE_URL/KEY 占位，APP_ENV/PORT/LOG_LEVEL/AUTH_SECRET
- auth.ts：scrypt 密码哈希；HMAC-SHA256 token（payload.sub/exp，24h）；
  register 首个 admin 后续 buyer；login 失败统一 401；verifyAuthorization 解析 Bearer
- idempotency.ts：key + fingerprint(方法+路径+body)；同 key 同指纹回放，不同指纹 409；TTL 清理
- app.ts：CORS *；OPTIONS 204；/health；/api/openapi.json；/api/docs + 本地 swagger 静态资源；
  /api/auth/register|login|me；除公开路径外全部 Bearer；
  合同 submit 必须 Idempotency-Key；export-template 返回 text/html + attachment；
  统一 IApiErrorBody；x-request-id 贯穿；scenario empty/error500/slow
- main.ts：只装配 env→logger→createMockRuntimeDefinition→createApp→listen→SIGINT/SIGTERM dispose
- app.test.ts（内存）+ app.integration.test.ts（pglite）
验收：pnpm --filter @vibe-purchase/server test/build，并实际 curl 401/注册/登录/CRUD/submit/export。
