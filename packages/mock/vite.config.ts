import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "VibePurchaseMock",
      formats: ["es"],
      fileName: () => "index.js",
    },
    rollupOptions: {
      external: [
        "@vibe-purchase/request", "@vibe-purchase/contracts",
        "@vibe-purchase/db-core", "@vibe-purchase/types",
        "@vibe-purchase/model", "@vibe-purchase/model-core",
      ],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
