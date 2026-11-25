import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { ArtScene } from '../director';

/**
 * Bộ kỹ thuật dùng chung cho các Liên Hợp Đô Đốc (Băng · Quang · Nham).
 *  - iceMaterial     : khúc xạ giả (refract + nhiễu thể tích), tán xạ dưới bề mặt (SSS), vết nứt giòn, vỡ Voronoi trên GPU
 *  - magmaMaterial   : dòng chảy + đổi màu theo nhiệt độ vật đen (blackbody) + bọt khí + xoáy
 *  - obsidianMaterial: kính núi lửa đen, phản chiếu ánh nham từ đáy
 *  - BeamField       : một draw-call cho hàng trăm tia laser có lõi đặc + quầng thể tích
 *  - PhotonRain      : hàng ngàn cột photon rơi (InstancedMesh, chuyển động trong vertex shader)
 *  - mirrorFloor     : phản chiếu phẳng thật (Reflector) với shader băng đen-lam
 *  - SplitScreen     : hai camera phụ → render target → màn hình chia đôi chéo
 */
export type Clock = { value: number };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
export const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
export const hdr = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);
export const SUN_DIR = new THREE.Vector3(0.42, 0.78, -0.3).normalize();

/** mulberry32 so every stage generates the same layout in local, online and headless runs */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const GL_NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= .5; } return s; }
`;

/* ============================================================================================ ICE */
const ICE_VS = /* glsl */`
varying vec3 vW; varying float vFoam; varying float vEdge;
#ifdef COLLAPSE
attribute vec3 aCell; attribute vec4 aRnd;
uniform float uCollapse; uniform float uBlast; uniform float uUp; uniform float uFloor; uniform vec3 uOrigin;
mat3 rotAxis(vec3 a, float ang){ float c = cos(ang), s = sin(ang), t = 1. - c; return mat3(t*a.x*a.x+c, t*a.x*a.y+s*a.z, t*a.x*a.z-s*a.y, t*a.x*a.y-s*a.z, t*a.y*a.y+c, t*a.y*a.z+s*a.x, t*a.x*a.z+s*a.y, t*a.y*a.z-s*a.x, t*a.z*a.z+c); }
#endif
#ifdef FOAM
attribute float aFoam;
#endif
void main(){
  vec3 p = position; vFoam = 0.; vEdge = 0.;
  #ifdef FOAM
    vFoam = aFoam;
  #endif
  #ifdef COLLAPSE
    if (uCollapse >= 0.) {
      vec4 cw = modelMatrix * vec4(aCell, 1.);
      float t = max(uCollapse - aRnd.w * 0.35, 0.);
      vec3 dir = normalize(aRnd.xyz * 2. - 1. + vec3(0., .001, 0.));
      vec3 out0 = normalize((cw.xyz - uOrigin) * vec3(1., .35, 1.) + dir * .6 + vec3(0., .01, 0.));
      vec3 vel = out0 * uBlast * (.55 + aRnd.w * .9) + vec3(0., uUp * (.35 + aRnd.w), 0.);
      float g = 22.;
      float vy = vel.y, h0 = cw.y - uFloor;
      float tl = (vy + sqrt(max(vy * vy + 2. * g * max(h0, 0.), 0.))) / g;
      float tm = min(t, tl);
      vec3 cwn = cw.xyz + vec3(vel.x, 0., vel.z) * tm * (1. - .35 * smoothstep(tl * .9, tl * 1.4, t));
      cwn.y = max(cw.y + vy * tm - .5 * g * tm * tm, uFloor + .05);
      vec3 local = (modelMatrix * vec4(p, 1.)).xyz - cw.xyz;
      local = rotAxis(dir, tm * (3. + aRnd.w * 7.)) * local;
      local *= 1. - smoothstep(1.6, 3.2, t) * .85;
      vec3 wp = cwn + local;
      vW = wp; vEdge = smoothstep(0., .3, t) * (1. - smoothstep(1.2, 3., t));
      gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
      return;
    }
  #endif
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const ICE_FS = /* glsl */`
varying vec3 vW; varying float vFoam; varying float vEdge;
uniform float uT; uniform float uOpacity; uniform float uCrack; uniform float uHeat; uniform float uTone; uniform vec3 uSun; uniform vec3 uDeep; uniform float uFade;
${GL_NOISE}
void main(){
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  vec3 V = normalize(cameraPosition - vW);
  if (dot(N, V) < 0.) N = -N;
  float ndv = max(dot(N, V), 0.);
  float fres = pow(1. - ndv, 3.);
  // refraction: bend the eye ray, then walk it through a volumetric noise to get inner veins / bubbles
  vec3 R = refract(-V, N, 0.76);
  vec3 q = vW + R * 1.6;
  float veinA = smoothstep(.56, .64, fbm(q * 1.15 + vec3(0., uT * .03, 0.)));
  float veinB = smoothstep(.74, .83, fbm(q * 3.3 - R * 2.2));
  float veins = veinA * .55 + veinB * .7;
  vec3 env = mix(vec3(.05, .19, .36), vec3(.78, .94, 1.), smoothstep(-.35, .85, R.y));
  // sub-surface scattering: the sun glowing through the thick part of the crystal
  float thick = fbm(vW * .55 + R);
  float sss = pow(clamp(dot(-V, uSun) * .5 + .5, 0., 1.), 3.) * (.35 + .65 * thick);
  vec3 col = mix(uDeep, env, .5) + vec3(.35, .8, .95) * sss * .75 + veins * vec3(.55, .9, 1.);
  vec3 H = normalize(uSun + V);
  float spec = pow(max(dot(N, H), 0.), 80.) + pow(max(dot(N, normalize(vec3(-.5, .6, .6) + V)), 0.), 40.) * .5;
  col += spec * vec3(1.2) + fres * vec3(.72, .96, 1.);
  // brittle fracture lines (appear when the block reaches maximal brittleness)
  float c1 = 1. - abs(vn(vW * 2.1) * 2. - 1.), c2 = 1. - abs(vn(vW * 4.7 + 9.) * 2. - 1.);
  float crack = smoothstep(.9, .985, max(c1, c2 * .96)) * uCrack;
  col = mix(col, vec3(1.), crack * .92);
  col += vec3(.6, .85, 1.) * crack * 1.2;
  // wave foam / frost caps
  col = mix(col, vec3(.93, .99, 1.), clamp(vFoam, 0., 1.) * (.55 + .45 * fbm(vW * 1.6)));
  // thermal shock: ice that glows orange then burns
  float hot = uHeat * smoothstep(.2, .85, fbm(vW * 1.2 + uT * .6)) + vEdge * .9;
  col = mix(col, vec3(1., .42, .1) * (1.6 + hot), clamp(hot, 0., 1.) * .88);
  float a = clamp(uOpacity * (.42 + fres * .62 + veins * .25 + crack + sss * .2 + clamp(vFoam, 0., 1.) * .6), 0., 1.) * uFade;
  gl_FragColor = vec4(col * uTone, a);
}`;

export interface IceOpt { solid?: boolean; foam?: boolean; collapse?: boolean; opacity?: number; deep?: number }
export function iceMaterial(clock: Clock, o: IceOpt = {}) {
  const defines: Record<string, string> = {};
  if (o.foam) defines.FOAM = '1';
  if (o.collapse) defines.COLLAPSE = '1';
  return new THREE.ShaderMaterial({
    defines, vertexShader: ICE_VS, fragmentShader: ICE_FS, transparent: true, depthWrite: !!o.solid, side: THREE.DoubleSide, fog: false,
    uniforms: {
      uT: clock, uOpacity: { value: o.opacity ?? .78 }, uCrack: { value: 0 }, uHeat: { value: 0 }, uTone: { value: 1 }, uSun: { value: SUN_DIR },
      uDeep: { value: new THREE.Color(o.deep ?? 0x0b4a86) }, uFade: { value: 1 },
      uCollapse: { value: -1 }, uBlast: { value: 14 }, uUp: { value: 8 }, uFloor: { value: 0 }, uOrigin: { value: new THREE.Vector3() },
    },
  });
}

/* ========================================================================================== MAGMA */
const MAGMA_VS = /* glsl */`
uniform float uT; uniform float uWob; uniform float uHeat;
varying vec3 vW;
${GL_NOISE}
void main(){
  vec3 p = position;
  #ifdef FLOOR
    p.z += (vn(vec3(p.xy * .55, uT * .9)) - .5) * uWob * (.35 + uHeat);
  #endif
  #ifdef WOBBLE
    p += normal * (vn(p * 2.1 + uT * 1.4) - .5) * uWob;
  #endif
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const MAGMA_FS = /* glsl */`
varying vec3 vW;
uniform float uT; uniform float uHeat; uniform float uFlow; uniform float uScale; uniform float uSwirl; uniform float uGlow; uniform float uFade; uniform vec3 uCenter; uniform float uRadius; uniform float uReveal;
${GL_NOISE}
vec3 blackbody(float t){
  vec3 c = vec3(.05, .012, .01);
  c = mix(c, vec3(.55, .035, .02), smoothstep(0., .25, t));
  c = mix(c, vec3(1., .26, .035), smoothstep(.2, .5, t));
  c = mix(c, vec3(1., .7, .16), smoothstep(.45, .78, t));
  c = mix(c, vec3(1., .96, .78), smoothstep(.72, 1.05, t));
  return c;
}
void main(){
  vec3 P = vW - uCenter;
  float dd = length(P.xz);
  float edgeN = (fbm(vec3(P.xz * .4, 7.)) - .5) * 5.;
  if (dd > uReveal + edgeN) discard;
  float front = 1. - smoothstep(0., 2.4, uReveal + edgeN - dd);
  vec2 q = P.xz;
  #ifdef SWIRL
    float r = length(q);
    float a = atan(q.y, q.x) + uSwirl * (uT * .55 + 7. / (r + 2.5));
    q = vec2(cos(a), sin(a)) * r;
  #endif
  vec3 s = vec3(q.x, P.y * .45, q.y) * uScale;
  float n = fbm(s + vec3(0., -uT * uFlow, 0.));
  float n2 = fbm(s * 2.7 + vec3(uT * .15, 0., -uT * .2));
  float crust = mix(.3, .96, clamp(uHeat, 0., 1.));
  float lava = 1. - smoothstep(crust - .07, crust + .07, n);
  float t = lava * (.3 + .78 * uHeat + .42 * n2) + (1. - lava) * .05 * uHeat;
  // boiling bubbles: expanding rings that pop
  vec2 bc = q * uScale * 1.7; vec2 id = floor(bc); vec2 f = fract(bc) - .5;
  float rn = h31(vec3(id, 3.7)); float ph = fract(uT * (.28 + .3 * rn) + rn);
  float ring = 1. - smoothstep(.0, .05, abs(length(f) - ph * .46) - .012);
  float bub = ring * (1. - ph) * step(.5, rn) * clamp(uHeat * 1.5, 0., 1.);
  t += bub * .55; lava = max(lava, bub);
  vec3 hot = blackbody(t) * (1.35 + uGlow);
  vec3 crustCol = vec3(.05, .036, .042) + .06 * n2;
  #ifdef SOLID
    vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
    float sh = .3 + .7 * max(dot(N, normalize(vec3(.4, .8, .3))), 0.);
    crustCol *= .6 + 1.5 * sh;
    hot *= .8 + .4 * sh;
  #endif
  vec3 col = mix(crustCol, hot, lava);
  col += vec3(1., .55, .12) * front * 1.8 * step(uReveal, 900.);
  #ifdef DISC
    float rr = length(P.xz) / uRadius;
    col *= 1. - smoothstep(.82, 1., rr) * .85;
  #endif
  gl_FragColor = vec4(col * uFade, 1.);
}`;
export interface MagmaOpt { floor?: boolean; swirl?: boolean; solid?: boolean; wobble?: boolean; heat?: number; scale?: number; flow?: number; glow?: number; radius?: number; side?: THREE.Side }
export function magmaMaterial(clock: Clock, o: MagmaOpt = {}) {
  const defines: Record<string, string> = {};
  if (o.floor) { defines.FLOOR = '1'; defines.DISC = '1'; }
  if (o.swirl) defines.SWIRL = '1';
  if (o.solid) defines.SOLID = '1';
  if (o.wobble) defines.WOBBLE = '1';
  return new THREE.ShaderMaterial({
    defines, vertexShader: MAGMA_VS, fragmentShader: MAGMA_FS, side: o.side ?? THREE.DoubleSide, fog: false,
    uniforms: {
      uT: clock, uHeat: { value: o.heat ?? .3 }, uFlow: { value: o.flow ?? .35 }, uScale: { value: o.scale ?? .5 }, uSwirl: { value: .9 }, uGlow: { value: o.glow ?? 0 },
      uWob: { value: o.floor ? .35 : .08 }, uFade: { value: 1 }, uCenter: { value: new THREE.Vector3() }, uRadius: { value: o.radius ?? 30 }, uReveal: { value: 999 },
    },
  });
}

/* ======================================================================================== OBSIDIAN */
export function obsidianMaterial(clock: Clock, glow = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { uT: clock, uSun: { value: SUN_DIR }, uGlow: { value: glow }, uWarm: { value: new THREE.Color(0xff5a14) } }, fog: false,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; uniform float uT; uniform vec3 uSun; uniform float uGlow; uniform vec3 uWarm;
      ${GL_NOISE}
      void main(){
        vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); vec3 V = normalize(cameraPosition - vW); if (dot(N, V) < 0.) N = -N;
        vec3 Rf = reflect(-V, N);
        float below = smoothstep(-.1, -.95, Rf.y);
        vec3 col = vec3(.012, .011, .016) + vec3(.03, .035, .05) * max(dot(N, uSun), 0.);
        col += uWarm * below * .75 * uGlow * (.6 + .4 * vn(vW * .8 + uT * .6));
        float sp = pow(max(dot(N, normalize(uSun + V)), 0.), 120.);
        col += vec3(1., .86, .7) * sp * 1.3 + vec3(.4, .5, .7) * pow(1. - max(dot(N, V), 0.), 4.) * .25;
        float vein = smoothstep(.93, .99, 1. - abs(vn(vW * 1.3) * 2. - 1.));
        col += uWarm * vein * uGlow * 1.5;
        gl_FragColor = vec4(col, 1.);
      }`,
  });
}

