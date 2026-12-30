#ifndef EB_PETAL
#define EB_PETAL
/*
 * The rose, as one function.
 *
 * Every representation reads petals through petalPoint(): the lit mesh, the shadow pass and the
 * particles that assemble into it. A particle sent to (petal, u, v) therefore lands exactly on the
 * living surface, while the flower is opening, breathing or being pushed by the pointer.
 *
 * uPetalTex   one row per petal   [theta, layer, width, length] [r0, y0, lean, curl] [seed, ruffle, roll, cup] [leanClosed, flower, kind, twist]
 * uFlowerTex  one row per flower  [pos, scale] [quat] [open, gather, solid, glow] [deep, hue jitter] [mid, seed] [edge, translucency]
 */
uniform highp sampler2D uPetalTex;
uniform highp sampler2D uFlowerTex;
uniform float uTime;
uniform float uWind;
uniform vec4 uTrail[TRAIL];   // where the pointer has been: xyz, strength
uniform float uTrailRadius;

struct Petal {
  float theta, layer, width, len;
  float r0, y0, lean, curl;
  float seed, ruffle, roll, cup;
  float leanClosed, twist;
  int flower, kind;
};
struct Flower {
  vec3 pos; float scale;
  vec4 quat;
  float open, gather, solid, glow;
};

Petal readPetal(int id) {
  vec4 a = texelFetch(uPetalTex, ivec2(0, id), 0);
  vec4 b = texelFetch(uPetalTex, ivec2(1, id), 0);
  vec4 c = texelFetch(uPetalTex, ivec2(2, id), 0);
  vec4 d = texelFetch(uPetalTex, ivec2(3, id), 0);
  return Petal(a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w, c.x, c.y, c.z, c.w, d.x, d.w, int(d.y + 0.5), int(d.z + 0.5));
}
Flower readFlower(int id) {
  vec4 a = texelFetch(uFlowerTex, ivec2(0, id), 0);
  vec4 b = texelFetch(uFlowerTex, ivec2(1, id), 0);
  vec4 c = texelFetch(uFlowerTex, ivec2(2, id), 0);
  return Flower(a.xyz, a.w, b, c.x, c.y, c.z, c.w);
}

vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }

/* Angle of the petal's spine from vertical: 0 stands up, PI/2 lies flat, beyond that it rolls back. */
float spineAngle(Petal p, float v, float open) {
  float mid = mix(p.leanClosed, p.lean, open);
  float base = mix(0.22, 1.32, pow(p.layer, 0.72));
  float a = mix(base, mid, smoothstep(0.0, 0.42, v));
  float tip = smoothstep(0.45, 1.0, v);
  return a + mix(p.curl * 0.12, p.curl, open) * tip * tip;
}

/*
 * Where (u, v) falls on the flat petal: x is the lateral position in units of its width, y the distance
 * along the spine. The upper half maps the square grid onto a disc, so the lip is one continuous curve
 * and the grid never collapses to a point there. Sepals taper to a tip instead.
 */
vec2 petalShape(Petal p, vec2 uv) {
  float u = uv.x, v = uv.y;
  float claw = mix(0.30, 1.0, smoothstep(0.0, 0.55, v));
  if (p.kind == 1) return vec2(u * mix(0.5, 1.0, smoothstep(0.0, 0.3, v)) * pow(max(1.0 - v, 0.0), 0.75) * 1.3, v);
  const float SHOULDER = 0.40;
  float t = max(v - SHOULDER, 0.0) / (1.0 - SHOULDER);
  float wander = 1.0 + 0.045 * sin(v * 6.0 + p.seed * 40.0) * v;
  float x = u * claw * wander * sqrt(1.0 - 0.47 * t * t);
  float y = v < SHOULDER ? v : SHOULDER + (1.0 - SHOULDER) * t * sqrt(1.0 - 0.47 * u * u);
  /* Some lips come to the faintest point, others dip; one shoulder always sits a little higher. */
  float character = fract(p.seed * 17.3) * 0.085 - 0.03;
  y += t * t * (character * exp(-u * u * 9.0) + 0.04 * u * sin(p.seed * 31.0));
  return vec2(x, y);
}

