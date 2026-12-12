import test from "node:test";
import assert from "node:assert/strict";
import { normalizeEspnScoreboard, fetchEspnScoreboard, ESPN_URL } from "../../../espn-scoreboard.js";
import { onRequestGet } from "./espn.js";

const sample = (state = "in", typeName = "STATUS_FIGHTERS_WALKING") => ({
  events: [{ id: "600061401", name: "UFC 335: Oliveira vs. Lopes", shortName: "UFC 335",
    date: "2026-12-12T22:00Z", competitions: [
      { id: "401936140", type: { abbreviation: "Flyweight" }, status: {
        period: 0, displayClock: "-", type: { state, name: typeName, completed: state === "post", shortDetail: "Walkouts" },
      }, competitors: [
        { id: "5310567", athlete: { fullName: "Roque Conceição" }, winner: false },
        { id: "5399264", athlete: { fullName: "Nilson Rojas" }, winner: false },
      ] },
    ] }],
});
test("ESPN walkouts are not an invented round, clock, strike count or official result", () => {
  const result = normalizeEspnScoreboard(sample(), new Date("2026-12-12T22:34:00Z"));
  assert.equal(result.source, "espn_scoreboard");
  assert.equal(result.source_updated_at, null);
  assert.equal(result.events[0].bouts[0].state, "walkouts");
  assert.equal(result.events[0].bouts[0].round, null);
  assert.equal(result.events[0].bouts[0].clock, null);
  assert.equal(result.events[0].bouts[0].winner_id, null);
  assert.equal(result.events[0].bouts[0].scheduled_rounds, null);
  assert.equal(result.events[0].bouts[0].broadcast, null);
  assert.deepEqual(Object.keys(result.events[0].bouts[0]).sort(),
    ["id", "fighters", "state", "round", "clock", "detail", "winner_id", "division", "scheduled_rounds", "broadcast", "activity"].sort());
});
test("ESPN only shows round and clock when provided during active fighting", () => {
  const s = sample("in", "STATUS_IN_PROGRESS");
  s.events[0].competitions[0].status.type.shortDetail = "Round 2";
  s.events[0].competitions[0].status.period = 2;
  s.events[0].competitions[0].status.displayClock = "3:19";
  const fight = normalizeEspnScoreboard(s).events[0].bouts[0];
  assert.equal(fight.state, "live");
  assert.equal(fight.round, 2);
  assert.equal(fight.clock, "3:19");
  s.events[0].competitions[0].status.displayClock = "bad";
  assert.equal(normalizeEspnScoreboard(s).events[0].bouts[0].clock, null);
});
test("Final result only carries a winner if the source explicitly identifies exactly one", () => {
  const p = sample("post", "STATUS_FINAL");
  p.events[0].competitions[0].competitors[1].winner = true;
  const bout = normalizeEspnScoreboard(p).events[0].bouts[0];
  assert.equal(bout.state, "final");
  assert.equal(bout.winner_id, "5399264");
  assert.equal(bout.round, null);
  assert.equal(bout.clock, null);
});
test("ESPN adapter includes public records, origin and only whitelisted source activity", () => {
  const raw = sample("in", "STATUS_IN_PROGRESS");
  const fight = raw.events[0].competitions[0];
  fight.competitors[0].records = [{ name: "overall", summary: "13-3-0" }];
  fight.competitors[0].athlete.flag = { alt: "Brazil" };
  fight.format = { regulation: { periods: 3 } };
  fight.broadcast = "Paramount+";
  fight.details = [
    { type: { text: "Takedown" } },
    { type: { text: "<script>bad</script>" } },
  ];
  const observed = normalizeEspnScoreboard(raw).events[0].bouts[0];
  assert.equal(observed.fighters[0].record, "13-3-0");
  assert.equal(observed.fighters[0].country, "Brazil");
  assert.equal(observed.scheduled_rounds, 3);
  assert.equal(observed.broadcast, "Paramount+");
  assert.deepEqual(observed.activity, ["Takedown"]);
});
test("Invalid objects and conflicting identities are discarded or rejected", () => {
  assert.throws(() => normalizeEspnScoreboard({ events: {} }));
  const p = sample();
  p.events[0].competitions[0].competitors[1].id = "5310567";
  assert.equal(normalizeEspnScoreboard(p).events[0].bouts.length, 0);
  p.events[0].competitions[0].competitors[1].id = "5399264";
  p.events[0].competitions.push(p.events[0].competitions[0]);
  assert.equal(normalizeEspnScoreboard(p).events[0].bouts.length, 1);
});
test("Fetch fails closed on HTML, oversized payload, error codes, without logging upstream response", async () => {
  const get = (status, body, type = "application/json") => () => Promise.resolve(new Response(body, { status, headers: { "content-type": type } }));
  assert.equal(ESPN_URL, "https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard");
  await assert.rejects(fetchEspnScoreboard(get(403, "{}")));
  await assert.rejects(fetchEspnScoreboard(get(200, "<html/>", "text/html")));
  await assert.rejects(fetchEspnScoreboard(get(200, "x".repeat(1_500_010))));
  await assert.rejects(fetchEspnScoreboard(get(200, "{bad")));
  const good = await fetchEspnScoreboard(get(200, JSON.stringify(sample())));
  assert.equal(good.events[0].id, "600061401");
});
test("Cloudflare route serves sanitized JSON only, kill switch and provider failures fail closed", async () => {
  const original = globalThis.fetch;
  const request = new Request("https://cornerlab.example/api/live/espn");
  try {
    globalThis.fetch = async () => new Response(JSON.stringify(sample()), { headers: { "content-type": "application/json" } });
    const active = await onRequestGet({ request, env: {} });
    assert.equal(active.status, 200);
    assert.equal((await active.json()).events[0].bouts[0].state, "walkouts");
    assert.match(active.headers.get("content-type"), /json/);
    const disabled = await onRequestGet({ request, env: { CORNERLAB_ESPN_DISABLED: "true" } });
    assert.equal(disabled.status, 503);
    globalThis.fetch = async () => new Response("failed", { status: 403 });
    const unavailable = await onRequestGet({ request, env: {} });
    assert.equal(unavailable.status, 503);
  } finally { globalThis.fetch = original; }
});
