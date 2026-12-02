import { useCallback, useEffect, useRef, useState } from "react";
import {
  getTodayString,
  isCompletedOn,
  toggleCompletion,
  validateHabitName,
} from "../logic/habits";
import {
  evaluateHabitStatus,
  validateDifficultyRules,
} from "../logic/gardenLogic";
import { GARDEN_RULES } from "../logic/constants";
import type {
  GardenHabit,
  GardenHabitInput,
  GoalOutcome,
} from "../logic/types";
import { accountApi, type AccountHabit } from "../api/accountApi";
import type { HabitActionResult } from "./useHabits";

const EXAMPLE_HABITS = [
  "Drink water",
  "Stretch",
  "Read 10 minutes",
  "Go for a walk",
];

type AccountGardenState = {
  habits: GardenHabit[];
  growthTotals: Record<string, number>;
  isLoading: boolean;
  error: string | null;
};

const emptyGarden: AccountGardenState = {
  habits: [],
  growthTotals: {},
  isLoading: false,
  error: null,
};

function asHabit(habit: AccountHabit): GardenHabit {
  return {
    ...habit,
    goalNote: habit.goalNote ?? null,
    completionNotes: habit.completionNotes ?? {},
  };
}

function buildGarden(habits: AccountHabit[]): Pick<
  AccountGardenState,
  "habits" | "growthTotals"
