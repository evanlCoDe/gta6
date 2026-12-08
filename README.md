# GTA 6 Free Trial

A browser gaming website that plays the existing launch cinematics and
opens **GTA 6 Free Trial**, the original Godot sandbox, in the same page.

Grand Theft Auto names, logos, artwork, and footage belong to Rockstar Games,
Take-Two Interactive, or their licensors. This experience is unaffiliated.

## GitHub Pages

The project publishes at [evanlcode.github.io/ps5](https://evanlcode.github.io/ps5/). A push to `main` builds and deploys the static site.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Open `/play/?preview=tablet` to see the iPad buttons in a desktop browser,
or `/play/?preview=phone` to see the phone notice.

Production server:

```bash
npm run build
npm start          # http://localhost:3000
```

To preview the GitHub Pages build under its production subpath, run
`GITHUB_PAGES=true NEXT_PUBLIC_BASE_PATH=/ps5 npm run build -- --webpack`
and serve `out/` mounted at `/ps5/`. The Pages workflow gets the current
subpath from GitHub, so deployment asset paths follow the repository name.
GitHub Pages does not rebuild when a repository is renamed; run the
`Publish GitHub Pages` workflow with **Run workflow** after a future rename.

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
5. **Resumed loading** — the same loading screen waits for the game, which starts initializing when you press Start. Select Continue when GTA 6 Free Trial is ready.
6. **GTA 6 Free Trial** — the already initialized game fills the page. Use its own Play Sandbox or Continue saved game control to enter the world. The pointer locks on a gameplay click where supported. Use the game's fullscreen control. The trial timer continues to count down and closes the game when time runs out.

Phones can browse the console home. Selecting Play on a phone shows a message
directing visitors to Windows, Mac, iPad, or Linux.
iPad users can play in landscape using tap buttons, with the opening video
shown without the on-screen controller.

The browser trial starts on the first Play selection and lasts five
hours. Its remaining time persists across refreshes and counts down in the game,
including in background tabs. It pauses and hides on the console home screen,
then resumes when the game is opened again.

## Synchronize a Godot update

Export GTA 6 Free Trial to its usual `build/web/` folder, then run
`npm run sync-game` in this repository. For a different export path, run
`npm run sync-game -- "/path/to/build/web"`. The command copies the entire
export into `public/game/` and generates the embedded shell beside the
standalone `index.html`. If a later export changes the shell's integration hooks,
the command reports the changed hook and keeps the previous copy.

Git tracks the large game package and its compressed copy with Git LFS. Install
Git LFS before checking out or publishing an updated game build. The Pages
workflow fetches the LFS objects before building the static artifact. The
single-threaded export runs on localhost and on HTTPS with no cross-origin
isolation headers. Serve `.wasm` as `application/wasm`.

## Accounts and cloud saves

The account system uses Firebase Authentication and
Cloud Firestore when configured. Without Firebase configuration, it runs in
clearly marked local test mode: demo accounts and saves stay in the current
browser, and email recovery is unavailable. The demo mode must not be used with
real passwords. Demo passwords are stored as salted PBKDF2 hashes, not plaintext.

To enable Firebase locally:

1. Create a Firebase project and register a Web app.
2. Enable **Email/Password** under Authentication → Sign-in methods, and add
   the local and deployed site domains to Firebase Authentication's authorized
   domains.
3. Create a Firestore database and deploy [`firestore.rules`](firestore.rules).
   The rules restrict each account to its own `users/{uid}` document.
4. Copy [`.env.local.example`](.env.local.example) to `.env.local` and fill in
   the Firebase Web app's API key, auth domain, project ID, and app ID.
5. Restart the dev server. The account dialog should no longer show the local
   test mode warning.

The Firebase Web configuration is public client configuration; Firestore
security rules and Firebase Authentication must be enabled as described above.
Do not put service-account credentials in `NEXT_PUBLIC_*` variables. Real
password-reset email requires a configured Firebase project and cannot be
exercised in local test mode. Account saves synchronize progress,
settings, achievements, playtime, and remaining trial time only between
instances of this browser project; they do not transfer to the official GTA VI
game. For a deployed static build, provide the same `NEXT_PUBLIC_FIREBASE_*`
values to the build environment (for example, GitHub Actions repository
variables); these values are compiled into the client bundle.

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

The edited intro and opening videos are included in
`public/assets/` in two resolutions. The loading and cover screens use the
included artwork when their optional animations are unavailable.

See [`docs/research/gtgta/README.md`](docs/research/gtgta/README.md) for the
page brief, state map, and comparison notes.
