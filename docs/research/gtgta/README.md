# Grand Theft GTA — research brief

Source: <https://grandtheftgta.com/>  
Clone command: `/clone-website https://grandtheftgta.com/`  
Workflow: `.agents/skills/clone-website/SKILL.md`

## 1. Source map

| Source URL | Kind | Local destination |
| --- | --- | --- |
| `/` | HTML document | `src/app/page.tsx` |
| `/launch.css` | stylesheet | `src/app/site.css` |
| `/touch-controls.css` | stylesheet | `src/app/site.css` |
| `/scenery.css` | stylesheet | `src/app/site.css` |
| `/settings.css` | stylesheet | `src/app/site.css` |
| `/settings-previews.css` | stylesheet | `src/app/site.css` |
| `/controller.css` | stylesheet | `src/app/site.css` |
| `/launch.js` | behavior | `public/launch.js` |
| `/settings.js` | behavior | `public/settings.js` |
| `/settings-data.js` | behavior | `public/settings-data.js` |
| `/settings-previews.js` | behavior | `public/settings-previews.js` |
| `/controller.js` | behavior | `public/controller.js` |
| `/controller-input.js` | behavior | `public/controller-input.js` |
| `/keyboard-bindings.js` | behavior | `public/keyboard-bindings.js` |
| `/menu-audio.js` | behavior | `public/menu-audio.js` |
| `/scenery.js` | behavior | `public/scenery.js` |
| `/scroll-fade.js` | behavior | `public/scroll-fade.js` |
| `/touch-controls.js` | behavior | `public/touch-controls.js` |
| `/visit-counter.js` | behavior | `public/visit-counter.js` |
| `/media-worker.js` | service worker | `public/media-worker.js` |
| `/assets/*` | media | `public/assets/*` |
| `/api/visitors` | counter POST | `src/app/api/visitors/route.ts` |
| `/api/visitors/live` | counter SSE | `src/app/api/visitors/live/route.ts` |

The source keeps a single root route. Query/fragment variations are not separate
routes; the experience is a client-side state machine.

## 2. State machine

`launch.js` is the controller. Observed states and transitions:

```
boot
 └─ loading  (simulated 0–100% download; Start enabled at 36%)
     └─ cover  (title motion video; PLAY GTGTA)
         └─ studio  (15.17s sting)
             └─ setup
                 ├─ navigation
                 ├─ type
                 ├─ subtitles
                 ├─ brightness
                 ├─ finish ──► advanced settings overlay (F)
                 ├─ legal  (copyright → 5s warning → next)
                 └─ terms  (privacy + terms checkboxes → confirm)
                     └─ prologue  (opening.mp4, 250s; at 37s becomes "presents")
                         └─ end  (wasted.mp4)
```

- `setup` pages render into `#menu` via `innerHTML` and use CSS-painted scenery
  themes: `violet`, `pool`, `boulevard`, `waterway`.
- The legal warning uses a five-second timer; both policy checkboxes are
  required before Confirm.
- `showScene('presents')` and `showScene('end')` reveal `#cinema-footer` and
  call `visitCounter.show()`.

## 3. Measurements and styles

Observed at 1920×1080 (desktop), 844×390 (landscape phone), and 390×844
(portrait phone):

- Stage: fixed 1920×1080 design canvas scaled with `--scale`; `#frame` fits the
  viewport with a 20:9 cap.
- Fonts: Barlow Condensed 500 for display, Kumbh Sans variable for UI.
  `size-adjust: 115.7%` on Barlow is preserved from the source.
- Key colors: `#0a090c` page, `#15101c` theme, `#f8f5f8` text, violet
  `#3f274b`-family setup background.
- The site has no Tailwind; its own reset and `[hidden]` rules are used.
- Setup scenery is drawn entirely with CSS (palm fronds, pool float, swan,
  alligator, boulevard façade).

## 4. Asset map

| Asset | Use | Local |
| --- | --- | --- |
| `cover.webp` / `cover-2160.webp` | cover key art | `public/assets/` |
| `download-logo.png` | loading logo | `public/assets/` |
| `downloading-still.webp` | loading poster | `public/assets/` |
| `downloading*.mp4` | loading artwork video | `public/assets/` |
| `studio*.mp4` | studio sting | `public/assets/` |
| `opening*.mp4?cut=37-source` | opening cinematic | `public/assets/opening*.mp4` |
| `title*.mp4` | cover title motion | `public/assets/` |
| `wasted*.mp4?cut=hold-title` | ending | `public/assets/wasted*.mp4` |
| `barlow-condensed-500.woff2` | display font | `public/assets/` |
| `kumbh-sans.woff2` | UI font | `public/assets/` |
| `calibration.svg` | brightness symbol | `public/assets/` |
| `ui/{confirm,up,down,option,adjust,tab,back}.wav` | menu cues | `public/assets/ui/` |
| app icons, favicon, OG graph | PWA/social | `public/assets/`, `src/app/favicon.ico` |

Renditions downloaded: 1280 (`-720`) and 1920. The player's `lowerRendition()`
falls back when 2560/3840 files are absent.

## 5. Comparison references

- `docs/design-references/gtgta-loading-screen-compare.jpg`
- `docs/design-references/gtgta-cover-screen-compare.jpg`
- `docs/design-references/gtgta-setup-navigation-compare.jpg`
- `docs/design-references/gtgta-setup-finish-compare.jpg`
- `docs/design-references/gtgta-settings.jpg`
- `docs/design-references/gtgta-legal.jpg`
- `docs/design-references/gtgta-terms.jpg`
- `docs/design-references/gtgta-prologue.jpg`
- `docs/design-references/gtgta-ending.jpg`
- `docs/design-references/gtgta-mobile-portrait.jpg`
- `docs/design-references/gtgta-mobile-landscape-cover.jpg`
- `docs/design-references/gtgta-controller-scheme.jpg`
- `docs/design-references/gtgta-key-binding.jpg`

## 6. Checks actually run

- `npm run typecheck` — pass.
- `npm run lint` — pass (0 errors; source scripts excluded from lint).
- `npm run build` — pass (`/` static, API routes dynamic).
- `next start -p 3001` — pass.
- Playwright desktop full flow at 1920×1080.
- Playwright portrait 390×844: `#rotate-screen` opens, game hidden.
- Playwright landscape 844×390: cover, touch controls, fullscreen.
- `HEAD /assets/title.mp4` → `Accept-Ranges: bytes`; range GET → `206`.
- Service worker `navigator.serviceWorker.controller` is present.
- Visitor SSE: `data: {"count":1,"online":1}` in the ending footer.

## 7. Remaining differences

1. 2560/3840 video renditions are not bundled (612 MB clone instead of ~1.5 GB).
   The source's own fallback selects 1920 on larger displays.
2. Visitor totals are local and in-memory; they start at 0 and reset on server
   restart. The production site's historical total is not copied.
3. Presence uses SSE rather than the source's optional WebSocket feed. The
   footer still displays the online count from the stream.
4. The source's production service worker caches media across visits; the clone
   uses the same worker and Next's Range support, verified in production.
