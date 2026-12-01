import {
  getDecorPiece,
  type DecorConnectionFamily,
} from "./catalog";
import type { PlacedPiece } from "./placement";

export type DecorTile = { x: number; y: number };
export type DecorAxis = "horizontal" | "vertical";

export type DecorVariant =
  | { kind: "connecting"; mask: number }
  | {
      kind: "gate" | "bridge";
      openAxis: DecorAxis;
      baseMask: number;
    }
  | { kind: "prop"; variant: "default" }
  | { kind: "invalid-overlay" };

const DIRECTIONS = [
  { dx: 0, dy: -1, bit: 1 },
  { dx: 1, dy: 0, bit: 2 },
  { dx: 0, dy: 1, bit: 4 },
  { dx: -1, dy: 0, bit: 8 },
] as const;

function getPieceAt(
  pieces: readonly PlacedPiece[],
  x: number,
  y: number,
): PlacedPiece | undefined {
  return pieces.find((piece) => piece.x === x && piece.y === y);
}

function getFamilyMask(
  piece: PlacedPiece,
  family: DecorConnectionFamily,
  pieces: readonly PlacedPiece[],
): number {
  return DIRECTIONS.reduce((mask, direction) => {
    const neighbor = getPieceAt(
      pieces,
      piece.x + direction.dx,
      piece.y + direction.dy,
    );
    if (getDecorPiece(neighbor?.pieceId ?? "")?.connectionFamily === family) {
      return mask | direction.bit;
    }

    if (
      family === "path" &&
      neighbor?.overlay === "path" &&
      (neighbor.pieceId === "fence" || neighbor.pieceId === "stream")
    ) {
      const openAxis = getOverlayOpenAxis(neighbor, pieces);
      if (
        (openAxis?.axis === "horizontal" && direction.dy === 0) ||
        (openAxis?.axis === "vertical" && direction.dx === 0)
      ) {
        return mask | direction.bit;
      }
    }

    return mask;
  }, 0);
}

function getOverlayOpenAxis(
  piece: PlacedPiece,
  pieces: readonly PlacedPiece[],
): { axis: DecorAxis; mask: number } | null {
  const family = getDecorPiece(piece.pieceId)?.connectionFamily;
  if (family !== "fence" && family !== "stream") return null;

  const mask = getFamilyMask(piece, family, pieces);
  const connectionCount = DIRECTIONS.filter(
    (direction) => (mask & direction.bit) !== 0,
  ).length;
  const verticalStraight = mask === 1 + 4;
  const horizontalStraight = mask === 2 + 8;
  const verticalEnd = mask === 1 || mask === 4;
  const horizontalEnd = mask === 2 || mask === 8;

  if (verticalStraight || verticalEnd) return { axis: "horizontal", mask };
  if (horizontalStraight || horizontalEnd) return { axis: "vertical", mask };
  if (connectionCount === 1 || connectionCount === 2) {
    return null;
  }
  return null;
}

export function getDecorVariant(
  piece: PlacedPiece,
  pieces: readonly PlacedPiece[],
): DecorVariant {
  const definition = getDecorPiece(piece.pieceId);
  if (!definition || definition.kind === "prop") {
    return { kind: "prop", variant: "default" };
  }

  if (piece.overlay === "path") {
    const overlay = getOverlayOpenAxis(piece, pieces);
    if (!overlay) return { kind: "invalid-overlay" };
    return {
      kind: piece.pieceId === "fence" ? "gate" : "bridge",
      openAxis: overlay.axis,
      baseMask: overlay.mask,
    };
  }

  return {
    kind: "connecting",
    mask: getFamilyMask(piece, definition.connectionFamily!, pieces),
  };
}

export function expandDecorDirtyTiles(
  changedTiles: readonly DecorTile[],
): DecorTile[] {
  const affected = new Map<string, DecorTile>();
  for (const tile of changedTiles) {
    for (const { dx, dy } of [{ dx: 0, dy: 0 }, ...DIRECTIONS]) {
      const neighbor = { x: tile.x + dx, y: tile.y + dy };
      affected.set(`${neighbor.x},${neighbor.y}`, neighbor);
    }
  }
  return [...affected.values()];
}

export function getDecorVariants(
  pieces: readonly PlacedPiece[],
): Map<string, DecorVariant> {
  const sortedPieces = [...pieces].sort((left, right) =>
    left.id.localeCompare(right.id)
  );
  return new Map(
    sortedPieces.map((piece) => [
      piece.id,
      getDecorVariant(piece, pieces),
    ]),
  );
}

export function updateDecorVariants(
  previous: ReadonlyMap<string, DecorVariant>,
  pieces: readonly PlacedPiece[],
  changedTiles: readonly DecorTile[],
): Map<string, DecorVariant> {
  const next = new Map(previous);
  const liveIds = new Set(pieces.map((piece) => piece.id));
  for (const id of next.keys()) {
    if (!liveIds.has(id)) next.delete(id);
  }

  const affectedTiles = new Set(
    expandDecorDirtyTiles(changedTiles).map(({ x, y }) => `${x},${y}`),
  );
  const affected = new Set(
    pieces
      .filter((piece) => affectedTiles.has(`${piece.x},${piece.y}`))
      .map((piece) => piece.id),
  );

  for (const piece of pieces) {
    if (affected.has(piece.id)) {
      next.set(piece.id, getDecorVariant(piece, pieces));
    }
  }
  return next;
}
