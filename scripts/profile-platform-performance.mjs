import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

const origin = process.env.PERF_URL ?? "http://127.0.0.1:3000/";
const seconds = Number(process.env.PERF_SECONDS ?? 60);
const repetitions = Number(process.env.PERF_REPETITIONS ?? 5);
const cpuRates = (process.env.PERF_CPU_RATES ?? "1").split(",").map(Number);
const modes = (process.env.PERF_MODES ?? "quality,performance").split(",");
const selectedGames = new Set((process.env.PERF_GAMES ?? "").split(",").filter(Boolean));
const games = [
  { id: "gta6-free-trial", title: "GTA 6 Free Trial" },
  { id: "mountain-drift", title: "Mountain Drift" },
  { id: "metro-rush", title: "Metro Rush" },
  { id: "minecraft", title: "Minecraft" },
].filter((game) => selectedGames.size === 0 || selectedGames.has(game.id));
const outputPath = process.env.PERF_OUTPUT ?? "/tmp/platform-performance-results.json";
const results = [];
const hostDetails = execFileSync("sysctl", ["-n", "hw.model", "hw.memsize", "hw.ncpu"], { encoding: "utf8" })
  .trim()
  .split("\n");

function processSnapshot(rootPid) {
  const rows = execFileSync("ps", ["-axo", "pid=,ppid=,cputime=,rss="], { encoding: "utf8" })
    .trim()
    .split("\n")
    .map((line) => {
      const [pid, ppid, cpu, rss] = line.trim().split(/\s+/);
      return { pid: Number(pid), ppid: Number(ppid), cpuSeconds: parseCpuTime(cpu), rssBytes: Number(rss) * 1024 };
    });
  const descendants = new Set([rootPid]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const row of rows) {
      if (descendants.has(row.ppid) && !descendants.has(row.pid)) {
        descendants.add(row.pid);
        changed = true;
      }
    }
  }
  const owned = rows.filter((row) => descendants.has(row.pid));
  return {
    cpuSeconds: owned.reduce((sum, row) => sum + row.cpuSeconds, 0),
    rssBytes: owned.reduce((sum, row) => sum + row.rssBytes, 0),
  };
}

function parseCpuTime(value = "0") {
  const parts = value.split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return Number(value) || 0;
}

function percentile(values, ratio) {
  if (!values.length) return null;
  return values[Math.min(values.length - 1, Math.floor(values.length * ratio))];
}

async function findGameFrame(page, gameId) {
  const urls = {
    "gta6-free-trial": /\/game\/embedded\.html/,
    "mountain-drift": /\/mountain-drift\/game\.html/,
    minecraft: /\/minecraft\/game\.html/,
  };
  for (let attempt = 0; attempt < 120; attempt++) {
    const frame = page.frames().find((candidate) => gameId === "metro-rush"
      ? candidate.url() === "about:srcdoc"
      : urls[gameId].test(candidate.url()));
    if (frame) return frame;
    await page.waitForTimeout(500);
  }
  throw new Error(`Could not find the active ${gameId} game frame.`);
}

async function enterGame(page, game) {
  const session = page.locator(`iframe[title="${game.title} gameplay"]`);
  await session.waitFor({ state: "attached", timeout: 15_000 });
  const sessionFrame = await session.contentFrame();
  if (!sessionFrame) throw new Error(`Missing session frame for ${game.title}.`);

  if (game.id === "gta6-free-trial") {
    await sessionFrame.getByRole("button", { name: "Home", exact: true }).waitFor({ timeout: 60_000 });
  } else if (game.id === "mountain-drift") {
    const enter = sessionFrame.getByRole("link", { name: /Enter.*to play/ });
    await enter.waitFor({ timeout: 30_000 });
    await enter.click();
    await sessionFrame.getByRole("button", { name: "START DRIVING" }).click({ timeout: 30_000 });
  } else if (game.id === "metro-rush") {
    const ready = sessionFrame.locator("#ready");
    await ready.waitFor({ state: "visible", timeout: 60_000 });
    await ready.click();
  } else {
    const target = await findGameFrame(page, game.id);
    await target.getByRole("button", { name: "ENTER WORLD" }).waitFor({ timeout: 30_000 });
    await target.getByRole("button", { name: "ENTER WORLD" }).click();
  }

  const target = await findGameFrame(page, game.id);
  if (game.id === "gta6-free-trial") {
    await target.locator("#loading").waitFor({ state: "hidden", timeout: 120_000 });
    const skipIntro = target.locator("#skip-intro");
    if (await skipIntro.isVisible().catch(() => false)) await skipIntro.click();
  }
  return { session, sessionFrame, target };
}

