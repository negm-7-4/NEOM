import { CatmullRomCurve3, Color, Vector3, type BufferGeometry } from 'three';
import type { Random } from '../random';
import { CraftBuilder } from './CraftBuilder';
import { DOME_CENTER, STEM_END_Y, WAIST_Y, type FlowerSpec } from './layout';

const UP = new Vector3(0, 1, 0);

function frame(direction: Vector3): { side: Vector3; normal: Vector3 } {
  const reference = Math.abs(direction.y) > 0.92 ? new Vector3(1, 0, 0) : UP;
  const side = new Vector3().crossVectors(reference, direction).normalize();
  return { side, normal: new Vector3().crossVectors(direction, side).normalize() };
}

function tube(builder: CraftBuilder, curve: CatmullRomCurve3, radius: (t: number) => number, grow: (t: number) => number, tint: (t: number) => Color, seed: number, segments: number, sides = 7, flex = 0): void {
  // The last two rings share a position, so the end is a flat cut and not a pencil point.
  const along = (j: number): number => Math.min(1, j / (segments - 1));
  const frames = Array.from({ length: segments + 1 }, (_, j) => {
    const t = along(j);
    return { center: curve.getPoint(t), ...frame(curve.getTangent(t)) };
  });
  builder.addGrid(
    sides,
    segments,
    seed,
    (u, v) => {
      const j = Math.round(v * segments);
      const f = frames[j] as (typeof frames)[number];
      const t = along(j);
      const angle = -u * Math.PI * 2;
      const r = j === segments ? 0 : radius(t);
      const position = f.center
        .clone()
        .addScaledVector(f.side, Math.cos(angle) * r)
        .addScaledVector(f.normal, Math.sin(angle) * r);
      return { position, grow: grow(t), flex: flex * t, tint: tint(j === segments ? 1.01 : Math.min(t, 0.98)) };
    },
    true,
  );
}

/** Hand-tied stems: they cross at the waist and fan out below it, each leaning opposite its flower. */
export function buildStems(flowers: FlowerSpec[], rng: Random): BufferGeometry {
  const builder = new CraftBuilder();
  flowers.forEach((flower, i) => {
    const azimuth = Math.atan2(flower.position.z, flower.position.x) + rng.spread(0.3);
    const packed = 0.05 + 0.17 * Math.sqrt(i / flowers.length);
    const twist = azimuth + 1.1;
    const waist = new Vector3(Math.cos(twist) * packed, WAIST_Y, Math.sin(twist) * packed);
    const lower = azimuth + Math.PI * 0.82;
    const flare = rng.range(0.32, 0.74);
    const end = new Vector3(Math.cos(lower) * flare, STEM_END_Y + rng.range(0, 0.28), Math.sin(lower) * flare);
    const neck = flower.position.clone().addScaledVector(flower.facing, -0.55);
    const curve = new CatmullRomCurve3([
      flower.position.clone().addScaledVector(flower.facing, 0.03),
      neck,
      new Vector3().lerpVectors(neck, waist, 0.6).add(new Vector3(waist.x * 0.4, 0, waist.z * 0.4)),
      waist,
      new Vector3().lerpVectors(waist, end, 0.5).multiply(new Vector3(0.8, 1, 0.8)),
      end,
    ]);
    const young = new Color('#4E6A3C').offsetHSL(rng.spread(0.02), 0, rng.spread(0.03));
    const old = new Color('#263B22').offsetHSL(rng.spread(0.02), 0, rng.spread(0.02));
    const cut = new Color('#A9B07E');
    const start = rng.range(0, 0.18);
    const thickness = rng.range(0.044, 0.058);
    const color = (t: number): Color => (t > 1 ? cut : young.clone().lerp(old, Math.min(1, t * 1.3)));
    tube(builder, curve, (t) => thickness * (0.82 + 0.3 * t), (t) => start + t * 0.8, color, rng.next(), 40);

    // Thorns, where they can be seen below the ribbon.
    for (let k = 0; k < 3; k++) {
      const t = rng.range(0.72, 0.94);
      const at = curve.getPoint(t);
      const { side, normal } = frame(curve.getTangent(t));
      const a = rng.range(0, Math.PI * 2);
      const out = side.multiplyScalar(Math.cos(a)).addScaledVector(normal, Math.sin(a)).normalize();
      const thorn = new CatmullRomCurve3([
        at.clone().addScaledVector(out, thickness * 0.7),
        at.clone().addScaledVector(out, thickness + 0.04).add(new Vector3(0, -0.012, 0)),
        at.clone().addScaledVector(out, thickness + 0.075).add(new Vector3(0, -0.04, 0)),
      ]);
      tube(builder, thorn, (s) => 0.021 * (1 - s) + 0.001, () => start + t * 0.8, () => new Color('#5A3A2C'), rng.next(), 4, 5);
    }
  });
  return builder.build();
}

