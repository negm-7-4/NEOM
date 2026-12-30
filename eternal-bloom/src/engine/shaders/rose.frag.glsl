#include <eb_noise>
#include <eb_petal>
#include <eb_light>
uniform vec3 uAccent;
uniform float uDew;
uniform float uCrowd;      // 0: the first rose alone, 1: packed among others
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vInfo;
varying float vGlow;
varying float vLocalY;
flat varying int vFlower;
flat varying int vKind;

/* One drop per cell at most. xy: position inside the drop, z: its height there, w: 1 where there is a drop. */
vec4 dewDrop(vec2 q, float seed) {
  vec2 id = floor(q);
  float chance = hash21(id + seed * 57.0);
  float born = smoothstep(chance, chance + 0.35, uDew * 1.35);
  if (chance > 0.34 || born <= 0.0) return vec4(0.0);
  vec2 offset = (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.5;
  float size = mix(0.07, 0.24, pow(hash21(id + 11.3 + seed), 2.2)) * born;
  vec2 d = (fract(q) - 0.5 - offset) / size;
  float l = dot(d, d);
  return l < 1.0 ? vec4(d, sqrt(1.0 - l), 1.0) : vec4(0.0);
}

void main() {
  float layer = vInfo.x, seed = vInfo.y;
  float solidity = petalSolidity(vUv, seed, layer, vInfo.z);
  if (solidity < 0.0) discard;

  vec4 deepT = texelFetch(uFlowerTex, ivec2(3, vFlower), 0);
  vec4 midT = texelFetch(uFlowerTex, ivec2(4, vFlower), 0);
  vec4 edgeT = texelFetch(uFlowerTex, ivec2(5, vFlower), 0);

  vec3 v = normalize(cameraPosition - vWorld);
  float inner = gl_FrontFacing ? 1.0 : 0.0;
  vec3 n = normalize(vNormalW) * (inner * 2.0 - 1.0);

  /* Veins fan out from the claw. They tint, and they tilt the normal just enough to break the highlight. */
  float fan = vUv.x * (7.0 + 9.0 * vUv.y);
  float vein = (vnoise(vec2(fan * 1.7 + seed * 70.0, vUv.y * 2.2)) - 0.5) * (0.35 + 0.65 * smoothstep(1.0, 0.25, vUv.y));
  float fine = vnoise(vec2(fan * 9.0 + seed * 30.0, vUv.y * 5.0)) - 0.5;
  vec3 tangent = normalize(cross(n, vec3(0.13, 1.0, 0.07)));
  n = normalize(n + tangent * (vein * 0.05 + fine * 0.035));

  float v1 = vUv.y;
  float margin = smoothstep(0.62, 1.0, max(v1, abs(vUv.x) * smoothstep(0.2, 0.8, v1)));
  float blotch = vnoise(vWorld.xz * 3.0 + seed * 9.0) - 0.5;

  vec3 albedo = mix(deepT.rgb, midT.rgb, smoothstep(0.26, 1.0, v1 + blotch * 0.16));
  albedo = mix(albedo, edgeT.rgb, margin * margin * (0.42 + 0.36 * layer) + vein * 0.05);
  albedo = mix(albedo, midT.rgb * 0.5 + edgeT.rgb * 0.5, (1.0 - inner) * 0.35);   // paler reverse
  albedo *= 1.0 + vein * 0.10 + fine * 0.05 + (seed - 0.5) * 0.16;
  albedo = mix(albedo, deepT.rgb, (1.0 - layer) * 0.28 * (1.0 - margin * 0.5));   // the heart is richer
  albedo = max(albedo, 0.0);

  float depthIn = pow(smoothstep(0.10, 1.0, v1), 1.6);
  float ao = mix(inner > 0.5 ? 0.05 : 0.16, 1.0, depthIn);
  ao *= mix(0.42, 1.0, smoothstep(0.0, 0.55, layer + v1 * 0.2));
  ao *= mix(1.0, smoothstep(-0.05, 0.62, vLocalY), uCrowd * 0.85);

  Surface m;
  m.albedo = albedo;
  m.trans = mix(midT.rgb, edgeT.rgb, 0.25 + 0.45 * margin) * vec3(1.15, 0.62, 0.74) * (1.0 + vein * 0.28);
  m.translucency = edgeT.w * mix(0.45, 1.0, v1);
  m.sheen = mix(midT.rgb, edgeT.rgb, 0.6) * 0.85;
  m.rough = 0.52 + fine * 0.12;
  m.spec = 0.028;
  m.ao = ao;

  if (vKind == 1) {   // sepals
    vec3 green = mix(vec3(0.030, 0.062, 0.030), vec3(0.075, 0.115, 0.050), v1) * (1.0 + vein * 0.4);
    m.albedo = mix(green, vec3(0.12, 0.05, 0.05), smoothstep(0.7, 1.0, v1) * 0.4);
    m.trans = vec3(0.10, 0.17, 0.05);
    m.translucency = 0.35;
    m.sheen = vec3(0.10, 0.14, 0.11);
    m.ao = mix(0.4, 1.0, v1);
  }

  vec3 c = shade(m, vWorld, n, v);

#ifdef DEW
  /* Dew: each drop is a small lens. It darkens the side facing the light, glows on the other, and holds one hard glint. */
  if (vKind == 0 && uDew > 0.0 && inner > 0.5) {
    vec2 q = vec2(vUv.x * 0.62, v1) * 11.0;
    vec4 drop = dewDrop(q, seed);
    if (drop.w > 0.0) {
      vec3 px = dFdx(vWorld), py = dFdy(vWorld);
      vec2 qx = dFdx(q), qy = dFdy(q);
      vec3 tx = normalize(px * qy.y - py * qx.y + 1e-7), ty = normalize(py * qx.x - px * qy.x + 1e-7);
      vec3 dn = normalize(tx * drop.x + ty * drop.y + n * (drop.z + 0.25));
      float lens = dot(normalize(tx * drop.x + ty * drop.y + n * 0.001), uKeyDir) * (1.0 - drop.z);
      c *= mix(1.05, 0.55, clamp(lens, 0.0, 1.0)) + 0.9 * clamp(-lens, 0.0, 1.0);
      float seen = keyVisibility(vWorld, n).x;
      float glint = pow(clamp(dot(dn, normalize(uKeyDir + v)), 0.0, 1.0), 260.0);
      float back = pow(clamp(dot(dn, normalize(uBackDir + v)), 0.0, 1.0), 180.0);
      c += (uKeyColor * glint * 3.4 * max(seen, 0.12) + uBackColor * back * 1.6 + uSkyColor * pow(1.0 - drop.z, 3.0) * 0.5) * mix(0.3, 1.0, ao);
    }
  }
#endif

  /* Hover and touch: light held between the petals, strongest in the folds. */
  float held = vGlow * (0.30 + 0.70 * (1.0 - ao)) + vInfo.w * 0.10;
  c += midT.rgb * edgeT.rgb * held * 1.1;

  /* The finale: the whole bouquet lit from within, heart outward. */
  float heart = exp(-dot(vWorld - uSparkPos, vWorld - uSparkPos) * 0.10);
  c += uFinale * m.trans * m.translucency * (0.07 + 0.95 * heart) * mix(1.0, 0.30, smoothstep(0.15, 0.95, v1));

  /* Skin forming over light. */
  float rim = 1.0 - smoothstep(0.0, 0.075, solidity);
  c += uAccent * rim * rim * 1.6 * (1.0 - smoothstep(0.96, 1.0, vInfo.z));

  gl_FragColor = vec4(c, 1.0);
}
