import { GARDEN_RULES } from "../logic/constants.js";

export type GardenMapTier = keyof typeof GARDEN_RULES.limits.activeHabitCaps;

export type GardenMapConfig = {
  tileSize: number;
  mapMarginTiles: number;
  borderThicknessTiles: number;
  plotGapTiles: number;
  pathLaneHeightTiles: number;
  terrainPixelSize: number;
  timeTintAlpha: number;
  plotSizes: Record<
    GardenMapTier,
    { widthTiles: number; heightTiles: number }
  >;
  spriteHeightsTiles: Record<GardenMapTier, number>;
  zoomLevels: readonly number[];
  panMarginTiles: number;
};

export const GARDEN_MAP_CONFIG: GardenMapConfig = {
  tileSize: 16,
  mapMarginTiles: 4,
  borderThicknessTiles: 1,
  plotGapTiles: 1,
  pathLaneHeightTiles: 2,
  terrainPixelSize: 2,
  timeTintAlpha: 0.12,
  plotSizes: {
    easy: { widthTiles: 2, heightTiles: 2 },
    medium: { widthTiles: 3, heightTiles: 3 },
    hard: { widthTiles: 4, heightTiles: 4 },
    savings: { widthTiles: 3, heightTiles: 3 },
  },
  spriteHeightsTiles: {
    easy: 3,
    medium: 4,
    hard: 7,
    savings: 6,
  },
  zoomLevels: [1, 2, 3, 4, 6],
  panMarginTiles: 1,
};
