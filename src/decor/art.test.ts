import { describe, expect, it } from "vitest";
import { DECOR_CATALOG } from "./catalog";
import {
  decorArt,
  getDecorVariantKey,
  getPlaceholderFrame,
} from "./art";
import type { DecorVariant } from "./shapes";

describe("decoration placeholder art", () => {
  it("provides an 8 by 8 placeholder for every catalog variant", () => {
    for (const piece of DECOR_CATALOG) {
      const variants = decorArt[piece.id]!;
      expect(Object.keys(variants).length).toBeGreaterThan(0);
      for (const entry of Object.values(variants)) {
        expect(entry.placeholder).toHaveLength(8);
        expect(entry.placeholder.every((row) => row.length === 8)).toBe(true);
      }
    }
  });

  it("includes every connector mask and the gate and bridge orientations", () => {
    for (const piece of DECOR_CATALOG.filter((item) => item.connectionFamily)) {
      for (let mask = 0; mask < 16; mask += 1) {
        expect(decorArt[piece.id]?.[`mask-${mask}`]).toBeDefined();
      }
    }
    for (const pieceId of ["fence", "stream"] as const) {
      const axisByMask = {
        1: "horizontal",
        2: "vertical",
        4: "horizontal",
        8: "vertical",
        5: "horizontal",
        10: "vertical",
      } as const;
      for (const [mask, axis] of Object.entries(axisByMask)) {
        expect(decorArt[pieceId]?.[`overlay-${axis}-${mask}`]).toBeDefined();
      }
    }
  });

  it("uses the second static water frame when animation is requested", () => {
    const variant: DecorVariant = { kind: "connecting", mask: 10 };
    const entry = decorArt.stream?.[getDecorVariantKey(variant)];
    expect(entry?.animatedPlaceholders).toHaveLength(2);
    expect(getPlaceholderFrame("stream", variant, 0)).toEqual(
      entry?.animatedPlaceholders?.[0],
    );
    expect(getPlaceholderFrame("stream", variant, 1)).toEqual(
      entry?.animatedPlaceholders?.[1],
    );
  });
});
