import { BufferAttribute, BufferGeometry, Color, Matrix4, Mesh, ShaderMaterial, Vector3, type PerspectiveCamera } from 'three';
import frag from '../shaders/backdrop.frag.glsl?raw';
import vert from '../shaders/backdrop.vert.glsl?raw';

/** Haze uniforms are shared with the water, so the horizon dissolves into the same air. */
export function createHazeUniforms() {
  return {
    uHazeCenter: { value: new Vector3() },
    uHazeColor: { value: new Color(0, 0, 0) },
    uHazeWidth: { value: 0.3 },
    uHazeTime: { value: 0 },
    /** A thin line of light along the horizon at the very end. */
    uDawn: { value: 0 },
  };
}
export type HazeUniforms = ReturnType<typeof createHazeUniforms>;

export class Backdrop {
  readonly mesh: Mesh;
  private readonly inverseProjection = { value: new Matrix4() };
  private readonly cameraWorld = { value: new Matrix4() };

  constructor(haze: HazeUniforms) {
    const triangle = new BufferGeometry();
    triangle.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new Mesh(
      triangle,
      new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { ...haze, uInverseProjection: this.inverseProjection, uCameraWorld: this.cameraWorld }, depthTest: false, depthWrite: false }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    // Read from the camera that is drawing, so the mirrored view gets a mirrored sky.
    this.mesh.onBeforeRender = (_renderer, _scene, camera) => {
      this.inverseProjection.value.copy((camera as PerspectiveCamera).projectionMatrixInverse);
      this.cameraWorld.value.copy(camera.matrixWorld);
    };
  }
}
