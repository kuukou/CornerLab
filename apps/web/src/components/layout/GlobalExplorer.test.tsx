import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { GlobalExplorer } from "./GlobalExplorer";
import { vi } from "vitest";

vi.mock("@/data/useData", () => ({ useData: () => ({ status: "ready", data: [
  { id: "aaaaaaaaaaaaaaaa", name: "Charles Oliveira", nickname: "Do Bronx", record: { wins: 1, losses: 0, draws: 0, no_contests: 0 } },
  { id: "bbbbbbbbbbbbbbbb", name: "Alex Pereira", nickname: "Poatan", record: { wins: 1, losses: 0, draws: 0, no_contests: 0 } },
] }) }));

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

beforeEach(() => sessionStorage.clear());
afterEach(cleanup);

describe("Explorador global de ações e páginas", () => {
  it("abre pelo cabeçalho, pesquisa seções e navega ao clicar", () => {
    render(<Scene />);
    fireEvent.click(screen.getByRole("button", { name: /Explorar páginas e ações/i }));
    expect(screen.getByRole("dialog", { name: "Explorar CornerLab" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar no CornerLab" }), { target: { value: "metodologia" } });
    fireEvent.click(screen.getByRole("link", { name: /Metodologia/i }));
    expect(screen.getByTestId("current-route")).toHaveTextContent("/metodologia");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("aceita Ctrl+K e Escape sem sair da página", () => {
    render(<Scene initial="/eventos" />);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("current-route")).toHaveTextContent("/eventos");
  });

  it("pressionar Enter abre o primeiro resultado filtrado", () => {
    render(<Scene />);
    fireEvent.keyDown(document, { key: "/" });
    const search = screen.getByRole("searchbox", { name: "Buscar no CornerLab" });
    fireEvent.change(search, { target: { value: "laboratório" } });
    // The menu uses the published product name Data Lab, not a translated alias.
    fireEvent.change(search, { target: { value: "data lab" } });
    fireEvent.keyDown(search, { key: "Enter" });
    expect(screen.getByTestId("current-route")).toHaveTextContent("/laboratorio");
  });


  it("busca lutador direto pela lupa e abre o perfil com Enter", () => {
    render(<Scene />);
    fireEvent.click(screen.getByRole("button", { name: /Explorar páginas e ações/i }));
    const field = screen.getByRole("searchbox", { name: "Buscar no CornerLab" });
    fireEvent.change(field, { target: { value: "charles" } });
    expect(screen.getByRole("link", { name: /Charles Oliveira/i })).toHaveAttribute("href", "/lutadores/aaaaaaaaaaaaaaaa");
    fireEvent.keyDown(field, { key: "Enter" });
    expect(screen.getByTestId("current-route")).toHaveTextContent("/lutadores/aaaaaaaaaaaaaaaa");
  });

  it("encontra apelido mesmo com busca sem acento", () => {
    render(<Scene />);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "poatan" } });
    expect(screen.getByRole("link", { name: /Alex Pereira/i })).toBeInTheDocument();
  });

  it("exibe orientação ao não encontrar seção", () => {
    render(<Scene />);
    fireEvent.click(screen.getByRole("button", { name: /Explorar páginas/i }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "xxxx-nada" } });
    expect(screen.getByText(/Nenhuma seção encontrada/)).toBeInTheDocument();
  });
});
