import { Play } from "lucide-react";
import styles from "./ConsoleHome.module.css";

export function GamePlayButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={styles.primary} data-console-action onClick={onClick}>
      <Play size={17} aria-hidden="true" /> Play
    </button>
  );
}
