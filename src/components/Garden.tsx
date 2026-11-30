import { useState, type CSSProperties } from "react";
import { GARDEN_RULES, PLANT_SPECIES } from "../logic/constants";
import {
  evaluateHabitStatus,
  getPlantOrnaments,
  getHealthState,
  getGrowthStage,
  getNextMilestone,
} from "../logic/gardenLogic";
import { isPlantResting } from "../logic/habits";
import { getGardenLayout } from "../logic/gardenLayout";
import type { GardenHabit } from "../logic/types";
import type { HabitActionResult } from "../hooks/useHabits";
import GardenExtrasDialog from "./GardenExtrasDialog";
import MemoryGrove from "./MemoryGrove";
import Plant from "./Plant";
import SavingsRose from "./SavingsRose";

type GardenProps = {
  habits: GardenHabit[];
  growthTotals: Record<string, number>;
  today: string;
  onPlantFirstHabit: () => void;
  panelTitle?: string;
  onExpand?: (trigger: HTMLButtonElement) => void;
  fullScreen?: boolean;
  onArchive?: (
    id: string,
  ) => HabitActionResult | Promise<HabitActionResult>;
  onRestore?: (
    id: string,
  ) => HabitActionResult | Promise<HabitActionResult>;
};

function hashString(value: string): number {
  let hash = 0;
  for (const character of value) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return hash;
}

function makeScenery(rowNumber: number, count: number, plantCount: number) {
  return Array.from({ length: count }, (_, index) => {
    const seed = hashString(`${rowNumber}:${index}:garden`);
    const sceneryKind = ["grass", "pebble", "flower"][seed % 3];
    const flowerThreshold = 3 + Math.floor((rowNumber - 1) / 2) * 3;
    const visible =
      plantCount > 0 ||
      (rowNumber === 1 &&
        (index % 4 === 0 || index === 5 || index === 10));
    const kind =
      plantCount === 0
        ? rowNumber === 1 && index % 5 === 0
          ? "grass"
          : "pebble"
        : sceneryKind === "flower" && plantCount < flowerThreshold
          ? "pebble"
          : sceneryKind;
    return {
      id: `${rowNumber}-${index}`,
      kind,
      left: seed % 100,
      bottom: (seed >>> 4) % 18,
      visible,
    };
  });
}

function getPlantJitter(id: string): CSSProperties {
  const maximum = GARDEN_RULES.gardenLayout.slotJitterPixels;
  const seed = hashString(id);
  return {
    "--plant-jitter-x": `${(seed % (maximum * 2 + 1)) - maximum}px`,
    "--plant-jitter-y": `${((seed >>> 4) % (maximum * 2 + 1)) - maximum}px`,
    "--tooltip-offset": `${GARDEN_RULES.gardenLayout.tooltipOffsetPixels}px`,
  } as CSSProperties;
}

