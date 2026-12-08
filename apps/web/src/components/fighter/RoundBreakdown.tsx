import { useState } from "react";
import type { FightLine } from "@/data/schema";
import { fmt } from "@/lib/format";
import { SectionHeader } from "@/components/ui/primitives";

/**
 * Raw round evidence from signed historical fighter profiles.
 * No live clock, no invented values and no per-minute extrapolation.
 */
export function RoundBreakdown({ fights }: { fights: FightLine[] }) {
  const eligible = fights.filter((f) => f.outcome !== "upcoming" && (f.rounds?.length ?? 0) > 0);
  const [chosenId, choose] = useState<string>("");
  if (!eligible.length) {
    return (
      <section id="rounds" className="scroll-mt-24">
        <SectionHeader title="Estatísticas por round" description="Dados históricos, não transmissão ao vivo." />
        <p className="text-sm text-muted">Ainda não há estatísticas por round verificadas neste snapshot. As médias de carreira seguem disponíveis.</p>
      </section>
    );
  }
  const sorted = [...eligible].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const selected = sorted.find((f) => f.fight_id === chosenId) ?? sorted[0]!;
  const defs: { key: "sig_strikes" | "takedowns" | "knockdowns" | "submissions"; against: "sig_strikes_against" | "takedowns_against" | "knockdowns_against" | "submissions_against"; label: string }[] = [
    { key: "sig_strikes", against: "sig_strikes_against", label: "Golpes significativos" },
    { key: "takedowns", against: "takedowns_against", label: "Quedas" },
    { key: "knockdowns", against: "knockdowns_against", label: "Knockdowns" },
    { key: "submissions", against: "submissions_against", label: "Tentativas de finalização" },
  ];
  return (
    <section id="rounds" className="scroll-mt-24">
      <SectionHeader
        title="Estatísticas por round"
        description="Histórico de cada luta: realizados pelo atleta / pelo adversário. Dados do snapshot verificado, não ao vivo."
      />
      <label className="mb-5 block max-w-lg">
        <span className="mb-1 block text-xs font-medium text-muted">Confronto</span>
        <select
          className="h-10 w-full rounded-sm border border-line bg-surface px-3 text-sm"
          value={selected.fight_id}
          onChange={(e) => choose(e.target.value)}
          aria-label="Selecionar confronto para visualizar os rounds"
        >
          {sorted.map((f) => (
            <option key={f.fight_id} value={f.fight_id}>
              {f.opponent_name} — {f.date ?? "Sem data"} ({f.rounds?.length ?? 0} rounds)
            </option>
          ))}
        </select>
      </label>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <caption className="sr-only">Estatísticas históricas por round contra {selected.opponent_name}</caption>
          <thead>
            <tr className="border-b border-line text-left text-xs text-faint">
              <th className="py-3 pr-4 font-medium" scope="col">Round</th>
              {defs.map((d) => <th key={d.key} className="py-3 pr-4 font-medium" scope="col">{d.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {[...(selected.rounds ?? [])].sort((a, b) => a.round - b.round).map((round) => (
              <tr key={round.round} className="border-b border-line-soft">
                <th scope="row" className="py-3 pr-4 text-left font-semibold num">R{round.round}</th>
                {defs.map((d) => (
                  <td key={d.key} className="py-3 pr-4 num">
                    {fmt.int(round[d.key])}
                    <span className="text-faint"> / {fmt.int(round[d.against])}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-faint">
        Ausência = —, não zero. Os números representam eventos observados em cada round, não estimativas por minuto.
        A base atual é histórica e não é atualizada golpe a golpe.
      </p>
    </section>
  );
}
