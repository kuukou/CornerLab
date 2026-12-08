#!/usr/bin/env node
/**
 * Optional photo catalog, completely separate from the signed stats snapshot.
 * Executed at production prebuild after fetch-snapshot.mjs.
 * A missing, unavailable or malformed photos branch NEVER blocks stats deploy.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const repoRoot = resolve(import.meta.dirname, "../../..");
const output = resolve(import.meta.dirname, "../src/data/generatedPhotos.json");
const repo = "https://github.com/kuukou/CornerLab.git";
const allowedHost = (url, hosts) => {
  try {
    const p = new URL(url);
    return p.protocol === "https:" && hosts.includes(p.hostname) && !p.username && !p.password;
  } catch {
    return false;
  }
};
const isPhoto = (p) => p && typeof p === "object" &&
  /^[0-9a-f]{16}$/.test(p.id) && typeof p.name === "string" && p.name.length > 2 && p.name.length < 140 &&
  allowedHost(p.src, ["thumb.wikimedia.org", "upload.wikimedia.org"]) &&
  allowedHost(p.backupSrc, ["thumb.wikimedia.org", "upload.wikimedia.org"]) &&
  allowedHost(p.source, ["commons.wikimedia.org"]) && p.source.includes("/wiki/File:") &&
  typeof p.author === "string" && p.author.length > 1 && p.author.length < 240 &&
  typeof p.license === "string" && /^(CC BY(?:-SA)? [234]\.\d|CC0 1\.0|Domínio público \(conforme Commons\))$/.test(p.license) &&
  allowedHost(p.licenseUrl, ["creativecommons.org", "commons.wikimedia.org"]) &&
  /^Q\d+$/.test(p.wikidataId);

if (!process.env.CF_PAGES && !process.env.GITHUB_ACTIONS && !process.env.CORNERLAB_FETCH_PHOTOS) process.exit(0);

try {
  execFileSync("git", ["fetch", "--quiet", "--depth=1", repo, "photos"], {
    cwd: repoRoot, stdio: "pipe", timeout: 25000,
  });
  const raw = execFileSync("git", ["show", "FETCH_HEAD:catalog.json"], {
    cwd: repoRoot, encoding: "utf8", maxBuffer: 4 * 1024 * 1024, timeout: 5000,
  });
  const data = JSON.parse(raw);
  if (data.schema_version !== 1 || !Array.isArray(data.photos) ||
      data.photos.length > 3000 || data.photos.some((p) => !isPhoto(p))) {
    throw new Error("Catálogo de imagens inválido; usando curadoria interna");
  }
  if (new Set(data.photos.map((p) => p.id)).size !== data.photos.length) {
    throw new Error("Catálogo de imagens com IDs duplicados");
  }
  writeFileSync(output, JSON.stringify(data.photos) + "\n");
  console.log("[photos] " + data.photos.length + " fotos validadas do branch photos (opcionais).");
} catch (e) {
  // Keep the repo's versioned safe empty list. Production statistics remain available.
  console.warn("[photos] Catálogo opcional indisponível: " + e.message + "; mantendo curadoria interna.");
  const current = JSON.parse(readFileSync(output, "utf8"));
  if (!Array.isArray(current)) writeFileSync(output, "[]\n");
}
