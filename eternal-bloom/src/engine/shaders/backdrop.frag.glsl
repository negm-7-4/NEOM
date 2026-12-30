#include <eb_noise>
#include <eb_backdrop>
varying vec3 vDir;
void main() { gl_FragColor = vec4(backdrop(normalize(vDir)), 1.0); }
