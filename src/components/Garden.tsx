import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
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
import {
  GARDEN_SCENE_HORIZON_RATIO,
  getGardenHorizonY,
  getGardenScenePosition,
  getGardenSceneScale,
} from "../utils/gardenSceneLayout";
import type { GardenHabit } from "../logic/types";
import type { TimeOfDaySlot } from "../logic/gardenLogic";
import type { HabitActionResult } from "../hooks/useHabits";
import GardenMap from "../gardenMap/GardenMap";
import GardenExtrasDialog from "./GardenExtrasDialog";
import MemoryGrove from "./MemoryGrove";
import Plant from "./Plant";
import SavingsRose from "./SavingsRose";

type GardenProps = {
  habits: GardenHabit[];
  today: string;
  timeOfDay?: TimeOfDaySlot;
  onPlantFirstHabit: () => void;
  onToggleToday?: (habitId: string) => void | Promise<void>;
  storageOwnerId?: string | null;
  panelTitle?: string;
  allowMapView?: boolean;
  onExpand?: (trigger: HTMLButtonElement) => void;
  fullScreen?: boolean;
  onArchive?: (
    id: string,
  ) => HabitActionResult | Promise<HabitActionResult>;
  onRestore?: (
    id: string,
  ) => HabitActionResult | Promise<HabitActionResult>;
};

type GardenDisplayMode = "postcard" | "map";
type GardenDisplayPreference = {
  mode: GardenDisplayMode;
  issue: boolean;
};
const GARDEN_DISPLAY_MODE_KEY = "tiny-habit-garden:display-mode:v1";

function readGardenDisplayPreference(): GardenDisplayPreference {
  if (typeof window === "undefined") return { mode: "postcard", issue: false };
  try {
    return {
      mode:
        window.localStorage.getItem(GARDEN_DISPLAY_MODE_KEY) === "map"
          ? "map"
          : "postcard",
      issue: false,
    };
  } catch {
    return { mode: "postcard", issue: true };
  }
}

function hashString(value: string): number {
  let hash = 0;
  for (const character of value) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return hash;
}

function makeScenery(
  rowNumber: number,
  count: number,
  plantCount: number,
  width: number,
  height: number,
) {
  const scale = getGardenSceneScale(width, height);
  const horizon = getGardenHorizonY(height);
  const margin = Math.max(4, height * 0.015);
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
    const decorationHeight = (kind === "pebble" ? 5 : 13) * scale;
    const groundStart = horizon + margin;
    const groundEnd = Math.max(
      groundStart,
      height - margin - decorationHeight,
    );
    return {
      id: `${rowNumber}-${index}`,
      kind,
      left:
        Math.max(8, width * 0.015) +
        ((seed % 997) / 997) *
          Math.max(0, width - Math.max(8, width * 0.015) * 2),
      top:
        groundStart +
        (((seed >>> 4) % 997) / 997) * (groundEnd - groundStart),
      scale,
      visible,
    };
  });
}

function getPlantJitter(id: string, scale: number): CSSProperties {
  const maximum = GARDEN_RULES.gardenLayout.slotJitterPixels;
  const seed = hashString(id);
  return {
    "--plant-jitter-x": `${((seed % (maximum * 2 + 1)) - maximum) * scale}px`,
    "--plant-jitter-y": `${(((seed >>> 4) % (maximum * 2 + 1)) - maximum) * scale}px`,
    "--tooltip-offset": `${GARDEN_RULES.gardenLayout.tooltipOffsetPixels * scale}px`,
  } as CSSProperties;
}

