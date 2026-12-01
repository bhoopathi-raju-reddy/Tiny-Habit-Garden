import { randomUUID } from "node:crypto";
import { Router } from "express";
import type { Response } from "express";
import { GARDEN_RULES } from "../../src/logic/constants.js";
import {
  addLocalDays,
  evaluateHabitStatus,
  getFirstAvailableSlot,
  getHabitCapacityError,
  getCalendarDayDifference,
  getDefaultSpecies,
  isValidLocalDate,
  validateDifficultyRules,
} from "../../src/logic/gardenLogic.js";
import { getTodayString } from "../../src/logic/habits.js";
import type {
  Difficulty,
  DurationType,
  GardenHabit,
  HabitKind,
  GoalOutcome,
  HabitStatus,
  PlantSpeciesId,
} from "../../src/logic/types.js";
import type { SqliteDatabase } from "./database.js";
import { createRequireAuth } from "./sessions.js";
import { securityConfig } from "./securityConfig.js";

type HabitRow = GardenHabit & {
  created_at: string;
  growth_total: number;
  difficulty: Difficulty;
  duration_type: DurationType;
  start_date: string;
  end_date: string | null;
  plant_species: PlantSpeciesId;
  status: HabitStatus;
  goal_text: string | null;
  goal_note: string | null;
  goal_outcome: GoalOutcome | null;
  goal_outcome_note: string | null;
  kind: HabitKind;
  daily_amount: number;
  slot_index: number | null;
  archived_at: string | null;
};

type HabitConfiguration = {
  name: string;
  kind: HabitKind;
  dailyAmount: number;
  difficulty: Difficulty;
  durationType: DurationType;
  startDate: string;
  endDate: string | null;
  plantSpecies: PlantSpeciesId;
  goalText: string | null;
  goalNote: string | null;
};

type GuestHabit = HabitConfiguration & {
  id: string;
  createdAt: string;
  completions: string[];
  kind: HabitKind;
  dailyAmount: number;
  slotIndex: number | null;
  archivedAt: string | null;
  growthTotal: number;
  status: HabitStatus;
  goalOutcome: GoalOutcome | null;
  goalOutcomeNote: string | null;
  completionNotes: Record<string, string>;
};

function getUserId(response: Response): string | null {
  return response.locals.userId ?? null;
}

function getHabitName(body: unknown): string | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return null;
  }
  const name = (body as Record<string, unknown>).name;
  if (typeof name !== "string") return null;
  const trimmed = name.trim();
  return trimmed.length > 0 &&
    trimmed.length <= GARDEN_RULES.text.maximumHabitNameLength
    ? trimmed
    : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHabitId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function getValidDate(value: string): string | null {
  if (!isValidLocalDate(value)) return null;
  const today = getTodayString();
  const earliest = new Date(`${today}T12:00:00`);
  earliest.setFullYear(
    earliest.getFullYear() - GARDEN_RULES.dates.maximumImportHistoryYears,
  );
  const earliestDate = getTodayString(earliest);
  const latestDate = addLocalDays(
    today,
    GARDEN_RULES.dates.maximumImportedFutureDays,
  );
  return value >= earliestDate && latestDate !== null && value <= latestDate
    ? value
    : null;
}

function getCompletionDate(value: string): string | null {
  if (!isValidLocalDate(value)) return null;
  const difference = getCalendarDayDifference(getTodayString(), value);
  return difference !== null &&
    Math.abs(difference) <=
      GARDEN_RULES.dates.serverCompletionToleranceDays
    ? value
    : null;
}

function getHabit(
  database: SqliteDatabase,
  id: string,
  userId: string,
): HabitRow | undefined {
  return database
    .prepare(
      `SELECT id, name, created_at, growth_total, difficulty, duration_type,
              start_date, end_date, plant_species, status, goal_text, goal_note,
              goal_outcome, goal_outcome_note, kind, daily_amount, slot_index,
              archived_at
       FROM habits WHERE id = ? AND user_id = ?`,
    )
    .get(id, userId) as HabitRow | undefined;
}

function getCompletionDates(
  database: SqliteDatabase,
  habitId: string,
  userId: string,
): string[] {
  return database
    .prepare(
      `SELECT date FROM completions
       WHERE habit_id = ? AND user_id = ?
       ORDER BY date`,
    )
    .pluck()
    .all(habitId, userId) as string[];
}

function getCompletionNotes(
  database: SqliteDatabase,
  habitId: string,
  userId: string,
): Record<string, string> {
  const rows = database
    .prepare(
      `SELECT date, note FROM completions
       WHERE habit_id = ? AND user_id = ? AND note IS NOT NULL`,
    )
    .all(habitId, userId) as Array<{ date: string; note: string }>;
  return Object.fromEntries(rows.map(({ date, note }) => [date, note]));
}

function toHabitResponse(
  database: SqliteDatabase,
  habit: HabitRow,
  userId: string,
) {
  return {
    id: habit.id,
    name: habit.name,
    createdAt: habit.created_at,
    completions: getCompletionDates(database, habit.id, userId),
    growthTotal: habit.growth_total,
    difficulty: habit.difficulty,
    durationType: habit.duration_type,
    startDate: habit.start_date,
    endDate: habit.end_date,
    plantSpecies: habit.plant_species,
    status: habit.status,
    goalText: habit.goal_text,
    goalNote: habit.goal_note,
    goalOutcome: habit.goal_outcome,
    goalOutcomeNote: habit.goal_outcome_note,
    kind: habit.kind,
    dailyAmount: habit.daily_amount,
    slotIndex: habit.slot_index,
    archivedAt: habit.archived_at,
    completionNotes: getCompletionNotes(database, habit.id, userId),
  };
}

