"use client";

import { useEffect, useRef, useState } from "react";
import { ConsoleHome } from "./ConsoleHome";
import styles from "./ConsoleStartup.module.css";

const connectionMessage = "Connecting to PlayStation Network…";

const stages = [
  "Checking internet connection…",
  "Establishing secure connection…",
  connectionMessage,
  "Verifying game license…",
  "Initializing online services…",
];

const percentPerStage = 100 / stages.length;
const completionHold = 180;
const fadeDuration = 300;
const soundPath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/assets/console-startup.mp3";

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

function NetworkMessage() {
  return (
    <>
      Connecting to PlayStation<sup className={styles.registered} aria-hidden="true">®</sup>
      {" Network…"}
    </>
  );
}

export function ConsoleStartup() {
  const fill = useRef<HTMLDivElement>(null);
  const soundtrack = useRef<HTMLAudioElement>(null);
  const [percent, setPercent] = useState(0);
  const [phase, setPhase] = useState<"connecting" | "leaving" | "ready">("connecting");
  const stage = Math.min(stages.length - 1, Math.floor(percent / percentPerStage));

  useEffect(() => {
    const checkpoints = startupCheckpoints();
    const start = performance.now();
    const audio = soundtrack.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
      audio?.pause();
    };
  }, []);

  return (
    <>
      {phase !== "connecting" && (
        <div inert={phase !== "ready"} aria-hidden={phase !== "ready" || undefined}>
          <ConsoleHome />
        </div>
      )}
      {phase !== "ready" && (
        <main className={styles.startup} data-leaving={phase === "leaving" || undefined} aria-labelledby="startup-heading">
          <div className={styles.content}>
            <h1 id="startup-heading"><NetworkMessage /></h1>
            <div className={styles.progress}>
              <div
                className={styles.track}
                role="progressbar"
                aria-label="Connection progress"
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
                  {message === connectionMessage ? <NetworkMessage /> : message}
                </p>
              ))}
            </div>
            <p className="sr-only" role="status">{stages[stage]}</p>
          </div>
          <audio ref={soundtrack} src={soundPath} preload="none" />
        </main>
      )}
    </>
  );
}
