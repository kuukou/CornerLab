import { useEffect, useState } from "react";
import type { AnnouncedSchedule } from "@/data/eventTiming";

export function countdownLabel(iso: string, now: number): string | null {
  const diff = Date.parse(iso) - now;
  if (!Number.isFinite(diff) || diff <= 0) return null;
  const minutes = Math.ceil(diff / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  return days ? `${days}d ${hours}h ${mins}min` : hours ? `${hours}h ${mins}min` : `${mins}min`;
}

/** Expected schedule is not proof that a fight has started. */
export function EventCountdown({ schedule }: { schedule: AnnouncedSchedule }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const eventLeft = countdownLabel(schedule.eventStartUtc, now);
  const mainLeft = countdownLabel(schedule.mainCardStartUtc, now);
  return <span className="text-xs text-muted" aria-live="off">
    {eventLeft ? `Evento em ${eventLeft}` : "Horário previsto do evento já passou"}
    {mainLeft ? ` · Card principal em ${mainLeft}` : ""}
  </span>;
}
