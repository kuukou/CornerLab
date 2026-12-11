import { useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import { api, DataUnavailableError } from "@/data/api";
import type { FightLine, FighterProfile } from "@/data/schema";
import { useData } from "@/data/useData";
import { ageFrom, fmt, method, outcomeLabel, stance, weightClass } from "@/lib/format";
import { METRICS } from "@/lib/metrics";
import { FighterLink } from "@/components/fighter/FighterLink";
import { FighterPhoto } from "@/components/fighter/FighterPhoto";
import { WatchButton } from "@/components/fighter/WatchButton";
import { OppositionContext } from "@/components/fighter/OppositionContext";
import { RoundBreakdown } from "@/components/fighter/RoundBreakdown";
import { FighterEvolutionStudio } from "@/components/fighter/FighterEvolutionStudio";
import { FighterDossier } from "@/components/fighter/FighterDossier";
import { InfoTip } from "@/components/ui/InfoTip";
import { Icon } from "@/components/ui/Icon";
import { EmptyState, FormStrip, KindTag, PageSkeleton, SectionHeader } from "@/components/ui/primitives";

export function FighterPage() {
  const { id = "" } = useParams();
  const state = useData(() => api.fighter(id), `fighter-${id}`);

  if (state.status === "loading") return <PageSkeleton />;
  if (state.status === "error") {
    return (
      <div className="container-page pt-16">
        <EmptyState
          title={state.error instanceof DataUnavailableError ? "Lutador não encontrado" : "Perfil indisponível"}
          action={
            <Link to="/lutadores" className="text-sm font-medium underline underline-offset-4">
              Ir para o diretório de lutadores
            </Link>
          }
        >
          Este perfil não está no snapshot publicado. A coleta cobre os próximos eventos e os cards mais recentes.
        </EmptyState>
      </div>
    );
  }
  return <Profile key={state.data.id} f={state.data} />;
}

type ProfileView = "overview" | "evolution" | "combat" | "history";
const PROFILE_VIEWS: { key: ProfileView; label: string; detail: string }[] = [
  { key: "overview", label: "Panorama", detail: "Dossiê e métricas" },
  { key: "evolution", label: "Evolução", detail: "Luta a luta" },
  { key: "combat", label: "Por round", detail: "Resultados e rivais" },
  { key: "history", label: "Histórico", detail: "Lutas e fontes" },
];
const PROFILE_ANCHORS: Record<string, ProfileView> = {
  estatisticas: "overview", evolucao: "evolution",
  rounds: "combat", resultados: "combat", contexto: "combat",
  historico: "history", fontes: "history",
};

/** The fighter identity owns the whole first mobile row.
 * Prevents the avatar and follow/record actions from collapsing name width.
 */
export function FighterIdentity({ f }: { f: FighterProfile }) {
  return (
    <div className="flex w-full min-w-0 items-center gap-3 sm:gap-5 lg:w-auto lg:flex-1">
      <FighterPhoto id={f.id} name={f.name} size="profile" eager />
      <div className="min-w-0 flex-1">
        <h1 className="max-w-full break-normal text-[clamp(1.55rem,6.4vw,2.4rem)] font-extrabold leading-[1.06] tracking-tight [overflow-wrap:normal] wdth-condensed sm:text-[clamp(2.4rem,5vw,4.5rem)] sm:leading-[0.98]">
          {f.name}
        </h1>
        {f.nickname && <p className="mt-2 break-normal text-sm font-medium text-muted sm:text-base" title={f.nickname}>“{f.nickname}”</p>}
      </div>
    </div>
  );
}

function Profile({ f }: { f: FighterProfile }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const requested = params.get("visao");
  const view: ProfileView =
    requested === "evolution" || requested === "combat" || requested === "history" || requested === "overview"
      ? requested
      : PROFILE_ANCHORS[location.hash.slice(1)] ?? "overview";
  const selectView = (selected: ProfileView) => {
    const next = new URLSearchParams(params);
    if (selected === "overview") next.delete("visao");
    else next.set("visao", selected);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const age = ageFrom(f.date_of_birth);
  const completed = f.fights.filter((x) => x.outcome !== "upcoming");
  const next = f.fights.find((x) => x.outcome === "upcoming");

  return (
    <article>
      <header className="corner-hero relative overflow-hidden border-b border-line-soft">
        <div className="container-page relative pb-9 pt-10 sm:pt-12">
          <nav aria-label="Trilha" className="mb-6 flex min-w-0 items-center gap-2 text-sm text-faint">
            <Link to="/lutadores" className="shrink-0 hover:text-text">
              Lutadores
            </Link>
            <span aria-hidden="true">/</span>
            <span className="min-w-0 truncate text-muted" title={f.name}>{f.name}</span>
          </nav>
          <div className="corner-reveal flex min-w-0 flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
            <FighterIdentity f={f} />
            <div className="flex w-full flex-wrap items-center justify-between gap-4 sm:justify-start lg:w-auto lg:flex-col lg:items-end lg:text-right">
              <div className="flex flex-wrap items-center gap-2">
                <WatchButton id={f.id} name={f.name} />
                <Link
                  to={`/comparar?a=${f.id}`}
                  aria-label={`Comparar ${f.name} com outro lutador`}
                  className="corner-action press inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface/65 px-3.5 text-sm font-semibold text-text hover:border-accent/40 hover:bg-raised"
                >
                  <Icon name="swap" size={16} />
                  Comparar
                </Link>
              </div>
              <div>
              <p className="text-3xl font-bold leading-none num wdth-condensed">{fmt.record(f.record)}</p>
              <p className="mt-1.5 flex items-center justify-end gap-1 text-xs text-faint">
                {f.record_scope === "ufc" ? "Cartel no UFC" : "Cartel profissional"}
                <InfoTip label={f.record_scope === "ufc" ? "Cartel no UFC" : "Cartel profissional"} align="end">
                  {f.record_scope === "ufc"
                    ? "Vitórias, derrotas, empates e lutas sem resultado no UFC registradas na base. Lutas em outras organizações não entram."
                    : "Vitórias, derrotas e empates em toda a carreira profissional, incluindo outras organizações, conforme a fonte."}
                </InfoTip>
              </p>
              </div>
            </div>
          </div>

          <dl className="mt-9 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Categoria", weightClass(f.weight_class)],
              ["Idade", age == null ? "—" : `${age} anos`],
              ["Altura", fmt.cm(f.height_cm)],
              ["Envergadura", fmt.cm(f.reach_cm)],
              ["Base", stance(f.stance)],
              ["Lutas no UFC", String(f.derived.ufc_fights)],
            ].map(([k, v]) => (
              <div key={k} className="corner-interactive-surface min-w-0 rounded-xl border border-line-soft bg-bg/30 px-3 py-3 sm:px-4">
                <dt className="text-xs text-faint">{k}</dt>
                <dd className="mt-1 break-words text-md font-bold num">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
            <div className="flex items-center gap-3">
              <span className="text-xs text-faint">Forma recente no UFC</span>
              <FormStrip form={f.derived.recent_form} />
            </div>
          </div>
          {next && (
            <Link
              to={
                next.opponent_id
                  ? `/comparar?a=${f.id}&b=${next.opponent_id}`
                  : next.event_id
                    ? `/eventos/${next.event_id}`
                    : "/eventos"
              }
              className="corner-interactive-surface corner-link-arrow group mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-accent/30 bg-accent/5 px-5 py-4 hover:bg-accent/10"
            >
              <span>
                <span className="block text-xs font-medium text-accent">Próxima luta</span>
                <span className="mt-1 block text-md font-semibold">
                  contra {next.opponent_name}
                </span>
                <span className="mt-0.5 block text-sm text-muted">
                  {next.event_name}
                  {next.date && <span className="num">, {fmt.date(next.date)}</span>}
                </span>
              </span>
              <span className="inline-flex items-center gap-2 text-sm font-bold text-text">
                {next.opponent_id ? "Ver análise do confronto" : "Ver card do evento"}
                <span className="corner-link-arrow-icon text-accent"><Icon name="chevronRight" size={18} /></span>
              </span>
            </Link>
          )}
        </div>
        <div className="container-page pb-3" role="tablist" aria-label="Explorar perfil do atleta">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" >
            {PROFILE_VIEWS.map((section, index) => (
              <button
                key={section.key}
                id={"profile-tab-" + section.key}
                type="button"
                role="tab"
                aria-selected={view === section.key}
                aria-controls="profile-tab-panel"
                aria-label={section.label}
                tabIndex={view === section.key ? 0 : -1}
                onClick={() => selectView(section.key)}
                onKeyDown={(event) => {
                  const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                  if (!step && event.key !== "Home" && event.key !== "End") return;
                  event.preventDefault();
                  const nextIndex = event.key === "Home" ? 0 : event.key === "End"
                    ? PROFILE_VIEWS.length - 1 : (index + step + PROFILE_VIEWS.length) % PROFILE_VIEWS.length;
                  const nextView = PROFILE_VIEWS[nextIndex]!;
                  selectView(nextView.key);
                  event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus();
                }}
                className={"corner-action press flex min-h-14 min-w-0 flex-col justify-center rounded-xl border px-3 py-2.5 text-left transition-colors sm:px-4 " +
                  (view === section.key
                    ? "border-accent/60 bg-raised text-text shadow-[inset_0_2px_0_var(--c-accent)]"
                    : "border-line bg-bg/40 text-text hover:border-accent/45 hover:bg-hover")}
              >
                <span className="block truncate text-sm font-extrabold">{section.label}</span>
                <span className={"mt-0.5 hidden text-xs sm:block " +
                  (view === section.key ? "opacity-80" : "text-faint")}>{section.detail}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      <div
        id="profile-tab-panel"
        key={view}
        role="tabpanel"
        aria-labelledby={"profile-tab-" + view}
        className="container-page animate-expand grid gap-12 pt-10 sm:gap-16 sm:pt-12"
      >
        {view === "overview" && (
          <>
            <FighterDossier fighter={f} />
            <CareerStats f={f} />
          </>
        )}
        {view === "evolution" && <FighterEvolutionStudio fighter={f} />}
        {view === "combat" && (
          <>
            <RoundBreakdown fights={completed} />
            <Outcomes fights={completed} />
            <OppositionContext f={f} />
          </>
        )}
        {view === "history" && (
          <>
            <FighterHistory fights={completed} />
            <Sources f={f} />
          </>
        )}
      </div>
    </article>
  );
}

function CareerStats({ f }: { f: FighterProfile }) {
  if (f.derived.ufc_fights === 0) {
    return (
      <section id="estatisticas" className="scroll-mt-24">
        <SectionHeader title="Estatísticas de carreira" />
        <EmptyState title="Sem lutas concluídas no UFC">
          As médias de carreira só aparecem depois da primeira luta no UFC registrada pela fonte. Exibir zeros aqui
          seria enganoso.
        </EmptyState>
      </section>
    );
  }
  const groups = [
    { title: "Striking", keys: ["slpm", "acc", "sapm", "sdef", "diff"] },
    { title: "Luta agarrada", keys: ["td", "tdacc", "tddef", "sub"] },
    { title: "Resultados", keys: ["finish"] },
  ];
  return (
    <section id="estatisticas" className="scroll-mt-24">
      <SectionHeader
        title="Estatísticas de carreira"
        description={`Médias de ${f.derived.ufc_fights} lutas no UFC registradas pela fonte. Amostras pequenas oscilam muito; leia junto com o histórico.`}
      />
      <div className="grid gap-10 md:grid-cols-3">
        {groups.map((g) => (
          <div key={g.title}>
            <h3 className="mb-2 text-sm font-semibold text-muted">{g.title}</h3>
            <dl className="border-t border-line">
              {g.keys.map((k) => {
                const def = METRICS.find((m) => m.key === k)!;
                const v = def.get(f);
                return (
                  <div key={k} className="flex items-center justify-between gap-4 border-b border-line-soft py-3">
                    <dt className="flex min-w-0 items-center gap-1.5 text-sm">
                      <span className="truncate">{def.short ?? def.label}</span>
                      <InfoTip label={def.label} align="start">
                        {def.description}
                        <span className="mt-2 block">
                          <KindTag kind={def.kind} />
                        </span>
                      </InfoTip>
                    </dt>
                    <dd className="text-xl font-semibold num wdth-condensed">{def.format(v)}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}

function bucket(m: string | null): "ko" | "sub" | "dec" | "other" {
  const u = (m ?? "").toUpperCase();
  if (u.startsWith("KO") || u.startsWith("TKO")) return "ko";
  if (u.startsWith("SUB")) return "sub";
  if (u.includes("DEC")) return "dec";
  return "other";
}

function Outcomes({ fights }: { fights: FightLine[] }) {
  const labels = { ko: "Nocaute", sub: "Finalização", dec: "Decisão", other: "Outros" } as const;
  const rows = (["win", "loss"] as const).map((o) => {
    const list = fights.filter((f) => f.outcome === o);
    const counts = { ko: 0, sub: 0, dec: 0, other: 0 };
    list.forEach((f) => counts[bucket(f.method)]++);
    return { o, total: list.length, counts };
  });
  const rounds = [1, 2, 3, 4, 5].map((r) => ({
    r,
    n: fights.filter((f) => f.round === r && bucket(f.method) !== "dec").length,
  }));
  const maxR = Math.max(1, ...rounds.map((x) => x.n));

  return (
    <section id="resultados" className="scroll-mt-24">
      <SectionHeader title="Como as lutas terminaram" description="Somente lutas no UFC registradas pela fonte." />
      <div className="grid gap-12 md:grid-cols-[3fr_2fr]">
        <div className="grid gap-6">
          {rows.map(({ o, total, counts }) => (
            <div key={o}>
              <div className="mb-2 flex items-baseline justify-between text-sm">
                <span className="font-semibold">{o === "win" ? "Vitórias" : "Derrotas"}</span>
                <span className="text-faint num">{total}</span>
              </div>
              {total === 0 ? (
                <p className="text-sm text-faint">Nenhuma.</p>
              ) : (
                <>
                  <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                    {(Object.keys(labels) as (keyof typeof labels)[]).map((k, i) =>
                      counts[k] ? (
                        <span
                          key={k}
                          className={o === "win" ? "bg-text" : "bg-faint"}
                          style={{ width: `${(counts[k] / total) * 100}%`, opacity: 1 - i * 0.25 }}
                        />
                      ) : null,
                    )}
                  </div>
                  <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                    {(Object.keys(labels) as (keyof typeof labels)[])
                      .filter((k) => counts[k])
                      .map((k) => (
                        <li key={k}>
                          {labels[k]} <span className="text-text num">{counts[k]}</span>
                        </li>
                      ))}
                  </ul>
                </>
              )}
            </div>
          ))}
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">Round do encerramento antes da decisão</h3>
          <ol className="flex h-28 items-end gap-2" aria-label="Encerramentos por round">
            {rounds.map(({ r, n }) => (
              <li key={r} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-xs text-muted num">{n}</span>
                <span
                  className="w-full rounded-t-xs bg-line"
                  style={{ height: `${Math.max(4, (n / maxR) * 72)}px` }}
                  aria-hidden="true"
                />
                <span className="text-xs text-faint">R{r}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

export function FighterHistory({ fights }: { fights: FightLine[] }) {
  const [all, setAll] = useState(false);
  const sorted = [...fights].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const shown = all ? sorted : sorted.slice(0, 8);
  return (
    <section id="historico" className="scroll-mt-24">
      <SectionHeader title="Histórico no UFC" description={`${sorted.length} lutas registradas, da mais recente para a mais antiga.`} />
      <ol className="grid gap-3 lg:hidden" aria-label="Histórico em cartões">
        {shown.map((x) => (
          <li key={x.fight_id} className="corner-interactive-surface corner-surface min-w-0 rounded-2xl border border-line p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${x.outcome === "win"
                ? "border-positive/30 bg-positive-soft text-positive"
                : x.outcome === "loss" ? "border-negative/25 bg-negative-soft text-negative"
                : "border-line bg-raised text-muted"}`}>{outcomeLabel[x.outcome]}</span>
              <span className="text-xs text-faint num">{fmt.date(x.date)}</span>
            </div>
            <div className="mt-3 min-w-0">
              <p className="text-2xs font-semibold uppercase tracking-wide text-faint">Adversário</p>
              <p className="mt-1 break-words text-base font-extrabold leading-tight">
                {x.opponent_id ? <FighterLink id={x.opponent_id}>{x.opponent_name}</FighterLink> : x.opponent_name}
              </p>
              <p className="mt-1 text-xs text-muted">
                {method(x.method)}{x.method_detail ? " · " + x.method_detail : ""}
                {x.round ? " · R" + x.round : ""}{x.time ? " " + x.time : ""}
              </p>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line-soft pt-3">
              <div><dt className="text-2xs text-faint">Golpes conectados / recebidos</dt>
                <dd className="mt-1 text-sm font-semibold num">{fmt.int(x.sig_strikes)} / {fmt.int(x.sig_strikes_against)}</dd></div>
              <div><dt className="text-2xs text-faint">Quedas conectadas / recebidas</dt>
                <dd className="mt-1 text-sm font-semibold num">{fmt.int(x.takedowns)} / {fmt.int(x.takedowns_against)}</dd></div>
            </dl>
            <p className="mt-3 truncate text-xs text-faint" title={x.event_name}>{x.event_name}</p>
          </li>
        ))}
      </ol>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[44rem] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-faint">
              <th scope="col" className="py-2.5 pr-4 font-medium">Resultado</th>
              <th scope="col" className="py-2.5 pr-4 font-medium">Adversário</th>
              <th scope="col" className="py-2.5 pr-4 font-medium">Método</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-medium">Round</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-medium">Golpes</th>
              <th scope="col" className="py-2.5 pr-4 text-right font-medium">Quedas</th>
              <th scope="col" className="py-2.5 font-medium">Evento</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((x) => (
              <tr key={x.fight_id} className="border-b border-line-soft transition-colors hover:bg-hover">
                <td className="py-3 pr-4">
                  <span
                    className={`font-medium ${x.outcome === "win" ? "text-text" : x.outcome === "upcoming" ? "text-accent" : "text-muted"}`}
                  >
                    {outcomeLabel[x.outcome]}
                  </span>
                </td>
                <td className="py-3 pr-4">
                  {x.opponent_id ? <FighterLink id={x.opponent_id}>{x.opponent_name}</FighterLink> : x.opponent_name}
                </td>
                <td className="py-3 pr-4 text-muted">
                  {method(x.method)}
                  {x.method_detail && <span className="block text-xs text-faint">{x.method_detail}</span>}
                </td>
                <td className="py-3 pr-4 text-right num text-muted">
                  {x.round ? `${x.round}` : "—"}
                  {x.time && <span className="ml-1 text-faint">{x.time}</span>}
                </td>
                <td className="py-3 pr-4 text-right num">
                  {fmt.int(x.sig_strikes)}
                  <span className="text-faint"> / {fmt.int(x.sig_strikes_against)}</span>
                </td>
                <td className="py-3 pr-4 text-right num">
                  {fmt.int(x.takedowns)}
                  <span className="text-faint"> / {fmt.int(x.takedowns_against)}</span>
                </td>
                <td className="py-3 text-muted">
                  <span className="block max-w-[16rem] truncate">{x.event_name}</span>
                  <span className="block text-xs text-faint num">{fmt.date(x.date)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-faint">Golpes e quedas: do lutador / do adversário.</p>
      {sorted.length > 8 && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="press mt-5 min-h-11 rounded-xl border border-line px-4 text-sm font-semibold transition-colors hover:border-accent/40 hover:bg-hover"
        >
          {all ? "Mostrar menos" : `Mostrar todas as ${sorted.length} lutas`}
        </button>
      )}
    </section>
  );
}

function Sources({ f }: { f: FighterProfile }) {
  return (
    <section id="fontes" className="scroll-mt-24">
      <SectionHeader title="Fontes e atualização" />
      <dl className="grid max-w-2xl grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-x-3 gap-y-3 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]">
        <dt className="text-faint">Fonte</dt>
        <dd>
          {{
            ufcstats: "UFCStats",
            ufcstats_mirror: "UFCStats, via espelho público em CSV",
            wikipedia: "Wikipédia",
            fixture: "Dados de demonstração",
          }[
            f.provenance.source_id
          ]}
          {f.provenance.source_url && (
            <a
              href={f.provenance.source_url.replace(/^http:\/\/(www\.)?ufcstats\.com/, "https://www.ufcstats.com")}
              rel="noopener noreferrer nofollow"
              target="_blank"
              className="ml-3 text-muted underline underline-offset-4 hover:text-text"
            >
              Ver página original
            </a>
          )}
        </dd>
        <dt className="text-faint">Atualizado em</dt>
        <dd className="num">{fmt.date(f.provenance.collected_at.slice(0, 10))}</dd>
        <dt className="text-faint">Assinatura do conteúdo</dt>
        <dd className="min-w-0 truncate font-normal text-muted num" title={f.provenance.content_sha256 ?? undefined}>
          {f.provenance.content_sha256 ? `sha256 ${f.provenance.content_sha256.slice(0, 16)}…` : "—"}
        </dd>
        <dt className="text-faint">Natureza</dt>
        <dd className="text-muted">
          Números marcados como <KindTag kind="objective" /> vêm da fonte; <KindTag kind="derived" /> são calculados pelo
          CornerLab conforme a <Link to="/metodologia" className="underline underline-offset-4 hover:text-text">metodologia</Link>.
        </dd>
      </dl>
    </section>
  );
}
