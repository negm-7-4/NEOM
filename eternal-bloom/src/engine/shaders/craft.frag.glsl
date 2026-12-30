#include <eb_noise>
#include <eb_light>
uniform vec3 uAccent;
uniform float uReveal;
uniform float uTime;
#ifdef TAG
uniform sampler2D uTagMap;
#endif
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vTangentW;
varying vec3 vTint;
varying vec3 vCraft;

/*
 * Handled paper keeps every crease it was given: flat facets meeting at sharp, slightly worn ridges.
 * Voronoi cells give the facets, each with its own tilt. xy: tilt, z: 0 on a ridge, 1 inside a facet.
 */
vec3 creases(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  float near = 8.0, next = 8.0;
  vec2 tilt = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 h = vec2(hash21(cell + g), hash21(cell + g + 19.7));
      vec2 d = g + 0.15 + 0.7 * h - f;
      float l = dot(d, d);
      if (l < near) { next = near; near = l; tilt = h.yx - 0.5 + d * 0.35; }
      else next = min(next, l);
    }
  }
  return vec3(tilt, smoothstep(0.0, 0.14, sqrt(next) - sqrt(near)));
}

void main() {
  float front = vCraft.x;
#ifdef FLARE
  front += (vnoise(vUv * vec2(26.0, 12.0) + vCraft.z * 40.0) - 0.5) * 0.10;
#endif
  if (front < 0.0) discard;

  vec3 v = normalize(cameraPosition - vWorld);
  vec3 n = normalize(vNormalW);
  float facing = gl_FrontFacing ? 1.0 : -1.0;
  n *= facing;
  vec3 extra = vec3(0.0);
  Surface m;
  m.albedo = vTint; m.trans = vTint; m.translucency = 0.0;
  m.sheen = vTint * 0.3; m.rough = 0.6; m.spec = 0.03; m.ao = 1.0;

  /* Everything below the dome lives in its shade. */
  float under = smoothstep(0.2, 2.4, length(vWorld.xz)) * 0.75 + 0.25;

#if defined(STEM)
  float ridge = vnoise(vec2(vUv.x * 14.0, vUv.y * 6.0 + vCraft.z * 30.0));
  m.albedo *= 0.75 + 0.5 * ridge;
  m.trans = vTint * vec3(1.2, 1.4, 0.6);
  m.translucency = 0.18;
  m.spec = 0.05; m.rough = 0.42;
  m.ao = mix(0.55, 1.0, smoothstep(1.6, 0.6, vWorld.y));
#elif defined(LEAF)
  float x = abs(vUv.x * 2.0 - 1.0);
  float slant = vUv.y * 9.0 - x * 2.6;
  float rib = 1.0 - smoothstep(0.0, 0.05, x);
  float side = 1.0 - smoothstep(0.02, 0.16, abs(fract(slant) - 0.5));
  float cell = vnoise(vUv * vec2(70.0, 90.0) + vCraft.z * 50.0);
  n = normalize(n + normalize(vTangentW) * (fract(slant) - 0.5) * 0.24 * (1.0 - rib));
  m.albedo = vTint * (0.78 + 0.35 * cell);
  m.albedo = mix(m.albedo, vTint * vec3(1.9, 1.75, 1.4), max(rib * 0.7, side * 0.28 * (1.0 - x)));
  m.albedo = mix(m.albedo, vec3(0.16, 0.03, 0.05), smoothstep(0.86, 1.0, x) * 0.42);   // rose leaves redden at the margin
  if (facing < 0.0) m.albedo = mix(m.albedo, vec3(0.16, 0.20, 0.16), 0.35);
  m.trans = vec3(0.16, 0.24, 0.05);
  m.translucency = 0.5;
  m.sheen = vec3(0.10, 0.13, 0.12);
  m.spec = 0.10; m.rough = 0.38 + 0.12 * cell;
  m.ao = mix(0.22, 1.0, smoothstep(0.1, 0.85, vUv.y));
#elif defined(BLOSSOM)
  m.trans = vec3(0.7, 0.62, 0.66) * step(0.3, vTint.b);
  m.translucency = 0.7;
  m.albedo *= mix(0.7, 1.0, vUv.y);
  m.ao = 0.9;
#elif defined(PAPER)
  float fiber = vnoise(vUv * vec2(420.0, 90.0)) * 0.6 + vnoise(vUv * vec2(90.0, 300.0)) * 0.4;
  float grain = vnoise(vUv * vec2(46.0, 15.0) + vCraft.z * 30.0) - 0.5;
  vec3 along = normalize(vTangentW), side = cross(n, along);
  vec2 sheet = vec2(vUv.x * 11.0, vUv.y * 5.0) + vCraft.z * 40.0 + vnoise(vUv * 9.0) * 0.12;
  vec3 big = creases(sheet), small = creases(sheet * vec2(2.7, 2.3) + 5.0);
  float worked = smoothstep(0.05, 0.45, vUv.y);
  n = normalize(n + (along * big.y + side * big.x) * 0.36 * worked + (along * small.y + side * small.x) * 0.17 + along * grain * 0.08);
  float worn = max((1.0 - big.z) * worked, (1.0 - small.z) * 0.45);
  m.albedo = vTint * (0.86 + 0.28 * fiber) * (1.0 + worn * 0.24);
  float hem = smoothstep(0.980, 0.984, vUv.y);
  m.albedo = mix(m.albedo, vec3(0.62, 0.42, 0.29), hem);   // champagne foil at the cut edge
  m.spec = mix(0.05, 0.12, hem); m.rough = mix(0.50, 0.40, hem);
  m.sheen = vTint * 1.2;
  m.ao = mix(0.5, 1.0, smoothstep(0.0, 1.4, abs(vWorld.y - 1.95))) * mix(0.86, 1.0, small.z);
  if (facing < 0.0) m.ao *= mix(0.3, 1.0, smoothstep(2.8, 5.0, vWorld.y));
#elif defined(TISSUE)
  float fiber = vnoise(vUv * vec2(240.0, 120.0));
  float crumple = vnoise(vUv * vec2(34.0, 17.0) + vCraft.z * 9.0) - 0.5;
  vec3 along = normalize(vTangentW), side = cross(n, along);
  vec2 sheet = vec2(vUv.x * 13.0, vUv.y * 6.0) + vCraft.z * 40.0 + vnoise(vUv * 11.0) * 0.15;
  vec3 big = creases(sheet), small = creases(sheet * 2.6 + 5.0);
  n = normalize(n + (along * big.y + side * big.x) * 0.55 + (along * small.y + side * small.x) * 0.28 + along * crumple * 0.25);
  float worn = max(1.0 - big.z, (1.0 - small.z) * 0.5);
  m.albedo = vTint * (0.82 + 0.25 * fiber) * (1.0 + worn * 0.16);
  m.trans = vTint * vec3(0.90, 0.74, 0.68) * (1.0 - worn * 0.30);   // two layers thick along a crease
  m.translucency = 0.55;
  m.sheen = vTint * 0.25;
  m.ao = mix(0.16, 1.0, smoothstep(2.7, 4.9, vWorld.y + crumple * 0.3));
#elif defined(SATIN)
  vec3 t = normalize(vTangentW);
  vec3 h = normalize(uKeyDir + v);
  vec3 hb = normalize(uBackDir + v);
  float weave = vnoise(vUv * vec2(24.0, 900.0));
  float th = dot(t, h), tb = dot(t, hb);
  float band = pow(sqrt(max(1.0 - th * th, 0.0)), 28.0) * smoothstep(-0.2, 0.5, dot(n, uKeyDir));
  float bandB = pow(sqrt(max(1.0 - tb * tb, 0.0)), 22.0) * smoothstep(-0.2, 0.5, dot(n, uBackDir));
  float vis = keyVisibility(vWorld, n).x;
  extra = vTint * (band * uKeyColor * 0.55 * vis + bandB * uBackColor * 0.42 + pow(clamp(1.0 - abs(dot(t, normalize(v + vec3(0.0, 0.35, 0.0)))), 0.0, 1.0), 3.0) * uFillColor * 0.9) * (0.85 + 0.3 * weave);
  m.albedo = vTint * 0.62 * (0.93 + 0.14 * weave);
  m.trans = vTint * vec3(1.0, 0.86, 0.74);
  m.translucency = 0.16;
  m.sheen = vTint * 0.5;
  m.ao = mix(0.6, 1.0, smoothstep(0.0, 0.12, min(vUv.x, 1.0 - vUv.x) + 0.05));
#elif defined(TAG)
  vec2 q = (vUv - 0.5) * vec2(1.0, 0.606);
  vec2 d = abs(q) - vec2(0.5, 0.303) + 0.035;
  if (length(max(d, 0.0)) > 0.035) discard;
  if (length(q - vec2(0.0, 0.232)) < 0.018) discard;
  m.albedo = texture2D(uTagMap, vUv).rgb;
  if (facing < 0.0) m.albedo = vec3(0.70, 0.58, 0.45);
  m.trans = m.albedo;
  m.translucency = 0.15;
  m.sheen = vec3(0.05);
#endif

  vec3 c = shade(m, vWorld, n, v) + extra;
  c += uFinale * m.trans * (0.05 + 0.05 * m.translucency) * exp(-max(4.4 - vWorld.y, 0.0) * 0.5);
#ifdef BLOSSOM
  /* At the end every small flower remembers it was a point of light. */
  c += uFinale * vec3(1.0, 0.86, 0.80) * step(0.3, vTint.b) * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 1.1 + floor(dot(floor(vWorld * 7.0), vec3(3.0, 5.0, 7.0))) * 1.7), 3.0)) * 0.7;
#endif

#ifndef UNFOLD
  float rim = 1.0 - smoothstep(0.0, EDGE, front);
  c += uAccent * rim * rim * 1.8 * (1.0 - smoothstep(0.98, 1.0, uReveal));
#else
  c += uAccent * 0.5 * pow(1.0 - vCraft.y, 2.0);
#endif
  gl_FragColor = vec4(c, 1.0);
}
