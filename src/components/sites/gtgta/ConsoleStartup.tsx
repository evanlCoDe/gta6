"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { PlatformHome } from "@/components/platform/PlatformHome";
import styles from "./ConsoleStartup.module.css";

type Phase = "checking" | "notice" | "intro" | "selection" | "queue" | "ready" | "connection" | "boot" | "complete";
type ConsoleProfile = "ps5" | "ps5-pro";
type VideoStage = "intro" | "boot";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const startupKey = "ps5-online-startup-complete";
const profileKey = "ps5-online-console-profile";
const queueDurationKey = (profile: ConsoleProfile) => `ps5-online-queue-seconds-${profile}`;
const introVideoPath = `${basePath}/assets/ps-login-h264.mp4`;
const bootVideoPath = `${basePath}/assets/ps-bootup-cropped-h264.mp4`;

const transitionDuration = 700;

function readProfile(): ConsoleProfile {
  return "ps5";
}

function readOrChooseDuration(profile: ConsoleProfile) {
  const key = queueDurationKey(profile);
  const saved = Number(window.sessionStorage.getItem(key));
  if (Number.isInteger(saved) &&
      saved >= (profile === "ps5-pro" ? 20 : 15) &&
      saved <= (profile === "ps5-pro" ? 60 : 35)) {
    return saved;
  }

  const minimum = profile === "ps5-pro" ? 20 : 15;
  const maximum = profile === "ps5-pro" ? 60 : 35;
  const duration = Math.floor(minimum + Math.random() * (maximum - minimum + 1));
  window.sessionStorage.setItem(key, String(duration));
  return duration;
}

function randomInteger(minimum: number, maximum: number) {
  return Math.floor(minimum + Math.random() * (maximum - minimum + 1));
}

