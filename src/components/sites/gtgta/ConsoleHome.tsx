"use client";

import {
  ArrowUpRight, Check, CircleHelp,
  Maximize, MoreHorizontal, Play, Search, Settings, UserRound, X,
} from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent } from "react";
import { startFreeTrial } from "@/lib/free-trial";
import { AccountDialog, AccountNotice, type AccountDialogView } from "./AccountDialog";
import { useAccount } from "./AccountProvider";
import styles from "./ConsoleHome.module.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const playHref = basePath + "/play/";
const gameTitle = "Grand Theft Auto VI";
const installStatus = "Pre-Installed (Trial Version 5 Hour).";
const description = "Experience the biggest, most immersive evolution of the Grand Theft Auto series.";

const editions = [
  { name: "Standard Edition", price: "$79.99" },
  { name: "Ultimate Edition", price: "$99.99", detail: "Game Bundle" },
];

type Tab = "games" | "media";
type Panel = { title: string; view: "search" | "settings" | "profile" | "product" |
  "options" | "controls" };

const formatTime = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const directions: Readonly<Record<string, "left" | "right" | "up" | "down">> = {
  arrowleft: "left", a: "left", arrowright: "right", d: "right",
  arrowup: "up", w: "up", arrowdown: "down", s: "down",
};

function subscribeToClock(onChange: () => void) {
  const timer = window.setInterval(onChange, 1000);
  return () => window.clearInterval(timer);
}

