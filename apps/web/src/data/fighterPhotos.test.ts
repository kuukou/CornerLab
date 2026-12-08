import { describe, expect, it } from "vitest";
import { curatedFighterPhotos, fighterPhotos, getFighterPhoto } from "./fighterPhotos";

describe("fotografias curadas", () => {
  it("prioriza fotos curadas manualmente em vez de correspondências automáticas", () => {
    for (const photo of curatedFighterPhotos) {
      expect(getFighterPhoto(photo.id)).toEqual(photo);
    }
  });

  it("registra fotos esportivas e créditos corretos dos dois protagonistas", () => {
    const charles = getFighterPhoto("07225ba28ae309b6")!;
    const diego = getFighterPhoto("f166e93d04a8c274")!;
    expect(charles.source).toContain("Charles_Oliveira_do_Bronxs.jpg");
    expect(charles.author).toBe("Renan Silva");
    expect(charles.objectPosition).toBeTruthy();
    expect(diego.source).toContain("UFC_Freedom_250");
    expect(diego.src).toContain("/250px-thumbnail.jpg");
    expect(diego.license).toBe("Domínio público (EUA)");
    expect(diego.backupSrc).toContain("upload.wikimedia.org");
  });
  it("não associa imagem sem ID cadastrado, inclusive nome parecido", () => {
    expect(getFighterPhoto(null)).toBeNull();
    expect(getFighterPhoto("invalid")).toBeNull();
    expect(getFighterPhoto("07225ba28ae309b6")?.name).toBe("Charles Oliveira");
    expect(getFighterPhoto("f166e93d04a8c274")?.name).toBe("Diego Lopes");
  });

  it("tem IDs únicos e links da Wikimedia permitidos", () => {
    expect(new Set(fighterPhotos.map((p) => p.id)).size).toBe(fighterPhotos.length);
    for (const photo of fighterPhotos) {
      expect(photo.id).toMatch(/^[0-9a-f]{16}$/);
      expect(photo.name.length).toBeGreaterThan(3);
      expect(["thumb.wikimedia.org", "upload.wikimedia.org"]).toContain(new URL(photo.src).hostname);
      expect(photo.src).toContain("/wikipedia/commons/thumb/");
      expect(photo.src.startsWith("https://")).toBe(true);
      expect(photo.source.startsWith("https://commons.wikimedia.org/wiki/File:")).toBe(true);
      expect(photo.license.length).toBeGreaterThan(2);
      expect(["creativecommons.org", "commons.wikimedia.org"]).toContain(new URL(photo.licenseUrl).hostname);
      expect(photo.author.length).toBeGreaterThan(2);
      if (photo.backupSrc) expect(new URL(photo.backupSrc).hostname).toBe("upload.wikimedia.org");
    }
  });
});
