uniform highp sampler2D uSolidDepth;
uniform float uManualDepth;
uniform vec4 uLens;
uniform vec2 uViewport;
varying vec4 vColor;
varying vec2 vShape;
varying float vCore;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  if (r > 1.0) discard;
  float a;
  if (vCore > 0.5) a = (0.020 / (r * r + 0.0022) * 0.42 + 0.10 * exp(-r * 4.0)) * pow(1.0 - r, 2.2);
  else a = exp(-r * r * 5.0) * (1.0 - r) * 1.5;
  a *= vColor.a;
  if (uManualDepth > 0.5) {
    float d = texture2D(uSolidDepth, gl_FragCoord.xy / uViewport).r * 2.0 - 1.0;
    float z = 2.0 * uLens.x * uLens.y / (uLens.y + uLens.x - d * (uLens.y - uLens.x));
    a *= smoothstep(-0.25, 0.10, z - vShape.y + 0.05);
  }
  gl_FragColor = vec4(vColor.rgb * a, 1.0);
}
