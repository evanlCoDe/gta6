"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { setFreeTrialRouteActive } from "@/lib/free-trial";
import { RETURN_TO_PLATFORM } from "@/lib/platform-session";
import type { PlatformGame } from "@/lib/platform-games";
import { House, Maximize } from "lucide-react";
import type { ResolvedPerformanceMode } from "@/lib/device-performance";
import styles from "./PlatformHome.module.css";

type LaunchPhase = "loading" | "loader-ready" | "starting-game" | "playing" | "failed";

export function GameSession({ game, reducedMotion, performanceMode, onRetryPerformance, onReturn }: {
  game: PlatformGame;
  reducedMotion: boolean;
  performanceMode: ResolvedPerformanceMode;
  onRetryPerformance: () => void;
  onReturn: (playtimeMs: number) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const sessionRoot = useRef<HTMLDivElement>(null);
  const playStarted = useRef<number | null>(null);
  const playedMs = useRef(0);
  const amongUs = game.id === "among-us";
  const [leaving, setLeaving] = useState(false);
  const [phase, setPhase] = useState<LaunchPhase>("loading");
  const [attempt, setAttempt] = useState(0);
  const errorPath = game.launchErrorPath;
  const finishReturn = useEffectEvent(onReturn);

  function stopFrame() {
    const element = frame.current;
    if (element?.contentWindow) {
      try {
        element.contentWindow.postMessage({ channel: "platform-host", type: "stop" }, window.location.origin);
        element.contentWindow.stillwaterEmbed?.stop();
        (element.contentWindow as Window & { stopAmongUs?: () => void }).stopAmongUs?.();
        element.contentDocument?.querySelectorAll<HTMLMediaElement>("audio, video").forEach((media) => {
          media.pause();
          media.removeAttribute("src");
          media.load();
        });
      } catch {
        // The frame may already be unloading or cross-origin.
      }
    }
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function retry() {
    setPhase("loading");
    setAttempt((current) => current + 1);
  }

  function retryInPerformanceMode() {
    onRetryPerformance();
    retry();
  }

  useEffect(() => {
    function receiveMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data === RETURN_TO_PLATFORM) {
        setLeaving(true);
        return;
      }
      if (event.data?.channel === "stillwater-embed" && event.data.type === "error") {
        setPhase("failed");
        return;
      }
      if (amongUs && event.data?.channel === "among-us") {
        if (event.data.type === "failed") {
          if (playStarted.current !== null) playedMs.current += performance.now() - playStarted.current;
          playStarted.current = null;
          setPhase("failed");
        }
        if (event.data.type === "loader-ready") setPhase("loader-ready");
        if (event.data.type === "game-ready") {
          playStarted.current ??= performance.now();
          setPhase("playing");
        }
        return;
      }
      switch (event.data) {
        case "mountain-drift:loader-ready":
          setPhase((current) => current === "loading" ? "loader-ready" : current);
          break;
        case "mountain-drift:starting-game":
          setPhase((current) => current === "failed" ? current : "starting-game");
          break;
        case "mountain-drift:game-ready":
          setPhase((current) => current === "failed" ? current : "playing");
          break;
        case "mountain-drift:failed":
          setPhase("failed");
          break;
        case "mountain-drift:retry":
          retry();
          break;
      }
    }

    window.addEventListener("message", receiveMessage);
    return () => window.removeEventListener("message", receiveMessage);
  }, [amongUs]);

  function checkFrame(element: HTMLIFrameElement) {
    if (amongUs && !(element.contentWindow as (Window & { stopAmongUs?: () => void }) | null)?.stopAmongUs) {
      setPhase("failed");
      return;
    }
    if (errorPath && phase !== "failed") {
      try {
        if (!element.contentDocument?.querySelector("#bar, #view")) {
          setPhase("failed");
        }
      } catch {
        // Cross-origin frames are handled through explicit postMessage signals.
      }
    }
    try {
      element.contentWindow?.postMessage(
        { channel: "platform-host", type: "performance", mode: performanceMode },
        window.location.origin,
      );
    } catch {
      // Post-init configuration is optional for standalone games.
    }
    if (game.standalone) element.focus();
  }

  useEffect(() => {
    if (!leaving) return;
    if (document.fullscreenElement === sessionRoot.current) void document.exitFullscreen().catch(() => {});
    stopFrame();
    if (playStarted.current !== null) playedMs.current += performance.now() - playStarted.current;
    playStarted.current = null;
    const timer = window.setTimeout(() => {
      if (game.trialDurationMs) setFreeTrialRouteActive(false);
      finishReturn(Math.round(playedMs.current));
    }, reducedMotion ? 0 : 320);
    return () => window.clearTimeout(timer);
  }, [game, leaving, reducedMotion]);

  useEffect(() => () => {
    stopFrame();
  }, []);

  return (
    <div ref={sessionRoot} className={styles.session} data-leaving={leaving || undefined} data-reduced-motion={reducedMotion || undefined}>
      {game.standalone && (
        <div className={styles.sessionToolbar}>
          <button className={styles.featureButton} type="button" disabled={leaving} onClick={() => {
            stopFrame();
            setLeaving(true);
          }}>
            <House size={16} aria-hidden="true" /> Home
          </button>
          {amongUs && (
            <button className={styles.featureButton} type="button" onClick={() => {
              const root = sessionRoot.current;
              const toggle = document.fullscreenElement === root
                ? document.exitFullscreen()
                : root?.requestFullscreen?.();
              void toggle?.then(() => frame.current?.focus()).catch(() => {});
            }}>
              <Maximize size={16} aria-hidden="true" /> Fullscreen
            </button>
          )}
        </div>
      )}
      {phase === "failed" && (
        <div className={styles.gameErrorBackdrop} role="dialog" aria-modal="true" aria-labelledby="game-error-title">
          <section className={styles.gameErrorPanel} role="alert">
            <p className={styles.eyebrow}>GAME STARTUP</p>
            <h2 id="game-error-title">UNABLE TO START GAME</h2>
            <p>
              The game could not initialize on your current device. This may be caused by limited system memory,
              graphics compatibility, or insufficient available resources.
            </p>
            <p>Try launching the game in Performance Mode or return to the home screen.</p>
            <div className={styles.gameErrorActions}>
              <button className={styles.featureButton} type="button" onClick={retryInPerformanceMode}>
                Retry in Performance Mode
              </button>
              <button className={styles.featureButton} type="button" onClick={() => {
                stopFrame();
                setLeaving(true);
              }}>
                Return to Home
              </button>
            </div>
          </section>
        </div>
      )}
      {(!amongUs || phase !== "failed") && <iframe
        key={attempt}
        ref={frame}
        src={phase === "failed" && errorPath ? errorPath : game.launchPath}
        title={game.title + " gameplay"}
        allow="autoplay; fullscreen"
        onLoad={(event) => checkFrame(event.currentTarget)}
      />}
    </div>
  );
}
