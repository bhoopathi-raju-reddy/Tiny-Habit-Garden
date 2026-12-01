import { DECOR_CATALOG, getDecorPiece, type DecorPieceId } from "./catalog";
import { DECOR_CONFIG } from "./config";
import {
  getPieceTiles,
  sanitizeSignpostLabel,
  type PlacedPiece,
} from "./placement";
import { getDecorVariant } from "./shapes";
import {
  DEFAULT_GARDEN_MAP_LAYOUT,
  type GardenMapLayout,
} from "../gardenMap/layout";

export const DECORATION_STORAGE_PREFIX = "tiny-habit-garden:decorations:v1:";
export const DECORATION_STORAGE_VERSION = 1;

export type DecorationStorageResult =
  | { ok: true; pieces: PlacedPiece[] }
  | { ok: false; message: string };

type DecorationStorage = Pick<Storage, "getItem" | "setItem">;

type StoredDecorationDocument = {
  version: typeof DECORATION_STORAGE_VERSION;
  pieces: PlacedPiece[];
};

function isPieceId(value: unknown): value is DecorPieceId {
  return typeof value === "string" &&
    DECOR_CATALOG.some((piece) => piece.id === value);
}

function validateStoredPieces(
  pieces: readonly PlacedPiece[],
  layout: GardenMapLayout,
): boolean {
  if (pieces.length > DECOR_CONFIG.maxPieces) return false;
  const ids = new Set<string>();
  const occupiedTiles = new Set<string>();

  for (const piece of pieces) {
    const definition = getDecorPiece(piece.pieceId);
    if (
      !definition ||
      !piece.id ||
      ids.has(piece.id) ||
      !Number.isSafeInteger(piece.x) ||
      !Number.isSafeInteger(piece.y) ||
      (piece.overlay !== undefined && piece.overlay !== "path") ||
      (piece.overlay === "path" &&
        (piece.pieceId !== "fence" && piece.pieceId !== "stream")) ||
      (piece.label !== undefined &&
        (piece.pieceId !== "signpost" ||
          sanitizeSignpostLabel(piece.label) !== piece.label))
    ) {
      return false;
    }
    ids.add(piece.id);

    for (const tile of getPieceTiles(piece)) {
      if (
        tile.x < 0 ||
        tile.y < 0 ||
        tile.x >= layout.widthTiles ||
        tile.y >= layout.heightTiles ||
        !layout.buildable[tile.y]?.[tile.x] ||
        occupiedTiles.has(`${tile.x},${tile.y}`)
      ) {
        return false;
      }
      occupiedTiles.add(`${tile.x},${tile.y}`);
    }
  }

  return pieces.every((piece) =>
    piece.overlay !== "path" ||
    ["gate", "bridge"].includes(getDecorVariant(piece, pieces).kind)
  );
}

export function getDecorationStorageKey(ownerId?: string | null): string {
  return `${DECORATION_STORAGE_PREFIX}${
    ownerId ? `account:${encodeURIComponent(ownerId)}` : "guest"
  }`;
}

export function parseDecorations(
  serialized: string,
  layout: GardenMapLayout = DEFAULT_GARDEN_MAP_LAYOUT,
): DecorationStorageResult {
  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    return {
      ok: false,
      message: "Saved decorations could not be read. The stored copy was left untouched.",
    };
  }

  if (
    typeof value !== "object" ||
    value === null ||
    !("version" in value) ||
    value.version !== DECORATION_STORAGE_VERSION ||
    !("pieces" in value) ||
    !Array.isArray(value.pieces)
  ) {
    return {
      ok: false,
      message: "Saved decorations have an unsupported format and were left untouched.",
    };
  }

  const pieces: PlacedPiece[] = [];
  for (const item of value.pieces) {
    if (
      typeof item !== "object" ||
      item === null ||
      !("id" in item) ||
      typeof item.id !== "string" ||
      item.id.trim() === "" ||
      !("pieceId" in item) ||
      !isPieceId(item.pieceId) ||
      !("x" in item) ||
      typeof item.x !== "number" ||
      !("y" in item) ||
      typeof item.y !== "number" ||
      ("overlay" in item &&
        item.overlay !== undefined &&
        item.overlay !== "path") ||
      ("label" in item &&
        item.label !== undefined &&
        typeof item.label !== "string")
    ) {
      return {
        ok: false,
        message: "Saved decorations were incomplete and were left untouched.",
      };
    }

    pieces.push({
      id: item.id,
      pieceId: item.pieceId,
      x: item.x,
      y: item.y,
      ...("overlay" in item && item.overlay === "path"
        ? { overlay: "path" as const }
        : {}),
      ...("label" in item && typeof item.label === "string"
        ? { label: item.label }
        : {}),
    });
  }

  if (!validateStoredPieces(pieces, layout)) {
    return {
      ok: false,
      message: "Saved decorations did not match this garden map and were left untouched.",
    };
  }
  return { ok: true, pieces };
}

export function readDecorations(
  key: string,
  storage?: DecorationStorage,
  layout: GardenMapLayout = DEFAULT_GARDEN_MAP_LAYOUT,
): DecorationStorageResult {
  try {
    const target = storage ??
      (typeof window === "undefined" ? undefined : window.localStorage);
    if (!target) return { ok: true, pieces: [] };
    const serialized = target.getItem(key);
    return serialized === null
      ? { ok: true, pieces: [] }
      : parseDecorations(serialized, layout);
  } catch {
    return {
      ok: false,
      message: "Decorations could not be opened from this browser.",
    };
  }
}

export function writeDecorations(
  key: string,
  pieces: readonly PlacedPiece[],
  storage?: DecorationStorage,
): string | null {
  try {
    const target = storage ??
      (typeof window === "undefined" ? undefined : window.localStorage);
    if (!target) {
      return "Decorations could not be saved because browser storage is unavailable.";
    }
    const document: StoredDecorationDocument = {
      version: DECORATION_STORAGE_VERSION,
      pieces: pieces.map((piece) => ({ ...piece })),
    };
    target.setItem(key, JSON.stringify(document));
    return null;
  } catch {
    return "Decorations could not be saved in this browser. Your changes remain available until you leave this page.";
  }
}
