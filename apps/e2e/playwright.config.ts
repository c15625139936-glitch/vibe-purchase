import { defineConfig } from "@playwright/test";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..", "..");

// 启动前 kill 可能占用端口的旧进程
function killPort(port: number): string {
  return `fuser -k ${port}/tcp 2>/dev/null || true;`;
}

const SERVER_PORT = 3987;
const WEB_PORT = 4987;

export default defineConfig({
  testDir: "./src",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  // CI 上给一次重试，兜住 runner 抖动；本地保持 0 以免掩盖真问题
  retries: process.env.CI ? 1 : 0,
  reporter: "list",

  // ==== 双 webServer ====
  webServer: [
    {
      // SEED_MOCK=0：e2e 断言的是精确行数，跑在空库上更稳定
      command: `${killPort(SERVER_PORT)}cd ${root} && PORT=${SERVER_PORT} pnpm --filter @vibe-purchase/server build && PORT=${SERVER_PORT} SEED_MOCK=0 pnpm --filter @vibe-purchase/server start`,
      port: SERVER_PORT,
      cwd: root,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: "test",
      },
    },
    {
      command: `${killPort(WEB_PORT)}cd ${root} && rm -rf apps/web/dist && pnpm --filter @vibe-purchase/model build && pnpm --filter @vibe-purchase/hooks-business build && VITE_APP_ENV=test VITE_API_MODE=server VITE_API_BASE_URL=http://127.0.0.1:${SERVER_PORT}/api/ pnpm --filter @vibe-purchase/web build && pnpm --filter @vibe-purchase/web preview --port ${WEB_PORT} --host 127.0.0.1`,
      port: WEB_PORT,
      cwd: root,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: "test",
      },
    },
  ],

  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    trace: "on-first-retry",
    video: "on-first-retry",
    screenshot: "only-on-failure",
  },

  projects: [
    {
      name: "chromium",
      use: { browserName: "chromium" },
    },
  ],
});
