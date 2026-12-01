import { DEFAULT_GARDEN_MAP_LAYOUT } from "../gardenMap/layout";
import type { GardenMapLayout } from "../gardenMap/layout";
import { DECOR_CONFIG } from "./config";
import {
  getDecorPiece,
  type DecorConnectionFamily,
  type DecorPieceId,
} from "./catalog";
import type { DecorTile } from "./shapes";

export type PlacedPiece = {
  id: string;
  pieceId: DecorPieceId;
  x: number;
  y: number;
  overlay?: "path";
  label?: string;
};

export type PlacementFailureCode =
  | "out-of-range"
  | "not-buildable"
  | "occupied"
  | "at-cap"
  | "invalid-overlay";

export type PlacementValidation =
  | {
      valid: true;
      operation: "place";
      occupiedPieceId?: never;
    }
  | {
      valid: true;
      operation: "overlay";
      occupiedPieceId: string;
    }
  | {
      valid: false;
      code: PlacementFailureCode;
      reason: string;
    };

export type PlacementResult =
  | {
      ok: true;
      operation: "place";
      pieces: PlacedPiece[];
      placedPiece: PlacedPiece;
    }
  | {
      ok: true;
      operation: "overlay";
      pieces: PlacedPiece[];
      placedPiece: PlacedPiece;
    }
  | {
      ok: false;
      code: PlacementFailureCode;
      reason: string;
    };

export type EraseValidation =
  | { valid: true }
  | { valid: false; code: "invalid-overlay"; reason: string };

const DIRECTIONS = [
  { dx: 0, dy: -1, opposite: 2 },
  { dx: 1, dy: 0, opposite: 3 },
  { dx: 0, dy: 1, opposite: 0 },
  { dx: -1, dy: 0, opposite: 1 },
] as const;

function getPieceAtTile(
  pieces: readonly PlacedPiece[],
  x: number,
  y: number,
): PlacedPiece | undefined {
  return pieces.find((piece) => {
    const definition = getDecorPiece(piece.pieceId);
    if (!definition) return piece.x === x && piece.y === y;
    return x >= piece.x &&
      x < piece.x + definition.footprint.width &&
      y >= piece.y &&
      y < piece.y + definition.footprint.height;
  });
}

function hasConnectingNeighbor(
  piece: PlacedPiece,
  family: DecorConnectionFamily,
  direction: (typeof DIRECTIONS)[number],
  pieces: readonly PlacedPiece[],
): boolean {
  const neighbor = getPieceAtTile(
    pieces,
    piece.x + direction.dx,
    piece.y + direction.dy,
  );
  return neighbor?.overlay !== "path" &&
    getDecorPiece(neighbor?.pieceId ?? "")?.connectionFamily === family;
}

function hasStraightOrSingleEnd(
  piece: PlacedPiece,
  family: DecorConnectionFamily,
  pieces: readonly PlacedPiece[],
): boolean {
  const mask = DIRECTIONS.reduce(
    (value, direction, index) =>
      hasConnectingNeighbor(piece, family, direction, pieces)
        ? value | (1 << index)
        : value,
    0,
  );
  const connections = DIRECTIONS.filter((_, index) =>
    (mask & (1 << index)) !== 0
  ).length;
  return connections === 1 ||
    (connections === 2 &&
      DIRECTIONS.some(
        (_, index) =>
          (mask & (1 << index)) !== 0 &&
          (mask & (1 << DIRECTIONS[index]!.opposite)) !== 0,
      ));
}

function getFailure(
  code: PlacementFailureCode,
): PlacementValidation {
  const reasons: Record<PlacementFailureCode, string> = {
    "out-of-range": "That tile is outside the garden.",
    "not-buildable": "This bed is for plants.",
    occupied: "Tile is taken.",
    "at-cap": "Your garden is full of decorations. Erase one to make room.",
    "invalid-overlay":
      "A gate or bridge needs a straight or end section to cross.",
  };
  return { valid: false, code, reason: reasons[code] };
}

export function sanitizeSignpostLabel(label: string): string {
  return label.trim().slice(0, DECOR_CONFIG.maxSignpostLabelLength);
}

export function getPieceTiles(piece: PlacedPiece): DecorTile[] {
  const footprint = getDecorPiece(piece.pieceId)?.footprint ??
    DECOR_CONFIG.defaultFootprint;
  const tiles: DecorTile[] = [];
  for (let y = piece.y; y < piece.y + footprint.height; y += 1) {
    for (let x = piece.x; x < piece.x + footprint.width; x += 1) {
      tiles.push({ x, y });
    }
  }
  return tiles;
}

export function getChangedPieceTiles(
  before: readonly PlacedPiece[],
  after: readonly PlacedPiece[],
): DecorTile[] {
  const beforeById = new Map(before.map((piece) => [piece.id, piece]));
  const afterById = new Map(after.map((piece) => [piece.id, piece]));
  const changedIds = [...new Set([...beforeById.keys(), ...afterById.keys()])]
    .filter((id) =>
      JSON.stringify(beforeById.get(id)) !== JSON.stringify(afterById.get(id))
    );
  const tiles = new Map<string, DecorTile>();
  for (const id of changedIds) {
    for (const piece of [beforeById.get(id), afterById.get(id)]) {
      if (!piece) continue;
      for (const tile of getPieceTiles(piece)) {
        tiles.set(`${tile.x},${tile.y}`, tile);
      }
    }
  }
  return [...tiles.values()];
}

