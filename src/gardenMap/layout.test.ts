import { describe, expect, it } from "vitest";
import { GARDEN_RULES } from "../logic/constants.js";
import type { GardenHabit } from "../logic/types.js";
import { GARDEN_MAP_CONFIG } from "./config.js";
import {
  getHabitPlotAssignments,
  getMapLayout,
  getPlotForSlot,
  getSlotAt,
  type GardenMapRect,
} from "./layout.js";

function createHabit(
  id: string,
  difficulty: GardenHabit["difficulty"],
  slotIndex: number | null,
  createdAt = "2026-01-01T00:00:00.000Z",
): GardenHabit {
  return {
    id,
    name: id,
    createdAt,
    completions: [],
    kind: "habit",
    dailyAmount: GARDEN_RULES.savings.defaultDailyAmount,
    slotIndex,
    archivedAt: null,
    growthTotal: 0,
    difficulty,
    durationType: "ongoing",
    startDate: "2026-01-01",
    endDate: null,
    plantSpecies: GARDEN_RULES.species.defaultByDifficulty[difficulty],
    status: "active",
    goalText: null,
    goalNote: null,
    goalOutcome: difficulty === "hard" ? "pending" : null,
    goalOutcomeNote: null,
    completionNotes: {},
  };
}

function overlaps(left: GardenMapRect, right: GardenMapRect): boolean {
  return (
    left.x < right.x + right.w &&
    left.x + left.w > right.x &&
    left.y < right.y + right.h &&
    left.y + left.h > right.y
  );
}

describe("garden map layout", () => {
  it("creates every capacity slot in back-to-front order", () => {
    const layout = getMapLayout();
    const expectedCount = Object.values(
      GARDEN_RULES.limits.activeHabitCaps,
    ).reduce((total, count) => total + count, 0);

    expect(layout.plots).toHaveLength(expectedCount);
    expect(layout.rows.map(({ row, tier }) => [row, tier])).toEqual([
      [7, "savings"],
      [6, "hard"],
      [5, "medium"],
      [4, "medium"],
      [3, "easy"],
      [2, "easy"],
      [1, "easy"],
    ]);
    for (const [tier, capacity] of Object.entries(
      GARDEN_RULES.limits.activeHabitCaps,
    )) {
      expect(
        layout.plots.filter((plot) => plot.tier === tier),
      ).toHaveLength(capacity);
    }
  });

  it("keeps plots and lanes disjoint and every plot inside map bounds", () => {
    const layout = getMapLayout();

    for (const [plotIndex, plot] of layout.plots.entries()) {
      expect(plot.x).toBeGreaterThanOrEqual(0);
      expect(plot.y).toBeGreaterThanOrEqual(0);
      expect(plot.x + plot.w).toBeLessThanOrEqual(layout.widthTiles);
      expect(plot.y + plot.h).toBeLessThanOrEqual(layout.heightTiles);
      for (const other of layout.plots.slice(plotIndex + 1)) {
        expect(overlaps(plot, other)).toBe(false);
      }
      for (const lane of layout.decorLanes) {
        expect(overlaps(plot, lane)).toBe(false);
      }
    }

    expect(layout.decorLanes).toHaveLength(layout.rows.length - 1);
    expect(layout.tileRoles).toHaveLength(layout.heightTiles);
    expect(layout.tileRoles.every((row) => row.length === layout.widthTiles))
      .toBe(true);
    expect(layout.tileRoles.flat()).toContain("soil");
    expect(layout.tileRoles.flat()).toContain("path");
    expect(layout.tileRoles.flat()).toContain("grass");
    expect(layout.tileRoles.flat()).toContain("border");
  });

  it("builds only reserved lanes and outer grass as decoration space", () => {
    const layout = getMapLayout();
    const plot = layout.plots.find((candidate) => candidate.tier === "easy")!;
    const sameRowPlots = layout.plots
      .filter((candidate) => candidate.row === plot.row)
      .sort((left, right) => left.x - right.x);
    const outerLeft = Math.min(...layout.plots.map((candidate) => candidate.x));
    const firstGapX = sameRowPlots[0]!.x + sameRowPlots[0]!.w;
    const firstGapY = sameRowPlots[0]!.y;
    const lane = layout.decorLanes[0]!;

    expect(GARDEN_MAP_CONFIG.mapMarginTiles).toBeGreaterThanOrEqual(4);
    expect(layout.buildable[lane.y]![lane.x]).toBe(true);
    expect(layout.buildable[plot.y]![outerLeft - 1]).toBe(true);
    expect(layout.buildable[plot.y]![plot.x]).toBe(false);
    expect(layout.buildable[firstGapY]![firstGapX]).toBe(false);
    expect(layout.buildable[0]![0]).toBe(false);
    expect(layout.buildable).toHaveLength(layout.heightTiles);
    expect(layout.buildable.every((row) => row.length === layout.widthTiles))
      .toBe(true);
  });

  it("returns plots by stable tier slot and hit-tests their tile bounds", () => {
    const plot = getPlotForSlot("medium", 23);
    expect(plot).not.toBeNull();
    expect(plot).toMatchObject({ tier: "medium", row: 4, slot: 23 });
    expect(plot && getSlotAt(plot.x, plot.y)).toEqual(plot);
    expect(plot && getSlotAt(plot.x + plot.w - 0.01, plot.y + plot.h - 0.01))
      .toEqual(plot);
    expect(plot && getSlotAt(plot.x + plot.w, plot.y)).not.toEqual(plot);
    expect(getPlotForSlot("easy", 60)).toBeNull();
    expect(getSlotAt(Number.NaN, 0)).toBeNull();
  });

  it("is deterministic and fills unassigned legacy slots independently of input order", () => {
    const first = getMapLayout();
    const second = getMapLayout();
    expect(first).toEqual(second);

    const habits = [
      createHabit("legacy-z", "easy", null, "2026-02-02T00:00:00.000Z"),
      createHabit("legacy-b", "easy", null, "2026-02-01T00:00:00.000Z"),
      createHabit("fixed", "easy", 4),
    ];
    const assignments = getHabitPlotAssignments(habits);
    const reversedAssignments = getHabitPlotAssignments([...habits].reverse());
    const slotById = (values: ReturnType<typeof getHabitPlotAssignments>) =>
      Object.fromEntries(
        values.map(({ habit, plot }) => [habit.id, plot.slot]),
      );

    expect(slotById(assignments)).toEqual(slotById(reversedAssignments));
    expect(slotById(assignments)).toEqual({
      fixed: 4,
      "legacy-b": 0,
      "legacy-z": 1,
    });
  });

  it("uses configured plot dimensions and lane heights", () => {
    const layout = getMapLayout(GARDEN_MAP_CONFIG);
    const easyPlot = layout.plots.find((plot) => plot.tier === "easy");
    const hardPlot = layout.plots.find((plot) => plot.tier === "hard");

    expect(easyPlot).toMatchObject({
      w: GARDEN_MAP_CONFIG.plotSizes.easy.widthTiles,
      h: GARDEN_MAP_CONFIG.plotSizes.easy.heightTiles,
    });
    expect(hardPlot).toMatchObject({
      w: GARDEN_MAP_CONFIG.plotSizes.hard.widthTiles,
      h: GARDEN_MAP_CONFIG.plotSizes.hard.heightTiles,
    });
    expect(layout.decorLanes.every(
      (lane) => lane.h === GARDEN_MAP_CONFIG.pathLaneHeightTiles,
    )).toBe(true);
  });
});
