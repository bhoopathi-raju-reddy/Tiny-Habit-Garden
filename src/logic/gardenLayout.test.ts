import { describe, expect, it } from "vitest";
import { GARDEN_RULES } from "./constants";
import { getGardenLayout } from "./gardenLayout";
import { getTodayString } from "./habits";
import type {
  Difficulty,
  GardenHabit,
  HabitKind,
  PlantSpeciesId,
} from "./types";

function makeHabit(
  id: string,
  difficulty: Difficulty,
  slotIndex: number | null,
  kind: HabitKind = "habit",
): GardenHabit {
  return {
    id,
    name: `Habit ${id}`,
    createdAt: `${getTodayString()}T00:00:00.000Z`,
    completions: [],
    kind,
    dailyAmount: 10,
    slotIndex,
    archivedAt: null,
    growthTotal: 0,
    difficulty,
    durationType: "ongoing",
    startDate: getTodayString(),
    endDate: null,
    plantSpecies:
      (kind === "savings" ? "rose-bush" : "tulsi") as PlantSpeciesId,
    status: "active",
    goalText: null,
    goalNote: null,
    goalOutcome: null,
    goalOutcomeNote: null,
  };
}

describe("seven-row garden layout", () => {
  it("creates all seven configured rows even when the garden is empty", () => {
    const layout = getGardenLayout([]);

    expect(layout.rows.map((row) => row.rowNumber)).toEqual(
      GARDEN_RULES.rows.flatMap((row) => row.rowNumbers),
    );
    expect(
      layout.rows.reduce((total, row) => total + row.slotCount, 0),
    ).toBe(
      GARDEN_RULES.rows.reduce((total, row) => total + row.slotCount, 0),
    );
    expect(layout.rows.flatMap((row) => row.slots).every((slot) => !slot.habit))
      .toBe(true);
  });

  it("keeps sparse plants in their stable tier slots", () => {
    const habits = Array.from({ length: 5 }, (_, slotIndex) =>
      makeHabit(`easy-${slotIndex}`, "easy", slotIndex),
    );
    const layout = getGardenLayout(habits);
    const firstEasyRow = layout.rows.find((row) => row.rowNumber === 3);

    expect(
      firstEasyRow?.slots
        .filter((slot) => slot.habit)
        .map((slot) => slot.habit?.id),
    ).toEqual(["easy-0", "easy-1", "easy-2", "easy-3", "easy-4"]);
    expect(layout.overflow).toEqual([]);
  });

  it("fills all configured slots without overlap at maximum active capacity", () => {
    const habits: GardenHabit[] = [];
    for (const row of GARDEN_RULES.rows) {
      for (let index = 0; index < row.slotCount; index += 1) {
        const difficulty =
          row.kind === "savings" ? "easy" : (row.kind as Difficulty);
        habits.push(
          makeHabit(
            `${row.kind}-${index}`,
            difficulty,
            index,
            row.kind === "savings" ? "savings" : "habit",
          ),
        );
      }
    }

    const layout = getGardenLayout(habits);
    const placed = layout.rows.flatMap((row) =>
      row.slots.flatMap((slot) => (slot.habit ? [slot.habit.id] : [])),
    );
    const expectedSlotCount = GARDEN_RULES.rows.reduce(
      (total, row) => total + row.slotCount,
      0,
    );

    expect(placed).toHaveLength(expectedSlotCount);
    expect(new Set(placed).size).toBe(expectedSlotCount);
    expect(layout.overflow).toEqual([]);
  });
});
