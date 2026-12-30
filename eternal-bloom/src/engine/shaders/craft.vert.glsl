#include <eb_noise>
attribute vec3 aTangent;
attribute vec3 aPivot;
attribute vec3 aTint;
attribute vec3 aCraft;   // grow, flex, seed
uniform float uReveal;
uniform float uTime;
uniform float uWind;
uniform vec4 uTrail[TRAIL];
uniform float uTrailRadius;
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vTangentW;
varying vec3 vTint;
varying vec3 vCraft;     // distance behind the growing front, unfold, seed

void main() {
  float grow = aCraft.x, flex = aCraft.y, seed = aCraft.z;
  vec3 p = position;
  float unfold = 1.0;
#ifdef UNFOLD
  float w = 0.45;
  unfold = clamp((uReveal * (1.0 + w) - grow) / w, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - unfold, 3.0);
  if (unfold <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  p = mix(aPivot, p, e);
  vCraft.x = 1.0;
#else
  vCraft.x = uReveal * 1.04 - grow;
#endif
#ifdef FLARE
  /* Paper starts closed around the stems and relaxes open. */
  float settle = smoothstep(0.0, 0.42, vCraft.x);
  p.xz = mix(mix(aPivot.xz, p.xz, 0.55), p.xz, settle);
#endif

  float t = uTime;
  vec3 sway = vec3(sin(t * 0.7 + p.y * 1.3 + seed * 12.0) + 0.5 * sin(t * 1.63 + p.x * 2.0), 0.35 * sin(t * 0.9 + seed * 30.0), cos(t * 0.6 + p.y * 1.7 + seed * 17.0) + 0.5 * cos(t * 1.41 + p.z * 2.0));
  p += sway * flex * uWind;
  for (int i = 0; i < TRAIL; i++) {
    vec3 d = p - uTrail[i].xyz;
    p += d * uTrail[i].w * exp(-dot(d, d) / (uTrailRadius * uTrailRadius)) * min(flex * 5.0, 0.35);
  }

  vUv = uv;
  vWorld = p;
  vNormalW = normal;
  vTangentW = aTangent;
  vTint = aTint;
  vCraft.y = unfold;
  vCraft.z = seed;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
