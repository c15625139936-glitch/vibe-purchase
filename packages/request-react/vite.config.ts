import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    lib: { entry: resolve(__dirname, "src/index.tsx"), name: "VibePurchaseRequestReact", formats: ["es"], fileName: () => "index.js" },
    rollupOptions: {
      external: ["react", "@vibe-purchase/request", "@vibe-purchase/types"],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true, emptyOutDir: true,
  },
});
