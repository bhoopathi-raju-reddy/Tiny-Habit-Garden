import { GARDEN_RULES } from "../logic/constants.js";

export const GARDEN_SCENE_HORIZON_RATIO = 0.38;
export const GARDEN_SCENE_SCALE_LIMITS = { min: 0.18, max: 1.15 } as const;

export type GardenScenePosition = {
  x: number;
  y: number;
  scale: number;
};

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function getRowConfiguration(rowNumber: number) {
  return GARDEN_RULES.rows.find((row) =>
    row.rowNumbers.some((configuredRow) => configuredRow === rowNumber),
  );
}

function getPlantDimensions(rowNumber: number) {
  return rowNumber === 7
    ? { width: 80, height: 76 }
    : { width: 64, height: 64 };
}

function getScale(
  width: number,
  height: number,
  rowNumber: number,
  slotCount: number,
): number {
  const configuration = getRowConfiguration(rowNumber);
  if (!configuration) throw new RangeError("Garden row must be between 1 and 7.");

  const dimensions = getPlantDimensions(rowNumber);
  const sceneScale = getGardenSceneScale(width, height);
  const slotScale = (width - 16) / (Math.max(1, slotCount) * dimensions.width);
  return clamp(
    Math.min(sceneScale, slotScale) * configuration.scale,
    GARDEN_SCENE_SCALE_LIMITS.min,
    GARDEN_SCENE_SCALE_LIMITS.max,
  );
}

export function getGardenHorizonY(height: number): number {
  return height * GARDEN_SCENE_HORIZON_RATIO;
}

export function getGardenSceneScale(width: number, height: number): number {
  return clamp(
    Math.min(width / 900, height / 520),
    GARDEN_SCENE_SCALE_LIMITS.min,
    GARDEN_SCENE_SCALE_LIMITS.max,
  );
}

export function getGardenPlantHeight(rowNumber: number, scale: number): number {
  return getPlantDimensions(rowNumber).height * scale;
}

export function getGardenScenePosition(
  width: number,
  height: number,
  rowNumber: number,
  slotIndex: number,
  slotCount: number,
): GardenScenePosition {
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
    throw new RangeError("Garden scene dimensions must be positive finite numbers.");
  }
  if (!Number.isInteger(rowNumber) || rowNumber < 1 || rowNumber > 7) {
    throw new RangeError("Garden row must be between 1 and 7.");
  }
  if (!Number.isInteger(slotCount) || slotCount < 0) {
    throw new RangeError("Garden slot count must be a non-negative integer.");
  }
  if (!Number.isInteger(slotIndex) || slotIndex < 0) {
    throw new RangeError("Garden slot index must be a non-negative integer.");
  }

  const rowSlots = Math.max(1, slotCount);
  const dimensions = getPlantDimensions(rowNumber);
  const scale = getScale(width, height, rowNumber, rowSlots);
  const plantWidth = dimensions.width * scale;
  const horizontalMargin = Math.min(width / 2, plantWidth / 2 + Math.max(2, width * 0.006));
  const availableWidth = Math.max(0, width - horizontalMargin * 2);
  const localSlot = slotCount === 0 ? 0 : slotIndex % rowSlots;
  const x =
    slotCount === 0
      ? width / 2
      : horizontalMargin + ((localSlot + 0.5) / rowSlots) * availableWidth;

  const horizonY = getGardenHorizonY(height);
  const rowSevenScale = getScale(width, height, 7, 1);
  const topMargin = Math.max(3, height * 0.015);
  const bottomMargin = Math.max(4, height * 0.02);
  const backRowBase = horizonY + getGardenPlantHeight(7, rowSevenScale) + topMargin;
  const frontRowBase = height - bottomMargin;
  const depth = (7 - rowNumber) / 6;

  return {
    x,
    y: backRowBase + depth * Math.max(0, frontRowBase - backRowBase),
    scale,
  };
}
