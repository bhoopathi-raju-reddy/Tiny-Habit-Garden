import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getDecorPiece } from "../decor/catalog.js";
import { getDecorSpriteFiles } from "../decor/art.js";
import { DECOR_CONFIG } from "../decor/config.js";
import type { PlacedPiece } from "../decor/placement.js";
import { getSpriteFiles } from "./assets.js";
import {
  worldToScreen,
  type GardenMapCamera,
  type GardenMapViewport,
} from "./camera.js";
import {
  createDecorationLayer,
  createTerrainLayer,
  drawGardenMapFrame,
  getDecorationChangedTiles,
  redrawDecorationLayer,
  type GardenMapVisualPlant,
} from "./renderer.js";
import type { GardenMapLayout, GardenMapPlot } from "./layout.js";
import type { DecorTile, DecorVariant } from "../decor/shapes.js";
import { GARDEN_MAP_CONFIG } from "./config.js";
import type { TimeOfDaySlot } from "../logic/gardenLogic.js";

const EMPTY_DECORATIONS: readonly PlacedPiece[] = [];
const EMPTY_VARIANTS: ReadonlyMap<string, DecorVariant> = new Map();

type GardenMapCanvasProps = {
  layout: GardenMapLayout;
  plants: GardenMapVisualPlant[];
  today: string;
  camera: GardenMapCamera;
  timeOfDay: TimeOfDaySlot;
  selectedPlot: GardenMapPlot | null;
  hoveredPlot: GardenMapPlot | null;
  hoverLabel: string;
  decorations?: readonly PlacedPiece[];
  decorationVariants?: ReadonlyMap<string, DecorVariant>;
  dirtyTiles?: readonly DecorTile[];
  decorateMode?: boolean;
  cursorTile?: DecorTile | null;
  ghost?: {
    piece: PlacedPiece;
    variant: DecorVariant;
    valid: boolean;
  } | null;
  onViewportChange: (viewport: GardenMapViewport) => void;
  onRenderError: (message: string) => void;
  children?: ReactNode;
};

type CanvasSize = GardenMapViewport & { devicePixelRatio: number };

