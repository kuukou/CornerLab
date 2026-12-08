import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { testFight, testProfile } from "@/test/fightIntelligenceFixture";
import { FightIntelligence } from "./FightIntelligence";

afterEach(cleanup);

const eight = Array.from({ length: 8 }, (_, i) => testFight(i + 1));

describe("FightIntelligence", () => {
  it("expõe evidências e limitação da amostra sem previsão de vitória", () => {
    const a = testProfile("Atleta A", eight);
    const b = testProfile("Atleta B", eight, {
      career: {
        ...a.career,
        sig_strikes_landed_per_min: 3,
        takedowns_per_15: 3,
        sig_strikes_absorbed_per_min: 6,
      },
    });
    render(
      <MemoryRouter>
        <FightIntelligence a={a} b={b} />
      </MemoryRouter>,
    );
    const section = screen.getByRole("region", { name: /Fight Intelligence/ });
    expect(section).toHaveTextContent("não são previsão de vitória");
    expect(section).toHaveTextContent("Recorte recente");
    expect(section).toHaveTextContent("Amostra histórica:");
    expect(section).toHaveTextContent("lutas de Atleta A");
    expect(section).toHaveTextContent("Ver metodologia");
    expect(section).toHaveTextContent("Janelas de 3 + 3 lutas");
  });

  it("não cria vantagens para estreantes com uma única luta", () => {
    const a = testProfile("Atleta A", [testFight(1)]);
    const b = testProfile("Atleta B", eight);
    render(
      <MemoryRouter>
        <FightIntelligence a={a} b={b} variant="compact" />
      </MemoryRouter>,
    );
    const section = screen.getByRole("region", { name: /Fight Intelligence/ });
    expect(section).toHaveTextContent("pelo menos 5 lutas concluídas");
    expect(section).toHaveTextContent("1 V");
    expect(section).not.toHaveTextContent("Melhor média registrada");
    expect(screen.queryByRole("link", { name: "Ver metodologia" })).not.toBeInTheDocument();
  });

  it("mostra dados ausentes como indisponíveis em vez de zero", () => {
    const a = testProfile("Atleta A", [], {
      derived: {
        ufc_fights: 0, ufc_wins: 0, ufc_losses: 0,
        finish_rate: null, finished_rate: null,
        striking_differential: null, recent_form: [], avg_final_round: null,
      },
    });
    const b = testProfile("Atleta B", []);
    render(
      <MemoryRouter>
        <FightIntelligence a={a} b={b} />
      </MemoryRouter>,
    );
    const section = screen.getByRole("region", { name: /Fight Intelligence/ });
    expect(section).toHaveTextContent("Sem resultados datados no histórico.");
    expect(section).not.toHaveTextContent("0 V");
  });
});
