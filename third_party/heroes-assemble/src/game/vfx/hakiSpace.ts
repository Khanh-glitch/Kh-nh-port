// Shared body fit for preview effects. All paths start in normalized fighter
// space (radius, height, radius); the model depth still occludes the far side.
export const HAKI_SPACE = /* glsl */ `
uniform vec2 uFit, uDrift;
uniform vec3 uTorso;
uniform float uLift, uKick;
const float TAU = 6.2831853;
vec2 radial(float a) { return vec2(cos(a), sin(a)); }
float hash(float x) { return fract(sin(x * 127.113 + 23.9) * 4371.638); }
vec3 fitHaki(vec3 p) {
  float h = p.y, y = clamp(h, 0., 1.2);
  p.xz *= uFit.x * vec2(1., .90) * (.94 + .06 * uLift + .11 * uKick);
  p.xz += uTorso.xz * smoothstep(.08, .87, h) * .77 + uDrift * y*y * 1.24;
  p.y = uFit.y * h * (.83 + .23 * uLift) + (uTorso.y - uFit.y*.62) * min(.70, y*.71);
  return p;
}
float hakiFront(vec3 p) {
  vec3 world = (modelMatrix * vec4(p, 1.)).xyz;
  vec3 outward = normalize(mat3(modelMatrix) * vec3(p.x + .00001, 0., p.z));
  return smoothstep(.49, .98, dot(outward, normalize(cameraPosition - world)));
}
`;
