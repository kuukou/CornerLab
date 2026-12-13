import { useEffect } from "react";
import { Link } from "react-router";
import { api } from "@/data/api";
import type { Bout, EventSummary, FightEvent } from "@/data/schema";
import { fetchEspnHistorySnapshot } from "@/data/espnLive";
import { EspnLatestEventBriefing } from "./EspnLatestEventBriefing";
import { useData } from "@/data/useData";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { TitleBelt } from "@/components/fight/TitleBelt";
import { fmt, method, weightClass } from "@/lib/format";

function methodLabel(value: string | null): string | null {
  if (!value) return null;
  const normalized = value.toUpperCase();
  if (normalized.startsWith("KO/TKO") || normalized.startsWith("TKO")) return "KO/TKO";
  if (normalized.startsWith("SUB")) return "Finalização";
  return method(value);
}

export function boutResultLine(bout: Bout): string | null {
  const result = bout.result;
  if (!result) return null;
  return [
    methodLabel(result.method),
    result.round ? `R${result.round}` : null,
    result.time,
  ].filter(Boolean).join(" · ") || "Resultado publicado";
}

function winnerName(bout: Bout): string | null {
  if (!bout.result?.winner_id) return null;
  if (bout.result.winner_id === bout.a_id) return bout.a_name;
  if (bout.result.winner_id === bout.b_id) return bout.b_name;
  return null;
}

function resultHeadline(bout: Bout): string {
  const winner = winnerName(bout);
  if (winner) return `${winner} venceu`;
  if (bout.result?.outcome === "draw") return "Empate";
  if (bout.result?.outcome === "nc") return "Sem resultado";
  return bout.result ? "Resultado registrado" : "Sem resultado publicado";
}

function sectionLabel(bout: Bout): string {
  if (bout.order === 0) return "Luta principal";
  if (bout.order === 1) return "Co-main event";
  const segment = bout.segment?.toLowerCase() ?? "";
  if (segment.includes("early")) return "Preliminares iniciais";
  if (segment.includes("prelim")) return "Card preliminar";
  if (segment.includes("main")) return "Card principal";
  return `Luta ${bout.order + 1}`;
}

