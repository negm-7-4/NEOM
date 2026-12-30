import { BufferAttribute, BufferGeometry, Points, Vector4 } from 'three';
import { WATER_Y } from '../botany/layout';
import { Random } from '../random';
import type { PointUniforms } from '../render/Pipeline';
import frag from '../shaders/sea.frag.glsl?raw';
import vert from '../shaders/sea.vert.glsl?raw';
import type { SharedUniforms } from '../uniforms';
import { pointMaterial } from './materials';

const STAR_SHARE = 0.34;

/**
 * The world around the bouquet, held back until the last scene: a sea of small lights and a sky of stars.
 * Every light is stored twice, itself and its reflection, so water needs no extra render pass for them.
 */
export class Sea {
  readonly points: Points;
  /** 0: darkness. 1: lit to the horizon. */
  readonly amount = { value: 0 };
  private readonly touch = { value: new Vector4() };

  constructor(count: number, shared: SharedUniforms, points: PointUniforms) {
    const rng = new Random(411);
    const seed = new Float32Array(count * 8);
    const kind = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const values = [rng.next(), rng.next(), rng.next(), rng.next()];
      const star = i / count < STAR_SHARE ? 1 : 0;
      seed.set([...values, ...values], i * 8);
      kind.set([star, 0, star, 1], i * 4);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 6), 3));
    geometry.setAttribute('aSeed', new BufferAttribute(seed, 4));
    geometry.setAttribute('aKind', new BufferAttribute(kind, 2));
    this.points = new Points(geometry, pointMaterial(vert, frag, points, { uTime: shared.uTime, uSea: this.amount, uWaterY: { value: WATER_Y }, uTouch: this.touch }));
    this.points.frustumCulled = false;
  }

  /** Sends a ring of light outward from a touch on the water. */
  touchWater(x: number, z: number, age: number): void {
    this.touch.value.set(x, z, age, Math.max(0, 1 - age / 4.5) ** 1.5);
  }

  update(amount: number): void {
    this.amount.value = amount;
    this.points.visible = amount > 0;
  }
}
