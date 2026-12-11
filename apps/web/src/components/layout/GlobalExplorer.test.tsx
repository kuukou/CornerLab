import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { GlobalExplorer } from "./GlobalExplorer";

vi.mock("@/lib/watchlist", () => ({ useWatchlist: () => ["bbbbbbbbbbbbbbbb"] }));
vi.mock("@/data/useData", () => ({ useData: (_loader: unknown, key: string) => ({
  status: "ready",
  data: key === "events" ? [
    { id: "cccccccccccccccc", name: "UFC 335: Oliveira vs Lopes", location: "Las Vegas",
      main: { a_name: "Charles Oliveira", b_name: "Diego Lopes" } },
  ] : [
    { id: "aaaaaaaaaaaaaaaa", name: "Charles Oliveira", nickname: "Do Bronx", record: { wins: 1, losses: 0, draws: 0, no_contests: 0 } },
    { id: "bbbbbbbbbbbbbbbb", name: "Alex Pereira", nickname: "Poatan", record: { wins: 1, losses: 0, draws: 0, no_contests: 0 } },
  ],
}) }));
vi.mock("@/components/fighter/FighterPhoto", () => ({
  FighterPhoto: ({ name }: { name: string }) => <span role="img" aria-label={"Foto de " + name} />,
}));

function Probe() {
  const location = useLocation();
  return <output data-testid="current-route">{location.pathname}</output>;
}
function Scene({ initial = "/" }: { initial?: string }) {
  return <MemoryRouter initialEntries={[initial]}>
    <GlobalExplorer />
    <Probe />
    <Routes><Route path="*" element={<div>Conteúdo</div>} /></Routes>
  </MemoryRouter>;
}
const openSearch = () => fireEvent.click(screen.getByRole("button", { name: "Pesquisar no CornerLab" }));
beforeEach(() => sessionStorage.clear());
afterEach(cleanup);

describe("Busca universal compacta", () => {
  it("abre dentro do cabeçalho sem modal e navega pelas páginas", () => {
    render(<Scene />);
    openSearch();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar no CornerLab" }), { target: { value: "metodologia" } });
    fireEvent.click(screen.getByRole("link", { name: "Metodologia" }));
    expect(screen.getByTestId("current-route")).toHaveTextContent("/metodologia");
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });
  it("aceita Ctrl+K e Escape sem sair da página", () => {
    render(<Scene initial="/eventos" />);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.getByTestId("current-route")).toHaveTextContent("/eventos");
  });
  it("abre o primeiro resultado com Enter", () => {
    render(<Scene />);
    fireEvent.keyDown(document, { key: "/" });
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "data lab" } });
    fireEvent.keyDown(search, { key: "Enter" });
    expect(screen.getByTestId("current-route")).toHaveTextContent("/laboratorio");
  });
  it("encontra lutadores por nome e apelido", () => {
    render(<Scene />);
    openSearch();
    const field = screen.getByRole("searchbox");
    fireEvent.change(field, { target: { value: "charles" } });
    expect(screen.getByRole("link", { name: /Charles Oliveira/i })).toHaveAttribute("href", "/lutadores/aaaaaaaaaaaaaaaa");
    fireEvent.change(field, { target: { value: "poatan" } });
    expect(screen.getByRole("link", { name: /Alex Pereira/i })).toBeInTheDocument();
  });
  it("encontra eventos pelo nome", () => {
    render(<Scene />);
    openSearch();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ufc 335" } });
    expect(screen.getByRole("link", { name: /UFC 335/i })).toHaveAttribute("href", "/eventos/cccccccccccccccc");
  });
  it("encontra favoritos na watchlist ativa", () => {
    render(<Scene />);
    openSearch();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "favoritos" } });
    expect(screen.getByRole("link", { name: /Alex Pereira/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Charles Oliveira/i })).not.toBeInTheDocument();
  });
  it("mostra orientação quando não encontra resultado", () => {
    render(<Scene />);
    openSearch();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "xxxx-nada" } });
    expect(screen.getByText(/Nenhum resultado encontrado/)).toBeInTheDocument();
  });
});
