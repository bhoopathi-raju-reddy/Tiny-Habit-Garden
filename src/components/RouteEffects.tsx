import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import {
  getPageTransitionMode,
  isHomeToDashboardTransition,
  PAGE_TRANSITION_CONFIG,
} from "../config/pageTransitions";
import { SITE_CONTENT } from "../content/siteContent";
import { startGardenTransitionOverlay } from "../utils/pageTransitionRuntime";

export default function RouteEffects() {
  const { pathname } = useLocation();
  const previousPathname = useRef(pathname);
  const previousTransitionPathname = useRef(pathname);

  useEffect(() => {
    const titleKey =
      pathname === "/"
        ? "home"
        : pathname === "/app"
          ? "app"
          : pathname === "/garden"
            ? "garden"
            : pathname === "/habits"
              ? "habits"
              : pathname === "/plants"
                ? "plants"
                : pathname === "/how-it-works"
                  ? "howItWorks"
                  : pathname === "/about"
                    ? "about"
                    : pathname === "/signup"
                      ? "signup"
                      : pathname === "/verify"
                        ? "verify"
                        : pathname === "/reset" ||
                            pathname === "/reset-password"
                          ? "reset"
                          : pathname === "/forgot" ||
                              pathname === "/forgot-password"
                            ? "forgot"
                            : pathname === "/login"
                              ? "login"
                              : "notFound";
    document.title = SITE_CONTENT.pageTitles[titleKey];
    window.scrollTo({ top: 0, behavior: "auto" });

    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;

    const frame = window.requestAnimationFrame(() => {
      document.getElementById("page-title")?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  useEffect(() => {
    const fromPathname = previousTransitionPathname.current;
    if (fromPathname === pathname) return;
    previousTransitionPathname.current = pathname;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const mode = getPageTransitionMode({
      fromPathname,
      toPathname: pathname,
      firstLoad: false,
      reducedMotion,
      nativeSupported: typeof document.startViewTransition === "function",
    });
    if (mode !== "fallback") return;

    const content = document.getElementById("page-content");
    content?.setAttribute("data-transition-active", "true");
    content?.setAttribute("data-transition-fallback", "true");

    if (isHomeToDashboardTransition(fromPathname, pathname, reducedMotion)) {
      startGardenTransitionOverlay();
    }

    const duration = isHomeToDashboardTransition(
      fromPathname,
      pathname,
      reducedMotion,
    )
      ? PAGE_TRANSITION_CONFIG.homeToDashboard.durationMs
      : PAGE_TRANSITION_CONFIG.default.durationMs;
    const timeout = window.setTimeout(() => {
      content?.removeAttribute("data-transition-active");
      content?.removeAttribute("data-transition-fallback");
    }, duration);
    return () => window.clearTimeout(timeout);
  }, [pathname]);

  return null;
}
