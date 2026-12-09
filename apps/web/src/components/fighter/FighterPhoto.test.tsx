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
    expect(image).toHaveStyle({ objectPosition: "50% 20%" });
  });

  it("mantém o fallback quando a imagem falha", () => {
    render(<FighterPhoto id="07225ba28ae309b6" name="Charles Oliveira" />);
    fireEvent.error(screen.getByAltText("Foto de Charles Oliveira"));
    expect(screen.getByAltText("Foto de Charles Oliveira")).toHaveAttribute(
      "src", expect.stringContaining("/commons/3/3e/Charles_Oliveira_do_Bronxs.jpg"),
    );
    fireEvent.error(screen.getByAltText("Foto de Charles Oliveira"));
    expect(screen.getByRole("img", { name: "Foto de Charles Oliveira não disponível" })).toHaveTextContent("CO");
  });

  it("usa o original do Diego como backup de uma miniatura com nome especial", () => {
    render(<FighterPhoto id="f166e93d04a8c274" name="Diego Lopes" />);
    const img = screen.getByAltText("Foto de Diego Lopes");
    expect(img).toHaveAttribute("src", expect.stringContaining("250px-thumbnail.jpg"));
    expect(img).toHaveStyle({ objectPosition: "50% 18%" });
    fireEvent.error(img);
    expect(screen.getByAltText("Foto de Diego Lopes")).toHaveAttribute(
      "src", expect.stringContaining("upload.wikimedia.org/wikipedia/commons/a/a7/"),
    );
  });

  it("não inventa foto para ID sem origem verificada", () => {
    render(<FighterPhoto id="0000000000000000" name="Atleta Desconhecido" />);
    expect(screen.getByRole("img", { name: "Foto de Atleta Desconhecido não disponível" })).toHaveTextContent("AD");
    expect(screen.queryByAltText("Foto de Atleta Desconhecido")).not.toBeInTheDocument();
  });

  it("reserva dimensões coerentes com o espaço e mantém carregamento preguiçoso", () => {
    const { rerender } = render(<FighterPhoto id="07225ba28ae309b6" name="Charles Oliveira" size="avatar" />);
    const avatar = screen.getByAltText("Foto de Charles Oliveira");
    expect(avatar).toHaveAttribute("width", "72");
    expect(avatar).toHaveAttribute("height", "72");
    expect(avatar).toHaveAttribute("sizes", "36px");
    expect(avatar).toHaveAttribute("loading", "lazy");
    rerender(<FighterPhoto id="07225ba28ae309b6" name="Charles Oliveira" size="profile" eager />);
    const profile = screen.getByAltText("Foto de Charles Oliveira");
    expect(profile).toHaveAttribute("width", "224");
    expect(profile).toHaveAttribute("height", "288");
    expect(profile).toHaveAttribute("loading", "eager");
  });
});
