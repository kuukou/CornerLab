import { describe, expect, it } from "vitest";
import { countdownLabel } from "./EventCountdown";

describe("event countdown with a verified start", () => {
  const start = "2026-12-12T21:00:00Z";
  it("shows minutes and hours without claiming live status", () => {
    expect(countdownLabel(start, Date.parse(start) - 60_000)).toBe("1min");
    expect(countdownLabel(start, Date.parse(start) - 3_660_000)).toBe("1h 1min");
  });
  it("never counts down after starting or for invalid time", () => {
    expect(countdownLabel(start, Date.parse(start))).toBeNull();
    expect(countdownLabel(start, Date.parse(start) + 1)).toBeNull();
    expect(countdownLabel("invalid", Date.now())).toBeNull();
  });
});