function focusControl(control: HTMLElement) {
  control.focus({ preventScroll: true });
  control.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function centerX(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  return rect.left + rect.width / 2;
}

function EditionPrices() {
  return (
    <span className={styles.editionPrices}>
      {editions.map(({ name, price, detail }) => (
        <span className={styles.offerPrice} key={name}>
          <span>
            <span>{name}</span>
            {detail && <small>{detail}</small>}
          </span>
          <strong>{price}</strong>
        </span>
      ))}
    </span>
  );
}

export function ConsoleHome() {
  const { mode, signOut, syncError, syncStatus, user } = useAccount();
  const shell = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const gameTile = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>("games");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [query, setQuery] = useState("");
  const [accountDialogView, setAccountDialogView] = useState<AccountDialogView | null>(null);
  const [accountActionError, setAccountActionError] = useState("");
  const [fullscreen, setFullscreen] = useState(false);
  const [displayMessage, setDisplayMessage] = useState("");
  const [launchMessage, setLaunchMessage] = useState("");
  const time = useSyncExternalStore(subscribeToClock, () => formatTime.format(Date.now()), () => "");

  const hasSearchMatch = gameTitle.toLowerCase().includes(query.trim().toLowerCase());

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
          event.shiftKey || dialog.current?.open || !shell.current ||
          shell.current.closest("[inert]")) return;

      const rows = Array.from(shell.current.querySelectorAll("[data-console-row]"), (row) =>
        Array.from(row.querySelectorAll<HTMLElement>("[data-console-action]")),
      );
      const defaultControl = gameTile.current ??
        shell.current.querySelector<HTMLElement>("nav [aria-pressed='true']");
      const focused = document.activeElement;
      const rowIndex = rows.findIndex((row) => row.some((control) => control === focused));
      if (event.key === "Enter" && rowIndex < 0 && !event.repeat && defaultControl) {
        event.preventDefault();
        focusControl(defaultControl);
        defaultControl.click();
        return;
      }

      const direction = directions[event.key.toLowerCase()];
      if (!direction) return;

      const current = rowIndex >= 0 ? (focused as HTMLElement) : defaultControl;
      if (!current) return;
      const currentRow = rowIndex >= 0 ? rowIndex : rows.findIndex((row) => row.includes(current));
      const row = rows[currentRow];
      let target: HTMLElement | undefined;

      if (direction === "left" || direction === "right") {
        target = row?.[row.indexOf(current) + (direction === "left" ? -1 : 1)];
      } else {
        const adjacent = rows[currentRow + (direction === "up" ? -1 : 1)];
        const fromX = centerX(current);
        target = adjacent?.reduce((closest, control) =>
          Math.abs(centerX(control) - fromX) < Math.abs(centerX(closest) - fromX) ? control : closest,
        );
      }
      if (!target) return;
      event.preventDefault();
      focusControl(target);
    }

    function updateFullscreen() {
      setFullscreen(Boolean(document.fullscreenElement));
    }

    document.addEventListener("keydown", navigate);
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => {
      document.removeEventListener("keydown", navigate);
      document.removeEventListener("fullscreenchange", updateFullscreen);
    };
  }, []);

  useEffect(() => {
    if (!panel || !dialog.current) return;
    if (!dialog.current.open) dialog.current.showModal();
    if (panel.view === "search") searchInput.current?.focus();
  }, [panel]);

  function openPanel(view: Panel["view"], title: string) {
    if (view === "search") setQuery("");
    if (view === "settings") {
      setFullscreen(Boolean(document.fullscreenElement));
      setDisplayMessage("");
    }
    setPanel({ view, title });
  }

  function goToGame() {
    setTab("games");
    dialog.current?.close();
    requestAnimationFrame(() => {
      if (gameTile.current) focusControl(gameTile.current);
    });
  }

  function launchGame(event: ReactMouseEvent<HTMLAnchorElement>) {
    try {
      startFreeTrial();
      setLaunchMessage("");
    } catch {
      event.preventDefault();
      setLaunchMessage("The trial timer could not be saved. Enable browser storage and try again.");
    }
  }

  async function handleSignOut() {
    setAccountActionError("");
    try {
      await signOut();
      dialog.current?.close();
    } catch (error) {
      setAccountActionError(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  async function toggleFullscreen() {
    try {
      setDisplayMessage("");
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setDisplayMessage("Fullscreen is unavailable in this browser.");
    }
  }

  return (
    <main ref={shell} className={styles.console} aria-label="Console home">
      <AccountNotice onOpen={setAccountDialogView} />
      <AccountDialog
        view={accountDialogView}
        onClose={() => {
          setAccountDialogView(null);
          dialog.current?.close();
        }}
        onViewChange={setAccountDialogView}
      />
      <header className={styles.header} data-console-row>
        <nav className={styles.tabs} aria-label="Console navigation">
          <button type="button" data-console-action aria-pressed={tab === "games"} onClick={() => setTab("games")}>
            Games
          </button>
          <button type="button" data-console-action aria-pressed={tab === "media"} onClick={() => setTab("media")}>
            Media
          </button>
        </nav>
        <div className={styles.tools}>
          <button type="button" className={styles.iconButton} data-console-action aria-label="Search" onClick={() => openPanel("search", "Search")}>
            <Search aria-hidden="true" />
          </button>
          <button type="button" className={styles.iconButton} data-console-action aria-label="Settings" onClick={() => openPanel("settings", "Settings")}>
            <Settings aria-hidden="true" />
          </button>
          <button
            type="button"
            className={user ? styles.accountButton : styles.avatar}
            data-console-action
            aria-label={user ? `${user.name} account` : "Profile"}
            onClick={() => openPanel("profile", user?.name ?? "Guest profile")}
          >
            {user?.photoUrl ? (
              <span className={styles.avatarPhoto} style={{ backgroundImage: `url("${user.photoUrl}")` }} aria-hidden="true" />
            ) : (
              <span className={styles.accountIcon}><UserRound aria-hidden="true" /></span>
            )}
            {user && <span className={styles.accountName}>{user.name}</span>}
          </button>
          <time className={styles.clock}>{time}</time>
        </div>
      </header>

      {tab === "games" ? (
        <>
          <section className={styles.dock} aria-label="Games">
            <div className={styles.rail} data-console-row>
              <button
                ref={gameTile}
                type="button"
                className={styles.tile}
                data-console-action
                aria-label={gameTitle}
                aria-pressed="true"
                onClick={() => openPanel("product", gameTitle)}
              />
            </div>
            <p className={styles.selection}>
              <span className={styles.platform}>PS5</span>
              <span>{gameTitle}</span>
            </p>
          </section>

          <section className={styles.stage} data-console-row aria-label="Featured content">
            <div className={styles.details}>
              <div className={styles.logo} aria-hidden="true" />
              <p className={styles.status}><Check aria-hidden="true" size={15} /> {installStatus}</p>
              <h1 className="sr-only">{gameTitle}</h1>
              <p className={styles.description}>{description}</p>
              <div className={styles.actions}>
                <a className={styles.primary} data-console-action href={playHref} onClick={launchGame}>
                  <Play size={17} aria-hidden="true" /> Play
                </a>
                <button type="button" className={styles.iconButton} data-console-action aria-label="More options" onClick={() => openPanel("options", "Game options")}>
                  <MoreHorizontal aria-hidden="true" />
                </button>
              </div>
              {launchMessage && <p className={styles.launchMessage} role="status">{launchMessage}</p>}
            </div>

            <button type="button" className={styles.offer} data-console-action onClick={() => openPanel("product", gameTitle)}>
              <span className={styles.offerHeader}>Available for Order <ArrowUpRight size={15} aria-hidden="true" /></span>
              <span className={styles.cover} aria-hidden="true" />
              <EditionPrices />
            </button>
          </section>

        </>
      ) : (
        <h1 className={styles.empty}>No media to display.</h1>
      )}

      <dialog ref={dialog} className={styles.dialog} aria-labelledby="dashboard-panel" onClose={() => setPanel(null)}>
        <button type="button" className={styles.iconButton + " " + styles.close} aria-label="Close panel" onClick={() => dialog.current?.close()}>
          <X aria-hidden="true" />
        </button>
        <h2 id="dashboard-panel">{panel?.title}</h2>
        {panel?.view === "search" && (
          <form className={styles.panelStack} onSubmit={(event) => {
            event.preventDefault();
            if (hasSearchMatch) goToGame();
          }}>
            <input ref={searchInput} aria-label="Search games" placeholder="Search games" value={query} onChange={(event) => setQuery(event.target.value)} />
            {hasSearchMatch ? (
              <ul className={styles.results}>
                <li><button type="button" onClick={goToGame}>{gameTitle}</button></li>
              </ul>
            ) : <p role="status">No matches found.</p>}
          </form>
        )}
        {panel?.view === "settings" && (
          <div className={styles.panelStack}>
            <button type="button" className={styles.secondary} onClick={toggleFullscreen}>
              <Maximize size={18} aria-hidden="true" /> {fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            </button>
            <button type="button" className={styles.secondary} onClick={() => openPanel("controls", "Navigation controls")}>
              <CircleHelp size={18} aria-hidden="true" /> Navigation controls
            </button>
            {displayMessage && <p role="status">{displayMessage}</p>}
          </div>
        )}
        {panel?.view === "profile" && (
          <div className={styles.panelStack}>
            {user ? (
              <>
                <div className={styles.accountCard}>
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                  {mode === "local-demo" && <small>Browser account</small>}
                </div>
                {mode === "firebase" && (
                  <p role="status">
                    {syncStatus === "saving" ? "Syncing progress…" : syncStatus === "saved" ? "Progress synced." : syncError}
                  </p>
                )}
                {syncError && <p className={styles.launchMessage} role="alert">{syncError}</p>}
                {accountActionError && <p className={styles.launchMessage} role="alert">{accountActionError}</p>}
                <button type="button" className={styles.secondary} onClick={handleSignOut}>Sign Out</button>
              </>
            ) : (
              <>
                <p>Guest User</p>
                {mode === "local-demo" && (
                  <p className={styles.launchMessage}>Account data stays in this browser until cloud services are configured.</p>
                )}
                {syncError && <p className={styles.launchMessage} role="alert">{syncError}</p>}
                <button type="button" className={styles.secondary} onClick={() => setAccountDialogView("sign-in")}>Sign In</button>
                <button type="button" className={styles.secondary} onClick={() => setAccountDialogView("register")}>Create Account</button>
              </>
            )}
          </div>
        )}
        {(panel?.view === "product" || panel?.view === "options") && (
          <div className={styles.panelStack}>
            {panel.view === "product" && (
              <>
                <div className={styles.cover} aria-hidden="true" />
                <div>
                  <h3>PS5 editions</h3>
                  <EditionPrices />
                </div>
              </>
            )}
            <p className={styles.status}><Check size={15} aria-hidden="true" /> {installStatus}</p>
            <a className={styles.primary} href={playHref} onClick={launchGame}><Play size={17} aria-hidden="true" /> Play</a>
            {launchMessage && <p className={styles.launchMessage} role="status">{launchMessage}</p>}
            {panel.view === "options" && (
              <button type="button" className={styles.secondary} onClick={() => openPanel("product", gameTitle)}>Edition details</button>
            )}
          </div>
        )}
        {panel?.view === "controls" && (
          <p className={styles.panelStack}>
            Browse with the arrow keys or WASD. Press Enter to select and Escape to close a panel.
          </p>
        )}
      </dialog>
    </main>
  );
}
