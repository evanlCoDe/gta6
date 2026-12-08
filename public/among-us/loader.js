"use strict";

const $ = (id) => document.getElementById(id);
const game = $("game");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let progress = 0;
let frameId = 0;
let state = "loading";
let loadStarted = 0;
const duration = 6000 + Math.random() * 4000;
const weights = Array.from({ length: 8 }, () => .45 + Math.random() * 1.2);
const totalWeight = weights.reduce((total, weight) => total + weight, 0);
const points = [0];
for (const weight of weights) points.push(points.at(-1) + weight / totalWeight);
points[8] = 1;

function paint(value, running) {
  progress = value;
  const distance = progress * $("track").getBoundingClientRect().width;
  $("fill").style.transform = `scaleX(${progress})`;
  $("runner").style.transform = `translateX(${distance}px)`;
  const percent = Math.floor(progress * 100 + 1e-8);
  $("percent").textContent = percent + "%";
  $("track").setAttribute("aria-valuenow", percent);
  const phase = distance / 24 * Math.PI * 2;
  const swing = running && !reduced ? Math.sin(phase) : 0;
  const lift = running && !reduced ? -Math.abs(swing) * 2.1 : 0;
  $("farLeg").setAttribute("transform", `rotate(${-swing * 30} 29 47)`);
  $("nearLeg").setAttribute("transform", `rotate(${swing * 33} 41 47)`);
  $("bob").setAttribute("transform", `translate(0 ${lift})`);
}

function notify(type) {
  if (parent !== window) parent.postMessage({ channel: "among-us", type }, location.origin);
}

function stop() {
  cancelAnimationFrame(frameId);
  game.contentWindow?.amongRuntime?.stop();
  game.remove();
}

function fail(message) {
  if (state === "error" || state === "stopped") return;
  state = "error";
  stop();
  if (parent !== window) {
    notify("failed");
    return;
  }
  $("content").hidden = true;
  $("ready").hidden = true;
  $("error").hidden = false;
  $("reason").textContent = message;
  $("retry").focus();
}

function tick(now) {
  const elapsed = now - loadStarted;
  const child = game.contentWindow;
  const canvas = child?.document.getElementById("world");
  const ready = canvas?.width > 0 && canvas.height > 0 && child.__amongState?.().phase === "menu";
  const t = Math.min(1, elapsed / duration);
  const segment = Math.min(7, Math.floor(t * 8));
  const progress = points[segment] + (points[segment + 1] - points[segment]) * (t * 8 - segment);
  paint(Math.min(progress, ready ? 1 : .96), !ready || t < 1);
  if (t >= 1 && ready) {
    state = "ready";
    $("status").textContent = "READY";
    $("ready").hidden = false;
    notify("loader-ready");
  } else if (elapsed > 15000) {
    fail("The game took too long to start. Please try again.");
  } else {
    frameId = requestAnimationFrame(tick);
  }
}

function play() {
  if (state !== "ready") return;
  state = "playing";
  game.classList.add("live");
  $("loader").hidden = true;
  game.focus();
  notify("game-ready");
}

window.platformEmbeddedSession = {
  stop() {
    state = "stopped";
    stop();
  },
};
addEventListener("message", (event) => {
  if (event.origin !== location.origin) return;
  if (event.source === game.contentWindow && event.data?.channel === "among-us-game" && event.data.type === "failed") {
    fail("The game encountered an error. Please try again.");
  }
  if (event.source === parent && event.data?.channel === "platform-host" && event.data.type === "stop") {
    window.platformEmbeddedSession.stop();
  }
});
$("retry").onclick = () => location.reload();
$("ready").onclick = play;
addEventListener("keydown", (event) => {
  if (event.key === "Enter" && state === "ready" && !event.repeat) {
    event.preventDefault();
    play();
  }
});
addEventListener("resize", () => {
  if (state === "ready" || state === "loading") paint(progress, state === "loading");
});
paint(0, false);
loadStarted = performance.now();
game.src = "./game.html";
frameId = requestAnimationFrame(tick);
