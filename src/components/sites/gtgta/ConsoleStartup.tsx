"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PlatformHome } from "@/components/platform/PlatformHome";
import styles from "./ConsoleStartup.module.css";

const stages = [
  "Preparing your game library…",
  "Loading platform artwork…",
  "Getting your dashboard ready…",
  "Checking device compatibility…",
  "Finishing startup…",
];

const percentPerStage = 100 / stages.length;
const completionHold = 180;
const fadeDuration = 300;
const soundPath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/assets/console-startup.mp3";
const platformNames = [
  ["PlayStation", " Network"],
  ["Steam", ""],
  ["Epic Games", ""],
  ["Roblox", ""],
  ["Xbox", " Network"],
] as const;

const subscribeToConnection = () => () => {};
const getSecureConnection = () => window.location.protocol === "https:" && window.isSecureContext;
const getServerSecureConnection = () => false;

function PlatformName({ index }: { index: number }) {
  const [name, suffix] = platformNames[index];
  return <>{name}<sup className={styles.trademark}>®</sup>{suffix}</>;
}
const rotationInterval = 1500;
const fadeInterval = 170;

let startupCompleted = false;

function startupCheckpoints() {
  const duration = 3000 + Math.random() * 7000;
  const weights = stages.map(() => 0.85 + Math.random() * 0.5);
  if (Math.random() < 0.65) {
    const middleStage = 1 + Math.floor(Math.random() * (stages.length - 2));
    weights[middleStage] += 0.75;
  }

  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  let time = 0;
  return weights.map((weight) => {
    time += duration * weight / totalWeight;
    return time;
  });
}

function progressAt(elapsed: number, checkpoints: number[]) {
  const index = checkpoints.findIndex((end) => elapsed < end);
  if (index === -1) return 100;

  const start = index === 0 ? 0 : checkpoints[index - 1];
  const fraction = (elapsed - start) / (checkpoints[index] - start);
  const eased = fraction * fraction * (3 - 2 * fraction);
  return (index + eased) * percentPerStage;
}

export function ConsoleStartup() {
  const fill = useRef<HTMLDivElement>(null);
  const soundtrack = useRef<HTMLAudioElement>(null);
  const [percent, setPercent] = useState(0);
  const [phase, setPhase] = useState<"connecting" | "leaving" | "ready">(
    startupCompleted ? "ready" : "connecting",
  );
  const secureConnection = useSyncExternalStore(
    subscribeToConnection,
    getSecureConnection,
    getServerSecureConnection,
  );
  const [status, setStatus] = useState(0);
  const [statusFading, setStatusFading] = useState(false);
  const stage = Math.min(stages.length - 1, Math.floor(percent / percentPerStage));

  useEffect(() => {
    if (startupCompleted) return;

    let index = 0;
    let fadeTimer = 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const statusTimer = window.setInterval(() => {
      index = (index + 1) % platformNames.length;
      setStatus(index);
      setStatusFading(false);
      if (!reducedMotion) {
        fadeTimer = window.setTimeout(() => setStatusFading(true), rotationInterval - fadeInterval);
      }
    }, rotationInterval);
    if (!reducedMotion) fadeTimer = window.setTimeout(() => setStatusFading(true), rotationInterval - fadeInterval);

    const checkpoints = startupCheckpoints();
    const start = performance.now();
    const audio = soundtrack.current;
    let frame = 0;
    let leaveTimer = 0;
    let finishTimer = 0;

    function tick(now: number) {
      const progress = progressAt(Math.max(0, now - start), checkpoints);
      fill.current?.style.setProperty("--progress", String(progress / 100));
      setPercent(Math.floor(progress));

      if (progress < 100) {
        frame = requestAnimationFrame(tick);
        return;
      }

      leaveTimer = window.setTimeout(() => setPhase("leaving"), completionHold);
      finishTimer = window.setTimeout(() => {
        window.clearInterval(statusTimer);
        window.clearTimeout(fadeTimer);
        startupCompleted = true;
        audio?.pause();
        setPhase("ready");
      }, completionHold + (reducedMotion ? 0 : fadeDuration));
    }

    // Browsers can require a gesture before they allow sound.
    audio?.play().catch(() => {});
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(leaveTimer);
      window.clearTimeout(finishTimer);
      window.clearInterval(statusTimer);
      window.clearTimeout(fadeTimer);
      audio?.pause();
    };
  }, []);

  return (
    <>
      <div
        inert={phase !== "ready"}
        aria-hidden={phase !== "ready" || undefined}
        className={phase === "ready" ? undefined : styles.preloading}
      >
        <PlatformHome preloading={phase !== "ready"} />
      </div>
      {phase !== "ready" && (
        <main className={styles.startup} data-leaving={phase === "leaving" || undefined} aria-labelledby="startup-heading">
          <div className={styles.content}>
            <h1 className={styles.connection} id="startup-heading">
              <span className={styles.prefix}>Connecting to</span>{" "}
              <span className={styles.destinations}>
                {platformNames.map(([name], index) => (
                  <span className={styles.labelSizer} key={name} aria-hidden="true">
                    <PlatformName index={index} />
                  </span>
                ))}
                <span className={styles.statusLabel} data-fading={statusFading || undefined}>
                  <PlatformName index={status} />
                </span>
              </span>
            </h1>
            <div className={styles.progress}>
              <div
                className={styles.track}
                role="progressbar"
                aria-label="Startup progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
              >
                <div ref={fill} className={styles.fill} />
              </div>
              <span className={styles.percent} aria-hidden="true">{percent}%</span>
            </div>
            <div className={styles.messages} aria-hidden="true">
              {stages.map((message, index) => (
                <p key={message} data-active={index === stage ? "" : undefined}>
                  {message}
                </p>
              ))}
            </div>
            <p className="sr-only" role="status">{stages[stage]}</p>
            {secureConnection && <p className={styles.secureStatus}>Secure Connection</p>}
          </div>
          <audio ref={soundtrack} src={soundPath} preload="none" />
        </main>
      )}
    </>
  );
}
