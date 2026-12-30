/* The first light and the wake it leaves. Index 0 is the spark itself. */
#include <eb_noise>
#include <eb_points>
attribute float aIndex;
uniform float uSpark;
uniform float uTime;
uniform float uPointScale;
varying float vCore;
void main() {
  float k = aIndex;
  vCore = k < 0.5 ? 1.0 : 0.0;
  float pulse = 0.88 + 0.12 * sin(uTime * 1.7);
  vec3 jitter = (hash31(k * 7.31) - 0.5) * 0.10 * smoothstep(0.0, 24.0, k);
  vec3 p = position + jitter;
  float life = pow(1.0 - k / TRAIL_POINTS, 2.0);
  vec3 warm = mix(vec3(1.0, 0.72, 0.60), vec3(1.0, 0.92, 0.82), life);
  if (vCore > 0.5) emitPoint(p, 0.62 * pulse * uPointScale, warm, uSpark);
  else emitPoint(p, (0.010 + 0.02 * hash11(k * 3.1)) * uPointScale, warm, uSpark * life * 0.75);
}
