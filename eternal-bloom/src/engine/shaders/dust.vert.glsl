/* Air. A box of motes that wraps around the camera, so there is always some between lens and subject. */
#include <eb_noise>
#include <eb_points>
attribute vec4 aSeed;
uniform float uTime;
uniform float uDust;
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform float uPointScale;
void main() {
  const vec3 box = vec3(17.0, 11.0, 17.0);
  vec3 p = aSeed.xyz * box;
  p += flow(p * 0.21, uTime * 0.3) * 0.7 + vec3(0.05, 0.035, 0.02) * uTime;
  p = mod(p - cameraPosition + box * 0.5, box) - box * 0.5;
  float fade = smoothstep(0.5, 0.36, max(abs(p.x) / box.x, max(abs(p.y) / box.y, abs(p.z) / box.z)));
  p += cameraPosition;
  fade *= smoothstep(-0.05, 0.4, p.y);
  float drift = 0.55 + 0.45 * sin(uTime * (0.3 + aSeed.w) + aSeed.x * 40.0);
  float big = step(0.92, aSeed.w);
  vec3 c = mix(vec3(0.55, 0.42, 0.48), vec3(1.0, 0.74, 0.62), aSeed.w) * (0.25 + 0.35 * length(uKeyColor));
  emitPoint(p, mix(0.010, 0.024, big) * uPointScale, c, uDust * fade * drift * mix(0.34, 0.6, big));
}
