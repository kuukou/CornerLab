/** Horários divulgados publicamente, separados de estimativas de confrontos.
 * A programação é conservadora: nunca preenche horários de eventos não confirmados.
 */
export type AnnouncedSchedule = {
  date: string;
  eventStartUtc: string;
  mainCardStartUtc: string;
  source: string;
};

/** UFC.com.br: 18h BRT (primeira luta) e 23h BRT (card principal), 12/12/2026. */
const announced: Record<string, AnnouncedSchedule> = {
  "2026-12-12:ufc335": {
    date: "2026-12-12",
    eventStartUtc: "2026-12-12T21:00:00Z",
    mainCardStartUtc: "2026-12-13T02:00:00Z",
    source: "https://www.ufc.com.br/event/ufc-335",
  },
};

export function eventSchedule(name: string, date: string | null): AnnouncedSchedule | null {
  if (!date) return null;
  if (/^UFC\s*335\s*:/i.test(name)) return announced[`${date}:ufc335`] ?? null;
  return null;
}

const brt = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo", hourCycle: "h23",
});
export const brtTime = (iso: string) => brt.format(new Date(iso));

/**
 * Cards exibidos principal -> preliminares. Estimativa por luta (5 min/round,
 * descanso, apresentação, decisão e intervalos de TV).
 * Não é um cronômetro nem previsão oficial; KOs e decisões mudam o ritmo.
 */
export function estimatedFightWindow(
  schedule: AnnouncedSchedule,
  index: number,
  total: number,
  mainCardBouts = 5,
): string | null {
  if (!Number.isInteger(index) || !Number.isInteger(total) || total < 1 || index < 0 || index >= total) return null;
  const mainCount = Math.min(mainCardBouts, total);
  const inMain = index < mainCount;
  const before = inMain ? mainCount - 1 - index : total - 1 - index;
  const start = new Date(inMain ? schedule.mainCardStartUtc : schedule.eventStartUtc).getTime();
  if (!Number.isFinite(start)) return null;
  // 25–40 minutos por luta: faixa, não ponto exato.
  const lower = new Date(start + before * 25 * 60_000);
  const upper = new Date(start + before * 40 * 60_000);
  return `${brt.format(lower)}–${brt.format(upper)}`;
}
