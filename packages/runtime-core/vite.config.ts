import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "VibePurchaseRuntimeCore",
      formats: ["es"],
      fileName: () => "index.js",
    },
    rollupOptions: {
      external: ["@vibe-purchase/log", "@vibe-purchase/env-config"],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