export function ConsoleStartup() {
  const introVideo = useRef<HTMLVideoElement>(null);
  const bootVideo = useRef<HTMLVideoElement>(null);
  const profileButtons = useRef<Record<ConsoleProfile, HTMLButtonElement | null>>({
    ps5: null,
    "ps5-pro": null,
  });
  const queueStartPosition = useRef(0);
  const timers = useRef<number[]>([]);
  const [phase, setPhase] = useState<Phase>("checking");
  const [profile, setProfile] = useState<ConsoleProfile>("ps5");
  const [queueDuration, setQueueDuration] = useState(0);
  const [queuePosition, setQueuePosition] = useState(0);
  const [queueStatus, setQueueStatus] = useState("Preparing your PS5 session...");
  const [statusFading, setStatusFading] = useState(false);
  const [introLeaving, setIntroLeaving] = useState(false);
  const [bootLeaving, setBootLeaving] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState<VideoStage | null>(null);
  const [videoError, setVideoError] = useState<VideoStage | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setProfile(readProfile());
      window.sessionStorage.setItem(profileKey, "ps5");
      window.sessionStorage.removeItem(startupKey);
      setPhase("notice");
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (phase !== "notice") return;
    function continueFromNotice(event: globalThis.KeyboardEvent) {
      if (event.key === "Enter") {
        event.preventDefault();
        setPhase("intro");
      }
    }
    document.addEventListener("keydown", continueFromNotice);
    return () => document.removeEventListener("keydown", continueFromNotice);
  }, [phase]);

  const playVideo = useCallback((stage: VideoStage) => {
    const video = stage === "intro" ? introVideo.current : bootVideo.current;
    if (!video) return;
    setVideoError(null);
    setAudioBlocked(null);
    video.muted = false;
    if (stage === "boot") video.currentTime = 0;
    void video.play().catch(() => {
      video.muted = true;
      if (stage === "boot") setAudioBlocked(stage);
      void video.play().catch(() => setVideoError(stage));
    });
  }, []);

  useEffect(() => {
    if (phase === "intro") playVideo("intro");
    if (phase === "boot") playVideo("boot");
  }, [phase, playVideo]);

  useEffect(() => {
    if (phase !== "intro" && phase !== "boot") return;
    function preventVideoShortcuts(event: globalThis.KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest("[data-enable-video-audio]")) return;
      const key = event.key.toLowerCase();
      if (key === " " || key === "enter" || key === "f8" ||
          key === "arrowleft" || key === "arrowright" || key === "home" ||
          key === "end" || key === "j" || key === "k" || key === "l" ||
          key === "mediaplaypause" || key === "mediastop" ||
          key === "audioplay" || key === "audiopause") {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    document.addEventListener("keydown", preventVideoShortcuts, true);
    return () => document.removeEventListener("keydown", preventVideoShortcuts, true);
  }, [phase]);

  useEffect(() => {
    if (phase !== "queue") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const durationMs = queueDuration * 1000;
    const startPosition = queueStartPosition.current;
    const effectTimers: number[] = [];

    const schedule = (callback: () => void, delay: number) => {
      const timer = window.setTimeout(callback, delay);
      effectTimers.push(timer);
      timers.current.push(timer);
    };

    const updateStatus = (message: string) => {
      if (reducedMotion) {
        setQueueStatus(message);
        return;
      }

      setStatusFading(true);
      schedule(() => {
        setQueueStatus(message);
        setStatusFading(false);
      }, 180);
    };

    const positionChanges = Math.max(0, startPosition - 1);
    if (positionChanges > 0) {
      const weights = Array.from({ length: positionChanges }, () => 0.7 + Math.random() * 0.6);
      const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
      const firstChangeAt = durationMs * 0.12;
      const positionWindow = durationMs * 0.56;
      let elapsed = firstChangeAt;

      weights.forEach((weight, index) => {
        elapsed += positionWindow * (weight / totalWeight);
        const nextPosition = startPosition - index - 1;
        schedule(() => setQueuePosition(nextPosition), elapsed);
      });
    }

    schedule(() => updateStatus("You're next in line."), durationMs * 0.7);
    schedule(() => updateStatus("Preparing your selected console..."), durationMs * 0.8);
    schedule(() => updateStatus("Finalizing session..."), durationMs * 0.9);
    schedule(() => updateStatus("Session ready."), Math.max(0, durationMs - 650));
    schedule(() => setPhase("ready"), durationMs);

    return () => {
      effectTimers.forEach((timer) => window.clearTimeout(timer));
      timers.current = timers.current.filter((timer) => !effectTimers.includes(timer));
    };
  }, [phase, queueDuration]);

  useEffect(() => {
    if (phase !== "ready") return;
    const timer = window.setTimeout(() => setPhase("connection"), 1000);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "connection") return;
    function handleConnectionMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === "ps5-connection-cancel") {
        timers.current.forEach(window.clearTimeout);
        timers.current = [];
        setPhase("selection");
      } else if (event.data?.type === "ps5-connection-complete") {
        setPhase("boot");
      }
    }
    window.addEventListener("message", handleConnectionMessage);
    return () => window.removeEventListener("message", handleConnectionMessage);
  }, [phase]);

  function releaseVideo(video: HTMLVideoElement | null) {
    if (!video) return;
    video.pause();
    video.removeAttribute("src");
    video.load();
  }

  function finishIntro() {
    if (introLeaving) return;
    setIntroLeaving(true);
    window.setTimeout(() => {
      releaseVideo(introVideo.current);
      setAudioBlocked(null);
      setVideoError(null);
      setIntroLeaving(false);
      setPhase("selection");
    }, transitionDuration);
  }

  function selectProfile(next: ConsoleProfile) {
    if (next === "ps5-pro") return;
    setProfile(next);
    window.sessionStorage.setItem(profileKey, next);
  }

  function navigateProfile(event: KeyboardEvent<HTMLButtonElement>, current: ConsoleProfile) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    if (current === "ps5-pro") {
      profileButtons.current.ps5?.focus();
      return;
    }
    profileButtons.current.ps5?.focus();
  }

  function confirmProfile() {
    const confirmedProfile: ConsoleProfile = "ps5";
    window.sessionStorage.setItem(profileKey, confirmedProfile);
    const duration = readOrChooseDuration(confirmedProfile);
    const startPosition = randomInteger(2, 8);
    queueStartPosition.current = startPosition;
    setQueuePosition(startPosition);
    setQueueStatus(`Preparing your ${profile === "ps5-pro" ? "PS5 Pro" : "PS5"} session...`);
    setQueueDuration(duration);
    setStatusFading(false);
    setPhase("queue");
  }

  function cancelQueue() {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
    setPhase("selection");
  }

  function finishBoot() {
    if (bootLeaving) return;
    setBootLeaving(true);
    window.setTimeout(() => {
      releaseVideo(bootVideo.current);
      setAudioBlocked(null);
      setVideoError(null);
      setBootLeaving(false);
      setPhase("complete");
    }, transitionDuration);
  }

  function enableAudio(stage: VideoStage) {
    const video = stage === "intro" ? introVideo.current : bootVideo.current;
    if (!video) return;
    video.muted = false;
    void video.play().then(() => setAudioBlocked(null)).catch(() => {
      video.muted = true;
      setAudioBlocked(stage);
    });
  }

  const selectedName = profile === "ps5-pro" ? "PS5 Pro" : "PS5";
  const selectedIcon = `${basePath}/assets/${profile === "ps5-pro" ? "ps5-pro-console-logo.png" : "ps5-console-logo.png"}`;
  const homepageVisible = phase === "boot" || phase === "complete";
  const homepageUnderBootVideo = phase === "boot";

  return (
    <div className={styles.root}>
      <div
        className={homepageUnderBootVideo ? styles.homeUnderBoot : homepageVisible ? styles.home : styles.homeHidden}
        inert={phase === "complete" ? undefined : true}
        aria-hidden={phase !== "complete" || undefined}
      >
        <PlatformHome preloading={phase !== "complete"} />
      </div>

      {phase === "notice" && (
        <section className={styles.noticeScreen} aria-label="Website seizure notice">
          <img
            src={`${basePath}/assets/seized-notice.png`}
            alt="This website has been seized"
            className={styles.noticeImage}
          />
          <button
            type="button"
            className={styles.enterButton}
            onClick={() => setPhase("intro")}
          >
            Enter to Continue to Un-seized ps5 cloud service
          </button>
        </section>
      )}

      {phase === "intro" && (
        <section className={styles.videoStage} data-leaving={introLeaving || undefined} aria-label="Website startup video">
          <video
            ref={introVideo}
            className={`${styles.video} ${styles.introVideo}`}
            src={introVideoPath}
            autoPlay
            playsInline
            preload="auto"
            controls={false}
            disablePictureInPicture
            disableRemotePlayback
            onEnded={finishIntro}
            onError={() => {
              setAudioBlocked(null);
              setVideoError("intro");
            }}
            aria-label="Website startup animation"
          />
          {videoError === "intro" && (
            <div className={styles.videoError} role="alert">
              <p>The website startup video could not be played.</p>
              <button type="button" onClick={() => playVideo("intro")}>Retry video</button>
            </div>
          )}
        </section>
      )}

      {phase === "selection" && (
        <main
          className={styles.selectionScreen}
          aria-labelledby="console-selection-title"
          style={{
            backgroundImage: `linear-gradient(180deg, #061b4208 0%, #061a3b18 55%, #02081722 100%), url("${basePath}/assets/console-selection-space.png")`,
          }}
        >
          <div className={styles.ambient} aria-hidden="true" />
          <div className={styles.selectionShell}>
            <div className={styles.cloudEyebrow}>
              <img
                src={`${basePath}/assets/cloud-gaming-logo.png`}
                alt="Cloud Gaming"
                className={styles.cloudGlyph}
              />
            </div>
            <h1 id="console-selection-title">Select Your Cloud Console.</h1>
            <div className={styles.consoleGrid} role="radiogroup" aria-label="Console profile">
              <button
                ref={(element) => { profileButtons.current.ps5 = element; }}
                type="button"
                role="radio"
                aria-checked={profile === "ps5"}
                tabIndex={profile === "ps5" ? 0 : -1}
                className={`${styles.consoleCard} ${styles.ps5Card} ${profile === "ps5" ? styles.selected : ""}`}
                onClick={() => selectProfile("ps5")}
                onKeyDown={(event) => navigateProfile(event, "ps5")}
              >
                <span className={styles.selectionCheck} aria-hidden="true" />
                <span className={styles.cardIconWrap}>
                  <img src={`${basePath}/assets/ps5-console-logo.png`} alt="" className={styles.cardIcon} />
                </span>
                <span className={styles.cardModel}>PS5</span>
                <span className={styles.cardSubtitle}>Standard Model</span>
                <span className={styles.cardDescription}>Standard gaming experience</span>
                <span className={styles.cardFeature}>Shorter queue times</span>
                <span className={styles.cardFeature}>High quality graphics</span>
              </button>
              <button
                ref={(element) => { profileButtons.current["ps5-pro"] = element; }}
                type="button"
                role="radio"
                aria-checked={profile === "ps5-pro"}
                aria-disabled="true"
                tabIndex={-1}
                disabled
                className={`${styles.consoleCard} ${styles.ps5ProCard} ${styles.unavailableCard}`}
              >
                <span className={styles.unavailableBadge}>Currently unavailable</span>
                <span className={styles.cardIconWrap}>
                  <img src={`${basePath}/assets/ps5-pro-console-logo.png`} alt="" className={styles.cardIcon} />
                </span>
                <span className={styles.cardModel}>PS5 Pro</span>
                <span className={styles.cardSubtitle}>Pro Model</span>
                <span className={styles.cardDescription}>Pro gaming experience</span>
                <span className={styles.cardFeature}>Longer queue times due to high demand</span>
                <span className={styles.cardFeature}>Pro graphics quality</span>
              </button>
            </div>
            <button type="button" className={styles.continueButton} onClick={confirmProfile}>
              Continue <span aria-hidden="true">→</span>
            </button>
            <p className={styles.profileNote}>Sony® Verified</p>
          </div>
        </main>
      )}

      {phase === "queue" && (
        <main className={styles.queueScreen} aria-label="Console connection">
          <div className={styles.queueAmbient} aria-hidden="true" />
          <section className={styles.queuePanel}>
            <img src={selectedIcon} alt="" className={styles.queueIcon} />
            <p className={styles.queueConsole}>{selectedName}</p>
            <p className={`${styles.queueStatus} ${statusFading ? styles.statusFading : ""}`} aria-live="polite">
              {queueStatus}
            </p>
            <p className={styles.queuePosition} role="status" aria-live="polite" aria-atomic="true">
              <span>Queue Position:</span>
              <strong key={queuePosition} className={styles.queuePositionValue}>{queuePosition}</strong>
            </p>
            <div className={styles.progressTrack} role="progressbar" aria-label="Virtual session preparation">
              <span className={styles.progressSegment} />
            </div>

            <button type="button" className={styles.cancelButton} onClick={cancelQueue}>Cancel</button>
          </section>
        </main>
      )}

      {phase === "ready" && (
        <main className={styles.readyScreen} aria-live="polite">
          <div className={styles.readyCheck} aria-hidden="true">✓</div>
          <h1>Session Ready</h1>
        </main>
      )}

      {phase === "connection" && (
        <iframe
          className={styles.connectionFrame}
          src={`${basePath}/ps5-connection.html`}
          title="PS5 cloud console connection"
          allow="autoplay"
        />
      )}

      {phase === "boot" && (
        <section className={styles.videoStage} data-leaving={bootLeaving || undefined} aria-label="Console boot video">
          <video
            ref={bootVideo}
            className={styles.video}
            src={bootVideoPath}
            autoPlay
            playsInline
            preload="auto"
            controls={false}
            disablePictureInPicture
            disableRemotePlayback
            onEnded={finishBoot}
            onError={() => {
              setAudioBlocked(null);
              setVideoError("boot");
            }}
            aria-label={`${selectedName} boot animation`}
          />
          {audioBlocked === "boot" && (
            <button type="button" className={styles.audioButton} data-enable-video-audio onClick={() => enableAudio("boot")}>
              Enable boot-up audio
            </button>
          )}
          {videoError === "boot" && (
            <div className={styles.videoError} role="alert">
              <p>The console boot video could not be played.</p>
              <button type="button" onClick={() => playVideo("boot")}>Retry video</button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
