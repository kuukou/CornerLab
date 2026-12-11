import { supplementaryNicknames } from "./supplementaryNicknames";

/** Manual secondary-source confirmations, keyed by stable UFCStats ID AND
 * full roster name. Only used when the primary snapshot has no nickname.
 * Do not add unverified suggestions or historical labels no longer in use.
 */
export const verifiedNicknames: Readonly<Record<string, { name: string; nickname: string; source: string }>> = {
  // Popular Brazilian media nickname; not listed as an official UFC profile nickname.
  "f166e93d04a8c274": { name: "Diego Lopes", nickname: "Franja", source: "https://www.uol.com.br/esporte/ultimas-noticias/ag-fight/2026/06/09/diego-lopes-aponta-trunfo-para-escalacoes-em-cards-historicos-do-ufc.htm" },
  "eae431e70064e046": {
    name: "Abdul Razak Alhassan", nickname: "Judo Thunder",
    source: "https://en.wikipedia.org/wiki/Abdul_Razak_Alhassan",
  },
  "009341ed974bad72": {
    name: "Jiri Prochazka", nickname: "BJP",
    source: "https://jiribjp.com/about/",
  },
  "9c393e836a852f30": {
    name: "Mauricio Ruffy", nickname: "One Shot",
    source: "https://www.ufc.com.br/news/mauricio-ruffy-esta-preparado-para-brilhar-novamente-vou-nocautear-arman-ufc-331",
  },
  "b6452706b373eea1": {
    name: "Renato Moicano", nickname: "Money Moicano",
    source: "https://en.wikipedia.org/wiki/Renato_Moicano",
  },
};

export function withVerifiedNickname<T extends { id: string; name: string; nickname?: string | null }>(fighter: T): T {
  if (fighter.nickname?.trim()) return fighter;
  const verified = verifiedNicknames[fighter.id] ?? supplementaryNicknames[fighter.id];
  if (!verified || verified.name !== fighter.name) return fighter;
  return { ...fighter, nickname: verified.nickname };
}
