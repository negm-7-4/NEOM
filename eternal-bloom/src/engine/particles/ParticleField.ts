import { BufferAttribute, BufferGeometry, Points, Vector2, Vector3, type ShaderMaterial } from 'three';
import type { QualitySettings } from '../../config/quality';
import type { Bouquet, CraftPart } from '../botany/Bouquet';
import type { PetalAddress, RoseGarden } from '../botany/RoseGarden';
import { Random } from '../random';
import type { PointUniforms } from '../render/Pipeline';
import vert from '../shaders/formation.vert.glsl?raw';
import frag from '../shaders/points.frag.glsl?raw';
import type { SharedUniforms } from '../uniforms';
import { allocate, assignPetals, assignSurface, PART_INDEX, traceText } from './formations';
import { pointMaterial } from './materials';

/** Share of the budget each formation receives. The first rose is seen alone and close, so it gets the most per flower. */
const SHARE: Partial<Record<CraftPart, number>> = { stems: 0.045, leaves: 0.055, blossoms: 0.02, tissue: 0.03, paper: 0.07, ribbon: 0.055 };
const HERO_SHARE = 0.28;
const VISITING = 0.6;

/**
 * Every particle that ever becomes something. One draw call, one buffer, written once.
 * The CPU only moves a handful of uniforms; see formation.vert.glsl for the lives they lead.
 */
export class ParticleField {
  readonly points: Points;
  /** Height of the written message relative to its width, and how many letters it has. */
  starHeight = 0.4;
  starLetters = 3;
  readonly uniforms = {
    uAwake: { value: 0 },
    uCalm: { value: 0 },
    uStars: { value: 0 },
    uStarOrigin: { value: new Vector3() },
    uStarRight: { value: new Vector3(1, 0, 0) },
    uStarUp: { value: new Vector3(0, 1, 0) },
    uField: { value: new Vector3() },
    uParts: { value: Array.from({ length: 8 }, () => new Vector2()) },
    uPointScale: { value: 1 },
  };

  constructor(garden: RoseGarden, bouquet: Bouquet, quality: QualitySettings, shared: SharedUniforms, points: PointUniforms, defines: Record<string, number>, message: string, seed: number) {
    const rng = new Random(seed * 13 + 3);
    const count = quality.particles;
    const buffers = allocate(count, rng);

    const hero = garden.petals.filter((p) => p.flower === 0);
    const others = garden.petals.filter((p) => p.flower !== 0);
    let cursor = Math.floor(count * HERO_SHARE);
    assignPetals(buffers.address, 0, cursor, hero, rng);
    this.writeVisits(buffers.visit, cursor, count, hero, rng);
    for (const part of Object.keys(SHARE) as CraftPart[]) {
      const next = cursor + Math.floor(count * (SHARE[part] as number));
      const piece = bouquet.pieces.find((p) => p.part === part);
      if (piece) assignSurface(buffers, cursor, next, piece.geometry, part, rng);
      cursor = next;
    }
    assignPetals(buffers.address, cursor, count, others, rng);
    this.writeStars(buffers, cursor, count, message, rng);

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(buffers.position, 3));
    geometry.setAttribute('aSeed', new BufferAttribute(buffers.seed, 4));
    geometry.setAttribute('aAddress', new BufferAttribute(buffers.address, 4));
    geometry.setAttribute('aVisit', new BufferAttribute(buffers.visit, 4));
    geometry.setAttribute('aStar', new BufferAttribute(buffers.star, 3));
    // Fewer, larger points on small budgets keep the same amount of light on screen.
    this.uniforms.uPointScale.value = Math.min(1.7, Math.sqrt(90_000 / count));

    const material: ShaderMaterial = pointMaterial(vert, frag, points, { ...shared, ...this.uniforms }, defines);
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
  }

  setPart(part: CraftPart, gather: number, reveal: number): void {
    (this.uniforms.uParts.value[PART_INDEX[part]] as Vector2).set(gather, reveal);
  }

  /**
   * More than half of the light that will become the bouquet passes through the first rose on its way: it is what
   * makes that rose dense enough to read, and why the others seem to be born from it.
   */
  private writeVisits(visit: Float32Array, from: number, to: number, hero: PetalAddress[], rng: Random): void {
    visit.fill(-1, 0, from * 4);
    assignPetals(visit, from, to, hero, rng);
    for (let i = from; i < to; i++) if (rng.next() > VISITING) visit[i * 4] = -1;
  }

  /** The petals themselves become the stars: a spread-out subset of petal particles is given a second address in the sky. */
  private writeStars(buffers: ReturnType<typeof allocate>, from: number, to: number, message: string, rng: Random): void {
    const available = to - from;
    const targets = traceText(message, Math.min(6500, Math.floor(available * 0.6)), rng);
    this.starLetters = [...message].filter((ch) => ch.trim()).length;
    this.starHeight = targets.reduce((max, t) => Math.max(max, Math.abs(t.y)), 0.1) * 2;
    const stride = available / Math.max(targets.length, 1);
    targets.forEach((target, k) => {
      const i = from + Math.floor(k * stride);
      buffers.star[i * 3] = target.x;
      buffers.star[i * 3 + 1] = target.y;
      buffers.star[i * 3 + 2] = target.bright ? 2 : 1;
    });
  }
}
