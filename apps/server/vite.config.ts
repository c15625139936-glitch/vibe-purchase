import { defineConfig } from "vite";
import { resolve } from "node:path";

const NODE_BUILTINS = [
  /^node:/, /^(http|url|path|fs|stream|events|util|buffer|crypto|os|child_process|vm)$/,
];

const PKG_EXTERNAL = [
  "@vibe-purchase/api", "@vibe-purchase/repo", "@vibe-purchase/model", "@vibe-purchase/model-core",
  "@vibe-purchase/contracts", "@vibe-purchase/types", "@vibe-purchase/log",
  "@vibe-purchase/env-config", "@vibe-purchase/db-core", "@vibe-purchase/mock", "@vibe-purchase/request",
];

export default defineConfig({
  resolve: { conditions: ["node"] },
  build: {
    lib: { entry: resolve(__dirname, "src/index.ts"), formats: ["es"], fileName: () => "index.js" },
    rollupOptions: {
      external: [...NODE_BUILTINS, ...PKG_EXTERNAL],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true, emptyOutDir: true,
    target: "node22",
  },
});
