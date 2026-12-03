import { describe, expect, it } from "vitest";
import { ageFrom, fmt, method } from "./format";

describe("format", () => {
  it("nunca converte ausência em zero", () => {
    expect(fmt.pct(null)).toBe("—");
    expect(fmt.dec2(undefined)).toBe("—");
    expect(fmt.pct(0)).toBe("0%");
  });
  it("formata diferencial com sinal", () => {
    expect(fmt.signed(1.5)).toBe("+1,50");
    expect(fmt.signed(-0.25)).toBe("−0,25");
  });
  it("calcula idade", () => {
    expect(ageFrom("1990-06-15", new Date("2026-06-14T12:00:00Z"))).toBe(35);
    expect(ageFrom("1990-06-15", new Date("2026-06-15T12:00:00Z"))).toBe(36);
  });
  it("traduz métodos", () => {
    expect(method("KO/TKO")).toBe("Nocaute");
    expect(method("U-DEC")).toBe("Decisão unânime");
  });
});
