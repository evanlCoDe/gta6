"use client";

import { useEffect } from "react";

// Classic scripts from the source app. They share one global lexical scope, so
// the order below is significant: helpers are defined before launch.js boots.
const RUNTIME_SCRIPTS = [
  "/touch-controls.js",
  "/scenery.js",
  "/settings-data.js",
  "/settings-previews.js",
  "/controller.js",
  "/controller-input.js",
  "/keyboard-bindings.js",
  "/scroll-fade.js",
  "/settings.js",
  "/menu-audio.js",
  "/launch.js?v=restored-flow",
] as const;

declare global {
  interface Window {
    __gtgtaRuntime?: Promise<void>;
  }
}

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${src}`;
    script.async = false;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.body.appendChild(script);
  });
}

export function GameRuntime() {
  useEffect(() => {
    if (window.__gtgtaRuntime) return;

    window.__gtgtaRuntime = (async () => {
      for (const src of RUNTIME_SCRIPTS) {
        try {
          await loadScript(src);
        } catch (error) {
          console.error(error);
          return;
        }
      }
    })();
  }, []);

  return null;
}
