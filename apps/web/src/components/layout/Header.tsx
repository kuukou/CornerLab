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

/** Approved MMA artwork: actual uploaded art, not a redrawn approximation.
 * The compact layout uses the same octagon cropped from the approved image.
 * Explicit sizes reserve space and prevent layout shift.
 */
const BRAND_WIDE = `${import.meta.env.BASE_URL}brand/cornerlab-header.webp`;
const BRAND_MARK = `${import.meta.env.BASE_URL}brand/cornerlab-mark.webp`;

export function Logo() {
  const [wideFailed, setWideFailed] = useState(false);
  const [markFailed, setMarkFailed] = useState(false);

  return (
    <Link
      to="/"
      aria-label="CornerLab, página inicial"
      className="group inline-flex min-w-0 shrink-0 items-center rounded-lg focus-visible:outline-offset-4"
    >
      <span className="hidden shrink-0 sm:block">
        {wideFailed ? (
          <span className="flex min-h-[52px] items-center rounded-lg bg-[#090c14] px-3">
            <span className="text-xl font-black italic tracking-tight text-[#06a8fa]">CORNER</span>
            <span className="text-xl font-black italic tracking-tight text-[#ff283e]">LAB</span>
          </span>
        ) : (
          <img
            src={BRAND_WIDE}
            alt=""
            aria-hidden="true"
            width={620}
            height={129}
            loading="eager"
            decoding="async"
            onError={() => setWideFailed(true)}
            className="block h-auto w-[250px] max-w-none rounded-lg object-contain xl:w-[248px] 2xl:w-[260px]"
          />
        )}
      </span>
      <span className="flex min-w-0 shrink-0 items-center gap-1.5 sm:hidden">
        {markFailed ? (
          <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-[#334058] bg-[#090c14] text-sm font-black text-[#ff3451]">
            CL
          </span>
        ) : (
          <img
            src={BRAND_MARK}
            alt=""
            aria-hidden="true"
            width={128}
            height={128}
            loading="eager"
            decoding="async"
            onError={() => setMarkFailed(true)}
            className="block size-11 shrink-0 rounded-lg object-contain"
          />
        )}
        <span className="brand-mobile-wordmark min-w-0 whitespace-nowrap text-[clamp(.9rem,4.2vw,1.14rem)] font-black italic leading-none tracking-[-.055em]">
          <span className="text-[#05aaff]">CORNER</span>
          <span className="text-[#ff293e]">LAB</span>
        </span>
      </span>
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
        <nav aria-label="Principal" className="hidden h-full items-stretch gap-4 xl:flex xl:gap-6">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={navCls}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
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
            className="press inline-flex size-11 items-center justify-center rounded-xl border border-line text-muted transition-colors hover:border-accent/40 hover:bg-hover hover:text-text xl:hidden"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            aria-expanded={open}
            aria-controls="menu-mobile"
          >
            <Icon name={open ? "close" : "menu"} size={18} />
          </button>
        </div>
      </div>
      {open && (
        <nav id="menu-mobile" aria-label="Principal" className="corner-screen-intro border-t border-line-soft bg-surface/95 shadow-[0_22px_45px_-32px_rgb(0_0_0/.85)] xl:hidden">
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
            <li className="border-t border-line-soft pt-2 sm:hidden">
              <NavLink
                to="/minha-conta"
                className={({ isActive }) =>
                  "press flex min-h-12 items-center gap-3 rounded-xl border-l-2 px-4 text-sm font-semibold transition-colors " +
                  (isActive ? "border-accent bg-accent/10 text-text" : "border-transparent text-muted hover:bg-hover hover:text-text")
                }
              >
                <Icon name="user" size={18} className="shrink-0 text-accent" />
                Meu Corner
              </NavLink>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
