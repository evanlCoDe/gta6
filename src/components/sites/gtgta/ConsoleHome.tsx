"use client";

import {
  ArrowUpRight, Check, CircleHelp,
  Maximize, Play, UserRound, X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent } from "react";
import { startFreeTrial } from "@/lib/free-trial";
import { AccountDialog, AccountNotice, type AccountDialogView } from "./AccountDialog";
import { useAccount } from "./AccountProvider";
import { GameInfoPanel } from "./GameInfoPanel";
import { MediaGallery } from "./MediaGallery";
import { PreorderPreview } from "./PreorderPreview";
import styles from "./ConsoleHome.module.css";
import preorderStyles from "./PreorderPreview.module.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const playHref = basePath + "/play/";
const gameTitle = "Grand Theft Auto VI";
const installStatus = "Pre-Installed (Trial Version 5 Hour).";
const description = "Jason and Lucia have always known the deck is stacked against them. But when an easy score goes wrong, they find themselves on the darkest side of the sunniest place in America, in the middle of a criminal conspiracy stretching across the state of Leonida — forced to rely on each other more than ever if they want to make it out alive.";

const editions = [
  { name: "Standard Edition", price: "$79.99" },
  { name: "Ultimate Edition", price: "$99.99", detail: "Game Bundle" },
];

type Tab = "games" | "media";
type Panel = { title: string; view: "search" | "settings" | "profile" | "product" |
  "options" | "controls" | "preorder" };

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

