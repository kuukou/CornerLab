import { describe, expect, it } from "vitest";
import { edge, metricByKey } from "./metrics";

describe("edge", () => {
  it("respeita a direção da métrica", () => {
    expect(edge(metricByKey.slpm!, 5, 4)).toBe("a");
    expect(edge(metricByKey.sapm!, 5, 4)).toBe("b");
  });
  it("não aponta vantagem sem dado ou em empate", () => {
    expect(edge(metricByKey.slpm!, null, 4)).toBeNull();
    expect(edge(metricByKey.slpm!, 4, 4)).toBeNull();
  });
});
