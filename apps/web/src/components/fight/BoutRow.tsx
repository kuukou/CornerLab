import { useId, useState } from "react";
import { Link } from "react-router";
import { api } from "@/data/api";
import type { Bout, FighterProfile } from "@/data/schema";
import type { LiveBout } from "@/data/liveSchema";
import { LiveBoutInfo } from "./LiveBoutInfo";
import { useData } from "@/data/useData";
import { method, weightClass } from "@/lib/format";
import { championshipFromNote } from "@/components/fight/TitleBelt";
import { FighterLink } from "@/components/fighter/FighterLink";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { MatchupTape } from "@/components/tape/MatchupTape";
import { FightIntelligence } from "./FightIntelligence";
import { FightIQStudio } from "./FightIQStudio";
import { ChanceButton } from "./ChanceButton";
import { Icon } from "@/components/ui/Icon";

export function resultLine(b: Bout): string | null {
  const r = b.result;
  if (!r) return null;
  const winner = r.winner_id === b.a_id ? b.a_name : r.winner_id === b.b_id ? b.b_name : null;
  const head = winner ? `${winner} venceu` : r.outcome === "draw" ? "Empate" : "Sem resultado";
  const how = r.method ? ` por ${method(r.method).toLowerCase()}` : "";
  const when = r.round ? `, round ${r.round}${r.time ? ` (${r.time})` : ""}` : "";
  return head + how + when;
}

function Analysis({ a, b, upcoming }: { a: string; b: string; upcoming: boolean }) {
  const pair = useData<[FighterProfile, FighterProfile]>(
    () => Promise.all([api.fighter(a), api.fighter(b)]),
    `${a}-${b}`,
  );
  if (pair.status === "loading") return <div className="skeleton h-72 rounded-md" aria-hidden="true" />;
  if (pair.status === "error") return <p className="text-sm text-muted">Perfis indisponíveis no momento.</p>;
  return (
    <>
      {upcoming && <FightIQStudio a={pair.data[0]} b={pair.data[1]} compact />}
      <MatchupTape a={pair.data[0]} b={pair.data[1]} variant="compact" />
      {upcoming && <FightIntelligence a={pair.data[0]} b={pair.data[1]} variant="compact" />}
      {upcoming && <ChanceButton key={`${a}-${b}`} a={pair.data[0]} b={pair.data[1]} />}
      <Link
        to={`/comparar?a=${a}&b=${b}`}
        className="corner-action mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-accent/40 px-4 text-sm font-semibold text-text hover:bg-accent/10"
      >
        Análise completa do confronto <Icon name="chevronRight" size={16} />
      </Link>
    </>
  );
}

/**
 * Linha de luta de um card. Em lutas com os dois lutadores identificados, a análise estatística
 * abre ali mesmo (revelação progressiva), sem sair da página.
 */
