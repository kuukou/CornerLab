import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RoundBreakdown } from "./RoundBreakdown";
import { testFight } from "@/test/fightIntelligenceFixture";

afterEach(cleanup);

function stats(n: number) {
  return {
    round: n,
    sig_strikes: 13 + n,
    sig_strikes_against: 8 + n,
    sig_attempted: 25 + n,
    sig_attempted_against: 19 + n,
    takedowns: n - 1,
    takedowns_against: 0,
    takedowns_attempted: n,
    takedowns_attempted_against: 2,
    knockdowns: null,
    knockdowns_against: null,
    submissions: 0,
    submissions_against: 0,
    control_seconds: null,
    control_seconds_against: null,
  };
}

describe("RoundBreakdown", () => {
  it("does not invent per-round data for older snapshots", () => {
    render(<RoundBreakdown fights={[testFight(1)]} />);
    expect(screen.getByText(/Ainda não há estatísticas por round verificadas/i)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders verified per-round data and preserves missing null as dash", () => {
    render(<RoundBreakdown fights={[
      testFight(1, { opponent_name: "Rival antigo", date: "2024-01-01", rounds: [stats(1)] }),
      testFight(2, { opponent_name: "Rival recente", date: "2025-01-01", rounds: [stats(1), stats(2)] }),
    ]} />);
    expect(screen.getByRole("list", { name: "Estatísticas por round em cartões" })).toHaveClass("lg:hidden");
    expect(screen.getByRole("table").parentElement).toHaveClass("lg:block");
    expect(screen.getByText("Round 2")).toBeInTheDocument();
    expect(screen.getByRole("table")).toHaveTextContent("R1");
    expect(screen.getByRole("table")).toHaveTextContent("R2");
    expect(screen.getByRole("table")).toHaveTextContent("14 / 9");
    expect(screen.getByRole("table")).toHaveTextContent("— / —");
    fireEvent.change(screen.getByRole("combobox", {
      name: "Selecionar confronto para visualizar os rounds",
    }), { target: { value: testFight(1).fight_id } });
    expect(screen.getByRole("table")).not.toHaveTextContent("R2");
  });

  it("never shows scheduled fight as a completed per-round history", () => {
    render(<RoundBreakdown fights={[
      testFight(1, { outcome: "upcoming", rounds: [stats(1)] }),
    ]} />);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
