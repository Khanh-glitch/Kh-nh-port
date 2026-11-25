import * as THREE from 'three';
import { NOISE } from '../vfx';

/**
 * Technical-art layer for Kyūtōryū · Asura. Every piece is a custom shader or a small simulation:
 *  - Obsidian floor: analytic planar reflection of the nine blades and thread lines (ray vs. mirrored capsule),
 *    emerald vein-fire, violet miasma, expanding flood ring.
 *  - Underworld sky veil + blood-eclipse, emerald hell-fire curtains (volumetric-looking fbm shells).
 *  - Thread line: billboard ribbon that carries the lock threads, the black-red dash lightning and slash streaks.
 *  - Cut plane: a void disc split on its cut line; each half slides, tears, then crumbles into pixel cells.
 *  - Shard storm: instanced blades with gravity, floor bounce and spin (CPU physics).
 *  - Flood wall and the cross flare of the sheath.
 */
const C = (c: number) => new THREE.Color(c);
const V3 = (c: number, k = 1) => { const x = C(c); return new THREE.Vector3(x.r * k, x.g * k, x.b * k); };

// ------------------------------------------------------------------------------------------ obsidian floor
export const MAX_SEG = 20;
const FLOOR_VS = `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FLOOR_FS = /* glsl */`
uniform float uA, uT, uWaveR, uWaveA, uHeat; uniform vec3 uC, uMoon; uniform vec3 uSA[${MAX_SEG}], uSB[${MAX_SEG}], uSC[${MAX_SEG}]; uniform float uSR[${MAX_SEG}];
varying vec3 vW;
void main(){
  vec2 rel = vW.xz - uC.xz; float r = length(rel);
  vec3 V = normalize(vW - cameraPosition); vec3 R = reflect(V, vec3(0.0,1.0,0.0));
  float fres = pow(1.0 - max(-V.y, 0.0), 3.0);
  vec2 q = floor(vW.xz*3.0)/3.0;
  // mirror environment: black glass reflecting a violet horizon and the blood eclipse
  vec3 env = mix(vec3(0.012,0.004,0.02), vec3(0.16,0.04,0.2), pow(1.0-clamp(R.y,0.0,1.0), 3.0));
  float mo = max(dot(R, normalize(uMoon)), 0.0);
  env += vec3(1.3,0.06,0.1)*pow(mo, 90.0) + vec3(0.45,0.03,0.08)*pow(mo, 8.0);
  vec3 col = env*(0.30 + 0.9*fres);
  // reflected geometry: closest approach of the mirrored ray to each capsule
  for (int i = 0; i < ${MAX_SEG}; i++) {
    vec3 a = uSA[i], b = uSB[i]; float rad = uSR[i]; if (rad <= 0.0) continue;
    vec3 v = b - a, w = vW - a; float cc = dot(v,v), bb = dot(R,v), dd = dot(R,w), ee = dot(v,w);
    float den = cc - bb*bb; float s = den > 1e-4 ? clamp((ee - bb*dd)/den, 0.0, 1.0) : 0.5;
    float t = max(bb*s - dd, 0.0); float dist = length(w + R*t - v*s);
    float k = (1.0 - smoothstep(rad*0.35, rad, dist)) / (1.0 + t*0.035);
    col += uSC[i] * floor(k*4.0)/3.0 * (0.55 + 0.9*fres);
  }
  // emerald vein-fire crawling in the glass + violet miasma
  float n = fbm(q*0.55 + vec2(0.0, -uT*0.35));
  float vein = smoothstep(0.045, 0.0, abs(fbm(q*0.34 + 7.0) - 0.5));
  float tongue = smoothstep(0.60, 0.72, fbm(q*0.8 + vec2(uT*0.2, -uT*0.9)) + vein*0.18) * smoothstep(40.0, 4.0, r);
  col += vec3(0.03,0.7,0.4)*(floor(tongue*3.0)/2.0)*0.26*(1.0-uWaveA*0.0) + vec3(0.04,0.6,0.34)*vein*0.5;
  col += vec3(0.12,0.04,0.22)*smoothstep(0.35,0.8,n)*0.4;
  // heat ring under the cage
  float ring = smoothstep(0.35, 0.0, abs(r - 8.5)) * uHeat; col += vec3(0.8,0.05,0.1)*floor(ring*3.0)/3.0*(0.5+0.5*sin(r*2.0-uT*4.0));
  // flood ring
  float wave = exp(-pow((r - uWaveR)*0.38, 2.0)) * uWaveA; col += vec3(1.2,0.06,0.1)*wave + vec3(0.06,0.8,0.45)*exp(-pow((r - uWaveR + 2.2)*0.32, 2.0))*uWaveA;
  float a = uA * (1.0 - smoothstep(24.0, 34.0, length(vW.xz)));
  gl_FragColor = vec4(col, a*0.94);
}`;
export function makeFloor(T: THREE.IUniform) {
  const seg = () => Array.from({ length: MAX_SEG }, () => new THREE.Vector3());
  const mat = new THREE.ShaderMaterial({ vertexShader: FLOOR_VS, fragmentShader: NOISE + FLOOR_FS, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uA: { value: 0 }, uT: T, uWaveR: { value: 0 }, uWaveA: { value: 0 }, uHeat: { value: 0 }, uC: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3(0, 0.6, -1) },
      uSA: { value: seg() }, uSB: { value: seg() }, uSC: { value: seg() }, uSR: { value: new Array(MAX_SEG).fill(0) } } });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(36, 96).rotateX(-Math.PI / 2), mat);
  mesh.position.y = 0.085; mesh.renderOrder = -10; mesh.frustumCulled = false;
  const setSeg = (i: number, a: THREE.Vector3, b: THREE.Vector3, rad: number, col: THREE.Vector3) => {
    mat.uniforms.uSA.value[i].copy(a); mat.uniforms.uSB.value[i].copy(b); mat.uniforms.uSC.value[i].copy(col); mat.uniforms.uSR.value[i] = rad;
  };
  return { mesh, mat, setSeg };
}

// ------------------------------------------------------------------------------------------ sky veil
const SKY_FS = /* glsl */`
uniform float uA, uT; uniform vec3 uMoon, uC; varying vec3 vW;
void main(){
  vec3 d = normalize(vW - uC); float y = d.y;
  vec3 col = mix(vec3(0.34,0.035,0.11), vec3(0.015,0.0,0.03), smoothstep(-0.02, 0.55, y));        // bruised horizon → void
  vec2 cu = d.xz/(y+0.32);
  float cl = fbm(cu*1.3 + vec2(uT*0.025, 0.0)); float cl2 = fbm(cu*3.1 - uT*0.04);
  col += vec3(0.20,0.05,0.30)*smoothstep(0.42,0.78,cl)*(1.0-smoothstep(0.1,0.8,y))*0.9;
  col += vec3(0.02,0.35,0.2)*smoothstep(0.62,0.82,cl2)*smoothstep(0.0,0.3,y)*(1.0-smoothstep(0.3,0.7,y))*0.5;
  float ang = acos(clamp(dot(d, normalize(uMoon)), -1.0, 1.0));
  float disc = 1.0 - smoothstep(0.075, 0.082, ang);
  float corona = exp(-max(ang-0.08, 0.0)*16.0);
  col += vec3(1.15,0.07,0.1)*corona*0.8 + vec3(0.9,0.05,0.07)*pow(corona, 3.0);
  col = mix(col, vec3(0.012,0.0,0.015) + vec3(0.18,0.0,0.03)*smoothstep(0.03,0.08,ang), disc);   // eclipsed disc
  float crack = smoothstep(0.018, 0.0, abs(vn(cu*5.0+vec2(3.1,uT*0.05))-0.5)) * smoothstep(0.1,0.4,y);
  col += vec3(0.9,0.05,0.12)*crack*0.55;
  gl_FragColor = vec4(col, uA);
}`;
export function makeSky(T: THREE.IUniform) {
  const mat = new THREE.ShaderMaterial({ vertexShader: FLOOR_VS, fragmentShader: NOISE + SKY_FS, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    uniforms: { uA: { value: 0 }, uT: T, uMoon: { value: new THREE.Vector3(0, 0.55, -1) }, uC: { value: new THREE.Vector3() } } });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(190, 40, 20), mat);
  mesh.renderOrder = -20; mesh.frustumCulled = false;
  return { mesh, mat };
}

// ------------------------------------------------------------------------------------------ hell-fire curtain
const CURT_VS = `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const CURT_FS = /* glsl */`
uniform float uA, uT, uSpeed, uScale; uniform vec3 uHot, uMid, uSmoke; varying vec2 vUv; varying vec3 vW;
void main(){
  float h = vUv.y; vec2 p = vec2(vUv.x*uScale*14.0, h*3.2 - uT*uSpeed);
  p = floor(p*6.0)/6.0;
  float n = fbm(p) * 0.9 + 0.25*fbm(p*2.3 + 4.0);
  float shape = n - h*0.95 + 0.34;
  if (shape < 0.26) discard;
  float b = floor(clamp(shape*2.4, 0.0, 0.999)*4.0)/3.0;
  vec3 col = b > 0.9 ? uHot : b > 0.5 ? uMid : uSmoke;
  float a = uA * (0.08 + 0.34*step(0.5,b)) * (1.0 - smoothstep(0.4, 0.9, h));
  gl_FragColor = vec4(col*(0.5+0.35*step(0.9,b)), a);
}`;
export function makeCurtain(T: THREE.IUniform, radius: number, height: number, o: { hot: number; mid: number; smoke: number; speed: number; scale: number }) {
  const mat = new THREE.ShaderMaterial({ vertexShader: CURT_VS, fragmentShader: NOISE + CURT_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uA: { value: 0 }, uT: T, uSpeed: { value: o.speed }, uScale: { value: o.scale }, uHot: { value: V3(o.hot, 0.95) }, uMid: { value: V3(o.mid, 1.0) }, uSmoke: { value: V3(o.smoke, 1.0) } } });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 96, 1, true), mat);
  mesh.position.y = height / 2 + 0.05; mesh.renderOrder = 4; mesh.frustumCulled = false;
  return { mesh, mat };
}

