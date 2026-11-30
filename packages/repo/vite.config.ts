import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "VibePurchaseRepo",
      formats: ["es"],
      fileName: () => "index.js",
    },
    rollupOptions: {
      external: [
        "@vibe-purchase/db-core",
        "@vibe-purchase/contracts",
        "@vibe-purchase/types",
        "@vibe-purchase/log",
        "@vibe-purchase/model",
        "@vibe-purchase/model-core",
      ],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
