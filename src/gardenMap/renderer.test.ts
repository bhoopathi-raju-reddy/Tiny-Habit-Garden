import { describe, expect, it } from "vitest";
import { getDecorVariants } from "../decor/shapes";
import type { PlacedPiece } from "../decor/placement";
import { getDecorationChangedTiles } from "./renderer";

function path(id: string, x: number, y: number): PlacedPiece {
  return { id, pieceId: "stone-path", x, y };
}

describe("decoration render invalidation", () => {
  it("limits dirtiness to changed pieces and neighboring variants", () => {
    const previousPieces = [path("left", 2, 2)];
    const nextPieces = [...previousPieces, path("right", 3, 2)];
    const previousVariants = getDecorVariants(previousPieces);
    const nextVariants = getDecorVariants(nextPieces);

    const dirty = getDecorationChangedTiles(
      previousPieces,
      nextPieces,
      previousVariants,
      nextVariants,
    );
    expect(dirty).toEqual(expect.arrayContaining([{ x: 2, y: 2 }, { x: 3, y: 2 }]));
    expect(dirty).toHaveLength(2);
  });

  it("invalidates both old and new footprints when a piece moves", () => {
    const previousPieces = [{ id: "bench", pieceId: "bench", x: 2, y: 2 }] satisfies PlacedPiece[];
    const nextPieces = [{ id: "bench", pieceId: "bench", x: 4, y: 2 }] satisfies PlacedPiece[];

    const dirty = getDecorationChangedTiles(
      previousPieces,
      nextPieces,
      getDecorVariants(previousPieces),
      getDecorVariants(nextPieces),
    );
    expect(dirty).toEqual(expect.arrayContaining([
      { x: 2, y: 2 },
      { x: 3, y: 2 },
      { x: 4, y: 2 },
      { x: 5, y: 2 },
    ]));
  });
});
