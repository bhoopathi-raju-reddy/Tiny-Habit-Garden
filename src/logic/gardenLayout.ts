import { GARDEN_RULES } from "./constants.js";
import type { GardenHabit } from "./types.js";

export type GardenLayoutSlot = {
  slotIndex: number;
  habit: GardenHabit | null;
};

export type GardenLayoutRow = {
  kind: string;
  rowNumber: number;
  rowIndex: number;
  slotsPerRow: number;
  slotCount: number;
  scale: number;
  overlap: number;
  sceneryCount: number;
  slots: GardenLayoutSlot[];
};

function getRowKind(habit: GardenHabit): string {
  return habit.kind === "savings" ? "savings" : habit.difficulty;
}

export function getGardenLayout(
  activeHabits: GardenHabit[],
): { rows: GardenLayoutRow[]; overflow: GardenHabit[] } {
  const rows = GARDEN_RULES.rows.flatMap((configuration) =>
    configuration.rowNumbers.map((rowNumber, rowIndex) => {
      const start = rowIndex * configuration.slotsPerRow;
      const slotCount = Math.min(
        configuration.slotsPerRow,
        configuration.slotCount - start,
      );
      const slots: GardenLayoutSlot[] = Array.from(
        { length: slotCount },
        (_, index) => ({
          slotIndex: start + index,
          habit: null,
        }),
      );
      return {
        kind: configuration.kind,
        rowNumber,
        rowIndex,
        slotsPerRow: configuration.slotsPerRow,
        slotCount,
        scale: configuration.scale,
        overlap: configuration.overlap,
        sceneryCount: configuration.sceneryCount,
        slots,
      };
    }),
  );
  const placed = new Set<string>();

  for (const habit of activeHabits) {
    const slotIndex = habit.slotIndex;
    if (slotIndex === null) continue;
    const row = rows.find(
      (candidate) =>
        candidate.kind === getRowKind(habit) &&
        slotIndex >= candidate.rowIndex * candidate.slotsPerRow &&
        slotIndex <
          candidate.rowIndex * candidate.slotsPerRow + candidate.slotCount,
    );
    if (!row) continue;
    const slot = row.slots.find(
      (candidate) => candidate.slotIndex === slotIndex,
    );
    if (slot && !slot.habit) {
      slot.habit = habit;
      placed.add(habit.id);
    }
  }

  for (const habit of activeHabits) {
    if (placed.has(habit.id) || habit.slotIndex !== null) continue;
    const row = rows.find(
      (candidate) =>
        candidate.kind === getRowKind(habit) &&
        candidate.slots.some((slot) => slot.habit === null),
    );
    const slot = row?.slots.find((candidate) => candidate.habit === null);
    if (slot) {
      slot.habit = habit;
      placed.add(habit.id);
    }
  }

  return {
    rows,
    overflow: activeHabits.filter((habit) => !placed.has(habit.id)),
  };
}
