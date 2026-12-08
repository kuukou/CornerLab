import generatedPhotos from "./generatedPhotos.json";

/**
 * Fotos curadas manualmente, vinculadas ao ID estável do atleta (nunca só ao nome).
 * Fonte: Wikimedia Commons, com licença e autoria verificadas por arquivo.
 * Somente miniaturas divulgadas pelo Wikimedia Commons em thumb.wikimedia.org; sem requisições a APIs no navegador.
 * Ausência de foto = fallback visual, nunca atribuir imagem por aproximação.
 */
export type FighterPhotoCredit = {
  id: string;
  name: string;
  src: string;
  source: string;
  author: string;
  license: string;
  wikidataId?: string;
  /** Original opcional para contingência se o thumbnail falhar. */
  backupSrc?: string;
  /** Enquadramento editorial seguro sem editar o arquivo licenciado. */
  objectPosition?: string;
  licenseUrl: string;
};

const COMMONS = "https://commons.wikimedia.org/wiki/File:";
const CC_BY = "https://creativecommons.org/licenses/by/3.0/";
const CC0 = "https://creativecommons.org/publicdomain/zero/1.0/";
const PUBLIC_DOMAIN = "https://creativecommons.org/publicdomain/mark/1.0/";

export const curatedFighterPhotos: FighterPhotoCredit[] = [
  {
    id: "07225ba28ae309b6",
    name: "Charles Oliveira",
    // Foto com o cinturão do UFC, em vez do retrato distante da academia.
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3e/Charles_Oliveira_do_Bronxs.jpg/250px-Charles_Oliveira_do_Bronxs.jpg",
    backupSrc: "https://upload.wikimedia.org/wikipedia/commons/3/3e/Charles_Oliveira_do_Bronxs.jpg",
    objectPosition: "50% 20%",
    source: COMMONS + "Charles_Oliveira_do_Bronxs.jpg",
    author: "Renan Silva",
    license: "CC0 1.0",
    licenseUrl: CC0,
  },
  {
    id: "f166e93d04a8c274",
    name: "Diego Lopes",
    // Retrato de competição dentro do octógono, com luvas e shorts do UFC.
    // Commons usa basename genérico "thumbnail.jpg" para este arquivo longo.
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/UFC_Freedom_250%2C_the_mixed_martial_arts_event_produced_by_the_Ultimate_Fighting_Championship%2C_Sunday%2C_June_14%2C_2026%2C_in_the_Grand_Foyer_of_the_White_House_-_31%28cropped%29.jpg/250px-thumbnail.jpg",
    backupSrc: "https://upload.wikimedia.org/wikipedia/commons/a/a7/UFC_Freedom_250%2C_the_mixed_martial_arts_event_produced_by_the_Ultimate_Fighting_Championship%2C_Sunday%2C_June_14%2C_2026%2C_in_the_Grand_Foyer_of_the_White_House_-_31%28cropped%29.jpg",
    objectPosition: "50% 18%",
    source: COMMONS + "UFC_Freedom_250%2C_the_mixed_martial_arts_event_produced_by_the_Ultimate_Fighting_Championship%2C_Sunday%2C_June_14%2C_2026%2C_in_the_Grand_Foyer_of_the_White_House_-_31%28cropped%29.jpg",
    author: "The White House (foto: Daniel Torok)",
    license: "Domínio público (EUA)",
    licenseUrl: PUBLIC_DOMAIN,
  },
  {
    id: "e5549c82bfb5582d",
    name: "Alex Pereira",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Alex_Pereira_UFC_300.png/250px-Alex_Pereira_UFC_300.png",
    source: COMMONS + "Alex_Pereira_UFC_300.png",
    author: "Chamatkar Sandhu",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "1338e2c7480bdf9e",
    name: "Israel Adesanya",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Israel_Adesanya_at_UFC_230.jpg/250px-Israel_Adesanya_at_UFC_230.jpg",
    source: COMMONS + "Israel_Adesanya_at_UFC_230.jpg",
    author: "MMMAnytt",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "54f64b5e283b0ce7",
    name: "Ilia Topuria",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Ilia_Topuria.jpg/250px-Ilia_Topuria.jpg",
    source: COMMONS + "Ilia_Topuria.jpg",
    author: "MMAnytt",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "275aca31f61ba28c",
    name: "Islam Makhachev",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/Islam_Makhachev_2023.jpg/330px-Islam_Makhachev_2023.jpg",
    source: COMMONS + "Islam_Makhachev_2023.jpg",
    author: "President.e-dag.ru",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "150ff4cc642270b9",
    name: "Max Holloway",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/Max_Holloway_BMF.png/250px-Max_Holloway_BMF.png",
    source: COMMONS + "Max_Holloway_BMF.png",
    author: "Chamatkar Sandhu",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "80fa8218c99f9c58",
    name: "Amanda Nunes",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Amanda_Nunes_UFC_2023.png/250px-Amanda_Nunes_UFC_2023.png",
    source: COMMONS + "Amanda_Nunes_UFC_2023.png",
    author: "Esporte na Band",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "e1248941344b3288",
    name: "Alexander Volkanovski",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Alexander_Volkanovski_at_UFC_232.jpg/250px-Alexander_Volkanovski_at_UFC_232.jpg",
    source: COMMONS + "Alexander_Volkanovski_at_UFC_232.jpg",
    author: "MMAnytt",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
];

// A lista gerada e assinada pelo pipeline de fotos é opcional. Em desenvolvimento
// e em falhas de rede, o arquivo versionado é []. Itens curados manualmente
// sempre têm precedência sobre a carga automática.
export const fighterPhotos: FighterPhotoCredit[] = [
  ...new Map(
    [...(generatedPhotos as FighterPhotoCredit[]), ...curatedFighterPhotos]
      .map((photo) => [photo.id, photo] as const),
  ).values(),
];

const byId = new Map(fighterPhotos.map((photo) => [photo.id, photo]));

export function getFighterPhoto(id: string | null | undefined): FighterPhotoCredit | null {
  return id ? byId.get(id) ?? null : null;
}
