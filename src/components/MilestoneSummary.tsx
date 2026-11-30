import {
  getCompletionsUntilNextMilestone,
  evaluateHabitStatus,
  getGrowthStage,
  getProgress,
} from "../logic/gardenLogic";
import { GARDEN_RULES } from "../logic/constants";
import type { GardenHabit } from "../logic/types";

type MilestoneSummaryProps = {
  habits: GardenHabit[];
  growthTotals: Record<string, number>;
  today: string;
  onSeeAll: (trigger: HTMLButtonElement) => void;
};

export default function MilestoneSummary({
  habits,
  growthTotals,
  today,
  onSeeAll,
}: MilestoneSummaryProps) {
  function getNextStageLabel(habit: GardenHabit, distance: number): string {
    if (habit.kind === "savings") {
      return distance === 1
        ? "Petal back: 1 day"
        : `Petal back: ${distance} days`;
    }
    const stage = getGrowthStage(habit, today);
    if (habit.durationType === "ongoing") {
      const stages =
        habit.difficulty === "hard"
          ? []
          : GARDEN_RULES.growth.ongoingCompletionStages[habit.difficulty];
      const next = stages.find(
        (entry) => entry.completions > Math.max(habit.growthTotal, growthTotals[habit.id] ?? 0),
      );
      return next
        ? `${stage} → ${next.stage}: ${distance} ${
            distance === 1 ? "check-in" : "check-ins"
          }`
        : `${stage}: milestone reached`;
    }
    const progress = getProgress(habit, today).progressPercent ?? 0;
    const next = GARDEN_RULES.growth.timedProgressStages[
      habit.difficulty
    ].find((entry) =>
      entry.exclusive
        ? progress <= entry.thresholdPercent
        : progress < entry.thresholdPercent,
    );
    return next
      ? `${stage} → ${next.stage}: ${distance} ${
          distance === 1 ? "check-in" : "check-ins"
        }`
      : `${stage}: milestone reached`;
  }
  const majorMilestoneCount = habits.filter((habit) => {
    if (habit.kind === "savings") return false;
    const stage = getGrowthStage(
      {
        ...habit,
        growthTotal: Math.max(
          habit.growthTotal,
          growthTotals[habit.id] ?? 0,
        ),
      },
      today,
    );
    return stage === "Bloom" || stage === "Big tree";
  }).length;
  const upcomingMilestones = habits
    .map((habit) => ({
      habit: {
        ...habit,
        growthTotal: Math.max(
          habit.growthTotal,
          growthTotals[habit.id] ?? 0,
        ),
      },
    }))
    .map(({ habit }) => ({
      habit,
      distance: getCompletionsUntilNextMilestone(habit, today),
    }))
    .filter(
      (
        item,
      ): item is {
        habit: GardenHabit;
        distance: number | null;
      } => item.distance !== null || item.habit.kind === "savings",
    )
    .sort(
      (left, right) =>
        (left.distance ?? Number.MAX_SAFE_INTEGER) -
          (right.distance ?? Number.MAX_SAFE_INTEGER) ||
        left.habit.name.localeCompare(right.habit.name),
    )
    .slice(0, 3);
  const hasActiveHabits = habits.some(
    (habit) =>
      habit.kind === "habit" &&
      evaluateHabitStatus(habit, today).status === "active",
  );
  const hasGrowingHabits = habits.some(
    (habit) => habit.kind === "habit",
  );

  return (
    <section
      className="panel milestone-panel"
      aria-labelledby="milestone-title"
    >
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Every stage is worth celebrating</p>
          <h2 id="milestone-title">Garden milestones</h2>
        </div>
      </div>
      <div className="milestone-cards">
        <article className="milestone-card">
          <span className="milestone-count">{majorMilestoneCount}</span>
          <div>
            <h3>Plants fully grown</h3>
            <p aria-live="polite">
              {majorMilestoneCount === 0
                ? !hasGrowingHabits
                  ? "Your first plant can start small whenever you’re ready."
                  : "Every plant is growing at its own pace."
                : `Your garden has ${majorMilestoneCount} ${
                    majorMilestoneCount === 1 ? "plant" : "plants"
                  } fully grown. Lovely steady care.`}
            </p>
          </div>
        </article>
        <article className="milestone-card">
          <span className="milestone-sparkle" aria-hidden="true">
            ✦
          </span>
          <div>
            <h3>Next small step</h3>
            {upcomingMilestones.length > 0 ? (
              <ul className="milestone-shortlist" aria-live="polite">
                {upcomingMilestones.map(({ habit, distance }) => (
                  <li key={habit.id}>
                    <strong title={habit.name}>{habit.name}</strong>
                    <span>
                      {distance === null
                        ? "Savings rose has a full set of petals."
                        : getNextStageLabel(habit, distance)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p aria-live="polite">
                {habits.length === 0
                  ? "Your first small step will appear here once you plant a habit."
                  : hasActiveHabits
                    ? "Your active plants have reached their current growth milestones. Keep tending them at your own pace."
                    : "Your current growing seasons are complete. A fresh start is here whenever you want it."}
              </p>
            )}
            <button
              className="milestone-see-all"
              type="button"
              aria-label="See all habits in the full list"
              onClick={(event) => onSeeAll(event.currentTarget)}
            >
              See all
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
