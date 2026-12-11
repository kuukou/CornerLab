import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Outcome } from "@/data/schema";
import { outcomeLabel, outcomeShort } from "@/lib/format";
import { Icon, type IconName } from "./Icon";

/** Cabeçalho de seção: título e, opcionalmente, uma linha de contexto e ações. */
export function SectionHeader({
  title,
  description,
  action,
  as: Tag = "h2",
  id,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2" | "h3";
  id?: string;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        <Tag id={id} className="corner-title text-xl font-extrabold tracking-tight sm:text-2xl">
          {title}
        </Tag>
        {description && <p className="corner-reading mt-2 text-sm text-muted measure">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="corner-link-arrow group inline-flex min-h-10 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-muted underline-offset-4 transition-colors hover:text-accent focus-visible:outline-offset-1"
    >
      {children}
      <span className="corner-link-arrow-icon inline-flex" aria-hidden="true"><Icon name="chevronRight" size={15} /></span>
    </Link>
  );
}

export function Button({
  to,
  children,
  variant = "primary",
}: {
  to: string;
  children: ReactNode;
  variant?: "primary" | "quiet" | "ghost";
}) {
  const base = "corner-action press inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2";
  const styles =
    variant === "primary"
      ? "bg-accent text-on-accent hover:bg-accent-strong"
      : variant === "quiet"
        ? "border border-line bg-surface/60 text-text hover:border-accent/35 hover:bg-raised"
        : "text-muted hover:bg-hover hover:text-text";
  return (
    <Link to={to} className={`${base} ${styles}`}>
      {children}
    </Link>
  );
}

/** Sequência de resultados recentes, do mais recente para o mais antigo. */
export function FormStrip({ form, size = "md" }: { form: Outcome[]; size?: "sm" | "md" }) {
  if (!form.length) return <span className="text-sm text-faint">Sem lutas no UFC</span>;
  const dim = size === "sm" ? "size-5 text-2xs" : "size-6 text-xs";
  return (
    <ol className="flex gap-1" aria-label={`Últimos resultados: ${form.map((o) => outcomeLabel[o]).join(", ")}`}>
      {form.map((o, i) => (
        <li
          key={i}
          aria-hidden="true"
          className={`${dim} inline-flex items-center justify-center rounded-xs font-semibold num ${
            o === "win"
              ? "bg-positive-soft text-positive border border-positive/30"
              : o === "loss"
                ? "bg-negative-soft text-negative border border-negative/25"
                : "border border-dashed border-line text-muted"
          }`}
        >
          {outcomeShort[o]}
        </li>
      ))}
    </ol>
  );
}

export function EmptyState({
  icon = "database",
  title,
  children,
  action,
}: {
  icon?: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="corner-surface corner-screen-intro flex flex-col items-start gap-3 rounded-2xl border border-line px-6 py-9 sm:px-10 sm:py-11">
      <span className="inline-flex size-11 items-center justify-center rounded-xl border border-line-soft bg-raised text-muted">
        <Icon name={icon} size={22} />
      </span>
      <h3 className="corner-title mt-1 text-lg font-bold">{title}</h3>
      {children && <div className="text-sm text-muted measure">{children}</div>}
      {action}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton rounded-lg ${className}`} aria-hidden="true" />;
}

export function PageSkeleton() {
  return (
    <div className="container-page py-12" role="status" aria-label="Carregando">
      <Skeleton className="mb-4 h-10 w-2/3 max-w-lg" />
      <Skeleton className="mb-10 h-5 w-1/3 max-w-xs" />
      <div className="grid gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    </div>
  );
}

/** Rótulo de natureza da informação: dado da fonte x calculado pelo CornerLab. */
export function KindTag({ kind }: { kind: "objective" | "derived" }) {
  return (
    <span
      className={`inline-flex h-5 items-center rounded-xs px-1.5 text-2xs font-medium ${
        kind === "derived" ? "bg-side-b-soft text-text" : "bg-hover text-muted"
      }`}
      title={kind === "derived" ? "Indicador calculado pelo CornerLab" : "Dado publicado pela fonte"}
    >
      {kind === "derived" ? "Calculado" : "Fonte"}
    </span>
  );
}

/**
 * Grupo de filtros em chips (seleção única). Rolagem horizontal no mobile, sem barra visível.
 * A contagem ao lado ajuda a decidir antes de clicar.
 */
export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors ${
              active
                ? "corner-filter-active border-text bg-text font-semibold text-bg"
                : "border-line text-muted hover:border-accent/40 hover:bg-hover hover:text-text"
            }`}
          >
            {o.label}
            {o.count != null && (
              <span className={`num text-xs ${active ? "text-bg/70" : "text-faint"}`}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Controle segmentado (ordenação, abas curtas). */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="no-scrollbar inline-flex max-w-full shrink-0 overflow-x-auto overscroll-x-contain whitespace-nowrap rounded-xl border border-line bg-surface/70 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`press min-h-11 shrink-0 rounded-lg px-3 text-sm font-medium transition-colors ${
              active ? "bg-raised font-semibold text-text shadow-[0_0_0_1px_var(--c-line)]" : "text-muted hover:bg-hover hover:text-text"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
