import { describe, expect, it } from "vitest";
import { DECOR_CONFIG } from "./config";
import {
  EMPTY_DECOR_HISTORY,
  recordDecorChange,
  redoDecorChange,
  undoDecorChange,
} from "./history";
import type { PlacedPiece } from "./placement";

function item(id: string): PlacedPiece {
  return { id, pieceId: "stone", x: 1, y: 1 };
}

describe("decoration undo history", () => {
  it("records one snapshot for a whole change and supports undo and redo", () => {
    const before: PlacedPiece[] = [];
    const after = [item("one")];
    const history = recordDecorChange(EMPTY_DECOR_HISTORY, before, after);

    expect(history.undo).toHaveLength(1);
    const undone = undoDecorChange(history, after);
    expect(undone?.pieces).toEqual(before);
    const redone = undone && redoDecorChange(undone.history, undone.pieces);
    expect(redone?.pieces).toEqual(after);
  });

  it("bounds history to the configured size and clears redo after a new change", () => {
    let history = EMPTY_DECOR_HISTORY;
    let current: PlacedPiece[] = [];
    for (let index = 0; index < DECOR_CONFIG.historySize + 2; index += 1) {
      const next = [item(`piece-${index}`)];
      history = recordDecorChange(history, current, next);
      current = next;
    }

    expect(history.undo).toHaveLength(DECOR_CONFIG.historySize);
    const undone = undoDecorChange(history, current)!;
    const branched = recordDecorChange(undone.history, undone.pieces, [item("new")]);
    expect(branched.redo).toEqual([]);
  });

  it("does not add a history entry for an unchanged decoration list", () => {
    const pieces = [item("one")];
    expect(recordDecorChange(EMPTY_DECOR_HISTORY, pieces, pieces))
      .toBe(EMPTY_DECOR_HISTORY);
  });
});