/* =========================================================================================== SKY */
export interface SkyOpt { top: number; mid: number; hor: number; sun?: number; red?: number }
export function skyDome(clock: Clock, o: SkyOpt) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uT: clock, uTop: { value: new THREE.Color(o.top) }, uMid: { value: new THREE.Color(o.mid) }, uHor: { value: new THREE.Color(o.hor) }, uSunC: { value: new THREE.Color(o.sun ?? 0xfff0c0) },
      uRed: { value: o.red ?? 0 }, uFlash: { value: 0 }, uSunDir: { value: new THREE.Vector3(.4, .55, -.7).normalize() } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vP; uniform float uT; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uSunC; uniform float uRed; uniform float uFlash; uniform vec3 uSunDir;
      ${GL_NOISE}
      void main(){
        float y = vP.y; float q = floor(clamp(y, 0., 1.) * 24.) / 24.;
        vec3 c = mix(uHor, uMid, smoothstep(0., .22, q)); c = mix(c, uTop, smoothstep(.2, .78, q));
        vec2 uv = vP.xz / (abs(y) + .32) * 1.7;
        float cl = fbm(vec3(uv * .9 + vec2(uT * .02, 0.), 1.)) * .65 + fbm(vec3(uv * 2.4 - vec2(uT * .04, uT * .015), 4.)) * .35;
        cl = floor(cl * 6.) / 6.;
        vec3 cloudC = mix(vec3(.96, .96, .98), vec3(.42, .08, .05), uRed);
        c = mix(c, cloudC, smoothstep(.5, .86, cl) * smoothstep(.02, .3, y) * .8);
        c = mix(c, vec3(.9, .18, .05), uRed * .5 * smoothstep(.55, 0., y));
        float sun = max(0., dot(vP, uSunDir));
        c += uSunC * pow(sun, 38.) * 1.2;
        c += vec3(.95, .95, 1.) * uFlash * (.35 + smoothstep(0., .6, cl) * .6);
        if (y < 0.) c = uHor * .5;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(430, 28, 14), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, mat };
}

