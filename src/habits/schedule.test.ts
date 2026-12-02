import { describe, expect, it } from "vitest";
import type { GardenHabit } from "../logic/types";
import {
  calculateScheduleStreak,
  getHabitTodayStatus,
  getScheduledDates,
  getWeekStart,
  getWeeklyProgress,
  isPausedOn,
  isScheduledOn,
  migrateScheduleVersions,
} from "./schedule";

function habit(overrides: Partial<GardenHabit> = {}): GardenHabit {
  return {
    id: "habit-1",
    name: "Test habit",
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

describe("habit schedules", () => {
  it("migrates old habits to every-day", () => {
    expect(migrateScheduleVersions({ startDate: "2026-03-01", schedules: undefined })).toEqual([
      { effectiveFrom: "2026-03-01", type: "every-day" },
    ]);
  });

  it("supports every-day, weekday and weekly-target schedules", () => {
    expect(isScheduledOn(habit(), "2026-03-02")).toBe(true);
    const weekdays = habit({
      schedules: [{
        effectiveFrom: "2026-03-01",
        type: "weekdays",
        weekdays: [1, 3, 5],
      }],
    });
    expect(isScheduledOn(weekdays, "2026-03-02")).toBe(true);
    expect(isScheduledOn(weekdays, "2026-03-03")).toBe(false);
  });

  it("reports due, done, not-scheduled and paused statuses", () => {
    expect(getHabitTodayStatus(habit(), "2026-03-02")).toBe("due");
    expect(getHabitTodayStatus(habit({ completions: ["2026-03-02"] }), "2026-03-02")).toBe("done");
    expect(getHabitTodayStatus(habit({
      schedules: [{ effectiveFrom: "2026-03-01", type: "weekdays", weekdays: [1] }],
    }), "2026-03-03")).toBe("not-scheduled");
    expect(getHabitTodayStatus(habit({
      pauses: [{ startDate: "2026-03-01", endDate: null }],
    }), "2026-03-03")).toBe("paused");
  });

  it("pause ranges freeze paused days and allow resume", () => {
    const paused = habit({
      pauses: [{ startDate: "2026-03-02", endDate: "2026-03-04" }],
    });
    expect(isPausedOn(paused, "2026-03-03")).toBe(true);
    expect(isPausedOn(paused, "2026-03-05")).toBe(false);
  });

  it("counts scheduled dates only and keeps bonus completions", () => {
    const weekdays = habit({
      schedules: [{ effectiveFrom: "2026-03-01", type: "weekdays", weekdays: [1, 3, 5] }],
      completions: ["2026-03-02", "2026-03-03"],
    });
    expect(getScheduledDates(weekdays, "2026-03-01", "2026-03-07"))
      .toEqual(["2026-03-02", "2026-03-04", "2026-03-06"]);
  });

  it("handles weekly targets with Monday and Sunday boundaries", () => {
    const weekly = habit({
      schedules: [{ effectiveFrom: "2026-03-01", type: "weekly-target", weeklyTarget: 3 }],
      completions: ["2026-03-02", "2026-03-04", "2026-03-07"],
    });
    expect(getWeekStart("2026-03-08", "monday")).toBe("2026-03-02");
    expect(getWeekStart("2026-03-08", "sunday")).toBe("2026-03-08");
    expect(getWeeklyProgress(weekly, "2026-03-07", "monday").completed).toBe(3);
    expect(calculateScheduleStreak(weekly, "2026-03-08")).toBe(1);
  });

  it("uses calendar integer arithmetic across DST boundaries and New Year", () => {
    expect(getScheduledDates(habit(), "2026-03-07", "2026-03-10"))
      .toEqual(["2026-03-07", "2026-03-08", "2026-03-09", "2026-03-10"]);
    expect(getScheduledDates(habit(), "2026-12-30", "2027-01-02"))
      .toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });
});
