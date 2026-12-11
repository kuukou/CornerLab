import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router";
import { NavigationBridge } from "./NavigationBridge";

afterEach(cleanup);

function Probe() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname + location.search}</output>;
}

function Layout() {
  return (
    <>
      <NavigationBridge />
      <Link to="/lutadores/aaaaaaaaaaaaaaaa">Abrir perfil</Link>
      <Probe />
      <Routes>
        <Route path="*" element={<div>Conteúdo</div>} />
      </Routes>
    </>
  );
}

describe("Navegação contextual", () => {
  it("não exibe a barra na página inicial", () => {
    render(<MemoryRouter initialEntries={["/"]}><Layout /></MemoryRouter>);
    expect(screen.queryByRole("navigation", { name: "Navegação contextual" })).not.toBeInTheDocument();
  });

  it("permite voltar com segurança para o diretório ao abrir um perfil diretamente", () => {
    render(<MemoryRouter initialEntries={["/lutadores/aaaaaaaaaaaaaaaa"]}><Layout /></MemoryRouter>);
    expect(screen.getByRole("button", { name: "Voltar para Lutadores" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Comparar" })).toHaveAttribute("href", "/comparar?a=aaaaaaaaaaaaaaaa");
    fireEvent.click(screen.getByRole("button", { name: "Voltar para Lutadores" }));
    expect(screen.getByTestId("path")).toHaveTextContent("/lutadores");
  });

  it("retorna à página visitada dentro do CornerLab", () => {
    render(<MemoryRouter initialEntries={["/eventos"]}><Layout /></MemoryRouter>);
    fireEvent.click(screen.getByRole("link", { name: "Abrir perfil" }));
    expect(screen.getByTestId("path")).toHaveTextContent("/lutadores/aaaaaaaaaaaaaaaa");
    fireEvent.click(screen.getByRole("button", { name: "Voltar à página anterior" }));
    expect(screen.getByTestId("path")).toHaveTextContent("/eventos");
  });

  it("oferece perfil relacionado na comparação sem perder IDs", () => {
    render(<MemoryRouter initialEntries={["/comparar?a=aaaaaaaaaaaaaaaa&b=bbbbbbbbbbbbbbbb"]}><Layout /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Ver perfil" })).toHaveAttribute("href", "/lutadores/aaaaaaaaaaaaaaaa");
    expect(screen.getByRole("link", { name: "Início" })).toHaveAttribute("href", "/");
  });
});
