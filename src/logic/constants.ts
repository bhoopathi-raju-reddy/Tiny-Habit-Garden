export const PLANT_STAGE_THRESHOLDS = {
  seed: 0,
  sprout: 1,
  leafy: 4,
  bloom: 10,
} as const;

export const GRACE_DAYS = 1;
export const MAX_HABIT_NAME_LENGTH = 40;
export const WEEKLY_HISTORY_DAYS = 7;

export const HABIT_SCHEDULE_CONFIG = {
  weeklyTargetMinimum: 1,
  weeklyTargetMaximum: 6,
  weeklyMissDaysEquivalent: 3,
  recentEditDays: 7,
  recentEditDefaultEnabled: true,
  maxPauseRanges: 365,
  weekStartsOn: "monday" as "monday" | "sunday",
};

export const GARDEN_RULES = {
  limits: {
    activeHabitCaps: {
      easy: 60,
      medium: 40,
      hard: 8,
      savings: 1,
    },
    maximumActiveHabits: 120,
  },
  rows: [
    {
      kind: "savings",
      slotCount: 1,
      slotsPerRow: 1,
      rowNumbers: [7],
      scale: 0.62,
      overlap: 0,
      sceneryCount: 14,
    },
    {
      kind: "hard",
      slotCount: 8,
      slotsPerRow: 8,
      rowNumbers: [6],
      scale: 0.72,
      overlap: 12,
      sceneryCount: 14,
    },
    {
      kind: "medium",
      slotCount: 40,
      slotsPerRow: 20,
      rowNumbers: [5, 4],
      scale: 0.84,
      overlap: 15,
      sceneryCount: 14,
    },
    {
      kind: "easy",
      slotCount: 60,
      slotsPerRow: 20,
      rowNumbers: [3, 2, 1],
      scale: 1,
      overlap: 17,
      sceneryCount: 14,
    },
  ],
  gardenLayout: {
    slotJitterPixels: 3,
    tooltipOffsetPixels: 8,
  },
  calendar: {
    millisecondsPerDay: 86_400_000,
    inclusiveEndDateOffset: 1,
    minimumYear: 1000,
    maximumYear: 9999,
    minutesPerHour: 60,
    minutesPerDay: 1440,
    dayIncrement: 1,
    percentageScale: 100,
  },
  dates: {
    maximumImportHistoryYears: 10,
    maximumImportedFutureDays: 1,
    serverCompletionToleranceDays: 1,
  },
  duration: {
    minimumTimedDays: {
      medium: 20,
      hard: 46,
    },
  },
  health: {
    levels: {
      healthy: 0,
      thirsty: 1,
      wilting: 2,
      withered: 3,
    },
    missedDayThresholds: {
      easy: { thirsty: 3, wilting: 7, withered: 14 },
      medium: { thirsty: 3, wilting: 5, withered: 7 },
      hard: { thirsty: 1, wilting: 2, withered: 4 },
    },
    oneStepRecovery: 1,
  },
  growth: {
    stageArticles: {
      Seed: "a seed",
      Sprout: "a sprout",
      Leafy: "a leafy plant",
      "Leafy plant": "a leafy plant",
      "Young plant": "a young plant",
      Bloom: "a bloom",
      Sapling: "a sapling",
      Shrub: "a shrub",
      "Small tree": "a small tree",
      "Young tree": "a young tree",
      "Growing tree": "a growing tree",
      "Big tree": "a big tree",
    },
    ongoingCompletionStages: {
      easy: [
        { completions: 0, stage: "Seed" },
        { completions: 1, stage: "Sprout" },
        { completions: 4, stage: "Leafy plant" },
        { completions: 10, stage: "Bloom" },
      ],
      medium: [
        { completions: 0, stage: "Seed" },
        { completions: 1, stage: "Sprout" },
        { completions: 7, stage: "Young plant" },
        { completions: 21, stage: "Shrub" },
        { completions: 46, stage: "Small tree" },
      ],
    },
    timedProgressStages: {
      easy: [
        { thresholdPercent: 0, exclusive: true, stage: "Sprout" },
        { thresholdPercent: 25, exclusive: false, stage: "Leafy plant" },
        { thresholdPercent: 60, exclusive: false, stage: "Bloom" },
      ],
      medium: [
        { thresholdPercent: 0, exclusive: true, stage: "Sprout" },
        { thresholdPercent: 15, exclusive: false, stage: "Young plant" },
        { thresholdPercent: 40, exclusive: true, stage: "Shrub" },
        { thresholdPercent: 75, exclusive: false, stage: "Small tree" },
      ],
      hard: [
        { thresholdPercent: 0, exclusive: true, stage: "Sprout" },
        { thresholdPercent: 10, exclusive: false, stage: "Sapling" },
        { thresholdPercent: 30, exclusive: false, stage: "Young tree" },
        { thresholdPercent: 60, exclusive: false, stage: "Growing tree" },
      ],
    },
    flourishBadge: {
      enabled: false,
      completionPercent: 80,
    },
    finalOrnamentStages: ["Bloom", "Small tree", "Growing tree", "Big tree"],
    minimumNextCompletions: 1,
  },
  visualEffects: {
    enabled: true,
    maximumOrnaments: 4,
    fallInterval: 7,
    hashMultiplier: 31,
    fallAnimationMilliseconds: 900,
  },
  savings: {
    defaultDailyAmount: 10,
    initialPetals: 60,
    maximumPetals: 60,
    completionsToRestorePetal: 2,
    minimumDailyAmount: 1,
    maximumDailyAmount: Number.MAX_SAFE_INTEGER,
  },
  goals: {
    goalNoteRequired: false,
  },
  text: {
    maximumHabitNameLength: MAX_HABIT_NAME_LENGTH,
    maximumGoalTextLength: 80,
    maximumStoredLegacyGoalTextLength: 240,
    maximumGoalNoteLength: 280,
    maximumJournalNoteLength: 280,
  },
  timeOfDay: {
    refreshMilliseconds: 60_000,
    slots: [
      { name: "morning", startMinute: 360, endMinute: 720 },
      { name: "afternoon", startMinute: 720, endMinute: 1020 },
      { name: "evening", startMinute: 1020, endMinute: 1200 },
      { name: "night", startMinute: 1200, endMinute: 360 },
    ],
  },
  species: {
    defaultByDifficulty: {
      easy: "tulsi",
      medium: "rose-bush",
      hard: "mango",
    },
  },
} as const;

