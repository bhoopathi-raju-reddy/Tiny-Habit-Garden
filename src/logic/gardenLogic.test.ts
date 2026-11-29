import { describe, expect, it } from "vitest";
import {
  GARDEN_RULES,
  PLANT_SPECIES,
} from "./constants";
import { getTodayString } from "./habits";
import {
  evaluateHabitStatus,
  getDefaultSpecies,
  getGrowthStage,
  getHealthState,
  getInclusiveDayCount,
  getNextMilestone,
  getProgress,
  getSpeciesForDifficulty,
  getTimeOfDaySlot,
  isFlourishedAtDeadline,
  validateDifficultyRules,
} from "./gardenLogic";
import type {
  Difficulty,
  GardenHabit,
  PlantHealth,
} from "./types";

const startDate = "2026-01-01";

function shiftDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return getTodayString(new Date(year, month - 1, day + days));
}

function completionDatesFrom(start: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) =>
    shiftDate(start, index),
  );
}

function completionDatesDistributed(
  start: string,
  totalDays: number,
  count: number,
): string[] {
  if (count === 0) return [];
  const lastDayIndex = totalDays - GARDEN_RULES.calendar.inclusiveEndDateOffset;
  return Array.from({ length: count }, (_, index) =>
    shiftDate(
      start,
      count === GARDEN_RULES.calendar.inclusiveEndDateOffset
        ? lastDayIndex
        : Math.floor(
            (index * lastDayIndex) /
              (count - GARDEN_RULES.calendar.inclusiveEndDateOffset),
          ),
    ),
  );
}

function makeHabit(
  overrides: Partial<GardenHabit> = {},
): GardenHabit {
  return {
    id: "habit-1",
    name: "Read a little",
    createdAt: `${startDate}T12:00:00.000Z`,
    completions: [],
    growthTotal: 0,
    difficulty: "easy",
    durationType: "ongoing",
    startDate,
    endDate: null,
    plantSpecies: "tulsi",
    status: "active",
    goalText: null,
    goalOutcome: null,
    goalOutcomeNote: null,
    ...overrides,
  };
}

function timedHabit(
  difficulty: Difficulty,
  totalDays: number,
  completedDays: number,
  overrides: Partial<GardenHabit> = {},
): GardenHabit {
  const endDate = shiftDate(
    startDate,
    totalDays - GARDEN_RULES.calendar.inclusiveEndDateOffset,
  );
  return makeHabit({
    difficulty,
    durationType: "time_limited",
    endDate,
    plantSpecies: getDefaultSpecies(difficulty),
    goalText: difficulty === "hard" ? "Build a steady new skill" : null,
    goalOutcome: difficulty === "hard" ? "pending" : null,
    completions: completionDatesFrom(startDate, completedDays),
    growthTotal: completedDays,
    ...overrides,
  });
}

function makeTimedHabitWithRecentCompletions(
  difficulty: Exclude<Difficulty, "easy"> | "easy",
  totalDays: number,
  completedDays: number,
): GardenHabit {
  const habit = timedHabit(difficulty, totalDays, 0);
  return {
    ...habit,
    completions: completionDatesDistributed(
      startDate,
      totalDays,
      completedDays,
    ),
    growthTotal: completedDays,
  };
}

