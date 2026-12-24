import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const rootDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  server: {
    proxy: {
      "/api": "http://localhost:3000"
    }
  },
  build: {
    outDir: "dist",
    modulePreload: {
      polyfill: false,
      resolveDependencies() {
        return [];
      }
    },
    rolldownOptions: {
      preserveEntrySignatures: "strict",
      input: {
        index: resolve(rootDir, "index.html"),
        "embed/goodz-viewer": resolve(rootDir, "src/embed/goodz-viewer.ts")
      },
      output: {
        entryFileNames(chunkInfo) {
          if (chunkInfo.name === "embed/goodz-viewer") {
            return "embed/goodz-viewer.es.js";
          }

          return "assets/[name]-[hash].js";
        },
        chunkFileNames() {
          return "assets/[name]-[hash].js";
        }
      }
    }
  }
});
