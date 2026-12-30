/* Still, black water. It returns the bouquet softly, and each fallen petal writes one ring on it. */
#include <eb_noise>
#include <eb_backdrop>
uniform sampler2D uReflection;
uniform float uHasReflection;
uniform float uTime;
uniform float uWater;
uniform vec4 uRipples[RIPPLES];   // x, z, age in seconds, strength
uniform vec3 uGlow;               // light the bouquet throws on the water when there is no reflection
varying vec3 vWorld;
varying vec4 vMirror;

vec2 slope(vec2 p) {
  float t = uTime * 0.22;
  vec2 s = vec2(0.0);
  s += vec2(vnoise(p * 1.3 + vec2(t, 0.0)) - vnoise(p * 1.3 + vec2(0.35 + t, 0.0)), vnoise(p * 1.3 + vec2(t, 0.0)) - vnoise(p * 1.3 + vec2(t, 0.35))) * 0.022;
  s += vec2(vnoise(p * 4.1 - vec2(t, t)) - 0.5, vnoise(p * 3.7 + vec2(t, 9.0)) - 0.5) * 0.007;
  for (int i = 0; i < RIPPLES; i++) {
    vec4 r = uRipples[i];
    if (r.w <= 0.0) continue;
    vec2 d = p - r.xy;
    float dist = length(d) + 1e-3;
    float front = r.z * 0.62;
    float ring = exp(-pow((dist - front) * 4.2, 2.0)) * sin((dist - front) * 15.0);
    s += d / dist * ring * r.w * exp(-r.z * 0.85) * 0.11;
  }
  return s;
}
void main() {
  vec3 toEye = cameraPosition - vWorld;
  float distance_ = length(toEye);
  vec3 v = toEye / distance_;
  vec2 s = slope(vWorld.xz);
  vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
  float fresnel = 0.045 + 0.955 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  fresnel = mix(fresnel, 0.46, 0.6);           // polished stone more than open water

  vec3 dir = reflect(-v, n);
  dir.y = abs(dir.y);
  vec3 sky = backdrop(normalize(dir));
  vec3 c = sky * fresnel * 1.6;

  if (uHasReflection > 0.5) {
    vec2 uv = vMirror.xy / vMirror.w;
    /* Blur grows with distance from the foot of the bouquet, the way a real mirror image softens with height. */
    float soft = 0.0025 + 0.010 * smoothstep(0.3, 4.5, length(vWorld.xz));
    float lod = log2(max(soft * float(textureSize(uReflection, 0).y) * 0.85, 1.0));   // each tap already covers its share of the disc
    vec2 bend = s * vec2(0.55, 0.9);
    bend *= 1.0 / (1.0 + length(bend) * 34.0);   // a ring bends the image, it does not shred it
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float r = sqrt((float(i) + 0.5) / 8.0), a = float(i) * 2.3999632;
      vec2 o = vec2(cos(a) * 0.55, sin(a) * 1.5) * r * soft;
      sum += min(textureLod(uReflection, uv + bend + o, lod).rgb, vec3(6.0));
    }
    c = sum / 8.0 * fresnel * 1.5;
  } else {
    float d = length(vWorld.xz * vec2(1.0, 0.7));
    c += uGlow * exp(-d * d * 0.16) * (0.5 + 6.0 * abs(s.x + s.y));
  }

  float ringLight = clamp(length(s) * 7.0 - 0.14, 0.0, 1.0);
  c += uHazeColor * ringLight * 0.9;

  float horizon = smoothstep(7.0, 26.0, length(vWorld.xz));
  c = mix(c, backdrop(-v), horizon);
  c = mix(backdrop(-v), c, uWater);
  gl_FragColor = vec4(c, 1.0);
}
