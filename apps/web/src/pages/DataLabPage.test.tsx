import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataLabPage } from "./DataLabPage";

const records = [
  {
    id: "aaaaaaaaaaaaaaaa", name: "José Aldo", nickname: "The King",
    weight_class: "Featherweight", last_fight_date: "2024-09-11",
    ufc_fights: 15, ufc_wins: 10,
    metrics: { slpm: 3, acc: 0.4, sapm: 5, sdef: 0.5, diff: -2,
      td: 1, tdacc: 0.5, tddef: 0.6, sub: 0.2, finish: 0.8 },
  },
  {
    id: "bbbbbbbbbbbbbbbb", name: "Alex Pereira", nickname: null,
    weight_class: "Light Heavyweight", last_fight_date: "2026-06-15",
    ufc_fights: 10, ufc_wins: 7,
    metrics: { slpm: 5, acc: 0.6, sapm: 3, sdef: 0.5, diff: 2,
      td: 0.4, tdacc: 0.5, tddef: 0.7, sub: 0.1, finish: 0.7 },
  },
];

vi.mock("@/data/useData", () => ({
  useData: () => ({
    status: "ready",
    data: {
      schema_version: 1,
      source_generated_at: "2026-12-08T12:00:00Z",
      source_index_sha256: "a".repeat(64),
      is_fixture: true,
      total_fighters: 2,
      rows: records,
    },
  }),
}));

vi.mock("@/components/fighter/FighterPhoto", () => ({
  FighterPhoto: () => null,
}));

afterEach(cleanup);

describe("DataLabPage", () => {
  it("mostra rankings reais, filtros acessíveis e contextualização temporal", () => {
    render(<MemoryRouter><DataLabPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Data Lab" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Filtros do Data Lab" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Top 10 do recorte" })).toBeInTheDocument();
    expect(screen.getByText(/médias continuam abrangendo toda a carreira/i)).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(table).toHaveTextContent("Alex Pereira");
    expect(table).toHaveTextContent("José Aldo");
    expect(screen.getByRole("combobox", { name: "Ano da última luta" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Indicador de carreira" })).toBeInTheDocument();
  });

  it("filtra por ano da última luta sem fingir métricas históricas", () => {
    render(<MemoryRouter><DataLabPage /></MemoryRouter>);
    fireEvent.change(screen.getByRole("combobox", { name: "Ano da última luta" }), {
      target: { value: "2024" },
    });
    const table = screen.getByRole("table");
    expect(table).toHaveTextContent("José Aldo");
    expect(table).not.toHaveTextContent("Alex Pereira");
  });

  it("não inventa estatísticas quando amostra mínima impede classificação", () => {
    render(<MemoryRouter><DataLabPage /></MemoryRouter>);
    fireEvent.change(screen.getByRole("combobox", { name: "Mínimo de lutas no UFC" }), {
      target: { value: "20" },
    });
    expect(screen.getByText("Nenhum atleta elegível no recorte")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