describe("health replay", () => {
  const boundaryCases: {
    difficulty: Difficulty;
    state: PlantHealth;
    threshold: number;
    before: PlantHealth;
    at: PlantHealth;
    after: PlantHealth;
  }[] = [
    { difficulty: "easy", state: "thirsty", threshold: 3, before: "healthy", at: "thirsty", after: "thirsty" },
    { difficulty: "easy", state: "wilting", threshold: 7, before: "thirsty", at: "wilting", after: "wilting" },
    { difficulty: "easy", state: "withered", threshold: 14, before: "wilting", at: "withered", after: "withered" },
    { difficulty: "medium", state: "thirsty", threshold: 3, before: "healthy", at: "thirsty", after: "thirsty" },
    { difficulty: "medium", state: "wilting", threshold: 5, before: "thirsty", at: "wilting", after: "wilting" },
    { difficulty: "medium", state: "withered", threshold: 7, before: "wilting", at: "withered", after: "withered" },
    { difficulty: "hard", state: "thirsty", threshold: 1, before: "healthy", at: "thirsty", after: "wilting" },
    { difficulty: "hard", state: "wilting", threshold: 2, before: "thirsty", at: "wilting", after: "wilting" },
    { difficulty: "hard", state: "withered", threshold: 4, before: "wilting", at: "withered", after: "withered" },
  ];

  it.each(boundaryCases)(
    "$difficulty transitions around the $state threshold",
    ({ difficulty, threshold, before, at, after }) => {
      const habit = makeHabit({ difficulty });
      expect(
        getHealthState(
          habit,
          shiftDate(startDate, threshold - GARDEN_RULES.calendar.dayIncrement),
        ),
      ).toBe(before);
      expect(getHealthState(habit, shiftDate(startDate, threshold))).toBe(at);
      expect(
        getHealthState(
          habit,
          shiftDate(startDate, threshold + GARDEN_RULES.calendar.dayIncrement),
        ),
      ).toBe(after);
    },
  );

  it("counts a never-completed habit from its start date, but not today", () => {
    const hardHabit = makeHabit({ difficulty: "hard" });
    expect(getHealthState(hardHabit, startDate)).toBe("healthy");
    expect(getHealthState(hardHabit, shiftDate(startDate, 1))).toBe("thirsty");
  });

  it("recovers one health level per consecutive completion", () => {
    const firstCheckIn = shiftDate(
      startDate,
      GARDEN_RULES.health.missedDayThresholds.easy.wilting,
    );
    const habit = makeHabit({ completions: [firstCheckIn], growthTotal: 1 });
    expect(getHealthState(habit, firstCheckIn)).toBe("thirsty");
    const nextDay = shiftDate(firstCheckIn, GARDEN_RULES.calendar.dayIncrement);
    expect(
      getHealthState(
        {
          ...habit,
          completions: [...habit.completions, nextDay],
          growthTotal: 2,
        },
        nextDay,
      ),
    ).toBe("healthy");
  });

  it("recomputes health when a completion is undone before withering", () => {
    const lastMissedDay = shiftDate(
      startDate,
      GARDEN_RULES.health.missedDayThresholds.easy.wilting,
    );
    const habit = makeHabit({
      completions: [lastMissedDay],
      growthTotal: 1,
    });
    expect(getHealthState(habit, lastMissedDay)).toBe("thirsty");
    expect(
      getHealthState(
        { ...habit, completions: [], growthTotal: 1 },
        lastMissedDay,
      ),
    ).toBe("wilting");
  });

  it("keeps a miss during recovery from counting as a recovery check-in", () => {
    const firstCheckIn = shiftDate(
      startDate,
      GARDEN_RULES.health.missedDayThresholds.easy.wilting,
    );
    const afterMiss = shiftDate(
      firstCheckIn,
      GARDEN_RULES.calendar.dayIncrement * 2,
    );
    const habit = makeHabit({
      completions: [firstCheckIn],
      growthTotal: 1,
    });
    expect(getHealthState(habit, afterMiss)).toBe("thirsty");
    expect(
      getHealthState(
        {
          ...habit,
          completions: [...habit.completions, afterMiss],
          growthTotal: 2,
        },
        afterMiss,
      ),
    ).toBe("healthy");
  });

  it("keeps a withered plant withered after later completions", () => {
    const later = shiftDate(
      startDate,
      GARDEN_RULES.health.missedDayThresholds.easy.withered +
        GARDEN_RULES.calendar.dayIncrement,
    );
    const habit = makeHabit({
      status: "withered",
      completions: [later],
      growthTotal: 1,
    });
    expect(getHealthState(habit, later)).toBe("withered");
    expect(evaluateHabitStatus(habit, later).status).toBe("withered");
  });
});

