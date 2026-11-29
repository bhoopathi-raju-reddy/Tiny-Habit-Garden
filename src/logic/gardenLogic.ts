import {
  GARDEN_RULES,
  PLANT_SPECIES,
} from "./constants.js";
import { getTodayString, validateHabitName } from "./habits.js";
import type {
  Difficulty,
  DurationType,
  GardenHabit,
  GoalOutcome,
  GrowthStage,
  HabitStatus,
  PlantHealth,
  PlantSpeciesId,
} from "./types.js";

export type TimeOfDaySlot = "morning" | "afternoon" | "evening" | "night";

export type DifficultyRuleInput = {
  name: string;
  difficulty: string;
  durationType: string;
  startDate: string;
  endDate: string | null;
  plantSpecies: string;
  goalText: string | null;
};

export type HabitProgress = {
  completedDays: number;
  totalDays: number | null;
  progressPercent: number | null;
  daysLeft: number | null;
};

export type HabitLifecycle = {
  status: HabitStatus;
  goalOutcome: GoalOutcome | null;
  health: PlantHealth;
  needsReflection: boolean;
  deadlinePassed: boolean;
};

function parseLocalDate(value: string): [number, number, number] | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (
    year < GARDEN_RULES.calendar.minimumYear ||
    year > GARDEN_RULES.calendar.maximumYear
  ) {
    return null;
  }
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return [year, month, day];
}

export function isValidLocalDate(value: string): boolean {
  return parseLocalDate(value) !== null;
}

function dateNumber(value: string): number | null {
  const parts = parseLocalDate(value);
  if (!parts) return null;
  const [year, month, day] = parts;
  return (
    Date.UTC(year, month - 1, day) / GARDEN_RULES.calendar.millisecondsPerDay
  );
}

export function getInclusiveDayCount(
  startDate: string,
  endDate: string,
): number | null {
  const start = dateNumber(startDate);
  const end = dateNumber(endDate);
  if (start === null || end === null || end < start) return null;
  return end - start + GARDEN_RULES.calendar.inclusiveEndDateOffset;
}

function shiftLocalDate(value: string, days: number): string {
  const parts = parseLocalDate(value);
  if (!parts) return value;
  const [year, month, day] = parts;
  const shifted = new Date(year, month - 1, day + days);
  return getTodayString(shifted);
}

function compareLocalDates(left: string, right: string): number {
  const leftNumber = dateNumber(left);
  const rightNumber = dateNumber(right);
  if (leftNumber === null || rightNumber === null) return 0;
  return leftNumber - rightNumber;
}

export function getCalendarDayDifference(
  fromDate: string,
  toDate: string,
): number | null {
  return isValidLocalDate(fromDate) && isValidLocalDate(toDate)
    ? compareLocalDates(toDate, fromDate)
    : null;
}

export function addLocalDays(date: string, days: number): string | null {
  return isValidLocalDate(date) ? shiftLocalDate(date, days) : null;
}

function getCompletionDates(
  habit: GardenHabit,
  throughDate: string,
): Set<string> {
  return new Set(
    habit.completions.filter(
      (date) =>
        isValidLocalDate(date) &&
        date >= habit.startDate &&
        date <= throughDate,
    ),
  );
}

function getHealthLevelForMissedDays(
  difficulty: Difficulty,
  missedDays: number,
): number {
  const thresholds = GARDEN_RULES.health.missedDayThresholds[difficulty];
  if (missedDays >= thresholds.withered) {
    return GARDEN_RULES.health.levels.withered;
  }
  if (missedDays >= thresholds.wilting) {
    return GARDEN_RULES.health.levels.wilting;
  }
  if (missedDays >= thresholds.thirsty) {
    return GARDEN_RULES.health.levels.thirsty;
  }
  return GARDEN_RULES.health.levels.healthy;
}

function getHealthName(level: number): PlantHealth {
  if (level >= GARDEN_RULES.health.levels.withered) return "withered";
  if (level >= GARDEN_RULES.health.levels.wilting) return "wilting";
  if (level >= GARDEN_RULES.health.levels.thirsty) return "thirsty";
  return "healthy";
}

