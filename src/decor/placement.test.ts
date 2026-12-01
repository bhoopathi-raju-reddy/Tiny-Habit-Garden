import { describe, expect, it } from "vitest";
import { DECOR_CONFIG } from "./config";
import {
  erasePieceAt,
  placePiece,
  sanitizeSignpostLabel,
  validateErasure,
  validatePlacement,
  type PlacedPiece,
} from "./placement";
import type {
  GardenMapLayout,
  GardenMapTileRole,
} from "../gardenMap/layout";

function makeLayout(): GardenMapLayout {
  const widthTiles = 8;
  const heightTiles = 8;
  const buildable = Array.from({ length: heightTiles }, () =>
    Array.from({ length: widthTiles }, () => true),
  );
  const tileRoles: GardenMapTileRole[][] = Array.from(
    { length: heightTiles },
    () => Array.from({ length: widthTiles }, () => "path"),
  );
  buildable[3]![3] = false;
  tileRoles[3]![3] = "soil";
  buildable[0]![0] = false;
  tileRoles[0]![0] = "border";

  return {
    widthTiles,
    heightTiles,
    rows: [],
    plots: [],
    decorLanes: [],
    tileRoles,
    buildable,
  };
}

const layout = makeLayout();

function piece(
  id: string,
  pieceId: PlacedPiece["pieceId"],
  x: number,
  y: number,
): PlacedPiece {
  return { id, pieceId, x, y };
}

describe("decoration placement", () => {
  it("accepts buildable tiles and rejects out-of-range, plot, and border tiles", () => {
    expect(validatePlacement([], "stone", 1, 1, layout)).toMatchObject({
      valid: true,
      operation: "place",
    });
    expect(validatePlacement([], "stone", -1, 1, layout)).toMatchObject({
      valid: false,
      code: "out-of-range",
    });
    expect(validatePlacement([], "stone", 3, 3, layout)).toMatchObject({
      valid: false,
      code: "not-buildable",
      reason: "This bed is for plants.",
    });
    expect(validatePlacement([], "stone", 0, 0, layout)).toMatchObject({
      valid: false,
      code: "not-buildable",
    });
  });

  it("rejects occupied tiles and enforces the configured piece cap", () => {
    const occupied = [piece("a", "stone", 1, 1)];
    expect(validatePlacement(occupied, "lantern", 1, 1, layout)).toMatchObject({
      valid: false,
      code: "occupied",
      reason: "Tile is taken.",
    });

    const atCap = Array.from({ length: DECOR_CONFIG.maxPieces }, (_, index) =>
      piece(`piece-${index}`, "stone", 1, 1)
    );
    expect(validatePlacement(atCap, "lantern", 2, 2, layout)).toMatchObject({
      valid: false,
      code: "at-cap",
      reason: "Your garden is full of decorations. Erase one to make room.",
    });
  });

  it("checks all tiles occupied by the two-tile bench", () => {
    expect(validatePlacement([], "bench", 1, 1, layout)).toMatchObject({
      valid: true,
    });
    expect(validatePlacement([], "bench", 7, 1, layout)).toMatchObject({
      valid: false,
      code: "out-of-range",
    });
    expect(validatePlacement([piece("stone", "stone", 2, 1)], "bench", 1, 1, layout))
      .toMatchObject({ valid: false, code: "occupied" });
    expect(validatePlacement([], "bench", 3, 3, layout)).toMatchObject({
      valid: false,
      code: "not-buildable",
    });
  });

  it("places paths over straight fence or stream sections as overlays", () => {
    const fence = [
      piece("left", "fence", 2, 3),
      piece("gate", "fence", 3, 3),
      piece("right", "fence", 4, 3),
    ];
    const result = placePiece(fence, "stone-path", 3, 3, "ignored", "", layout);
    expect(result).toMatchObject({ ok: true, operation: "overlay" });
    if (result.ok) {
      expect(result.pieces).toHaveLength(3);
      expect(result.placedPiece).toMatchObject({
        id: "gate",
        pieceId: "fence",
        overlay: "path",
      });
    }

    const stream = [
      piece("north", "stream", 3, 2),
      piece("bridge", "stream", 3, 3),
    ];
    expect(validatePlacement(stream, "stone-path", 3, 3, layout)).toMatchObject({
      valid: true,
      operation: "overlay",
    });
  });

  it("refuses an overlay on an isolated, bent, or already overlaid base", () => {
    expect(
      validatePlacement([piece("fence", "fence", 3, 3)], "stone-path", 3, 3, layout),
    ).toMatchObject({ valid: false, code: "invalid-overlay" });

    const bent = [
      piece("center", "fence", 3, 3),
      piece("west", "fence", 2, 3),
      piece("north", "fence", 3, 2),
    ];
    expect(validatePlacement(bent, "stone-path", 3, 3, layout)).toMatchObject({
      valid: false,
      code: "invalid-overlay",
    });

    const alreadyOverlaid = [
      { ...piece("center", "stream", 3, 3), overlay: "path" as const },
      piece("north", "stream", 3, 2),
    ];
    expect(
      validatePlacement(alreadyOverlaid, "stone-path", 3, 3, layout),
    ).toMatchObject({ valid: false, code: "occupied" });
  });

  it("keeps a gate straight when neighboring pieces are placed or erased", () => {
    const straightFence = [
      piece("left", "fence", 2, 3),
      piece("gate", "fence", 3, 3),
      piece("right", "fence", 4, 3),
    ];
    const gate = placePiece(
      straightFence,
      "stone-path",
      3,
      3,
      "ignored",
      "",
      layout,
    );
    expect(gate.ok).toBe(true);
    if (!gate.ok) return;

    expect(validatePlacement(gate.pieces, "fence", 3, 2, layout)).toMatchObject({
      valid: false,
      code: "invalid-overlay",
    });
    const end = placePiece(
      [piece("end", "fence", 3, 3), piece("neighbor", "fence", 4, 3)],
      "stone-path",
      3,
      3,
      "ignored",
      "",
      layout,
    );
    expect(end.ok).toBe(true);
    if (!end.ok) return;
    expect(validateErasure(end.pieces, 4, 3)).toMatchObject({
      valid: false,
      reason: "Remove the gate or bridge before changing its straight base.",
    });
    expect(validateErasure(end.pieces, 3, 3)).toEqual({ valid: true });
  });

  it("trims and bounds signpost text without interpreting markup", () => {
    const label = `  <b>${"a".repeat(DECOR_CONFIG.maxSignpostLabelLength)}</b>  `;
    const sanitized = sanitizeSignpostLabel(label);
    expect(sanitized).toBe(
      `<b>${"a".repeat(DECOR_CONFIG.maxSignpostLabelLength - 3)}`,
    );
    expect(sanitized).toHaveLength(DECOR_CONFIG.maxSignpostLabelLength);
    expect(sanitizeSignpostLabel("  Quiet corner  ")).toBe("Quiet corner");
  });

  it("erases a multi-tile piece from any occupied tile", () => {
    const bench = piece("bench", "bench", 1, 1);
    expect(erasePieceAt([bench], 2, 1)).toEqual([]);
    expect(erasePieceAt([bench], 7, 7)).toEqual([bench]);
  });
});
