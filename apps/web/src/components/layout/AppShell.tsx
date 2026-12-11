import { useEffect } from "react";
import { Link, Outlet, ScrollRestoration, useLocation } from "react-router";
import { setWatchlistScope } from "@/lib/watchlist";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { fmt } from "@/lib/format";
import { Header, Logo } from "./Header";
import { NavigationBridge } from "./NavigationBridge";
import { LiveEventSpotlight } from "@/components/live/LiveEventSpotlight";

export function AppShell() {
  const manifest = useData(api.manifest, "manifest");
  const location = useLocation();
  const isFixture = manifest.status === "ready" && manifest.data.is_fixture;

  useEffect(() => {
    let live = true;
    let unsubscribe: (() => void) | undefined;
    // Firebase is dynamically imported to keep the public data pages usable
    // when authentication is unavailable. Watchlist writes remain locked until
    // a guest or verified-account identity is determined.
    import("@/auth/firebaseAuth").then(async ({ loadPublicAuthConfig, observeAccount }) => {
      const config = await loadPublicAuthConfig();
      if (!live) return;
      if (!config) {
        setWatchlistScope(null);
        return;
      }
      const stop = await observeAccount(config, (user) => {
        if (live) setWatchlistScope(user?.uid ?? null);
      });
      if (live) unsubscribe = stop;
      else stop();
    }).catch(() => { if (live) setWatchlistScope(null); });
    return () => { live = false; unsubscribe?.(); };
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <LiveEventSpotlight />
      <NavigationBridge />
      {isFixture && (
        <div role="note" className="border-b border-line-soft bg-surface">
          <p className="container-page flex items-center gap-2.5 py-2 text-xs text-muted">
            <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
            Dados de demonstração. Lutadores e números desta versão são fictícios e servem apenas para
            revisar a interface.
          </p>
        </div>
      )}
      <main id="conteudo" className="flex-1">
        {/* Uma única transição de página: a troca de rota é o momento de movimento do site. */}
        <div key={location.pathname} className="animate-page">
          <Outlet />
        </div>
      </main>
      <footer className="mt-24 border-t border-line-soft">
        <div className="container-page flex flex-col gap-6 py-10 text-sm text-muted md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-3 text-xs leading-relaxed text-faint">
              Projeto independente, sem vínculo com o UFC ou a Zuffa. Estatísticas de fontes públicas, com
              origem e data de coleta em cada página.
            </p>
          </div>
          <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-2 text-xs sm:gap-x-10">
            <dt className="text-faint">Última atualização</dt>
            <dd className="num text-muted">
              {manifest.status === "ready" ? fmt.date(manifest.data.generated_at.slice(0, 10)) : "—"}
            </dd>
            <dt className="text-faint">Fonte</dt>
            <dd className="min-w-0 break-words text-muted">
              {manifest.status === "ready" ? manifest.data.sources.map((s) => s.name).join(", ") : "—"}
            </dd>
            <dt className="text-faint">Método</dt>
            <dd>
              <Link to="/metodologia" className="text-muted underline-offset-4 hover:text-text hover:underline">
                Como calculamos
              </Link>
            </dd>
            <dt className="text-faint">Imagens</dt>
            <dd>
              <Link to="/metodologia#imagens" className="text-muted underline-offset-4 hover:text-text hover:underline">
                Créditos e licenças
              </Link>
            </dd>
          </dl>
        </div>
        <div className="container-page flex flex-wrap items-center justify-between gap-4 border-t border-line-soft py-5 text-xs text-faint">
          <span>© {new Date().getFullYear()} CornerLab</span>
          <a
            href="https://github.com/kuukou"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-baseline gap-1.5 transition-colors hover:text-muted"
            aria-label="Desenvolvido por ASR (abre o GitHub do autor)"
          >
            Desenvolvido por
            <span className="font-bold tracking-wide text-muted wdth-condensed transition-colors group-hover:text-accent">
              ASR
            </span>
          </a>
        </div>
      </footer>
      <ScrollRestoration />
    </div>
  );
}