export function getHealthState(
  habit: GardenHabit,
  today: string,
): PlantHealth {
  if (habit.status === "withered") return "withered";

  const throughDate =
    habit.status === "completed" && habit.endDate
      ? habit.endDate
      : today;
  if (
    !isValidLocalDate(habit.startDate) ||
    !isValidLocalDate(throughDate) ||
    compareLocalDates(throughDate, habit.startDate) < 0
  ) {
    return "healthy";
  }

  const completedDates = getCompletionDates(habit, throughDate);
  let healthLevel: number = GARDEN_RULES.health.levels.healthy;
  let missedDays = 0;
  let date = habit.startDate;

  while (date <= throughDate) {
    if (completedDates.has(date)) {
      missedDays = 0;
      healthLevel = Math.max(
        GARDEN_RULES.health.levels.healthy,
        healthLevel - GARDEN_RULES.health.oneStepRecovery,
      );
    } else if (date !== today) {
      missedDays += GARDEN_RULES.calendar.dayIncrement;
      healthLevel = Math.max(
        healthLevel,
        getHealthLevelForMissedDays(habit.difficulty, missedDays),
      );
      if (healthLevel >= GARDEN_RULES.health.levels.withered) break;
    }

    date = shiftLocalDate(date, GARDEN_RULES.calendar.dayIncrement);
  }

  return getHealthName(healthLevel);
}

function getGoalWindow(habit: GardenHabit): {
  startDate: string;
  endDate: string;
} | null {
  if (habit.durationType !== "time_limited" || !habit.endDate) return null;
  return { startDate: habit.startDate, endDate: habit.endDate };
}

function countCompletionsInWindow(
  habit: GardenHabit,
  startDate: string,
  endDate: string,
  today: string,
): number {
  const lastIncludedDate =
    compareLocalDates(today, endDate) < 0 ? today : endDate;
  if (compareLocalDates(lastIncludedDate, startDate) < 0) return 0;
  return new Set(
    habit.completions.filter(
      (date) =>
        isValidLocalDate(date) &&
        date >= startDate &&
        date <= lastIncludedDate,
    ),
  ).size;
}

export function getProgress(
  habit: GardenHabit,
  today: string,
): HabitProgress {
  const goalWindow = getGoalWindow(habit);
  if (!goalWindow) {
    return {
      completedDays: new Set(
        habit.completions.filter(
          (date) => isValidLocalDate(date) && date <= today,
        ),
      ).size,
      totalDays: null,
      progressPercent: null,
      daysLeft: null,
    };
  }

  const totalDays = getInclusiveDayCount(
    goalWindow.startDate,
    goalWindow.endDate,
  );
  if (totalDays === null) {
    return {
      completedDays: 0,
      totalDays: null,
      progressPercent: 0,
      daysLeft: 0,
    };
  }

  const completedDays = countCompletionsInWindow(
    habit,
    goalWindow.startDate,
    goalWindow.endDate,
    today,
  );
  const daysLeft =
    compareLocalDates(today, goalWindow.endDate) > 0
      ? 0
      : Math.max(
          0,
          compareLocalDates(goalWindow.endDate, today) +
            GARDEN_RULES.calendar.inclusiveEndDateOffset,
        );

  return {
    completedDays,
    totalDays,
    progressPercent: Math.min(
      GARDEN_RULES.calendar.percentageScale,
      (completedDays / totalDays) * GARDEN_RULES.calendar.percentageScale,
    ),
    daysLeft,
  };
}

function getHistoricCompletionTotal(habit: GardenHabit): number {
  return Math.max(
    habit.completions.length,
    Number.isInteger(habit.growthTotal) ? habit.growthTotal : 0,
  );
}

function getTimedProgressForGrowth(
  habit: GardenHabit,
  today: string,
  totalDays: number,
): number {
  const progress = getProgress(habit, today);
  const historicCompletions = Math.max(
    progress.completedDays,
    getHistoricCompletionTotal(habit),
  );
  return Math.min(
    GARDEN_RULES.calendar.percentageScale,
    (historicCompletions / totalDays) * GARDEN_RULES.calendar.percentageScale,
  );
}

function getTimedStage(
  difficulty: Difficulty,
  progressPercent: number,
): GrowthStage {
  if (progressPercent <= 0) return "Seed";

  const stages = GARDEN_RULES.growth.timedProgressStages[difficulty];
  let stage: GrowthStage = "Seed";
  for (const entry of stages) {
    const thresholdReached = entry.exclusive
      ? progressPercent > entry.thresholdPercent
      : progressPercent >= entry.thresholdPercent;
    if (thresholdReached) stage = entry.stage as GrowthStage;
  }
  return stage;
}

function getOngoingStage(
  difficulty: Exclude<Difficulty, "hard">,
  completions: number,
): GrowthStage {
  const stages = GARDEN_RULES.growth.ongoingCompletionStages[difficulty];
  let stage: GrowthStage = "Seed";
  for (const entry of stages) {
    if (completions < entry.completions) break;
    stage = entry.stage as GrowthStage;
  }
  return stage;
}

