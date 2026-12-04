"use client";

import { useSyncExternalStore } from "react";
import { GameRuntime } from "./GameRuntime";
import { LaunchExperience } from "./LaunchExperience";

function getDevice() {
  const preview = process.env.NODE_ENV === "development"
    ? new URLSearchParams(window.location.search).get("preview")
    : null;
  if (preview === "phone") return "phone";

  const browser = navigator as Navigator & {
    userAgentData?: { mobile: boolean };
  };
  const { maxTouchPoints, userAgent, userAgentData } = browser;

  const mac = /\bMacintosh\b/i.test(userAgent);
  // iPad can advertise a Mac user agent even when using the touchscreen.
  if (/\b(?:iPad|Tablet)\b/i.test(userAgent) || (mac && maxTouchPoints > 1)) {
    return "tablet";
  }

  if (!mac && (
    /\b(?:iPhone|iPod|Mobile|Windows Phone|IEMobile|BlackBerry|BB10)\b/i.test(
      userAgent,
    ) || userAgentData?.mobile === true
  )) {
    return "phone";
  }

  return preview === "tablet" ? "tablet" : "desktop";
}

// Browser identification stays fixed for the lifetime of a page load.
const subscribe = () => () => {};

export function PhoneGate() {
  const device = useSyncExternalStore(subscribe, getDevice, () => null);

  if (device === null) return null;
  if (device !== "phone") {
    return (
      <>
        <LaunchExperience tablet={device === "tablet"} />
        <GameRuntime />
      </>
    );
  }

  return (
    <main className="phone-message" aria-labelledby="phone-message-title">
      <div>
        <h1 id="phone-message-title">GTA 6 isn&apos;t available on phones.</h1>
        <p>Please open it on Windows, Mac, iPad, or Linux.</p>
      </div>
    </main>
  );
}
