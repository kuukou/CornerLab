/**
 * Contrato de dados do frontend. Espelha pipeline/cornerlab_pipeline/models.py.
 * Todo JSON recebido é validado aqui antes de chegar a qualquer componente.
 */
import { z } from "zod";

const id = z.string().regex(/^[0-9a-f]{16}$/);
const frac = z.number().min(0).max(1).nullable();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const outcome = z.enum(["win", "loss", "draw", "nc"]);

export const ProvenanceSchema = z.object({
  source_id: z.enum(["ufcstats", "ufcstats_mirror", "wikipedia", "fixture"]),
  source_url: z.string().nullable(),
  collected_at: z.string(),
  content_sha256: z.string().nullable(),
});

export const RecordSchema = z.object({
  wins: z.number().int().min(0),
  losses: z.number().int().min(0),
  draws: z.number().int().min(0),
  no_contests: z.number().int().min(0),
});

export const CareerSchema = z.object({
  sig_strikes_landed_per_min: z.number().nullable(),
  sig_strike_accuracy: frac,
  sig_strikes_absorbed_per_min: z.number().nullable(),
  sig_strike_defense: frac,
  takedowns_per_15: z.number().nullable(),
  takedown_accuracy: frac,
  takedown_defense: frac,
  submissions_per_15: z.number().nullable(),
});

const count = z.number().int().min(0).nullable();

export const RoundLineSchema = z.object({
  round: z.number().int().min(1).max(5),
  sig_strikes: count,
  sig_strikes_against: count,
  sig_attempted: count,
  sig_attempted_against: count,
  takedowns: count,
  takedowns_against: count,
  takedowns_attempted: count,
  takedowns_attempted_against: count,
  knockdowns: count,
  knockdowns_against: count,
  submissions: count,
  submissions_against: count,
  control_seconds: count,
  control_seconds_against: count,
}).superRefine((v, ctx) => {
  for (const [landed, attempted] of [
    [v.sig_strikes, v.sig_attempted], [v.sig_strikes_against, v.sig_attempted_against],
    [v.takedowns, v.takedowns_attempted], [v.takedowns_against, v.takedowns_attempted_against],
  ]) {
    if (landed != null && attempted != null && landed > attempted) {
      ctx.addIssue({ code: "custom", message: "Conectados acima das tentativas" });
    }
  }
});

export const FightLineSchema = z.object({
  fight_id: id,
  event_id: id.nullable(),
  event_name: z.string(),
  date: isoDate,
  opponent_id: id.nullable(),
  opponent_name: z.string(),
  outcome: z.enum(["win", "loss", "draw", "nc", "upcoming"]),
  method: z.string().nullable(),
  method_detail: z.string().nullable(),
  round: z.number().int().min(1).max(5).nullable(),
  time: z.string().nullable(),
  knockdowns: count,
  knockdowns_against: count,
  sig_strikes: count,
  sig_strikes_against: count,
  takedowns: count,
  takedowns_against: count,
  sub_attempts: count,
  sub_attempts_against: count,
  rounds: z.array(RoundLineSchema).max(5).optional().default([]).refine(
    (items) => new Set(items.map((r) => r.round)).size === items.length,
    "round duplicado",
  ),
});

export const DerivedSchema = z.object({
  ufc_fights: z.number().int(),
  ufc_wins: z.number().int(),
  ufc_losses: z.number().int(),
  finish_rate: frac,
  finished_rate: frac,
  striking_differential: z.number().nullable(),
  recent_form: z.array(outcome),
  avg_final_round: z.number().nullable(),
});

export const FighterSummarySchema = z.object({
  id,
  name: z.string(),
  nickname: z.string().nullable(),
  record: RecordSchema,
  record_scope: z.enum(["professional", "ufc"]).default("professional"),
  last_fight_date: isoDate.optional().default(null),
  weight_class: z.string().nullable(),
  height_cm: z.number().nullable(),
  reach_cm: z.number().nullable(),
  stance: z.string().nullable(),
  date_of_birth: isoDate,
});

export const FighterProfileSchema = FighterSummarySchema.extend({
  weight_kg: z.number().nullable(),
  career: CareerSchema,
  fights: z.array(FightLineSchema),
  derived: DerivedSchema,
  provenance: ProvenanceSchema,
});

const BoutResultSchema = z.object({
  winner_id: id.nullable(),
  outcome: z.enum(["win", "draw", "nc"]),
  method: z.string().nullable(),
  method_detail: z.string().nullable(),
  round: z.number().int().nullable(),
  time: z.string().nullable(),
});

export const BoutSchema = z.object({
  id,
  order: z.number().int(),
  weight_class: z.string().nullable(),
  title_fight: z.boolean(),
  a_id: id.nullable(),
  a_name: z.string(),
  b_id: id.nullable(),
  b_name: z.string(),
  result: BoutResultSchema.nullable(),
  segment: z.string().nullable().optional().default(null),
  note: z.string().nullable().optional().default(null),
  sources: z.array(z.object({ label: z.string(), url: z.string().regex(/^https:\/\//) })).optional().default([]),
});

export const EventSchema = z.object({
  id,
  name: z.string(),
  date: isoDate,
  location: z.string().nullable(),
  status: z.enum(["upcoming", "completed"]),
  bouts: z.array(BoutSchema),
  provenance: ProvenanceSchema,
});

export const EventSummarySchema = z.object({
  id,
  name: z.string(),
  date: isoDate,
  location: z.string().nullable(),
  status: z.enum(["upcoming", "completed"]),
  bout_count: z.number().int().min(0),
  main: z
    .object({
      a_id: id.nullable(),
      a_name: z.string(),
      b_id: id.nullable(),
      b_name: z.string(),
      weight_class: z.string().nullable(),
      title_fight: z.boolean(),
      result: BoutResultSchema.nullable(),
    })
    .nullable(),
});

export const ManifestSchema = z.object({
  schema_version: z.string(),
  generated_at: z.string(),
  is_fixture: z.boolean(),
  sources: z.array(z.object({ id: z.string(), name: z.string(), url: z.string(), usage_notes: z.string() })),
  counts: z.record(z.string(), z.number()),
  files: z.record(z.string(), z.string()),
  quarantined: z.array(z.string()),
  source_revision: z.string().nullable().optional(),
});

export type Provenance = z.infer<typeof ProvenanceSchema>;
export type Career = z.infer<typeof CareerSchema>;
export type FightLine = z.infer<typeof FightLineSchema>;
export type RoundLine = z.infer<typeof RoundLineSchema>;
export type FighterSummary = z.infer<typeof FighterSummarySchema>;
export type FighterProfile = z.infer<typeof FighterProfileSchema>;
export type Bout = z.infer<typeof BoutSchema>;
export type FightEvent = z.infer<typeof EventSchema>;
export type EventSummary = z.infer<typeof EventSummarySchema>;
export type Manifest = z.infer<typeof ManifestSchema>;
export type Outcome = z.infer<typeof outcome>;
