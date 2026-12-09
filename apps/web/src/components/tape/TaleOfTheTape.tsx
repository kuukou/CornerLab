import { useEffect, useState, type ReactNode } from "react";
import { InfoTip } from "@/components/ui/InfoTip";
import { KindTag } from "@/components/ui/primitives";
import type { MetricDef } from "@/lib/metrics";

export interface TapeRow {
  key: string;
  label: string;
  description?: string;
  kind?: "objective" | "derived";
  a: number | null;
  b: number | null;
  format: (v: number | null) => string;
  higherIsBetter: boolean | null;
  /** Sem scaleMax a linha mostra apenas os valores, sem barras. */
  scaleMax?: number;
  /** Diferença exibida no centro quando não há barras (ex.: "+5 cm"). */
  diff?: (a: number, b: number) => string;
}

export function rowFromMetric(def: MetricDef, a: number | null, b: number | null): TapeRow {
  return {
    key: def.key,
    label: def.short ?? def.label,
    description: def.description,
    kind: def.kind,
    a,
    b,
    format: def.format,
    higherIsBetter: def.higherIsBetter,
    scaleMax: def.scaleMax,
  };
}

function edgeOf(row: TapeRow): "a" | "b" | null {
  const { a, b, higherIsBetter } = row;
  if (a == null || b == null || higherIsBetter == null || a === b) return null;
  return (higherIsBetter ? a > b : a < b) ? "a" : "b";
}

function share(v: number | null, max: number | undefined) {
  if (v == null || !max) return 0;
  return Math.max(0.02, Math.min(1, Math.abs(v) / max));
}

/**
 * Elemento-assinatura do CornerLab: comparação espelhada a partir de um eixo central.
 * Vermelho = lado A, azul = lado B. A cor indica o lado da comparação, não vantagem.
 * Vantagem é indicada por intensidade (barra sólida e valor em destaque).
 */
export function TaleOfTheTape({
  aName,
  bName,
  rows,
  caption,
  dense = false,
}: {
  aName: ReactNode;
  bName: ReactNode;
  rows: TapeRow[];
  caption?: string;
  dense?: boolean;
}) {
  return (
    <div role="table" aria-label={caption ?? "Comparação lado a lado"} className="w-full">
      <div role="rowgroup">
        <div role="row" className="grid grid-cols-2 items-end gap-3 border-b border-line pb-3">
          <span role="columnheader" className="flex min-w-0 items-center gap-2 text-sm font-semibold">
            <span className="size-2.5 shrink-0 rounded-[2px] bg-side-a" aria-hidden="true" />
            <span className="truncate">{aName}</span>
          </span>
          <span role="columnheader" className="flex min-w-0 items-center justify-end gap-2 text-sm font-semibold">
            <span className="truncate">{bName}</span>
            <span className="size-2.5 shrink-0 rounded-[2px] bg-side-b" aria-hidden="true" />
          </span>
        </div>
      </div>
      <div role="rowgroup">
        {rows.map((row, i) => (
          <TapeLine key={row.key} row={row} dense={dense} index={i} />
        ))}
      </div>
    </div>
  );
}

function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return mounted;
}

function TapeLine({ row, dense, index }: { row: TapeRow; dense: boolean; index: number }) {
  const e = edgeOf(row);
  const mounted = useMounted();
  const barStyle = (v: number | null) => ({
    width: `${mounted ? share(v, row.scaleMax) * 100 : 0}%`,
    transitionDelay: `${Math.min(index, 12) * 35}ms`,
  });
  const hasBars = row.scaleMax != null;
  const valueCls = (side: "a" | "b") =>
    `num wdth-condensed font-semibold leading-none ${dense ? "text-lg" : "text-xl sm:text-2xl"} ${
      e === null || e === side ? "text-text" : "text-faint"
    }`;
  const centerDiff =
    !hasBars && row.diff && row.a != null && row.b != null ? row.diff(row.a, row.b) : null;

  return (
    <div
      role="row"
      className={`group grid grid-cols-[3.75rem_1fr_3.75rem] sm:grid-cols-[5rem_1fr_5rem] items-center gap-x-3 border-b border-line-soft transition-colors duration-150 hover:bg-hover focus-within:bg-hover sm:gap-x-5 ${
        dense ? "py-2.5" : "py-3.5"
      }`}
    >
      <span role="cell" className={valueCls("a")}>
        {row.format(row.a)}
      </span>

      <div role="rowheader" className="min-w-0">
        <div className="mb-1.5 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
          <span className="truncate">{row.label}</span>
          {row.description && (
            <InfoTip label={row.label}>
              {row.description}
              {row.kind && (
                <span className="mt-2 block">
                  <KindTag kind={row.kind} />
                </span>
              )}
            </InfoTip>
          )}
        </div>
        {hasBars ? (
          <div className="grid grid-cols-2 gap-px" aria-hidden="true">
            <div className="flex h-1.5 justify-end overflow-hidden rounded-l-full bg-line-soft">
              <span
                className={`h-full rounded-l-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${
                  e === "b" ? "bg-side-a-soft" : "bg-side-a"
                }`}
                style={barStyle(row.a)}
              />
            </div>
            <div className="flex h-1.5 overflow-hidden rounded-r-full bg-line-soft">
              <span
                className={`h-full rounded-r-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${
                  e === "a" ? "bg-side-b-soft" : "bg-side-b"
                }`}
                style={barStyle(row.b)}
              />
            </div>
          </div>
        ) : (
          <div className="text-center text-2xs text-faint num">{centerDiff ?? " "}</div>
        )}
      </div>

      <span role="cell" className={`${valueCls("b")} text-right`}>
        {row.format(row.b)}
      </span>
    </div>
  );
}
