"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { House } from "lucide-react";
import { requestPlatformReturn } from "@/lib/platform-session";
import { FreeTrialClock } from "@/components/sites/gtgta/FreeTrialTimer";
import styles from "./GameRouteFrame.module.css";

declare global {
  interface Window {
    stillwaterEmbed?: {
      stop: () => void;
    };
  }
}

export function GameRouteFrame({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const returnTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (returnTimer.current !== null) window.clearTimeout(returnTimer.current);
  }, []);

  function returnHome() {
    if (leaving) return;
    if (document.querySelector("#stillwater.active") && !window.confirm("Exit the game and return to Home?")) return;
    setLeaving(true);
    if (document.pointerLockElement) document.exitPointerLock();
    document
      .querySelector<HTMLIFrameElement>("#stillwater iframe")
      ?.contentWindow?.stillwaterEmbed?.stop();
    document.querySelectorAll<HTMLMediaElement>("audio, video").forEach((media) => media.pause());
    window.dispatchEvent(new Event("blur"));
    if (window.parent !== window) {
      requestPlatformReturn();
    } else {
      returnTimer.current = window.setTimeout(() => router.push("/"), 320);
    }
  }

  return (
    <div className={styles.frame} data-leaving={leaving || undefined}>
      {children}
      <div className={styles.controls}>
        <FreeTrialClock />
        <button
          className={styles.homeButton}
          type="button"
          onClick={returnHome}
          disabled={leaving}
        >
          <House size={16} aria-hidden="true" />
          <span>Home</span>
        </button>
      </div>
    </div>
  );
}
