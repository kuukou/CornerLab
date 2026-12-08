import { z } from "zod";

export const LAB_KEYS = [
  "slpm", "acc", "sapm", "sdef", "diff",
  "td", "tdacc", "tddef", "sub", "finish",
] as const;

const ratio = z.number().finite().min(0).max(1).nullable();
const nonnegative = z.number().finite().min(0).nullable();
const positiveOrNegative = z.number().finite().nullable();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();

export const LabRowSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{16}$/),
  name: z.string().min(1).max(150),
  nickname: z.string().nullable(),
  weight_class: z.string().nullable(),
  last_fight_date: day,
  ufc_fights: z.number().int().min(0).max(1000),
  ufc_wins: z.number().int().min(0).max(1000),
  metrics: z.object({
    slpm: nonnegative, acc: ratio, sapm: nonnegative, sdef: ratio,
    diff: positiveOrNegative, td: nonnegative, tdacc: ratio,
    tddef: ratio, sub: nonnegative, finish: ratio,
  }),
});

export const LabIndexSchema = z.object({
  schema_version: z.literal(1),
  source_generated_at: z.string().datetime({ offset: true }),
  source_index_sha256: z.string().regex(/^[0-9a-f]{64}$/),
  is_fixture: z.boolean(),
  total_fighters: z.number().int().min(1).max(10000),
  rows: z.array(LabRowSchema).max(10000),
}).refine((x) => x.rows.length === x.total_fighters, "Índice Data Lab incompleto");

export type LabRow = z.infer<typeof LabRowSchema>;
export type LabIndex = z.infer<typeof LabIndexSchema>;
export type LabMetricKey = (typeof LAB_KEYS)[number];
