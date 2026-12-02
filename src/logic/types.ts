import type { PLANT_SPECIES } from "./constants.js";

export type Habit = {
  id: string;
  name: string;
  createdAt: string;
  completions: string[];
};

export type Difficulty = "easy" | "medium" | "hard";
export type DurationType = "ongoing" | "time_limited";
export type HabitStatus = "active" | "completed" | "withered";
export type GoalOutcome = "pending" | "reached" | "not_reached";
export type PlantHealth = "healthy" | "thirsty" | "wilting" | "withered";
export type HabitKind = "habit" | "savings";
export type ScheduleType = "every-day" | "weekdays" | "weekly-target";

export type ScheduleVersion = {
  effectiveFrom: string;
  type: ScheduleType;
  weekdays?: number[];
  weeklyTarget?: number;
};

export type PauseRange = {
  startDate: string;
  endDate: string | null;
};

export type HabitReminder = {
  enabled: boolean;
  time: string;
  days: number[];
  quietFrom: string | null;
  quietUntil: string | null;
  snoozedUntil: string | null;
};

export type HabitTodayStatus =
  | "due"
  | "done"
  | "not-scheduled"
  | "paused";
export type PlantSpeciesId = (typeof PLANT_SPECIES)[number]["id"];

export type PlantStage = "Seed" | "Sprout" | "Leafy" | "Bloom";
export type GrowthStage =
  | PlantStage
  | "Leafy plant"
  | "Young plant"
  | "Shrub"
  | "Small tree"
  | "Sapling"
  | "Young tree"
  | "Growing tree"
  | "Big tree";

export type GardenHabit = Habit & {
  kind: HabitKind;
  dailyAmount: number;
  slotIndex: number | null;
  archivedAt: string | null;
  growthTotal: number;
  difficulty: Difficulty;
  durationType: DurationType;
  startDate: string;
  endDate: string | null;
  plantSpecies: PlantSpeciesId;
  status: HabitStatus;
  goalText: string | null;
  goalNote: string | null;
  goalOutcome: GoalOutcome | null;
  goalOutcomeNote: string | null;
  completionNotes?: Record<string, string>;
  schedules?: ScheduleVersion[];
  pauses?: PauseRange[];
  category?: string | null;
  color?: string | null;
  reminder?: HabitReminder;
};

export type GardenHabitInput = Pick<
  GardenHabit,
  | "name"
  | "difficulty"
  | "durationType"
  | "startDate"
  | "endDate"
  | "plantSpecies"
  | "goalText"
  | "goalNote"
> & {
  kind?: HabitKind;
  dailyAmount?: number;
  schedules?: ScheduleVersion[];
  pauses?: PauseRange[];
  category?: string | null;
  color?: string | null;
  reminder?: HabitReminder;
};

export type WeeklySummary = {
  days: {
    date: string;
    completionCount: number;
  }[];
  totalCompletions: number;
  habitCount: number;
};
