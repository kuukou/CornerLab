import { api } from "@/data/api";
import type { FighterSummary } from "@/data/schema";
import type { EspnBout, EspnEvent } from "@/data/espnLive";
import { cleanFighterName } from "@/data/espnLive";
import { useData } from "@/data/useData";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { FighterLink } from "@/components/fighter/FighterLink";
import { TitleBelt } from "@/components/fight/TitleBelt";
import { fmt, weightClass } from "@/lib/format";

function fighterId(name: string, roster: FighterSummary[]): string | null {
  const key = cleanFighterName(name);
  const matches = roster.filter((fighter) => cleanFighterName(fighter.name) === key);
  return matches.length === 1 ? matches[0]!.id : null;
}

function divisionLabel(value: string | null): string {
  if (!value) return "Categoria não informada";
  return weightClass(value.replace(/^W\s+/i, "Women's "));
}

function winnerOf(bout: EspnBout) {
  return bout.fighters.find((fighter) => fighter.id === bout.winner_id) ?? null;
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

function EspnFighter({ bout, side, roster, featured = false }: {
  bout: EspnBout;
  side: "a" | "b";
  roster: FighterSummary[];
  featured?: boolean;
}) {
  const fighter = bout.fighters[side === "a" ? 0 : 1];
  const id = fighterId(fighter.name, roster);
  const boutWinner = winnerOf(bout);
  const winner = fighter.id === boutWinner?.id;
  const loser = !!boutWinner && !winner;
  const right = side === "b";
  return (
    <div className={`flex min-w-0 items-center gap-2 ${featured ? "flex-col text-center" : ""} ${right && !featured ? "flex-row-reverse text-right" : ""}`}>
      <FighterPhoto id={id} name={fighter.name} size={featured ? "profile" : "avatar"}
        className={featured ? "!h-24 !w-20 rounded-xl sm:!h-28 sm:!w-24" : "!size-10 rounded-lg"} />
      <span className={`min-w-0 ${featured ? "w-full" : ""}`}>
        <span className={`block break-words font-extrabold leading-tight ${featured ? "text-base sm:text-lg" : "text-sm"} ${loser ? "text-muted" : "text-text"}`}>
          {id ? <FighterLink id={id}>{fighter.name}</FighterLink> : fighter.name}
        </span>
        <span className="mt-0.5 block text-[10px] text-faint">
          {fighter.record ?? "Cartel indisponível"}{fighter.country ? " · " + fighter.country : ""}
        </span>
        {winner && <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-positive/30 bg-positive-soft px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-positive">✓ Vencedor</span>}
      </span>
    </div>
  );
}

function EspnBoutRow({ bout, displayIndex, roster }: {
  bout: EspnBout;
  displayIndex: number;
  roster: FighterSummary[];
}) {
  const winner = winnerOf(bout);
  const label = displayIndex === 0 ? "Luta principal" :
    displayIndex === 1 ? "Co-main event" : `Luta ${displayIndex + 1}`;
  return (
    <li className="min-w-0 rounded-xl border border-line-soft bg-bg/35 p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="text-[11px] font-extrabold uppercase tracking-wide text-muted">{divisionLabel(bout.division)} · {label}</span>
        <span className="shrink-0 rounded-full border border-positive/25 bg-positive-soft px-2 py-1 text-[10px] font-bold text-positive">Encerrada · ESPN</span>
      </div>
      <div className="mt-3 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
        <EspnFighter bout={bout} side="a" roster={roster} />
        <span className="rounded-full border border-line bg-raised px-2 py-1 text-[10px] font-black text-faint">VS</span>
        <EspnFighter bout={bout} side="b" roster={roster} />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2.5">
        <span className={`text-xs font-bold ${winner ? "text-positive" : "text-muted"}`}>
          {winner ? winner.name + " venceu" : "Vencedor não identificado pela ESPN"}
        </span>
        <span className="text-[11px] text-faint">
          {bout.scheduled_rounds ? `${bout.scheduled_rounds} rounds previstos` : "Duração prevista indisponível"}
        </span>
      </div>
    </li>
  );
}

/** Recap separado para eventos encerrados disponíveis apenas no espelho público da ESPN. */
export function EspnLatestEventBriefing({ event, fetchedAt }: { event: EspnEvent; fetchedAt: string }) {
  const rosterState = useData(api.fighters, "espn-briefing-fighters");
  const roster = rosterState.status === "ready" ? rosterState.data : [];
  const bouts = [...event.bouts].reverse();
  const completed = event.bouts.filter((bout) => bout.state === "final").length;
  const identified = event.bouts.filter((bout) => !!winnerOf(bout)).length;
  const unresolved = Math.max(0, completed - identified);
  const main = bouts[0] ?? null;
  const mainWinner = main ? winnerOf(main) : null;
  const collected = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
  }).format(new Date(fetchedAt));

  return (
    <section aria-label="Briefing do último evento" className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface/70">
      <div className="border-b border-line-soft bg-gradient-to-r from-accent/10 via-transparent to-side-b/10 px-4 py-5 sm:px-6 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="corner-eyebrow text-accent">Último evento · briefing</span>
          <span className="rounded-full border border-line bg-raised px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-text">Resultado provisório · ESPN</span>
        </div>
        <h2 className="corner-title mt-2 break-words text-2xl font-black sm:text-3xl">{event.name}</h2>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span>{fmt.date(event.date.slice(0, 10))}</span>
          <span>{event.bouts.length} confrontos no espelho</span>
          <span>Coletado em {collected} (Brasília)</span>
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4 sm:gap-3 sm:p-5">
        <Metric label="Encerradas" value={`${completed}/${event.bouts.length}`} detail="status final na ESPN" />
        <Metric label="Vencedores" value={identified} detail="identificados pela fonte" />
        <Metric label="Sem vencedor" value={unresolved} detail="resultado não identificado" />
        <Metric label="Fonte" value="ESPN" detail="espelho público periódico" />
      </div>

      {main && (
        <div className="px-3 pb-3 sm:px-5 sm:pb-5">
          <div className="rounded-2xl border border-line-soft bg-bg/55 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-extrabold uppercase tracking-[.15em] text-accent">Luta principal · ESPN</span>
              <TitleBelt eventName={event.name} first={main.fighters[0].name} second={main.fighters[1].name}
                titleFight={false} division={main.division} />
            </div>
            <div className="mt-5 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-5">
              <EspnFighter bout={main} side="a" roster={roster} featured />
              <span className="rounded-full border border-accent/30 bg-raised px-2.5 py-2 text-xs font-black text-accent sm:px-4 sm:py-3">VS</span>
              <EspnFighter bout={main} side="b" roster={roster} featured />
            </div>
            <div className="mt-5 rounded-xl border border-line-soft bg-surface/65 px-3 py-3 text-center">
              <p className={`text-sm font-extrabold ${mainWinner ? "text-positive" : "text-text"}`}>
                {mainWinner ? mainWinner.name + " venceu" : "Vencedor não identificado pela ESPN"}
              </p>
              <p className="mt-1 text-xs text-muted">
                {main.scheduled_rounds ? `${main.scheduled_rounds} rounds previstos` : "Número de rounds não informado"}
                {" "}· método, round final e tempo não publicados no espelho.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="mx-3 mb-4 rounded-xl border border-line-soft bg-bg/35 px-3 py-3 sm:mx-5 sm:mb-5 sm:px-4">
        <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-faint">Leitura do card · dados ESPN</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          {completed} de {event.bouts.length} confrontos aparecem encerrados; {identified} têm vencedor identificado.
          {unresolved ? ` ${unresolved} resultado(s) ainda sem vencedor identificado.` : ""}
          {" "}O espelho não fornece método, round final ou tempo de cada luta; esses campos não são estimados.
        </p>
      </div>

      <div className="border-t border-line-soft px-3 py-4 sm:px-5 sm:py-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="corner-eyebrow text-faint">Cartão de resultados</p>
            <h3 className="corner-title mt-1 text-lg font-extrabold sm:text-xl">Todas as lutas</h3>
          </div>
          <span className="text-xs font-semibold tabular-nums text-muted">{completed} encerradas · {event.bouts.length} confrontos</span>
        </div>
        <ol className="grid gap-2">
          {bouts.map((bout, index) => <EspnBoutRow key={bout.id} bout={bout} displayIndex={index} roster={roster} />)}
        </ol>
        <p className="mt-4 border-t border-line-soft pt-3 text-[11px] leading-relaxed text-faint">
          Fonte complementar: ESPN. Resultados provisórios do placar público, coletados periodicamente; ainda não incorporados ao arquivo histórico UFCStats do CornerLab.
        </p>
      </div>
    </section>
  );
}
