import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { GardenHabit } from "../logic/types";
import GardenPage from "./GardenPage";

const today = "2026-05-01";

function createHabit(): GardenHabit {
  return {
    id: "habit-one",
    name: "A short walk",
    createdAt: `${today}T12:00:00.000Z`,
    completions: [today],
    kind: "habit",
    dailyAmount: 10,
    slotIndex: 0,
    archivedAt: null,
    growthTotal: 1,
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

describe("GardenPage headings", () => {
  it("uses one page title and a distinct garden-card heading", () => {
    const markup = renderToStaticMarkup(
      <GardenPage
        habits={[]}
        today={today}
        timeOfDay="afternoon"
        onPlantFirstHabit={vi.fn()}
        onToggleToday={vi.fn()}
        onArchive={vi.fn()}
        onRestore={vi.fn()}
      />,
    );

    expect(markup.match(/<h1\b/g)).toHaveLength(1);
    expect(markup.match(/<h[1-6]\b[^>]*>Your garden<\/h[1-6]>/g)).toHaveLength(1);
    expect(markup).toContain("<h2 id=\"garden-title\">Garden scene</h2>");
  });

  it("keeps the empty map state clear and the canvas decorative to screen readers", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => "map",
      },
    });
    const markup = renderToStaticMarkup(
      <GardenPage
        habits={[]}
        today={today}
        timeOfDay="afternoon"
        onPlantFirstHabit={vi.fn()}
        onToggleToday={vi.fn()}
        onArchive={vi.fn()}
        onRestore={vi.fn()}
      />,
    );
    vi.unstubAllGlobals();

    expect(markup).toContain('aria-label="Interactive top-down garden map"');
    expect(markup).toContain('class="garden-map-empty-state"');
    expect(markup).toContain("Your garden is a fresh, open space.");
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain("Plants in this garden");
    expect(markup).not.toContain('class="garden-plant"');
  });

  it("provides an accessible description of plants in the map", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => "map",
      },
    });
    const markup = renderToStaticMarkup(
      <GardenPage
        habits={[createHabit()]}
        today={today}
        timeOfDay="afternoon"
        onPlantFirstHabit={vi.fn()}
        onToggleToday={vi.fn()}
        onArchive={vi.fn()}
        onRestore={vi.fn()}
      />,
    );
    vi.unstubAllGlobals();

    expect(markup).toContain("Plants in this garden");
    expect(markup).toContain("A short walk");
    expect(markup).toContain("Tulsi ·");
    expect(markup).toContain('aria-hidden="true"');
  });
});
