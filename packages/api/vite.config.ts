import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    lib: { entry: resolve(__dirname, "src/index.ts"), name: "VibePurchaseApi", formats: ["es"], fileName: () => "index.js" },
    rollupOptions: {
      external: [
        "@vibe-purchase/repo", "@vibe-purchase/model", "@vibe-purchase/model-core",
        "@vibe-purchase/contracts", "@vibe-purchase/types", "@vibe-purchase/log",
        "@vibe-purchase/env-config", "@vibe-purchase/db-core", "@vibe-purchase/mock",
      ],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true, emptyOutDir: true,
  },
});
