import { GARDEN_RULES, PLANT_SPECIES } from "../logic/constants.js";
import { calculateSavingsPetals } from "../logic/gardenLogic.js";
import type {
  GrowthStage,
  PlantHealth,
  PlantSpeciesId,
} from "../logic/types.js";
import { GARDEN_MAP_CONFIG } from "./config.js";
import { DECOR_CONFIG } from "../decor/config.js";
import {
  resolveGardenMapAsset,
  type GardenMapSpriteAsset,
} from "./assets.js";
import {
  worldToScreen,
  type GardenMapCamera,
  type GardenMapSize,
  type GardenMapViewport,
} from "./camera.js";
import type {
  GardenMapLayout,
  GardenMapPlantAssignment,
  GardenMapPlot,
  GardenMapTileRole,
} from "./layout.js";
import type { TimeOfDaySlot } from "../logic/gardenLogic.js";
import { getDecorPiece } from "../decor/catalog.js";
import {
  findClosestDecorSprite,
  getDecorPalette,
  getPlaceholderFrame,
} from "../decor/art.js";
import type { PlacedPiece } from "../decor/placement.js";
import {
  expandDecorDirtyTiles,
  type DecorTile,
  type DecorVariant,
} from "../decor/shapes.js";

export type GardenMapVisualPlant = GardenMapPlantAssignment & {
  stage: GrowthStage;
  health: PlantHealth;
  ornaments: { kind: "flower" | "fruit"; visibleCount: number } | null;
};

export type GardenMapFrameOptions = {
  layout: GardenMapLayout;
  plants: GardenMapVisualPlant[];
  today: string;
  camera: GardenMapCamera;
  viewport: GardenMapViewport;
  devicePixelRatio: number;
  timeOfDay: TimeOfDaySlot;
  selectedPlot: GardenMapPlot | null;
  hoveredPlot: GardenMapPlot | null;
  hoverLabel: string;
  decorations: readonly PlacedPiece[];
  decorationLayer: HTMLCanvasElement;
  decorateMode: boolean;
  cursorTile: DecorTile | null;
  ghost: {
    piece: PlacedPiece;
    variant: DecorVariant;
    valid: boolean;
  } | null;
};

const TERRAIN_COLORS: Record<GardenMapTileRole, string[]> = {
  grass: ["#a8cd83", "#a2c77c", "#b1d18d", "#9fc579"],
  soil: ["#8d5a3f", "#9b6848", "#84543c", "#a06d4d"],
  path: ["#c59a65", "#bd905e", "#cda575", "#b88a58"],
  border: ["#557449", "#4d6c44", "#63824d", "#486840"],
};

const TIME_TINTS: Record<TimeOfDaySlot, string> = {
  morning: "#f6d982",
  afternoon: "#d7edcf",
  evening: "#e8a879",
  night: "#475d91",
};

const STAGE_LEVEL: Record<GrowthStage, number> = {
  Seed: 0,
  Sprout: 1,
  Leafy: 2,
  "Leafy plant": 2,
  "Young plant": 2,
  Sapling: 2,
  Shrub: 3,
  "Small tree": 3,
  "Young tree": 3,
  Bloom: 4,
  "Growing tree": 4,
  "Big tree": 4,
};

function snap(value: number, unit: number): number {
  return Math.round(value / unit) * unit;
}

function drawPixelBlock(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  unit: number,
): void {
  const left = snap(x, unit);
  const top = snap(y, unit);
  const snappedWidth = Math.max(unit, snap(width, unit));
  const snappedHeight = Math.max(unit, snap(height, unit));
  context.fillStyle = color;
  context.fillRect(left, top, snappedWidth, snappedHeight);
}

function tileSeed(x: number, y: number): number {
  return (Math.imul(x + 19, 73) ^ Math.imul(y + 31, 151)) >>> 0;
}

