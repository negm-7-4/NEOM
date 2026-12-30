#ifndef EB_POINTS
#define EB_POINTS
/* Vertex side of every light particle: size, energy-conserving bokeh, soft depth. */
uniform vec4 uLens;       // near, far, focus, aperture
uniform float uCocPixels;
uniform vec2 uViewport;
varying vec4 vColor;      // rgb, alpha
varying vec2 vShape;      // 0 round glow .. 1 flat bokeh disc, view depth

void emitPoint(vec3 world, float size, vec3 color, float alpha) {
  vec4 mv = viewMatrix * vec4(world, 1.0);
  float z = -mv.z;
  gl_Position = projectionMatrix * mv;
  float px = size * projectionMatrix[1][1] * uViewport.y * 0.5 / max(z, 0.05);
  float coc = abs(clamp((1.0 / uLens.z - 1.0 / max(z, 0.05)) * uLens.w, -1.0, 1.0)) * uCocPixels * 2.0;
  float base = max(px, 1.15);
  float total = min(sqrt(base * base + coc * coc), 96.0);
  float spread = base / total;
  vColor = vec4(color, alpha * pow(spread, 1.72) * min(px / 1.15, 1.0));
  vShape = vec2(smoothstep(1.25, 2.4, total / base), z);
  gl_PointSize = total * 1.35;
  if (vColor.a < 0.0012 || z < 0.06) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
#endif
