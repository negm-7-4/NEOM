import { CanvasTexture, CatmullRomCurve3, Color, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, Vector3, type BufferGeometry } from 'three';
import type { Random } from '../random';
import { CraftBuilder } from './CraftBuilder';
import { WAIST_Y } from './layout';

const TAU = Math.PI * 2;
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface Sheet {
  /** Azimuth of the sheet's middle and how far it reaches around. */
  center: number;
  span: number;
  /** Height above the waist at its corners and between them. */
  peak: number;
  valley: number;
  corners: number;
  /** How far outside the innermost layer this sheet sits. */
  inset: number;
  /** How strongly its corners fold away from the flowers. */
  curl: number;
  skirt: number;
  start: number;
}

/** A fold with a real edge to it: a triangle wave, not a sine. */
const fold = (x: number): number => Math.abs((((x / TAU) % 1) + 1) % 1 - 0.5) * 2;

/**
 * The one surface every layer is wrapped around: a bell that leans open at the front and stands taller
 * behind the flowers, with pleats, waves and creases. Sheets only add their own thickness to it, so
 * layers nest inside each other the way they do in the hand and never cut through one another.
 */
function cone(azimuth: number, height: number, phase: number): number {
  const full = 3.5 - 1.05 * smooth(-1, 0.05, Math.cos(azimuth)); // height at which it is fully open
  const e = Math.min(height / full, 1);
  const gather = Math.exp(-height * 5);
  const pleat = Math.sin(azimuth * 19 + phase) * (0.02 * gather + 0.034 * e * (1 - e)) + Math.sin(azimuth * 31 + phase * 2) * 0.012 * gather;
  const wave = Math.sin(azimuth * 4 + phase) * 0.09 * e + Math.sin(azimuth * 9 + phase * 3) * 0.05 * e * e;
  const crease = (fold(azimuth * 13 + phase) * 0.15 + fold(azimuth * 23 + e * 1.4 + phase * 2) * 0.05) * Math.pow(e, 0.8) * (1 - 0.45 * e) + fold(azimuth * 5 - e * 2) * 0.05 * e * e;
  return 0.27 + 2.66 * (1 - Math.pow(1 - e, 1.26)) + 0.3 * Math.max(height - full, 0) + pleat + wave + crease;
}

/**
 * Paper: overlapping sheets gathered at the waist. Two materials share one builder: matte wine paper
 * outside, translucent blush tissue inside.
 */
function addSheet(builder: CraftBuilder, sheet: Sheet, tint: Color, phase: number, rng: Random): void {
  const seed = rng.next();
  const own = rng.range(0, TAU);
  builder.addGrid(168, 36, seed, (u, v) => {
    const side = u * 2 - 1;
    const azimuth = sheet.center + (side * sheet.span) / 2;
    const h = -sheet.skirt + v * (1 + sheet.skirt); // below 0 is the skirt under the ribbon
    const corner = Math.pow(Math.abs(Math.cos((u * sheet.corners + 0.5) * Math.PI)), 1.6);
    const taper = 1 - 0.3 * Math.pow(Math.abs(side), 3);
    const top = (sheet.valley + (sheet.peak - sheet.valley) * corner) * taper;
    const up = Math.max(h, 0);
    const down = Math.max(-h, 0) / Math.max(sheet.skirt, 1e-3);

    let radius = cone(azimuth, top * up, phase) + sheet.inset * (0.35 + 0.65 * smooth(0, 0.3, up)) + 0.012 * Math.sin(azimuth * 7 + own) * up;
    radius += corner * sheet.curl * Math.pow(up, 5);
    radius += down * (0.34 + 0.09 * Math.sin(azimuth * 5 + own) + 0.03 * Math.sin(azimuth * 17));
    const y = WAIST_Y + top * up - down * (0.72 + 0.12 * Math.sin(azimuth * 3 + own)) - corner * sheet.curl * 0.25 * Math.pow(up, 7);
    return {
      position: new Vector3(Math.sin(azimuth) * radius, y, Math.cos(azimuth) * radius),
      grow: sheet.start + (h > 0 ? h : -h * 0.7) * 0.6,
      flex: 0.012 * up * up,
      tint,
      pivot: new Vector3(Math.sin(azimuth) * 0.3, WAIST_Y + top * up * 0.8, Math.cos(azimuth) * 0.3),
    };
  });
}

/** Both layers must agree on the folds they share. */
const FOLD_PHASE = 1.9;

/** Azimuth 0 faces the final camera: sheets stay low there and rise behind the flowers. */
export function buildPaper(rng: Random): BufferGeometry {
  const builder = new CraftBuilder();
  const wine = new Color('#84485A');
  const deep = new Color('#6A3546');
  addSheet(builder, { center: Math.PI, span: 4.0, peak: 3.75, valley: 3.0, corners: 3, inset: 0.07, curl: 0.34, skirt: 0.24, start: 0 }, deep, FOLD_PHASE, rng);
  addSheet(builder, { center: Math.PI * 0.5 + 0.02, span: 3.3, peak: 2.5, valley: 1.95, corners: 2, inset: 0.1, curl: 0.3, skirt: 0.24, start: 0.14 }, wine, FOLD_PHASE, rng);
  addSheet(builder, { center: -Math.PI * 0.5 + 0.2, span: 3.7, peak: 2.4, valley: 1.95, corners: 2, inset: 0.14, curl: 0.3, skirt: 0.24, start: 0.26 }, wine, FOLD_PHASE, rng);
  return builder.build();
}