vec3 petalPoint(Petal p, vec2 uv, float open) {
  vec2 shape = petalShape(p, uv);
  float u = uv.x, v = shape.y;
  float reach = p.len;
  /* In the bud the inner petals wait below the outer ones, which close to a point over them. */
  reach *= mix(0.62 + 0.42 * p.layer, 1.0, clamp(open * 1.6, 0.0, 1.0));

  float r = p.r0, y = p.y0;
  float dv = v / 6.0;
  for (int i = 0; i < 6; i++) {
    float a = spineAngle(p, (float(i) + 0.5) * dv, open);
    r += sin(a) * dv * reach;
    y += cos(a) * dv * reach;
  }
  float a = spineAngle(p, v, open);
  vec2 inward = vec2(-cos(a), sin(a)); // in the (radius, height) plane, towards the heart of the flower

  float w = p.width * mix(0.30, 1.0, smoothstep(0.0, 0.55, v));
  float s = p.width * shape.x;

  /* Lateral cup: inner petals wrap the axis completely, outer petals flatten as they open. */
  float k = mix(1.0, p.cup, open * smoothstep(0.1, 0.8, v)) / max(r, 0.055);
  k = min(k, 2.75 / max(w, 0.02));
  float ang = s * k;
  float lat = abs(k) > 1e-4 ? sin(ang) / k : s;
  float lift = abs(k) > 1e-4 ? (1.0 - cos(ang)) / k : 0.0;

  /* Edges roll outward as the petal matures: this is what draws the pointed corners of an open rose. */
  float edge = smoothstep(0.42, 1.0, abs(u)) * smoothstep(0.22, 0.95, uv.y);
  lift -= p.roll * mix(0.15, 1.0, open) * edge * edge * w;
  lat *= 1.0 - 0.10 * p.roll * edge * open;

  /* Each petal tucks one side under its neighbour. */
  lift -= u * p.twist * smoothstep(0.05, 0.5, v);

  /* Slow undulation of the margin plus finer crinkle. */
  float margin = v * v * (0.35 + 0.65 * abs(u));
  float phase = uTime * 0.45 * uWind + p.seed * 50.0;
  lift += p.ruffle * margin * (sin(u * 3.1 + p.seed * 23.0 + 0.35 * sin(phase)) + 0.45 * sin(u * 7.3 - v * 4.0 + p.seed * 61.0));

  vec2 ry = vec2(r, y) + inward * lift;
  float ct = cos(p.theta), st = sin(p.theta);
  return vec3(ct * ry.x - st * lat, ry.y, st * ry.x + ct * lat);
}

/* Sum of what the pointer has recently passed. xyz: push direction (unnormalised), w: strength. */
vec4 trailForce(vec3 world) {
  vec3 push = vec3(0.0);
  float strength = 0.0;
  for (int i = 0; i < TRAIL; i++) {
    vec3 d = world - uTrail[i].xyz;
    float f = uTrail[i].w * exp(-dot(d, d) / (uTrailRadius * uTrailRadius));
    push += d * f;
    strength += f;
  }
  return vec4(push, min(strength, 1.0));
}

/* Whole-flower sway around the point where it meets its stem. */
vec3 flowerSway(float seed) {
  float t = uTime * 0.5;
  return vec3(sin(t * 0.83 + seed * 19.0) + 0.5 * sin(t * 1.71 + seed * 7.0), 0.0, cos(t * 0.71 + seed * 13.0) + 0.5 * cos(t * 1.53 + seed * 29.0)) * 0.018 * uWind;
}

vec3 flowerToWorld(Flower f, float seed, vec3 local) {
  vec3 q = qrot(f.quat, local) * f.scale;
  vec3 sway = flowerSway(seed);
  q += cross(vec3(sway.z, 0.0, -sway.x), q);
  return f.pos + q;
}

/* Opening actually felt by a petal: outer petals first, plus a slow breath and the pointer's touch. */
float petalOpen(Petal p, Flower f, float touch) {
  float o = clamp(f.open * 1.35 - (1.0 - p.layer) * 0.35, 0.0, 1.25);
  o += 0.022 * uWind * sin(uTime * 0.6 + p.seed * 40.0) * p.layer * f.open;
  return o + touch * 0.16 * p.layer;
}

/* Shared by the mesh dissolve and the particles, so a point goes out exactly when the skin beneath it appears. */
float petalSolidity(vec2 uv, float seed, float layer, float solid) {
  float n = vnoise(vec2(uv.x * 7.0 + seed * 91.0, uv.y * 5.0 + seed * 37.0)) * 0.5 + vnoise(vec2(uv.x * 31.0 - seed * 11.0, uv.y * 17.0)) * 0.5;
  float threshold = 0.42 * layer + 0.38 * uv.y + 0.20 * n;
  return solid * 1.12 - threshold;
}
#endif
