import { describe, expect, it } from "vitest";
import { curatedFighterPhotos, fighterPhotos } from "./fighterPhotos";

/** Offline catalog audit: no image search, no guessed identity or paid provider. */
describe("photo catalog quality gates", () => {
  it("has unique, stable athlete IDs and attributable Wikimedia images", () => {
    const ids = fighterPhotos.map((photo) => photo.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const photo of fighterPhotos) {
      expect(photo.id).toMatch(/^[a-f0-9]{16}$/);
      expect(photo.name.trim().length).toBeGreaterThan(2);
      expect(photo.author.trim().length).toBeGreaterThan(1);
      expect(photo.license.trim().length).toBeGreaterThan(2);
      expect(new URL(photo.src).protocol).toBe("https:");
      expect(["thumb.wikimedia.org", "upload.wikimedia.org"]).toContain(new URL(photo.src).hostname);
      expect(new URL(photo.source).hostname).toBe("commons.wikimedia.org");
      expect(["creativecommons.org", "commons.wikimedia.org"]).toContain(new URL(photo.licenseUrl).hostname);
      if (photo.backupSrc) {
        expect(["thumb.wikimedia.org", "upload.wikimedia.org"]).toContain(new URL(photo.backupSrc).hostname);
      }
    }
  });

  it("retains curated credit and image identity for known athletes", () => {
    const curated = new Set(curatedFighterPhotos.map((p) => p.id));
    for (const id of curated) {
      const expected = curatedFighterPhotos.find((p) => p.id === id)!;
      const actual = fighterPhotos.find((p) => p.id === id);
      expect(actual).toMatchObject({
        name: expected.name, src: expected.src, license: expected.license, source: expected.source,
      });
    }
  });
});
