# Design Recipe — "Dark Neon Gradient Tech" Service Cover

Reverse-engineered from a Nafezly gig cover ("Professional Portfolio Website", 1080×708).
Use this recipe whenever asked for a gig/service cover, portfolio banner, product hero,
or social banner "in the same style". Colors below were pixel-sampled from the source.

**Reference implementation (start here, don't rebuild from scratch):**
`negm-7-4/portfolio` → `marketing/cover/` (`cover.html` template + `cover.config.json`)
and `scripts/render-cover.mjs` (`npm run cover`). It captures real screenshots of the
site with Playwright, drops them into CSS device mockups, and renders 1x + @2x PNG.
New cover = copy the config, change copy/screens; new size = re-place absolute positions.

**Palette rule (user preference):** the reusable part of this recipe is the *structure*
(layout, hierarchy, device cluster, effects stack, content formula). When applying it to
the user's own product/portfolio, use **that project's brand palette and fonts**, not the
violet→blue tokens in §3 — those are only the default when no brand exists. Map the
recipe's "one gradient keyword" to the brand's own single accent. Example: the portfolio
cover uses steel navy + white with one periwinkle Playfair-italic keyword (from its
`src/index.css`), a brushed-steel ribbon and the site's diagonal light streaks.

---

## 1. Canvas & safe zones

| Platform        | Size            | Notes                                              |
|-----------------|-----------------|----------------------------------------------------|
| Nafezly (source)| 1080 × 708      | ≈ 1.53 : 1                                         |
| Fiverr          | 1280 × 769      | Same layout, scale ×1.185                          |
| Social / LinkedIn banner | adapt  | Keep left text column, crop device cluster         |

- Outer padding: 48–56 px.
- **Bottom-center ~220 × 90 px is reserved** — platforms stamp their watermark there.
- Thumbnail test: marketplaces show covers at ~280–350 px wide. At 25 % scale only the
  headline + devices survive → headline ≥ 60 px at 1080 width.

## 2. Layout (LTR — mirror everything for Arabic/RTL)

Split: **text column ≈ 45 % left / device cluster ≈ 55 % right**, devices slightly bleed
past the canvas edge and overlap each other.

Vertical stack of the text column (y values at 1080 × 708):

| # | y        | Element            | Spec                                                                 |
|---|----------|--------------------|----------------------------------------------------------------------|
| 1 | ~60      | Eyebrow            | 3 phrases joined by `+`, UPPERCASE, 11–12 px, tracking 0.18em, muted |
| 2 | 100–300  | Headline (3 lines) | 64–72 px, weight 800, line-height 1.0. L1 white / **L2 keyword in gradient** / L3 white |
| 3 | ~330     | Subtitle           | 18–20 px, regular, items joined by ` · `                             |
| 4 | ~372     | Accent bar         | 60 × 4 px, radius 2, gradient                                        |
| 5 | 420–520  | Feature row        | 4 × (56 px rounded-square glass tile r=12 + line icon) + 2-line label 12–13 px centered |
| 6 | 570–610  | Proof row          | Tech logos 36 px · 1 px vertical divider · handwritten tagline rotated −8° + swoosh underline |

Other zones:
- **Top-right:** handwritten tagline, 2–3 lines, rotated ≈ −20°, gradient swoosh underline.
- **Right cluster:** laptop (center/back, largest) → phone (front-left, overlaps laptop edge)
  → tablet (front-right, overlaps laptop edge). 3/4 front perspective, reflective dark floor,
  soft contact shadows.
- **Screens show the real product UI in the same palette** (credibility through consistency).
  Each device shows a different section: laptop = hero + about + stats, phone = mobile hero,
  tablet = projects list.

## 3. Color tokens (sampled)

```css
:root {
  /* Base — 60 % of the canvas */
  --bg-0:      #060B18;  /* deepest navy, edges */
  --bg-1:      #0F131F;  /* top-left base */
  --bg-glow:   #0E183D;  /* indigo radial glow behind devices */
  --floor:     #1B1F3F;  /* reflective surface under devices */

  /* Atmosphere — 30 % (3D ribbon, glows) */
  --ribbon-1:  #6745DA;
  --ribbon-2:  #4139A6;

  /* Accent spectrum — 10 % (keyword, CTA, bar, icons) */
  --violet:    #C05FFC;
  --purple:    #8351FE;
  --indigo:    #5871FF;
  --blue:      #33A5FE;

  /* Text */
  --text-1:    #F2F9FF;  /* headings, near-white (never pure #FFF on glow areas) */
  --text-2:    #C6C9E8;  /* eyebrow, secondary */
  --text-3:    #8A90B8;  /* labels — derived, not sampled */

  /* Surfaces — derived */
  --tile-bg:     rgba(40, 60, 140, 0.18);
  --tile-border: rgba(140, 160, 255, 0.18);

  /* Gradients — ONE direction family everywhere: violet → blue, left → right */
  --grad-keyword: linear-gradient(90deg, #C05FFC 0%, #8351FE 35%, #5871FF 65%, #33A5FE 100%);
  --grad-bar:     linear-gradient(90deg, #7F47F2, #2076EF);
  --grad-cta:     linear-gradient(90deg, #8741FB, #5239ED 50%, #213EE2);
  --grad-icon:    linear-gradient(135deg, #7864E9, #5F93E7);
}
```

Tech-logo colors — use the official values, not the sampled ones (JPEG + glow shift them):
HTML5 `#E34F26` · CSS3 `#1572B6` · JavaScript `#F7DF1E`.

Color rules:
- 60 / 30 / 10 → navy base / indigo-purple atmosphere / bright gradient accents.
- The gradient goes on **one** headline word only. Everything else white or muted.
- Same gradient family reused on: keyword, accent bar, CTA buttons, icon strokes, swooshes.
- No pure black. Darkest value is `--bg-0`.

## 4. Typography

| Role       | Latin                                         | Arabic                         |
|------------|-----------------------------------------------|--------------------------------|
| Headline   | Poppins 800 / Montserrat 800 / Plus Jakarta Sans 800, UPPERCASE, tracking −0.01em | Cairo 800 / Tajawal 800 / IBM Plex Sans Arabic 700 |
| Body / sub | Inter 400–500 / Poppins 400                   | IBM Plex Sans Arabic 400 / Tajawal 500 |
| Eyebrow    | Same sans 500, UPPERCASE, tracking 0.18em     | Same, no tracking (Arabic breaks with letter-spacing) |
| Script     | Caveat / Kalam (max 2 uses per cover)         | Aref Ruqaa                     |

Max 3 families per cover (sans + script [+ Arabic]).

## 5. Background & effects stack (bottom → top)

1. Vertical gradient `--bg-0 → --bg-1`.
2. Large radial glow `--bg-glow` at ~75 % x / 40 % y, radius ~60 % of width, behind devices.
3. Glossy 3D abstract ribbon/wave (`--ribbon-1 → --ribbon-2`), top-right, cropped by canvas
   edge, behind devices. Source: Spline / Blender / 3D asset pack, PNG with alpha.
4. Reflective floor: dark ellipse gradient + device reflections at 15–20 % opacity.
5. Devices + soft screen glow (screen color, low opacity outer glow).
6. Typography, icons, logos, script.
7. Optional 2–3 % noise layer to kill gradient banding after JPEG compression.

## 6. Content formula

- **Eyebrow:** `YOUR X + YOUR Y + YOUR Z` — three benefits.
- **Headline:** `[ADJECTIVE] / [KEYWORD → gradient] / [NOUN]` (e.g. PROFESSIONAL / PORTFOLIO / WEBSITE).
- **Subtitle:** three value props joined by ` · ` (Modern · Responsive · Personal Branding).
- **4 features:** benefits, not tech — Fully Responsive · Clean & Modern Code ·
  Showcase Your Skills & Projects · Build Your Personal Brand.
  Icons (Lucide/Phosphor line style, 1.75 px stroke): monitor+phone, `</>`, user, shield-check.
- **Proof row ("skills"):** the actual stack logos. Source cover = HTML5 · CSS3 · JS (static site).
- **Two emotional script lines:** big promise top-right ("Your Digital Presence Matters"),
  outcome in footer ("Turn Your Profile Into Opportunity").

Mockup website anatomy shown on the devices (reuse for portfolio projects):
- Navbar: Home · About · Skills · Projects · Experience · Certificates · Services · Contact + theme toggle.
- Hero: "Hello, I'm" (small, accent) / name in gradient / role line / 2-line bio /
  CTA filled gradient pill + outline pill / social icons row / portrait on a glowing rounded blob.
- About + 3 stat cards (`3+ Projects Completed`, `2+ Certificates Earned`, `1+ Years Learning`).
- Projects: cards = thumbnail + title + 2-line description + tag chips + round arrow button.

## 7. Production workflows

**A — Figma (recommended for a series; fully editable)**
1. Frame at target size; create color + text styles from §3/§4.
2. Screenshot the real site at 1440 / 834 / 390 widths (or design the screens).
3. Place into 3/4-angle device mockups (Figma Community kits, Shots.so, Rotato, Mockuuups).
4. Add 3D ribbon PNG + glows (ellipse + layer blur 200 +).
5. Typography, icons, logos, script lines per §2.
6. Export PNG @2x → compress (Squoosh/TinyPNG). Keep text ≥ 12 px at 1x.

**B — HTML/CSS + Playwright screenshot (best for batch covers / templating)**
Build the cover as a single HTML page with the tokens above, swap copy via JSON,
screenshot at `deviceScaleFactor: 2`. Same template → many gig covers in seconds.

**C — AI image generation (fastest, least control)**
AI garbles small UI text, names and logos → always regenerate/replace text layers in Figma
afterwards. Prompt template:

```
Dark premium tech marketing banner, 1080x708, deep navy background #060B18 with soft indigo
radial glow on the right. Left side: small uppercase letter-spaced eyebrow "YOUR IDEAS + YOUR
SKILLS + YOUR ONLINE PRESENCE"; huge bold geometric sans headline in three lines: "PROFESSIONAL"
white, "PORTFOLIO" violet-to-blue gradient (#C05FFC to #33A5FE), "WEBSITE" white; subtitle
"Modern · Responsive · Personal Branding"; short violet-blue accent bar; row of four line icons
in rounded dark glass tiles with short labels; HTML5, CSS3, JS logos. Right side: laptop,
smartphone and tablet mockups on a glossy reflective dark surface showing a dark-mode portfolio
website in the same purple-blue palette. Large glossy abstract 3D purple-blue ribbon wave in
the top-right corner. White handwritten script "Your Digital Presence Matters" rotated in the
top-right with a swoosh underline. Cinematic soft lighting, ultra clean, Dribbble quality.
```

## 8. Checklist

- [ ] Only one word carries the gradient.
- [ ] One gradient family (violet → blue) reused everywhere.
- [ ] Device screens use the same palette as the cover.
- [ ] Headline readable at 25 % scale.
- [ ] Bottom-center clear for platform watermark.
- [ ] Contrast: `--text-1` on `--bg-0` ≈ 18:1; muted text ≥ 4.5:1.
- [ ] Own copy, own portrait (client's or neutral avatar), own screenshots — reuse the
      style, never the source's name, face, or watermark.

Known weaknesses of the source to improve on:
- Left column carries 6 information tiers → feature labels and tech logos are unreadable
  at marketplace thumbnail size. Cut to headline + subtitle + 3 features for small placements.
- HTML/CSS/JS badges signal "basic static site". For premium positioning show the real
  stack (React / Next.js / Firebase / Three.js …).
