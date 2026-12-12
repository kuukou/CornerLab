import { Link } from "react-router";
import type { Bout, FightEvent } from "@/data/schema";
import {
  espnCollectedAgo, espnDeliveryLabel, espnStateLabel, matchEspnBout,
  type EspnBout, type EspnDelivery, type EspnEvent,
} from "@/data/espnLive";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";

const isFighting = (fight: EspnBout) =>
  fight.state === "live" || fight.state === "break" || fight.state === "walkouts";
const winner = (fight: EspnBout) => fight.fighters.find((fighter) => fighter.id === fight.winner_id);
const cornerId = (fighter: string, bout: Bout | null) =>
  bout?.a_name === fighter ? bout.a_id : bout?.b_name === fighter ? bout.b_id : null;
const asBout = (event: FightEvent | null, bout: EspnBout) =>
  event?.bouts.find((candidate) => matchEspnBout([bout], candidate) !== null) ?? null;

function FighterFace({ name, record, country, id, right = false }: {
  name: string; record?: string | null; country?: string | null;
  id: string | null; right?: boolean;
}) {
  return <div className={"flex min-w-0 flex-1 flex-col gap-1.5 " + (right ? "items-end text-right" : "items-start")}>
    <FighterPhoto id={id} name={name} className="!size-14 !rounded-xl sm:!size-16" />
    <span className="break-words text-sm font-extrabold leading-tight text-text sm:text-base">{name}</span>
    {record && <span className="text-xs font-bold tabular-nums text-muted" title="Cartel exibido na ESPN">{record}</span>}
    {country && <span className="text-[11px] text-faint">{country}</span>}
  </div>;
}

/** Only factual ESPN fields; absent stats stay absent. */
export function EspnFightDetails({ fight, snapshot, condensed = false }: {
  fight: EspnBout;
  snapshot?: Bout | null;
  condensed?: boolean;
}) {
  const selectedWinner = winner(fight);
  return <article aria-label={"Informações ESPN: " + fight.fighters.map((f) => f.name).join(" contra ")}
    className="min-w-0 rounded-xl border border-line-soft bg-bg/45 p-3 sm:p-4">
    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
      <span className="font-bold uppercase tracking-[.12em] text-muted">{snapshot?.order === 0 ? "Luta principal" : (fight.division ?? "Confronto")}</span>
      <span className={"rounded-full border px-2 py-1 font-bold " +
        (isFighting(fight) ? "border-side-a/40 bg-side-a/10 text-text" : "border-line-soft bg-raised text-muted")}>
        {espnStateLabel(fight)}
      </span>
    </div>
    <div className="mt-3 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
      <FighterFace name={fight.fighters[0].name} record={fight.fighters[0].record}
        country={fight.fighters[0].country} id={cornerId(fight.fighters[0].name, snapshot ?? null)} />
      <span className="rounded-lg border border-line-soft bg-raised px-2 py-1.5 text-xs font-black text-faint">VS</span>
      <FighterFace name={fight.fighters[1].name} record={fight.fighters[1].record}
        country={fight.fighters[1].country} id={cornerId(fight.fighters[1].name, snapshot ?? null)} right />
    </div>
    <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-line-soft pt-3 text-xs text-muted">
      {fight.division && <span>Categoria <strong className="font-semibold text-text">{fight.division}</strong></span>}
      {fight.scheduled_rounds && <span>Previstos <strong className="tabular-nums text-text">{fight.scheduled_rounds} rounds</strong></span>}
      {fight.round && <span>Round informado <strong className="tabular-nums text-text">{fight.round}</strong></span>}
      {fight.clock && <span>Relógio informado <strong className="tabular-nums text-text">{fight.clock}</strong></span>}
    </div>
    {selectedWinner && <p className="mt-3 rounded-lg border border-side-b/30 bg-side-b/10 px-3 py-2 text-xs font-semibold text-text">
      Vencedor apontado pela ESPN: {selectedWinner.name} · resultado provisório
    </p>}
    {!condensed && fight.detail && fight.state !== "scheduled" &&
      <p className="mt-2 text-[11px] text-muted">Situação descrita pela ESPN: {fight.detail}</p>}
    {!condensed && fight.broadcast &&
      <p className="mt-2 text-[11px] text-muted">Transmissão listada pela ESPN (EUA): {fight.broadcast}</p>}
    {!condensed && (fight.activity?.length ?? 0) > 0 && <details className="mt-3 rounded-lg border border-line-soft px-3 py-2 text-[11px] text-muted">
      <summary className="cursor-pointer font-semibold text-text">Ocorrências disponíveis no relato da ESPN</summary>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {fight.activity?.map((name, index) => (
          <li key={index} className="rounded-md bg-raised px-2 py-1">{name}</li>
        ))}
      </ul>
      <p className="mt-2 text-faint">São eventos listados, não totais confiáveis de golpes ou quedas.</p>
    </details>}
  </article>;
}

