import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { api } from "@/data/api";
import { FighterPhoto } from "./FighterPhoto";
import { FighterNickname } from "./FighterNickname";
import type { FighterSummary } from "@/data/schema";
import { fmt, stance, weightClass } from "@/lib/format";

let indexPromise: Promise<Map<string, FighterSummary>> | null = null;
const loadIndex = () =>
  (indexPromise ??= api.fighters().then((list) => new Map(list.map((f) => [f.id, f]))));

/**
 * Link para o perfil com pré-visualização ao passar o mouse (após breve atraso).
 * Em toque, funciona como link simples: a prévia não atrapalha a navegação.
 */
export function FighterLink({
  id,
  children,
  className = "",
}: {
  id: string | null;
  children: ReactNode;
  className?: string;
}) {
  if (!id) return <UnlinkedName className={className}>{children}</UnlinkedName>;
  return <LinkedFighter id={id} className={className}>{children}</LinkedFighter>;
}

/** Lutador anunciado que não foi identificado na base: nome sem link e sem estatística. */
function UnlinkedName({ children, className }: { children: ReactNode; className: string }) {
  return (
    <span className={`inline-flex items-baseline gap-1.5 ${className}`}>
      <span>{children}</span>
      <span className="text-2xs font-normal text-faint" title="Sem histórico no UFC na base do CornerLab">
        sem dados
      </span>
    </span>
  );
}

function LinkedFighter({ id, children, className }: { id: string; children: ReactNode; className: string }) {
  const [summary, setSummary] = useState<FighterSummary | null>(null);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const show = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      loadIndex()
        .then((m) => {
          const s = m.get(id);
          if (s) {
            setSummary(s);
            setOpen(true);
          }
        })
        .catch(() => {});
    }, 280);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    setOpen(false);
  };

  return (
    <span
      className="relative inline-block max-w-full"
      onPointerEnter={(e) => e.pointerType === "mouse" && show()}
      onPointerLeave={hide}
    >
      <Link
        to={`/lutadores/${id}`}
        className={`text-text underline-offset-4 decoration-line transition-colors hover:underline ${className}`}
        onFocus={show}
        onBlur={hide}
      >
        {children}
        <FighterNickname id={id} />
      </Link>
      {open && summary && (
        <span
          role="tooltip"
          className="absolute left-0 top-full z-40 mt-2 block w-60 rounded-md bg-raised p-3.5 text-left shadow-pop"
        >
          <span className="flex items-center gap-3">
            <FighterPhoto id={summary.id} name={summary.name} />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-text">{summary.name}</span>
              {summary.nickname && <span className="block text-xs text-muted">“{summary.nickname}”</span>}
            </span>
          </span>
          <span className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
            <span className="text-faint">{summary.record_scope === "ufc" ? "Cartel no UFC" : "Cartel"}</span>
            <span className="num text-text">{fmt.record(summary.record)}</span>
            <span className="text-faint">Categoria</span>
            <span className="text-text">{weightClass(summary.weight_class)}</span>
            <span className="text-faint">Altura / alcance</span>
            <span className="num text-text">
              {fmt.cm(summary.height_cm)} / {fmt.cm(summary.reach_cm)}
            </span>
            <span className="text-faint">Base</span>
            <span className="text-text">{stance(summary.stance)}</span>
          </span>
        </span>
      )}
    </span>
  );
}
