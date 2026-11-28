import { getPlantStage, isPlantResting } from "../logic/habits";
import type { Habit } from "../logic/types";
import Plant from "./Plant";

type GardenProps = {
  habits: Habit[];
  growthTotals: Record<string, number>;
  today: string;
};

export default function Garden({ habits, growthTotals, today }: GardenProps) {
  return (
    <section className="panel garden-panel" aria-labelledby="garden-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">A little green space</p>
          <h2 id="garden-title">Your garden</h2>
        </div>
        <span className="garden-count">
          {habits.length} {habits.length === 1 ? "plant" : "plants"}
        </span>
      </div>
      <div className="garden-scene">
        <div className="garden-sky" aria-hidden="true">
          <span className="garden-cloud garden-cloud-one" />
          <span className="garden-cloud garden-cloud-two" />
        </div>
        <div className="garden-bed">
          <div className="garden-plants">
            {habits.map((habit) => {
              const stage = getPlantStage(
                Math.max(
                  habit.completions.length,
                  growthTotals[habit.id] ?? 0,
                ),
              );
              const resting = isPlantResting(habit, today);

              return (
                <div className="garden-plant" key={habit.id}>
                  <Plant stage={stage} resting={resting} />
                  <span className="garden-plant-name">{habit.name}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <p className="garden-caption">
        Every little check-in helps your garden grow.
      </p>
    </section>
  );
}
