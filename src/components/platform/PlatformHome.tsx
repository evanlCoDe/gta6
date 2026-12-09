"use client";

import Image from "next/image";
import {
  ArrowRight,
  CircleUserRound,
  Heart,
  House,
  Search,
  Settings,
  X,
} from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  platformAssets,
  platformGames,
  type PlatformGame,
  type PlatformGameId,
  type PlatformSelection,
} from "@/lib/platform-games";
import { readGameSave, type GameSaveData } from "@/lib/account-save";
import { StandaloneGameHome } from "./StandaloneGameHome";
import { ConsoleHome } from "@/components/sites/gtgta/ConsoleHome";
import { useAccount } from "@/components/sites/gtgta/AccountProvider";
import { usePlatformState } from "./PlatformState";
import { AccountDialog, AccountNotice, type AccountDialogView } from "@/components/sites/gtgta/AccountDialog";
import { MediaGallery } from "@/components/sites/gtgta/MediaGallery";
import { defaultPreferences, readPreferences, usePlatformAudio, type PlatformPreferences } from "./PlatformPreferences";
import { GameSession } from "./GameSession";
import { GameLibrary } from "./GameLibrary";
import { PlatformBackgrounds } from "./PlatformBackgrounds";
import { detectDevicePerformance, type ResolvedPerformanceMode } from "@/lib/device-performance";
import { WelcomeDashboard } from "./WelcomeDashboard";
import styles from "./PlatformHome.module.css";

type Panel = "search" | "settings" | "profile";
type PlatformTile = {
  id: PlatformSelection;
  title: string;
  image?: string;
};

const tiles: readonly PlatformTile[] = [
  { id: "welcome", title: "Welcome" },
  ...platformGames.map((game) => ({
    id: game.id,
    title: game.title,
    image: game.cover,
  })),
  { id: "library", title: "Game Library" },
];

const formatTime = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});

function subscribeToClock(onChange: () => void) {
  const timer = window.setInterval(onChange, 1000);
  return () => window.clearInterval(timer);
}

function subscribeToMotionPreference(onChange: () => void) {
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  preference.addEventListener("change", onChange);
  return () => preference.removeEventListener("change", onChange);
}

function getMotionPreference() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function LocalClock() {
  const time = useSyncExternalStore(
    subscribeToClock,
    () => formatTime.format(Date.now()),
    () => "",
  );

  return <time className={styles.clock}>{time}</time>;
}

type PlatformHistory = {
  favorites: PlatformGameId[];
  lastGame?: PlatformGameId;
  playtimeMs?: Partial<Record<PlatformGameId, number>>;
};

function readPlatformHistory(): PlatformHistory {
  try {
    const stored = JSON.parse(window.localStorage.getItem("platform-history") ?? "{}");
    return {
      favorites: platformGames.filter((game) => Array.isArray(stored?.favorites) && stored.favorites.includes(game.id)).map((game) => game.id),
      lastGame: platformGames.find((game) => game.id === stored?.lastGame)?.id,
      playtimeMs: Object.fromEntries(platformGames.flatMap(({ id }) => {
        const duration = stored?.playtimeMs?.[id];
        return typeof duration === "number" && Number.isFinite(duration) && duration > 0 ? [[id, duration]] : [];
      })),
    };
  } catch {
    return { favorites: [] };
  }
}