describe("duration, progress, and growth", () => {
  it("counts both start and end dates, with today included in days left", () => {
    const endDate = "2026-02-15";
    expect(getInclusiveDayCount(startDate, endDate)).toBe(46);
    const habit = makeHabit({
      durationType: "time_limited",
      endDate,
      completions: [startDate, endDate],
      growthTotal: 2,
    });
    expect(getProgress(habit, endDate)).toEqual({
      completedDays: 2,
      totalDays: 46,
      progressPercent: (2 / 46) * GARDEN_RULES.calendar.percentageScale,
      daysLeft: 1,
    });
    expect(getProgress(habit, shiftDate(endDate, 1)).daysLeft).toBe(0);
  });

  it.each([
    [0, "Seed"],
    [1, "Sprout"],
    [3, "Sprout"],
    [4, "Leafy plant"],
    [9, "Leafy plant"],
    [10, "Bloom"],
  ] as const)("uses Easy ongoing threshold %i -> %s", (count, stage) => {
    expect(getGrowthStage(makeHabit({ growthTotal: count }), startDate)).toBe(
      stage,
    );
  });

  it.each([
    [0, "Seed"],
    [1, "Sprout"],
    [6, "Sprout"],
    [7, "Young plant"],
    [20, "Young plant"],
    [21, "Shrub"],
    [45, "Shrub"],
    [46, "Small tree"],
  ] as const)("uses Medium ongoing threshold %i -> %s", (count, stage) => {
    expect(
      getGrowthStage(
        makeHabit({ difficulty: "medium", plantSpecies: "rose-bush", growthTotal: count }),
        startDate,
      ),
    ).toBe(stage);
  });

  it.each([
    [0, "Seed"],
    [24, "Sprout"],
    [25, "Leafy plant"],
    [59, "Leafy plant"],
    [60, "Bloom"],
    [62, "Bloom"],
  ] as const)("uses Easy timed percentage %i -> %s", (count, stage) => {
    expect(
      getGrowthStage(timedHabit("easy", 100, count), shiftDate(startDate, 99)),
    ).toBe(stage);
  });

  it.each([
    [0, "Seed"],
    [14, "Sprout"],
    [15, "Young plant"],
    [40, "Young plant"],
    [41, "Shrub"],
    [74, "Shrub"],
    [75, "Small tree"],
  ] as const)("uses Medium timed percentage %i -> %s", (count, stage) => {
    expect(
      getGrowthStage(timedHabit("medium", 100, count), shiftDate(startDate, 99)),
    ).toBe(stage);
  });

  it.each([
    [0, "Seed"],
    [9, "Sprout"],
    [10, "Sapling"],
    [29, "Sapling"],
    [30, "Young tree"],
    [59, "Young tree"],
    [60, "Growing tree"],
    [100, "Growing tree"],
  ] as const)("uses Hard timed percentage %i -> %s", (count, stage) => {
    expect(
      getGrowthStage(timedHabit("hard", 100, count), shiftDate(startDate, 99)),
    ).toBe(stage);
  });

  it("shows a Hard big tree only after the outcome is reached", () => {
    const habit = timedHabit("hard", 100, 100, {
      goalOutcome: "reached",
      status: "completed",
    });
    expect(getGrowthStage(habit, shiftDate(startDate, 100))).toBe("Big tree");
  });

  it("never shrinks after an undo and keeps the reached timed stage at deadline", () => {
    const easyBloom = makeTimedHabitWithRecentCompletions("easy", 100, 62);
    const endDate = easyBloom.endDate!;
    const completedEasy = evaluateHabitStatus(
      easyBloom,
      shiftDate(endDate, GARDEN_RULES.calendar.dayIncrement),
    );
    expect(completedEasy.status).toBe("completed");
    expect(
      getGrowthStage(
        { ...easyBloom, status: completedEasy.status },
        shiftDate(endDate, GARDEN_RULES.calendar.dayIncrement),
      ),
    ).toBe("Bloom");
    expect(
      getGrowthStage(
        { ...easyBloom, completions: easyBloom.completions.slice(1) },
        endDate,
      ),
    ).toBe("Bloom");

    const mediumYoung = makeTimedHabitWithRecentCompletions("medium", 100, 40);
    const completedMedium = evaluateHabitStatus(
      mediumYoung,
      shiftDate(mediumYoung.endDate!, GARDEN_RULES.calendar.dayIncrement),
    );
    expect(completedMedium.status).toBe("completed");
    expect(
      getGrowthStage(
        { ...mediumYoung, status: completedMedium.status },
        shiftDate(mediumYoung.endDate!, GARDEN_RULES.calendar.dayIncrement),
      ),
    ).toBe("Young plant");
  });

  it("keeps the optional Flourished badge disabled by default", () => {
    const finished = makeTimedHabitWithRecentCompletions("easy", 100, 80);
    expect(isFlourishedAtDeadline({ ...finished, status: "completed" }, finished.endDate!)).toBe(false);
  });
});

