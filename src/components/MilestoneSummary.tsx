import {
  evaluateHabitStatus,
  getGrowthStage,
  getNextMilestone,
} from "../logic/gardenLogic";
import type { GardenHabit } from "../logic/types";

type MilestoneSummaryProps = {
  habits: GardenHabit[];
  growthTotals: Record<string, number>;
  today: string;
};

export default function MilestoneSummary({
  habits,
  growthTotals,
  today,
}: MilestoneSummaryProps) {
  const majorMilestoneCount = habits.filter((habit) => {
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
  const nextHabit = habits.find(
    (habit) => evaluateHabitStatus(habit, today).status === "active",
  );
  const nextMilestone = nextHabit
    ? getNextMilestone(
        {
          ...nextHabit,
          growthTotal: Math.max(
            nextHabit.growthTotal,
            growthTotals[nextHabit.id] ?? 0,
          ),
        },
        today,
      )
    : null;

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
            <h3>Major growth stages</h3>
            <p aria-live="polite">
              {majorMilestoneCount === 0
                ? "Your next big stage will arrive one little check-in at a time."
                : `You have ${majorMilestoneCount} ${
                    majorMilestoneCount === 1 ? "plant" : "plants"
                  } at a major growth stage. Lovely steady care.`}
            </p>
          </div>
        </article>
        <article className="milestone-card">
          <span className="milestone-sparkle" aria-hidden="true">
            ✦
          </span>
          <div>
            <h3>Next small step</h3>
            <p aria-live="polite">
              {nextHabit ? (
                <>
                  <strong>{nextHabit.name}:</strong>{" "}
                  {nextMilestone}
                </>
              ) : (
                "Your current growing seasons are complete. A fresh start is here whenever you want it."
              )}
            </p>
          </div>
        </article>
      </div>
    </section>
  );
}
