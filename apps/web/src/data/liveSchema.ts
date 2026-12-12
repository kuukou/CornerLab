import { z } from "zod";

/**
 * Separate, unsigned realtime observations. This contract must never mutate
 * the historical, SHA-256 verified event snapshot.
 */
const id = z.string().regex(/^[0-9a-f]{16}$/);
const stamp = z.string().datetime({ offset: true });
const count = z.number().int().min(0).max(9999).nullable();

export const LiveAvailabilitySchema = z.discriminatedUnion("mode", [
  z.object({
    schema_version: z.literal(1),
    mode: z.literal("disabled"),
    provider: z.null(),
    updated_at: z.null(),
  }).strict(),
  z.object({
    schema_version: z.literal(1),
    mode: z.literal("active"),
    provider: z.string().min(2).max(80),
    updated_at: stamp,
  }).strict(),
]);

const CornerSchema = z.object({
  fighter_id: id,
  significant_strikes: count,
  takedowns: count,
  knockdowns: count,
  submission_attempts: count,
}).strict();

export const LiveBoutSchema = z.object({
  bout_id: id,
  a: CornerSchema,
  b: CornerSchema,
  status: z.enum(["scheduled", "in_progress", "round", "break", "final"]),
  round: z.number().int().min(1).max(5).nullable(),
  clock: z.string().regex(/^[0-5]?:[0-5][0-9]$/).nullable(),
  result: z.enum(["unofficial", "confirmed"]).nullable(),
}).strict().superRefine((v, ctx) => {
  if (v.a.fighter_id === v.b.fighter_id) {
    ctx.addIssue({ code: "custom", message: "Corners duplicados" });
  }
  if (v.status === "in_progress" && (v.round !== null || v.clock !== null)) {
    ctx.addIssue({ code: "custom", message: "Em andamento sem round confirmado não admite round ou relógio" });
  }
  if (v.status === "round" && v.round === null) {
    ctx.addIssue({ code: "custom", message: "Round ativo requer número do round" });
  }
  if (v.status !== "round" && v.clock !== null) {
    ctx.addIssue({ code: "custom", message: "Relógio só pode aparecer durante round ativo" });
  }
});

export const LiveEventSchema = z.object({
  schema_version: z.literal(1),
  event_id: id,
  provider: z.string().min(2).max(80),
  sequence: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  observed_at: stamp,
  received_at: stamp,
  official: z.boolean(),
  bouts: z.array(LiveBoutSchema).max(40),
}).strict().superRefine((v, ctx) => {
  if (new Set(v.bouts.map((b) => b.bout_id)).size !== v.bouts.length) {
    ctx.addIssue({ code: "custom", message: "Bouts duplicados" });
  }
});

export type LiveAvailability = z.infer<typeof LiveAvailabilitySchema>;
export type LiveEvent = z.infer<typeof LiveEventSchema>;
export type LiveBout = z.infer<typeof LiveBoutSchema>;
