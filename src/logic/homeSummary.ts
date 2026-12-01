import { getWeeklySummary } from "./habits";
import type { GardenHabit } from "./types";

export function getHomeGardenSummary(
  habits: GardenHabit[],
  today: string,
): string {
  if (habits.length === 0) {
    return "A new garden is ready for its first check-in.";
  }

  const plantCount = habits.length;
  const plantLabel = `${plantCount} ${
    plantCount === 1 ? "plant" : "plants"
  } ${plantCount === 1 ? "is" : "are"} in your garden`;
  const completionCount = getWeeklySummary(habits, today).totalCompletions;
  const recentActivity =
    completionCount === 0
      ? "no check-ins this week yet"
      : `${completionCount} ${
          completionCount === 1 ? "check-in" : "check-ins"
        } this week`;

  return `${plantLabel} · ${recentActivity}.`;
}
