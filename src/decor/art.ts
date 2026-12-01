import { DECOR_CATALOG, getDecorPiece, type DecorPieceId } from "./catalog";
import { DECOR_CONFIG } from "./config";
import type { DecorVariant } from "./shapes";

export type DecorPixelMap = readonly string[];

export type DecorArtEntry = {
  sprite?: string;
  placeholder: DecorPixelMap;
  animatedPlaceholders?: readonly [DecorPixelMap, DecorPixelMap];
};

export type DecorArtManifest = Readonly<
  Record<string, Readonly<Record<string, DecorArtEntry>>>
>;

const PIXEL_GRID_SIZE = DECOR_CONFIG.artPixelGridSize;
const MASK_VARIANTS = Array.from({ length: 16 }, (_, mask) => mask);
const VALID_OVERLAY_MASKS = [1, 2, 4, 8, 5, 10];

function getOverlayAxis(mask: number): "horizontal" | "vertical" {
  return mask === 1 || mask === 4 || mask === 5
    ? "horizontal"
    : "vertical";
}

const STATIC_ART: Partial<Record<DecorPieceId, DecorPixelMap>> = {
  lantern: [
    "...yy...",
    "..yyyy..",
    "..yrry..",
    "..yrry..",
    "...ww...",
    "...ww...",
    "..wwww..",
    ".ww..ww.",
  ],
  bench: [
    "........",
    ".wwwwww.",
    ".wwwwww.",
    ".hhhhhh.",
    ".wwwwww.",
    "..w..w..",
    "..w..w..",
    ".ww..ww.",
  ],
  "bird-bath": [
    "...cc...",
    "..cccc..",
    ".cccccc.",
    "..cccc..",
    "...ww...",
    "...ww...",
    "..wwww..",
    "........",
  ],
  stone: [
    "........",
    "...ss...",
    "..ssss..",
    ".ssssss.",
    ".shssss.",
    "..ssss..",
    "...ss...",
    "........",
  ],
  mushrooms: [
    "........",
    "..rr..rr",
    ".rrr..rr",
    "..rr..rr",
    "...w..w.",
    "..ww..ww",
    "........",
    "........",
  ],
  "flower-pot": [
    "...ff...",
    "..ffff..",
    "...gg...",
    "..rrrr..",
    ".rrrrrr.",
    ".rrrrrr.",
    "..rrrr..",
    "........",
  ],
  "wind-chime": [
    "...ww...",
    "...ww...",
    ".wwwwww.",
    "...ww...",
    "..w..w..",
    "...w....",
    "..w..w..",
    "........",
  ],
  signpost: [
    ".wwwwww.",
    ".wyyyyw.",
    ".wyyyyw.",
    ".wwwwww.",
    "...ww...",
    "...ww...",
    "...ww...",
    "..wwww..",
  ],
};

const PALETTES: Readonly<Record<DecorPieceId, Readonly<Record<string, string>>>> = {
  "stone-path": {
    s: "#8d8679",
    h: "#d5c7a8",
    d: "#625d54",
    p: "#c5a77c",
  },
  fence: {
    w: "#96663d",
    h: "#d1a96b",
    d: "#60462f",
    p: "#c5a77c",
  },
  hedge: {
    g: "#56804d",
    h: "#a7c77d",
    d: "#355f40",
    p: "#c5a77c",
  },
  stream: {
    b: "#528da0",
    h: "#b3e1d0",
    d: "#376c82",
    p: "#c5a77c",
  },
  lantern: {
    y: "#9b713a",
    r: "#f5d875",
    w: "#5c4935",
  },
  bench: {
    w: "#805235",
    h: "#bd8d5c",
  },
  "bird-bath": {
    c: "#789ca0",
    w: "#725e48",
  },
  stone: {
    s: "#77776a",
    h: "#c3c0a9",
  },
  mushrooms: {
    r: "#b66b59",
    w: "#f1dfb8",
  },
  "flower-pot": {
    f: "#dbb75e",
    g: "#547c4d",
    r: "#a8644f",
  },
  "wind-chime": {
    w: "#876747",
  },
  signpost: {
    w: "#765036",
    y: "#f0d99c",
  },
};

