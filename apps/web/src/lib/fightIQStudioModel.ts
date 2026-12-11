import type { FighterProfile } from "@/data/schema";
import { metricByKey, edge } from "@/lib/metrics";

export type TechnicalDomain = "striking" | "defense" | "takedowns" | "submissions";
export type TechnicalRow = {
  key: string;
  label: string;
  explanation: string;
  aValue: string;
  bValue: string;
  leader: "a" | "b" | null;
  available: boolean;
};

export const TECHNICAL_DOMAINS: ReadonlyArray<{
  id: TechnicalDomain;
  name: string;
  subtitle: string;
  note: string;
  keys: readonly string[];
}> = [
  {
    id: "striking", name: "Trocação", subtitle: "Volume e precisão",
    note: "Indicadores gerais de golpes significativos. Não há medição de ataques por região do corpo.",
    keys: ["slpm", "acc", "diff"],
  },
  {
    id: "defense", name: "Defesa", subtitle: "Guarda e esquiva",
    note: "Médias de golpes absorvidos, defesa de golpes e defesa de quedas; não identificam vulnerabilidades anatômicas.",
    keys: ["sapm", "sdef", "tddef"],
  },
  {
    id: "takedowns", name: "Quedas", subtitle: "Entradas e controle inicial",
    note: "Volume e precisão de quedas no UFC. Não medem domínio posicional ou controle por área do corpo.",
    keys: ["td", "tdacc", "tddef"],
  },
  {
    id: "submissions", name: "Finalizações", subtitle: "Iniciativa de grappling",
    note: "Tentativas de finalização por 15 minutos. Não há classificação confiável por golpe ou membro.",
    keys: ["sub", "td", "tddef"],
  },
];

/** Strictly descriptive comparison; no anatomical hit map or win chance. */
export function technicalReading(a: FighterProfile, b: FighterProfile, domain: TechnicalDomain) {
  const definition = TECHNICAL_DOMAINS.find((x) => x.id === domain) ?? TECHNICAL_DOMAINS[0]!;
  const sample = Math.min(a.derived.ufc_fights, b.derived.ufc_fights);
  const comparableSample = sample >= 5;
  const rows: TechnicalRow[] = definition.keys.map((key) => {
    const metric = metricByKey[key]!;
    const av = metric.get(a), bv = metric.get(b);
    const available = av != null && bv != null && Number.isFinite(av) && Number.isFinite(bv);
    return {
      key, label: metric.short ?? metric.label, explanation: metric.description,
      aValue: available ? metric.format(av) : "—",
      bValue: available ? metric.format(bv) : "—",
      leader: comparableSample && available ? edge(metric, av, bv) : null,
      available,
    };
  });
  const compared = rows.filter((r) => r.available);
  const aLead = rows.filter((r) => r.leader === "a").length;
  const bLead = rows.filter((r) => r.leader === "b").length;
  const leading = !comparableSample || compared.length === 0 ? null : aLead === bLead ? null : aLead > bLead ? "a" : "b";
  const reading = sample < 5
    ? "Amostra pequena: destaque de vantagens desativado."
    : !compared.length
      ? "Sem dados suficientes para comparar esta área."
      : aLead === bLead
        ? "Indicadores disponíveis equilibrados ou divididos."
        : "Diferenças observadas nas médias desta área.";
  return {
    domain: definition,
    rows,
    compared: compared.length,
    leading,
    aLead,
    bLead,
    reading,
    sample,
    comparableSample,
  };
}


export type VisualStrength = "neutral" | "soft" | "strong";

/**
 * The silhouettes encode a COUNT of favorable historical averages, not a
 * win probability, measured body-part outcome, or severity of difference.
 * With only one comparable domain metric, or a small career sample, we
 * intentionally leave the overall visual neutral.
 */
export function technicalVisualSignal(
  reading: ReturnType<typeof technicalReading>,
  metricKey: string | null = null,
): {
  a: VisualStrength;
  b: VisualStrength;
  aFavorable: number;
  bFavorable: number;
  scope: "domain" | "metric";
  message: string;
} {
  const neutral = (message: string, scope: "domain" | "metric" = "domain") => ({
    a: "neutral" as const,
    b: "neutral" as const,
    aFavorable: 0,
    bFavorable: 0,
    scope,
    message,
  });
  if (!reading.comparableSample) {
    return neutral("Amostra limitada: a comparação visual fica neutra.", metricKey ? "metric" : "domain");
  }
  if (metricKey) {
    const row = reading.rows.find((r) => r.key === metricKey);
    if (!row || !row.available) return neutral("Métrica não disponível para os dois atletas.", "metric");
    if (!row.leader) return neutral("Médias equivalentes nesta métrica.", "metric");
    return {
      a: row.leader === "a" ? "strong" : "soft",
      b: row.leader === "b" ? "strong" : "soft",
      aFavorable: row.leader === "a" ? 1 : 0,
      bFavorable: row.leader === "b" ? 1 : 0,
      scope: "metric",
      message: "Destaque da métrica selecionada, não da área inteira.",
    };
  }
  if (reading.compared < 2) {
    return neutral("Poucas métricas comparáveis para uma leitura visual da área.");
  }
  const { aLead, bLead } = reading;
  if (!aLead && !bLead) return neutral("Sem diferença observada nas médias comparáveis.");
  if (aLead === bLead) return {
    a: "soft", b: "soft", aFavorable: aLead, bFavorable: bLead,
    scope: "domain", message: "Indicadores divididos; nenhum lado lidera o conjunto.",
  };
  return {
    a: aLead > bLead ? "strong" : aLead ? "soft" : "neutral",
    b: bLead > aLead ? "strong" : bLead ? "soft" : "neutral",
    aFavorable: aLead,
    bFavorable: bLead,
    scope: "domain",
    message: "O destaque acompanha a contagem de médias favoráveis, não a intensidade de uma vantagem real.",
  };
}
