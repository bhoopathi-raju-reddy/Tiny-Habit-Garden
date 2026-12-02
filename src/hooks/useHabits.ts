import { useEffect, useState } from "react";
import {
  getTodayString,
  toggleCompletion,
  validateHabitName,
} from "../logic/habits";
import {
  evaluateHabitStatus,
  getFirstAvailableSlot,
  getDefaultSpecies,
  getHabitCapacityError,
  validateDifficultyRules,
} from "../logic/gardenLogic";
import { GARDEN_RULES } from "../logic/constants";
import type {
  GardenHabit,
  GardenHabitInput,
  GoalOutcome,
} from "../logic/types";
import {
  HABIT_STORAGE_KEY,
  readStoredHabits,
  type StorageIssue,
} from "../utils/habitStorage";

const EXAMPLE_HABITS = [
  "Drink water",
  "Stretch",
  "Read 10 minutes",
  "Go for a walk",
];

export type HabitActionResult = {
  error?: string;
  warning?: string;
};

type HabitState = {
  habits: GardenHabit[];
  growthTotals: Record<string, number>;
  storageIssue: StorageIssue | null;
};

function createHabit(
  input: GardenHabitInput,
  slotIndex: number,
): GardenHabit {
  const createdAt = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    ...input,
    createdAt,
    completions: [],
    kind: input.kind ?? "habit",
    dailyAmount: input.dailyAmount ?? GARDEN_RULES.savings.defaultDailyAmount,
    slotIndex,
    archivedAt: null,
    growthTotal: 0,
    status: "active",
    goalOutcome: input.difficulty === "hard" ? "pending" : null,
    goalOutcomeNote: null,
    completionNotes: {},
    schedules: input.schedules ?? [{
      effectiveFrom: input.startDate,
      type: "every-day",
    }],
    pauses: input.pauses ?? [],
    category: input.category ?? null,
    color: input.color ?? null,
    reminder: input.reminder ?? {
      enabled: false,
      time: "09:00",
      days: [],
      quietFrom: null,
      quietUntil: null,
      snoozedUntil: null,
    },
  };
}

function createEasyInput(name: string): GardenHabitInput {
  return {
    name,
    difficulty: "easy",
    durationType: "ongoing",
    startDate: getTodayString(),
    endDate: null,
    plantSpecies: getDefaultSpecies("easy"),
    goalText: null,
    goalNote: null,
  };
}

function duplicateNameWarning(name: string): string | undefined {
  return `You already have a habit called “${name}”. This one is added too.`;
}

function refreshHabitStatus(habit: GardenHabit, today: string): GardenHabit {
  const lifecycle = evaluateHabitStatus(habit, today);
  return {
    ...habit,
    status: lifecycle.status,
    goalOutcome: lifecycle.goalOutcome,
    slotIndex: lifecycle.status === "active" ? habit.slotIndex : null,
  };
}

function refreshGarden(habits: GardenHabit[], today: string): GardenHabit[] {
  return habits.map((habit) => refreshHabitStatus(habit, today));
}