function toGardenHabit(
  database: SqliteDatabase,
  habit: HabitRow,
  userId: string,
): GardenHabit {
  const response = toHabitResponse(database, habit, userId);
  return {
    id: response.id,
    name: response.name,
    createdAt: response.createdAt,
    completions: response.completions,
    growthTotal: response.growthTotal,
    difficulty: response.difficulty,
    durationType: response.durationType,
    startDate: response.startDate,
    endDate: response.endDate,
    plantSpecies: response.plantSpecies,
    status: response.status,
    goalText: response.goalText,
    goalNote: response.goalNote,
    goalOutcome: response.goalOutcome,
    goalOutcomeNote: response.goalOutcomeNote,
    kind: response.kind,
    dailyAmount: response.dailyAmount,
    slotIndex: response.slotIndex,
    archivedAt: response.archivedAt,
    completionNotes: response.completionNotes,
  };
}

function refreshHabitLifecycle(
  database: SqliteDatabase,
  habit: HabitRow,
  userId: string,
  today = getTodayString(),
): HabitRow {
  const lifecycle = evaluateHabitStatus(
    toGardenHabit(database, habit, userId),
    today,
  );
  if (
    lifecycle.status === habit.status &&
    lifecycle.goalOutcome === habit.goal_outcome
  ) {
    return habit;
  }

  database
    .prepare(
      `UPDATE habits SET status = ?, goal_outcome = ?,
                         slot_index = CASE WHEN ? = 'active' THEN slot_index ELSE NULL END
       WHERE id = ? AND user_id = ?`,
    )
    .run(
      lifecycle.status,
      lifecycle.goalOutcome,
      lifecycle.status,
      habit.id,
      userId,
    );
  return {
    ...habit,
    status: lifecycle.status,
    goal_outcome: lifecycle.goalOutcome,
    slot_index: lifecycle.status === "active" ? habit.slot_index : null,
  };
}

function getAvailableHabitSlot(
  database: SqliteDatabase,
  userId: string,
  difficulty: Difficulty,
  kind: HabitKind = "habit",
): { slotIndex: number } | { error: string } {
  const rows = database
    .prepare(
      `SELECT id, name, created_at, growth_total, difficulty, duration_type,
              start_date, end_date, plant_species, status, goal_text, goal_note,
              goal_outcome, goal_outcome_note, kind, daily_amount, slot_index,
              archived_at
       FROM habits WHERE user_id = ? ORDER BY created_at, id`,
    )
    .all(userId) as HabitRow[];
  const currentHabits = rows.map((habit) =>
    refreshHabitLifecycle(database, habit, userId),
  );
  const capacityError = getHabitCapacityError(
    currentHabits,
    kind,
    difficulty,
  );
  if (capacityError) return { error: capacityError };

  const slotIndex = getFirstAvailableSlot(
    currentHabits.map((habit) => ({
      kind: habit.kind,
      difficulty: habit.difficulty,
      slotIndex: habit.slot_index,
      status: habit.status,
    })),
    kind,
    difficulty,
  );
  return slotIndex === null
    ? {
        error:
          kind === "savings"
            ? "Your savings row is full. Finish or archive a plant to make room."
            : `Your ${difficulty} rows are full. Finish or archive a plant to make room.`,
      }
    : { slotIndex };
}

