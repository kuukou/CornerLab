/**
 * Sanitized, fact-only view of ESPN's UFC scoreboard.
 * ESPN's site API is undocumented: it is neither a licensed CornerLab
 * provider nor a guarantee of source-side freshness or live statistics.
 * No ESPN payload, markup, video, media or credentials reach the client.
 */
const ESPN_URL = "https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard";
export { ESPN_URL };
const digits = /^\d{3,15}$/;
const clockFormat = /^[0-5]?\d:[0-5]\d$/;
const clean = (value, limit = 110) => typeof value === "string"
  ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, limit) : "";
const validDate = (v) => typeof v === "string" && Number.isFinite(Date.parse(v));

export function normalizeEspnScoreboard(input, receivedAt = new Date()) {
  if (!input || !Array.isArray(input.events) || input.events.length > 30) {
    throw new Error("Invalid ESPN event list");
  }
  const events = [];
  for (const event of input.events) {
    if (!digits.test(String(event?.id ?? "")) ||
        !validDate(event?.date) || !Array.isArray(event?.competitions) ||
        event.competitions.length > 45) continue;
    const bouts = [];
    const ids = new Set();
    for (const fight of event.competitions) {
      const id = String(fight?.id ?? "");
      const rivals = fight?.competitors;
      if (!digits.test(id) || ids.has(id) || !Array.isArray(rivals) || rivals.length !== 2) continue;
      const fighters = rivals.map((r) => {
        const record = r?.records?.find?.((item) => item?.name === "overall")?.summary;
        return {
          id: String(r?.id ?? ""),
          name: clean(r?.athlete?.fullName || r?.athlete?.displayName),
          winner: r?.winner === true,
          record: typeof record === "string" && /^\\d{1,3}-\\d{1,3}-\\d{1,3}$/.test(record) ? record : null,
          country: clean(r?.athlete?.flag?.alt, 42) || null,
        };
      });
      if (fighters.some((f) => !digits.test(f.id) || !f.name) ||
          fighters[0].id === fighters[1].id) continue;
      ids.add(id);
      const status = fight.status;
      const rawState = status?.type?.state;
      const completed = status?.type?.completed === true;
      const detail = clean(status?.type?.shortDetail || status?.type?.description || "", 100);
      const statusName = clean(status?.type?.name, 70).toLowerCase();
      const state = completed || rawState === "post" ? "final" :
        rawState === "pre" ? "scheduled" :
        rawState === "in" && /walk|entrance/.test(statusName + " " + detail.toLowerCase()) ? "walkouts" :
        rawState === "in" && /break|end.of.round|intermission/.test(statusName + " " + detail.toLowerCase()) ? "break" :
        rawState === "in" ? "live" : "unknown";
      const rawRound = status?.period;
      const round = ["live", "break"].includes(state) && Number.isInteger(rawRound) &&
        rawRound >= 1 && rawRound <= 5 ? rawRound : null;
      const rawClock = status?.displayClock;
      const clock = state === "live" && clockFormat.test(String(rawClock ?? "")) ? rawClock : null;
      const winner = state === "final" && fighters.filter((f) => f.winner).length === 1
        ? fighters.find((f) => f.winner).id : null;
      const scheduledRounds = fight?.format?.regulation?.periods;
      const rounds = Number.isInteger(scheduledRounds) && [3, 5].includes(scheduledRounds)
        ? scheduledRounds : null;
      const broadcast = clean(fight?.broadcast, 54) || null;
      const activity = Array.isArray(fight?.details) ? fight.details
        .filter((item) => item && typeof item.type?.text === "string" &&
          /^(?:Round Start|Round End|Knockdown|Takedown|Takedown Attempt|Walkout|Fight Over|Results|Unofficial Winner Decision|Submission Attempt|Significant Strike)$/.test(item.type.text))
        .slice(0, 8).map((item) => clean(item.type.text, 48)) : [];
      bouts.push({
        id,
        fighters: fighters.map(({ id, name, record, country }) => ({ id, name, record, country })),
        state, round, clock, detail,
        winner_id: winner,
        division: clean(fight?.type?.abbreviation, 55) || null,
        scheduled_rounds: rounds,
        broadcast,
        activity,
      });
    }
    events.push({
      id: String(event.id),
      name: clean(event.name, 130) || "UFC",
      short_name: clean(event.shortName, 50),
      date: new Date(event.date).toISOString(),
      bouts,
    });
  }
  return {
    schema_version: 1,
    source: "espn_scoreboard",
    fetched_at: new Date(receivedAt).toISOString(),
    // This is request time, not the last-update timestamp of ESPN itself.
    source_updated_at: null,
    events: events.slice(0, 5),
  };
}

export async function fetchEspnScoreboard(fetcher = fetch, now = new Date()) {
  const response = await fetcher(ESPN_URL, {
    method: "GET",
    headers: { Accept: "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok || !(response.headers.get("content-type") || "").toLowerCase().includes("json")) {
    throw new Error("ESPN unavailable or non-JSON response");
  }
  const max = 1_500_000;
  const length = Number(response.headers.get("content-length") ?? "0");
  if (!Number.isFinite(length) || length > max) throw new Error("ESPN response too large");
  const body = await response.text();
  if (body.length > max) throw new Error("ESPN response too large");
  return normalizeEspnScoreboard(JSON.parse(body), now);
}
