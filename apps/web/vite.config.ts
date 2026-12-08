/// <reference types="vitest/config" />
import { cpSync, existsSync, readFileSync, createReadStream, statSync } from "node:fs";
import { join, normalize, resolve, sep } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const repoRoot = resolve(import.meta.dirname, "../..");

/**
 * Serve e empacota o snapshot de dados (data/published ou data/fixtures).
 * - dev: responde /data/* a partir do diretório escolhido
 * - build: copia para dist/data
 * - produção NUNCA empacota dados de demonstração (is_fixture = true)
 */
function cornerlabData(dataDir: string, mode: string): Plugin {
  const source = join(repoRoot, "data", dataDir);
  return {
    name: "cornerlab-data",
    configureServer(server) {
      server.middlewares.use("/data", (req, res, next) => {
        const rel = normalize(decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/"));
        const file = join(source, rel);
        if (!file.startsWith(source + sep) || !existsSync(file) || !statSync(file).isFile()) {
          return next();
        }
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      const manifestPath = join(source, "manifest.json");
      if (!existsSync(manifestPath)) {
        if (mode === "production" && process.env.CF_PAGES && dataDir === "published") {
          throw new Error("Build Cloudflare bloqueado: snapshot de produção ausente.");
        }
        this.warn(`Sem snapshot em data/${dataDir}: o site será publicado com estados vazios.`);
        return;
      }
      const manifest = JSON.parse(readFileSync(manifestPath, "utf-8")) as { is_fixture?: boolean };
      if (manifest.is_fixture && mode === "production" && process.env.CORNERLAB_ALLOW_FIXTURES !== "1") {
        throw new Error("Build de produção bloqueado: o snapshot é de demonstração (is_fixture=true).");
      }
      cpSync(source, resolve(import.meta.dirname, "dist/data"), { recursive: true });
    },
  };
}

// Mesmos cabeçalhos do Cloudflare (public/_headers), para validar a CSP localmente.
const securityHeaders = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://thumb.wikimedia.org https://upload.wikimedia.org; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

export default defineConfig(({ mode }) => {
  const dataDir = process.env.VITE_DATA_DIR === "fixtures" ? "fixtures" : "published";
  // GitHub Pages serve o site em /CornerLab/; Cloudflare e dev usam a raiz.
  const base = process.env.VITE_BASE ?? "/";
  if (!/^\/([A-Za-z0-9_-]+\/)*$/.test(base)) throw new Error(`VITE_BASE inválido: ${base}`);
  return {
    base,
    plugins: [react(), tailwindcss(), cornerlabData(dataDir, mode)],
    resolve: { alias: { "@": resolve(import.meta.dirname, "src") } },
    build: {
      target: "es2022",
      sourcemap: false,
      // O chunk de gráficos (~190 kB gzip) só carrega em páginas com gráfico, fora do caminho crítico.
      chunkSizeWarningLimit: 650,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("node_modules/echarts") || id.includes("node_modules/zrender")) {
              return "charts";
            }
            if (id.includes("node_modules/react")) return "react";
            if (id.includes("node_modules/zod")) return "schema";
            return undefined;
          },
        },
      },
    },
    preview: { headers: securityHeaders },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      css: false,
    },
  };
});
