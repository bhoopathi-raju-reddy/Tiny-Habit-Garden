import { describe, expect, it, vi } from "vitest";
import {
  applyPageTransitionCssVariables,
  getPageTransitionCssVariables,
  getPageTransitionMode,
  isHomeToDashboardTransition,
  PAGE_TRANSITION_CONFIG,
} from "./pageTransitions";
import { runNativePageTransition } from "../utils/pageTransitionRuntime";

describe("page transition configuration", () => {
  it("applies the configured durations, distance, and easing as CSS variables", () => {
    const setProperty = vi.fn();

    applyPageTransitionCssVariables({ setProperty });

    expect(setProperty).toHaveBeenCalledWith(
      "--page-transition-duration",
      "250ms",
    );
    expect(setProperty).toHaveBeenCalledWith(
      "--page-transition-distance",
      "10px",
    );
    expect(setProperty).toHaveBeenCalledWith(
      "--page-transition-easing",
      "ease-out",
    );
    expect(setProperty).toHaveBeenCalledWith(
      "--garden-transition-duration",
      "400ms",
    );
    expect(getPageTransitionCssVariables()).toMatchObject({
      "--garden-transition-gradient-start": "#fffdf7",
      "--garden-transition-gradient-end": "#dcebd7",
    });
  });

  it("keeps the garden transition enabled by default and caps all effects at 500ms", () => {
    expect(PAGE_TRANSITION_CONFIG.homeToDashboard.enabled).toBe(true);
    expect(PAGE_TRANSITION_CONFIG.default.durationMs).toBeLessThanOrEqual(
      PAGE_TRANSITION_CONFIG.maximumTransitionMs,
    );
    expect(PAGE_TRANSITION_CONFIG.homeToDashboard.durationMs).toBeLessThanOrEqual(
      PAGE_TRANSITION_CONFIG.maximumTransitionMs,
    );
  });
});

describe("page transition decisions", () => {
  const createDecision = (
    overrides: Partial<Parameters<typeof getPageTransitionMode>[0]> = {},
  ) => ({
    fromPathname: "/",
    toPathname: "/app",
    firstLoad: false,
    reducedMotion: false,
    nativeSupported: true,
    ...overrides,
  });

  it("uses native transitions when available and CSS fallback otherwise", () => {
    expect(getPageTransitionMode(createDecision())).toBe("native");
    expect(
      getPageTransitionMode(createDecision({ nativeSupported: false })),
    ).toBe("fallback");
  });

  it("skips first load, same-page hash changes, and reduced motion", () => {
    expect(
      getPageTransitionMode(createDecision({ firstLoad: true })),
    ).toBe("none");
    expect(
      getPageTransitionMode(
        createDecision({
          fromPathname: "/how-it-works",
          toPathname: "/how-it-works",
        }),
      ),
    ).toBe("none");
    expect(
      getPageTransitionMode(createDecision({ reducedMotion: true })),
    ).toBe("none");
  });

  it("limits the garden-specific effect to Home-to-dashboard navigation", () => {
    expect(isHomeToDashboardTransition("/", "/app", false)).toBe(true);
    expect(isHomeToDashboardTransition("/garden", "/app", false)).toBe(false);
    expect(isHomeToDashboardTransition("/", "/app", true)).toBe(false);
  });
});

describe("native transition runtime fallback", () => {
  it("navigates immediately when the browser has no View Transitions API", () => {
    const update = vi.fn();

    expect(runNativePageTransition(update, undefined, vi.fn())).toBe(false);
    expect(update).toHaveBeenCalledOnce();
  });

  it("continues navigation when starting a native transition throws", () => {
    const update = vi.fn();
    const onFailure = vi.fn();
    const startTransition = vi.fn(() => {
      throw new Error("native transition unavailable");
    });

    expect(
      runNativePageTransition(update, startTransition, onFailure),
    ).toBe(false);
    expect(onFailure).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledOnce();
  });
});