/** stacked, self-shadowed cloud sheets: the volumetric ceiling that Akaikai dyes red */
export function cloudLayers(clock: Clock, y: number, radius = 190, n = 3) {
  const g = new THREE.Group();
  const mats: THREE.ShaderMaterial[] = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { uT: clock, uRed: { value: 0 }, uAmt: { value: 1 }, uLayer: { value: i }, uCore: { value: new THREE.Vector3(0, 0, 0) } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vW; uniform float uT; uniform float uRed; uniform float uAmt; uniform float uLayer; uniform vec3 uCore;
        ${GL_NOISE}
        void main(){
          vec2 p = vW.xz * .016 + vec2(uT * .006 * (1. + uLayer), uLayer * 7.);
          float d = fbm(vec3(p, uLayer)) * 1.1 + fbm(vec3(p * 3., uLayer * 2. + uT * .02)) * .35;
          float ds = fbm(vec3(p + vec2(.03, -.02), uLayer));
          float dens = smoothstep(.42, .78, d) * uAmt;
          float edge = clamp(distance(vW.xz, uCore.xz) / 150., 0., 1.);
          vec3 lit = mix(vec3(.98, .97, .96), vec3(1., .42, .14), uRed);
          vec3 dark = mix(vec3(.55, .6, .72), vec3(.32, .03, .02), uRed);
          vec3 col = mix(dark, lit, clamp((d - ds) * 3. + .5, 0., 1.));
          col += vec3(1., .3, .05) * uRed * (1. - edge) * 1.4 * smoothstep(.4, .8, d);
          gl_FragColor = vec4(col, dens * (1. - edge * .65) * (.9 - uLayer * .18));
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2), m);
    mesh.position.y = y + i * 4.5; mesh.frustumCulled = false; mesh.renderOrder = -5 + i;
    g.add(mesh); mats.push(m);
  }
  return { group: g, mats, setRed(v: number) { for (const m of mats) m.uniforms.uRed.value = v; } };
}

