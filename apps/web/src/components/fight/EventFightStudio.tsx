import { Link, useSearchParams } from "react-router";
import type { FightEvent } from "@/data/schema";
import type { LiveBout } from "@/data/liveSchema";
import { LiveBoutInfo } from "./LiveBoutInfo";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { resultLine } from "./BoutRow";
import { weightClass } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";

const stat = (value: number | null, digits = 1) =>
  value == null || !Number.isFinite(value)
    ? "—"
    : value.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

function SpotlightNumbers({ aId, bId }: { aId: string; bId: string }) {
  const pair = useData(
    () => Promise.all([api.fighter(aId), api.fighter(bId)]),
    "studio-" + aId + "-" + bId,
  );
  if (pair.status === "loading") {
    return <div className="mt-6 h-28 animate-pulse rounded-xl bg-raised/60" aria-label="Carregando estatísticas" />;
  }
  if (pair.status === "error") {
    return <p className="mt-6 text-sm text-muted">Estatísticas indisponíveis. Os perfis continuam acessíveis.</p>;
  }
  const [a, b] = pair.data;
  const metrics = [
    { title: "Golpes significativos / min", a: stat(a.career.sig_strikes_landed_per_min), b: stat(b.career.sig_strikes_landed_per_min) },
    { title: "Defesa de golpes", a: stat(a.career.sig_strike_defense == null ? null : a.career.sig_strike_defense * 100, 0) + (a.career.sig_strike_defense == null ? "" : "%"), b: stat(b.career.sig_strike_defense == null ? null : b.career.sig_strike_defense * 100, 0) + (b.career.sig_strike_defense == null ? "" : "%") },
    { title: "Quedas / 15 min", a: stat(a.career.takedowns_per_15), b: stat(b.career.takedowns_per_15) },
  ];
  return (
    <div className="mt-7 border-t border-line-soft pt-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold tracking-tight">Leitura rápida do confronto</h3>
        <p className="text-xs text-faint">Médias históricas no UFC</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {metrics.map((metric) => (
          <div key={metric.title} className="rounded-xl border border-line-soft bg-bg/65 px-3 py-3.5">
            <p className="min-h-8 text-xs text-muted">{metric.title}</p>
            <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-baseline gap-1 num">
              <span className="text-lg font-extrabold text-side-a">{metric.a}</span>
              <span className="text-2xs font-semibold text-faint">×</span>
              <span className="text-right text-lg font-extrabold text-side-b">{metric.b}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-faint">
        Dados ausentes são indicados por —. As médias não representam probabilidade de vitória.
      </p>
    </div>
  );
}

function FighterSide({ name, id, side }: { name: string; id: string | null; side: "a" | "b" }) {
  return (
    <div className={"flex min-w-0 flex-col gap-3 " + (side === "b" ? "items-end text-right" : "items-start")}>
      <FighterPhoto id={id} name={name} size="poster" className="shadow-[0_20px_40px_-25px_rgba(0,0,0,.65)]" />
      <span className={"h-0.5 w-12 " + (side === "a" ? "bg-side-a" : "bg-side-b")} />
      <h3 className="max-w-full break-words text-[clamp(1rem,3.1vw,2.3rem)] font-black uppercase leading-[1.04] tracking-tight wdth-condensed">
        {name}
      </h3>
    </div>
  );
}

/** One selected fight at a time: no anchor jumps, no wall of expandable rows. */
export function EventFightStudio({ event, liveBouts }: { event: FightEvent; liveBouts?: ReadonlyMap<string, LiveBout> }) {
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("luta") ?? event.bouts[0]?.id ?? "";
  const choose = (id: string) => {
    const next = new URLSearchParams(params);
    next.set("luta", id);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  if (event.bouts.length === 0) return null;

  const bout = event.bouts.find((item) => item.id === selectedId) ?? event.bouts[0]!;
  const canCompare = !!bout.a_id && !!bout.b_id;
  const selectedIndex = event.bouts.findIndex((item) => item.id === bout.id);
  const completed = event.bouts.filter((item) => item.result != null).length;
  const isUpcoming = event.status === "upcoming";

  return (
    <section className="mt-8 sm:mt-10" aria-labelledby="event-arena-title">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="corner-eyebrow text-accent">CORNERLAB / FIGHT NIGHT</p>
          <h2 id="event-arena-title" className="corner-title mt-1 text-2xl font-black tracking-tight sm:text-3xl">
            Explore cada confronto
          </h2>
          <p className="mt-1 text-sm text-muted">Selecione uma luta. A leitura muda aqui mesmo, sem rolar a página.</p>
        </div>
        <div className="flex gap-3 text-xs font-semibold text-muted num">
          <span>{event.bouts.length} lutas</span>
          {!isUpcoming && <span>{completed} resultados</span>}
        </div>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Selecionar confronto" className="min-w-0 rounded-2xl border border-line bg-surface/80 p-3 lg:sticky lg:top-24">
          <p className="px-2 pb-3 text-xs font-bold uppercase tracking-[.14em] text-faint">Card do evento</p>
          <div className="no-scrollbar flex snap-x gap-2 overflow-x-auto pb-1 lg:max-h-[43rem] lg:flex-col lg:overflow-y-auto">
            {event.bouts.map((item, index) => {
              const active = item.id === bout.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => choose(item.id)}
                  className={"press min-h-20 w-52 shrink-0 snap-start rounded-xl border px-3 py-3 text-left transition-colors lg:w-full " +
                    (active ? "border-accent bg-accent/10 text-text shadow-[inset_3px_0_0_var(--c-accent)]" : "border-line-soft bg-bg/40 text-muted hover:border-line hover:bg-hover")}
                >
                  <span className="block text-2xs font-bold uppercase tracking-wider text-faint">
                    {index === 0 ? "Luta principal" : index === 1 ? "Co-main event" : "Luta " + (index + 1)}
                    {item.title_fight ? " · Cinturão" : ""}
                  </span>
                  <span className="mt-1.5 block break-words text-sm font-bold leading-snug">{item.a_name}</span>
                  <span className="block break-words text-xs leading-snug">{item.b_name}</span>
                  <span className="mt-1.5 block truncate text-2xs text-faint">{item.segment ?? (item.result ? "Resultado disponível" : weightClass(item.weight_class))}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div key={bout.id} className="animate-expand min-w-0 overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_24px_60px_-48px_var(--c-accent)]">
          <div className="corner-hero relative px-4 pb-6 pt-6 sm:px-8 sm:pb-8 sm:pt-8">
            <div className="relative flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border border-accent/40 bg-side-a-soft px-3 py-1 text-2xs font-black uppercase tracking-widest text-text">
                {selectedIndex === 0 ? "Main event" : "Confronto " + (selectedIndex + 1)}
              </span>
              <span className="text-xs font-semibold text-muted">{weightClass(bout.weight_class)}{bout.title_fight ? " · Cinturão" : ""}</span>
            </div>
            <div className="relative mt-7 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:gap-6">
              <FighterSide name={bout.a_name} id={bout.a_id} side="a" />
              <span className="rounded-full border border-line bg-bg/80 px-2.5 py-2 text-xs font-black tracking-widest text-accent sm:px-4 sm:py-3 sm:text-sm" aria-hidden="true">VS</span>
              <FighterSide name={bout.b_name} id={bout.b_id} side="b" />
            </div>
            {bout.result && (
              <p className="relative mt-6 rounded-lg border border-line-soft bg-bg/65 px-4 py-3 text-sm font-semibold">
                {resultLine(bout)}
              </p>
            )}
            {bout.note && <p className="relative mt-4 text-xs text-muted">{bout.note}</p>}
            {liveBouts?.get(bout.id) && <div className="relative mt-3"><LiveBoutInfo bout={liveBouts.get(bout.id)!} /></div>}
            <div className="relative mt-6 flex flex-wrap gap-2">
              {canCompare ? (
                <Link
                  to={"/comparar?a=" + bout.a_id + "&b=" + bout.b_id}
                  className="corner-action press inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-accent px-5 text-sm font-black text-on-accent hover:bg-accent-strong"
                >
                  Abrir dossiê completo <Icon name="chevronRight" size={18} />
                </Link>
              ) : (
                <span className="rounded-lg border border-line-soft px-4 py-3 text-sm text-muted">Análise indisponível: atletas ainda sem vínculo seguro na base.</span>
              )}
            </div>
          </div>
          <div className="px-4 pb-6 sm:px-8 sm:pb-8">
            {bout.sources.length > 0 && (
              <div className="flex flex-wrap gap-x-4 gap-y-2 pt-4 text-xs text-muted">
                <span>Fontes do card:</span>
                {bout.sources.map((source) => (
                  <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer nofollow"
                    className="underline underline-offset-4 hover:text-text">{source.label}</a>
                ))}
              </div>
            )}
            {canCompare && <SpotlightNumbers aId={bout.a_id!} bId={bout.b_id!} />}
            {isUpcoming && <p className="mt-4 text-xs text-faint">Card anunciado, sujeito a alterações. Sem dados ao vivo verificados, não exibimos contagens em tempo real.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
