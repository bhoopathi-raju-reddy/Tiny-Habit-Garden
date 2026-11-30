import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { GardenHabit } from "../logic/types";
import Garden from "./Garden";

const today = "2026-05-01";

function createHabit(index: number): GardenHabit {
  return {
    id: `habit-${index}`,
    name: `Habit ${index}`,
    createdAt: `${today}T12:00:00.000Z`,
    completions: [],
    kind: "habit",
    dailyAmount: 10,
    slotIndex: index,
    archivedAt: null,
    growthTotal: 0,
    difficulty: "easy",
    durationType: "ongoing",
    startDate: today,
    endDate: null,
    plantSpecies: "tulsi",
    status: "active",
    goalText: null,
    goalNote: null,
    goalOutcome: null,
    goalOutcomeNote: null,
  };
}

function renderGarden(habits: GardenHabit[]): string {
  return renderToStaticMarkup(
    <Garden
      habits={habits}
      growthTotals={{}}
      today={today}
      onPlantFirstHabit={vi.fn()}
    />,
  );
}

describe("Garden", () => {
  it("shows a first-plant invitation without plant-like decorations when empty", () => {
    const markup = renderGarden([]);

    expect(markup).toContain('data-plant-count="0"');
    expect(markup).toContain('class="garden-empty-message" role="status"');
    expect(markup).toContain("Your garden is waiting for its first plant");
    expect(markup).toContain("Plant your first habit");
    expect(markup).not.toContain("garden-decoration-flower");
    expect(markup).not.toContain('class="garden-plant"');
    expect(markup.match(/garden-decoration-grass/g)).toHaveLength(3);
    expect(markup.match(/garden-decoration-pebble/g)).toHaveLength(3);
  });

  it("adds decorative flowers as the garden gains plants", () => {
    const markup = renderGarden([createHabit(0), createHabit(1), createHabit(2)]);

    expect(markup).toContain('data-plant-count="3"');
    expect(markup).toContain("garden-decoration-flower");
    expect(markup).not.toContain("garden-empty-message");
  });
});
