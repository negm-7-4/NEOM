/*
 * Half-resolution bokeh gather on a golden-angle spiral. Samples behind the focus point cannot bleed
 * over something sharper in front of them. Alpha carries how much blurred foreground covers this
 * pixel, so soft petals close to the lens spread over the sharp bouquet instead of being cut out.
 */
#include <eb_noise>
uniform sampler2D uColor;
uniform highp sampler2D uDepth;
uniform vec2 uTexel;
uniform vec4 uLens;     // near, far, focus distance, aperture
uniform float uMaxCoc;  // pixels at this resolution
varying vec2 vUv;

float viewZ(vec2 uv) {
  float d = texture2D(uDepth, uv).r * 2.0 - 1.0;
  return 2.0 * uLens.x * uLens.y / (uLens.y + uLens.x - d * (uLens.y - uLens.x));
}
float coc(float z) { return clamp((1.0 / uLens.z - 1.0 / z) * uLens.w, -1.0, 1.0) * uMaxCoc; }

void main() {
  float z0 = viewZ(vUv);
  float c0 = coc(z0);
  float size0 = abs(c0);
  vec3 sum = texture2D(uColor, vUv).rgb;
  float total = 1.0, front = 0.0;
  float spin = ign(gl_FragCoord.xy) * 6.2831853;
  for (int i = 1; i <= DOF_TAPS; i++) {
    float r = sqrt(float(i) / float(DOF_TAPS)) * uMaxCoc;
    float a = float(i) * 2.3999632 + spin;
    vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uTexel;
    float z = viewZ(uv);
    float c = coc(z);
    float size = abs(c);
    if (z > z0) size = min(size, size0 * 2.0);
    float m = smoothstep(r - 1.0, r + 1.0, size);
    vec3 s = min(texture2D(uColor, uv).rgb, vec3(12.0));
    sum += mix(sum / total, s, m);
    front += (c < -0.5 && z < z0 - 0.05) ? m : 0.0;
    total += 1.0;
  }
  float cover = max(smoothstep(0.4, 1.6, size0), clamp(front * 2.2 / float(DOF_TAPS), 0.0, 1.0));
  gl_FragColor = vec4(sum / total, cover);
}
