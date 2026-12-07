# Platform Performance Diagnostic Report

Date: 2026-12-07

## Test Summary

- `npm run check`: passed (lint, type checking, and production build).
- `npm run test:platform`: passed, 6 of 6 Playwright/Chrome tests.
- Local production server: running at `http://127.0.0.1:3000/`.
- Test environment: Playwright with Chrome on the development Mac workstation. This is not an actual low-end Chromebook test.
- The implementation was not published to the live website.

## Root-Cause Findings

The previous platform lifecycle did not explicitly own every resource in a running game iframe. This created risk from duplicate active games, hidden game loops, platform backgrounds remaining mounted, and iframe/audio/WebGL resources not being cleared before unmount.

The implementation now:

- Creates a game iframe only after Play is pressed.
- Keeps only one `GameSession` mounted.
- Stops child message activity, stillwater/Godot embed state, media elements, and pointer lock during exit.
- Removes the frame when the React session unmounts.
- Hides platform backgrounds while a session is active.
- Pauses Mountain Drift physics/rendering when the page is hidden.
- Pauses Minecraft rendering and physics while the page is hidden.
- Adds automatic/performance/balanced/high-quality settings.
- Adds a sustained, controlled game failure dialog with retry and home actions.
- Removes the existing artificial Mountain Drift 20-second launch failure timer.

## GTA 6 Free Trial

- **Exact cause identified:** No separate website freeze was reproduced. The platform previously retained iframe/shared embed lifecycle responsibility without a centralized host cleanup path.
- **Supporting evidence:** Production browser navigation and trial tests passed; Play, pause, expiry, reload, and iframe removal passed.
- **CPU before/after:** Not yet measured with Chrome DevTools under a real profile.
- **Memory before/after:** Not yet measured.
- **FPS before/after:** Not yet measured.
- **Loading time before/after:** Not yet measured.
- **Memory after exit:** Iframe removal and stillwater embed stop paths are now exercised; exact heap and process memory values require DevTools profiling.
- **Leaks found:** Potential embed/audio/pointer-lock state was unowned at the host boundary.
- **Main-thread blocking:** No measured blocking in automated navigation tests.
- **GPU problems:** No reproducible GPU crash identified in Chrome.
- **Changes:** Host stop message, stillwater stop integration, pointer-lock release, media pause, session removal.
- **Remaining limitations:** Godot runtime internals may retain resources until browser/engine-level teardown completes.
- **Actual Chromebook testing:** Not performed.
- **Simulated low-end testing:** CPU slowdown and 4x/6x throttling are not yet recorded.

## Mountain Drift

- **Exact cause identified:** The supplied game could continue its requestAnimationFrame/render loop while the tab or host was hidden; the platform now pauses simulation/render work on `document.hidden`.
- **Supporting evidence:** Supplied loading/game/error/retry tests passed. Repeated exit removes the iframe.
- **CPU before/after:** Not yet measured.
- **Memory before/after:** Not yet measured.
- **FPS before/after:** Not yet measured.
- **Loading time before/after:** Not yet measured.
- **Memory after exit:** Iframe and media cleanup are implemented, but process-level memory was not recorded.
- **Leaks found:** No heap snapshot or repeated launch/exit profiler evidence was collected.
- **Main-thread blocking:** No long task data was collected.
- **GPU problems:** WebGL context-loss handling and the existing context-loss failure message remain present.
- **Changes:** Visibility pause, host failure dialog, explicit retry in Performance Mode, host iframe cleanup.
- **Remaining limitations:** Exact WebGL texture/material teardown depends on the browser and supplied game runtime.
- **Actual Chromebook testing:** Not performed.
- **Simulated low-end testing:** Not yet recorded.

## Metro Rush

- **Exact cause identified:** No freeze or crash was reproduced. Individual runtime profiling is not available from the current loading asset.
- **Supporting evidence:** Tab navigation and game registration tests passed.
- **CPU before/after:** Not yet measured.
- **Memory before/after:** Not yet measured.
- **FPS before/after:** Not yet measured.
- **Loading time before/after:** Not yet measured.
- **Memory after exit:** Iframe removal is implemented, but exact memory was not measured.
- **Leaks found:** Not identified without a heap snapshot.
- **Main-thread blocking:** Not yet measured.
- **GPU problems:** Not identified.
- **Changes:** Generic session lifecycle, error dialog, performance setting, hidden host process pause.
- **Remaining limitations:** The loading page may require game-specific ready/error signaling for better diagnostic reporting.
- **Actual Chromebook testing:** Not performed.
- **Simulated low-end testing:** Not yet recorded.

## Minecraft Browser Edition

- **Exact cause identified:** The game previously had a continuous requestAnimationFrame loop; it now skips physics/render work while the document is hidden.
- **Supporting evidence:** Tab navigation passed. The game loop visibility condition is present in the shipped game page.
- **CPU before/after:** Not yet measured.
- **Memory before/after:** Not yet measured.
- **FPS before/after:** Not yet measured.
- **Loading time before/after:** Not yet measured.
- **Memory after exit:** Iframe removal is implemented, but exact memory was not measured.
- **Leaks found:** No heap snapshot or repeated launch/exit measurement was collected.
- **Main-thread blocking:** Not yet measured.
- **GPU problems:** WebGL context-loss behavior was not yet profiled.
- **Changes:** Hidden-page render/physics pause, generic host lifecycle/error handling.
- **Remaining limitations:** Chunk and texture disposal should be profiler-validated after repeated launch/exit cycles.
- **Actual Chromebook testing:** Not performed.
- **Simulated low-end testing:** Not yet recorded.