function drawTile(
  context: CanvasRenderingContext2D,
  role: GardenMapTileRole,
  tileX: number,
  tileY: number,
): void {
  const tileSize = GARDEN_MAP_CONFIG.tileSize;
  const pixel = GARDEN_MAP_CONFIG.terrainPixelSize;
  const colors = TERRAIN_COLORS[role];
  const seed = tileSeed(tileX, tileY);
  const left = tileX * tileSize;
  const top = tileY * tileSize;

  context.fillStyle = colors[seed % colors.length]!;
  context.fillRect(left, top, tileSize, tileSize);

  if (role === "grass") {
    if (seed % 4 === 0) {
      drawPixelBlock(
        context,
        left + (seed >>> 4) % (tileSize - pixel),
        top + (seed >>> 9) % (tileSize - pixel),
        pixel,
        pixel,
        "#83ad69",
        pixel,
      );
    }
    if (seed % 13 === 0) {
      drawPixelBlock(
        context,
        left + pixel * 2,
        top + pixel * 5,
        pixel,
        pixel * 2,
        "#c4d991",
        pixel,
      );
    }
    return;
  }

  if (role === "soil") {
    drawPixelBlock(
      context,
      left + pixel * (1 + (seed % 3)),
      top + pixel * (1 + ((seed >>> 3) % 4)),
      pixel,
      pixel,
      "#c28b61",
      pixel,
    );
    return;
  }

  if (role === "path") {
    if (seed % 3 === 0) {
      drawPixelBlock(
        context,
        left + pixel * ((seed >>> 5) % 6),
        top + pixel * ((seed >>> 8) % 6),
        pixel * 2,
        pixel,
        "#dfbd86",
        pixel,
      );
    }
    return;
  }

  drawPixelBlock(
    context,
    left + pixel * 2,
    top + pixel * 2,
    pixel * 3,
    pixel * 2,
    "#78915a",
    pixel,
  );
}

export function createTerrainLayer(
  layout: GardenMapLayout,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = layout.widthTiles * GARDEN_MAP_CONFIG.tileSize;
  canvas.height = layout.heightTiles * GARDEN_MAP_CONFIG.tileSize;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The garden map terrain canvas is unavailable.");
  context.imageSmoothingEnabled = false;
  for (let y = 0; y < layout.heightTiles; y += 1) {
    for (let x = 0; x < layout.widthTiles; x += 1) {
      drawTile(context, layout.tileRoles[y]![x]!, x, y);
    }
  }
  return canvas;
}

export function createDecorationLayer(
  layout: GardenMapLayout,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = layout.widthTiles * GARDEN_MAP_CONFIG.tileSize;
  canvas.height = layout.heightTiles * GARDEN_MAP_CONFIG.tileSize;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("The garden map decoration canvas is unavailable.");
  }
  context.imageSmoothingEnabled = false;
  return canvas;
}

function drawPixelMap(
  context: CanvasRenderingContext2D,
  pixels: readonly string[],
  palette: Readonly<Record<string, string>>,
  left: number,
  top: number,
  width: number,
  height: number,
): void {
  const pixelWidth = width / (pixels[0]?.length ?? 1);
  const pixelHeight = height / pixels.length;
  for (let row = 0; row < pixels.length; row += 1) {
    const line = pixels[row]!;
    for (let column = 0; column < line.length; column += 1) {
      const color = palette[line[column]!];
      if (!color) continue;
      context.fillStyle = color;
      context.fillRect(
        left + column * pixelWidth,
        top + row * pixelHeight,
        pixelWidth,
        pixelHeight,
      );
    }
  }
}

function drawDecoration(
  context: CanvasRenderingContext2D,
  piece: PlacedPiece,
  variant: DecorVariant | undefined,
  images: ReadonlyMap<string, HTMLImageElement>,
  waterFrame: number,
): void {
  if (!variant || variant.kind === "invalid-overlay") return;
  const definition = getDecorPiece(piece.pieceId);
  if (!definition) return;
  const tileSize = GARDEN_MAP_CONFIG.tileSize;
  const left = piece.x * tileSize;
  const top = piece.y * tileSize;
  const width = definition.footprint.width * tileSize;
  const height = definition.footprint.height * tileSize;

  const sprite = findClosestDecorSprite(piece.pieceId, variant);
  const image = sprite ? images.get(sprite.path) : undefined;
  if (sprite && image?.complete && image.naturalWidth > 0) {
    context.drawImage(image, left, top, width, height);
    if (sprite.recolor) {
      const palette = getDecorPalette(piece.pieceId);
      context.save();
      context.globalCompositeOperation = "source-atop";
      context.fillStyle = Object.values(palette)[0]!;
      context.fillRect(left, top, width, height);
      context.restore();
    }
    return;
  }

  const pixels = getPlaceholderFrame(piece.pieceId, variant, waterFrame);
  if (pixels) {
    drawPixelMap(
      context,
      pixels,
      getDecorPalette(piece.pieceId),
      left,
      top,
      width,
      height,
    );
  }
}

