import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { Header, Logo } from "./Header";

afterEach(cleanup);

describe("CornerLab brand header", () => {
  it("shows the new wordmark with a distinctive scalable C/L symbol", () => {
    render(<MemoryRouter><Logo /></MemoryRouter>);
    const home = screen.getByRole("link", { name: "CornerLab, página inicial" });
    expect(home).toHaveAttribute("href", "/");
    expect(home).toHaveTextContent("CORNERLAB");
    expect(home).toHaveTextContent("FIGHT INTELLIGENCE");
    const symbol = home.querySelector("svg");
    expect(symbol).toHaveAttribute("viewBox", "0 0 48 48");
    expect(symbol).toHaveAttribute("aria-hidden", "true");
    expect(symbol?.querySelectorAll("path")).toHaveLength(3);
    expect(symbol?.getAttribute("class")).toContain("size-10");
  });

  it("keeps personal space accessible after removing the cramped mobile icon", () => {
    render(<MemoryRouter><Header /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
    const menu = document.getElementById("menu-mobile");
    expect(menu).not.toBeNull();
    expect(within(menu!).getByRole("link", { name: "Meu Corner" }))
      .toHaveAttribute("href", "/minha-conta");
    expect(screen.getByRole("button", { name: "Fechar menu" }))
      .toHaveAttribute("aria-expanded", "true");
  });
});