export default function GardenMapCanvas({
  layout,
  plants,
  today,
  camera,
  timeOfDay,
  selectedPlot,
  hoveredPlot,
  hoverLabel,
  decorations = EMPTY_DECORATIONS,
  decorationVariants = EMPTY_VARIANTS,
  dirtyTiles,
  decorateMode = false,
  cursorTile = null,
  ghost = null,
  onViewportChange,
  onRenderError,
  children,
}: GardenMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef(new Map<string, HTMLImageElement>());
  const decorationLayerRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef<CanvasSize>({ width: 0, height: 0, devicePixelRatio: 1 });
  const previousDecorationsRef = useRef<readonly PlacedPiece[] | null>(null);
  const previousVariantsRef = useRef<ReadonlyMap<string, DecorVariant>>(
    EMPTY_VARIANTS,
  );
  const previousWaterFrameRef = useRef(0);
  const [waterFrame, setWaterFrame] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const latestRef = useRef({
    camera,
    plants,
    today,
    timeOfDay,
    selectedPlot,
    hoveredPlot,
    hoverLabel,
    decorations,
    decorationVariants,
    waterFrame,
    decorateMode,
    cursorTile,
    ghost,
  });
  const invalidateRef = useRef<() => void>(() => undefined);
  const redrawDecorationsRef = useRef<() => void>(() => undefined);
  latestRef.current = {
    camera,
    plants,
    today,
    timeOfDay,
    selectedPlot,
    hoveredPlot,
    hoverLabel,
    decorations,
    decorationVariants,
    waterFrame,
    decorateMode,
    cursorTile,
    ghost,
  };

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  const waterVisible = decorations.some((piece) => {
    if (getDecorPiece(piece.pieceId)?.connectionFamily !== "stream") return false;
    const viewport = sizeRef.current;
    const screenPosition = worldToScreen(
      {
        x: piece.x * GARDEN_MAP_CONFIG.tileSize,
        y: piece.y * GARDEN_MAP_CONFIG.tileSize,
      },
      camera,
    );
    const size = GARDEN_MAP_CONFIG.tileSize * camera.scale;
    return screenPosition.x < viewport.width &&
      screenPosition.x + size > 0 &&
      screenPosition.y < viewport.height &&
      screenPosition.y + size > 0;
  });

  useEffect(() => {
    if (prefersReducedMotion || !waterVisible) {
      setWaterFrame(0);
      return;
    }
    const timer = window.setInterval(
      () =>
        setWaterFrame(
          (frame) => (frame + 1) % DECOR_CONFIG.waterFrameCount,
        ),
      DECOR_CONFIG.waterFrameDurationMs,
    );
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, waterVisible]);

  const loadImages = useCallback(() => {
    for (const file of [...getSpriteFiles(), ...getDecorSpriteFiles()]) {
      if (imagesRef.current.has(file)) continue;
      const image = new Image();
      const redraw = () => {
        redrawDecorationsRef.current();
        invalidateRef.current();
      };
      image.onload = redraw;
      image.onerror = redraw;
      image.src = `${import.meta.env.BASE_URL}${file.replace(/^\/+/, "")}`;
      imagesRef.current.set(file, image);
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const context = canvas.getContext("2d");
    if (!context) {
      onRenderError("The garden map could not open on this canvas.");
      return;
    }
    canvas.dataset.rendered = "false";

    let frameId: number | null = null;
    let dirty = true;
    let disposed = false;
    let terrain: HTMLCanvasElement;
    let decorationLayer: HTMLCanvasElement;
    try {
      terrain = createTerrainLayer(layout);
      decorationLayer = createDecorationLayer(layout);
      decorationLayerRef.current = decorationLayer;
      previousDecorationsRef.current = null;
      previousVariantsRef.current = EMPTY_VARIANTS;
      previousWaterFrameRef.current = latestRef.current.waterFrame;
      redrawDecorationLayer(
        decorationLayer,
        layout,
        latestRef.current.decorations,
        latestRef.current.decorationVariants,
        imagesRef.current,
        undefined,
        latestRef.current.waterFrame,
      );
    } catch (error) {
      onRenderError(
        error instanceof Error
          ? error.message
          : "The garden map could not be drawn.",
      );
      return;
    }

    const scheduleDraw = () => {
      dirty = true;
      if (frameId !== null || disposed) return;
      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        if (disposed || !dirty) return;
        dirty = false;
        const size = sizeRef.current;
        if (size.width <= 0 || size.height <= 0) return;

        const backingWidth = Math.max(
          1,
          Math.round(size.width * size.devicePixelRatio),
        );
        const backingHeight = Math.max(
          1,
          Math.round(size.height * size.devicePixelRatio),
        );
        if (canvas.width !== backingWidth) canvas.width = backingWidth;
        if (canvas.height !== backingHeight) canvas.height = backingHeight;
        try {
          drawGardenMapFrame(
            context,
            terrain,
            {
              layout,
              plants: latestRef.current.plants,
              today: latestRef.current.today,
              camera: latestRef.current.camera,
              viewport: size,
              devicePixelRatio: size.devicePixelRatio,
              timeOfDay: latestRef.current.timeOfDay,
              selectedPlot: latestRef.current.selectedPlot,
              hoveredPlot: latestRef.current.hoveredPlot,
              hoverLabel: latestRef.current.hoverLabel,
              decorations: latestRef.current.decorations,
              decorationLayer,
              decorateMode: latestRef.current.decorateMode,
              cursorTile: latestRef.current.cursorTile,
              ghost: latestRef.current.ghost,
            },
            imagesRef.current,
          );
          canvas.dataset.rendered = "true";
        } catch (error) {
          disposed = true;
          onRenderError(
            error instanceof Error
              ? error.message
              : "The garden map could not be drawn.",
          );
        }
      });
    };
    invalidateRef.current = scheduleDraw;
    redrawDecorationsRef.current = () => {
      const currentLayer = decorationLayerRef.current;
      if (!currentLayer) return;
      try {
        redrawDecorationLayer(
          currentLayer,
          layout,
          latestRef.current.decorations,
          latestRef.current.decorationVariants,
          imagesRef.current,
          undefined,
          latestRef.current.waterFrame,
        );
      } catch (error) {
        onRenderError(
          error instanceof Error
            ? error.message
            : "The garden map decorations could not be drawn.",
        );
      }
    };

    const measure = () => {
      const bounds = container.getBoundingClientRect();
      const devicePixelRatio = window.devicePixelRatio || 1;
      const current = sizeRef.current;
      if (
        current.width === bounds.width &&
        current.height === bounds.height &&
        current.devicePixelRatio === devicePixelRatio
      ) {
        return;
      }
      sizeRef.current = {
        width: bounds.width,
        height: bounds.height,
        devicePixelRatio,
      };
      onViewportChange({
        width: bounds.width,
        height: bounds.height,
      });
      scheduleDraw();
    };

    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(container);
    window.addEventListener("resize", measure);
    measure();
    loadImages();

    return () => {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      invalidateRef.current = () => undefined;
      redrawDecorationsRef.current = () => undefined;
      decorationLayerRef.current = null;
    };
  }, [layout, loadImages, onRenderError, onViewportChange]);

  useEffect(() => {
    const layer = decorationLayerRef.current;
    if (!layer) return;
    const previousPieces = previousDecorationsRef.current;
    let changed: DecorTile[] | undefined;
    if (previousPieces) {
      changed = getDecorationChangedTiles(
        previousPieces,
        decorations,
        previousVariantsRef.current,
        decorationVariants,
      );
      if (dirtyTiles) changed.push(...dirtyTiles);
      if (previousWaterFrameRef.current !== waterFrame) {
        changed.push(
          ...decorations
            .filter(
              (piece) =>
                getDecorPiece(piece.pieceId)?.connectionFamily === "stream",
            )
            .map(({ x, y }) => ({ x, y })),
        );
      }
    }
    try {
      redrawDecorationLayer(
        layer,
        layout,
        decorations,
        decorationVariants,
        imagesRef.current,
        changed,
        waterFrame,
      );
      previousDecorationsRef.current = decorations;
      previousVariantsRef.current = decorationVariants;
      previousWaterFrameRef.current = waterFrame;
      invalidateRef.current();
    } catch (error) {
      onRenderError(
        error instanceof Error
          ? error.message
          : "The garden map decorations could not be drawn.",
      );
    }
  }, [
    decorations,
    decorationVariants,
    dirtyTiles,
    layout,
    onRenderError,
    waterFrame,
  ]);

  useEffect(() => {
    invalidateRef.current();
  }, [
    camera,
    plants,
    today,
    timeOfDay,
    selectedPlot,
    hoveredPlot,
    hoverLabel,
    decorations,
    decorationVariants,
    waterFrame,
    decorateMode,
    cursorTile,
    ghost,
  ]);

  return (
    <div className="garden-map-canvas-shell" ref={containerRef}>
      <canvas
        className="garden-map-canvas"
        ref={canvasRef}
        data-rendered="false"
        aria-hidden="true"
      />
      {children}
    </div>
  );
}
