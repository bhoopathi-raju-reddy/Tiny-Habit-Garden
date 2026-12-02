import { describe, expect, it } from "vitest";
import type { GardenHabit } from "../logic/types";
import { filterHabits, filterHabitsByCategory } from "./ExpandedHabitTable";

const easyHabit: GardenHabit = {
  id: "easy-one",
  name: "Drink water",
  createdAt: "2026-05-01T12:00:00.000Z",
  completions: [],
  kind: "habit",
  dailyAmount: 10,
  slotIndex: 0,
  archivedAt: null,
  growthTotal: 0,
  difficulty: "easy",
  durationType: "ongoing",
  startDate: "2026-05-01",
  endDate: null,
  plantSpecies: "tulsi",
  status: "active",
  goalText: null,
  goalNote: null,
  goalOutcome: null,
  goalOutcomeNote: null,
};

describe("filterHabits", () => {
  it("returns no habits when the selected difficulty has no matches", () => {
    expect(filterHabits([easyHabit], "hard")).toEqual([]);
  });
  it("combines category filtering with the selected difficulty list", () => {
    const health = { ...easyHabit, category: "Health" };
    const study = { ...easyHabit, id: "easy-study", category: "Study" };
    expect(filterHabitsByCategory(filterHabits([health, study], "easy"), "Health"))
      .toEqual([health]);
  });
});