/* ======================================================================================= BEAM FIELD */
const UP = new THREE.Vector3(0, 1, 0);
/** Instanced laser lines: every segment has its own birth time, so the whole mirror web is ONE draw call. */
export class BeamField {
  readonly mesh: THREE.InstancedMesh;
  readonly mat: THREE.ShaderMaterial;
  private n = 0;
  private aBorn: THREE.InstancedBufferAttribute; private aInfo: THREE.InstancedBufferAttribute; private aCol: THREE.InstancedBufferAttribute;
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private sc = new THREE.Vector3(); private ps = new THREE.Vector3();
  constructor(clock: Clock, readonly cap: number) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, .5, 0);
    this.aBorn = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);   // born, grow time
    this.aInfo = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);   // life, pulse speed
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    geo.setAttribute('aBorn', this.aBorn); geo.setAttribute('aInfo', this.aInfo); geo.setAttribute('aCol', this.aCol);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uT: clock, uFade: { value: 1 }, uBoost: { value: 1 } },
      vertexShader: `attribute vec2 aBorn; attribute vec2 aInfo; attribute vec3 aCol; varying vec3 vC; varying float vA; varying float vProg; varying vec3 vN; varying vec3 vWp; varying float vPulse;
        uniform float uT;
        void main(){
          float age = uT - aBorn.x; float g = clamp(age / max(aBorn.y, .001), 0., 1.);
          vec3 p = position; p.y *= g;
          vC = aCol; vProg = position.y;
          vA = step(0., age) * (1. - smoothstep(aInfo.x * .75, aInfo.x, age));
          mat4 M = modelMatrix * instanceMatrix;
          vec4 w = M * vec4(p, 1.);
          vN = normalize(mat3(M) * normal); vWp = w.xyz;
          vPulse = fract(age * aInfo.y);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `varying vec3 vC; varying float vA; varying float vProg; varying vec3 vN; varying vec3 vWp; varying float vPulse; uniform float uFade; uniform float uBoost;
        void main(){
          vec3 V = normalize(cameraPosition - vWp);
          float rim = abs(dot(normalize(vN), V));
          float core = smoothstep(.55, .98, rim);
          float halo = pow(rim, 1.6);
          float pulse = exp(-pow((vProg - vPulse) * 7., 2.)) * 1.4;
          vec3 col = vC * (halo * .9 + core * 2.4 + pulse * 2.);
          col = mix(col, vec3(1.), core * .6);
          gl_FragColor = vec4(col * uBoost, (halo * .55 + core) * vA * uFade);
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, cap);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  get count() { return this.n; }
  add(a: THREE.Vector3, b: THREE.Vector3, r: number, born: number, o: { grow?: number; life?: number; color?: number; pulse?: number } = {}) {
    if (this.n >= this.cap) return -1;
    const i = this.n++;
    const d = this.ps.copy(b).sub(a), len = d.length() || 1e-3;
    this.q.setFromUnitVectors(UP, d.multiplyScalar(1 / len));
    this.m4.compose(a, this.q, this.sc.set(r, len, r));
    this.mesh.setMatrixAt(i, this.m4);
    this.aBorn.setXY(i, born, o.grow ?? .12); this.aInfo.setXY(i, o.life ?? 999, o.pulse ?? 0);
    const c = hdr(o.color ?? 0xffd23a, 1); this.aCol.setXYZ(i, c.r, c.g, c.b);
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true; this.aBorn.needsUpdate = true; this.aInfo.needsUpdate = true; this.aCol.needsUpdate = true;
    return i;
  }
}

