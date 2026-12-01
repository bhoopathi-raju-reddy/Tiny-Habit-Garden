import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { PLANT_SPECIES } from "../logic/constants";
import {
  calculateStreak,
  isCompletedOn,
} from "../logic/habits";
import {
  calculateSavingsPetals,
  evaluateHabitStatus,
  getGrowthStage,
  getHealthState,
  getNextMilestone,
  getPlantOrnaments,
  type TimeOfDaySlot,
} from "../logic/gardenLogic";
import type { GardenHabit } from "../logic/types";
import {
  clampCamera,
  fitToView,
  getNextZoomScale,
  screenToWorld,
  zoomCameraAtPoint,
  type GardenMapCamera,
  type GardenMapPoint,
  type GardenMapViewport,
} from "./camera";
import { GARDEN_MAP_CONFIG } from "./config";
import GardenMapCanvas from "./GardenMapCanvas";
import {
  DEFAULT_GARDEN_MAP_LAYOUT,
  getHabitPlotAssignments,
  getSlotAt,
  type GardenMapPlot,
} from "./layout";
import {
  getGardenMapWorldSize,
  type GardenMapVisualPlant,
} from "./renderer";

type GardenMapProps = {
  habits: GardenHabit[];
  today: string;
  timeOfDay: TimeOfDaySlot;
  onPlantFirstHabit: () => void;
  onToggleToday: (habitId: string) => void | Promise<void>;
  onRenderError: (message: string) => void;
};

type ActivePointer = GardenMapPoint & { pointerId: number };

type PanGesture = {
  kind: "pan";
  pointerId: number;
  start: GardenMapPoint;
  camera: GardenMapCamera;
  moved: boolean;
};

type PinchGesture = {
  kind: "pinch";
  pointerIds: [number, number];
  distance: number;
  anchor: GardenMapPoint;
  worldAnchor: GardenMapPoint;
  camera: GardenMapCamera;
  scale: number;
};

type MapGesture = PanGesture | PinchGesture | null;

const EMPTY_VIEWPORT: GardenMapViewport = { width: 0, height: 0 };
const MAX_ZOOM = GARDEN_MAP_CONFIG.zoomLevels[
  GARDEN_MAP_CONFIG.zoomLevels.length - 1
]!;

function getPointerPoint(
  event:
    | PointerEvent<HTMLDivElement>
    | MouseEvent<HTMLDivElement>,
): GardenMapPoint {
  const bounds = event.currentTarget.getBoundingClientRect();
  return {
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top,
  };
}

function getPlotAtPoint(
  point: GardenMapPoint,
  camera: GardenMapCamera,
): GardenMapPlot | null {
  const world = screenToWorld(point, camera);
  return getSlotAt(
    world.x / GARDEN_MAP_CONFIG.tileSize,
    world.y / GARDEN_MAP_CONFIG.tileSize,
  );
}

function getPointerDistance(
  first: GardenMapPoint,
  second: GardenMapPoint,
): number {
  return Math.hypot(second.x - first.x, second.y - first.y);
}

function getPointerMidpoint(
  first: GardenMapPoint,
  second: GardenMapPoint,
): GardenMapPoint {
  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
  };
}

function getPlotLabel(
  plot: GardenMapPlot,
  assignments: ReturnType<typeof getHabitPlotAssignments>,
): string {
  const assignment = assignments.find((item) => item.plot === plot);
  return assignment
    ? assignment.habit.name
    : `Open ${plot.tier} plot`;
}

