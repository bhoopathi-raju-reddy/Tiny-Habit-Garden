import { useState } from "react";
import { getHealthState, getGrowthStage } from "../logic/gardenLogic";
import { isPlantResting } from "../logic/habits";
import type { GardenHabit } from "../logic/types";
import GardenExtrasDialog from "./GardenExtrasDialog";
import Plant from "./Plant";

type GardenProps = {
  habits: GardenHabit[];
  growthTotals: Record<string, number>;
  today: string;
};

export default function Garden({ habits, growthTotals, today }: GardenProps) {
  const [extrasOpen, setExtrasOpen] = useState(false);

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
              const health = getHealthState(habit, today);
              const resting = isPlantResting(habit, today);

              return (
                <div className="garden-plant" key={habit.id}>
                  <Plant
                    stage={stage}
                    species={habit.plantSpecies}
                    health={health}
                    resting={resting}
                  />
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
      <button
        className="garden-extras-button"
        type="button"
        aria-haspopup="dialog"
        aria-controls="garden-extras-dialog"
        onClick={() => setExtrasOpen(true)}
      >
        Explore garden extras
      </button>
      <GardenExtrasDialog
        open={extrasOpen}
        onClose={() => setExtrasOpen(false)}
      />
    </section>
  );
}