// ------------------------------------------------------------------------------------------ thread / slash / lightning ribbon
const LINE_VS = /* glsl */`
uniform vec3 uP0, uP1; uniform float uW, uJag, uT, uSeed, uMode; varying float vAlong; varying float vAcross; varying float vLen;
void main(){
  float along = position.y + 0.5; vAlong = along; vAcross = position.x*2.0;
  vec3 d = uP1 - uP0; float len = length(d); vLen = len; vec3 dir = d/max(len,1e-4);
  vec3 p = mix(uP0, uP1, along); vec3 side = normalize(cross(dir, cameraPosition - p));
  float taper = uMode > 0.5 && uMode < 1.5 ? pow(max(sin(along*3.14159), 0.0), 0.55) : 1.0;
  float jag = (vn(vec2(along*len*0.55 + uSeed, floor(uT*14.0)*1.7 + uSeed)) - 0.5) * 2.0 * uJag * sin(along*3.14159);
  p += side * (position.x*uW*taper + jag);
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
}`;
const LINE_FS = /* glsl */`
uniform vec3 uCol, uCore; uniform float uDraw, uTail, uFade, uT, uPulse, uBlack, uMode; varying float vAlong; varying float vAcross; varying float vLen;
void main(){
  float ac = abs(vAcross);
  if (vAlong > uDraw || vAlong < uTail) discard;
  float glow = 1.0 - ac; float b = floor(glow*4.0)/3.0; if (b <= 0.0) discard;
  float core = step(0.84, glow);
  if (uBlack > 0.5) { gl_FragColor = vec4(0.012,0.0,0.02, 0.9*uFade*step(0.2, glow)); return; }
  float head = smoothstep(uDraw - 0.10, uDraw, vAlong) * step(uDraw, 0.999);
  float pulse = 0.55 + 0.45*sin(vAlong*vLen*0.7 - uT*uPulse);
  vec3 c = uCol*b*(0.55 + 0.9*pulse) + uCore*core*(0.8 + 1.2*head);
  float tailFade = uMode > 0.5 && uMode < 1.5 ? smoothstep(uTail, uTail+0.35, vAlong) : 1.0;
  gl_FragColor = vec4(c*uFade*tailFade, 1.0);
}`;
export interface LineOpts { col: number; core: number; width: number; jag?: number; mode?: 0 | 1 | 2; black?: boolean; seed?: number; pulse?: number }
export function makeLine(T: THREE.IUniform, o: LineOpts) {
  const mat = new THREE.ShaderMaterial({ vertexShader: NOISE + LINE_VS, fragmentShader: NOISE + LINE_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    blending: o.black ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { uP0: { value: new THREE.Vector3() }, uP1: { value: new THREE.Vector3(0, 0, 1) }, uW: { value: o.width }, uJag: { value: o.jag ?? 0 }, uT: T, uSeed: { value: o.seed ?? 0 }, uMode: { value: o.mode ?? 0 },
      uCol: { value: V3(o.col, 1.15) }, uCore: { value: V3(o.core, 1.3) }, uDraw: { value: 0 }, uTail: { value: 0 }, uFade: { value: 1 }, uPulse: { value: o.pulse ?? 9 }, uBlack: { value: o.black ? 1 : 0 } } });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 40), mat); mesh.frustumCulled = false;
  mesh.renderOrder = o.black ? 5 : 8; mesh.visible = false;
  return {
    mesh, mat,
    set(a: THREE.Vector3, b: THREE.Vector3, draw: number, tail = 0, fade = 1) {
      mat.uniforms.uP0.value.copy(a); mat.uniforms.uP1.value.copy(b);
      mat.uniforms.uDraw.value = draw; mat.uniforms.uTail.value = tail; mat.uniforms.uFade.value = fade;
      mesh.visible = fade > 0.01 && draw > 0.001 && tail < 0.999;
    },
  };
}