function getPieceBounds(piece: PlacedPiece): {
  left: number;
  top: number;
  right: number;
  bottom: number;
} {
  const size = GARDEN_MAP_CONFIG.tileSize;
  const footprint = getDecorPiece(piece.pieceId)?.footprint ??
    DECOR_CONFIG.defaultFootprint;
  return {
    left: piece.x * size,
    top: piece.y * size,
    right: (piece.x + footprint.width) * size,
    bottom: (piece.y + footprint.height) * size,
  };
}

export function redrawDecorationLayer(
  canvas: HTMLCanvasElement,
  layout: GardenMapLayout,
  pieces: readonly PlacedPiece[],
  variants: ReadonlyMap<string, DecorVariant>,
  images: ReadonlyMap<string, HTMLImageElement>,
  dirtyTiles?: readonly DecorTile[],
  waterFrame = 0,
): void {
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("The garden map decoration canvas is unavailable.");
  }
  context.imageSmoothingEnabled = false;

  if (!dirtyTiles) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    const sorted = [...pieces].sort((left, right) => {
      const leftBounds = getPieceBounds(left);
      const rightBounds = getPieceBounds(right);
      return leftBounds.bottom - rightBounds.bottom ||
        leftBounds.left - rightBounds.left;
    });
    for (const piece of sorted) {
      drawDecoration(context, piece, variants.get(piece.id), images, waterFrame);
    }
    return;
  }

  const tileSize = GARDEN_MAP_CONFIG.tileSize;
  for (const tile of expandDecorDirtyTiles(dirtyTiles)) {
    if (
      tile.x < 0 ||
      tile.y < 0 ||
      tile.x >= layout.widthTiles ||
      tile.y >= layout.heightTiles
    ) {
      continue;
    }
    const left = tile.x * tileSize;
    const top = tile.y * tileSize;
    context.save();
    context.beginPath();
    context.rect(left, top, tileSize, tileSize);
    context.clip();
    context.clearRect(left, top, tileSize, tileSize);
    for (const piece of pieces) {
      const bounds = getPieceBounds(piece);
      if (
        bounds.left < left + tileSize &&
        bounds.right > left &&
        bounds.top < top + tileSize &&
        bounds.bottom > top
      ) {
        drawDecoration(
          context,
          piece,
          variants.get(piece.id),
          images,
          waterFrame,
        );
      }
    }
    context.restore();
  }
}

export function getDecorationChangedTiles(
  previousPieces: readonly PlacedPiece[],
  nextPieces: readonly PlacedPiece[],
  previousVariants: ReadonlyMap<string, DecorVariant>,
  nextVariants: ReadonlyMap<string, DecorVariant>,
): DecorTile[] {
  const changedIds = new Set<string>();
  const previousById = new Map(previousPieces.map((piece) => [piece.id, piece]));
  const nextById = new Map(nextPieces.map((piece) => [piece.id, piece]));
  for (const id of new Set([...previousById.keys(), ...nextById.keys()])) {
    if (
      JSON.stringify(previousById.get(id)) !==
      JSON.stringify(nextById.get(id))
    ) {
      changedIds.add(id);
    }
  }
  for (const id of new Set([...previousVariants.keys(), ...nextVariants.keys()])) {
    if (
      JSON.stringify(previousVariants.get(id)) !==
      JSON.stringify(nextVariants.get(id))
    ) {
      changedIds.add(id);
    }
  }

  const tiles = new Map<string, DecorTile>();
  for (const id of changedIds) {
    const oldPiece = previousById.get(id);
    const newPiece = nextById.get(id);
    for (const piece of [oldPiece, newPiece]) {
      if (!piece) continue;
      const bounds = getPieceBounds(piece);
      const left = Math.floor(bounds.left / GARDEN_MAP_CONFIG.tileSize);
      const top = Math.floor(bounds.top / GARDEN_MAP_CONFIG.tileSize);
      const right = Math.ceil(bounds.right / GARDEN_MAP_CONFIG.tileSize);
      const bottom = Math.ceil(bounds.bottom / GARDEN_MAP_CONFIG.tileSize);
      for (let y = top; y < bottom; y += 1) {
        for (let x = left; x < right; x += 1) {
          tiles.set(`${x},${y}`, { x, y });
        }
      }
    }
  }
  return [...tiles.values()];
}

