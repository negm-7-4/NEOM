import { BufferAttribute, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, Vector4 } from 'three';
import { Random } from '../random';
import frag from '../shaders/fallen.frag.glsl?raw';
import vert from '../shaders/fallen.vert.glsl?raw';
import type { SharedUniforms } from '../uniforms';
import { WATER_Y } from '../botany/layout';

/** Rings the petals can have on the water at once. */
const PETAL_RINGS = 6;
/** One more is kept for the viewer's own touch. */
export const RIPPLES = PETAL_RINGS + 1;
const FALL_SHARE = 0.72;
const UP = new Vector3(0, 1, 0);

interface Leaflet {
  period: number;
  phase: number;
  angle: number;
  radius: number;
  height: number;
  size: number;
  swing: number;
  axis: Vector3;
  spin: number;
  yaw: number;
  threshold: number;
}

/**
 * A handful of petals that let go. Motion is a closed function of time: fall and tumble, touch the water,
 * send out one ring, drift, sink. The landing times are what drives the ripples.
 */
export class FallingPetals {
  readonly mesh: InstancedMesh;
  readonly ripples = { value: Array.from({ length: RIPPLES }, () => new Vector4()) };
  private readonly leaflets: Leaflet[] = [];
  private readonly matrix = new Matrix4();
  private readonly position = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly flat = new Quaternion();
  private readonly size = new Vector3();

  constructor(count: number, shared: SharedUniforms, defines: Record<string, number>) {
    const rng = new Random(903);
    const geometry = new PlaneGeometry(1, 1, 10, 12);
    const uv = geometry.getAttribute('uv');
    const position = new Float32Array(uv.count * 3);
    for (let i = 0; i < uv.count; i++) {
      position[i * 3] = uv.getX(i) * 2 - 1;
      position[i * 3 + 1] = uv.getY(i);
    }
    geometry.setAttribute('position', new BufferAttribute(position, 3));

    const look = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      look.set([rng.next(), Math.pow(rng.next(), 1.3), rng.range(0.6, 1.3), 0], i * 4);
      const near = i % 5 === 0; // one in five passes between the lens and the bouquet
      this.leaflets.push({
        period: rng.range(15, 25),
        phase: rng.next(),
        angle: rng.range(0, Math.PI * 2),
        radius: near ? rng.range(5, 7) : rng.range(3.0, 5.4),
        height: rng.range(7.6, 10),
        size: rng.range(0.24, 0.42),
        swing: rng.range(0.4, 1.0),
        axis: new Vector3(rng.spread(1), rng.spread(0.5), rng.spread(1)).normalize(),
        spin: rng.range(2.2, 5) * (rng.next() < 0.5 ? -1 : 1),
        yaw: rng.range(0, 6),
        threshold: (i + 0.5) / count,
      });
    }
    geometry.setAttribute('aLook', new InstancedBufferAttribute(look, 4));

    this.mesh = new InstancedMesh(geometry, new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: shared, defines, side: DoubleSide }), count);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
  }

  /** The ring left by the viewer. `age` in seconds since the touch. */
  touchWater(x: number, z: number, age: number): void {
    (this.ripples.value[PETAL_RINGS] as Vector4).set(x, z, age, age < 6 ? 1.8 : 0);
  }

  update(time: number, amount: number): void {
    let ring = 0;
    this.leaflets.forEach((leaf, i) => {
      const cycle = (time / leaf.period + leaf.phase) % 1;
      const fall = Math.min(1, cycle / FALL_SHARE);
      const seconds = (cycle - FALL_SHARE) * leaf.period; // since touching the water
      const live = Math.min(1, Math.max(0, (amount - leaf.threshold) * 12 + 1)) * (amount > 0 ? 1 : 0);

      const sway = Math.sin(fall * 9 + leaf.yaw) * leaf.swing * (1 - fall * 0.4);
      const angle = leaf.angle + fall * 0.7 + (seconds > 0 ? seconds * 0.012 : 0);
      this.position.set(Math.cos(angle) * leaf.radius + sway * 0.7, WATER_Y + 0.03 + leaf.height * (1 - fall) * (1 - 0.06 * Math.sin(fall * 18 + leaf.yaw)), Math.sin(angle) * leaf.radius + Math.cos(fall * 8 + leaf.yaw) * leaf.swing * 0.5);

      this.rotation.setFromAxisAngle(leaf.axis, fall * leaf.spin + Math.sin(fall * 14 + leaf.yaw) * 0.6);
      this.flat.setFromAxisAngle(UP, leaf.yaw + fall * 2 + Math.max(seconds, 0) * 0.03);
      const landing = Math.min(1, Math.max(0, (fall - 0.86) / 0.14));
      this.rotation.slerp(this.flat, landing * landing * (3 - 2 * landing));

      const born = Math.min(1, cycle * 14);
      const gone = Math.min(1, (1 - cycle) * 9);
      const scale = leaf.size * live * born * gone;
      this.size.setScalar(Math.max(scale, 1e-5));
      this.mesh.setMatrixAt(i, this.matrix.compose(this.position, this.rotation, this.size));

      if (seconds > 0 && seconds < 5.5 && live > 0.5 && ring < PETAL_RINGS) {
        (this.ripples.value[ring++] as Vector4).set(this.position.x, this.position.z, seconds, 1);
      }
    });
    for (; ring < PETAL_RINGS; ring++) (this.ripples.value[ring] as Vector4).set(0, 0, 0, 0);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
