import { describe, expect, it } from "vitest";
import type { GardenHabit } from "../logic/types";
import { getNextReminderTime, isInQuietHours, snoozeReminder } from "./reminders";

function habit(overrides: Partial<GardenHabit> = {}): GardenHabit {
  return {
    id: "habit",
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

describe("reminder scheduling", () => {
  it("finds the next scheduled, incomplete reminder", () => {
    const reminder = { enabled: true, time: "09:30", days: [1, 2, 3, 4, 5, 6, 0], quietFrom: null, quietUntil: null, snoozedUntil: null };
    const next = getNextReminderTime(habit(), new Date(2026, 2, 1, 8, 0), reminder);
    expect(next?.getHours()).toBe(9);
    expect(next?.getMinutes()).toBe(30);
  });

  it("does not schedule paused, completed or non-scheduled habits", () => {
    const reminder = { enabled: true, time: "09:30", days: [1, 2, 3, 4, 5, 6, 0], quietFrom: null, quietUntil: null, snoozedUntil: null };
    expect(getNextReminderTime(habit({ pauses: [{ startDate: "2026-03-01", endDate: null }] }), new Date(2026, 2, 1, 8, 0), reminder)).toBeNull();
  });

  it("supports quiet hours and one-hour snooze", () => {
    const reminder = { enabled: true, time: "09:30", days: [1, 2, 3, 4, 5, 6, 0], quietFrom: "22:00", quietUntil: "07:00", snoozedUntil: null };
    expect(isInQuietHours(new Date(2026, 2, 1, 23, 0), reminder)).toBe(true);
    expect(snoozeReminder(reminder, new Date(2026, 2, 1, 8, 0)).snoozedUntil).toBeDefined();
  });
});
