#!/usr/bin/env node
/**
 * Derives a compact, read-only Data Lab catalog from the VERIFIED snapshot.
 * All values are copied from published fighter profiles; nothing is estimated.
 * No external requests, no extra packages, no mutations to the data branch.
 *
 * Usage:
 *   node scripts/build-data-lab.mjs --input /path/to/published --output /path/to/dist/lab/index.json
 *   node scripts/build-data-lab.mjs --input /path/to/fixtures --stdout --allow-fixtures
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ID = /^[0-9a-f]{16}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEYS = [
  "slpm", "acc", "sapm", "sdef", "diff",
  "td", "tdacc", "tddef", "sub", "finish",
];
const MEASUREMENTS = {
  slpm: ["career", "sig_strikes_landed_per_min"],
  acc: ["career", "sig_strike_accuracy"],
  sapm: ["career", "sig_strikes_absorbed_per_min"],
  sdef: ["career", "sig_strike_defense"],
  diff: ["derived", "striking_differential"],
  td: ["career", "takedowns_per_15"],
  tdacc: ["career", "takedown_accuracy"],
  tddef: ["career", "takedown_defense"],
  sub: ["career", "submissions_per_15"],
  finish: ["derived", "finish_rate"],
};

function requireRecord(v, description) {
  if (!v || typeof v !== "object" || Array.isArray(v)) {
    throw new Error(description + " inválido");
  }
  return v;
}

function readVerifiedJson(source, rel, files) {
  const expected = files[rel];
  if (typeof expected !== "string" || !SHA256.test(expected)) {
    throw new Error("Arquivo não consta do manifesto: " + rel);
  }
  const path = resolve(source, rel);
  if (!path.startsWith(source + sep)) {
    throw new Error("Caminho inválido: " + rel);
  }
  const bytes = readFileSync(path);
  const actual = createHash("sha256").update(bytes).digest("hex");
  if (expected !== actual) {
    throw new Error("SHA-256 divergente: " + rel);
  }
  return JSON.parse(bytes.toString("utf8"));
}

function numericOrNull(value, key) {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error("Métrica não numérica ou ausente: " + key);
  }
  if (["acc", "sdef", "tdacc", "tddef", "finish"].includes(key) && (value < 0 || value > 1)) {
    throw new Error("Percentual fora de 0-1: " + key);
  }
  if (key !== "diff" && value < 0) {
    throw new Error("Métrica negativa inválida: " + key);
  }
  return value;
}

export function buildDataLabIndex(sourceDir, { allowFixtures = false } = {}) {
  const source = resolve(sourceDir);
  const manifest = requireRecord(JSON.parse(readFileSync(join(source, "manifest.json"), "utf8")), "manifest");
  if (manifest.is_fixture !== false && !(allowFixtures && manifest.is_fixture === true)) {
    throw new Error("Recusado: snapshot fictício ou sem indicação de produção");
  }
  const files = requireRecord(manifest.files, "Lista de arquivos do manifesto");
  const counts = requireRecord(manifest.counts, "Contagens do manifesto");
  if (!Number.isSafeInteger(counts.fighters) || counts.fighters < 1 ||
      typeof manifest.generated_at !== "string" || !Number.isFinite(Date.parse(manifest.generated_at))) {
    throw new Error("Manifesto com contagens ou geração inválidas");
  }
  const summaries = readVerifiedJson(source, "fighters/index.json", files);
  if (!Array.isArray(summaries) || summaries.length !== counts.fighters || summaries.length > 10000) {
    throw new Error("Índice de lutadores divergente do manifesto");
  }

  const ids = new Set();
  const rows = [];
  for (const summary of summaries) {
    const id = summary?.id;
    if (typeof id !== "string" || !ID.test(id) || ids.has(id)) {
      throw new Error("ID de lutador inválido ou duplicado");
    }
    ids.add(id);
    const profile = requireRecord(readVerifiedJson(source, "fighters/" + id + ".json", files), "perfil");
    if (profile.id !== id || summary.name !== profile.name ||
        summary.weight_class !== profile.weight_class ||
        (summary.last_fight_date ?? null) !== (profile.last_fight_date ?? null)) {
      throw new Error("Perfil divergente do índice de lutadores: " + id);
    }
    if (typeof profile.name !== "string" || !profile.name.trim() || profile.name.length > 150) {
      throw new Error("Nome inválido: " + id);
    }
    const fights = profile.derived?.ufc_fights;
    if (!Number.isSafeInteger(fights) || fights < 0 || fights > 1000) {
      throw new Error("Contagem de lutas inválida: " + id);
    }
    const wins = profile.derived?.ufc_wins;
    if (!Number.isSafeInteger(wins) || wins < 0 || wins > fights) {
      throw new Error("Contagem de vitórias inválida: " + id);
    }
    const lastFight = profile.last_fight_date;
    if (lastFight !== null && (typeof lastFight !== "string" || !ISO_DAY.test(lastFight) ||
        !Number.isFinite(Date.parse(lastFight + "T00:00:00Z")))) {
      throw new Error("Data da última luta inválida: " + id);
    }
    const metrics = {};
    for (const key of KEYS) {
      const [group, name] = MEASUREMENTS[key];
      const obj = requireRecord(profile[group], "Grupo da métrica " + group);
      metrics[key] = numericOrNull(obj[name], key);
    }
    rows.push({
      id,
      name: profile.name,
      nickname: typeof profile.nickname === "string" ? profile.nickname : null,
      weight_class: typeof profile.weight_class === "string" ? profile.weight_class : null,
      last_fight_date: lastFight,
      ufc_fights: fights,
      ufc_wins: wins,
      metrics,
    });
  }
  return {
    schema_version: 1,
    source_generated_at: manifest.generated_at,
    source_index_sha256: files["fighters/index.json"],
    is_fixture: manifest.is_fixture,
    total_fighters: summaries.length,
    rows,
  };
}

const isCLI = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCLI) {
  try {
    const args = process.argv.slice(2);
    const val = (key) => args[args.indexOf(key) + 1];
    if (!args.includes("--input") || (!args.includes("--output") && !args.includes("--stdout"))) {
      throw new Error("Use --input <dir> e --output <arquivo> ou --stdout");
    }
    const source = val("--input");
    if (!source || source.startsWith("--")) throw new Error("Diretório de entrada obrigatório");
    const doc = buildDataLabIndex(source, { allowFixtures: args.includes("--allow-fixtures") });
    const json = JSON.stringify(doc) + "\n";
    if (args.includes("--stdout")) {
      process.stdout.write(json);
    } else {
      const output = val("--output");
      if (!output || output.startsWith("--")) throw new Error("Saída obrigatória");
      mkdirSync(dirname(resolve(output)), { recursive: true });
      writeFileSync(output, json);
      console.log("[lab] " + doc.rows.length + " perfis indexados sem consultas ao navegador.");
    }
  } catch (err) {
    console.error("[lab] Geração bloqueada: " + (err instanceof Error ? err.message : "erro"));
    process.exitCode = 1;
  }
}
