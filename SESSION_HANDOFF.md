# Session Handoff — "From Cursor to Cinema"

- **Run:** `npm run dev` → http://127.0.0.1:5173/ · **Build:** `npm run build`
- **Stack:** Vite + three.js only. Sound is synthesized in code; no image/model/audio assets.

## What it is
A scroll-driven short film (art piece) about code → film, inspired by the *feel* of themonolithproject.net:
one long camera take, wobbly hand-drawn ink outlines, paper grain, scene wipes, act titles that scatter,
and tap-and-hold moments where scroll locks until the viewer holds.

| Act | Scene file | Hold |
| :-- | :-- | :-- |
| I Blank Page | `src/scenes/page.js` — giant cursor on notebook paper, words → code city | Hold to type |
| II Building Worlds | `src/scenes/world.js` — hills, trees, film camera on tripod | Hold to roll (zoom into lens) |
| III Through the Lens | `src/scenes/film.js` — helix film-strip tunnel | — |
| IV The Cut | `src/scenes/cut.js` — timeline landscape, playhead | Hold to cut, Hold to grade |
| V The Premiere | `src/scenes/cinema.js` — cinema, name on screen → end card | — |

- `src/story.js` — timeline: scene lengths, wipes, lock points, subtitles (**edit text here**).
- `src/engine/stage.js` — outline shader (inverse-depth Laplacian + normals, 8fps "boil") and wipes.
- `src/engine/sound.js` — wind, pad per act, hold hum, whoosh.
- `src/main.js` — virtual scroll, locks, hold, UI. Dev only: `window.__film` debug handle.
- `index.html` — gate, UI, end card (**edit email/links**, search `EDIT`). Screen text: `NAME`/`ROLE` in `cinema.js`.

Previous versions in git: `aaf5fda` (old 10-chapter storybook).
