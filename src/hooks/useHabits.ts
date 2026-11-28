import { useEffect, useState } from "react";
import {
  getTodayString,
  toggleCompletion,
  validateHabitName,
} from "../logic/habits";
import type { Habit } from "../logic/types";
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
  habits: Habit[];
  growthTotals: Record<string, number>;
  storageIssue: StorageIssue | null;
};

function createHabit(name: string): Habit {
  return {
    id: crypto.randomUUID(),
    name,
    createdAt: new Date().toISOString(),
    completions: [],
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

  function addHabit(name: string): HabitActionResult {
    const validation = validateHabitName(name);
    if (validation.error) return { error: validation.error };

    const duplicate = habits.some(
      (habit) => habit.name.toLowerCase() === validation.value.toLowerCase(),
    );
    const newHabit = createHabit(validation.value);
    setState((current) => ({
      ...current,
      habits: [...current.habits, newHabit],
      growthTotals: { ...current.growthTotals, [newHabit.id]: 0 },
    }));

    return duplicate
      ? { warning: duplicateNameWarning(validation.value) }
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

      const updatedHabit = toggleCompletion(habit, today);
      const growthTotals = {
        ...current.growthTotals,
        [id]: Math.max(
          current.growthTotals[id] ?? habit.completions.length,
          updatedHabit.completions.length,
        ),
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

  function loadExamples(): void {
    const exampleHabits = EXAMPLE_HABITS.map(createHabit);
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
    loadExamples,
  };
}