function getHabitConfiguration(
  body: unknown,
  fallbackName?: string,
): { habit: HabitConfiguration } | { error: string } {
  if (!isRecord(body)) return { error: "Enter the habit details to continue." };

  const name = getHabitName({ name: body.name ?? fallbackName });
  const kind = body.kind ?? "habit";
  if (kind !== "habit" && kind !== "savings") {
    return { error: "Choose a habit or savings goal." };
  }
  if (kind === "savings") {
    const rawAmount =
      body.dailyAmount === undefined
        ? GARDEN_RULES.savings.defaultDailyAmount
        : body.dailyAmount;
    const startDate =
      typeof body.startDate === "string"
        ? body.startDate
        : body.startDate === undefined
          ? getTodayString()
          : "";
    const today = getTodayString();
    const startDifference =
      typeof startDate === "string"
        ? getCalendarDayDifference(today, startDate)
        : null;
    const tolerance = GARDEN_RULES.dates.serverCompletionToleranceDays;
    if (
      !name ||
      typeof rawAmount !== "number" ||
      !Number.isInteger(rawAmount) ||
      rawAmount < GARDEN_RULES.savings.minimumDailyAmount ||
      rawAmount > GARDEN_RULES.savings.maximumDailyAmount
    ) {
      return {
        error: `Choose a whole daily amount from ₹${GARDEN_RULES.savings.minimumDailyAmount} to ₹${GARDEN_RULES.savings.maximumDailyAmount}.`,
      };
    }
    if (
      (body.difficulty !== undefined && body.difficulty !== "easy") ||
      (body.durationType !== undefined &&
        body.durationType !== "ongoing") ||
      (body.endDate !== undefined && body.endDate !== null) ||
      (typeof body.goalText === "string" && body.goalText.trim()) ||
      (typeof body.goalNote === "string" && body.goalNote.trim())
    ) {
      return {
        error: "Savings goals are ongoing and do not use a difficulty or written goal.",
      };
    }
    if (
      startDifference === null ||
      Math.abs(startDifference) > tolerance
    ) {
      return { error: "Start this savings goal today, using your local date." };
    }
    return {
      habit: {
        name,
        kind,
        dailyAmount: rawAmount,
        difficulty: "easy",
        durationType: "ongoing",
        startDate,
        endDate: null,
        plantSpecies: getDefaultSpecies("easy"),
        goalText: null,
        goalNote: null,
      },
    };
  }

  const difficulty = body.difficulty ?? "easy";
  const durationType = body.durationType ?? "ongoing";
  const startDate = body.startDate ?? getTodayString();
  const endDate = body.endDate ?? null;
  const plantSpecies =
    body.plantSpecies ??
    (difficulty === "easy" || difficulty === "medium" || difficulty === "hard"
      ? getDefaultSpecies(difficulty)
      : "");
  const goalText = body.goalText ?? null;
  const goalNote = body.goalNote ?? null;

  if (
    !name ||
    typeof difficulty !== "string" ||
    typeof durationType !== "string" ||
    typeof startDate !== "string" ||
    (endDate !== null && typeof endDate !== "string") ||
    typeof plantSpecies !== "string" ||
    (goalText !== null && typeof goalText !== "string") ||
    (goalNote !== null && typeof goalNote !== "string")
  ) {
    return { error: "Check the habit details and try again." };
  }

  const normalizedHabit = {
    name,
    difficulty,
    durationType,
    startDate,
    endDate,
    plantSpecies,
    goalText: typeof goalText === "string" ? goalText.trim() || null : null,
    goalNote: typeof goalNote === "string" ? goalNote.trim() || null : null,
  };
  const validation = validateDifficultyRules(normalizedHabit);
  if (validation) return { error: validation };

  const today = getTodayString();
  const startDifference = getCalendarDayDifference(today, startDate);
  const endDifference =
    endDate === null ? null : getCalendarDayDifference(today, endDate);
  const tolerance = GARDEN_RULES.dates.serverCompletionToleranceDays;
  if (startDifference === null || Math.abs(startDifference) > tolerance) {
    return { error: "Start this habit today, using your local date." };
  }
  if (endDifference !== null && endDifference < -tolerance) {
    return { error: "Choose an end date that has not passed." };
  }

  return {
    habit: {
      name,
      kind,
      dailyAmount: GARDEN_RULES.savings.defaultDailyAmount,
      difficulty: difficulty as Difficulty,
      durationType: durationType as DurationType,
      startDate,
      endDate,
      plantSpecies: plantSpecies as PlantSpeciesId,
      goalText: normalizedHabit.goalText,
      goalNote: normalizedHabit.goalNote,
    },
  };
}

function notFound(response: Response): void {
  response.status(404).json({ message: "Habit not found." });
}

function invalidDate(response: Response): void {
  response.status(400).json({
    message: "Check-ins can only be changed for today.",
  });
}

