import type { FighterProfile } from "@/data/schema";
import { ageFrom, fmt } from "@/lib/format";
import { METRICS, metricByKey } from "@/lib/metrics";
import { TaleOfTheTape, rowFromMetric, type TapeRow } from "./TaleOfTheTape";
import { FighterIdentity } from "@/components/fighter/FighterNickname";

const signedInt = (unit: string) => (a: number, b: number) => {
  const d = Math.round(a - b);
  if (d === 0) return "igual";
  return `${d > 0 ? "◂" : ""} ${Math.abs(d)} ${unit} ${d < 0 ? "▸" : ""}`.trim();
};

export function physicalRows(a: FighterProfile, b: FighterProfile): TapeRow[] {
  return [
    {
      key: "age",
      label: "Idade",
      a: ageFrom(a.date_of_birth),
      b: ageFrom(b.date_of_birth),
      format: (v) => (v == null ? "—" : `${v}`),
      higherIsBetter: null,
      diff: signedInt("anos"),
    },
    {
      key: "height",
      label: "Altura",
      a: a.height_cm,
      b: b.height_cm,
      format: (v) => (v == null ? "—" : `${Math.round(v)}`),
      higherIsBetter: null,
      diff: signedInt("cm"),
    },
    {
      key: "reach",
      label: "Envergadura",
      a: a.reach_cm,
      b: b.reach_cm,
      format: (v) => (v == null ? "—" : `${Math.round(v)}`),
      higherIsBetter: null,
      diff: signedInt("cm"),
    },
    {
      key: "ufc",
      label: "Lutas no UFC registradas",
      description: "Lutas concluídas no UFC presentes na fonte. Indica o tamanho da amostra das médias abaixo.",
      kind: "objective",
      a: a.derived.ufc_fights,
      b: b.derived.ufc_fights,
      format: fmt.int,
      higherIsBetter: null,
      diff: signedInt("lutas"),
    },
  ];
}

const HOME_KEYS = ["slpm", "acc", "sdef", "diff", "td", "tddef"];

export function MatchupTape({
  a,
  b,
  variant = "full",
}: {
  a: FighterProfile;
  b: FighterProfile;
  variant?: "full" | "compact" | "physical";
}) {
  const defs = variant === "physical" ? [] : variant === "full" ? METRICS : HOME_KEYS.map((k) => metricByKey[k]!);
  const rows = [
    ...physicalRows(a, b).filter((r) => variant !== "compact" || r.key !== "age"),
    ...defs.map((d) => rowFromMetric(d, d.get(a), d.get(b))),
  ];
  return (
    <TaleOfTheTape
      aName={<FighterIdentity id={a.id} name={a.name} nickname={a.nickname} />}
      bName={<FighterIdentity id={b.id} name={b.name} nickname={b.nickname} />}
      rows={rows}
      dense={variant === "compact"}
      caption={`Comparação entre ${a.name} e ${b.name}`}
    />
  );
}
