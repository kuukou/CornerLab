import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { useLiveEvent } from "@/data/useLiveEvent";
import { useEspnLive, matchEspnBout, espnStateLabel } from "@/data/espnLive";
import { EspnCardDigest } from "./EspnCardDigest";
import { brtTime } from "@/data/eventTiming";
import { chooseEventSpotlight, spotlightCaption } from "@/lib/eventSpotlight";
import type { Bout } from "@/data/schema";
import type { LiveBout } from "@/data/liveSchema";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { Icon } from "@/components/ui/Icon";

function liveHeadline(bout: Bout, observation: LiveBout) {
  return {
    matchup: bout.a_name + " × " + bout.b_name,
    phase: observation.status === "in_progress" ? "Em andamento · round não informado"
      : observation.status === "round"
      ? "Round " + observation.round + (observation.clock ? " · " + observation.clock : "")
      : observation.status === "break" ? "Intervalo entre rounds" : "Atualização verificada",
  };
}

function verifiedMetric(a: number | null, b: number | null, label: string) {
  if (a == null || b == null) return null;
  return label + ": " + a + " × " + b;
}

/**
 * Automatically appears around a published UFC event on ANY site route.
 * A clock alone never declares a fight live; only useLiveEvent's verified,
 * fresh, identity-matched provider observation can enable the live badge.
 *
 * Desktop: hover/focus reveals contextual details.
 * Touch/keyboard: dedicated Details button toggles the same disclosure.
 */
