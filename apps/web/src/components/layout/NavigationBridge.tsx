import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Icon } from "@/components/ui/Icon";

interface Shortcut { to: string; label: string }

function contextFor(pathname: string, search: string): { parent: Shortcut; related: Shortcut[] } {
  const params = new URLSearchParams(search);
  if (pathname.startsWith("/lutadores/")) {
    const id = pathname.split("/")[2];
    return {
      parent: { to: "/lutadores", label: "Lutadores" },
      related: [
        { to: `/comparar?a=${encodeURIComponent(id ?? "")}`, label: "Comparar" },
        { to: "/eventos", label: "Eventos" },
      ],
    };
  }
  if (pathname.startsWith("/eventos/")) {
    return { parent: { to: "/eventos", label: "Eventos" }, related: [
      { to: "/lutadores", label: "Lutadores" },
      { to: "/comparar", label: "Comparar" },
    ] };
  }
  if (pathname === "/comparar") {
    const a = params.get("a");
    const b = params.get("b");
    const fighterId = a && /^[a-f0-9]{16}$/i.test(a) ? a : b && /^[a-f0-9]{16}$/i.test(b) ? b : null;
    return { parent: { to: "/lutadores", label: "Lutadores" }, related: [
      ...(fighterId ? [{ to: `/lutadores/${fighterId}`, label: "Ver perfil" }] : []),
      { to: "/eventos", label: "Eventos" },
    ] };
  }
  if (pathname === "/lutadores") {
    return { parent: { to: "/", label: "Início" }, related: [
      { to: "/comparar", label: "Comparar" },
      { to: "/eventos", label: "Eventos" },
    ] };
  }
  if (pathname === "/eventos") {
    return { parent: { to: "/", label: "Início" }, related: [
      { to: "/lutadores", label: "Lutadores" },
      { to: "/comparar", label: "Comparar" },
    ] };
  }
  if (pathname === "/watchlist" || pathname === "/minha-conta") {
    return { parent: { to: "/", label: "Início" }, related: [
      { to: pathname === "/watchlist" ? "/minha-conta" : "/watchlist", label: pathname === "/watchlist" ? "Meu Corner" : "Watchlist" },
      { to: "/lutadores", label: "Lutadores" },
    ] };
  }
  return { parent: { to: "/", label: "Início" }, related: [
    { to: "/eventos", label: "Eventos" },
    { to: "/lutadores", label: "Lutadores" },
  ] };
}

/** Internal history only: never send a deep-linked visitor back outside the app. */
export function NavigationBridge() {
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = useRef(location.pathname);
  const [hasInternalHistory, setHasInternalHistory] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "success" | "error">("idle");

  useEffect(() => {
    if (currentPath.current !== location.pathname) {
      currentPath.current = location.pathname;
      setHasInternalHistory(true);
    }
  }, [location.pathname]);

  if (location.pathname === "/") return null;

  const { parent, related } = contextFor(location.pathname, location.search);
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyStatus("success");
    } catch {
      setCopyStatus("error");
    }
  };
  const back = () => {
    if (hasInternalHistory) navigate(-1);
    else navigate(parent.to);
  };

  return (
    <nav aria-label="Navegação contextual" className="border-b border-line-soft bg-surface/40">
      <div className="container-page flex min-h-12 items-center gap-2 py-1.5">
        <button type="button" onClick={back}
          className="press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-semibold text-text transition-colors hover:border-accent/40 hover:bg-hover"
          aria-label={hasInternalHistory ? "Voltar à página anterior" : `Voltar para ${parent.label}`}>
          <Icon name="arrowLeft" size={16} />
          Voltar
        </button>
        <Link to="/" className="press inline-flex min-h-10 shrink-0 items-center rounded-lg px-2.5 text-xs font-semibold text-muted hover:bg-hover hover:text-text">
          Início
        </Link>
        <span className="h-4 w-px shrink-0 bg-line" aria-hidden="true" />
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]" aria-label="Páginas relacionadas">
          {related.map((link) => (
            <Link key={link.to} to={link.to}
              className="press inline-flex min-h-10 shrink-0 items-center rounded-lg px-2.5 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-text">
              {link.label}
            </Link>
          ))}
        </div>
        <button type="button" onClick={copyLink}
          className="press inline-flex min-h-10 shrink-0 items-center rounded-lg border border-line px-3 text-xs font-semibold text-muted hover:border-accent/40 hover:bg-hover hover:text-text"
          aria-label="Copiar link desta página">
          {copyStatus === "success" ? "Link copiado" : copyStatus === "error" ? "Não foi possível copiar" : "Compartilhar"}
        </button>
      </div>
    </nav>
  );
}
