import { Link } from "react-router";
import type { EventSummary } from "@/data/schema";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { fmt } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";

/** Only scheduled *main bouts* from the published public event index.
 * This cannot verify preliminary matchups, so never claim to show all fights.
 */
export function upcomingMainForFavorites(events: EventSummary[], ids: readonly string[]): EventSummary[] {
  const watched = new Set(ids);
  return events
    .filter((event) => event.status === "upcoming" && event.main !== null &&
      ((event.main.a_id !== null && watched.has(event.main.a_id)) ||
       (event.main.b_id !== null && watched.has(event.main.b_id))))
    .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))
    .slice(0, 3);
}

export function FavoriteMainEventRadar({ ids }: { ids: readonly string[] }) {
  const events = useData(api.events, "account-upcoming-main");
  if (events.status !== "ready") return null;
  const matches = upcomingMainForFavorites(events.data, ids);
  if (!matches.length) return null;
  return (
    <section className="corner-surface mt-5 rounded-2xl border border-line p-5 sm:p-6" aria-labelledby="favorite-main-radar">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="corner-eyebrow text-accent">Sua agenda</p>
          <h3 id="favorite-main-radar" className="corner-title mt-1 text-xl font-extrabold">Lutas principais no radar</h3>
        </div>
        <Link to="/watchlist" className="corner-link-arrow group inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-muted hover:text-accent">
          Agenda completa <span className="corner-link-arrow-icon"><Icon name="chevronRight" size={16} /></span>
        </Link>
      </div>
      <ul className="divide-y divide-line-soft">
        {matches.map((event) => (
          <li key={event.id}>
            <Link to={"/eventos/" + event.id} className="corner-link-arrow group flex min-h-16 items-center justify-between gap-3 py-3 hover:text-accent">
              <span className="min-w-0">
                <span className="block break-words text-sm font-bold">{event.main!.a_name} × {event.main!.b_name}</span>
                <span className="mt-1 block truncate text-xs text-muted">{event.name} · {fmt.date(event.date)}</span>
              </span>
              <span className="corner-link-arrow-icon shrink-0 text-accent"><Icon name="chevronRight" size={18} /></span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs leading-relaxed text-faint">Apenas lutas principais anunciadas com atletas identificados na base pública. Confrontos podem mudar; não são alertas push.</p>
    </section>
  );
}