export function getGrowthStage(
  habit: GardenHabit,
  today: string,
): GrowthStage {
  if (habit.difficulty === "hard" && habit.goalOutcome === "reached") {
    return "Big tree";
  }

  if (habit.durationType === "ongoing") {
    if (habit.difficulty === "hard") return "Seed";
    return getOngoingStage(
      habit.difficulty,
      getHistoricCompletionTotal(habit),
    );
  }

  const totalDays =
    habit.endDate === null
      ? null
      : getInclusiveDayCount(habit.startDate, habit.endDate);
  if (totalDays === null) return "Seed";
  return getTimedStage(
    habit.difficulty,
    getTimedProgressForGrowth(habit, today, totalDays),
  );
}

export function evaluateHabitStatus(
  habit: GardenHabit,
  today: string,
): HabitLifecycle {
  const health = getHealthState(habit, today);
  const deadlinePassed =
    habit.durationType === "time_limited" &&
    habit.endDate !== null &&
    compareLocalDates(today, habit.endDate) > 0;

  if (habit.status === "withered") {
    return {
      status: "withered",
      goalOutcome:
        habit.difficulty === "hard" ? "not_reached" : habit.goalOutcome,
      health: "withered",
      needsReflection: false,
      deadlinePassed,
    };
  }

  if (habit.status === "completed") {
    return {
      status: "completed",
      goalOutcome: habit.goalOutcome,
      health,
      needsReflection: false,
      deadlinePassed,
    };
  }

  if (health === "withered") {
    return {
      status: "withered",
      goalOutcome:
        habit.difficulty === "hard" ? "not_reached" : habit.goalOutcome,
      health,
      needsReflection: false,
      deadlinePassed,
    };
  }

  if (!deadlinePassed) {
    return {
      status: "active",
      goalOutcome: habit.goalOutcome,
      health,
      needsReflection: false,
      deadlinePassed,
    };
  }

  if (habit.difficulty !== "hard") {
    return {
      status: "completed",
      goalOutcome: habit.goalOutcome,
      health,
      needsReflection: false,
      deadlinePassed,
    };
  }

  if (habit.goalOutcome === "reached") {
    return {
      status: "completed",
      goalOutcome: "reached",
      health,
      needsReflection: false,
      deadlinePassed,
    };
  }
  if (habit.goalOutcome === "not_reached") {
    return {
      status: "withered",
      goalOutcome: "not_reached",
      health: "withered",
      needsReflection: false,
      deadlinePassed,
    };
  }

  return {
    status: "active",
    goalOutcome: "pending",
    health,
    needsReflection: true,
    deadlinePassed,
  };
}

export function validateDifficultyRules(
  input: DifficultyRuleInput,
): string | null {
  const nameValidation = validateHabitName(input.name);
  if (nameValidation.error) return nameValidation.error;
  if (
    input.difficulty !== "easy" &&
    input.difficulty !== "medium" &&
    input.difficulty !== "hard"
  ) {
    return "Choose an easy, medium, or hard habit.";
  }
  if (
    input.durationType !== "ongoing" &&
    input.durationType !== "time_limited"
  ) {
    return "Choose an ongoing habit or a time-limited goal.";
  }

  const difficulty = input.difficulty as Difficulty;
  const durationType = input.durationType as DurationType;
  const species = PLANT_SPECIES.find(
    (item) => item.id === input.plantSpecies,
  );
  if (!species || species.difficulty !== difficulty) {
    return "Choose a plant that belongs to this difficulty.";
  }
  if (!isValidLocalDate(input.startDate)) {
    return "Choose a valid local start date.";
  }

  if (difficulty === "hard" && durationType !== "time_limited") {
    return "Hard goals need a deadline so your tree has time to grow.";
  }
  if (durationType === "ongoing") {
    if (input.endDate !== null) {
      return "Ongoing habits do not have an end date.";
    }
    if (input.goalText?.trim()) {
      return "Only hard goals need a written goal.";
    }
    return null;
  }

  if (!input.endDate || !isValidLocalDate(input.endDate)) {
    return "Choose a valid end date for this goal.";
  }
  const totalDays = getInclusiveDayCount(input.startDate, input.endDate);
  if (totalDays === null) {
    return "The end date must be on or after the start date.";
  }
  if (
    difficulty === "medium" &&
    totalDays < GARDEN_RULES.duration.minimumTimedDays.medium
  ) {
    return `Medium goals need at least ${GARDEN_RULES.duration.minimumTimedDays.medium} days to grow steadily.`;
  }
  if (
    difficulty === "hard" &&
    totalDays < GARDEN_RULES.duration.minimumTimedDays.hard
  ) {
    return `Hard goals work best at ${GARDEN_RULES.duration.minimumTimedDays.hard} days or more, so your tree has time to grow.`;
  }

  if (difficulty === "hard") {
    const goal = input.goalText?.trim() ?? "";
    if (!goal) return "Add a short written goal for this hard habit.";
    if (goal.length > GARDEN_RULES.text.maximumGoalTextLength) {
      return `Keep your goal to ${GARDEN_RULES.text.maximumGoalTextLength} characters or fewer.`;
    }
  } else if (input.goalText?.trim()) {
    return "Only hard goals need a written goal.";
  }

  return null;
}

