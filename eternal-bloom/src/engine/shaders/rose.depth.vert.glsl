#include <eb_noise>
#include <eb_petal>
attribute float aPetal;
varying vec2 vUv;
varying vec4 vInfo;
void main() {
  Petal p = readPetal(int(aPetal + 0.5));
  Flower f = readFlower(p.flower);
  float fseed = texelFetch(uFlowerTex, ivec2(4, p.flower), 0).w;
  if (f.solid <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float touch = trailForce(f.pos + qrot(f.quat, vec3(0.0, 0.5, 0.0)) * f.scale).w;
  vec3 world = flowerToWorld(f, fseed, petalPoint(p, position.xy, petalOpen(p, f, touch)));
  world += trailForce(world).xyz * 0.10 * position.y * position.y;
  vUv = position.xy;
  vInfo = vec4(p.layer, p.seed, f.solid, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