export default function GardenMap({
  habits,
  today,
  timeOfDay,
  onPlantFirstHabit,
  onToggleToday,
  onRenderError,
}: GardenMapProps) {
  const activeHabits = useMemo(
    () =>
      habits.filter(
        (habit) => evaluateHabitStatus(habit, today).status === "active",
      ),
    [habits, today],
  );
  const assignments = useMemo(
    () => getHabitPlotAssignments(activeHabits),
    [activeHabits],
  );
  const layout = DEFAULT_GARDEN_MAP_LAYOUT;
  const worldSize = useMemo(() => getGardenMapWorldSize(layout), [layout]);
  const [viewport, setViewport] =
    useState<GardenMapViewport>(EMPTY_VIEWPORT);
  const viewportRef = useRef(viewport);
  const initialViewport = { width: 800, height: 500 };
  const [camera, setCamera] = useState<GardenMapCamera>(() =>
    fitToView(worldSize, initialViewport),
  );
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const [selectedPlot, setSelectedPlot] = useState<GardenMapPlot | null>(null);
  const [hoveredPlot, setHoveredPlot] = useState<GardenMapPlot | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const pointersRef = useRef<ActivePointer[]>([]);
  const gestureRef = useRef<MapGesture>(null);
  const viewportElementRef = useRef<HTMLDivElement>(null);

  const plants = useMemo<GardenMapVisualPlant[]>(
    () =>
      assignments.map(({ habit, plot }) => {
        const stage = getGrowthStage(habit, today);
        const health = getHealthState(habit, today);
        return {
          habit,
          plot,
          stage,
          health,
          ornaments: getPlantOrnaments(
            habit.id,
            today,
            habit.plantSpecies,
            stage,
            health,
          ),
        };
      }),
    [assignments, today],
  );
  const selectedAssignment = selectedPlot
    ? assignments.find((item) => item.plot === selectedPlot) ?? null
    : null;
  const fitCamera = () => {
    if (viewport.width <= 0 || viewport.height <= 0) return;
    const next = fitToView(worldSize, viewport);
    cameraRef.current = next;
    setCamera(next);
  };
  const zoomAt = (scale: number, anchor: GardenMapPoint) => {
    if (viewport.width <= 0 || viewport.height <= 0) return;
    const next = zoomCameraAtPoint(
      cameraRef.current,
      scale,
      anchor,
      worldSize,
      viewport,
    );
    cameraRef.current = next;
    setCamera(next);
  };

  const updateViewport = useCallback(
    (nextViewport: GardenMapViewport) => {
      const current = viewportRef.current;
      if (
        current.width === nextViewport.width &&
        current.height === nextViewport.height
      ) {
        return;
      }

      viewportRef.current = nextViewport;
      setViewport(nextViewport);
      const nextCamera =
        current.width <= 0 || current.height <= 0
          ? fitToView(worldSize, nextViewport)
          : clampCamera(cameraRef.current, worldSize, nextViewport);
      cameraRef.current = nextCamera;
      setCamera(nextCamera);
    },
    [worldSize],
  );
  const handleNativeWheel = useCallback(
    (event: WheelEvent) => {
      event.preventDefault();
      const element = viewportElementRef.current;
      const currentViewport = viewportRef.current;
      if (
        !element ||
        currentViewport.width <= 0 ||
        currentViewport.height <= 0
      ) {
        return;
      }

      const bounds = element.getBoundingClientRect();
      const direction = event.deltaY < 0 ? 1 : -1;
      const next = zoomCameraAtPoint(
        cameraRef.current,
        getNextZoomScale(cameraRef.current.scale, direction),
        {
          x: event.clientX - bounds.left,
          y: event.clientY - bounds.top,
        },
        worldSize,
        currentViewport,
      );
      cameraRef.current = next;
      setCamera(next);
    },
    [worldSize],
  );
  useEffect(() => {
    const element = viewportElementRef.current;
    if (!element) return;
    element.addEventListener("wheel", handleNativeWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleNativeWheel);
  }, [handleNativeWheel]);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const point = getPointerPoint(event);
    const pointer: ActivePointer = { ...point, pointerId: event.pointerId };
    pointersRef.current = [
      ...pointersRef.current.filter((item) => item.pointerId !== event.pointerId),
      pointer,
    ];
    event.currentTarget.setPointerCapture(event.pointerId);

    if (pointersRef.current.length >= 2) {
      const [first, second] = pointersRef.current;
      const anchor = getPointerMidpoint(first!, second!);
      const currentCamera = cameraRef.current;
      gestureRef.current = {
        kind: "pinch",
        pointerIds: [first!.pointerId, second!.pointerId],
        distance: Math.max(1, getPointerDistance(first!, second!)),
        anchor,
        worldAnchor: screenToWorld(anchor, currentCamera),
        camera: currentCamera,
        scale: currentCamera.scale,
      };
      setHoveredPlot(null);
      return;
    }

    gestureRef.current = {
      kind: "pan",
      pointerId: event.pointerId,
      start: point,
      camera: cameraRef.current,
      moved: false,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const point = getPointerPoint(event);
    const pointer = pointersRef.current.find(
      (item) => item.pointerId === event.pointerId,
    );
    if (pointer) {
      pointer.x = point.x;
      pointer.y = point.y;
    }

    const gesture = gestureRef.current;
    if (
      gesture?.kind === "pan" &&
      gesture.pointerId === event.pointerId
    ) {
      const delta = {
        x: point.x - gesture.start.x,
        y: point.y - gesture.start.y,
      };
      if (Math.hypot(delta.x, delta.y) > 4) gesture.moved = true;
      if (gesture.moved && viewport.width > 0 && viewport.height > 0) {
        const next = clampCamera(
          {
            ...gesture.camera,
            offsetX: gesture.camera.offsetX + delta.x,
            offsetY: gesture.camera.offsetY + delta.y,
          },
          worldSize,
          viewport,
        );
        cameraRef.current = next;
        setCamera(next);
      }
      setHoveredPlot(getPlotAtPoint(point, cameraRef.current));
      return;
    }

    if (
      gesture?.kind === "pinch" &&
      gesture.pointerIds.includes(event.pointerId)
    ) {
      const first = pointersRef.current.find(
        (item) => item.pointerId === gesture.pointerIds[0],
      );
      const second = pointersRef.current.find(
        (item) => item.pointerId === gesture.pointerIds[1],
      );
      if (!first || !second || viewport.width <= 0 || viewport.height <= 0) {
        return;
      }

      const midpoint = getPointerMidpoint(first, second);
      const distance = getPointerDistance(first, second);
      const minimumScale = fitToView(worldSize, viewport).scale;
      const nextScale = Math.min(
        MAX_ZOOM,
        Math.max(minimumScale, gesture.scale * (distance / gesture.distance)),
      );
      const next = clampCamera(
        {
          scale: nextScale,
          offsetX: midpoint.x - gesture.worldAnchor.x * nextScale,
          offsetY: midpoint.y - gesture.worldAnchor.y * nextScale,
        },
        worldSize,
        viewport,
      );
      cameraRef.current = next;
      setCamera(next);
      return;
    }

    setHoveredPlot(getPlotAtPoint(point, cameraRef.current));
  }

  function finishPointer(
    event: PointerEvent<HTMLDivElement>,
    cancelled = false,
  ) {
    const gesture = gestureRef.current;
    const point = getPointerPoint(event);
    if (
      !cancelled &&
      gesture?.kind === "pan" &&
      gesture.pointerId === event.pointerId &&
      !gesture.moved
    ) {
      const plot = getPlotAtPoint(point, cameraRef.current);
      setSelectedPlot(plot);
      setAnnouncement(
        plot
          ? `${getPlotLabel(plot, assignments)} selected.`
          : "No garden plot at this position.",
      );
    }

    pointersRef.current = pointersRef.current.filter(
      (item) => item.pointerId !== event.pointerId,
    );
    if (
      gesture?.kind === "pinch" &&
      gesture.pointerIds.includes(event.pointerId)
    ) {
      const remaining = pointersRef.current[0];
      gestureRef.current = remaining
        ? {
            kind: "pan",
            pointerId: remaining.pointerId,
            start: { x: remaining.x, y: remaining.y },
            camera: cameraRef.current,
            moved: true,
          }
        : null;
    } else {
      gestureRef.current = null;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handleDoubleClick(event: MouseEvent<HTMLDivElement>) {
    const point = getPointerPoint(event);
    zoomAt(getNextZoomScale(cameraRef.current.scale, 1), point);
  }

  function handleMapKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "0") {
      event.preventDefault();
      fitCamera();
      return;
    }

    if (["+", "=", "-"].includes(event.key)) {
      event.preventDefault();
      const direction = event.key === "-" ? -1 : 1;
      zoomAt(
        getNextZoomScale(cameraRef.current.scale, direction),
        { x: viewport.width / 2, y: viewport.height / 2 },
      );
      return;
    }

    const panKeys: Record<string, GardenMapPoint> = {
      ArrowLeft: { x: 40, y: 0 },
      ArrowRight: { x: -40, y: 0 },
      ArrowUp: { x: 0, y: 40 },
      ArrowDown: { x: 0, y: -40 },
    };
    const delta = panKeys[event.key];
    if (!delta) return;
    event.preventDefault();
    if (viewport.width <= 0 || viewport.height <= 0) return;
    const next = clampCamera(
      {
        ...cameraRef.current,
        offsetX: cameraRef.current.offsetX + delta.x,
        offsetY: cameraRef.current.offsetY + delta.y,
      },
      worldSize,
      viewport,
    );
    cameraRef.current = next;
    setCamera(next);
  }

  const selectedPlant = plants.find(
    (plant) => plant.plot === selectedPlot,
  );

  return (
    <div
      className="garden-map"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        const selectionHasFocus = event.target instanceof Element &&
          event.target.closest(".garden-map-selection");
        setSelectedPlot(null);
        setHoveredPlot(null);
        setAnnouncement("Garden map selection cleared.");
        if (selectionHasFocus) viewportElementRef.current?.focus();
      }}
    >
      <div
        className="garden-map-toolbar"
        role="group"
        aria-label="Garden map controls"
      >
        <button
          type="button"
          className="garden-map-control"
          aria-label="Zoom out"
          disabled={getNextZoomScale(camera.scale, -1) === camera.scale}
          onClick={() =>
            zoomAt(
              getNextZoomScale(camera.scale, -1),
              { x: viewport.width / 2, y: viewport.height / 2 },
            )
          }
        >
          −
        </button>
        <span className="garden-map-zoom" aria-live="polite">
          {Math.round(camera.scale * 100)}%
        </span>
        <button
          type="button"
          className="garden-map-control"
          aria-label="Zoom in"
          disabled={getNextZoomScale(camera.scale, 1) === camera.scale}
          onClick={() =>
            zoomAt(
              getNextZoomScale(camera.scale, 1),
              { x: viewport.width / 2, y: viewport.height / 2 },
            )
          }
        >
          +
        </button>
        <button
          type="button"
          className="garden-map-control garden-map-fit"
          onClick={fitCamera}
        >
          Fit garden
        </button>
      </div>
      <p className="sr-only" id="garden-map-instructions">
        Drag to pan. Use the scroll wheel or pinch to zoom. Double-click to zoom
        in. Use arrow keys to pan, plus and minus to zoom, zero to fit the
        garden, and Escape to clear a selection.
      </p>
      <div
        className="garden-map-viewport"
        role="group"
        aria-label="Interactive top-down garden map"
        aria-describedby="garden-map-instructions"
        tabIndex={0}
        ref={viewportElementRef}
        onKeyDown={handleMapKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => finishPointer(event)}
        onPointerCancel={(event) => finishPointer(event, true)}
        onDoubleClick={handleDoubleClick}
      >
        <GardenMapCanvas
          layout={layout}
          plants={plants}
          today={today}
          camera={camera}
          timeOfDay={timeOfDay}
          selectedPlot={selectedPlot}
          hoveredPlot={hoveredPlot}
          hoverLabel={hoveredPlot ? getPlotLabel(hoveredPlot, assignments) : ""}
          onViewportChange={updateViewport}
          onRenderError={onRenderError}
        />
        {plants.length === 0 && (
          <div className="garden-map-empty-state">
            <p>Your garden is a fresh, open space.</p>
            <button
              type="button"
              className="button button-primary"
              onClick={onPlantFirstHabit}
            >
              Plant your first habit
            </button>
          </div>
        )}
      </div>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
      {selectedPlot && (
        <section
          className="garden-map-selection"
          aria-labelledby="garden-map-selection-title"
        >
          <div>
            <h3 id="garden-map-selection-title">
              {selectedAssignment?.habit.name ?? "An open garden plot"}
            </h3>
            {selectedPlant ? (
              <>
                <p>
                  {selectedPlant.habit.kind === "savings"
                    ? `Savings rose · ${calculateSavingsPetals(selectedPlant.habit, today).petals} petals · ₹${selectedPlant.habit.dailyAmount} per check-in`
                    : `${selectedPlant.stage} · ${selectedPlant.health} · ${selectedPlant.habit.plantSpecies}`}
                </p>
                <p>
                  {getNextMilestone(selectedPlant.habit, today)}{" "}
                  · {calculateStreak(selectedPlant.habit, today)}-day streak
                </p>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => void onToggleToday(selectedPlant.habit.id)}
                >
                  {isCompletedOn(selectedPlant.habit, today)
                    ? "Undo today’s check-in"
                    : "Check in today"}
                </button>
              </>
            ) : (
              <>
                <p>
                  Every open plot can hold a plant from your garden. The space
                  will stay open until you add a habit.
                </p>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={onPlantFirstHabit}
                >
                  Add a habit
                </button>
              </>
            )}
          </div>
          <button
            type="button"
            className="text-button"
            onClick={() => setSelectedPlot(null)}
          >
            Close selection
          </button>
        </section>
      )}
      <section
        className="garden-map-plant-list"
        aria-labelledby="garden-map-plant-list-title"
      >
        <h3 id="garden-map-plant-list-title">Plants in this garden</h3>
        {plants.length === 0 ? (
          <p>Your garden map is ready for its first plant.</p>
        ) : (
          <ul>
            {plants.map((plant) => (
              <li key={plant.habit.id}>
                <button
                  type="button"
                  aria-pressed={selectedPlot === plant.plot}
                  onClick={() => {
                    setSelectedPlot(plant.plot);
                    setAnnouncement(`${plant.habit.name} selected.`);
                  }}
                >
                  <strong>{plant.habit.name}</strong>
                  <span>
                    {plant.habit.kind === "savings"
                      ? `Savings rose · ${calculateSavingsPetals(plant.habit, today).petals} petals`
                      : `${PLANT_SPECIES.find((item) => item.id === plant.habit.plantSpecies)?.name ?? "Garden plant"} · ${plant.stage} · ${plant.health}`}
                  </span>
                  <span>{getNextMilestone(plant.habit, today)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
