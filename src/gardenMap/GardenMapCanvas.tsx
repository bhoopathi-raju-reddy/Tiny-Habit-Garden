import {
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { getSpriteFiles } from "./assets.js";
import type { GardenMapCamera, GardenMapViewport } from "./camera.js";
import {
  createTerrainLayer,
  drawGardenMapFrame,
  type GardenMapVisualPlant,
} from "./renderer.js";
import type { GardenMapLayout, GardenMapPlot } from "./layout.js";
import type { TimeOfDaySlot } from "../logic/gardenLogic.js";

type GardenMapCanvasProps = {
  layout: GardenMapLayout;
  plants: GardenMapVisualPlant[];
  today: string;
  camera: GardenMapCamera;
  timeOfDay: TimeOfDaySlot;
  selectedPlot: GardenMapPlot | null;
  hoveredPlot: GardenMapPlot | null;
  hoverLabel: string;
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
  onViewportChange,
  onRenderError,
  children,
}: GardenMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imagesRef = useRef(new Map<string, HTMLImageElement>());
  const sizeRef = useRef<CanvasSize>({ width: 0, height: 0, devicePixelRatio: 1 });
  const latestRef = useRef({
    camera,
    plants,
    today,
    timeOfDay,
    selectedPlot,
    hoveredPlot,
    hoverLabel,
  });
  const invalidateRef = useRef<() => void>(() => undefined);
  latestRef.current = {
    camera,
    plants,
    today,
    timeOfDay,
    selectedPlot,
    hoveredPlot,
    hoverLabel,
  };

  const loadImages = useCallback(() => {
    for (const file of getSpriteFiles()) {
      if (imagesRef.current.has(file)) continue;
      const image = new Image();
      image.onload = () => invalidateRef.current();
      image.onerror = () => invalidateRef.current();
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
    try {
      terrain = createTerrainLayer(layout);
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
    };
  }, [layout, loadImages, onRenderError, onViewportChange]);

  useEffect(() => {
    invalidateRef.current();
  }, [camera, plants, today, timeOfDay, selectedPlot, hoveredPlot, hoverLabel]);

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
