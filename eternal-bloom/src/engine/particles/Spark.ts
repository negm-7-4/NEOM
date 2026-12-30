import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Points, Vector3 } from 'three';
import type { PointUniforms } from '../render/Pipeline';
import frag from '../shaders/spark.frag.glsl?raw';
import vert from '../shaders/spark.vert.glsl?raw';
import type { SharedUniforms } from '../uniforms';
import { pointMaterial } from './materials';

const TRAIL_POINTS = 72;

/**
 * The first light in the film, and the only character in it. It wakes the others, traces the first rose,
 * ties the ribbon, rests in the heart of the bouquet, and at the end belongs to whoever holds the pointer.
 */
export class Spark {
  readonly points: Points;
  readonly position = new Vector3();
  readonly brightness = { value: 0 };
  private readonly history: BufferAttribute;
  private readonly last = new Vector3(Infinity, 0, 0);
  private clock = 0;

  constructor(shared: SharedUniforms, points: PointUniforms) {
    const geometry = new BufferGeometry();
    this.history = new BufferAttribute(new Float32Array(TRAIL_POINTS * 3), 3);
    this.history.setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', this.history);
    geometry.setAttribute('aIndex', new BufferAttribute(Float32Array.from({ length: TRAIL_POINTS }, (_, i) => i), 1));
    this.points = new Points(geometry, pointMaterial(vert, frag, points, { uTime: shared.uTime, uSpark: this.brightness, uPointScale: { value: 1 } }, { TRAIL_POINTS: `${TRAIL_POINTS}.0` }));
    this.points.frustumCulled = false;
  }

  /** Moves the head and lets the wake follow at a fixed rate, so it looks the same at 30 and 144 fps. */
  moveTo(target: Vector3, delta: number): void {
    const array = this.history.array as Float32Array;
    this.position.copy(target);
    if (this.last.distanceToSquared(target) > 9) {
      for (let i = 0; i < TRAIL_POINTS; i++) target.toArray(array, i * 3); // a cut, not a move
    } else {
      this.clock += delta;
      const steps = Math.min(8, Math.floor(this.clock / 0.016));
      this.clock -= steps * 0.016;
      for (let s = 0; s < steps; s++) array.copyWithin(3, 0, (TRAIL_POINTS - 1) * 3);
      target.toArray(array, 0);
    }
    this.last.copy(target);
    this.history.needsUpdate = true;
  }
}
