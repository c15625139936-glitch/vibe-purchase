import { defineConfig } from "vite";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    lib: { entry: resolve(__dirname, "src/index.tsx"), formats: ["es"], fileName: () => "index.js" },
    rollupOptions: {
      external: [
        "react", "react-dom", "antd",
        "@vibe-purchase/components", "@vibe-purchase/hooks-business",
        "@vibe-purchase/model", "@vibe-purchase/utils",
      ],
      output: { inlineDynamicImports: true },
    },
    sourcemap: true, emptyOutDir: true,
  },
});
