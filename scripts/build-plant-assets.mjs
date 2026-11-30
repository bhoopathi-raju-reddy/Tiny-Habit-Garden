import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { extname, join, resolve } from "node:path";

const sourceRoot = resolve(
  process.env.ASSET_SOURCE_DIR ?? process.argv[2] ?? "assets-source",
);
const outputRoot = resolve("public/plants");
const stagesBySpecies = {
  tulsi: ["seed", "sprout", "leafy", "bloom"],
  marigold: ["seed", "sprout", "leafy", "bloom"],
  succulent: ["seed", "sprout", "leafy", "bloom"],
  daisy: ["seed", "sprout", "leafy", "bloom"],
  "chilli-plant": ["seed", "sprout", "leafy", "bloom"],
  "rose-bush": ["seed", "sprout", "young-plant", "shrub", "small-tree"],
  hibiscus: ["seed", "sprout", "young-plant", "shrub", "small-tree"],
  jasmine: ["seed", "sprout", "young-plant", "shrub", "small-tree"],
  "lemon-tree": ["seed", "sprout", "young-plant", "shrub", "small-tree"],
  mango: ["seed", "sprout", "sapling", "young-tree", "growing-tree", "big-tree"],
  neem: ["seed", "sprout", "sapling", "young-tree", "growing-tree", "big-tree"],
  banyan: ["seed", "sprout", "sapling", "young-tree", "growing-tree", "big-tree"],
  "coconut-palm": [
    "seed",
    "sprout",
    "sapling",
    "young-tree",
    "growing-tree",
    "big-tree",
  ],
};

function walk(directory) {
  if (!existsSync(directory)) return [];
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walk(path));
    else if ([".png", ".webp"].includes(extname(entry.name).toLowerCase())) {
      files.push(path);
    }
  }
  return files;
}

function normalize(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function findSprite(files, species, stage) {
  const speciesNeedle = normalize(species);
  const stageNeedle = normalize(stage);
  const exact = files.find((file) => {
    const name = normalize(file);
    return name.includes(speciesNeedle) && name.includes(stageNeedle);
  });
  if (exact) return exact;

  const speciesFile = files.find((file) =>
    normalize(file).includes(speciesNeedle),
  );
  if (speciesFile) return speciesFile;

  const stageFile = files.find((file) =>
    normalize(file).includes(stageNeedle),
  );
  if (stageFile) return stageFile;

  return undefined;
}

mkdirSync(outputRoot, { recursive: true });
const sourceFiles = walk(sourceRoot);
const manifest = {};
const gaps = [];

for (const [species, stages] of Object.entries(stagesBySpecies)) {
  const speciesManifest = {};
  const speciesDirectory = join(outputRoot, species);
  mkdirSync(speciesDirectory, { recursive: true });

  for (const stage of stages) {
    const sprite = findSprite(sourceFiles, species, stage);
    if (!sprite) {
      speciesManifest[stage] = null;
      gaps.push(`${species}/${stage}: fallback generic plant`);
      continue;
    }

    const target = join(speciesDirectory, `${stage}.png`);
    cpSync(sprite, target);
    speciesManifest[stage] = `/plants/${species}/${stage}.png`;
  }

  if (Object.values(speciesManifest).every((value) => value === null)) {
    manifest[species] = null;
  } else {
    manifest[species] = speciesManifest;
  }
}

writeFileSync(
  join(outputRoot, "manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
);

console.log(
  sourceRoot === resolve("assets-source")
    ? "Using assets-source/ or the built-in generic fallback."
    : `Using sprite source: ${sourceRoot}`,
);
for (const gap of gaps) console.log(gap);
