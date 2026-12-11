import { useId, useState } from "react";
import type { FighterProfile } from "@/data/schema";
import { FighterAnatomy } from "./FighterAnatomy";
import { TECHNICAL_DOMAINS, technicalReading, type TechnicalDomain } from "@/lib/fightIQStudioModel";
import { Icon } from "@/components/ui/Icon";

/** Rich, keyboard-accessible descriptive studio; never a target/impact heatmap. */
export function FightIQStudio({ a, b, compact = false }: {
  a: FighterProfile;
  b: FighterProfile;
  compact?: boolean;
}) {
  const [focus, setFocus] = useState<TechnicalDomain>("striking");
  const prefix = useId();
  const reading = technicalReading(a, b, focus);
  const currentIndex = TECHNICAL_DOMAINS.findIndex((d) => d.id === focus);
  const sampleLimited = !reading.comparableSample;
  return (
    <section aria-label="Fight IQ 3.0 — mapa técnico interativo"
      className={"overflow-hidden rounded-2xl border border-line bg-surface/80 shadow-[0_16px_56px_-49px_rgba(0,0,0,.7)] " + (compact ? "mt-5" : "mt-6")}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-soft px-4 py-5 sm:px-6">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-[.16em] text-accent">Fight IQ 3.0 / Anatomy</p>
          <h3 className="corner-title mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">Mapa técnico do confronto</h3>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Escolha uma área para explorar dados reais de trocação, defesa e grappling.
          </p>
        </div>
        <span className="rounded-full border border-line-soft bg-raised/60 px-3 py-1.5 text-xs font-medium text-muted">
          Amostra menor: <span className="num font-bold text-text">{reading.sample} lutas UFC</span>
        </span>
      </div>

      <div role="tablist" aria-label="Áreas técnicas do confronto" className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4 sm:px-6 sm:pt-5">
        {TECHNICAL_DOMAINS.map((domain, i) => (
          <button type="button" key={domain.id} role="tab" id={prefix + "-technical-tab-" + domain.id}
            aria-controls={prefix + "-technical-domain-panel"} aria-selected={focus === domain.id}
            tabIndex={focus === domain.id ? 0 : -1}
            onClick={() => setFocus(domain.id)}
            onKeyDown={(event) => {
              const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
              if (!step && event.key !== "Home" && event.key !== "End") return;
              event.preventDefault();
              const next = event.key === "Home" ? 0 : event.key === "End"
                ? TECHNICAL_DOMAINS.length - 1
                : (i + step + TECHNICAL_DOMAINS.length) % TECHNICAL_DOMAINS.length;
              setFocus(TECHNICAL_DOMAINS[next]!.id);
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

      <div id={prefix + "-technical-domain-panel"} role="tabpanel" aria-labelledby={prefix + "-technical-tab-" + focus}
        className="grid gap-0 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col items-center justify-center border-b border-line-soft bg-bg/45 px-4 pb-4 pt-0 lg:border-b-0 lg:border-r lg:pb-5">
          <FighterAnatomy focus={focus} />
          <span className="mt-0.5 text-center text-[11px] font-medium leading-relaxed text-faint">
            Ilustração conceitual · não representa golpes recebidos ou lesões.
          </span>
        </div>
        <div className="min-w-0 px-4 py-5 sm:px-6 sm:py-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h4 className="text-lg font-extrabold">{reading.domain.name}</h4>
            <span className="text-xs text-faint">{reading.compared}/{reading.rows.length} indicadores comparáveis</span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-muted">{reading.domain.note}</p>
          <div className="mt-5 grid grid-cols-2 gap-3 border-b border-line-soft pb-3 text-xs">
            <div className="min-w-0"><span className="mr-2 inline-block size-2 rounded-sm bg-side-a" aria-hidden="true" />
              <strong className="break-words font-bold text-text">{a.name}</strong></div>
            <div className="min-w-0 text-right"><strong className="break-words font-bold text-text">{b.name}</strong>
              <span className="ml-2 inline-block size-2 rounded-sm bg-side-b" aria-hidden="true" /></div>
          </div>
          <div className="divide-y divide-line-soft">
            {reading.rows.map((row) => (
              <div key={row.key} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h5 className="text-sm font-semibold text-text">{row.label}</h5>
                  {row.leader && (
                    <span className="rounded-full border border-line-soft px-2 py-1 text-[10px] font-medium text-muted">
                      Melhor média: {row.leader === "a" ? a.name : b.name}
                    </span>
                  )}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div className={"rounded-lg border px-3 py-2.5 text-center text-lg font-extrabold num " +
                    (row.leader === "a" ? "border-side-a/35 bg-side-a/10 text-text" : "border-line-soft bg-bg/40 text-muted")}>
                    {row.aValue}
                  </div>
                  <div className={"rounded-lg border px-3 py-2.5 text-center text-lg font-extrabold num " +
                    (row.leader === "b" ? "border-side-b/35 bg-side-b/10 text-text" : "border-line-soft bg-bg/40 text-muted")}>
                    {row.bValue}
                  </div>
                </div>
                {!row.available && <p className="mt-1 text-xs text-faint">Indicador não disponível para ambos os atletas.</p>}
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-xl border border-line-soft bg-raised/40 px-4 py-3">
            <p className="text-sm font-semibold text-text">{reading.reading}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {sampleLimited
                ? "É preciso um mínimo de cinco lutas UFC registradas por atleta para destacar diferenças."
                : "São médias históricas independentes: a melhor média isolada não indica vencedor."}
            </p>
          </div>
          <details className="mt-4 rounded-xl border border-line-soft px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-muted hover:text-text [&::-webkit-details-marker]:hidden">
              Entenda as medidas e limites do mapa
              <Icon name="chevronDown" size={15} />
            </summary>
            <ul className="mt-3 space-y-2 border-t border-line-soft pt-3 text-xs leading-relaxed text-muted">
              {reading.rows.map((row) => <li key={row.key}>
                <strong className="text-text">{row.label}:</strong> {row.explanation}
              </li>)}
            </ul>
            <p className="mt-3 text-xs text-faint">
              Sem divisão por área atingida, lado do corpo, condição física, nível dos rivais ou previsão de vitória.
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}
