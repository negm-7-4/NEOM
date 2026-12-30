# Eternal Bloom

An interactive short film, drawn live: a bouquet assembled out of light, for one person. About 90 seconds, then it stays open to be touched.

## Make it hers

Everything that can be said or chosen is in [`src/config/experience.ts`](src/config/experience.ts): every line of text, the bouquet, the accent colour, sound and length. The engine never needs to change.

Do not commit a real name or private words. This repository may be public, and git remembers. Put them in `.env.local`, which git ignores:

```bash
VITE_PERSONAL='{"recipientName":"Layla","constellation":"ليلى","afterword":["One more thing."],"signature":"","bouquet":{"tag":"FOR LAYLA"}}'
```

It has the same shape as the configuration file and only needs the fields you want to override. A build with malformed JSON fails instead of shipping without her name.

| Field | Where it appears |
| --- | --- |
| `recipientName` | Entry screen, browser tab, and the stars unless `constellation` is set |
| `openingMessage` | Scene 1, while the first lights wake |
| `mainMessages` | Scene 4, one at a time |
| `finalMessage` | Scene 5 |
| `afterword` | Handwritten under the final message, one line at a time. The roses open on the first |
| `signature` | Handwritten sign-off |
| `constellation` | Written in the sky by the petals. Hold anywhere, or "Read the stars" |
| `bouquet.tag` | The paper tag |
| `bouquet.seed`, `roses`, `tones` | A different arrangement |
| `animation.durationSeconds` | Stretches the whole film, words and music included |

Arabic works everywhere.

## Run

Needs Node 20.19 or later.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-checks, then writes dist/
npm run preview    # serves dist/
```

Add `?quality=low`, `medium` or `high` to the address to force a rendering tier.

## Deploy

`dist/` is static and uses relative paths, so any static host works.

On Vercel: import the repository, set **Root Directory** to `eternal-bloom`, add `VITE_PERSONAL` under Environment Variables (the JSON only, without the outer quotes), deploy. Changing it needs a new deployment.

`VITE_PERSONAL` keeps the words out of git, not out of the page: anyone with the link can read them. The page asks search engines not to index it. For real privacy, turn on the host's password protection.

## How it is built

```
src/
  config/        experience.ts (words and choices), quality.ts (rendering tiers)
  engine/        no React in here
    Experience.ts      owns the renderer, the loop and disposal
    director/          film.ts (GSAP timeline), CameraRig, state
    botany/            petals, roses, greenery, wrapping, ribbon
    particles/         ParticleField, Dust, Spark, Sea, formations
    environment/       water, backdrop, falling petals
    render/            pipeline, shadows, adaptive quality
    interaction/       pointer, touch, pinch, hold
    shaders/           GLSL
  audio/         Score (follows the film), instruments (synthesised)
  ui/            entry, narration, controls, fallback
```

- **One surface, three uses.** A single GLSL function describes a petal. The lit mesh, its shadow and the particles all call it, so light lands exactly where the petal will be.
- **Particles are a pure function of time.** No simulation state, so replay, skip and seek always give the same picture and nothing is uploaded per frame.
- **The film is one paused GSAP timeline** that writes to a plain state object. The engine reads it every frame.
- **All sound is synthesised** with Web Audio, so there are no recordings to license.
- **Quality only steps down.** When frames run long it gives up resolution, then shadow refresh rate, reflection, depth of field and particle count, in that order. On phones, shadow and reflection take turns from the start.
- Without WebGL 2, or if the graphics context is lost, the final frame and every word are shown as a still. With reduced motion, the film becomes three stills that dissolve into each other.
