/*
 * Lays the blurred layer over the sharp one. The gather rotates its spiral with interleaved gradient
 * noise, whose values are evenly spread over every 3x3 block, so averaging exactly that block at half
 * resolution removes the grain. Weighting by coverage keeps sharp neighbours out of the average.
 */
uniform sampler2D uSharp;
uniform sampler2D uBlur;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 colour = vec3(0.0);
  float weight = 0.0, cover = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec4 s = texture2D(uBlur, vUv + vec2(float(x), float(y)) * uTexel);
      float w = s.a + 1e-3;
      colour += s.rgb * w;
      weight += w;
      cover += s.a;
    }
  }
  gl_FragColor = vec4(mix(texture2D(uSharp, vUv).rgb, colour / weight, cover / 9.0), 1.0);
}
