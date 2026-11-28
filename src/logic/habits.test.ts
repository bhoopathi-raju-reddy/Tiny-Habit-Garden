import { describe, expect, it } from "vitest";
import {
  calculateStreak,
  getPlantStage,
  getTodayString,
  getWeeklySummary,
  isCompletedOn,
  isPlantResting,
  toggleCompletion,
  validateHabitName,
} from "./habits";
import type { Habit, PlantStage } from "./types";

const sampleHabit: Habit = {
  id: "habit-1",
  name: "Read",
  createdAt: "2026-03-01",
  completions: [],
};

describe("completion helpers", () => {
  it("adds a completion and toggles it back off", () => {
    const completed = toggleCompletion(sampleHabit, "2026-03-10");

    expect(isCompletedOn(completed, "2026-03-10")).toBe(true);
    expect(toggleCompletion(completed, "2026-03-10").completions).toEqual([]);
    expect(sampleHabit.completions).toEqual([]);
  });

  it("keeps completion dates unique", () => {
    const habit = {
      ...sampleHabit,
      completions: ["2026-03-09", "2026-03-09"],
    };

    expect(toggleCompletion(habit, "2026-03-10").completions).toEqual([
      "2026-03-09",
      "2026-03-10",
    ]);
  });
});

describe("calculateStreak", () => {
  it("counts completed days without gaps", () => {
    const habit = {
      ...sampleHabit,
      completions: ["2026-03-08", "2026-03-09", "2026-03-10"],
    };

    expect(calculateStreak(habit, "2026-03-10")).toBe(3);
  });

  it("keeps the streak across one missed day", () => {
    const habit = {
      ...sampleHabit,
      completions: ["2026-03-08", "2026-03-10"],
    };

    expect(calculateStreak(habit, "2026-03-10")).toBe(2);
  });

  it("starts a fresh streak after two missed days", () => {
    const habit = {
      ...sampleHabit,
      completions: ["2026-03-07", "2026-03-10"],
    };

    expect(calculateStreak(habit, "2026-03-10")).toBe(1);
  });

  it("retains yesterday's streak during today's grace day", () => {
    const habit = {
      ...sampleHabit,
      completions: ["2026-03-09"],
    };

    expect(calculateStreak(habit, "2026-03-10")).toBe(1);
    expect(calculateStreak(habit, "2026-03-11")).toBe(0);
  });
});

describe("getPlantStage", () => {
  it.each([
    [0, "Seed"],
    [1, "Sprout"],
    [3, "Sprout"],
    [4, "Leafy"],
    [9, "Leafy"],
    [10, "Bloom"],
  ] as const)("maps %i completions to %s", (count, stage) => {
    expect(getPlantStage(count)).toBe(stage satisfies PlantStage);
  });
});

describe("isPlantResting", () => {
  it("shows a recent plant as resting only after two missed days", () => {
    const habit = {
      ...sampleHabit,
      completions: ["2026-03-08"],
    };

    expect(isPlantResting(habit, "2026-03-09")).toBe(false);
    expect(isPlantResting(habit, "2026-03-10")).toBe(true);
    expect(
      isPlantResting({ ...habit, completions: ["2026-03-10"] }, "2026-03-10"),
    ).toBe(false);
  });
});

describe("validateHabitName", () => {
  it("trims a valid name", () => {
    expect(validateHabitName("  Read a little  ")).toEqual({
      value: "Read a little",
      error: null,
    });
  });

  it("rejects empty names and names longer than 40 characters", () => {
    expect(validateHabitName("   ").error).toBeTruthy();
    expect(validateHabitName("a".repeat(41)).error).toContain("40");
    expect(validateHabitName("a".repeat(40)).error).toBeNull();
  });
});

describe("local dates and weekly summary", () => {
  it("formats today's date using local date fields", () => {
    expect(getTodayString(new Date(2026, 2, 10, 23, 30))).toBe("2026-03-10");
  });

  it("summarizes the last seven local dates and completion total", () => {
    const habits: Habit[] = [
      {
        ...sampleHabit,
        completions: ["2026-03-04", "2026-03-10", "2026-03-03"],
      },
      {
        ...sampleHabit,
        id: "habit-2",
        completions: ["2026-03-10"],
      },
    ];

    expect(getWeeklySummary(habits, "2026-03-10")).toEqual({
      days: [
        { date: "2026-03-04", completionCount: 1 },
        { date: "2026-03-05", completionCount: 0 },
        { date: "2026-03-06", completionCount: 0 },
        { date: "2026-03-07", completionCount: 0 },
        { date: "2026-03-08", completionCount: 0 },
        { date: "2026-03-09", completionCount: 0 },
        { date: "2026-03-10", completionCount: 2 },
      ],
      totalCompletions: 3,
      habitCount: 2,
    });
  });
});
