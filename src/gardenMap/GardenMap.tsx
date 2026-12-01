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
  DECOR_CATALOG,
  getDecorPiece,
  type DecorGroup,
  type DecorPieceId,
} from "../decor/catalog";
import { DECOR_CONFIG } from "../decor/config";
import {
  EMPTY_DECOR_HISTORY,
  recordDecorChange,
  redoDecorChange,
  undoDecorChange,
  type DecorHistory,
} from "../decor/history";
import {
  getDecorationStorageKey,
  readDecorations,
  writeDecorations,
} from "../decor/storage";
import {
  erasePieceAt,
  getChangedPieceTiles,
  placePiece,
  sanitizeSignpostLabel,
  validateErasure,
  validatePlacement,
  type PlacedPiece,
} from "../decor/placement";
import { interpolatePaintTiles } from "../decor/paint";
import {
  getDecorVariant,
  getDecorVariants,
  updateDecorVariants,
  type DecorTile,
  type DecorVariant,
} from "../decor/shapes";
import {
  clampCamera,
  fitToView,
  getNextZoomScale,
  screenToWorld,
  worldToScreen,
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
  storageOwnerId?: string | null;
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

type PaintGesture = {
  kind: "paint";
  pointerId: number;
  lastTile: DecorTile;
  before: PlacedPiece[];
  tool: "place" | "erase";
  allowDrag: boolean;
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

type MapGesture = PanGesture | PaintGesture | PinchGesture | null;
type DecorTool = "hand" | "place" | "erase";

const EMPTY_VIEWPORT: GardenMapViewport = { width: 0, height: 0 };
const EMPTY_DECOR_VARIANTS: ReadonlyMap<string, DecorVariant> = new Map();
const MAX_ZOOM = GARDEN_MAP_CONFIG.zoomLevels[
  GARDEN_MAP_CONFIG.zoomLevels.length - 1
]!;
const DECOR_GROUPS: readonly { id: DecorGroup; label: string }[] = [
  { id: "paths-water", label: "Paths and water" },
  { id: "fences-hedges", label: "Fences and hedges" },
  { id: "props", label: "Props" },
];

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

function getTileAtPoint(
  point: GardenMapPoint,
  camera: GardenMapCamera,
): DecorTile {
  const world = screenToWorld(point, camera);
  return {
    x: Math.floor(world.x / GARDEN_MAP_CONFIG.tileSize),
    y: Math.floor(world.y / GARDEN_MAP_CONFIG.tileSize),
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
  storageOwnerId = null,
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
  const storageKey = getDecorationStorageKey(storageOwnerId);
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
  const [decorating, setDecorating] = useState(false);
  const [decorTool, setDecorTool] = useState<DecorTool>("hand");
  const [selectedPieceId, setSelectedPieceId] =
    useState<DecorPieceId>("stone-path");
  const [decorationState, setDecorationState] = useState<{
    key: string;
    pieces: PlacedPiece[];
    dirty: boolean;
  }>(() => ({ key: storageKey, pieces: [], dirty: false }));
  const decorations = decorationState.key === storageKey
    ? decorationState.pieces
    : [];
  const decorationsRef = useRef(decorations);
  decorationsRef.current = decorations;
  const [variantState, setVariantState] = useState<{
    key: string;
    variants: ReadonlyMap<string, DecorVariant>;
  }>(() => ({ key: storageKey, variants: EMPTY_DECOR_VARIANTS }));
  const decorationVariants = variantState.key === storageKey
    ? variantState.variants
    : EMPTY_DECOR_VARIANTS;
  const variantsRef = useRef(decorationVariants);
  variantsRef.current = decorationVariants;
  const [decorationStorageIssueState, setDecorationStorageIssueState] =
    useState<{ key: string; message: string | null }>(() => ({
      key: storageKey,
      message: null,
    }));
  const decorationStorageIssue =
    decorationStorageIssueState.key === storageKey
      ? decorationStorageIssueState.message
      : null;
  const [blockedStorageKey, setBlockedStorageKey] = useState<string | null>(
    null,
  );
  const persistenceRef = useRef({
    state: decorationState,
    blockedStorageKey,
  });
  persistenceRef.current = { state: decorationState, blockedStorageKey };
  const [dirtyTiles, setDirtyTiles] = useState<DecorTile[]>([]);
  const [cursorTile, setCursorTile] = useState<DecorTile | null>(null);
  const [tileMessage, setTileMessage] = useState("");
  const [history, setHistory] = useState<DecorHistory>(EMPTY_DECOR_HISTORY);
  const [clearConfirmationOpen, setClearConfirmationOpen] = useState(false);
  const [editingSignpostId, setEditingSignpostId] = useState<string | null>(null);
  const [signpostDraft, setSignpostDraft] = useState("");
  const [signpostMessage, setSignpostMessage] = useState("");
  const pointersRef = useRef<ActivePointer[]>([]);
  const gestureRef = useRef<MapGesture>(null);
  const viewportElementRef = useRef<HTMLDivElement>(null);
  const clearDialogRef = useRef<HTMLDialogElement>(null);
  const clearButtonRef = useRef<HTMLButtonElement>(null);
  const undoButtonRef = useRef<HTMLButtonElement>(null);
  const signpostInputRef = useRef<HTMLInputElement>(null);
  const clearDialogWasOpenRef = useRef(false);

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

  function updateDecorations(
    next: PlacedPiece[],
    changedTiles: readonly DecorTile[],
  ): void {
    const variants = updateDecorVariants(
      variantsRef.current,
      next,
      changedTiles,
    );
    decorationsRef.current = next;
    variantsRef.current = variants;
    setDecorationState({ key: storageKey, pieces: next, dirty: true });
    setVariantState({ key: storageKey, variants });
    setDirtyTiles([...changedTiles]);
  }

  function applyDecorationAt(
    tile: DecorTile,
    tool: "place" | "erase",
    recordHistory = true,
  ): boolean {
    const before = decorationsRef.current;
    let next: PlacedPiece[];
    let announcementText: string;
    let createdSignpostId: string | null = null;

    if (tool === "place") {
      const result = placePiece(
        before,
        selectedPieceId,
        tile.x,
        tile.y,
        crypto.randomUUID(),
        "",
        layout,
      );
      if (!result.ok) {
        setTileMessage(result.reason);
        if (recordHistory) setAnnouncement(result.reason);
        return false;
      }
      next = result.pieces;
      const name = result.operation === "overlay"
        ? result.placedPiece.pieceId === "fence"
          ? "Gate"
          : "Bridge"
        : getDecorPiece(result.placedPiece.pieceId)?.name ?? "Decoration";
      announcementText =
        `${name} placed at column ${tile.x + 1}, row ${tile.y + 1}.`;
      if (
        result.operation === "place" &&
        result.placedPiece.pieceId === "signpost"
      ) {
        createdSignpostId = result.placedPiece.id;
      }
    } else {
      const eraseValidation = validateErasure(before, tile.x, tile.y);
      if (!eraseValidation.valid) {
        setTileMessage(eraseValidation.reason);
        if (recordHistory) setAnnouncement(eraseValidation.reason);
        return false;
      }
      next = erasePieceAt(before, tile.x, tile.y);
      if (next.length === before.length) {
        setTileMessage("There is nothing to erase on this tile.");
        if (recordHistory) {
          setAnnouncement("There is nothing to erase on this tile.");
        }
        return false;
      }
      const erased = before.find((piece) =>
        !next.some((remaining) => remaining.id === piece.id)
      );
      const name = erased
        ? getDecorPiece(erased.pieceId)?.name ?? "Decoration"
        : "Decoration";
      announcementText =
        `${name} erased at column ${tile.x + 1}, row ${tile.y + 1}.`;
    }

    const changedTiles = getChangedPieceTiles(before, next);
    if (changedTiles.length === 0) return false;
    if (recordHistory) {
      setHistory((current) => recordDecorChange(current, before, next));
      setAnnouncement(announcementText);
    }
    updateDecorations(next, changedTiles);
    setTileMessage("");
    if (createdSignpostId && recordHistory) {
      setEditingSignpostId(createdSignpostId);
      setSignpostDraft("");
      setSignpostMessage("");
    }
    return true;
  }

  function finishPaintStroke(stroke: PaintGesture): void {
    const after = decorationsRef.current;
    const changedTiles = getChangedPieceTiles(stroke.before, after);
    if (changedTiles.length === 0) return;
    setHistory((current) =>
      recordDecorChange(current, stroke.before, after)
    );
    const lastTile = stroke.lastTile;
    const name = stroke.tool === "erase"
      ? "Decoration stroke erased"
      : getDecorPiece(selectedPieceId)?.name ?? "Decoration";
    setAnnouncement(
      `${name} at column ${lastTile.x + 1}, row ${lastTile.y + 1}.`,
    );
    const previousIds = new Set(stroke.before.map((piece) => piece.id));
    const newSignposts = after.filter((piece) =>
      piece.pieceId === "signpost" && !previousIds.has(piece.id)
    );
    if (newSignposts.length === 1 && changedTiles.length === 1) {
      setEditingSignpostId(newSignposts[0]!.id);
      setSignpostDraft("");
      setSignpostMessage("");
    }
  }

  function restoreDecorationSnapshot(next: PlacedPiece[]): void {
    const changedTiles = getChangedPieceTiles(
      decorationsRef.current,
      next,
    );
    updateDecorations(next, changedTiles);
  }

  function undoDecorations(): void {
    const result = undoDecorChange(history, decorationsRef.current);
    if (!result) {
      setAnnouncement("There are no decoration changes to undo.");
      return;
    }
    setHistory(result.history);
    restoreDecorationSnapshot(result.pieces);
    setAnnouncement("The last decoration change was undone.");
  }

  function redoDecorations(): void {
    const result = redoDecorChange(history, decorationsRef.current);
    if (!result) {
      setAnnouncement("There are no decoration changes to redo.");
      return;
    }
    setHistory(result.history);
    restoreDecorationSnapshot(result.pieces);
    setAnnouncement("The decoration change was restored.");
  }

  function clearDecorations(): void {
    const before = decorationsRef.current;
    const next: PlacedPiece[] = [];
    if (before.length > 0) {
      setHistory((current) => recordDecorChange(current, before, next));
      restoreDecorationSnapshot(next);
      setAnnouncement("All decorations cleared. You can undo this change.");
    }
    setClearConfirmationOpen(false);
  }

  function saveSignpostLabel(): void {
    if (
      signpostDraft.trim().length > DECOR_CONFIG.maxSignpostLabelLength
    ) {
      setSignpostMessage(
        `Keep the signpost label to ${DECOR_CONFIG.maxSignpostLabelLength} characters or fewer.`,
      );
      return;
    }
    const before = decorationsRef.current;
    const next = before.map((piece) =>
      piece.id === editingSignpostId
        ? { ...piece, label: sanitizeSignpostLabel(signpostDraft) }
        : piece
    );
    const changedTiles = getChangedPieceTiles(before, next);
    if (changedTiles.length > 0) {
      setHistory((current) => recordDecorChange(current, before, next));
      updateDecorations(next, changedTiles);
    }
    setEditingSignpostId(null);
    setSignpostMessage("");
    setAnnouncement("Signpost label saved.");
  }

  function cancelSignpostLabel(): void {
    setEditingSignpostId(null);
    setSignpostMessage("");
    setAnnouncement("Signpost label editing cancelled.");
    viewportElementRef.current?.focus();
  }

  function enterDecorateMode(): void {
    setDecorating(true);
    setDecorTool("hand");
    setSelectedPlot(null);
    setCursorTile(
      layout.buildable.flatMap((row, y) =>
        row.flatMap((buildable, x) => buildable ? [{ x, y }] : [])
      )[0] ?? { x: 0, y: 0 },
    );
    setTileMessage("");
    setAnnouncement("Decorate mode is on. Choose a tool and piece.");
  }

  function finishCurrentStroke(): void {
    const gesture = gestureRef.current;
    if (gesture?.kind === "paint") finishPaintStroke(gesture);
    gestureRef.current = null;
  }

  function leaveDecorateMode(): void {
    finishCurrentStroke();
    setDecorating(false);
    setDecorTool("hand");
    setCursorTile(null);
    setTileMessage("");
    setEditingSignpostId(null);
    setAnnouncement("Decorate mode closed.");
  }

  function moveDecorCursor(dx: number, dy: number): void {
    const firstBuildable = layout.buildable.flatMap((row, y) =>
      row.flatMap((buildable, x) => buildable ? [{ x, y }] : [])
    )[0] ?? { x: 0, y: 0 };
    const current = cursorTile ?? firstBuildable;
    const next = {
      x: Math.max(0, Math.min(layout.widthTiles - 1, current.x + dx)),
      y: Math.max(0, Math.min(layout.heightTiles - 1, current.y + dy)),
    };
    setCursorTile(next);
    const currentViewport = viewportRef.current;
    if (currentViewport.width <= 0 || currentViewport.height <= 0) return;
    const screen = worldToScreen(
      {
        x: (next.x + 0.5) * GARDEN_MAP_CONFIG.tileSize,
        y: (next.y + 0.5) * GARDEN_MAP_CONFIG.tileSize,
      },
      cameraRef.current,
    );
    const margin = GARDEN_MAP_CONFIG.tileSize * cameraRef.current.scale;
    const delta = {
      x: screen.x < margin
        ? margin - screen.x
        : screen.x > currentViewport.width - margin
          ? currentViewport.width - margin - screen.x
          : 0,
      y: screen.y < margin
        ? margin - screen.y
        : screen.y > currentViewport.height - margin
          ? currentViewport.height - margin - screen.y
          : 0,
    };
    const nextCamera = clampCamera(
      {
        ...cameraRef.current,
        offsetX: cameraRef.current.offsetX + delta.x,
        offsetY: cameraRef.current.offsetY + delta.y,
      },
      worldSize,
      currentViewport,
    );
    cameraRef.current = nextCamera;
    setCamera(nextCamera);
  }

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

  useEffect(() => {
    const dialog = clearDialogRef.current;
    if (!dialog) return;
    if (clearConfirmationOpen) {
      if (!dialog.open) dialog.showModal();
      clearDialogWasOpenRef.current = true;
      return;
    }
    if (dialog.open) dialog.close();
    if (clearDialogWasOpenRef.current) {
      clearDialogWasOpenRef.current = false;
      if (clearButtonRef.current?.disabled) {
        undoButtonRef.current?.focus();
      } else {
        clearButtonRef.current?.focus();
      }
    }
  }, [clearConfirmationOpen, decorations.length]);

  useEffect(() => {
    if (editingSignpostId) {
      signpostInputRef.current?.focus();
      signpostInputRef.current?.select();
    }
  }, [editingSignpostId]);

  useEffect(() => {
    const stored = readDecorations(storageKey, undefined, layout);
    setHistory(EMPTY_DECOR_HISTORY);
    setDirtyTiles([]);
    if (!stored.ok) {
      setDecorationState({ key: storageKey, pieces: [], dirty: false });
      setVariantState({ key: storageKey, variants: EMPTY_DECOR_VARIANTS });
      setBlockedStorageKey(storageKey);
      setDecorationStorageIssueState({
        key: storageKey,
        message: stored.message,
      });
      return;
    }

    const variants = getDecorVariants(stored.pieces);
    decorationsRef.current = stored.pieces;
    variantsRef.current = variants;
    setDecorationState({
      key: storageKey,
      pieces: stored.pieces,
      dirty: false,
    });
    setVariantState({ key: storageKey, variants });
    setBlockedStorageKey(null);
    setDecorationStorageIssueState({ key: storageKey, message: null });
  }, [storageKey, layout]);

  useEffect(() => {
    if (
      !decorationState.dirty ||
      decorationState.key !== storageKey ||
      blockedStorageKey === storageKey
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      const issue = writeDecorations(
        storageKey,
        decorationState.pieces,
      );
      if (issue) {
        setDecorationStorageIssueState({ key: storageKey, message: issue });
        return;
      }
      setDecorationStorageIssueState({ key: storageKey, message: null });
      setDecorationState((current) =>
        current.key === storageKey ? { ...current, dirty: false } : current
      );
    }, DECOR_CONFIG.saveDebounceMs);
    return () => window.clearTimeout(timer);
  }, [blockedStorageKey, decorationState, storageKey]);

  useEffect(() => {
    const flushPendingDecorations = () => {
      const pending = persistenceRef.current;
      if (
        !pending.state.dirty ||
        pending.blockedStorageKey === pending.state.key
      ) {
        return;
      }
      const issue = writeDecorations(
        pending.state.key,
        pending.state.pieces,
      );
      if (issue) console.error(issue);
    };
    window.addEventListener("pagehide", flushPendingDecorations);
    return () => {
      window.removeEventListener("pagehide", flushPendingDecorations);
      flushPendingDecorations();
    };
  }, []);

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
      if (decorating) finishCurrentStroke();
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

    if (decorating && decorTool !== "hand") {
      const tile = getTileAtPoint(point, cameraRef.current);
      setCursorTile(tile);
      setHoveredPlot(null);
      const before = decorationsRef.current.map((piece) => ({ ...piece }));
      const stroke: PaintGesture = {
        kind: "paint",
        pointerId: event.pointerId,
        lastTile: tile,
        before,
        tool: decorTool,
        allowDrag: true,
      };
      gestureRef.current = stroke;
      applyDecorationAt(tile, decorTool, false);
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
      gesture?.kind === "paint" &&
      gesture.pointerId === event.pointerId
    ) {
      const tile = getTileAtPoint(point, cameraRef.current);
      setCursorTile(tile);
      if (gesture.allowDrag && (tile.x !== gesture.lastTile.x || tile.y !== gesture.lastTile.y)) {
        for (const paintTile of interpolatePaintTiles(gesture.lastTile, tile)) {
          if (paintTile.x === gesture.lastTile.x && paintTile.y === gesture.lastTile.y) {
            continue;
          }
          applyDecorationAt(paintTile, gesture.tool, false);
        }
        gesture.lastTile = tile;
      }
      return;
    }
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
      if (decorating) {
        const tile = getTileAtPoint(point, cameraRef.current);
        setCursorTile(tile);
        if (decorTool === "place") {
          const preview = validatePlacement(
            decorationsRef.current,
            selectedPieceId,
            tile.x,
            tile.y,
            layout,
          );
          setTileMessage(preview.valid ? "" : preview.reason);
        } else {
          setTileMessage("");
        }
      }
      setHoveredPlot(decorating ? null : getPlotAtPoint(point, cameraRef.current));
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

    if (decorating) {
      const tile = getTileAtPoint(point, cameraRef.current);
      setCursorTile(tile);
      if (decorTool === "place") {
        const preview = validatePlacement(
          decorationsRef.current,
          selectedPieceId,
          tile.x,
          tile.y,
          layout,
        );
        setTileMessage(preview.valid ? "" : preview.reason);
      } else {
        setTileMessage("");
      }
      setHoveredPlot(null);
    } else {
      setHoveredPlot(getPlotAtPoint(point, cameraRef.current));
    }
  }

  function finishPointer(
    event: PointerEvent<HTMLDivElement>,
    cancelled = false,
  ) {
    const gesture = gestureRef.current;
    const point = getPointerPoint(event);
    if (
      gesture?.kind === "paint" &&
      gesture.pointerId === event.pointerId
    ) {
      finishPaintStroke(gesture);
      gestureRef.current = null;
    } else if (
      !cancelled &&
      !decorating &&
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
    } else if (gesture?.kind !== "paint") {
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
    if (decorating && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      const direction: Record<string, DecorTile> = {
        ArrowLeft: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 },
        ArrowUp: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 },
      };
      const delta = direction[event.key]!;
      moveDecorCursor(delta.x, delta.y);
      return;
    }

    if (decorating && (event.key === "Enter" || event.key === " ")) {
      if (decorTool !== "hand" && cursorTile) {
        event.preventDefault();
        applyDecorationAt(cursorTile, decorTool);
      }
      return;
    }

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
  const placementGhost = useMemo(() => {
    if (!decorating || decorTool !== "place" || !cursorTile) return null;
    const result = placePiece(
      decorations,
      selectedPieceId,
      cursorTile.x,
      cursorTile.y,
      "garden-map-placement-preview",
      "",
      layout,
    );
    if (result.ok) {
      return {
        piece: result.placedPiece,
        variant: getDecorVariant(result.placedPiece, result.pieces),
        valid: true,
      };
    }
    return {
      piece: {
        id: "garden-map-placement-preview",
        pieceId: selectedPieceId,
        x: cursorTile.x,
        y: cursorTile.y,
      },
      variant: { kind: "invalid-overlay" as const },
      valid: false,
    };
  }, [decorating, decorTool, cursorTile, decorations, selectedPieceId, layout]);

  return (
    <div
      className="garden-map"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        if (clearConfirmationOpen) return;
        if (editingSignpostId) {
          event.preventDefault();
          event.stopPropagation();
          cancelSignpostLabel();
          viewportElementRef.current?.focus();
          return;
        }
        if (decorating) {
          event.preventDefault();
          leaveDecorateMode();
          viewportElementRef.current?.focus();
          return;
        }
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
        {!decorating ? (
          <button
            type="button"
            className="garden-map-control garden-map-decorate"
            onClick={enterDecorateMode}
          >
            Decorate
          </button>
        ) : (
          <button
            type="button"
            className="garden-map-control garden-map-decorate"
            onClick={leaveDecorateMode}
          >
            Done decorating
          </button>
        )}
      </div>
      {decorationStorageIssue && (
        <p className="garden-map-storage-issue" role="alert">
          {decorationStorageIssue}
        </p>
      )}
      {decorating && (
        <section
          className="garden-map-decor-panel"
          aria-label="Garden decoration tools"
        >
          <div
            className="garden-map-decor-tools"
            role="toolbar"
            aria-label="Decoration tools"
          >
            <button
              type="button"
              aria-pressed={decorTool === "hand"}
              onClick={() => {
                finishCurrentStroke();
                setDecorTool("hand");
                setTileMessage("");
              }}
            >
              Hand
            </button>
            <button
              type="button"
              aria-pressed={decorTool === "place"}
              onClick={() => {
                finishCurrentStroke();
                setDecorTool("place");
                setTileMessage("");
              }}
            >
              Place
            </button>
            <button
              type="button"
              aria-pressed={decorTool === "erase"}
              onClick={() => {
                finishCurrentStroke();
                setDecorTool("erase");
                setTileMessage("");
              }}
            >
              Erase
            </button>
            <button
              type="button"
              ref={undoButtonRef}
              onClick={undoDecorations}
              disabled={history.undo.length === 0}
            >
              Undo
            </button>
            <button type="button" onClick={redoDecorations} disabled={history.redo.length === 0}>
              Redo
            </button>
            <button
              type="button"
              ref={clearButtonRef}
              onClick={() => setClearConfirmationOpen(true)}
              disabled={decorations.length === 0}
            >
              Clear all
            </button>
          </div>
          <div className="garden-map-decor-palette" aria-label="Decoration pieces">
            {DECOR_GROUPS.map((group) => (
              <fieldset key={group.id}>
                <legend>{group.label}</legend>
                <div>
                  {DECOR_CATALOG.filter((piece) => piece.group === group.id).map((piece) => (
                    <button
                      type="button"
                      key={piece.id}
                      aria-pressed={selectedPieceId === piece.id}
                      onClick={() => {
                        setSelectedPieceId(piece.id);
                        setDecorTool("place");
                        setTileMessage("");
                        setAnnouncement(`${piece.name} selected for placement.`);
                      }}
                    >
                      {piece.name}
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <p className="garden-map-decor-status" aria-live="polite">
            {decorations.length} of {DECOR_CONFIG.maxPieces} decorations
            {cursorTile
              ? ` · Column ${cursorTile.x + 1}, row ${cursorTile.y + 1}`
              : ""}
          </p>
          <p className="garden-map-decor-message" role="status">
            {tileMessage}
          </p>
          <p className="sr-only" id="garden-map-decor-instructions">
            Use arrow keys to move the tile cursor. Press Enter or Space to use
            the selected place or erase tool. Drag to paint a connected stroke.
            Escape exits decoration mode.
          </p>
          {editingSignpostId && (
            <form
              className="garden-map-signpost-form"
              onSubmit={(event) => {
                event.preventDefault();
                saveSignpostLabel();
              }}
            >
              <label htmlFor="garden-map-signpost-label">Signpost label</label>
              <input
                ref={signpostInputRef}
                id="garden-map-signpost-label"
                value={signpostDraft}
                maxLength={DECOR_CONFIG.maxSignpostLabelLength}
                aria-describedby="garden-map-signpost-help garden-map-signpost-error"
                onChange={(event) => setSignpostDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    cancelSignpostLabel();
                  }
                }}
              />
              <span id="garden-map-signpost-help">
                {signpostDraft.trim().length}/{DECOR_CONFIG.maxSignpostLabelLength}
                {" "}characters (optional)
              </span>
              <p id="garden-map-signpost-error" role="status">{signpostMessage}</p>
              <button type="submit">Save label</button>
              <button type="button" onClick={cancelSignpostLabel}>Cancel</button>
            </form>
          )}
        </section>
      )}
      <p className="sr-only" id="garden-map-instructions">
        Drag to pan. Use the scroll wheel or pinch to zoom. Double-click to zoom
        in. Use arrow keys to pan, plus and minus to zoom, zero to fit the
        garden, and Escape to clear a selection. {decorating ? "Decoration mode is active." : ""}
      </p>
      <p className="sr-only" id="garden-map-scene-description">
        Top-down garden illustration with {plants.length}{" "}
        {plants.length === 1 ? "plant" : "plants"} and {decorations.length}{" "}
        {decorations.length === 1 ? "decoration" : "decorations"}.
      </p>
      {decorations.length > 0 && (
        <ul
          className="sr-only"
          id="garden-map-decoration-list"
          aria-label="Garden map decorations"
        >
          {decorations.map((piece) => {
            const definition = getDecorPiece(piece.pieceId);
            const name = piece.overlay === "path"
              ? piece.pieceId === "fence" ? "Gate" : "Bridge"
              : definition?.name ?? "Decoration";
            const label = piece.pieceId === "signpost" && piece.label
              ? `, labelled ${piece.label}`
              : "";
            return (
              <li key={piece.id}>
                {name}{label}, column {piece.x + 1}, row {piece.y + 1}
                {definition && (definition.footprint.width > 1 || definition.footprint.height > 1)
                  ? `, spans ${definition.footprint.width} by ${definition.footprint.height} tiles`
                  : ""}
              </li>
            );
          })}
        </ul>
      )}
      <div
        className="garden-map-viewport"
        role="group"
        aria-label="Interactive top-down garden map"
        aria-describedby={
          decorating
            ? "garden-map-instructions garden-map-scene-description garden-map-decor-instructions"
            : "garden-map-instructions garden-map-scene-description"
        }
        aria-details={
          decorations.length > 0 ? "garden-map-decoration-list" : undefined
        }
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
          decorations={decorations}
          decorationVariants={decorationVariants}
          dirtyTiles={dirtyTiles}
          decorateMode={decorating}
          cursorTile={decorating ? cursorTile : null}
          ghost={placementGhost}
          onViewportChange={updateViewport}
          onRenderError={onRenderError}
        />
        {plants.length === 0 && !decorating && (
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
      <dialog
        ref={clearDialogRef}
        className="garden-map-clear-dialog"
        aria-labelledby="garden-map-clear-title"
        aria-describedby="garden-map-clear-description"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            setClearConfirmationOpen(false);
          }
        }}
        onCancel={(event) => {
          event.preventDefault();
          setClearConfirmationOpen(false);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            setClearConfirmationOpen(false);
          }
        }}
      >
        <h3 id="garden-map-clear-title">Clear garden decorations?</h3>
        <p id="garden-map-clear-description">
          This only removes cosmetic decorations. Your plants and habit
          progress are not affected. You can undo this change.
        </p>
        <div>
          <button
            type="button"
            autoFocus
            onClick={() => setClearConfirmationOpen(false)}
          >
            Keep decorations
          </button>
          <button type="button" onClick={clearDecorations}>
            Clear decorations
          </button>
        </div>
      </dialog>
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
                  disabled={decorating}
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
