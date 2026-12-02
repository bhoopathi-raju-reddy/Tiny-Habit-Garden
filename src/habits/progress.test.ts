import { describe, expect, it } from "vitest";
import type { GardenHabit } from "../logic/types";
import {
  classifyProgressDay,
  getCompletionRate,
  getMonthProgressDays,
  getProgressDayLabel,
} from "./progress";

function habit(overrides: Partial<GardenHabit> = {}): GardenHabit {
  return {
    id: "habit-1",
    name: "Test",
    createdAt: "2026-03-01T00:00:00.000Z",
    completions: [],
    kind: "habit",
    dailyAmount: 10,
    slotIndex: 0,
    archivedAt: null,
    growthTotal: 0,
    difficulty: "easy",
    durationType: "ongoing",
    startDate: "2026-03-01",
    endDate: null,
    plantSpecies: "tulsi",
    status: "active",
    goalText: null,
    goalNote: null,
    goalOutcome: null,
    goalOutcomeNote: null,
    schedules: [{ effectiveFrom: "2026-03-01", type: "every-day" }],
    pauses: [],
    ...overrides,
  };
}

describe("progress history", () => {
  it("classifies done, missed, paused, future and not scheduled days", () => {
    const item = habit({
      completions: ["2026-03-02"],
      schedules: [{ effectiveFrom: "2026-03-01", type: "weekdays", weekdays: [1, 3, 5] }],
      pauses: [{ startDate: "2026-03-05", endDate: "2026-03-06" }],
    });
    expect(classifyProgressDay(item, "2026-03-02", "2026-03-10")).toBe("completed");
    expect(classifyProgressDay(item, "2026-03-04", "2026-03-10")).toBe("missed");
    expect(classifyProgressDay(item, "2026-03-03", "2026-03-10")).toBe("not-scheduled");
    expect(classifyProgressDay(item, "2026-03-05", "2026-03-10")).toBe("paused");
    expect(classifyProgressDay(item, "2026-03-12", "2026-03-10")).toBe("future");
  });

  it("calculates scheduled-only rates and separately counts extra days", () => {
    const item = habit({
      completions: ["2026-03-01", "2026-03-02", "2026-03-03", "2026-03-04", "2026-03-08"],
      schedules: [{ effectiveFrom: "2026-03-01", type: "weekdays", weekdays: [1, 3, 5] }],
    });
    expect(getCompletionRate(item, "2026-03-08", "30")).toEqual({
      scheduled: 3,
      completed: 2,
      percent: 67,
      extraDays: 3,
    });
  });

  it("builds an accessible month grid", () => {
    const days = getMonthProgressDays(habit({ completions: ["2026-03-10"] }), "2026-03", "2026-03-12");
    expect(days).toHaveLength(31);
    expect(getProgressDayLabel(habit({ completions: ["2026-03-10"] }), "2026-03-10", "2026-03-12"))
      .toBe("Tuesday 10: done");
  });
});
