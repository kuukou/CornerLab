import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { EventSummary } from "@/data/schema";
import { FeaturedPanel, QuickAccess, UpcomingList } from "./HomePage";
import { EventRow } from "./EventsPage";

vi.mock("@/components/fighter/FighterPhoto", () => ({
  FighterPhoto: ({ name }: { name: string }) => <span role="img" aria-label={`Foto de ${name}`}>Foto</span>,
}));

const summary = (id: string, name: string, date: string, withMain = true): EventSummary => ({
  id, name, date, location: "Las Vegas, Nevada",
  status: "upcoming", bout_count: 12,
  main: withMain ? {
    a_id: "aaaaaaaaaaaaaaaa", a_name: "Charles Oliveira",
    b_id: "bbbbbbbbbbbbbbbb", b_name: "Max Holloway",
    weight_class: "Lightweight", title_fight: false, result: null,
  } : null,
});
const featured = summary("1111111111111111", "UFC Demo", "2099-01-07");
afterEach(cleanup);

describe("visible home and event navigation redesign", () => {
  it("starts with event information instead of an oversized promotional slogan", () => {
    const source = readFileSync(resolve(process.cwd(), "src/pages/HomePage.tsx"), "utf8");
    expect(source).not.toContain("A luta começa aqui.");
    expect(source).not.toContain("Eventos, confrontos e estatísticas em uma experiência feita para explorar.");
    expect(source).not.toContain("text-[clamp(2.4rem,5.5vw,4.8rem)]");
    expect(source).toContain("<FeaturedPanel e={featured} />");
  });
  it("alinha o encontro vermelho/azul ao mesmo grid do hero no desktop", () => {
    const source = readFileSync(resolve(process.cwd(), "src/pages/HomePage.tsx"), "utf8");
    expect(source).toContain("lg:grid-cols-[minmax(0,.95fr)_minmax(0,1.05fr)]");
    expect(source).toContain('top-0 grid h-1 grid-cols-2 overflow-hidden lg:grid-cols-[minmax(0,.95fr)_minmax(0,1.05fr)]');
    expect(source).not.toContain('className="w-1/2 bg-side-a"');
  });

  it("makes the main bout and both decisions immediately visible in a side-by-side feature", () => {
    render(<MemoryRouter><FeaturedPanel e={featured} /></MemoryRouter>);
    const feature = screen.getByRole("article", { name: "Evento em destaque" });
    expect(feature.querySelector('[class*="lg:grid-cols-"]')).not.toBeNull();
    expect(within(feature).getByRole("heading", { level: 1, name: "UFC Demo" })).toBeInTheDocument();
    expect(feature).not.toHaveTextContent("A luta começa aqui.");
    expect(within(feature).getByRole("link", { name: /Explorar card/ }))
      .toHaveAttribute("href", "/eventos/1111111111111111");
    expect(within(feature).getByRole("link", { name: /Análise Fight IQ/ }))
      .toHaveAttribute("href", "/comparar?a=aaaaaaaaaaaaaaaa&b=bbbbbbbbbbbbbbbb");
    expect(within(feature).getAllByRole("img")).toHaveLength(2);
    expect(within(feature).getByText("Luta principal")).toBeInTheDocument();
  });

  it("keeps the empty matchup honest rather than inventing opponents", () => {
    render(<MemoryRouter><FeaturedPanel e={summary("1111111111111111", "UFC Demo", "2099-01-07", false)} /></MemoryRouter>);
    expect(screen.getByText("Confronto principal a confirmar")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Análise Fight IQ/ })).not.toBeInTheDocument();
  });

  it("keeps only two compact analysis shortcuts, avoiding duplicate calendar navigation", () => {
    render(<MemoryRouter><QuickAccess /></MemoryRouter>);
    const nav = screen.getByRole("navigation", { name: "Ferramentas de análise" });
    expect(within(nav).getAllByRole("link")).toHaveLength(2);
    expect(within(nav).getByRole("link", { name: /Comparar lutadores/ }))
      .toHaveAttribute("href", "/comparar");
    expect(within(nav).getByRole("link", { name: /Explorar estatísticas/ }))
      .toHaveAttribute("href", "/laboratorio");
    expect(within(nav).queryByRole("link", { name: /Explorar eventos/ })).not.toBeInTheDocument();
  });

  it("shows upcoming events in three clear tiles and links to the full calendar", () => {
    render(<MemoryRouter><UpcomingList events={[
      featured, summary("2222222222222222", "UFC Fight Night Test", "2099-01-14"),
      summary("3333333333333333", "UFC Fight Night 2", "2099-01-21"),
      summary("4444444444444444", "UFC Fight Night 3", "2099-01-28"),
    ]} /></MemoryRouter>);
    const section = screen.getByRole("region", { name: "Próximos eventos" });
    expect(within(section).getByRole("list").className).toContain("xl:grid-cols-3");
    expect(within(section).getAllByRole("listitem")).toHaveLength(3);
    expect(within(section).getByText("Mais 1 evento no calendário completo.")).toBeInTheDocument();
  });

  it("keeps events understandable on narrow screens without misleading results", () => {
    render(<MemoryRouter><ul><EventRow e={featured} highlight /></ul></MemoryRouter>);
    const link = screen.getByRole("link", { name: /UFC Demo/ });
    expect(link).toHaveAttribute("href", "/eventos/1111111111111111");
    expect(link).toHaveTextContent("Esta semana");
    expect(link).toHaveTextContent("Charles Oliveira");
    expect(link).toHaveTextContent("Max Holloway");
  });
});
