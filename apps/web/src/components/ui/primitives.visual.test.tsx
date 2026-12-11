import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { Button, ChipGroup, EmptyState, Segmented } from "./primitives";

afterEach(cleanup);

describe("CornerLab shared interaction standards", () => {
  it("keeps all link-button variants at a consistent accessible tap size", () => {
    render(<MemoryRouter>
      <Button to="/eventos">Abrir evento</Button>
      <Button to="/comparar" variant="quiet">Comparar</Button>
      <Button to="/metodologia" variant="ghost">Metodologia</Button>
    </MemoryRouter>);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(3);
    for (const link of links) {
      expect(link).toHaveClass("min-h-11");
      expect(link).toHaveClass("rounded-xl");
      expect(link).toHaveClass("corner-action");
    }
    expect(links[0]).toHaveAttribute("href", "/eventos");
    expect(links[1]).toHaveClass("border-line");
    expect(links[2]).toHaveClass("text-muted");
  });

  it("allows accessible filter changes without shrinking tap targets", () => {
    const onChange = vi.fn();
    render(<ChipGroup
      label="Categoria"
      value="all"
      onChange={onChange}
      options={[{ value: "all", label: "Todos", count: 25 }, { value: "light", label: "Leves", count: 11 }]}
    />);
    const options = screen.getAllByRole("radio");
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveAttribute("aria-checked", "true");
    expect(options[0]).toHaveClass("min-h-11");
    expect(options[1]).toHaveClass("min-h-11");
    fireEvent.click(options[1]!);
    expect(onChange).toHaveBeenCalledWith("light");
  });

  it("keeps segmented sorting scrollable when labels are long", () => {
    const onChange = vi.fn();
    render(<Segmented
      label="Ordenação"
      value="recent"
      onChange={onChange}
      options={[
        { value: "recent", label: "Recentes" },
        { value: "complete", label: "Histórico completo" },
      ]}
    />);
    const group = screen.getByRole("radiogroup", { name: "Ordenação" });
    expect(group).toHaveClass("overflow-x-auto");
    const options = screen.getAllByRole("radio");
    expect(options[0]).toHaveClass("min-h-11");
    fireEvent.click(options[1]!);
    expect(onChange).toHaveBeenCalledWith("complete");
  });

  it("uses a neutral visual for low-priority empty states", () => {
    render(<EmptyState title="Sem resultados">Experimente outro filtro.</EmptyState>);
    expect(screen.getByText("Sem resultados")).toBeInTheDocument();
    expect(screen.getByText("Experimente outro filtro.")).toBeInTheDocument();
    expect(screen.getByText("Sem resultados").closest(".corner-surface")).not.toBeNull();
  });
});
