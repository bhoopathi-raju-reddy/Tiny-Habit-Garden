export const PAGE_TRANSITION_CONFIG = {
  enabled: true,
  default: {
    durationMs: 250,
    distancePx: 10,
    easing: "ease-out",
  },
  homeToDashboard: {
    enabled: true,
    durationMs: 400,
    easing: "ease-in-out",
    gradientStart: "#fffdf7",
    gradientEnd: "#dcebd7",
  },
  maximumTransitionMs: 500,
} as const;

export type PageTransitionMode = "none" | "native" | "fallback";

type PageTransitionDecision = {
  fromPathname: string;
  toPathname: string;
  firstLoad: boolean;
  reducedMotion: boolean;
  nativeSupported: boolean;
  enabled?: boolean;
};

export function getPageTransitionMode({
  fromPathname,
  toPathname,
  firstLoad,
  reducedMotion,
  nativeSupported,
  enabled = PAGE_TRANSITION_CONFIG.enabled,
}: PageTransitionDecision): PageTransitionMode {
  if (
    !enabled ||
    firstLoad ||
    fromPathname === toPathname ||
    reducedMotion
  ) {
    return "none";
  }
  return nativeSupported ? "native" : "fallback";
}

export function isHomeToDashboardTransition(
  fromPathname: string,
  toPathname: string,
  reducedMotion: boolean,
): boolean {
  return (
    PAGE_TRANSITION_CONFIG.enabled &&
    PAGE_TRANSITION_CONFIG.homeToDashboard.enabled &&
    !reducedMotion &&
    fromPathname === "/" &&
    toPathname === "/app"
  );
}

export function getPageTransitionCssVariables(): Record<string, string> {
  return {
    "--page-transition-duration": `${PAGE_TRANSITION_CONFIG.default.durationMs}ms`,
    "--page-transition-distance": `${PAGE_TRANSITION_CONFIG.default.distancePx}px`,
    "--page-transition-easing": PAGE_TRANSITION_CONFIG.default.easing,
    "--garden-transition-duration": `${PAGE_TRANSITION_CONFIG.homeToDashboard.durationMs}ms`,
    "--garden-transition-easing": PAGE_TRANSITION_CONFIG.homeToDashboard.easing,
    "--garden-transition-gradient-start":
      PAGE_TRANSITION_CONFIG.homeToDashboard.gradientStart,
    "--garden-transition-gradient-end":
      PAGE_TRANSITION_CONFIG.homeToDashboard.gradientEnd,
  };
}

export function applyPageTransitionCssVariables(
  style: Pick<CSSStyleDeclaration, "setProperty">,
): void {
  for (const [name, value] of Object.entries(getPageTransitionCssVariables())) {
    style.setProperty(name, value);
  }
}
