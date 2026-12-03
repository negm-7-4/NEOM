# NEOM MBA landing — isometric screens grid cover

`output/neom-landing-1600x1200.png` (+ `@2x`) — Dribbble / Behance shot of the Arabic RTL
registration landing (branch `claude/neom-arabic-rtl-landing-x7htqv`).

- **Recipe:** `docs/design/isometric-screens-grid-recipe.md`, variant A (desktop pages + phones).
- **Brand:** taken from the landing's `src/app/globals.css`: ivory / cream / sand surfaces,
  charcoal stage, one verdant accent, IBM Plex Sans Arabic, radius 28. Copy comes from
  `src/content/site.ts` and the wordmark is set in type, as on the site.
- **RTL:** the board rotates +24° (rises to the left).
- **No dark twin.** The site ships a light theme only. The contrast comes from the brand's
  charcoal stage and the two verdant brand cards, not from an invented dark mode.

## Rebuild

```bash
# 1. serve the landing (from its branch)
npm run build && npx next start -p 3100
# 2. capture (13 shots: hero, benefits, form sections, validation errors, footer — desktop + mobile)
node marketing/kit/capture.cjs marketing/covers/neom-landing/shots.json
# 3. render
node marketing/kit/render.cjs marketing/covers/neom-landing/cover.html
```

`d-errors` / `m-errors` submit the empty form (`requestSubmit()`) to show the validation state.
No request leaves the browser: the form validates on the client first.
