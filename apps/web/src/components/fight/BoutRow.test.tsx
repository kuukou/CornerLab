import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { Bout } from "@/data/schema";
import { BoutRow } from "./BoutRow";

afterEach(cleanup);

const bout = (overrides: Partial<Bout> = {}): Bout => ({
  id: "1111111111111111",
  order: 1,
  weight_class: "Lightweight",
  title_fight: false,
  a_id: null,
  a_name: "Lutador A Nome Comprido",
  b_id: null,
  b_name: "Lutador B Nome Comprido",
  result: null,
  segment: null,
  note: null,
  sources: [],
  ...overrides,
});

function show(value: Bout) {
  render(<MemoryRouter><ol><BoutRow bout={value} /></ol></MemoryRouter>);
}

describe("BoutRow mobile usability", () => {
  it("keeps both fighter names and weight-class visible without known IDs", () => {
    show(bout());
    expect(screen.getByText("Lutador A Nome Comprido")).toBeInTheDocument();
    expect(screen.getByText("Lutador B Nome Comprido")).toBeInTheDocument();
    expect(screen.getByText("vs")).toBeInTheDocument();
    const namesGrid = screen.getByText("vs").parentElement;
    expect(namesGrid?.className).toContain("grid-cols-1");
    expect(namesGrid?.className).toContain("sm:grid-cols-");
    expect(screen.getByText("Lutador A Nome Comprido").parentElement?.className).toContain("break-normal");
    expect(screen.getByText("Lutador B Nome Comprido").parentElement?.className).toContain("break-normal");
    expect(screen.getAllByText(/Leve|Lightweight/i).length).toBeGreaterThan(0);
    expect(screen.getByText("Sem comparação")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ver análise" })).not.toBeInTheDocument();
  });

  it("exposes an accessible analysis action only when both fighter IDs exist", () => {
    show(bout({ a_id: "aaaaaaaaaaaaaaaa", b_id: "bbbbbbbbbbbbbbbb", title_fight: true }));
    const action = screen.getByRole("button", { name: "Prévia rápida" });
    expect(screen.getByRole("link", { name: /Análise completa: Lutador A Nome Comprido contra Lutador B Nome Comprido/ })).toHaveAttribute("href", "/comparar?a=aaaaaaaaaaaaaaaa&b=bbbbbbbbbbbbbbbb");
    expect(action).toHaveAttribute("aria-expanded", "false");
    expect(action).toHaveAttribute("aria-controls");
    expect(action.className).toContain("min-h-11");
    expect(screen.getAllByText("Cinturão").length).toBeGreaterThan(0);
  });
});
