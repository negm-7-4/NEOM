import { Color, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, ShaderMaterial, Vector3, WebGLRenderTarget, type Scene, type Vector4, type WebGLRenderer } from 'three';
import frag from '../shaders/water.frag.glsl?raw';
import vert from '../shaders/water.vert.glsl?raw';
import type { SharedUniforms } from '../uniforms';
import { WATER_Y } from '../botany/layout';
import type { HazeUniforms } from './Backdrop';
import { RIPPLES } from './FallingPetals';

const BIAS = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

/** Planar reflection: the scene drawn once more from under the surface, small, without lens effects. */
export class Water {
  readonly mesh: Mesh;
  readonly amount = { value: 0 };
  readonly glow = { value: new Color(0, 0, 0) };
  private readonly target: WebGLRenderTarget | null;
  private readonly camera = new PerspectiveCamera();
  private readonly mirror = { value: new Matrix4() };
  private readonly hasReflection = { value: 0 };
  private readonly look = new Vector3();
  private enabled: boolean;

  constructor(private readonly scale: number, shared: SharedUniforms, haze: HazeUniforms, ripples: { value: Vector4[] }) {
    this.enabled = scale > 0;
    this.target = this.enabled ? new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true }) : null;
    this.hasReflection.value = this.enabled ? 1 : 0;
    const material = new ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      defines: { RIPPLES },
      uniforms: { ...haze, uTime: shared.uTime, uReflection: { value: this.target?.texture ?? null }, uHasReflection: this.hasReflection, uWater: this.amount, uRipples: ripples, uMirror: this.mirror, uGlow: this.glow },
    });
    this.mesh = new Mesh(new PlaneGeometry(80, 80).rotateX(-Math.PI / 2), material);
    this.mesh.position.y = WATER_Y;
    this.mesh.renderOrder = 5; // after everything that can hide it
  }

  setSize(width: number, height: number): void {
    this.target?.setSize(Math.max(4, Math.round(width * this.scale)), Math.max(4, Math.round(height * this.scale)));
  }

  disableReflection(): void {
    this.enabled = false;
    this.hasReflection.value = 0;
  }

  /** Call before the main pass. */
  reflect(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): void {
    if (!this.enabled || !this.target || this.amount.value < 0.01) return;
    const mirror = this.camera;
    camera.getWorldDirection(this.look).add(camera.position);
    mirror.position.set(camera.position.x, 2 * WATER_Y - camera.position.y, camera.position.z);
    mirror.up.set(0, -1, 0);
    mirror.lookAt(this.look.x, 2 * WATER_Y - this.look.y, this.look.z);
    mirror.near = camera.near;
    mirror.far = camera.far;
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    // Mirroring flips the horizontal axis, so an off-centre frame has to lean the other way.
    mirror.projectionMatrix.elements[8] *= -1;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    this.mirror.value.copy(BIAS).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);

    this.mesh.visible = false;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, mirror);
    this.mesh.visible = true;
  }

  dispose(): void {
    this.target?.dispose();
  }
}
