import { afterEach, describe, expect, it, vi } from "vitest";
import { getTodayString } from "../logic/habits";
import {
  HABIT_STORAGE_KEY,
  LEGACY_HABIT_STORAGE_KEY,
  PREVIOUS_HABIT_STORAGE_KEY,
  readStoredHabits,
} from "./habitStorage";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("readStoredHabits", () => {
  it("uses the versioned key and starts empty when no data exists", () => {
    const getItem = vi.fn(() => null);
    vi.stubGlobal("window", {
      localStorage: { getItem },
    });

    expect(readStoredHabits()).toEqual({
      habits: [],
      growthTotals: {},
      issue: null,
    });
    expect(getItem).toHaveBeenCalledWith(HABIT_STORAGE_KEY);
  });

  it("moves prior guest data to its dedicated storage key without losing it", () => {
    const habit = {
      id: "habit-1",
      name: "Walk",
      createdAt: "2026-03-10T00:00:00.000Z",
      completions: ["2026-03-10"],
    };
    const previousData = JSON.stringify([habit]);
    const localStartDate = getTodayString(new Date(habit.createdAt));
    const values = new Map([[LEGACY_HABIT_STORAGE_KEY, previousData]]);
    const storage = {
      getItem: vi.fn((key: string) => values.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => values.set(key, value)),
      removeItem: vi.fn((key: string) => values.delete(key)),
    };
    vi.stubGlobal("window", { localStorage: storage });

    const migratedHabit = {
      ...habit,
      kind: "habit",
      dailyAmount: 10,
      slotIndex: 0,
      archivedAt: null,
      growthTotal: 1,
      difficulty: "easy",
      durationType: "ongoing",
      startDate: localStartDate,
      endDate: null,
      plantSpecies: "tulsi",
      status: "active",
      goalText: null,
      goalNote: null,
      goalOutcome: null,
      goalOutcomeNote: null,
      completionNotes: {},
      schedules: [{ effectiveFrom: localStartDate, type: "every-day" }],
      pauses: [],
      category: null,
      color: null,
      reminder: { enabled: false, time: "09:00", days: [], quietFrom: null, quietUntil: null, snoozedUntil: null },
    };
    expect(readStoredHabits()).toEqual({
      habits: [migratedHabit],
      growthTotals: { "habit-1": 1 },
      issue: null,
    });
    expect(storage.setItem).toHaveBeenCalledWith(
      HABIT_STORAGE_KEY,
      JSON.stringify({
        habits: [migratedHabit],
        growthTotals: { "habit-1": 1 },
      }),
    );
    expect(storage.removeItem).toHaveBeenCalledWith(LEGACY_HABIT_STORAGE_KEY);
    expect(values.has(HABIT_STORAGE_KEY)).toBe(true);
    expect(values.has(LEGACY_HABIT_STORAGE_KEY)).toBe(false);
  });

  it("recovers from malformed saved JSON with a friendly issue", () => {
    vi.stubGlobal("window", {
      localStorage: { getItem: vi.fn(() => "{not json") },
    });

    expect(readStoredHabits()).toEqual({
      habits: [],
      growthTotals: {},
      issue: {
        source: "load",
        message: "Saved garden data was unreadable, so we started fresh.",
      },
    });
  });

  it("rejects invalid habit records instead of trusting stored JSON", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: vi.fn(() =>
          JSON.stringify([
            {
              id: "habit-1",
              name: "Walk",
              createdAt: "2026-03-10T00:00:00.000Z",
              completions: ["2026-02-31"],
            },
          ]),
        ),
      },
    });

    expect(readStoredHabits().habits).toEqual([]);
    expect(readStoredHabits().issue?.source).toBe("load");
  });

  it("reconciles an old cached growth total to saved completion history", () => {
    const habit = {
      id: "habit-1",
      name: "Walk",
      createdAt: "2026-03-10T00:00:00.000Z",
      completions: ["2026-03-10"],
    };
    vi.stubGlobal("window", {
      localStorage: {
        getItem: vi.fn(() =>
          JSON.stringify({
            habits: [habit],
            growthTotals: { "habit-1": 10 },
          }),
        ),
      },
    });

    expect(readStoredHabits()).toEqual({
      habits: [
        {
          ...habit,
          kind: "habit",
          dailyAmount: 10,
          slotIndex: 0,
          archivedAt: null,
          growthTotal: 1,
          difficulty: "easy",
          durationType: "ongoing",
          startDate: "2026-03-10",
          endDate: null,
          plantSpecies: "tulsi",
          status: "active",
          goalText: null,
          goalNote: null,
          goalOutcome: null,
          goalOutcomeNote: null,
          completionNotes: {},
          schedules: [{ effectiveFrom: "2026-03-10", type: "every-day" }],
          pauses: [],
          category: null,
          color: null,
          reminder: { enabled: false, time: "09:00", days: [], quietFrom: null, quietUntil: null, snoozedUntil: null },
        },
      ],
      growthTotals: { "habit-1": 1 },
      issue: null,
    });
  });

  it("migrates the previous guest key without changing the saved check-ins", () => {
    const habit = {
      id: "habit-2",
      name: "Read",
      createdAt: "2026-03-10T00:00:00.000Z",
      completions: ["2026-03-10", "2026-03-11"],
    };
    const previousData = JSON.stringify({
      habits: [habit],
      growthTotals: { "habit-2": 7 },
    });
    const localStartDate = getTodayString(new Date(habit.createdAt));
    const values = new Map([[PREVIOUS_HABIT_STORAGE_KEY, previousData]]);
    const storage = {
      getItem: vi.fn((key: string) => values.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => values.set(key, value)),
      removeItem: vi.fn((key: string) => values.delete(key)),
    };
    vi.stubGlobal("window", { localStorage: storage });

    const migrated = readStoredHabits();
    expect(migrated.habits[0]).toMatchObject({
      id: "habit-2",
      name: "Read",
      completions: ["2026-03-10", "2026-03-11"],
      growthTotal: 2,
      difficulty: "easy",
      durationType: "ongoing",
      startDate: localStartDate,
      status: "active",
    });
    expect(migrated.issue).toBeNull();
    expect(values.has(HABIT_STORAGE_KEY)).toBe(true);
    expect(values.has(PREVIOUS_HABIT_STORAGE_KEY)).toBe(false);
  });

  it("keeps the previous key if saving the migrated copy fails", () => {
    const habit = {
      id: "habit-4",
      name: "Walk",
      createdAt: "2026-03-10T00:00:00.000Z",
      completions: [],
    };
    const storage = {
      getItem: vi.fn((key: string) =>
        key === PREVIOUS_HABIT_STORAGE_KEY
          ? JSON.stringify([habit])
          : null,
      ),
      setItem: vi.fn(() => {
        throw new Error("storage full");
      }),
      removeItem: vi.fn(),
    };
    vi.stubGlobal("window", { localStorage: storage });

    const result = readStoredHabits();
    expect(result.habits[0].name).toBe("Walk");
    expect(result.issue?.source).toBe("save");
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it("keeps all garden settings and notes when reading the current storage version", () => {
    const gardenHabit = {
      id: "habit-3",
      name: "Read each day",
      createdAt: "2026-03-10T00:00:00.000Z",
      completions: ["2026-03-10"],
      growthTotal: 1,
      difficulty: "hard",
      durationType: "time_limited",
      startDate: "2026-03-10",
      endDate: "2026-04-24",
      plantSpecies: "mango",
      status: "active",
      goalText: "Build a steady reading practice",
      goalNote: "Read a few pages after breakfast.",
      goalOutcome: "pending",
      goalOutcomeNote: null,
      completionNotes: { "2026-03-10": "A calm first step" },
      schedules: [{ effectiveFrom: "2026-03-10", type: "every-day" }],
      pauses: [],
      category: null,
      color: null,
      reminder: { enabled: false, time: "09:00", days: [], quietFrom: null, quietUntil: null, snoozedUntil: null },
      kind: "habit",
      dailyAmount: 10,
      slotIndex: 0,
      archivedAt: null,
    };
    vi.stubGlobal("window", {
      localStorage: {
        getItem: vi.fn((key: string) =>
          key === HABIT_STORAGE_KEY
            ? JSON.stringify({
                habits: [gardenHabit],
                growthTotals: { "habit-3": 1 },
              })
            : null,
        ),
      },
    });

    expect(readStoredHabits().habits).toEqual([gardenHabit]);
  });

  it("preserves a savings rose and rejects an out-of-range stored amount", () => {
    const today = getTodayString();
    const savings = {
      id: "savings-1",
      name: "Save for books",
      createdAt: `${today}T12:00:00.000Z`,
      completions: [today],
      kind: "savings",
      dailyAmount: 25,
      slotIndex: 0,
      archivedAt: null,
      growthTotal: 1,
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
      completionNotes: {},
      schedules: [{ effectiveFrom: today, type: "every-day" }],
      pauses: [],
      category: null,
      color: null,
      reminder: { enabled: false, time: "09:00", days: [], quietFrom: null, quietUntil: null, snoozedUntil: null },
    };
    vi.stubGlobal("window", {
      localStorage: {
        getItem: vi.fn((key: string) =>
          key === HABIT_STORAGE_KEY
            ? JSON.stringify({
                habits: [savings],
                growthTotals: { "savings-1": 1 },
              })
            : null,
        ),
      },
    });

    expect(readStoredHabits().habits).toEqual([savings]);
    vi.stubGlobal("window", {
      localStorage: {
        getItem: vi.fn((key: string) =>
          key === HABIT_STORAGE_KEY
            ? JSON.stringify({
                habits: [
                  {
                    ...savings,
                    dailyAmount: Number.MAX_SAFE_INTEGER + 1,
                  },
                ],
                growthTotals: { "savings-1": 1 },
              })
            : null,
        ),
      },
    });
    expect(readStoredHabits().habits).toEqual([]);
    expect(readStoredHabits().issue?.source).toBe("load");
  });

  it("preserves previously saved Hard goals that use the old 240-character limit", () => {
    const goalText = "g".repeat(120);
    const gardenHabit = {
      id: "legacy-hard-habit",
      name: "Read a little",
      createdAt: "2026-03-10T00:00:00.000Z",
      completions: [],
      growthTotal: 0,
      difficulty: "hard",
      durationType: "time_limited",
      startDate: "2026-03-10",
      endDate: "2026-04-24",
      plantSpecies: "mango",
      status: "active",
      goalText,
      goalNote: null,
      goalOutcome: "pending",
      goalOutcomeNote: null,
      completionNotes: {},
      schedules: [{ effectiveFrom: "2026-03-10", type: "every-day" }],
      pauses: [],
      category: null,
      color: null,
      reminder: { enabled: false, time: "09:00", days: [], quietFrom: null, quietUntil: null, snoozedUntil: null },
      kind: "habit",
      dailyAmount: 10,
      slotIndex: 0,
      archivedAt: null,
    };
    vi.stubGlobal("window", {
      localStorage: {
        getItem: vi.fn((key: string) =>
          key === HABIT_STORAGE_KEY
            ? JSON.stringify({
                habits: [gardenHabit],
                growthTotals: { "legacy-hard-habit": 0 },
              })
            : null,
        ),
      },
    });

    expect(readStoredHabits().habits).toEqual([gardenHabit]);
  });

  it("reports blocked browser storage without crashing", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: vi.fn(() => {
          throw new Error("storage blocked");
        }),
      },
    });

    expect(readStoredHabits()).toEqual({
      habits: [],
      growthTotals: {},
      issue: {
        source: "load",
        message: "Your garden could not be opened from this browser.",
      },
    });
  });
});
