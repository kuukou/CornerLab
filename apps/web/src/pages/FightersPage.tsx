import { useDeferredValue, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "@/data/api";
import type { FighterSummary } from "@/data/schema";
import { useData } from "@/data/useData";
import { ageFrom, fmt, stance, weightClass } from "@/lib/format";
import { EmptyState, PageSkeleton } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { NoData } from "./HomePage";

const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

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

  const list = useMemo(() => {
    if (state.status !== "ready") return [];
    const nq = norm(dq.trim());
    const filtered = state.data.filter(
      (f) =>
        (!wc || f.weight_class === wc) &&
        (!nq || norm(f.name).includes(nq) || (f.nickname && norm(f.nickname).includes(nq))),
    );
    if (sort === "name") return filtered;
    if (sort === "recent")
      return [...filtered].sort((x, y) => (y.last_fight_date ?? "").localeCompare(x.last_fight_date ?? ""));
    const val = (f: FighterSummary): number | null =>
      sort === "wins" ? f.record.wins : sort === "reach" ? f.reach_cm : f.height_cm;
    return [...filtered].sort((x, y) => (val(y) ?? -Infinity) - (val(x) ?? -Infinity));
  }, [state, dq, wc, sort]);

  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error") return <NoData />;

  const classes = [...new Set(state.data.map((f) => f.weight_class).filter((x): x is string => !!x))].sort((a, b) =>
    weightClass(a).localeCompare(weightClass(b), "pt-BR"),
  );

  return (
    <div className="container-page pt-12">
      <h1 className="text-4xl font-extrabold tracking-tight wdth-condensed">Lutadores</h1>
      <p className="mt-2 text-muted measure">
        {state.data.length.toLocaleString("pt-BR")} atletas com lutas no UFC registradas na base. Por padrão, os
        mais ativos recentemente aparecem primeiro.
      </p>

      <div className="mt-10 flex flex-wrap items-center gap-3 border-b border-line pb-4">
        <label className="flex h-10 min-w-[16rem] flex-1 items-center gap-2 rounded-sm border border-line bg-surface px-3 focus-within:border-text sm:flex-none">
          <Icon name="search" size={16} className="text-faint" />
          <span className="sr-only">Buscar por nome</span>
          <input
            type="search"
            value={q}
            maxLength={60}
            onChange={(e) => update("q", e.target.value)}
            placeholder="Buscar por nome ou apelido"
            className="h-full flex-1 bg-transparent text-sm outline-none placeholder:text-faint"
          />
        </label>
        <label className="flex h-10 items-center gap-2 text-sm text-muted">
          <span>Categoria</span>
          <select
            value={wc}
            onChange={(e) => update("categoria", e.target.value)}
            className="h-10 rounded-sm border border-line bg-surface px-2 text-sm text-text focus:border-text"
          >
            <option value="">Todas</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                {weightClass(c)}
              </option>
            ))}
          </select>
        </label>
        <div className="ml-auto flex items-center gap-1 text-sm" role="group" aria-label="Ordenar por">
          <span className="mr-1 text-faint">Ordenar</span>
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              aria-pressed={sort === s.key}
              onClick={() => update("ordem", s.key === "recent" ? "" : s.key)}
              className={`h-8 rounded-sm px-2.5 transition-colors ${
                sort === s.key ? "bg-raised font-medium text-text" : "text-muted hover:text-text"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="mt-10">
          <EmptyState icon="search" title="Nenhum lutador corresponde à busca">
            Confira a grafia ou limpe o filtro de categoria.
          </EmptyState>
        </div>
      ) : (
        <div className="overflow-x-auto">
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
              </tr>
            </thead>
            <tbody>
              {list.slice(0, shown).map((f) => (
                <tr key={f.id} className="group border-b border-line-soft transition-colors hover:bg-hover [content-visibility:auto]">
                  <td className="py-3 pr-4">
                    <Link to={`/lutadores/${f.id}`} className="font-medium underline-offset-4 group-hover:underline">
                      {f.name}
                    </Link>
                    {f.nickname && <span className="ml-2 text-xs text-faint">{f.nickname}</span>}
                  </td>
                  <td className="py-3 pr-4 text-muted">{weightClass(f.weight_class)}</td>
                  <td className="py-3 pr-4 text-right num">{fmt.record(f.record)}</td>
                  <td className="py-3 pr-4 text-right num text-muted">{ageFrom(f.date_of_birth) ?? "—"}</td>
                  <td className="py-3 pr-4 text-right num text-muted">{fmt.cm(f.height_cm)}</td>
                  <td className="py-3 pr-4 text-right num text-muted">{fmt.cm(f.reach_cm)}</td>
                  <td className="py-3 pr-4 text-muted">{stance(f.stance)}</td>
                  <td className="py-3 text-right num text-muted">{fmt.date(f.last_fight_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length > shown && (
            <button
              type="button"
              onClick={() => setLimit({ key: viewKey, n: shown + 60 })}
              className="mt-6 h-10 rounded-sm border border-line px-4 text-sm font-medium transition-colors hover:bg-hover"
            >
              Mostrar mais lutadores
              <span className="ml-2 text-faint num">
                {shown} de {list.length.toLocaleString("pt-BR")}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
