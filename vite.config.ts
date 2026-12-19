import { defineConfig } from "vite";

export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: { code: "code.ts", ui: "ui.html" },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === "code" ? "code.js" : "assets/[name].js",
        assetFileNames: "assets/[name].[ext]"
      }
    }
  }
});
