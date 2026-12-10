import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useTheme } from "@/app/theme";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { FavoriteMatchupBuilder } from "@/components/fighter/FavoriteMatchupBuilder";
import { FavoriteMainEventRadar } from "@/components/fighter/FavoriteMainEventRadar";
import { WatchButton } from "@/components/fighter/WatchButton";
import { weightClass } from "@/lib/format";
import { activeWatchlistUid, importGuestFavorites, mergeWatched, readGuestFavorites, useWatchlist } from "@/lib/watchlist";
import { resolveFavorites } from "@/lib/watchlistSelectors";
import { currentUser, loadPublicAuthConfig, signOut, type PublicUser, type PublicAuthConfig } from "@/auth/firebaseAuth";

type Accent = "red" | "blue";
type Motion = "normal" | "reduced";
function stored(key: string, allowed: readonly string[], fallback: string): string {
  try {
    const value = localStorage.getItem(key);
    return value && allowed.includes(value) ? value : fallback;
  } catch { return fallback; }
}

export function AccountPage() {
  const { theme, toggle } = useTheme();
  const favorites = useWatchlist();
  const roster = useData(api.fighters, "account-roster");
  const [user, setUser] = useState<PublicUser | null>(null);
  const [cfg, setCfg] = useState<PublicAuthConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncBusy, setSyncBusy] = useState(false);
  const [guestImported, setGuestImported] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [syncError, setSyncError] = useState(false);
  const [accent, setAccent] = useState<Accent>(() => stored("cornerlab:accent", ["red", "blue"], "red") as Accent);
  const [motion, setMotion] = useState<Motion>(() => stored("cornerlab:motion", ["normal", "reduced"], "normal") as Motion);
  const resolved = useMemo(() =>
    roster.status === "ready" ? resolveFavorites(roster.data, favorites) : null,
  [roster, favorites]);

  useEffect(() => {
    let live = true;
    loadPublicAuthConfig().then(async (config) => {
      if (!live) return;
      setCfg(config);
      if (config) {
        const session = await currentUser(config);
        if (live) setUser(session);
      }
    }).catch(() => { if (live) setFeedback("Não foi possível consultar sua sessão."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  useEffect(() => { document.documentElement.dataset.accent = accent; }, [accent]);
  useEffect(() => { document.documentElement.dataset.motion = motion; }, [motion]);

  const saveAccent = (next: Accent) => {
    setAccent(next);
    try { localStorage.setItem("cornerlab:accent", next); } catch { /* applies only to this visit */ }
  };
  const saveMotion = (next: Motion) => {
    setMotion(next);
    try { localStorage.setItem("cornerlab:motion", next); } catch { /* applies only to this visit */ }
  };
  const guestCount = readGuestFavorites().length;
  const importGuest = () => {
    if (!user || activeWatchlistUid() !== user.uid) {
      setSyncError(true);
      setFeedback("A sessão ainda não foi identificada. Abra sua conta novamente.");
      return;
    }
    const result = importGuestFavorites(user.uid);
    setSyncError(!result);
    if (result) {
      setGuestImported(true);
      setFeedback(result.saved + " favoritos antigos importados para esta conta. " +
        "Para usar em outro dispositivo, clique em Sincronizar favoritos na nuvem.");
    } else setFeedback("Não foi possível importar os favoritos. Nada foi apagado.");
  };
  const sync = async () => {
    if (!cfg || !user || syncBusy || activeWatchlistUid() !== user.uid) return;
    setSyncBusy(true); setFeedback(""); setSyncError(false);
    try {
      // Route code stays small; Firestore is loaded only when explicitly requested.
      const { syncAccountWatchlist } = await import("@/auth/cloudWatchlist");
      const result = await syncAccountWatchlist(cfg, favorites, mergeWatched);
      setFeedback("Backup atualizado: " + result.total + " lutadores na sua conta." +
        (result.imported > 0 ? " " + result.imported + " recuperados da nuvem." : "") +
        (result.trimmed ? " Limite de 100 atingido; revise sua lista." : ""));
    } catch (cause) {
      setSyncError(true);
      setFeedback(cause instanceof Error ? cause.message : "Falha na sincronização. Seus favoritos locais foram preservados.");
    } finally { setSyncBusy(false); }
  };
  const exit = async () => {
    if (!cfg) return;
    try {
      await signOut(cfg);
      setUser(null); setFeedback("Sessão encerrada.");
    } catch { setFeedback("Não foi possível encerrar a sessão."); }
  };

  return (
    <div className="container-page pt-10 sm:pt-14">
      <div className="account-hero corner-screen-intro relative overflow-hidden rounded-3xl border border-line px-6 py-8 sm:px-10 sm:py-11">
        <p className="relative text-xs font-semibold uppercase tracking-[0.2em] text-accent">CORNERLAB / ESPAÇO PESSOAL</p>
        <h1 className="relative mt-3 text-4xl font-extrabold tracking-tight wdth-condensed sm:text-6xl">Meu Corner</h1>
        <p className="relative mt-3 max-w-xl text-sm leading-relaxed text-muted">
          Seu espaço para acompanhar atletas, guardar sua lista e personalizar a experiência de análise.
        </p>
        {loading ? <p className="relative mt-5 text-sm text-muted" role="status">Verificando sua conta...</p> :
          user ? <p className="relative mt-5 text-sm font-medium">
            <span className="mr-2 inline-block size-2 rounded-full bg-positive" aria-hidden="true" />
            Conectado como {user.displayName || user.email || "usuário"}.
          </p> : <div className="relative mt-6 flex flex-wrap gap-3">
            <Link to="/entrar" className="press rounded-sm bg-accent px-5 py-3 text-sm font-semibold text-on-accent hover:bg-accent-strong">Entrar na conta</Link>
            <Link to="/cadastro" className="press rounded-sm border border-line px-5 py-3 text-sm font-semibold hover:bg-hover">Criar conta</Link>
          </div>}
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="corner-interactive-surface stat-tile corner-surface rounded-2xl border border-line p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Acompanhando</p>
          <p className="mt-2 text-4xl font-extrabold num wdth-condensed text-accent">{favorites.length}</p>
          <p className="mt-1 text-xs text-faint">de 100 atletas disponíveis para acompanhar</p>
        </div>
        <div className="corner-interactive-surface stat-tile corner-surface rounded-2xl border border-line p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Perfil</p>
          <p className="mt-3 text-lg font-bold">{user ? "Conectado" : "Visitante"}</p>
          <p className="mt-1 text-xs text-faint">{user ? "Firebase Authentication" : "Entre para ativar backup na nuvem"}</p>
        </div>
        <div className="corner-interactive-surface stat-tile corner-surface rounded-2xl border border-line p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Sua experiência</p>
          <p className="mt-3 text-lg font-bold">{theme === "dark" ? "Modo escuro" : "Modo claro"}</p>
          <p className="mt-1 text-xs text-faint">Personalize cores e movimento abaixo</p>
        </div>
      </div>
      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.65fr)_minmax(18rem,1fr)]">
        <section className="min-w-0" aria-labelledby="account-watched">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-accent">SEU RADAR</p>
              <h2 id="account-watched" className="mt-1 text-2xl font-bold tracking-tight wdth-condensed">Lutadores acompanhados</h2>
            </div>
            <Link to="/lutadores" className="press min-h-11 rounded-xl border border-line px-4 py-2 text-sm font-bold hover:border-accent/40 hover:bg-hover">Explorar lutadores</Link>
          </div>
          {roster.status === "loading" && <p className="text-sm text-muted">Carregando seus atletas...</p>}
          {roster.status === "error" && <p className="text-sm text-muted">A lista de atletas está indisponível. Seus IDs salvos não foram apagados.</p>}
          {resolved && resolved.found.length === 0 && <div className="rounded-lg border border-dashed border-line p-8 text-center">
            <p className="text-lg font-semibold">Seu radar está vazio</p>
            <p className="mt-2 text-sm text-muted">Abra o perfil de um lutador e toque em Acompanhar. Ele aparecerá aqui.</p>
            <Link to="/lutadores" className="mt-4 inline-block text-sm font-semibold text-accent underline underline-offset-4">Encontrar atletas</Link>
          </div>}
          {resolved && resolved.found.length > 0 && <ul className="grid gap-3 sm:grid-cols-2">
            {resolved.found.slice(0, 12).map((fighter) => <li key={fighter.id} className="corner-interactive-surface corner-surface flex items-center gap-3 rounded-2xl border border-line p-3.5">
              <FighterPhoto id={fighter.id} name={fighter.name} />
              <div className="min-w-0 flex-1">
                <Link to={"/lutadores/" + fighter.id} className="block truncate text-sm font-semibold hover:text-accent">{fighter.name}</Link>
                <p className="mt-1 truncate text-xs text-muted">{weightClass(fighter.weight_class)}</p>
              </div>
              <WatchButton id={fighter.id} name={fighter.name} compact />
            </li>)}
          </ul>}
          {resolved && resolved.found.length >= 2 && (
            <FavoriteMatchupBuilder key={resolved.found.map((f) => f.id).join(",")} fighters={resolved.found} />
          )}
          {resolved && resolved.found.length > 0 && (
            <FavoriteMainEventRadar ids={resolved.found.map((f) => f.id)} />
          )}
          {favorites.length > 12 && <Link to="/watchlist" className="mt-5 inline-block text-sm text-accent underline underline-offset-4">Ver todos os {favorites.length} favoritos</Link>}
          <div className="corner-surface mt-7 rounded-2xl border border-line p-5 sm:p-6">
            <h3 className="text-lg font-semibold">Backup da Watchlist</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Sua lista é separada por conta neste navegador. O backup manual combina apenas os
              favoritos desta conta com os que ela já possui na nuvem. Favoritos antigos de visitante
              não são importados automaticamente.
            </p>
            {user && guestCount > 0 && !guestImported && (
              <div className="mt-4 rounded-md border border-line bg-bg/60 p-4">
                <p className="text-sm font-semibold">Favoritos antigos encontrados: {guestCount}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Estes atletas foram acompanhados antes da separação de contas. Importe-os somente
                  se forem seus. A lista de visitante será preservada, sem compartilhamento automático.
                </p>
                <button type="button" onClick={importGuest} disabled={syncBusy}
                  className="press mt-3 rounded-sm border border-accent px-3 py-2 text-sm font-semibold hover:bg-hover disabled:opacity-40">
                  Importar {guestCount} favoritos antigos para minha conta
                </button>
              </div>
            )}
            <button type="button" disabled={!user || !cfg || syncBusy} onClick={sync}
              className="corner-action press mt-4 min-h-12 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-40">
              {syncBusy ? "Sincronizando..." : "Sincronizar favoritos na nuvem"}
            </button>
            {!user && <p className="mt-3 text-xs text-faint">Faça login para habilitar o backup.</p>}
            {feedback && <p className={"mt-3 text-sm " + (syncError ? "text-negative" : "text-muted")} role="status">{feedback}</p>}
          </div>
        </section>
        <section aria-labelledby="account-settings" className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">PERSONALIZAÇÃO</p>
          <h2 id="account-settings" className="mt-1 text-2xl font-bold tracking-tight wdth-condensed">Configurações</h2>
          <div className="corner-surface mt-4 grid gap-5 rounded-2xl border border-line p-5 sm:p-6">
            <div>
              <p className="text-sm font-semibold">Tema</p>
              <p className="mt-1 text-xs text-muted">Ajusta a aparência de todas as páginas.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { if (theme !== "dark") toggle(); }}
                  aria-pressed={theme === "dark"} className={"press min-h-12 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors " + (theme === "dark" ? "corner-filter-active border-accent bg-side-a-soft" : "border-line hover:border-accent/40 hover:bg-hover")}>Escuro</button>
                <button type="button" onClick={() => { if (theme !== "light") toggle(); }}
                  aria-pressed={theme === "light"} className={"press min-h-12 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors " + (theme === "light" ? "corner-filter-active border-accent bg-side-a-soft" : "border-line hover:border-accent/40 hover:bg-hover")}>Claro</button>
              </div>
            </div>
            <div className="border-t border-line-soft pt-4">
              <p className="text-sm font-semibold">Cor de destaque</p>
              <p className="mt-1 text-xs text-muted">Altere a energia visual, sem mudar os dados.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" aria-pressed={accent === "red"} onClick={() => saveAccent("red")}
                  className={"press flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors " + (accent === "red" ? "corner-filter-active border-accent bg-side-a-soft" : "border-line hover:border-accent/40 hover:bg-hover")}>
                  <span className="size-3 rounded-full bg-[#f04b55]" /> Vermelho
                </button>
                <button type="button" aria-pressed={accent === "blue"} onClick={() => saveAccent("blue")}
                  className={"press flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors " + (accent === "blue" ? "corner-filter-active border-accent bg-side-a-soft" : "border-line hover:border-accent/40 hover:bg-hover")}>
                  <span className="size-3 rounded-full bg-[#568ff2]" /> Azul
                </button>
              </div>
            </div>
            <div className="border-t border-line-soft pt-4">
              <p className="text-sm font-semibold">Animações</p>
              <p className="mt-1 text-xs text-muted">Desative os movimentos se preferir menos efeitos.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(["normal", "reduced"] as const).map((mode) => <button key={mode} type="button" aria-pressed={motion === mode}
                  onClick={() => saveMotion(mode)}
                  className={"press min-h-12 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors " + (motion === mode ? "corner-filter-active border-accent bg-side-a-soft" : "border-line hover:border-accent/40 hover:bg-hover")}>
                  {mode === "normal" ? "Ativadas" : "Reduzidas"}
                </button>)}
              </div>
            </div>
            <p className="border-t border-line-soft pt-4 text-xs leading-relaxed text-faint">
              Aparência salva neste dispositivo. Cada conta mantém favoritos locais separados; a sincronização da Watchlist é manual, não envia notificações
              e não concede acesso a dados privados de outros usuários.
            </p>
          </div>
          {user && <button type="button" onClick={exit} className="press mt-5 min-h-11 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold hover:border-accent/40 hover:bg-hover">Sair da conta</button>}
        </section>
      </div>
    </div>
  );
}