export default function Garden({
  habits,
  today,
  timeOfDay = "afternoon",
  onPlantFirstHabit,
  onToggleToday,
  storageOwnerId = null,
  panelTitle = "Your garden",
  allowMapView = false,
  onExpand,
  fullScreen = false,
  onArchive,
  onRestore,
}: GardenProps) {
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [displayPreference, setDisplayPreference] = useState(
    readGardenDisplayPreference,
  );
  const [mapError, setMapError] = useState("");
  const sceneRef = useRef<HTMLDivElement>(null);
  const [sceneSize, setSceneSize] = useState({ width: 0, height: 0 });
  const activeHabits = habits.filter(
    (habit) => evaluateHabitStatus(habit, today).status === "active",
  );
  const selectedHabit = activeHabits.find(
    (habit) => habit.id === selectedHabitId,
  );
  const layout = getGardenLayout(activeHabits);
  const sceneWidth = sceneSize.width || 800;
  const sceneHeight = sceneSize.height || 330;
  const sceneScale = getGardenSceneScale(sceneWidth, sceneHeight);
  const displayMode = allowMapView ? displayPreference.mode : "postcard";

  useEffect(() => {
    if (!allowMapView) return;
    try {
      window.localStorage.setItem(
        GARDEN_DISPLAY_MODE_KEY,
        displayPreference.mode,
      );
      if (displayPreference.issue) {
        setDisplayPreference((current) => ({ ...current, issue: false }));
      }
    } catch {
      setDisplayPreference((current) => ({ ...current, issue: true }));
    }
  }, [allowMapView, displayPreference.mode]);

  const handleMapRenderError = useCallback((message: string) => {
    setMapError(message);
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || typeof ResizeObserver === "undefined") return;

    const measureScene = () => {
      const bounds = scene.getBoundingClientRect();
      setSceneSize((current) =>
        current.width === bounds.width && current.height === bounds.height
          ? current
          : { width: bounds.width, height: bounds.height },
      );
    };
    const observer = new ResizeObserver(measureScene);
    observer.observe(scene);
    measureScene();
    return () => observer.disconnect();
  }, []);

  function renderPlant(
    habit: GardenHabit,
    rowNumber: number,
    slotIndex: number,
    slotCount: number,
  ) {
    const position = getGardenScenePosition(
      sceneWidth,
      sceneHeight,
      rowNumber,
      slotIndex,
      slotCount,
    );
    const artWidth = habit.kind === "savings" ? 80 : 64;
    const baseOffset = habit.kind === "savings" ? 12 : 4;
    const tooltipWidth = Math.min(220, sceneWidth * 0.8);
    const tooltipAlignment =
      position.x < tooltipWidth / 2 + 8
        ? "garden-plant-tooltip-left"
        : position.x > sceneWidth - tooltipWidth / 2 - 8
          ? "garden-plant-tooltip-right"
          : "garden-plant-tooltip-center";
    const tooltipPlacement =
      position.y <
      getGardenHorizonY(sceneHeight) +
        (sceneHeight - getGardenHorizonY(sceneHeight)) * 0.48
        ? "garden-plant-tooltip-below"
        : "garden-plant-tooltip-above";
    const stage = getGrowthStage(habit, today);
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
        style={{
          ...getPlantJitter(habit.id, position.scale),
          left: `${position.x}px`,
          top: 0,
          width: `${artWidth * position.scale}px`,
          "--plant-foot-offset": `${baseOffset * position.scale}px`,
        } as CSSProperties}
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
        <span
          className={`garden-plant-tooltip ${tooltipAlignment} ${tooltipPlacement}`}
          aria-hidden="true"
        >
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
          {allowMapView && (
            <div className="garden-view-switch" role="group" aria-label="Garden view">
              <button
                type="button"
                aria-pressed={displayMode === "postcard"}
                onClick={() => {
                  setMapError("");
                  setDisplayPreference((current) => ({
                    ...current,
                    mode: "postcard",
                  }));
                }}
              >
                Postcard
              </button>
              <button
                type="button"
                aria-pressed={displayMode === "map"}
                onClick={() => {
                  setMapError("");
                  setDisplayPreference((current) => ({
                    ...current,
                    mode: "map",
                  }));
                }}
              >
                Map
              </button>
            </div>
          )}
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
      {allowMapView && displayPreference.issue && (
        <p className="garden-view-notice" role="status">
          This view choice may not stay saved in this browser.
        </p>
      )}
      {displayMode === "map" ? (
        mapError ? (
          <div className="garden-map-fallback" role="alert">
            <div>
              <strong>Your saved garden is safe.</strong>
              <p>
                The map could not be displayed. You can keep using the postcard
                garden.
              </p>
              <details>
                <summary>More about this display issue</summary>
                <p>{mapError}</p>
              </details>
            </div>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                setMapError("");
                setDisplayPreference((current) => ({
                  ...current,
                  mode: "postcard",
                }));
              }}
            >
              Show postcard garden
            </button>
          </div>
        ) : onToggleToday ? (
          <GardenMap
            habits={activeHabits}
            today={today}
            timeOfDay={timeOfDay}
            storageOwnerId={storageOwnerId}
            onPlantFirstHabit={onPlantFirstHabit}
            onToggleToday={onToggleToday}
            onRenderError={handleMapRenderError}
          />
        ) : (
          <p className="garden-map-fallback" role="status">
            Check-ins are unavailable in this garden view.
          </p>
        )
      ) : (
        <div
          className="garden-scene"
          role="group"
          aria-label={
            activeHabits.length === 0
              ? "Empty garden scene, ready for your first plant"
              : `Garden scene with ${activeHabits.length} ${
                  activeHabits.length === 1 ? "plant" : "plants"
                }`
          }
          data-plant-count={activeHabits.length}
          data-layout-ready={sceneSize.width > 0}
          ref={sceneRef}
          style={{
            "--garden-horizon":
              sceneSize.width > 0
                ? `${getGardenHorizonY(sceneHeight)}px`
                : `${GARDEN_SCENE_HORIZON_RATIO * 100}%`,
            "--garden-scene-scale": sceneScale,
          } as CSSProperties}
        >
          <div className="garden-sky" aria-hidden="true">
            <span className="garden-cloud garden-cloud-one" />
            <span className="garden-cloud garden-cloud-two" />
          </div>
          <div className="garden-ground" aria-hidden="true" />
          <div className="garden-scenery" aria-hidden="true">
            {layout.rows.flatMap((row) =>
              makeScenery(
                row.rowNumber,
                row.sceneryCount,
                activeHabits.length,
                sceneWidth,
                sceneHeight,
              )
                .filter((decoration) => decoration.visible)
                .map((decoration) => (
                  <span
                    className={`garden-decoration garden-decoration-${decoration.kind}`}
                    key={decoration.id}
                    style={{
                      left: `${decoration.left}px`,
                      top: `${decoration.top}px`,
                      "--garden-decoration-scale": decoration.scale,
                    } as CSSProperties}
                  />
                )),
            )}
          </div>
          <div className="garden-rows">
          {layout.rows.map((row) => {
            const overflowItems =
              row.rowNumber === 1 ? layout.overflow : [];
            const displayedPlants = [
              ...row.slots.flatMap(({ habit }, index) =>
                habit ? [{ habit, slotIndex: index }] : [],
              ),
              ...overflowItems.map((habit, index) => ({
                habit,
                slotIndex: row.slotsPerRow + index,
              })),
            ];
            const displaySlotCount = overflowItems.length
              ? row.slotsPerRow + overflowItems.length
              : row.slotsPerRow;
            const rowPosition = getGardenScenePosition(
              sceneWidth,
              sceneHeight,
              row.rowNumber,
              0,
              displaySlotCount,
            );

            return (
              <div
                className="garden-row"
                key={row.rowNumber}
                style={{
                  top: `${rowPosition.y}px`,
                  zIndex: 8 - row.rowNumber,
                }}
                role="group"
                aria-label={`Garden row ${row.rowNumber}`}
              >
                <div className="garden-row-plants">
                  {displayedPlants.map(({ habit, slotIndex }) =>
                    renderPlant(
                      habit,
                      row.rowNumber,
                      slotIndex,
                      displaySlotCount,
                    ),
                  )}
                </div>
              </div>
            );
          })}
          </div>
          {layout.overflow.length > 0 && (
            <p className="garden-overflow-note" role="status">
              A few older plants are growing beyond the usual rows. Their
              places are still safe.
            </p>
          )}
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
      )}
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
