import { useEffect, useState } from "react";
import {
  getTodayString,
  toggleCompletion,
  validateHabitName,
} from "../logic/habits";
import {
  evaluateHabitStatus,
  getDefaultSpecies,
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

function createHabit(input: GardenHabitInput): GardenHabit {
  const createdAt = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    ...input,
    createdAt,
    completions: [],
    growthTotal: 0,
    status: "active",
    goalOutcome: input.difficulty === "hard" ? "pending" : null,
    goalOutcomeNote: null,
    completionNotes: {},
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
  };
}

function duplicateNameWarning(name: string): string | undefined {
  return `You already have a habit called “${name}”. This one is added too.`;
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
    };
    const ruleError = validateDifficultyRules(normalizedInput);
    if (ruleError) return { error: ruleError };

    const duplicate = habits.some(
      (habit) =>
        habit.name.toLowerCase() === nameValidation.value.toLowerCase(),
    );
    const newHabit = createHabit(normalizedInput);
    setState((current) => ({
      ...current,
      habits: [...current.habits, newHabit],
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

  function toggleToday(id: string): void {
    const today = getTodayString();
    setState((current) => {
      const habit = current.habits.find((item) => item.id === id);
      if (!habit) return current;

      const completionUpdate = toggleCompletion(habit, today);
      const growthTotal = Math.max(
        current.growthTotals[id] ?? habit.growthTotal,
        completionUpdate.completions.length,
      );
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
    };
    const ruleError = validateDifficultyRules(normalizedInput);
    if (ruleError) return { error: ruleError };

    const duplicate = habits.some(
      (habit) =>
        habit.name.toLowerCase() === nameValidation.value.toLowerCase(),
    );
    const newHabit = createHabit(normalizedInput);
    setState((current) => ({
      ...current,
      habits: [
        ...current.habits.map((item) =>
          item.id === id
            ? {
                ...item,
              status: "withered" as const,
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

  function loadExamples(): void {
    const exampleHabits = EXAMPLE_HABITS.map((name) =>
      createHabit(createEasyInput(name)),
    );
    setState((current) => {
      const existingNames = new Set(
        current.habits.map((habit) => habit.name.toLowerCase()),
      );
      const newHabits = exampleHabits.filter(
        (habit) => !existingNames.has(habit.name.toLowerCase()),
      );
      const growthTotals = { ...current.growthTotals };
      newHabits.forEach((habit) => {
        growthTotals[habit.id] = 0;
      });

      return {
        ...current,
        habits: [...current.habits, ...newHabits],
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
    toggleToday,
    setGoalOutcome,
    replantHabit,
    loadExamples,
  };
}
