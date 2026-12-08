/**
 * Fotos curadas manualmente, vinculadas ao ID estável do atleta (nunca só ao nome).
 * Fonte: Wikimedia Commons, com licença e autoria verificadas por arquivo.
 * Somente thumbnails públicos em upload.wikimedia.org; sem requisições a APIs no navegador.
 * Ausência de foto = fallback visual, nunca atribuir imagem por aproximação.
 */
export type FighterPhotoCredit = {
  id: string;
  name: string;
  src: string;
  source: string;
  author: string;
  license: "CC0 1.0" | "CC BY 3.0";
  licenseUrl: string;
};

const COMMONS = "https://commons.wikimedia.org/wiki/File:";
const CC_BY = "https://creativecommons.org/licenses/by/3.0/";
const CC0 = "https://creativecommons.org/publicdomain/zero/1.0/";

export const fighterPhotos: FighterPhotoCredit[] = [
  {
    id: "07225ba28ae309b6",
    name: "Charles Oliveira",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Charles_Oliveira_UFC.jpg/320px-Charles_Oliveira_UFC.jpg",
    source: COMMONS + "Charles_Oliveira_UFC.jpg",
    author: "Renan Silva",
    license: "CC0 1.0",
    licenseUrl: CC0,
  },
  {
    id: "f166e93d04a8c274",
    name: "Diego Lopes",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c4/Diego_Lopes_2026.jpg/320px-Diego_Lopes_2026.jpg",
    source: COMMONS + "Diego_Lopes_2026.jpg",
    author: "Sexto Round",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "e5549c82bfb5582d",
    name: "Alex Pereira",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Alex_Pereira_UFC_300.png/320px-Alex_Pereira_UFC_300.png",
    source: COMMONS + "Alex_Pereira_UFC_300.png",
    author: "Chamatkar Sandhu",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "1338e2c7480bdf9e",
    name: "Israel Adesanya",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/12/Israel_Adesanya_at_UFC_230.jpg/320px-Israel_Adesanya_at_UFC_230.jpg",
    source: COMMONS + "Israel_Adesanya_at_UFC_230.jpg",
    author: "MMMAnytt",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "54f64b5e283b0ce7",
    name: "Ilia Topuria",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/37/Ilia_Topuria.jpg/320px-Ilia_Topuria.jpg",
    source: COMMONS + "Ilia_Topuria.jpg",
    author: "MMAnytt",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "275aca31f61ba28c",
    name: "Islam Makhachev",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Islam_Makhachev_2023.jpg/320px-Islam_Makhachev_2023.jpg",
    source: COMMONS + "Islam_Makhachev_2023.jpg",
    author: "Presidência da República do Daguestão (president.e-dag.ru)",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "150ff4cc642270b9",
    name: "Max Holloway",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/48/Max_Holloway_BMF.png/320px-Max_Holloway_BMF.png",
    source: COMMONS + "Max_Holloway_BMF.png",
    author: "Chamatkar Sandhu",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "80fa8218c99f9c58",
    name: "Amanda Nunes",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/64/Amanda_Nunes_UFC_2023.png/320px-Amanda_Nunes_UFC_2023.png",
    source: COMMONS + "Amanda_Nunes_UFC_2023.png",
    author: "Esporte na Band",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
  {
    id: "e1248941344b3288",
    name: "Alexander Volkanovski",
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Alexander_Volkanovski_at_UFC_232.jpg/320px-Alexander_Volkanovski_at_UFC_232.jpg",
    source: COMMONS + "Alexander_Volkanovski_at_UFC_232.jpg",
    author: "MMAnytt",
    license: "CC BY 3.0",
    licenseUrl: CC_BY,
  },
];

const byId = new Map(fighterPhotos.map((photo) => [photo.id, photo]));

export function getFighterPhoto(id: string | null | undefined): FighterPhotoCredit | null {
  return id ? byId.get(id) ?? null : null;
}
