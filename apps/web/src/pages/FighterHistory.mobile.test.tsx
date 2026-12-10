import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { testFight } from "@/test/fightIntelligenceFixture";
import { FighterHistory } from "./FighterPage";

afterEach(cleanup);

describe("Fighter history on mobile", () => {
  it("renders cards and preserves full desktop table and missing-data labels", () => {
    const fight = testFight(1, {
      fight_id: "1111111111111111",
      opponent_name: "Adversário Longo de Teste",
      sig_strikes: null,
      takedowns: null,
      event_name: "Evento de Teste",
    });
    render(<MemoryRouter><FighterHistory fights={[fight]} /></MemoryRouter>);
    const list = screen.getByRole("list", { name: "Histórico em cartões" });
    expect(list).toHaveClass("lg:hidden");
    expect(within(list).getByText("Adversário Longo de Teste")).toBeInTheDocument();
    expect(within(list).getByText(/— \/ \d+/)).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(table).toBeInTheDocument();
    expect(table.parentElement).toHaveClass("lg:block");
  });
});
