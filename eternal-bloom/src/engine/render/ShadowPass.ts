import { DepthTexture, NearestFilter, OrthographicCamera, Scene, UnsignedIntType, Vector3, WebGLRenderTarget, type Object3D, type WebGLRenderer } from 'three';
import type { SharedUniforms } from '../uniforms';

/** Depth from the key light. Read twice by the lighting model: once for shadow, once for thickness. */
export class ShadowPass {
  readonly scene = new Scene();
  private readonly target: WebGLRenderTarget;
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 1);
  private readonly uniforms: SharedUniforms;
  private readonly size: number;

  constructor(size: number, uniforms: SharedUniforms) {
    this.size = size;
    this.uniforms = uniforms;
    const depth = new DepthTexture(size, size, UnsignedIntType);
    depth.minFilter = depth.magFilter = NearestFilter;
    this.target = new WebGLRenderTarget(size, size, { depthTexture: depth });
    uniforms.uShadowMap.value = depth;
  }

  add(...objects: Object3D[]): void {
    this.scene.add(...objects);
  }

  /** `radius` is tightened around whatever the scene is about, so the first rose gets the whole map. */
  render(renderer: WebGLRenderer, center: Vector3, radius: number): void {
    const cam = this.camera;
    const depth = radius * 2.6;
    cam.left = cam.bottom = -radius;
    cam.right = cam.top = radius;
    cam.near = 0.01;
    cam.far = depth;
    cam.position.copy(center).addScaledVector(this.uniforms.uKeyDir.value, depth * 0.5);
    cam.lookAt(center);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.uniforms.uShadowMatrix.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.uniforms.uShadowInfo.value.set(1 / this.size, depth);

    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(this.scene, cam);
  }

  dispose(): void {
    this.target.depthTexture?.dispose();
    this.target.dispose();
  }
}
