import { useState } from "react";
import { Link } from "react-router";
import type { FighterSummary } from "@/data/schema";
import { Icon } from "@/components/ui/Icon";

/** Local-only exploration; never writes or sends a favorite to a third party. */
export function FavoriteMatchupBuilder({ fighters }: { fighters: FighterSummary[] }) {
  const [first, setFirst] = useState(fighters[0]?.id ?? "");
  const [second, setSecond] = useState(fighters[1]?.id ?? "");
  if (fighters.length < 2) return null;
  const valid = first !== second && fighters.some((f) => f.id === first) && fighters.some((f) => f.id === second);
  return (
    <section className="corner-surface mt-6 rounded-2xl border border-line p-5 sm:p-6" aria-labelledby="favorite-matchup-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="corner-eyebrow text-accent">Fight IQ pessoal</p>
          <h3 id="favorite-matchup-title" className="corner-title mt-2 text-xl font-extrabold">Compare seus favoritos</h3>
          <p className="mt-2 max-w-xl text-sm text-muted">
            Monte uma análise com dois atletas acompanhados, sem precisar procurá-los novamente.
          </p>
        </div>
        <span className="rounded-full border border-line px-3 py-1 text-xs text-muted num">
          {fighters.length} disponíveis
        </span>
      </div>
      <div className="mt-5 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <label className="min-w-0 text-xs font-semibold text-muted">
          Lutador A
          <select value={first} onChange={(event) => setFirst(event.target.value)}
            className="mt-2 min-h-12 w-full min-w-0 rounded-xl border border-line bg-bg px-3 text-sm font-semibold text-text focus:border-accent">
            {fighters.filter((f) => f.id !== second || f.id === first).map((f) =>
              <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-xs font-semibold text-muted">
          Lutador B
          <select value={second} onChange={(event) => setSecond(event.target.value)}
            className="mt-2 min-h-12 w-full min-w-0 rounded-xl border border-line bg-bg px-3 text-sm font-semibold text-text focus:border-accent">
            {fighters.filter((f) => f.id !== first || f.id === second).map((f) =>
              <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        {valid && (
          <Link to={"/comparar?a=" + first + "&b=" + second}
            className="corner-action press inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-extrabold text-on-accent hover:bg-accent-strong">
            Abrir Fight IQ <Icon name="chevronRight" size={18} />
          </Link>
        )}
      </div>
      <p className="mt-3 text-xs text-faint">
        Comparação histórica dos seus favoritos, não um confronto oficialmente anunciado. Dados e notas de amostra aparecem na análise.
      </p>
    </section>
  );
}