function ResultFighter({ bout, side, featured = false }: {
  bout: Bout;
  side: "a" | "b";
  featured?: boolean;
}) {
  const id = side === "a" ? bout.a_id : bout.b_id;
  const name = side === "a" ? bout.a_name : bout.b_name;
  const winner = !!bout.result?.winner_id && bout.result.winner_id === id;
  const loser = !!bout.result && bout.result.outcome === "win" && !!bout.result.winner_id && !winner;
  const right = side === "b";
  return (
    <div className={`flex min-w-0 items-center gap-2 ${featured ? "flex-col text-center" : ""} ${right && !featured ? "flex-row-reverse text-right" : ""} ${right && featured ? "items-center" : ""}`}>
      <FighterPhoto id={id} name={name} size={featured ? "profile" : "avatar"}
        className={featured ? "!h-24 !w-20 rounded-xl sm:!h-28 sm:!w-24" : "!size-10 rounded-lg"} />
      <span className={`min-w-0 ${featured ? "w-full" : ""}`}>
        <span className={`block break-words font-extrabold leading-tight ${featured ? "text-base sm:text-lg" : "text-sm"} ${loser ? "text-muted" : "text-text"}`}>{name}</span>
        {winner && <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-positive/30 bg-positive-soft px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-positive">✓ Vencedor</span>}
        {loser && <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide text-faint">Derrotado</span>}
      </span>
    </div>
  );
}

function Metric({ label, value, detail }: { label: string; value: string | number; detail?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-line-soft bg-bg/45 px-3 py-3 sm:px-4">
      <span className="block text-[10px] font-extrabold uppercase tracking-[.12em] text-faint">{label}</span>
      <strong className="mt-1 block text-2xl font-black tabular-nums text-text sm:text-3xl">{value}</strong>
      {detail && <span className="mt-0.5 block text-[11px] text-muted">{detail}</span>}
    </div>
  );
}

function ResultBoutRow({ bout, eventId }: { bout: Bout; eventId: string }) {
  const line = boutResultLine(bout);
  const headline = resultHeadline(bout);
  return (
    <li className="min-w-0">
      <Link to={`/eventos/${eventId}`}
        aria-label={`Ver resultado: ${bout.a_name} contra ${bout.b_name}`}
        className="corner-interactive-surface block min-w-0 rounded-xl border border-line-soft bg-bg/35 p-3 transition-colors hover:border-accent/35 hover:bg-raised/50 sm:p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <span className="min-w-0">
            <span className="block text-[11px] font-extrabold uppercase tracking-wide text-muted">{weightClass(bout.weight_class)} · {sectionLabel(bout)}</span>
          </span>
          <span className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-bold ${bout.result ? "border-positive/25 bg-positive-soft text-positive" : "border-line bg-raised text-muted"}`}>
            {bout.result ? "Encerrado" : "Sem resultado"}
          </span>
        </div>
        <div className="mt-3 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
          <ResultFighter bout={bout} side="a" />
          <span className="rounded-full border border-line bg-raised px-2 py-1 text-[10px] font-black text-faint">VS</span>
          <ResultFighter bout={bout} side="b" />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line-soft pt-2.5">
          <span className={`text-xs font-bold ${winnerName(bout) ? "text-positive" : "text-text"}`}>{headline}</span>
          {line && <span className="text-xs font-bold tabular-nums text-text" title={bout.result?.method_detail ?? undefined}>{line}</span>}
        </div>
        {bout.result?.method_detail && <p className="mt-1 text-[11px] text-faint">{bout.result.method_detail}</p>}
      </Link>
    </li>
  );
}

function MainEventResult({ event, bout }: { event: FightEvent; bout: Bout }) {
  const headline = resultHeadline(bout);
  const line = boutResultLine(bout);
  return (
    <div className="rounded-2xl border border-line-soft bg-bg/55 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-extrabold uppercase tracking-[.15em] text-accent">Luta principal · resultado</span>
        <TitleBelt eventName={event.name} first={bout.a_name} second={bout.b_name}
          titleFight={bout.title_fight} division={bout.weight_class} note={bout.note} />
      </div>
      <div className="mt-5 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-5">
        <ResultFighter bout={bout} side="a" featured />
        <span className="rounded-full border border-accent/30 bg-raised px-2.5 py-2 text-xs font-black text-accent sm:px-4 sm:py-3">VS</span>
        <ResultFighter bout={bout} side="b" featured />
      </div>
      <div className="mt-5 rounded-xl border border-line-soft bg-surface/65 px-3 py-3 text-center">
        <p className={`text-sm font-extrabold ${winnerName(bout) ? "text-positive" : "text-text"}`}>{headline}</p>
        {line && <p className="mt-1 text-xs font-bold tabular-nums text-muted">{line}</p>}
        {bout.result?.method_detail && <p className="mt-1 text-xs text-faint">{bout.result.method_detail}</p>}
        {!bout.result && <p className="mt-1 text-xs text-muted">A base ainda não possui resultado publicado para este confronto.</p>}
      </div>
    </div>
  );
}

function BriefingSkeleton() {
  return (
    <section aria-label="Carregando briefing do último evento" className="mt-5 rounded-2xl border border-line bg-surface/50 p-5">
      <div className="skeleton h-4 w-40 rounded" />
      <div className="skeleton mt-4 h-9 max-w-xl rounded" />
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-20 rounded-xl" />)}
      </div>
    </section>
  );
}

/** Briefing factual do evento concluído mais recente; todas as métricas derivam do snapshot validado. */
export function LatestEventBriefing({ summary, onFeaturedEventId }: {
  summary: EventSummary;
  onFeaturedEventId?: (id: string | null) => void;
}) {
  const espn = useData(fetchEspnHistorySnapshot, "espn-history");
  const latestEspn = espn.status === "ready"
    ? [...espn.data.events]
      .filter((event) => event.bouts.length > 0 && event.bouts.every((bout) => bout.state === "final"))
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0] ?? null
    : null;
  const useEspn = !!latestEspn && latestEspn.date.slice(0, 10) > (summary.date ?? "");

  useEffect(() => {
    onFeaturedEventId?.(useEspn ? null : summary.id);
    return () => onFeaturedEventId?.(null);
  }, [onFeaturedEventId, summary.id, useEspn]);

  if (espn.status === "loading") return <BriefingSkeleton />;
  if (useEspn && latestEspn && espn.status === "ready") {
    return <EspnLatestEventBriefing event={latestEspn} fetchedAt={espn.data.fetched_at} />;
  }
  return <UfcStatsLatestEventBriefing summary={summary} />;
}

function UfcStatsLatestEventBriefing({ summary }: { summary: EventSummary }) {
  const state = useData(() => api.event(summary.id), "latest-event-briefing-" + summary.id);
  if (state.status === "loading") return <BriefingSkeleton />;
  if (state.status === "error") {
    const main = summary.main;
    const winnerId = main?.result?.winner_id;
    const winner = winnerId && winnerId === main?.a_id ? main?.a_name :
      winnerId && winnerId === main?.b_id ? main?.b_name : null;
    return (
      <section aria-label="Briefing do último evento" className="mt-5 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <p className="corner-eyebrow text-accent">Último evento · briefing</p>
        <h2 className="corner-title mt-2 text-xl font-black sm:text-2xl">{summary.name}</h2>
        <p className="mt-1 text-xs text-muted">{fmt.dateLong(summary.date)}{summary.location ? " · " + summary.location : ""}</p>
        {winner && <p className="mt-4 text-sm font-bold text-positive">{winner} venceu a luta principal.</p>}
        <p className="mt-3 text-xs text-muted">O detalhamento luta a luta está temporariamente indisponível.</p>
        <Link to={`/eventos/${summary.id}`} className="mt-4 inline-flex min-h-10 items-center text-sm font-bold text-accent hover:underline">Abrir Event Center →</Link>
      </section>
    );
  }

  const event = state.data;
  const bouts = [...event.bouts].sort((a, b) => a.order - b.order);
  const results = bouts.filter((bout) => bout.result !== null);
  const ko = results.filter((bout) => /^(KO\/TKO|TKO)/i.test(bout.result?.method ?? "")).length;
  const submissions = results.filter((bout) => /^SUB/i.test(bout.result?.method ?? "")).length;
  const decisions = results.filter((bout) => /DEC/i.test(bout.result?.method ?? "")).length;
  const other = Math.max(0, results.length - ko - submissions - decisions);
  const stoppages = ko + submissions;
  const stoppageRate = results.length ? Math.round(stoppages / results.length * 100) : 0;
  const main = bouts[0] ?? null;

  return (
    <section aria-label="Briefing do último evento" className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface/70">
      <div className="border-b border-line-soft bg-gradient-to-r from-accent/10 via-transparent to-side-b/10 px-4 py-5 sm:px-6 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="corner-eyebrow text-accent">Último evento · briefing</span>
          <span className="rounded-full border border-positive/25 bg-positive-soft px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-positive">Evento concluído</span>
        </div>
        <h2 className="corner-title mt-2 break-words text-2xl font-black sm:text-3xl">{event.name}</h2>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span>{fmt.dateLong(event.date)}</span>
          {event.location && <span>{event.location}</span>}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4 sm:gap-3 sm:p-5">
        <Metric label="Resultados" value={`${results.length}/${bouts.length}`} detail="lutas com resultado" />
        <Metric label="KO / TKO" value={ko} detail="vitórias por nocaute" />
        <Metric label="Finalizações" value={submissions} detail="vitórias por submissão" />
        <Metric label="Decisões" value={decisions} detail={other ? `+${other} outros resultados` : "dos juízes"} />
      </div>

      {main && <div className="px-3 pb-3 sm:px-5 sm:pb-5"><MainEventResult event={event} bout={main} /></div>}

      <div className="mx-3 mb-4 rounded-xl border border-line-soft bg-bg/35 px-3 py-3 sm:mx-5 sm:mb-5 sm:px-4">
        <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-faint">Leitura do card · cálculo CornerLab</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          {results.length} de {bouts.length} lutas com resultado publicado.
          {stoppages > 0
            ? ` ${stoppages} terminaram antes da decisão (${stoppageRate}% do card com resultado).`
            : " Não houve vitória por KO/TKO ou finalização entre os resultados publicados."}
        </p>
      </div>

      <div className="border-t border-line-soft px-3 py-4 sm:px-5 sm:py-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="corner-eyebrow text-faint">Cartão de resultados</p>
            <h3 className="corner-title mt-1 text-lg font-extrabold sm:text-xl">Todas as lutas</h3>
          </div>
          <span className="text-xs font-semibold tabular-nums text-muted">{results.length} resultados · {bouts.length} confrontos</span>
        </div>
        {bouts.length ? (
          <ol className="grid gap-2">
            {bouts.map((bout) => <ResultBoutRow key={bout.id} bout={bout} eventId={event.id} />)}
          </ol>
        ) : <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">Este evento ainda não possui confrontos cadastrados.</p>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
          <p className="text-[11px] text-faint">Dados históricos · coletados em {fmt.date(event.provenance.collected_at.slice(0, 10))}.</p>
          <Link to={`/eventos/${event.id}`} className="inline-flex min-h-10 items-center gap-1 text-xs font-bold text-accent hover:underline">
            Abrir Event Center completo <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
