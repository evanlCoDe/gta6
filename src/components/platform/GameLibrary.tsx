import Image from "next/image";
import { ArrowRight, Heart } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { FREE_TRIAL_CHANGED_EVENT, readFreeTrialState } from "@/lib/free-trial";
import { platformGames, type PlatformGame, type PlatformGameId, type PlatformSelection } from "@/lib/platform-games";
import styles from "./PlatformHome.module.css";

function subscribeToTrial(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(FREE_TRIAL_CHANGED_EVENT, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(FREE_TRIAL_CHANGED_EVENT, update);
  };
}

function trialSeconds() {
  try {
    const trial = readFreeTrialState();
    if (!trial) return null;
    const remaining = trial.status === "paused" ? trial.remainingMs : trial.expiresAt - Date.now();
    return Math.max(0, Math.ceil(remaining / 1000));
  } catch {
    return null;
  }
}

export function GameLibrary({
  onSelectGame,
  favorites,
  onFavorite,
  recentGame,
}: {
  onSelectGame: (id: PlatformSelection) => void;
  favorites: readonly PlatformGameId[];
  onFavorite: (id: PlatformGameId) => void;
  recentGame: PlatformGame | undefined;
}) {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("title");
  const remaining = useSyncExternalStore(subscribeToTrial, trialSeconds, () => null);

  const results = platformGames.filter((game) =>
    game.title.toLowerCase().includes(query.trim().toLowerCase()) &&
    (filter !== "available" || game.available) &&
    (filter !== "favorites" || favorites.includes(game.id)) &&
    (filter !== "recent" || recentGame?.id === game.id)
  ).sort((first, second) => sort === "recent"
    ? Number(second.id === recentGame?.id) - Number(first.id === recentGame?.id)
    : first.title.localeCompare(second.title));

  return (
    <section className={styles.libraryView} aria-labelledby="library-title">
      <h1 id="library-title">Game library</h1>
      <div className={styles.libraryControls}>
        <input aria-label="Search library" placeholder="Search library" value={query} onChange={(event) => setQuery(event.target.value)} />
        <select aria-label="Filter library" value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="all">All games</option>
          <option value="recent">Recently played</option>
          <option value="favorites">Favorites</option>
          <option value="available">Available games</option>
        </select>
        <select aria-label="Sort library" value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="title">Title A–Z</option>
          <option value="recent">Most recent</option>
        </select>
      </div>
      {results.map((game) => (
        <article className={styles.libraryGame} key={game.id}>
          {favorites.includes(game.id) && (
            <Heart className={styles.libraryFavorite} size={18} fill="currentColor" aria-hidden="true" />
          )}
          <span className={styles.libraryCover}>
            <Image src={game.cover} alt="" fill sizes="112px" unoptimized />
          </span>
          <div>
            <h2>{game.title}</h2>
            <p>{game.available ? "Available" : "Unavailable"}</p>
            {game.trialDurationMs && remaining !== null && <p>{remaining === 0 ? "Trial ended" : `${Math.ceil(remaining / 60)} min remaining`}</p>}
            <button className={styles.cardLink} type="button" aria-pressed={favorites.includes(game.id)} onClick={() => onFavorite(game.id)}>
              {favorites.includes(game.id) ? "Remove favorite" : "Add favorite"}
            </button>
            <button className={styles.cardLink} type="button" disabled={!game.available} onClick={() => onSelectGame(game.id)}>
              {recentGame?.id === game.id ? "Continue" : "View game"} <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </article>
      ))}
      {!results.length && <p role="status">No games match this view.</p>}
    </section>
  );
}