export function BoutRow({ bout, label, defaultOpen = false, liveBout, timing }: { bout: Bout; label?: string; defaultOpen?: boolean; liveBout?: LiveBout; timing?: string | null }) {
  const [open, setOpen] = useState(defaultOpen && !!bout.a_id && !!bout.b_id);
  const panel = useId();
  const canAnalyze = !!bout.a_id && !!bout.b_id;
  const loser = (id: string | null) => (bout.result?.winner_id && bout.result.winner_id !== id ? "text-muted" : "");
  const titleFight = bout.title_fight || championshipFromNote(bout.note) || /\bBMF\b/i.test(bout.note ?? "");
  const missing = [bout.a_id ? null : bout.a_name, bout.b_id ? null : bout.b_name].filter(Boolean);

  return (
    <li className="corner-fight-card group relative mb-3 overflow-hidden rounded-2xl border border-line bg-surface transition-colors hover:border-accent/35 hover:bg-raised/35">
      <div className="grid grid-cols-1 items-center gap-4 p-4 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:gap-5 sm:p-5">
        <span className="hidden text-xs font-semibold uppercase tracking-wide text-muted sm:block">
          {label ?? weightClass(bout.weight_class)}
          {label && <span className="block">{weightClass(bout.weight_class)}</span>}
          {titleFight && (
            <span className="mt-1 flex items-center gap-1 text-accent">
              <Icon name="belt" size={14} /> Cinturão
            </span>
          )}
        </span>
        <span className="min-w-0">
          <span className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-faint sm:hidden">
            <span>{label ?? weightClass(bout.weight_class)}</span>
            {label && <span>{weightClass(bout.weight_class)}</span>}
            {bout.title_fight && <span className="inline-flex items-center gap-1 text-accent"><Icon name="belt" size={14} /> Cinturão</span>}
          </span>
          <span className="grid min-w-0 grid-cols-1 items-center gap-2 text-sm font-bold leading-snug sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-x-3 sm:text-base">
            <span className="flex min-w-0 items-center gap-2">
              <FighterPhoto id={bout.a_id} name={bout.a_name} />
              <FighterLink id={bout.a_id} className={`min-w-0 break-normal [overflow-wrap:normal] ${loser(bout.a_id)}`}>
                {bout.a_name}
              </FighterLink>
            </span>
            <span className="w-fit justify-self-center rounded-full border border-line bg-raised px-2.5 py-1 text-[0.65rem] font-black uppercase tracking-wide text-faint" aria-label="versus">vs</span>
            <span className="flex min-w-0 items-center justify-start gap-2 text-left sm:justify-end sm:text-right">
              <FighterLink id={bout.b_id} className={`order-2 min-w-0 break-normal [overflow-wrap:normal] sm:order-1 ${loser(bout.b_id)}`}>
                {bout.b_name}
              </FighterLink>
              <FighterPhoto id={bout.b_id} name={bout.b_name} className="order-1 sm:order-2" />
            </span>
          </span>
          {bout.result && <span className="mt-2 block text-xs font-medium text-muted">{resultLine(bout)}</span>}
          {timing && !bout.result && <span className="mt-2 block text-xs font-medium text-muted">Previsão de início: <span className="num text-text">{timing}</span> (Brasília)</span>}
          {!bout.result && liveBout && <LiveBoutInfo bout={liveBout} />}
          {bout.note && <span className="mt-1 block text-xs text-muted measure">{bout.note}</span>}
          {!bout.result && bout.sources.length > 0 && (
            <span className="mt-1 flex flex-wrap gap-x-3 text-2xs text-faint">
              <span>Fontes:</span>
              {bout.sources.map((s) => (
                <a
                  key={s.url}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="underline underline-offset-2 hover:text-text"
                >
                  {s.label}
                </a>
              ))}
            </span>
          )}
        </span>
        {canAnalyze ? (
          <div className="flex flex-wrap items-center gap-2 sm:max-w-[15rem] sm:justify-end">
            <Link
              to={`/comparar?a=${bout.a_id}&b=${bout.b_id}`}
              aria-label={`Análise completa: ${bout.a_name} contra ${bout.b_name}`}
              className="corner-action inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-on-accent hover:bg-accent-strong"
            >
              Análise completa <Icon name="chevronRight" size={16} />
            </Link>
            <button type="button" onClick={() => setOpen((v) => !v)}
              aria-expanded={open} aria-controls={panel}
              className="press inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-bg/50 px-4 text-sm font-semibold text-muted hover:border-accent/50 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
            >
              {open ? "Fechar prévia" : "Prévia rápida"}
              <Icon name="chevronDown" size={16} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
            </button>
          </div>
        ) : (
          <span className="text-xs text-faint sm:text-right"
                title={`${missing.join(" e ")} sem histórico no UFC na base`}>
            Sem comparação
          </span>
        )}
      </div>
      {open && canAnalyze && (
        <div id={panel} className="animate-expand border-t border-line-soft bg-bg/35 px-3 pb-8 pt-5 sm:px-6">
          <div className="mx-auto max-w-3xl">
            <Analysis a={bout.a_id!} b={bout.b_id!} upcoming={!bout.result} />
          </div>
        </div>
      )}
    </li>
  );
}
