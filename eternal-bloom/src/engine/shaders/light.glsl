#ifndef EB_LIGHT
#define EB_LIGHT
/*
 * One lighting model for everything solid in the film.
 * Key light has a real depth map. The same map measures how much material light crossed to arrive,
 * which is what drives the glow inside petals: thin edges transmit, stacked petals absorb.
 */
uniform vec3 uKeyDir;        // towards the light
uniform vec3 uKeyColor;
uniform vec3 uBackDir;
uniform vec3 uBackColor;
uniform vec3 uFillDir;       // a soft box low on the other side of the lens
uniform vec3 uFillColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uSparkPos;
uniform vec4 uSparkColor;    // rgb, reach
uniform highp sampler2D uShadowMap;
uniform mat4 uShadowMatrix;
uniform vec2 uShadowInfo;    // texel size, depth range in world units
uniform float uFinale;

/* x: visibility 0..1, y: average thickness of material towards the light, in world units */
vec2 keyVisibility(vec3 world, vec3 n) {
  vec3 p = world + n * 0.018;
  vec4 sc = uShadowMatrix * vec4(p, 1.0);
  vec3 s = sc.xyz * 0.5 + 0.5;
  if (s.x < 0.002 || s.y < 0.002 || s.x > 0.998 || s.y > 0.998) return vec2(1.0, 0.0);
  float spin = ign(gl_FragCoord.xy) * 6.2831853;
  float lit = 0.0, thick = 0.0;
  float radius = uShadowInfo.x * 3.6;
  for (int i = 0; i < SHADOW_TAPS; i++) {
    float r = sqrt((float(i) + 0.5) / float(SHADOW_TAPS)) * radius;
    float a = float(i) * 2.3999632 + spin;
    float d = texture2D(uShadowMap, s.xy + vec2(cos(a), sin(a)) * r).r;
    float gap = (s.z - d) * uShadowInfo.y;
    lit += 1.0 - smoothstep(0.012, 0.05, gap);
    thick += max(gap, 0.0);
  }
  return vec2(lit, thick) / float(SHADOW_TAPS);
}

float ggx(float nh, float rough) {
  float a = rough * rough, a2 = a * a;
  float d = nh * nh * (a2 - 1.0) + 1.0;
  return a2 / (3.14159 * d * d);
}

struct Surface {
  vec3 albedo;
  vec3 trans;        // colour of light that passed through
  float translucency;
  vec3 sheen;
  float rough, spec, ao;
};

vec3 shade(Surface m, vec3 world, vec3 n, vec3 v) {
  vec2 vis = keyVisibility(world, n * sign(dot(n, uKeyDir) + 1e-4));
  float nv = clamp(dot(n, v), 0.0, 1.0);
  float nl = dot(n, uKeyDir);

  /* Reflected key: wrapped, with red surviving longest in the penumbra. */
  vec3 wrap = vec3(0.26, 0.08, 0.11) * m.translucency;
  vec3 diff = clamp((vec3(nl) + wrap) / (1.0 + wrap), 0.0, 1.0);
  vec3 through = exp(-vis.y * vec3(1.9, 5.2, 4.2)) * m.translucency;
  vec3 keyVis = mix(vec3(vis.x), max(vec3(vis.x), through * 0.20), m.translucency);
  /* Folds hide from the key too: the map is too coarse to see a petal's thickness, so occlusion helps it. */
  float fold = mix(0.35, 1.0, smoothstep(0.0, 0.7, m.ao));
  vec3 c = m.albedo * diff * keyVis * uKeyColor * fold;

  /* Transmitted key: light striking the far side of the petal. */
  float behind = clamp(-nl * 0.85 + 0.15, 0.0, 1.0);
  float forward = pow(clamp(dot(v, -uKeyDir), 0.0, 1.0), 4.0);
  c += m.trans * (behind * (0.75 + 1.6 * forward)) * through * uKeyColor * mix(0.35, 1.0, vis.x);

  /* Back light separates the silhouette from the dark. It has no map, so occlusion stands in. */
  float bl = dot(n, uBackDir);
  float bf = pow(clamp(dot(v, -uBackDir) * 0.5 + 0.5, 0.0, 1.0), 3.0);
  float open = m.ao * m.ao;
  c += m.albedo * clamp(bl, 0.0, 1.0) * uBackColor * open;
  c += m.trans * clamp(-bl, 0.0, 1.0) * m.translucency * uBackColor * open * (0.4 + bf);

  /* Ambient: cool above, wine below. Folded petals bounce their own colour back at themselves. */
  vec3 amb = mix(uGroundColor, uSkyColor, n.y * 0.5 + 0.5);
  vec3 bounce = m.albedo * mix(m.albedo * 2.2 + 0.12, vec3(1.0), m.ao);
  c += bounce * amb * m.ao;

  /* Soft box opposite the key: raking, so folds on the shadow side still have two sides. */
  float fl = clamp(dot(n, uFillDir) * 0.72 + 0.28, 0.0, 1.0);
  c += m.albedo * uFillColor * fl * fl * m.ao * mix(0.3, 1.0, m.ao);

  /* Velvet: retro-reflective fuzz at grazing angles. */
  float fuzz = pow(1.0 - nv, 3.2);
  c += m.sheen * fuzz * m.ao * (uKeyColor * (0.25 + 0.75 * vis.x) * clamp(nl * 0.5 + 0.5, 0.0, 1.0) * 0.55 + uBackColor * 0.35 * clamp(bl * 0.5 + 0.5, 0.0, 1.0) + amb * 0.8);

  /* Broad, quiet highlight. */
  vec3 h = normalize(uKeyDir + v);
  c += m.spec * ggx(clamp(dot(n, h), 0.0, 1.0), m.rough) * clamp(nl, 0.0, 1.0) * vis.x * uKeyColor;
  vec3 hb = normalize(uBackDir + v);
  c += m.spec * 0.6 * ggx(clamp(dot(n, hb), 0.0, 1.0), m.rough) * clamp(bl, 0.0, 1.0) * uBackColor * open;

  /* The spark: a small warm lamp that travels through the scene. */
  vec3 toSpark = uSparkPos - world;
  float d2 = dot(toSpark, toSpark);
  vec3 ls = toSpark * inversesqrt(d2 + 1e-4);
  float fall = 1.0 / (1.0 + d2 * uSparkColor.w);
  float sl = dot(n, ls);
  c += uSparkColor.rgb * fall * (m.albedo * clamp((sl + 0.35) / 1.35, 0.0, 1.0) + m.trans * m.translucency * clamp(-sl, 0.0, 1.0) * 0.8 + m.sheen * fuzz * 0.25) * mix(0.35, 1.0, m.ao);
  return c;
}
#endif