export function buildTissue(rng: Random): BufferGeometry {
  const builder = new CraftBuilder();
  const blush = new Color('#DDC2B2');
  addSheet(builder, { center: Math.PI, span: 4.4, peak: 3.98, valley: 3.4, corners: 5, inset: 0, curl: 0.12, skirt: 0.12, start: 0.05 }, blush, FOLD_PHASE, rng);
  addSheet(builder, { center: 0.1, span: 3.9, peak: 2.32, valley: 1.98, corners: 5, inset: 0.025, curl: 0.1, skirt: 0.12, start: 0.2 }, blush, FOLD_PHASE, rng);
  return builder.build();
}

export interface Ribbon {
  geometry: BufferGeometry;
  /** Where the ribbon's leading edge is for a given reveal. The spark follows it, so it seems to tie the bow. */
  head: (reveal: number) => Vector3;
}

export const KNOT = new Vector3(0.05, WAIST_Y + 0.02, 0.47);

interface Strip {
  grow: [number, number];
  width: (s: number) => number;
  center: (s: number) => Vector3;
  /** Direction across the ribbon. */
  across: (s: number) => Vector3;
  /** Depth of the folds running along the ribbon. */
  fold: (s: number) => number;
  folds: number;
  flex: (s: number) => number;
  notch?: number;
  segments: number;
}

/** A satin bow: a double band at the waist, four loops pinched into a knot, and two falling tails. */
export function buildRibbon(hex: string, rng: Random): Ribbon {
  const builder = new CraftBuilder();
  const tint = new Color(hex);
  const strips: Strip[] = [];

  for (const [k, offset] of [[0, -0.05], [1, 0.06]] as const) {
    strips.push({
      grow: [0.02 + k * 0.16, 0.2 + k * 0.16],
      width: () => 0.24,
      center: (s) => {
        const a = 0.1 + s * TAU;
        const r = 0.375 + k * 0.022 + 0.012 * Math.sin(a * 6 + k);
        return new Vector3(Math.sin(a) * r, WAIST_Y + offset + 0.035 * Math.sin(a + k * 2), Math.cos(a) * r);
      },
      across: (s) => new Vector3(0.12 * Math.sin(s * 9 + k), 1, 0.12 * Math.cos(s * 7)).normalize(),
      fold: () => 0.016,
      folds: 2.5,
      flex: () => 0,
      segments: 60,
    });
  }

  const loop = (dir: number, length: number, width: number, lift: number, forward: number, grow: [number, number]): Strip => ({
    grow,
    width: (s) => width * (0.2 + 0.8 * smooth(0, 0.42, Math.min(s, 1 - s) * 2)),
    center: (s) => {
      const open = Math.sin(Math.PI * s);
      const out = length * Math.pow(open, 0.82);
      const depth = 0.3 * length * Math.sin(TAU * s) * (0.7 + 0.3 * open);
      return KNOT.clone().add(new Vector3(dir * out, lift * open - 0.16 * length * open * open + depth * 0.42, forward * open + depth));
    },
    across: (s) => {
      const open = Math.sin(Math.PI * s);
      return new Vector3(-dir * 0.22 * open + dir * 0.12, 1, -0.55 * open - 0.12 * Math.sin(TAU * s)).normalize();
    },
    fold: (s) => 0.05 * Math.exp(-Math.min(s, 1 - s) * 9) + 0.002,
    folds: 3,
    flex: (s) => 0.02 * Math.sin(Math.PI * s),
    segments: 54,
  });
  strips.push(loop(-1, 0.86, 0.4, 0.3, 0.1, [0.36, 0.5]));
  strips.push(loop(1, 0.92, 0.42, 0.24, 0.12, [0.48, 0.62]));
  strips.push(loop(-1, 0.6, 0.32, -0.02, 0.26, [0.6, 0.7]));
  strips.push(loop(1, 0.56, 0.32, 0.02, 0.28, [0.68, 0.78]));

  const tail = (dir: number, length: number, grow: [number, number], phase: number): Strip => ({
    grow,
    width: (s) => 0.12 + 0.2 * smooth(0, 0.3, s),
    center: (s) =>
      KNOT.clone().add(
        new Vector3(dir * (0.06 + 0.46 * Math.pow(s, 0.8) + 0.07 * Math.sin(s * 7 + phase)), -length * s + 0.1 * Math.sin(Math.PI * Math.min(1, s * 2.2)), 0.05 + 0.24 * Math.sin(s * 3 + phase * 0.3) + 0.09 * Math.sin(s * 8.5 + phase)),
      ),
    across: (s) => {
      const a = 0.35 * dir + 0.75 * Math.sin(s * 4.6 + phase);
      return new Vector3(Math.cos(a), 0.22 * dir, Math.sin(a)).normalize();
    },
    fold: (s) => 0.045 * Math.exp(-s * 4) + 0.012,
    folds: 2,
    flex: (s) => 0.13 * s * s,
    notch: 0.13,
    segments: 60,
  });
  strips.push(tail(-1, 1.62, [0.76, 0.9], 0.6));
  strips.push(tail(1, 1.38, [0.86, 1.0], 2.3));

  const span = new Vector3();
  for (const strip of strips) {
    const phase = rng.range(0, TAU);
    builder.addGrid(14, strip.segments, rng.next(), (u, v) => {
      const x = u * 2 - 1;
      const s = strip.notch ? v * (1 - strip.notch * (1 - Math.abs(x)) * smooth(0.6, 1, v)) : v;
      const c = strip.center(s);
      const across = strip.across(s);
      span.subVectors(strip.center(Math.min(1, s + 0.01)), strip.center(Math.max(0, s - 0.01))).normalize();
      const normal = new Vector3().crossVectors(across, span).normalize();
      const pucker = Math.cos(x * Math.PI * strip.folds + phase) * strip.fold(s);
      return {
        position: c.addScaledVector(across, (x * strip.width(s)) / 2).addScaledVector(normal, pucker),
        grow: strip.grow[0] + (strip.grow[1] - strip.grow[0]) * v,
        flex: strip.flex(s),
        tint,
        pivot: KNOT,
      };
    });
  }

  // The knot: a small pillow of pleated satin.
  builder.addGrid(
    18,
    12,
    rng.next(),
    (u, v) => {
      const a = u * TAU;
      const polar = (v - 0.5) * Math.PI * 0.98;
      const pleat = 1 + 0.07 * Math.sin(a * 5 + v * 2);
      return {
        position: KNOT.clone().add(new Vector3(Math.cos(polar) * Math.sin(a) * 0.115 * pleat, Math.sin(polar) * 0.13, Math.cos(polar) * Math.cos(a) * 0.1 * pleat + 0.05)),
        grow: 0.76,
        tint,
        pivot: KNOT,
      };
    },
    true,
  );

  const head = (reveal: number): Vector3 => {
    const active = strips.find((strip) => reveal < strip.grow[1]) ?? (strips[strips.length - 1] as Strip);
    const local = Math.min(1, Math.max(0, (reveal - active.grow[0]) / (active.grow[1] - active.grow[0])));
    return active.center(local);
  };
  return { geometry: builder.build(), head };
}

