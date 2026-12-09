import { describe, expect, it } from "vitest";
import { brtTime, estimatedFightWindow, eventSchedule } from "./eventTiming";

describe("horários da home", () => {
  it("mostra somente eventos com programação oficial identificada", () => {
    expect(eventSchedule("UFC 335: Oliveira vs. Lopes", "2026-12-12")).not.toBeNull();
    expect(eventSchedule("UFC 335: Oliveira vs. Lopes", "2026-12-13")).toBeNull();
    expect(eventSchedule("UFC Fight Night", "2026-12-12")).toBeNull();
    expect(eventSchedule("UFC 335: Oliveira vs. Lopes", null)).toBeNull();
  });
  it("converte início de evento e card principal para Brasília", () => {
    const schedule = eventSchedule("UFC 335: Oliveira vs. Lopes", "2026-12-12")!;
    expect(brtTime(schedule.eventStartUtc)).toBe("18:00");
    expect(brtTime(schedule.mainCardStartUtc)).toBe("23:00");
  });
  it("faz janelas estimadas ordenadas sem inventar horário exato", () => {
    const schedule = eventSchedule("UFC 335: Oliveira vs. Lopes", "2026-12-12")!;
    expect(estimatedFightWindow(schedule, 4, 13)).toBe("23:00–23:00");
    expect(estimatedFightWindow(schedule, 1, 13)).toBe("00:15–01:00");
    expect(estimatedFightWindow(schedule, 0, 13)).toBe("00:40–01:40");
    expect(estimatedFightWindow(schedule, 12, 13)).toBe("18:00–18:00");
    expect(estimatedFightWindow(schedule, -1, 13)).toBeNull();
  });
});
