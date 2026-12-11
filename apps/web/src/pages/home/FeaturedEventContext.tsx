import { Link } from "react-router";
import type { Bout, EventSummary, FightEvent } from "@/data/schema";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { Icon } from "@/components/ui/Icon";
import { weightClass } from "@/lib/format";

const UFC335_SOURCE = "https://www.ufc.com.br/news/ufc-335-card-completo-horario-e-onde-assistir-ao-vivo";

/** Editorial facts must match the confirmed event AND the announced fighters. */
export function verifiedMainTitle(event: EventSummary): { label: string; source: string } | null {
  const main = event.main;
  if (!main?.title_fight || !/\bUFC\s*335\b/i.test(event.name)) return null;
  const names = [main.a_name, main.b_name].map((n) => n.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase());
  if (!names.some((n) => n.includes("oliveira")) || !names.some((n) => n.includes("lopes"))) return null;
  return { label: "Cinturão BMF", source: UFC335_SOURCE };
}

function coMain(event: FightEvent): Bout | null {
  const ordered = [...event.bouts].sort((a, b) => a.order - b.order);
  if (ordered.length < 2 || ordered[0]?.order === ordered[1]?.order) return null;
  return ordered[1] ?? null;
}

/** Shows the secondary featured matchup using published, validated event data. */
export function FeaturedEventContext({ summary }: { summary: EventSummary }) {
  const state = useData(() => api.event(summary.id), "featured-context-" + summary.id);
  if (state.status !== "ready") return null;
  const bout = coMain(state.data);
  if (!bout) return null;
  const canCompare = !!bout.a_id && !!bout.b_id;
  const link = canCompare
    ? `/comparar?a=${bout.a_id}&b=${bout.b_id}`
    : `/eventos/${summary.id}`;
  return (
    <section aria-label="Co-main event" className="mt-6 border-t border-line-soft pt-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-extrabold uppercase tracking-[.14em] text-faint">Co-main event</h2>
        <span className="text-xs text-muted">{weightClass(bout.weight_class)}</span>
      </div>
      <Link to={link} className="corner-interactive-surface group flex min-w-0 items-center justify-between gap-2 rounded-xl border border-line bg-surface/60 p-3 transition-colors hover:border-accent/40 hover:bg-raised">
        <span className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
          <FighterPhoto id={bout.a_id} name={bout.a_name} className="!size-14 !rounded-lg" />
          <span className="max-w-full break-words text-xs font-bold leading-tight text-text sm:text-sm">{bout.a_name}</span>
        </span>
        <span className="shrink-0 text-xs font-black tracking-wide text-faint" aria-hidden="true">VS</span>
        <span className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
          <FighterPhoto id={bout.b_id} name={bout.b_name} className="!size-14 !rounded-lg" />
          <span className="max-w-full break-words text-xs font-bold leading-tight text-text sm:text-sm">{bout.b_name}</span>
        </span>
        <Icon name="chevronRight" size={17} className="shrink-0 text-faint transition-colors group-hover:text-accent" />
      </Link>
      <p className="mt-2 text-center text-xs text-faint">{canCompare ? "Toque para analisar o confronto" : "Toque para ver o card"}</p>
    </section>
  );
}
