import { describe, expect, it } from "vitest";
import { getHomeGardenSummary } from "./homeSummary";
import type { GardenHabit } from "./types";

const today = "2026-11-30";

function makeHabit(
  id: string,
  completions: string[],
): GardenHabit {
  return {
    id,
    name: "Read a little",
    createdAt: `${today}T12:00:00.000Z`,
    completions,
    kind: "habit",
    dailyAmount: 10,
    slotIndex: 0,
    archivedAt: null,
    growthTotal: completions.length,
    difficulty: "easy",
    durationType: "ongoing",
    startDate: today,
    endDate: null,
    plantSpecies: "tulsi",
    status: "active",
    goalText: null,
    goalNote: null,
    goalOutcome: null,
    goalOutcomeNote: null,
  };
}

describe("getHomeGardenSummary", () => {
  it("uses the first-time message only when the saved garden is empty", () => {
    expect(getHomeGardenSummary([], today)).toBe(
      "A new garden is ready for its first check-in.",
    );
    expect(getHomeGardenSummary([makeHabit("habit-1", [])], today)).toBe(
      "1 plant is in your garden · no check-ins this week yet.",
    );
  });

  it("summarizes saved plants and recent completions", () => {
    expect(
      getHomeGardenSummary(
        [
          makeHabit("habit-1", [today]),
          makeHabit("habit-2", [today]),
        ],
        today,
      ),
    ).toBe("2 plants are in your garden · 2 check-ins this week.");
  });
});
