import { BufferAttribute, BufferGeometry, Points } from 'three';
import { Random } from '../random';
import type { PointUniforms } from '../render/Pipeline';
import vert from '../shaders/dust.vert.glsl?raw';
import frag from '../shaders/points.frag.glsl?raw';
import type { SharedUniforms } from '../uniforms';
import { pointMaterial } from './materials';

/** Ambient motes. They exist to give the empty space a depth the lens can work with. */
export class Dust {
  readonly points: Points;
  readonly amount = { value: 0 };

  constructor(count: number, shared: SharedUniforms, points: PointUniforms) {
    const rng = new Random(77);
    const seed = Float32Array.from({ length: count * 4 }, () => rng.next());
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('aSeed', new BufferAttribute(seed, 4));
    this.points = new Points(geometry, pointMaterial(vert, frag, points, { uTime: shared.uTime, uKeyDir: shared.uKeyDir, uKeyColor: shared.uKeyColor, uDust: this.amount, uPointScale: { value: 1 } }));
    this.points.frustumCulled = false;
  }
}
