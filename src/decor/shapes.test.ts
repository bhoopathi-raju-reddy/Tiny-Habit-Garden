import { describe, expect, it } from "vitest";
import { getDecorVariant, getDecorVariants, updateDecorVariants } from "./shapes";
import { erasePieceAt, type PlacedPiece } from "./placement";

const familyPieces = [
  { family: "path", pieceId: "stone-path" },
  { family: "fence", pieceId: "fence" },
  { family: "hedge", pieceId: "hedge" },
  { family: "stream", pieceId: "stream" },
] as const;

const neighbors = [
  { dx: 0, dy: -1, bit: 1 },
  { dx: 1, dy: 0, bit: 2 },
  { dx: 0, dy: 1, bit: 4 },
  { dx: -1, dy: 0, bit: 8 },
] as const;

function piece(
  id: string,
  pieceId: PlacedPiece["pieceId"],
  x: number,
  y: number,
  overlay?: "path",
): PlacedPiece {
  return { id, pieceId, x, y, ...(overlay ? { overlay } : {}) };
}

describe("decoration auto-shaping", () => {
  it.each(familyPieces)(
    "maps all 16 connection masks for $family",
    ({ pieceId }) => {
      for (let mask = 0; mask < 16; mask += 1) {
        const center = piece("center", pieceId, 5, 5);
        const pieces = [
          center,
          ...neighbors.flatMap((direction) =>
            (mask & direction.bit) !== 0
              ? [piece(
                  `neighbor-${direction.bit}`,
                  pieceId,
                  5 + direction.dx,
                  5 + direction.dy,
                )]
              : []
          ),
        ];
        expect(getDecorVariant(center, pieces)).toEqual({
          kind: "connecting",
          mask,
        });
      }
    },
  );

  it("shapes runs of one, two, and five tiles", () => {
    const one = piece("one", "stone-path", 2, 2);
    expect(getDecorVariant(one, [one])).toEqual({ kind: "connecting", mask: 0 });

    const pair = [
      piece("left", "stone-path", 2, 2),
      piece("right", "stone-path", 3, 2),
    ];
    expect(getDecorVariant(pair[0]!, pair)).toEqual({
      kind: "connecting",
      mask: 2,
    });
    expect(getDecorVariant(pair[1]!, pair)).toEqual({
      kind: "connecting",
      mask: 8,
    });

    const run = Array.from({ length: 5 }, (_, x) =>
      piece(`run-${x}`, "stone-path", x, 2)
    );
    expect(getDecorVariant(run[2]!, run)).toEqual({
      kind: "connecting",
      mask: 10,
    });
  });

  it("resolves corners, T-junctions, and crosses from the mask", () => {
    const center = piece("center", "hedge", 5, 5);
    const masks = [3, 7, 15];
    for (const mask of masks) {
      const pieces = [
        center,
        ...neighbors.flatMap((direction) =>
          (mask & direction.bit) !== 0
            ? [piece(
                `neighbor-${direction.bit}`,
                "hedge",
                5 + direction.dx,
                5 + direction.dy,
              )]
            : []
        ),
      ];
      expect(getDecorVariant(center, pieces)).toEqual({
        kind: "connecting",
        mask,
      });
    }
  });

  it("orients a gate and bridge across their straight base family", () => {
    const fence = [
      piece("fence-west", "fence", 2, 3),
      piece("gate", "fence", 3, 3, "path"),
      piece("fence-east", "fence", 4, 3),
      piece("path-north", "stone-path", 3, 2),
      piece("path-south", "stone-path", 3, 4),
    ];
    expect(getDecorVariant(fence[1]!, fence)).toEqual({
      kind: "gate",
      openAxis: "vertical",
      baseMask: 10,
    });
    expect(getDecorVariant(fence[3]!, fence)).toEqual({
      kind: "connecting",
      mask: 4,
    });

    const stream = [
      piece("stream-north", "stream", 3, 2),
      piece("bridge", "stream", 3, 3, "path"),
      piece("stream-south", "stream", 3, 4),
      piece("path-west", "stone-path", 2, 3),
      piece("path-east", "stone-path", 4, 3),
    ];
    expect(getDecorVariant(stream[1]!, stream)).toEqual({
      kind: "bridge",
      openAxis: "horizontal",
      baseMask: 5,
    });
    expect(getDecorVariant(stream[3]!, stream)).toEqual({
      kind: "connecting",
      mask: 2,
    });
  });

  it("does not connect paths to a bridge along its closed axis", () => {
    const pieces = [
      piece("stream-north", "stream", 3, 2),
      piece("bridge", "stream", 3, 3, "path"),
      piece("stream-south", "stream", 3, 4),
      piece("path-north", "stone-path", 3, 1),
    ];
    expect(getDecorVariant(pieces[3]!, pieces)).toEqual({
      kind: "connecting",
      mask: 0,
    });
  });

  it("reshapes both sides of an erased run while retaining distant variants", () => {
    const run = Array.from({ length: 5 }, (_, x) =>
      piece(`run-${x}`, "stone-path", x, 2)
    );
    const distant = piece("distant", "lantern", 10, 10);
    const pieces = [...run, distant];
    const before = getDecorVariants(pieces);
    const afterPieces = erasePieceAt(pieces, 2, 2);
    const after = updateDecorVariants(before, afterPieces, [{ x: 2, y: 2 }]);

    expect(after.has("run-2")).toBe(false);
    expect(after.get("run-1")).toEqual({ kind: "connecting", mask: 8 });
    expect(after.get("run-3")).toEqual({ kind: "connecting", mask: 2 });
    expect(after.get("distant")).toBe(before.get("distant"));
  });

  it("is deterministic regardless of insertion order", () => {
    const pieces = [
      piece("left", "stone-path", 1, 1),
      piece("center", "stone-path", 2, 1),
      piece("above", "stone-path", 2, 0),
      piece("fence", "fence", 5, 5),
      piece("gate", "fence", 5, 6, "path"),
      piece("post", "signpost", 7, 7),
    ];
    const forward = [...getDecorVariants(pieces).entries()];
    const reversed = [...getDecorVariants([...pieces].reverse()).entries()];
    expect(forward).toEqual(reversed);
  });
});
