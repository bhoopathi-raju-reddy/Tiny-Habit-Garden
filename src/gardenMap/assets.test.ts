import { describe, expect, it } from "vitest";
import type { GrowthStage, PlantSpeciesId } from "../logic/types.js";
import {
  getSpriteFiles,
  resolveGardenMapAsset,
  type GardenMapAssetManifest,
} from "./assets.js";

const mangoSprite = {
  file: "garden-map/mango.png",
  x: 0,
  y: 0,
  w: 16,
  h: 16,
};

describe("garden map sprite manifest", () => {
  it("uses an exact species and stage sprite without recoloring", () => {
    const manifest: GardenMapAssetManifest = {
      mango: { "Young tree": mangoSprite },
    };

    expect(resolveGardenMapAsset("mango", "Young tree", manifest)).toEqual({
      asset: mangoSprite,
      recolored: false,
    });
  });

  it("recolors the closest available same-tier sprite when exact art is absent", () => {
    const manifest: GardenMapAssetManifest = {
      mango: { Sapling: mangoSprite },
      tulsi: { Sprout: { ...mangoSprite, file: "garden-map/tulsi.png" } },
    };

    expect(resolveGardenMapAsset("mango", "Young tree", manifest)).toEqual({
      asset: mangoSprite,
      recolored: true,
    });
  });

  it("falls back safely when the manifest contains no usable sprite", () => {
    expect(
      resolveGardenMapAsset("tulsi", "Sprout", {
        tulsi: { Sprout: "placeholder" },
      }),
    ).toBeNull();
    expect(
      resolveGardenMapAsset("tulsi", "Sprout", {
        tulsi: {
          Sprout: {
            file: "missing.png",
            x: 0,
            y: 0,
            w: 0,
            h: 16,
          },
        },
      }),
    ).toBeNull();
  });

  it("lists unique image files only", () => {
    const manifest: GardenMapAssetManifest = {
      tulsi: {
        Seed: mangoSprite,
        Sprout: mangoSprite,
      },
    };

    expect(getSpriteFiles(manifest)).toEqual(["garden-map/mango.png"]);
    const species: PlantSpeciesId = "tulsi";
    const stage: GrowthStage = "Seed";
    expect(resolveGardenMapAsset(species, stage, manifest)?.asset).toEqual(
      mangoSprite,
    );
  });
});
