import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import EmptyState from "./EmptyState";

describe("EmptyState", () => {
  it("announces the no-habits message and offers both next steps", () => {
    const markup = renderToStaticMarkup(
      <EmptyState
        onPlantFirstHabit={vi.fn()}
        onTryExamples={vi.fn()}
      />,
    );

    expect(markup).toContain('role="status"');
    expect(markup).toContain("<h2");
    expect(markup).toContain("No habits yet");
    expect(markup).toContain(
      "Plant your first tiny habit and watch it grow.",
    );
    expect(markup).toContain("Plant your first habit");
    expect(markup).toContain("Try example habits");
  });
});
