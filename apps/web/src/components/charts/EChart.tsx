import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/app/theme";
import type { EChartsCoreOption } from "echarts/core";

type Echarts = typeof import("./echarts-setup");

let modulePromise: Promise<Echarts> | null = null;
const loadEcharts = () => (modulePromise ??= import("./echarts-setup"));

/** Lê os tokens atuais do tema para usar dentro das opções dos gráficos. */
export function chartTokens() {
  const s = getComputedStyle(document.documentElement);
  const v = (name: string) => s.getPropertyValue(name).trim();
  return {
    text: v("--c-text"),
    muted: v("--c-muted"),
    faint: v("--c-faint"),
    line: v("--c-line"),
    lineSoft: v("--c-line-soft"),
    surface: v("--c-raised"),
    a: v("--c-side-a"),
    b: v("--c-side-b"),
    positive: v("--c-positive"),
    font: v("--font-sans"),
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
}
export type ChartTokens = ReturnType<typeof chartTokens>;

/**
 * Gráfico ECharts carregado sob demanda (chunk separado), com renderer SVG,
 * tema derivado dos tokens e redimensionamento automático.
 */
export function EChart({
  build,
  height = 280,
  label,
  deps,
}: {
  build: (t: ChartTokens) => EChartsCoreOption;
  height?: number;
  label: string;
  deps: unknown[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let chart: ReturnType<Echarts["echarts"]["init"]> | null = null;
    let ro: ResizeObserver | null = null;
    loadEcharts()
      .then(({ echarts }) => {
        if (disposed || !ref.current) return;
        chart = echarts.init(ref.current, null, { renderer: "svg" });
        const t = chartTokens();
        chart.setOption({ animation: !t.reducedMotion, animationDuration: 300, ...build(t) });
        ro = new ResizeObserver(() => chart?.resize());
        ro.observe(ref.current);
      })
      .catch(() => setFailed(true));
    return () => {
      disposed = true;
      ro?.disconnect();
      chart?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, ...deps]);

  if (failed) {
    return <p className="text-sm text-muted">Não foi possível carregar o gráfico. Recarregue a página.</p>;
  }
  return <div ref={ref} role="img" aria-label={label} style={{ height }} className="w-full" />;
}

/** Tooltip padrão: mesma superfície e tipografia em todos os gráficos. */
export function baseTooltip(t: ChartTokens) {
  return {
    trigger: "axis" as const,
    backgroundColor: t.surface,
    borderColor: t.line,
    borderWidth: 1,
    padding: [8, 12],
    textStyle: { color: t.text, fontFamily: t.font, fontSize: 12 },
    axisPointer: { type: "line" as const, lineStyle: { color: t.line } },
    extraCssText: "border-radius:8px;box-shadow:none;",
  };
}

export function baseAxis(t: ChartTokens) {
  return {
    axisLine: { lineStyle: { color: t.line } },
    axisTick: { show: false },
    axisLabel: { color: t.faint, fontFamily: t.font, fontSize: 11 },
    splitLine: { lineStyle: { color: t.lineSoft } },
  };
}
