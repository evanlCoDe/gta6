const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function Cover() {
  return (
    <section
      id="cover"
      aria-label="Grand Theft GTA launch screen"
      hidden
    >
      <img
        draggable="false"
        className="key-art"
        src={`${basePath}/assets/cover.webp`}
        srcSet={`${basePath}/assets/cover.webp 1920w, ${basePath}/assets/cover-2160.webp 3840w`}
        sizes="min(max(100vw, 177.77778dvh), 222.22222dvh, 118.51852vw)"
        alt=""
      />
      <video
        id="title-motion"
        crossOrigin="anonymous"
        playsInline
        muted
        preload="none"
        disablePictureInPicture
        disableRemotePlayback
        aria-hidden="true"
        hidden
      />
      <div className="launch-strip" hidden>
        <span>Reverse-engineered browser port</span>
        <div className="launch-play">
          <button
            type="button"
            data-action="start"
            aria-describedby="affiliation-note"
          >
            <span className="button-label">PLAY GTGTA</span>
            <kbd
              className="pc-key"
              data-key-hint="start"
              aria-hidden="true"
            >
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
          <small id="affiliation-note">
            Unaffiliated with Rockstar Games
          </small>
        </div>
      </div>
    </section>
  );
}
