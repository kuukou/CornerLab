import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { testProfile, testFight } from "@/test/fightIntelligenceFixture";
import { MatchupTape } from "./MatchupTape";

afterEach(cleanup);

describe("Fight IQ tape without metric duplication", () => {
  const a = testProfile("Atleta A", [testFight(1)]);
  const b = testProfile("Atleta B", [testFight(2)]);

  it("renders physical measurements only when used beneath the metric comparison", () => {
    render(<MatchupTape a={a} b={b} variant="physical" />);
    const table = screen.getByRole("table");
    expect(within(table).getByText("Altura")).toBeInTheDocument();
    expect(within(table).getByText("Envergadura")).toBeInTheDocument();
    expect(within(table).getByText("Lutas no UFC registradas")).toBeInTheDocument();
    expect(within(table).queryByText("Golpes conectados / min")).not.toBeInTheDocument();
    expect(within(table).getAllByRole("row")).toHaveLength(5);
  });

  it("retains the complete catalog in the existing full variant", () => {
    render(<MatchupTape a={a} b={b} />);
    expect(screen.getByText("Golpes conectados / min")).toBeInTheDocument();
  });
});
