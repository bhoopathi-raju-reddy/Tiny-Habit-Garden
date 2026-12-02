import type { GardenHabit } from "../logic/types.js";
import { compareLocalDates, getDateRange, shiftLocalDate } from "./date.js";
import { isPausedOn, isScheduledOn } from "./schedule.js";

export type ProgressDayStatus =
  | "completed"
  | "missed"
  | "not-scheduled"
  | "paused"
  | "future";

export type ProgressDay = {
  date: string;
  status: ProgressDayStatus;
  label: string;
};

export type CompletionRate = {
  scheduled: number;
  completed: number;
  percent: number | null;
  extraDays: number;
};

export function classifyProgressDay(
  habit: GardenHabit,
  date: string,
  today: string,
): ProgressDayStatus {
  if (compareLocalDates(date, today) > 0) return "future";
  if (isPausedOn(habit, date)) return "paused";
  if (habit.completions.includes(date)) return "completed";
  if (!isScheduledOn(habit, date)) return "not-scheduled";
  return "missed";
}

export function getProgressDayLabel(
  habit: GardenHabit,
  date: string,
  today: string,
): string {
  const status = classifyProgressDay(habit, date, today);
  const dayName = new Intl.DateTimeFormat("en", { weekday: "long" }).format(
    new Date(`${date}T12:00:00`),
  );
  const dayNumber = Number(date.slice(-2));
  const text =
    status === "completed"
      ? "done"
      : status === "missed"
        ? "missed"
        : status === "paused"
          ? "paused"
          : status === "future"
            ? "future"
            : "not scheduled";
  return `${dayName} ${dayNumber}: ${text}`;
}

export function getCompletionRate(
  habit: GardenHabit,
  today: string,
  period: "7" | "30" | "90" | "all",
): CompletionRate {
  const start =
    period === "all"
      ? habit.startDate
      : shiftLocalDate(today, -(Number(period) - 1));
  const effectiveStart =
    compareLocalDates(start, habit.startDate) < 0 ? habit.startDate : start;
  const dates = getDateRange(effectiveStart, today);
  let scheduled = 0;
  let completed = 0;
  let extraDays = 0;
  for (const date of dates) {
    if (isPausedOn(habit, date)) continue;
    if (habit.completions.includes(date)) {
      if (isScheduledOn(habit, date)) completed += 1;
      else extraDays += 1;
    }
    if (isScheduledOn(habit, date)) scheduled += 1;
  }
  return {
    scheduled,
    completed,
    percent: scheduled === 0 ? null : Math.round(completed / scheduled * 100),
    extraDays,
  };
}

export function getMonthProgressDays(
  habit: GardenHabit,
  month: string,
  today: string,
): ProgressDay[] {
  const [year, monthNumber] = month.split("-").map(Number);
  const start = `${month}-01`;
  const nextMonth =
    monthNumber === 12
      ? `${year + 1}-01-01`
      : `${year}-${String(monthNumber + 1).padStart(2, "0")}-01`;
  const end = shiftLocalDate(nextMonth, -1);
  return getDateRange(start, end).map((date) => ({
    date,
    status: classifyProgressDay(habit, date, today),
    label: getProgressDayLabel(habit, date, today),
  }));
}