export function useHabits() {
  const [state, setState] = useState<HabitState>(() => {
    const saved = readStoredHabits();
    return {
      habits: saved.habits,
      growthTotals: saved.growthTotals,
      storageIssue: saved.issue,
    };
  });
  const { habits, growthTotals, storageIssue } = state;

  useEffect(() => {
    try {
      window.localStorage.setItem(
        HABIT_STORAGE_KEY,
        JSON.stringify({ habits, growthTotals }),
      );
      setState((current) =>
        current.storageIssue?.source === "save"
          ? { ...current, storageIssue: null }
          : current,
      );
    } catch {
      setState((current) => ({
        ...current,
        storageIssue: {
          source: "save",
          message: "Your garden could not be saved in this browser.",
        },
      }));
    }
  }, [habits, growthTotals]);

  function addHabit(input: GardenHabitInput): HabitActionResult {
    const nameValidation = validateHabitName(input.name);
    if (nameValidation.error) return { error: nameValidation.error };
    const normalizedInput = {
      ...input,
      name: nameValidation.value,
      goalText: input.goalText?.trim() || null,
      goalNote: input.goalNote?.trim() || null,
    };
    if (
      normalizedInput.kind === "savings" &&
      (!Number.isInteger(normalizedInput.dailyAmount) ||
        (normalizedInput.dailyAmount ?? 0) <
          GARDEN_RULES.savings.minimumDailyAmount ||
        (normalizedInput.dailyAmount ?? 0) >
          GARDEN_RULES.savings.maximumDailyAmount)
    ) {
      return {
        error: `Choose a whole daily amount from ₹${GARDEN_RULES.savings.minimumDailyAmount} to ₹${GARDEN_RULES.savings.maximumDailyAmount}.`,
      };
    }
    const ruleError = validateDifficultyRules(normalizedInput);
    if (ruleError) return { error: ruleError };

    const today = getTodayString();
    const refreshedHabits = refreshGarden(habits, today);
    const capacityError = getHabitCapacityError(
      refreshedHabits,
      normalizedInput.kind ?? "habit",
      normalizedInput.difficulty,
    );
    if (capacityError) return { error: capacityError };
    const slotIndex = getFirstAvailableSlot(
      refreshedHabits,
      normalizedInput.kind ?? "habit",
      normalizedInput.difficulty,
    );
    if (slotIndex === null) {
      return {
        error: `Your ${normalizedInput.difficulty} rows are full. Finish or archive a plant to make room.`,
      };
    }

    const duplicate = habits.some(
      (habit) =>
        habit.name.toLowerCase() === nameValidation.value.toLowerCase(),
    );
    const newHabit = createHabit(normalizedInput, slotIndex);
    setState((current) => ({
      ...current,
      habits: [...refreshGarden(current.habits, today), newHabit],
      growthTotals: { ...current.growthTotals, [newHabit.id]: 0 },
    }));

    return duplicate
      ? { warning: duplicateNameWarning(nameValidation.value) }
      : {};
  }

  function renameHabit(id: string, name: string): HabitActionResult {
    const validation = validateHabitName(name);
    if (validation.error) return { error: validation.error };

    const duplicate = habits.some(
      (habit) =>
        habit.id !== id &&
        habit.name.toLowerCase() === validation.value.toLowerCase(),
    );

    setState((current) => ({
      ...current,
      habits: current.habits.map((habit) =>
        habit.id === id ? { ...habit, name: validation.value } : habit,
      ),
    }));

    return duplicate
      ? { warning: duplicateNameWarning(validation.value) }
      : {};
  }

  function deleteHabit(id: string): void {
    setState((current) => {
      const nextGrowthTotals = { ...current.growthTotals };
      delete nextGrowthTotals[id];
      return {
        ...current,
        habits: current.habits.filter((habit) => habit.id !== id),
        growthTotals: nextGrowthTotals,
      };
    });
  }

  function pauseHabit(id: string, endDate: string | null = null): HabitActionResult {
    const today = getTodayString();
    setState((current) => ({
      ...current,
      habits: current.habits.map((habit) =>
        habit.id === id
          ? {
              ...habit,
              pauses: [
                ...(habit.pauses ?? []),
                { startDate: today, endDate },
              ],
            }
          : habit,
      ),
    }));
    return {};
  }

  function resumeHabit(id: string): HabitActionResult {
    const today = getTodayString();
    setState((current) => ({
      ...current,
      habits: current.habits.map((habit) =>
        habit.id !== id
          ? habit
          : {
              ...habit,
              pauses: (habit.pauses ?? []).map((pause) =>
                pause.endDate === null && today >= pause.startDate
                  ? { ...pause, endDate: today }
                  : pause,
              ),
            },
      ),
    }));
    return {};
  }

  function toggleToday(id: string): void {
    const today = getTodayString();
    setState((current) => {
      const habit = current.habits.find((item) => item.id === id);
      if (!habit) return current;

      const completionUpdate = toggleCompletion(habit, today);
      const growthTotal = completionUpdate.completions.length;
      const updatedHabit: GardenHabit = {
        ...habit,
        completions: completionUpdate.completions,
        growthTotal,
      };
      const growthTotals = {
        ...current.growthTotals,
        [id]: growthTotal,
      };

      return {
        ...current,
        habits: current.habits.map((item) =>
          item.id === id ? updatedHabit : item,
        ),
        growthTotals,
      };
    });
  }

  function toggleCompletionDate(id: string, date: string): void {
    const today = getTodayString();
    if (date > today) return;
    const oldest = date;
    if (oldest < today) {
      const [year, month, day] = today.split("-").map(Number);
      const cutoff = new Date(year, month - 1, day - (GARDEN_RULES.calendar.dayIncrement * 6));
      const cutoffDate =
        `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, "0")}-${String(cutoff.getDate()).padStart(2, "0")}`;
      if (date < cutoffDate) return;
    }
    setState((current) => ({
      ...current,
      habits: current.habits.map((habit) =>
        habit.id === id
          ? {
              ...habit,
              completions: toggleCompletion(habit, date).completions,
              growthTotal: toggleCompletion(habit, date).completions.length,
            }
          : habit,
      ),
    }));
  }

  function setGoalOutcome(
    id: string,
    outcome: Exclude<GoalOutcome, "pending">,
    note: string,
  ): HabitActionResult {
    const habit = habits.find((item) => item.id === id);
    if (!habit) return { error: "This plant is no longer in your garden." };
    if (!evaluateHabitStatus(habit, getTodayString()).needsReflection) {
      return { error: "Your reflection will be ready after the goal deadline." };
    }

    const trimmedNote = note.trim();
    if (trimmedNote.length > GARDEN_RULES.text.maximumJournalNoteLength) {
      return {
        error: `Keep notes to ${GARDEN_RULES.text.maximumJournalNoteLength} characters or fewer.`,
      };
    }
    setState((current) => ({
      ...current,
      habits: current.habits.map((item) =>
        item.id === id
          ? {
              ...item,
              status: outcome === "reached" ? "completed" : "withered",
              slotIndex: null,
              goalOutcome: outcome,
              goalOutcomeNote: trimmedNote || null,
            }
          : item,
      ),
    }));
    return {};
  }

  function replantHabit(
    id: string,
    input: GardenHabitInput,
  ): HabitActionResult {
    const oldHabit = habits.find((item) => item.id === id);
    if (!oldHabit) return { error: "This plant is no longer in your garden." };
    const lifecycle = evaluateHabitStatus(oldHabit, getTodayString());
    if (lifecycle.status !== "withered") {
      return { error: "Replanting is available when a plant has withered." };
    }

    const nameValidation = validateHabitName(input.name);
    if (nameValidation.error) return { error: nameValidation.error };
    const normalizedInput = {
      ...input,
      name: nameValidation.value,
      goalText: input.goalText?.trim() || null,
      goalNote: input.goalNote?.trim() || null,
    };
    const ruleError = validateDifficultyRules(normalizedInput);
    if (ruleError) return { error: ruleError };

    const today = getTodayString();
    const refreshedHabits = refreshGarden(habits, today);
    const capacityError = getHabitCapacityError(
      refreshedHabits,
      "habit",
      normalizedInput.difficulty,
    );
    if (capacityError) return { error: capacityError };
    const slotIndex = getFirstAvailableSlot(
      refreshedHabits,
      "habit",
      normalizedInput.difficulty,
    );
    if (slotIndex === null) {
      return {
        error: `Your ${normalizedInput.difficulty} rows are full. Finish or archive a plant to make room.`,
      };
    }

    const duplicate = habits.some(
      (habit) =>
        habit.name.toLowerCase() === nameValidation.value.toLowerCase(),
    );
    const newHabit = createHabit(normalizedInput, slotIndex);
    setState((current) => ({
      ...current,
      habits: [
        ...refreshGarden(current.habits, today).map((item) =>
          item.id === id
            ? {
                ...item,
                status: "withered" as const,
                slotIndex: null,
                goalOutcome: lifecycle.goalOutcome,
              }
            : item,
        ),
        newHabit,
      ],
      growthTotals: { ...current.growthTotals, [newHabit.id]: 0 },
    }));
    return duplicate
      ? { warning: duplicateNameWarning(nameValidation.value) }
      : {};
  }

  function archiveHabit(id: string): HabitActionResult {
    const habit = habits.find((item) => item.id === id);
    if (!habit) {
      return { error: "That habit could not be found." };
    }
    setState((current) => ({
      ...current,
      habits: current.habits.map((item) =>
        item.id === id
          ? {
              ...item,
              slotIndex: null,
              archivedAt: new Date().toISOString(),
            }
          : item,
      ),
    }));
    return {};
  }

  function restoreHabit(id: string): HabitActionResult {
    const habit = habits.find((item) => item.id === id);
    if (!habit || !habit.archivedAt) {
      return { error: "This plant is not archived." };
    }
    const today = getTodayString();
    const refreshed = refreshGarden(habits, today);
    const capacityError = getHabitCapacityError(
      refreshed,
      habit.kind,
      habit.difficulty,
    );
    if (capacityError) return { error: capacityError };
    const slotIndex = getFirstAvailableSlot(
      refreshed.filter((item) => item.id !== id),
      habit.kind,
      habit.difficulty,
    );
    if (slotIndex === null) {
      return { error: `Your ${habit.difficulty} rows are full. A spot was not available.` };
    }
    setState((current) => ({
      ...current,
      habits: current.habits.map((item) =>
        item.id === id
          ? { ...item, archivedAt: null, slotIndex }
          : item,
      ),
    }));
    return {};
  }

  function loadExamples(): void {
    const today = getTodayString();
    setState((current) => {
      let updatedHabits = refreshGarden(current.habits, today);
      const existingNames = new Set(
        updatedHabits.map((habit) => habit.name.toLowerCase()),
      );
      const newHabits: GardenHabit[] = [];
      for (const name of EXAMPLE_HABITS) {
        if (existingNames.has(name.toLowerCase())) continue;
        if (getHabitCapacityError(updatedHabits, "habit", "easy")) break;
        const slotIndex = getFirstAvailableSlot(
          updatedHabits,
          "habit",
          "easy",
        );
        if (slotIndex === null) break;
        const habit = createHabit(createEasyInput(name), slotIndex);
        newHabits.push(habit);
        updatedHabits = [...updatedHabits, habit];
        existingNames.add(name.toLowerCase());
      }
      const growthTotals = { ...current.growthTotals };
      newHabits.forEach((habit) => {
        growthTotals[habit.id] = 0;
      });

      return {
        ...current,
        habits: updatedHabits,
        growthTotals,
      };
    });
  }

  return {
    habits,
    growthTotals,
    storageIssue,
    addHabit,
    renameHabit,
    deleteHabit,
    pauseHabit,
    resumeHabit,
    toggleToday,
    toggleCompletionDate,
    setGoalOutcome,
    replantHabit,
    archiveHabit,
    restoreHabit,
    loadExamples,
  };
}