/* ======================================================================================= PHOTON RAIN */
export class PhotonRain {
  readonly mesh: THREE.InstancedMesh; readonly mat: THREE.ShaderMaterial;
  constructor(clock: Clock, center: THREE.Vector3, n: number, spread: number, t0: number, t1: number, seed = 7) {
    const R = seeded(seed);
    const geo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, .5, 0);
    const aP = new Float32Array(n * 4);       // x, z, radius, start time
    const aQ = new Float32Array(n * 2);       // height, hue
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R()) * spread;
      aP[i * 4] = center.x + Math.cos(a) * r; aP[i * 4 + 1] = center.z + Math.sin(a) * r;
      aP[i * 4 + 2] = .05 + R() * .1; aP[i * 4 + 3] = t0 + R() * (t1 - t0);
      aQ[i * 2] = 18 + R() * 18; aQ[i * 2 + 1] = R();
    }
    geo.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4)); geo.setAttribute('aQ', new THREE.InstancedBufferAttribute(aQ, 2));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uT: clock, uFade: { value: 1 }, uTop: { value: 56 }, uY: { value: center.y } },
      vertexShader: `attribute vec4 aP; attribute vec2 aQ; varying float vA; varying float vH; varying vec3 vN; varying vec3 vWp; varying float vHue; uniform float uT; uniform float uTop; uniform float uY;
        void main(){
          float age = uT - aP.w; float fall = clamp(age / .22, 0., 1.);
          float stay = 1. - smoothstep(.25, .75, age);
          vA = step(0., age) * stay; vH = position.y; vHue = aQ.y;
          float top = mix(uTop + aQ.x, uY + aQ.x, fall * fall);
          vec3 p = vec3(position.x * aP.z, position.y * aQ.x + top - aQ.x, position.z * aP.z);
          p.x += aP.x; p.z += aP.y;
          vec4 w = modelMatrix * vec4(p, 1.); vWp = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `varying float vA; varying float vH; varying vec3 vN; varying vec3 vWp; varying float vHue; uniform float uFade;
        void main(){
          vec3 V = normalize(cameraPosition - vWp); float rim = abs(dot(normalize(vN), V));
          float core = smoothstep(.5, .95, rim), halo = pow(rim, 1.5);
          vec3 c = mix(vec3(1., .78, .2), vec3(1., .96, .72), vHue);
          vec3 col = c * (halo * .9 + core * 3.) + vec3(core);
          gl_FragColor = vec4(col, (halo * .5 + core) * vA * uFade * (.35 + .65 * vH));
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, n);
    const m = new THREE.Matrix4(); for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
}

