import type { FightLine, FighterProfile } from "@/data/schema";

export function testFight(
  n: number,
  overrides: Partial<FightLine> = {},
): FightLine {
  return {
    fight_id: n.toString(16).padStart(16, "0"),
    event_id: null,
    event_name: "Evento de teste",
    date: "2026-01-" + String(n).padStart(2, "0"),
    opponent_id: null,
    opponent_name: "Adversário " + n,
    outcome: "win",
    method: "U-DEC",
    method_detail: null,
    round: 3,
    time: "5:00",
    knockdowns: null,
    knockdowns_against: null,
    sig_strikes: n * 10,
    sig_strikes_against: n * 5,
    takedowns: n,
    takedowns_against: null,
    sub_attempts: null,
    sub_attempts_against: null,
    ...overrides,
  };
}

export function testProfile(
  name: string,
  fights: FightLine[],
  overrides: Partial<FighterProfile> = {},
): FighterProfile {
  const complete = fights.filter((f) => f.outcome !== "upcoming");
  const wins = complete.filter((f) => f.outcome === "win").length;
  const losses = complete.filter((f) => f.outcome === "loss").length;
  return {
    id: name === "Atleta A" ? "aaaaaaaaaaaaaaaa" : "bbbbbbbbbbbbbbbb",
    name,
    nickname: null,
    record: { wins, losses, draws: 0, no_contests: 0 },
    record_scope: "ufc",
    last_fight_date: complete.at(-1)?.date ?? null,
    weight_class: "Lightweight",
    height_cm: 180,
    reach_cm: 180,
    stance: "Orthodox",
    date_of_birth: "1990-01-01",
    weight_kg: 70,
    career: {
      sig_strikes_landed_per_min: 5,
      sig_strike_accuracy: 0.52,
      sig_strikes_absorbed_per_min: 3,
      sig_strike_defense: 0.56,
      takedowns_per_15: 1.5,
      takedown_accuracy: 0.45,
      takedown_defense: 0.65,
      submissions_per_15: 0.4,
    },
    fights,
    derived: {
      ufc_fights: complete.length,
      ufc_wins: wins,
      ufc_losses: losses,
      finish_rate: null,
      finished_rate: null,
      striking_differential: 2,
      recent_form: complete.slice(-5).map((x) => x.outcome === "upcoming" ? "nc" : x.outcome),
      avg_final_round: null,
    },
    provenance: {
      source_id: "fixture",
      source_url: null,
      collected_at: "2026-12-08T12:00:00Z",
      content_sha256: null,
    },
    ...overrides,
  };
}
