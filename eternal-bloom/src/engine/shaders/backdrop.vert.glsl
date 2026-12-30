varying vec3 vDir;
uniform mat4 uInverseProjection;
uniform mat4 uCameraWorld;
void main() {
  vec4 p = uInverseProjection * vec4(position.xy, 1.0, 1.0);
  vDir = mat3(uCameraWorld) * (p.xyz / p.w);
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