export function validatePlacement(
  pieces: readonly PlacedPiece[],
  pieceId: DecorPieceId,
  x: number,
  y: number,
  layout: GardenMapLayout = DEFAULT_GARDEN_MAP_LAYOUT,
): PlacementValidation {
  const definition = getDecorPiece(pieceId);
  if (!definition || !Number.isInteger(x) || !Number.isInteger(y)) {
    return getFailure("out-of-range");
  }

  const existing = getPieceAtTile(pieces, x, y);
  if (
    pieceId === "stone-path" &&
    existing &&
    (existing.pieceId === "fence" || existing.pieceId === "stream")
  ) {
    if (existing.overlay) return getFailure("occupied");
    const family = getDecorPiece(existing.pieceId)?.connectionFamily;
    if (
      family !== "fence" &&
      family !== "stream" ||
      !hasStraightOrSingleEnd(existing, family, pieces)
    ) {
      return getFailure("invalid-overlay");
    }
    return {
      valid: true,
      operation: "overlay",
      occupiedPieceId: existing.id,
    };
  }

  if (
    x < 0 ||
    y < 0 ||
    x + definition.footprint.width > layout.widthTiles ||
    y + definition.footprint.height > layout.heightTiles
  ) {
    return getFailure("out-of-range");
  }

  for (let tileY = y; tileY < y + definition.footprint.height; tileY += 1) {
    for (let tileX = x; tileX < x + definition.footprint.width; tileX += 1) {
      if (!layout.buildable[tileY]?.[tileX]) {
        return getFailure("not-buildable");
      }
      if (getPieceAtTile(pieces, tileX, tileY)) {
        return getFailure("occupied");
      }
    }
  }

  if (pieces.length >= DECOR_CONFIG.maxPieces) {
    return getFailure("at-cap");
  }

  const candidate: PlacedPiece = { id: "__placement-preview__", pieceId, x, y };
  const proposedPieces = [...pieces, candidate];
  if (
    definition.connectionFamily === "fence" ||
    definition.connectionFamily === "stream"
  ) {
    const invalidatedOverlay = pieces.some((piece) => {
      if (piece.overlay !== "path" || piece.pieceId !== pieceId) return false;
      const family = getDecorPiece(piece.pieceId)?.connectionFamily;
      return family === "fence" || family === "stream"
        ? !hasStraightOrSingleEnd(piece, family, proposedPieces)
        : false;
    });
    if (invalidatedOverlay) {
      return {
        valid: false,
        code: "invalid-overlay",
        reason: "That would bend an existing gate or bridge. Remove it first.",
      };
    }
  }

  return { valid: true, operation: "place" };
}

export function validateErasure(
  pieces: readonly PlacedPiece[],
  x: number,
  y: number,
): EraseValidation {
  const target = getPieceAtTile(pieces, x, y);
  if (!target) return { valid: true };
  const remainingPieces = pieces.filter((piece) => piece.id !== target.id);
  const invalidatedOverlay = remainingPieces.some((piece) => {
    if (piece.overlay !== "path") return false;
    const family = getDecorPiece(piece.pieceId)?.connectionFamily;
    return family === "fence" || family === "stream"
      ? !hasStraightOrSingleEnd(piece, family, remainingPieces)
      : false;
  });
  return invalidatedOverlay
    ? {
        valid: false,
        code: "invalid-overlay",
        reason: "Remove the gate or bridge before changing its straight base.",
      }
    : { valid: true };
}

export function placePiece(
  pieces: readonly PlacedPiece[],
  pieceId: DecorPieceId,
  x: number,
  y: number,
  id: string,
  label = "",
  layout: GardenMapLayout = DEFAULT_GARDEN_MAP_LAYOUT,
): PlacementResult {
  const validation = validatePlacement(pieces, pieceId, x, y, layout);
  if (!validation.valid) return { ok: false, ...validation };

  if (validation.operation === "overlay") {
    const updatedPieces = pieces.map((piece) =>
      piece.id === validation.occupiedPieceId
        ? { ...piece, overlay: "path" as const }
        : piece,
    );
    const placedPiece = updatedPieces.find(
      (piece) => piece.id === validation.occupiedPieceId,
    )!;
    return { ok: true, operation: "overlay", pieces: updatedPieces, placedPiece };
  }

  const definition = getDecorPiece(pieceId)!;
  const placedPiece: PlacedPiece = {
    id,
    pieceId,
    x,
    y,
    ...(definition.editableLabel
      ? { label: sanitizeSignpostLabel(label) }
      : {}),
  };
  return {
    ok: true,
    operation: "place",
    pieces: [...pieces, placedPiece],
    placedPiece,
  };
}

export function erasePieceAt(
  pieces: readonly PlacedPiece[],
  x: number,
  y: number,
): PlacedPiece[] {
  const piece = getPieceAtTile(pieces, x, y);
  return piece ? pieces.filter((item) => item.id !== piece.id) : [...pieces];
}
