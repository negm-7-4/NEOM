import { Vector3, type BufferGeometry } from 'three';
import type { CraftPart } from '../botany/Bouquet';
import type { PetalAddress } from '../botany/RoseGarden';
import type { Random } from '../random';

/** Index into uParts in formation.vert.glsl. 0 is unused: petals carry their own state. */
export const PART_INDEX: Record<CraftPart, number> = { stems: 1, leaves: 2, blossoms: 3, tissue: 4, paper: 5, ribbon: 6, tag: 7 };

export interface FormationBuffers {
  position: Float32Array;
  seed: Float32Array;
  address: Float32Array;
  /** Where on the first rose this particle stops before it goes on to its own flower. x < 0: it does not. */
  visit: Float32Array;
  star: Float32Array;
}

export function allocate(count: number, rng: Random): FormationBuffers {
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = rng.next();
  return { position: new Float32Array(count * 3), seed, address: new Float32Array(count * 4), visit: new Float32Array(count * 4), star: new Float32Array(count * 3) };
}

/** Lines each petal is drawn with, from claw to lip. */
const FILAMENTS = 9;

/**
 * Scatters particles over petals. Larger outer petals receive more. A third of the light goes to the lip and
 * another third runs along filaments, so the flower reads as something drawn, line by line, and not as a cloud.
 */
export function assignPetals(address: Float32Array, from: number, to: number, petals: PetalAddress[], rng: Random): void {
  const cumulative: number[] = [];
  let total = 0;
  for (const petal of petals) cumulative.push((total += petal.kind === 1 ? 0.12 : 0.35 + petal.layer * 0.9));
  for (let i = from; i < to; i++) {
    const x = rng.next() * total;
    let lo = 0;
    let hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((cumulative[mid] as number) < x) lo = mid + 1;
      else hi = mid;
    }
    const petal = petals[lo] as PetalAddress;
    const role = rng.next();
    const side = rng.range(-1, 1);
    let u = side;
    let v = Math.pow(rng.next(), 0.72);
    if (role < 0.3) v = 1 - 0.05 * Math.pow(rng.next(), 2); // lip
    else if (role < 0.36) u = Math.sign(side) * (1 - 0.04 * rng.next()); // flank
    else if (role < 0.72) u = (Math.round(side * (FILAMENTS >> 1)) / (FILAMENTS >> 1)) * 0.96 + rng.spread(0.008);
    address.set([petal.row, u, v, petal.layer], i * 4);
  }
}

/** Area-weighted samples on a craft geometry, remembering when each point is due to appear. */
export function assignSurface(out: FormationBuffers, from: number, to: number, geometry: BufferGeometry, part: CraftPart, rng: Random): void {
  const position = geometry.getAttribute('position').array;
  const craft = geometry.getAttribute('aCraft').array;
  const index = geometry.getIndex()!.array;
  const triangles = index.length / 3;
  const cumulative = new Float32Array(triangles);
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const read = (v: Vector3, corner: number): Vector3 => v.fromArray(position, (index[corner] as number) * 3);
  let total = 0;
  for (let t = 0; t < triangles; t++) {
    read(a, t * 3);
    read(b, t * 3 + 1).sub(a);
    read(c, t * 3 + 2).sub(a);
    cumulative[t] = total += b.cross(c).length();
  }
  for (let i = from; i < to; i++) {
    const x = rng.next() * total;
    let lo = 0;
    let hi = triangles - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((cumulative[mid] as number) < x) lo = mid + 1;
      else hi = mid;
    }
    let u = rng.next();
    let v = rng.next();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    read(a, lo * 3).multiplyScalar(1 - u - v).addScaledVector(read(b, lo * 3 + 1), u).addScaledVector(read(c, lo * 3 + 2), v);
    a.toArray(out.position, i * 3);
    out.address[i * 4] = -1;
    out.address[i * 4 + 1] = craft[(index[lo * 3] as number) * 3] as number;
    out.address[i * 4 + 2] = PART_INDEX[part];
  }
}

/** Draws text off-screen and returns where its light should be: fine dust along the strokes, bright stars at far-apart points. */
export function traceText(text: string, dustCount: number, rng: Random): { x: number; y: number; bright: boolean }[] {
  const canvas = document.createElement('canvas');
  const height = 400;
  canvas.width = 1800;
  canvas.height = height * 2;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return [];
  const font = (px: number): string => `${px}px "Mrs Saint Delafield", "Aref Ruqaa", cursive`; // written in one stroke, as if with a light
  let size = height;
  g.font = font(size);
  while (g.measureText(text).width > canvas.width - 80 && size > 40) g.font = font((size -= 8));
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText(text, canvas.width / 2, canvas.height / 2);
  const pixels = g.getImageData(0, 0, canvas.width, canvas.height).data;

  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < canvas.width && y < canvas.height && (pixels[(y * canvas.width + x) * 4 + 3] as number) >= 128;
  /** How far a point is from the edge of its stroke, in steps of two pixels. */
  const inside = (x: number, y: number): number => {
    let k = 1;
    while (k < 16 && solid(x + k * 2, y) && solid(x - k * 2, y) && solid(x, y + k * 2) && solid(x, y - k * 2)) k++;
    return k;
  };

  const filled: [x: number, y: number, depth: number][] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let y = 0; y < canvas.height; y += 2) {
    for (let x = 0; x < canvas.width; x += 2) {
      if (!solid(x, y)) continue;
      filled.push([x, y, inside(x, y)]);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  if (filled.length === 0) return [];

  // Normalised to width 1, centred.
  const scale = 1 / Math.max(maxX - minX, (maxY - minY) * 2.2);
  const place = ([x, y]: [number, number, number], bright: boolean): { x: number; y: number; bright: boolean } => ({
    x: (x + rng.spread(2) - (minX + maxX) / 2) * scale,
    y: -(y + rng.spread(2) - (minY + maxY) / 2) * scale,
    bright,
  });

  const stars: [number, number, number][] = [];
  /** Light gathers along the middle of each stroke, so broad letters glow like thin ones. */
  const core = (tries: number): [number, number, number] => {
    let best = rng.pick(filled);
    for (let k = 1; k < tries; k++) {
      const other = rng.pick(filled);
      if (other[2] > best[2]) best = other;
    }
    return best;
  };
  const wanted = Math.min(64, 6 + [...text].filter((ch) => ch.trim()).length * 6);
  for (let k = 0; k < wanted; k++) {
    let best = core(4);
    let bestDistance = -1;
    for (let c = 0; c < 48; c++) {
      const candidate = core(4);
      let d = Infinity;
      for (const star of stars) d = Math.min(d, Math.hypot(star[0] - candidate[0], star[1] - candidate[1]));
      if (d > bestDistance) {
        bestDistance = d;
        best = candidate;
      }
    }
    stars.push(best);
  }
  return [...stars.map((s) => place(s, true)), ...Array.from({ length: dustCount }, () => place(core(rng.next() < 0.7 ? 5 : 1), false))];
}
