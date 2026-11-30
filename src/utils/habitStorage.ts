import { GARDEN_RULES } from "../logic/constants";
import {
  getFirstAvailableSlot,
  getDefaultSpecies,
  isValidLocalDate,
  validateDifficultyRules,
} from "../logic/gardenLogic";
import { getTodayString } from "../logic/habits";
import type {
  Difficulty,
  DurationType,
  GardenHabit,
  GoalOutcome,
  HabitStatus,
  PlantSpeciesId,
} from "../logic/types";

export const HABIT_STORAGE_KEY = "tiny-habit-garden:guest:v2";
export const PREVIOUS_HABIT_STORAGE_KEY = "tiny-habit-garden:guest:v1";
export const LEGACY_HABIT_STORAGE_KEY = "tiny-habit-garden:v1";

export type StorageIssue = {
  source: "load" | "save";
  message: string;
};

export type StoredHabits = {
  habits: GardenHabit[];
  growthTotals: Record<string, number>;
  issue: StorageIssue | null;
};

export function readStoredHabits(): StoredHabits {
  if (typeof window === "undefined") {
    return { habits: [], growthTotals: {}, issue: null };
  }

  let serialized: string | null = null;
  let sourceKey: string | null = null;
  try {
    for (const key of [
      HABIT_STORAGE_KEY,
      PREVIOUS_HABIT_STORAGE_KEY,
      LEGACY_HABIT_STORAGE_KEY,
    ]) {
      serialized = window.localStorage.getItem(key);
      if (serialized !== null) {
        sourceKey = key;
        break;
      }
    }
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

  const saved = parseStoredHabits(serialized);
  if (sourceKey === HABIT_STORAGE_KEY || saved.issue) return saved;

  try {
    window.localStorage.setItem(
      HABIT_STORAGE_KEY,
      JSON.stringify({
        habits: saved.habits,
        growthTotals: saved.growthTotals,
      }),
    );
    if (sourceKey !== null) window.localStorage.removeItem(sourceKey);
    return saved;
  } catch {
    return {
      ...saved,
      issue: {
        source: "save",
        message: "Your garden could not be moved to its guest-only storage.",
      },
    };
  }
}

function parseStoredHabits(serialized: string): StoredHabits {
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

  const record = isRecord(saved) ? saved : null;
  const rawHabits = Array.isArray(saved)
    ? saved
    : Array.isArray(record?.habits)
      ? record.habits
      : null;
  if (!rawHabits) return invalidSavedGarden();

  const storedTotals =
    isRecord(record?.growthTotals) && !Array.isArray(record.growthTotals)
      ? record.growthTotals
      : {};
  const habits: GardenHabit[] = [];
  for (const rawHabit of rawHabits) {
    const rawId = isRecord(rawHabit) ? rawHabit.id : null;
    const normalized = normalizeHabit(
      rawHabit,
      typeof rawId === "string" ? storedTotals[rawId] : undefined,
    );
    if (!normalized) return invalidSavedGarden();
    habits.push(normalized);
  }

  const savedHabits = assignMissingSlots(habits);
  return {
    habits: savedHabits,
    growthTotals: Object.fromEntries(
      savedHabits.map((habit) => [habit.id, habit.growthTotal]),
    ),
    issue: null,
  };
}

function assignMissingSlots(habits: GardenHabit[]): GardenHabit[] {
  const updated = [...habits];
  const missingSlots = updated
    .map((habit, index) => ({ habit, index }))
    .filter(
      ({ habit }) => habit.status === "active" && habit.slotIndex === null,
    )
    .sort(
      (left, right) =>
        left.habit.createdAt.localeCompare(right.habit.createdAt) ||
        left.habit.id.localeCompare(right.habit.id),
    );

  for (const { habit, index } of missingSlots) {
    const slotIndex = getFirstAvailableSlot(
      updated,
      habit.kind,
      habit.difficulty,
    );
    if (slotIndex !== null) {
      updated[index] = { ...habit, slotIndex };
    }
  }
  return updated;
}

function invalidSavedGarden(): StoredHabits {
  return {
    habits: [],
    growthTotals: {},
    issue: {
      source: "load",
      message: "Saved garden data was incomplete, so we started fresh.",
    },
  };
}

function normalizeHabit(
  value: unknown,
  storedGrowthTotal: unknown,
): GardenHabit | null {
  if (!isRecord(value)) return null;
  const { id, name, createdAt, completions } = value;
  if (
    typeof id !== "string" ||
    id.length === 0 ||
    typeof name !== "string" ||
    name !== name.trim() ||
    !isIsoDate(createdAt) ||
    !Array.isArray(completions) ||
    !completions.every(isValidLocalDate) ||
    new Set(completions).size !== completions.length
  ) {
    return null;
  }

  const difficultyValue = value.difficulty ?? "easy";
  const durationTypeValue = value.durationType ?? "ongoing";
  const statusValue = value.status ?? "active";
  if (
    (difficultyValue !== "easy" &&
      difficultyValue !== "medium" &&
      difficultyValue !== "hard") ||
    (durationTypeValue !== "ongoing" &&
      durationTypeValue !== "time_limited") ||
    (statusValue !== "active" &&
      statusValue !== "completed" &&
      statusValue !== "withered")
  ) {
    return null;
  }

  const difficulty = difficultyValue as Difficulty;
  const status = statusValue as HabitStatus;
  const kindValue = value.kind ?? "habit";
  const dailyAmountValue = value.dailyAmount ?? 10;
  const slotIndexValue = value.slotIndex ?? null;
  const archivedAtValue = value.archivedAt ?? null;
  if (
    (kindValue !== "habit" && kindValue !== "savings") ||
    typeof dailyAmountValue !== "number" ||
    !Number.isFinite(dailyAmountValue) ||
    dailyAmountValue <= 0 ||
    (slotIndexValue !== null &&
      (typeof slotIndexValue !== "number" ||
        !Number.isInteger(slotIndexValue) ||
        slotIndexValue < 0)) ||
    (archivedAtValue !== null &&
      (typeof archivedAtValue !== "string" || !isIsoDate(archivedAtValue))) ||
    (value.startDate !== undefined && typeof value.startDate !== "string") ||
    (value.plantSpecies !== undefined &&
      typeof value.plantSpecies !== "string") ||
    (value.goalText !== undefined &&
      value.goalText !== null &&
      typeof value.goalText !== "string") ||
    (value.goalNote !== undefined &&
      value.goalNote !== null &&
      typeof value.goalNote !== "string")
  ) {
    return null;
  }
  const startDate =
    typeof value.startDate === "string"
      ? value.startDate
      : getTodayString(new Date(createdAt));
  const endDate = value.endDate ?? null;
  const plantSpecies =
    typeof value.plantSpecies === "string"
      ? value.plantSpecies
      : getDefaultSpecies(difficulty);
  const goalText =
    typeof value.goalText === "string" ? value.goalText.trim() || null : null;
  const goalNote =
    typeof value.goalNote === "string" ? value.goalNote.trim() || null : null;
  if (
    goalText !== null &&
    goalText.length > GARDEN_RULES.text.maximumStoredLegacyGoalTextLength
  ) {
    return null;
  }
  const goalOutcome =
    value.goalOutcome ??
    (difficulty === "hard"
      ? status === "withered"
        ? "not_reached"
        : status === "completed"
          ? "reached"
          : "pending"
      : null);
  const goalOutcomeNote = value.goalOutcomeNote ?? null;
  if (
    (endDate !== null &&
      (typeof endDate !== "string" || !isValidLocalDate(endDate))) ||
    (value.goalOutcomeNote !== undefined &&
      value.goalOutcomeNote !== null &&
      typeof value.goalOutcomeNote !== "string") ||
    (typeof goalOutcomeNote === "string" &&
      goalOutcomeNote.trim().length >
        GARDEN_RULES.text.maximumJournalNoteLength) ||
    (typeof goalNote === "string" &&
      goalNote.length > GARDEN_RULES.text.maximumGoalNoteLength)
  ) {
    return null;
  }
  if (
    typeof plantSpecies !== "string" ||
    (goalText !== null && typeof goalText !== "string") ||
    (goalNote !== null && typeof goalNote !== "string") ||
    (goalOutcome !== null &&
      goalOutcome !== "pending" &&
      goalOutcome !== "reached" &&
      goalOutcome !== "not_reached") ||
    (goalOutcomeNote !== null && typeof goalOutcomeNote !== "string")
  ) {
    return null;
  }

  const normalizedConfiguration = {
    name,
    difficulty,
    durationType: durationTypeValue as DurationType,
    startDate,
    endDate,
    plantSpecies,
    goalText,
    goalNote,
  };
  const validationConfiguration = {
    ...normalizedConfiguration,
    goalText:
      goalText !== null &&
      goalText.length > GARDEN_RULES.text.maximumGoalTextLength
        ? goalText.slice(0, GARDEN_RULES.text.maximumGoalTextLength)
        : goalText,
  };
  if (
    (kindValue === "savings" &&
      (difficulty !== "easy" ||
        durationTypeValue !== "ongoing" ||
        endDate !== null ||
        status !== "active" ||
        archivedAtValue !== null ||
        dailyAmountValue > GARDEN_RULES.savings.maximumDailyAmount ||
        !Number.isInteger(dailyAmountValue) ||
        goalText !== null ||
        goalNote !== null)) ||
    validateDifficultyRules(validationConfiguration) ||
    (difficulty === "hard" &&
      ((status === "active" && goalOutcome !== "pending") ||
        (status === "completed" && goalOutcome !== "reached") ||
        (status === "withered" && goalOutcome !== "not_reached"))) ||
    (difficulty !== "hard" && goalOutcome !== null) ||
    !isValidLocalDate(startDate)
  ) {
    return null;
  }

  const completionSet = new Set(completions as string[]);
  if (
    [...completionSet].some(
      (date) => date < startDate || (endDate !== null && date > endDate),
    )
  ) {
    return null;
  }

  const completionNotesValue = value.completionNotes ?? {};
  if (!isRecord(completionNotesValue)) return null;
  const completionNotes: Record<string, string> = {};
  for (const [date, note] of Object.entries(completionNotesValue)) {
    if (
      !completionSet.has(date) ||
      typeof note !== "string" ||
      note.trim().length > GARDEN_RULES.text.maximumJournalNoteLength
    ) {
      return null;
    }
    if (note.trim()) completionNotes[date] = note.trim();
  }

  const storedTotal =
    typeof storedGrowthTotal === "number" &&
    Number.isInteger(storedGrowthTotal) &&
    storedGrowthTotal >= completions.length
      ? storedGrowthTotal
      : 0;
  const habitTotal =
    typeof value.growthTotal === "number" &&
    Number.isInteger(value.growthTotal) &&
    value.growthTotal >= completions.length
      ? value.growthTotal
      : 0;

  return {
    id,
    name,
    createdAt,
    completions: [...(completions as string[])],
    kind: kindValue,
    dailyAmount: dailyAmountValue,
    slotIndex: status === "active" ? slotIndexValue : null,
    archivedAt: archivedAtValue,
    growthTotal: Math.max(completions.length, storedTotal, habitTotal),
    difficulty,
    durationType: durationTypeValue as DurationType,
    startDate,
    endDate,
    plantSpecies: plantSpecies as PlantSpeciesId,
    status,
    goalText,
    goalNote,
    goalOutcome: goalOutcome as GoalOutcome | null,
    goalOutcomeNote:
      typeof goalOutcomeNote === "string"
        ? goalOutcomeNote.trim() || null
        : null,
    completionNotes,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIsoDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    !Number.isNaN(Date.parse(value)) &&
    value.includes("T")
  );
}
