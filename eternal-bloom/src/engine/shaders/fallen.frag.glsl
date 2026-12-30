#include <eb_noise>
#include <eb_light>
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vLook;
void main() {
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
  float fan = vUv.x * (7.0 + 9.0 * vUv.y);
  float vein = vnoise(vec2(fan * 2.6 + vLook.x * 70.0, vUv.y * 2.2)) - 0.5;
  vec3 mid = mix(vec3(0.26, 0.022, 0.065), vec3(0.58, 0.13, 0.22), vLook.y);
  vec3 edge = mix(vec3(0.42, 0.08, 0.14), vec3(0.88, 0.42, 0.50), vLook.y);
  Surface m;
  m.albedo = mix(mid, edge, smoothstep(0.35, 1.0, vUv.y) * 0.7 + vein * 0.2);
  m.albedo = mix(m.albedo, vec3(0.75, 0.55, 0.42), smoothstep(0.22, 0.0, vUv.y) * 0.5);
  m.trans = m.albedo * vec3(1.2, 0.75, 0.85);
  m.translucency = 1.0;
  m.sheen = edge * 0.6;
  m.rough = 0.5;
  m.spec = 0.03;
  m.ao = 0.85;
  gl_FragColor = vec4(shade(m, vWorld, n, v), 1.0);
}
