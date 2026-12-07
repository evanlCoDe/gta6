export type PerformanceMode = "automatic" | "performance" | "balanced" | "quality";
export type ResolvedPerformanceMode = "performance" | "balanced" | "quality";

export type DevicePerformance = {
  mode: ResolvedPerformanceMode;
  hardwareConcurrency: number;
  deviceMemory?: number;
  screenWidth: number;
  screenHeight: number;
  webgl: boolean;
  webgpu: boolean;
};

function webglAvailable() {
  let canvas: HTMLCanvasElement | undefined;
  try {
    canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2") || canvas.getContext("webgl");
    const loseContext = context?.getExtension("WEBGL_lose_context");
    loseContext?.loseContext();
    return Boolean(context);
  } catch {
    return false;
  } finally {
    canvas?.remove();
  }
}

export function resolveAutomaticPerformanceMode(): ResolvedPerformanceMode {
  if (typeof window === "undefined") return "balanced";

  const navigatorWithMemory = navigator as Navigator & { deviceMemory?: number };
  const threads = navigator.hardwareConcurrency || 2;
  const memory = navigatorWithMemory.deviceMemory;
  const pixels = window.screen.width * window.screen.height;
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;

  if (!webglAvailable()) return "performance";
  if (threads <= 4 || (memory !== undefined && memory <= 4) || (coarsePointer && pixels >= 1_000_000)) {
    return "performance";
  }
  if (threads <= 6 || (memory !== undefined && memory <= 8)) return "balanced";
  return "quality";
}

export function detectDevicePerformance(preference: PerformanceMode = "automatic"): DevicePerformance {
  const navigatorWithMemory = navigator as Navigator & { deviceMemory?: number };
  const mode = preference === "automatic"
    ? resolveAutomaticPerformanceMode()
    : preference === "performance" || preference === "quality"
      ? preference
      : "balanced";

  return {
    mode,
    hardwareConcurrency: navigator.hardwareConcurrency || 2,
    deviceMemory: navigatorWithMemory.deviceMemory,
    screenWidth: window.screen.width,
    screenHeight: window.screen.height,
    webgl: webglAvailable(),
    webgpu: "gpu" in navigator,
  };
}
