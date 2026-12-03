# Design Recipe — "Isometric Screens Grid" Cover (Dribbble shot)

Reverse-engineered from a "TaskManager" SaaS shot (1079 × 630). A rotated, edge-to-edge
collage of the product's own screens: full pages in **light and dark themes**, cut-out UI
cards, and app views. No headline — the UI is the message.

Use it for **SaaS / product / app** work with many screens: dashboards, landing pages with
lots of sections, design systems, and (variant B) mobile apps.

**Palette rule:** structure is reusable; colours come from the product's own UI.

**Reference implementation (start here, don't rebuild from scratch):** `marketing/kit/` in this
repo (`capture.cjs`, `render.cjs`, `isometric.css`, `isometric.js` + README). Three covers are
built on it:
- `marketing/covers/neom-landing/`: variant A, RTL (+24°), light-only site.
- `negm-7-4/negmcore` → `marketing/covers/negmcore-web/`: variant A on a dark board, EN + AR
  desktop sections side by side plus phones, built from the site's sweep contact sheets
  (`slice.py`), with a wordmark card and a tokens card.
- `negm-7-4/negmcore` → `marketing/covers/negmcore-app/`: variant B, 11 × 6 iPhone 13/14 board.

New cover = copy the closest `cover.html`, swap the brand tokens and the column data.

---

## 1. What makes it work

- **Rotation creates energy.** The whole collage is rotated ≈ −24° (rises to the right), so
  rectangles become dynamic diagonals and every screen bleeds off the canvas — feels infinite.
- **Both themes side by side.** A light page next to its dark twin proves the design system.
- **Mixed scales.** Full pages (context) + cropped cards (detail: chart, calendar, pricing,
  logos strip, newsletter) at 1.3–1.6× zoom. The eye reads hierarchy without any copy.
- **One colour source.** UI chrome stays neutral (white / near-black + one CTA colour); the
  colour punch comes from rich imagery inside the UI (the source uses fluid 3D abstract art).
- **Neutral stage.** Slate background between cards, big radii, soft long shadows.

## 2. Canvas

| Use       | Size        |
|-----------|-------------|
| Source    | 1079 × 630  |
| Dribbble  | 1600 × 1200 |
| Behance / portfolio | 1600 × 1000 |

## 3. Construction

1. Build a large **board** (≈ 2.2 × canvas width) laid out as columns of cards with 32–40 px
   gaps. Columns are offset vertically (masonry) so rows never line up.
2. Rotate the board: `transform: rotate(-24deg)` (flat, crisp text). For depth add
   `perspective(3000px) rotateX(18deg)` before the Z rotation — keep text legible.
3. Centre the most important card (the hero page) slightly left of centre; let the others
   crop at all four edges.
4. Card styling: radius 24–28 px, `box-shadow: 0 30px 60px rgba(0,0,0,.35)`, light cards
   `#f4f4f7`, dark cards `#16171d`, inner screenshots with radius 14 px.

Board content mix (desktop variant A):

| Slot            | Content                                              |
|-----------------|------------------------------------------------------|
| Hero (largest)  | Landing page above the fold, light theme             |
| Twin            | Same page, dark theme (bottom-right)                 |
| Feature cards   | 3–5 cropped sections: chart, schedule, task list, pricing, testimonials |
| Proof strip     | "Trusted by" logo strip                              |
| Footer card     | Newsletter / footer, dark                            |
| Edge fillers    | App screens / kanban columns, partially cropped      |

## 4. Colour (source)

```css
:root {
  --stage:      #21232c;  /* slate between cards */
  --card-light: #f4f4f7;
  --card-dark:  #16171d;
  --cta:        #4a46f5;  /* single UI accent */
  --text-dark:  #0d0e12;
  --text-light: #f4f4f7;
}
```

## 5. Variant B — Mobile app (many phones)

Same rotated board, but every card is a **phone**.

- Device: **iPhone 13 / iPhone 14** (identical 6.1″ body, notch, screen 390 × 844 pt,
  corner radius ≈ 47 pt). *iPhone 14 Pro* would be Dynamic Island, 393 × 852 — only if asked.
- Frame colours rotate through the real finishes for variety: Midnight `#1d1f24`,
  Starlight `#e9e4dc`, Blue `#2b3a55` (13) / `#a3bcd6` (14), Purple `#d6cbe1` (14).
  Or keep all Midnight for a strict dark board.
- Grid: 6–8 columns × 3 rows of phones, column offset ±25 % of phone height (masonry),
  gap 36–48 px, rotate −24°, bleed on all edges. 14–20 phones visible.
- Every phone shows a **different** screen: onboarding, login, home, list, detail,
  checkout/settings, profile, empty state, dark-mode twins. Alternate light/dark columns.
- Centre one hero phone 1.15× larger with a soft glow behind it.
- Optional overlay: app icon + name, small, top-left, on an unrotated layer.

## 6. Implementation

Same HTML + Playwright pipeline (see `negm-7-4/portfolio` → `scripts/render-cover.mjs`):
- Desktop: capture viewport + full-page screenshots in light and dark (toggle theme via
  `page.emulateMedia({ colorScheme })` or the app's own toggle), plus element screenshots
  of specific sections (`locator.screenshot()`) for the cropped cards.
- Mobile web/Flutter web: capture at 390 × 844, DSF 3, per route.
- Native Flutter app: export screens via `flutter screenshot` / integration test
  `takeScreenshot`, or simulator captures — then the same HTML board.

Lessons from the reference builds:
- **Pin the board height** (`--board-h`). Otherwise the tallest column sets it, and lengthening
  one column re-centres the whole board and leaves a bare corner.
- Use `--zoom` to fit the board to the canvas. Re-sizing every card is slower and drifts.
- Every column must cross both canvas edges. After a −24° turn, the right-hand columns'
  bottoms rise into view first.
- Smooth-scroll sites (Lenis) ignore `window.scrollTo`. Seek through the site's own hook.
  Reveal-on-scroll sections are blank in full-page captures, so capture viewports instead.
- RTL products: rotate +24° and keep Arabic copy inside cards `dir="rtl"`.
- A light-only product gets no fake dark twin. Get the contrast from the brand's darkest
  colour (the stage) and a brand-colour card instead. A dark-only product does the reverse: its
  one light section (pricing, a form) is the light card.
- Bilingual products: the EN and AR versions of the same section are the "twins", in place of
  light/dark.
- Capture the version the client calls final. A stale branch on GitHub misses the sections that
  matter, so ask where the latest build lives before capturing.
- Keep the hero and the brand card in the middle with `--shift-x` and the centre column's offset.
  Write column lists by hand where a phase pattern would repeat a section next to itself.

## 7. Checklist

- [ ] Rotation −20…−30°, everything bleeds off the edges.
- [ ] Light + dark versions both present.
- [ ] Mixed scales: full pages + zoomed cards.
- [ ] Neutral chrome, colour only from content imagery + one CTA colour.
- [ ] No two adjacent cards show the same screen.
- [ ] Text inside the hero card still legible at 50 % scale.
