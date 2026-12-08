import { api, DataInvalidError, DataUnavailableError } from "./api";
import { LabIndexSchema, type LabIndex } from "./labSchema";

/**
 * One static request for the whole Data Lab; never fetch thousands of profiles
 * in the browser. Cross-checks the derived catalog with the signed manifest.
 * Failed requests are not cached, allowing a later retry.
 */
let cached: Promise<LabIndex> | undefined;

export function loadLab(): Promise<LabIndex> {
  if (cached) return cached;
  cached = (async () => {
    const res = await fetch(`${import.meta.env.BASE_URL}lab/index.json`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("json")) {
      throw new DataUnavailableError("lab/index.json", res.status);
    }
    const parsed = LabIndexSchema.safeParse(await res.json());
    if (!parsed.success) throw new DataInvalidError("Data Lab fora do contrato esperado");
    const doc = parsed.data;
    const manifest = await api.manifest();
    if (doc.source_generated_at !== manifest.generated_at ||
        doc.source_index_sha256 !== manifest.files["fighters/index.json"] ||
        doc.total_fighters !== manifest.counts.fighters ||
        doc.is_fixture !== manifest.is_fixture) {
      throw new DataInvalidError("Data Lab não corresponde ao snapshot verificado");
    }
    if (new Set(doc.rows.map((r) => r.id)).size !== doc.rows.length) {
      throw new DataInvalidError("Data Lab com IDs repetidos");
    }
    return doc;
  })();
  cached.catch(() => { cached = undefined; });
  return cached;
}