// ------------------------------------------------------------------------------------------ cut plane (void disc)
const PLANE_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const PLANE_FS = /* glsl */`
uniform float uA, uCut, uBreak, uSeed, uT, uHalf; varying vec2 vUv;
void main(){
  vec2 loc = (vUv - 0.5)*2.0; float r = length(loc);
  if (r > 1.0) discard;
  float cell = h21(floor(loc*vec2(9.0, 9.0)) + uSeed);
  if (uBreak > 0.0 && cell < uBreak) discard;
  float hotCell = (uBreak > 0.0) ? (1.0 - smoothstep(uBreak, uBreak + 0.1, cell)) : 0.0;
  float ring = smoothstep(0.955, 0.985, r) * (1.0 - smoothstep(0.995, 1.0, r));
  vec2 g = abs(fract(loc*4.0 + 0.5) - 0.5); float grid = step(min(g.x, g.y), 0.012);
  float star = step(0.987, h21(floor(loc*46.0) + uSeed*3.0));
  float n = fbm(loc*3.0 + uSeed + uT*0.12);
  float tear = (vn(vec2(loc.x*16.0, uSeed)) - 0.5)*0.05;
  float dy = abs(loc.y) + tear;
  float edge = exp(-dy*26.0) * uCut;
  float fire = exp(-dy*5.0) * uCut * smoothstep(0.35, 0.8, fbm(vec2(loc.x*4.0, loc.y*3.0 - uT*2.0) + uSeed));
  vec3 col = vec3(0.025,0.0,0.06) + vec3(0.12,0.03,0.2)*n;
  col += vec3(0.8,0.03,0.07)*ring + vec3(0.5,0.02,0.08)*grid*0.45 + vec3(0.6,0.35,0.9)*star*0.7;
  col += vec3(2.0,1.1,1.0)*edge + vec3(0.04,0.85,0.48)*fire*floor(fire*3.0+0.5)/3.0*1.0;
  col += vec3(1.0,0.08,0.08)*hotCell;
  float a = uA*(0.20 + 0.28*n) + ring*uA*0.8 + grid*uA*0.14 + edge + fire*0.7 + hotCell*0.5;
  gl_FragColor = vec4(col, clamp(a, 0.0, 0.97));
}`;
export function makeCutPlane(T: THREE.IUniform, seed: number) {
  const group = new THREE.Group();
  const mk = (sign: 1 | -1) => {
    const mat = new THREE.ShaderMaterial({ vertexShader: PLANE_VS, fragmentShader: NOISE + PLANE_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { uA: { value: 0 }, uCut: { value: 0 }, uBreak: { value: 0 }, uSeed: { value: seed }, uT: T, uHalf: { value: sign } } });
    const geo = new THREE.CircleGeometry(1, 40, sign > 0 ? 0 : Math.PI, Math.PI);
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 6; return m;
  };
  const up = mk(1), dn = mk(-1); group.add(up, dn); group.visible = false;
  return {
    group, up, dn,
    /** slide: world-units-in-local along ±p; alpha, cut glow and crumble are independent. */
    set(alpha: number, cut: number, slide: number, crumble: number) {
      group.visible = alpha > 0.002 && crumble < 0.995;
      up.position.y = slide; dn.position.y = -slide;
      for (const m of [up, dn]) { const u = (m.material as THREE.ShaderMaterial).uniforms; u.uA.value = alpha; u.uCut.value = cut; u.uBreak.value = crumble; }
    },
  };
}

