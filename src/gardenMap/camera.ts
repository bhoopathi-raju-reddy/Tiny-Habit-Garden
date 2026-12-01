import { GARDEN_MAP_CONFIG } from "./config.js";

export type GardenMapCamera = {
  offsetX: number;
  offsetY: number;
  scale: number;
};

export type GardenMapSize = {
  width: number;
  height: number;
};

export type GardenMapPoint = {
  x: number;
  y: number;
};

export type GardenMapViewport = GardenMapSize;

function assertPositiveSize(size: GardenMapSize, label: string): void {
  if (
    !Number.isFinite(size.width) ||
    size.width <= 0 ||
    !Number.isFinite(size.height) ||
    size.height <= 0
  ) {
    throw new RangeError(`${label} dimensions must be positive finite numbers.`);
  }
}

function assertPositiveScale(scale: number): void {
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new RangeError("Camera scale must be a positive finite number.");
  }
}

function getScreenMargin(scale: number): number {
  return GARDEN_MAP_CONFIG.panMarginTiles *
    GARDEN_MAP_CONFIG.tileSize *
    scale;
}

function clampAxis(
  offset: number,
  mapSize: number,
  viewportSize: number,
  screenMargin: number,
): number {
  const margin = Math.min(screenMargin, viewportSize / 2);
  const scaledMapSize = mapSize;
  if (scaledMapSize <= viewportSize - margin * 2) {
    return (viewportSize - scaledMapSize) / 2;
  }
  return Math.min(margin, Math.max(viewportSize - scaledMapSize - margin, offset));
}

export function clampCamera(
  camera: GardenMapCamera,
  mapSize: GardenMapSize,
  viewport: GardenMapViewport,
): GardenMapCamera {
  assertPositiveSize(mapSize, "Map");
  assertPositiveSize(viewport, "Viewport");
  assertPositiveScale(camera.scale);
  const screenMargin = getScreenMargin(camera.scale);
  return {
    ...camera,
    offsetX: clampAxis(
      camera.offsetX,
      mapSize.width * camera.scale,
      viewport.width,
      screenMargin,
    ),
    offsetY: clampAxis(
      camera.offsetY,
      mapSize.height * camera.scale,
      viewport.height,
      screenMargin,
    ),
  };
}

export function fitToView(
  mapSize: GardenMapSize,
  viewport: GardenMapViewport,
): GardenMapCamera {
  assertPositiveSize(mapSize, "Map");
  assertPositiveSize(viewport, "Viewport");
  const fitScale = Math.min(
    viewport.width / mapSize.width,
    viewport.height / mapSize.height,
  );
  const integerScale = [...GARDEN_MAP_CONFIG.zoomLevels]
    .sort((left, right) => left - right)
    .filter((scale) => scale <= fitScale)
    .at(-1);
  const scale = fitScale < 1 ? fitScale : integerScale ?? 1;
  return {
    offsetX: Math.max(0, (viewport.width - mapSize.width * scale) / 2),
    offsetY: Math.max(0, (viewport.height - mapSize.height * scale) / 2),
    scale,
  };
}

export function worldToScreen(
  point: GardenMapPoint,
  camera: GardenMapCamera,
): GardenMapPoint {
  return {
    x: point.x * camera.scale + camera.offsetX,
    y: point.y * camera.scale + camera.offsetY,
  };
}

export function screenToWorld(
  point: GardenMapPoint,
  camera: GardenMapCamera,
): GardenMapPoint {
  return {
    x: (point.x - camera.offsetX) / camera.scale,
    y: (point.y - camera.offsetY) / camera.scale,
  };
}

export function panCamera(
  camera: GardenMapCamera,
  delta: GardenMapPoint,
  mapSize: GardenMapSize,
  viewport: GardenMapViewport,
): GardenMapCamera {
  return clampCamera(
    {
      ...camera,
      offsetX: camera.offsetX + delta.x,
      offsetY: camera.offsetY + delta.y,
    },
    mapSize,
    viewport,
  );
}

export function zoomCameraAtPoint(
  camera: GardenMapCamera,
  nextScale: number,
  anchor: GardenMapPoint,
  mapSize: GardenMapSize,
  viewport: GardenMapViewport,
): GardenMapCamera {
  assertPositiveScale(nextScale);
  const worldAnchor = screenToWorld(anchor, camera);
  return clampCamera(
    {
      scale: nextScale,
      offsetX: anchor.x - worldAnchor.x * nextScale,
      offsetY: anchor.y - worldAnchor.y * nextScale,
    },
    mapSize,
    viewport,
  );
}

export function getNextZoomScale(
  currentScale: number,
  direction: -1 | 1,
): number {
  assertPositiveScale(currentScale);
  const zoomLevels = [...GARDEN_MAP_CONFIG.zoomLevels].sort(
    (left, right) => left - right,
  );
  if (direction > 0) {
    return zoomLevels.find((scale) => scale > currentScale) ??
      zoomLevels[zoomLevels.length - 1]!;
  }
  if (currentScale < zoomLevels[0]!) return currentScale;
  return [...zoomLevels].reverse().find((scale) => scale < currentScale) ??
    zoomLevels[0]!;
}

export function getMapPixelSize(
  mapSizeTiles: { widthTiles: number; heightTiles: number },
): GardenMapSize {
  return {
    width: mapSizeTiles.widthTiles * GARDEN_MAP_CONFIG.tileSize,
    height: mapSizeTiles.heightTiles * GARDEN_MAP_CONFIG.tileSize,
  };
}
