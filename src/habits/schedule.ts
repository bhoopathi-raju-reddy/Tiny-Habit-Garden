import { HABIT_SCHEDULE_CONFIG } from "../logic/constants.js";
import type {
  GardenHabit,
  HabitTodayStatus,
  ScheduleVersion,
  ScheduleType,
} from "../logic/types.js";
import {
  compareLocalDates,
  getDateRange,
  getWeekday,
  shiftLocalDate,
} from "./date.js";

export function migrateScheduleVersions(habit: Pick<GardenHabit, "startDate" | "schedules">): ScheduleVersion[] {
  if (habit.schedules?.length) return [...habit.schedules].sort((left, right) =>
    compareLocalDates(left.effectiveFrom, right.effectiveFrom),
  );
  return [{
    effectiveFrom: habit.startDate,
    type: "every-day",
  }];
}

export function getScheduleAt(habit: Pick<GardenHabit, "startDate" | "schedules">, date: string): ScheduleVersion {
  const versions = migrateScheduleVersions(habit);
  let current = versions[0];
  for (const version of versions) {
    if (compareLocalDates(version.effectiveFrom, date) <= 0) current = version;
  }
  return current;
}

export function isPausedOn(habit: Pick<GardenHabit, "pauses">, date: string): boolean {
  return (habit.pauses ?? []).some((pause) =>
    compareLocalDates(date, pause.startDate) >= 0 &&
    (pause.endDate === null || compareLocalDates(date, pause.endDate) <= 0),
  );
}

export function isScheduledOn(habit: GardenHabit, date: string): boolean {
  if (compareLocalDates(date, habit.startDate) < 0) return false;
  if (habit.endDate && compareLocalDates(date, habit.endDate) > 0) return false;
  if (isPausedOn(habit, date)) return false;
  const schedule = getScheduleAt(habit, date);
  if (schedule.type === "every-day") return true;
  if (schedule.type === "weekdays") {
    return (schedule.weekdays ?? []).includes(getWeekday(date));
  }
  return true;
}

export function isDueToday(habit: GardenHabit, date: string): boolean {
  if (isPausedOn(habit, date)) return false;
  if (!isScheduledOn(habit, date)) return false;
  return !habit.completions.includes(date);
}

export function getHabitTodayStatus(habit: GardenHabit, date: string): HabitTodayStatus {
  if (isPausedOn(habit, date)) return "paused";
  if (habit.completions.includes(date)) return "done";
  if (!isScheduledOn(habit, date)) return "not-scheduled";
  return "due";
}

export function getScheduledDates(
  habit: GardenHabit,
  startDate: string,
  endDate: string,
): string[] {
  return getDateRange(startDate, endDate).filter((date) =>
    isScheduledOn(habit, date),
  );
}

export function getWeekStart(date: string, weekStartsOn: "monday" | "sunday"): string {
  const weekday = getWeekday(date);
  const startOffset = weekStartsOn === "sunday"
    ? weekday
    : (weekday + 6) % 7;
  return shiftLocalDate(date, -startOffset);
}

export function getWeeklyProgress(
  habit: GardenHabit,
  date: string,
  weekStartsOn: "monday" | "sunday" = HABIT_SCHEDULE_CONFIG.weekStartsOn,
): { completed: number; target: number; scheduledCompleted: number; totalScheduled: number } {
  const schedule = getScheduleAt(habit, date);
  const target = schedule.type === "weekly-target"
    ? schedule.weeklyTarget ?? HABIT_SCHEDULE_CONFIG.weeklyTargetMinimum
    : 0;
  const start = getWeekStart(date, weekStartsOn);
  const end = shiftLocalDate(start, 6);
  const dates = getDateRange(start, end);
  const scheduled = dates.filter((day) => isScheduledOn(habit, day));
  const scheduledCompleted = scheduled.filter((day) =>
    habit.completions.includes(day),
  ).length;
  const completed = dates.filter((day) =>
    habit.completions.includes(day),
  ).length;
  return {
    completed,
    target,
    scheduledCompleted,
    totalScheduled: scheduled.length,
  };
}

export function calculateScheduleStreak(
  habit: GardenHabit,
  today: string,
  graceDays = 1,
): number {
  if (habit.completions.length === 0) return 0;
  const schedule = getScheduleAt(habit, today);
  if (schedule.type === "weekly-target") {
    const weekStartsOn = HABIT_SCHEDULE_CONFIG.weekStartsOn;
    const startWeek = getWeekStart(habit.startDate, weekStartsOn);
    let week = getWeekStart(today, weekStartsOn);
    let streak = 0;
    while (compareLocalDates(week, startWeek) >= 0) {
      const progress = getWeeklyProgress(habit, week, weekStartsOn);
      if (progress.completed >= progress.target) streak += 1;
      else break;
      week = shiftLocalDate(week, -7);
    }
    return streak;
  }

  let date = today;
  let completedDays = 0;
  let missedDays = 0;
  const oldest = [...habit.completions].sort()[0];
  if (!oldest) return 0;
  while (compareLocalDates(date, oldest) >= 0) {
    if (isPausedOn(habit, date)) {
      date = shiftLocalDate(date, -1);
      continue;
    }
    if (!isScheduledOn(habit, date)) {
      date = shiftLocalDate(date, -1);
      continue;
    }
    if (habit.completions.includes(date)) {
      completedDays += 1;
      missedDays = 0;
    } else {
      missedDays += 1;
      if (missedDays > graceDays) break;
    }
    date = shiftLocalDate(date, -1);
  }
  return completedDays;
}

export function validateScheduleType(type: string): type is ScheduleType {
  return type === "every-day" ||
    type === "weekdays" ||
    type === "weekly-target";
}
