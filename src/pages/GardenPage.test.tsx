import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import GardenPage from "./GardenPage";

describe("GardenPage headings", () => {
  it("uses one page title and a distinct garden-card heading", () => {
    const markup = renderToStaticMarkup(
      <GardenPage
        habits={[]}
        growthTotals={{}}
        today="2026-05-01"
        onPlantFirstHabit={vi.fn()}
        onArchive={vi.fn()}
        onRestore={vi.fn()}
      />,
    );

    expect(markup.match(/<h1\b/g)).toHaveLength(1);
    expect(markup.match(/<h[1-6]\b[^>]*>Your garden<\/h[1-6]>/g)).toHaveLength(1);
    expect(markup).toContain("<h2 id=\"garden-title\">Garden scene</h2>");
  });
});
