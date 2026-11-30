import { PAGE_TRANSITION_CONFIG } from "../config/pageTransitions";

type NativePageTransition = {
  finished: Promise<unknown>;
  skipTransition: () => void;
};

export type StartNativePageTransition = (
  updateCallback: () => void,
) => NativePageTransition;

let cancelActiveTransition: (() => void) | undefined;

export function cancelActiveNativePageTransition(): void {
  cancelActiveTransition?.();
}

export function runNativePageTransition(
  update: () => void,
  startTransition: StartNativePageTransition | undefined,
  onFailure: (error: unknown) => void,
): boolean {
  if (!startTransition) {
    update();
    return false;
  }

  cancelActiveNativePageTransition();
  let updated = false;
  let cancelled = false;
  let transition: NativePageTransition | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const clearWatchdog = () => {
    if (timeout) clearTimeout(timeout);
    timeout = undefined;
  };
  const cancel = () => {
    cancelled = true;
    clearWatchdog();
    try {
      transition?.skipTransition();
    } catch (error) {
      onFailure(error);
    }
    if (cancelActiveTransition === cancel) cancelActiveTransition = undefined;
  };
  cancelActiveTransition = cancel;
  const commit = () => {
    if (updated || cancelled) return;
    updated = true;
    update();
  };

  try {
    transition = startTransition(commit);
    timeout = setTimeout(() => {
      if (!updated) {
        onFailure(new Error("Page transition exceeded its time limit."));
        commit();
      }
      try {
        transition?.skipTransition();
      } catch (error) {
        onFailure(error);
      }
    }, PAGE_TRANSITION_CONFIG.maximumTransitionMs);
    void transition.finished.then(
      () => {
        clearWatchdog();
        if (cancelActiveTransition === cancel) cancelActiveTransition = undefined;
      },
      (error: unknown) => {
        clearWatchdog();
        if (!cancelled) {
          onFailure(error);
          commit();
        }
        if (cancelActiveTransition === cancel) cancelActiveTransition = undefined;
      },
    );
    return true;
  } catch (error) {
    clearWatchdog();
    if (cancelActiveTransition === cancel) cancelActiveTransition = undefined;
    onFailure(error);
    commit();
    return false;
  }
}

let gardenTransitionTimeout: ReturnType<typeof setTimeout> | undefined;

export function startGardenTransitionOverlay(): void {
  document.documentElement.dataset.gardenTransitionActive = "true";
  if (gardenTransitionTimeout) clearTimeout(gardenTransitionTimeout);
  gardenTransitionTimeout = setTimeout(() => {
    delete document.documentElement.dataset.gardenTransitionActive;
    gardenTransitionTimeout = undefined;
  }, PAGE_TRANSITION_CONFIG.homeToDashboard.durationMs);
}

export function markPageTransitionContent(
  duration: number = PAGE_TRANSITION_CONFIG.default.durationMs,
): void {
  const content = document.getElementById("page-content");
  if (!content) return;
  content.dataset.transitionActive = "true";
  setTimeout(() => {
    delete content.dataset.transitionActive;
  }, duration);
}
