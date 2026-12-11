import { weightClass } from "@/lib/format";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import type { EventSummary } from "@/data/schema";

/** Championship limits (not the +1 lb allowance for non-title fights). */
const LIMIT_LB: Record<string, number> = {
  Strawweight: 115,
  Flyweight: 125,
  Bantamweight: 135,
  Featherweight: 145,
  Lightweight: 155,
  Welterweight: 170,
  Middleweight: 185,
  "Light Heavyweight": 205,
  Heavyweight: 265,
};
function normalized(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
export function isVerifiedBmf(eventName: string, first: string, second: string): boolean {
  if (!/\bUFC\s*335\b/i.test(eventName)) return false;
  const names = [normalized(first), normalized(second)];
  return names.some((n) => n.includes("oliveira")) && names.some((n) => n.includes("lopes"));
}

export type BeltKind = "bmf" | "ufc" | null;

/** Sourced event notes can contain championship metadata even when the
 * upstream title_fight flag is false (e.g. UFC 336). */
export function championshipFromNote(note: string | null | undefined): boolean {
  if (!note) return false;
  return /\\b(?:for|contested for)\\s+the\\s+(?:(?:interim|vacant|undisputed)\\s+)?(?:ufc\\s+)?[a-z -]*?\\bchampionship\\b/i.test(note)
    || /\\b(?:ufc\\s+)?(?:interim\\s+)?[a-z -]*?\\btitle\\s+(?:fight|bout)\\b/i.test(note);
}
export function isInterimTitle(note: string | null | undefined): boolean {
  return /\\binterim\\b/i.test(note ?? "") && championshipFromNote(note);
}
export function beltKind(eventName: string, first: string, second: string, titleFight: boolean, note?: string | null): BeltKind {
  if (isVerifiedBmf(eventName, first, second) || /\\bBMF\\b/i.test(note ?? "")) return "bmf";
  return titleFight || championshipFromNote(note) ? "ufc" : null;
}
export function divisionWithKg(raw: string | null | undefined): string {
  const name = weightClass(raw);
  if (!raw) return name;
  const women = raw.startsWith("Women's ");
  const key = women ? raw.slice(8) : raw;
  const lb = LIMIT_LB[key];
  if (!lb) return name;
  const kg = (lb * 0.45359237).toFixed(1).replace(".", ",");
  return `${name} · até ${kg} kg`;
}

const BELTS = {
  bmf: {
    title: "Cinturão BMF",
    image: "https://upload.wikimedia.org/wikipedia/commons/6/60/20200224002704%21UFC_244_BMFBelt.png",
    credit: "MMAnytt.se · CC BY 3.0",
    source: "https://commons.wikimedia.org/wiki/File:20200224002704!UFC_244_BMFBelt.png",
  },
  ufc: {
    title: "Cinturão UFC",
    image: "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/UFC_Championship_Belt.jpg/330px-UFC_Championship_Belt.jpg",
    credit: "Andrius Petrucenia · CC BY-SA 2.0",
    source: "https://commons.wikimedia.org/wiki/File:UFC_Championship_Belt.jpg",
  },
} as const;

/** Compact inline championship indicator; no extra card, no belt on non-title fights. */
export function TitleBelt({ eventName, first, second, titleFight, division, note }: {
  eventName: string;
  first: string;
  second: string;
  titleFight: boolean;
  division: string | null | undefined;
  note?: string | null;
}) {
  const kind = beltKind(eventName, first, second, titleFight, note);
  const belt = kind ? BELTS[kind] : null;
  const interim = kind === "ufc" && isInterimTitle(note);
  return (
    <div className="flex min-w-0 items-center gap-3">
      {belt && (
        <a href={belt.source} target="_blank" rel="noopener noreferrer" aria-label={`Crédito da foto: ${belt.credit}`}
          className="shrink-0 rounded-md focus-visible:outline-offset-2" title={belt.credit}>
          <img src={belt.image} alt={belt.title} width={84} height={52} loading="lazy"
            className="h-12 w-[4.75rem] rounded-md border border-line-soft bg-raised object-contain sm:h-14 sm:w-[5.5rem]"
            onError={(e) => { e.currentTarget.style.display = "none"; }} />
        </a>
      )}
      <span className="min-w-0 text-sm leading-snug">
        {belt && <span className="block font-extrabold text-text">{belt.title}{interim ? " interino" : ""}</span>}
        <span className={belt ? "block text-xs text-muted" : "font-semibold text-text"}>{divisionWithKg(division)}</span>
        {belt && <a href={belt.source} target="_blank" rel="noopener noreferrer"
          className="mt-0.5 block text-[10px] text-faint underline-offset-2 hover:underline" title={belt.credit}>
          Foto: {belt.credit}
        </a>}
      </span>
    </div>
  );
}

/** The event summary omits bout notes. Read the validated event snapshot so
 * that home can detect title fights even when title_fight=false upstream. */
export function SummaryTitleBelt({ event }: { event: EventSummary }) {
  const detail = useData(() => api.event(event.id), "belt-event-" + event.id);
  const main = event.main;
  if (!main) return null;
  const note = detail.status === "ready" ? detail.data.bouts.find((b) => b.order === 0)?.note : null;
  return <TitleBelt eventName={event.name} first={main.a_name} second={main.b_name}
    titleFight={main.title_fight} division={main.weight_class} note={note} />;
}
