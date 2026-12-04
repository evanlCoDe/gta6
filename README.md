# GTA 6 Rickroll

A pixel-faithful Next.js clone of <https://grandtheftgta.com/>, the cinematic
"reverse-engineered browser port" launch experience for **Grand Theft GTA**.

The original is a static HTML/CSS/JavaScript app. This project preserves its
markup, stylesheets, artwork, fonts, video renditions, audio cues, and browser
behavior, while wrapping the document shell in Next.js App Router components.

> This is an unaffiliated fan-port recreation. Grand Theft Auto names, logos,
> artwork, and footage belong to Rockstar Games, Take-Two Interactive, or their
> licensors. Do not use it for impersonation or commercial redistribution.

## GitHub Pages

The project publishes at [evanlcode.github.io/gta6](https://evanlcode.github.io/gta6/). A push to `main` builds and deploys the static site.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Open `/play/?preview=tablet` to see the iPad buttons in a desktop browser,
or `/play/?preview=phone` to see the phone notice.

Production:

```bash
npm run build
npm start          # http://localhost:3000
```

Canonical and Open Graph URLs use your own origin. It defaults to
`http://localhost:3000`; set `NEXT_PUBLIC_SITE_URL` before building when
deploying:

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.example npm run build
```

Checks:

```bash
npm run check      # lint + typecheck + production build
```

> `next.config.ts` keeps `output: "standalone"` for the bundled Dockerfile.
> `next start` prints a harmless warning about that mode; the server still runs.

## The experience

The console home lists GTA VI as the installed title. Select Play to start the
browser experience:

1. **Loading and cover** — select Start when it appears to open the cover. At 100%, the loading screen waits for Start.
2. **Studio intro** — Play GTGTA plays the GTA load-in video.
3. **Setup and legal notices** — configure navigation, text, subtitles, brightness, and advanced settings.
4. **Opening cinematic** — after one minute of playback, hold Enter for three seconds to skip.
5. **Resumed loading** — progress picks up where it left off and finishes faster. Select Continue when loading completes.
6. **Rickroll** — the video plays after Continue.

Phones can browse the console home. Selecting Play on a phone shows a message
directing visitors to Windows, Mac, iPad, or Linux.
iPad users can play in landscape using tap buttons, with the opening video
shown without the on-screen controller.

The fan-made simulation trial starts on the first Play selection and lasts five
hours. Its remaining time persists across refreshes and counts down in the game,
including in background tabs. It pauses and hides on the console home screen,
then resumes when the game is opened again.

## Project map

| Source | Clone |
| --- | --- |
| Console home | `src/app/page.tsx` + `src/components/sites/gtgta/ConsoleHome.tsx` |
| Original launch document | `src/app/play/page.tsx` + `src/components/sites/gtgta/LaunchExperience.tsx` |
| `launch.css`, `scenery.css`, `settings.css`, `settings-previews.css`, `controller.css` | `src/app/site.css` (concatenated in source order) |
| `launch.js`, `settings.js`, `settings-data.js`, `settings-previews.js`, `controller.js`, `controller-input.js`, `keyboard-bindings.js`, `menu-audio.js`, `scenery.js`, `scroll-fade.js` | `public/*.js`, loaded in order by `GameRuntime.tsx` after hydration |
| `assets/*` | `public/assets/*` |
| `media-worker.js` | `public/media-worker.js` |

### Components

- `BrandDefs.tsx` — PlayStation symbol `<symbol>` definitions.
- `LoadingScreen.tsx` — `#loading` artwork and `#loading-hud` progress.
- `Cover.tsx` — key art, title video, and play prompt.
- `Overlays.tsx` — fullscreen tools, key-binding dialog, rotate dialog, font error.
- `LaunchExperience.tsx` — composes the document body.
- `GameRuntime.tsx` — mounts the source runtime after React hydration.

### Why the original scripts?

The source is a game-like cinematic state machine rather than a content site.
Its classic scripts share one global lexical scope and drive the DOM by ID.
The React layer reproduces that DOM exactly and loads the scripts in their
original order once hydration is complete. This keeps every observed behavior
(focus management, ARIA announcements, video rendition fallback, gamepad input,
service-worker media caching) identical to the source while leaving the page
shell editable in React.

## Assets

The edited intro, opening, and Rickroll videos are included in
`public/assets/` in two resolutions. The loading and cover screens use the
included artwork when their optional animations are unavailable.

See [`docs/research/gtgta/README.md`](docs/research/gtgta/README.md) for the
page brief, state map, and comparison notes.
