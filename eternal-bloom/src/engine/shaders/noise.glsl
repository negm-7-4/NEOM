#ifndef EB_NOISE
#define EB_NOISE
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 hash31(float p) { vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
float hash31s(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float vnoise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31s(i), hash31s(i + vec3(1, 0, 0)), f.x), mix(hash31s(i + vec3(0, 1, 0)), hash31s(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash31s(i + vec3(0, 0, 1)), hash31s(i + vec3(1, 0, 1)), f.x), mix(hash31s(i + vec3(0, 1, 1)), hash31s(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm3(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * vnoise3(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return s;
}

/* Divergence-free flow from a sum of sines: smooth, cheap and identical on every GPU. */
vec3 flow(vec3 p, float t) {
  vec3 a = vec3(
    sin(p.y * 1.13 + t * 0.31) + cos(p.z * 0.87 - t * 0.23),
    sin(p.z * 1.07 + t * 0.27) + cos(p.x * 0.93 - t * 0.29),
    sin(p.x * 1.19 + t * 0.33) + cos(p.y * 0.81 - t * 0.21));
  vec3 q = p * 2.17 + a.zxy * 0.7;
  vec3 b = vec3(
    sin(q.y - t * 0.41) + cos(q.z + t * 0.37),
    sin(q.z - t * 0.43) + cos(q.x + t * 0.35),
    sin(q.x - t * 0.39) + cos(q.y + t * 0.45));
  return a * 0.62 + b * 0.31;
}

mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
#endif
