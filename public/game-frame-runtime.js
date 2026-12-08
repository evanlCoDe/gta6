"use strict";

window.gameFrameRuntime = (() => {
  const errorChannel = document.currentScript.dataset.errorChannel ?? "among-us-game";
  let mode;
  try {
    mode = localStorage.getItem("platform-performance-mode");
  } catch {
    mode = "balanced";
  }

  const performance = mode === "performance";
  const frameInterval = performance ? 1000 / 30 : 0;
  let frameId = 0;
  let lastFrame = -Infinity;
  let stopped = false;
  let audio;

  function schedule(callback) {
    if (stopped) return;
    frameId = requestAnimationFrame((time) => {
      if (time - lastFrame < frameInterval - 0.5) {
        schedule(callback);
        return;
      }
      lastFrame = time;
      callback(time);
    });
  }

  function enableAudio() {
    if (stopped || !window.AudioContext) return;
    audio ??= new AudioContext();
    void audio.resume().catch(() => {});
  }

  function sound(frequency) {
    if (stopped || audio?.state !== "running") return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime;
    gain.gain.setValueAtTime(0.06, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
    oscillator.frequency.value = frequency;
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(start + 0.18);
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frameId);
    if (audio) void audio.close().catch(() => {});
  }

  function reportError() {
    parent.postMessage({ channel: errorChannel, type: "failed" }, location.origin);
  }

  addEventListener("error", reportError);
  addEventListener("unhandledrejection", reportError);
  addEventListener("pagehide", stop);
  return { performance, schedule, enableAudio, sound, stop };
})();

window.amongRuntime = window.gameFrameRuntime;
