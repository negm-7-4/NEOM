#ifndef EB_BACKDROP
#define EB_BACKDROP
/* The dark is not empty: a slow burgundy haze gathers behind the subject so its silhouette can be read. */
uniform vec3 uHazeCenter;
uniform vec3 uHazeColor;
uniform float uHazeWidth;
uniform float uHazeTime;
uniform float uDawn;
vec3 backdrop(vec3 dir) {
  vec3 to = normalize(uHazeCenter - cameraPosition);
  float facing = clamp(dot(dir, to), 0.0, 1.0);
  float away = acos(facing);
  float core = exp(-away * away / (uHazeWidth * uHazeWidth));
  float veil = exp(-away * 1.7);
  vec3 q = dir * 2.4 + vec3(0.0, -uHazeTime * 0.012, uHazeTime * 0.008);
  float smoke = fbm3(q + fbm3(q * 1.7) * 0.9);
  float folds = smoothstep(0.22, 0.78, smoke);
  vec3 c = vec3(0.0016, 0.0009, 0.0021);
  c += uHazeColor * (core * mix(0.62, 1.18, folds) + veil * 0.24 * mix(0.3, 1.0, folds));
  float low = abs(dir.y + 0.004);
  c += uDawn * (vec3(0.115, 0.036, 0.034) * exp(-low * 30.0) + vec3(0.016, 0.0040, 0.010) * exp(-low * 6.0)) * mix(0.55, 1.0, folds) * mix(0.35, 1.0, exp(-away * 1.5));
  return c * mix(0.55, 1.0, smoothstep(-0.5, 0.2, dir.y));
}
#endif
