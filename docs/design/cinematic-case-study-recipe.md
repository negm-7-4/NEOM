# Design Recipe — "Cinematic Case-Study" Cover

Reverse-engineered from a "The Royal Films" website case-study cover (944 × 578, ≈ 1.63 : 1).
Use it for **brand / luxury / storytelling** projects: a cover that presents *one website* as a
premium piece of work, not a list of features. Best fit: luxury products (watches, perfume,
jewellery), photography, hospitality, real estate.

**Palette rule:** same as every recipe here — keep the structure, take colours and fonts from the
project's own brand. Black + gold below is the source's (luxury photography) palette.

---

## 1. What makes it work

- **Case-study voice, not sales voice.** Headline names the *experience*, paragraph says what was
  designed and why ("We designed a photography-led homepage to showcase wedding stories, explain
  services and guide enquiries."). Reads like a Behance project, not a gig ad.
- **Few elements, big devices.** No feature icons, no tech logos, no badges. Logo + headline +
  paragraph + 2 screens + credit line. Premium = restraint.
- **Atmosphere comes from the client's industry.** Wedding films → warm golden bokeh lights.
  Watches → dark metal, macro light streaks, polished reflections. Never generic gradients.
- **Real perspective.** Screens are tilted in 3D, standing on a glossy reflective floor.

## 2. Canvas

| Use                         | Size          |
|-----------------------------|---------------|
| Source                      | 944 × 578     |
| Behance / LinkedIn / portfolio project | 1600 × 1000 (keeps ≈ 1.6 : 1) |
| Dribbble                    | 1600 × 1200 (move text up, devices larger) |
| Gig cover                   | 1080 × 708    |

## 3. Layout (at 1600 × 1000)

```
┌──────────────────────────────────────────────────────────────┐
│ [logo mark]                 ┌──────────────────────────────┐ │
│ BRAND WORDMARK (tracked)    │ ● ● ●   browser chrome        │ │
│                             │                              │ │
│ Serif                       │   HOMEPAGE (hero + 2nd       │ │
│ Headline                    │   section, long screenshot   │ │
│ 3 lines                     │   cropped)                   │ │
│                             │                              │ │
│ 3–4 line paragraph     ┌────┴──────┐                       │ │
│                        │  tablet / │ rotateY(+14°)         │ │
│                        │  2nd page │ overlaps browser      │ │
│ credit line (tiny)     └───────────┘ bottom-left           │ │
│ ═════════════════ glossy floor + reflections ═════════════ │ │
└──────────────────────────────────────────────────────────────┘
```

- **Text column ≈ 33 %** (x 64 → 520). Top: logo mark (40 px) + wordmark UPPERCASE 13 px,
  tracking 0.25em. Headline at y ≈ 140: serif 92–104 px, line-height 1.02, 3 lines.
  Paragraph y ≈ 470: 22 px, line-height 1.45, max-width 420 px, muted. Credit bottom-left 12 px.
- **Browser (hero device) ≈ 60 % width**, x 560 → 1540, y 40 → 800. macOS traffic lights,
  dark chrome bar 36 px. Transform: `perspective(2400px) rotateY(-9deg) rotateX(2deg)`.
  Shows the homepage: hero + the start of the next section (screenshot taller than the frame,
  cropped at the bottom) → implies scroll/depth.
- **Secondary device** (tablet or second browser), ≈ 32 % width, front-left, overlapping the
  browser's bottom-left and the bottom of the text column. Transform:
  `perspective(1800px) rotateY(16deg) rotateX(6deg) rotateZ(-2deg)`. Shows a *different*
  page/section (services, gallery, product grid).
- Both devices cast soft shadows on, and reflect into, the floor (reflection 18–25 %).

## 4. Colour (source palette, luxury black + gold)

```css
:root {
  --bg-0:        #0b0907;  /* warm black */
  --bg-1:        #1a140e;  /* brown-black behind lights */
  --gold:        #c9a45c;  /* accent words, frame lines */
  --gold-light:  #e9d3a0;
  --cream:       #fef9e6;  /* headline */
  --text-muted:  #b3b2b0;  /* paragraph */
  --chrome:      #242220;  /* browser bar */
  --floor:       #2a1f12;  /* lit floor under devices */
  --headline:    linear-gradient(180deg, #fef9e6 0%, #ecd9a8 100%);
}
```

Rules: 80 % warm black, 15 % golden light (bokeh, rim light, floor), 5 % gold accents.
Headline is cream with a slight vertical cream→gold gradient, never flat yellow.

## 5. Typography

- Headline: high-contrast serif — Playfair Display 700 / DM Serif Display / Cormorant 700.
  Sentence case ("A Cinematic Website Experience"), not caps.
- Wordmark + labels: geometric sans, UPPERCASE, wide tracking.
- Paragraph: clean sans (Inter / Nunito Sans) 400.
- Arabic: headline Amiri Bold / Reem Kufi; body IBM Plex Sans Arabic.

## 6. Effects stack (bottom → top)

1. Warm black base + radial vignette (edges darker).
2. Atmosphere from the industry: bokeh circles (blurred, 6–40 px radius, gold, 15–60 %
   opacity, more on the left/top), or for watches: thin diagonal light streaks + metallic haze.
3. Rim light: a soft warm glow behind the browser's top edge.
4. Glossy floor: horizontal gradient band at y ≈ 82 % + device reflections.
5. Devices (browser behind, tablet in front).
6. Text column.
7. Grain 3–4 % (cinematic film feel).

## 7. Content formula

- Wordmark: the client/product name.
- Headline: `A [Adjective] [Thing] Experience` / `[Product] — [Promise]`.
- Paragraph: *We designed* + what + for whom + the goal (3–4 lines).
- Credit: `Designed & developed by …` (tiny, bottom-left).

## 8. Implementation (HTML + Playwright, same pipeline as the portfolio cover)

Reuse `negm-7-4/portfolio` → `scripts/render-cover.mjs` pattern: capture real screenshots
(desktop 1440 wide, full-page or 2 viewports tall for the browser; tablet 834 for the second
device), place them in CSS frames with the transforms above, render @2x.

**Reference implementation:** `marketing/covers/chronos/cover.html` in this repo (watch site:
studio black + champagne gold, Cormorant Garamond). It renders with `marketing/kit/render.cjs`.
Notes from that build:
- Wide screenshots (about 2:1) make short browsers. Push the browser lower so it stands on the
  floor, and let the atmosphere fill the space above it.
- The client's own product render, blended with `mix-blend-mode: screen` and a radial mask,
  makes a convincing industry atmosphere with no stock imagery.
- `-webkit-box-reflect` gives floor reflections that follow each device's 3D transform.
- Keep light streaks out of the text column. They cut through the headline.
- Do not repeat the site's own hero headline in the cover headline when the hero screen is
  on the cover too.

## 9. Checklist

- [ ] One headline, one paragraph, no icon rows.
- [ ] Atmosphere matches the client's industry.
- [ ] Two devices show two *different* pages.
- [ ] Devices in real perspective with floor reflections.
- [ ] Headline readable at 25 % scale.
