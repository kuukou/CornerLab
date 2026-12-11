import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const tokens = readFileSync(resolve(process.cwd(), "src/design-system/tokens.css"), "utf8");
const css = readFileSync(resolve(process.cwd(), "src/design-system/index.css"), "utf8");

function color(section: string, name: string): string {
  const line = section.split("\n").find((row) => row.trim().startsWith(name + ":"));
  const hex = line?.match(/#[0-9a-fA-F]{6}/)?.[0];
  if (!hex) throw new Error("Missing 6-digit color " + name);
  return hex;
}
function luminance(hex: string): number {
  const rgb = [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const srgb = rgb.map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return srgb[0]! * 0.2126 + srgb[1]! * 0.7152 + srgb[2]! * 0.0722;
}
function contrast(foreground: string, background: string): number {
  const [a, b] = [luminance(foreground), luminance(background)].sort((x, y) => y - x);
  return (a! + 0.05) / (b! + 0.05);
}

describe("action colors and visual design foundations", () => {
  const dark = tokens.slice(tokens.indexOf("/* ---------- tema escuro"), tokens.indexOf("/* ---------- tema claro"));
  const light = tokens.slice(tokens.indexOf("/* ---------- tema claro"), tokens.indexOf("/* Alternate accent"));
  const blueDark = tokens.slice(tokens.indexOf('[data-accent="blue"][data-theme="dark"]'), tokens.indexOf('[data-accent="blue"][data-theme="light"]'));
  const blueLight = tokens.slice(tokens.indexOf('[data-accent="blue"][data-theme="light"]'));

  it.each([
    ["dark/red", dark], ["light/red", light], ["dark/blue", blueDark], ["light/blue", blueLight],
  ])("%s maintains WCAG AA contrast for white labels on regular and hover buttons", (_, section) => {
    for (const key of ["--c-action-bg", "--c-action-hover"]) {
      expect(contrast("#ffffff", color(section, key))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps bright fighter colors separate from readable action surfaces", () => {
    expect(dark).toContain("--c-accent: var(--red-500)");
    expect(css).toContain(".bg-accent.text-on-accent");
    expect(css).toContain("var(--c-action-bg)");
    expect(css).toContain("var(--c-action-hover)");
    expect(css).toContain("color-mix(in oklab, var(--c-surface) 98%, var(--c-side-b))");
  });

  it("removes continuous ambient glow while respecting motion preferences", () => {
    expect(css).not.toContain("animation: corner-ambient 12s ease-in-out infinite");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain('[data-motion="reduced"]');
  });
});
