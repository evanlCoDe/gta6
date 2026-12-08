import Image from "next/image";
import { ArrowRight, Gamepad2, MonitorCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { platformAssets, platformGames, type PlatformGame, type PlatformGameId } from "@/lib/platform-games";
import type { GameSaveData } from "@/lib/account-save";
import styles from "./PlatformHome.module.css";

function useControllerStatus() {
  const [connected, setConnected] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    const readStatus = () => {
      if (!navigator.getGamepads) {
        setSupported(false);
        return;
      }
      setSupported(true);
      setConnected(Array.from(navigator.getGamepads()).some(Boolean));
    };

    readStatus();
    window.addEventListener("gamepadconnected", readStatus);
    window.addEventListener("gamepaddisconnected", readStatus);
    return () => {
      window.removeEventListener("gamepadconnected", readStatus);
      window.removeEventListener("gamepaddisconnected", readStatus);
    };
  }, []);

  return { connected, supported };
}

export function WelcomeDashboard({
  onSelectGame,
  onOpenLibrary,
  recentGame,
  recentPlaytimeMs,
  saveData,
  favoriteCount,
}: {
  onSelectGame: (id: PlatformGameId) => void;
  onOpenLibrary: () => void;
  recentGame: PlatformGame | undefined;
  recentPlaytimeMs?: number;
  saveData: GameSaveData | null;
  favoriteCount: number;
}) {
  const { connected, supported } = useControllerStatus();
  const game = platformGames.find((entry) => entry.featured);

  return (
    <>
      <div className={styles.sectionHeading}>
        <div>
          <p className={styles.eyebrow}>GAMES</p>
          <h1>Welcome</h1>
          <p className={styles.sectionSubtitle}>Your games, gathered in one place.</p>
        </div>
        <button className={styles.textButton} type="button" onClick={onOpenLibrary}>
          Browse games <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
      <div className={styles.dashboard}>
        <article className={`${styles.card} ${styles.recentCard}`}>
          <div className={styles.cardHeading}>
            <Gamepad2 size={17} aria-hidden="true" />
            <h2>Recently played</h2>
          </div>
          <p className={styles.emptyState}>{recentGame?.title ?? "Your recent games will appear here."}</p>
          {!!recentPlaytimeMs && (
            <p className={styles.emptyState}>{Math.round(recentPlaytimeMs / 1000).toLocaleString()} sec played</p>
          )}
          {(saveData?.totalPlaytimeMs ?? 0) >= 60_000 && (
            <p className={styles.emptyState}>{Math.floor((saveData?.totalPlaytimeMs ?? 0) / 60_000)} min in trial sessions</p>
          )}
          {!!saveData?.achievements.length && <p className={styles.emptyState}>{saveData.achievements.length} earned achievements</p>}
          {recentGame && (
            <button className={styles.cardLink} type="button" onClick={() => onSelectGame(recentGame.id)}>
              Continue <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </article>

        {game && <article className={`${styles.card} ${styles.featureCard}`}>
          <div className={styles.featureArtwork}>
            <Image
              className={styles.featureImage}
              src={game.cover}
              alt=""
              fill
              sizes="(max-width: 760px) 100vw, 48vw"
              loading="eager"
              unoptimized
            />
            <div className={styles.featureShade} />
          </div>
          <span className={styles.featureBadge} aria-hidden="true">
            <Image src={platformAssets.featuredBadge} alt="" width={1536} height={1024} unoptimized />
          </span>
          <div className={styles.featureContent}>
            <span className={styles.featureTag}>FEATURED GAME</span>
            <h2>{game.title}</h2>
            <p className={styles.featureLicenses}>
              PlayStation® Licensed<br />
              Rockstar® Licensed
            </p>
            <button className={styles.featureButton} type="button" onClick={() => onSelectGame(game.id)}>
              View game <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </article>}

        <article className={`${styles.card} ${styles.libraryCard}`}>
          <div className={styles.cardHeading}>
            <Image
              className={styles.libraryCardLogo}
              src={platformAssets.libraryIcon}
              alt=""
              width={1536}
              height={1024}
              unoptimized
            />
            <h2>Game library</h2>
          </div>
          <strong className={styles.metric}>
            {platformGames.length} available {platformGames.length === 1 ? "game" : "games"}
          </strong>
          {favoriteCount > 0
            ? <p>{favoriteCount} {favoriteCount === 1 ? "favorite" : "favorites"}</p>
            : <p>More titles can be added when they are ready.</p>}
          <button className={styles.cardLink} type="button" onClick={onOpenLibrary}>
            Open library <ArrowRight size={14} aria-hidden="true" />
          </button>
        </article>

        <article className={`${styles.card} ${styles.controllerCard}`}>
          <div className={styles.cardHeading}>
            <Gamepad2 size={17} aria-hidden="true" />
            <h2>Controller</h2>
          </div>
          <p>
            {supported
              ? (connected ? "Controller connected" : "No controller detected")
              : "Controller detection unavailable"}
          </p>
          <span className={connected ? styles.statusConnected : styles.statusIdle}>
            <span />
            {connected ? "Connected" : "Keyboard navigation available"}
          </span>
        </article>

        <article className={`${styles.card} ${styles.compatibilityCard}`}>
          <div className={styles.cardHeading}>
            <MonitorCheck size={17} aria-hidden="true" />
            <h2>Compatibility</h2>
          </div>
          <p>Device details and recommendations are shown in the game&apos;s own compatibility screen.</p>
        </article>
        {platformGames.filter((entry) => entry.welcomePreview).map((entry) => (
          <article className={`${styles.card} ${styles.featureCard}`} key={entry.id} style={{ gridArea: "auto" }}>
            <div className={styles.featureArtwork}>
              <Image className={styles.featureImage} src={entry.background} alt="" fill sizes="(max-width: 760px) 100vw, 33vw" unoptimized />
              <div className={styles.featureShade} />
            </div>
            {entry.id === "among-us" && (
              <span
                className={`${styles.multiplayerBadge} ${styles.multiplayerCardBadge}`}
                data-multiplayer-indicator
                aria-hidden="true"
              >
                <Image
                  src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/assets/among-us-multiplayer-icon.png`}
                  alt=""
                  fill
                  sizes="48px"
                  unoptimized
                />
              </span>
            )}
            <div className={styles.featureContent}>
              <h2>{entry.title}</h2>
              <button className={styles.featureButton} type="button" onClick={() => onSelectGame(entry.id)}>
                View game <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