// ------------------------------------------------------------------------------------------ flood wall
const WALL_FS = /* glsl */`
uniform float uA, uT, uK; varying vec2 vUv; varying vec3 vW;
void main(){
  float ang = vUv.x*6.28318; float h = vUv.y;
  float streak = abs(sin(ang*46.0 + fbm(vec2(ang*3.0, uT*2.0))*6.0));
  float n = fbm(vec2(ang*7.0, h*3.0 - uT*5.0));
  float body = smoothstep(0.0, 0.2, h) * (1.0 - smoothstep(0.55 + 0.4*(1.0-uK), 1.0, h + (n-0.5)*0.5));
  if (body < 0.03) discard;
  float b = floor(clamp(body*(0.5+0.7*streak),0.0,0.999)*4.0)/3.0;
  vec3 red = vec3(0.95,0.03,0.07), ink = vec3(0.015,0.0,0.025), em = vec3(0.05,0.85,0.48);
  vec3 col = b > 0.9 ? em : b > 0.55 ? red : ink;
  float lead = smoothstep(0.82, 1.0, h) ;
  col += vec3(2.0,0.9,0.8)*step(0.995, 1.0) * lead * 0.0;
  gl_FragColor = vec4(col, uA*(b>0.55 ? 0.9 : 0.72));
}`;
export function makeWall(T: THREE.IUniform) {
  const mat = new THREE.ShaderMaterial({ vertexShader: CURT_VS, fragmentShader: NOISE + WALL_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uA: { value: 0 }, uT: T, uK: { value: 1 } } });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 128, 1, true), mat);
  mesh.renderOrder = 7; mesh.frustumCulled = false; mesh.visible = false;
  return { mesh, mat };
}

