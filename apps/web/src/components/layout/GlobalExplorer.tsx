import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Icon } from "@/components/ui/Icon";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { createFighterSearchIndex, searchFighterIndex } from "@/lib/fighterSearch";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { useWatchlist } from "@/lib/watchlist";

const ROUTES = [
  { to: "/", label: "Início", detail: "Página inicial" },
  { to: "/eventos", label: "Eventos", detail: "Agenda e resultados" },
  { to: "/lutadores", label: "Lutadores", detail: "Perfis e estatísticas" },
  { to: "/comparar", label: "Comparar", detail: "Análise de confrontos" },
  { to: "/watchlist", label: "Favoritos", detail: "Watchlist e atletas acompanhados" },
  { to: "/minha-conta", label: "Meu Corner", detail: "Conta e preferências" },
  { to: "/laboratorio", label: "Data Lab", detail: "Dados e indicadores" },
  { to: "/metodologia", label: "Metodologia", detail: "Fontes e cálculos" },
] as const;
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();

function SearchResults({ query, onChoose, onFirstResult }: {
  query: string;
  onChoose: () => void;
  onFirstResult: (path: string | null) => void;
}) {
  const fighters = useData(api.fighters, "fighters");
  const events = useData(api.events, "events");
  const favorites = useWatchlist();
  const index = useMemo(() => createFighterSearchIndex(fighters.status === "ready" ? fighters.data : []), [fighters]);
  const q = normalize(query);
  const matchedFighters = useMemo(() => {
    if (fighters.status !== "ready") return [];
    if (q === "favoritos" || q === "favorito" || q === "watchlist") {
      return fighters.data.filter((fighter) => favorites.includes(fighter.id)).slice(0, 6);
    }
    return q.length >= 2 ? searchFighterIndex(index, query, 6) : [];
  }, [fighters, favorites, index, q, query]);
  const matchedEvents = useMemo(() => events.status === "ready" && q.length >= 2
    ? events.data.filter((event) => normalize(event.name + " " + (event.location ?? "") + " " +
        (event.main ? event.main.a_name + " " + event.main.b_name : "")).includes(q)).slice(0, 5)
    : [], [events, q]);
  const sections = useMemo(() => q.length >= 2 ? ROUTES.filter((route) =>
    normalize(route.label + " " + route.detail).includes(q)) : [], [q]);
  const first = matchedFighters[0] ? "/lutadores/" + matchedFighters[0].id
    : matchedEvents[0] ? "/eventos/" + matchedEvents[0].id
    : sections[0]?.to ?? null;

  useEffect(() => { onFirstResult(first); }, [first, onFirstResult]);
  const hasResults = matchedFighters.length + matchedEvents.length + sections.length > 0;
  return (
    <div id="corner-search-results" className="max-h-[min(65dvh,26rem)] overflow-y-auto p-2" aria-live="polite">
      {q.length < 2 ? (
        <div className="px-3 py-3 text-xs leading-relaxed text-muted">Busque lutadores, apelidos, eventos ou favoritos. Use Enter para abrir o primeiro resultado.</div>
      ) : (
        <>
          {matchedFighters.length > 0 && <p className="px-3 pb-1 pt-2 text-2xs font-bold uppercase tracking-widest text-faint">Lutadores {["favorito","favoritos","watchlist"].includes(q) ? "favoritos" : ""}</p>}
          {matchedFighters.map((fighter) => (
            <Link key={fighter.id} to={`/lutadores/${fighter.id}`} onClick={onChoose}
              className="flex min-h-12 items-center gap-3 rounded-lg px-3 py-2 hover:bg-hover focus-visible:bg-hover">
              <FighterPhoto id={fighter.id} name={fighter.name} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{fighter.name}</span>
                {fighter.nickname && <span className="block truncate text-xs text-muted">{fighter.nickname}</span>}</span>
              {favorites.includes(fighter.id) && <Icon name="star" size={14} className="text-accent" />}
            </Link>
          ))}
          {matchedEvents.length > 0 && <p className="px-3 pb-1 pt-3 text-2xs font-bold uppercase tracking-widest text-faint">Eventos</p>}
          {matchedEvents.map((event) => (
            <Link key={event.id} to={`/eventos/${event.id}`} onClick={onChoose}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-hover focus-visible:bg-hover">
              <Icon name="calendar" size={16} className="text-faint" />
              <span className="min-w-0 flex-1 truncate font-semibold">{event.name}</span>
            </Link>
          ))}
          {sections.length > 0 && <p className="px-3 pb-1 pt-3 text-2xs font-bold uppercase tracking-widest text-faint">Páginas</p>}
          {sections.map((route) => (
            <Link key={route.to} to={route.to} onClick={onChoose}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-hover focus-visible:bg-hover">
              <Icon name="chevronRight" size={15} className="text-faint" /><span>{route.label}</span>
            </Link>
          ))}
          {!hasResults && fighters.status !== "loading" && events.status !== "loading" &&
            <p className="px-3 py-5 text-sm text-muted">Nenhum resultado encontrado. Tente outro nome ou evento.</p>}
          {!hasResults && (fighters.status === "loading" || events.status === "loading") &&
            <p className="px-3 py-4 text-sm text-muted">Pesquisando na base...</p>}
        </>
      )}
    </div>
  );
}

/** Compact inline search: only the results list floats below the header, never a modal. */
export function GlobalExplorer() {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [firstResult, setFirstResult] = useState<string | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); setQuery(""); setFirstResult(null); };

  useEffect(() => {
    close();
  }, [location.pathname, location.search]);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") { setOpen(false); setQuery(""); return; }
      const typing = event.target instanceof HTMLElement &&
        (event.target.matches("input, textarea, select") || event.target.isContentEditable);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault(); setOpen(true);
      } else if (event.key === "/" && !typing && !event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault(); setOpen(true);
      }
    }
    function onPointer(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) { setOpen(false); }
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); };
  }, []);
  useEffect(() => { if (open) field.current?.focus(); }, [open]);

  return (
    <div ref={container} className="relative flex size-11 shrink-0 items-center">
      {!open ? (
        <button ref={trigger} type="button" onClick={() => setOpen(true)}
          aria-label="Pesquisar no CornerLab" title="Pesquisar · Ctrl+K" aria-expanded={false}
          className="press flex size-11 items-center justify-center rounded-xl text-muted hover:bg-hover hover:text-text">
          <Icon name="search" size={19} />
        </button>
      ) : (
        <div className="absolute right-0 top-0 z-40 flex h-11 w-[min(74vw,20rem)] items-center gap-1 rounded-xl border border-accent/40 bg-surface px-2 shadow-lg">
          <Icon name="search" size={16} className="shrink-0 text-accent" />
          <input ref={field} type="search" value={query} maxLength={80}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && firstResult) { navigate(firstResult); close(); }
              if (event.key === "Escape") { close(); trigger.current?.focus(); }
            }}
            aria-label="Buscar no CornerLab" aria-controls="corner-search-results"
            placeholder="Buscar..." className="w-full min-w-0 bg-transparent text-sm text-text outline-none placeholder:text-faint" />
          <button type="button" onClick={close} aria-label="Fechar busca"
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-text">
            <Icon name="close" size={15} />
          </button>
        </div>
      )}
      {open && (
        <div className="absolute right-0 top-[calc(100%+0.65rem)] z-50 w-[min(90vw,25rem)] overflow-hidden rounded-xl border border-line bg-surface shadow-2xl">
          <SearchResults query={query} onChoose={close} onFirstResult={setFirstResult} />
        </div>
      )}
    </div>
  );
}
