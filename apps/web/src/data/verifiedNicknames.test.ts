import { describe, expect, it } from "vitest";
import { verifiedNicknames, withVerifiedNickname } from "./verifiedNicknames";
import { ufcBeltImage, bmfBeltImage } from "./beltImages";

describe("Apelidos suplementares com identidade verificada", () => {
  it("preenche somente quando ID e nome coincidem", () => {
    const raw = { id: "009341ed974bad72", name: "Jiri Prochazka", nickname: null };
    expect(withVerifiedNickname(raw).nickname).toBe("BJP");
    expect(withVerifiedNickname({ ...raw, name: "Outro Lutador" }).nickname).toBeNull();
    expect(withVerifiedNickname({ ...raw, id: "ffffffffffffffff" }).nickname).toBeNull();
  });
  it("nunca substitui um apelido da fonte principal", () => {
    const fighter = { id: "009341ed974bad72", name: "Jiri Prochazka", nickname: "Principal" };
    expect(withVerifiedNickname(fighter)).toBe(fighter);
  });
  it("cada correção tem URL de fonte e identidade válida", () => {
    for (const [id, entry] of Object.entries(verifiedNicknames)) {
      expect(id).toMatch(/^[0-9a-f]{16}$/);
      expect(entry.name.length).toBeGreaterThan(3);
      expect(entry.nickname.length).toBeGreaterThan(1);
      expect(new URL(entry.source).protocol).toBe("https:");
    }
  });
});
describe("Fotos de cinturão hospedadas localmente", () => {
  it("ambas são JPEGs otimizados embutidos no aplicativo", () => {
    for (const image of [ufcBeltImage, bmfBeltImage]) {
      expect(image).toMatch(/^data:image\/jpeg;base64,\/9j\//);
      const bytes = Buffer.from(image.slice("data:image/jpeg;base64,".length), "base64");
      expect(bytes.subarray(0, 2).toString("hex")).toBe("ffd8");
      expect(bytes.subarray(-2).toString("hex")).toBe("ffd9");
      expect(bytes.length).toBeLessThan(2500);
    }
  });
});
