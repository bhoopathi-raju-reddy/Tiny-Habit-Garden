import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getGrowthStage,
  getNextMilestone,
} from "./gardenLogic";
import {
  calculateStreak,
  getWeeklySummary,
  toggleCompletion,
} from "./habits";
import { readStoredHabits, HABIT_STORAGE_KEY } from "../utils/habitStorage";
import type { GardenHabit } from "./types";

const today = "2026-03-10";

function makeHabit(completions: string[], growthTotal: number): GardenHabit {
  return {
    id: "habit-1",
    name: "Read a little",
    createdAt: "2026-03-07T12:00:00.000Z",
    completions,
    kind: "habit",
    dailyAmount: 10,
    slotIndex: 0,
    archivedAt: null,
    growthTotal,
    difficulty: "easy",
    durationType: "ongoing",
    startDate: "2026-03-07",
    endDate: null,
    plantSpecies: "tulsi",
    status: "active",
    goalText: null,
    goalNote: null,
    goalOutcome: null,
    goalOutcomeNote: null,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("completion-derived progress", () => {
  it("updates and undoes history, streak, weekly totals, growth, and milestones together", () => {
    const before = makeHabit(
      ["2026-03-07", "2026-03-08", "2026-03-09"],
      3,
    );
    const completed: GardenHabit = {
      ...before,
      completions: toggleCompletion(before, today).completions,
    };

    expect(completed.completions).toContain(today);
    expect(calculateStreak(completed, today)).toBe(4);
    expect(getWeeklySummary([completed], today).totalCompletions).toBe(4);
    expect(getGrowthStage(completed, today)).toBe("Leafy plant");
    expect(getNextMilestone(completed, today)).toBe(
      "6 more completions until your plant becomes a bloom.",
    );

    const undone: GardenHabit = {
      ...completed,
      completions: toggleCompletion(completed, today).completions,
    };
    expect(undone.completions).toEqual(before.completions);
    expect(calculateStreak(undone, today)).toBe(3);
    expect(getWeeklySummary([undone], today).totalCompletions).toBe(3);
    expect(getGrowthStage(undone, today)).toBe("Sprout");
    expect(getNextMilestone(undone, today)).toBe(
      "1 more completion until your plant becomes a leafy plant.",
    );
  });

  it("reloads a saved undo from history even if an old cached counter is stale", () => {
    const undone = makeHabit(
      ["2026-03-07", "2026-03-08", "2026-03-09"],
      4,
    );
    vi.stubGlobal("window", {
      localStorage: {
        getItem: vi.fn((key: string) =>
          key === HABIT_STORAGE_KEY
            ? JSON.stringify({
                habits: [undone],
                growthTotals: { "habit-1": 4 },
              })
            : null,
        ),
      },
    });

    const restored = readStoredHabits().habits[0];
    expect(restored?.completions).toEqual(undone.completions);
    expect(restored?.growthTotal).toBe(3);
    expect(restored && getGrowthStage(restored, today)).toBe("Sprout");
    expect(restored && calculateStreak(restored, today)).toBe(3);
    expect(restored && getWeeklySummary([restored], today).totalCompletions).toBe(3);
  });
});
