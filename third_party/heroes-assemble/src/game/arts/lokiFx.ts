import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Game } from '../game';
import type { Player } from '../player';
import type { Pose } from '../rig';
import type { ArtVFX } from './vfx';

/**
 * LOKI · ĐẠI MA THUẬT LỪA LỌC — dedicated VFX layers.
 * Palette: emerald · jade · royal gold · night black. Every primitive is a banded, hard-edged shader
 * (3D pixel-art friendly) with HDR cores so the existing bloom pass only blooms the hot parts.
 * Everything is registered through ArtVFX.timed so abort / K.O. / round reset clean it up.
 *
 *   hologram   baked-pose glitch clones with glass-cell dissolve        (illusion layer)
 *   tendril    procedural arcane tendrils / sharp curling smoke           (binding layer)
 *   blade      zig-zag energy daggers with ribbon trails                  (strike layer)
 *   polyShell  face-exploding geometric polyhedra with gold edges         (finisher layer)
 *   debris     one instanced pool of glass shards                         (fractal-shard layer)
 *   arcane     runic seals (Elder-Futhark strokes, hexagram, valknut)     (ground / portal layer)
 *   rift       spatial tear with starfield void                           (teleport layer)
 *   mist       banded emerald curtain + floor fog                         (atmosphere layer)
 *   scepter / hornCrown                                                    (character layer)
 */
type V3 = THREE.Vector3;
export const LK = { core: 0xeafff4, em: 0x2ef296, jade: 0x0b7a50, deep: 0x021a0e, gold: 0xffd060, bronze: 0xb8860b };
const col = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);

