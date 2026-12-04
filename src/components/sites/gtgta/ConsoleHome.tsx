"use client";

import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Gamepad2,
  History,
  House,
  Library,
  Maximize,
  Monitor,
  Play,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import styles from "./ConsoleHome.module.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const playHref = `${basePath}/play/`;
const lastLaunchKey = "grand-theft-gta.console.last-launch";

const tiles = [
  { id: "library", label: "Game library", description: "1 installed title", icon: Library },
  { id: "activity", label: "Recent activity", description: "See your last launch", icon: History },
  { id: "controls", label: "Controls", description: "Keyboard and touch", icon: Gamepad2 },
  { id: "display", label: "Display", description: "Fullscreen mode", icon: Monitor },
  { id: "about", label: "About", description: "About this experience", icon: CircleHelp },
] as const;

type Panel = (typeof tiles)[number]["id"];

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const activityFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function subscribeToClock(onChange: () => void) {
  const timer = window.setInterval(onChange, 1000);
  return () => window.clearInterval(timer);
}

function rememberLaunch() {
  try {
    localStorage.setItem(lastLaunchKey, String(Date.now()));
  } catch {
    // Launch still works when browser storage is unavailable.
  }
}

function readLastLaunch() {
  try {
    const time = Number(localStorage.getItem(lastLaunchKey));
    if (time > 0 && Number.isFinite(new Date(time).getTime())) return activityFormat.format(time);
  } catch {
    // Private or restricted browsing can block storage.
  }
  return null;
}

