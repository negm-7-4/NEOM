uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uWeight;
varying vec2 vUv;
void main() {
  vec2 t = uTexel;
  vec3 c = texture2D(uSource, vUv).rgb * 4.0;
  c += (texture2D(uSource, vUv + vec2(t.x, 0)).rgb + texture2D(uSource, vUv - vec2(t.x, 0)).rgb + texture2D(uSource, vUv + vec2(0, t.y)).rgb + texture2D(uSource, vUv - vec2(0, t.y)).rgb) * 2.0;
  c += texture2D(uSource, vUv + t).rgb + texture2D(uSource, vUv - t).rgb + texture2D(uSource, vUv + vec2(t.x, -t.y)).rgb + texture2D(uSource, vUv + vec2(-t.x, t.y)).rgb;
  gl_FragColor = vec4(c / 16.0 * uWeight, 1.0);
}
