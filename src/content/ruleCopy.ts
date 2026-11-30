import { GARDEN_RULES, GRACE_DAYS } from "../logic/constants";

export type PageRuleNumbers = {
  activeHabitCaps: {
    easy: number;
    medium: number;
    hard: number;
    savings: number;
  };
  maximumActiveHabits: number;
  mediumMinimumDays: number;
  hardMinimumDays: number;
  graceDays: number;
  savingsPetals: number;
  savingsCompletionsToRestorePetal: number;
  healthRecoverySteps: number;
  healthMissedDays: {
    easy: { thirsty: number; wilting: number; withered: number };
    medium: { thirsty: number; wilting: number; withered: number };
    hard: { thirsty: number; wilting: number; withered: number };
  };
};

type RuleSource = {
  limits: {
    activeHabitCaps: PageRuleNumbers["activeHabitCaps"];
    maximumActiveHabits: number;
  };
  duration: {
    minimumTimedDays: {
      medium: number;
      hard: number;
    };
  };
  savings: {
    maximumPetals: number;
    completionsToRestorePetal: number;
  };
  health: {
    missedDayThresholds: PageRuleNumbers["healthMissedDays"];
    oneStepRecovery: number;
  };
};

function countLabel(value: number, singular: string, plural: string): string {
  return `${value} ${value === 1 ? singular : plural}`;
}

function healthThresholdCopy(thresholds: {
  thirsty: number;
  wilting: number;
  withered: number;
}): string {
  return `Thirsty after ${countLabel(thresholds.thirsty, "missed day", "missed days")}; wilting after ${countLabel(thresholds.wilting, "missed day", "missed days")}; resting after ${countLabel(thresholds.withered, "missed day", "missed days")}.`;
}

export function getPageRuleNumbers(
  source: RuleSource = GARDEN_RULES,
): PageRuleNumbers {
  return {
    activeHabitCaps: source.limits.activeHabitCaps,
    maximumActiveHabits: source.limits.maximumActiveHabits,
    mediumMinimumDays: source.duration.minimumTimedDays.medium,
    hardMinimumDays: source.duration.minimumTimedDays.hard,
    graceDays: GRACE_DAYS,
    savingsPetals: source.savings.maximumPetals,
    savingsCompletionsToRestorePetal:
      source.savings.completionsToRestorePetal,
    healthRecoverySteps: source.health.oneStepRecovery,
    healthMissedDays: source.health.missedDayThresholds,
  };
}

export function buildPageRuleCopy(
  rules: PageRuleNumbers = getPageRuleNumbers(),
) {
  return {
    mediumMinimum:
      `Time-limited Medium habits need at least ${rules.mediumMinimumDays} calendar days, counting the start and end dates.`,
    hardMinimum:
      `Hard goals need at least ${rules.hardMinimumDays} calendar days, counting the start and end dates.`,
    streakGrace:
      `A streak can bridge ${rules.graceDays} missed day before a longer pause resets it.`,
    gardenCapacity: [
      `Easy: ${rules.activeHabitCaps.easy}`,
      `Medium: ${rules.activeHabitCaps.medium}`,
      `Hard: ${rules.activeHabitCaps.hard}`,
      `Savings: ${rules.activeHabitCaps.savings}`,
    ].join(" · "),
    overallCapacity:
      `The garden can hold up to ${rules.maximumActiveHabits} active plants across all rows.`,
    savingsPetals:
      `The rose begins with ${rules.savingsPetals} petals and can regrow them after steady check-ins.`,
    savingsRecovery:
      `After a missed day, ${rules.savingsCompletionsToRestorePetal} consecutive check-ins bring a petal back; further consecutive check-ins restore petals one at a time.`,
    healthRecovery:
      `Each completed day improves health by ${rules.healthRecoverySteps} step.`,
    healthThresholds: [
      {
        difficulty: "Easy",
        text: healthThresholdCopy(rules.healthMissedDays.easy),
      },
      {
        difficulty: "Medium",
        text: healthThresholdCopy(rules.healthMissedDays.medium),
      },
      {
        difficulty: "Hard",
        text: healthThresholdCopy(rules.healthMissedDays.hard),
      },
    ],
  };
}

export function buildGrowthTimelineCopy() {
  return GARDEN_RULES.growth.ongoingCompletionStages.easy.map((entry) => ({
    stage: entry.stage,
    completionCount: entry.completions,
    description:
      entry.completions === 0
        ? "A small beginning, full of possibility."
        : `A new stage after ${countLabel(
            entry.completions,
            "check-in",
            "check-ins",
          )}.`,
  }));
}

export function getDailyTip(date: string, tips: readonly string[]): string {
  if (tips.length === 0) return "";
  const index = [...date].reduce(
    (total, character) => total + character.charCodeAt(0),
    0,
  );
  return tips[index % tips.length];
}
