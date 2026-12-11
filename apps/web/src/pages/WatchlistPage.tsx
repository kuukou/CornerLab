import { Icon } from "@/components/ui/Icon";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import type { FightEvent } from "@/data/schema";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { FighterIdentity } from "@/components/fighter/FighterNickname";
import { WatchButton } from "@/components/fighter/WatchButton";
import { EmptyState, PageSkeleton, SectionHeader } from "@/components/ui/primitives";
import { fmt, weightClass } from "@/lib/format";
import { useWatchlist } from "@/lib/watchlist";
import { resolveFavorites, upcomingForWatched } from "@/lib/watchlistSelectors";

const MAX_EVENTS = 12;

function UpcomingWatched({ ids, names }: {
  ids: readonly string[];
  names: ReadonlyMap<string, string>;
}) {
  const events = useData(api.events, "watchlist-events");
  const [state, setState] = useState<{
    key: string;
    status: "loading" | "ready" | "error";
    data: FightEvent[];
    failed: number;
  }>({ key: "", status: "loading", data: [], failed: 0 });
  const identity = ids.join(",");
  const eventKey = events.status === "ready"
    ? events.data.filter((e) => e.status === "upcoming")
      .slice().sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))
      .slice(0, MAX_EVENTS).map((e) => e.id).join(",")
    : "";
  useEffect(() => {
    if (!identity || events.status !== "ready") return;
    const shortlist = events.data.filter((e) => e.status === "upcoming")
      .slice().sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))
      .slice(0, MAX_EVENTS);
    let active = true;
    const key = identity + ":" + eventKey;
    Promise.allSettled(shortlist.map((e) => api.event(e.id))).then((outcomes) => {
      if (!active) return;
      setState({
        key, status: "ready",
        data: outcomes.flatMap((outcome) => outcome.status === "fulfilled" ? [outcome.value] : []),
        failed: outcomes.filter((outcome) => outcome.status === "rejected").length,
      });
    });
    return () => { active = false; };
  }, [identity, eventKey, events]);
  if (events.status === "loading") return <p className="text-sm text-muted">Carregando eventos...</p>;
  if (events.status === "error") {
    return <p className="text-sm text-muted">Calendário temporariamente indisponível. Seus favoritos continuam salvos.</p>;
  }
  const currentKey = identity + ":" + eventKey;
  if (state.key !== currentKey) return <p className="text-sm text-muted">Verificando os próximos cards...</p>;
  if (state.status === "error") return <p className="text-sm text-muted">Não foi possível consultar os próximos cards.</p>;
  const matches = upcomingForWatched(state.data, ids);
  if (matches.length === 0) {
    return (
      <p className="text-sm leading-relaxed text-muted">
        Nenhuma luta dos seus favoritos foi encontrada nos próximos {Math.min(
          MAX_EVENTS, events.data.filter((e) => e.status === "upcoming").length,
        )} eventos consultados.
        {state.failed > 0 && " Alguns cards estavam indisponíveis."}
        {" "}Os anúncios estão sujeitos a mudanças.
      </p>
    );
  }
  return (
    <>
      <ul className="divide-y divide-line-soft">
        {matches.map((match) => (
          <li key={match.eventId + ":" + match.fighterId} className="corner-interactive-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border border-transparent px-3 py-4 hover:bg-hover">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold"><FighterIdentity id={match.fighterId} name={names.get(match.fighterId) ?? "Lutador acompanhado"} /><span className="text-faint">×</span><FighterIdentity id={match.opponentId} name={match.opponentName} /></div>
              <p className="mt-1 text-xs text-muted">
                {match.eventName} · {match.date ? fmt.date(match.date) : "Data a definir"}
                {match.titleFight ? " · Disputa de título" : ""}
              </p>
            </div>
            <Link
              to={match.opponentId
                ? "/comparar?a=" + match.fighterId + "&b=" + match.opponentId
                : "/eventos/" + match.eventId}
              className="corner-link-arrow group inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-bold text-accent hover:bg-accent/10"
            >
              {match.opponentId ? "Comparar" : "Ver evento"}
              <span className="corner-link-arrow-icon ml-1.5"><Icon name="chevronRight" size={15} /></span>
            </Link>
          </li>
        ))}
      </ul>
      {state.failed > 0 && (
        <p className="mt-3 text-xs text-muted">Aviso: {state.failed} cards não puderam ser carregados; a lista pode estar incompleta.</p>
      )}
      <p className="mt-3 text-xs text-faint">Consultamos no máximo {MAX_EVENTS} eventos futuros por visita. A lista não é uma notificação em tempo real.</p>
    </>
  );
}

