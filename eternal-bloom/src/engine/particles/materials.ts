import { AdditiveBlending, ShaderMaterial, type IUniform } from 'three';
import type { PointUniforms } from '../render/Pipeline';

/** Common setup for light: additive, never writes depth, tested against solids by hand or by the GPU. */
export function pointMaterial(
  vertexShader: string,
  fragmentShader: string,
  points: PointUniforms,
  uniforms: Record<string, IUniform>,
  defines: Record<string, number | string> = {},
): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { ...points, ...uniforms },
    defines,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    depthTest: points.uManualDepth.value < 0.5,
  });
}