export default function Garden({
  habits,
  growthTotals,
  today,
  onPlantFirstHabit,
  panelTitle = "Your garden",
  onExpand,
  fullScreen = false,
  onArchive,
  onRestore,
}: GardenProps) {
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const activeHabits = habits.filter(
    (habit) => evaluateHabitStatus(habit, today).status === "active",
  );
  const selectedHabit = activeHabits.find(
    (habit) => habit.id === selectedHabitId,
  );
  const layout = getGardenLayout(activeHabits);

  function renderPlant(habit: GardenHabit) {
    const stage = getGrowthStage(
      {
        ...habit,
        growthTotal: Math.max(habit.growthTotal, growthTotals[habit.id] ?? 0),
      },
      today,
    );
    const health = getHealthState(habit, today);
    const ornaments = getPlantOrnaments(
      habit.id,
      today,
      habit.plantSpecies,
      stage,
      health,
    );
    const milestone = getNextMilestone(habit, today);
    const resting = isPlantResting(habit, today);
    const detailsId = `garden-plant-details-${habit.id}`;

    return (
      <button
        className="garden-plant"
        key={habit.id}
        type="button"
        style={getPlantJitter(habit.id)}
        aria-label={
          habit.kind === "savings"
            ? `${habit.name}, savings rose. ${milestone}`
            : `${habit.name}, ${health} health. ${milestone}`
        }
        aria-expanded={selectedHabitId === habit.id}
        aria-controls={
          selectedHabitId === habit.id ? detailsId : undefined
        }
        title={
          habit.kind === "savings"
            ? `${habit.name} · ${milestone}`
            : `${habit.name} · ${health} · ${milestone}`
        }
        onClick={() =>
          setSelectedHabitId((current) =>
            current === habit.id ? null : habit.id,
          )
        }
      >
        {habit.kind === "savings" ? (
          <SavingsRose habit={habit} today={today} compact />
        ) : (
          <Plant
            stage={stage}
            species={habit.plantSpecies}
            health={health}
            resting={resting}
            ornaments={ornaments}
          />
        )}
        <span className="garden-plant-name">{habit.name}</span>
        <span className="garden-plant-tooltip" aria-hidden="true">
          <strong>{habit.name}</strong>
          <span>
            {habit.kind === "savings" ? milestone : `${health} · ${milestone}`}
          </span>
        </span>
      </button>
    );
  }

  return (
    <section className="panel garden-panel" aria-labelledby="garden-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">A little green space</p>
          <h2 id="garden-title">{panelTitle}</h2>
        </div>
        <div className="garden-heading-actions">
          <span className="garden-count">
            {activeHabits.length}{" "}
            {activeHabits.length === 1 ? "plant" : "plants"}
          </span>
          {onExpand && (
            <button
              className="pane-expand-button"
              type="button"
              aria-label="Expand garden to full screen"
              onClick={(event) => onExpand(event.currentTarget)}
            >
              Expand
            </button>
          )}
        </div>
      </div>
      <div className="garden-scene" data-plant-count={activeHabits.length}>
        <div className="garden-sky" aria-hidden="true">
          <span className="garden-cloud garden-cloud-one" />
          <span className="garden-cloud garden-cloud-two" />
        </div>
        <div className="garden-bed">
          <div className="garden-rows">
            {layout.rows.map((row) => {
              const rowStyle = {
                "--garden-scale": row.scale,
                "--garden-slot-count": row.slotCount,
                "--garden-overlap": `${row.overlap}px`,
                zIndex: 8 - row.rowNumber,
              } as CSSProperties;

              return (
                <div
                  className="garden-row"
                  key={row.rowNumber}
                  style={rowStyle}
                  aria-label={`Garden row ${row.rowNumber}`}
                >
                  <div className="garden-row-scenery" aria-hidden="true">
                    {makeScenery(
                      row.rowNumber,
                      row.sceneryCount,
                      activeHabits.length,
                    ).map(
                      (decoration) => decoration.visible && (
                        <span
                          className={`garden-decoration garden-decoration-${decoration.kind}`}
                          key={decoration.id}
                          style={{
                            left: `${decoration.left}%`,
                            bottom: `${decoration.bottom}px`,
                          }}
                        />
                      ),
                    )}
                  </div>
                  <div className="garden-row-plants">
                    {row.slots.map(({ slotIndex, habit }) => {
                      if (!habit) {
                        return (
                          <span
                            className="garden-empty-slot"
                            key={`empty-${row.rowNumber}-${slotIndex}`}
                            aria-hidden="true"
                          />
                        );
                      }
                      return renderPlant(habit);
                    })}
                  </div>
                </div>
              );
            })}
            {layout.overflow.length > 0 && (
              <div className="garden-overflow-row">
                <p>
                  A few older plants are growing beyond the usual rows. Their
                  places are still safe.
                </p>
                <div>{layout.overflow.map(renderPlant)}</div>
              </div>
            )}
          </div>
        </div>
        {activeHabits.length === 0 && (
          <div className="garden-empty-message" role="status">
            <p>Your garden is waiting for its first plant</p>
            <button
              className="button button-primary"
              type="button"
              onClick={onPlantFirstHabit}
            >
              Plant your first habit
            </button>
          </div>
        )}
      </div>
      {selectedHabit && (
        <section
          className="garden-plant-details"
          id={`garden-plant-details-${selectedHabit.id}`}
          aria-labelledby={`garden-plant-title-${selectedHabit.id}`}
        >
          <div>
            <h3 id={`garden-plant-title-${selectedHabit.id}`}>
              {selectedHabit.name}
            </h3>
            <p>
              {selectedHabit.kind === "savings"
                ? `Savings rose · ₹${selectedHabit.dailyAmount} per check-in`
                : `${getHealthState(selectedHabit, today)} · ${getGrowthStage(selectedHabit, today)} · ${
                    PLANT_SPECIES.find(
                      (item) => item.id === selectedHabit.plantSpecies,
                    )?.name ?? "Garden plant"
                  }`}
            </p>
            <p>{getNextMilestone(selectedHabit, today)}</p>
          </div>
          <button
            className="text-button"
            type="button"
            onClick={() => setSelectedHabitId(null)}
          >
            Close details
          </button>
        </section>
      )}
      <p className="garden-caption">
        Every little check-in helps your garden grow.
      </p>
      {fullScreen && onArchive && onRestore && (
        <MemoryGrove
          habits={habits}
          today={today}
          onArchive={onArchive}
          onRestore={onRestore}
        />
      )}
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
