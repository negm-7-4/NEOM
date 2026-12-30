/*
 * One particle, one life, no memory. Position is a pure function of (attributes, uniforms), so the film
 * can be scrubbed, replayed or skipped and every point is where it should be. States, in order:
 *   drift     asleep in a wide field, carried by a divergence-free flow
 *   visit     more than half of them first help to draw the first rose, then leave it to become the others
 *   gather    spirals into the axis of its flower, inner petals first
 *   settle    rides the living petal surface, or a point on the stems, paper or ribbon
 *   dissolve  goes out as the skin forms exactly under it; a few stay as glints
 *   stars     lifts off again and takes its place in the constellation
 */
#include <eb_noise>
#include <eb_petal>
#include <eb_points>
attribute vec4 aSeed;
attribute vec4 aAddress;   // petals: row, u, v, layer. craft: -1, grow, part, 0
attribute vec4 aVisit;     // on the first rose: row, u, v, layer (row < 0: goes straight to its own flower)
attribute vec3 aStar;      // x, y on the star plane, brightness (0: not a star)
uniform float uAwake;
uniform float uCalm;
uniform float uStars;
uniform vec3 uStarOrigin;
uniform vec3 uStarRight;
uniform vec3 uStarUp;
uniform vec3 uField;       // centre of the sleeping field
uniform vec2 uParts[8];    // gather, reveal
uniform vec3 uAccent;
uniform float uPointScale;

float smoother(float x) { x = clamp(x, 0.0, 1.0); return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }

const float SPAN = 0.36;

/* Petals written in light need shadow too: margins shine, folds recede, so the rose can be read. */
float petalLight(float v, float layer) { return mix(0.12, 1.15, smoothstep(0.30, 1.0, v)) * mix(0.55, 1.0, layer); }

/* Spiral from one place to another: the offset shrinks while it turns about the axis. */
vec3 travel(vec3 from, vec3 to, vec3 axis, float raw, float e, float turn) {
  vec3 offset = from - axis;
  offset.xz = rot2(e * turn) * offset.xz;
  vec3 pos = axis + offset * (1.0 - e) + (to - axis) * e;
  return pos + flow(pos * 0.85 + 5.0, uTime * 0.6) * 0.26 * 4.0 * raw * (1.0 - raw) * (1.0 - 0.6 * e);
}

