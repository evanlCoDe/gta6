"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { setFreeTrialRouteActive } from "@/lib/free-trial";
import { RETURN_TO_PLATFORM } from "@/lib/platform-session";
import type { PlatformGame } from "@/lib/platform-games";
import { House } from "lucide-react";
import styles from "./PlatformHome.module.css";

type LaunchPhase = "loading" | "loader-ready" | "starting-game" | "playing" | "failed";

export function GameSession({ game, reducedMotion, onReturn }: {
  game: PlatformGame;
  reducedMotion: boolean;
  onReturn: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [phase, setPhase] = useState<LaunchPhase>("loading");
  const [attempt, setAttempt] = useState(0);
  const [errorMarkup, setErrorMarkup] = useState<string>();
  const [errorUnavailable, setErrorUnavailable] = useState(false);
  const errorPath = game.launchErrorPath;
  const finishReturn = useEffectEvent(onReturn);

  function retry() {
    setErrorUnavailable(false);
    setPhase("loading");
    setAttempt((current) => current + 1);
  }

  useEffect(() => {
    function receiveMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data === RETURN_TO_PLATFORM) {
        setLeaving(true);
        return;
      }
      if (!errorPath) return;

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
  }, [errorPath]);

  useEffect(() => {
    if (!errorPath) return;
    const abort = new AbortController();
    void fetch(errorPath, { signal: abort.signal })
      .then((response) => response.ok ? response.text() : undefined)
      .then((markup) => {
        if (markup && !abort.signal.aborted) setErrorMarkup(markup);
      })
      .catch(() => {});
    return () => abort.abort();
  }, [errorPath]);

  useEffect(() => {
    if (!errorPath || leaving) return;
    if (phase === "loading" || phase === "starting-game") {
      const timer = window.setTimeout(() => setPhase("failed"), 20_000);
      return () => window.clearTimeout(timer);
    }
    if (phase === "failed" && !errorMarkup) {
      const timer = window.setTimeout(() => setErrorUnavailable(true), 5_000);
      return () => window.clearTimeout(timer);
    }
  }, [errorPath, phase, attempt, leaving, errorMarkup]);

  function checkFrame(element: HTMLIFrameElement) {
    if (errorPath) {
      const document = element.contentDocument;
      if (phase === "failed") {
        if (document?.querySelector("#errorPanel")) setErrorUnavailable(false);
      } else if (!document?.querySelector("#bar, #view")) {
        setPhase("failed");
      }
    }
    if (game.standalone) element.focus();
  }

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => {
      try {
        if (game.trialDurationMs) setFreeTrialRouteActive(false);
      } catch {
        // The game is still closed if browser storage becomes unavailable.
      } finally {
        finishReturn();
      }
    }, reducedMotion ? 0 : 320);
    return () => window.clearTimeout(timer);
  }, [game, leaving, reducedMotion]);

  return (
    <div className={styles.session} data-leaving={leaving || undefined} data-reduced-motion={reducedMotion || undefined}>
      {game.standalone && (
        <div className={styles.sessionToolbar}>
          <button className={styles.featureButton} type="button" disabled={leaving} onClick={() => setLeaving(true)}>
            <House size={16} aria-hidden="true" /> Home
          </button>
        </div>
      )}
      {phase === "failed" && errorUnavailable && !errorMarkup && (
        <div className={styles.sessionToolbar} role="alert">
          <p>Mountain Drift couldn’t load.</p>
          <button className={styles.featureButton} type="button" onClick={retry}>Try again</button>
        </div>
      )}
      <iframe
        key={`${attempt}:${phase === "failed"}`}
        ref={frame}
        src={phase === "failed" ? errorPath : game.launchPath}
        srcDoc={phase === "failed" ? errorMarkup : undefined}
        title={game.title + " gameplay"}
        allow="autoplay; fullscreen"
        onLoad={(event) => checkFrame(event.currentTarget)}
      />
    </div>
  );
}
