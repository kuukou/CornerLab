/** A compact, descriptive fighter brief built only from validated dated UFC bouts. */
import type { FighterProfile } from "@/data/schema";
import { completedDatedFights } from "./fightIntelligence";

const FINISH = /^(KO|TKO|SUB)/i;

export interface FighterDossierReport {
  sample: number;
  careerSample: number;
  wins: number;
  losses: number;
  draws: number;
  nc: number;
  winFinishes: number;
  strikeCoverage: number;
  identifiableOpponents: number;
  lastDate: string | null;
}

export function fighterDossier(fighter: FighterProfile): FighterDossierReport {
  const history = completedDatedFights(fighter);
  const recent = history.slice(0, 5);
  return {
    sample: recent.length,
    careerSample: history.length,
    wins: recent.filter((f) => f.outcome === "win").length,
    losses: recent.filter((f) => f.outcome === "loss").length,
    draws: recent.filter((f) => f.outcome === "draw").length,
    nc: recent.filter((f) => f.outcome === "nc").length,
    winFinishes: recent.filter((f) => f.outcome === "win" && FINISH.test(f.method ?? "")).length,
    strikeCoverage: recent.filter((f) =>
      f.sig_strikes !== null && Number.isFinite(f.sig_strikes) &&
      f.sig_strikes_against !== null && Number.isFinite(f.sig_strikes_against)).length,
    identifiableOpponents: recent.filter((f) => f.opponent_id !== null).length,
    lastDate: recent[0]?.date ?? null,
  };
}
