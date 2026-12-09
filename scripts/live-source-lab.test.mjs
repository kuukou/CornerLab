import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyzeEspnSample, inspectFile } from "./live-source-lab.mjs";

test("detecta campos de fixture sintética sem habilitar publicação", () => {
  const r = analyzeEspnSample({ events: [{ id: "e1", date: "2026-12-08", competitions: [{
    id: "b1", competitors: [{ id: "f1" }, { id: "f2" }],
    status: { type: { name: "STATUS_IN_PROGRESS" }, period: 2, displayClock: "3:21" },
  }] }] });
  assert.deepEqual(r.observed_fields, {
    event_ids: 1, bout_ids: 1, pair_ids: 1, bout_status: 1, clock: 1, period: 1, generic_statistics: 0,
  });
  assert.equal(r.live_ready, false);
  assert.equal(r.publishable, false);
});

test("dados ausentes não viram zero nem validam par incompleto", () => {
  const r = analyzeEspnSample({ events: [{ competitions: [{}, { competitors: [{ id: "f1" }], statistics: null }] }] });
  assert.equal(r.observed_fields.pair_ids, 0);
  assert.equal(r.observed_fields.clock, 0);
  assert.equal(r.observed_fields.generic_statistics, 1); // presença de chave, não valor válido
});

test("trata erro de fornecedor sem aceitar como payload live", () => {
  const r = analyzeEspnSample({ error: "unavailable" });
  assert.equal(r.events_count, 0);
  assert.ok(r.warnings.some((w) => w.includes("events ausente")));
  assert.equal(r.live_ready, false);
});

test("rejeita raízes inválidas", () => {
  assert.throws(() => analyzeEspnSample([]), TypeError);
  assert.throws(() => analyzeEspnSample(null), TypeError);
});

test("rejeita JSON inválido e amostra >1 MB", async () => {
  const dir = await mkdtemp(join(tmpdir(), "cornerlab-live-"));
  try {
    const path = join(dir, "sample.json");
    await writeFile(path, "{");
    await assert.rejects(inspectFile(path), /JSON válido/);
    await writeFile(path, " ".repeat(1_000_001));
    await assert.rejects(inspectFile(path), /1 MB/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
