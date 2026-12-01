import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": resolve(__dirname, "src") } },
  server: { port: 5173, host: true },
  build: {
    outDir: "dist", emptyOutDir: true, sourcemap: true,
    rollupOptions: {
      input: resolve(__dirname, "index.html"),
      external: ["antd/dist/reset.css"],
    },
  },
});
