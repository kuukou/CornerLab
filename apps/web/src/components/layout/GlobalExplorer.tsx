import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/Icon";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { createFighterSearchIndex, searchFighterIndex } from "@/lib/fighterSearch";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";

const ROUTES = [
  { to: "/", label: "Início", detail: "Agenda e evento em destaque" },
  { to: "/eventos", label: "Eventos", detail: "Cards, resultados e próximas lutas" },
  { to: "/lutadores", label: "Lutadores", detail: "Pesquisar atletas e perfis" },
  { to: "/comparar", label: "Comparar", detail: "Fight IQ e análise de confronto" },
  { to: "/watchlist", label: "Watchlist", detail: "Atletas acompanhados" },
  { to: "/minha-conta", label: "Meu Corner", detail: "Preferências e conta" },
  { to: "/laboratorio", label: "Data Lab", detail: "Fontes e indicadores" },
  { to: "/metodologia", label: "Metodologia", detail: "Origem e interpretação dos dados" },
] as const;
const KEY = "cornerlab:recent-pages:v1";
const MAX_RECENT = 5;
type Visited = { to: string; label: string };

function safePath(raw: string): boolean {
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || raw.length > 300) return false;
  const url = new URL(raw, "https://cornerlab.invalid");
  return url.origin === "https://cornerlab.invalid" &&
    (ROUTES.some((r) => r.to === url.pathname) ||
      /^\/(lutadores|eventos)\/[a-zA-Z0-9_-]{1,80}$/.test(url.pathname));
}

function titleFor(pathname: string): string {
  if (pathname.startsWith("/lutadores/")) return "Perfil de lutador";
  if (pathname.startsWith("/eventos/")) return "Detalhes do evento";
  return ROUTES.find((r) => r.to === pathname)?.label ?? "Página";
}