function getPlantPalette(
  species: PlantSpeciesId,
  health: PlantHealth,
): { leaf: string; shade: string; flower: string; wood: string } {
  const plant = PLANT_SPECIES.find((item) => item.id === species)!;
  if (health === "thirsty") {
    return {
      leaf: "#9da578",
      shade: "#75805d",
      flower: "#d9bd81",
      wood: "#8e704f",
    };
  }
  if (health === "wilting") {
    return {
      leaf: "#ad9974",
      shade: "#867356",
      flower: "#cdb48a",
      wood: "#80664e",
    };
  }
  if (health === "withered") {
    return {
      leaf: "#8c8a75",
      shade: "#6d6c5e",
      flower: "#93876f",
      wood: "#795f4c",
    };
  }
  return {
    leaf: plant.colors.leaf,
    shade: plant.colors.shade,
    flower: plant.colors.flower,
    wood: "#8f6c4a",
  };
}

function getStageSize(stage: GrowthStage): number {
  switch (stage) {
    case "Seed":
      return 0.28;
    case "Sprout":
      return 0.45;
    case "Leafy":
    case "Leafy plant":
    case "Young plant":
    case "Sapling":
      return 0.62;
    case "Shrub":
    case "Small tree":
    case "Young tree":
      return 0.78;
    case "Bloom":
    case "Growing tree":
    case "Big tree":
      return 1;
  }
}

function drawCanopy(
  context: CanvasRenderingContext2D,
  centerX: number,
  top: number,
  width: number,
  height: number,
  art: string,
  palette: ReturnType<typeof getPlantPalette>,
  unit: number,
  health: PlantHealth,
): void {
  const shrink = health === "wilting" ? 0.72 : health === "thirsty" ? 0.88 : 1;
  const canopyWidth = width * shrink;
  const canopyLeft = centerX - canopyWidth / 2;
  const canopyHeight = height * (art === "banyan" ? 0.72 : 0.58);
  const canopyTop = top + height - canopyHeight;

  drawPixelBlock(
    context,
    canopyLeft + canopyWidth * 0.14,
    canopyTop + canopyHeight * 0.4,
    canopyWidth * 0.72,
    canopyHeight * 0.5,
    palette.shade,
    unit,
  );
  drawPixelBlock(
    context,
    canopyLeft + canopyWidth * 0.23,
    canopyTop + canopyHeight * 0.18,
    canopyWidth * 0.54,
    canopyHeight * 0.55,
    palette.leaf,
    unit,
  );
  drawPixelBlock(
    context,
    canopyLeft + canopyWidth * 0.36,
    canopyTop,
    canopyWidth * 0.28,
    canopyHeight * 0.4,
    palette.shade,
    unit,
  );

  if (art === "succulent") {
    drawPixelBlock(
      context,
      canopyLeft + canopyWidth * 0.38,
      canopyTop + canopyHeight * 0.2,
      canopyWidth * 0.24,
      canopyHeight * 0.62,
      palette.leaf,
      unit,
    );
    drawPixelBlock(
      context,
      canopyLeft + canopyWidth * 0.08,
      canopyTop + canopyHeight * 0.5,
      canopyWidth * 0.25,
      canopyHeight * 0.24,
      palette.shade,
      unit,
    );
    drawPixelBlock(
      context,
      canopyLeft + canopyWidth * 0.67,
      canopyTop + canopyHeight * 0.5,
      canopyWidth * 0.25,
      canopyHeight * 0.24,
      palette.shade,
      unit,
    );
  }

  if (art === "palm") {
    drawPixelBlock(
      context,
      centerX - unit,
      canopyTop + canopyHeight * 0.5,
      unit * 2,
      canopyHeight * 0.5,
      palette.wood,
      unit,
    );
  }

  if (health === "wilting") {
    drawPixelBlock(
      context,
      centerX - unit,
      canopyTop + canopyHeight * 0.68,
      unit * 2,
      canopyHeight * 0.32,
      palette.wood,
      unit,
    );
  }
}