/* ===================================================================================== MIRROR FLOOR */
/** True planar reflection (three Reflector) re-skinned as a black-blue ice mirror that spreads from Kuzin's hand. */
export function mirrorFloor(clock: Clock, center: THREE.Vector3, radius: number, full: boolean) {
  const uniforms = {
    color: { value: new THREE.Color(0x777777) }, tDiffuse: { value: null as THREE.Texture | null }, textureMatrix: { value: new THREE.Matrix4() },
    uT: clock, uR: { value: 0 }, uCenter: { value: center.clone() },
  };
  const shader = {
    name: 'AdmiralIceMirror', uniforms,
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.); vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform float uT; uniform float uR; uniform vec3 uCenter; varying vec4 vUv; varying vec3 vW;
      ${GL_NOISE}
      void main(){
        float d = distance(vW.xz, uCenter.xz);
        float edge = uR + (fbm(vec3(vW.xz * .5, 1.)) - .5) * 4.;
        if (d > edge) discard;
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1. - max(V.y, 0.), 2.) * .7 + .3;
        vec2 wob = (vec2(vn(vec3(vW.xz * 1.3, uT * .1)), vn(vec3(vW.zx * 1.3, 5.))) - .5) * .004;
        vec4 uv = vUv; uv.xy += wob * uv.w;
        vec3 refl = texture2DProj(tDiffuse, uv).rgb;
        vec3 base = mix(vec3(.01, .03, .07), vec3(.03, .12, .22), fbm(vec3(vW.xz * .18, 2.)));
        float c1 = 1. - abs(vn(vec3(vW.xz * .9, 3.)) * 2. - 1.);
        float crack = smoothstep(.93, .99, c1) * .6;
        float front = smoothstep(edge - 2.2, edge, d);
        vec3 col = base + refl * fres * .95 + vec3(.5, .85, 1.) * crack * (.4 + front * 2.2) + vec3(.7, .95, 1.) * front * .7;
        gl_FragColor = vec4(col, 1.);
      }`,
  };
  const geo = new THREE.CircleGeometry(radius, 72);
  const refl = new Reflector(geo, { textureWidth: full ? 640 : 256, textureHeight: full ? 640 : 256, clipBias: .003, shader } as never);
  refl.rotation.x = -Math.PI / 2; refl.position.copy(center).setY(.09); refl.renderOrder = 1;
  refl.frustumCulled = false;
  return { mesh: refl, uniforms, dispose() { refl.dispose(); } };
}

/* ====================================================================================== SPLIT SCREEN */
/** Manga-style slanted split: two live close-up cameras drawn into render targets and composited in front of the lens. */
export class SplitScreen {
  readonly quad: THREE.Mesh; readonly mat: THREE.ShaderMaterial;
  private rtL: THREE.WebGLRenderTarget; private rtR: THREE.WebGLRenderTarget;
  readonly camL = new THREE.PerspectiveCamera(32, 1, .1, 200); readonly camR = new THREE.PerspectiveCamera(32, 1, .1, 200);
  private fwd = new THREE.Vector3(); on = true; amount = 1; seam = 0;
  constructor(private s: ArtScene, clock: Clock, size = 640) {
    const mk = () => new THREE.WebGLRenderTarget(size, size, { depthBuffer: true });
    this.rtL = mk(); this.rtR = mk();
    this.mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, fog: false, side: THREE.DoubleSide,
      uniforms: { tL: { value: this.rtL.texture }, tR: { value: this.rtR.texture }, uT: clock, uAmt: { value: 1 }, uSeam: { value: 0 }, uAspect: { value: 1.78 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tL; uniform sampler2D tR; uniform float uT; uniform float uAmt; uniform float uSeam; uniform float uAspect;
        ${GL_NOISE}
        void main(){
          float edge = .5 + (vUv.y - .5) * .22 + uSeam;
          float side = step(edge, vUv.x);
          vec2 uvl = vec2(clamp(vUv.x / max(edge, .001), 0., 1.), vUv.y);
          vec2 uvr = vec2(clamp((vUv.x - edge) / max(1. - edge, .001), 0., 1.), vUv.y);
          uvl = (uvl - .5) * vec2(min(1., edge * uAspect), 1.) + .5;
          uvr = (uvr - .5) * vec2(min(1., (1. - edge) * uAspect), 1.) + .5;
          float h = (vn(vec3(uvr * vec2(8., 14.), uT * 2.4)) - .5) * .018;
          vec2 hv = (vec2(vn(vec3(uvr * 9., uT * 3.)), vn(vec3(uvr * 9. + 4., uT * 3.))) - .5) * .02;
          vec3 L = texture2D(tL, uvl).rgb, R = texture2D(tR, uvr + hv + vec2(h, 0.)).rgb;
          float fr = smoothstep(.0, .35, fbm(vec3(uvl * 6., 2.)) - .12 + (1. - min(min(uvl.x, 1. - uvl.x), min(uvl.y, 1. - uvl.y)) * 5.) * .55);
          L = mix(L, vec3(.78, .94, 1.), fr * .55) * vec3(.82, .95, 1.1);
          R = R * vec3(1.15, .92, .8) + vec3(.35, .06, 0.) * fbm(vec3(uvr * 4., uT * 1.5)) * .5;
          vec3 col = side < .5 ? L : R;
          float line = 1. - smoothstep(.0, .006, abs(vUv.x - edge));
          col = mix(col, vec3(1.), line);
          col *= .7 + .3 * smoothstep(.0, .35, 1. - length((vUv - .5) * vec2(1.2, 1.)));
          gl_FragColor = vec4(col, smoothstep(0., 1., uAmt));
        }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat);
    this.quad.renderOrder = 9999; this.quad.frustumCulled = false;
  }
  /** call once per frame (before the main render). Cameras follow the supplied faces. */
  update(left: { at: THREE.Vector3; from: THREE.Vector3; fov?: number }, right: { at: THREE.Vector3; from: THREE.Vector3; fov?: number }) {
    const g = this.s.g, cam = g.camera, r = g.renderer;
    if (!r) return;
    const aspect = cam.aspect || 1.78;
    this.mat.uniforms.uAspect.value = aspect; this.mat.uniforms.uAmt.value = this.amount; this.mat.uniforms.uSeam.value = this.seam;
    cam.getWorldDirection(this.fwd);
    const d = cam.near + .35, h = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    this.quad.position.copy(cam.position).addScaledVector(this.fwd, d);
    this.quad.quaternion.copy(cam.quaternion);
    this.quad.scale.set(h * aspect * 1.01, h * 1.01, 1);
    if (!this.on) { this.quad.visible = false; return; }
    this.quad.visible = false;
    const prevT = r.getRenderTarget();
    for (const [rt, cm, v] of [[this.rtL, this.camL, left], [this.rtR, this.camR, right]] as const) {
      cm.fov = v.fov ?? 32; cm.aspect = 1; cm.updateProjectionMatrix();
      cm.position.copy(v.from); cm.lookAt(v.at); cm.updateMatrixWorld();
      r.setRenderTarget(rt); r.clear(); r.render(g.scene, cm);
    }
    r.setRenderTarget(prevT);
    this.quad.visible = this.amount > .001;
  }
  dispose() { this.rtL.dispose(); this.rtR.dispose(); this.mat.dispose(); this.quad.geometry.dispose(); this.quad.removeFromParent(); }
}