export function LiveEventSpotlight() {
  const index = useData(api.events, "events");
  const [now, setNow] = useState(() => Date.now());
  const [openedOnRoute, setOpenedOnRoute] = useState<string | null>(null);
  const [suppressHover, setSuppressHover] = useState(false);
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const currentRoute = location.pathname + location.hash;
  const expanded = openedOnRoute === currentRoute;

  useEffect(() => {
    const update = () => setNow(Date.now());
    const interval = setInterval(update, 30_000);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("online", update);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("online", update);
    };
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpenedOnRoute(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpenedOnRoute(null); setSuppressHover(true); }
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [expanded]);

  const selection = chooseEventSpotlight(index.status === "ready" ? index.data : [], now);
  const detail = useData(
    () => selection ? api.event(selection.event.id) : Promise.resolve(null),
    "spotlight-event-" + (selection?.event.id ?? "none"),
  );
  const event = detail.status === "ready" ? detail.data : null;
  const feed = useLiveEvent(event);
  const espn = useEspnLive(event);
  if (!selection) return null;

  const { phase } = selection;
  const selected = selection.event;
  const validated = feed.status === "live";
  const playing = validated && event ? event.bouts
    .map((bout) => ({ bout, observation: feed.bouts.get(bout.id) }))
    .find(({ observation }) => observation?.status === "in_progress" || observation?.status === "round" || observation?.status === "break")
    : undefined;
  const bout = playing?.bout;
  const observation = playing?.observation;
  const espnActive = !playing ? espn.event?.bouts.find((item) =>
    item.state === "live" || item.state === "walkouts" || item.state === "break") : undefined;
  const espnMatched = espnActive && event
    ? event.bouts.find((item) => matchEspnBout([espnActive], item) !== null) : undefined;
  const headline = bout && observation ? liveHeadline(bout, observation) :
    espnActive ? {
      matchup: espnActive.fighters[0].name + " × " + espnActive.fighters[1].name,
      phase: espnStateLabel(espnActive) + " · ESPN, informação provisória",
    } : null;
  const destination = "/eventos/" + selected.id + "#noite-de-luta";
  const selectedBoutId = bout?.id ?? espnMatched?.id;
  const activeDestination = selectedBoutId
    ? "/eventos/" + selected.id + "?luta=" + selectedBoutId + "#noite-de-luta"
    : destination;
  const isLive = Boolean(playing || espnActive);
  const status = isLive ? "AO VIVO" : phase === "preview" ? "PRÓXIMO UFC" :
    phase === "results" ? "RESULTADOS" : "DIA DE UFC";
  const subtext = (headline?.phase && espnActive && espn.event
    ? headline.phase + " · " + espn.event.bouts.filter((item) => item.state === "final").length + "/" + espn.event.bouts.length + " encerradas"
    : headline?.phase) ??
    (phase === "preview" && selection.startUtc
      ? "Início anunciado às " + brtTime(selection.startUtc) + " (Brasília)"
      : validated ? "Fonte verificada · aguardando luta em andamento"
        : phase === "results" ? "Confira os resultados registrados"
          : "Acompanhamento do evento · sem luta ao vivo confirmada");
  const metrics = observation ? [
    verifiedMetric(observation.a.significant_strikes, observation.b.significant_strikes, "Golpes significativos"),
    verifiedMetric(observation.a.takedowns, observation.b.takedowns, "Quedas"),
    verifiedMetric(observation.a.knockdowns, observation.b.knockdowns, "Knockdowns"),
  ].filter((value): value is string => value !== null) : [];

  return (
    <div ref={rootRef} role="region" aria-label="Destaque da noite de luta"
      onMouseLeave={() => setSuppressHover(false)}
      className="group relative sticky top-16 z-30 border-b border-line bg-surface/95 shadow-[0_10px_30px_-28px_rgba(0,0,0,.8)] backdrop-blur-lg">
      <div className="container-page flex min-h-[3.75rem] min-w-0 items-center gap-2 py-2 sm:gap-3">
        <Link to={activeDestination} className="group/link flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1 outline-offset-2 hover:text-text sm:gap-4">
          <span className={"inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-black tracking-[.07em] sm:px-3 " +
            (isLive
              ? "border-side-a/45 bg-side-a/10 text-side-a"
              : "border-side-b/35 bg-side-b/10 text-text")}>
            <span aria-hidden="true" className={"size-2 rounded-full " +
              (isLive ? "bg-side-a motion-safe:animate-pulse" : "bg-side-b")} />
            {status}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-extrabold text-text sm:text-sm">
              {headline?.matchup ?? selected.name}
            </span>
            <span className="block truncate text-[11px] text-muted sm:text-xs">{subtext}</span>
          </span>
          <span className="hidden shrink-0 items-center gap-1 text-xs font-semibold text-muted transition-colors group-hover/link:text-text md:inline-flex">
            Ver Event Center <Icon name="chevronRight" size={15}/>
          </span>
        </Link>
        <button type="button" aria-expanded={expanded} aria-controls={id}
          aria-label={expanded ? "Fechar detalhes do acompanhamento" : "Detalhes do acompanhamento"}
          onClick={() => { setOpenedOnRoute(expanded ? null : currentRoute); setSuppressHover(expanded); }}
          className="press inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-line-soft px-3 text-xs font-semibold text-text hover:bg-hover">
          <span className="hidden sm:inline">Detalhes</span>
          <Icon name={expanded ? "close" : "chevronDown"} size={16}/>
        </button>
      </div>

      <div id={id} role="group" aria-label="Detalhes do evento em destaque"
        className={"border-t border-line-soft bg-surface shadow-[0_18px_36px_-24px_rgba(0,0,0,.7)] " +
          (expanded ? "block" : suppressHover ? "hidden" : "hidden lg:group-hover:block")}>
        <div className="container-page grid max-h-[65dvh] gap-4 overflow-y-auto py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:py-5">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-faint">{spotlightCaption(phase)}</p>
            <h2 className="mt-1 break-words text-base font-extrabold text-text">{selected.name}</h2>
            {playing && bout ? (
              <div className="mt-3 flex min-w-0 items-center gap-2.5 sm:gap-4">
                <FighterPhoto id={bout.a_id} name={bout.a_name} className="!size-10 !rounded-lg" />
                <span className="min-w-0 break-words text-xs font-bold text-text sm:text-sm">{bout.a_name}</span>
                <span className="shrink-0 text-xs font-black text-faint">VS</span>
                <span className="min-w-0 break-words text-xs font-bold text-text sm:text-sm">{bout.b_name}</span>
                <FighterPhoto id={bout.b_id} name={bout.b_name} className="!size-10 !rounded-lg" />
              </div>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {selected.main
                  ? selected.main.a_name + " × " + selected.main.b_name
                  : "Card em confirmação"}
                {selection.startUtc ? " · Início anunciado " + brtTime(selection.startUtc) + " (Brasília)" : ""}
              </p>
            )}
            {headline && <p className="mt-2 text-sm font-bold text-text">{headline.phase}</p>}
            {espn.event && <EspnCardDigest espn={espn.event} event={event}
              fetchedAt={espn.fetchedAt} delivery={espn.delivery} />}

            {espnActive && !playing && <p className="mt-2 text-xs text-muted">Placar ESPN atualizado automaticamente; status sujeito a atraso e revisão. Não constitui resultado oficial.</p>}
            {event && (
              <p className="mt-3 text-xs font-semibold text-muted">
                {event.bouts.length} {event.bouts.length === 1 ? "luta" : "lutas"} no card
                {event.bouts.some((item) => item.result) && " · " + event.bouts.filter((item) => item.result).length + " resultados publicados"}
              </p>
            )}
            {event && event.bouts.length > 0 && (
              <nav aria-label="Análises rápidas do evento" className="mt-4">
                <p className="text-[11px] font-bold uppercase tracking-[.12em] text-muted">Analisar confrontos</p>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                  {event.bouts.slice(0, 4).map((item) => {
                    const analyzable = !!item.a_id && !!item.b_id;
                    return (
                      <li key={item.id}>
                        <Link
                          to={analyzable ? `/comparar?a=${item.a_id}&b=${item.b_id}` : destination}
                          onClick={() => setOpenedOnRoute(null)}
                          className="corner-interactive-surface flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-lg border border-line-soft bg-bg/40 px-3 py-2 text-xs font-semibold text-text hover:border-accent/50 hover:bg-raised"
                          aria-label={analyzable ? `Analisar confronto: ${item.a_name} contra ${item.b_name}` : `Ver card: ${item.a_name} contra ${item.b_name}`}
                        >
                          <span className="min-w-0 break-words">{item.a_name} <span className="text-faint">×</span> {item.b_name}</span>
                          <Icon name="chevronRight" size={15} className="shrink-0 text-accent" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            )}
            {metrics.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                {metrics.map((metric) => <li key={metric}>{metric}</li>)}
              </ul>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-faint">
              {validated
                ? "Observações verificadas do provedor: " + feed.provider + ". Atualização automática, sujeita a disponibilidade e atraso."
                : espnActive
                  ? "ESPN · fonte complementar não oficial. Acompanhamento do card a cada 30 segundos; rounds e relógio apenas quando informados. Dados sujeitos a revisão."
                  : espn.event
                    ? "Placar ESPN disponível. Sem confronto em andamento confirmado. Atualização automática a cada 30 segundos."
                    : "Sem telemetria ao vivo homologada neste momento. A programação não indica que uma luta começou. Atualização automática ao conectar uma fonte autorizada."}
            </p>
          </div>
          <Link to={activeDestination} onClick={() => setOpenedOnRoute(null)}
            className="corner-action inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-xs font-bold text-on-accent hover:bg-accent-strong">
            Abrir noite de luta <Icon name="chevronRight" size={15}/>
          </Link>
        </div>
      </div>
    </div>
  );
}
