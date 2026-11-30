import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "VibePurchaseLog",
      formats: ["es"],
      fileName: () => "index.js",
    },
    rollupOptions: {
      external: [],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
