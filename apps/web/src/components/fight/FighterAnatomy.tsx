import { useId } from "react";
import type { TechnicalDomain, VisualStrength } from "@/lib/fightIQStudioModel";

/**
 * Flat human silhouette traced from the visual reference provided by the
 * CornerLab owner. No facial features, muscle contours or cartoon gloves.
 *
 * The focus overlay is a navigation cue for skill groups, NOT anatomical
 * hit-location, injury or vulnerability data.
 */
const SILHOUETTE = "M36.0 31.0Q34.0 31.0 33.0 31.5Q32.0 32.0 31.0 34.5Q30.0 37.0 30.0 39.0Q30.0 41.0 31.0 42.0Q32.0 43.0 32.0 45.0Q32.0 47.0 29.5 49.0Q27.0 51.0 25.0 51.5Q23.0 52.0 21.5 54.0Q20.0 56.0 20.0 59.5Q20.0 63.0 19.5 63.5Q19.0 64.0 19.0 65.5Q19.0 67.0 17.5 71.5Q16.0 76.0 16.0 78.5Q16.0 81.0 15.5 81.5Q15.0 82.0 15.0 89.0Q15.0 96.0 14.5 97.0Q14.0 98.0 14.5 99.0Q15.0 100.0 16.5 101.0Q18.0 102.0 18.5 101.5Q19.0 101.0 18.5 95.5Q18.0 90.0 20.0 85.5Q22.0 81.0 22.5 76.5Q23.0 72.0 24.0 71.5Q25.0 71.0 25.5 71.5Q26.0 72.0 26.5 76.0Q27.0 80.0 26.5 80.5Q26.0 81.0 26.0 85.0Q26.0 89.0 25.5 89.5Q25.0 90.0 25.0 92.5Q25.0 95.0 24.0 98.5Q23.0 102.0 23.5 103.0Q24.0 104.0 24.0 110.5Q24.0 117.0 23.5 117.5Q23.0 118.0 23.0 120.0Q23.0 122.0 21.5 125.0Q20.0 128.0 20.5 138.0Q21.0 148.0 20.0 149.5Q19.0 151.0 19.0 152.0Q19.0 153.0 22.0 153.0Q25.0 153.0 25.0 151.5Q25.0 150.0 25.5 149.5Q26.0 149.0 25.5 145.5Q25.0 142.0 26.5 137.0Q28.0 132.0 28.0 129.0Q28.0 126.0 30.0 121.0Q32.0 116.0 32.5 111.5Q33.0 107.0 34.5 102.5Q36.0 98.0 37.0 99.5Q38.0 101.0 39.5 109.5Q41.0 118.0 43.0 123.0Q45.0 128.0 45.0 131.0Q45.0 134.0 46.0 136.5Q47.0 139.0 47.0 146.0Q47.0 153.0 50.0 153.0Q53.0 153.0 53.5 152.5Q54.0 152.0 53.0 150.5Q52.0 149.0 52.0 147.0Q52.0 145.0 51.5 144.5Q51.0 144.0 51.5 143.5Q52.0 143.0 52.0 134.5Q52.0 126.0 51.0 124.5Q50.0 123.0 50.0 121.0Q50.0 119.0 49.5 118.5Q49.0 118.0 49.0 108.0Q49.0 98.0 48.5 97.5Q48.0 97.0 47.5 91.0Q47.0 85.0 46.5 84.5Q46.0 84.0 46.5 77.5Q47.0 71.0 47.5 70.5Q48.0 70.0 49.0 71.5Q50.0 73.0 50.0 75.5Q50.0 78.0 52.0 83.5Q54.0 89.0 54.0 94.0Q54.0 99.0 53.5 99.5Q53.0 100.0 53.5 101.0Q54.0 102.0 55.0 102.0Q56.0 102.0 57.0 101.0Q58.0 100.0 57.5 89.0Q57.0 78.0 55.0 71.5Q53.0 65.0 52.5 60.0Q52.0 55.0 51.5 54.0Q51.0 53.0 47.5 51.5Q44.0 50.0 42.0 48.0Q40.0 46.0 41.5 43.0Q43.0 40.0 42.0 36.5Q41.0 33.0 39.5 32.0Q38.0 31.0 36.0 31.0Z";

const TITLES: Record<TechnicalDomain, string> = {
  striking: "trocação",
  defense: "defesa",
  takedowns: "quedas",
  submissions: "finalizações",
};

export function FighterAnatomy({ focus, side = "a", strength = "soft", fighterName }: {
  focus: TechnicalDomain;
  side?: "a" | "b";
  strength?: VisualStrength;
  fighterName?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const gradient = uid + "-silhouette-gradient";
  const clip = uid + "-silhouette-clip";
  const colored = side === "a";
  const highlightColor = strength === "neutral" ? "#7E8794" : colored ? "#E43E55" : "#488DE7";
  const intensity = strength === "strong" ? 0.76 : strength === "soft" ? 0.32 : 0.16;
  const headColor = strength === "neutral" ? "#818B99" : colored ? "#AB5665" : "#527FAF";
  const bodyColor = strength === "neutral" ? "#A7AEB8" : colored ? "#E7A5B0" : "#9DC2E7";

  return (
    <svg viewBox="11 26 51 130" role="img"
      aria-label={"Silhueta humana ilustrativa de " + (fighterName ?? "lutador") + ", corner " + (colored ? "vermelho" : "azul") + ". Área selecionada: " + TITLES[focus] + ". Intensidade visual: " + strength}
      className="h-36 w-auto max-w-full sm:h-44 lg:h-52" data-side={side} data-strength={strength}
      xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={headColor} />
          <stop offset="14%" stopColor={headColor} />
          <stop offset="20%" stopColor={bodyColor} />
          <stop offset="100%" stopColor={bodyColor} />
        </linearGradient>
        <clipPath id={clip}>
          <path d={SILHOUETTE} />
        </clipPath>
      </defs>

      <path d={SILHOUETTE} fill={"url(#" + gradient + ")"} data-testid="human-silhouette" />

      <g clipPath={"url(#" + clip + ")"} fill={highlightColor} fillOpacity={intensity}
        data-testid="technical-highlight" data-domain={focus}>
        {focus === "striking" && <>
          <ellipse cx="19" cy="79" rx="9" ry="29" />
          <ellipse cx="54" cy="79" rx="9" ry="29" />
        </>}
        {focus === "defense" && <>
          <ellipse cx="36" cy="73" rx="17" ry="22" />
          <ellipse cx="19" cy="78" rx="8" ry="20" />
          <ellipse cx="54" cy="78" rx="8" ry="20" />
        </>}
        {focus === "takedowns" && <>
          <ellipse cx="36" cy="104" rx="15" ry="13" />
          <ellipse cx="26" cy="122" rx="9" ry="17" />
          <ellipse cx="48" cy="122" rx="9" ry="17" />
        </>}
        {focus === "submissions" && <>
          <ellipse cx="36" cy="78" rx="15" ry="24" />
          <ellipse cx="18" cy="88" rx="8" ry="17" />
          <ellipse cx="55" cy="88" rx="8" ry="17" />
        </>}
      </g>
    </svg>
  );
}
