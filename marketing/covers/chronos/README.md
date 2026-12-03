# CHRONOS Atelier — cinematic case-study cover

`output/chronos-1600x1000.png` (+ `@2x`) — Behance / portfolio cover for the CHRONOS watch site
(React + R3F scroll story, boutique pages, fictional brand).

- **Recipe:** `docs/design/cinematic-case-study-recipe.md`. Serif headline, case-study paragraph,
  and two real screens in perspective on a glossy floor. No icons and no badges.
- **Brand:** the site's own. Studio black, champagne gold `#c9b07f` used once per line (as in
  "system." and "by hand." on the site), and cream panels. Fonts: Cormorant Garamond for
  display, Manrope for text, IBM Plex Mono for labels, all OFL and bundled in `fonts/`.
- **Atmosphere (watchmaking):** thin diagonal light streaks, a warm rim light, and one of the
  site's own product renders as a dim ghost behind the screens.
- **Screens:** the large browser shows Act 09 ("Engineering, finished by hand"). The front window
  shows the home hero ("Every second has a system.").

## Where the screens came from

The CHRONOS project lives only on the author's machine (`G:\CHRONOS`): it has no git remote and
no deploy. The three images in `source/` were recovered from the screenshots taken during the
build session (Chrome captures from 2026-10-14 and a product render from 2026-10-17), then
cropped into `screens/`. The scrollbar was trimmed off.

| `screens/` | source | size |
|---|---|---|
| `craft-chamfers.jpg` | Act 09, polished chamfers study | 1518 × 720 |
| `home-hero.jpg` | home hero after the intro | 758 × 388 |
| `watch-render.jpg` | product render on studio black | 2000 × 2000 |

`home-hero.jpg` is only 758 px wide, so it is used for the smaller front window. When the
project is reachable (pushed to GitHub, or a Remote Control folder), re-capture at 1440 × 900
with `marketing/kit/capture.cjs`, swap the files, and re-render.

## Render

```bash
node marketing/kit/render.cjs marketing/covers/chronos/cover.html
```
