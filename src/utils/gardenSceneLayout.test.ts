import { describe, expect, it } from "vitest";
import {
  GARDEN_SCENE_HORIZON_RATIO,
  GARDEN_SCENE_SCALE_LIMITS,
  getGardenHorizonY,
  getGardenPlantHeight,
  getGardenScenePosition,
} from "./gardenSceneLayout";

const containerSizes = [
  { width: 400, height: 150 },
  { width: 900, height: 300 },
  { width: 1700, height: 520 },
  { width: 1200, height: 900 },
];
const slotCounts = [0, 1, 8, 60, 100];

describe("garden scene layout", () => {
  it.each(containerSizes)(
    "keeps all seven rows and their plant art in the ground band at $width x $height",
    ({ width, height }) => {
      for (const slotCount of slotCounts) {
        const rows = Array.from({ length: 7 }, (_, index) => {
          const rowNumber = 7 - index;
          const position = getGardenScenePosition(
            width,
            height,
            rowNumber,
            Math.max(0, slotCount - 1),
            slotCount,
          );
          const plantWidth =
            (rowNumber === 7 ? 80 : 64) * position.scale;
          const plantTop =
            position.y - getGardenPlantHeight(rowNumber, position.scale);

          expect(position.y).toBeGreaterThan(
            getGardenHorizonY(height),
          );
          expect(plantTop).toBeGreaterThan(getGardenHorizonY(height));
          expect(position.x - plantWidth / 2).toBeGreaterThanOrEqual(0);
          expect(position.x + plantWidth / 2).toBeLessThanOrEqual(width);
          expect(position.y).toBeLessThanOrEqual(height);
          expect(position.scale).toBeGreaterThanOrEqual(
            GARDEN_SCENE_SCALE_LIMITS.min,
          );
          expect(position.scale).toBeLessThanOrEqual(
            GARDEN_SCENE_SCALE_LIMITS.max,
          );
          return position;
        });

        for (let index = 1; index < rows.length; index += 1) {
          expect(rows[index].y).toBeGreaterThan(rows[index - 1].y);
        }
      }
    },
  );

  it("uses the same horizon ratio for every scene size", () => {
    expect(getGardenHorizonY(500) / 500).toBe(GARDEN_SCENE_HORIZON_RATIO);
  });
});