function makeGrid(): string[][] {
  return Array.from({ length: PIXEL_GRID_SIZE }, () =>
    Array.from({ length: PIXEL_GRID_SIZE }, () => ".")
  );
}

function fillGrid(
  grid: string[][],
  x: number,
  y: number,
  width: number,
  height: number,
  pixel: string,
): void {
  for (let row = y; row < y + height; row += 1) {
    for (let column = x; column < x + width; column += 1) {
      if (row >= 0 && row < PIXEL_GRID_SIZE && column >= 0 && column < PIXEL_GRID_SIZE) {
        grid[row]![column] = pixel;
      }
    }
  }
}

function createConnectorMap(
  pieceId: DecorPieceId,
  mask: number,
  waterFrame = 0,
): DecorPixelMap {
  const grid = makeGrid();
  const family = getDecorPiece(pieceId)?.connectionFamily;
  const thickness = family === "fence" ? 1 : 2;
  const centerStart = Math.floor((PIXEL_GRID_SIZE - thickness) / 2);
  const centerEnd = centerStart + thickness;
  const material =
    family === "path" ? "s" :
    family === "fence" ? "w" :
    family === "hedge" ? "g" : "b";

  if ((mask & 1) !== 0) {
    fillGrid(grid, centerStart, 0, thickness, centerEnd, material);
  }
  if ((mask & 2) !== 0) {
    fillGrid(
      grid,
      centerStart,
      centerStart,
      PIXEL_GRID_SIZE - centerStart,
      thickness,
      material,
    );
  }
  if ((mask & 4) !== 0) {
    fillGrid(
      grid,
      centerStart,
      centerStart,
      thickness,
      PIXEL_GRID_SIZE - centerStart,
      material,
    );
  }
  if ((mask & 8) !== 0) {
    fillGrid(grid, 0, centerStart, centerEnd, thickness, material);
  }
  fillGrid(grid, centerStart, centerStart, thickness, thickness, material);

  if (family === "path") {
    fillGrid(grid, centerStart, centerStart, 1, 1, "h");
  } else if (family === "fence") {
    fillGrid(grid, centerStart, centerStart, 1, 1, "h");
  } else if (family === "hedge") {
    fillGrid(grid, centerStart, centerStart, 1, 1, "h");
  } else {
    fillGrid(
      grid,
      waterFrame === 0 ? 1 : PIXEL_GRID_SIZE - 2,
      centerStart,
      1,
      1,
      "h",
    );
  }

  return grid.map((row) => row.join(""));
}

function createOverlayMap(
  pieceId: "fence" | "stream",
  baseMask: number,
  openAxis: "horizontal" | "vertical",
  waterFrame = 0,
): DecorPixelMap {
  const grid = createConnectorMap(pieceId, baseMask, waterFrame).map((row) =>
    [...row]
  );
  const walkway = pieceId === "fence" ? "p" : "w";
  if (openAxis === "horizontal") {
    fillGrid(grid, 0, 3, PIXEL_GRID_SIZE, 2, walkway);
  } else {
    fillGrid(grid, 3, 0, 2, PIXEL_GRID_SIZE, walkway);
  }
  fillGrid(grid, 3, 3, 2, 2, pieceId === "fence" ? "w" : "h");
  return grid.map((row) => row.join(""));
}

function createEntry(
  placeholder: DecorPixelMap,
  secondFrame?: DecorPixelMap,
): DecorArtEntry {
  return {
    placeholder,
    ...(secondFrame
      ? { animatedPlaceholders: [placeholder, secondFrame] as const }
      : {}),
  };
}

