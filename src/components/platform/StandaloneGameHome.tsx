"use client";

import { useRef } from "react";
import { X } from "lucide-react";
import type { PlatformGame } from "@/lib/platform-games";
import { GameInfoPanel } from "@/components/sites/gtgta/GameInfoPanel";
import styles from "@/components/sites/gtgta/ConsoleHome.module.css";

export function StandaloneGameHome({ game, onLaunch, onMedia }: {
  game: PlatformGame;
  onLaunch: () => void;
  onMedia: () => void;
}) {
  const options = useRef<HTMLDialogElement>(null);

  return (
    <section className={`${styles.console} ${styles.embeddedConsole}`} aria-label={game.title} data-game={game.id}>
      <div className={`${styles.stage} ${styles.singlePanelStage}`}>
        <GameInfoPanel
          title={game.title}
          status="Pre-Intalled (Ready to Play)"
          description={game.edition ? `${game.edition}. ${game.description}` : game.description}
          logo={game.cover}
          onPlay={onLaunch}
          onOptions={() => options.current?.showModal()}
        />
      </div>
      <dialog ref={options} className={styles.dialog} aria-labelledby="standalone-game-options">
        <button type="button" className={`${styles.iconButton} ${styles.close}`} aria-label="Close options" onClick={() => options.current?.close()}>
          <X aria-hidden="true" />
        </button>
        <h2 id="standalone-game-options">Game options</h2>
        <div className={styles.panelStack}>
          {game.edition && <p>{game.genre} · Web Browser · Free</p>}
          <p>{game.input}</p>
          {game.media && (
            <button type="button" className={styles.secondary} onClick={() => {
              options.current?.close();
              onMedia();
            }}>View media</button>
          )}
        </div>
      </dialog>
    </section>
  );
}
