import { useState } from "react";
import { useWatchlist, toggleWatched } from "@/lib/watchlist";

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
          "press inline-flex items-center justify-center gap-2 rounded-sm border border-line font-medium transition-colors hover:border-text hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
          (compact ? "size-9 text-lg" : "h-10 px-4 text-sm")
        }
        title={watched ? "Remover dos favoritos" : "Acompanhar lutador"}
      >
        <span aria-hidden="true">{watched ? "★" : "☆"}</span>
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
