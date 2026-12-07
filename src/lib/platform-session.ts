export const RETURN_TO_PLATFORM = "gtgta:return-to-platform";
export const SESSION_ENDING = "gtgta:session-ending";

export function requestPlatformReturn() {
  window.dispatchEvent(new Event(SESSION_ENDING));
  window.parent.postMessage(RETURN_TO_PLATFORM, window.location.origin);
}