void main() {
  vec3 target, axisPos, color;
  float gather, delay, gone, glint = 0.0, depthShade = 1.0;
  bool petal = aAddress.x > -0.5;

  /* Independent of where a particle sleeps, or the bright ones would all sit at one pole. */
  float rank = fract(aSeed.y * 37.31 + aSeed.z * 11.7 + aSeed.x * 5.3);

  /* The sleeping field: dense near the middle, thinning into the dark. */
  float rho = 0.9 + 8.5 * pow(aSeed.x, 0.72);
  float ct = aSeed.y * 2.0 - 1.0, ph = aSeed.z * 6.2831853;
  vec3 home = uField + rho * vec3(sqrt(1.0 - ct * ct) * cos(ph), ct * 0.72, sqrt(1.0 - ct * ct) * sin(ph));
  home += flow(home * 0.34 + aSeed.w * 3.0, uTime * 0.55) * 0.55;

  if (petal) {
    Petal p = readPetal(int(aAddress.x + 0.5));
    Flower f = readFlower(p.flower);
    vec4 midT = texelFetch(uFlowerTex, ivec2(4, p.flower), 0);
    vec3 edge = texelFetch(uFlowerTex, ivec2(5, p.flower), 0).rgb;
    float touch = trailForce(f.pos).w;
    vec3 local = petalPoint(p, aAddress.yz, petalOpen(p, f, touch));
    target = flowerToWorld(f, midT.w, local);
    axisPos = f.pos + qrot(f.quat, vec3(0.0, 0.4, 0.0)) * f.scale;
    gather = f.gather;
    delay = 0.58 * p.layer + 0.16 * aAddress.z + 0.26 * aSeed.w;
    gone = smoothstep(-0.015, 0.05, petalSolidity(aAddress.yz, p.seed, p.layer, f.solid));
    color = mix(midT.rgb * 1.35, edge * 1.1, 0.25 + 0.75 * aAddress.z * aSeed.y);
    depthShade = petalLight(aAddress.z, p.layer);
    glint = step(0.955, aSeed.z) * smoothstep(0.55, 0.9, aAddress.z);
  } else {
    int part = int(aAddress.z + 0.5);
    vec2 state = uParts[part];
    target = position;
    axisPos = vec3(0.0, position.y, 0.0);
    gather = state.x;
    delay = 0.72 * aAddress.y + 0.28 * aSeed.w;
    gone = smoothstep(0.0, 0.06, state.y * 1.08 - aAddress.y);
    color = part == 6 ? vec3(0.95, 0.72, 0.50) : part == 1 || part == 2 ? vec3(0.30, 0.50, 0.32) : part == 3 ? vec3(0.80, 0.78, 0.86) : vec3(0.70, 0.30, 0.38);
  }
  color = mix(color, vec3(1.0, 0.80, 0.62), step(0.90, aSeed.x) * 0.75);

  float raw = clamp((gather * (1.0 + SPAN) - delay) / SPAN, 0.0, 1.0);
  float e = smoother(raw);
  float moving = 4.0 * raw * (1.0 - raw);

  vec3 dust = mix(vec3(0.62, 0.50, 0.56), uAccent, aSeed.y * 0.6);
  vec3 c = mix(dust, color, smoothstep(0.1, 0.8, e));
  float awake = smoothstep(aSeed.w * 0.85, aSeed.w * 0.85 + 0.15, uAwake);
  float twinkle = 0.6 + 0.4 * sin(uTime * (0.7 + aSeed.y * 1.9) + aSeed.z * 50.0);
  /* Most of them stay unseen until they are called. */
  float asleep = awake * (0.025 + 0.34 * step(0.965, rank) + 0.06 * step(0.75, rank)) * twinkle * (1.0 - 0.75 * uCalm);
  float settled = (petal ? 0.62 : 0.5) * depthShade;

  float drawn = e;

  /* The visit. Same journey, to the first rose; its skin then closes over them, and they wait inside it. */
  if (aVisit.x > -0.5) {
    Petal p = readPetal(int(aVisit.x + 0.5));
    Flower f = readFlower(p.flower);
    vec4 midT = texelFetch(uFlowerTex, ivec2(4, p.flower), 0);
    vec3 edge = texelFetch(uFlowerTex, ivec2(5, p.flower), 0).rgb;
    vec3 stop = flowerToWorld(f, midT.w, petalPoint(p, aVisit.yz, petalOpen(p, f, 0.0)));
    float due = 0.58 * p.layer + 0.16 * aVisit.z + 0.26 * aSeed.w;
    float r1 = clamp((f.gather * (1.0 + SPAN) - due) / SPAN, 0.0, 1.0);
    float e1 = smoother(r1);
    vec3 axis = f.pos + qrot(f.quat, vec3(0.0, 0.4, 0.0)) * f.scale;
    home = travel(home, stop, axis, r1, e1, 2.4 + aSeed.y * 1.6);
    float hidden = smoothstep(-0.015, 0.05, petalSolidity(aVisit.yz, p.seed, p.layer, f.solid));
    vec3 lit = mix(midT.rgb * 1.35, edge * 1.1, 0.25 + 0.75 * aVisit.z * aSeed.y);
    c = mix(mix(dust, lit, smoothstep(0.1, 0.8, e1)), color, smoothstep(0.1, 0.8, e));
    asleep = mix(asleep, 0.40 * petalLight(aVisit.z, p.layer) * (1.0 - hidden), e1) + 4.0 * r1 * (1.0 - r1) * 0.16 * awake;
    drawn = max(e, e1);
  }

  vec3 pos = travel(home, target, axisPos, raw, e, 2.4 + aSeed.y * 1.6);
  pos += (hash31(aSeed.x * 917.0) - 0.5) * 0.02 * e;
  float alpha = mix(asleep, settled, e) + moving * 0.22 * awake;
  float size = mix(0.011 + 0.018 * step(0.965, rank), 0.0125, drawn) * (1.0 + 0.25 * moving);

  /* What stays behind on finished petals: a scatter of dew-like glints. */
  float residue = glint * 0.75 * pow(twinkle, 3.0) * e;
  alpha = mix(alpha, residue, gone * e);

  /* Touch: disturbed light swirls aside and finds its way back as the trail fades. */
  vec4 push = trailForce(pos);
  vec3 swirl = cross(vec3(0.0, 1.0, 0.0), push.xyz);
  pos += (push.xyz * 0.85 + swirl * 0.6) * mix(1.0, 0.45, e);
  alpha += push.w * 0.30 * (petal ? e : 0.4) * step(0.6, aSeed.y);

  if (aStar.z > 0.0 && uStars > 0.0) {
    float s = smoother(clamp((uStars * 1.5 - aSeed.w * 0.5), 0.0, 1.0));
    vec3 star = uStarOrigin + uStarRight * aStar.x + uStarUp * aStar.y;
    vec3 away = pos - vec3(0.0, pos.y, 0.0);
    vec3 mid = mix(pos, star, 0.5) + normalize(away + 1e-3) * (0.9 + 1.4 * aSeed.x) + flow(pos * 0.7, uTime) * 0.35;
    pos = mix(mix(pos, mid, s), mix(mid, star, s), s);
    pos += flow(star * 2.0 + aSeed.x, uTime * 0.5) * 0.008;
    float shine = mix(0.42, 1.0, step(1.5, aStar.z));
    alpha = mix(alpha, shine * (0.62 + 0.38 * twinkle), smoothstep(0.0, 0.25, s));
    size = mix(size, aStar.z > 1.5 ? 0.085 : 0.017, s);
    c = mix(c, aStar.z > 1.5 ? vec3(1.0, 0.90, 0.80) * 1.6 : mix(vec3(1.0, 0.72, 0.78), vec3(1.0, 0.88, 0.76), aSeed.y), s);
  }

  emitPoint(pos, size * uPointScale, c * 1.5, alpha);
}
