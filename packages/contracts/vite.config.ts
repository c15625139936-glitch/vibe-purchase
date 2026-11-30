import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "VibePurchaseContracts",
      formats: ["es"],
      fileName: () => "index.js",
    },
    rollupOptions: {
      external: ["zod", "@vibe-purchase/types"],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
