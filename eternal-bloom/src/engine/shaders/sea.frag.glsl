uniform highp sampler2D uSolidDepth;
uniform float uManualDepth;
uniform vec4 uLens;
uniform vec2 uViewport;
varying vec4 vColor;
varying vec2 vShape;
varying vec2 vStretch;
void main() {
  vec2 q = (gl_PointCoord * 2.0 - 1.0) / vStretch;
  float r = length(q);
  if (r > 1.0) discard;
  /* A hard core inside a wide halo; out of focus the core opens and the halo stays. */
  float core = exp(-r * r * mix(26.0, 9.0, vShape.x)) * mix(1.7, 0.8, vShape.x);
  float halo = pow(1.0 - r, 2.6) * 0.16;
  float a = (core + halo) * vColor.a;
  if (uManualDepth > 0.5) {
    float d = texture2D(uSolidDepth, gl_FragCoord.xy / uViewport).r * 2.0 - 1.0;
    float z = 2.0 * uLens.x * uLens.y / (uLens.y + uLens.x - d * (uLens.y - uLens.x));
    /* Reflections lie in the surface, so the test is loose; the bouquet is far enough in front to hide them. */
    a *= smoothstep(-1.2, -0.6, z - vShape.y);
  }
  gl_FragColor = vec4(vColor.rgb * a, 1.0);
}
