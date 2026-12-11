import { useId, useState } from "react";
import { Link } from "react-router";
import type { FighterProfile } from "@/data/schema";
import { FighterAnatomy } from "./FighterAnatomy";
import {
  TECHNICAL_DOMAINS, technicalReading, technicalVisualSignal,
  type TechnicalDomain, type VisualStrength,
} from "@/lib/fightIQStudioModel";
import { Icon } from "@/components/ui/Icon";

type Side = "a" | "b";

function AthleteMap({ fighter, side, focus, strength, favorable, total, insufficient, metricSelected }: {
  fighter: FighterProfile;
  side: Side;
  focus: TechnicalDomain;
  strength: VisualStrength;
  favorable: number;
  total: number;
  insufficient: boolean;
  metricSelected: boolean;
}) {
  const isA = side === "a";
  const description = insufficient
    ? "Comparação visual neutra"
    : metricSelected
      ? strength === "strong" ? "Melhor média selecionada" : strength === "soft" ? "Média menos favorável" : "Sem vantagem verificada"
      : total < 2
        ? "Poucos dados comparáveis"
        : favorable + " de " + total + (total === 1 ? " média comparável" : " médias comparáveis") + (favorable === 1 ? " favorável" : " favoráveis");

  return (
    <div aria-label={"Mapa técnico de " + fighter.name}
      className={"order-1 flex min-w-0 flex-col items-center border-b border-line-soft px-2 py-4 sm:px-4 lg:py-6 " +
        (isA ? "border-r lg:order-1 lg:border-b-0" : "order-2 lg:order-3 lg:border-b-0 lg:border-l lg:border-r-0")}>
      <span className={"inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[.08em] " + (isA ? "text-side-a" : "text-side-b")}>
        <span aria-hidden="true" className={"size-2 rounded-full " + (isA ? "bg-side-a" : "bg-side-b")} />
        Corner {isA ? "vermelho" : "azul"}
      </span>
      <Link to={"/lutadores/" + fighter.id} className="mt-2 max-w-full text-center text-xs font-extrabold leading-snug text-text underline-offset-4 hover:underline focus-visible:underline sm:text-sm">
        <span className="block break-words">{fighter.name}</span>
      </Link>
      {fighter.nickname?.trim() && (
        <p className="mt-1 max-w-full break-words text-center text-[11px] leading-snug text-muted">
          “{fighter.nickname.trim()}”
        </p>
      )}
      <div className="flex min-h-[10rem] flex-1 items-center justify-center sm:min-h-[12rem] lg:min-h-[14rem]">
        <FighterAnatomy focus={focus} side={side} strength={strength} fighterName={fighter.name} />
      </div>
      <p className="min-h-9 max-w-[11rem] text-center text-[11px] font-medium leading-snug text-muted"
        data-testid={"map-evidence-" + side}>
        {description}
      </p>
    </div>
  );
}

/**
 * Side-by-side evidence comparison:
 * two identified fighters, one silhouette per athlete, historical metric
 * readings in the middle. Region shading is strictly conceptual.
 */
