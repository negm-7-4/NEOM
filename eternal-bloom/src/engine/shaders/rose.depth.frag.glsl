#include <eb_noise>
#include <eb_petal>
varying vec2 vUv;
varying vec4 vInfo;
void main() {
  if (petalSolidity(vUv, vInfo.y, vInfo.x, vInfo.z) < 0.0) discard;
  gl_FragColor = vec4(1.0);
}
