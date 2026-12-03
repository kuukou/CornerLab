import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { EventSchema, EventSummarySchema, FighterSummarySchema, ManifestSchema } from "./schema";

const dir = resolve(import.meta.dirname, "../../../../data/fixtures");
const read = (p: string) => JSON.parse(readFileSync(resolve(dir, p), "utf-8"));

describe("contrato de dados", () => {
  it("aceita o snapshot gerado pelo pipeline", () => {
    expect(ManifestSchema.parse(read("manifest.json")).is_fixture).toBe(true);
    const index = z.array(EventSummarySchema).parse(read("events.json"));
    expect(index.length).toBeGreaterThan(0);
    expect(EventSchema.parse(read(`events/${index[0]!.id}.json`)).bouts.length).toBeGreaterThan(0);
    expect(z.array(FighterSummarySchema).parse(read("fighters/index.json")).length).toBeGreaterThan(0);
  });
  it("rejeita identificadores fora do padrão", () => {
    const bad = { ...read("fighters/index.json")[0], id: "../../etc" };
    expect(FighterSummarySchema.safeParse(bad).success).toBe(false);
  });
});
