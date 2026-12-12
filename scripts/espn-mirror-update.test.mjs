import test from "node:test";
import assert from "node:assert/strict";
import { selectCurrentScoreboard } from "./espn-mirror-update.mjs";

const now = Date.parse("2026-12-12T23:12:00Z");
const sample = (date) => ({
  schema_version: 1,
  source: "espn_scoreboard",
  source_updated_at: null,
  fetched_at: new Date(now).toISOString(),
  events: [{ id: "600061401", name: "UFC 335: Oliveira vs. Lopes",
    date, bouts: [{ id: "401938971", state: "live" }],
  }],
});

test("ESPN mirror only publishes same-day UFC bouts, never distant/historical events", () => {
  const active = selectCurrentScoreboard(sample("2026-12-12T22:00:00Z"), now);
  assert.equal(active?.events.length, 1);
  assert.equal(active.events[0].bouts[0].state, "live");
  assert.equal(selectCurrentScoreboard(sample("2026-12-20T22:00:00Z"), now), null);
  assert.equal(selectCurrentScoreboard(sample("2026-12-04T22:00:00Z"), now), null);
  assert.equal(selectCurrentScoreboard({ ...sample("2026-12-12T22:00:00Z"), events: [] }, now), null);
});

test("ESPN mirror rejects invalid source contracts and does not rewrite status as official", () => {
  assert.throws(() => selectCurrentScoreboard({ ...sample("2026-12-12T22:00:00Z"), source: "unknown" }, now));
  const source = sample("2026-12-12T22:00:00Z");
  const doc = selectCurrentScoreboard(source, now);
  assert.equal(doc.source, "espn_scoreboard");
  assert.equal(doc.source_updated_at, null);
  assert.equal(doc.events[0].bouts[0].state, "live");
});
