import { useState } from "react";
import { getFighterPhoto } from "@/data/fighterPhotos";

type Size = "avatar" | "poster" | "profile";

const dimensions: Record<Size, { width: number; height: number; sizes: string }> = {
  avatar: { width: 72, height: 72, sizes: "36px" },
  poster: { width: 320, height: 352, sizes: "(min-width: 640px) 176px, 160px" },
  profile: { width: 224, height: 288, sizes: "(min-width: 640px) 112px, 96px" },
};

const classes: Record<Size, string> = {
  avatar: "size-9 shrink-0 rounded-sm text-xs",
  poster: "h-32 w-full max-w-40 rounded-md text-3xl sm:h-44 sm:max-w-44",
  profile: "h-28 w-24 shrink-0 rounded-md text-xl sm:h-36 sm:w-28",
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length > 1
    ? (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
    : (parts[0]?.slice(0, 2) ?? "—").toUpperCase();
}

/**
 * Foto real somente para IDs curados. Sem foto disponível, mantém uma
 * identificação neutra; falha de rede nunca quebra o card ou o perfil.
 */
export function FighterPhoto({
  id,
  name,
  size = "avatar",
  eager = false,
  className = "",
}: {
  id: string | null | undefined;
  name: string;
  size?: Size;
  eager?: boolean;
  className?: string;
}) {
  const photo = getFighterPhoto(id);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [failedBackup, setFailedBackup] = useState<string | null>(null);
  // A Wikimedia publica miniaturas em dois hosts. Em caso de falha do host
  // principal, tenta o segundo uma única vez antes das iniciais.
  const backupSrc = photo?.backupSrc ??
    photo?.src.replace("https://thumb.wikimedia.org/", "https://upload.wikimedia.org/") ??
    null;
  const src = photo && photo.src !== failedSrc
    ? photo.src
    : backupSrc && backupSrc !== failedBackup ? backupSrc : null;

  return (
    <span
      className={`relative inline-flex items-center justify-center overflow-hidden border border-line bg-raised font-bold tracking-wide text-faint wdth-condensed ${classes[size]} ${className}`}
      title={photo ? `Foto: ${photo.author} · ${photo.license} (créditos na Metodologia)` : "Foto indisponível"}
    >
      {src ? (
        <img
          src={src}
          alt={`Foto de ${name}`}
          width={dimensions[size].width}
          height={dimensions[size].height}
          sizes={dimensions[size].sizes}
          decoding="async"
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : "auto"}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-top"
          style={photo?.objectPosition ? { objectPosition: photo.objectPosition } : undefined}
          onError={() => {
            if (photo && src === photo.src) setFailedSrc(photo.src);
            else setFailedBackup(src);
          }}
        />
      ) : (
        <span aria-label={`Foto de ${name} não disponível`} role="img">{initials(name)}</span>
      )}
    </span>
  );
}
