import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";
import fs from "fs";

/** Writes sw.js into the build output with a fresh cache version and the list of built assets to precache. */
function serviceWorkerPlugin(): Plugin {
  let outDir = "";
  let base = "/";
  return {
    name: "quantniti-service-worker",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
      base = config.base;
    },
    closeBundle() {
      const assetsDir = path.resolve(outDir, "assets");
      if (!fs.existsSync(assetsDir)) return;

      const builtAssets = fs.readdirSync(assetsDir).map((file) => `${base}assets/${file}`);
      const shell = [
        "/",
        "/app",
        "/client",
        "/vite",
        `${base}index.html`,
        "/static/manifest.json",
        "/static/offline.html",
        "/static/icons/icon-192.png",
        "/static/icons/icon-512.png",
        "/static/icons/icon-maskable-192.png",
        "/static/icons/icon-maskable-512.png",
        "/static/icons/icon.svg",
      ];

      const template = fs.readFileSync(path.resolve(__dirname, "src/frontend/serviceWorker.template.js"), "utf-8");
      const worker = template
        .replace("__CACHE_VERSION__", String(Date.now()))
        .replace("__PRECACHE_ASSETS__", JSON.stringify(Array.from(new Set([...shell, ...builtAssets])), null, 2));
      fs.writeFileSync(path.resolve(outDir, "sw.js"), worker, "utf-8");
    },
  };
}

/**
 * The backend serves the manifest, icons and offline page from src/app/static. In dev the same files are served
 * from there too, so /static/icons/icon-192.png and /manifest.json resolve instead of 404ing.
 */
function backendStaticPlugin(): Plugin {
  const staticDir = path.resolve(__dirname, "src/app/static");
  return {
    name: "quantniti-backend-static",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        // Vite prefixes the links in index.html with the dev base, so both spellings of each path are accepted
        const url = (req.url ?? "").split("?")[0].replace(/^\/static\/dist(?=\/static\/|\/manifest\.json$)/, "");
        const relative = url === "/manifest.json" ? "manifest.json" : url.startsWith("/static/") && !url.startsWith("/static/dist/") ? url.slice("/static/".length) : null;
        const file = relative ? path.resolve(staticDir, relative) : null;
        if (!file || !file.startsWith(staticDir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
        const types: Record<string, string> = {
          ".json": "application/manifest+json",
          ".png": "image/png",
          ".svg": "image/svg+xml",
          ".html": "text/html",
        };
        res.setHeader("Content-Type", types[path.extname(file)] ?? "application/octet-stream");
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), serviceWorkerPlugin(), backendStaticPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src/frontend"),
    },
  },
  base: "/static/dist/",
  server: {
    host: "0.0.0.0",
    port: 5173,
    cors: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
    cors: true,
  },
  build: {
    outDir: "src/app/static/dist",
    emptyOutDir: true,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
          "vendor-charts": ["chart.js", "react-chartjs-2"],
          "vendor-motion": ["framer-motion"],
          "vendor-icons": ["lucide-react"],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./tests/frontend/setup.ts"],
    include: ["tests/frontend/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", ".tmp", ".agents", "dist", "build", "tests/legacy_quarantine/**"],
  },
});
