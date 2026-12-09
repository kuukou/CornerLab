import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { useTheme } from "@/app/theme";
import { Icon } from "@/components/ui/Icon";

const NAV = [
  { to: "/eventos", label: "Eventos" },
  { to: "/lutadores", label: "Lutadores" },
  { to: "/comparar", label: "Comparar" },
  { to: "/laboratorio", label: "Data Lab" },
  { to: "/watchlist", label: "Watchlist" },
  { to: "/metodologia", label: "Metodologia" },
];

export function Logo() {
  return (
    <Link to="/" className="group flex items-center gap-2.5" aria-label="CornerLab, página inicial">
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <path d="M3 18V3h15" fill="none" stroke="var(--c-side-a)" strokeWidth="3.2" strokeLinecap="square" />
        <path d="M18 9.5V18H9.5" fill="none" stroke="var(--c-side-b)" strokeWidth="3.2" strokeLinecap="square" />
      </svg>
      <span className="text-[1.15rem] font-bold tracking-tight wdth-condensed">CornerLab</span>
    </Link>
  );
}

export function Header() {
  const { theme, toggle } = useTheme();
  const location = useLocation();
  // O menu fica aberto só na rota em que foi aberto: navegar fecha automaticamente.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === location.pathname;

  const navCls = ({ isActive }: { isActive: boolean }) =>
    `relative flex h-full items-center text-sm transition-colors duration-150 ${
      isActive
        ? "text-text font-medium after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-accent"
        : "text-muted hover:text-text"
    }`;

  return (
    <header className="corner-topbar sticky top-0 z-30 border-b border-line-soft backdrop-blur-xl">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded-sm focus:bg-surface focus:px-3 focus:py-2 focus:text-sm"
      >
        Pular para o conteúdo
      </a>
      <div className="container-page flex h-15 items-center justify-between gap-6">
        <Logo />
        <nav aria-label="Principal" className="hidden h-full items-stretch gap-7 md:flex">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={navCls}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          <Link to="/minha-conta" className="inline-flex size-9 items-center justify-center rounded-sm border border-line text-accent sm:hidden" aria-label="Meu Corner e configurações"><span aria-hidden="true">★</span></Link>
          <Link
            to="/minha-conta"
            className="group relative hidden h-9 items-center gap-2 rounded-sm border border-line px-3 text-sm font-semibold text-text transition-all hover:border-accent hover:bg-hover sm:inline-flex"
            aria-label="Minha área e configurações"
          >
            <span aria-hidden="true" className="size-1.5 rounded-full bg-accent shadow-[0_0_10px_var(--c-accent)]" />
            Meu Corner
          </Link>
          <Link
            to="/entrar"
            className="inline-flex h-9 items-center rounded-sm px-2.5 text-sm font-medium text-muted transition-colors hover:bg-hover hover:text-text"
            aria-label="Entrar na conta pessoal"
          >
            Entrar
          </Link>
          <button
            type="button"
            onClick={toggle}
            className="inline-flex size-9 items-center justify-center rounded-sm text-muted transition-colors hover:bg-hover hover:text-text"
            aria-label={theme === "dark" ? "Usar tema claro" : "Usar tema escuro"}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} size={18} />
          </button>
          <button
            type="button"
            onClick={() => setOpenAt(open ? null : location.pathname)}
            className="inline-flex size-9 items-center justify-center rounded-sm text-muted transition-colors hover:bg-hover hover:text-text md:hidden"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            aria-expanded={open}
            aria-controls="menu-mobile"
          >
            <Icon name={open ? "close" : "menu"} size={18} />
          </button>
        </div>
      </div>
      {open && (
        <nav id="menu-mobile" aria-label="Principal" className="border-t border-line-soft md:hidden">
          <ul className="container-page py-2">
            {NAV.map((n) => (
              <li key={n.to}>
                <NavLink
                  to={n.to}
                  className={({ isActive }) =>
                    `flex h-12 items-center border-l-2 pl-4 text-base ${
                      isActive ? "border-accent text-text" : "border-transparent text-muted"
                    }`
                  }
                >
                  {n.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
