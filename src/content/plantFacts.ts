import type { PlantSpeciesId } from "../logic/types.js";

export type PlantFacts = {
  commonName: string;
  scientificName: string;
  familyOrType: string;
  origin: string;
  description: string;
  didYouKnow: [string, string, string] | [string, string, string, string];
  care: {
    sun: string;
    water: string;
    maturity: string;
  };
  habitFit: string;
};

// Botanical references: https://en.wikipedia.org/wiki/Ocimum_tenuiflorum,
// https://en.wikipedia.org/wiki/Tagetes, https://en.wikipedia.org/wiki/Crassula_ovata,
// https://en.wikipedia.org/wiki/Bellis_perennis, https://en.wikipedia.org/wiki/Capsicum_annuum,
// https://en.wikipedia.org/wiki/Rosa, https://en.wikipedia.org/wiki/Hibiscus_rosa-sinensis,
// https://en.wikipedia.org/wiki/Jasminum_sambac, https://en.wikipedia.org/wiki/Citrus_%C3%97_limon,
// https://en.wikipedia.org/wiki/Mangifera_indica, https://en.wikipedia.org/wiki/Azadirachta_indica,
// https://en.wikipedia.org/wiki/Ficus_benghalensis, https://en.wikipedia.org/wiki/Cocos_nucifera.
export const PLANT_FACTS = {
  tulsi: {
    commonName: "Tulsi",
    scientificName: "Ocimum tenuiflorum",
    familyOrType: "Mint family (Lamiaceae) herb",
    origin: "The Indian subcontinent and nearby tropical parts of Asia.",
    description:
      "Tulsi is a leafy, aromatic herb with small flowers arranged on upright spikes. It is widely grown in warm gardens and containers.",
    didYouKnow: [
      "Tulsi is also called holy basil, though it is a different species from culinary sweet basil.",
      "Its tiny flowers grow in clusters along tall spikes.",
      "Tulsi belongs to the mint family, which includes many aromatic herbs.",
    ],
    care: {
      sun: "Give it full sun to light partial shade.",
      water: "Water when the surface of the soil begins to dry; avoid waterlogged roots.",
      maturity:
        "It can become a leafy, flowering herb in a few months in warm growing conditions.",
    },
    habitFit:
      "Tulsi is a small, approachable herb, a fitting match for an Easy habit.",
  },
  marigold: {
    commonName: "Marigold",
    scientificName: "Tagetes erecta",
    familyOrType: "Aster family (Asteraceae) annual",
    origin: "Mexico and Central America.",
    description:
      "African marigold is a sun-loving annual with bold flower heads in warm colors. Its flower head is made up of many tiny flowers grouped together.",
    didYouKnow: [
      "A marigold flower head is a cluster of many small florets.",
      "The genus name Tagetes refers to an ancient Etruscan figure.",
      "Marigolds are annuals, so gardeners often grow new plants from seed each year.",
    ],
    care: {
      sun: "Choose a sunny spot for the best flowering.",
      water: "Water the soil when it starts to dry, especially during hot weather.",
      maturity:
        "Many varieties flower roughly 8 to 12 weeks after sowing, depending on conditions.",
    },
    habitFit:
      "Its quick, cheerful flowering makes marigold a friendly Easy-level companion.",
  },
  succulent: {
    commonName: "Jade succulent",
    scientificName: "Crassula ovata",
    familyOrType: "Stonecrop family (Crassulaceae) succulent shrub",
    origin: "South Africa and Mozambique.",
    description:
      "The jade plant stores water in its plump leaves and develops woody stems as it ages. It is often grown in pots as a compact houseplant.",
    didYouKnow: [
      "Its thick leaves store water, a useful adaptation to dry periods.",
      "Older jade plants can develop a small, tree-like shape.",
      "A fallen leaf or stem cutting can sometimes grow into a new plant.",
    ],
    care: {
      sun: "Give it bright light, with some direct sun if it is gradually acclimated.",
      water: "Let the potting mix dry out between waterings.",
      maturity:
        "It grows slowly; developing a woody, mature shape usually takes several years.",
    },
    habitFit:
      "A low-fuss plant that grows at an unhurried pace suits an Easy habit.",
  },
  daisy: {
    commonName: "Common daisy",
    scientificName: "Bellis perennis",
    familyOrType: "Aster family (Asteraceae) perennial herb",
    origin: "Europe and the Mediterranean region; now naturalized in many places.",
    description:
      "The common daisy is a low-growing perennial with a rosette of leaves and a bright flower head. It often appears in lawns and open grassy places.",
    didYouKnow: [
      "The white petals and yellow center are separate tiny flowers gathered into one head.",
      "Its leaves grow close to the ground in a rosette.",
      "The species name perennis means perennial.",
    ],
    care: {
      sun: "It grows in full sun or light shade.",
      water: "Keep the soil lightly moist while it establishes; avoid letting pots dry for long.",
      maturity:
        "Plants grown from seed may flower in their first growing season, often after a few months.",
    },
    habitFit:
      "The daisy is a small, resilient perennial that pairs well with an Easy habit.",
  },
  "chilli-plant": {
    commonName: "Chilli pepper",
    scientificName: "Capsicum annuum",
    familyOrType: "Nightshade family (Solanaceae) tender perennial",
    origin: "Mexico and other parts of Central and South America.",
    description:
      "Chilli peppers grow on compact, warm-weather plants with small flowers and colorful fruit. Many varieties are grown as annuals outside tropical climates.",
    didYouKnow: [
      "A pepper is botanically a berry.",
      "Pepper fruits can ripen to different colors, depending on the variety.",
      "The species Capsicum annuum includes sweet peppers as well as many chilli varieties.",
    ],
    care: {
      sun: "Provide a warm, sunny position.",
      water: "Keep the soil evenly moist but not soggy, especially while fruit is forming.",
      maturity:
        "Many varieties produce ripe peppers a few months after planting; timing varies by cultivar and warmth.",
    },
    habitFit:
      "Its steady leafy growth and colorful payoff make chilli a lively Easy-level choice.",
  },
  "rose-bush": {
    commonName: "Rose",
    scientificName: "Rosa species",
    familyOrType: "Rose family (Rosaceae) woody shrub",
    origin: "Wild roses are native across temperate and subtropical regions of the Northern Hemisphere.",
    description:
      "Roses are woody shrubs known for their many flower forms and colors. Their stems often carry prickles, and some varieties develop rose hips after flowering.",
    didYouKnow: [
      "Rose hips are the fruit that can form after a flower is pollinated.",
      "The genus Rosa includes many wild species and cultivated varieties.",
      "The sharp points on rose stems are prickles rather than true botanical thorns.",
    ],
    care: {
      sun: "Choose a spot with several hours of direct sun.",
      water: "Water deeply near the soil when the top layer begins to dry.",
      maturity:
        "A new rose usually needs a couple of growing seasons to establish into a fuller shrub.",
    },
    habitFit:
      "A rose rewards a Medium habit with gradual growth and repeated seasonal blooms.",
  },
  hibiscus: {
    commonName: "Chinese hibiscus",
    scientificName: "Hibiscus × rosa-sinensis",
    familyOrType: "Mallow family (Malvaceae) evergreen shrub",
    origin: "Tropical Asia; its exact original wild range is uncertain.",
    description:
      "Chinese hibiscus is a tropical shrub with large, showy flowers. In warm climates it can flower over a long season.",
    didYouKnow: [
      "The flower has a prominent column of joined stamens.",
      "Individual blooms are often short-lived, while the shrub can keep making new buds.",
      "The name Chinese hibiscus does not settle the plant's exact wild origin.",
    ],
    care: {
      sun: "Give it bright light and several hours of sun.",
      water: "Water regularly during active growth, while allowing excess water to drain.",
      maturity:
        "In warm conditions, it can become an established flowering shrub in a few years.",
    },
    habitFit:
      "Its steadily developing shrub and frequent seasonal flowers suit a Medium habit.",
  },
  jasmine: {
    commonName: "Arabian jasmine",
    scientificName: "Jasminum sambac",
    familyOrType: "Olive family (Oleaceae) evergreen shrub",
    origin: "Tropical parts of Asia.",
    description:
      "Arabian jasmine is a shrub with glossy leaves and small, white, fragrant flowers. It is grown in gardens and pots in warm climates.",
    didYouKnow: [
      "Its flowers may open white and become cream-colored as they age.",
      "Arabian jasmine is the national flower of the Philippines and Indonesia.",
      "The plant belongs to the olive family, not the rose family.",
    ],
    care: {
      sun: "Grow it in a warm place with full sun or bright partial shade.",
      water: "Keep the soil lightly moist during active growth and let excess drain.",
      maturity:
        "A young plant may flower early, while a fuller shrub commonly takes a few growing seasons.",
    },
    habitFit:
      "Jasmine's patient, steady development makes it a fitting Medium-level plant.",
  },
  "lemon-tree": {
    commonName: "Lemon tree",
    scientificName: "Citrus × limon",
    familyOrType: "Rue family (Rutaceae) evergreen citrus tree",
    origin: "Asian citrus-growing regions; the exact origin of the cultivated lemon is debated.",
    description:
      "The lemon is a small evergreen tree with fragrant flowers and tart yellow fruit. It grows best where winters are mild or where it can be protected from frost.",
    didYouKnow: [
      "Lemons are evergreen, so a tree can carry leaves while also flowering or bearing fruit.",
      "The familiar yellow fruit develops from a flower after pollination.",
      "Cultivated lemons are thought to have an ancient hybrid origin among citrus plants.",
    ],
    care: {
      sun: "Give it a sunny, warm position.",
      water: "Water thoroughly when the upper soil begins to dry, and provide good drainage.",
      maturity:
        "A grafted tree often needs several years to begin bearing fruit; seed-grown trees can take longer.",
    },
    habitFit:
      "A lemon tree's gradual, multi-season growth is a good match for a Medium habit.",
  },
  mango: {
    commonName: "Mango",
    scientificName: "Mangifera indica",
    familyOrType: "Cashew family (Anacardiaceae) evergreen tree",
    origin: "South Asia.",
    description:
      "Mango is a broad-canopied evergreen tree grown in warm regions for its fruit. Its small flowers grow in large branching clusters.",
    didYouKnow: [
      "A mango is a drupe, a fruit with a single hard stone around its seed.",
      "Mango trees are evergreen in warm climates.",
      "The species has been cultivated in South Asia for a very long time.",
    ],
    care: {
      sun: "Plant it in full sun and protect it from cold conditions.",
      water: "Water young trees regularly; established trees need well-drained soil.",
      maturity:
        "Grafted trees may begin fruiting after several years, while seed-grown trees often take longer.",
    },
    habitFit:
      "Mango grows into a large tree over time, matching the long-term focus of a Hard habit.",
  },
  neem: {
    commonName: "Neem",
    scientificName: "Azadirachta indica",
    familyOrType: "Mahogany family (Meliaceae) tree",
    origin: "The Indian subcontinent and nearby parts of Southeast Asia.",
    description:
      "Neem is a warm-climate tree with a broad crown and clusters of small flowers. It is planted as a shade tree in many tropical regions.",
    didYouKnow: [
      "Neem flowers are small and grow in branching clusters.",
      "Its fruit is a smooth, olive-shaped drupe.",
      "The tree can stay green in warm regions but may lose leaves in a dry season.",
    ],
    care: {
      sun: "Choose a sunny, warm site with room for a large tree.",
      water: "Water while young and establishing; mature trees tolerate dry spells.",
      maturity:
        "Neem takes several years to become a substantial tree, with timing shaped by climate and growing conditions.",
    },
    habitFit:
      "Neem's broad, enduring tree form fits the sustained effort of a Hard habit.",
  },
  banyan: {
    commonName: "Banyan",
    scientificName: "Ficus benghalensis",
    familyOrType: "Mulberry family (Moraceae) fig tree",
    origin: "The Indian subcontinent.",
    description:
      "The banyan is a fig tree that can spread widely as branches produce aerial roots. Those roots may grow down to the ground and form additional trunks.",
    didYouKnow: [
      "Aerial roots can descend from branches and become trunk-like supports.",
      "A banyan's canopy can keep expanding as it grows.",
      "Like other figs, it produces small fig-like fruits.",
    ],
    care: {
      sun: "It needs a bright, warm site and plenty of space.",
      water: "Water young trees regularly; established trees prefer well-drained soil.",
      maturity:
        "A mature spreading canopy takes many years to develop; there is no single fixed maturity age.",
    },
    habitFit:
      "The banyan's patient, expansive growth reflects the long horizon of a Hard habit.",
  },
  "coconut-palm": {
    commonName: "Coconut palm",
    scientificName: "Cocos nucifera",
    familyOrType: "Palm family (Arecaceae) palm",
    origin: "Tropical Indo-Pacific regions; its precise original range is debated.",
    description:
      "The coconut palm has a tall, unbranched trunk and a crown of long feather-like leaves. It grows in warm tropical climates, often near coasts.",
    didYouKnow: [
      "The coconut fruit is botanically a drupe, not a true nut.",
      "Coconut palms have a single growing point at the top of the trunk.",
      "The fibrous outer husk helps the fruit float and disperse by water.",
    ],
    care: {
      sun: "Give it full sun, warmth, and protection from frost.",
      water: "Keep young palms consistently watered while ensuring the soil drains well.",
      maturity:
        "A palm may take several years to begin producing coconuts; variety and climate make a large difference.",
    },
    habitFit:
      "A coconut palm takes time and warm conditions to mature, making it a fitting Hard-level plant.",
  },
} satisfies Record<PlantSpeciesId, PlantFacts>;
