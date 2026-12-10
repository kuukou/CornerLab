import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Header, Logo } from "./Header";

afterEach(cleanup);

describe("Approved CornerLab identity", () => {
  it("shows the approved fighters icon and the app's own typography on every breakpoint", () => {
    render(<MemoryRouter><Logo /></MemoryRouter>);
    const home = screen.getByRole("link", { name: "CornerLab, página inicial" });
    expect(home).toHaveAttribute("href", "/");
    expect(home).toHaveTextContent("CORNERLAB");
    expect(home).toHaveTextContent("FIGHT INTELLIGENCE");
    const icon = home.querySelector('img[src$="/brand/cornerlab-mark.webp"]');
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute("width", "128");
    expect(icon).toHaveAttribute("height", "128");
    expect(icon).toHaveClass("object-contain");
    expect(icon).toHaveClass("size-10");
    expect(icon).toHaveClass("saturate-[.85]");
    expect(home.querySelector('img[src$="/brand/cornerlab-header.webp"]')).toBeNull();
    expect(within(home).getByText("CORNER")).toHaveClass("text-side-b");
    expect(within(home).getByText("LAB")).toHaveClass("text-side-a");
    expect(within(home).getByText("FIGHT INTELLIGENCE")).toHaveClass("sm:block");
  });

  it("keeps the same wordmark when the approved icon cannot load", () => {
    render(<MemoryRouter><Logo /></MemoryRouter>);
    const home = screen.getByRole("link", { name: "CornerLab, página inicial" });
    const icon = home.querySelector('img[src$="/brand/cornerlab-mark.webp"]');
    expect(icon).not.toBeNull();
    fireEvent.error(icon!);
    expect(home.querySelector("img")).toBeNull();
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