export const PLANT_SPECIES = [
  {
    id: "tulsi",
    name: "Tulsi",
    difficulty: "easy",
    art: "herb",
    colors: { leaf: "#669657", shade: "#47753e", flower: "#f2df9e" },
  },
  {
    id: "marigold",
    name: "Marigold",
    difficulty: "easy",
    art: "flower",
    colors: { leaf: "#668f48", shade: "#477039", flower: "#ef9c45" },
  },
  {
    id: "succulent",
    name: "Succulent",
    difficulty: "easy",
    art: "succulent",
    colors: { leaf: "#7b9f82", shade: "#52765d", flower: "#e9c18c" },
  },
  {
    id: "daisy",
    name: "Daisy",
    difficulty: "easy",
    art: "flower",
    colors: { leaf: "#6d984f", shade: "#4b783c", flower: "#fff2ce" },
  },
  {
    id: "chilli-plant",
    name: "Chilli plant",
    difficulty: "easy",
    art: "chilli",
    colors: { leaf: "#5c8b45", shade: "#426c38", flower: "#da6652" },
  },
  {
    id: "rose-bush",
    name: "Rose bush",
    difficulty: "medium",
    art: "bush",
    colors: { leaf: "#557f48", shade: "#3d683e", flower: "#dc8492" },
  },
  {
    id: "hibiscus",
    name: "Hibiscus",
    difficulty: "medium",
    art: "flower",
    colors: { leaf: "#4d7e49", shade: "#356341", flower: "#d9796f" },
  },
  {
    id: "jasmine",
    name: "Jasmine",
    difficulty: "medium",
    art: "bush",
    colors: { leaf: "#6b9653", shade: "#47743f", flower: "#fff1d2" },
  },
  {
    id: "lemon-tree",
    name: "Lemon tree",
    difficulty: "medium",
    art: "citrus-tree",
    colors: { leaf: "#5d8845", shade: "#3e6e3c", flower: "#edce68" },
  },
  {
    id: "mango",
    name: "Mango",
    difficulty: "hard",
    art: "broad-tree",
    colors: { leaf: "#568347", shade: "#37683c", flower: "#efaa55" },
  },
  {
    id: "neem",
    name: "Neem",
    difficulty: "hard",
    art: "broad-tree",
    colors: { leaf: "#638e50", shade: "#416c40", flower: "#e8d7a4" },
  },
  {
    id: "banyan",
    name: "Banyan",
    difficulty: "hard",
    art: "banyan",
    colors: { leaf: "#4f7945", shade: "#345f39", flower: "#d9c99b" },
  },
  {
    id: "coconut-palm",
    name: "Coconut palm",
    difficulty: "hard",
    art: "palm",
    colors: { leaf: "#5a8b4d", shade: "#3b6b40", flower: "#d8b26a" },
  },
] as const;
