import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FighterIdentity } from "./FighterPage";
import { testFight, testProfile } from "@/test/fightIntelligenceFixture";

afterEach(cleanup);

describe("Fighter identity on narrow mobile viewports", () => {
  it("allocates a full mobile row and flexible width to the name next to a fixed-size photo", () => {
    const fighter = testProfile("Charles Oliveira", [testFight(1)], {
      id: "aaaaaaaaaaaaaaaa", nickname: "Do Bronx",
    });
    const { container } = render(<FighterIdentity f={fighter} />);
    const name = screen.getByRole("heading", { name: "Charles Oliveira", level: 1 });
    expect(name.textContent).toBe("Charles Oliveira");
    expect(name.className).toContain("break-normal");
    expect(name.className).not.toContain("break-words");
    expect(name.className).toContain("overflow-wrap:normal");
    const flexibleName = name.parentElement;
    expect(flexibleName?.className).toContain("flex-1");
    const identityRow = flexibleName?.parentElement;
    expect(identityRow?.className).toContain("w-full");
    expect(identityRow?.className).toContain("lg:w-auto");
    expect(identityRow?.className).toContain("min-w-0");
    expect(container.textContent).toContain("Do Bronx");
  });

  it("does not truncate, split into individual letters or drop long athlete names", () => {
    const fighter = testProfile("José Charles Oliveira da Silva", [testFight(1)]);
    render(<FighterIdentity f={fighter} />);
    const name = screen.getByRole("heading", { name: fighter.name });
    expect(name.textContent).toBe(fighter.name);
    expect(name.className).not.toContain("truncate");
    expect(name.className).not.toContain("break-all");
  });

  it("shows an accessible fallback for a fighter without curated photos", () => {
    const fighter = testProfile("Charles Oliveira", []);
    render(<FighterIdentity f={fighter} />);
    expect(screen.getByRole("heading", { name: fighter.name })).toBeTruthy();
    expect(screen.getByRole("img", { name: /Foto de Charles Oliveira não disponível/i })).toBeTruthy();
  });
});
