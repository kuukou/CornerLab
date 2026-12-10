import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { useTheme } from "@/app/theme";
import { Icon, type IconName } from "@/components/ui/Icon";

const NAV = [
  { to: "/eventos", label: "Eventos", icon: "calendar" },
  { to: "/lutadores", label: "Lutadores", icon: "users" },
  { to: "/comparar", label: "Comparar", icon: "swap" },
  { to: "/laboratorio", label: "Data Lab", icon: "chart" },
  { to: "/watchlist", label: "Watchlist", icon: "star" },
  { to: "/metodologia", label: "Metodologia", icon: "book" },
] satisfies { to: string; label: string; icon: IconName }[];

export function Logo() {
  return (
    <Link to="/" className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-offset-4" aria-label="CornerLab, página inicial">
      <svg className="transition-transform duration-300 ease-out group-hover:rotate-[-5deg]" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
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
    `group relative flex h-full items-center text-sm font-medium transition-colors duration-200 after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:origin-left after:bg-accent after:transition-transform after:duration-200 ${
      isActive
        ? "text-text after:scale-x-100"
        : "text-muted after:scale-x-0 hover:text-text hover:after:scale-x-100"
    }`;

  return (
    <header className="corner-topbar sticky top-0 z-30 border-b border-line-soft backdrop-blur-xl">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded-sm focus:bg-surface focus:px-3 focus:py-2 focus:text-sm"
      >
        Pular para o conteúdo
      </a>
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Principal" className="hidden h-full items-stretch gap-4 lg:flex xl:gap-7">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={navCls}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <Link to="/minha-conta" className="press inline-flex size-11 items-center justify-center rounded-xl border border-line text-accent sm:hidden" aria-label="Meu Corner e configurações"><Icon name="user" size={19} /></Link>
          <Link
            to="/minha-conta"
            className="corner-interactive-surface group relative hidden min-h-11 items-center gap-2 rounded-xl border border-line px-3.5 text-sm font-semibold text-text hover:bg-hover sm:inline-flex"
            aria-label="Minha área e configurações"
          >
            <Icon name="user" size={17} className="text-accent" />
            Meu Corner
          </Link>
          <button
            type="button"
            onClick={toggle}
            className="press inline-flex size-11 items-center justify-center rounded-xl text-muted transition-colors hover:bg-hover hover:text-text"
            aria-label={theme === "dark" ? "Usar tema claro" : "Usar tema escuro"}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} size={18} />
          </button>
          <button
            type="button"
            onClick={() => setOpenAt(open ? null : location.pathname)}
            className="press inline-flex size-11 items-center justify-center rounded-xl border border-line text-muted transition-colors hover:border-accent/40 hover:bg-hover hover:text-text lg:hidden"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            aria-expanded={open}
            aria-controls="menu-mobile"
          >
            <Icon name={open ? "close" : "menu"} size={18} />
          </button>
        </div>
      </div>
      {open && (
        <nav id="menu-mobile" aria-label="Principal" className="corner-screen-intro border-t border-line-soft bg-surface/95 shadow-[0_22px_45px_-32px_rgb(0_0_0/.85)] lg:hidden">
          <ul className="container-page grid gap-1 py-3 sm:grid-cols-2">
            {NAV.map((n) => (
              <li key={n.to}>
                <NavLink
                  to={n.to}
                  className={({ isActive }) =>
                    `press flex min-h-12 items-center gap-3 rounded-xl border-l-2 px-4 text-sm font-semibold transition-colors ${
                      isActive ? "border-accent bg-accent/10 text-text" : "border-transparent text-muted hover:bg-hover hover:text-text"
                    }`
                  }
                >
                  <Icon name={n.icon} size={18} className="shrink-0 opacity-75" />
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
