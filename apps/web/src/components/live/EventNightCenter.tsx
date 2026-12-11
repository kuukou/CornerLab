import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { Bout, FightEvent } from "@/data/schema";
import { useLiveEvent } from "@/data/useLiveEvent";
import { eventSchedule, brtTime } from "@/data/eventTiming";
import { fmt, weightClass } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { FighterIdentity } from "@/components/fighter/FighterNickname";
import { LiveBoutInfo } from "@/components/fight/LiveBoutInfo";
import { TitleBelt } from "@/components/fight/TitleBelt";

type LiveState = ReturnType<typeof useLiveEvent>;
type Scope = "all" | "main" | "prelim";
const isMainCard = (bout: Bout) => /main/i.test(bout.segment ?? "");
const isPrelim = (bout: Bout) => /prelim|early/i.test(bout.segment ?? "");
const liveActive = (status: string) => status === "round" || status === "break";

export function nightCardOrder(bouts: readonly Bout[]): Bout[] {
  // Published order is main event first. Reverse it only for the navigation
  // rail, explicitly labelled approximate, never a confirmed broadcast order.
  return [...bouts].sort((a, b) => b.order - a.order || a.id.localeCompare(b.id));
}

export function eventNightStatus(event: FightEvent, live: LiveState): string {
  if (event.status === "completed") return "Resultados históricos";
  if (live.status === "live") return "Feed ao vivo verificado";
  if (live.status === "checking") return "Buscando fonte ao vivo";
  if (live.status === "disabled") return "Fonte ao vivo ainda não conectada";
  if (live.status === "stale") return "Dados ao vivo desatualizados";
  if (live.status === "mismatch") return "Identidade da fonte divergente";
  if (live.status === "unofficial") return "Fonte não verificada";
  return "Observações ao vivo indisponíveis";
}

function selectedStatus(bout: Bout, observation: ReturnType<LiveState["bouts"]["get"]>) {
  if (bout.result) return "Resultado oficial registrado";
  if (!observation || observation.status === "scheduled") return "Card anunciado";
  if (observation.status === "round") return "Round " + observation.round + (observation.clock ? " · " + observation.clock : "");
  if (observation.status === "break") return "Intervalo entre rounds";
  return "Fim observado · aguardando consolidação";
}

