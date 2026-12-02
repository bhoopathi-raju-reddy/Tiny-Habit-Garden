import {
  GARDEN_RULES,
  PLANT_SPECIES,
} from "./constants.js";
import { getTodayString, validateHabitName } from "./habits.js";
import { isPausedOn, isScheduledOn } from "../habits/schedule.js";
import type {
  Difficulty,
  DurationType,
  GardenHabit,
  HabitKind,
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
  goalNote: string | null;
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

export type PlantOrnaments = {
  kind: "flower" | "fruit";
  visibleCount: number;
  fallingCount: number;
};

export type SavingsPetalState = {
  petals: number;
  consecutiveCompletions: number;
  daysUntilNextPetal: number | null;
  totalSaved: number;
  lastPetalDropDate: string | null;
};

function hashText(value: string): number {
  let hash = 0;
  for (const character of value) {
    hash =
      (hash * GARDEN_RULES.visualEffects.hashMultiplier +
        character.charCodeAt(0)) >>>
      0;
  }
  return hash;
}

export function getPlantOrnaments(
  habitId: string,
  date: string,
  speciesId: PlantSpeciesId,
  stage: GrowthStage,
  health: PlantHealth,
): PlantOrnaments | null {
  if (
    !GARDEN_RULES.visualEffects.enabled ||
    !GARDEN_RULES.growth.finalOrnamentStages.includes(
      stage as (typeof GARDEN_RULES.growth.finalOrnamentStages)[number],
    ) ||
    (health !== "healthy" && health !== "thirsty")
  ) {
    return null;
  }

  const species = PLANT_SPECIES.find((item) => item.id === speciesId);
  if (!species) return null;
  const isTree = [
    "citrus-tree",
    "broad-tree",
    "banyan",
    "palm",
  ].includes(species.art);
  if (health === "thirsty") {
    return { kind: isTree ? "fruit" : "flower", visibleCount: 0, fallingCount: 1 };
  }

  const seed = hashText(`${habitId}:${date}`);
  const count =
    (seed % GARDEN_RULES.visualEffects.maximumOrnaments) +
    GARDEN_RULES.calendar.dayIncrement;
  const falling =
    seed % GARDEN_RULES.visualEffects.fallInterval === 0;

  return {
    kind: isTree ? "fruit" : "flower",
    visibleCount: falling ? Math.max(0, count - 1) : count,
    fallingCount: falling ? 1 : 0,
  };
}

export function calculateSavingsPetals(
  habit: Pick<
    GardenHabit,
    "kind" | "startDate" | "completions" | "dailyAmount"
  >,
  today: string,
): SavingsPetalState {
  const maximum = GARDEN_RULES.savings.maximumPetals;
  if (
    habit.kind !== "savings" ||
    !isValidLocalDate(habit.startDate) ||
    !isValidLocalDate(today) ||
    habit.startDate > today
  ) {
    return {
      petals: GARDEN_RULES.savings.initialPetals,
      consecutiveCompletions: 0,
      daysUntilNextPetal: null,
      totalSaved: 0,
      lastPetalDropDate: null,
    };
  }

  const completed = new Set(
    habit.completions.filter(
      (date) =>
        isValidLocalDate(date) &&
        date >= habit.startDate &&
        date <= today,
    ),
  );
  let petals = GARDEN_RULES.savings.initialPetals;
  let consecutiveCompletions = 0;
  let lastPetalDropDate: string | null = null;
  let date = habit.startDate;

  while (date <= today) {
    const isToday = date === today;
    if (isToday && !completed.has(date)) break;
    if (completed.has(date)) {
      consecutiveCompletions += GARDEN_RULES.calendar.dayIncrement;
      if (
        petals < maximum &&
        consecutiveCompletions >=
          GARDEN_RULES.savings.completionsToRestorePetal
      ) {
        petals += GARDEN_RULES.calendar.dayIncrement;
      }
    } else {
      if (petals > 0) {
        petals -= GARDEN_RULES.calendar.dayIncrement;
        lastPetalDropDate = date;
      }
      consecutiveCompletions = 0;
    }
    date = shiftLocalDate(date, GARDEN_RULES.calendar.dayIncrement);
  }

  const daysUntilNextPetal =
    petals >= maximum
      ? null
      : Math.max(
          GARDEN_RULES.calendar.dayIncrement,
          GARDEN_RULES.savings.completionsToRestorePetal -
            consecutiveCompletions,
        );

  return {
    petals,
    consecutiveCompletions,
    daysUntilNextPetal,
    totalSaved: completed.size * habit.dailyAmount,
    lastPetalDropDate,
  };
}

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
  if (habit.kind === "savings") return "healthy";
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
    if (isPausedOn(habit, date)) {
      date = shiftLocalDate(date, GARDEN_RULES.calendar.dayIncrement);
      continue;
    }
    const postDeadlineHard =
      habit.difficulty === "hard" &&
      habit.endDate !== null &&
      compareLocalDates(date, habit.endDate) > 0 &&
      compareLocalDates(today, habit.endDate) >
        GARDEN_RULES.calendar.dayIncrement;
    const scheduledForReplay =
      postDeadlineHard || isScheduledOn(habit, date);
    if (completedDates.has(date)) {
      if (!scheduledForReplay) {
        healthLevel = Math.max(
          GARDEN_RULES.health.levels.healthy,
          healthLevel - GARDEN_RULES.health.oneStepRecovery,
        );
        date = shiftLocalDate(date, GARDEN_RULES.calendar.dayIncrement);
        continue;
      }
      missedDays = 0;
      healthLevel = Math.max(
        GARDEN_RULES.health.levels.healthy,
        healthLevel - GARDEN_RULES.health.oneStepRecovery,
      );
    } else if (
      (date !== today || postDeadlineHard) &&
      scheduledForReplay
    ) {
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
      completedDays: getRecordedCompletionTotal(habit, today),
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

function getRecordedCompletionTotal(
  habit: GardenHabit,
  today: string,
): number {
  return new Set(
    habit.completions.filter(
      (date) =>
        isValidLocalDate(date) &&
        date >= habit.startDate &&
        date <= today,
    ),
  ).size;
}

function getTimedProgressForGrowth(
  habit: GardenHabit,
  today: string,
  totalDays: number,
): number {
  const progress = getProgress(habit, today);
  return Math.min(
    GARDEN_RULES.calendar.percentageScale,
    (progress.completedDays / totalDays) *
      GARDEN_RULES.calendar.percentageScale,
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
      getRecordedCompletionTotal(habit, today),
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
  if (habit.kind === "savings") {
    return {
      status: "active",
      goalOutcome: null,
      health: "healthy",
      needsReflection: false,
      deadlinePassed: false,
    };
  }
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
    if (input.goalText?.trim() || input.goalNote?.trim()) {
      return "Only Hard habits include a written goal or note.";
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
    const goalNote = input.goalNote?.trim() ?? "";
    if (GARDEN_RULES.goals.goalNoteRequired && !goalNote) {
      return "Add a short note about your goal.";
    }
    if (goalNote.length > GARDEN_RULES.text.maximumGoalNoteLength) {
      return `Keep goal notes to ${GARDEN_RULES.text.maximumGoalNoteLength} characters or fewer.`;
    }
  } else if (input.goalText?.trim() || input.goalNote?.trim()) {
    return "Only Hard habits include a written goal or note.";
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
  if (habit.kind === "savings") {
    const state = calculateSavingsPetals(habit, today);
    if (state.daysUntilNextPetal === null) {
      return "Your rose is full of petals. Keep saving at your own pace.";
    }
    return `${state.daysUntilNextPetal} more ${
      state.daysUntilNextPetal === GARDEN_RULES.calendar.dayIncrement
        ? "day"
        : "days"
    } in a row to bring a petal back.`;
  }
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
  const stageWithArticle = GARDEN_RULES.growth.stageArticles[stage];
  if (habit.durationType === "time_limited") {
    return `Your plant is currently ${stageWithArticle}.`;
  }

  if (habit.durationType === "ongoing" && habit.difficulty !== "hard") {
    const entries =
      GARDEN_RULES.growth.ongoingCompletionStages[habit.difficulty];
    const currentTotal = getRecordedCompletionTotal(habit, today);
    const next = entries.find((entry) => entry.completions > currentTotal);
    if (next) {
      const remaining = next.completions - currentTotal;
      return `${remaining} more ${
        remaining === GARDEN_RULES.growth.minimumNextCompletions
          ? "completion"
          : "completions"
      } until your plant becomes ${
        GARDEN_RULES.growth.stageArticles[next.stage]
      }.`;
    }
  }

  return `Your plant has reached its ${titleCase(stage.toLowerCase())} stage.`;
}

export function getCompletionsUntilNextMilestone(
  habit: GardenHabit,
  today: string,
): number | null {
  if (evaluateHabitStatus(habit, today).status !== "active") return null;
  if (habit.kind === "savings") {
    return calculateSavingsPetals(habit, today).daysUntilNextPetal;
  }

  const completedTotal = getRecordedCompletionTotal(habit, today);
  if (habit.durationType === "ongoing") {
    if (habit.difficulty === "hard") return null;
    const next = GARDEN_RULES.growth.ongoingCompletionStages[
      habit.difficulty
    ].find((entry) => entry.completions > completedTotal);
    return next ? next.completions - completedTotal : null;
  }

  if (habit.endDate === null) return null;
  const totalDays = getInclusiveDayCount(habit.startDate, habit.endDate);
  if (totalDays === null) return null;

  const progress = getTimedProgressForGrowth(habit, today, totalDays);
  const next = GARDEN_RULES.growth.timedProgressStages[habit.difficulty].find(
    (entry) =>
      entry.exclusive
        ? progress <= entry.thresholdPercent
        : progress < entry.thresholdPercent,
  );
  if (!next) return null;

  const requiredCompletions = next.exclusive
    ? Math.floor(
        (totalDays * next.thresholdPercent) /
          GARDEN_RULES.calendar.percentageScale,
      ) + GARDEN_RULES.calendar.dayIncrement
    : Math.ceil(
        (totalDays * next.thresholdPercent) /
          GARDEN_RULES.calendar.percentageScale,
      );
  return Math.max(0, requiredCompletions - completedTotal);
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

export function getFirstAvailableSlot(
  habits: ReadonlyArray<
    Pick<GardenHabit, "kind" | "difficulty" | "slotIndex" | "status">
  >,
  kind: HabitKind,
  difficulty: Difficulty,
): number | null {
  const rowKind = kind === "savings" ? "savings" : difficulty;
  const row = GARDEN_RULES.rows.find((item) => item.kind === rowKind);
  if (!row) return null;

  const occupiedSlots = new Set(
    habits
      .filter(
        (habit) =>
          habit.status === "active" &&
          habit.kind === kind &&
          (kind === "savings" || habit.difficulty === difficulty) &&
          habit.slotIndex !== null,
      )
      .map((habit) => habit.slotIndex),
  );
  for (let slot = 0; slot < row.slotCount; slot += 1) {
    if (!occupiedSlots.has(slot)) return slot;
  }
  return null;
}

export function getHabitCapacityError(
  habits: ReadonlyArray<
    Pick<GardenHabit, "kind" | "difficulty" | "status">
  >,
  kind: HabitKind,
  difficulty: Difficulty | null,
): string | null {
  const activeHabits = habits.filter((habit) => habit.status === "active");
  if (activeHabits.length >= GARDEN_RULES.limits.maximumActiveHabits) {
    return "Your garden is full. Finish or archive a plant to make room.";
  }

  const tier = kind === "savings" ? "savings" : difficulty;
  if (!tier) return "Choose a habit tier before planting.";
  const count = activeHabits.filter(
    (habit) =>
      habit.kind === kind &&
      (kind === "savings" || habit.difficulty === difficulty),
  ).length;
  if (count >= GARDEN_RULES.limits.activeHabitCaps[tier]) {
    if (tier === "savings") {
      return "Your savings row is full. Finish or archive a plant to make room.";
    }
    return `Your ${tier} rows are full. Finish or archive a plant to make room.`;
  }
  return null;
}