interface LeafSpec {
  base: Vector3;
  direction: Vector3;
  /** Which way the upper face looks. */
  up: Vector3;
  length: number;
  width: number;
  droop: number;
  grow: number;
  seed: number;
}

/** A rose leaflet: ovate, serrated, folded along the midrib, cupped and drooping, with sunken veins in the shader. */
function addLeaf(builder: CraftBuilder, leaf: LeafSpec, tint: Color): void {
  const direction = leaf.direction.clone().normalize();
  const side = new Vector3().crossVectors(direction, leaf.up).normalize();
  const normal = new Vector3().crossVectors(side, direction).normalize();
  const dark = tint.clone().multiplyScalar(0.72);
  builder.addGrid(12, 22, leaf.seed, (u, v) => {
    const x = u * 2 - 1;
    const shape = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.72)), 0.85) * (1 - 0.18 * v);
    const teeth = Math.abs(x) > 0.99 ? 1 + 0.07 * ((v * 13) % 1) * Math.sin(Math.PI * v) : 1;
    const half = Math.max(0.012 * (1 - v), leaf.width * 0.5 * shape * teeth);
    const fold = Math.abs(x) * half * 0.42;
    const wave = Math.sin(v * 9 + leaf.seed * 20 + x * 2) * 0.03 * Math.abs(x) * leaf.length;
    const bend = leaf.droop * v * v;
    const position = leaf.base
      .clone()
      .addScaledVector(direction, leaf.length * (v - 0.16 * bend * v))
      .addScaledVector(side, x * half)
      .addScaledVector(normal, fold + wave - leaf.length * bend * 0.55);
    return { position, grow: leaf.grow, flex: v * v * 0.05, tint: dark.clone().lerp(tint, 0.3 + 0.7 * Math.abs(x)), pivot: leaf.base };
  });
}

/** Directions on the dome that are farthest from every rose: where leaves and small flowers find room. */
export function findGaps(flowers: FlowerSpec[], count: number, minY: number, maxY: number, rng: Random): Vector3[] {
  const taken = flowers.map((f) => f.position.clone().sub(DOME_CENTER).normalize());
  const gaps: Vector3[] = [];
  for (let k = 0; k < count; k++) {
    let best = new Vector3(0, 1, 0);
    let bestScore = -Infinity;
    for (let c = 0; c < 160; c++) {
      const y = rng.range(minY, maxY);
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(1 - y * y);
      const candidate = new Vector3(r * Math.cos(a), y, r * Math.sin(a));
      let score = Infinity;
      flowers.forEach((f, i) => (score = Math.min(score, candidate.distanceTo(taken[i] as Vector3) / f.scale)));
      gaps.forEach((g) => (score = Math.min(score, candidate.distanceTo(g) * 1.25)));
      if (score > bestScore) {
        bestScore = score;
        best = candidate;
      }
    }
    gaps.push(best);
  }
  return gaps;
}

export function buildLeaves(flowers: FlowerSpec[], rng: Random): BufferGeometry {
  const builder = new CraftBuilder();
  const greens = ['#2F4A2C', '#38543A', '#24402F', '#41603A', '#1F3A2C'];
  const tint = (): Color => new Color(rng.pick(greens)).offsetHSL(rng.spread(0.015), 0, rng.spread(0.02));

  // A collar of leaves between the lowest roses and the paper.
  const collar = 19;
  for (let i = 0; i < collar; i++) {
    const a = (i / collar) * Math.PI * 2 + rng.spread(0.18);
    const y = rng.range(-0.02, 0.2);
    const direction = new Vector3(Math.cos(a), y, Math.sin(a)).normalize();
    const base = DOME_CENTER.clone().addScaledVector(direction, 1.35).add(new Vector3(0, -0.2, 0));
    const lift = new Vector3(direction.x, direction.y + rng.range(0.4, 0.85), direction.z).normalize();
    addLeaf(builder, { base, direction: lift, up: new Vector3(-direction.x * 0.5, 1, -direction.z * 0.5), length: rng.range(1.15, 1.62), width: rng.range(0.55, 0.78), droop: rng.range(0.25, 0.7), grow: rng.next(), seed: rng.next() }, tint());
  }

  // Leaves that found light between the roses.
  for (const gap of findGaps(flowers, 11, 0.05, 0.92, rng)) {
    const base = DOME_CENTER.clone().addScaledVector(gap, 1.45);
    const direction = gap.clone().add(new Vector3(rng.spread(0.5), rng.spread(0.3), rng.spread(0.5))).normalize();
    addLeaf(builder, { base, direction, up: new Vector3(rng.spread(0.6), 1, rng.spread(0.6)), length: rng.range(0.95, 1.22), width: rng.range(0.42, 0.56), droop: rng.range(0.3, 0.9), grow: rng.next(), seed: rng.next() }, tint());
  }

  // Two left on the stems, below the ribbon.
  for (const a of [0.9, 3.7]) {
    const direction = new Vector3(Math.cos(a), -0.12, Math.sin(a)).normalize();
    addLeaf(builder, { base: new Vector3(Math.cos(a) * 0.28, 1.02, Math.sin(a) * 0.28), direction, up: UP, length: 0.62, width: 0.32, droop: 0.7, grow: rng.next(), seed: rng.next() }, tint());
  }
  return builder.build();
}

