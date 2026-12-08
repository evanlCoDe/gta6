import { Check, MoreHorizontal } from "lucide-react";
import { GamePlayButton } from "./GamePlayButton";
import styles from "./ConsoleHome.module.css";

export function GameInfoPanel({
  title,
  status,
  edition,
  description,
  logo,
  onPlay,
  onOptions,
}: {
  title: string;
  status: string;
  edition?: string;
  description: string;
  logo?: string;
  onPlay: () => void;
  onOptions: () => void;
}) {
  return (
    <div className={styles.details}>
      <div
        className={styles.logo}
        style={logo ? { backgroundImage: `url("${logo}")` } : undefined}
        aria-hidden="true"
      />
      <p className={styles.status}><Check aria-hidden="true" size={15} /> {status}</p>
      <h1 className="sr-only">{title}</h1>
      <p className={styles.description}>
        {edition && <>{edition}<br /></>}
        {description}
      </p>
      <div className={styles.actions}>
        <GamePlayButton onClick={onPlay} />
        <button type="button" className={styles.iconButton} data-console-action aria-label="More options" onClick={onOptions}>
          <MoreHorizontal aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
