import { Color, Matrix4, Vector2, Vector3, Vector4, type IUniform, type Texture } from 'three';

export const TRAIL_LENGTH = 8;

/**
 * Uniform objects shared by reference across every material. Updating a value here updates it for the
 * mesh, the shadow pass and the particles at once, which is what keeps them on the same surface.
 */
export function createSharedUniforms() {
  return {
    uTime: { value: 0 },
    uWind: { value: 1 },
    uTrail: { value: Array.from({ length: TRAIL_LENGTH }, () => new Vector4(0, -100, 0, 0)) },
    uTrailRadius: { value: 0.75 },
    uPetalTex: { value: null as Texture | null },
    uFlowerTex: { value: null as Texture | null },

    uKeyDir: { value: new Vector3(0, 1, 0) },
    uKeyColor: { value: new Color(0, 0, 0) },
    uBackDir: { value: new Vector3(0, 0, -1) },
    uBackColor: { value: new Color(0, 0, 0) },
    uFillDir: { value: new Vector3(0, 0, 1) },
    uFillColor: { value: new Color(0, 0, 0) },
    uSkyColor: { value: new Color(0, 0, 0) },
    uGroundColor: { value: new Color(0, 0, 0) },
    uSparkPos: { value: new Vector3() },
    uSparkColor: { value: new Vector4(0, 0, 0, 1) },
    uShadowMap: { value: null as Texture | null },
    uShadowMatrix: { value: new Matrix4() },
    uShadowInfo: { value: new Vector2(1 / 1024, 20) },
    uFinale: { value: 0 },
    uAccent: { value: new Color('#FF6B9B') },
    uCrowd: { value: 0 },
    uDew: { value: 0 },
  } satisfies Record<string, IUniform>;
}

export type SharedUniforms = ReturnType<typeof createSharedUniforms>;
