import { useState } from "react";
import { useWatchlist, toggleWatched } from "@/lib/watchlist";
import { Icon } from "@/components/ui/Icon";

export function WatchButton({ id, name, compact = false }: {
  id: string;
  name: string;
  compact?: boolean;
}) {
  const favorites = useWatchlist();
  const watched = favorites.includes(id);
  const [error, setError] = useState(false);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        aria-pressed={watched}
        aria-label={watched ? "Remover " + name + " da Watchlist" : "Adicionar " + name + " à Watchlist"}
        onClick={(event) => {
          event.stopPropagation();
          setError(!toggleWatched(id));
        }}
        className={
          "press inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
          (watched ? "border-accent/40 bg-accent/10 text-accent hover:bg-accent/15 " :
            "border-line bg-surface text-muted hover:border-accent/50 hover:bg-hover hover:text-text ") +
          (compact ? "size-11" : "min-h-11 px-4")
        }
        title={watched ? "Remover dos favoritos" : "Acompanhar lutador"}
      >
        <Icon name="star" size={18} fill={watched ? "currentColor" : "none"} />
        {!compact && (watched ? "Acompanhando" : "Acompanhar")}
      </button>
      {error && (
        <span role="alert" className="max-w-52 text-xs text-muted">
          Não foi possível salvar. Confira o armazenamento do navegador ou o limite de 100 atletas.
        </span>
      )}
    </span>
  );
}