// ------------------------------------------------------------------------------------------ cross flare (the "Keng!")
const CROSS_FS = /* glsl */`
uniform float uA; varying vec2 vUv;
void main(){
  vec2 p = (vUv - 0.5)*2.0;
  float h = exp(-abs(p.y)*38.0) * (1.0 - smoothstep(0.0, 1.0, abs(p.x)));
  float v = exp(-abs(p.x)*46.0) * (1.0 - smoothstep(0.0, 0.62, abs(p.y)));
  float d = exp(-(abs(p.x)+abs(p.y))*9.0) * 0.5;
  float k = floor(clamp(h + v + d, 0.0, 1.0)*5.0)/4.0;
  if (k <= 0.0) discard;
  gl_FragColor = vec4(mix(vec3(1.1,0.06,0.1), vec3(2.0,1.7,1.6), step(0.8,k))*k*uA, 1.0);
}`;
export function makeCross(T: THREE.IUniform) {
  void T;
  const mat = new THREE.ShaderMaterial({ vertexShader: PLANE_VS, fragmentShader: CROSS_FS, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uA: { value: 0 } } });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.renderOrder = 30; mesh.frustumCulled = false; mesh.visible = false;
  return { mesh, mat };
}

// ------------------------------------------------------------------------------------------ shard storm (CPU physics)
const SHARD_VS = `attribute vec3 aCol; varying vec3 vC; varying vec3 vN; void main(){ vC = aCol; vec4 w = modelMatrix*instanceMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`;
const SHARD_FS = `varying vec3 vC; varying vec3 vN; uniform float uA; void main(){ float l = floor((dot(normalize(vN), normalize(vec3(-0.3,0.9,0.4)))*0.5+0.5)*3.0)/2.0;
  float em = step(0.5, vC.g - vC.r); vec3 col = vC*(0.45 + 0.9*l); col += vec3(0.5,0.02,0.05)*(1.0-l)*step(vC.r+vC.g+vC.b, 0.2); gl_FragColor = vec4(col*(1.0 + em*0.3), 1.0); }`;
