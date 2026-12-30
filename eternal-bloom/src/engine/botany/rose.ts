import type { RoseTone } from '../../config/experience';
import { Color } from 'three';
import type { Random } from '../random';

/** Deep fold, body, and lit margin of each variety. Kept muted: light does the saturating. */
export const TONES: Record<RoseTone, { deep: string; mid: string; edge: string; translucency: number }> = {
  burgundy: { deep: '#260612', mid: '#521027', edge: '#7F2A45', translucency: 0.55 },
  crimson: { deep: '#400A1C', mid: '#7E1A38', edge: '#B4506C', translucency: 0.72 },
  velvet: { deep: '#540E28', mid: '#A92A54', edge: '#E37696', translucency: 0.82 },
  luminous: { deep: '#741A37', mid: '#BF4B74', edge: '#F3AFC2', translucency: 0.95 },
  blush: { deep: '#A05560', mid: '#D69C9B', edge: '#F2DACD', translucency: 0.95 },
};

export const PETAL_TEXELS = 4;
export const SEPALS = 5;

const GOLDEN_ANGLE = 2.399963;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Writes one rose into the petal table: `count` petals from the heart outward, then five sepals.
 * Row layout is documented in shaders/petal.glsl. Every number is jittered so no two roses match.
 */
export function writeRose(out: Float32Array, row: number, flower: number, count: number, rng: Random): number {
  const spin = rng.range(0, Math.PI * 2);
  const character = {
    fullness: rng.range(0.93, 1.07),
    ruffle: rng.range(0.7, 1.35),
    lean: rng.range(0.9, 1.1),
    curl: rng.range(0.85, 1.15),
  };

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const o = (row + i) * PETAL_TEXELS * 4;

    out[o + 0] = spin + i * GOLDEN_ANGLE + rng.spread(0.22);
    out[o + 1] = t;
    out[o + 2] = lerp(0.27, 0.7, Math.pow(t, 0.85)) * character.fullness * (1 + rng.spread(0.1));
    out[o + 3] = lerp(0.74, 1.16, Math.pow(t, 1.15)) * (1 + rng.spread(0.08));

    out[o + 4] = 0.012 + 0.15 * Math.pow(t, 0.9);
    out[o + 5] = lerp(0.1, 0.0, t);
    out[o + 6] = (-0.13 + 1.18 * Math.pow(t, 1.55)) * character.lean + rng.spread(0.1) * t;
    out[o + 7] = lerp(0.3, 1.3, Math.pow(t, 0.8)) * character.curl * (1 + rng.spread(0.3));

    out[o + 8] = rng.next();
    out[o + 9] = lerp(0.006, 0.042, t) * character.ruffle;
    out[o + 10] = lerp(0.05, 0.42, t) * (1 + rng.spread(0.5));
    out[o + 11] = lerp(1.0, 0.5, t);

    out[o + 12] = lerp(-0.1, -0.46, t);
    out[o + 13] = flower;
    out[o + 14] = 0;
    out[o + 15] = lerp(0.035, 0.05, t);
  }

  for (let i = 0; i < SEPALS; i++) {
    const o = (row + count + i) * PETAL_TEXELS * 4;
    out[o + 0] = spin + (i / SEPALS) * Math.PI * 2 + rng.spread(0.3);
    out[o + 1] = 1;
    out[o + 2] = rng.range(0.13, 0.17);
    out[o + 3] = rng.range(0.7, 0.95);
    out[o + 4] = 0.1;
    out[o + 5] = -0.06;
    out[o + 6] = rng.range(1.5, 1.9);
    out[o + 7] = rng.range(0.5, 1.1);
    out[o + 8] = rng.next();
    out[o + 9] = 0.02;
    out[o + 10] = 0.1;
    out[o + 11] = 0.35;
    out[o + 12] = 0.0;
    out[o + 13] = flower;
    out[o + 14] = 1;
    out[o + 15] = 0;
  }
  return row + count + SEPALS;
}

export function toneColors(tone: RoseTone, rng: Random): { deep: Color; mid: Color; edge: Color; translucency: number } {
  const source = TONES[tone];
  const hue = rng.spread(0.012);
  const light = rng.spread(0.025);
  const vary = (hex: string): Color => new Color(hex).offsetHSL(hue, rng.spread(0.04), light);
  return { deep: vary(source.deep), mid: vary(source.mid), edge: vary(source.edge), translucency: source.translucency };
}
