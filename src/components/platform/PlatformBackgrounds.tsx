import Image from "next/image";
import { useState } from "react";
import { platformGames, welcomeBackground, type PlatformSelection } from "@/lib/platform-games";
import styles from "./PlatformHome.module.css";

export function PlatformBackgrounds({ selection, active = true }: { selection: PlatformSelection; active?: boolean }) {
  const activeBackground = platformGames.find((game) => game.id === selection)?.background ??
    welcomeBackground;
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set());
  const backgrounds = Array.from(new Set([welcomeBackground, ...platformGames.map((game) => game.background)]));

  return (
    <div className={styles.backdrop} data-paused={active ? undefined : ""} aria-hidden="true">
      {backgrounds.map((background) => (
        <div
          className={styles.backgroundLayer}
          data-active={(background === welcomeBackground || (activeBackground === background && loaded.has(background))) || undefined}
          key={background}
        >
          <Image
            src={background}
            alt=""
            fill
            sizes="100vw"
            loading="eager"
            onLoad={(event) => {
              const image = event.currentTarget;
              void image.decode().catch(() => {}).then(() => {
                setLoaded((previous) => new Set(previous).add(background));
              });
            }}
            unoptimized
          />
        </div>
      ))}
      <div className={styles.ambient} />
      <div className={styles.stars} />
    </div>
  );
}