function drawPottedPlant(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  width: number,
  height: number,
  plant: GardenMapVisualPlant,
  pixel: number,
): void {
  const palette = getPlantPalette(plant.habit.plantSpecies, plant.health);
  const centerX = left + width / 2;
  const bottom = top + height;
  const plantHeight = height * getStageSize(plant.stage);
  const plantTop = bottom - plantHeight;
  const potHeight = Math.max(pixel * 2, height * 0.18);
  const potWidth = width * 0.62;

  drawPixelBlock(
    context,
    centerX - potWidth / 2,
    bottom - potHeight,
    potWidth,
    potHeight,
    "#b97653",
    pixel,
  );
  drawPixelBlock(
    context,
    centerX - potWidth * 0.58,
    bottom - potHeight,
    potWidth * 1.16,
    pixel * 2,
    "#d09368",
    pixel,
  );
  drawPixelBlock(
    context,
    centerX - potWidth * 0.42,
    bottom - potHeight * 0.42,
    potWidth * 0.84,
    pixel,
    "#9f624a",
    pixel,
  );

  if (plant.health === "withered") {
    drawPixelBlock(
      context,
      centerX - pixel,
      bottom - potHeight - pixel * 2,
      pixel * 2,
      pixel * 2,
      palette.wood,
      pixel,
    );
    return;
  }

  if (plant.stage === "Seed") {
    drawPixelBlock(
      context,
      centerX - pixel,
      plantTop + plantHeight * 0.45,
      pixel * 2,
      pixel * 2,
      "#d8b775",
      pixel,
    );
    return;
  }

  const art =
    PLANT_SPECIES.find((item) => item.id === plant.habit.plantSpecies)?.art ??
    "herb";
  drawCanopy(
    context,
    centerX,
    plantTop,
    width * (art === "succulent" ? 0.76 : 0.68),
    plantHeight * 0.82,
    art,
    palette,
    pixel,
    plant.health,
  );
  drawPixelBlock(
    context,
    centerX - pixel,
    plantTop + plantHeight * 0.56,
    pixel * 2,
    plantHeight * 0.34,
    palette.wood,
    pixel,
  );

  if (STAGE_LEVEL[plant.stage] >= 3 && plant.health === "healthy") {
    const accent = plant.ornaments?.kind === "fruit" ? "#e9a43e" : palette.flower;
    const accents = Math.max(plant.ornaments?.visibleCount ?? 0, 1);
    for (let index = 0; index < Math.min(accents, 4); index += 1) {
      const direction = index % 2 === 0 ? -1 : 1;
      drawPixelBlock(
        context,
        centerX + direction * width * (0.18 + index * 0.035),
        plantTop + plantHeight * (0.28 + (index % 3) * 0.13),
        pixel * 2,
        pixel * 2,
        accent,
        pixel,
      );
    }
  }
}

function drawLargePlant(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  width: number,
  height: number,
  plant: GardenMapVisualPlant,
  pixel: number,
): void {
  const palette = getPlantPalette(plant.habit.plantSpecies, plant.health);
  const centerX = left + width / 2;
  const bottom = top + height;
  const plantHeight = height * getStageSize(plant.stage);
  const plantTop = bottom - plantHeight;
  const art =
    PLANT_SPECIES.find((item) => item.id === plant.habit.plantSpecies)?.art ??
    "bush";
  const trunkHeight = plantHeight * (plant.habit.difficulty === "hard" ? 0.56 : 0.32);
  const trunkWidth = Math.max(pixel * 2, width * 0.12);

  if (plant.health === "withered") {
    drawPixelBlock(
      context,
      centerX - trunkWidth / 2,
      bottom - pixel * 3,
      trunkWidth,
      pixel * 3,
      palette.wood,
      pixel,
    );
    return;
  }

  drawPixelBlock(
    context,
    centerX - trunkWidth / 2,
    bottom - trunkHeight,
    trunkWidth,
    trunkHeight,
    palette.wood,
    pixel,
  );

  if (plant.stage === "Seed") {
    drawPixelBlock(
      context,
      centerX - pixel,
      plantTop + plantHeight * 0.45,
      pixel * 2,
      pixel * 2,
      "#d8b775",
      pixel,
    );
    return;
  }

  drawCanopy(
    context,
    centerX,
    plantTop,
    width * (art === "banyan" ? 0.98 : 0.82),
    plantHeight * 0.74,
    art,
    palette,
    pixel,
    plant.health,
  );

  if (STAGE_LEVEL[plant.stage] >= 3 && plant.health === "healthy") {
    const accent = plant.ornaments?.kind === "fruit" ? "#e9a43e" : palette.flower;
    const accents = Math.max(plant.ornaments?.visibleCount ?? 0, 1);
    for (let index = 0; index < Math.min(accents, 4); index += 1) {
      drawPixelBlock(
        context,
        centerX + (index % 2 === 0 ? -1 : 1) * width * (0.21 + index * 0.025),
        plantTop + plantHeight * (0.22 + (index % 3) * 0.18),
        pixel * 2,
        pixel * 2,
        accent,
        pixel,
      );
    }
  }
}

