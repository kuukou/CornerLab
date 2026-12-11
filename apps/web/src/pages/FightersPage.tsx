import { useDeferredValue, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "@/data/api";
import type { FighterSummary } from "@/data/schema";
import { useData } from "@/data/useData";
import { ageFrom, fmt, stance, weightClass } from "@/lib/format";
import { ChipGroup, EmptyState, PageSkeleton, Segmented } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { createFighterSearchIndex, searchFighterIndex } from "@/lib/fighterSearch";
import { WatchButton } from "@/components/fighter/WatchButton";
import { NoData } from "./HomePage";

type SortKey = "recent" | "name" | "wins" | "reach" | "height";
const SORTS: { key: SortKey; label: string }[] = [
  { key: "recent", label: "Atividade" },
  { key: "name", label: "Nome" },
  { key: "wins", label: "Vitórias" },
  { key: "height", label: "Altura" },
  { key: "reach", label: "Envergadura" },
];

export function FightersPage() {
  const state = useData(api.fighters, "fighters");
  const [params, setParams] = useSearchParams();
  const q = (params.get("q") ?? "").slice(0, 60);
  const wc = params.get("categoria") ?? "";
  const sort = (SORTS.find((s) => s.key === params.get("ordem"))?.key ?? "recent") as SortKey;
  const dq = useDeferredValue(q);
  const [limit, setLimit] = useState({ key: "", n: 60 });
  const viewKey = `${dq}|${wc}|${sort}`;
  const shown = limit.key === viewKey ? limit.n : 60;

  const update = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const fighters = state.status === "ready" ? state.data : null;
  const searchIndex = useMemo(() => createFighterSearchIndex(fighters ?? []), [fighters]);
  const list = useMemo(() => {
    const filtered = searchFighterIndex(searchIndex, dq)
      .filter((f) => !wc || f.weight_class === wc);
    if (sort === "name") return filtered;
    if (sort === "recent")
      return [...filtered].sort((x, y) => (y.last_fight_date ?? "").localeCompare(x.last_fight_date ?? ""));
    const val = (f: FighterSummary): number | null =>
      sort === "wins" ? f.record.wins : sort === "reach" ? f.reach_cm : f.height_cm;
    return [...filtered].sort((x, y) => (val(y) ?? -Infinity) - (val(x) ?? -Infinity));
  }, [searchIndex, dq, wc, sort]);

  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error") return <NoData />;

  const ORDER = [
    "Strawweight", "Flyweight", "Bantamweight", "Featherweight", "Lightweight", "Welterweight", "Middleweight",
    "Light Heavyweight", "Heavyweight", "Women's Strawweight", "Women's Flyweight", "Women's Bantamweight",
    "Women's Featherweight", "Catch Weight", "Open Weight",
  ];
  const rank = (c: string) => (ORDER.indexOf(c) === -1 ? 99 : ORDER.indexOf(c));
  const classes = [...new Set(state.data.map((f) => f.weight_class).filter((x): x is string => !!x))].sort(
    (a, b) => rank(a) - rank(b),
  );

  return (
    <div className="container-page pt-10 sm:pt-12">
      <header className="corner-screen-intro"><p className="corner-eyebrow mb-2 text-accent">CornerLab / Atletas</p><h1 className="corner-title text-[clamp(2.4rem,5vw,4.1rem)] font-black leading-tight">Lutadores</h1>
      <p className="mt-2 text-muted measure">
        {state.data.length.toLocaleString("pt-BR")} atletas com lutas no UFC registradas na base. Por padrão, os
        mais ativos recentemente aparecem primeiro.
      </p></header>

      <div className="relative z-20 -mx-5 mt-8 border-b border-line-soft bg-bg/95 px-5 pb-3 pt-3 lg:sticky lg:top-16 lg:backdrop-blur-xl md:-mx-8 md:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-h-12 w-full min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 transition-colors focus-within:border-accent sm:min-w-[16rem] sm:max-w-sm">
            <Icon name="search" size={16} className="text-faint" />
            <span className="sr-only">Buscar por nome</span>
            <input
              type="search"
              value={q}
              maxLength={60}
              onChange={(e) => update("q", e.target.value)}
              placeholder="Buscar por nome ou apelido"
              className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-faint"
            />
          </label>
          <div className="ml-auto max-w-full overflow-x-auto overscroll-x-contain">
            <Segmented
              label="Ordenar por"
              value={sort}
              onChange={(v) => update("ordem", v === "recent" ? "" : v)}
              options={SORTS.map((s) => ({ value: s.key, label: s.label }))}
            />
          </div>
        </div>
        <div className="mt-3">
          <ChipGroup
            label="Categoria"
            value={wc}
            onChange={(v) => update("categoria", v)}
            options={[
              { value: "", label: "Todas", count: state.data.length },
              ...classes.map((c) => ({
                value: c,
                label: weightClass(c),
                count: state.data.filter((f) => f.weight_class === c).length,
              })),
            ]}
          />
        </div>
      </div>

      {list.length === 0 ? (
        <div className="mt-10">
          <EmptyState icon="search" title="Nenhum lutador corresponde à busca">
            <p>Confira a grafia ou remova os filtros ativos.</p>
            <button type="button" onClick={() => setParams(new URLSearchParams(), { replace: true })}
              className="press mt-4 min-h-11 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-text hover:border-accent/40 hover:bg-hover">
              Limpar busca e filtros
            </button>
          </EmptyState>
        </div>
      ) : (
        <>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted" role="status">{list.length.toLocaleString("pt-BR")} atletas encontrados</p>
          {(q || wc || sort !== "recent") && (
            <button type="button" onClick={() => setParams(new URLSearchParams(), { replace: true })}
              className="press min-h-10 rounded-lg border border-line px-3 text-xs font-semibold text-muted hover:border-accent/40 hover:text-text">
              Limpar filtros
            </button>
          )}
        </div>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:hidden" aria-label="Lutadores encontrados">
          {list.slice(0, shown).map((f) => (
            <li key={f.id} className="corner-enter corner-interactive-surface corner-surface min-w-0 rounded-2xl border border-line p-4">
              <div className="flex items-start gap-3">
                <FighterPhoto id={f.id} name={f.name} />
                <div className="min-w-0 flex-1">
                  <Link to={`/lutadores/${f.id}`} className="corner-link-arrow group flex min-w-0 items-start justify-between gap-2 text-sm font-bold leading-snug text-text hover:text-accent">
                    <span className="min-w-0 break-words">{f.name}</span>
                    <span className="corner-link-arrow-icon shrink-0 text-accent"><Icon name="chevronRight" size={18} /></span>
                  </Link>
                  {f.nickname && <p className="mt-1 truncate text-xs font-semibold text-accent/85" title={f.nickname}>“{f.nickname}”</p>}
                  <p className="mt-1 text-xs font-semibold text-faint">{weightClass(f.weight_class)}</p>
                </div>
                <WatchButton id={f.id} name={f.name} compact />
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line-soft pt-3">
                <div><dt className="text-2xs text-faint">Cartel</dt><dd className="mt-1 text-xs font-bold num">{fmt.record(f.record)}</dd></div>
                <div><dt className="text-2xs text-faint">Altura</dt><dd className="mt-1 text-xs font-semibold num">{fmt.cm(f.height_cm)}</dd></div>
                <div><dt className="text-2xs text-faint">Enverg.</dt><dd className="mt-1 text-xs font-semibold num">{fmt.cm(f.reach_cm)}</dd></div>
              </dl>
              <p className="mt-3 text-xs text-faint">Última luta: <span className="num text-muted">{fmt.date(f.last_fight_date)}</span></p>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[46rem] text-sm">
            <caption className="sr-only">Lista de lutadores</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs text-faint">
                <th scope="col" className="py-3 pr-4 font-medium">Lutador</th>
                <th scope="col" className="py-3 pr-4 font-medium">Categoria</th>
                <th scope="col" className="py-3 pr-4 text-right font-medium">Cartel no UFC</th>
                <th scope="col" className="py-3 pr-4 text-right font-medium">Idade</th>
                <th scope="col" className="py-3 pr-4 text-right font-medium">Altura</th>
                <th scope="col" className="py-3 pr-4 text-right font-medium">Envergadura</th>
                <th scope="col" className="py-3 pr-4 font-medium">Base</th>
                <th scope="col" className="py-3 text-right font-medium">Última luta</th>
                <th scope="col" className="py-3 text-right font-medium">Seguir</th>
              </tr>
            </thead>
            <tbody>
              {list.slice(0, shown).map((f) => (
                <tr key={f.id} className="group border-b border-line-soft transition-colors hover:bg-hover [content-visibility:auto]">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3">
                      <FighterPhoto id={f.id} name={f.name} />
                      <span className="min-w-0">
                        <Link to={`/lutadores/${f.id}`} className="font-medium underline-offset-4 group-hover:underline">
                          {f.name}
                        </Link>
                        {f.nickname && <span className="ml-2 text-xs font-semibold text-accent/85">“{f.nickname}”</span>}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-muted">{weightClass(f.weight_class)}</td>
                  <td className="py-3 pr-4 text-right num">{fmt.record(f.record)}</td>
                  <td className="py-3 pr-4 text-right num text-muted">{ageFrom(f.date_of_birth) ?? "—"}</td>
                  <td className="py-3 pr-4 text-right num text-muted">{fmt.cm(f.height_cm)}</td>
                  <td className="py-3 pr-4 text-right num text-muted">{fmt.cm(f.reach_cm)}</td>
                  <td className="py-3 pr-4 text-muted">{stance(f.stance)}</td>
                  <td className="py-3 text-right num text-muted">{fmt.date(f.last_fight_date)}</td>
                  <td className="py-3 text-right"><WatchButton id={f.id} name={f.name} compact /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list.length > shown && (
            <button
              type="button"
              onClick={() => setLimit({ key: viewKey, n: shown + 60 })}
              className="press mt-6 h-10 rounded-sm border border-line px-4 text-sm font-medium hover:border-faint hover:bg-hover"
            >
              Mostrar mais lutadores
              <span className="ml-2 text-faint num">
                {shown} de {list.length.toLocaleString("pt-BR")}
              </span>
            </button>
          )}
        </>
      )}
    </div>
  );
}