/**
 * One compact synopsis in the global dropdown, not a wall of 13 full cards.
 * Detailed bout analysis stays in the Event Center.
 */
export function EspnCardDigest({ espn, event, fetchedAt, delivery }: {
  espn: EspnEvent;
  event: FightEvent | null;
  fetchedAt: string | null;
  delivery?: EspnDelivery | null;
}) {
  const active = espn.bouts.find(isFighting) ?? null;
  const finished = espn.bouts.filter((fight) => fight.state === "final");
  const pending = espn.bouts.filter((fight) => fight.state === "scheduled");
  const featured = active ?? finished.at(-1) ?? pending[0] ?? null;
  const next = pending.slice(0, 2);
  const recent = [...finished].slice(-2).reverse();

  return <section aria-label="Resumo ESPN do card" className="mt-4 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-[.11em] text-text">
          {active ? "Acontecendo agora" : finished.length ? "Última luta encerrada" : "Aguardando início"}
        </p>
        <p className="mt-0.5 text-[11px] text-muted">{espnDeliveryLabel(delivery)} · {espnCollectedAgo(fetchedAt)}</p>
      </div>
      <div className="flex gap-2 text-[11px] font-semibold tabular-nums text-muted">
        <span>{finished.length} concluídas</span>
        <span>·</span>
        <span>{pending.length} previstas</span>
      </div>
    </div>
    {featured && <EspnFightDetails fight={featured} snapshot={asBout(event, featured)} condensed />}
    {(recent.length > 0 || next.length > 0) && <div className="grid gap-3 sm:grid-cols-2">
      {recent.length > 0 && <div className="min-w-0 rounded-xl border border-line-soft bg-bg/35 p-3">
        <p className="text-[11px] font-bold uppercase tracking-wide text-muted">Resultados recentes · ESPN</p>
        <ul className="mt-2 space-y-1.5">
          {recent.map((item) => <li key={item.id} className="min-w-0 text-xs text-text">
            <span className="block break-words font-semibold">{item.fighters.map((f) => f.name).join(" × ")}</span>
            <span className="text-[11px] text-muted">{winner(item)?.name ? winner(item)!.name + " venceu (provisório)" : "Encerrada · resultado ainda não informado"}</span>
          </li>)}
        </ul>
      </div>}
      {next.length > 0 && <div className="min-w-0 rounded-xl border border-line-soft bg-bg/35 p-3">
        <p className="text-[11px] font-bold uppercase tracking-wide text-muted">Ainda no card · ordem não confirmada</p>
        <ul className="mt-2 space-y-1.5">
          {next.map((item) => {
            const snap = asBout(event, item);
            return <li key={item.id} className="min-w-0 break-words text-xs text-text">
              {snap && event ? <Link className="font-semibold underline decoration-line underline-offset-2 hover:text-accent"
                to={"/eventos/" + event.id + "?luta=" + snap.id + "#noite-de-luta"}>
                {item.fighters.map((f) => f.name).join(" × ")}
              </Link> : item.fighters.map((f) => f.name).join(" × ")}
            </li>;
          })}
        </ul>
      </div>}
    </div>}
    <p className="text-[11px] leading-relaxed text-faint">
      Fonte complementar ESPN: dados provisórios, coletados periodicamente; o espelho pode apresentar atraso.
      Não há estatísticas de golpes ou quedas se elas não forem publicadas pela fonte.
    </p>
  </section>;
}