export function FightIQStudio({ a, b, compact = false }: {
  a: FighterProfile;
  b: FighterProfile;
  compact?: boolean;
}) {
  const [focus, setFocus] = useState<TechnicalDomain>("striking");
  const [selectedMetric, setSelectedMetric] = useState<string | null>(null);
  const prefix = useId();
  const reading = technicalReading(a, b, focus);
  const currentMetric = reading.rows.find((row) => row.key === selectedMetric) ?? null;
  const signal = technicalVisualSignal(reading, currentMetric?.key ?? null);
  const sampleLimited = !reading.comparableSample;
  const insufficient = sampleLimited || (currentMetric ? !currentMetric.available : reading.compared < 2);
  const detail = sampleLimited
    ? "Pelo menos um atleta tem menos de cinco lutas UFC registradas. As médias ficam visíveis, mas o destaque comparativo é neutro."
    : currentMetric
      ? !currentMetric.available
        ? "Esta métrica não está disponível para os dois lutadores; nenhum lado é destacado."
        : !currentMetric.leader
          ? "As médias desta métrica estão iguais; os dois mapas permanecem neutros."
          : "Melhor média nesta métrica: " + (currentMetric.leader === "a" ? a.name : b.name) +
            ". Isso não representa vantagem em todas as técnicas da área."
      : signal.message;

  const changeFocus = (domain: TechnicalDomain) => {
    setFocus(domain);
    setSelectedMetric(null);
  };

  return (
    <section aria-label="Fight IQ 3.0 — mapa técnico interativo"
      className={"overflow-hidden rounded-2xl border border-line bg-surface/80 shadow-[0_16px_56px_-49px_rgba(0,0,0,.7)] " +
        (compact ? "mt-5" : "mt-6")}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-soft px-4 py-5 sm:px-6">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-[.16em] text-accent">Fight IQ 3.0 / Visão técnica</p>
          <h3 className="corner-title mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">Confronto lado a lado</h3>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
            Dois lutadores, indicadores de carreira e uma representação visual do que os números permitem comparar.
          </p>
        </div>
        <span className="rounded-full border border-line-soft bg-raised/60 px-3 py-1.5 text-xs font-medium text-muted">
          Menor amostra: <span className="num font-bold text-text">{reading.sample} lutas UFC</span>
        </span>
      </div>

      <div role="tablist" aria-label="Áreas técnicas do confronto"
        className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4 sm:px-6 sm:pt-5">
        {TECHNICAL_DOMAINS.map((domain, i) => (
          <button type="button" key={domain.id} role="tab" id={prefix + "-technical-tab-" + domain.id}
            aria-controls={prefix + "-technical-domain-panel"} aria-selected={focus === domain.id}
            tabIndex={focus === domain.id ? 0 : -1}
            onClick={() => changeFocus(domain.id)}
            onKeyDown={(event) => {
              const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
              if (!step && event.key !== "Home" && event.key !== "End") return;
              event.preventDefault();
              const next = event.key === "Home" ? 0 : event.key === "End"
                ? TECHNICAL_DOMAINS.length - 1
                : (i + step + TECHNICAL_DOMAINS.length) % TECHNICAL_DOMAINS.length;
              changeFocus(TECHNICAL_DOMAINS[next]!.id);
              event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
            }}
            className={"press min-h-14 rounded-xl border px-3 py-2.5 text-left transition-colors sm:min-h-16 " +
              (focus === domain.id
                ? "border-side-b/50 bg-side-b/10 text-text ring-1 ring-inset ring-side-b/20"
                : "border-line-soft bg-bg/40 text-muted hover:border-side-b/30 hover:text-text")}>
            <span className="block text-sm font-bold">{domain.name}</span>
            <span className="mt-0.5 block text-[11px] leading-tight text-faint">{domain.subtitle}</span>
          </button>
        ))}
      </div>

      <div id={prefix + "-technical-domain-panel"} role="tabpanel"
        aria-labelledby={prefix + "-technical-tab-" + focus}
        className="grid min-w-0 grid-cols-2 lg:grid-cols-[minmax(0,11.25rem)_minmax(0,1fr)_minmax(0,11.25rem)]">
        <AthleteMap fighter={a} side="a" focus={focus} strength={signal.a}
          favorable={signal.aFavorable} total={reading.compared} insufficient={insufficient}
          metricSelected={!!currentMetric} />

        <div className="order-3 col-span-2 min-w-0 px-4 py-5 sm:px-6 lg:order-2 lg:col-span-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-lg font-extrabold">{reading.domain.name}</h4>
            <span className="text-xs text-faint">{reading.compared}/{reading.rows.length} métricas comparáveis</span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-muted">{reading.domain.note}</p>

          <div className="mt-4 grid min-w-0 grid-cols-2 gap-2 text-xs">
            <div className="min-w-0 rounded-lg border border-side-a/30 bg-side-a/5 px-3 py-2">
              <p className="truncate font-semibold text-text" title={a.name}>{a.name}</p>
              <p className="mt-1 text-muted" data-testid="domain-count-a">
                {sampleLimited ? "Amostra limitada" : reading.aLead + (reading.aLead === 1 ? " média favorável" : " médias favoráveis")}
              </p>
            </div>
            <div className="min-w-0 rounded-lg border border-side-b/30 bg-side-b/5 px-3 py-2 text-right">
              <p className="truncate font-semibold text-text" title={b.name}>{b.name}</p>
              <p className="mt-1 text-muted" data-testid="domain-count-b">
                {sampleLimited ? "Amostra limitada" : reading.bLead + (reading.bLead === 1 ? " média favorável" : " médias favoráveis")}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted">Selecione uma métrica para comparar isoladamente.</p>
            {currentMetric && (
              <button type="button" onClick={() => setSelectedMetric(null)}
                className="min-h-9 rounded-lg border border-line-soft px-3 text-xs font-semibold text-text hover:bg-hover">
                Visão geral
              </button>
            )}
          </div>

          <div className="mt-2 space-y-2">
            {reading.rows.map((row) => (
              <button type="button" key={row.key} onClick={() => setSelectedMetric(selectedMetric === row.key ? null : row.key)}
                aria-label={"Explorar métrica: " + row.label} aria-pressed={currentMetric?.key === row.key}
                className={"press block w-full min-w-0 rounded-xl border p-3 text-left transition-colors focus-visible:outline-offset-2 " +
                  (currentMetric?.key === row.key ? "border-side-b/55 bg-raised" : "border-line-soft hover:border-line hover:bg-hover/50")}>
                <span className="flex flex-wrap items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-text">{row.label}</span>
                  <span className="text-[11px] font-medium text-muted">
                    {sampleLimited ? "Amostra limitada" : row.leader
                      ? "Melhor média: " + (row.leader === "a" ? a.name : b.name)
                      : row.available ? "Médias iguais" : "Sem dados completos"}
                  </span>
                </span>
                <span className="mt-2 grid grid-cols-2 gap-2">
                  <span className={"min-w-0 rounded-lg border px-3 py-2 text-center text-base font-extrabold num " +
                    (reading.comparableSample && row.leader === "a" ? "border-side-a/40 bg-side-a/10 text-text" : "border-line-soft bg-bg/35 text-muted")}>
                    {row.aValue}
                  </span>
                  <span className={"min-w-0 rounded-lg border px-3 py-2 text-center text-base font-extrabold num " +
                    (reading.comparableSample && row.leader === "b" ? "border-side-b/40 bg-side-b/10 text-text" : "border-line-soft bg-bg/35 text-muted")}>
                    {row.bValue}
                  </span>
                </span>
              </button>
            ))}
          </div>

          <div role="status" aria-live="polite" className="mt-4 rounded-xl border border-line-soft bg-raised/45 px-4 py-3">
            <p className="text-sm font-semibold text-text">{detail}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {currentMetric ? currentMetric.explanation : reading.reading}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-faint">
              A cor é o corner. A intensidade representa apenas quantas médias disponíveis favorecem cada atleta,
              ou qual média foi selecionada. Não mede golpes por região do corpo, desempenho real ou chance de vitória.
            </p>
          </div>
          <details className="mt-3 rounded-xl border border-line-soft px-4 py-3">
            <summary className="flex min-h-6 cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-muted hover:text-text [&::-webkit-details-marker]:hidden">
              Entenda as fontes e os limites <Icon name="chevronDown" size={15}/>
            </summary>
            <div className="mt-3 space-y-2 border-t border-line-soft pt-3 text-xs leading-relaxed text-muted">
              {reading.rows.map((row) => <p key={row.key}><strong className="text-text">{row.label}:</strong> {row.explanation}</p>)}
              <p>As silhuetas são ícones conceituais; não existem aqui dados por membro, lesão, alvo ou posição de golpe.</p>
              <p>Os indicadores são médias históricas independentes, sem ajuste para força dos adversários. Não constituem previsão.</p>
            </div>
          </details>
        </div>

        <AthleteMap fighter={b} side="b" focus={focus} strength={signal.b}
          favorable={signal.bFavorable} total={reading.compared} insufficient={insufficient}
          metricSelected={!!currentMetric} />
      </div>
    </section>
  );
}
