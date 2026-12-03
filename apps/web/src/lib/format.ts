const nf1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pf = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 0 });
const df = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dfLong = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

export const DASH = "—";

export const fmt = {
  pct: (v: number | null | undefined) => (v == null ? DASH : pf.format(v)),
  dec1: (v: number | null | undefined) => (v == null ? DASH : nf1.format(v)),
  dec2: (v: number | null | undefined) => (v == null ? DASH : nf2.format(v)),
  int: (v: number | null | undefined) => (v == null ? DASH : String(v)),
  signed: (v: number | null | undefined) =>
    v == null ? DASH : `${v > 0 ? "+" : v < 0 ? "−" : ""}${nf2.format(Math.abs(v))}`,
  cm: (v: number | null | undefined) => (v == null ? DASH : `${Math.round(v)} cm`),
  kg: (v: number | null | undefined) => (v == null ? DASH : `${nf1.format(v)} kg`),
  date: (iso: string | null | undefined) => (iso ? df.format(new Date(`${iso}T00:00:00Z`)) : DASH),
  dateLong: (iso: string | null | undefined) => (iso ? dfLong.format(new Date(`${iso}T00:00:00Z`)) : DASH),
  record: (r: { wins: number; losses: number; draws: number; no_contests: number }) =>
    `${r.wins}-${r.losses}-${r.draws}${r.no_contests ? ` (${r.no_contests} NC)` : ""}`,
};

export function ageFrom(iso: string | null, today = new Date()): number | null {
  if (!iso) return null;
  const dob = new Date(`${iso}T00:00:00Z`);
  let age = today.getUTCFullYear() - dob.getUTCFullYear();
  const m = today.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

export function daysUntil(iso: string | null, today = new Date()): number | null {
  if (!iso) return null;
  const t = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - t) / 86_400_000);
}

const WEIGHT_CLASS_PT: Record<string, string> = {
  "Women's Strawweight": "Palha feminino",
  "Women's Flyweight": "Mosca feminino",
  "Women's Bantamweight": "Galo feminino",
  "Women's Featherweight": "Pena feminino",
  Strawweight: "Palha",
  Flyweight: "Mosca",
  Bantamweight: "Galo",
  Featherweight: "Pena",
  Lightweight: "Leve",
  Welterweight: "Meio-médio",
  Middleweight: "Médio",
  "Light Heavyweight": "Meio-pesado",
  Heavyweight: "Pesado",
  "Catch Weight": "Peso combinado",
  "Open Weight": "Peso aberto",
};

export const weightClass = (w: string | null | undefined) => (w ? (WEIGHT_CLASS_PT[w] ?? w) : DASH);

const STANCE_PT: Record<string, string> = {
  Orthodox: "Ortodoxa",
  Southpaw: "Canhota",
  Switch: "Alterna",
  "Open Stance": "Aberta",
  Sideways: "Lateral",
};
export const stance = (s: string | null | undefined) => (s ? (STANCE_PT[s] ?? s) : DASH);

export function method(m: string | null | undefined): string {
  if (!m) return DASH;
  const u = m.toUpperCase();
  if (u.startsWith("KO/TKO") || u.startsWith("TKO")) return "Nocaute";
  if (u.startsWith("SUB")) return "Finalização";
  if (u === "U-DEC") return "Decisão unânime";
  if (u === "S-DEC") return "Decisão dividida";
  if (u === "M-DEC") return "Decisão majoritária";
  if (u.startsWith("DQ")) return "Desclassificação";
  if (u.includes("OVERTURNED")) return "Resultado anulado";
  if (u.includes("CNC")) return "Sem resultado";
  return m;
}

export const outcomeLabel = { win: "Vitória", loss: "Derrota", draw: "Empate", nc: "Sem resultado", upcoming: "Agendada" };
export const outcomeShort = { win: "V", loss: "D", draw: "E", nc: "NC", upcoming: "·" };

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
}
