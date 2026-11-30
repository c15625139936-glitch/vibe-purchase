import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, "index.ts"),
      name: "VibePurchaseModel",
      formats: ["es"],
      fileName: () => "index.js",
    },
    rollupOptions: {
      external: ["zod", "@vibe-purchase/model-core"],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
