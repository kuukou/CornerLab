import { useId, useMemo, useRef, useState } from "react";
import type { FighterSummary } from "@/data/schema";
import { fmt, weightClass } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { FighterPhoto } from "./FighterPhoto";

const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Combobox acessível (padrão WAI-ARIA) para escolher um lutador. */
export function FighterPicker({
  fighters,
  value,
  onChange,
  side,
  label,
}: {
  fighters: FighterSummary[];
  value: FighterSummary | null;
  onChange: (f: FighterSummary) => void;
  side: "a" | "b";
  label: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const q = norm(query.trim());
    const list = q
      ? fighters.filter((f) => norm(f.name).includes(q) || (f.nickname && norm(f.nickname).includes(q)))
      : fighters;
    return list.slice(0, 8);
  }, [fighters, query]);

  const choose = (f: FighterSummary) => {
    onChange(f);
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
  };

  return (
    <div className="relative">
      <label className="mb-2 flex items-center gap-2 text-xs text-muted" htmlFor={`${listId}-input`}>
        <span className={`size-2 rounded-[2px] ${side === "a" ? "bg-side-a" : "bg-side-b"}`} aria-hidden="true" />
        {label}
      </label>
      <div
        className={`flex h-12 items-center gap-2 rounded-sm border bg-surface px-3 transition-colors focus-within:border-text ${
          open ? "border-text" : "border-line"
        }`}
      >
        <Icon name="search" size={16} className="shrink-0 text-faint" />
        <input
          ref={inputRef}
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `${listId}-${results[active].id}` : undefined}
          autoComplete="off"
          spellCheck={false}
          maxLength={60}
          value={open ? query : (value?.name ?? "")}
          placeholder="Buscar lutador"
          onFocus={() => {
            setOpen(true);
            setActive(0);
          }}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => Math.min(i + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter" && results[active]) {
              e.preventDefault();
              choose(results[active]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-base font-medium outline-none placeholder:font-normal placeholder:text-faint"
        />
      </div>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-full z-40 mt-1.5 max-h-80 overflow-auto rounded-md bg-raised p-1 shadow-pop"
        >
          {results.length === 0 && <li className="px-3 py-3 text-sm text-muted">Nenhum lutador encontrado.</li>}
          {results.map((f, i) => (
            <li
              key={f.id}
              id={`${listId}-${f.id}`}
              role="option"
              aria-selected={i === active}
              onPointerDown={(e) => {
                e.preventDefault();
                choose(f);
              }}
              onPointerEnter={() => setActive(i)}
              className={`flex cursor-pointer items-baseline justify-between gap-3 rounded-sm px-3 py-2.5 ${
                i === active ? "bg-hover" : ""
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <FighterPhoto id={f.id} name={f.name} />
                <span className="truncate text-sm font-medium">{f.name}</span>
              </span>
              <span className="flex shrink-0 gap-3 text-xs text-faint num">
                <span>{weightClass(f.weight_class)}</span>
                <span>{fmt.record(f.record)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