export function ConsoleHome() {
  const rail = useRef<HTMLDivElement>(null);
  const play = useRef<HTMLAnchorElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [edges, setEdges] = useState({ left: false, right: true });
  const [panel, setPanel] = useState<Panel>("library");
  const [lastLaunch, setLastLaunch] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [displayMessage, setDisplayMessage] = useState("");
  const time = useSyncExternalStore(subscribeToClock, () => timeFormat.format(Date.now()), () => "");
  const activeTile = tiles.find((tile) => tile.id === panel);

  useEffect(() => {
    const scroller = rail.current;
    if (!scroller) return;

    const updateEdges = () => {
      const left = scroller.scrollLeft > 2;
      const right = scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 2;
      setEdges((current) => current.left === left && current.right === right ? current : { left, right });
    };

    const navigate = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        event.shiftKey || dialog.current?.open
      ) return;

      const focused = document.activeElement;
      if (event.key === "Enter" && focused === document.body && !event.repeat) {
        play.current?.click();
        return;
      }
      if (!event.key.startsWith("Arrow")) return;

      const buttons = Array.from(scroller.querySelectorAll("button"));
      const index = buttons.findIndex((button) => button === focused);
      let target: HTMLElement | null | undefined;

      switch (event.key) {
        case "ArrowRight":
          target = buttons[index + 1];
          break;
        case "ArrowLeft":
          target = index === 0 ? play.current : buttons[index - 1];
          break;
        case "ArrowDown":
          if (index === -1) target = buttons[0];
          break;
        case "ArrowUp":
          if (index >= 0) target = play.current;
          break;
      }

      if (!target) return;
      event.preventDefault();
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest", inline: "nearest" });
    };

    function updateFullscreen() {
      setFullscreen(Boolean(document.fullscreenElement));
    }

    const observer = new ResizeObserver(updateEdges);
    observer.observe(scroller);
    scroller.addEventListener("scroll", updateEdges, { passive: true });
    document.addEventListener("keydown", navigate);
    document.addEventListener("fullscreenchange", updateFullscreen);

    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", updateEdges);
      document.removeEventListener("keydown", navigate);
      document.removeEventListener("fullscreenchange", updateFullscreen);
    };
  }, []);

  function scrollTiles(direction: number) {
    const scroller = rail.current;
    if (!scroller || scroller.children.length < 2) return;
    const [first, second] = scroller.children;
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroller.scrollBy({ left: direction * step, behavior: reducedMotion ? "auto" : "smooth" });
  }

  function openPanel(id: Panel) {
    setPanel(id);
    if (id === "activity") setLastLaunch(readLastLaunch());
    if (id === "display") {
      setFullscreen(Boolean(document.fullscreenElement));
      setDisplayMessage("");
    }
    dialog.current?.showModal();
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setDisplayMessage("Fullscreen is unavailable in this browser.");
    }
  }

  return (
    <main className={styles.console} aria-label="Console home">
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <p className={styles.brand}><Gamepad2 aria-hidden="true" /> Console</p>
          <nav className={styles.nav} aria-label="Console navigation">
            <button
              type="button"
              aria-current="page"
              onClick={() => play.current?.focus()}
            >
              <House size={16} aria-hidden="true" /> Home
            </button>
            <button type="button" onClick={() => openPanel("library")}>
              <Library size={16} aria-hidden="true" /> Library
            </button>
          </nav>
          <p className={styles.clock}>{time}</p>
        </div>
      </header>

      <div className={styles.content}>
        <section className={styles.hero} aria-labelledby="installed-game">
          <div className={styles.game}>
            <a
              className={styles.gameArt}
              href={playHref}
              onClick={rememberLaunch}
              aria-label="Launch GTA VI"
            />
            <p className={styles.installed}><Check size={13} aria-hidden="true" /> Installed</p>
            <h1 id="installed-game">
              Grand Theft<br />Auto <span>VI</span>
            </h1>
            <a
              ref={play}
              className={styles.play}
              href={playHref}
              onClick={rememberLaunch}
              aria-label="Play Grand Theft Auto VI"
            >
              <Play size={19} fill="currentColor" aria-hidden="true" /> Play
            </a>
          </div>
        </section>

        <section className={styles.quickAccess} aria-labelledby="quick-access">
          <div className={styles.quickHeader}>
            <h2 id="quick-access">Quick access</h2>
            <div className={styles.scrollButtons}>
              <button
                type="button"
                aria-label="Scroll tiles left"
                disabled={!edges.left}
                onClick={() => scrollTiles(-1)}
              >
                <ChevronLeft size={22} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Scroll tiles right"
                disabled={!edges.right}
                onClick={() => scrollTiles(1)}
              >
                <ChevronRight size={22} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className={styles.rail} ref={rail}>
            {tiles.map(({ id, label, description, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={styles.tile}
                data-panel={id}
                onClick={() => openPanel(id)}
              >
                <span className={styles.tileIcon}><Icon size={22} aria-hidden="true" /></span>
                <ArrowUpRight className={styles.tileArrow} size={17} aria-hidden="true" />
                <span className={styles.tileLabel}>{label}</span>
                <span className={styles.tileDescription}>{description}</span>
              </button>
            ))}
          </div>
          <p className={styles.keyboardHint}>
            <span><kbd>←</kbd> <kbd>→</kbd> Browse tiles</span>
            <span><kbd>Enter</kbd> Select</span>
          </p>
        </section>
      </div>

      <dialog ref={dialog} className={styles.dialog} aria-labelledby="console-panel-title">
        <button
          type="button"
          className={styles.close}
          onClick={() => dialog.current?.close()}
          aria-label="Close panel"
        >
          <X size={22} aria-hidden="true" />
        </button>
        <h2 id="console-panel-title">{activeTile?.label}</h2>
        {panel === "library" && (
          <div className={styles.libraryGame}>
            <div className={styles.gameArt} aria-hidden="true" />
            <div>
              <h3>Grand Theft Auto VI</h3>
              <p>Installed</p>
              <a className={styles.play} href={playHref} onClick={rememberLaunch}>Play</a>
            </div>
          </div>
        )}
        {panel === "activity" && (
          <p>{lastLaunch ? `Grand Theft Auto VI was last opened ${lastLaunch}.` : "No launches yet."}</p>
        )}
        {panel === "controls" && (
          <p>
            Use the arrow keys to browse and Enter to select. Swipe the tile row
            or use the on-screen arrows. Press Escape to close this panel.
          </p>
        )}
        {panel === "display" && (
          <>
            <button type="button" className={styles.play} onClick={toggleFullscreen}>
              <Maximize size={18} aria-hidden="true" />
              {fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            </button>
            <p role="status">{displayMessage}</p>
          </>
        )}
        {panel === "about" && (
          <p>Grand Theft GTA is a fan-made browser experience unaffiliated with Rockstar Games.</p>
        )}
      </dialog>
    </main>
  );
}