function drawSavingsRose(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  width: number,
  height: number,
  plant: GardenMapVisualPlant,
  today: string,
  pixel: number,
): void {
  const state = calculateSavingsPetals(plant.habit, today);
  const centerX = left + width / 2;
  const bottom = top + height;
  const domeTop = top + height * 0.12;
  const domeBottom = bottom - height * 0.16;
  const domeWidth = width * 0.84;
  const domeLeft = centerX - domeWidth / 2;

  context.fillStyle = "rgba(201, 231, 220, 0.34)";
  context.fillRect(domeLeft, domeTop + height * 0.2, domeWidth, domeBottom - domeTop - height * 0.2);
  context.fillStyle = "#84a99b";
  for (let row = 0; row < 5; row += 1) {
    const inset = row * pixel * 2;
    const rowY = domeTop + row * pixel * 2;
    drawPixelBlock(context, centerX - domeWidth / 2 + inset, rowY, domeWidth - inset * 2, pixel, "#84a99b", pixel);
  }
  drawPixelBlock(
    context,
    domeLeft,
    domeBottom,
    domeWidth,
    pixel * 2,
    "#84a99b",
    pixel,
  );

  const roseCenterY = top + height * 0.45;
  const petalColors = ["#d87482", "#e58b93", "#c95d73", "#efabb0"];
  for (let index = 0; index < state.petals; index += 1) {
    const angle = index * 2.399963229728653;
    const radius = Math.sqrt(index / GARDEN_RULES.savings.maximumPetals) * width * 0.24;
    drawPixelBlock(
      context,
      centerX + Math.cos(angle) * radius - pixel,
      roseCenterY + Math.sin(angle) * radius * 0.56 - pixel,
      pixel * 2,
      pixel * 2,
      petalColors[index % petalColors.length]!,
      pixel,
    );
  }
  drawPixelBlock(
    context,
    centerX - pixel,
    roseCenterY + pixel * 2,
    pixel * 2,
    height * 0.28,
    "#47753e",
    pixel,
  );
  drawPixelBlock(
    context,
    centerX - width * 0.26,
    roseCenterY + height * 0.2,
    width * 0.27,
    pixel * 2,
    "#669657",
    pixel,
  );
  drawPixelBlock(
    context,
    centerX,
    bottom - height * 0.2,
    width * 0.9,
    pixel * 3,
    "#86a996",
    pixel,
  );
}

function isSpriteInsideImage(
  asset: GardenMapSpriteAsset,
  image: HTMLImageElement,
): boolean {
  return (
    asset.x >= 0 &&
    asset.y >= 0 &&
    asset.x + asset.w <= image.naturalWidth &&
    asset.y + asset.h <= image.naturalHeight
  );
}

