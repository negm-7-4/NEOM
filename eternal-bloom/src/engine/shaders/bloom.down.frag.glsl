uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uThreshold; // < 0 after the first level
varying vec2 vUv;
vec3 tap(vec2 o) { return texture2D(uSource, vUv + o * uTexel).rgb; }
void main() {
  vec3 e = tap(vec2(0));
  vec3 inner = tap(vec2(-1, -1)) + tap(vec2(1, -1)) + tap(vec2(-1, 1)) + tap(vec2(1, 1));
  vec3 cross_ = tap(vec2(-2, 0)) + tap(vec2(2, 0)) + tap(vec2(0, -2)) + tap(vec2(0, 2));
  vec3 corner = tap(vec2(-2, -2)) + tap(vec2(2, -2)) + tap(vec2(-2, 2)) + tap(vec2(2, 2));
  vec3 c = e * 0.125 + inner * 0.125 + cross_ * 0.0625 + corner * 0.03125;
  if (uThreshold >= 0.0) {
    c = min(c, vec3(14.0));
    float l = max(c.r, max(c.g, c.b));
    float knee = clamp(l - uThreshold * 0.5, 0.0, uThreshold);
    knee = knee * knee / (2.0 * uThreshold + 1e-4);
    c *= max(knee, l - uThreshold) / max(l, 1e-4);
  }
  gl_FragColor = vec4(c, 1.0);
}