export function getTimeOfDaySlot(date: Date = new Date()): TimeOfDaySlot {
  const minuteOfDay =
    date.getHours() * GARDEN_RULES.calendar.minutesPerHour +
    date.getMinutes();
  const matchingSlot = GARDEN_RULES.timeOfDay.slots.find((slot) => {
    if (slot.startMinute < slot.endMinute) {
      return (
        minuteOfDay >= slot.startMinute && minuteOfDay < slot.endMinute
      );
    }
    return minuteOfDay >= slot.startMinute || minuteOfDay < slot.endMinute;
  });
  return (matchingSlot?.name ?? "night") as TimeOfDaySlot;
}

export function isFlourishedAtDeadline(
  habit: GardenHabit,
  today: string,
): boolean {
  if (
    !GARDEN_RULES.growth.flourishBadge.enabled ||
    habit.difficulty === "hard" ||
    habit.durationType !== "time_limited" ||
    habit.status !== "completed"
  ) {
    return false;
  }
  const progress = getProgress(habit, today).progressPercent;
  return (
    progress !== null &&
    progress >= GARDEN_RULES.growth.flourishBadge.completionPercent
  );
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function getNextMilestone(
  habit: GardenHabit,
  today: string,
): string {
  const lifecycle = evaluateHabitStatus(habit, today);
  if (lifecycle.status === "withered") {
    return "This plant is resting for now. Its story stays here, and you can replant whenever you feel ready.";
  }
  if (lifecycle.needsReflection) {
    return "Your goal is ready for a reflection.";
  }
  if (lifecycle.status === "completed") {
    return `This habit is complete. Your plant reached ${getGrowthStage(habit, today)}.`;
  }
  if (lifecycle.health === "thirsty") {
    return "One check-in will help your plant feel healthy again.";
  }
  if (lifecycle.health === "wilting") {
    return "One check-in will help your plant recover to thirsty.";
  }

  const stage = getGrowthStage(habit, today);
  if (habit.durationType === "time_limited") {
    const progress = getProgress(habit, today);
    if (progress.daysLeft !== null) {
      return `${progress.daysLeft} ${
        progress.daysLeft === GARDEN_RULES.growth.minimumNextCompletions
          ? "day"
          : "days"
      } left, and your plant is at the ${stage.toLowerCase()} stage.`;
    }
  }

  if (habit.durationType === "ongoing" && habit.difficulty !== "hard") {
    const entries =
      GARDEN_RULES.growth.ongoingCompletionStages[habit.difficulty];
    const currentTotal = getHistoricCompletionTotal(habit);
    const next = entries.find((entry) => entry.completions > currentTotal);
    if (next) {
      const remaining = next.completions - currentTotal;
      return `${remaining} more ${
        remaining === GARDEN_RULES.growth.minimumNextCompletions
          ? "completion"
          : "completions"
      } until your plant becomes ${next.stage.toLowerCase()}.`;
    }
  }

  return `Your plant has reached its ${titleCase(stage.toLowerCase())} stage.`;
}

export function getSpeciesForDifficulty(
  difficulty: Difficulty,
): (typeof PLANT_SPECIES)[number][] {
  return PLANT_SPECIES.filter((species) => species.difficulty === difficulty);
}

export function getDefaultSpecies(
  difficulty: Difficulty,
): PlantSpeciesId {
  return GARDEN_RULES.species.defaultByDifficulty[difficulty] as PlantSpeciesId;
}

export function isAllowedSpecies(
  difficulty: Difficulty,
  speciesId: string,
): speciesId is PlantSpeciesId {
  return PLANT_SPECIES.some(
    (species) =>
      species.id === speciesId && species.difficulty === difficulty,
  );
}