describe("difficulty validation and lifecycle", () => {
  function ruleInput(
    difficulty: Difficulty,
    totalDays: number,
  ) {
    const endDate = shiftDate(
      startDate,
      totalDays - GARDEN_RULES.calendar.inclusiveEndDateOffset,
    );
    return {
      name: "Read",
      difficulty,
      durationType: "time_limited",
      startDate,
      endDate,
      plantSpecies: getDefaultSpecies(difficulty),
      goalText: difficulty === "hard" ? "Build a steady new skill" : null,
    };
  }

  it("rejects 19-day Medium goals and accepts 20-day goals", () => {
    expect(
      validateDifficultyRules(
        ruleInput(
          "medium",
          GARDEN_RULES.duration.minimumTimedDays.medium -
            GARDEN_RULES.calendar.dayIncrement,
        ),
      ),
    ).toContain("at least 20");
    expect(
      validateDifficultyRules(
        ruleInput("medium", GARDEN_RULES.duration.minimumTimedDays.medium),
      ),
    ).toBeNull();
  });

  it("rejects 45-day Hard goals and accepts 46-day goals", () => {
    expect(
      validateDifficultyRules(
        ruleInput(
          "hard",
          GARDEN_RULES.duration.minimumTimedDays.hard -
            GARDEN_RULES.calendar.dayIncrement,
        ),
      ),
    ).toContain("46 days or more");
    expect(
      validateDifficultyRules(
        ruleInput("hard", GARDEN_RULES.duration.minimumTimedDays.hard),
      ),
    ).toBeNull();
  });

  it("requires a written goal for Hard and rejects a mismatched species", () => {
    const hard = ruleInput("hard", GARDEN_RULES.duration.minimumTimedDays.hard);
    expect(
      validateDifficultyRules({ ...hard, goalText: "  " }),
    ).toContain("written goal");
    expect(
      validateDifficultyRules({ ...hard, plantSpecies: "tulsi" }),
    ).toContain("belongs to this difficulty");
  });

  it("enforces the species list from configuration", () => {
    expect(PLANT_SPECIES).toHaveLength(13);
    expect(getSpeciesForDifficulty("easy")).toHaveLength(5);
    expect(getSpeciesForDifficulty("medium")).toHaveLength(4);
    expect(getSpeciesForDifficulty("hard")).toHaveLength(4);
  });

  it("keeps the end date playable and starts reflection only after it passes", () => {
    const hard = makeTimedHabitWithRecentCompletions(
      "hard",
      GARDEN_RULES.duration.minimumTimedDays.hard,
      GARDEN_RULES.duration.minimumTimedDays.hard,
    );
    expect(evaluateHabitStatus(hard, hard.endDate!).needsReflection).toBe(false);
    const afterEnd = shiftDate(
      hard.endDate!,
      GARDEN_RULES.calendar.dayIncrement,
    );
    expect(evaluateHabitStatus(hard, afterEnd).needsReflection).toBe(true);
  });

  it("applies reached and not-reached Hard outcomes after the deadline", () => {
    const hard = makeTimedHabitWithRecentCompletions(
      "hard",
      GARDEN_RULES.duration.minimumTimedDays.hard,
      GARDEN_RULES.duration.minimumTimedDays.hard,
    );
    const afterEnd = shiftDate(
      hard.endDate!,
      GARDEN_RULES.calendar.dayIncrement,
    );
    expect(
      evaluateHabitStatus(
        { ...hard, goalOutcome: "reached" },
        afterEnd,
      ).status,
    ).toBe("completed");
    expect(
      evaluateHabitStatus(
        { ...hard, goalOutcome: "not_reached" },
        afterEnd,
      ),
    ).toMatchObject({
      status: "withered",
      goalOutcome: "not_reached",
      needsReflection: false,
    });
  });

  it("completes Easy and Medium after the date passes without changing stage", () => {
    for (const difficulty of ["easy", "medium"] as const) {
      const habit = makeTimedHabitWithRecentCompletions(
        difficulty,
        GARDEN_RULES.duration.minimumTimedDays.medium,
        GARDEN_RULES.duration.minimumTimedDays.medium,
      );
      const endDate = habit.endDate!;
      expect(evaluateHabitStatus(habit, endDate).status).toBe("active");
      const nextDay = shiftDate(
        endDate,
        GARDEN_RULES.calendar.dayIncrement,
      );
      const completed = evaluateHabitStatus(habit, nextDay);
      expect(completed.status).toBe("completed");
      expect(
        getGrowthStage({ ...habit, status: completed.status }, nextDay),
      ).toBe(getGrowthStage(habit, endDate));
    }
  });

  it("prioritizes withering at the deadline and auto-fails a withered Hard goal", () => {
    const hard = timedHabit(
      "hard",
      GARDEN_RULES.duration.minimumTimedDays.hard,
      0,
    );
    const deadlineDay = shiftDate(hard.endDate!, GARDEN_RULES.calendar.dayIncrement);
    const hardStatus = evaluateHabitStatus(hard, deadlineDay);
    expect(hardStatus).toMatchObject({
      status: "withered",
      goalOutcome: "not_reached",
      needsReflection: false,
    });

    const easy = timedHabit(
      "easy",
      GARDEN_RULES.health.missedDayThresholds.easy.withered +
        GARDEN_RULES.calendar.dayIncrement,
      0,
    );
    const easyStatus = evaluateHabitStatus(easy, easy.endDate!);
    expect(easyStatus.status).toBe("withered");
  });

  it("withers Hard on the first day its missed-day threshold is reached after the deadline", () => {
    const totalDays = GARDEN_RULES.duration.minimumTimedDays.hard;
    const hard = timedHabit(
      "hard",
      totalDays,
      0,
      {
        completions: completionDatesFrom(
          startDate,
          totalDays -
            (GARDEN_RULES.health.missedDayThresholds.hard.withered -
              GARDEN_RULES.calendar.dayIncrement),
        ),
        growthTotal:
          totalDays -
          (GARDEN_RULES.health.missedDayThresholds.hard.withered -
            GARDEN_RULES.calendar.dayIncrement),
      },
    );
    const firstLateDate = shiftDate(
      hard.endDate!,
      GARDEN_RULES.calendar.dayIncrement,
    );
    expect(evaluateHabitStatus(hard, firstLateDate).needsReflection).toBe(true);
    const witheringDay = shiftDate(
      firstLateDate,
      GARDEN_RULES.calendar.dayIncrement,
    );
    expect(evaluateHabitStatus(hard, witheringDay)).toMatchObject({
      status: "withered",
      goalOutcome: "not_reached",
      needsReflection: false,
    });
  });

  it("can wither on the deadline itself when the last check-in was long enough ago", () => {
    const totalDays = GARDEN_RULES.duration.minimumTimedDays.hard;
    const missedThreshold =
      GARDEN_RULES.health.missedDayThresholds.hard.withered;
    const hard = timedHabit("hard", totalDays, 0, {
      completions: completionDatesFrom(
        startDate,
        totalDays -
          (missedThreshold + GARDEN_RULES.calendar.dayIncrement),
      ),
      growthTotal:
        totalDays -
        (missedThreshold + GARDEN_RULES.calendar.dayIncrement),
    });
    expect(getHealthState(hard, hard.endDate!)).toBe("withered");
    expect(evaluateHabitStatus(hard, hard.endDate!).status).toBe("withered");
  });

  it("offers friendly next milestone messages", () => {
    const easy = makeHabit({
      growthTotal: 1,
      completions: [startDate],
    });
    expect(getNextMilestone(easy, startDate)).toContain(
      "3 more completions until your plant becomes leafy plant",
    );

    const timed = makeTimedHabitWithRecentCompletions("medium", 100, 40);
    const afterEnd = shiftDate(
      timed.endDate!,
      GARDEN_RULES.calendar.dayIncrement,
    );
    const activeTimed = { ...timed, endDate: shiftDate(afterEnd, 10) };
    expect(getNextMilestone(activeTimed, afterEnd)).toContain("days left");
  });
});

describe("local time-of-day slots", () => {
  const cases = [
    [5, 59, "night"],
    [6, 0, "morning"],
    [11, 59, "morning"],
    [12, 0, "afternoon"],
    [16, 59, "afternoon"],
    [17, 0, "evening"],
    [19, 59, "evening"],
    [20, 0, "night"],
  ] as const;

  it.each(cases)("%i:%i is %s in local time", (hour, minute, slot) => {
    expect(getTimeOfDaySlot(new Date(2026, 0, 1, hour, minute))).toBe(slot);
  });
});

