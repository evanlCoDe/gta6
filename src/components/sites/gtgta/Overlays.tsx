export function FullscreenTools() {
  return (
    <div id="fullscreen-tools" hidden>
      <button
        type="button"
        id="fullscreen-toggle"
        aria-label="Enter fullscreen"
        title="Enter fullscreen"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path
            className="expand"
            d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"
          />
          <path
            className="collapse"
            d="M9 3v6H3m12-6v6h6m0 6h-6v6m-6 0v-6H3"
          />
        </svg>
      </button>
      <p id="fullscreen-help" role="status" hidden>
        For fullscreen on mobile, add Grand Theft GTA to your Home Screen,
        then open it from there.
      </p>
    </div>
  );
}

export function BindingDialog() {
  return (
    <dialog
      id="binding-dialog"
      aria-labelledby="binding-title"
      aria-describedby="binding-instructions"
    >
      <h2 id="binding-title" />
      <p id="binding-instructions" role="status" tabIndex={-1} />
      <div>
        <button type="button" data-key-default>
          Restore default
        </button>
        <button type="button" data-key-cancel>
          Cancel
        </button>
      </div>
    </dialog>
  );
}

export function RotateScreen() {
  return (
    <dialog id="rotate-screen" aria-labelledby="rotate-title">
      <div className="rotate-message">
        <svg
          className="rotate-icon"
          viewBox="0 0 112 96"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="rotate-glass" x2=".78" y2="1">
              <stop stopColor="#f4acce" />
              <stop offset="1" stopColor="#a370be" />
            </linearGradient>
            <path
              id="turn-arrow"
              d="M53 9c22-2 41 13 44 33l7-2-7 17-14-12 8-2C88 27 73 15 54 15z"
            />
          </defs>
          <use
            href="#turn-arrow"
            fill="#f3a2bd"
            stroke="#25172e"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <use href="#turn-arrow" fill="#f3a2bd" />
          <g transform="rotate(31 49 50)" strokeLinejoin="round">
            <rect
              x="29"
              y="14"
              width="39"
              height="71"
              rx="7"
              fill="#231a2b"
              stroke="#25172e"
              strokeWidth="7"
            />
            <rect
              x="29"
              y="14"
              width="39"
              height="71"
              rx="7"
              stroke="#fff7f5"
              strokeWidth="3.5"
            />
            <rect
              x="34"
              y="22"
              width="29"
              height="53"
              rx="2.5"
              fill="url(#rotate-glass)"
            />
            <path
              d="m48 35 3.4 9 9.6.4-7.5 6 2.4 9.3-7.9-5.5-8 5.5 2.5-9.3-7.5-6 9.6-.4z"
              fill="#fff6ee"
              stroke="#33223d"
              strokeWidth="2"
            />
            <path
              d="M44 79.5h9"
              stroke="#fff7f5"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        </svg>
        <h1 id="rotate-title">Rotate to landscape</h1>
      </div>
    </dialog>
  );
}

export function FontError() {
  return (
    <p id="font-error" role="alert" hidden>
      The interface fonts couldn&apos;t load. <a href="">Retry</a>
    </p>
  );
}
