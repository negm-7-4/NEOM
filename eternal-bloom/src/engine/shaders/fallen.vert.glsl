/* Loose petals. The CPU decides where each one is (it also has to tell the water); this only bends them. */
attribute vec4 aLook;    // seed, tone, curl, unused
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLook;
uniform float uTime;
vec3 shape(vec2 uv, float curl, float seed) {
  float u = uv.x, v = uv.y;
  float w = mix(0.30, 1.0, smoothstep(0.0, 0.6, v)) * pow(max(1.0 - pow(v, 3.0), 0.0), 0.52) * 0.5;
  float x = u * w;
  float cup = (x * x * 1.6 + (v - 0.5) * (v - 0.5) * 0.9) * curl;
  cup += 0.035 * sin(u * 3.0 + seed * 30.0 + uTime * 0.8) * v;
  cup -= smoothstep(0.75, 1.0, v) * 0.10 * curl;
  return vec3(x, cup, v - 0.5);
}
void main() {
  vec2 uv_ = position.xy;
  vec3 p = shape(uv_, aLook.z, aLook.x);
  vec2 q = vec2(uv_.x * 0.97, min(uv_.y, 0.96));
  vec3 o = shape(q, aLook.z, aLook.x);
  vec3 n = normalize(cross(shape(q + vec2(0.0, 0.02), aLook.z, aLook.x) - o, shape(q + vec2(0.02, 0.0), aLook.z, aLook.x) - o));
  vec4 w = instanceMatrix * vec4(p, 1.0);
  vUv = uv_;
  vWorld = w.xyz;
  vNormalW = mat3(instanceMatrix) * n;
  vLook = aLook;
  gl_Position = projectionMatrix * viewMatrix * w;
}
