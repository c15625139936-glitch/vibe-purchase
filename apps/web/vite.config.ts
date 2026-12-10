import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": resolve(__dirname, "src") } },
  server: {
    port: 5173,
    host: true,
    // dev 模式下把 /api 代理到 BFF（server 默认 3000），否则前端请求会打到 Vite 自己
    proxy: {
      "/api": { target: process.env.BFF_ORIGIN ?? "http://localhost:3000", changeOrigin: true },
    },
  },
  build: {
    outDir: "dist", emptyOutDir: true, sourcemap: true,
    rollupOptions: {
      input: resolve(__dirname, "index.html"),
    },
  },
});
