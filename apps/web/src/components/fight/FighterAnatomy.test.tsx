import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { FighterAnatomy } from "./FighterAnatomy";

afterEach(cleanup);

describe("Silhueta humana minimalista do Fight IQ", () => {
  it("mostra um corpo humano contínuo sem olhos, luvas ou linhas de musculatura", () => {
    render(<FighterAnatomy focus="striking" />);
    const figure = screen.getByRole("img", { name: /Silhueta humana ilustrativa/i });
    expect(screen.getByTestId("human-silhouette")).toHaveAttribute("d", expect.stringContaining("M36.0 31.0"));
    expect(figure.querySelectorAll("path")).toHaveLength(2);
    expect(figure.querySelectorAll("text, line, polygon, circle")).toHaveLength(0);
    expect(figure.querySelectorAll("ellipse")).toHaveLength(2);
    expect(figure).toHaveAttribute("viewBox", "11 26 51 130");
  });

  it("altera somente o realce conceitual conforme a área selecionada", () => {
    const view = render(<FighterAnatomy focus="striking" />);
    const bodyPath = screen.getByTestId("human-silhouette").getAttribute("d");
    expect(screen.getByTestId("technical-highlight")).toHaveAttribute("data-domain", "striking");
    view.rerender(<FighterAnatomy focus="takedowns" />);
    expect(screen.getByTestId("technical-highlight")).toHaveAttribute("data-domain", "takedowns");
    expect(screen.getByTestId("human-silhouette").getAttribute("d")).toBe(bodyPath);
    expect(screen.getByRole("img")).toHaveAccessibleName(/quedas/);
    view.rerender(<FighterAnatomy focus="submissions" />);
    expect(screen.getByTestId("technical-highlight")).toHaveAttribute("data-domain", "submissions");
  });

  it("usa IDs únicos quando há mais de um Fight IQ na mesma tela", () => {
    render(<><FighterAnatomy focus="defense" /><FighterAnatomy focus="striking" /></>);
    const fills = screen.getAllByTestId("human-silhouette").map((el) => el.getAttribute("fill"));
    expect(new Set(fills).size).toBe(2);
    expect(fills.every((fill) => fill?.startsWith("url(#"))).toBe(true);
  });
});
