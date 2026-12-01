import { describe, expect, it } from "vitest";
import { interpolatePaintTiles } from "./paint";

describe("decoration paint interpolation", () => {
  it("includes each tile without diagonal gaps for horizontal and vertical strokes", () => {
    expect(interpolatePaintTiles({ x: 1, y: 3 }, { x: 5, y: 3 })).toEqual([
      { x: 1, y: 3 },
      { x: 2, y: 3 },
      { x: 3, y: 3 },
      { x: 4, y: 3 },
      { x: 5, y: 3 },
    ]);
    expect(interpolatePaintTiles({ x: 4, y: 1 }, { x: 4, y: 4 })).toEqual([
      { x: 4, y: 1 },
      { x: 4, y: 2 },
      { x: 4, y: 3 },
      { x: 4, y: 4 },
    ]);
  });

  it("uses only four-neighbor steps for a pointer jump across a diagonal", () => {
    const tiles = interpolatePaintTiles({ x: 1, y: 1 }, { x: 4, y: 3 });
    expect(tiles[0]).toEqual({ x: 1, y: 1 });
    expect(tiles.at(-1)).toEqual({ x: 4, y: 3 });
    expect(tiles).toHaveLength(6);
    for (let index = 1; index < tiles.length; index += 1) {
      const previous = tiles[index - 1]!;
      const current = tiles[index]!;
      expect(
        Math.abs(current.x - previous.x) + Math.abs(current.y - previous.y),
      ).toBe(1);
    }
  });
});
