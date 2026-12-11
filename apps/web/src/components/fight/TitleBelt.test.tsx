import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
afterEach(cleanup);
import { beltKind, divisionWithKg, isVerifiedBmf, TitleBelt } from "./TitleBelt";

describe("Cinturões e categorias", () => {
  it("reconhece BMF confirmado mesmo que o feed não marque disputa de título", () => {
    expect(isVerifiedBmf("UFC 335: Oliveira vs Lopes", "Charles Oliveira", "Diego Lopes")).toBe(true);
    expect(beltKind("UFC 335: Oliveira vs Lopes", "Charles Oliveira", "Diego Lopes", false)).toBe("bmf");
    expect(beltKind("UFC 335", "Charles Oliveira", "Outro atleta", false)).toBeNull();
  });
  it("usa o cinturão padrão em disputas regulares e não mostra imagens em lutas normais", () => {
    expect(beltKind("UFC 337", "Atleta A", "Atleta B", true)).toBe("ufc");
    expect(beltKind("UFC 337", "Atleta A", "Atleta B", false)).toBeNull();
    render(<TitleBelt eventName="UFC 337" first="Atleta A" second="Atleta B" titleFight={false} division="Lightweight" />);
    expect(screen.queryByAltText(/cinturão/i)).not.toBeInTheDocument();
  });
  it("reconhece BMF explicitamente identificado nas notas de futuras disputas", () => {
    expect(beltKind("UFC 400", "Atleta A", "Atleta B", false, "BMF title fight")).toBe("bmf");
  });
  it("exibe os limites oficiais convertidos em kg e conserva divisões desconhecidas", () => {
    expect(divisionWithKg("Lightweight")).toBe("Leve · até 70,3 kg");
    expect(divisionWithKg("Heavyweight")).toBe("Pesado · até 120,2 kg");
    expect(divisionWithKg("Women's Strawweight")).toBe("Palha feminino · até 52,2 kg");
    expect(divisionWithKg("Catch Weight")).toBe("Peso combinado");
  });
  it("mantém a foto BMF pequena e com crédito", () => {
    render(<TitleBelt eventName="UFC 335" first="Charles Oliveira" second="Diego Lopes" titleFight={false} division="Lightweight" />);
    expect(screen.getByAltText("Cinturão BMF")).toHaveAttribute("width", "84");
    expect(screen.getByText("Leve · até 70,3 kg")).toBeInTheDocument();
    expect(screen.getByText(/MMAnytt.se/)).toBeInTheDocument();
  });
});
