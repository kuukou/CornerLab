import { describe, expect, it } from "vitest";
import { completedDatedFights, fighterRecent, fightIntelligence, recentVolumeWindows, verifiedRoundVolume } from "./fightIntelligence";
import { testFight, testProfile } from "@/test/fightIntelligenceFixture";

describe("Fight Intelligence — leitura sem previsão", () => {
  it("ordena por data, remove agenda e IDs duplicados sem mutar a fonte", () => {
    const fights = [
      testFight(1, { outcome: "loss" }),
      testFight(7, { outcome: "upcoming" }),
      testFight(3),
      testFight(3, { outcome: "draw", sig_strikes: 999 }),
      testFight(2),
      testFight(4, { date: null }),
    ];
    const p = testProfile("Atleta A", fights);
    expect(completedDatedFights(p).map((f) => f.fight_id)).toEqual([
      testFight(3).fight_id, testFight(2).fight_id, testFight(1).fight_id,
    ]);
    expect(fights[0]?.date).toBe("2026-01-01");
    expect(fights).toHaveLength(6);
  });

  it("conta apenas resultados recentes concluídos e datados, sem presumir vitórias", () => {
    const p = testProfile("Atleta A", [
      ...Array.from({ length: 7 }, (_, i) => testFight(i + 1, {
        outcome: i % 2 ? "loss" : "win",
      })),
      testFight(8, { outcome: "upcoming" }),
    ]);
    const recent = fighterRecent(p);
    expect(recent.results).toEqual({
      total: 5, wins: 3, losses: 2, draws: 0, noContests: 0,
    });
    expect(recent.ufcFights).toBe(7);
  });

  it("inclui empates e NC nos denominadores, mas nunca agenda", () => {
    const p = testProfile("Atleta A", [
      testFight(1, { outcome: "draw" }),
      testFight(2, { outcome: "nc" }),
      testFight(3, { outcome: "loss" }),
      testFight(4, { outcome: "win" }),
      testFight(5, { outcome: "upcoming" }),
    ]);
    expect(fighterRecent(p).results).toEqual({
      total: 4, wins: 1, losses: 1, draws: 1, noContests: 1,
    });
  });

  it("mostra tendência 3+3 só com pelo menos duas observações por janela", () => {
    const p = testProfile("Atleta A", [
      ...Array.from({ length: 6 }, (_, i) => testFight(i + 1, {
        sig_strikes: (i + 1) * 10, takedowns: i + 1,
      })),
    ]);
    const windows = recentVolumeWindows(p);
    const sl = windows.find((x) => x.key === "sig_strikes")!;
    expect(sl.latestAverage).toBe(50);
    expect(sl.previousAverage).toBe(20);
    expect(sl.latestSample).toBe(3);
    expect(sl.previousSample).toBe(3);
    expect(windows.find((x) => x.key === "takedowns")?.latestAverage).toBe(5);
  });

  it("não imputa valor zero para estatística ausente", () => {
    const fights = Array.from({ length: 6 }, (_, i) => testFight(i + 1, {
      sig_strikes: i === 4 || i === 5 ? null : (i + 1) * 10,
      takedowns: i < 3 ? null : 0,
    }));
    const p = testProfile("Atleta A", fights);
    const windows = recentVolumeWindows(p);
    expect(windows.find((w) => w.key === "sig_strikes")).toBeUndefined();
    expect(windows.find((w) => w.key === "takedowns")).toBeUndefined();
  });

  it("mantém dados de resultados sem declarar vantagem se a amostra de um lado é pequena", () => {
    const a = testProfile("Atleta A", [testFight(1), testFight(2)]);
    const b = testProfile("Atleta B", Array.from({ length: 10 }, (_, i) => testFight(i + 1)));
    const report = fightIntelligence(a, b);
    expect(report.enoughCareerSample).toBe(false);
    expect(report.signals).toEqual([]);
    expect(report.a.results.total).toBe(2);
    expect(report.b.results.total).toBe(5);
  });

  it("respeita menor é melhor em golpes absorvidos e usa apenas métricas registradas", () => {
    const bouts = Array.from({ length: 7 }, (_, i) => testFight(i + 1));
    const a = testProfile("Atleta A", bouts, {
      career: {
        sig_strikes_landed_per_min: null, sig_strike_accuracy: null,
        sig_strikes_absorbed_per_min: 5, sig_strike_defense: null,
        takedowns_per_15: null, takedown_accuracy: null,
        takedown_defense: null, submissions_per_15: null,
      },
      derived: {
        ufc_fights: 7, ufc_wins: 7, ufc_losses: 0,
        finish_rate: null, finished_rate: null,
        striking_differential: null, recent_form: [], avg_final_round: null,
      },
    });
    const b = testProfile("Atleta B", bouts, {
      career: { ...a.career, sig_strikes_absorbed_per_min: 3 },
    });
    const report = fightIntelligence(a, b);
    expect(report.signals).toHaveLength(1);
    expect(report.signals[0]).toMatchObject({ key: "sapm", side: "b", group: "striking" });
    expect(report.signals[0]?.aValue).toBe("5,00");
    expect(report.signals[0]?.bValue).toBe("3,00");
  });

  it("limita a três sinais, no máximo dois por modalidade, sem inventar ranking preditivo", () => {
    const bouts = Array.from({ length: 7 }, (_, i) => testFight(i + 1));
    const a = testProfile("Atleta A", bouts);
    const b = testProfile("Atleta B", bouts, {
      career: {
        sig_strikes_landed_per_min: 2, sig_strike_accuracy: 0.32,
        sig_strikes_absorbed_per_min: 6, sig_strike_defense: 0.3,
        takedowns_per_15: 5, takedown_accuracy: 0.72,
        takedown_defense: 0.25, submissions_per_15: 2,
      },
      derived: {
        ufc_fights: 7, ufc_wins: 7, ufc_losses: 0,
        finish_rate: null, finished_rate: null,
        striking_differential: -4, recent_form: [], avg_final_round: null,
      },
    });
    const report = fightIntelligence(a, b);
    expect(report.signals).toHaveLength(3);
    expect(report.signals.filter((s) => s.group === "striking").length).toBeLessThanOrEqual(2);
    expect(report.signals.filter((s) => s.group === "grappling").length).toBeLessThanOrEqual(2);
    expect(report.signals.every((s) => !("probability" in s) && !("rank" in s))).toBe(true);
  });

  it("quando ambos os perfis não têm média numérica, não produz destaque", () => {
    const bouts = Array.from({ length: 5 }, (_, i) => testFight(i + 1));
    const base = testProfile("Atleta A", bouts);
    const none = {
      ...base.career,
      sig_strikes_landed_per_min: null, sig_strike_accuracy: null,
      sig_strikes_absorbed_per_min: null, sig_strike_defense: null,
      takedowns_per_15: null, takedown_accuracy: null,
      takedown_defense: null, submissions_per_15: null,
    };
    const a = { ...base, career: none, derived: { ...base.derived, striking_differential: null } };
    const b = { ...a, id: "bbbbbbbbbbbbbbbb", name: "Atleta B" };
    expect(fightIntelligence(a, b).signals).toEqual([]);
  });

  it("reúne apenas sequências completas verificadas, com amostra explícita por round", () => {
    const row = (round: number, sig: number | null) => ({
      round, sig_strikes: sig, sig_strikes_against: 4,
      sig_attempted: sig === null ? null : sig + 2, sig_attempted_against: 7,
      takedowns: 0, takedowns_against: 0,
      takedowns_attempted: 1, takedowns_attempted_against: 1,
      knockdowns: null, knockdowns_against: null,
      submissions: null, submissions_against: null,
      control_seconds: null, control_seconds_against: null,
    });
    const bouts = Array.from({ length: 5 }, (_, i) => testFight(i + 1, {
      round: 3, rounds: [row(1, 10 + i), row(2, 20 + i), row(3, i === 0 ? null : 30 + i)],
    }));
    const result = verifiedRoundVolume(testProfile("Atleta A", bouts));
    expect(result).toEqual([
      { round: 1, average: 12, sample: 5 },
      { round: 2, average: 22, sample: 5 },
      { round: 3, average: 32.5, sample: 4 },
    ]);
  });

  it("descarta sequências parciais e não inventa rounds ou zeros", () => {
    const row = {
      round: 1, sig_strikes: 0, sig_strikes_against: 2,
      sig_attempted: 1, sig_attempted_against: 3,
      takedowns: null, takedowns_against: null,
      takedowns_attempted: null, takedowns_attempted_against: null,
      knockdowns: null, knockdowns_against: null,
      submissions: null, submissions_against: null,
      control_seconds: null, control_seconds_against: null,
    };
    const p = testProfile("Atleta A", [
      testFight(1, { round: 3, rounds: [row] }),
      testFight(2, { round: 1, rounds: [row] }),
      testFight(3, { round: 1, rounds: [row], outcome: "upcoming" }),
      testFight(4, { round: 1, rounds: [{ ...row, sig_strikes: null }] }),
    ]);
    expect(verifiedRoundVolume(p)).toEqual([]);
    const two = testProfile("Atleta A", [testFight(2, { round: 1, rounds: [row] }), testFight(5, { round: 1, rounds: [row] })]);
    expect(verifiedRoundVolume(two)).toEqual([{ round: 1, average: 0, sample: 2 }]);
  });
  it("inclui rounds 4 e 5 somente quando existem duas sequências completas verificadas", () => {
    const row = (round: number, sig: number) => ({
      round, sig_strikes: sig, sig_strikes_against: 4,
      sig_attempted: sig + 2, sig_attempted_against: 7,
      takedowns: 0, takedowns_against: 0,
      takedowns_attempted: 1, takedowns_attempted_against: 1,
      knockdowns: null, knockdowns_against: null,
      submissions: null, submissions_against: null,
      control_seconds: null, control_seconds_against: null,
    });
    const rounds = (offset: number) =>
      Array.from({ length: 5 }, (_, i) => row(i + 1, offset + i + 1));
    const complete = testProfile("Atleta A", [
      testFight(1, { round: 5, rounds: rounds(10) }),
      testFight(2, { round: 5, rounds: rounds(20) }),
      testFight(3, { round: 5, rounds: rounds(30).slice(0, 4) }),
    ]);
    const result = verifiedRoundVolume(complete);
    expect(result.find((r) => r.round === 4)).toEqual({ round: 4, average: 19, sample: 2 });
    expect(result.find((r) => r.round === 5)).toEqual({ round: 5, average: 20, sample: 2 });
    expect(result).toHaveLength(5);
    const insufficient = testProfile("Atleta A", [
      testFight(1, { round: 5, rounds: rounds(10) }),
      testFight(2, { round: 3, rounds: rounds(20).slice(0, 3) }),
    ]);
    expect(verifiedRoundVolume(insufficient).some((r) => r.round >= 4)).toBe(false);
  });

});
