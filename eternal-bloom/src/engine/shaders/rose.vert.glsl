#include <eb_noise>
#include <eb_petal>
attribute float aPetal;
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec4 vInfo;      // layer, seed, solid, touch
varying float vGlow;
varying float vLocalY;
flat varying int vFlower;
flat varying int vKind;

void main() {
  Petal p = readPetal(int(aPetal + 0.5));
  Flower f = readFlower(p.flower);
  float fseed = texelFetch(uFlowerTex, ivec2(4, p.flower), 0).w;
  if (f.solid <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

  float touch = trailForce(f.pos + qrot(f.quat, vec3(0.0, 0.5, 0.0)) * f.scale).w;
  float open = petalOpen(p, f, touch);

  vec2 uv = position.xy;
  vec2 nuv = vec2(uv.x * 0.98, min(uv.y, 0.98));
  const float E = 0.02;
  vec3 c = petalPoint(p, uv, open);
  vec3 o = petalPoint(p, nuv, open);
  vec3 du = petalPoint(p, nuv + vec2(E, 0.0), open) - o;
  vec3 dv = petalPoint(p, nuv + vec2(0.0, E), open) - o;
  vec3 n = normalize(cross(du, dv));   // points to the heart of the flower: the petal's inner face

  vec3 world = flowerToWorld(f, fseed, c);
  vec4 push = trailForce(world);
  world += push.xyz * 0.10 * uv.y * uv.y;

  vUv = uv;
  vWorld = world;
  vNormalW = qrot(f.quat, n);
  vInfo = vec4(p.layer, p.seed, f.solid, push.w);
  vGlow = f.glow;
  vLocalY = c.y;
  vFlower = p.flower;
  vKind = p.kind;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
