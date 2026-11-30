import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "VibePurchaseDbCore",
      formats: ["es"],
      fileName: () => "index.js",
    },
    rollupOptions: {
      external: [
        "zod",
        "@vibe-purchase/types",
        "@vibe-purchase/utils",
        "@vibe-purchase/log",
        "@vibe-purchase/env-config",
        "@vibe-purchase/model-core",
      ],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