function drawPlant(
  context: CanvasRenderingContext2D,
  plant: GardenMapVisualPlant,
  images: ReadonlyMap<string, HTMLImageElement>,
  today: string,
): void {
  const tier = plant.habit.kind === "savings"
    ? "savings"
    : plant.habit.difficulty;
  const tileSize = GARDEN_MAP_CONFIG.tileSize;
  const pixel = GARDEN_MAP_CONFIG.terrainPixelSize;
  const width = plant.plot.w * tileSize;
  const height = Math.max(
    plant.plot.h,
    GARDEN_MAP_CONFIG.spriteHeightsTiles[tier],
  ) * tileSize;
  const left = (plant.plot.x + plant.plot.w / 2) * tileSize - width / 2;
  const bottom = (plant.plot.y + plant.plot.h) * tileSize;
  const top = bottom - height;

  if (plant.habit.kind !== "savings") {
    const resolved = resolveGardenMapAsset(
      plant.habit.plantSpecies,
      plant.stage,
    );
    const image = resolved ? images.get(resolved.asset.file) : undefined;
    if (
      plant.health !== "withered" &&
      resolved &&
      image?.complete &&
      image.naturalWidth > 0 &&
      isSpriteInsideImage(resolved.asset, image)
    ) {
      context.drawImage(
        image,
        resolved.asset.x,
        resolved.asset.y,
        resolved.asset.w,
        resolved.asset.h,
        left,
        top,
        width,
        height,
      );
      if (resolved.recolored || plant.health !== "healthy") {
        context.save();
        context.globalCompositeOperation = "source-atop";
        const tint =
          plant.health === "healthy"
            ? getPlantPalette(plant.habit.plantSpecies, plant.health).leaf
            : plant.health === "thirsty"
              ? "#a9a674"
              : "#b5906d";
        context.fillStyle = `${tint}${plant.health === "wilting" ? "77" : "55"}`;
        context.fillRect(left, top, width, height);
        context.restore();
      }
      return;
    }
  }

  if (plant.habit.kind === "savings") {
    drawSavingsRose(context, left, top, width, height, plant, today, pixel);
  } else if (plant.habit.difficulty === "easy") {
    drawPottedPlant(context, left, top, width, height, plant, pixel);
  } else {
    drawLargePlant(context, left, top, width, height, plant, pixel);
  }
}

function drawPlotOutline(
  context: CanvasRenderingContext2D,
  plot: GardenMapPlot,
  color: string,
  lineWidth: number,
): void {
  const tileSize = GARDEN_MAP_CONFIG.tileSize;
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.strokeRect(
    plot.x * tileSize + lineWidth / 2,
    plot.y * tileSize + lineWidth / 2,
    plot.w * tileSize - lineWidth,
    plot.h * tileSize - lineWidth,
  );
}

function drawHoverLabel(
  context: CanvasRenderingContext2D,
  plot: GardenMapPlot,
  label: string,
  camera: GardenMapCamera,
  viewport: GardenMapViewport,
): void {
  if (!label) return;
  const tileSize = GARDEN_MAP_CONFIG.tileSize;
  const screenPosition = worldToScreen(
    {
      x: (plot.x + plot.w / 2) * tileSize,
      y: plot.y * tileSize,
    },
    camera,
  );
  const padding = GARDEN_MAP_CONFIG.terrainPixelSize * 2;
  context.font = "600 14px system-ui, sans-serif";
  const textWidth = context.measureText(label).width;
  const boxWidth = textWidth + padding * 2;
  const boxHeight = 24;
  const left = Math.min(
    Math.max(4, screenPosition.x - boxWidth / 2),
    Math.max(4, viewport.width - boxWidth - 4),
  );
  const top = Math.max(4, screenPosition.y - boxHeight - 8);
  context.fillStyle = "rgba(255, 253, 245, 0.96)";
  context.fillRect(left, top, boxWidth, boxHeight);
  context.strokeStyle = "#59744a";
  context.lineWidth = 1;
  context.strokeRect(left, top, boxWidth, boxHeight);
  context.fillStyle = "#364b35";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(label, left + boxWidth / 2, top + boxHeight / 2);
}