function clickedBackdrop(event: ReactMouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const { top, right, bottom, left } = event.currentTarget.getBoundingClientRect();
  return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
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

export function ConsoleHome({
  embedded = false,
  onLaunch,
}: {
  embedded?: boolean;
  onLaunch?: () => void;
} = {}) {
  const { mode, signOut, syncError, syncStatus, user } = useAccount();
  const shell = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const compatibilityDialog = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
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
  const showingPreorder = panel?.view === "preorder";

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
          event.shiftKey || !shell.current || shell.current.querySelector("dialog[open]") ||
          shell.current.closest("[inert]")) return;

      const rows = Array.from(shell.current.querySelectorAll("[data-console-row]"), (row) =>
        Array.from(row.querySelectorAll<HTMLElement>("[data-console-action]")),
      );
      const defaultControl = gameTile.current ??
        shell.current.querySelector<HTMLElement>("nav [aria-pressed='true']") ??
        (embedded
          ? shell.current.querySelector<HTMLElement>("[aria-label='Featured content'] [data-console-action]")
          : null);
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
  }, [embedded]);

  useEffect(() => {
    if (!panel || !dialog.current) return;
    if (!dialog.current.open) dialog.current.showModal();
    if (panel.view === "search") searchInput.current?.focus();
    if (panel.view === "preorder") {
      dialog.current.querySelector<HTMLButtonElement>(":scope > header > button")?.focus({ preventScroll: true });
      dialog.current.scrollTop = 0;
    }
  }, [panel]);

  function closePreorder() {
    const element = dialog.current;
    if (!element?.open || element.hasAttribute("data-closing")) return;
    element.setAttribute("data-closing", "");
    const animations = element.getAnimations();
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      element.close();
      element.removeAttribute("data-closing");
    });
  }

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

  function openCompatibility() {
    setLaunchMessage("");
    compatibilityDialog.current?.showModal();
  }

  function launchGame() {
    try {
      startFreeTrial();
    } catch {
      setLaunchMessage("The trial timer could not be saved. Enable browser storage and try again.");
      return;
    }
    compatibilityDialog.current?.close();
    if (onLaunch) onLaunch();
    else window.location.assign(playHref);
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

  const ConsoleRoot = embedded ? "section" : "main";

  return (
    <ConsoleRoot
      ref={shell}
      className={`${styles.console} ${embedded ? styles.embeddedConsole : ""}`}
      aria-label={embedded ? "GTA 6 Free Trial home screen" : "Console home"}
    >
      {!embedded && <AccountNotice hidden={tab === "media"} onOpen={setAccountDialogView} />}
      <AccountDialog
        view={accountDialogView}
        onClose={() => {
          setAccountDialogView(null);
          dialog.current?.close();
        }}
        onViewChange={setAccountDialogView}
      />
      {!embedded && (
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
      )}

      {tab === "games" ? (
        <>
          {!embedded && (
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
                <span className={`${styles.platform} ${styles.xbox}`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="12" r="11" fill="currentColor" />
                    <path d="M3.7 5.2C7.8 4 15.2 9.8 19.7 20M20.3 5.2C16.2 4 8.8 9.8 4.3 20" fill="none" stroke="var(--xbox-badge)" strokeWidth="2.35" />
                  </svg>
                  XBOX
                </span>
                <span>{gameTitle}</span>
              </p>
            </section>
          )}

          <section className={styles.stage} data-console-row aria-label="Featured content">
            <GameInfoPanel
              title={gameTitle}
              status={installStatus}
              description={description}
              onPlay={openCompatibility}
              onOptions={() => openPanel("options", "Game options")}
            />

            <aside className={styles.gameInfo} aria-label="Game rating and details">
              <a className={styles.rating} href="https://www.esrb.org/" target="_blank" rel="noopener noreferrer"
                aria-label="ESRB Mature 17+ rating details (opens in a new tab)" data-console-action>
                <Image src={basePath + "/assets/esrb-mature.png"} alt="ESRB Mature 17+" width={108} height={162} unoptimized />
                <div>
                  <p>Blood and Gore, Intense Violence, Mature Humor, Nudity, Strong Language, Strong Sexual Content, Use of Drugs and Alcohol</p>
                  <p>In-Game Purchases</p>
                </div>
              </a>
              <dl>
                <div><dt>Release Date</dt><dd>November 18, 2026</dd></div>
                <div><dt>Developer</dt><dd>Rockstar Games</dd></div>
                <div><dt>Publisher</dt><dd>Rockstar Games</dd></div>
              </dl>
            </aside>

            <button type="button" className={styles.offer} data-console-action onClick={() => openPanel("preorder", "Available for Pre-order")}>
              <span className={styles.offerHeader}>Available for Order <ArrowUpRight size={15} aria-hidden="true" /></span>
              <span className={styles.cover} aria-hidden="true" />
              <EditionPrices />
            </button>
          </section>

        </>
      ) : (
        <MediaGallery />
      )}

      <dialog
        ref={dialog}
        className={showingPreorder ? preorderStyles.dialog : styles.dialog}
        aria-labelledby="dashboard-panel"
        onClose={(event) => {
          if (event.currentTarget === event.target) setPanel(null);
        }}
        onCancel={showingPreorder ? (event) => {
          event.preventDefault();
          closePreorder();
        } : undefined}
        onPointerDown={showingPreorder ? (event) => {
          pressedBackdrop.current = clickedBackdrop(event);
        } : undefined}
        onClick={showingPreorder ? (event) => {
          if (pressedBackdrop.current && clickedBackdrop(event)) closePreorder();
          pressedBackdrop.current = false;
        } : undefined}
        onKeyDown={showingPreorder ? (event) => {
          if (event.key !== "Tab" || (event.target as HTMLElement).closest("dialog") !== event.currentTarget) return;
          const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button, a[href]"))
            .filter((control) => control.getClientRects().length);
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (event.shiftKey ? event.target === first : event.target === last) {
            event.preventDefault();
            (event.shiftKey ? last : first).focus();
          }
        } : undefined}
      >
        {showingPreorder ? <PreorderPreview title={panel.title} onClose={closePreorder} /> : (
          <>
            <button type="button" className={styles.iconButton + " " + styles.close} aria-label="Close panel" onClick={() => dialog.current?.close()}>
              <X aria-hidden="true" />
            </button>
            <h2 id="dashboard-panel">{panel?.title}</h2>
          </>
        )}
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
            <button type="button" className={styles.primary} onClick={openCompatibility}><Play size={17} aria-hidden="true" /> Play</button>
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
      <dialog
        ref={compatibilityDialog}
        className={styles.dialog + " " + styles.compatibility}
        aria-labelledby="compatibility-title"
        aria-describedby="compatibility-description"
      >
        <button
          type="button"
          className={styles.iconButton + " " + styles.close}
          aria-label="Close game compatibility"
          onClick={() => compatibilityDialog.current?.close()}
        >
          <X aria-hidden="true" />
        </button>
        <h2 id="compatibility-title">GAME COMPATIBILITY</h2>
        <div className={styles.panelStack} id="compatibility-description">
          <p>For the best gameplay experience, we recommend using a Mac or Windows computer with a keyboard and mouse, or an iPad connected to a compatible keyboard.</p>
          <p>Gameplay performance may vary depending on your device, browser, browser version, graphics capabilities, available memory, and internet connection.</p>
          <p>Smooth gameplay is not guaranteed on every device.</p>
        </div>
        {launchMessage && <p className={styles.launchMessage} role="alert">{launchMessage}</p>}
        <button type="button" className={styles.primary} onClick={launchGame}>Continue</button>
      </dialog>
    </ConsoleRoot>
  );
}
