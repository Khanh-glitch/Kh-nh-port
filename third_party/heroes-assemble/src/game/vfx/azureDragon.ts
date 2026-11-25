import * as THREE from 'three';
import type { Game } from '../game';
import { P_EMBER } from '../fx';

/**
 * Thanh Long (Azure Dragon) — a continuous procedural creature built for the 3D pixel-art look.
 *
 *  - Skeleton: a follow-the-leader chain driven only by the head path, so the body inherits the exact line the
 *    blade/head travelled (inertia), with a travelling undulation wave that grows toward the tail.
 *  - Skin: one tapered tube re-skinned every frame (parallel-transport frames, no kinked plates). The shader paints
 *    pixel-quantised chevron scales, pale belly plates, a dorsal vein, a twisting light stream and energy seams, and
 *    dissolves into mist at the tail and on death — a spirit made of qi, not a rubber toy.
 *  - Anatomy: faceted head (skull, upturned snout, jaw hinge, teeth, brow, cheek spikes, eyes), branched antlers,
 *    spring-driven whiskers / beard / mane / tail tuft (secondary motion), four clawed legs that tuck in flight and
 *    a dorsal fin row. A second additive shell carries the flowing energy aura.
 */
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
`;
const SKIN_VS = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vV; varying vec3 vP;
void main(){
  vUv = uv; vP = position;
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = modelMatrix * instanceMatrix;
  #endif
  vec4 w = M * vec4(position, 1.0); vW = w.xyz;
  vN = normalize(mat3(M) * normal);
  vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const SKIN_FS = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vV; varying vec3 vP;
uniform float uTime, uDis, uHdr, uPulse;
uniform vec3 uDeep, uMid, uHi, uBelly, uGlow;
void main(){
  vec3 n = normalize(vN);
  #ifdef FLAT
    n = normalize(cross(dFdx(vW), dFdy(vW)));
    if (dot(n, vV) < 0.0) n = -n;
    vec2 nq = vW.xz*2.0 + vW.y*1.3;
    float dis = uDis*1.5;
  #else
    vec2 nq = vec2(vUv.x*16.0, vUv.y*6.0);
    float dis = uDis*1.3 - vUv.x*0.35 + smoothstep(0.84, 1.0, vUv.x)*0.6;
  #endif
  float no = fbm(nq + vec2(uTime*0.4, 0.0));
  if (no < dis) discard;
  float edge = 1.0 - smoothstep(0.0, 0.09, no - dis);
  vec2 g;
  #ifdef FLAT
    g = vec2(vP.z*7.0 + vP.y*3.0, vP.x*7.0 + vP.y*5.0);
  #else
    g = vec2(vUv.x*150.0, vUv.y*18.0);
  #endif
  float row = floor(g.x);
  vec2 f = vec2(fract(g.x), fract(g.y + 0.5*mod(row, 2.0)));
  f = floor(f*5.0)/5.0;
  float sc = f.x + abs(f.y-0.5)*0.8;
  float seam = smoothstep(0.9, 1.0, sc);
  float crest = smoothstep(0.45, 0.7, sc) * (1.0 - seam);
  float tv = h21(vec2(row, floor(g.y + 0.5*mod(row, 2.0))));
  vec3 L = normalize(vec3(-0.35, 0.85, 0.4));
  float nl = clamp(dot(n, L)*0.5 + 0.5, 0.0, 1.0);
  float lit = floor(nl*4.0)/3.0;
  vec3 base = mix(uDeep, uMid, lit) * (0.82 + 0.3*tv);
  base = mix(base, uHi, crest*lit*0.5);
  base = mix(base, uDeep*0.3, seam*0.85);
  vec3 glow = vec3(0.0);
  #ifndef FLAT
    float bl = 1.0 - smoothstep(0.07, 0.16, abs(vUv.y - 0.5));
    base = mix(base, uBelly*(0.4 + 0.6*lit)*(0.82 + 0.18*step(0.5, fract(g.x*0.5))), bl);
    float dr = 1.0 - smoothstep(0.0, 0.035, min(vUv.y, 1.0 - vUv.y));
    float pw = 0.5 + 0.5*sin(vUv.x*22.0 - uTime*6.0);
    float sp = fract(vUv.x*7.0 - vUv.y - uTime*0.5);
    float stream = smoothstep(0.86, 0.94, sp) - smoothstep(0.96, 1.0, sp);
    glow += uGlow*stream*(1.1 + uPulse*1.4);
    glow += uGlow*seam*(0.3 + 0.9*pw*(0.5 + uPulse))*(1.0 - bl);
    glow += uGlow*dr*1.2;
  #else
    glow += uGlow*seam*0.7;
  #endif
  float fr = pow(1.0 - abs(dot(n, normalize(vV))), 2.4);
  vec3 col = base + glow*uHdr + uHi*fr*0.45 + uGlow*edge*3.0;
  gl_FragColor = vec4(col, 1.0);
}`;
const SHELL_VS = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uShell;
void main(){ vUv = uv; vec3 p = position + normal*uShell; vec4 w = modelMatrix*vec4(p,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`;
const SHELL_FS = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uTime, uDis, uAlpha; uniform vec3 uGlow;
void main(){
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.7);
  float n = fbm(vec2(vUv.x*34.0 + uTime*5.0, vUv.y*5.0 + uTime*0.6));
  float tail = 1.0 - smoothstep(0.55, 1.0, vUv.x);
  float a = floor(f*(0.2 + 1.1*n)*4.0)/4.0 * tail * (1.0 - uDis) * uAlpha;
  gl_FragColor = vec4(uGlow*a*1.15, 1.0);
}`;
const STRAND_VS = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.0); }`;
const STRAND_FS = /* glsl */`varying vec2 vUv; uniform vec3 uCol; uniform float uDis, uHdr;
void main(){ float e = 1.0 - abs(vUv.y - 0.5)*2.0; float t = vUv.x;
  float a = smoothstep(0.0, 0.35, e) * (1.0 - t*t) * (1.0 - uDis);
  vec3 c = mix(uCol, vec3(1.0), e*e*0.55);
  gl_FragColor = vec4(c*a*uHdr, 1.0); }`;

export interface AzureOpts {
  life: number;
  /** head (neck-top) position at dragon age `t` seconds */
  head: (t: number, out: THREE.Vector3) => void;
  scale?: number; length?: number; joints?: number;
  form?: number;            // seconds to unfurl to full length
  undulate?: number;        // sway amplitude multiplier
  embers?: number;          // particle budget multiplier (0 disables)
  palette?: Partial<Record<'deep' | 'mid' | 'hi' | 'belly' | 'glow', number>>;
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const sm = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const col = (c: number) => new THREE.Color(c);

function frustum(w0: number, h0: number, w1: number, h1: number, len: number, y0 = 0, y1 = 0) {
  const a = [[-w0, h0 + y0, 0], [w0, h0 + y0, 0], [w0, -h0 + y0, 0], [-w0, -h0 + y0, 0], [-w1, h1 + y1, len], [w1, h1 + y1, len], [w1, -h1 + y1, len], [-w1, -h1 + y1, len]].map(p => new THREE.Vector3(p[0] / 2, p[1] / 2, p[2]));
  const quads = [[1, 0, 4, 5], [3, 2, 6, 7], [0, 3, 7, 4], [2, 1, 5, 6], [0, 1, 2, 3], [5, 4, 7, 6]];
  const pos: number[] = [];
  for (const [p, q, r, s] of quads) for (const i of [p, q, r, p, r, s]) pos.push(a[i].x, a[i].y, a[i].z);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); geo.computeVertexNormals(); return geo;
}

/** a ribbon with verlet-style spring physics (whiskers, mane, beard, tail tuft). */
class Strand {
  pts: THREE.Vector3[]; prev: THREE.Vector3[]; mesh: THREE.Mesh; private pos: Float32Array; private geo: THREE.BufferGeometry;
  constructor(private n: number, private seg: number, private width: number, mat: THREE.Material, private stiff: number, private wave: number, private phase: number) {
    this.pts = Array.from({ length: n }, () => new THREE.Vector3()); this.prev = this.pts.map(p => p.clone());
    this.pos = new Float32Array(n * 6); const uv = new Float32Array(n * 4), idx: number[] = [];
    for (let i = 0; i < n; i++) { uv.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); if (i < n - 1) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  reset(root: THREE.Vector3, dir: THREE.Vector3) { for (let i = 0; i < this.n; i++) { this.pts[i].copy(root).addScaledVector(dir, this.seg * i); this.prev[i].copy(this.pts[i]); } }
  update(dt: number, root: THREE.Vector3, dir: THREE.Vector3, t: number, cam: THREE.Vector3, lift: number) {
    const f = Math.min(2.5, dt * 60), p = this.pts;
    p[0].copy(root); this.prev[0].copy(root);
    for (let i = 1; i < this.n; i++) {
      _v.copy(p[i]).sub(this.prev[i]).multiplyScalar(0.94); this.prev[i].copy(p[i]); p[i].add(_v);
      p[i].y += lift * dt * dt * 60;
      _w.set(-dir.z, 0, dir.x).multiplyScalar(Math.sin(t * 4.2 + i * 0.7 + this.phase) * this.wave * (i / this.n) * dt * 60 * 0.02);
      p[i].add(_w);
      _v.copy(root).addScaledVector(dir, this.seg * i); p[i].lerp(_v, Math.min(1, this.stiff * f));
      _w.copy(p[i]).sub(p[i - 1]); if (_w.lengthSq() < 1e-8) _w.copy(dir); p[i].copy(p[i - 1]).addScaledVector(_w.normalize(), this.seg);
    }
    for (let i = 0; i < this.n; i++) {
      _w.copy(p[Math.min(this.n - 1, i + 1)]).sub(p[Math.max(0, i - 1)]);
      _v.copy(cam).sub(p[i]); _s.crossVectors(_w, _v); if (_s.lengthSq() < 1e-9) _s.set(0, 1, 0); _s.normalize().multiplyScalar(this.width * (0.3 + 0.7 * (1 - i / (this.n - 1))) * 0.5);
      this.pos.set([p[i].x + _s.x, p[i].y + _s.y, p[i].z + _s.z, p[i].x - _s.x, p[i].y - _s.y, p[i].z - _s.z], i * 6);
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

interface Leg { root: THREE.Group; upper: THREE.Group; lower: THREE.Group; paw: THREE.Group; s: number; side: number }

export class AzureDragon {
  readonly group = new THREE.Group();
  readonly head = new THREE.Vector3(); readonly heading = new THREE.Vector3(0, 0, 1);
  alive = true; age = 0; speed = 0;
  /** 0 = solid, 1 = gone. Set a target to let the dragon shatter into mist. */
  dissolve = 0; private disTarget = 0; private disRate = 0;
  private roarT = 0; private roarMax = 1; private power = 0;
  private N: number; private M: number; private S = 10; private scale: number; private L: number; private R: number;
  private joints: THREE.Vector3[]; private P: THREE.Vector3[]; private T: THREE.Vector3[]; private Nn: THREE.Vector3[]; private X: THREE.Vector3[]; private Rad: number[];
  private body: THREE.Mesh; private shell: THREE.Mesh; private bodyGeo: THREE.BufferGeometry; private pos: Float32Array; private nor: Float32Array;
  private fins: THREE.InstancedMesh; private nFins = 38;
  private headG = new THREE.Group(); private jaw = new THREE.Group(); private headQ = new THREE.Quaternion(); private prevN0 = new THREE.Vector3(0, 1, 0);
  private base: THREE.Vector3[] = Array.from({ length: 64 }, () => new THREE.Vector3());
  private legs: Leg[] = []; private strands: { s: Strand; local: THREE.Vector3; at: () => THREE.Vector3; mode: 'head' | 'tail' }[] = [];
  private skin: THREE.ShaderMaterial[] = []; private uDis = { value: 0 }; private uPulse = { value: 0 }; private strandMats: THREE.ShaderMaterial[] = [];
  private shellMat: THREE.ShaderMaterial; private first = true; private emberAcc = 0;
  constructor(private g: Game, private o: AzureOpts) {
    this.scale = o.scale ?? 1; this.N = o.joints ?? 30; this.M = 64; this.L = o.length ?? 14 * this.scale; this.R = 0.36 * this.scale;
    const N = this.N, M = this.M, S = this.S, pal = o.palette ?? {};
    const uT = g.fx.timeU;
    const mk = (flat: boolean, p: { deep: number; mid: number; hi: number; belly: number; glow: number }, hdr = 1) => {
      const m = new THREE.ShaderMaterial({ vertexShader: SKIN_VS, fragmentShader: NOISE + SKIN_FS, defines: flat ? { FLAT: 1 } : {}, fog: false,
        uniforms: { uTime: uT, uDis: this.uDis, uPulse: this.uPulse, uHdr: { value: hdr }, uDeep: { value: col(p.deep) }, uMid: { value: col(p.mid) }, uHi: { value: col(p.hi) }, uBelly: { value: col(p.belly) }, uGlow: { value: col(p.glow) } } });
      this.skin.push(m); return m;
    };
    const P0 = { deep: pal.deep ?? 0x022a3a, mid: pal.mid ?? 0x0b8f88, hi: pal.hi ?? 0x7fffe6, belly: pal.belly ?? 0xc6f2de, glow: pal.glow ?? 0x3df2d4 };
    const bodyMat = mk(false, P0), headMat = mk(true, P0), hornMat = mk(true, { deep: 0x3a7d70, mid: 0xcfe8cf, hi: 0xffffff, belly: 0xffffff, glow: 0xaaffe8 }, 0.7);
    const bone = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.7, 1.55) }), eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 3.4, 3.0) });
    const mouth = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.7, 1.4) });
    // ---- body tube
    this.joints = Array.from({ length: N }, () => new THREE.Vector3());
    const mkv = () => Array.from({ length: M }, () => new THREE.Vector3());
    this.P = mkv(); this.T = mkv(); this.Nn = mkv(); this.X = mkv(); this.Rad = new Array(M).fill(0);
    this.pos = new Float32Array(M * (S + 1) * 3); this.nor = new Float32Array(M * (S + 1) * 3);
    const uv = new Float32Array(M * (S + 1) * 2), idx: number[] = [];
    for (let j = 0; j < M; j++) for (let k = 0; k <= S; k++) { uv[(j * (S + 1) + k) * 2] = j / (M - 1); uv[(j * (S + 1) + k) * 2 + 1] = k / S; if (j < M - 1 && k < S) { const a = j * (S + 1) + k, b = a + S + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
    this.bodyGeo = new THREE.BufferGeometry(); this.bodyGeo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.bodyGeo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); this.bodyGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.bodyGeo.setIndex(idx);
    this.body = new THREE.Mesh(this.bodyGeo, bodyMat); this.body.frustumCulled = false; this.body.renderOrder = 3; this.group.add(this.body);
    this.shellMat = new THREE.ShaderMaterial({ vertexShader: SHELL_VS, fragmentShader: NOISE + SHELL_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.FrontSide,
      uniforms: { uTime: uT, uDis: this.uDis, uShell: { value: this.R * 0.4 }, uAlpha: { value: 1 }, uGlow: { value: col(P0.glow) } } });
    this.shell = new THREE.Mesh(this.bodyGeo, this.shellMat); this.shell.frustumCulled = false; this.shell.renderOrder = 7; this.group.add(this.shell);
    // ---- dorsal fins (instanced pyramids)
    const fg = new THREE.ConeGeometry(0.5, 1, 4); fg.translate(0, 0.5, 0);
    this.fins = new THREE.InstancedMesh(fg, headMat, this.nFins); this.fins.frustumCulled = false; this.fins.renderOrder = 4; this.group.add(this.fins);
    // ---- head
    const hs = this.scale, hg = this.headG; hg.scale.setScalar(hs * 1.0);
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, parent: THREE.Object3D = hg) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.set(rx, ry, rz); me.frustumCulled = false; me.renderOrder = 5; parent.add(me); return me; };
    add(frustum(0.66, 0.54, 0.58, 0.46, 0.85), headMat, 0, 0, -0.2);
    add(frustum(0.54, 0.3, 0.34, 0.24, 1.0, -0.04, 0.05), headMat, 0, 0.0, 0.62);
    add(frustum(0.4, 0.2, 0.46, 0.26, 0.28, 0.0, 0.08), headMat, 0, 0.1, 1.55);       // upturned nose pad
    for (const sx of [-1, 1]) {
      add(frustum(0.22, 0.12, 0.16, 0.1, 0.62), headMat, sx * 0.2, 0.34, 0.28, -0.25, 0, sx * 0.28);  // brow ridge
      add(new THREE.BoxGeometry(0.11, 0.09, 0.2), eye, sx * 0.3, 0.14, 0.52, 0, sx * 0.25, 0);
      add(new THREE.BoxGeometry(0.06, 0.06, 0.3), eye, sx * 0.26, 0.2, 0.62, 0, sx * 0.5, 0);               // eye flare
      add(new THREE.ConeGeometry(0.1, 0.8, 4), headMat, sx * 0.4, -0.05, -0.1, Math.PI / 2 + 0.25, 0, -sx * 0.55); // cheek spike
      add(new THREE.ConeGeometry(0.07, 0.55, 4), headMat, sx * 0.43, -0.2, 0.1, Math.PI / 2 + 0.1, 0, -sx * 0.9);
      add(new THREE.BoxGeometry(0.1, 0.07, 0.1), mouth, sx * 0.13, 0.17, 1.62);                             // nostril
      // horns — branching antlers
      const horn = (pts: number[][], r0: number, r1: number) => {
        for (let i = 0; i < pts.length - 1; i++) {
          const a = new THREE.Vector3(pts[i][0] * sx, pts[i][1], pts[i][2]), b = new THREE.Vector3(pts[i + 1][0] * sx, pts[i + 1][1], pts[i + 1][2]);
          const len = a.distanceTo(b), ra = THREE.MathUtils.lerp(r0, r1, i / (pts.length - 1)), rb = THREE.MathUtils.lerp(r0, r1, (i + 1) / (pts.length - 1));
          const cg = new THREE.CylinderGeometry(rb, ra, len, 5); cg.translate(0, len / 2, 0);
          const me = new THREE.Mesh(cg, hornMat); me.position.copy(a); me.quaternion.setFromUnitVectors(_up, b.clone().sub(a).normalize()); me.frustumCulled = false; me.renderOrder = 5; hg.add(me);
        }
      };
      horn([[0.2, 0.3, -0.05], [0.26, 0.58, -0.35], [0.3, 0.78, -0.82], [0.28, 0.9, -1.36], [0.22, 0.88, -1.8]], 0.11, 0.02);
      horn([[0.27, 0.62, -0.45], [0.46, 0.84, -0.6], [0.62, 1.0, -0.62]], 0.06, 0.015);
      horn([[0.29, 0.74, -0.78], [0.5, 0.78, -1.0], [0.66, 0.74, -1.3]], 0.05, 0.015);
    }
    // jaw (hinged) + teeth
    this.jaw.position.set(0, -0.22, 0.12); hg.add(this.jaw);
    add(frustum(0.48, 0.16, 0.3, 0.12, 1.32, 0, 0.03), headMat, 0, -0.02, 0, 0, 0, 0, this.jaw);
    add(frustum(0.36, 0.05, 0.22, 0.04, 1.1), mouth, 0, 0.08, 0.08, 0, 0, 0, this.jaw);
    for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) {
      add(new THREE.ConeGeometry(0.035, 0.14 + (i === 4 ? 0.12 : 0), 3), bone, sx * (0.2 - i * 0.012), -0.06 + 0.2, 0.28 + i * 0.17, Math.PI, 0, 0);
      add(new THREE.ConeGeometry(0.035, 0.12 + (i === 3 ? 0.14 : 0), 3), bone, sx * (0.2 - i * 0.012), 0.09, 0.32 + i * 0.16, 0, 0, 0, this.jaw);
    }
    this.group.add(hg);
    // ---- legs
    const legAt = [0.17, 0.52];
    for (const s of legAt) for (const side of [-1, 1]) {
      const root = new THREE.Group(), upper = new THREE.Group(), lower = new THREE.Group(), paw = new THREE.Group();
      const sc = hs * (s < 0.3 ? 0.9 : 1);
      add(new THREE.BoxGeometry(0.2, 0.55, 0.22), bodyMat, 0, -0.27, 0, 0, 0, 0, upper);
      lower.position.y = -0.55; upper.add(lower);
      add(new THREE.BoxGeometry(0.15, 0.52, 0.17), bodyMat, 0, -0.26, 0, 0, 0, 0, lower);
      paw.position.y = -0.52; lower.add(paw);
      add(new THREE.BoxGeometry(0.22, 0.12, 0.28), bodyMat, 0, -0.05, 0.04, 0, 0, 0, paw);
      for (let c = -1; c <= 1; c++) add(new THREE.ConeGeometry(0.04, 0.26, 3), bone, c * 0.07, -0.13, 0.2, 1.9, 0, 0, paw);
      root.scale.setScalar(sc); root.add(upper); root.frustumCulled = false; this.group.add(root);
      this.legs.push({ root, upper, lower, paw, s, side });
    }
    // ---- strands: whiskers, beard, mane, tail tuft
    const whiskerMat = this.strandMat(0xbaffee, 1.7), maneMat = this.strandMat(0x3dffcf, 1.5);
    this.strandMats.push(whiskerMat, maneMat);
    const sa = (n: number, seg: number, w: number, mat: THREE.ShaderMaterial, stiff: number, wave: number, local: THREE.Vector3, at: () => THREE.Vector3, mode: 'head' | 'tail' = 'head') => {
      const s = new Strand(n, seg * hs, w * hs, mat, stiff, wave, Math.random() * 6); this.group.add(s.mesh); this.strands.push({ s, local: local.clone().normalize(), at, mode });
    };
    for (const sx of [-1, 1]) {
      const root = () => this.headLocal(sx * 0.17, 0.08, 1.45);
      sa(16, 0.34, 0.09, whiskerMat, 0.018, 9, new THREE.Vector3(sx * 0.7, 0.35, -1), root);
      sa(11, 0.26, 0.07, whiskerMat, 0.03, 6, new THREE.Vector3(sx * 0.35, -0.5, -1), () => this.headLocal(sx * 0.12, -0.2, 1.1));
    }
    sa(9, 0.22, 0.08, whiskerMat, 0.04, 5, new THREE.Vector3(0, -0.6, -1), () => this.headLocal(0, -0.28, 1.2));    // beard
    for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2; sa(12, 0.32, 0.26, maneMat, 0.02, 7, new THREE.Vector3(a * 0.55, 0.2 + (1 - Math.abs(a)) * 0.2, -1), () => this.headLocal(a * 0.3, 0.38, -0.25)); }
    for (let i = 0; i < 3; i++) { const a = i - 1; sa(10, 0.38, 0.34, maneMat, 0.03, 8, new THREE.Vector3(a * 0.5, 0.15, -1), () => this.P[M - 1], 'tail'); }
    this.group.frustumCulled = false;
    g.fx.addTimed(this.group, o.life, (_k, dt) => this.tick(dt));
  }
  private strandMat(c: number, hdr: number) {
    return new THREE.ShaderMaterial({ vertexShader: STRAND_VS, fragmentShader: STRAND_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uCol: { value: col(c) }, uDis: this.uDis, uHdr: { value: hdr } } });
  }
  private headLocal(x: number, y: number, z: number) { return _v.set(x, y, z).multiplyScalar(this.scale).applyQuaternion(this.headQ).add(this.headG.position).clone(); }

  roar(dur = 0.6) { this.roarT = this.roarMax = dur; }
  surge(p: number) { this.power = p; }
  shatter(rate: number) { this.disTarget = 1; this.disRate = rate; }
  kill() { if (!this.alive) return; this.alive = false; this.g.fx.expireTimed(this.group); }
  /** world positions of the body for emitters: s in [0,1] from head to tail */
  at(s: number, out = new THREE.Vector3()) { const j = Math.min(this.M - 1, Math.max(0, Math.round(s * (this.M - 1)))); return out.copy(this.P[j]); }
  radiusAt(s: number) { return this.Rad[Math.min(this.M - 1, Math.max(0, Math.round(s * (this.M - 1))))]; }

  private tick(dt: number) {
    if (!this.alive) return;
    const o = this.o, N = this.N, M = this.M, S = this.S, J = this.joints;
    if (this.first) {
      o.head(0, this.head); const h0 = this.head.clone(); o.head(0.03, _v); this.heading.copy(_v).sub(h0); if (this.heading.lengthSq() < 1e-6) this.heading.set(0, 0, 1); this.heading.normalize();
      for (let i = 0; i < N; i++) J[i].copy(h0);
      this.first = false; this.buildFrames(); this.skinBody(0, 0); this.placeHead(0, true);
      for (const st of this.strands) { const r = st.at(); st.s.reset(r, this.worldDir(st.local)); }
    }
    if (dt <= 0) return;
    dt = Math.min(dt, 1 / 20);
    this.age += dt; const t = this.age;
    // dissolve & surge easing
    if (this.disTarget > this.dissolve) this.dissolve = Math.min(1, this.dissolve + this.disRate * dt);
    this.uDis.value = this.dissolve; this.uPulse.value += (this.power - this.uPulse.value) * Math.min(1, dt * 8);
    this.roarT = Math.max(0, this.roarT - dt);
    // head drive
    o.head(t, _w); _v.copy(_w).sub(J[0]).divideScalar(dt); const sp = _v.length();
    this.speed += (sp - this.speed) * Math.min(1, dt * 8);
    if (sp > 0.3) this.heading.lerp(_v.normalize(), 1 - Math.exp(-dt * 14)).normalize();
    this.head.copy(_w); J[0].copy(_w);
    // follow-the-leader chain (the body inherits the head's exact path, then trails with inertia)
    const rest = (this.L / (N - 1)) * (0.14 + 0.86 * sm(t / (o.form ?? 0.5)));
    for (let i = 1; i < N; i++) {
      _v.copy(J[i]).sub(J[i - 1]); const l = _v.length();
      if (l < 1e-4) _v.copy(this.heading).negate(); else _v.divideScalar(l);
      J[i].copy(J[i - 1]).addScaledVector(_v, rest);
    }
    this.buildFrames(); this.skinBody(t, sp); this.placeHead(dt, false); this.animateLegs(t); this.driveStrands(dt, t); this.fin();
    this.emit(dt);
    this.shellMat.uniforms.uAlpha.value = 0.55 + 0.3 * this.uPulse.value;
    if (this.dissolve >= 1) this.kill();
  }
  private worldDir(local: THREE.Vector3) { return local.clone().applyQuaternion(this.headQ); }
  /** Catmull-Rom resample + parallel-transport frames */
  private buildFrames() {
    const N = this.N, M = this.M, J = this.joints, P = this.P;
    for (let j = 0; j < M; j++) {
      const g = (j / (M - 1)) * (N - 1), i = Math.min(N - 2, Math.floor(g)), u = g - i;
      const p0 = J[Math.max(0, i - 1)], p1 = J[i], p2 = J[i + 1], p3 = J[Math.min(N - 1, i + 2)], u2 = u * u, u3 = u2 * u;
      for (const k of ['x', 'y', 'z'] as const) P[j][k] = 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);
    }
  }
  private skinBody(t: number, sp: number) {
    const M = this.M, S = this.S, P = this.P, T = this.T, Nn = this.Nn, X = this.X, A = (this.o.undulate ?? 1) * (0.4 + 0.6 * Math.min(1, sp / 14));
    // undulation: travelling wave; head/neck stay clean so the head leads
    const base = this.base; for (let j = 0; j < M; j++) base[j].copy(P[j]);
    for (let j = 0; j < M; j++) {
      T[j].copy(base[Math.max(0, j - 1)]).sub(base[Math.min(M - 1, j + 1)]); if (T[j].lengthSq() < 1e-10) T[j].copy(this.heading); T[j].normalize();
    }
    if (T[0].dot(this.heading) < 0) T[0].copy(this.heading);
    _v.copy(this.prevN0).lerp(_up, 0.05); _v.addScaledVector(T[0], -_v.dot(T[0])); if (_v.lengthSq() < 1e-4) _v.set(1, 0, 0).addScaledVector(T[0], -T[0].x);
    Nn[0].copy(_v.normalize()); this.prevN0.copy(Nn[0]);
    for (let j = 1; j < M; j++) { Nn[j].copy(Nn[j - 1]).addScaledVector(T[j], -Nn[j - 1].dot(T[j])); if (Nn[j].lengthSq() < 1e-8) Nn[j].copy(Nn[j - 1]); Nn[j].normalize(); }
    for (let j = 0; j < M; j++) {
      X[j].crossVectors(Nn[j], T[j]).normalize();
      const s = j / (M - 1), amp = this.scale * A * 0.55 * Math.pow(Math.max(0, s - 0.06) / 0.94, 1.35), ph = t * 7.5 - s * 11;
      P[j].copy(base[j]).addScaledVector(X[j], Math.sin(ph) * amp).addScaledVector(Nn[j], Math.cos(ph * 0.8 + 1) * amp * 0.45);
      const prof = (0.78 + 0.3 * sm(s / 0.2)) * Math.pow(1 - s, 0.85) + 0.035;
      this.Rad[j] = this.R * prof;
      const r = this.Rad[j];
      for (let k = 0; k <= S; k++) {
        const a = (k / S) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        _v.copy(Nn[j]).multiplyScalar(c).addScaledVector(X[j], sn);
        const o3 = (j * (S + 1) + k) * 3, ry = c < 0 ? 0.88 : 1;
        this.pos[o3] = P[j].x + _v.x * r * ry; this.pos[o3 + 1] = P[j].y + _v.y * r * ry; this.pos[o3 + 2] = P[j].z + _v.z * r * ry;
        this.nor[o3] = _v.x; this.nor[o3 + 1] = _v.y; this.nor[o3 + 2] = _v.z;
      }
    }
    this.bodyGeo.attributes.position.needsUpdate = true; this.bodyGeo.attributes.normal.needsUpdate = true;
  }
  private placeHead(dt: number, snap: boolean) {
    const T0 = _w.copy(this.T[0]), N0 = this.Nn[0], X0 = this.X[0];
    _m.makeBasis(X0, N0, T0); _q.setFromRotationMatrix(_m);
    if (snap) this.headQ.copy(_q); else this.headQ.slerp(_q, 1 - Math.exp(-dt * 16));
    this.headG.position.copy(this.P[0]); this.headG.quaternion.copy(this.headQ);
    const open = 0.1 + (this.roarMax > 0 ? Math.sin(Math.PI * Math.min(1, this.roarT / this.roarMax)) : 0) * 0.62 + 0.04 * Math.sin(this.age * 9) + 0.06 * Math.min(1, this.speed / 20);
    this.jaw.rotation.x = open;
    this.headG.updateMatrixWorld(true);
  }
  private animateLegs(t: number) {
    const tuck = sm(this.speed / 14), M = this.M;
    for (const L of this.legs) {
      const j = Math.round(L.s * (M - 1)), r = this.Rad[j];
      _m.makeBasis(this.X[j], this.Nn[j], this.T[j]); L.root.quaternion.setFromRotationMatrix(_m);
      L.root.position.copy(this.P[j]).addScaledVector(this.X[j], L.side * r * 0.85).addScaledVector(this.Nn[j], -r * 0.45);
      const ph = t * 6 + (L.side > 0 ? 0 : Math.PI) + L.s * 5;
      L.upper.rotation.x = 0.15 + 1.05 * tuck + Math.sin(ph) * 0.38 * (1 - tuck * 0.7);
      L.upper.rotation.z = -L.side * (0.35 + 0.2 * tuck);
      L.lower.rotation.x = -0.55 - 0.55 * tuck - Math.max(0, Math.cos(ph)) * 0.35 * (1 - tuck);
      L.paw.rotation.x = 0.55 + 0.25 * tuck;
    }
  }
  private driveStrands(dt: number, t: number) {
    const cam = this.g.camera.position;
    for (const st of this.strands) {
      const root = st.at(), dir = st.mode === 'tail' ? _w.copy(this.T[this.M - 1]).negate().add(_s.set(st.local.x * 0.4, st.local.y * 0.2, 0)).normalize().clone() : this.worldDir(st.local);
      st.s.update(dt, root, dir, t, cam, st.mode === 'tail' ? 0.0004 : 0.0008);
    }
  }
  private fin() {
    const M = this.M, n = this.nFins, h = this.scale;
    for (let i = 0; i < n; i++) {
      const s = 0.035 + (i / (n - 1)) * 0.9, j = Math.round(s * (M - 1));
      _m.makeBasis(this.X[j], this.Nn[j], this.T[j]); _q.setFromRotationMatrix(_m);
      _q.multiply(new THREE.Quaternion().setFromAxisAngle(_s.set(1, 0, 0), -0.6));
      const ht = h * (0.1 + 0.36 * (1 - s * 0.7)) * sm(s / 0.07) * (1 - sm((s - 0.86) / 0.1)) * (i % 2 ? 0.78 : 1);
      _v.copy(this.P[j]).addScaledVector(this.Nn[j], this.Rad[j] * 0.92);
      _m.compose(_v, _q, _w.set(h * 0.17 * (1 - s * 0.5), Math.max(0.001, ht), h * 0.17 * (1 - s * 0.5)));
      this.fins.setMatrixAt(i, _m);
    }
    this.fins.instanceMatrix.needsUpdate = true;
  }
  private emit(dt: number) {
    const k = this.o.embers ?? 1; if (k <= 0 || this.dissolve > 0.9) return;
    this.emberAcc += dt * 60 * k * (0.6 + Math.min(1.6, this.speed / 12));
    const fx = this.g.fx;
    while (this.emberAcc >= 1) {
      this.emberAcc -= 1; const s = Math.random() * 0.95, j = Math.round(s * (this.M - 1)), r = this.Rad[j] * 1.05;
      _v.copy(this.Nn[j]).multiplyScalar(Math.cos(Math.random() * 6.28)).addScaledVector(this.X[j], Math.sin(Math.random() * 6.28));
      fx.glow.spawn(this.P[j].x + _v.x * r, this.P[j].y + _v.y * r, this.P[j].z + _v.z * r, _v.x * 0.9 - this.heading.x * 0.7, _v.y * 0.9 + 0.5, _v.z * 0.9 - this.heading.z * 0.7, 0.45 + Math.random() * 0.35, (0.05 + Math.random() * 0.04) * this.scale + 0.02, Math.random() < 0.35 ? 0xe6fff6 : 0x42ffd0, -0.4, 1.4, { kind: P_EMBER, hdr: 2.2 });
    }
  }
  /** a burst of scale shards along the body (impact / death) */
  burst(n: number, spd = 5) {
    const fx = this.g.fx;
    for (let i = 0; i < n; i++) {
      const j = Math.floor(Math.random() * this.M), r = this.Rad[j];
      _v.set(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).normalize();
      fx.glow.spawn(this.P[j].x + _v.x * r, this.P[j].y + _v.y * r, this.P[j].z + _v.z * r, _v.x * spd, _v.y * spd + 1, _v.z * spd, 0.55 + Math.random() * 0.6, (0.07 + Math.random() * 0.08) * this.scale + 0.03, Math.random() < 0.3 ? 0xffffff : Math.random() < 0.6 ? 0x2dffc0 : 0x16b8e8, 3, 1.4, { kind: P_EMBER, hdr: 2.3 });
    }
  }
}
