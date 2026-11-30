import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { SITE_CONTENT } from "../content/siteContent";

export default function RouteEffects() {
  const { pathname } = useLocation();
  const previousPathname = useRef(pathname);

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

  return null;
}