export function PlatformHome({ preloading = false }: { preloading?: boolean }) {
  const { selection, setSelection } = usePlatformState();
  const { user, mode, syncStatus, signOut } = useAccount();
  const [accountView, setAccountView] = useState<AccountDialogView | null>(null);
  const [accountError, setAccountError] = useState("");
  const [saveData, setSaveData] = useState<GameSaveData | null>(null);
  const [tab, setTab] = useState<"games" | "media">("games");
  const [mediaGameId, setMediaGameId] = useState<PlatformGameId>("gta6-free-trial");
  const mediaGame = platformGames.find((game) => game.id === mediaGameId);
  const [session, setSession] = useState<PlatformGame | null>(null);
  const [history, setHistory] = useState<PlatformHistory>({ favorites: [] });
  const recentGame = platformGames.find((game) => game.id === history.lastGame);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [query, setQuery] = useState("");
  const [preferences, setPreferences] = useState(defaultPreferences);
  const systemReducedMotion = useSyncExternalStore(
    subscribeToMotionPreference,
    getMotionPreference,
    () => false,
  );
  const reducedMotion = preferences.motion === "system" ? systemReducedMotion : preferences.motion === "reduce";
  const [performanceMode, setPerformanceMode] = useState<ResolvedPerformanceMode>("balanced");
  const playSound = usePlatformAudio(preferences, !preloading && !session);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenMessage, setFullscreenMessage] = useState("");
  const [visible, setVisible] = useState(false);
  const [consoleProfile, setConsoleProfile] = useState<"ps5" | "ps5-pro">(() =>
    typeof window !== "undefined" && window.sessionStorage.getItem("ps5-online-console-profile") === "ps5-pro"
      ? "ps5-pro"
      : "ps5",
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const previousControllerDirection = useRef(0);
  const activeGame = platformGames.find((game) => game.id === selection);
  const matchingGames = platformGames.filter((game) =>
    game.available && game.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setPreferences(readPreferences());
      setHistory(readPlatformHistory());
      setVisible(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setPerformanceMode(detectDevicePerformance(preferences.performance).mode);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [preferences.performance]);

  useEffect(() => {
    try {
      window.localStorage.setItem("platform-performance-mode", performanceMode);
    } catch {
      // The selected mode still applies to the platform session.
    }
  }, [performanceMode]);

  useEffect(() => {
    function updateSaveDetails() {
      try {
        setSaveData(readGameSave(user?.id ?? null));
      } catch {
        setSaveData(null);
      }
    }

    const frame = requestAnimationFrame(updateSaveDetails);
    window.addEventListener("storage", updateSaveDetails);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", updateSaveDetails);
    };
  }, [user, session]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (panel && !element.open) {
      element.showModal();
      if (panel === "search") searchInput.current?.focus();
    } else if (!panel && element.open) {
      element.close();
    }
  }, [panel]);

  useEffect(() => {
    if (!rail.current) return;
    rail.current
      .querySelector<HTMLElement>(`[data-tile="${selection}"]`)
      ?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        behavior: reducedMotion ? "auto" : "smooth",
      });
  }, [selection, reducedMotion]);

  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  useEffect(() => {
    if (!preferences.controller || preloading || session || panel || accountView) return;
    let frame = 0;
    function poll() {
      const pad = Array.from(navigator.getGamepads?.() ?? []).find((entry) => entry?.mapping === "standard");
      if (!pad) {
        previousControllerDirection.current = 0;
        return;
      }
      const left = pad?.buttons[14]?.pressed || (pad?.axes[0] ?? 0) < -0.6;
      const right = pad?.buttons[15]?.pressed || (pad?.axes[0] ?? 0) > 0.6;
      const direction = left ? -1 : right ? 1 : 0;
      if (direction && direction !== previousControllerDirection.current) {
        const buttons = Array.from(rail.current?.querySelectorAll<HTMLButtonElement>("[data-platform-tile]") ?? []);
        const next = buttons[tiles.findIndex((tile) => tile.id === selection) + direction];
        next?.focus();
        next?.click();
      }
      previousControllerDirection.current = direction;
      frame = requestAnimationFrame(poll);
    }
    function connect() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(poll);
    }
    if (Array.from(navigator.getGamepads?.() ?? []).some(Boolean)) connect();
    window.addEventListener("gamepadconnected", connect);
    return () => {
      window.removeEventListener("gamepadconnected", connect);
      cancelAnimationFrame(frame);
    };
  }, [preferences.controller, preloading, session, panel, accountView, selection]);

  function savePreferences(partial: Partial<PlatformPreferences>) {
    const next = { ...preferences, ...partial };
    setPreferences(next);
    try {
      window.localStorage.setItem("platform-preferences", JSON.stringify(next));
    } catch {
      // Preferences still apply for this visit.
    }
  }

  function updateHistory(next: typeof history) {
    setHistory(next);
    try {
      window.localStorage.setItem("platform-history", JSON.stringify(next));
    } catch {
      // Keep the current session usable when browser storage is unavailable.
    }
  }

  function toggleFavorite(id: PlatformGameId) {
    const favorites = history.favorites.includes(id)
      ? history.favorites.filter((favorite) => favorite !== id)
      : [...history.favorites, id];
    updateHistory({ ...history, favorites });
  }

  function launch(game: PlatformGame) {
    if (session) return;
    const mode = detectDevicePerformance(preferences.performance).mode;
    setPerformanceMode(mode);
    try {
      window.localStorage.setItem("platform-performance-mode", mode);
    } catch {
      // The selected mode still applies to this game session.
    }
    playSound("confirm");
    updateHistory({ ...history, lastGame: game.id });
    setSession(game);
  }

  function selectTile(id: PlatformSelection) {
    if (id !== selection) playSound("tab");
    setSelection(id);
    setTab("games");
  }

  function navigateTiles(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!preferences.keyboard) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-platform-tile]"),
    );
    const focused = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (focused < 0) return;
    const next = focused + (event.key === "ArrowRight" ? 1 : -1);
    if (!buttons[next]) return;
    event.preventDefault();
    buttons[next].focus();
    buttons[next].click();
  }

  async function toggleFullscreen() {
    try {
      setFullscreenMessage("");
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setFullscreenMessage("Fullscreen is unavailable in this browser.");
    }
  }

  return (
    <>
      <main
        inert={Boolean(session)}
        data-among-us-session={session?.id === "among-us" || undefined}
        className={styles.platform}
        data-visible={visible || undefined}
        data-reduced-motion={reducedMotion || undefined}
        data-motion-preference={preferences.motion}
        data-performance-mode={performanceMode}
        data-preloading={preloading || undefined}
        aria-label={platformAssets.name ?? "Gaming platform home"}
      >
        <PlatformBackgrounds selection={tab === "media" ? "welcome" : selection} active={!preloading && !session} />
        <header className={styles.header}>
          <nav className={styles.tabs} aria-label="Platform sections">
            {platformAssets.logo && (
              <Image src={platformAssets.logo} width={28} height={28} alt={platformAssets.name ?? ""} unoptimized />
            )}
            <button
              type="button"
              aria-pressed={tab === "games"}
              onClick={() => { playSound("tab"); setTab("games"); }}
            >
              Games
            </button>
            <button
              type="button"
              aria-pressed={tab === "media"}
              onClick={() => {
                playSound("tab");
                if (activeGame?.media || activeGame?.id === "gta6-free-trial") setMediaGameId(activeGame.id);
                setTab("media");
              }}
            >
              Media
            </button>
          </nav>
          <div className={styles.tools}>
            <button
              className={styles.iconButton}
              type="button"
              aria-label="Search games"
              onClick={() => {
                playSound("option");
                setQuery("");
                setPanel("search");
              }}
            >
              <Search aria-hidden="true" />
            </button>
            <button
              className={styles.iconButton}
              type="button"
              aria-label="Settings"
              onClick={() => { playSound("option"); setPanel("settings"); }}
            >
              <Settings aria-hidden="true" />
            </button>
            <button
              className={styles.profileButton}
              type="button"
              aria-label="Profile"
              onClick={() => { playSound("option"); setPanel("profile"); }}
            >
              <CircleUserRound aria-hidden="true" />
            </button>
            <LocalClock />
          </div>
        </header>

        <div className={styles.accountNoticeAnchor}>
          <AccountNotice hidden={preloading} onOpen={setAccountView} />
        </div>

        <section className={styles.carousel} aria-label="Game selection">
          <div className={styles.rail} ref={rail} onKeyDown={navigateTiles}>
            {tiles.map((tile) => {
              const selected = selection === tile.id;
              return (
                <button
                  className={styles.tile}
                  data-selected={selected || undefined}
                  data-tile={tile.id}
                  data-platform-tile
                  type="button"
                  key={tile.id}
                  aria-label={tile.title}
                  aria-pressed={selected}
                  onClick={() => selectTile(tile.id)}
                >
                  <span
                    className={styles.tileArt}
                  >
                    {tile.image ? (
                      <Image
                        src={tile.image}
                        alt=""
                        fill
                        sizes="(max-width: 700px) 76px, 94px"
                        unoptimized
                      />
                    ) : tile.id === "welcome" ? (
                      <House size={31} strokeWidth={1.6} aria-hidden="true" />
                    ) : (
                      <Image
                        className={styles.libraryTileLogo}
                        src={platformAssets.libraryIcon}
                        alt=""
                        fill
                        sizes="(max-width: 700px) 76px, 94px"
                        unoptimized
                      />
                    )}
                  </span>
                  {tile.id === "among-us" && (
                    <span className={styles.tileIndicators} aria-hidden="true">
                      {history.favorites.includes(tile.id) && (
                        <Heart className={styles.tileFavorite} size={16} fill="currentColor" />
                      )}
                      <span className={styles.multiplayerBadge} data-multiplayer-indicator>
                        <Image
                          src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/assets/among-us-multiplayer-icon.png`}
                          alt=""
                          fill
                          sizes="32px"
                          unoptimized
                        />
                      </span>
                    </span>
                  )}
                  <span className={styles.tileName}>{tile.title}</span>
                </button>
              );
            })}
          </div>
        </section>

        <div className={styles.content}>
          <div className={styles.contentView} key={`${tab}:${selection}`}>
            {tab === "media" ? (
              <>
                <nav className={styles.mediaGames} aria-label="Game media">
                  {platformGames.filter((game) => game.media || game.id === "gta6-free-trial").map((game) => (
                    <button className={styles.featureButton} type="button" key={game.id}
                      aria-pressed={mediaGameId === game.id} onClick={() => setMediaGameId(game.id)}>
                      {game.title}
                    </button>
                  ))}
                </nav>
                <MediaGallery key={mediaGameId} title={mediaGame?.title}
                  images={mediaGame?.media?.images} path={mediaGame?.media?.path}
                  credit={mediaGame?.media?.credit} />
              </>
            ) : selection === "welcome" ? (
              <WelcomeDashboard
                onSelectGame={selectTile}
                recentGame={recentGame}
                recentPlaytimeMs={recentGame ? history.playtimeMs?.[recentGame.id] : undefined}
                saveData={saveData}
                favoriteCount={history.favorites.length}
                onOpenLibrary={() => selectTile("library")}
              />
            ) : activeGame ? (
              activeGame.standalone ? (
                <StandaloneGameHome
                  game={activeGame}
                  onLaunch={() => launch(activeGame)}
                  onMedia={() => {
                    setMediaGameId(activeGame.id);
                    setTab("media");
                  }}
                />
              ) : (
                <ConsoleHome embedded onLaunch={() => launch(activeGame)} />
              )
            ) : (
              <GameLibrary onSelectGame={selectTile} favorites={history.favorites} onFavorite={toggleFavorite} recentGame={recentGame} />
            )}
          </div>
        </div>

        <dialog
          ref={dialog}
          className={styles.dialog}
          aria-labelledby="platform-dialog-title"
          onClose={() => { playSound("back"); setPanel(null); }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              dialog.current?.close();
            }
          }}
        >
          <button
            className={styles.dialogClose}
            type="button"
            aria-label="Close dialog"
            onClick={() => dialog.current?.close()}
          >
            <X size={19} aria-hidden="true" />
          </button>
          {panel === "search" && (
            <>
              <p className={styles.eyebrow}>YOUR COLLECTION</p>
              <h2 id="platform-dialog-title">Search games</h2>
              <label className={styles.searchField}>
                <Search size={18} aria-hidden="true" />
                <input
                  ref={searchInput}
                  autoComplete="off"
                  aria-label="Search your games"
                  onKeyDown={(event) => {
                    if (!preferences.keyboard || event.key !== "ArrowDown") return;
                    event.preventDefault();
                    dialog.current?.querySelector<HTMLButtonElement>(`.${styles.searchResults} button`)?.focus();
                  }}
                  placeholder="Search your games"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              {matchingGames.length > 0 ? (
                <ul className={styles.searchResults} onKeyDown={(event) => {
                  if (!preferences.keyboard || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
                  const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
                  const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
                  const next = event.key === "ArrowDown" ? buttons[index + 1] : buttons[index - 1] ?? searchInput.current;
                  event.preventDefault();
                  next?.focus();
                }}>
                  {matchingGames.map((game) => (
                    <li key={game.id}>
                      <button
                        type="button"
                        onClick={() => {
                          selectTile(game.id);
                          dialog.current?.close();
                        }}
                      >
                        <span className={styles.resultCover}>
                          <Image src={game.cover} alt="" fill sizes="48px" unoptimized />
                        </span>
                        <span>{game.title}</span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.dialogHint} role="status">No games match that search.</p>
              )}
            </>
          )}
          {panel === "settings" && (
            <>
              <p className={styles.eyebrow}>PLATFORM</p>
              <h2 id="platform-dialog-title">Settings</h2>
              <label className={styles.settingRow}>
                <strong>Interface volume</strong>
                <input type="range" min="0" max="100" value={preferences.volume} onChange={(event) => savePreferences({ volume: event.target.valueAsNumber })} />
              </label>
              <label className={styles.settingRow}>
                <strong>Background music</strong>
                <input type="range" min="0" max="100" value={preferences.musicVolume} onChange={(event) => savePreferences({ musicVolume: event.target.valueAsNumber })} />
              </label>
              {([["sounds", "Interface sounds"], ["keyboard", "Keyboard shortcuts"], ["controller", "Controller navigation"]] as const).map(([key, label]) => (
                <label className={styles.settingRow} key={key}>
                  <strong>{label}</strong>
                  <input type="checkbox" checked={preferences[key]} onChange={(event) => savePreferences({ [key]: event.target.checked })} />
                </label>
              ))}
              <label className={styles.settingRow}>
                <strong>Animations</strong>
                <select value={preferences.motion} onChange={(event) => {
                  const value = event.target.value;
                  if (value === "system" || value === "reduce" || value === "full") savePreferences({ motion: value });
                }}>
                  <option value="system">Use system setting</option>
                  <option value="reduce">Reduce motion</option>
                  <option value="full">Full motion</option>
                </select>
              </label>
              <label className={styles.settingRow}>
                <strong>Performance</strong>
                <select value={preferences.performance} onChange={(event) => {
                  const value = event.target.value;
                  if (value === "automatic" || value === "performance" || value === "balanced" || value === "quality") {
                    savePreferences({ performance: value });
                  }
                }}>
                  <option value="automatic">Automatic — Recommended</option>
                  <option value="performance">Performance Mode</option>
                  <option value="balanced">Balanced Mode</option>
                  <option value="quality">High Quality Mode</option>
                </select>
              </label>
              <label className={styles.settingRow}>
                <strong>Virtual console</strong>
                <select value={consoleProfile} onChange={(event) => {
                  const value = event.target.value === "ps5-pro" ? "ps5-pro" : "ps5";
                  setConsoleProfile(value);
                  window.sessionStorage.setItem("ps5-online-console-profile", value);
                }}>
                  <option value="ps5">PS5 — Standard</option>
                  <option value="ps5-pro">PS5 Pro — Enhanced</option>
                </select>
              </label>
              <button className={styles.settingButton} type="button" onClick={() => void toggleFullscreen()}>
                <span>Display</span>
                <strong>{fullscreen ? "Exit fullscreen" : "Enter fullscreen"}</strong>
              </button>
              {fullscreenMessage && <p className={styles.dialogHint} role="status">{fullscreenMessage}</p>}

            </>
          )}
          {panel === "profile" && (
            <>
              <p className={styles.eyebrow}>PROFILE</p>
              <h2 id="platform-dialog-title">{user?.name ?? "Guest profile"}</h2>
              {user ? (
                <div className={styles.profileInfo}>
                  <p>{user.email}</p>
                  <p>{mode === "firebase" ? `Progress sync: ${syncStatus}` : "Browser account"}</p>
                  <button className={styles.cardLink} type="button" onClick={() => {
                    setAccountError("");
                    void signOut().catch((error: unknown) => setAccountError(error instanceof Error ? error.message : "Could not sign out."));
                  }}>Sign out</button>
                  {accountError && <p role="alert">{accountError}</p>}
                </div>
              ) : (
                <button className={styles.cardLink} type="button" onClick={() => {
                  dialog.current?.close();
                  setAccountView("sign-in");
                }}>Sign in</button>
              )}
              {recentGame && <p className={styles.dialogHint}>Recently played · {recentGame.title}</p>}
              {!!saveData?.progressUpdatedAt && <p className={styles.dialogHint}>Progress saved on this device</p>}
            </>
          )}
        </dialog>
        <AccountDialog view={accountView} onClose={() => setAccountView(null)} onViewChange={setAccountView} />
      </main>
      {session && <GameSession game={session} reducedMotion={reducedMotion} performanceMode={performanceMode} onRetryPerformance={() => savePreferences({ performance: "performance" })} onReturn={(playtimeMs) => {
        if (playtimeMs > 0) {
          updateHistory({
            ...history,
            playtimeMs: {
              ...history.playtimeMs,
              [session.id]: (history.playtimeMs?.[session.id] ?? 0) + playtimeMs,
            },
          });
        }
        playSound("back");
        setSession(null);
        if (session.id === "among-us") setSelection("welcome");
        requestAnimationFrame(() => rail.current?.querySelector<HTMLButtonElement>("[data-selected]")?.focus({ preventScroll: true }));
      }} />}
    </>
  );
}
