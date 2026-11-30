import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PLANT_SPECIES } from "../logic/constants";
import { PLANT_PHOTOS } from "./plantPhotos";

const publicDirectory = fileURLToPath(new URL("../../public", import.meta.url));

describe("plant photo credits", () => {
  it("has a complete Commons credit record and local photo for every species", () => {
    expect(Object.keys(PLANT_PHOTOS)).toHaveLength(PLANT_SPECIES.length);

    for (const species of PLANT_SPECIES) {
      const photo = PLANT_PHOTOS[species.id];

      expect(photo.author).toBeTruthy();
      expect(photo.license).toBeTruthy();
      expect(photo.licenseUrl).toMatch(/^https:\/\//);
      expect(photo.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
      expect(photo.title).toBeTruthy();
      expect(photo.alt).toBeTruthy();
      expect(photo.downloadUrl).toMatch(/^https:\/\//);
      expect(
        existsSync(path.join(publicDirectory, photo.path)),
        `${species.id} photo should be present`,
      ).toBe(true);
    }
  });

  it("keeps every shipped photo within the individual and total size budgets", () => {
    const sizes = Object.values(PLANT_PHOTOS).map((photo) =>
      statSync(path.join(publicDirectory, photo.path)).size,
    );

    expect(sizes.every((size) => size <= 120 * 1024)).toBe(true);
    expect(sizes.reduce((total, size) => total + size, 0)).toBeLessThanOrEqual(
      3 * 1024 * 1024,
    );
  });
});
