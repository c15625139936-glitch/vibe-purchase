// src/index.ts · 统一导出 + 默认启动
export { createApp, createServer, docsHtml, seedDemoData } from "./server.js";
export { authStore, InMemoryAuthStore } from "./auth.js";
export { env } from "./env.js";

// 默认启动：只在 node apps/server/dist/index.js 时触发（vitest import 不触发）
const isMain = import.meta.url === `file://${process.argv[1]}`.replace(/\\/g, "/");
if (isMain) {
  const port = Number(process.env.PORT ?? 3000);
  const logger = (await import("@vibe-purchase/log")).createLogger({ base: "server" });
  const { createApp, createServer: start, seedDemoData } = await import("./server.js");
  const app = createApp();
  // 默认灌入固定 seed（SEED_MOCK=0 可关闭），保证首次打开页面就有数据
  if (process.env.SEED_MOCK !== "0") {
    const summary = await seedDemoData(app.client);
    logger.info(`seed: ${summary.map((s) => `${s.table}=${s.count}`).join(" ")}`);
  }
  const server = start(app);
  server.listen(port, () => logger.info(`🚀 server http://localhost:${port}`));
}
