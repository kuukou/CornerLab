import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { fetchEspnScoreboard } from "../apps/web/espn-scoreboard.js";

const HOUR = 3_600_000;

/**
 * GitHub Actions fetches the public ESPN scoreboard and publishes only an
 * explicitly sanitized, rate-limited mirror. It does not execute ESPN data.
 * Do not publish other seasons or use any historical scores as official.
 */
export function selectCurrentScoreboard(report, now = Date.now()) {
  if (!report || report.schema_version !== 1 || report.source !== "espn_scoreboard" ||
      !Array.isArray(report.events)) throw new Error("Invalid ESPN input contract");
  const events = report.events.filter((event) => {
    const time = Date.parse(event.date);
    return Number.isFinite(time) && now >= time - 18 * HOUR &&
      now <= time + 24 * HOUR && Array.isArray(event.bouts) && event.bouts.length > 0;
  });
  if (events.length === 0) return null;
  return { ...report, events: events.slice(0, 3) };
}

export async function publishMirrorSnapshot(output, fetcher = fetch, now = new Date()) {
  const report = await fetchEspnScoreboard(fetcher, now);
  const selected = selectCurrentScoreboard(report, now.getTime());
  if (!selected) {
    console.log("No UFC card in the near-event window; no mirror change");
    return false;
  }
  const json = JSON.stringify(selected) + "\n";
  if (Buffer.byteLength(json) >= 250_000) throw new Error("Sanitized ESPN snapshot too large");
  await writeFile(output, json, { flag: "w", mode: 0o600 });
  console.log("Sanitized ESPN mirror:", selected.events.length, "events,",
    selected.events.reduce((total, e) => total + e.bouts.length, 0), "bouts");
  return true;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = process.argv[2];
  if (!output) throw new Error("Missing file output path");
  publishMirrorSnapshot(output).catch((error) => {
    console.error("ESPN mirror fetch failed:", error?.message ?? "unknown");
    process.exitCode = 1;
  });
}
