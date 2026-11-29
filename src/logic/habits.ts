import {
  GARDEN_RULES,
  GRACE_DAYS,
  MAX_HABIT_NAME_LENGTH,
  PLANT_STAGE_THRESHOLDS,
  WEEKLY_HISTORY_DAYS,
} from "./constants.js";
import type { Habit, PlantStage, WeeklySummary } from "./types.js";

export function getTodayString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isCompletedOn(habit: Habit, date: string): boolean {
  return habit.completions.includes(date);
}

export function toggleCompletion(habit: Habit, date: string): Habit {
  const nextCompletions = isCompletedOn(habit, date)
    ? habit.completions.filter((completion) => completion !== date)
    : [...habit.completions, date];

  return {
    ...habit,
    completions: [...new Set(nextCompletions)].sort(),
  };
}

export function calculateStreak(habit: Habit, today: string): number {
  if (habit.completions.length === 0) return 0;

  const completedDates = new Set(habit.completions);
  const oldestCompletion = [...completedDates].sort()[0];
  let date = today;
  let completedDays = 0;
  let missedDays = 0;

  while (date >= oldestCompletion) {
    if (completedDates.has(date)) {
      completedDays += 1;
      missedDays = 0;
    } else {
      missedDays += 1;
      if (missedDays > GRACE_DAYS) break;
    }

    date = shiftLocalDate(date, -1);
  }

  return completedDays;
}

export function getPlantStage(totalCompletions: number): PlantStage {
  if (totalCompletions >= PLANT_STAGE_THRESHOLDS.bloom) return "Bloom";
  if (totalCompletions >= PLANT_STAGE_THRESHOLDS.leafy) return "Leafy";
  if (totalCompletions >= PLANT_STAGE_THRESHOLDS.sprout) return "Sprout";
  if (totalCompletions >= PLANT_STAGE_THRESHOLDS.seed) return "Seed";
  return "Seed";
}

export function isPlantResting(habit: Habit, today: string): boolean {
  if (habit.completions.length === 0 || isCompletedOn(habit, today)) {
    return false;
  }

  const latestCompletion = [...habit.completions].sort().at(-1);
  if (!latestCompletion) return false;

  const [year, month, day] = latestCompletion.split("-").map(Number);
  const [todayYear, todayMonth, todayDay] = today.split("-").map(Number);
  const lastDay = Date.UTC(year, month - 1, day);
  const currentDay = Date.UTC(todayYear, todayMonth - 1, todayDay);
  return (
    (currentDay - lastDay) / GARDEN_RULES.calendar.millisecondsPerDay >=
    GRACE_DAYS + 1
  );
}

export function getWeeklySummary(
  habits: Habit[],
  today: string,
): WeeklySummary {
  const days = Array.from({ length: WEEKLY_HISTORY_DAYS }, (_, index) => {
    const date = shiftLocalDate(
      today,
      index - (WEEKLY_HISTORY_DAYS - 1),
    );
    const completionCount = habits.filter((habit) =>
      isCompletedOn(habit, date),
    ).length;

    return { date, completionCount };
  });

  return {
    days,
    totalCompletions: days.reduce(
      (total, day) => total + day.completionCount,
      0,
    ),
    habitCount: habits.length,
  };
}

export function validateHabitName(
  name: string,
): { value: string; error: string | null } {
  const value = name.trim();

  if (value.length === 0) {
    return { value, error: "Add a small habit name to your garden." };
  }

  if (value.length > MAX_HABIT_NAME_LENGTH) {
    return {
      value,
      error: `Keep habit names to ${MAX_HABIT_NAME_LENGTH} characters or fewer.`,
    };
  }

  return { value, error: null };
}

function shiftLocalDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const shifted = new Date(year, month - 1, day + days);
  return getTodayString(shifted);
}
