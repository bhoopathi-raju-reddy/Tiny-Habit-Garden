import { describe, expect, it } from "vitest";
import { GARDEN_MAP_CONFIG } from "./config.js";
import {
  clampCamera,
  fitToView,
  getMapPixelSize,
  getNextZoomScale,
  panCamera,
  screenToWorld,
  worldToScreen,
  zoomCameraAtPoint,
} from "./camera.js";
import { DEFAULT_GARDEN_MAP_LAYOUT, getPlotForSlot, getSlotAt } from "./layout.js";

const mapSize = getMapPixelSize(DEFAULT_GARDEN_MAP_LAYOUT);

describe("garden map camera", () => {
  it("fits desktop, tablet, and mobile viewports", () => {
    for (const viewport of [
      { width: 1920, height: 1080 },
      { width: 768, height: 900 },
      { width: 375, height: 700 },
    ]) {
      const camera = fitToView(mapSize, viewport);
      expect(mapSize.width * camera.scale).toBeLessThanOrEqual(
        viewport.width + Number.EPSILON * viewport.width,
      );
      expect(mapSize.height * camera.scale).toBeLessThanOrEqual(
        viewport.height + Number.EPSILON * viewport.height,
      );
      expect(camera.offsetX).toBeGreaterThanOrEqual(0);
      expect(camera.offsetY).toBeGreaterThanOrEqual(0);
    }

    expect(fitToView(mapSize, { width: 1920, height: 1080 }).scale)
      .toBe(GARDEN_MAP_CONFIG.zoomLevels[0]);
    expect(fitToView(mapSize, { width: 375, height: 700 }).scale)
      .toBeLessThan(1);
  });

  it("round-trips points between world and screen coordinates", () => {
    const camera = { offsetX: 43, offsetY: -18, scale: 3 };
    const worldPoint = { x: 841, y: 337 };
    const screenPoint = worldToScreen(worldPoint, camera);

    expect(screenToWorld(screenPoint, camera)).toEqual(worldPoint);
  });

  it("keeps the map within the viewport margin while panning and clamping", () => {
    const viewport = { width: 700, height: 500 };
    const start = { offsetX: 0, offsetY: 0, scale: 2 };
    const farAway = panCamera(
      start,
      { x: 100_000, y: -100_000 },
      mapSize,
      viewport,
    );
    const margin =
      GARDEN_MAP_CONFIG.panMarginTiles *
      GARDEN_MAP_CONFIG.tileSize *
      farAway.scale;

    expect(farAway.offsetX).toBeLessThanOrEqual(margin);
    expect(farAway.offsetX).toBeGreaterThanOrEqual(
      viewport.width - mapSize.width * farAway.scale - margin,
    );
    expect(farAway.offsetY).toBeLessThanOrEqual(margin);
    expect(farAway.offsetY).toBeGreaterThanOrEqual(
      viewport.height - mapSize.height * farAway.scale - margin,
    );

    const fit = fitToView(mapSize, { width: 2000, height: 1500 });
    expect(
      clampCamera(
        { ...fit, offsetX: 1_000, offsetY: 1_000 },
        mapSize,
        { width: 2000, height: 1500 },
      ),
    ).toEqual(fit);
  });

  it("zooms around the cursor without moving its world anchor", () => {
    const viewport = { width: 1200, height: 800 };
    const anchor = { x: 600, y: 400 };
    const initial = fitToView(mapSize, viewport);
    const zoomed = zoomCameraAtPoint(
      initial,
      2,
      anchor,
      mapSize,
      viewport,
    );

    expect(screenToWorld(anchor, zoomed)).toEqual(
      screenToWorld(anchor, initial),
    );
    expect(getNextZoomScale(2, 1)).toBe(3);
    expect(getNextZoomScale(3, -1)).toBe(2);
    expect(getNextZoomScale(0.5, -1)).toBe(0.5);
  });

  it("hit-tests the same plot at every configured zoom level", () => {
    const viewport = { width: 900, height: 700 };
    const plot = getPlotForSlot("easy", 10);
    expect(plot).not.toBeNull();
    if (!plot) return;
    const worldPoint = {
      x: (plot.x + plot.w / 2) * GARDEN_MAP_CONFIG.tileSize,
      y: (plot.y + plot.h / 2) * GARDEN_MAP_CONFIG.tileSize,
    };

    for (const scale of GARDEN_MAP_CONFIG.zoomLevels) {
      const anchor = { x: viewport.width / 2, y: viewport.height / 2 };
      const camera = clampCamera(
        {
          scale,
          offsetX: anchor.x - worldPoint.x * scale,
          offsetY: anchor.y - worldPoint.y * scale,
        },
        mapSize,
        viewport,
      );
      const clickPoint = worldToScreen(worldPoint, camera);
      const worldAtClick = screenToWorld(clickPoint, camera);
      const found = getSlotAt(
        worldAtClick.x / GARDEN_MAP_CONFIG.tileSize,
        worldAtClick.y / GARDEN_MAP_CONFIG.tileSize,
      );
      expect(found).toEqual(plot);
    }
  });
});