function buildDecorArt(): DecorArtManifest {
  const manifest: Record<string, Record<string, DecorArtEntry>> = {};
  for (const piece of DECOR_CATALOG) {
    const variants: Record<string, DecorArtEntry> = {};
    if (piece.connectionFamily) {
      for (const mask of MASK_VARIANTS) {
        const key = `mask-${mask}`;
        const firstFrame = createConnectorMap(piece.id, mask, 0);
        const secondFrame = piece.id === "stream"
          ? createConnectorMap(piece.id, mask, 1)
          : undefined;
        variants[key] = createEntry(firstFrame, secondFrame);
      }

      if (piece.id === "fence" || piece.id === "stream") {
        for (const overlayMask of VALID_OVERLAY_MASKS) {
          const openAxis = getOverlayAxis(overlayMask);
          const key = `overlay-${openAxis}-${overlayMask}`;
          const firstFrame = createOverlayMap(piece.id, overlayMask, openAxis, 0);
          const secondFrame = piece.id === "stream"
            ? createOverlayMap(piece.id, overlayMask, openAxis, 1)
            : undefined;
          variants[key] = createEntry(firstFrame, secondFrame);
        }
      }
    } else {
      variants.default = createEntry(
        STATIC_ART[piece.id] ?? createConnectorMap(piece.id, 0),
      );
    }
    manifest[piece.id] = variants;
  }
  return manifest;
}

export const decorArt = buildDecorArt();

export function getDecorVariantKey(variant: DecorVariant): string {
  if (variant.kind === "connecting") return `mask-${variant.mask}`;
  if (variant.kind === "gate" || variant.kind === "bridge") {
    return `overlay-${variant.openAxis}-${variant.baseMask}`;
  }
  return "default";
}

export function getDecorArtEntry(
  pieceId: DecorPieceId,
  variant: DecorVariant,
): DecorArtEntry | undefined {
  if (variant.kind === "invalid-overlay") return undefined;
  return decorArt[pieceId]?.[getDecorVariantKey(variant)];
}

export function findClosestDecorSprite(
  pieceId: DecorPieceId,
  variant: DecorVariant,
): { path: string; recolor: boolean } | null {
  const exact = getDecorArtEntry(pieceId, variant)?.sprite;
  if (exact) return { path: exact, recolor: false };

  const family = getDecorPiece(pieceId)?.connectionFamily;
  const candidates = DECOR_CATALOG.flatMap((candidate) =>
    Object.entries(decorArt[candidate.id] ?? {}).flatMap(([key, entry]) =>
      entry.sprite &&
        (candidate.id === pieceId ||
          (family !== undefined &&
            candidate.connectionFamily === family))
        ? [{ pieceId: candidate.id, key, path: entry.sprite }]
        : []
    )
  );
  if (candidates.length === 0) return null;

  const desiredMask = "baseMask" in variant
    ? variant.baseMask
    : variant.kind === "connecting"
      ? variant.mask
      : null;
  const distance = (key: string) => {
    const match = key.match(/(?:mask-|overlay-[a-z]+-)(\d+)$/);
    if (desiredMask === null || !match) return Number.MAX_SAFE_INTEGER;
    let value = Number(match[1]) ^ desiredMask;
    let bits = 0;
    while (value > 0) {
      bits += value & 1;
      value >>>= 1;
    }
    return bits;
  };
  candidates.sort((left, right) =>
    Number(right.pieceId === pieceId) - Number(left.pieceId === pieceId) ||
    distance(left.key) - distance(right.key)
  );
  return { path: candidates[0]!.path, recolor: true };
}

export function getDecorSpriteFiles(): string[] {
  return [...new Set(
    Object.values(decorArt)
      .flatMap((variants) => Object.values(variants))
      .map((entry) => entry.sprite)
      .filter((path): path is string => Boolean(path))
  )];
}

export function getDecorPalette(
  pieceId: DecorPieceId,
): Readonly<Record<string, string>> {
  return PALETTES[pieceId];
}

export function getPlaceholderFrame(
  pieceId: DecorPieceId,
  variant: DecorVariant,
  waterFrame: number,
): DecorPixelMap | undefined {
  const entry = getDecorArtEntry(pieceId, variant);
  if (entry?.animatedPlaceholders) {
    const frame = Math.abs(Math.trunc(waterFrame)) % DECOR_CONFIG.waterFrameCount;
    return entry.animatedPlaceholders[frame];
  }
  return entry?.placeholder;
}
