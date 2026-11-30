import { useCallback, type MouseEvent, type ComponentProps } from "react";
import { flushSync } from "react-dom";
import {
  Link as RouterLink,
  NavLink as RouterNavLink,
  resolvePath,
  useLocation,
  useNavigate,
  type NavigateOptions,
  type To,
} from "react-router-dom";
import {
  getPageTransitionMode,
  isHomeToDashboardTransition,
  PAGE_TRANSITION_CONFIG,
} from "../config/pageTransitions";
import {
  cancelActiveNativePageTransition,
  markPageTransitionContent,
  runNativePageTransition,
  startGardenTransitionOverlay,
} from "../utils/pageTransitionRuntime";

type TransitionLinkProps = ComponentProps<typeof RouterLink>;
type TransitionNavLinkProps = ComponentProps<typeof RouterNavLink>;

export function usePageTransitionNavigate() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return useCallback(
    (to: To, options?: NavigateOptions, resolvedPathname?: string) => {
      const toPathname =
        resolvedPathname ?? resolvePath(to, pathname).pathname;
      const reducedMotion =
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const mode = getPageTransitionMode({
        fromPathname: pathname,
        toPathname,
        firstLoad: false,
        reducedMotion,
        nativeSupported: typeof document.startViewTransition === "function",
      });

      if (mode === "none") {
        if (toPathname !== pathname) cancelActiveNativePageTransition();
        navigate(to, { ...options, viewTransition: false });
        return;
      }

      const gardenTransition = isHomeToDashboardTransition(
        pathname,
        toPathname,
        reducedMotion,
      );
      if (mode === "fallback") {
        cancelActiveNativePageTransition();
        if (gardenTransition) startGardenTransitionOverlay();
        navigate(to, { ...options, viewTransition: false });
        return;
      }

      if (gardenTransition) startGardenTransitionOverlay();
      runNativePageTransition(
        () => {
          flushSync(() => navigate(to, { ...options, viewTransition: false }));
          markPageTransitionContent(
            gardenTransition
              ? PAGE_TRANSITION_CONFIG.homeToDashboard.durationMs
              : PAGE_TRANSITION_CONFIG.default.durationMs,
          );
        },
        document.startViewTransition.bind(document),
        (error) => {
          console.warn("Page transition failed; navigation continues.", error);
        },
      );
    },
    [navigate, pathname],
  );
}

function shouldInterceptClick(
  event: MouseEvent<HTMLAnchorElement>,
  target: string | undefined,
  reloadDocument: boolean | undefined,
): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !reloadDocument &&
    (!target || target === "_self")
  );
}

export function TransitionLink({
  onClick,
  to,
  target,
  reloadDocument,
  ...props
}: TransitionLinkProps) {
  const navigateWithTransition = usePageTransitionNavigate();
  const location = useLocation();
  const resolvedPathname = resolvePath(to, location.pathname).pathname;

  return (
    <RouterLink
      {...props}
      to={to}
      target={target}
      reloadDocument={reloadDocument}
      viewTransition={false}
      onClick={(event) => {
        onClick?.(event);
        if (
          !shouldInterceptClick(event, target, reloadDocument) ||
          resolvedPathname === location.pathname
        ) {
          return;
        }
        event.preventDefault();
        navigateWithTransition(to, {
          replace: props.replace,
          state: props.state,
          preventScrollReset: props.preventScrollReset,
          relative: props.relative,
        }, resolvedPathname);
      }}
    />
  );
}

export function TransitionNavLink({
  onClick,
  to,
  target,
  reloadDocument,
  ...props
}: TransitionNavLinkProps) {
  const navigateWithTransition = usePageTransitionNavigate();
  const location = useLocation();
  const resolvedPathname = resolvePath(to, location.pathname).pathname;

  return (
    <RouterNavLink
      {...props}
      to={to}
      target={target}
      reloadDocument={reloadDocument}
      viewTransition={false}
      onClick={(event) => {
        onClick?.(event);
        if (
          !shouldInterceptClick(event, target, reloadDocument) ||
          resolvedPathname === location.pathname
        ) {
          return;
        }
        event.preventDefault();
        navigateWithTransition(to, {
          replace: props.replace,
          state: props.state,
          preventScrollReset: props.preventScrollReset,
          relative: props.relative,
        }, resolvedPathname);
      }}
    />
  );
}
