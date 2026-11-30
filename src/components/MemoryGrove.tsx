import { useState } from "react";
import { PLANT_SPECIES } from "../logic/constants";
import { evaluateHabitStatus, getGrowthStage } from "../logic/gardenLogic";
import type { GardenHabit } from "../logic/types";
import type { HabitActionResult } from "../hooks/useHabits";
import Plant from "./Plant";

type MemoryGroveProps = {
  habits: GardenHabit[];
  today: string;
  onArchive: (id: string) => HabitActionResult | Promise<HabitActionResult>;
  onRestore: (id: string) => HabitActionResult | Promise<HabitActionResult>;
};

function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

export default function MemoryGrove({
  habits,
  today,
  onArchive,
  onRestore,
}: MemoryGroveProps) {
  const [showArchived, setShowArchived] = useState(false);
  const [message, setMessage] = useState("");
  const memories = habits.filter((habit) => {
    const status = evaluateHabitStatus(habit, today).status;
    return status !== "active" && (showArchived || !habit.archivedAt);
  });
  const archivedCount = habits.filter(
    (habit) => habit.status === "completed" && habit.archivedAt,
  ).length;

  async function handleArchive(
    id: string,
    action: typeof onArchive,
  ): Promise<void> {
    const result = await action(id);
    setMessage(result.error ?? "");
  }

  return (
    <section className="memory-grove" aria-labelledby="memory-grove-title">
      <div className="memory-grove-heading">
        <div>
          <p className="eyebrow">Every season leaves a story</p>
          <h2 id="memory-grove-title">Memory grove</h2>
        </div>
        {archivedCount > 0 && (
          <button
            className="text-button"
            type="button"
            aria-expanded={showArchived}
            onClick={() => setShowArchived((current) => !current)}
          >
            {showArchived ? "Hide archived" : `Show archived (${archivedCount})`}
          </button>
        )}
      </div>
      {message && (
        <p className="form-message-error" role="status">
          {message}
        </p>
      )}
      {memories.length === 0 ? (
        <p className="memory-grove-empty">
          Finished and resting plants will keep their stories here.
        </p>
      ) : (
        <ul className="memory-grove-list">
          {memories.map((habit) => {
            const status = evaluateHabitStatus(habit, today).status;
            const stage = getGrowthStage(habit, today);
            const species = PLANT_SPECIES.find(
              (item) => item.id === habit.plantSpecies,
            );
            const dates = [...habit.completions].sort();
            const dateRange = dates.length
              ? `${formatDate(dates[0])} – ${formatDate(dates[dates.length - 1])}`
              : `Started ${formatDate(habit.startDate)}`;

            return (
              <li className="memory-grove-item" key={habit.id}>
                <Plant
                  stage={stage}
                  species={habit.plantSpecies}
                  health=                  {status === "withered" ? "withered" : "healthy"}
                />
                <div className="memory-grove-copy">
                  <h3>{habit.name}</h3>
                  <p>
                    {species?.name ?? "Garden plant"} · {stage} · {status}
                  </p>
                  <p>
                    {dateRange} · {dates.length}{" "}
                    {dates.length === 1 ? "check-in" : "check-ins"}
                  </p>
                  {dates.length > 0 && (
                    <details>
                      <summary>View check-in dates</summary>
                      <ul className="memory-date-list">
                        {dates.map((date) => (
                          <li key={date}>{formatDate(date)}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
                {status === "completed" &&
                  (habit.archivedAt ? (
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => void handleArchive(habit.id, onRestore)}
                    >
                      Restore
                    </button>
                  ) : (
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => void handleArchive(habit.id, onArchive)}
                    >
                      Archive
                    </button>
                  ))}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
