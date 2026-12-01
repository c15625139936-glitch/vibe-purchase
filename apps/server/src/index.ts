// src/index.ts · 统一导出 + 默认启动
export { createApp, createServer, docsHtml } from "./server.js";
export { authStore, InMemoryAuthStore } from "./auth.js";
export { env } from "./env.js";

// 默认启动：只在 node apps/server/dist/index.js 时触发（vitest import 不触发）
const isMain = import.meta.url === `file://${process.argv[1]}`.replace(/\\/g, "/");
if (isMain) {
  const port = Number(process.env.PORT ?? 3000);
  const logger = (await import("@vibe-purchase/log")).createLogger({ base: "server" });
  const { createServer: start } = await import("./server.js");
  const server = start();
  server.listen(port, () => logger.info(`🚀 server http://localhost:${port}`));
}
