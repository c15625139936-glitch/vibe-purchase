import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    lib: { entry: resolve(__dirname, "src/index.ts"), name: "VibePurchaseRuntimeMock", formats: ["es"], fileName: () => "index.js" },
    rollupOptions: {
      external: [
        "@vibe-purchase/runtime-core", "@vibe-purchase/db-core",
        "@vibe-purchase/mock", "@vibe-purchase/request",
        "@vibe-purchase/log", "@vibe-purchase/env-config",
        "@vibe-purchase/types", "@vibe-purchase/contracts",
        "@vibe-purchase/model", "@vibe-purchase/model-core",
      ],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true, emptyOutDir: true,
  },
});
