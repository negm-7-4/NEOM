import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import type { FilmState } from './state';

export interface CameraInfluence {
  /** Degrees added by the viewer dragging, and by the slow drift once the film has ended. */
  azimuth: number;
  elevation: number;
  /** 1 is the director's framing, below 1 is closer. */
  zoom: number;
  /** -1 to 1, from the pointer. */
  parallaxX: number;
  parallaxY: number;
  /** 0 to 1: make room above the bouquet for the constellation. */
  sky: number;
}

const FOV = 27; // long enough to flatten the bouquet gently, the way portrait lenses do

/**
 * Turns framing ("show me 9 units of height and at least 6.5 of width") into a camera, for any aspect
 * ratio. A phone and a cinema screen get the same shot instead of the same distance.
 */
export class CameraRig {
  readonly camera = new PerspectiveCamera(FOV, 1, 0.08, 90);
  readonly target = new Vector3();
  distance = 10;
  /** World units visible at the target. */
  visibleWidth = 10;
  visibleHeight = 10;

  apply(state: FilmState, influence: CameraInfluence, aspect: number): void {
    const cam = this.camera;
    const portrait = MathUtils.clamp((1.05 - aspect) / 0.45, 0, 1);
    const sky = influence.sky;

    // Upright screens carry the words underneath, so the frame grows taller to leave them their own water.
    const room = 1 + 0.6 * portrait * state.lift;
    const wanted = Math.max(state.frameHeight * room + sky * 3.0, (state.frameWidth + sky * 0.2) / aspect) * influence.zoom;
    this.visibleHeight = wanted;
    this.visibleWidth = wanted * aspect;
    this.distance = wanted / 2 / Math.tan(MathUtils.degToRad(FOV / 2));

    const azimuth = MathUtils.degToRad(state.azimuth + influence.azimuth + influence.parallaxX * 2.4);
    const elevation = MathUtils.degToRad(MathUtils.clamp(state.elevation + influence.elevation + influence.parallaxY * 1.5, 1.2, 68));
    this.target.set(state.targetX, state.targetY + sky * 1.65 * (1 - portrait * 0.6), state.targetZ);

    cam.position
      .set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation))
      .multiplyScalar(this.distance)
      .add(this.target);
    cam.up.set(0, 1, 0);
    cam.lookAt(this.target);
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    // Shift the lens, not the camera: the subject moves up the frame without any change of perspective.
    cam.projectionMatrix.elements[9] = (cam.projectionMatrix.elements[9] as number) - state.lift * portrait * 0.2;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();
  }
}
