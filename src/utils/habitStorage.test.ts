import { afterEach, describe, expect, it, vi } from "vitest";
import { HABIT_STORAGE_KEY, readStoredHabits } from "./habitStorage";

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

  it("preserves a plant's highest completion total after an undo", () => {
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
      habits: [habit],
      growthTotals: { "habit-1": 10 },
      issue: null,
    });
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
