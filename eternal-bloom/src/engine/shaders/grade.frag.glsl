/* Print: bloom, exposure, a filmic curve that lets bright pinks roll to cream instead of neon, vignette, grain. */
#include <eb_noise>
uniform sampler2D uColor;
uniform sampler2D uBloom;
uniform float uBloomAmount;
uniform float uExposure;
uniform float uVignette;
uniform float uFade;
uniform float uSeed;
uniform float uAspect;
varying vec2 vUv;

vec3 agxCurve(vec3 x) {
  vec3 x2 = x * x, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agx(vec3 c) {
  const mat3 inset = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 outset = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  c = inset * max(c, vec3(1e-6));
  c = (clamp(log2(c), -12.47393, 4.026069) + 12.47393) / 16.5;
  c = agxCurve(c);
  /* The grade itself: deeper blacks, a touch of warmth in the lights. */
  c = pow(max(c, 0.0), vec3(1.30, 1.36, 1.33));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = l + (c - l) * 1.13;
  return clamp(outset * c, 0.0, 1.0);
}
void main() {
  vec3 c = texture2D(uColor, vUv).rgb;
  c += texture2D(uBloom, vUv).rgb * uBloomAmount;
  vec2 q = (vUv - 0.5) * vec2(mix(1.0, uAspect, 0.35), 1.0);
  c *= 1.0 - uVignette * smoothstep(0.18, 0.95, length(q) * 1.25);
  c = agx(c * uExposure * uFade);
  /* Grain doubles as dither: the darks have so few code values that without it they band. */
  float g = hash21(gl_FragCoord.xy + fract(uSeed) * 311.7) + hash21(gl_FragCoord.xy + 71.3 + fract(uSeed * 1.7) * 173.3) - 1.0;
  float l = dot(c, vec3(0.3, 0.6, 0.1));
  c += g * mix(1.1 / 255.0, 4.2 / 255.0, smoothstep(0.0, 0.25, l) * (1.0 - l * 0.6));
  gl_FragColor = vec4(c, 1.0);
}
