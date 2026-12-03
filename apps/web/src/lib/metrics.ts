/**
 * Catálogo de métricas exibidas. Uma única fonte para rótulos, explicações e formatação,
 * para que a mesma métrica se comporte igual em todas as telas.
 */
import type { FighterProfile } from "@/data/schema";
import { fmt } from "./format";

export type MetricKind = "objective" | "derived";

export interface MetricDef {
  key: string;
  label: string;
  short?: string;
  description: string;
  kind: MetricKind;
  /** true: maior é melhor; false: menor é melhor; null: neutro (não indica vantagem). */
  higherIsBetter: boolean | null;
  format: (v: number | null) => string;
  get: (f: FighterProfile) => number | null;
  /** Escala para barras: valor máximo esperado. */
  scaleMax?: number;
}

export const METRICS: MetricDef[] = [
  {
    key: "slpm",
    label: "Golpes significativos conectados por minuto",
    short: "Golpes conectados / min",
    description:
      "Média de golpes significativos acertados por minuto de luta no UFC, conforme o UFCStats. Volume alto não significa, sozinho, striking superior: depende de adversários e precisão.",
    kind: "objective",
    higherIsBetter: true,
    format: fmt.dec2,
    get: (f) => f.career.sig_strikes_landed_per_min,
    scaleMax: 8,
  },
  {
    key: "acc",
    label: "Precisão de golpes significativos",
    short: "Precisão no striking",
    description: "Percentual dos golpes significativos tentados que conectaram.",
    kind: "objective",
    higherIsBetter: true,
    format: fmt.pct,
    get: (f) => f.career.sig_strike_accuracy,
    scaleMax: 1,
  },
  {
    key: "sapm",
    label: "Golpes significativos absorvidos por minuto",
    short: "Golpes absorvidos / min",
    description: "Média de golpes significativos recebidos por minuto. Aqui, menor é melhor.",
    kind: "objective",
    higherIsBetter: false,
    format: fmt.dec2,
    get: (f) => f.career.sig_strikes_absorbed_per_min,
    scaleMax: 8,
  },
  {
    key: "sdef",
    label: "Defesa de golpes significativos",
    short: "Defesa no striking",
    description: "Percentual dos golpes significativos do adversário que não conectaram.",
    kind: "objective",
    higherIsBetter: true,
    format: fmt.pct,
    get: (f) => f.career.sig_strike_defense,
    scaleMax: 1,
  },
  {
    key: "diff",
    label: "Diferencial de striking",
    short: "Diferencial de striking",
    description:
      "Golpes conectados por minuto menos golpes absorvidos por minuto. Calculado pelo CornerLab a partir das médias de carreira; não ajustado por nível de oposição.",
    kind: "derived",
    higherIsBetter: true,
    format: fmt.signed,
    get: (f) => f.derived.striking_differential,
    scaleMax: 4,
  },
  {
    key: "td",
    label: "Quedas por 15 minutos",
    short: "Quedas / 15 min",
    description: "Média de quedas conectadas a cada 15 minutos de luta.",
    kind: "objective",
    higherIsBetter: true,
    format: fmt.dec2,
    get: (f) => f.career.takedowns_per_15,
    scaleMax: 6,
  },
  {
    key: "tdacc",
    label: "Precisão de quedas",
    short: "Precisão de quedas",
    description: "Percentual das tentativas de queda que foram bem-sucedidas.",
    kind: "objective",
    higherIsBetter: true,
    format: fmt.pct,
    get: (f) => f.career.takedown_accuracy,
    scaleMax: 1,
  },
  {
    key: "tddef",
    label: "Defesa de quedas",
    short: "Defesa de quedas",
    description: "Percentual das tentativas de queda do adversário que foram defendidas.",
    kind: "objective",
    higherIsBetter: true,
    format: fmt.pct,
    get: (f) => f.career.takedown_defense,
    scaleMax: 1,
  },
  {
    key: "sub",
    label: "Tentativas de finalização por 15 minutos",
    short: "Finalizações tentadas / 15 min",
    description: "Média de tentativas de finalização a cada 15 minutos de luta.",
    kind: "objective",
    higherIsBetter: true,
    format: fmt.dec2,
    get: (f) => f.career.submissions_per_15,
    scaleMax: 3,
  },
  {
    key: "finish",
    label: "Taxa de vitórias por finalização ou nocaute",
    short: "Vitórias antes da decisão",
    description:
      "Entre as vitórias no UFC registradas na fonte, a fração encerrada por nocaute ou finalização. Calculado pelo CornerLab.",
    kind: "derived",
    higherIsBetter: true,
    format: fmt.pct,
    get: (f) => f.derived.finish_rate,
    scaleMax: 1,
  },
];

export const metricByKey = Object.fromEntries(METRICS.map((m) => [m.key, m])) as Record<string, MetricDef>;

/** Quem leva vantagem nesta métrica? Neutro quando há empate ou dado ausente. */
export function edge(def: MetricDef, a: number | null, b: number | null): "a" | "b" | null {
  if (a == null || b == null || def.higherIsBetter == null || a === b) return null;
  const aBetter = def.higherIsBetter ? a > b : a < b;
  return aBetter ? "a" : "b";
}