/** Gypsophila: silver points of light on threads, echoing the first particles in the dark. */
export function buildGypsophila(flowers: FlowerSpec[], blossoms: number, rng: Random): BufferGeometry {
  const builder = new CraftBuilder();
  const perSprig = 11;
  const stem = new Color('#5C7258');
  const petal = new Color('#E4DEE2');
  for (const gap of findGaps(flowers, Math.round(blossoms / perSprig), -0.02, 0.96, rng)) {
    const root = DOME_CENTER.clone().addScaledVector(gap, 1.5);
    const fork = DOME_CENTER.clone().addScaledVector(gap, rng.range(2.05, 2.25));
    const grow = rng.next();
    const { side, normal } = frame(gap);
    tube(builder, new CatmullRomCurve3([root, root.clone().lerp(fork, 0.5).addScaledVector(side, rng.spread(0.05)), fork]), () => 0.011, () => grow, () => stem, rng.next(), 6, 4, 0.01);
    for (let k = 0; k < perSprig; k++) {
      const a = k * 2.4 + rng.spread(0.5);
      const spread = 0.09 + 0.3 * Math.sqrt(k / perSprig);
      const tip = fork
        .clone()
        .addScaledVector(side, Math.cos(a) * spread)
        .addScaledVector(normal, Math.sin(a) * spread)
        .addScaledVector(gap, rng.range(0.26, 0.56) - spread * 0.4);
      tube(builder, new CatmullRomCurve3([fork, fork.clone().lerp(tip, 0.5).addScaledVector(gap, 0.05), tip]), () => 0.006, () => grow, () => stem, rng.next(), 5, 3, 0.03);
      addBlossom(builder, tip, gap.clone().add(new Vector3(rng.spread(0.7), rng.spread(0.7), rng.spread(0.7))).normalize(), rng.range(0.036, 0.066), grow, petal, rng);
    }
  }
  return builder.build();
}

/** Three whorls of notched petals, opening from flat to upright. Small enough that only the ruffle reads. */
function addBlossom(builder: CraftBuilder, center: Vector3, facing: Vector3, size: number, grow: number, tint: Color, rng: Random): void {
  const { side, normal } = frame(facing);
  const spin = rng.range(0, 6);
  const heart = tint.clone().multiply(new Color('#C9D2B4'));
  for (const [layer, petals, reach, lift] of [[0, 5, 1, 0.16], [1, 5, 0.8, 0.52], [2, 3, 0.5, 1.0]] as const) {
    for (let i = 0; i < petals; i++) {
      const a = spin + (i / petals) * Math.PI * 2 + layer * 0.63 + rng.spread(0.16);
      const out = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(normal, Math.sin(a));
      const across = new Vector3().crossVectors(facing, out);
      const long = size * reach * rng.range(0.88, 1.12);
      const rise = lift + rng.spread(0.16);
      builder.addGrid(4, 3, rng.next(), (u, v) => {
        const x = u * 2 - 1;
        const half = 0.12 + 0.36 * Math.sin(Math.PI * 0.62 * v);
        const lip = v * (1 - 0.2 * x * x * v - 0.1 * Math.exp(-x * x * 14) * v); // rounded, with a small notch
        return {
          position: center
            .clone()
            .addScaledVector(out, long * lip * (1 - rise * 0.3))
            .addScaledVector(across, long * x * half)
            .addScaledVector(facing, long * (rise * lip - 0.3 * lip * lip * (1 - rise * 0.5) + x * x * 0.16 * v + 0.05 * Math.sin(x * 5 + i))),
          grow,
          flex: 0.03,
          tint: heart.clone().lerp(tint, Math.min(1, v * 1.6)),
          pivot: center,
        };
      });
    }
  }
}