function readRecent(): Visited[] {
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((v): v is Visited => !!v && typeof v.to === "string" &&
      typeof v.label === "string" && safePath(v.to)).slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

/** Lazy-mounted lookup: the fighters snapshot is fetched only when search opens. */
function FighterSuggestions({ query, onChoose, onFirstResult }: {
  query: string;
  onChoose: () => void;
  onFirstResult: (path: string | null) => void;
}) {
  const state = useData(api.fighters, "fighters");
  const index = useMemo(
    () => createFighterSearchIndex(state.status === "ready" ? state.data : []),
    [state],
  );
  const matches = useMemo(() => query.trim().length >= 2
    ? searchFighterIndex(index, query, 6)
    : [], [index, query]);

  useEffect(() => {
    onFirstResult(matches[0] ? `/lutadores/${matches[0].id}` : null);
  }, [matches, onFirstResult]);

  if (query.trim().length < 2) return null;
  return (
    <section aria-label="Lutadores encontrados">
      <p className="px-3 py-2 text-2xs font-bold uppercase tracking-widest text-faint">Lutadores</p>
      {state.status === "loading" && <p role="status" className="px-3 py-2 text-xs text-muted">Buscando lutadores...</p>}
      {state.status === "error" && <p role="status" className="px-3 py-2 text-xs text-muted">Busca de lutadores indisponível. As seções continuam acessíveis.</p>}
      {state.status === "ready" && matches.length === 0 && (
        <p className="px-3 py-2 text-xs text-muted">Nenhum lutador com esse nome ou apelido na base.</p>
      )}
      {matches.map((fighter) => (
        <Link key={fighter.id} to={`/lutadores/${fighter.id}`} onClick={onChoose}
          className="flex min-h-14 items-center gap-3 rounded-lg px-3 py-2 hover:bg-hover focus-visible:bg-hover">
          <FighterPhoto id={fighter.id} name={fighter.name} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-text">{fighter.name}</span>
            {fighter.nickname && <span className="block truncate text-xs text-muted">{fighter.nickname}</span>}
          </span>
          <Icon name="chevronRight" size={16} className="shrink-0 text-faint" />
        </Link>
      ))}
    </section>
  );
}

/** Searchable site-wide action menu, with session-only recent pages. */
export function GlobalExplorer() {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [firstFighter, setFirstFighter] = useState<string | null>(null);
  const recent = readRecent();
  const field = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const to = location.pathname + location.search;
    if (!safePath(to)) return;
    const updated = [{ to, label: titleFor(location.pathname) }, ...readRecent().filter((v) => v.to !== to)].slice(0, MAX_RECENT);
    try { sessionStorage.setItem(KEY, JSON.stringify(updated)); } catch { /* storage optional */ }
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setQuery("");
        return;
      }
      const isTyping = event.target instanceof HTMLElement &&
        (event.target.matches("input, textarea, select") || event.target.isContentEditable);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
        setQuery("");
      } else if (event.key === "/" && !isTyping && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", onKeys);
    return () => document.removeEventListener("keydown", onKeys);
  }, []);

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  const close = () => { setOpen(false); setQuery(""); setFirstFighter(null); };

  const results = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("pt-BR");
    return ROUTES.filter((route) => !q || (route.label + " " + route.detail)
      .toLocaleLowerCase("pt-BR").includes(q));
  }, [query]);
  const recentResults = recent.filter((page) => page.to !== location.pathname + location.search &&
    (!query || page.label.toLocaleLowerCase("pt-BR").includes(query.trim().toLocaleLowerCase("pt-BR"))));

  return (
    <>
      <button ref={trigger} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
        aria-expanded={open} aria-controls="corner-explorer"
        className="press inline-flex size-11 items-center justify-center rounded-xl border border-line text-muted transition-colors hover:border-accent/40 hover:bg-hover hover:text-text sm:w-auto sm:gap-2 sm:px-3"
        aria-label="Explorar páginas e ações (Ctrl+K)" title="Explorar CornerLab · Ctrl+K">
        <Icon name="search" size={17} />
        <span className="hidden text-xs font-semibold sm:inline">Explorar</span>
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[80] flex items-start justify-center bg-black/65 px-3 pt-[min(14vh,7rem)] backdrop-blur-sm"
          onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
          <div ref={dialog} id="corner-explorer" role="dialog" aria-modal="true" aria-label="Explorar CornerLab"
            onKeyDown={(event) => {
              if (event.key !== "Tab") return;
              const focusable = Array.from(dialog.current?.querySelectorAll<HTMLElement>('input, button, a[href]') ?? []);
              const first = focusable[0], last = focusable.at(-1);
              if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
              else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
            }}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
            <div className="flex items-center gap-2 border-b border-line-soft p-3">
              <Icon name="search" size={18} className="shrink-0 text-accent" />
              <input ref={field} type="search" value={query} maxLength={80}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (firstFighter || results[0])) {
                    event.preventDefault();
                    trigger.current?.focus();
                    setOpen(false);
                    navigate(firstFighter ?? results[0]!.to);
                  }
                }}
                className="min-h-11 min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-faint"
                placeholder="Digite o nome do lutador..." aria-label="Buscar no CornerLab" />
              <button type="button" onClick={() => { setOpen(false); trigger.current?.focus(); }}
                className="min-h-10 rounded-lg border border-line px-3 text-xs font-semibold text-muted hover:text-text">
                Fechar
              </button>
            </div>
            <div className="max-h-[min(65vh,27rem)] overflow-y-auto p-2">
              <FighterSuggestions query={query} onChoose={close} onFirstResult={setFirstFighter} />
              <p className="px-3 py-2 text-2xs font-bold uppercase tracking-widest text-faint">Ir para</p>
              {results.map((route, index) => (
                <Link key={route.to} to={route.to} data-result={index === 0 ? "primary" : undefined}
                  onClick={() => close()}
                  className="flex min-h-12 items-center justify-between gap-3 rounded-lg px-3 py-2 hover:bg-hover focus-visible:bg-hover">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-text">{route.label}</span>
                    <span className="block truncate text-xs text-muted">{route.detail}</span>
                  </span>
                  <Icon name="chevronRight" size={16} className="shrink-0 text-faint" />
                </Link>
              ))}
              {recentResults.length > 0 && (
                <>
                  <p className="mt-2 border-t border-line-soft px-3 py-3 text-2xs font-bold uppercase tracking-widest text-faint">Visitados nesta sessão</p>
                  {recentResults.map((page) => (
                    <Link key={page.to} to={page.to} onClick={() => setOpen(false)}
                      className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:bg-hover hover:text-text">
                      <span className="truncate">{page.label}</span>
                      <Icon name="chevronRight" size={16} />
                    </Link>
                  ))}
                </>
              )}
              {results.length === 0 && recentResults.length === 0 && (
                <p role="status" className="px-3 py-6 text-sm text-muted">Nenhuma seção encontrada. Tente outro termo.</p>
              )}
            </div>
            <p className="border-t border-line-soft px-4 py-2.5 text-xs text-faint">Ctrl+K ou / para abrir · Esc para fechar · Enter para acessar</p>
          </div>
        </div>
      , document.body)}
    </>
  );
}
