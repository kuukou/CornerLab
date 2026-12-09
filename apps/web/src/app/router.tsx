import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter } from "react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageSkeleton } from "@/components/ui/primitives";
import { HomePage } from "@/pages/HomePage";
import { NotFoundPage } from "@/pages/NotFoundPage";

// Páginas secundárias em chunks separados (code splitting).
const FighterPage = lazy(() => import("@/pages/FighterPage").then((m) => ({ default: m.FighterPage })));
const FightersPage = lazy(() => import("@/pages/FightersPage").then((m) => ({ default: m.FightersPage })));
const ComparePage = lazy(() => import("@/pages/ComparePage").then((m) => ({ default: m.ComparePage })));
const EventsPage = lazy(() => import("@/pages/EventsPage").then((m) => ({ default: m.EventsPage })));
const EventPage = lazy(() => import("@/pages/EventsPage").then((m) => ({ default: m.EventPage })));
const MethodologyPage = lazy(() => import("@/pages/MethodologyPage").then((m) => ({ default: m.MethodologyPage })));
const WatchlistPage = lazy(() => import("@/pages/WatchlistPage").then((m) => ({ default: m.WatchlistPage })));
const DataLabPage = lazy(() => import("@/pages/DataLabPage").then((m) => ({ default: m.DataLabPage })));
const AccountPage = lazy(() => import("@/pages/AccountPage").then((m) => ({ default: m.AccountPage })));
const LoginPage = lazy(() => import("@/pages/LoginPage").then((m) => ({ default: m.LoginPage })));

const s = (node: ReactNode) => <Suspense fallback={<PageSkeleton />}>{node}</Suspense>;

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <NotFoundPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "lutadores", element: s(<FightersPage />) },
      { path: "lutadores/:id", element: s(<FighterPage />) },
      { path: "comparar", element: s(<ComparePage />) },
      { path: "watchlist", element: s(<WatchlistPage />) },
      { path: "minha-conta", element: s(<AccountPage />) },
      { path: "laboratorio", element: s(<DataLabPage />) },
      { path: "eventos", element: s(<EventsPage />) },
      { path: "eventos/:id", element: s(<EventPage />) },
      { path: "metodologia", element: s(<MethodologyPage />) },
      { path: "entrar", element: s(<LoginPage />) },
      { path: "cadastro", element: s(<LoginPage />) },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
], { basename: import.meta.env.BASE_URL.replace(/\/$/, "") || "/" });
