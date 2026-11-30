import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "VibePurchaseTypes",
      formats: ["es"],
      fileName: () => "index.js",
    },
    rollupOptions: {
      // types 包零运行时依赖，external 留空数组
      external: [],
      output: {
        inlineDynamicImports: true,
      },
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
