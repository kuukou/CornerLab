import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FighterPhoto } from "./FighterPhoto";

afterEach(cleanup);

describe("FighterPhoto", () => {
  it("mostra imagem verificada para ID conhecido", () => {
    render(<FighterPhoto id="07225ba28ae309b6" name="Charles Oliveira" />);
    const image = screen.getByAltText("Foto de Charles Oliveira");
    expect(image).toHaveAttribute("src", expect.stringContaining("thumb.wikimedia.org"));
    expect(image).toHaveAttribute("loading", "lazy");
  });

  it("mantém o fallback quando a imagem falha", () => {
    render(<FighterPhoto id="07225ba28ae309b6" name="Charles Oliveira" />);
    fireEvent.error(screen.getByAltText("Foto de Charles Oliveira"));
    expect(screen.getByAltText("Foto de Charles Oliveira")).toHaveAttribute(
      "src", expect.stringContaining("upload.wikimedia.org"),
    );
    fireEvent.error(screen.getByAltText("Foto de Charles Oliveira"));
    expect(screen.getByRole("img", { name: "Foto de Charles Oliveira não disponível" })).toHaveTextContent("CO");
  });

  it("não inventa foto para ID sem origem verificada", () => {
    render(<FighterPhoto id="0000000000000000" name="Atleta Desconhecido" />);
    expect(screen.getByRole("img", { name: "Foto de Atleta Desconhecido não disponível" })).toHaveTextContent("AD");
    expect(screen.queryByAltText("Foto de Atleta Desconhecido")).not.toBeInTheDocument();
  });
});