export function EventNightCenter({ event, live }: { event: FightEvent; live: LiveState }) {
  const [scope, setScope] = useState<Scope>("all");
  const [manualId, setManualId] = useState<string | null>(null);
  const bouts = useMemo(() => nightCardOrder(event.bouts), [event.bouts]);
  const hasSegments = bouts.some((bout) => isMainCard(bout) || isPrelim(bout));
  const filtered = bouts.filter((bout) =>
    scope === "all" || (scope === "main" ? isMainCard(bout) : isPrelim(bout)));
  const trusted = live.status === "live";
  const active = trusted ? bouts.find((bout) => liveActive(live.bouts.get(bout.id)?.status ?? "")) : null;
  const selected = filtered.find((bout) => bout.id === manualId)
    ?? (active ? filtered.find((bout) => bout.id === active.id) : undefined)
    ?? filtered.find((bout) => !bout.result)
    ?? filtered[0];
  const selectedIndex = selected ? filtered.findIndex((bout) => bout.id === selected.id) : -1;
  const observation = trusted && selected ? live.bouts.get(selected.id) : undefined;
  const finished = bouts.filter((bout) => bout.result !== null).length;
  const schedule = event.status === "upcoming" ? eventSchedule(event.name, event.date) : null;
  const selectionIsActive = !!selected && !!active && active.id === selected.id;

  if (!bouts.length) return null;

  return (
    <section id="noite-de-luta" aria-label="Event Center 2.0 — modo noite de luta" className="mt-7 scroll-mt-36 overflow-hidden rounded-2xl border border-line bg-surface/85">
      <div className="border-b border-line-soft px-4 py-5 sm:px-6 sm:py-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.15em] text-accent">Event Center 2.0</p>
            <h2 className="corner-title mt-1 text-xl font-black sm:text-2xl">
              {event.status === "completed" ? "Replay do card" : "Central da noite de luta"}
            </h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted">
              Selecione uma luta para ver confronto, estado, resultados e estatísticas verificadas.
            </p>
          </div>
          <div role="status" aria-live="polite" className={"rounded-full border px-3 py-2 text-xs font-bold " +
            (trusted ? "border-side-b/45 bg-side-b/10 text-text" : "border-line-soft bg-raised text-muted")}>
            <span className={"mr-2 inline-block size-2 rounded-full " + (trusted ? "bg-side-b" : "bg-faint")} aria-hidden="true"/>
            {eventNightStatus(event, live)}
          </div>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-line-soft bg-bg/45 p-3">
            <p className="text-xs text-muted">Confrontos no card</p>
            <p className="num mt-1 text-xl font-extrabold">{bouts.length}</p>
          </div>
          <div className="rounded-xl border border-line-soft bg-bg/45 p-3">
            <p className="text-xs text-muted">Resultados oficiais</p>
            <p className="num mt-1 text-xl font-extrabold">{finished}<span className="ml-1 text-xs font-normal text-faint">/ {bouts.length}</span></p>
          </div>
          <div className="rounded-xl border border-line-soft bg-bg/45 p-3">
            <p className="text-xs text-muted">{schedule ? "Início anunciado · Brasília" : "Data do evento"}</p>
            <p className="mt-1 text-sm font-bold text-text num">{schedule ? brtTime(schedule.eventStartUtc) : fmt.date(event.date)}</p>
            {schedule && <a href={schedule.source} target="_blank" rel="noreferrer noopener" className="text-[11px] text-muted underline underline-offset-2 hover:text-text">Fonte do horário</a>}
          </div>
        </div>
        {trusted && <p className="mt-3 text-xs text-muted">Leitura automática a cada 15 s, com verificação de identidade e validade do feed{live.provider ? " · " + live.provider : ""}. Os resultados oficiais permanecem separados.</p>}
        {!trusted && event.status === "upcoming" &&
          <p className="mt-3 text-xs leading-relaxed text-muted">O acompanhamento é automático, mas a telemetria só aparece quando houver uma fonte ativa e verificada. Não simulamos relógios, golpes ou vencedores.</p>}
      </div>

      <div className="grid min-w-0 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <div className="min-w-0 border-b border-line-soft bg-bg/30 p-3 lg:border-b-0 lg:border-r lg:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-3">
            <h3 className="text-xs font-extrabold uppercase tracking-[.13em] text-muted">Navegar pelo card</h3>
            <span className="text-xs num text-faint">{filtered.length} lutas</span>
          </div>
          {hasSegments && (
            <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Filtrar card">
              {([
                ["all", "Todas"],
                ["main", "Principal"],
                ["prelim", "Preliminares"],
              ] as const).map(([value, label]) => (
                <button key={value} type="button" onClick={() => { setScope(value); setManualId(null); }}
                  aria-pressed={scope === value}
                  className={"min-h-9 rounded-lg border px-2.5 text-xs font-semibold " +
                    (scope === value ? "border-accent/45 bg-accent/10 text-text" : "border-line-soft text-muted hover:bg-hover hover:text-text")}>
                  {label}
                </button>
              ))}
            </div>
          )}
          <p className="px-1 pb-3 text-[11px] leading-relaxed text-faint">Ordem aproximada, do card inicial à luta principal. Alterações podem ocorrer.</p>
          <div className="max-h-[23rem] space-y-1.5 overflow-y-auto pr-1">
            {filtered.length === 0 && <p className="p-3 text-sm text-muted">Nenhuma luta publicada neste segmento.</p>}
            {filtered.map((bout) => {
              const obs = trusted ? live.bouts.get(bout.id) : undefined;
              const playing = liveActive(obs?.status ?? "");
              const isSelected = bout.id === selected?.id;
              return (
                <button type="button" key={bout.id} onClick={() => setManualId(bout.id)}
                  aria-pressed={isSelected}
                  className={"press w-full min-w-0 rounded-xl border px-3 py-3 text-left transition-colors " +
                    (isSelected ? "border-side-b/50 bg-raised text-text" : "border-transparent text-muted hover:border-line hover:bg-hover")}>
                  <span className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                    <span className="font-semibold">{bout.order === 0 ? "Main event" : weightClass(bout.weight_class)}</span>
                    {playing && <span className="rounded-full bg-side-b/15 px-1.5 py-0.5 font-bold text-text">AO VIVO</span>}
                    {!playing && bout.result && <span className="text-faint">Resultado</span>}
                  </span>
                  <span className="mt-1 block break-words text-xs font-bold leading-snug text-text">
                    {bout.a_name} <span className="text-faint">×</span> {bout.b_name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-w-0 p-4 sm:p-6">
          {selected ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-[.12em] text-faint">
                  {selected.order === 0 ? "Luta principal" : "Confronto selecionado"}
                </span>
                <span className="rounded-full border border-line-soft px-2.5 py-1 text-[11px] font-medium text-muted">
                  {selectionIsActive && trusted ? "Em andamento · fonte verificada" : selectedStatus(selected, observation)}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <TitleBelt eventName={event.name} first={selected.a_name} second={selected.b_name}
                  titleFight={selected.title_fight} division={selected.weight_class} note={selected.note} />
              </div>
              <div className="mt-5 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-line-soft pb-5 sm:gap-5">
                <div className="min-w-0">
                  <FighterPhoto id={selected.a_id} name={selected.a_name} className="!size-14 !rounded-xl sm:!size-20" />
                  <p className="mt-2 break-words text-sm font-bold sm:text-lg"><FighterIdentity id={selected.a_id} name={selected.a_name} /></p>
                </div>
                <span className="rounded-full border border-line-soft px-2.5 py-2 text-xs font-extrabold text-faint">VS</span>
                <div className="min-w-0 text-right">
                  <FighterPhoto id={selected.b_id} name={selected.b_name} className="ml-auto !size-14 !rounded-xl sm:!size-20" />
                  <p className="mt-2 break-words text-sm font-bold sm:text-lg"><FighterIdentity id={selected.b_id} name={selected.b_name} /></p>
                </div>
              </div>
              {selected.result && (
                <div className="mt-4 rounded-xl border border-line-soft bg-raised/60 p-4" role="status">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">Resultado publicado</p>
                  <p className="mt-1 text-sm font-bold text-text">
                    {selected.result.winner_id === selected.a_id ? selected.a_name + " venceu" :
                      selected.result.winner_id === selected.b_id ? selected.b_name + " venceu" :
                        selected.result.outcome === "draw" ? "Empate" : "Sem vencedor confirmado"}
                    {selected.result.method ? " · " + selected.result.method : ""}
                    {selected.result.round ? " · Round " + selected.result.round : ""}
                  </p>
                </div>
              )}
              {!selected.result && observation && observation.status !== "scheduled" && <LiveBoutInfo bout={observation} />}
              {!selected.result && !observation &&
                <p className="mt-4 rounded-xl border border-dashed border-line-soft px-4 py-4 text-sm text-muted">
                  Sem telemetria verificada para esta luta. As estatísticas históricas continuam acessíveis na análise.
                </p>}
              <div className="mt-6 flex flex-wrap items-center gap-2">
                <button type="button" disabled={selectedIndex <= 0}
                  onClick={() => setManualId(filtered[selectedIndex - 1]!.id)}
                  className="press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line px-3 text-xs font-semibold text-muted hover:bg-hover disabled:opacity-35">
                  <Icon name="arrowLeft" size={15} /> Anterior
                </button>
                <button type="button" disabled={selectedIndex < 0 || selectedIndex >= filtered.length - 1}
                  onClick={() => setManualId(filtered[selectedIndex + 1]!.id)}
                  className="press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line px-3 text-xs font-semibold text-muted hover:bg-hover disabled:opacity-35">
                  Próxima <Icon name="chevronRight" size={15}/>
                </button>
                {selected.a_id && selected.b_id && (
                  <Link to={"/comparar?a=" + selected.a_id + "&b=" + selected.b_id}
                    className="corner-action inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-bold text-on-accent hover:bg-accent-strong">
                    Fight IQ <Icon name="chevronRight" size={15}/>
                  </Link>
                )}
              </div>
            </>
          ) : <p className="text-sm text-muted">Escolha outra parte do card para explorar os confrontos.</p>}
        </div>
      </div>
      <div className="border-t border-line-soft bg-bg/30 px-4 py-3 text-[11px] leading-relaxed text-faint sm:px-6">
        Fonte do card: snapshot validado de {fmt.date(event.provenance.collected_at.slice(0, 10))}. A telemetria, quando disponível, é separada dos resultados históricos e pode ser provisória. Sem transmissão de vídeo.
      </div>
    </section>
  );
}
