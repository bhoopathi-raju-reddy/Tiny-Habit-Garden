import rawGardenMapAssets from "./gardenMapAssets.json";
import { PLANT_SPECIES } from "../logic/constants.js";
import type { GrowthStage, PlantSpeciesId } from "../logic/types.js";

export type GardenMapSpriteAsset = {
  file: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type GardenMapAsset = "placeholder" | GardenMapSpriteAsset;

export type GardenMapAssetManifest = Partial<
  Record<PlantSpeciesId, Partial<Record<GrowthStage, GardenMapAsset>>>
>;

export type ResolvedGardenMapAsset = {
  asset: GardenMapSpriteAsset;
  recolored: boolean;
};

const STAGE_ORDER: GrowthStage[] = [
  "Seed",
  "Sprout",
  "Leafy",
  "Leafy plant",
  "Young plant",
  "Sapling",
  "Shrub",
  "Small tree",
  "Young tree",
  "Bloom",
  "Growing tree",
  "Big tree",
];

export const GARDEN_MAP_ASSETS =
  rawGardenMapAssets as GardenMapAssetManifest;
const DEFAULT_RESOLUTION_CACHE = new Map<
  string,
  ResolvedGardenMapAsset | null
>();

function isSpriteAsset(asset: GardenMapAsset | undefined): asset is GardenMapSpriteAsset {
  return (
    typeof asset === "object" &&
    asset !== null &&
    typeof asset.file === "string" &&
    asset.file.length > 0 &&
    Number.isFinite(asset.x) &&
    Number.isFinite(asset.y) &&
    Number.isFinite(asset.w) &&
    asset.w > 0 &&
    Number.isFinite(asset.h) &&
    asset.h > 0
  );
}

export function getSpriteFiles(
  manifest: GardenMapAssetManifest = GARDEN_MAP_ASSETS,
): string[] {
  return [
    ...new Set(
      Object.values(manifest).flatMap((stages) =>
        Object.values(stages ?? {}).flatMap((asset) =>
          isSpriteAsset(asset) ? [asset.file] : [],
        ),
      ),
    ),
  ];
}

export function resolveGardenMapAsset(
  species: PlantSpeciesId,
  stage: GrowthStage,
  manifest: GardenMapAssetManifest = GARDEN_MAP_ASSETS,
): ResolvedGardenMapAsset | null {
  const cacheKey = `${species}:${stage}`;
  if (manifest === GARDEN_MAP_ASSETS && DEFAULT_RESOLUTION_CACHE.has(cacheKey)) {
    return DEFAULT_RESOLUTION_CACHE.get(cacheKey) ?? null;
  }

  const exact = manifest[species]?.[stage];
  if (isSpriteAsset(exact)) {
    const resolved = { asset: exact, recolored: false };
    if (manifest === GARDEN_MAP_ASSETS) {
      DEFAULT_RESOLUTION_CACHE.set(cacheKey, resolved);
    }
    return resolved;
  }

  const targetStageIndex = STAGE_ORDER.indexOf(stage);
  const targetSpecies = PLANT_SPECIES.find((item) => item.id === species);
  const candidates: {
    asset: GardenMapSpriteAsset;
    score: number;
  }[] = [];

  for (const [candidateSpeciesId, stageEntries] of Object.entries(manifest)) {
    const candidateSpecies = PLANT_SPECIES.find(
      (item) => item.id === candidateSpeciesId,
    );
    if (!candidateSpecies) continue;
    for (const [candidateStage, asset] of Object.entries(stageEntries ?? {})) {
      if (!isSpriteAsset(asset)) continue;
      const candidateStageIndex = STAGE_ORDER.indexOf(
        candidateStage as GrowthStage,
      );
      if (candidateStageIndex < 0 || targetStageIndex < 0) continue;
      const stageDistance = Math.abs(candidateStageIndex - targetStageIndex);
      const tierPenalty =
        candidateSpecies.difficulty === targetSpecies?.difficulty ? 0 : 100;
      candidates.push({
        asset,
        score: stageDistance + tierPenalty,
      });
    }
  }

  candidates.sort((left, right) => left.score - right.score);
  const closest = candidates[0];
  const resolved = closest
    ? { asset: closest.asset, recolored: true }
    : null;
  if (manifest === GARDEN_MAP_ASSETS) {
    DEFAULT_RESOLUTION_CACHE.set(cacheKey, resolved);
  }
  return resolved;
}
