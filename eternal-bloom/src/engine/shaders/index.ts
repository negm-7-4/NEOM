import { ShaderChunk } from 'three';
import backdrop from './backdrop.glsl?raw';
import light from './light.glsl?raw';
import noise from './noise.glsl?raw';
import petal from './petal.glsl?raw';
import points from './points.glsl?raw';

/** Registers the shared GLSL so materials can write `#include <eb_petal>` like any three.js chunk. */
export function registerChunks(): void {
  const chunks = ShaderChunk as unknown as Record<string, string>;
  chunks.eb_noise = noise;
  chunks.eb_petal = petal;
  chunks.eb_light = light;
  chunks.eb_backdrop = backdrop;
  chunks.eb_points = points;
}