function validateGuestImport(
  body: unknown,
): { habits: GuestHabit[] } | { error: string } {
  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body) ||
    !Array.isArray((body as Record<string, unknown>).habits)
  ) {
    return { error: "The garden data needs a habits list." };
  }

  const record = body as Record<string, unknown>;
  const inputHabits = record.habits as unknown[];
  if (
    typeof record.growthTotals !== "object" ||
    record.growthTotals === null ||
    Array.isArray(record.growthTotals)
  ) {
    return { error: "The garden growth data is incomplete." };
  }
  const growthTotals = record.growthTotals as Record<string, unknown>;
  const habits: GuestHabit[] = [];
  const habitIds = new Set<string>();
  let totalCompletions = 0;
  const activeByDifficulty: Record<Difficulty, number> = {
    easy: 0,
    medium: 0,
    hard: 0,
  };
  let activeSavings = 0;
  let activeTotal = 0;

  for (const inputHabit of inputHabits) {
    if (
      typeof inputHabit !== "object" ||
      inputHabit === null ||
      Array.isArray(inputHabit)
    ) {
      return { error: "A habit in this garden could not be read." };
    }

    const habit = inputHabit as Record<string, unknown>;
    const name = getHabitName({ name: habit.name });
    const id = typeof habit.id === "string" ? habit.id : "";
    const createdAt =
      typeof habit.createdAt === "string" ? habit.createdAt : "";
    const completions = habit.completions;
    const growthTotal = growthTotals[id];
    if (!isHabitId(id) || habitIds.has(id) || !name) {
      return { error: "Habit names or IDs are invalid. Please review your garden." };
    }
    if (
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(createdAt) ||
      !Number.isFinite(Date.parse(createdAt)) ||
      !getValidDate(createdAt.slice(0, 10))
    ) {
      return { error: "A habit creation date is outside the accepted date range." };
    }
    if (
      !Array.isArray(completions) ||
      completions.length > securityConfig.habits.maximumCompletionsPerHabit
    ) {
      return { error: "A habit has too many check-in dates." };
    }
    const dates = new Set<string>();
    for (const completion of completions) {
      if (typeof completion !== "string" || !getValidDate(completion)) {
        return { error: "A check-in date is invalid or outside the accepted range." };
      }
      if (dates.has(completion)) {
        return { error: "A habit contains duplicate check-in dates." };
      }
      dates.add(completion);
    }

    const difficulty = habit.difficulty ?? "easy";
    const durationType = habit.durationType ?? "ongoing";
    const startDate =
      typeof habit.startDate === "string"
        ? habit.startDate
        : createdAt.slice(0, 10);
    const endDate = habit.endDate ?? null;
    const plantSpecies =
      habit.plantSpecies ??
      (difficulty === "easy" || difficulty === "medium" || difficulty === "hard"
        ? getDefaultSpecies(difficulty)
        : "");
    const goalText = habit.goalText ?? null;
    const goalNote = habit.goalNote ?? null;
    if (
      typeof difficulty !== "string" ||
      typeof durationType !== "string" ||
      typeof startDate !== "string" ||
      (endDate !== null && typeof endDate !== "string") ||
      typeof plantSpecies !== "string" ||
      (goalText !== null && typeof goalText !== "string") ||
      (goalNote !== null && typeof goalNote !== "string")
    ) {
      return { error: "A habit's garden settings could not be read." };
    }

    const configuration = {
      name,
      difficulty,
      durationType,
      startDate,
      endDate,
      plantSpecies,
      goalText: typeof goalText === "string" ? goalText.trim() || null : null,
      goalNote: typeof goalNote === "string" ? goalNote.trim() || null : null,
    };
    if (
      configuration.goalText !== null &&
      configuration.goalText.length >
        GARDEN_RULES.text.maximumStoredLegacyGoalTextLength
    ) {
      return { error: "A saved goal is longer than this garden can import." };
    }
    const validation = validateDifficultyRules({
      ...configuration,
      goalText:
        configuration.goalText !== null &&
        configuration.goalText.length >
          GARDEN_RULES.text.maximumGoalTextLength
          ? configuration.goalText.slice(
              0,
              GARDEN_RULES.text.maximumGoalTextLength,
            )
          : configuration.goalText,
    });
    if (validation) return { error: validation };

    if (!getValidDate(startDate)) {
      return { error: "A habit start date is outside the accepted date range." };
    }
    if (endDate !== null && !isValidLocalDate(endDate)) {
      return { error: "A habit end date is not a valid local date." };
    }
    if (
      [...dates].some(
        (date) =>
          date < startDate || (endDate !== null && date > endDate),
      )
    ) {
      return { error: "A check-in date falls outside its habit's date range." };
    }

    const status = habit.status ?? "active";
    const kind = habit.kind ?? "habit";
    const dailyAmount =
      habit.dailyAmount ?? GARDEN_RULES.savings.defaultDailyAmount;
    const archivedAt = habit.archivedAt ?? null;
    const goalOutcome =
      habit.goalOutcome ??
      (difficulty === "hard" ? "pending" : null);
    const goalOutcomeNote = habit.goalOutcomeNote ?? null;
    if (
      (status !== "active" &&
        status !== "completed" &&
        status !== "withered") ||
      (goalOutcome !== null &&
        goalOutcome !== "pending" &&
        goalOutcome !== "reached" &&
        goalOutcome !== "not_reached") ||
      (goalOutcomeNote !== null && typeof goalOutcomeNote !== "string") ||
      (kind !== "habit" && kind !== "savings") ||
      typeof dailyAmount !== "number" ||
      !Number.isInteger(dailyAmount) ||
      dailyAmount <= 0 ||
      dailyAmount > GARDEN_RULES.savings.maximumDailyAmount ||
      (archivedAt !== null &&
        (typeof archivedAt !== "string" ||
          !Number.isFinite(Date.parse(archivedAt))))
      ||
      (status === "active" && archivedAt !== null)
    ) {
      return { error: "A habit's saved goal outcome could not be read." };
    }
    if (
      kind === "savings" &&
      (difficulty !== "easy" ||
        durationType !== "ongoing" ||
        endDate !== null ||
        status !== "active" ||
        archivedAt !== null ||
        configuration.goalText !== null ||
        configuration.goalNote !== null)
    ) {
      return {
        error: "Savings goals must be ongoing and cannot have a difficulty or written goal.",
      };
    }
    if (
      (difficulty === "hard" &&
        ((status === "active" && goalOutcome !== "pending") ||
          (status === "completed" && goalOutcome !== "reached") ||
          (status === "withered" && goalOutcome !== "not_reached"))) ||
      (difficulty !== "hard" && goalOutcome !== null)
    ) {
      return { error: "A habit's saved goal outcome is inconsistent." };
    }
    if (status === "active") {
      activeTotal += 1;
      if (activeTotal > GARDEN_RULES.limits.maximumActiveHabits) {
        return {
          error: `A garden can include up to ${GARDEN_RULES.limits.maximumActiveHabits} active plants.`,
        };
      }
      if (kind === "habit") {
        const difficultyKey = difficulty as Difficulty;
        activeByDifficulty[difficultyKey] += 1;
        if (
          activeByDifficulty[difficultyKey] >
          GARDEN_RULES.limits.activeHabitCaps[difficultyKey]
        ) {
          return {
            error: `Your ${difficultyKey} rows are full. Finish or archive a plant to make room.`,
          };
        }
      } else {
        activeSavings += 1;
        if (
          activeSavings > GARDEN_RULES.limits.activeHabitCaps.savings
        ) {
          return {
            error: "Your savings row is full. Finish or archive a plant to make room.",
          };
        }
      }
    }
    const trimmedOutcomeNote =
      typeof goalOutcomeNote === "string" ? goalOutcomeNote.trim() : null;
    if (
      trimmedOutcomeNote !== null &&
      trimmedOutcomeNote.length > GARDEN_RULES.text.maximumJournalNoteLength
    ) {
      return {
        error: `Keep notes to ${GARDEN_RULES.text.maximumJournalNoteLength} characters or fewer.`,
      };
    }

    const completionNotesInput = habit.completionNotes ?? {};
    if (!isRecord(completionNotesInput)) {
      return { error: "A habit's check-in notes could not be read." };
    }
    const completionNotes: Record<string, string> = {};
    for (const [date, note] of Object.entries(completionNotesInput)) {
      if (
        !dates.has(date) ||
        typeof note !== "string" ||
        note.trim().length > GARDEN_RULES.text.maximumJournalNoteLength
      ) {
        return { error: "A check-in note is invalid." };
      }
      if (note.trim()) completionNotes[date] = note.trim();
    }

    if (
      typeof growthTotal !== "number" ||
      !Number.isInteger(growthTotal) ||
      growthTotal < completions.length ||
      growthTotal > securityConfig.habits.maximumImportedCompletions
    ) {
      return { error: "A habit's saved growth total is invalid." };
    }

    totalCompletions += dates.size;
    if (
      totalCompletions > securityConfig.habits.maximumImportedCompletions
    ) {
      return { error: "A garden can include up to 10,000 check-in dates." };
    }

    habitIds.add(id);
    habits.push({
      id,
      name,
      createdAt,
      completions: [...dates],
      growthTotal,
      difficulty: difficulty as Difficulty,
      durationType: durationType as DurationType,
      startDate,
      endDate,
      plantSpecies: plantSpecies as PlantSpeciesId,
      goalText: configuration.goalText,
      goalNote: configuration.goalNote,
      status,
      goalOutcome: goalOutcome as GoalOutcome | null,
      goalOutcomeNote: trimmedOutcomeNote,
      kind,
      dailyAmount,
      slotIndex: null,
      archivedAt,
      completionNotes,
    });
  }

  return { habits };
}