export function makeShards(n: number) {
  const geo = new THREE.OctahedronGeometry(1, 0).scale(0.1, 0.07, 0.75);
  const col = new Float32Array(n * 3);
  const palette = [[0.85, 0.03, 0.07], [0.03, 0.01, 0.05], [0.04, 0.7, 0.4], [0.03, 0.01, 0.05], [0.65, 0.02, 0.06], [0.3, 0.1, 0.55]];
  for (let i = 0; i < n; i++) { const p = palette[i % palette.length]; col.set(p, i * 3); }
  geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({ vertexShader: SHARD_VS, fragmentShader: SHARD_FS, fog: false, uniforms: { uA: { value: 1 } } });
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.visible = false;
  const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), spin = new Float32Array(n * 3), life = new Float32Array(n), size = new Float32Array(n);
  const q = new THREE.Quaternion(), dq = new THREE.Quaternion(), qs = Array.from({ length: n }, () => new THREE.Quaternion()), m4 = new THREE.Matrix4(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), ax = new THREE.Vector3();
  let live = 0;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < n; i++) mesh.setMatrixAt(i, zero);
  return {
    mesh,
    emit(i: number, at: THREE.Vector3, v: THREE.Vector3, sz: number, ttl: number) {
      const k = i * 3; pos[k] = at.x; pos[k + 1] = at.y; pos[k + 2] = at.z; vel[k] = v.x; vel[k + 1] = v.y; vel[k + 2] = v.z;
      spin[k] = (Math.random() - 0.5) * 18; spin[k + 1] = (Math.random() - 0.5) * 18; spin[k + 2] = (Math.random() - 0.5) * 18;
      life[i] = ttl; size[i] = sz; qs[i].setFromUnitVectors(new THREE.Vector3(0, 0, 1), v.clone().normalize()); live++; mesh.visible = true;
    },
    step(dt: number, floorY = 0.12) {
      if (dt <= 0 || live <= 0) return;
      live = 0;
      for (let i = 0; i < n; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt; const k = i * 3;
        if (life[i] <= 0) { mesh.setMatrixAt(i, zero); continue; }
        live++;
        vel[k + 1] -= 24 * dt; const drag = Math.exp(-0.35 * dt); vel[k] *= drag; vel[k + 1] *= drag; vel[k + 2] *= drag;
        pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
        if (pos[k + 1] < floorY) { pos[k + 1] = floorY; vel[k + 1] = Math.abs(vel[k + 1]) * 0.32; vel[k] *= 0.72; vel[k + 2] *= 0.72; spin[k] *= 0.6; spin[k + 1] *= 0.6; spin[k + 2] *= 0.6; }
        ax.set(spin[k], spin[k + 1], spin[k + 2]); const ang = ax.length() * dt; if (ang > 1e-5) { dq.setFromAxisAngle(ax.normalize(), ang); qs[i].premultiply(dq); }
        q.copy(qs[i]);
        const sc = size[i] * Math.min(1, life[i] * 1.6);
        s3.set(sc, sc, sc * (0.9 + 0.35 * Math.min(1, Math.hypot(vel[k], vel[k + 1], vel[k + 2]) * 0.03)));
        m4.compose(p3.set(pos[k], pos[k + 1], pos[k + 2]), q, s3); mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (live <= 0) mesh.visible = false;
    },
    get live() { return live; },
  };
}
