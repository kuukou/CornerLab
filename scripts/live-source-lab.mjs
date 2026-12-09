/** CornerLab Live: offline source inspection. No network, writes or publish operations. */
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const MAX_BYTES = 1_000_000;
const object = (x) => x && typeof x === "object" && !Array.isArray(x) ? x : {};
const has = (x, key) => Object.hasOwn(object(x), key);
const nonempty = (x) => typeof x === "string" && x.trim().length > 0;
const items = (x, limit) => Array.isArray(x) ? x.slice(0, limit) : [];

export function analyzeEspnSample(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("ESPN: raiz deve ser um objeto JSON");
  }
  const events = items(payload.events, 100);
  const warnings = [];
  if (!Array.isArray(payload.events)) warnings.push("Campo events ausente ou inválido");
  if (Array.isArray(payload.events) && payload.events.length > 100) warnings.push("Amostra truncada em 100 eventos");

  const summaries = events.map((raw, index) => {
    const event = object(raw);
    const bouts = items(event.competitions, 50).map((rawCompetition) => {
      const competition = object(rawCompetition);
      const status = object(competition.status);
      const type = object(status.type);
      const competitors = items(competition.competitors, 4);
      return {
        id_present: nonempty(competition.id),
        competitors_count: competitors.length,
        competitors_have_ids: competitors.length === 2 && competitors.every((c) => nonempty(object(c).id)),
        status_present: nonempty(type.name) || nonempty(type.state) || nonempty(status.displayClock),
        clock_present: nonempty(status.displayClock),
        period_present: Number.isInteger(status.period) && status.period >= 0,
        statistic_fields_present: competitors.some((c) => has(c, "statistics")) || has(competition, "statistics"),
      };
    });
    return { index, event_id_present: nonempty(event.id), date_present: nonempty(event.date), competitions_count: bouts.length, bouts };
  });
  const allBouts = summaries.flatMap((s) => s.bouts);
  const count = (predicate) => allBouts.filter(predicate).length;
  return {
    source: "ESPN sample (unofficial; permission not verified)",
    input_kind: "offline-file",
    events_count: events.length,
    competitions_count: allBouts.length,
    observed_fields: {
      event_ids: summaries.filter((s) => s.event_id_present).length,
      bout_ids: count((b) => b.id_present),
      pair_ids: count((b) => b.competitors_have_ids),
      bout_status: count((b) => b.status_present),
      clock: count((b) => b.clock_present),
      period: count((b) => b.period_present),
      generic_statistics: count((b) => b.statistic_fields_present),
    },
    events: summaries,
    warnings: [
      ...warnings,
      "Presença de campos NÃO comprova atualização ao vivo, oficialidade ou autorização de republicação.",
      "Não inferir golpes significativos, quedas ou knockdowns sem contrato explícito.",
      "IDs ESPN não são IDs CornerLab; exigir reconciliação inequívoca.",
    ],
    publishable: false,
    live_ready: false,
  };
}

export async function inspectFile(filePath) {
  const bytes = await readFile(filePath);
  if (bytes.byteLength > MAX_BYTES) throw new Error("Amostra acima do limite de 1 MB");
  let payload;
  try { payload = JSON.parse(bytes.toString("utf8")); }
  catch { throw new Error("Amostra não é JSON válido"); }
  return analyzeEspnSample(payload);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 3) {
    console.error("Uso: node scripts/live-source-lab.mjs <amostra-espn.json>");
    process.exitCode = 2;
  } else {
    try { console.log(JSON.stringify(await inspectFile(process.argv[2]), null, 2)); }
    catch (error) { console.error("Falha: " + error.message); process.exitCode = 1; }
  }
}
