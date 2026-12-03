export function TouchPad() {
  return (
    <div
      id="touch-pad"
      role="group"
      aria-label="On-screen Xbox controls"
      hidden
    >
      <button
        className="trigger bumper lb"
        type="button"
        aria-label="Left bumper"
      >
        <span>LB</span>
      </button>
      <button
        className="trigger bumper rb"
        type="button"
        aria-label="Right bumper"
      >
        <span>RB</span>
      </button>
      <button className="trigger lt" type="button" aria-label="Left trigger">
        <span>LT</span>
      </button>
      <button className="trigger rt" type="button" aria-label="Right trigger">
        <span>RT</span>
      </button>
      <div className="stick-group left-side">
        <button
          className="stick left-stick"
          type="button"
          aria-label="Left stick"
        >
          <span className="stick-cap">LS</span>
        </button>
        <div
          className="face-buttons d-pad"
          role="group"
          aria-label="Directional pad"
        >
          <button
            className="face dpad-up"
            type="button"
            aria-label="D-pad up"
          >
            <span aria-hidden="true" />
          </button>
          <button
            className="face dpad-left"
            type="button"
            aria-label="D-pad left"
          >
            <span aria-hidden="true" />
          </button>
          <button
            className="face dpad-right"
            type="button"
            aria-label="D-pad right"
          >
            <span aria-hidden="true" />
          </button>
          <button
            className="face dpad-down"
            type="button"
            aria-label="D-pad down"
          >
            <span aria-hidden="true" />
          </button>
        </div>
        <button
          className="system-button select-button"
          type="button"
          aria-label="Select (Xbox View)"
        >
          <span>
            <svg viewBox="0 0 18 16" aria-hidden="true">
              <path d="M5.5 4.5h10v8h-10zM3 10.5H2v-9h11v1" />
            </svg>
          </span>
        </button>
      </div>
      <div className="stick-group right-side">
        <button
          className="stick right-stick"
          type="button"
          aria-label="Right stick"
        >
          <span className="stick-cap">RS</span>
        </button>
        <div
          className="face-buttons"
          role="group"
          aria-label="Face buttons"
        >
          <button className="face y" type="button" aria-label="Y button">
            <span>Y</span>
          </button>
          <button className="face x" type="button" aria-label="X button">
            <span>X</span>
          </button>
          <button className="face b" type="button" aria-label="B button">
            <span>B</span>
          </button>
          <button className="face a" type="button" aria-label="A button">
            <span>A</span>
          </button>
        </div>
        <button
          className="system-button start-button"
          type="button"
          aria-label="Start (Xbox Menu)"
        >
          <span>
            <svg viewBox="0 0 18 16" aria-hidden="true">
              <path d="M2.5 3.5h13m-13 4.5h13m-13 4.5h13" />
            </svg>
          </span>
        </button>
      </div>
    </div>
  );
}
