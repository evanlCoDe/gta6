export const FREE_TRIAL_DURATION_MS = 5 * 60 * 60 * 1000;
export const FREE_TRIAL_EXPIRATION_KEY = "grand-theft-gta.free-trial.expires-at";
export const FREE_TRIAL_CHANGED_EVENT = "gtgta:free-trial-changed";
export const FREE_TRIAL_EXPIRED_EVENT = "gtgta:free-trial-expired";

export type FreeTrialState =
  | { status: "running"; expiresAt: number }
  | { status: "paused"; remainingMs: number };

function isTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export function writeFreeTrialState(state: FreeTrialState) {
  window.localStorage.setItem(FREE_TRIAL_EXPIRATION_KEY, JSON.stringify(state));
  window.dispatchEvent(new Event(FREE_TRIAL_CHANGED_EVENT));
}

export function readFreeTrialState(): FreeTrialState | null {
  const savedState = window.localStorage.getItem(FREE_TRIAL_EXPIRATION_KEY);
  if (savedState === null) return null;

  const legacyExpiration = Number(savedState);
  if (Number.isSafeInteger(legacyExpiration) && legacyExpiration > 0) {
    return { status: "running", expiresAt: legacyExpiration };
  }

  let state: unknown;
  try {
    state = JSON.parse(savedState);
  } catch {
    throw new Error("The saved free-trial state is invalid.");
  }

  if (
    typeof state === "object" &&
    state !== null &&
    "status" in state &&
    state.status === "running" &&
    "expiresAt" in state &&
    isTimestamp(state.expiresAt)
  ) {
    return { status: "running", expiresAt: state.expiresAt };
  }

  if (
    typeof state === "object" &&
    state !== null &&
    "status" in state &&
    state.status === "paused" &&
    "remainingMs" in state &&
    typeof state.remainingMs === "number" &&
    Number.isFinite(state.remainingMs) &&
    state.remainingMs >= 0 &&
    state.remainingMs <= FREE_TRIAL_DURATION_MS
  ) {
    return { status: "paused", remainingMs: state.remainingMs };
  }

  throw new Error("The saved free-trial state is invalid.");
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
