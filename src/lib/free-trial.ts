export const FREE_TRIAL_DURATION_MS = 5 * 60 * 60 * 1000;
export const FREE_TRIAL_CHANGED_EVENT = "gtgta:free-trial-changed";
export const FREE_TRIAL_EXPIRED_EVENT = "gtgta:free-trial-expired";

export type FreeTrialState =
  | { status: "running"; expiresAt: number }
  | { status: "paused"; remainingMs: number };

declare global {
  interface Window {
    __gtgtaFreeTrial?: FreeTrialState;
  }
}

function trialWindow() {
  const top = window.top;
  try {
    if (top?.location.origin === window.location.origin) return top;
  } catch {
    // An externally embedded game keeps its own trial.
  }
  return window;
}

function writeFreeTrialState(state: FreeTrialState) {
  const owner = trialWindow();
  owner.__gtgtaFreeTrial = state;
  owner.dispatchEvent(new Event(FREE_TRIAL_CHANGED_EVENT));
}

export function subscribeToFreeTrial(update: () => void) {
  const owner = trialWindow();
  owner.addEventListener(FREE_TRIAL_CHANGED_EVENT, update);
  return () => owner.removeEventListener(FREE_TRIAL_CHANGED_EVENT, update);
}

export function readFreeTrialState(): FreeTrialState | null {
  return trialWindow().__gtgtaFreeTrial ?? null;
}

export function startFreeTrial() {
  const existingState = readFreeTrialState();
  if (existingState !== null) return existingState;

  const state: FreeTrialState = {
    status: "running",
    expiresAt: Date.now() + FREE_TRIAL_DURATION_MS,
  };
  writeFreeTrialState(state);
  return state;
}

export function setFreeTrialRouteActive(isGameRoute: boolean, now = Date.now()) {
  const state = readFreeTrialState();
  if (state === null) return null;

  if (!isGameRoute && state.status === "running") {
    const pausedState: FreeTrialState = {
      status: "paused",
      remainingMs: Math.max(0, state.expiresAt - now),
    };
    writeFreeTrialState(pausedState);
    return pausedState;
  }

  if (isGameRoute && state.status === "paused") {
    const runningState: FreeTrialState = {
      status: "running",
      expiresAt: now + state.remainingMs,
    };
    writeFreeTrialState(runningState);
    return runningState;
  }

  return state;
}
