"use client";

import { requestPlatformReturn } from "@/lib/platform-session";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import {
  FREE_TRIAL_EXPIRED_EVENT,
  readFreeTrialState,
  setFreeTrialRouteActive,
  startFreeTrial,
  subscribeToFreeTrial,
} from "@/lib/free-trial";
import styles from "./FreeTrialTimer.module.css";

declare global {
  interface Window {
    __gtgtaTrialExpired?: boolean;
  }
}

const homeHref = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/`;

function returnToPlatform(event: MouseEvent<HTMLAnchorElement>) {
  if (window.parent === window) return;
  event.preventDefault();
  requestPlatformReturn();
}

function formatTime(milliseconds: number) {
  const totalSeconds = Math.ceil(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

const RemainingTrialTime = createContext<number | null>(null);

export function FreeTrialClock() {
  const remaining = useContext(RemainingTrialTime);
  if (remaining === null) return null;
  const time = formatTime(remaining);

  return (
    <aside className={styles.timer} aria-label="Free Trial Time Remaining">
      <span className={styles.label}>Free Trial Time Remaining</span>
      <time className={styles.time} aria-label={`${time} remaining`}>{time}</time>
    </aside>
  );
}

export function FreeTrialTimer({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const isGameRoute = pathname?.replace(/\/+$/, "").endsWith("/play") ?? false;
  const isExpired = isGameRoute && remaining !== null && remaining <= 0;

  useEffect(() => {
    function update() {
      const state = readFreeTrialState();
      setRemaining(state === null
        ? null
        : state.status === "running"
          ? Math.max(0, state.expiresAt - Date.now())
          : state.remainingMs);
    }

    function syncRouteActivity() {
      if (isGameRoute) {
        startFreeTrial();
        setFreeTrialRouteActive(true);
      }
      update();
    }

    syncRouteActivity();
    const interval = isGameRoute ? window.setInterval(update, 1000) : null;
    const unsubscribe = subscribeToFreeTrial(update);
    window.addEventListener("pageshow", syncRouteActivity);
    document.addEventListener("visibilitychange", update);

    return () => {
      if (interval !== null) window.clearInterval(interval);
      unsubscribe();
      window.removeEventListener("pageshow", syncRouteActivity);
      document.removeEventListener("visibilitychange", update);
    };
  }, [isGameRoute]);

  useEffect(() => {
    if (!isExpired) return;

    window.__gtgtaTrialExpired = true;
    document.querySelectorAll<HTMLMediaElement>("audio, video").forEach((media) => media.pause());
    window.dispatchEvent(new Event(FREE_TRIAL_EXPIRED_EVENT));

    const activeDialog = dialog.current;
    if (activeDialog && !activeDialog.open) activeDialog.showModal();

    function blockGameplayInput(event: Event) {
      event.stopImmediatePropagation();
      if (!activeDialog?.contains(event.target as Node)) event.preventDefault();
    }

    document.addEventListener("keydown", blockGameplayInput, true);
    document.addEventListener("keyup", blockGameplayInput, true);

    return () => {
      document.removeEventListener("keydown", blockGameplayInput, true);
      document.removeEventListener("keyup", blockGameplayInput, true);
      if (activeDialog?.open) activeDialog.close();
    };
  }, [isExpired]);

  return (
    <RemainingTrialTime.Provider value={isGameRoute ? remaining : null}>
      {children}
      {isExpired && (
        <dialog
          ref={dialog}
          className={styles.dialog}
          aria-labelledby="trial-ended-title"
          onCancel={(event) => event.preventDefault()}
        >
          <section className={styles.panel}>
            <h1 id="trial-ended-title">Free Trial Ended</h1>
            <p>Your 5-hour free trial has ended.</p>
            <a className={styles.homeButton} href={homeHref} onClick={returnToPlatform}>Home</a>
          </section>
        </dialog>
      )}
    </RemainingTrialTime.Provider>
  );
}
