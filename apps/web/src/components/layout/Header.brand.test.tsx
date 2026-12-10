import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Header, Logo } from "./Header";

afterEach(cleanup);

describe("Approved CornerLab identity", () => {
  it("reuses the exact approved banner and a separate octagon crop without stretching", () => {
    render(<MemoryRouter><Logo /></MemoryRouter>);
    const home = screen.getByRole("link", { name: "CornerLab, página inicial" });
    expect(home).toHaveAttribute("href", "/");
    expect(home).toHaveTextContent("CORNERLAB");
    const wide = home.querySelector('img[src$="/brand/cornerlab-header.webp"]');
    const compact = home.querySelector('img[src$="/brand/cornerlab-mark.webp"]');
    expect(wide).not.toBeNull();
    expect(compact).not.toBeNull();
    expect(wide).toHaveAttribute("width", "620");
    expect(wide).toHaveAttribute("height", "129");
    expect(compact).toHaveAttribute("width", "128");
    expect(compact).toHaveAttribute("height", "128");
    expect(wide).toHaveClass("object-contain");
    expect(compact).toHaveClass("object-contain");
    expect(wide?.parentElement).toHaveClass("sm:block");
    expect(compact?.parentElement).toHaveClass("sm:hidden");
  });

  it("falls back to an accessible text logo when artwork fails to load", () => {
    render(<MemoryRouter><Logo /></MemoryRouter>);
    const home = screen.getByRole("link", { name: "CornerLab, página inicial" });
    const wide = home.querySelector('img[src$="/brand/cornerlab-header.webp"]');
    const compact = home.querySelector('img[src$="/brand/cornerlab-mark.webp"]');
    expect(wide).not.toBeNull();
    expect(compact).not.toBeNull();
    fireEvent.error(wide!);
    fireEvent.error(compact!);
    expect(home.querySelector('img')).toBeNull();
    expect(home).toHaveTextContent("CORNERLAB");
    expect(home).toHaveTextContent("CL");
  });

  it("keeps the personal account link available on narrow mobile navigation", () => {
    render(<MemoryRouter><Header /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));
    const menu = document.getElementById("menu-mobile");
    expect(menu).not.toBeNull();
    expect(within(menu!).getByRole("link", { name: "Meu Corner" }))
      .toHaveAttribute("href", "/minha-conta");
    expect(screen.getByRole("button", { name: "Fechar menu" }))
      .toHaveAttribute("aria-expanded", "true");
  });

  it("ships small, valid, byte-identical WebP assets with no remote image dependency", () => {
    const assets = [
      ["cornerlab-header.webp", 6402, "8b90a26c2f78fd96f4142276e4c538bdb43631972e97b6d5ddd89f2bd543f698"],
      ["cornerlab-mark.webp", 2114, "aa4d795820d32b7ca0b34621a2073805f8749a26c9ebf799ab9e53826ff65f32"],
    ] as const;
    for (const [name, bytes, expectedDigest] of assets) {
      const asset = readFileSync(resolve(process.cwd(), "public", "brand", name));
      expect(asset.length).toBe(bytes);
      expect(asset.toString("ascii", 0, 4)).toBe("RIFF");
      expect(asset.toString("ascii", 8, 12)).toBe("WEBP");
      expect(createHash("sha256").update(asset).digest("hex")).toBe(expectedDigest);
    }
  });
});
