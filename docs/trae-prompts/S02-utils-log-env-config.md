只完成 S02。创建 packages/utils、packages/log、packages/env-config，四件套照抄 types。
utils：toCents、multiplyAmount（先乘后舍 HALF_UP）、sumAmounts（逐行取分再累加）、
      amountInWordsCN、formatMoney（千分位，precision 可传）、normalizePagination、MAX_PAGE_SIZE=500、escapeHtml。
log：级别 debug/info/warn/error；child(base)；sink 可注入（console/内存）；默认脱敏 password/token/authorization/secret。
env-config：zod schema + defineEnv（校验、默认值、冻结）+ viteEnvSource/nodeEnvSource + publicEnv 只下发 VITE_ 可见字段。
约束：三包零内部依赖；utils 不许引 types；env-config 不直接读 process.env/import.meta.env。
每个包至少 5 条单测；金额要覆盖 0、负数、进位、合计、4 位单价、2 位金额。
完成后跑三包 typecheck/test/build 与约定检查。
