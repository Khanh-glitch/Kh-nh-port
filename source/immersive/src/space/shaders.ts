// @ts-nocheck
// GLSL for the deep-space view (ported from the original HX-9 SpaceScene).
export const NOISE = /* glsl */ `
float hash13(vec3 p3){
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec3 x){
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}
float fbm(vec3 p){
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec3(17.1, 9.3, 5.7);
    a *= 0.5;
  }
  return s;
}
float hash11(float n){ return fract(sin(n) * 43758.5453123); }
float noise1(float x){
  float i = floor(x);
  float f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash11(i), hash11(i + 1.0), f);
}
float ringDensity(float t, float fw){
  float d = 0.5 + 0.5 * noise1(t * 15.0 + 3.0);
  float fine = noise1(t * 52.0 + 9.0);
  d *= mix(0.55 + 0.45 * fine, 0.78, clamp(fw * 52.0, 0.0, 1.0));
  d *= smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.92, 1.0, t));
  d *= 1.0 - 0.9 * (1.0 - smoothstep(0.0, 0.03, abs(t - 0.6)));
  d *= 1.0 - 0.6 * (1.0 - smoothstep(0.0, 0.015, abs(t - 0.27)));
  d *= mix(0.4, 1.0, smoothstep(0.0, 0.3, t));
  return d;
}
`;
export const NEBULA_FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform vec3 uAxis;
${NOISE}
void main(){
  vec3 d = normalize(vDir);
  float lat = dot(d, uAxis);
  float band = exp(-lat * lat * 6.5);
  vec3 p = d * 2.1;
  vec3 w = vec3(fbm(p + vec3(1.7, 9.2, 3.1)), fbm(p + vec3(8.3, 2.8, 5.5)), fbm(p + vec3(4.1, 6.6, 0.9))) - 0.5;
  float n1 = fbm(p * 1.3 + w * 2.6);
  float n2 = fbm(p * 2.7 + w * 3.4 + 11.0);
  float n3 = fbm(p * 5.6 - w * 2.0 + 23.0);

  float cloud = smoothstep(0.36, 0.74, n1);
  float fil = smoothstep(0.44, 0.78, n2);
  float dens = cloud * (0.14 + 0.86 * band);

  vec3 base = vec3(0.007, 0.011, 0.024);
  vec3 teal = vec3(0.04, 0.30, 0.42);
  vec3 indigo = vec3(0.13, 0.13, 0.46);
  vec3 violet = vec3(0.44, 0.14, 0.42);
  vec3 ember = vec3(1.0, 0.46, 0.2);

  vec3 col = base;
  col += mix(indigo, teal, smoothstep(-0.12, 0.12, w.x)) * dens * 0.78;
  col += violet * fil * dens * 0.62;
  col += ember * pow(fil * cloud, 2.0) * band * 0.42 * smoothstep(0.42, 0.62, n3 + w.y * 0.6);

  float dust = smoothstep(0.5, 0.7, fbm(p * 3.3 + w * 1.6 + 40.0));
  col *= 1.0 - 0.62 * dust * band;

  // unresolved star haze along the galactic band
  col += vec3(0.09, 0.115, 0.17) * band * band * (0.35 + 0.65 * n3) * 0.55;

  // dither before 8-bit quantisation
  float nz = hash13(vec3(gl_FragCoord.xy, 7.0));
  col += (nz - 0.5) / 255.0;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;
export const DIR_VERT = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
export const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform samplerCube uSky;
void main(){
  vec3 c = textureCube(uSky, normalize(vDir)).rgb;
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}
`;
export const STAR_VERT = /* glsl */ `
attribute float aSize;
attribute vec3 aColor;
attribute float aPhase;
uniform float uTime;
uniform float uDpr;
varying vec3 vColor;
varying float vSpike;
void main(){
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  float tw = 0.86 + 0.14 * sin(uTime * (0.7 + aPhase * 1.9) + aPhase * 40.0);
  gl_PointSize = max(aSize * uDpr * 2.4, 1.6);
  vColor = aColor * tw;
  vSpike = smoothstep(3.0, 4.4, aSize);
}
`;
export const STAR_FRAG = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vSpike;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c) * 2.0;
  float a = exp(-r * r * 5.5);
  float spikes = (exp(-abs(c.x) * 70.0) + exp(-abs(c.y) * 70.0)) * exp(-r * 3.2);
  a += spikes * vSpike * 0.9;
  a *= 1.0 - smoothstep(0.8, 1.0, r);
  gl_FragColor = vec4(vColor * a, 1.0);
}
`;
export const SUN_VERT = /* glsl */ `
uniform float uScale;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * uScale;
  gl_Position = projectionMatrix * mv;
}
`;
export const SUN_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
void main(){
  vec2 c = (vUv - 0.5) * 2.0;
  float r = length(c);
  float core = exp(-r * r * 1500.0) * 2.4;
  float halo = exp(-r * 13.0) * 0.95 + exp(-r * 4.2) * 0.2;
  float sx = exp(-abs(c.y) * 130.0) * exp(-abs(c.x) * 3.0) * 0.5;
  float sy = exp(-abs(c.x) * 170.0) * exp(-abs(c.y) * 6.5) * 0.28;
  vec3 col = vec3(1.0, 0.95, 0.86) * core
           + vec3(1.0, 0.76, 0.5) * halo
           + vec3(0.62, 0.8, 1.0) * sx
           + vec3(1.0, 0.86, 0.7) * sy;
  col *= 1.0 - smoothstep(0.55, 1.0, r);
  gl_FragColor = vec4(col, 1.0);
}
`;
export const POS_VERT = /* glsl */ `
varying vec3 vPos;
void main(){
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
export const PLANET_FRAG = /* glsl */ `
precision highp float;
varying vec3 vPos;
uniform vec3 uLight;
uniform vec3 uCam;
uniform float uSpin;
uniform float uRingIn;
uniform float uRingOut;
${NOISE}
void main(){
  vec3 N = normalize(vPos);
  vec3 V = normalize(uCam - vPos);
  float cs = cos(uSpin);
  float sn = sin(uSpin);
  vec3 n = vec3(cs * N.x - sn * N.z, N.y, sn * N.x + cs * N.z);
  float lat = n.y;

  float w1 = fbm(vec3(n.x * 2.2, n.y * 5.0, n.z * 2.2) + 3.7);
  float w2 = fbm(vec3(n.x * 5.0, n.y * 11.0, n.z * 5.0) + 9.1);
  float y = lat + (w1 - 0.5) * 0.11 + (w2 - 0.5) * 0.04;

  float band = noise1(y * 7.0 + 2.3) * 0.6 + noise1(y * 17.0 + 11.0) * 0.28 + noise1(y * 41.0 + 5.0) * 0.12;

  vec3 cream = vec3(0.92, 0.82, 0.64);
  vec3 sand = vec3(0.79, 0.58, 0.37);
  vec3 rust = vec3(0.6, 0.3, 0.16);
  vec3 umber = vec3(0.25, 0.14, 0.11);
  vec3 slate = vec3(0.4, 0.43, 0.5);

  vec3 col = mix(rust, sand, smoothstep(0.26, 0.54, band));
  col = mix(col, cream, smoothstep(0.54, 0.8, band));
  col = mix(col, umber, (1.0 - smoothstep(0.12, 0.32, band)) * 0.8);
  col = mix(col, slate, smoothstep(0.6, 0.96, abs(lat)) * 0.6);

  float st = fbm(vec3(n.x * 3.0, y * 36.0, n.z * 3.0) + 1.3);
  col *= 0.8 + 0.4 * st;

  // great storm
  vec3 sc = normalize(vec3(0.5, -0.3, 0.8));
  float sd = length((n - sc) * vec3(1.0, 2.2, 1.0));
  col = mix(col, vec3(0.82, 0.36, 0.2), (1.0 - smoothstep(0.06, 0.2, sd)) * 0.8);
  col = mix(col, cream, smoothstep(0.15, 0.2, sd) * (1.0 - smoothstep(0.2, 0.27, sd)) * 0.35);

  float ndl = dot(N, uLight);
  float day = smoothstep(-0.1, 0.5, ndl);
  float shade = day;

  // shadow cast by the rings
  if (vPos.y * uLight.y < 0.0) {
    float t = -vPos.y / uLight.y;
    vec3 h = vPos + uLight * t;
    float rt = (length(h.xz) - uRingIn) / (uRingOut - uRingIn);
    if (rt > 0.0 && rt < 1.0) shade *= 1.0 - 0.62 * ringDensity(rt, 0.02);
  }

  vec3 lit = col * shade * 1.12;
  float term = smoothstep(-0.18, 0.06, ndl) * (1.0 - smoothstep(0.06, 0.42, ndl));
  lit += col * vec3(1.0, 0.42, 0.18) * term * 0.16;
  lit += col * vec3(0.05, 0.08, 0.14) * 0.2;

  float nv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - nv, 2.6);
  float sunSide = smoothstep(-0.25, 0.3, ndl);
  lit = mix(lit, vec3(0.74, 0.86, 1.0) * (0.08 + 0.92 * day), fres * 0.6 * (0.15 + 0.85 * sunSide));
  lit *= 0.78 + 0.22 * sqrt(nv);

  gl_FragColor = vec4(lit, 1.0);
}
`;
export const ATMO_FRAG = /* glsl */ `
precision highp float;
varying vec3 vPos;
uniform vec3 uLight;
uniform vec3 uCam;
uniform float uLimb;
void main(){
  vec3 N = normalize(vPos);
  vec3 V = normalize(uCam - vPos);
  float d = clamp(-dot(N, V) / uLimb, 0.0, 1.0);
  float a = pow(d, 2.4);
  float ndl = dot(N, uLight);
  float day = smoothstep(-0.3, 0.55, ndl);
  vec3 col = mix(vec3(1.0, 0.6, 0.36), vec3(0.6, 0.8, 1.0), smoothstep(-0.1, 0.5, ndl));
  gl_FragColor = vec4(col * a * day * 0.62, 1.0);
}
`;
export const RING_VERT = /* glsl */ `
varying vec2 vP;
void main(){
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
export const RING_FRAG = /* glsl */ `
precision highp float;
varying vec2 vP;
uniform vec3 uLight;
uniform float uRadius;
uniform float uRingIn;
uniform float uRingOut;
${NOISE}
void main(){
  float r = length(vP);
  float t = (r - uRingIn) / (uRingOut - uRingIn);
  if (t <= 0.0 || t >= 1.0) discard;
  float d = ringDensity(t, fwidth(t));
  vec3 pp = vec3(vP.x, 0.0, vP.y);
  float along = dot(pp, uLight);
  float dist = length(pp - along * uLight);
  float sh = along < 0.0 ? smoothstep(uRadius * 0.985, uRadius * 1.05, dist) : 1.0;
  vec3 tint = mix(vec3(0.7, 0.55, 0.4), vec3(0.97, 0.9, 0.79), noise1(t * 13.0 + 1.0));
  vec3 col = tint * mix(0.03, 1.0, sh) * (0.5 + 0.5 * d);
  gl_FragColor = vec4(col, d * 0.92);
}
`;
export const DUST_VERT = /* glsl */ `
attribute float aEnd;
attribute float aRand;
uniform float uTravel;
uniform float uStreak;
uniform float uDepth;
uniform float uDpr;
uniform float uPoint;
varying float vA;
void main(){
  float z = mod(position.z + uTravel, uDepth) - uDepth;
  float zz = z - aEnd * uStreak * (0.6 + 0.8 * aRand);
  vec4 mv = viewMatrix * vec4(position.xy, zz, 1.0);
  gl_Position = projectionMatrix * mv;
  float fadeFar = smoothstep(-uDepth, -uDepth * 0.55, z);
  float fadeNear = 1.0 - smoothstep(-14.0, -1.0, z);
  float prox = clamp(70.0 / max(-z, 1.0), 0.0, 1.0);
  vA = fadeFar * fadeNear * (0.12 + 0.88 * prox) * (0.35 + 0.65 * aRand) * (1.0 - aEnd);
  gl_PointSize = uPoint * clamp(uDpr * 90.0 / max(-mv.z, 1.0), 1.0, 3.2 * uDpr);
}
`;
export const DUST_FRAG = /* glsl */ `
precision highp float;
varying float vA;
uniform vec3 uColor;
uniform float uGain;
uniform float uRound;
void main(){
  float a = vA * uGain;
  if (uRound > 0.5) {
    vec2 c = gl_PointCoord - 0.5;
    a *= exp(-dot(c, c) * 14.0);
  }
  gl_FragColor = vec4(uColor * a, 1.0);
}
`;
export function mulberry32(seed) {
    let a = seed;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
export const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};
export const PLANET_R = 128;
export const RING_IN = PLANET_R * 1.32;
export const RING_OUT = PLANET_R * 2.18;
export const DEPTH = 900;
