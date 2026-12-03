import type { ReactNode } from "react";
import { api } from "@/data/api";
import type { FightEvent, FighterProfile } from "@/data/schema";
import { useData } from "@/data/useData";
import { fmt } from "@/lib/format";
import { FighterLink } from "@/components/fighter/FighterLink";
import { KindTag, Skeleton } from "@/components/ui/primitives";

interface Insight {
  key: string;
  value: string;
  body: ReactNode;
  note: string;
}

/** Fatos descritivos do card, calculados a partir dos perfis publicados. Nada aqui é previsão. */
export function buildInsights(event: FightEvent, byId: Map<string, FighterProfile>): Insight[] {
  const out: Insight[] = [];

  let reach: { diff: number; a: FighterProfile; b: FighterProfile } | null = null;
  for (const bout of event.bouts) {
    const a = bout.a_id ? byId.get(bout.a_id) : undefined;
    const b = bout.b_id ? byId.get(bout.b_id) : undefined;
    if (!a?.reach_cm || !b?.reach_cm) continue;
    const diff = Math.abs(a.reach_cm - b.reach_cm);
    if (!reach || diff > reach.diff) reach = a.reach_cm >= b.reach_cm ? { diff, a, b } : { diff, a: b, b: a };
  }
  if (reach && reach.diff >= 1) {
    out.push({
      key: "reach",
      value: `${Math.round(reach.diff)} cm`,
      body: (
        <>
          Maior vantagem de envergadura do card: <FighterLink id={reach.a.id}>{reach.a.name}</FighterLink> sobre{" "}
          <FighterLink id={reach.b.id}>{reach.b.name}</FighterLink>.
        </>
      ),
      note: "Medidas oficiais da fonte",
    });
  }

  const fighters = [...byId.values()];
  const withSample = fighters.filter((f) => f.derived.ufc_fights >= 3);

  const bestDiff = withSample
    .filter((f) => f.derived.striking_differential != null)
    .sort((x, y) => (y.derived.striking_differential ?? 0) - (x.derived.striking_differential ?? 0))[0];
  if (bestDiff) {
    out.push({
      key: "diff",
      value: fmt.signed(bestDiff.derived.striking_differential),
      body: (
        <>
          Maior diferencial de striking entre os lutadores do card:{" "}
          <FighterLink id={bestDiff.id}>{bestDiff.name}</FighterLink>.
        </>
      ),
      note: `Golpes por minuto, carreira no UFC, ${bestDiff.derived.ufc_fights} lutas`,
    });
  }

  const bestTd = withSample
    .filter((f) => f.career.takedowns_per_15 != null)
    .sort((x, y) => (y.career.takedowns_per_15 ?? 0) - (x.career.takedowns_per_15 ?? 0))[0];
  if (bestTd) {
    out.push({
      key: "td",
      value: fmt.dec2(bestTd.career.takedowns_per_15),
      body: (
        <>
          Maior média de quedas a cada 15 minutos: <FighterLink id={bestTd.id}>{bestTd.name}</FighterLink>.
        </>
      ),
      note: `Carreira no UFC, ${bestTd.derived.ufc_fights} lutas`,
    });
  }

  const unknown = event.bouts.flatMap((b) => [
    ...(b.a_id ? [] : [b.a_name]),
    ...(b.b_id ? [] : [b.b_name]),
  ]);
  if (unknown.length) {
    out.push({
      key: "unknown",
      value: String(unknown.length),
      body: <>Sem histórico no UFC na base: {unknown.join(", ")}.</>,
      note: "Estreantes ou nomes ainda não identificados; sem estatística para comparar",
    });
  }

  const debuts = fighters.filter((f) => f.derived.ufc_fights === 0);
  if (debuts.length) {
    out.push({
      key: "debut",
      value: String(debuts.length),
      body: <>{debuts.length === 1 ? "Estreante no UFC neste card" : "Estreantes no UFC neste card"}: {debuts.map((d) => d.name).join(", ")}.</>,
      note: "Sem histórico no UFC, as médias não são comparáveis",
    });
  }
  return out;
}

export function CardInsights({ event }: { event: FightEvent }) {
  const ids = [...new Set(event.bouts.flatMap((b) => [b.a_id, b.b_id]).filter((x): x is string => !!x))];
  const profiles = useData(
    () =>
      Promise.allSettled(ids.map((id) => api.fighter(id))).then(
        (rs) => new Map(rs.flatMap((r) => (r.status === "fulfilled" ? [[r.value.id, r.value] as const] : []))),
      ),
    `insights-${event.id}`,
  );

  return (
    <section aria-labelledby="destaques" className="lg:sticky lg:top-24">
      <h2 id="destaques" className="text-xl font-semibold tracking-tight wdth-semi">
        Destaques do card
      </h2>
      <p className="mt-1 text-sm text-muted">Fatos descritivos calculados a partir dos dados publicados.</p>
      <div className="mt-6 border-t border-line">
        {profiles.status === "loading" &&
          Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="mt-5 h-20" />)}
        {profiles.status === "ready" &&
          buildInsights(event, profiles.data).map((ins) => (
            <article key={ins.key} className="border-b border-line-soft py-5">
              <p className="text-3xl font-bold leading-none num wdth-condensed">{ins.value}</p>
              <p className="mt-2 text-sm leading-relaxed">{ins.body}</p>
              <p className="mt-2 flex items-center gap-2 text-xs text-faint">
                <KindTag kind="derived" />
                {ins.note}
              </p>
            </article>
          ))}
      </div>
    </section>
  );
}