export const TAG_PIVOT = KNOT.clone().add(new Vector3(-0.06, -0.06, 0.12));

/** A small card on a thread. */
export function buildTag(): { card: BufferGeometry; thread: BufferGeometry } {
  const width = 0.66;
  const height = 0.4;
  const top = TAG_PIVOT.clone().add(new Vector3(-0.28, -0.44, 0.2));
  const tilt = 0.17;
  const card = new CraftBuilder().addGrid(12, 8, 0.31, (u, v) => {
    const x = (u - 0.5) * width;
    const y = (v - 1) * height + 0.05;
    const curl = -0.05 * Math.pow((u - 0.5) * 2, 2) + 0.025 * Math.sin(v * 3);
    const position = new Vector3(x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt), curl).add(top);
    return { position, grow: 0, flex: 0.05, uv: [u, v], pivot: TAG_PIVOT };
  });

  const thread = new CraftBuilder();
  const curve = new CatmullRomCurve3([TAG_PIVOT.clone(), TAG_PIVOT.clone().add(new Vector3(-0.1, -0.2, 0.17)), top.clone().add(new Vector3(0.0, 0.0, 0.004))]);
  thread.addGrid(5, 16, 0.5, (u, v) => {
    const c = curve.getPoint(v);
    const a = u * TAU;
    return { position: c.add(new Vector3(Math.cos(a) * 0.0065, 0, Math.sin(a) * 0.0065)), grow: 0, flex: 0.05 * v, tint: new Color('#C9A67E'), pivot: TAG_PIVOT };
  });
  return { card: card.build(), thread: thread.build() };
}

/** Letterpress on cotton paper, drawn once at load. Fonts must be ready before calling. */
export function drawTag(text: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 620;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#EADCC9';
  g.fillRect(0, 0, 1024, 620);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${i % 2 ? '120,84,60' : '255,250,240'},${0.03 + (i % 7) * 0.006})`;
    g.fillRect((i * 389.7) % 1024, (i * 211.3) % 620, 1 + (i % 5) * 3, 1);
  }
  g.strokeStyle = 'rgba(120,40,60,0.55)';
  g.lineWidth = 3;
  g.strokeRect(46, 46, 932, 528);
  g.fillStyle = '#5B1129';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = 176;
  const font = (px: number): string => `${px}px Rosarivo, "Aref Ruqaa", serif`;
  g.font = font(size);
  while (g.measureText(text).width > 800 && size > 40) g.font = font((size -= 6));
  g.fillText(text, 512, 344);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  return texture;
}