async function profileRun(browser, browserPid, game, mode, repetition, rate) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  try {
  await context.addInitScript(({ mode }) => {
    if (window.top === window) {
      const existing = JSON.parse(localStorage.getItem("platform-preferences") || "{}");
      localStorage.setItem("platform-preferences", JSON.stringify({ ...existing, performance: mode }));
      localStorage.setItem("platform-performance-mode", mode);
    }
    window.__performanceLongTasks = [];
    try {
      new PerformanceObserver((list) => {
        window.__performanceLongTasks.push(...list.getEntries().map(({ duration, startTime }) => ({ duration, startTime })));
      }).observe({ type: "longtask", buffered: true });
    } catch {}
  }, { mode });

  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const before = processSnapshot(browserPid);
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Welcome", exact: true }).waitFor({ timeout: 30_000 });
  const framesBeforePlay = await page.locator("iframe").count();
  await page.locator(`[data-tile="${game.id}"]`).click();
  const gameRegion = game.id === "gta6-free-trial"
    ? page.getByRole("region", { name: "GTA 6 Free Trial home screen" })
    : page.getByRole("region", { name: game.title, exact: true });
  const play = gameRegion.getByRole("button", { name: "Play", exact: true });
  await play.waitFor({ timeout: 15_000 });
  const launchStart = Date.now();
  const initSamples = [];
  let previousProcess = processSnapshot(browserPid);
  const initSampler = setInterval(() => {
    const sample = processSnapshot(browserPid);
    initSamples.push(sample);
    previousProcess = sample;
  }, 500);
  await play.click();
  if (game.id === "gta6-free-trial") {
    const compatibilityDialog = page.getByRole("dialog", { name: "GAME COMPATIBILITY" });
    await compatibilityDialog.waitFor({ state: "visible", timeout: 10_000 });
    await compatibilityDialog.getByRole("button", { name: "Continue", exact: true }).click({ timeout: 10_000 });
  }

  let entered;
  let initError;
  try {
    entered = await enterGame(page, game);
  } catch (error) {
    initError = error instanceof Error ? error.message : String(error);
  } finally {
    clearInterval(initSampler);
  }
  const initializationMs = Date.now() - launchStart;
  const initializationPeakRss = Math.max(before.rssBytes, ...initSamples.map((sample) => sample.rssBytes));
  const initializationCpuSeconds = Math.max(0, previousProcess.cpuSeconds - before.cpuSeconds);

  let runtimeMetrics = null;
  let taskDurationSeconds = null;
  let scriptDurationSeconds = null;
  let cpuSamples = [];
  let memorySamples = [];
  let inputLatencyMs = [];
  let initialHeapBytes = null;
  if (entered) {
    await entered.target.evaluate(() => {
      const times = [];
      window.__performanceFrameIntervals = times;
      let previous;
      const sample = (now) => {
        if (previous !== undefined) times.push(now - previous);
        previous = now;
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    const initialFrameMetrics = await entered.target.evaluate(() => ({
      heap: performance.memory?.usedJSHeapSize ?? null,
      wasm: window.__performanceWasmMemories?.reduce((sum, memory) => sum + memory.buffer.byteLength, 0) ?? null,
      canvas: [...document.querySelectorAll("canvas")].map((canvas) => ({
        id: canvas.id,
        width: canvas.width,
        height: canvas.height,
        clientWidth: canvas.clientWidth,
        clientHeight: canvas.clientHeight,
      })),
      mode: window.platformPerformanceMode ?? localStorage.getItem("platform-performance-mode"),
      dpr: window.devicePixelRatio,
      longTasks: window.__performanceLongTasks ?? [],
    }));
    initialHeapBytes = initialFrameMetrics.heap;
    const initialPageMetrics = new Map((await cdp.send("Performance.getMetrics")).metrics.map((metric) => [metric.name, metric.value]));
    const rssStart = processSnapshot(browserPid);
    const started = Date.now();
    while (Date.now() - started < seconds * 1000) {
      await page.waitForTimeout(1000);
      const sampleTime = Date.now();
      const process = processSnapshot(browserPid);
      cpuSamples.push({ time: sampleTime, cpuSeconds: process.cpuSeconds, rssBytes: process.rssBytes });
      memorySamples.push(await entered.target.evaluate(() => ({
        heap: performance.memory?.usedJSHeapSize ?? null,
        wasm: window.__performanceWasmMemories?.reduce((sum, memory) => sum + memory.buffer.byteLength, 0) ?? null,
      })));
      const latencyStart = performance.now();
      await page.mouse.move(700 + (cpuSamples.length % 8) * 2, 450 + (cpuSamples.length % 6) * 2);
      inputLatencyMs.push(performance.now() - latencyStart);
    }
    const finalPageMetrics = new Map((await cdp.send("Performance.getMetrics")).metrics.map((metric) => [metric.name, metric.value]));
    taskDurationSeconds = (finalPageMetrics.get("TaskDuration") ?? 0) - (initialPageMetrics.get("TaskDuration") ?? 0);
    scriptDurationSeconds = (finalPageMetrics.get("ScriptDuration") ?? 0) - (initialPageMetrics.get("ScriptDuration") ?? 0);

    const frameResult = await entered.target.evaluate(() => {
      const intervals = [...(window.__performanceFrameIntervals ?? [])].sort((a, b) => a - b);
      const longTasks = window.__performanceLongTasks ?? [];
      return {
        intervals,
        longTasks,
        heap: performance.memory?.usedJSHeapSize ?? null,
        wasm: window.__performanceWasmMemories?.reduce((sum, memory) => sum + memory.buffer.byteLength, 0) ?? null,
        canvas: [...document.querySelectorAll("canvas")].map((canvas) => ({
          id: canvas.id,
          width: canvas.width,
          height: canvas.height,
          clientWidth: canvas.clientWidth,
          clientHeight: canvas.clientHeight,
        })),
        gameState: window.__gameState?.() ?? window.__blockfrontState?.() ?? window.__metroState?.() ?? null,
      };
    });
    const sortedIntervals = frameResult.intervals;
    runtimeMetrics = {
      mode: initialFrameMetrics.mode,
      devicePixelRatio: initialFrameMetrics.dpr,
      averageFps: sortedIntervals.length ? 1000 / (sortedIntervals.reduce((sum, value) => sum + value, 0) / sortedIntervals.length) : null,
      minimumFps: sortedIntervals.length ? 1000 / sortedIntervals.at(-1) : null,
      p95FrameTimeMs: percentile(sortedIntervals, 0.95),
      frameSpikesOver33ms: frameResult.intervals.filter((value) => value > 33).length,
      frameSpikesOver50ms: frameResult.intervals.filter((value) => value > 50).length,
      longTasks: frameResult.longTasks,
      heapStartBytes: initialHeapBytes,
      heapEndBytes: frameResult.heap,
      wasmBytesExposed: frameResult.wasm,
      canvasAtStart: initialFrameMetrics.canvas,
      canvas: frameResult.canvas,
      gameState: frameResult.gameState,
    };

    const closeStart = Date.now();
    if (game.id === "gta6-free-trial") {
      await entered.sessionFrame.getByRole("button", { name: "Home", exact: true }).click({ timeout: 10_000 });
    } else {
      await page.getByRole("button", { name: "Home", exact: true }).click({ timeout: 10_000 });
    }
    let sessionFrameDetached = true;
    try {
      await entered.session.waitFor({ state: "detached", timeout: 10_000 });
    } catch {
      sessionFrameDetached = false;
    }
    const exitDurationMs = Date.now() - closeStart;
    try {
      await cdp.send("HeapProfiler.collectGarbage");
    } catch {}
    await page.waitForTimeout(2000);
    const afterExit = processSnapshot(browserPid);
    const postExitHeap = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? null);

    const cpuPercent = [];
    let prior = rssStart;
    let priorTime = started;
    for (const sample of cpuSamples) {
      const elapsedSeconds = (sample.time - priorTime) / 1000;
      if (elapsedSeconds > 0) cpuPercent.push(Math.max(0, (sample.cpuSeconds - prior.cpuSeconds) / elapsedSeconds * 100));
      prior = sample;
      priorTime = sample.time;
    }
    const heapSamples = memorySamples.map((sample) => sample.heap).filter(Number.isFinite);
    return {
      game: game.title,
      mode,
      cpuThrottle: rate,
      repetition,
      initializationMs,
      initializationError: initError,
      framesBeforePlay,
      initializationPeakProcessRssBytes: initializationPeakRss,
      browserProcessCpuPercentAverage: cpuPercent.length ? cpuPercent.reduce((sum, value) => sum + value, 0) / cpuPercent.length : null,
      browserProcessRssStartBytes: rssStart.rssBytes,
      browserProcessRssPeakBytes: Math.max(rssStart.rssBytes, ...cpuSamples.map((sample) => sample.rssBytes)),
      browserProcessRssAfterExitBytes: afterExit.rssBytes,
      browserProcessCpuSecondsDuringLaunch: initializationCpuSeconds,
      browserTaskDurationSeconds: taskDurationSeconds,
      browserScriptDurationSeconds: scriptDurationSeconds,
      heapPeakBytes: heapSamples.length ? Math.max(...heapSamples) : initialHeapBytes,
      heapAfterExitBytes: postExitHeap,
      memorySamples,
      inputLatencyMs,
      exitDurationMs,
      sessionFrameDetached,
      runtimeMetrics,
      pageErrors,
    };
  }

  return {
    game: game.title,
    mode,
    cpuThrottle: rate,
    repetition,
    initializationMs,
    initializationError: initError,
    framesBeforePlay,
    initializationPeakProcessRssBytes: initializationPeakRss,
    browserProcessRssBeforeBytes: before.rssBytes,
    pageErrors,
  };
  } finally {
    await context.close();
  }
}

async function main() {
  const server = await chromium.launchServer({
    channel: "chrome",
    headless: true,
    args: ["--enable-precise-memory-info"],
  });
  const browserPid = server.process()?.pid;
  if (!browserPid) throw new Error("Could not identify the profiling Chrome process.");
  const browser = await chromium.connect(server.wsEndpoint());

  try {
    const gpuSession = await browser.newBrowserCDPSession();
    let gpuInfo = null;
    try {
      gpuInfo = await gpuSession.send("SystemInfo.getInfo");
    } catch {}

    for (const game of games) {
      for (const mode of modes) {
        for (let repetition = 1; repetition <= repetitions; repetition++) {
          const rate = cpuRates[(repetition - 1) % cpuRates.length];
          const result = await profileRun(browser, browserPid, game, mode, repetition, rate);
          results.push(result);
          writeFileSync(outputPath, JSON.stringify({
            generatedAt: new Date().toISOString(),
            host: { model: hostDetails[0], memoryBytes: Number(hostDetails[1]), hardwareThreads: Number(hostDetails[2]) },
            browser: gpuInfo,
            configuration: { origin, seconds, repetitions, cpuRates, modes },
            runs: results,
          }, null, 2));
          console.log(JSON.stringify({ complete: `${game.title} ${mode} ${repetition}/${repetitions}`, result }));
        }
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
