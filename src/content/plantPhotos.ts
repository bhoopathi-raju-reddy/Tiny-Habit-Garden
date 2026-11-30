import type { PlantSpeciesId } from "../logic/types.js";

export type PlantPhoto = {
  path: string;
  width: number;
  height: number;
  title: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  downloadUrl: string;
  alt: string;
};

export const PLANT_PHOTOS = {
  tulsi: {
    path: "plants/photos/tulsi.webp",
    width: 800,
    height: 600,
    title: "Tulsi or tulasi plant (Ocimum tenuiflorum) in West Bengal.jpg",
    author: "Billjones94",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Tulsi_or_tulasi_plant_(Ocimum_tenuiflorum)_in_West_Bengal.jpg",
    downloadUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Tulsi_or_tulasi_plant_%28Ocimum_tenuiflorum%29_in_West_Bengal.jpg/960px-Tulsi_or_tulasi_plant_%28Ocimum_tenuiflorum%29_in_West_Bengal.jpg",
    alt: "A tulsi plant with green leaves growing outdoors.",
  },
  marigold: {
    path: "plants/photos/marigold.webp",
    width: 800,
    height: 550,
    title: "Tagetes erecta 26122014 (3).jpg",
    author: "Joydeep",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Tagetes_erecta_26122014_(3).jpg",
    downloadUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8d/Tagetes_erecta_26122014_%283%29.jpg/960px-Tagetes_erecta_26122014_%283%29.jpg",
    alt: "An orange marigold flower growing outdoors.",
  },
  succulent: {
    path: "plants/photos/succulent.webp",
    width: 800,
    height: 580,
    title: "Among the branches of a potted jade plant.jpg",
    author: "W.carter",
    license: "CC0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Among_the_branches_of_a_potted_jade_plant.jpg",
    downloadUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Among_the_branches_of_a_potted_jade_plant.jpg/960px-Among_the_branches-of-a-potted-jade_plant.jpg",
    alt: "A potted jade succulent with thick green leaves.",
  },
  daisy: {
    path: "plants/photos/daisy.webp",
    width: 800,
    height: 533,
    title: "Bellis perennis single Macro.jpg",
    author: "Grand-Duc",
    license: "CC BY-SA 3.0 de",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/de/",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Bellis_perennis_single_Macro.jpg",
    downloadUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Bellis_perennis_single_Macro.jpg/960px-Bellis_perennis_single_Macro.jpg",
    alt: "A white common daisy shown in close-up.",
  },
  "chilli-plant": {
    path: "plants/photos/chilli-plant.webp",
    width: 750,
    height: 1000,
    title: "Capsicum annuum var. Fiesta - MHNT.jpg",
    author: "PierreSelim",
    license: "CC BY 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by/3.0",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Capsicum_annuum_var._Fiesta_-_MHNT.jpg",
    downloadUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Capsicum_annuum_var._Fiesta_-_MHNT.jpg/960px-Capsicum_annuum_var._Fiesta_-_MHNT.jpg",
    alt: "Bright decorative peppers growing on a chilli plant.",
  },
  "rose-bush": {
    path: "plants/photos/rose-bush.webp",
    width: 800,
    height: 785,
    title: "Rosa Gold Glow 2.jpg",
    author: "Stan Shebs",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Rosa_Gold_Glow_2.jpg",
    downloadUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/Rosa_Gold_Glow_2.jpg/960px-Rosa_Gold_Glow_2.jpg",
    alt: "A yellow rose blooming on a rose bush.",
  },
  hibiscus: {
    path: "plants/photos/hibiscus.webp",
    width: 800,
    height: 744,
    title:
      "Cayena (Hibiscus rosa-sinensis), Icod de los Vinos, Tenerife, España, 2012-12-13, DD 01.jpg",
    author: "Diego Delso",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Cayena_(Hibiscus_rosa-sinensis),_Icod_de_los_Vinos,_Tenerife,_Espa%C3%B1a,_2012-12-13,_DD_01.jpg",
    downloadUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/Cayena_%28Hibiscus_rosa-sinensis%29%2C_Icod_de_los_Vinos%2C_Tenerife%2C_Espa%C3%B1a%2C_2012-12-13%2C_DD_01.jpg/960px-Cayena_%28Hibiscus_rosa-sinensis%29%2C_Icod_de_los_Vinos%2C_Tenerife%2C_Espa%C3%B1a%2C_2012-12-13%2C_DD_01.jpg",
    alt: "A red Chinese hibiscus flower on a leafy shrub.",
  },
  jasmine: {
    path: "plants/photos/jasmine.webp",
    width: 800,
    height: 733,
    title: "Jasminum sambac in China.jpg",
    author: "Dinkun Chen",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Jasminum_sambac_in_China.jpg",
    downloadUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Jasminum_sambac_in_China.jpg/960px-Jasminum_sambac_in_China.jpg",
    alt: "Arabian jasmine flowers among green leaves.",
  },
  "lemon-tree": {
    path: "plants/photos/lemon-tree.webp",
    width: 800,
    height: 600,
    title: "Citrus flower 2019-06-13 09-54-06 (C)-PSD.jpg",
    author: "Reinhold Möller (Ermell)",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Citrus_flower_2019-06-13_09-54-06_(C)-PSD.jpg",
    downloadUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Citrus_flower_2019-06-13_09-54-06_%28C%29-PSD.jpg/960px-Citrus_flower_2019-06-13_09-54-06_%28C%29-PSD.jpg",
    alt: "Open and closed flowers on a lemon tree.",
  },
  mango: {
    path: "plants/photos/mango.webp",
    width: 800,
    height: 536,
    title: "Mangifera indica var. José.JPG",
    author: "B.navez",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Mangifera_indica_var._Jos%C3%A9.JPG",
    downloadUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/09/Mangifera_indica_var._Jos%C3%A9.JPG/960px-Mangifera_indica_var._Jos%C3%A9.JPG",
    alt: "Mango fruits growing in an orchard.",
  },
  neem: {
    path: "plants/photos/neem.webp",
    width: 450,
    height: 1000,
    title: "Azadirachta indica (Tenerife).jpg",
    author: "Uvtarex",
    license: "CC0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Azadirachta_indica_(Tenerife).jpg",
    downloadUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Azadirachta_indica_%28Tenerife%29.jpg/960px-Azadirachta_indica_%28Tenerife%29.jpg",
    alt: "A neem tree with a broad crown of green leaves.",
  },
  banyan: {
    path: "plants/photos/banyan.webp",
    width: 450,
    height: 1000,
    title: "Ficus benghalensis (Banyan).jpg",
    author: "Uvtarex",
    license: "CC0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Ficus_benghalensis_(Banyan).jpg",
    downloadUrl:
      "https://upload.wikimedia.org/wikipedia/commons/4/40/Ficus_benghalensis_%28Banyan%29.jpg",
    alt: "A large banyan tree with a spreading canopy.",
  },
  "coconut-palm": {
    path: "plants/photos/coconut-palm.webp",
    width: 800,
    height: 533,
    title: "Coconut tree 06271.JPG",
    author: "Vengolis",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Coconut_tree_06271.JPG",
    downloadUrl:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Coconut_tree_06271.JPG/960px-Coconut_tree_06271.JPG",
    alt: "A coconut palm growing outdoors.",
  },
} satisfies Record<PlantSpeciesId, PlantPhoto>;
