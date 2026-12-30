uniform highp sampler2D uSolidDepth;
uniform float uManualDepth;
uniform vec4 uLens;
uniform vec2 uViewport;
varying vec4 vColor;
varying vec2 vShape;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = length(q);
  if (r > 1.0) discard;
  float glow = exp(-r * r * 5.5) * (1.0 - r);
  float disc = smoothstep(1.0, 0.82, r) * (0.42 + 0.24 * r * r);
  float a = mix(glow * 1.5, disc, vShape.x) * vColor.a;
  if (uManualDepth > 0.5) {
    float d = texture2D(uSolidDepth, gl_FragCoord.xy / uViewport).r * 2.0 - 1.0;
    float z = 2.0 * uLens.x * uLens.y / (uLens.y + uLens.x - d * (uLens.y - uLens.x));
    a *= smoothstep(-0.03, 0.03, z - vShape.y + 0.02);
  }
  gl_FragColor = vec4(vColor.rgb * a, 1.0);
}
