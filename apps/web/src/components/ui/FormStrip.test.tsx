import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FormStrip } from "./primitives";

afterEach(cleanup);

describe("semantic colors for recent fight form", () => {
  it("makes wins, losses and draws distinguishable by both letter and visual token", () => {
    render(<FormStrip form={["win", "loss", "draw", "nc"]} />);
    const items = screen.getAllByRole("listitem", { hidden: true });
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent("V");
    expect(items[0]?.className).toContain("bg-positive-soft");
    expect(items[1]).toHaveTextContent("D");
    expect(items[1]?.className).toContain("bg-negative-soft");
    expect(items[2]).toHaveTextContent("E");
    expect(items[3]).toHaveTextContent("NC");
    expect(screen.getByRole("list", { name: /Últimos resultados/ })).toBeInTheDocument();
  });

  it("preserves the empty-state text without manufacturing a record", () => {
    render(<FormStrip form={[]} />);
    expect(screen.getByText("Sem lutas no UFC")).toBeInTheDocument();
  });
});
