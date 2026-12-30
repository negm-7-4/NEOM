import { Quaternion, Vector3 } from 'three';
import type { BouquetSpec } from './types';
import type { RoseTone } from '../../config/experience';
import type { Random } from '../random';

/** Fixed landmarks of the composition, in world units. An open rose is about one unit in radius. */
export const WATER_Y = 0;
export const STEM_END_Y = 0.12;
export const WAIST_Y = 1.95;
export const DOME_CENTER = new Vector3(0, 4.15, 0);

export interface FlowerSpec {
  position: Vector3;
  quaternion: Quaternion;
  /** Direction the flower faces. */
  facing: Vector3;
  scale: number;
  tone: RoseTone;
  /** Final opening. 0 is a tight bud, 1 is full bloom. */
  open: number;
  /** 0 to 1: when this flower joins the bouquet. */
  order: number;
  seed: number;
}

const UP = new Vector3(0, 1, 0);

export function arrangeBouquet(spec: BouquetSpec, rng: Random): FlowerSpec[] {
  const count = spec.roses;
  const radius = 1.62 * Math.sqrt(count / 17);

  const directions: Vector3[] = [new Vector3(0.02, 1, 0.3).normalize()];
  const scales: number[] = [1.0];
  for (let i = 1; i < count; i++) {
    const t = (i - 0.35) / (count - 1);
    const polar = Math.acos(1 - t * (1 - Math.cos(1.5)));
    const azimuth = i * 2.399963 + rng.spread(0.25);
    directions.push(new Vector3(Math.sin(polar) * Math.cos(azimuth), Math.cos(polar), Math.sin(polar) * Math.sin(azimuth)));
    scales.push(rng.range(0.7, 0.95));
  }

  relax(directions, scales, radius);

  const tones = dealTones(spec.tones, count, rng);
  return directions.map((direction, i) => {
    const hero = i === 0;
    // Side flowers lift their faces a little towards the light instead of pointing straight out.
    const facing = direction.clone().addScaledVector(UP, hero ? 0 : 0.28).normalize();
    if (!hero) facing.add(new Vector3(rng.spread(0.18), rng.spread(0.1), rng.spread(0.18))).normalize();
    const depth = hero ? 0.06 : rng.spread(0.2);
    return {
      position: DOME_CENTER.clone().addScaledVector(direction, radius + depth),
      quaternion: new Quaternion().setFromUnitVectors(UP, facing),
      facing,
      scale: scales[i] as number,
      tone: tones[i] as RoseTone,
      open: hero ? 1 : rng.next() < 0.24 ? rng.range(0.34, 0.5) : rng.range(0.74, 1.04),
      order: hero ? 0 : Math.min(1, (1 - direction.y) * 0.62 + rng.next() * 0.38),
      seed: rng.next(),
    };
  });
}

/** Pushes neighbours apart on the dome according to their size, so nothing collides and nothing gapes. */
function relax(directions: Vector3[], scales: number[], radius: number): void {
  const delta = new Vector3();
  for (let step = 0; step < 90; step++) {
    for (let i = 1; i < directions.length; i++) {
      const a = directions[i] as Vector3;
      for (let j = 0; j < directions.length; j++) {
        if (i === j) continue;
        delta.subVectors(a, directions[j] as Vector3);
        const distance = delta.length() + 1e-5;
        const wanted = (((scales[i] as number) + (scales[j] as number)) * 0.62) / radius;
        if (distance < wanted) a.addScaledVector(delta, ((wanted - distance) / distance) * 0.12);
      }
      // Nothing may slip under the paper collar.
      if (a.y < 0.06) a.y = 0.06;
      a.normalize();
    }
  }
}

/** Largest-remainder deal, then shuffled so equal colours do not clump. The first rose is always velvet. */
function dealTones(weights: BouquetSpec['tones'], count: number, rng: Random): RoseTone[] {
  const entries = (Object.entries(weights) as [RoseTone, number][]).filter(([, w]) => w > 0);
  if (entries.length === 0) return Array.from({ length: count }, () => 'velvet' as const);
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  const deck: RoseTone[] = [];
  entries.forEach(([tone, w]) => {
    for (let i = 0; i < Math.round((w / total) * count); i++) deck.push(tone);
  });
  while (deck.length < count) deck.push((entries[0] as [RoseTone, number])[0]);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [deck[i], deck[j]] = [deck[j] as RoseTone, deck[i] as RoseTone];
  }
  const velvet = deck.indexOf('velvet');
  if (velvet > 0) [deck[0], deck[velvet]] = ['velvet', deck[0] as RoseTone];
  return deck.slice(0, count);
}
