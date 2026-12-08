import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { buildDataLabIndex } from "./build-data-lab.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const fixturePath = join(root, "data/fixtures");

test("indexes the entire verified fixture roster without recalculating metrics", () => {
  const doc = buildDataLabIndex(fixturePath, { allowFixtures: true });
  assert.equal(doc.schema_version, 1);
  assert.equal(doc.is_fixture, true);
  assert.equal(doc.total_fighters, 8);
  assert.equal(doc.rows.length, 8);
  const wolf = doc.rows.find((row) => row.id === "00769c813b93ebb5");
  assert.ok(wolf);
  assert.equal(wolf.name, "Luka Petrovic");
  assert.equal(wolf.ufc_fights, 7);
  assert.equal(wolf.ufc_wins, 4);
  assert.equal(wolf.metrics.slpm, 4.69);
  assert.equal(wolf.metrics.diff, 1.42);
  assert.equal(wolf.last_fight_date, null);
  assert.deepEqual(
    Object.keys(wolf.metrics),
    ["slpm", "acc", "sapm", "sdef", "diff", "td", "tdacc", "tddef", "sub", "finish"],
  );
  assert.ok(doc.source_index_sha256.match(/^[0-9a-f]{64}$/));
  assert.ok(doc.rows.every((row) => row.id.match(/^[0-9a-f]{16}$/)));
});

test("refuses to mistake fixture data for production", () => {
  assert.throws(() => buildDataLabIndex(fixturePath), /snapshot fictício/);
});

test("rejects corrupted fighter profile instead of publishing silent wrong rankings", () => {
  const tmp = mkdtempSync(join(tmpdir(), "cornerlab-lab-"));
  try {
    cpSync(fixturePath, tmp, { recursive: true });
    const target = join(tmp, "fighters/00769c813b93ebb5.json");
    const doc = JSON.parse(readFileSync(target, "utf8"));
    doc.career.sig_strikes_landed_per_min = 999;
    writeFileSync(target, JSON.stringify(doc));
    assert.throws(() => buildDataLabIndex(tmp, { allowFixtures: true }), /SHA-256 divergente/);
  } finally {
    rmSync(tmp, { force: true, recursive: true });
  }
});

test("rejects incomplete roster instead of silently omitting fighters", () => {
  const tmp = mkdtempSync(join(tmpdir(), "cornerlab-lab-"));
  try {
    cpSync(fixturePath, tmp, { recursive: true });
    const manifestPath = join(tmp, "manifest.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    manifest.counts.fighters = 1000;
    writeFileSync(manifestPath, JSON.stringify(manifest));
    assert.throws(() => buildDataLabIndex(tmp, { allowFixtures: true }), /Índice de lutadores divergente/);
  } finally {
    rmSync(tmp, { force: true, recursive: true });
  }
});
