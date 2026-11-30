import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    lib: { entry: resolve(__dirname, "src/index.tsx"), name: "VibePurchaseHooksBusiness", formats: ["es"], fileName: () => "index.js" },
    rollupOptions: {
      external: [
        "react",
        "@vibe-purchase/request",
        "@vibe-purchase/request-react",
        "@vibe-purchase/model",
        "@vibe-purchase/model-core",
        "@vibe-purchase/utils",
        "@vibe-purchase/mock",
        "@vibe-purchase/contracts",
        "@vibe-purchase/env-config",
        "@vibe-purchase/log",
        "@vibe-purchase/runtime-core",
        "@vibe-purchase/runtime-mock",
        "zod",
      ],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true, emptyOutDir: true,
  },
});
