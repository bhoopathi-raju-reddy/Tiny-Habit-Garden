import { GARDEN_RULES, PLANT_SPECIES } from "../logic/constants";
import type { GrowthStage, PlantSpeciesId } from "../logic/types";

export function getPlantPreviewStages(
  difficulty: (typeof PLANT_SPECIES)[number]["difficulty"],
): { stage: GrowthStage; milestone: string }[] {
  if (difficulty === "hard") {
    return [
      {
        stage: "Seed",
        milestone: "A new beginning",
      },
      ...GARDEN_RULES.growth.timedProgressStages.hard.map((entry) => ({
        stage: entry.stage,
        milestone: `${entry.thresholdPercent}% of the goal`,
      })),
      {
        stage: "Big tree",
        milestone: "Goal reached",
      },
    ];
  }

  return GARDEN_RULES.growth.ongoingCompletionStages[difficulty].map(
    (entry) => ({
      stage: entry.stage,
      milestone:
        entry.completions === 0
          ? "A new beginning"
          : `${entry.completions} check-in${entry.completions === 1 ? "" : "s"}`,
    }),
  );
}

export function getPlantGalleryStage(
  difficulty: (typeof PLANT_SPECIES)[number]["difficulty"],
): GrowthStage {
  if (difficulty === "hard") return "Big tree";
  if (difficulty === "medium") return "Small tree";
  return "Bloom";
}

export function getAdjacentPlantSpeciesId(
  speciesId: PlantSpeciesId,
  direction: -1 | 1,
): PlantSpeciesId {
  const currentIndex = PLANT_SPECIES.findIndex(
    (species) => species.id === speciesId,
  );
  const nextIndex =
    (currentIndex + direction + PLANT_SPECIES.length) % PLANT_SPECIES.length;
  return PLANT_SPECIES[nextIndex].id;
}
