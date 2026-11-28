import { MAX_HABIT_NAME_LENGTH } from "../logic/constants";
import type { Habit } from "../logic/types";

export const HABIT_STORAGE_KEY = "tiny-habit-garden:v1";

export type StorageIssue = {
  source: "load" | "save";
  message: string;
};

export type StoredHabits = {
  habits: Habit[];
  growthTotals: Record<string, number>;
  issue: StorageIssue | null;
};

export function readStoredHabits(): StoredHabits {
  if (typeof window === "undefined") {
    return { habits: [], growthTotals: {}, issue: null };
  }

  let serialized: string | null;
  try {
    serialized = window.localStorage.getItem(HABIT_STORAGE_KEY);
  } catch {
    return {
      habits: [],
      growthTotals: {},
      issue: {
        source: "load",
        message: "Your garden could not be opened from this browser.",
      },
    };
  }

  if (serialized === null) {
    return { habits: [], growthTotals: {}, issue: null };
  }

  let saved: unknown;
  try {
    saved = JSON.parse(serialized);
  } catch {
    return {
      habits: [],
      growthTotals: {},
      issue: {
        source: "load",
        message: "Saved garden data was unreadable, so we started fresh.",
      },
    };
  }

  if (Array.isArray(saved) && saved.every(isHabit)) {
    return {
      habits: saved,
      growthTotals: getInitialGrowthTotals(saved),
      issue: null,
    };
  }

  if (typeof saved === "object" && saved !== null) {
    const record = saved as Record<string, unknown>;
    if (
      Array.isArray(record.habits) &&
      record.habits.every(isHabit) &&
      isGrowthTotals(record.growthTotals, record.habits)
    ) {
      return {
        habits: record.habits,
        growthTotals: record.growthTotals,
        issue: null,
      };
    }
  }

  return {
    habits: [],
    growthTotals: {},
    issue: {
      source: "load",
      message: "Saved garden data was incomplete, so we started fresh.",
    },
  };
}

function getInitialGrowthTotals(habits: Habit[]): Record<string, number> {
  return Object.fromEntries(
    habits.map((habit) => [habit.id, habit.completions.length]),
  );
}

function isGrowthTotals(
  value: unknown,
  habits: Habit[],
): value is Record<string, number> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return habits.every(
    (habit) =>
      Number.isInteger(record[habit.id]) &&
      (record[habit.id] as number) >= habit.completions.length,
  );
}

function isHabit(value: unknown): value is Habit {
  if (typeof value !== "object" || value === null) return false;

  const record = value as Record<string, unknown>;
  const name = record.name;
  const completions = record.completions;

  return (
    typeof record.id === "string" &&
    record.id.length > 0 &&
    typeof name === "string" &&
    name.trim().length > 0 &&
    name.trim().length <= MAX_HABIT_NAME_LENGTH &&
    name === name.trim() &&
    isIsoDate(record.createdAt) &&
    Array.isArray(completions) &&
    completions.every(isLocalDate) &&
    new Set(completions).size === completions.length
  );
}

function isIsoDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    !Number.isNaN(Date.parse(value)) &&
    value.includes("T")
  );
}

function isLocalDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  const normalized = [
    parsed.getFullYear(),
    String(parsed.getMonth() + 1).padStart(2, "0"),
    String(parsed.getDate()).padStart(2, "0"),
  ].join("-");

  return normalized === value;
}