const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x), mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
float band(float x, float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
`;
const VS = /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; uniform float uWob; uniform float uT; uniform float uSeed;
void main(){ vUv=uv; vec3 p = position + normal*sin(uv.x*40.0 - uT*7.0 + uSeed*20.0)*uWob; vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;

// ---------------------------------------------------------------- hologram (baked pose, glitch, glass-cell dissolve)
const HOLO_VS = /* glsl */ `attribute float aTone; varying float vTone; varying vec3 vN; varying vec3 vV; varying vec3 vW; uniform float uGl; uniform float uT; uniform float uSeed;
float hh(float x){ return fract(sin(x*127.1+uSeed*17.3)*43758.5453); }
void main(){ vTone=aTone; vec4 w=modelMatrix*vec4(position,1.0);
  float bnd=floor(w.y*4.5)+floor(uT*13.0)*3.0; float on=step(0.86-uGl*0.5, hh(bnd));
  float ang=uSeed*6.2831; w.xz += vec2(cos(ang),sin(ang))*(hh(bnd+7.0)-0.5)*1.1*on*uGl;
  vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const HOLO_FS = /* glsl */ `uniform vec3 uC; uniform vec3 uG; uniform float uOp; uniform float uDis; uniform float uGl; uniform float uT; uniform float uSeed;
varying float vTone; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  float fres = pow(1.0-abs(dot(normalize(vN),normalize(vV))), 1.3);
  float scan = step(0.5, fract(vW.y*6.0 - uT*2.2));
  vec2 cp = vec2(vW.x*0.8+vW.z*0.6, vW.y*1.1+vW.z*0.3)*3.4 + uSeed*10.0;
  vec2 id = floor(cp); vec2 f = fract(cp);
  float r = h21(id+3.7);
  float crack = step(min(min(f.x,1.0-f.x),min(f.y,1.0-f.y)), 0.075) * step(0.02,uDis);
  float dis = uDis*1.3 - 0.15;
  if (r < dis) discard;
  float rim = 1.0 - smoothstep(0.0, 0.22, r - dis);
  float b = band(0.25 + fres*0.75 + scan*0.22, 4.0);
  vec3 c = mix(uC*0.12, uC*1.7, b*b);
  if (vTone > 0.5 && vTone < 1.5) c = uG*(0.95+b*1.2);
  if (vTone > 1.5) c = vec3(2.6,3.4,2.9);
  float gl = step(0.93, h21(vec2(floor(vW.y*9.0), floor(uT*11.0)+uSeed*50.0))) * uGl;
  c = mix(c, uG*2.2, gl);
  c += uG*pow(fres,3.0)*1.2;
  c = mix(c, uG*3.2, max(crack, rim*step(0.001,uDis)));
  float a = uOp*(0.7+0.3*b);
  gl_FragColor = vec4(c*a, 1.0);
}`;

// ---------------------------------------------------------------- tendril / smoke
const TEND_FS = /* glsl */ `uniform vec3 uC; uniform vec3 uC2; uniform vec3 uG; uniform float uHead; uniform float uTail; uniform float uSmoke; uniform float uT; uniform float uSeed; uniform float uA;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  float u = vUv.x; if (u > uHead || u < uTail) discard;
  float fres = pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.4);
  if (uSmoke > 0.5) { float n = fbm(vec2(u*9.0 - uT*0.9 + uSeed*9.0, vUv.y*3.0 + uT*0.4)); if (n < 0.36 + (1.0-fres)*0.12) discard; }
  float pulse = step(0.8, fract(u*4.0 - uT*1.6 + uSeed*3.0));
  float b = band(0.3 + fres*0.6 + pulse*0.25, 4.0);
  vec3 c = mix(uC2*0.45, uC, b*b)*(0.5+0.9*b);
  c = mix(c, uG*1.9, pulse*step(0.3,fres));
  c += uC*pow(fres,2.5)*0.8;
  float hd = smoothstep(uHead-0.07, uHead, u) * step(uHead, 0.999);
  c = mix(c, vec3(3.2,3.6,3.3), hd);
  gl_FragColor = vec4(c*(1.0-uA*uA), 1.0);
}`;

// ---------------------------------------------------------------- polyhedron shell
const SHELL_VS = /* glsl */ `attribute vec3 aBary; attribute vec3 aCen; attribute float aId; uniform float uExp; uniform float uT; uniform float uSeed;
varying vec3 vB; varying float vId; varying vec3 vN; varying vec3 vV;
vec3 rotA(vec3 v, vec3 ax, float a){ return v*cos(a) + cross(ax,v)*sin(a) + ax*dot(ax,v)*(1.0-cos(a)); }
void main(){ vB=aBary; vId=aId; float hv = fract(sin(aId*91.7+uSeed*13.0)*437.58);
  vec3 ax = normalize(cross(aCen, vec3(0.3,1.0,0.2)) + vec3(0.001));
  vec3 p = aCen + rotA(position - aCen, ax, uExp*(hv-0.5)*5.0);
  p += normalize(aCen) * uExp * (0.4 + hv*1.2);
  vec4 w = modelMatrix*vec4(p,1.0); vN = normalize(mat3(modelMatrix)*normalize(aCen)); vV = normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const SHELL_FS = /* glsl */ `uniform vec3 uC; uniform vec3 uG; uniform float uFade; uniform float uEdge; uniform float uA; uniform float uT; uniform float uSeed;
varying vec3 vB; varying float vId; varying vec3 vN; varying vec3 vV;
void main(){ float e = min(min(vB.x,vB.y),vB.z); float edge = 1.0 - step(uEdge, e);
  float fres = pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.4);
  float hv = fract(sin(vId*91.7+uSeed*13.0)*437.58);
  if (hv < uFade) discard;
  float scan = step(0.5, fract(vId*7.0 + uT*3.0));
  vec3 c = uC*(0.5+fres*1.4)*(0.55+0.45*scan);
  c = mix(c, uG*3.0, edge);
  float a = (edge > 0.5 ? 0.9 : 0.16) * (1.0 - uA);
  gl_FragColor = vec4(c*a, 1.0); }`;

// ---------------------------------------------------------------- misc shaders
const RIFT_FS = /* glsl */ `uniform vec3 uC; uniform vec3 uG; uniform float uOpen; uniform float uT; uniform float uA; varying vec2 vUv;
void main(){ vec2 p = vUv*2.0-1.0;
  float jag = (fbm(vec2(p.y*5.0, uT*1.5))-0.5)*0.35;
  float w = pow(max(0.0,1.0-abs(p.y)), 0.9)*uOpen*0.85 + jag*uOpen*step(abs(p.y),0.98);
  float d = abs(p.x) - w;
  if (d > 0.14) discard;
  vec3 c;
  if (d < 0.0) {
    float st = step(0.985, h21(floor((p+vec2(0.0,uT*0.02))*vec2(40.0,70.0))));
    c = vec3(0.0,0.03,0.015) + vec3(1.2,2.6,1.8)*st + uC*0.3*step(0.5,fract(p.y*6.0-uT*1.5))*(1.0-abs(p.x)/max(w,0.01));
  } else { float e = band(1.0 - d/0.14, 3.0); c = mix(uC*2.0, uG*3.2, e); }
  gl_FragColor = vec4(c, 1.0-uA); }`;
const MIST_FS = /* glsl */ `uniform vec3 uC; uniform vec3 uC2; uniform vec3 uG; uniform float uOp; uniform float uT; varying vec2 vUv;
void main(){
  float n = fbm(vec2(vUv.x*18.0 + uT*0.35, vUv.y*2.5 - uT*0.7)); float n2 = fbm(vec2(vUv.x*9.0 - uT*0.2, vUv.y*4.0 - uT*1.1)+7.0);
  float m = n*0.6 + n2*0.5 + (1.0-vUv.y)*0.55 - 0.82;
  if (m < 0.0) discard;
  float b = band(m*1.7, 4.0);
  vec3 c = mix(uC2, uC, b)*(0.35+0.9*b);
  c = mix(c, uG*1.8, step(0.92,b)*step(0.5,fract(vUv.x*40.0+uT)));
  gl_FragColor = vec4(c*uOp*(1.0-vUv.y*0.65), 1.0); }`;
const FOG_FS = /* glsl */ `uniform vec3 uC; uniform vec3 uC2; uniform vec3 uG; uniform float uOp; uniform float uT; varying vec2 vUv;
void main(){ vec2 q = (vUv-0.5)*2.0; float r = length(q); if (r > 1.0) discard; float a = atan(q.y,q.x);
  float n = fbm(vec2(a*2.0 + r*6.0 - uT*0.7, r*5.0 - uT*0.35)); float m = n + (1.0-r)*0.3 - 0.58; if (m < 0.0) discard;
  float b = band(m*2.0, 3.0); vec3 c = mix(uC2, uC, b)*(0.35+0.8*b); c = mix(c, uG*1.5, step(0.95,b)*step(0.6,fract(a*6.0+uT)));
  gl_FragColor = vec4(c*uOp*smoothstep(1.0,0.55,r), 1.0); }`;

// ---------------------------------------------------------------- geometry helpers
export function tubeGeo(pts: V3[], radius: (u: number) => number, radial = 6, segs = 64) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  const fr = curve.computeFrenetFrames(segs, false);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, p = curve.getPointAt(u), N = fr.normals[i], B = fr.binormals[i], r = radius(u);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2, cx = Math.cos(a), sx = Math.sin(a);
      const nx = cx * N.x + sx * B.x, ny = cx * N.y + sx * B.y, nz = cx * N.z + sx * B.z;
      pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); nor.push(nx, ny, nz); uv.push(u, j / radial);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
/** sharp lightning-like polyline (alternating sides, shrinking amplitude) */
export function zig(a: V3, b: V3, n = 6, amp = 1.2): V3[] {
  const pts = [a.clone()], d = b.clone().sub(a), side = new THREE.Vector3(-d.z, 0, d.x).normalize();
  for (let i = 1; i < n; i++) { const u = i / n; pts.push(a.clone().addScaledVector(d, u).addScaledVector(side, (i % 2 ? 1 : -1) * amp * rnd(0.55, 1) * (1 - u * 0.45)).add(new THREE.Vector3(0, rnd(-0.5, 0.9) * amp * 0.55, 0))); }
  pts.push(b.clone());
  return pts;
}

// ---------------------------------------------------------------- runic seal textures
const RUNES: number[][][] = [
  [[0, -.5, 0, .5], [0, .5, .3, .2], [0, .2, .3, -.1]], [[-.2, -.5, -.2, .5], [-.2, .5, .2, .2], [.2, .2, .2, -.5]],
  [[0, -.5, 0, .5], [0, .3, .28, .05], [.28, .05, 0, -.2]], [[0, -.5, 0, .5], [0, .5, .28, .25], [0, .15, .28, -.1]],
  [[0, -.5, 0, .5], [0, .5, .28, .2], [.28, .2, 0, -.05], [0, -.05, .28, -.5]], [[.25, .4, -.2, 0], [-.2, 0, .25, -.4]],
  [[-.25, .45, .25, -.45], [.25, .45, -.25, -.45]], [[-.2, -.5, -.2, .5], [-.2, .5, .2, .25], [.2, .25, -.2, 0]],
  [[-.22, -.5, -.22, .5], [.22, -.5, .22, .5], [-.22, .1, .22, -.1]], [[0, -.5, 0, .5], [-.25, .2, .25, -.2]],
  [[0, -.5, 0, .5]], [[0, -.5, 0, .5], [0, .1, -.25, .35], [0, -.1, .25, -.35]],
  [[-.25, .5, 0, 0], [0, 0, .25, .5], [-.25, -.5, 0, 0], [0, 0, .25, -.5]], [[0, -.5, 0, .5], [-.25, .25, 0, .5], [0, .5, .25, .25]],
  [[.2, .5, -.2, .2], [-.2, .2, .2, -.1], [.2, -.1, -.2, -.5]], [[0, -.5, 0, .5], [0, .5, .25, .25], [.25, .25, 0, 0]],
];
function drawArcane(kind: 'ring' | 'seal') {
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const x = cv.getContext('2d')!; x.translate(S / 2, S / 2); x.lineCap = 'round'; x.lineJoin = 'round';
  const EM = '#5dffb0', GD = '#ffd878';
  const st = (c: string, w: number, blur = 12) => { x.strokeStyle = c; x.lineWidth = w; x.shadowColor = c; x.shadowBlur = blur; };
  const circle = (r: number) => { x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.stroke(); };
  const poly = (n: number, r: number, rot: number) => { x.beginPath(); for (let i = 0; i <= n; i++) { const a = rot + (i / n) * Math.PI * 2; i ? x.lineTo(Math.cos(a) * r, Math.sin(a) * r) : x.moveTo(Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); };
  if (kind === 'ring') {
    st(EM, 8); circle(498); circle(426); st(GD, 4); circle(484); circle(440);
    st(GD, 3, 6); for (let i = 0; i < 144; i++) { const a = (i / 144) * Math.PI * 2, l = i % 6 === 0 ? 30 : 13; x.beginPath(); x.moveTo(Math.cos(a) * 404, Math.sin(a) * 404); x.lineTo(Math.cos(a) * (404 - l), Math.sin(a) * (404 - l)); x.stroke(); }
    st(EM, 3, 6); x.setLineDash([22, 16]); circle(372); x.setLineDash([]);
    st(EM, 6, 10);
    for (let i = 0; i < 24; i++) {
      x.save(); x.rotate((i / 24) * Math.PI * 2); x.translate(0, -462);
      for (const l of RUNES[(i * 7 + 3) % RUNES.length]) { x.beginPath(); x.moveTo(l[0] * 52, l[1] * 34); x.lineTo(l[2] * 52, l[3] * 34); x.stroke(); }
      x.restore();
    }
    st(GD, 7, 14); for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * Math.PI * 2; x.beginPath(); x.arc(Math.cos(a) * 462, Math.sin(a) * 462, 5, 0, 7); x.stroke(); }
  } else {
    st(GD, 7); circle(470); st(GD, 4); circle(452); circle(300);
    st(GD, 6); poly(3, 430, -Math.PI / 2); poly(3, 430, Math.PI / 2);
    st(EM, 7); for (let k = 0; k < 3; k++) poly(3, 262, -Math.PI / 2 + k * (Math.PI * 2 / 9));
    st(GD, 4, 8); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; x.beginPath(); x.moveTo(Math.cos(a) * 120, Math.sin(a) * 120); x.lineTo(Math.cos(a) * 296, Math.sin(a) * 296); x.stroke(); }
    st(EM, 5, 10); circle(190); circle(130);
    st(GD, 8, 16); x.beginPath(); x.moveTo(0, -96); x.lineTo(54, 0); x.lineTo(0, 96); x.lineTo(-54, 0); x.closePath(); x.stroke(); x.beginPath(); x.arc(0, 0, 22, 0, 7); x.fillStyle = GD; x.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- pooled glass debris
class Debris {
  readonly mesh: THREE.InstancedMesh;
  private i = 0; private readonly N = 380;
  private p = new Float32Array(380 * 3); private v = new Float32Array(380 * 3); private w = new Float32Array(380 * 3);
  private r = new Float32Array(380 * 3); private s = new Float32Array(380 * 3); private life = new Float32Array(380);
  private dummy = new THREE.Object3D(); private c = new THREE.Color();
  constructor() {
    const mat = new THREE.ShaderMaterial({
      vertexShader: `varying vec3 vC; varying vec3 vN; varying vec3 vV;
        void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal); vC = instanceColor; vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vC; varying vec3 vN; varying vec3 vV;
        void main(){ float l = dot(normalize(vN), normalize(vec3(0.4,0.8,0.3)))*0.5+0.5; float b = floor(l*3.0)/2.0; float f = pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.0);
          gl_FragColor = vec4(vC*(0.4+0.95*b) + vC*f*0.9, 1.0); }`,
      side: THREE.DoubleSide, fog: false,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.4, 0), mat, this.N);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, this.c.set(0xffffff));
    this.dummy.scale.setScalar(0); this.dummy.updateMatrix();
    for (let k = 0; k < this.N; k++) this.mesh.setMatrixAt(k, this.dummy.matrix);
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, color: THREE.Color, life: number) {
    const k = this.i; this.i = (this.i + 1) % this.N;
    this.p.set([x, y, z], k * 3); this.v.set([vx, vy, vz], k * 3);
    this.w.set([rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)], k * 3); this.r.set([rnd(0, 6), rnd(0, 6), rnd(0, 6)], k * 3);
    this.s.set([size * rnd(0.4, 0.8), size * rnd(0.7, 1.4), size * rnd(0.08, 0.18)], k * 3);
    this.life[k] = life; this.mesh.setColorAt(k, color); if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt: number) {
    if (dt <= 0) return;
    const d = this.dummy;
    for (let k = 0; k < this.N; k++) {
      if (this.life[k] <= 0) continue;
      this.life[k] -= dt;
      const o = k * 3;
      if (this.life[k] <= 0) { d.scale.setScalar(0); d.updateMatrix(); this.mesh.setMatrixAt(k, d.matrix); continue; }
      this.v[o + 1] -= 15 * dt;
      this.p[o] += this.v[o] * dt; this.p[o + 1] += this.v[o + 1] * dt; this.p[o + 2] += this.v[o + 2] * dt;
      if (this.p[o + 1] < 0.06) { this.p[o + 1] = 0.06; this.v[o + 1] *= -0.28; this.v[o] *= 0.55; this.v[o + 2] *= 0.55; this.w[o] *= 0.4; this.w[o + 1] *= 0.4; this.w[o + 2] *= 0.4; }
      this.r[o] += this.w[o] * dt; this.r[o + 1] += this.w[o + 1] * dt; this.r[o + 2] += this.w[o + 2] * dt;
      const f = Math.min(1, this.life[k] / 0.45);
      d.position.set(this.p[o], this.p[o + 1], this.p[o + 2]); d.rotation.set(this.r[o], this.r[o + 1], this.r[o + 2]);
      d.scale.set(this.s[o] * f, this.s[o + 1] * f, this.s[o + 2] * f); d.updateMatrix(); this.mesh.setMatrixAt(k, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export interface Holo { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; pose(i: number): void; dis(v: number): void; gl(v: number): void; op(v: number): void; upd?: (h: Holo, k: number, dt: number) => void }
export interface Scepter { outer: THREE.Group; inner: THREE.Group; gem: THREE.Object3D; flare: () => void }

export class LokiFx {
  readonly q: number;
  private tex = new Map<string, THREE.Texture>();
  private holoGeos: THREE.BufferGeometry[] = [];
  private deb: Debris | null = null;

  constructor(private g: Game, private vfx: ArtVFX) {
    this.q = g.post?.cinematic === false ? 0.55 : 1;
  }
  dispose() {
    for (const t of this.tex.values()) t.dispose(); this.tex.clear();
    for (const g of this.holoGeos) g.dispose(); this.holoGeos.length = 0;
    this.deb = null;
  }
  private sm(fs: string, u: Record<string, unknown>, o: { vs?: string; blend?: THREE.Blending; side?: THREE.Side; depth?: boolean } = {}) {
    const uniforms: Record<string, THREE.IUniform> = { uT: this.g.fx.timeU, uA: { value: 0 }, uSeed: { value: Math.random() }, uWob: { value: 0 } };
    for (const k in u) uniforms[k] = { value: u[k] };
    return new THREE.ShaderMaterial({ vertexShader: o.vs ?? VS, fragmentShader: NOISE + fs, uniforms, transparent: true, depthWrite: o.depth ?? false, blending: o.blend ?? THREE.AdditiveBlending, side: o.side ?? THREE.DoubleSide, fog: false });
  }
  private texture(kind: 'ring' | 'seal') {
    let t = this.tex.get(kind);
    if (!t) { t = this.g.headless || typeof document === 'undefined' ? new THREE.Texture() : drawArcane(kind); this.tex.set(kind, t); }
    return t;
  }

  // ------------------------------------------------------------ illusion layer
  /** Bake Loki's rig into one merged geometry per pose: every clone is then a single draw call. */
  bake(c: Player, poses: Pose[], apply: (p: Pose) => void): THREE.BufferGeometry[] {
    const out: THREE.BufferGeometry[] = [], root = c.root;
    for (const pose of poses) {
      apply(pose); root.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), parts: THREE.BufferGeometry[] = [];
      root.traverse(o => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || o.userData.noGhost) return;
        for (let a: THREE.Object3D | null = o; a; a = a.parent) { if (!a.visible) return; if (a === root) break; }
        let geo = m.geometry.clone(); if (geo.index) geo = geo.toNonIndexed();
        if (!geo.getAttribute('normal')) geo.computeVertexNormals();
        geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
        const mat = Array.isArray(m.material) ? m.material[0] : m.material, cc = (mat as THREE.MeshStandardMaterial).color;
        let tone = 0;
        if (cc) { if (cc.r > 1.0 && cc.g > 0.6 && cc.b < cc.r * 0.5) tone = 1; else if (cc.g > 1.0 && cc.g > cc.r * 1.5 && cc.g > cc.b * 1.1) tone = 2; }
        const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', geo.getAttribute('position')); g2.setAttribute('normal', geo.getAttribute('normal'));
        g2.setAttribute('aTone', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count).fill(tone), 1));
        parts.push(g2);
      });
      const merged = parts.length ? mergeGeometries(parts, false) : null;
      const geo = merged ?? new THREE.BufferGeometry(); this.holoGeos.push(geo); out.push(geo);
    }
    return out;
  }
  hologram(geos: THREE.BufferGeometry[], root: THREE.Object3D, o: { life: number; opacity?: number; scale?: number; seed?: number; tint?: number; gold?: number }): Holo {
    const mat = this.sm(HOLO_FS, { uC: col(o.tint ?? LK.em), uG: col(o.gold ?? LK.gold), uOp: o.opacity ?? 0.85, uDis: 0, uGl: 0.3 }, { vs: HOLO_VS, side: THREE.FrontSide, depth: true });
    mat.uniforms.uSeed.value = o.seed ?? Math.random();
    const mesh = new THREE.Mesh(geos[0], mat); mesh.frustumCulled = false;
    mesh.scale.copy(root.scale).multiplyScalar(o.scale ?? 1); mesh.position.copy(root.position); mesh.quaternion.copy(root.quaternion);
    const h: Holo = { mesh, mat, pose: i => { mesh.geometry = geos[i]; }, dis: v => { mat.uniforms.uDis.value = v; }, gl: v => { mat.uniforms.uGl.value = v; }, op: v => { mat.uniforms.uOp.value = v; } };
    this.vfx.attach(mesh, o.life, (k, dt) => h.upd?.(h, k, dt), 0, true);
    return h;
  }

  // ------------------------------------------------------------ fractal glass shards
  private debris() {
    if (!this.deb) { this.deb = new Debris(); const d = this.deb; this.vfx.attach(d.mesh, 99, (_k, dt) => d.update(dt)); }
    return this.deb;
  }
  shardBurst(at: V3, n: number, o: { speed?: number; up?: number; size?: number; life?: number; dir?: V3; palette?: number[] } = {}) {
    const d = this.debris(), pal = (o.palette ?? [LK.em, LK.em, LK.jade, 0xffb81c, LK.em, 0xffb81c]).map(c => col(c === LK.gold ? 0xffb81c : c, 1.1));
    const cnt = Math.round(n * this.q);
    for (let i = 0; i < cnt; i++) {
      const a = Math.random() * Math.PI * 2, s = (o.speed ?? 8) * rnd(0.3, 1), up = (o.up ?? 0.9) * s * rnd(0.3, 1.1);
      const vx = Math.cos(a) * s + (o.dir ? o.dir.x * s * 0.7 : 0), vz = Math.sin(a) * s + (o.dir ? o.dir.z * s * 0.7 : 0);
      const c = pal[Math.floor(Math.random() * pal.length)].clone(); if (Math.random() < 0.15) c.multiplyScalar(1.35);
      d.spawn(at.x + rnd(-0.3, 0.3), at.y + rnd(-0.3, 0.3), at.z + rnd(-0.3, 0.3), vx, up, vz, (o.size ?? 1) * rnd(0.5, 1.5), c, (o.life ?? 1.7) * rnd(0.7, 1.2));
    }
  }

  // ------------------------------------------------------------ binding layer
  tendril(pts: V3[], o: { r?: number; life: number; grow?: number; retract?: number; delay?: number; wob?: number; smoke?: boolean; c?: number; c2?: number; g?: number; radial?: number; taper?: number }) {
    const r0 = o.r ?? 0.08, taper = o.taper ?? 0.8;
    const geo = tubeGeo(pts, u => r0 * (1 - taper * Math.pow(u, 1.4)) + 0.004, o.radial ?? 6, Math.max(24, Math.min(96, pts.length * 7)));
    const m = this.sm(TEND_FS, { uC: col(o.c ?? LK.em, 1.3), uC2: col(o.c2 ?? LK.jade, 0.9), uG: col(o.g ?? LK.gold), uHead: 0, uTail: 0, uSmoke: o.smoke ? 1 : 0 }, { blend: THREE.NormalBlending, depth: true });
    m.uniforms.uWob.value = o.wob ?? 0.04;
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false;
    const L = o.life, gT = o.grow ?? 0.6, rT = o.retract ?? 0.3;
    this.vfx.attach(mesh, L, k => {
      const age = (1 - k) * L;
      m.uniforms.uHead.value = clamp01(age / gT) + (age >= gT ? 0.001 : 0);
      m.uniforms.uTail.value = clamp01((age - (L - rT)) / rT);
    }, o.delay ?? 0);
    return mesh;
  }
  /** a quick lash of energy from one point to another (scepter command links / spokes) */
  lash(a: V3, b: V3, o: { r?: number; life?: number; c?: number; g?: number; n?: number; amp?: number } = {}) {
    const L = o.life ?? 0.3;
    return this.tendril(zig(a, b, o.n ?? 6, o.amp ?? 1.1), { r: o.r ?? 0.07, life: L, grow: L * 0.35, retract: L * 0.5, c: o.c, g: o.g, wob: 0.02, taper: 0.5 });
  }

  // ------------------------------------------------------------ strike layer
  blade(pts: V3[], life: number, o: { gold?: boolean; size?: number } = {}) {
    const lens: number[] = [0]; for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const total = lens[lens.length - 1] || 1, at = (d: number, out: V3) => {
      d = Math.min(total, Math.max(0, d)); let i = 1; while (i < lens.length - 1 && lens[i] < d) i++;
      const u = (d - lens[i - 1]) / Math.max(1e-4, lens[i] - lens[i - 1]); return out.copy(pts[i - 1]).lerp(pts[i], u);
    };
    const grp = new THREE.Group(), s = o.size ?? 1;
    const coreM = new THREE.MeshBasicMaterial({ color: col(o.gold ? 0xfff2c0 : LK.core, 3), toneMapped: false });
    const shellM = new THREE.MeshBasicMaterial({ color: col(o.gold ? LK.gold : LK.em, 1.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), coreM); core.scale.set(0.09 * s, 0.05 * s, 0.85 * s);
    const shell = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), shellM); shell.scale.set(0.2 * s, 0.11 * s, 1.25 * s);
    grp.add(core, shell); grp.position.copy(pts[0]);
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    this.vfx.attach(grp, life, k => {
      const u = 1 - k; at(u * total, p); at(Math.min(total, u * total + 0.4), n);
      grp.position.copy(p); if (n.distanceToSquared(p) > 1e-4) grp.lookAt(n); grp.scale.setScalar(k < 0.12 ? k / 0.12 : 1);
    });
    this.vfx.ribbon(() => grp.position, o.gold ? LK.gold : LK.em, 0.75 * s, life + 0.2, { len: 16 });
    return grp;
  }

  // ------------------------------------------------------------ finisher layer
  polyShell(kind: 'ico' | 'octa' | 'geo' | 'dodeca', at: V3, r: number, life: number, o: { explode?: number; spin?: number; c?: number; g?: number; delay?: number; edge?: number; follow?: () => V3 } = {}) {
    const base = kind === 'octa' ? new THREE.OctahedronGeometry(1, 0) : kind === 'geo' ? new THREE.IcosahedronGeometry(1, 1) : kind === 'dodeca' ? new THREE.DodecahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, 0);
    const geo = base.index ? base.toNonIndexed() : base; if (geo !== base) base.dispose();
    const pos = geo.getAttribute('position'), n = pos.count, tri = n / 3;
    const bary = new Float32Array(n * 3), cen = new Float32Array(n * 3), id = new Float32Array(n);
    for (let f = 0; f < tri; f++) {
      let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += pos.getX(f * 3 + k) / 3; cy += pos.getY(f * 3 + k) / 3; cz += pos.getZ(f * 3 + k) / 3; }
      for (let k = 0; k < 3; k++) { const i = f * 3 + k; bary[i * 3 + k] = 1; cen.set([cx, cy, cz], i * 3); id[i] = f + 0.37; }
    }
    geo.setAttribute('aBary', new THREE.BufferAttribute(bary, 3)); geo.setAttribute('aCen', new THREE.BufferAttribute(cen, 3)); geo.setAttribute('aId', new THREE.BufferAttribute(id, 1));
    const m = this.sm(SHELL_FS, { uC: col(o.c ?? LK.em, 1.2), uG: col(o.g ?? LK.gold), uFade: 0, uEdge: o.edge ?? 0.06, uExp: 0 }, { vs: SHELL_VS });
    const mesh = new THREE.Mesh(geo, m); mesh.position.copy(at); mesh.frustumCulled = false;
    const ex = o.explode ?? 1.2, sp = o.spin ?? 1.4, ax = new THREE.Vector3(rnd(-1, 1), 1, rnd(-1, 1)).normalize();
    this.vfx.attach(mesh, life, k => {
      const e = 1 - k, age = e * life; if (o.follow) mesh.position.copy(o.follow());
      m.uniforms.uExp.value = ex * easeOut(e); m.uniforms.uFade.value = clamp01((e - 0.25) / 0.75) * 0.95; m.uniforms.uA.value = clamp01((e - 0.7) / 0.3);
      mesh.scale.setScalar(Math.max(0.01, r * (0.3 + 0.7 * easeOut(Math.min(1, age / 0.22))))); mesh.setRotationFromAxisAngle(ax, sp * age);
    }, o.delay ?? 0);
    return mesh;
  }

  // ------------------------------------------------------------ seals & portals
  arcane(at: V3, r: number, life: number, o: { vertical?: boolean; face?: V3; follow?: () => V3; spin?: number; ringTint?: number; sealTint?: number; delay?: number } = {}) {
    const grp = new THREE.Group(), geo = () => new THREE.PlaneGeometry(2, 2);
    const mk = (kind: 'ring' | 'seal', tint: number) => new THREE.MeshBasicMaterial({ map: this.texture(kind), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: col(tint, 1.35), fog: false });
    const rm = mk('ring', o.ringTint ?? 0xffffff), sm = mk('seal', o.sealTint ?? 0xffffff);
    const ring = new THREE.Mesh(geo(), rm), seal = new THREE.Mesh(geo(), sm); seal.position.z = 0.002; seal.scale.setScalar(0.74);
    grp.add(ring, seal); grp.position.copy(at);
    if (o.vertical && o.face) grp.lookAt(at.clone().add(o.face)); else grp.rotation.x = -Math.PI / 2;
    const spin = o.spin ?? 0.6;
    this.vfx.attach(grp, life, k => {
      const age = (1 - k) * life; if (o.follow) grp.position.copy(o.follow());
      const s = r * easeOut(Math.min(1, age / 0.5)); grp.scale.setScalar(Math.max(0.01, s));
      const op = Math.min(1, age / 0.18) * Math.min(1, (life - age) / 0.55); rm.opacity = sm.opacity = op;
      ring.rotation.z = age * spin; seal.rotation.z = -age * spin * 1.6;
    }, o.delay ?? 0);
    return grp;
  }
  rift(at: V3, normal: V3, h: number, life: number, o: { open?: number; close?: number } = {}) {
    const m = this.sm(RIFT_FS, { uC: col(LK.em), uG: col(LK.gold), uOpen: 0 }, { blend: THREE.NormalBlending });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.position.copy(at).setY(at.y + h * 0.5); mesh.scale.set(h * 0.5, h * 0.5, 1);
    mesh.lookAt(mesh.position.clone().add(normal));
    const oT = o.open ?? 0.3, cT = o.close ?? 0.35;
    this.vfx.attach(mesh, life, k => {
      const age = (1 - k) * life; m.uniforms.uOpen.value = easeOut(clamp01(age / oT)) * (1 - easeOut(clamp01((age - (life - cT)) / cT)));
    });
    return mesh;
  }

  // ------------------------------------------------------------ atmosphere
  mist(at: V3, R: number, life: number, o: { h?: number } = {}) {
    const cu = { uC: col(LK.em, 1.1), uC2: col(LK.jade, 0.8), uG: col(LK.gold), uOp: 0 };
    const H = o.h ?? 2.8;
    const wall = this.sm(MIST_FS, cu), cyl = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.06, H, 56, 1, true), wall);
    cyl.position.copy(at).setY(H / 2); cyl.frustumCulled = false;
    const fogM = this.sm(FOG_FS, { ...cu }), fog = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), fogM);
    fog.rotation.x = -Math.PI / 2; fog.position.copy(at).setY(0.14); fog.frustumCulled = false;
    const fade = (k: number) => { const age = (1 - k) * life; return Math.min(1, age / 0.7) * Math.min(1, (life - age) / 0.9); };
    this.vfx.attach(cyl, life, k => { wall.uniforms.uOp.value = fade(k) * 0.55; });
    this.vfx.attach(fog, life, k => { fogM.uniforms.uOp.value = fade(k) * 0.6; });
  }

  // ------------------------------------------------------------ character layer
  scepter(life: number, size = 1): Scepter {
    const outer = new THREE.Group(), inner = new THREE.Group(); outer.add(inner);
    const gold = new THREE.MeshStandardMaterial({ color: 0xd9a830, emissive: 0x4a3300, emissiveIntensity: 1, roughness: 0.32, metalness: 0.85, flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0c2a1c, emissive: 0x052014, roughness: 0.5, metalness: 0.4, flatShading: true });
    const glow = new THREE.MeshBasicMaterial({ color: col(LK.em, 2.4), toneMapped: false, wireframe: true });
    const hot = new THREE.MeshBasicMaterial({ color: col(LK.core, 3.4), toneMapped: false });
    const goldGlow = new THREE.MeshBasicMaterial({ color: col(LK.gold, 2.1), toneMapped: false });
    inner.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 2.0, 8), dark));
    for (const y of [-0.55, -0.1, 0.45, 0.95]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 8), gold); b.position.y = y; inner.add(b); }
    const hy = 1.18;
    const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), hot); gem.position.y = hy; inner.add(gem);
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 0), glow); shell.position.y = hy; inner.add(shell);
    const blade = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), gold); blade.scale.set(0.11, 0.62, 0.035); blade.position.y = hy + 0.55; inner.add(blade);
    const edge = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), goldGlow); edge.scale.set(0.045, 0.66, 0.012); edge.position.y = hy + 0.55; inner.add(edge);
    for (const s of [-1, 1]) {
      const prong = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.026, 5, 14, Math.PI * 0.85), gold); prong.position.set(0, hy - 0.04, 0);
      prong.rotation.set(0, s * 0.1, s > 0 ? -Math.PI * 0.08 : Math.PI + Math.PI * 0.08); inner.add(prong);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.012, 4, 24), goldGlow); ring.position.y = hy; ring.rotation.x = Math.PI / 2; inner.add(ring);
    inner.scale.setScalar(size);
    let flare = 0;
    this.vfx.attach(outer, life, (_k, dt) => {
      flare = Math.max(0, flare - dt * 3.2);
      gem.scale.setScalar(1 + flare * 1.6); shell.scale.setScalar(1 + flare * 1.4); shell.rotation.y += dt * 3; shell.rotation.x += dt * 2; ring.rotation.z += dt * 5; ring.scale.setScalar(1 + flare * 0.8);
    });
    return { outer, inner, gem, flare: () => { flare = 1; } };
  }
  hornCrown(head: () => V3, yaw: () => number, life: number, scale = 1.35) {
    for (const side of [-1, 1]) {
      const pts = [[0.10, 0.02, -0.02], [0.26, 0.30, -0.08], [0.42, 0.66, -0.20], [0.40, 1.02, -0.42], [0.24, 1.30, -0.60], [0.10, 1.42, -0.62]].map(p => new THREE.Vector3(p[0] * side, p[1], p[2]));
      const geo = tubeGeo(pts, u => 0.07 * (1 - 0.92 * u), 6, 40);
      const m = this.sm(TEND_FS, { uC: col(LK.gold, 1.2), uC2: col(LK.bronze, 0.9), uG: col(0xfff2c8), uHead: 0, uTail: 0, uSmoke: 0 }, { blend: THREE.NormalBlending, depth: true }); m.uniforms.uWob.value = 0.012;
      const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.scale.setScalar(scale);
      this.vfx.attach(mesh, life, k => {
        const age = (1 - k) * life; m.uniforms.uHead.value = clamp01(age / 0.35) + (age > 0.35 ? 0.001 : 0); m.uniforms.uTail.value = clamp01((age - (life - 0.3)) / 0.3);
        mesh.position.copy(head()).y += 0.12; mesh.rotation.y = yaw();
      });
    }
    const halo = () => head().clone().setY(head().y + 0.5);
    this.arcane(halo(), 1.25, life, { follow: halo, spin: 1.4, ringTint: LK.gold, sealTint: LK.gold });
  }
}
