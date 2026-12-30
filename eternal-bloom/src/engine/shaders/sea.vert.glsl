/*
 * The night answers. Lights resting on the water, and stars above it, each with its reflection. One wave
 * leaves the foot of the bouquet and wakes them in order of distance, out to the horizon. Distances are
 * logarithmic, so the field stays evenly dense in perspective and the wave seems to gather speed.
 */
#include <eb_noise>
#include <eb_points>
attribute vec4 aSeed;     // order along the wave, angle, two free values
attribute vec2 aKind;     // 0 water light, 1 star; 0 itself, 1 its reflection
uniform float uTime;
uniform float uSea;
uniform float uWaterY;
uniform vec4 uTouch;      // x, z, age, strength: a ring of light spreading from where the water was touched
varying vec2 vStretch;    // half-width and half-height of the shape inside the sprite

/* Like emitPoint, with a third of the lens blur: soft enough to sit behind the subject, sharp enough to stay a light. */
void emitLight(vec3 world, float size, vec3 colour, float alpha) {
  vec4 mv = viewMatrix * vec4(world, 1.0);
  float z = -mv.z;
  gl_Position = projectionMatrix * mv;
  float px = size * projectionMatrix[1][1] * uViewport.y * 0.5 / max(z, 0.05);
  float coc = abs(clamp((1.0 / uLens.z - 1.0 / max(z, 0.05)) * uLens.w, -1.0, 1.0)) * uCocPixels * 0.62;
  float base = max(px, 1.15);
  float total = min(sqrt(base * base + coc * coc), uViewport.y * 0.02);
  vColor = vec4(colour, alpha * pow(base / total, 1.2) * min(px / 1.15, 1.0));
  vShape = vec2(smoothstep(1.6, 4.0, total / base), z);
  gl_PointSize = total * 2.6;
  if (vColor.a < 0.0012 || z < 3.0)   // nothing this close to the lens belongs to the horizon
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}

void main() {
  float mirrored = aKind.y;
  float order = aSeed.x;
  vec3 world, colour;
  float size, light;
  vStretch = vec2(1.0);

  if (aKind.x < 0.5) {
    float r = 5.6 * pow(46.0, pow(order, 0.68));
    float a = aSeed.y * 6.2831853;
    float bob = sin(uTime * (0.35 + aSeed.z * 0.4) + aSeed.w * 40.0);
    a += sin(uTime * 0.03 + aSeed.w * 20.0) * 0.6 / r;
    world = vec3(cos(a) * r, uWaterY + 0.07 + 0.015 * bob, sin(a) * r);
    size = mix(0.034, 0.068, aSeed.z * aSeed.z) * (1.0 + 1.6 * order * order);
    colour = mix(vec3(1.0, 0.50, 0.24), vec3(1.0, 0.30, 0.42), aSeed.w * aSeed.w);
    light = mix(0.35, 2.4, aSeed.z * aSeed.z * aSeed.z) * (0.78 + 0.22 * sin(uTime * (0.7 + aSeed.w) + aSeed.z * 50.0));
    light *= smoothstep(1.02, 0.90, order);
    if (mirrored > 0.5) {
      /* The image lies on the surface, a little nearer the eye, and small waves pull it into a column. */
      vec2 near = normalize(cameraPosition.xz - world.xz);
      world = vec3(world.x + near.x * (0.10 + 0.016 * r), uWaterY + 0.02, world.z + near.y * (0.10 + 0.016 * r));
      size *= 4.2;
      light *= 0.13;
      vStretch = vec2(0.34, 1.0);
    }
  } else {
    float up = mix(0.015, 0.95, pow(aSeed.y, 1.6));
    float a = aSeed.z * 6.2831853;
    vec3 dir = vec3(cos(a) * sqrt(1.0 - up * up), up, sin(a) * sqrt(1.0 - up * up));
    float glint = pow(aSeed.w, 7.0);
    colour = mix(vec3(0.78, 0.80, 1.0), vec3(1.0, 0.80, 0.72), fract(aSeed.w * 13.0));
    light = mix(0.5, 3.0, glint) * (0.7 + 0.3 * sin(uTime * (0.5 + aSeed.w * 1.6) + aSeed.z * 90.0)) * smoothstep(0.0, 0.10, up);
    size = mix(0.055, 0.12, glint);
    world = cameraPosition + dir * 80.0;
    order = 0.72 + 0.28 * aSeed.y;
    if (mirrored > 0.5) {
      float reach = (cameraPosition.y - uWaterY) / dir.y;
      world = cameraPosition + vec3(dir.x, -dir.y, dir.z) * min(reach, 80.0) * 0.999;
      light *= 0.30 * step(reach, 70.0) * smoothstep(3.0, 6.0, length(world.xz));
      size *= reach / 80.0 * 1.6;
      vStretch = vec2(0.55, 1.0);
    }
  }

  float t = uSea * 1.18 - order;
  float lit = smoothstep(0.0, 0.10, t);
  float crest = lit * exp(-max(t, 0.0) * 13.0);      // the wave itself is brighter than what it leaves behind
  if (aKind.x < 0.5 && uTouch.w > 0.0) {
    float reach = length(world.xz - uTouch.xy), front = uTouch.z * (4.0 + uTouch.z * 2.2);
    float ring = exp(-pow((reach - front) / (0.7 + front * 0.09), 2.0)) * uTouch.w;
    light *= 1.0 + 5.0 * ring;
    size *= 1.0 + 0.7 * ring;
  }
  emitLight(world, size, colour * (1.0 + 2.6 * crest), light * lit);
  gl_Position.z = min(gl_Position.z, gl_Position.w * 0.9999);
  vShape.y = min(vShape.y, 85.0);
}
