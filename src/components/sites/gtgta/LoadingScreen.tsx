const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function LoadingScreen() {
  return (
    <section id="loading" aria-label="Loading screen">
      <video
        id="download-art"
        className="loading-art"
        poster={`${basePath}/assets/downloading-still.webp`}
        crossOrigin="anonymous"
        muted
        playsInline
        preload="auto"
        draggable="false"
        disablePictureInPicture
        aria-hidden="true"
      />
      <img
        className="download-logo"
        src={`${basePath}/assets/download-logo.png`}
        alt="Grand Theft GTA"
        width={1024}
        height={1024}
        draggable="false"
      />
    </section>
  );
}

export function LoadingHud() {
  return (
    <section
      id="loading-hud"
      className="loading-progress"
      aria-label="Loading progress"
    >
      <div className="loading-caption" aria-hidden="true">
        <i className="loading-spinner" />
        <span>
          Loading <span id="loading-percent">(0%)</span>
        </span>
      </div>
      <div className="download-actions">
        <p id="download-detail" />
        <button
          type="button"
          className="download-start"
          data-action="start"
          hidden
        >
          <span className="button-label">Start</span>
          <kbd className="pc-key" data-key-hint="start" aria-hidden="true">
            <span>Enter ↵</span>
          </kbd>
          <i className="key pad-key pad-cross" aria-hidden="true">
            <svg
              className="ps-symbol"
              viewBox="0 0 24 24"
              focusable="false"
            >
              <use href="#ps-cross" />
            </svg>
          </i>
        </button>
      </div>
      <span className="download-mark">
        <i aria-hidden="true" />
        Ready to start
      </span>
      <div
        className="loading-track"
        role="progressbar"
        aria-label="Loading"
        aria-describedby="download-detail"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
      >
        <div />
      </div>
    </section>
  );
}