export function WatchlistPage() {
  const favorites = useWatchlist();
  const roster = useData(api.fighters, "watchlist-roster");
  const resolved = useMemo(() =>
    roster.status === "ready" ? resolveFavorites(roster.data, favorites) : null,
  [roster, favorites]);

  if (roster.status === "loading") return <PageSkeleton />;
  return (
    <div className="container-page pt-10 sm:pt-12">
      <header className="corner-screen-intro">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-accent">Seu canto</p>
        <h1 className="text-4xl font-extrabold tracking-tight wdth-condensed sm:text-5xl">Watchlist</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          Acompanhe seus lutadores favoritos e os próximos confrontos em um só lugar.
          Sua seleção fica neste navegador. Entre no Meu Corner para fazer backup manual na sua conta e combinar favoritos entre dispositivos.
        </p>
      </header>

      {roster.status === "error" || !resolved ? (
        <div className="mt-10">
          <EmptyState title="Não foi possível carregar a base de lutadores">
            Os favoritos continuam salvos neste dispositivo; abra novamente quando os dados estiverem disponíveis.
          </EmptyState>
        </div>
      ) : favorites.length === 0 ? (
        <div className="mt-10">
          <EmptyState title="Nenhum lutador acompanhado" action={
            <Link to="/lutadores" className="text-sm font-semibold underline underline-offset-4">
              Encontrar lutadores
            </Link>
          }>
            Toque na estrela de um perfil ou do diretório para começar.
          </EmptyState>
        </div>
      ) : (
        <>
          <section className="mt-10" aria-label="Lutadores acompanhados">
            <SectionHeader
              title="Favoritos"
              description={favorites.length + " de 100 atletas — lista salva localmente"}
              action={<Link to="/lutadores" className="text-sm font-medium underline underline-offset-4">Adicionar atletas</Link>}
            />
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {resolved.found.map((fighter) => (
                <li key={fighter.id} className="corner-enter corner-interactive-surface corner-surface flex min-w-0 items-center gap-3 rounded-2xl border border-line p-3.5">
                  <FighterPhoto id={fighter.id} name={fighter.name} />
                  <div className="min-w-0 flex-1">
                    <Link to={"/lutadores/" + fighter.id} className="block truncate text-sm font-semibold underline-offset-4 hover:underline">
                      <FighterIdentity id={fighter.id} name={fighter.name} nickname={fighter.nickname} />
                    </Link>
                    <p className="mt-1 truncate text-xs text-muted">{weightClass(fighter.weight_class)}</p>
                  </div>
                  <WatchButton id={fighter.id} name={fighter.name} compact />
                </li>
              ))}
            </ul>
            {resolved.unavailable.length > 0 && (
              <p className="mt-3 text-xs text-muted">
                {resolved.unavailable.length} IDs salvos não estão mais no snapshot atual.
                Eles permanecem armazenados e podem voltar a aparecer com novas coletas.
              </p>
            )}
          </section>
          <section className="mt-12" aria-label="Próximas lutas dos favoritos">
            <SectionHeader title="Próximos confrontos" description="Apenas lutas anunciadas nos cards futuros disponíveis" />
            <UpcomingWatched
              ids={favorites}
              names={new Map(resolved.found.map((f) => [f.id, f.name]))}
            />
          </section>
        </>
      )}
      <Link to="/minha-conta" className="corner-action mt-8 inline-flex min-h-11 items-center rounded-xl border border-accent/30 bg-accent/5 px-5 text-sm font-bold hover:border-accent hover:bg-accent/10">Meu Corner · Backup e configurações</Link>
      <p className="mt-10 text-xs text-faint">
A página inicial mostra avisos sobre lutas anunciadas dos favoritos enquanto você navega no site; não são notificações push. Limpar os dados do navegador apaga a seleção local; backups exigem login e sincronização manual.
      </p>
    </div>
  );
}