function createHabitsRouter(database: SqliteDatabase): Router {
  const router = Router();
  router.use(createRequireAuth(database));

  router.post("/import", (request, response) => {
    const userId = getUserId(response);
    const sessionHash = response.locals.sessionHash;
    if (!userId || !sessionHash) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }

    const validated = validateGuestImport(request.body);
    if ("error" in validated) {
      response.status(400).json({ message: validated.error });
      return;
    }

    const now = new Date().toISOString();
    const result = database
      .transaction(() => {
        const account = database
          .prepare(
            `SELECT u.email_verified_at, u.guest_imported_at,
                    s.is_first_verified_login
             FROM users u
             JOIN sessions s ON s.user_id = u.id
             WHERE u.id = ? AND s.id_hash = ?`,
          )
          .get(userId, sessionHash) as
          | {
              email_verified_at: string | null;
              guest_imported_at: string | null;
              is_first_verified_login: number;
            }
          | undefined;

        if (!account || !account.email_verified_at) return "not-verified";
        if (account.guest_imported_at) return "already-imported";
        if (account.is_first_verified_login !== 1) return "not-first-sign-in";

        const existingHabit = database
          .prepare("SELECT 1 FROM habits WHERE user_id = ? LIMIT 1")
          .get(userId);
        if (existingHabit) return "garden-not-empty";

        const existingId = database.prepare(
          "SELECT 1 FROM habits WHERE id = ?",
        );
        if (validated.habits.some((habit) => existingId.get(habit.id))) {
          return "id-conflict";
        }

        const sortedHabits = [...validated.habits].sort(
          (left, right) =>
            left.createdAt.localeCompare(right.createdAt) ||
            left.id.localeCompare(right.id),
        );
        const slotOccupants: Array<{
          kind: HabitKind;
          difficulty: Difficulty;
          slotIndex: number | null;
          status: HabitStatus;
        }> = [];
        const slotAssignments = new Map<string, number | null>();
        for (const habit of sortedHabits) {
          if (habit.status !== "active") {
            slotAssignments.set(habit.id, null);
            continue;
          }
          const slotIndex = getFirstAvailableSlot(
            slotOccupants,
            habit.kind,
            habit.difficulty,
          );
          if (slotIndex === null) return "capacity";
          slotAssignments.set(habit.id, slotIndex);
          slotOccupants.push({
            kind: habit.kind,
            difficulty: habit.difficulty,
            slotIndex,
            status: "active",
          });
        }

        const insertHabit = database.prepare(
          `INSERT INTO habits
             (id, user_id, name, created_at, growth_total, difficulty,
              duration_type, start_date, end_date, plant_species, status,
              goal_text, goal_note, goal_outcome, goal_outcome_note, kind,
              daily_amount, slot_index, archived_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        const insertCompletion = database.prepare(
          `INSERT INTO completions (habit_id, user_id, date, created_at, note)
           VALUES (?, ?, ?, ?, ?)`,
        );
        for (const habit of validated.habits) {
          insertHabit.run(
            habit.id,
            userId,
            habit.name,
            habit.createdAt,
            habit.growthTotal,
            habit.difficulty,
            habit.durationType,
            habit.startDate,
            habit.endDate,
            habit.plantSpecies,
            habit.status,
            habit.goalText,
            habit.goalNote,
            habit.goalOutcome,
            habit.goalOutcomeNote,
            habit.kind,
            habit.dailyAmount,
            slotAssignments.get(habit.id) ?? null,
            habit.archivedAt,
          );
          for (const date of habit.completions) {
            insertCompletion.run(
              habit.id,
              userId,
              date,
              now,
              habit.completionNotes[date] ?? null,
            );
          }
        }

        const updated = database
          .prepare(
            `UPDATE users SET guest_imported_at = ?
             WHERE id = ? AND guest_imported_at IS NULL`,
          )
          .run(now, userId);
        if (updated.changes !== 1) {
          throw new Error("Guest import eligibility changed during the transaction.");
        }
        return "imported";
      })
      .immediate();

    if (result === "not-verified") {
      response.status(403).json({
        message: "Verify your email before importing a garden.",
      });
      return;
    }
    if (result === "not-first-sign-in") {
      response.status(409).json({
        message: "A guest garden can only be imported at your first sign-in.",
      });
      return;
    }
    if (result === "id-conflict") {
      response.status(409).json({
        message: "Some garden items could not be imported. Refresh and try again.",
      });
      return;
    }
    if (result === "capacity") {
      response.status(400).json({
        message: "Some garden slots are already full. Review the active plants and try again.",
      });
      return;
    }
    response.json({
      imported: result === "imported",
      reason: result === "imported" ? undefined : result,
    });
  });

  router.get("/", (_request, response) => {
    const userId = getUserId(response);
    if (!userId) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }

    const habits = database
      .transaction(() => {
        const rows = database
          .prepare(
            `SELECT id, name, created_at, growth_total, difficulty,
                    duration_type, start_date, end_date, plant_species, status,
                    goal_text, goal_note, goal_outcome, goal_outcome_note,
                    kind, daily_amount, slot_index, archived_at
             FROM habits WHERE user_id = ? ORDER BY created_at, id`,
          )
          .all(userId) as HabitRow[];
        return rows.map((habit) =>
          refreshHabitLifecycle(database, habit, userId),
        );
      })
      .immediate();

    response.json({
      habits: habits.map((habit) =>
        toHabitResponse(database, habit, userId),
      ),
    });
  });

  router.post("/", (request, response) => {
    const userId = getUserId(response);
    if (!userId) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }
    const configuration = getHabitConfiguration(request.body);
    if ("error" in configuration) {
      response.status(400).json({ message: configuration.error });
      return;
    }

    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const inserted = database
      .transaction(() => {
        const available = getAvailableHabitSlot(
          database,
          userId,
          configuration.habit.difficulty,
          configuration.habit.kind,
        );
        if ("error" in available) return available;
        database
          .prepare(
            `INSERT INTO habits
               (id, user_id, name, created_at, growth_total, difficulty,
                duration_type, start_date, end_date, plant_species, status,
                goal_text, goal_note, goal_outcome, kind, daily_amount,
                slot_index, archived_at)
             VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, NULL)`,
          )
          .run(
            id,
            userId,
            configuration.habit.name,
            createdAt,
            configuration.habit.difficulty,
            configuration.habit.durationType,
            configuration.habit.startDate,
            configuration.habit.endDate,
            configuration.habit.plantSpecies,
            configuration.habit.goalText,
            configuration.habit.goalNote,
            configuration.habit.difficulty === "hard" ? "pending" : null,
            configuration.habit.kind,
            configuration.habit.dailyAmount,
            available.slotIndex,
          );
        return { slotIndex: available.slotIndex };
      })
      .immediate();

    if ("error" in inserted) {
      response.status(400).json({
        message: inserted.error,
      });
      return;
    }

    const habit = getHabit(database, id, userId);
    if (!habit) {
      response.status(500).json({ message: "The habit could not be created." });
      return;
    }
    response.status(201).json({
      habit: toHabitResponse(database, habit, userId),
    });
  });

  router.get("/:id", (request, response) => {
    const userId = getUserId(response);
    if (!userId) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }
    const id = request.params.id;
    const habit = isHabitId(id)
      ? database
          .transaction(() => {
            const existing = getHabit(database, id, userId);
            return existing
              ? refreshHabitLifecycle(database, existing, userId)
              : undefined;
          })
          .immediate()
      : undefined;
    if (!habit) {
      notFound(response);
      return;
    }
    response.json({ habit: toHabitResponse(database, habit, userId) });
  });

  router.patch("/:id", (request, response) => {
    const userId = getUserId(response);
    if (!userId) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }
    const id = request.params.id;
    const name = getHabitName(request.body);
    if (!name) {
      response.status(400).json({
        message: "Habit names need 1 to 40 characters.",
      });
      return;
    }

    const updated = isHabitId(id)
      ? database
          .prepare("UPDATE habits SET name = ? WHERE id = ? AND user_id = ?")
          .run(name, id, userId).changes
      : 0;
    if (updated !== 1) {
      notFound(response);
      return;
    }

    const habit = getHabit(database, id, userId);
    if (!habit) {
      notFound(response);
      return;
    }
    response.json({ habit: toHabitResponse(database, habit, userId) });
  });

  router.post("/:id/outcome", (request, response) => {
    const userId = getUserId(response);
    if (!userId) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }
    const id = request.params.id;
    const body = isRecord(request.body) ? request.body : {};
    const outcome = body.outcome;
    const note = body.note ?? null;
    if (
      (outcome !== "reached" && outcome !== "not_reached") ||
      (note !== null && typeof note !== "string") ||
      (typeof note === "string" &&
        note.trim().length > GARDEN_RULES.text.maximumJournalNoteLength)
    ) {
      response.status(400).json({
        message: "Choose an outcome and keep the note within the character limit.",
      });
      return;
    }

    const result = isHabitId(id)
      ? database
          .transaction(() => {
            const existing = getHabit(database, id, userId);
            if (!existing) return "not-found";
            if (existing.difficulty !== "hard") return "not-hard";

            const habit = refreshHabitLifecycle(database, existing, userId);
            if (habit.status === "withered") return "withered";
            const lifecycle = evaluateHabitStatus(
              toGardenHabit(database, habit, userId),
              getTodayString(),
            );
            if (!lifecycle.needsReflection) return "not-ready";

            database
              .prepare(
                `UPDATE habits SET status = ?, goal_outcome = ?,
                                   goal_outcome_note = ?, slot_index = NULL
                 WHERE id = ? AND user_id = ? AND status = 'active'
                   AND goal_outcome = 'pending'`,
              )
              .run(
                outcome === "reached" ? "completed" : "withered",
                outcome,
                typeof note === "string" ? note.trim() || null : null,
                id,
                userId,
              );
            return "updated";
          })
          .immediate()
      : "not-found";

    if (result === "not-found") {
      notFound(response);
      return;
    }
    if (result === "not-hard") {
      response.status(400).json({
        message: "Only hard goals have a deadline reflection.",
      });
      return;
    }
    if (result === "withered") {
      response.status(409).json({
        message: "This tree has already withered. Its story is safe, and you can replant.",
      });
      return;
    }
    if (result === "not-ready") {
      response.status(409).json({
        message: "You can reflect after the goal deadline has passed.",
      });
      return;
    }
    const habit = getHabit(database, id, userId);
    if (!habit) {
      notFound(response);
      return;
    }
    response.json({ habit: toHabitResponse(database, habit, userId) });
  });

  router.post("/:id/replant", (request, response) => {
    const userId = getUserId(response);
    if (!userId) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }
    const id = request.params.id;
    const original = isHabitId(id) ? getHabit(database, id, userId) : undefined;
    if (!original) {
      notFound(response);
      return;
    }
    const configuration = getHabitConfiguration(request.body, original.name);
    if ("error" in configuration) {
      response.status(400).json({ message: configuration.error });
      return;
    }
    if (configuration.habit.kind !== "habit") {
      response.status(400).json({
        message: "A savings rose can only be planted from the savings goal option.",
      });
      return;
    }

    const newId = randomUUID();
    const createdAt = new Date().toISOString();
    const result = database
      .transaction(() => {
        const current = getHabit(database, id, userId);
        if (!current) return "not-found";
        const habit = refreshHabitLifecycle(database, current, userId);
        if (habit.status !== "withered") return "not-withered";
        const available = getAvailableHabitSlot(
          database,
          userId,
          configuration.habit.difficulty,
        );
        if ("error" in available) return available;

        database
          .prepare(
            `INSERT INTO habits
               (id, user_id, name, created_at, growth_total, difficulty,
                duration_type, start_date, end_date, plant_species, status,
                goal_text, goal_note, goal_outcome, kind, daily_amount,
                slot_index, archived_at)
             VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 'active', ?, ?, ?, 'habit', 10, ?, NULL)`,
          )
          .run(
            newId,
            userId,
            configuration.habit.name,
            createdAt,
            configuration.habit.difficulty,
            configuration.habit.durationType,
            configuration.habit.startDate,
            configuration.habit.endDate,
            configuration.habit.plantSpecies,
            configuration.habit.goalText,
            configuration.habit.goalNote,
            configuration.habit.difficulty === "hard" ? "pending" : null,
            available.slotIndex,
          );
        return "created";
      })
      .immediate();

    if (result === "not-found") {
      notFound(response);
      return;
    }
    if (result === "not-withered") {
      response.status(409).json({
        message: "This plant is still growing. Replanting is available after it withers.",
      });
      return;
    }
    if (typeof result === "object" && result !== null && "error" in result) {
      response.status(400).json({
        message: result.error,
      });
      return;
    }
    const habit = getHabit(database, newId, userId);
    if (!habit) {
      response.status(500).json({ message: "The new plant could not be started." });
      return;
    }
    response.status(201).json({ habit: toHabitResponse(database, habit, userId) });
  });

  router.post("/:id/archive", (request, response) => {
    const userId = getUserId(response);
    if (!userId) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }
    const id = request.params.id;
    const archived = isHabitId(id)
      ? database
          .prepare(
            `UPDATE habits SET archived_at = COALESCE(archived_at, ?)
             WHERE id = ? AND user_id = ? AND status = 'completed'`,
          )
          .run(new Date().toISOString(), id, userId).changes
      : 0;
    if (archived !== 1) {
      notFound(response);
      return;
    }
    const habit = getHabit(database, id, userId);
    if (!habit) {
      notFound(response);
      return;
    }
    response.json({ habit: toHabitResponse(database, habit, userId) });
  });

  router.post("/:id/restore", (request, response) => {
    const userId = getUserId(response);
    if (!userId) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }
    const id = request.params.id;
    const restored = isHabitId(id)
      ? database
          .prepare(
            `UPDATE habits SET archived_at = NULL
             WHERE id = ? AND user_id = ? AND status = 'completed'
               AND archived_at IS NOT NULL`,
          )
          .run(id, userId).changes
      : 0;
    if (restored !== 1) {
      notFound(response);
      return;
    }
    const habit = getHabit(database, id, userId);
    if (!habit) {
      notFound(response);
      return;
    }
    response.json({ habit: toHabitResponse(database, habit, userId) });
  });

  router.delete("/:id", (request, response) => {
    const userId = getUserId(response);
    if (!userId) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }
    const id = request.params.id;
    const deleted = isHabitId(id)
      ? database
          .prepare("DELETE FROM habits WHERE id = ? AND user_id = ?")
          .run(id, userId).changes
      : 0;
    if (deleted !== 1) {
      notFound(response);
      return;
    }
    response.status(204).end();
  });

  router.put("/:id/completions/:date", (request, response) => {
    const userId = getUserId(response);
    if (!userId) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }
    const id = request.params.id;
    const date = getCompletionDate(request.params.date);
    if (!date) {
      invalidDate(response);
      return;
    }

    if (!isHabitId(id)) {
      notFound(response);
      return;
    }

    const result = database
      .transaction(() => {
        const existingHabit = getHabit(database, id, userId);
        if (!existingHabit) return "not-found";
        const habit = refreshHabitLifecycle(
          database,
          existingHabit,
          userId,
        );
        if (habit.status !== "active") return "inactive";
        if (
          date < habit.start_date ||
          (habit.end_date !== null && date > habit.end_date)
        ) {
          return "inactive";
        }

        const existing = database
          .prepare(
            `SELECT 1 FROM completions
             WHERE habit_id = ? AND user_id = ? AND date = ?`,
          )
          .get(id, userId, date);
        if (existing) return "complete";

        const count = database
          .prepare(
            `SELECT count(*) AS count FROM completions
             WHERE habit_id = ? AND user_id = ?`,
          )
          .get(id, userId) as { count: number };
        if (count.count >= securityConfig.habits.maximumCompletionsPerHabit) {
          return "limit";
        }

        database
          .prepare(
            `INSERT OR IGNORE INTO completions
              (habit_id, user_id, date, created_at)
             VALUES (?, ?, ?, ?)`,
          )
          .run(id, userId, date, new Date().toISOString());
        const completionCount = database
          .prepare(
            `SELECT count(*) AS count FROM completions
             WHERE habit_id = ? AND user_id = ?`,
          )
          .get(id, userId) as { count: number };
        database
          .prepare(
            `UPDATE habits SET growth_total = ?
             WHERE id = ? AND user_id = ?`,
          )
          .run(completionCount.count, id, userId);
        return "complete";
      })
      .immediate();

    if (result === "not-found") {
      notFound(response);
      return;
    }
    if (result === "limit") {
      response.status(400).json({
        message: "This habit has reached its check-in history limit.",
      });
      return;
    }
    if (result === "inactive") {
      response.status(409).json({
        message: "This plant is resting from check-ins. You can start a new one with a fresh plan.",
      });
      return;
    }
    response.status(204).end();
  });

  router.delete("/:id/completions/:date", (request, response) => {
    const userId = getUserId(response);
    if (!userId) {
      response.status(401).json({ message: "Please sign in to continue." });
      return;
    }
    const id = request.params.id;
    const date = getCompletionDate(request.params.date);
    if (!date) {
      invalidDate(response);
      return;
    }

    const result = isHabitId(id)
      ? database
          .transaction(() => {
            const existing = getHabit(database, id, userId);
            if (!existing) return "not-found";
            const habit = refreshHabitLifecycle(
              database,
              existing,
              userId,
            );
            if (habit.status !== "active") return "inactive";
            const deleted = database
              .prepare(
                `DELETE FROM completions
                 WHERE habit_id = ? AND user_id = ? AND date = ?`,
              )
              .run(id, userId, date).changes;
            if (deleted === 1) {
              const completionCount = database
                .prepare(
                  `SELECT count(*) AS count FROM completions
                   WHERE habit_id = ? AND user_id = ?`,
                )
                .get(id, userId) as { count: number };
              database
                .prepare(
                  `UPDATE habits SET growth_total = ?
                   WHERE id = ? AND user_id = ?`,
                )
                .run(completionCount.count, id, userId);
            }
            return deleted === 1 ? "deleted" : "not-found";
          })
          .immediate()
      : "not-found";
    if (result === "inactive") {
      response.status(409).json({
        message: "This plant's check-in history is settled. Its growth is safe.",
      });
      return;
    }
    if (result !== "deleted") {
      notFound(response);
      return;
    }
    response.status(204).end();
  });

  return router;
}

export { createHabitsRouter, getValidDate, getHabitName };
