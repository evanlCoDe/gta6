"use client";

import { useEffect, useRef } from "react";
import { platformAssets } from "@/lib/platform-games";

export const defaultPreferences = {
  volume: 35,
  musicVolume: 0,
  sounds: true,
  motion: "system" as "system" | "reduce" | "full",
  performance: "automatic" as "automatic" | "performance" | "balanced" | "quality",
  keyboard: true,
  controller: true,
};

export type PlatformPreferences = typeof defaultPreferences;
type Cue = "confirm" | "tab" | "back" | "option";

export function readPreferences(): PlatformPreferences {
  try {
    const saved = JSON.parse(window.localStorage.getItem("platform-preferences") ?? "{}");
    const result = { ...defaultPreferences };
    for (const key of ["volume", "musicVolume"] as const) {
      if (typeof saved?.[key] === "number") result[key] = Math.max(0, Math.min(100, saved[key]));
    }
    for (const key of ["sounds", "keyboard", "controller"] as const) {
      if (typeof saved?.[key] === "boolean") result[key] = saved[key];
    }
    if (saved?.motion === "reduce" || saved?.motion === "full") result.motion = saved.motion;
    if (saved?.performance === "automatic" || saved?.performance === "performance" || saved?.performance === "balanced" || saved?.performance === "quality") {
      result.performance = saved.performance;
    }
    return result;
  } catch {
    return defaultPreferences;
  }
}

export function usePlatformAudio(preferences: PlatformPreferences, active: boolean) {
  const effects = useRef<HTMLAudioElement | null>(null);
  const music = useRef<HTMLAudioElement | null>(null);

  function play(cue: Cue) {
    if (!preferences.sounds || !preferences.volume) return;
    const audio = effects.current ??= new Audio();
    audio.pause();
    audio.src = `${platformAssets.interfaceSounds}/${cue}.wav`;
    audio.volume = preferences.volume / 100;
    void audio.play().catch(() => {});
  }

  useEffect(() => {
    if (!active || !preferences.musicVolume) {
      music.current?.pause();
      return;
    }
    const soundtrack = music.current ??= new Audio(platformAssets.soundtrack);
    soundtrack.loop = true;
    soundtrack.volume = preferences.musicVolume / 100;
    function resumeMusic() {
      void soundtrack.play().catch(() => {});
    }
    resumeMusic();
    window.addEventListener("pointerdown", resumeMusic);
    window.addEventListener("keydown", resumeMusic);
    return () => {
      soundtrack.pause();
      window.removeEventListener("pointerdown", resumeMusic);
      window.removeEventListener("keydown", resumeMusic);
    };
  }, [active, preferences.musicVolume]);

  useEffect(() => () => effects.current?.pause(), []);
  return play;
}
