/// <reference types="vitest/config" />
import { cpSync, existsSync, readFileSync, createReadStream, statSync, mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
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
  const builder = resolve(import.meta.dirname, "scripts/build-data-lab.mjs");
  const fixturesFlag = dataDir === "fixtures" ? ["--allow-fixtures"] : [];
  return {
    name: "cornerlab-data",
    configureServer(server) {
      // Development uses the same compact index generator, served only when
      // requested. Production always serves a static file in dist/lab.
      server.middlewares.use("/lab/index.json", (_req, res, next) => {
        if (!existsSync(join(source, "manifest.json"))) return next();
        try {
          const result = execFileSync(process.execPath, [
            builder, "--input", source, "--stdout", ...fixturesFlag,
          ], { cwd: repoRoot, encoding: "utf8", maxBuffer: 8 * 1024 * 1024, timeout: 30000 });
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.end(result);
        } catch {
          res.statusCode = 503;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end('{"error":"Índice Data Lab indisponível"}');
        }
      });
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
      const manifest = JSON.parse(readFileSync(manifestPath, "utf-8")) as {
        is_fixture?: boolean;
        generated_at?: string;
        counts?: { fighters?: number; events?: number };
      };
      if (manifest.is_fixture && mode === "production" && process.env.CORNERLAB_ALLOW_FIXTURES !== "1") {
        throw new Error("Build de produção bloqueado: o snapshot é de demonstração (is_fixture=true).");
      }
      cpSync(source, resolve(import.meta.dirname, "dist/data"), { recursive: true });
      // The separate, read-only lab file is derived only after the source
      // snapshot has passed the mandatory manifest and fixture safeguards.
      execFileSync(process.execPath, [
        builder, "--input", source, "--output",
        resolve(import.meta.dirname, "dist/lab/index.json"), ...fixturesFlag,
      ], { cwd: repoRoot, encoding: "utf8", maxBuffer: 8 * 1024 * 1024, timeout: 30000 });

      if (mode === "production" && dataDir === "published") {
        // Public, read-only deploy receipt. No secrets, personal data or Git
        // credentials. Lets the external monitor distinguish deploy from merge.
        let revision = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA || "";
        if (!/^[0-9a-f]{40}$/i.test(revision)) {
          try {
            revision = execFileSync("git", ["rev-parse", "HEAD"], {
              cwd: repoRoot, encoding: "utf8", timeout: 5000,
            }).trim();
          } catch {
            revision = "";
          }
        }
        const photoFile = resolve(import.meta.dirname, "src/data/generatedPhotos.json");
        let photoCount = 0;
        try {
          const photos: unknown = JSON.parse(readFileSync(photoFile, "utf8"));
          if (Array.isArray(photos)) photoCount = photos.length;
        } catch {
          // Images are optional; the signed statistics remain mandatory.
        }
        const health = {
          schema_version: 1,
          commit_sha: /^[0-9a-f]{40}$/i.test(revision) ? revision.toLowerCase() : null,
          built_at: new Date().toISOString(),
          snapshot_generated_at: typeof manifest.generated_at === "string" ? manifest.generated_at : null,
          snapshot_counts: {
            fighters: typeof manifest.counts?.fighters === "number" ? manifest.counts.fighters : null,
            events: typeof manifest.counts?.events === "number" ? manifest.counts.events : null,
          },
          photo_count: photoCount,
        };
        const opsDir = resolve(import.meta.dirname, "dist/ops");
        mkdirSync(opsDir, { recursive: true });
        writeFileSync(join(opsDir, "build.json"), JSON.stringify(health) + "\n", "utf8");
      }
    },
  };
}

// Mesmos cabeçalhos do Cloudflare (public/_headers), para validar a CSP localmente.
const securityHeaders = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self' https://www.gstatic.com https://apis.google.com https://accounts.google.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://thumb.wikimedia.org https://upload.wikimedia.org; font-src 'self'; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://firebaselogging.googleapis.com https://firestore.googleapis.com https://site.api.espn.com https://raw.githubusercontent.com; object-src 'none'; base-uri 'none'; frame-src https://corner-lab-ca2ae.firebaseapp.com https://accounts.google.com; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests",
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
