import { DECOR_CONFIG } from "./config";
import type { PlacedPiece } from "./placement";

export type DecorHistory = {
  undo: readonly PlacedPiece[][];
  redo: readonly PlacedPiece[][];
};

export const EMPTY_DECOR_HISTORY: DecorHistory = {
  undo: [],
  redo: [],
};

function samePieces(
  left: readonly PlacedPiece[],
  right: readonly PlacedPiece[],
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function snapshot(pieces: readonly PlacedPiece[]): PlacedPiece[] {
  return pieces.map((piece) => ({ ...piece }));
}

export function recordDecorChange(
  history: DecorHistory,
  before: readonly PlacedPiece[],
  after: readonly PlacedPiece[],
): DecorHistory {
  if (samePieces(before, after)) return history;
  return {
    undo: [...history.undo, snapshot(before)].slice(-DECOR_CONFIG.historySize),
    redo: [],
  };
}

export function undoDecorChange(
  history: DecorHistory,
  current: readonly PlacedPiece[],
): { history: DecorHistory; pieces: PlacedPiece[] } | null {
  const previous = history.undo.at(-1);
  if (!previous) return null;
  return {
    history: {
      undo: history.undo.slice(0, -1),
      redo: [...history.redo, snapshot(current)].slice(-DECOR_CONFIG.historySize),
    },
    pieces: snapshot(previous),
  };
}

export function redoDecorChange(
  history: DecorHistory,
  current: readonly PlacedPiece[],
): { history: DecorHistory; pieces: PlacedPiece[] } | null {
  const next = history.redo.at(-1);
  if (!next) return null;
  return {
    history: {
      undo: [...history.undo, snapshot(current)].slice(-DECOR_CONFIG.historySize),
      redo: history.redo.slice(0, -1),
    },
    pieces: snapshot(next),
  };
}