export function drawGardenMapFrame(
  context: CanvasRenderingContext2D,
  terrain: HTMLCanvasElement,
  options: GardenMapFrameOptions,
  images: ReadonlyMap<string, HTMLImageElement>,
): void {
  const { camera, viewport, devicePixelRatio } = options;
  context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, viewport.width, viewport.height);
  context.save();
  context.translate(camera.offsetX, camera.offsetY);
  context.scale(camera.scale, camera.scale);
  context.drawImage(terrain, 0, 0);

  if (options.decorateMode) {
    const tileSize = GARDEN_MAP_CONFIG.tileSize;
    for (let y = 0; y < options.layout.heightTiles; y += 1) {
      for (let x = 0; x < options.layout.widthTiles; x += 1) {
        if (!options.layout.buildable[y]![x]) {
          context.fillStyle = "rgba(42, 48, 37, 0.2)";
          context.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
        }
      }
    }
  }

  const renderables = [
    ...options.plants.map((plant) => ({
      kind: "plant" as const,
      bottom: plant.plot.y + plant.plot.h,
      x: plant.plot.x,
      plant,
    })),
    ...options.decorations.flatMap((piece) => {
      const definition = getDecorPiece(piece.pieceId);
      return definition
        ? [{
            kind: "decoration" as const,
            bottom: piece.y + definition.footprint.height,
            x: piece.x,
            piece,
          }]
        : [];
    }),
  ].sort((left, right) => left.bottom - right.bottom || left.x - right.x);

  for (const renderable of renderables) {
    if (renderable.kind === "plant") {
      drawPlant(context, renderable.plant, images, options.today);
      continue;
    }
    const piece = renderable.piece;
    const definition = getDecorPiece(piece.pieceId);
    if (!definition) continue;
    const tileSize = GARDEN_MAP_CONFIG.tileSize;
    const left = piece.x * tileSize;
    const top = piece.y * tileSize;
    const width = definition.footprint.width * tileSize;
    const height = definition.footprint.height * tileSize;
    context.drawImage(
      options.decorationLayer,
      left,
      top,
      width,
      height,
      left,
      top,
      width,
      height,
    );
  }

  if (options.decorateMode) {
    const tileSize = GARDEN_MAP_CONFIG.tileSize;
    const dotSize = GARDEN_MAP_CONFIG.terrainPixelSize;
    for (let y = 0; y < options.layout.heightTiles; y += 1) {
      for (let x = 0; x < options.layout.widthTiles; x += 1) {
        if (!options.layout.buildable[y]![x]) continue;
        context.fillStyle = "rgba(255, 253, 247, 0.56)";
        context.fillRect(
          x * tileSize + tileSize / 2 - dotSize / 2,
          y * tileSize + tileSize / 2 - dotSize / 2,
          dotSize,
          dotSize,
        );
      }
    }
    if (options.ghost) {
      const { piece, variant, valid } = options.ghost;
      const bounds = getPieceBounds(piece);
      if (valid) {
        context.save();
        context.globalAlpha = 0.72;
        drawDecoration(context, piece, variant, images, 0);
        context.restore();
      } else {
        context.fillStyle = "rgba(173, 91, 67, 0.42)";
        context.fillRect(
          bounds.left,
          bounds.top,
          bounds.right - bounds.left,
          bounds.bottom - bounds.top,
        );
      }
    }
    if (options.cursorTile) {
      context.strokeStyle = "#fff4b7";
      context.lineWidth = 2 / camera.scale;
      context.strokeRect(
        options.cursorTile.x * tileSize + context.lineWidth / 2,
        options.cursorTile.y * tileSize + context.lineWidth / 2,
        tileSize - context.lineWidth,
        tileSize - context.lineWidth,
      );
    }
  }

  if (options.selectedPlot) {
    drawPlotOutline(
      context,
      options.selectedPlot,
      "#f5d875",
      GARDEN_MAP_CONFIG.terrainPixelSize * 2 / camera.scale,
    );
  }
  if (
    options.hoveredPlot &&
    options.hoveredPlot !== options.selectedPlot
  ) {
    drawPlotOutline(
      context,
      options.hoveredPlot,
      "#fff9dc",
      GARDEN_MAP_CONFIG.terrainPixelSize / camera.scale,
    );
  }
  context.restore();

  if (options.hoveredPlot) {
    drawHoverLabel(
      context,
      options.hoveredPlot,
      options.hoverLabel,
      camera,
      viewport,
    );
  }

  context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  context.globalAlpha = GARDEN_MAP_CONFIG.timeTintAlpha;
  context.fillStyle = TIME_TINTS[options.timeOfDay];
  context.fillRect(0, 0, viewport.width, viewport.height);
  context.globalAlpha = 1;
}

export function getGardenMapWorldSize(
  layout: GardenMapLayout,
): GardenMapSize {
  return {
    width: layout.widthTiles * GARDEN_MAP_CONFIG.tileSize,
    height: layout.heightTiles * GARDEN_MAP_CONFIG.tileSize,
  };
}
