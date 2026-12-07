(() => {
  "use strict";

  let mode = "balanced";
  try {
    const savedMode = localStorage.getItem("platform-performance-mode");
    if (savedMode === "performance" || savedMode === "balanced" || savedMode === "quality") {
      mode = savedMode;
    }
  } catch {
    // Keep the conservative default when storage is unavailable.
  }

  const nativePixelRatio = window.devicePixelRatio || 1;
  const pixelRatioCap = mode === "performance" ? 0.75 : mode === "balanced" ? 1 : nativePixelRatio;
  Object.defineProperty(window, "platformPerformanceMode", { value: mode });
  Object.defineProperty(window, "platformRenderScale", { value: Math.min(nativePixelRatio, pixelRatioCap) });
  Object.defineProperty(window, "devicePixelRatio", {
    configurable: true,
    get: () => Math.min(nativePixelRatio, pixelRatioCap),
  });

  if (mode === "performance") {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      if (type === "webgl" || type === "webgl2") {
        return getContext.call(this, type, { ...options, antialias: false });
      }
      return getContext.call(this, type, options);
    };
  }

  const targetFrameInterval = mode === "performance" ? 1000 / 30 : mode === "balanced" ? 1000 / 45 : 0;
  if (targetFrameInterval) {
    const nativeRequestAnimationFrame = window.requestAnimationFrame.bind(window);
    const nativeCancelAnimationFrame = window.cancelAnimationFrame.bind(window);
    const callbacks = new Map();
    let nextCallbackId = 0;
    let lastDeliveredFrame = -Infinity;
    let nativeFrameId = 0;
    let scheduled = false;
    let delivering = false;

    function scheduleFrame() {
      if (scheduled || delivering || callbacks.size === 0) return;
      scheduled = true;
      nativeFrameId = nativeRequestAnimationFrame((time) => {
        scheduled = false;
        if (time - lastDeliveredFrame < targetFrameInterval - 0.5) {
          scheduleFrame();
          return;
        }

        lastDeliveredFrame = time;
        const frameCallbacks = [...callbacks.values()];
        callbacks.clear();
        delivering = true;
        for (const callback of frameCallbacks) {
          try {
            callback.call(window, time);
          } catch (error) {
            window.setTimeout(() => { throw error; });
          }
        }
        delivering = false;
        scheduleFrame();
      });
    }

    window.requestAnimationFrame = (callback) => {
      const callbackId = ++nextCallbackId;
      callbacks.set(callbackId, callback);
      scheduleFrame();
      return callbackId;
    };
    window.cancelAnimationFrame = (callbackId) => {
      callbacks.delete(callbackId);
      if (callbacks.size === 0 && scheduled) {
        nativeCancelAnimationFrame(nativeFrameId);
        nativeFrameId = 0;
        scheduled = false;
      }
    };
  }
})();