> {
  return {
    habits: habits.map(asHabit),
    growthTotals: Object.fromEntries(
      habits.map((habit) => [habit.id, habit.growthTotal]),
    ),
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Your garden couldn't be synced. Please try again.";
}

function duplicateWarning(name: string): string {
  return `You already have a habit called “${name}”. This one is added too.`;
}

export function useAccountHabits(userId: string | null) {
  const [state, setState] = useState<AccountGardenState>(emptyGarden);
  const requestGeneration = useRef(0);

  const reload = useCallback(async () => {
    const generation = ++requestGeneration.current;
    if (!userId) {
      setState(emptyGarden);
      return;
    }

    setState((current) => ({ ...current, isLoading: true, error: null }));
    try {
      const response = await accountApi.getHabits();
      if (requestGeneration.current !== generation) return;
      setState({
        ...buildGarden(response.habits),
        isLoading: false,
        error: null,
      });
    } catch (error) {
      if (requestGeneration.current !== generation) return;
      setState((current) => ({
        ...current,
        isLoading: false,
        error: getErrorMessage(error),
      }));
    }
  }, [userId]);

  useEffect(() => {
    void reload();
    return () => {
      requestGeneration.current += 1;
    };
  }, [reload]);

  const addHabit = useCallback(
    async (input: GardenHabitInput): Promise<HabitActionResult> => {
      const nameValidation = validateHabitName(input.name);
      if (nameValidation.error) {
        return { error: nameValidation.error };
      }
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

      const duplicate = state.habits.some(
        (habit) =>
          habit.name.toLowerCase() === nameValidation.value.toLowerCase(),
      );
      const generation = requestGeneration.current;
      try {
        const response = await accountApi.createHabit(normalizedInput);
        if (requestGeneration.current !== generation) return {};
        setState((current) => ({
          ...current,
          habits: [...current.habits, asHabit(response.habit)],
          growthTotals: {
            ...current.growthTotals,
            [response.habit.id]: response.habit.growthTotal,
          },
          error: null,
        }));
        return duplicate
          ? { warning: duplicateWarning(nameValidation.value) }
          : {};
      } catch (error) {
        if (requestGeneration.current !== generation) return {};
        const message = getErrorMessage(error);
        setState((current) => ({ ...current, error: message }));
        return { error: message };
      }
    },
    [state.habits],
  );

  const renameHabit = useCallback(
    async (id: string, name: string): Promise<HabitActionResult> => {
      const validation = validateHabitName(name);
      if (validation.error) return { error: validation.error };

      const duplicate = state.habits.some(
        (habit) =>
          habit.id !== id &&
          habit.name.toLowerCase() === validation.value.toLowerCase(),
      );
      const generation = requestGeneration.current;
      try {
        const response = await accountApi.renameHabit(id, validation.value);
        if (requestGeneration.current !== generation) return {};
        setState((current) => ({
          ...current,
          habits: current.habits.map((habit) =>
            habit.id === id ? asHabit(response.habit) : habit,
          ),
          growthTotals: {
            ...current.growthTotals,
            [id]: response.habit.growthTotal,
          },
          error: null,
        }));
        return duplicate ? { warning: duplicateWarning(validation.value) } : {};
      } catch (error) {
        if (requestGeneration.current !== generation) return {};
        const message = getErrorMessage(error);
        setState((current) => ({ ...current, error: message }));
        return { error: message };
      }
    },
    [state.habits],
  );

  const deleteHabit = useCallback(async (id: string): Promise<void> => {
    const generation = requestGeneration.current;
    try {
      await accountApi.deleteHabit(id);
      if (requestGeneration.current !== generation) return;
      setState((current) => {
        const growthTotals = { ...current.growthTotals };
        delete growthTotals[id];
        return {
          ...current,
          habits: current.habits.filter((habit) => habit.id !== id),
          growthTotals,
          error: null,
        };
      });
    } catch (error) {
      if (requestGeneration.current === generation) {
        setState((current) => ({
          ...current,
          error: getErrorMessage(error),
        }));
      }
    }
  }, []);

  const setArchiveState = useCallback(
    async (id: string, archived: boolean): Promise<HabitActionResult> => {
      try {
        const response = archived
          ? await accountApi.archiveHabit(id)
          : await accountApi.restoreHabit(id);
        setState((current) => ({
          ...current,
          habits: current.habits.map((habit) =>
            habit.id === id ? asHabit(response.habit) : habit,
          ),
          error: null,
        }));
        return {};
      } catch (error) {
        const message = getErrorMessage(error);
        setState((current) => ({ ...current, error: message }));
        return { error: message };
      }
    },
    [],
  );

  const archiveHabit = useCallback(
    (id: string) => setArchiveState(id, true),
    [setArchiveState],
  );

  const restoreHabit = useCallback(
    (id: string) => setArchiveState(id, false),
    [setArchiveState],
  );

  const pauseHabit = useCallback(
    (id: string, endDate: string | null = null): HabitActionResult => {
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
    },
    [],
  );

  const resumeHabit = useCallback(
    (id: string): HabitActionResult => {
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
    },
    [],
  );

  const toggleToday = useCallback(
    async (id: string): Promise<void> => {
      const habit = state.habits.find((item) => item.id === id);
      if (!habit) return;
      const today = getTodayString();
      const completing = !isCompletedOn(habit, today);
      const generation = requestGeneration.current;

      setState((current) => {
        const currentHabit = current.habits.find((item) => item.id === id);
        if (!currentHabit) return current;
        const completionUpdate = toggleCompletion(currentHabit, today);
        const growthTotal = completionUpdate.completions.length;
        const updatedHabit: GardenHabit = {
          ...currentHabit,
          completions: completionUpdate.completions,
          growthTotal,
        };
        return {
          ...current,
          habits: current.habits.map((item) =>
            item.id === id ? updatedHabit : item,
          ),
          growthTotals: {
            ...current.growthTotals,
            [id]: growthTotal,
          },
          error: null,
        };
      });

      try {
        await accountApi.setCompletion(id, today, completing);
      } catch (error) {
        if (requestGeneration.current === generation) {
          const message = getErrorMessage(error);
          await reload();
          setState((current) => ({ ...current, error: message }));
          throw error;
        }
      }
    },
    [reload, state.habits],
  );

  const toggleCompletionDate = useCallback(
    async (id: string, date: string): Promise<void> => {
      const today = getTodayString();
      if (date > today) return;
      const [year, month, day] = today.split("-").map(Number);
      const cutoff = new Date(year, month - 1, day - (GARDEN_RULES.calendar.dayIncrement * 6));
      const cutoffDate =
        `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, "0")}-${String(cutoff.getDate()).padStart(2, "0")}`;
      if (date < cutoffDate) return;
      const habit = state.habits.find((item) => item.id === id);
      if (!habit) return;
      const completing = !isCompletedOn(habit, date);
      setState((current) => ({
        ...current,
        habits: current.habits.map((item) => {
          if (item.id !== id) return item;
          const completionUpdate = toggleCompletion(item, date);
          return {
            ...item,
            completions: completionUpdate.completions,
            growthTotal: completionUpdate.completions.length,
          };
        }),
      }));
      await accountApi.setCompletion(id, date, completing);
    },
    [state.habits],
  );

  const setGoalOutcome = useCallback(
    async (
      id: string,
      outcome: Exclude<GoalOutcome, "pending">,
      note: string,
    ): Promise<HabitActionResult> => {
      const habit = state.habits.find((item) => item.id === id);
      if (!habit) return { error: "This plant is no longer in your garden." };
      if (!evaluateHabitStatus(habit, getTodayString()).needsReflection) {
        return { error: "Your reflection will be ready after the goal deadline." };
      }

      const trimmedNote = note.trim();
      if (
        trimmedNote.length > GARDEN_RULES.text.maximumJournalNoteLength
      ) {
        return {
          error: `Keep notes to ${GARDEN_RULES.text.maximumJournalNoteLength} characters or fewer.`,
        };
      }
      const generation = requestGeneration.current;
      try {
        const response = await accountApi.setGoalOutcome(
          id,
          outcome,
          trimmedNote,
        );
        if (requestGeneration.current !== generation) return {};
        setState((current) => ({
          ...current,
          habits: current.habits.map((item) =>
            item.id === id ? asHabit(response.habit) : item,
          ),
          error: null,
        }));
        return {};
      } catch (error) {
        if (requestGeneration.current !== generation) return {};
        const message = getErrorMessage(error);
        setState((current) => ({ ...current, error: message }));
        return { error: message };
      }
    },
    [state.habits],
  );

  const replantHabit = useCallback(
    async (
      id: string,
      input: GardenHabitInput,
    ): Promise<HabitActionResult> => {
      const oldHabit = state.habits.find((item) => item.id === id);
      if (!oldHabit) {
        return { error: "This plant is no longer in your garden." };
      }
      if (evaluateHabitStatus(oldHabit, getTodayString()).status !== "withered") {
        return { error: "Replanting is available when a plant has withered." };
      }
      const nameValidation = validateHabitName(input.name);
      if (nameValidation.error) {
        return { error: nameValidation.error };
      }
      const normalizedInput = {
        ...input,
        name: nameValidation.value,
        goalText: input.goalText?.trim() || null,
        goalNote: input.goalNote?.trim() || null,
      };
      const ruleError = validateDifficultyRules(normalizedInput);
      if (ruleError) return { error: ruleError };

      const duplicate = state.habits.some(
        (habit) =>
          habit.name.toLowerCase() === nameValidation.value.toLowerCase(),
      );
      const generation = requestGeneration.current;
      try {
        const response = await accountApi.replantHabit(id, normalizedInput);
        if (requestGeneration.current !== generation) return {};
        setState((current) => ({
          ...current,
          habits: [...current.habits, asHabit(response.habit)],
          growthTotals: {
            ...current.growthTotals,
            [response.habit.id]: response.habit.growthTotal,
          },
          error: null,
        }));
        return duplicate
          ? { warning: duplicateWarning(nameValidation.value) }
          : {};
      } catch (error) {
        if (requestGeneration.current !== generation) return {};
        const message = getErrorMessage(error);
        setState((current) => ({ ...current, error: message }));
        return { error: message };
      }
    },
    [state.habits],
  );

  const loadExamples = useCallback(async (): Promise<void> => {
    const generation = requestGeneration.current;
    const existingNames = new Set(
      state.habits.map((habit) => habit.name.toLowerCase()),
    );
    try {
      for (const name of EXAMPLE_HABITS) {
        if (existingNames.has(name.toLowerCase())) continue;
        const response = await accountApi.createHabit(name);
        if (requestGeneration.current !== generation) return;
        setState((current) => ({
          ...current,
          habits: [...current.habits, asHabit(response.habit)],
          growthTotals: {
            ...current.growthTotals,
            [response.habit.id]: response.habit.growthTotal,
          },
          error: null,
        }));
      }
    } catch (error) {
      if (requestGeneration.current === generation) {
        const message = getErrorMessage(error);
        await reload();
        setState((current) => ({ ...current, error: message }));
      }
    }
  }, [reload, state.habits]);

  const clear = useCallback(() => {
    requestGeneration.current += 1;
    setState(emptyGarden);
  }, []);

  return {
    habits: state.habits,
    growthTotals: state.growthTotals,
    isLoading: state.isLoading,
    error: state.error,
    addHabit,
    renameHabit,
    deleteHabit,
    pauseHabit,
    resumeHabit,
    archiveHabit,
    restoreHabit,
    toggleToday,
    toggleCompletionDate,
    setGoalOutcome,
    replantHabit,
    loadExamples,
    reload,
    clear,
  };
}
