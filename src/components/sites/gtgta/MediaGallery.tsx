import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState, type KeyboardEvent } from "react";
import styles from "./MediaGallery.module.css";

const gtaScreenshots = [
  { file: "01_-_Vice_City_01.avif", description: "A jet flying over the Vice City sign" },
  { file: "02_-_Jason_Duval_01.avif", description: "Jason Duval beside a green motorcycle" },
  { file: "03_-_Lucia_Caminos_01.avif", description: "Lucia Caminos training in a gym" },
  { file: "04_-_Leonida_Keys_01.avif", description: "A seaplane flying over the Leonida Keys" },
  { file: "05_-_Boobie_Ike_02.avif", description: "Boobie Ike outside the Jack of Hearts club" },
  { file: "06_-_Cal_Hampton_03.avif", description: "Cal Hampton floating in a pool" },
  { file: "07_-_Brian_Heder_03.avif", description: "Brian Heder talking to someone in a car" },
  { file: "08_-_Grassrivers_03.avif", description: "An airboat in the Grassrivers wetlands" },
  { file: "09_-_Vice_City_09.avif", description: "A view of Vice City" },
  { file: "10_-_Mount_Kalaga_National_Park_03.avif", description: "Mount Kalaga National Park" },
];

const gtaImagePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/assets/screenshots/";
const pageSize = 4;
const directions: Record<string, "left" | "right" | "up" | "down"> = {
  arrowleft: "left", a: "left", arrowright: "right", d: "right",
  arrowup: "up", w: "up", arrowdown: "down", s: "down",
};

function navigateGrid(event: KeyboardEvent<HTMLDivElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const direction = directions[event.key.toLowerCase()];
  const current = event.target;
  if (!direction || !(current instanceof HTMLButtonElement)) return;

  const horizontal = direction === "left" || direction === "right";
  const axis = horizontal ? "offsetLeft" : "offsetTop";
  const crossAxis = horizontal ? "offsetTop" : "offsetLeft";
  const sign = direction === "left" || direction === "up" ? -1 : 1;
  let next: HTMLButtonElement | undefined;
  let closest = Infinity;

  for (const button of event.currentTarget.querySelectorAll("button")) {
    const distance = sign * (button[axis] - current[axis]);
    if (button[crossAxis] === current[crossAxis] && distance > 0 && distance < closest) {
      next = button;
      closest = distance;
    }
  }

  if (next || direction !== "up") event.preventDefault();
  next?.focus();
}

export function MediaGallery({
  title = "Screenshots",
  images: screenshots = gtaScreenshots,
  path: imagePath = gtaImagePath,
  credit,
}: {
  title?: string;
  images?: readonly { file: string; description: string }[];
  path?: string;
  credit?: string;
} = {}) {
  const previews = screenshots.slice(0, 8);
  const pageCount = Math.ceil(screenshots.length / pageSize);
  const viewer = useRef<HTMLDialogElement>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const index = activeIndex ?? 0;
  const page = Math.floor(index / pageSize);
  const pageStart = page * pageSize;
  const active = screenshots[index];

  function openViewer(selected: number) {
    setActiveIndex(selected);
    viewer.current?.showModal();
  }

  function step(direction: -1 | 1) {
    setActiveIndex((current) => current === null
      ? null
      : (current + direction + screenshots.length) % screenshots.length);
  }

  return (
    <section className={styles.gallery} aria-labelledby="media-screenshots">
      <header className={styles.header} data-console-row>
        <div><h1 id="media-screenshots">{title}</h1>{credit && <p>{credit}</p>}</div>
        <button type="button" className={styles.viewAll} data-console-action onClick={() => openViewer(0)}>
          View All <ArrowRight aria-hidden="true" />
        </button>
      </header>
      <div className={styles.grid} data-console-row onKeyDown={navigateGrid}>
        {previews.map(({ file, description }, position) => (
          <button
            key={file}
            type="button"
            className={styles.preview}
            aria-label={`Open screenshot ${position + 1}: ${description}`}
            data-console-action
            onClick={() => openViewer(position)}
          >
            <Image src={imagePath + file} alt="" width={2048} height={1152} unoptimized />
          </button>
        ))}
      </div>
      <dialog
        ref={viewer}
        className={styles.viewer}
        aria-label="Screenshot viewer"
        onClose={(event) => {
          if (!event.currentTarget.open) setActiveIndex(null);
        }}
        onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          step(event.key === "ArrowLeft" ? -1 : 1);
        }}
      >
        <button type="button" className={styles.close} aria-label="Close screenshot viewer" onClick={() => viewer.current?.close()}>
          <X aria-hidden="true" />
        </button>
        {activeIndex !== null && (
          <div className={styles.viewerBody}>
            <div className={styles.stage}>
              <Image
                className={styles.fullImage}
                src={imagePath + active.file}
                alt={active.description}
                width={2048}
                height={1152}
                loading="eager"
                unoptimized
              />
              <button type="button" className={styles.previous} aria-label="Previous screenshot" onClick={() => step(-1)}>
                <ChevronLeft aria-hidden="true" />
              </button>
              <button type="button" className={styles.next} aria-label="Next screenshot" onClick={() => step(1)}>
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
            <p className="sr-only" role="status">Screenshot {index + 1} of {screenshots.length}: {active.description}</p>
            <div className={styles.thumbnails} role="group" aria-label="Screenshot thumbnails">
              {screenshots.slice(pageStart, pageStart + pageSize).map(({ file, description }, offset) => {
                const position = pageStart + offset;
                return (
                  <button
                    key={file}
                    type="button"
                    className={styles.thumbnail}
                    aria-label={`Show screenshot ${position + 1}: ${description}`}
                    aria-pressed={position === index}
                    onClick={() => setActiveIndex(position)}
                  >
                    <Image src={imagePath + file} alt="" width={2048} height={1152} unoptimized />
                  </button>
                );
              })}
            </div>
            <div className={styles.pages} role="group" aria-label="Thumbnail pages">
              {Array.from({ length: pageCount }, (_, pageIndex) => (
                <button
                  key={pageIndex}
                  type="button"
                  aria-label={`Show screenshots ${pageIndex * pageSize + 1} through ${Math.min((pageIndex + 1) * pageSize, screenshots.length)}`}
                  aria-pressed={pageIndex === page}
                  onClick={() => setActiveIndex(pageIndex * pageSize)}
                />
              ))}
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
