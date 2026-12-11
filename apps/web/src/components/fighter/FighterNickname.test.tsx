import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { FighterIdentity, FighterNickname } from "./FighterNickname";

vi.mock("@/data/api", () => ({ api: { fighters: vi.fn(async () => []) } }));
afterEach(cleanup);

describe("Identidade visual do lutador", () => {
  it("mantém o nome como elemento principal e o apelido em tom neutro", () => {
    render(<FighterIdentity id={null} name="Alex Pereira" nickname="Poatan" />);
    const name = screen.getByText("Alex Pereira");
    const nickname = screen.getByText("“Poatan”");
    expect(name.className).toContain("text-text");
    expect(nickname.className).toContain("text-muted");
    expect(nickname.className).not.toContain("text-accent");
  });
  it("não inventa apelido quando a base não informa", () => {
    render(<FighterIdentity id={null} name="Atleta sem apelido" />);
    expect(screen.getByText("Atleta sem apelido")).toBeInTheDocument();
    expect(screen.queryByText(/apelido indisponível|desconhecido|sem apelido/i)).not.toBeInTheDocument();
  });
  it("ignora apelidos vazios e respeita alternativas informadas", () => {
    render(<FighterNickname id={null} nickname="   " />);
    expect(screen.queryByText("“   ”")).not.toBeInTheDocument();
  });
});
