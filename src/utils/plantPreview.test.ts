import { describe, expect, it } from "vitest";
import {
  getAdjacentPlantSpeciesId,
  getPlantGalleryStage,
  getPlantPreviewStages,
} from "./plantPreview";

describe("plant preview helpers", () => {
  it("uses configured stages and singular/plural check-in requirements", () => {
    const easyStages = getPlantPreviewStages("easy");

    expect(easyStages[1]).toEqual({
      stage: "Sprout",
      milestone: "1 check-in",
    });
    expect(easyStages[2]).toEqual({
      stage: "Leafy plant",
      milestone: "4 check-ins",
    });
    expect(getPlantPreviewStages("hard").at(-1)).toEqual({
      stage: "Big tree",
      milestone: "Goal reached",
    });
  });

  it("uses each difficulty's final visual stage for gallery tiles", () => {
    expect(getPlantGalleryStage("easy")).toBe("Bloom");
    expect(getPlantGalleryStage("medium")).toBe("Small tree");
    expect(getPlantGalleryStage("hard")).toBe("Big tree");
  });

  it("moves through species in either direction and wraps at both ends", () => {
    expect(getAdjacentPlantSpeciesId("tulsi", -1)).toBe("coconut-palm");
    expect(getAdjacentPlantSpeciesId("coconut-palm", 1)).toBe("tulsi");
    expect(getAdjacentPlantSpeciesId("succulent", 1)).toBe("daisy");
  });
});
