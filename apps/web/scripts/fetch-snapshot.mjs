#!/usr/bin/env node
/**
 * Antes do build na Cloudflare Pages (CF_PAGES=1), busca o snapshot publicado no branch `data`
 * e verifica a integridade (sha256 de cada arquivo contra o manifest) antes de empacotar.
 *
 * - Snapshot adulterado ou de demonstração: o build FALHA (nada é publicado).
 * - Branch `data` inexistente: segue sem dados (o site mostra estados vazios).
 * - Fora da Cloudflare, ou se data/published já existe (CI, deploy pelo Actions): não faz nada.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";

const REPO = "https://github.com/kuukou/CornerLab.git";
const root = resolve(import.meta.dirname, "../../..");
const target = join(root, "data", "published");

if (!process.env.CF_PAGES && !process.env.CORNERLAB_FETCH_SNAPSHOT) process.exit(0);
if (existsSync(join(target, "manifest.json"))) {
  console.log("[snapshot] data/published já presente; usando o existente.");
} else {
  try {
    execFileSync("git", ["fetch", "--depth=1", REPO, "data"], { cwd: root, stdio: "inherit" });
  } catch {
    console.warn("[snapshot] branch data indisponível; o site será publicado sem dados.");
    process.exit(0);
  }
  mkdirSync(join(root, "data"), { recursive: true });
  const archive = execFileSync("git", ["archive", "FETCH_HEAD", "published"], {
    cwd: root,
    maxBuffer: 512 * 1024 * 1024,
  });
  execFileSync("tar", ["-x", "-C", join(root, "data")], { input: archive });
}

const manifest = JSON.parse(readFileSync(join(target, "manifest.json"), "utf-8"));
if (manifest.is_fixture) {
  console.error("[snapshot] snapshot de demonstração não pode ir para produção.");
  process.exit(1);
}
let checked = 0;
for (const [rel, digest] of Object.entries(manifest.files)) {
  const file = resolve(target, rel);
  if (!file.startsWith(target + sep)) {
    console.error(`[snapshot] caminho inválido no manifest: ${rel}`);
    process.exit(1);
  }
  const actual = createHash("sha256").update(readFileSync(file)).digest("hex");
  if (actual !== digest) {
    console.error(`[snapshot] integridade violada em ${rel}`);
    process.exit(1);
  }
  checked++;
}
console.log(`[snapshot] ${checked} arquivos verificados (revisão ${manifest.source_revision ?? "?"}).`);
