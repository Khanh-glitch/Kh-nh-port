import * as THREE from 'three';
import type { Game } from '../game';
import { audio } from '../audio';

// =====================================================================================
//  KASTEL · BÃO ĐẠN THANH TRỪNG — Heavy Artillery Execution VFX kit.
//  Every layer has one job and is pooled / instanced, so a 6-second barrage costs a handful of draw calls:
//    Quads   hard-edged pixel-art muzzle flowers, fork/side jets, air-compression rings, skull sigil
//    Tracers tapered additive streaks (bullet-shaped prisms, white-hot core + amber sheath), shell whistles
//    Sparks  velocity-stretched streaks that bounce on the floor (never round dots)
//    Rigid   brass casings + shotgun hulls + debris with real gravity, bounce, spin and rest
//    Puffs   billboard smoke (fire-lit then charcoal) and additive fire, fbm-eroded with 4 hard bands
//    Blasts  fresnel fireball / shock shells, plus thermobaric `explode`
//  Everything lives in this object: update() ticks it, clear() wipes it (round reset / abort).
// =====================================================================================

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]) => a[(Math.random() * a.length) | 0];
const hdr = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color(), _e2 = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// ------------------------------------------------------------------ pixel-art textures
const texCache = new Map<string, THREE.CanvasTexture>();
function canvasTex(draw: (x: CanvasRenderingContext2D, S: number) => void, S = 64) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d')!; x.imageSmoothingEnabled = false; draw(x, S);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false;
  return t;
}
const LAYERS: [number, string][] = [[1, '#ff3410'], [0.72, '#ffa826'], [0.42, '#fff2d0']];
function polyLayers(x: CanvasRenderingContext2D, ox: number, oy: number, pts: [number, number][]) {
  for (const [k, col] of LAYERS) { x.fillStyle = col; x.beginPath(); pts.forEach(([px, py], i) => { const X_ = ox + (px - ox) * k, Y_ = oy + (py - oy) * k; if (i) x.lineTo(X_, Y_); else x.moveTo(X_, Y_); }); x.closePath(); x.fill(); }
}
function star(n: number, rIn: number, jit: number, rot: number) {
  return canvasTex((x, S) => {
    const pts: [number, number][] = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 + rot, h = Math.abs(Math.sin(i * 12.9898 + n * 3.1));
      const r = (i % 2 ? rIn : 1 - jit * h) * S * 0.48; pts.push([S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r]);
    }
    polyLayers(x, S / 2, S / 2, pts);
  });
}
function prong(ox: number, oy: number, ang: number, len: number, w: number): [number, number][] {
  const c = Math.cos(ang), s = Math.sin(ang), nx = -s, ny = c;
  return [[ox + nx * w, oy + ny * w], [ox + c * len * 0.55 + nx * w * 1.5, oy + s * len * 0.55 + ny * w * 1.5], [ox + c * len, oy + s * len], [ox + c * len * 0.55 - nx * w * 1.5, oy + s * len * 0.55 - ny * w * 1.5], [ox - nx * w, oy - ny * w]];
}
const SKULL = ['....########....', '...##########...', '..############..', '..############..', '..##..####..##..', '..##..####..##..', '..############..', '...####..####...', '...##########...', '....########....', '....#.#..#.#....', '....#.#..#.#....'];
function tex(name: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  let t = texCache.get(name); if (t) return t;
  switch (name) {
    case 'bloom': t = star(6, 0.38, 0.5, 0.2); break;
    case 'gat': t = star(8, 0.2, 0.62, 0.1); break;
    case 'gat2': t = canvasTex((x, S) => { for (const a of [-0.6, -0.3, 0, 0.3, 0.6]) polyLayers(x, 4, S / 2, prong(4, S / 2, a, S * (0.98 - Math.abs(a) * 0.55), 4 - Math.abs(a) * 3)); }); break;
    case 'tongue': t = canvasTex((x, S) => polyLayers(x, 3, S / 2, [[3, S / 2 - 3], [S * 0.3, S / 2 - 13], [S * 0.62, S / 2 - 6], [S - 2, S / 2], [S * 0.62, S / 2 + 6], [S * 0.3, S / 2 + 13], [3, S / 2 + 3]])); break;
    case 'crown': t = star(11, 0.62, 0.3, 0); break;
    case 'cross': t = star(4, 0.14, 0.12, Math.PI / 4); break;
    case 'jet': t = canvasTex((x, S) => polyLayers(x, 4, S / 2, [[4, S / 2 - 7], [S * 0.4, S / 2 - 15], [S - 3, S / 2], [S * 0.4, S / 2 + 15], [4, S / 2 + 7]])); break;
    case 'fork': t = canvasTex((x, S) => { for (const a of [-0.42, 0, 0.42]) polyLayers(x, 5, S / 2, prong(5, S / 2, a, a ? S * 0.82 : S * 0.96, 5)); }); break;
    case 'side': t = canvasTex((x, S) => { polyLayers(x, 6, S / 2, prong(6, S / 2, 0, S * 0.97, 7)); for (const s of [-1, 1]) polyLayers(x, 12, S / 2, prong(12, S / 2, s * 1.35, S * 0.46, 4)); for (const a of [-0.3, 0.3]) polyLayers(x, 8, S / 2, prong(8, S / 2, a, S * 0.7, 3.5)); }); break;
    case 'ring': t = canvasTex((x, S) => { x.lineWidth = 5; x.strokeStyle = '#ffa826'; x.beginPath(); x.arc(S / 2, S / 2, S * 0.4, 0, 7); x.stroke(); x.lineWidth = 2; x.strokeStyle = '#fff2d0'; x.beginPath(); x.arc(S / 2, S / 2, S * 0.4, 0, 7); x.stroke(); }); break;
    case 'skull': t = canvasTex((x, S) => {
      const p = S / 16; x.fillStyle = '#fff';
      SKULL.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') x.fillRect(i * p, (j + 1) * p, p, p); }));
      for (let i = 0; i < 2; i++) { x.save(); x.translate(S / 2, S * 0.8); x.rotate(i ? 0.55 : -0.55); x.fillRect(-S * 0.46, -p * 0.5, S * 0.92, p); x.restore(); }
    }, 64); break;
    default: t = star(5, 0.4, 0.4, 0);
  }
  texCache.set(name, t); return t;
}

// ------------------------------------------------------------------ geometry: tapered streak (tail point → shoulder → head tip)
function streakGeo() {
  const P = [0, 0, 0, -0.5, -0.5, 0.78, 0.5, -0.5, 0.78, 0.5, 0.5, 0.78, -0.5, 0.5, 0.78, 0, 0, 1];
  const C = [0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1, 1, 1];
  const I = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1, 5, 2, 1, 5, 3, 2, 5, 4, 3, 5, 1, 4];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  return g;
}
const addMat = (o: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, ...o });

// ------------------------------------------------------------------ Quads: flash flowers / jets / rings / skull
type QMode = 'bill' | 'axis' | 'face' | 'flat';
interface Q { m: THREE.Mesh; v: string; mode: QMode; t: number; life: number; s0: number; s1: number; size: number; wid: number; rot: number; spin: number; dir: THREE.Vector3; roll: number; a: number }
class Quads {
  private plane = new THREE.PlaneGeometry(1, 1);
  private axis = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);
  private pool = new Map<string, THREE.Mesh[]>(); private live: Q[] = [];
  constructor(private g: Game, private root: THREE.Group) {}
  spawn(v: string, mode: QMode, at: THREE.Vector3, o: { size: number; life: number; col?: number; hdr?: number; dir?: THREE.Vector3; rot?: number; spin?: number; roll?: number; wid?: number; s0?: number; s1?: number; a?: number }) {
    const key = v + (mode === 'axis' ? 'A' : 'P');
    let m = this.pool.get(key)?.pop();
    if (!m) { m = new THREE.Mesh(mode === 'axis' ? this.axis : this.plane, addMat({ map: tex(v) })); m.frustumCulled = false; m.renderOrder = 8; m.userData.key = key; this.root.add(m); }
    (m.material as THREE.MeshBasicMaterial).color.copy(hdr(o.col ?? 0xffffff, o.hdr ?? 2.4)); m.visible = true; m.position.copy(at);
    this.live.push({ m, v, mode, t: 0, life: o.life, s0: o.s0 ?? 0.6, s1: o.s1 ?? 1.1, size: o.size, wid: o.wid ?? 1, rot: o.rot ?? 0, spin: o.spin ?? 0, dir: (o.dir ?? Z).clone(), roll: o.roll ?? 0, a: o.a ?? 1 });
  }
  private free(q: Q) { q.m.visible = false; const k = q.m.userData.key as string; if (!this.pool.has(k)) this.pool.set(k, []); this.pool.get(k)!.push(q.m); }
  update(dt: number) {
    const cam = this.g.camera;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const q = this.live[i]; q.t += dt; const k = q.t / q.life;
      if (k >= 1) { this.free(q); this.live.splice(i, 1); continue; }
      const m = q.m, sz = q.size * THREE.MathUtils.lerp(q.s0, q.s1, Math.sqrt(k));
      (m.material as THREE.MeshBasicMaterial).opacity = q.a * Math.min(1, (1 - k) * 2.2);
      q.rot += q.spin * dt;
      if (q.mode === 'bill') { m.quaternion.copy(cam.quaternion); m.rotateZ(q.rot); m.scale.set(sz, sz, 1); }
      else if (q.mode === 'axis') { m.quaternion.setFromUnitVectors(X, q.dir); m.rotateX(q.roll); m.scale.set(sz, sz * q.wid, 1); }
      else if (q.mode === 'face') { m.quaternion.setFromUnitVectors(Z, q.dir); m.rotateZ(q.rot); m.scale.set(sz, sz, 1); }
      else { m.rotation.set(-Math.PI / 2, 0, q.rot); m.scale.set(sz, sz, 1); }
    }
  }
  clear() { for (const q of this.live) this.free(q); this.live.length = 0; }
}

// ------------------------------------------------------------------ Puffs: smoke (normal blend) / fire (additive), billboarded in the vertex shader
const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }`;
class Puffs {
  mesh: THREE.Mesh; private n: number; private head = 0;
  private pos: Float32Array; private vel: Float32Array; private life: Float32Array; private age: Float32Array; private s0: Float32Array; private s1: Float32Array; private buoy: Float32Array; private drag: Float32Array;
  private aPos: THREE.InstancedBufferAttribute; private aPar: THREE.InstancedBufferAttribute; private aCol: THREE.InstancedBufferAttribute;
  constructor(root: THREE.Group, n: number, fire: boolean) {
    this.n = n;
    const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index; geo.setAttribute('position', base.getAttribute('position')); geo.setAttribute('uv', base.getAttribute('uv'));
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.age = new Float32Array(n).fill(9); this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.buoy = new Float32Array(n); this.drag = new Float32Array(n);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aPar = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
    geo.setAttribute('iPos', this.aPos); geo.setAttribute('iPar', this.aPar); geo.setAttribute('iCol', this.aCol); geo.instanceCount = n;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide,
      defines: fire ? { FIRE: 1 } : {},
      vertexShader: `attribute vec3 iPos; attribute vec4 iPar; attribute vec3 iCol; varying vec2 vUv; varying vec4 vP; varying vec3 vC;
        void main(){ vUv=uv; vP=iPar; vC=iCol; vec4 mv=viewMatrix*vec4(iPos,1.0);
          float a=iPar.z*6.2831+iPar.y*(iPar.z-0.5)*2.5; vec2 q=position.xy; q=vec2(q.x*cos(a)-q.y*sin(a), q.x*sin(a)+q.y*cos(a));
          mv.xy+=q*iPar.x; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: NOISE + `varying vec2 vUv; varying vec4 vP; varying vec3 vC;
        void main(){ vec2 p=vUv*2.0-1.0; float d=length(p); if(d>1.0) discard; float t=vP.y;
          float n=fbm(p*1.7+vP.z*17.0+vec2(0.0,-t*1.3));
          float body=(1.0-d)*1.3-n*0.8+(1.0-t)*0.38-t*0.22; float cut=floor(clamp(body*4.0,0.0,3.99)); if(cut<1.0) discard; float b=cut/3.0;
          #ifdef FIRE
            float k=clamp(b*0.55+(1.0-t)*0.75*vP.w+n*0.25-0.18,0.0,1.0);
            vec3 c=mix(vec3(0.55,0.04,0.0),vec3(1.7,0.42,0.04),smoothstep(0.08,0.4,k)); c=mix(c,vec3(2.0,1.2,0.35),smoothstep(0.5,0.85,k)); c=mix(c,vec3(2.6,2.2,1.5),smoothstep(0.92,1.0,k));
            gl_FragColor=vec4(c, smoothstep(1.0,0.4,t)*0.55);
          #else
            vec3 base=mix(vec3(0.02,0.019,0.02),vec3(0.2,0.19,0.18),b*n*1.3)*vC;
            float fire=vP.w*pow(1.0-t,3.8)*smoothstep(0.3,1.0,n+(1.0-d)*0.5);
            vec3 col=base+vec3(1.6,0.45,0.08)*fire*(0.4+b);
            gl_FragColor=vec4(col,(0.6+0.15*b)*smoothstep(1.0,0.55,t));
          #endif
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; root.add(this.mesh);
  }
  spawn(p: THREE.Vector3, v: THREE.Vector3, o: { life: number; s0: number; s1: number; buoy?: number; drag?: number; heat?: number; tint?: [number, number, number] }) {
    const i = this.head, j = i * 3; this.head = (this.head + 1) % this.n;
    this.pos[j] = p.x; this.pos[j + 1] = p.y; this.pos[j + 2] = p.z; this.vel[j] = v.x; this.vel[j + 1] = v.y; this.vel[j + 2] = v.z;
    this.life[i] = o.life; this.age[i] = 0; this.s0[i] = o.s0; this.s1[i] = o.s1; this.buoy[i] = o.buoy ?? 0; this.drag[i] = o.drag ?? 1;
    this.aPos.setXYZ(i, p.x, p.y, p.z); this.aPar.setXYZW(i, o.s0, 0, Math.random(), o.heat ?? 0);
    const t = o.tint ?? [1, 1, 1]; this.aCol.setXYZ(i, t[0], t[1], t[2]); this.aCol.needsUpdate = true; this.mesh.visible = true;
  }
  update(dt: number) {
    if (!this.mesh.visible) return;
    let any = 0;
    for (let i = 0; i < this.n; i++) {
      const j = i * 3;
      if (this.age[i] >= this.life[i]) { if (this.aPar.getX(i) !== 0) this.aPar.setX(i, 0); continue; }
      any++; this.age[i] += dt; const t = Math.min(1, this.age[i] / this.life[i]);
      const dr = Math.exp(-this.drag[i] * dt); this.vel[j] *= dr; this.vel[j + 1] = this.vel[j + 1] * dr + this.buoy[i] * dt; this.vel[j + 2] *= dr;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      if (this.pos[j + 1] < 0.05) { this.pos[j + 1] = 0.05; this.vel[j + 1] *= -0.2; }
      this.aPos.setXYZ(i, this.pos[j], this.pos[j + 1], this.pos[j + 2]);
      const sz = this.s0[i] + (this.s1[i] - this.s0[i]) * (1 - Math.pow(1 - t, 2.2));
      this.aPar.setX(i, sz); this.aPar.setY(i, t);
    }
    this.aPos.needsUpdate = true; this.aPar.needsUpdate = true;
    if (!any) this.mesh.visible = false;
  }
  clear() { this.age.fill(9); (this.aPar.array as Float32Array).fill(0); this.aPar.needsUpdate = true; this.mesh.visible = false; }
}

// ------------------------------------------------------------------ Tracers: bullets, pellets and falling shells
interface Tr { a: THREE.Vector3; d: THREE.Vector3; total: number; h: number; speed: number; len: number; w: number; col: number; glow: number; hit?: () => void; trail: boolean; fired: boolean }
class Tracers {
  private N = 520; private live: Tr[] = [];
  private glow: THREE.InstancedMesh; private core: THREE.InstancedMesh;
  constructor(root: THREE.Group, private puffs: { smoke: Puffs; fire: Puffs }) {
    const geo = streakGeo(), mk = () => { const m = new THREE.InstancedMesh(geo, addMat({ vertexColors: true }), this.N); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; for (let i = 0; i < this.N; i++) { m.setMatrixAt(i, ZERO); m.setColorAt(i, _c.set(0)); } root.add(m); return m; };
    this.glow = mk(); this.core = mk();
  }
  fire(a: THREE.Vector3, b: THREE.Vector3, o: { speed?: number; len?: number; w?: number; col?: number; glow?: number; ext?: number; hit?: () => void; trail?: boolean } = {}) {
    if (this.live.length >= this.N) return;
    const d = _a.copy(b).sub(a), L = d.length(); if (L < 0.05) return; d.divideScalar(L);
    this.live.push({ a: a.clone(), d: d.clone(), total: L * (o.ext ?? 1), h: 0, speed: o.speed ?? 170, len: o.len ?? 5.5, w: o.w ?? 0.07, col: o.col ?? 0xffc23a, glow: o.glow ?? 0xff7a1a, hit: o.hit, trail: !!o.trail, fired: false });
    this.glow.visible = this.core.visible = true;
  }
  update(dt: number) {
    if (!this.live.length) { this.glow.visible = this.core.visible = false; return; }
    let n = 0;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const t = this.live[i]; t.h += t.speed * dt;
      if (!t.fired && t.h >= t.total) { t.fired = true; t.hit?.(); }
      if (t.trail) {
        _b.copy(t.a).addScaledVector(t.d, Math.min(t.h, t.total));
        this.puffs.smoke.spawn(_b, _a.set(rnd(-.3, .3), rnd(-.2, .3), rnd(-.3, .3)), { life: rnd(1.2, 1.8), s0: 0.5, s1: 1.7, drag: 1.4, heat: 0.6 });
        this.puffs.fire.spawn(_b, _a.set(0, 0, 0), { life: 0.16, s0: t.w * 7, s1: t.w * 3, heat: 1 });
      }
      if (t.h - t.len >= t.total) this.live.splice(i, 1);
    }
    for (let i = 0; i < this.live.length && n < this.N; i++) {
      const t = this.live[i], head = Math.min(t.h, t.total), tail = Math.max(0, t.h - t.len), seg = head - tail; if (seg < 0.02) continue;
      _b.copy(t.a).addScaledVector(t.d, tail); _q.setFromUnitVectors(Z, t.d);
      _m.compose(_b, _q, _s.set(t.w * 2.3, t.w * 2.3, seg)); this.glow.setMatrixAt(n, _m); this.glow.setColorAt(n, hdr(t.glow, 0.6));
      _m.compose(_b, _q, _s.set(t.w, t.w, seg)); this.core.setMatrixAt(n, _m); this.core.setColorAt(n, hdr(t.col, 3.4));
      n++;
    }
    for (let i = n; i < Math.min(this.N, n + 6); i++) { this.glow.setMatrixAt(i, ZERO); this.core.setMatrixAt(i, ZERO); }
    this.glow.count = this.core.count = Math.min(this.N, n + 6);
    for (const m of [this.glow, this.core]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  clear() { this.live.length = 0; this.glow.visible = this.core.visible = false; }
}

// ------------------------------------------------------------------ Sparks: velocity-stretched streaks that skip along the floor
class Sparks {
  private N = 900; private p = new Float32Array(this.N * 3); private v = new Float32Array(this.N * 3); private life = new Float32Array(this.N); private max = new Float32Array(this.N); private w = new Float32Array(this.N); private col = new Float32Array(this.N); private head = 0;
  mesh: THREE.InstancedMesh;
  constructor(root: THREE.Group, private floor: (p: THREE.Vector3) => number) {
    this.mesh = new THREE.InstancedMesh(streakGeo(), addMat({ vertexColors: true }), this.N); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.visible = false;
    for (let i = 0; i < this.N; i++) { this.mesh.setMatrixAt(i, ZERO); this.mesh.setColorAt(i, _c.set(0)); } root.add(this.mesh);
  }
  spawn(at: THREE.Vector3, v: THREE.Vector3, life = 0.5, w = 0.05, hot = 0) {
    const i = this.head; this.head = (this.head + 1) % this.N; const j = i * 3;
    this.p[j] = at.x; this.p[j + 1] = at.y; this.p[j + 2] = at.z; this.v[j] = v.x; this.v[j + 1] = v.y; this.v[j + 2] = v.z; this.life[i] = this.max[i] = life; this.w[i] = w; this.col[i] = hot; this.mesh.visible = true;
  }
  update(dt: number) {
    if (!this.mesh.visible) return;
    let any = 0;
    for (let i = 0; i < this.N; i++) {
      const j = i * 3;
      if (this.life[i] <= 0) continue;
      any++; this.life[i] -= dt;
      if (this.life[i] <= 0) { this.mesh.setMatrixAt(i, ZERO); continue; }
      this.v[j + 1] -= 17 * dt; const dr = Math.exp(-0.9 * dt); this.v[j] *= dr; this.v[j + 2] *= dr;
      this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt;
      _a.set(this.p[j], this.p[j + 1], this.p[j + 2]); const fy = this.floor(_a) + 0.03;
      if (this.p[j + 1] < fy && this.v[j + 1] < 0) { this.p[j + 1] = fy; this.v[j + 1] *= -0.34; this.v[j] *= 0.7; this.v[j + 2] *= 0.7; _a.y = fy; }
      _b.set(this.v[j], this.v[j + 1], this.v[j + 2]); const sp = _b.length(), f = this.life[i] / this.max[i];
      if (sp < 0.05) { this.mesh.setMatrixAt(i, ZERO); continue; }
      const len = THREE.MathUtils.clamp(sp * 0.05, 0.1, 2.2), w = this.w[i] * (0.35 + f * 0.65);
      _q.setFromUnitVectors(Z, _b.divideScalar(sp)); _a.addScaledVector(_b, -len * 0.5);
      this.mesh.setMatrixAt(i, _m.compose(_a, _q, _s.set(w, w, len)));
      _c.setHex(this.col[i] > 0.5 ? 0xffffff : 0xffc23a).lerp(_e2.setHex(0xff3a10), 1 - f).multiplyScalar(2.4 * (0.35 + f)); this.mesh.setColorAt(i, _c);
    }
    this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    if (!any) this.mesh.visible = false;
  }
  clear() { this.life.fill(0); for (let i = 0; i < this.N; i++) this.mesh.setMatrixAt(i, ZERO); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = false; }
}

// ------------------------------------------------------------------ Rigid: brass, hulls, debris — gravity, bounce, spin, rest
class Rigid {
  private p: Float32Array; private v: Float32Array; private life: Float32Array; private sz: Float32Array; private qs: THREE.Quaternion[]; private w: Float32Array; private yaw: Float32Array; private rested: Uint8Array; private head = 0;
  mesh: THREE.InstancedMesh; private lastClink = 0;
  constructor(root: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, private N: number, private floor: (p: THREE.Vector3) => number, private lay: boolean, private sound: boolean) {
    this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.life = new Float32Array(N); this.sz = new Float32Array(N * 3); this.w = new Float32Array(N * 3); this.yaw = new Float32Array(N); this.rested = new Uint8Array(N);
    this.qs = Array.from({ length: N }, () => new THREE.Quaternion());
    this.mesh = new THREE.InstancedMesh(geo, mat, N); this.mesh.frustumCulled = false; this.mesh.visible = false;
    for (let i = 0; i < N; i++) { this.mesh.setMatrixAt(i, ZERO); this.mesh.setColorAt(i, _c.set(0xd9a441)); } root.add(this.mesh);
  }
  spawn(at: THREE.Vector3, v: THREE.Vector3, size: [number, number, number], color: number, life = 5.5) {
    const i = this.head; this.head = (this.head + 1) % this.N; const j = i * 3;
    this.p[j] = at.x; this.p[j + 1] = at.y; this.p[j + 2] = at.z; this.v[j] = v.x; this.v[j + 1] = v.y; this.v[j + 2] = v.z;
    this.sz[j] = size[0]; this.sz[j + 1] = size[1]; this.sz[j + 2] = size[2]; this.w[j] = rnd(-30, 30); this.w[j + 1] = rnd(-12, 12); this.w[j + 2] = rnd(-30, 30);
    this.life[i] = life * rnd(0.85, 1.1); this.rested[i] = 0; this.yaw[i] = rnd(0, 6.28); this.qs[i].setFromEuler(_e.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)));
    this.mesh.setColorAt(i, _c.set(color)); if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; this.mesh.visible = true;
  }
  update(dt: number) {
    if (!this.mesh.visible) return;
    let any = 0; this.lastClink -= dt;
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) continue; const j = i * 3; any++; this.life[i] -= dt;
      if (this.life[i] <= 0) { this.mesh.setMatrixAt(i, ZERO); continue; }
      if (!this.rested[i]) {
        this.v[j + 1] -= 24 * dt;
        this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt;
        _a.set(this.p[j], this.p[j + 1], this.p[j + 2]); const fy = this.floor(_a) + this.sz[j + 2] * 0.35 + 0.02;
        if (this.p[j + 1] < fy) {
          this.p[j + 1] = fy;
          if (this.v[j + 1] < -1.6 && this.sound && this.lastClink <= 0 && Math.random() < 0.5) { audio.casing(); this.lastClink = 0.05; }
          this.v[j + 1] *= -0.4; this.v[j] *= 0.62; this.v[j + 2] *= 0.62; this.w[j] *= 0.6; this.w[j + 1] *= 0.6; this.w[j + 2] *= 0.6;
          if (Math.abs(this.v[j + 1]) < 0.9) { this.rested[i] = 1; this.v[j] = this.v[j + 1] = this.v[j + 2] = 0; }
        }
        _q.setFromEuler(_e.set(this.w[j] * dt, this.w[j + 1] * dt, this.w[j + 2] * dt)); this.qs[i].premultiply(_q).normalize();
      } else if (this.lay) {
        _q.setFromEuler(_e.set(Math.PI / 2, this.yaw[i], 0)); this.qs[i].slerp(_q, Math.min(1, dt * 14));
      }
      const s = Math.min(1, this.life[i] / 0.7);
      this.mesh.setMatrixAt(i, _m.compose(_a.set(this.p[j], this.p[j + 1], this.p[j + 2]), this.qs[i], _s.set(this.sz[j] * s, this.sz[j + 1] * s, this.sz[j + 2] * s)));
    }
    this.mesh.instanceMatrix.needsUpdate = true; if (!any) this.mesh.visible = false;
  }
  clear() { this.life.fill(0); for (let i = 0; i < this.N; i++) this.mesh.setMatrixAt(i, ZERO); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.visible = false; }
}

interface Blast { m: THREE.Mesh; t: number; life: number; r: number; grow: number }
interface Lob { m: THREE.Group; a: THREE.Vector3; b: THREE.Vector3; t: number; T: number; arc: number; done: () => void; led: THREE.Mesh }

export class KastelBarrage {
  readonly root = new THREE.Group();
  floor: (p: THREE.Vector3) => number = () => 0;
  private quads: Quads; private smoke: Puffs; private fire: Puffs; private tracers: Tracers; private sparks: Sparks; private brass: Rigid; private debris: Rigid;
  private blasts: Blast[] = []; private lobs: Lob[] = []; private sphere = new THREE.IcosahedronGeometry(1, 2); private shake = 0;
  constructor(private g: Game) {
    g.scene.add(this.root);
    const fl = (p: THREE.Vector3) => this.floor(p);
    this.smoke = new Puffs(this.root, 1100, false); this.fire = new Puffs(this.root, 520, true);
    this.quads = new Quads(g, this.root); this.tracers = new Tracers(this.root, { smoke: this.smoke, fire: this.fire }); this.sparks = new Sparks(this.root, fl);
    this.brass = new Rigid(this.root, new THREE.CylinderGeometry(0.5, 0.5, 1, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.7, emissive: 0x3a1c06, emissiveIntensity: 0.8 }), 900, fl, true, true);
    this.debris = new Rigid(this.root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshToonMaterial({ color: 0xffffff }), 260, fl, false, false);
  }
  dispose() {
    this.clear();
    const geometry = new Set<THREE.BufferGeometry>([this.sphere]), materials = new Set<THREE.Material>();
    this.root.traverse(o => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o instanceof THREE.Mesh) { geometry.add(o.geometry); for (const m of [o.material].flat()) materials.add(m); }
    });
    geometry.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
    this.root.removeFromParent();
  }
  clear() {
    this.quads.clear(); this.smoke.clear(); this.fire.clear(); this.tracers.clear(); this.sparks.clear(); this.brass.clear(); this.debris.clear();
    for (const b of this.blasts) { this.root.remove(b.m); (b.m.material as THREE.Material).dispose(); } this.blasts.length = 0;
    for (const l of this.lobs) this.g.fx.removeObj(l.m); this.lobs.length = 0;
  }

  // ---------------------------------------------------------------- muzzle: jets + flower + compression ring + light + smoke + forward streaks
  muzzle(at: THREE.Vector3, dir: THREE.Vector3, kind: 'pistol' | 'rifle' | 'shotgun' | 'gatling') {
    if ((kind as string) === 'gatling') return this.gatlingMuzzle(at, dir);
    const big = kind === 'shotgun' ? 1 : kind === 'rifle' ? 0.7 : 0.45, L = kind === 'shotgun' ? 5 : kind === 'rifle' ? 2.8 : 1.9;
    const jet = kind === 'shotgun' ? 'side' : Math.random() < 0.55 ? 'fork' : 'jet';
    for (const roll of [0, Math.PI / 2]) this.quads.spawn(jet, 'axis', at, { size: L * rnd(0.85, 1.1), wid: 0.62, life: 0.05 + big * 0.035, dir, roll, s0: 0.45, s1: 1.1, col: 0xffc25a, hdr: 2.6 });
    this.quads.spawn(pick(['bloom', 'crown', 'cross']), 'bill', at, { size: 0.8 + big * 1.4, life: 0.055 + big * 0.03, rot: rnd(0, 6.28), spin: rnd(-9, 9), s0: 0.6, s1: 1.15, hdr: 3 });
    this.quads.spawn('bloom', 'bill', at, { size: 0.45 + big * 0.5, life: 0.04, rot: rnd(0, 6), col: 0xffffff, hdr: 3.6 });
    _a.copy(at).addScaledVector(dir, 0.3);
    this.quads.spawn('ring', 'face', _a, { size: 0.4, life: 0.1 + big * 0.04, dir, s0: 1, s1: 2.6 + big * 2, col: 0xffe2b0, hdr: 1.5, a: 0.55 });
    this.g.fx.light(at, 0xffa840, 14 + big * 32, 0.08, 9);
    for (let i = 0; i < 2 + big * 3; i++) this.smoke.spawn(_a.copy(at).addScaledVector(dir, rnd(0.1, 0.5)), _b.copy(dir).multiplyScalar(rnd(1, 4)).add(_s.set(rnd(-.5, .5), rnd(0.2, 1.2), rnd(-.5, .5))), { life: rnd(1.1, 1.9), s0: 0.22, s1: 0.9 + big * 0.8, buoy: 0.7, drag: 1.5, heat: 0.7, tint: [1.2, 1.2, 1.25] });
    for (let i = 0; i < 4 + big * 8; i++) this.sparks.spawn(at, _b.copy(dir).multiplyScalar(rnd(22, 55)).add(_s.set(rnd(-7, 7), rnd(-4, 7), rnd(-7, 7))), rnd(0.12, 0.3), 0.045);
  }
  /** brass kicked out of the ejection port with real tumble; shotgun hulls are red */
  eject(at: THREE.Vector3, right: THREE.Vector3, kind: 'pistol' | 'rifle' | 'shotgun' | 'gatling') {
    const sp = rnd(2.4, 5), sh = kind === 'shotgun';
    this.brass.spawn(at, _b.set(right.x * sp + rnd(-.6, .6), rnd(2.6, 5), right.z * sp + rnd(-.6, .6)), sh ? [0.075, 0.2, 0.075] : kind === 'gatling' ? [0.06, 0.2, 0.06] : kind === 'rifle' ? [0.045, 0.16, 0.045] : [0.04, 0.09, 0.04], sh ? 0xc9302a : pick([0xe0b050, 0xd9a441, 0xf0c868]));
  }
  tracer(a: THREE.Vector3, b: THREE.Vector3, kind: 'rifle' | 'pistol' | 'pellet' | 'cross' | 'sky' | 'shell' | 'ricochet' | 'gatling' | 'gatlingHot' | 'grenade', o: { hit?: () => void; ext?: number; speed?: number } = {}) {
    const S = { rifle: { w: 0.075, len: 6, speed: 175, col: 0xffd070, glow: 0xff8a1a }, pistol: { w: 0.07, len: 4.5, speed: 160, col: 0xffe6a0, glow: 0xffa030 }, pellet: { w: 0.05, len: 3.2, speed: 140, col: 0xffb040, glow: 0xff5a14 },
      cross: { w: 0.06, len: 7, speed: 150, col: 0xffe0a0, glow: 0xff7a18 }, sky: { w: 0.07, len: 9, speed: 130, col: 0xffd890, glow: 0xff6a14 }, shell: { w: 0.3, len: 16, speed: 105, col: 0xfff0d0, glow: 0xff4a10 }, ricochet: { w: 0.05, len: 3, speed: 90, col: 0xfff0c0, glow: 0xff9a28 },
      gatling: { w: 0.085, len: 10, speed: 320, col: 0xfff2c0, glow: 0xff8a14 }, gatlingHot: { w: 0.11, len: 13, speed: 340, col: 0xffffff, glow: 0xff4a0a }, grenade: { w: 0.2, len: 7, speed: 70, col: 0xffe0a0, glow: 0xff5a14 } }[kind];
    this.tracers.fire(a, b, { ...S, speed: o.speed ?? S.speed, hit: o.hit, ext: o.ext, trail: kind === 'shell' || kind === 'grenade' });
  }

  // ---------------------------------------------------------------- impacts
  impact(at: THREE.Vector3, back: THREE.Vector3, power = 0.5) {
    const n = 5 + Math.round(power * 9);
    for (let i = 0; i < n; i++) this.sparks.spawn(at, _b.copy(back).multiplyScalar(rnd(5, 18)).add(_s.set(rnd(-7, 7), rnd(-1, 8), rnd(-7, 7))), rnd(0.2, 0.55), 0.05, i % 4 === 0 ? 1 : 0);
    this.quads.spawn(Math.random() < 0.5 ? 'cross' : 'bloom', 'bill', at, { size: 0.55 + power * 0.9, life: 0.07, rot: rnd(0, 6), hdr: 3.2, s0: 0.5, s1: 1.2 });
    if (Math.random() < 0.5) this.debris.spawn(at, _b.copy(back).multiplyScalar(rnd(2, 6)).add(_s.set(rnd(-2, 2), rnd(1, 4), rnd(-2, 2))), [0.07, 0.07, 0.07], pick([0x3a3a42, 0x6b5a48]), 1.2);
  }
  groundKick(at: THREE.Vector3, power = 0.5) {
    const n = 6 + Math.round(power * 8);
    for (let i = 0; i < n; i++) this.sparks.spawn(at, _b.set(rnd(-5, 5), rnd(6, 16), rnd(-5, 5)), rnd(0.25, 0.6), 0.05);
    this.quads.spawn('cross', 'bill', _a.copy(at).setY(at.y + 0.15), { size: 0.6 + power * 0.6, life: 0.07, rot: rnd(0, 6), hdr: 2.6 });
    for (let i = 0; i < 2; i++) this.smoke.spawn(_a.copy(at).setY(at.y + 0.1), _b.set(rnd(-1.5, 1.5), rnd(1.5, 3.5), rnd(-1.5, 1.5)), { life: rnd(0.8, 1.4), s0: 0.25, s1: 0.9 + power * 0.6, buoy: 0.4, drag: 2, tint: [2.4, 1.9, 1.3] });
    for (let i = 0; i < 2; i++) this.debris.spawn(at, _b.set(rnd(-3, 3), rnd(3, 7), rnd(-3, 3)), [0.1, 0.08, 0.1], pick([0x6b5a48, 0x4a3c2e, 0x7a6a54]), 1.6);
  }

  // ---------------------------------------------------------------- sigil: pixel skull (ground decal or billboard)
  skull(at: THREE.Vector3, mode: 'flat' | 'bill', size: number, life: number, col = 0xff3a1a, face?: THREE.Vector3) {
    const m: QMode = mode === 'bill' && face ? 'face' : mode;   // 'face' = upright hologram whose normal points at the lens
    this.quads.spawn('skull', m, at, { size, life, hdr: 0.9, col, dir: face, rot: mode === 'flat' ? rnd(0, 6.28) : 0, spin: mode === 'flat' ? 0.5 : 0, s0: 0.85, s1: 1.1, a: 0.95 });
    this.quads.spawn('ring', m, at, { size: size * 1.25, life: life * 0.9, hdr: 0.7, col, dir: face, spin: -0.6, s0: 0.7, s1: 1.3, a: 0.55 });
  }
  /** shock shells: fireball (0) or white pressure wave (1) */
  blast(at: THREE.Vector3, r: number, life: number, kind: 0 | 1) {
    const m = new THREE.Mesh(this.sphere, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, uniforms: { uA: { value: 1 }, uC: { value: kind ? new THREE.Color(1.6, 1.4, 1.1) : new THREE.Color(1.5, 0.45, 0.08) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'uniform float uA; uniform vec3 uC; varying vec3 vN; varying vec3 vV; void main(){ float f=1.0-abs(dot(normalize(vN),normalize(vV))); f=floor(f*4.0+0.5)/4.0; if(f<0.74) discard; gl_FragColor=vec4(uC*1.3,0.7*uA); }',
    }));
    m.position.copy(at); m.frustumCulled = false; m.renderOrder = 7; m.scale.setScalar(0.1); this.root.add(m); this.blasts.push({ m, t: 0, life, r, grow: kind ? 1.6 : 1 });
  }

  // ---------------------------------------------------------------- thermobaric / frag explosion
  explode(at: THREE.Vector3, size = 1, o: { ground?: boolean; big?: boolean; scorch?: boolean } = {}) {
    const g = this.g, air = o.ground === false, gy = air ? at.y : this.floor(at), c = at.clone();
    this.quads.spawn('bloom', 'bill', c, { size: 2.8 * size, life: 0.16, col: 0xfff0c8, hdr: 3.0, rot: rnd(0, 6), s0: 0.4, s1: 1.3 });
    this.quads.spawn('crown', 'bill', c, { size: 4.2 * size, life: 0.22, col: 0xff9a30, hdr: 2.2, rot: rnd(0, 6), spin: 2, s0: 0.3, s1: 1.2 });
    this.blast(c, 5.2 * size, 0.3, 1);
    const nf = Math.round(15 * size);
    for (let i = 0; i < nf; i++) { _b.set(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 9) * size); this.fire.spawn(_a.copy(c).add(_s.set(rnd(-.5, .5), rnd(0, .6), rnd(-.5, .5)).multiplyScalar(size)), _b, { life: rnd(0.3, 0.62) * (0.8 + size * 0.2), s0: 0.7 * size, s1: rnd(1.5, 2.5) * size, drag: 2.2, buoy: 4 + size * 2, heat: 1 }); }
    const ns = Math.round(20 * size + (o.big ? 24 : 0));
    for (let i = 0; i < ns; i++) {
      const h = Math.random(), up = rnd(3.5, 9) * (0.6 + size * 0.45), ang = rnd(0, 6.28), out = rnd(0.5, 3.2) * size * (0.4 + h);
      this.smoke.spawn(_a.copy(c).add(_s.set(rnd(-.6, .6), rnd(0, 1.6) * size * h, rnd(-.6, .6))), _b.set(Math.cos(ang) * out, up * (0.5 + h * 0.5), Math.sin(ang) * out), { life: rnd(2.3, 4.0), s0: 0.7 * size, s1: rnd(1.8, 3.2) * size, drag: 0.85, buoy: 1.1, heat: 1 - h * 0.4 });
    }
    if (!air) for (let i = 0; i < 12 + size * 6; i++) { const a = rnd(0, 6.28), s = rnd(5, 11) * size; this.smoke.spawn(_a.set(c.x, gy + 0.2, c.z), _b.set(Math.cos(a) * s, rnd(0.2, 1.4), Math.sin(a) * s), { life: rnd(1.1, 1.9), s0: 0.6 * size, s1: 1.7 * size, drag: 2.4, buoy: 0.3, tint: [1.7, 1.35, 1.0] }); }
    for (let i = 0; i < 24 * size; i++) { _b.set(rnd(-1, 1), rnd(-0.1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(10, 32) * (0.6 + size * 0.3)); this.sparks.spawn(c, _b, rnd(0.5, 1.3), rnd(0.06, 0.12), i % 3 === 0 ? 1 : 0); }
    if (!air) for (let i = 0; i < 9 * size; i++) { const s = rnd(0.12, 0.34); this.debris.spawn(_a.set(c.x, gy + 0.3, c.z), _b.set(rnd(-1, 1), rnd(1.4, 3), rnd(-1, 1)).multiplyScalar(rnd(3, 8) * (0.7 + size * 0.3)), [s, s * rnd(0.6, 1.3), s], pick([0x2a2118, 0x4a3c2e, 0x6b5a48, 0x1c1c22]), 2.4); }
    g.fx.light(c.clone().setY(c.y + 1.2), 0xff7a2a, 70 * size, 0.55, 26 * size);
    if (!air) { g.fx.ring(_a.set(c.x, gy, c.z), 4.5 * size, 0xffa040, 0.5, 0.1); if (o.scorch !== false) { g.fx.scorch(_a.set(c.x, gy, c.z), 1.3 * size, 0x14100c); g.world.tint(c.x, c.z, 1.5 * size, 0x1a1410, 0.7, 0.03); } }
    this.shake = Math.max(this.shake, size);
  }

  // ================================================================= PUNISHER KIT
  /** Gatling muzzle: a randomised multi-petal flower (no two frames alike), tongue jets down the barrel axis, white-hot core, periodic air-compression ring. */
  private gatN = 0;
  gatlingMuzzle(at: THREE.Vector3, dir: THREE.Vector3) {
    this.gatN++;
    const rolls = [rnd(0, 3.14), rnd(0, 3.14) + 1.2];
    for (const roll of rolls) this.quads.spawn(pick(['fork', 'gat2', 'tongue', 'side']), 'axis', at, { size: rnd(2.6, 4.1), wid: rnd(0.5, 0.8), life: 0.045, dir, roll, s0: 0.5, s1: 1.15, col: pick([0xffc25a, 0xffa23a, 0xffd88a]), hdr: 2.8 });
    this.quads.spawn(pick(['gat', 'bloom', 'crown']), 'bill', at, { size: rnd(1.5, 2.3), life: 0.05, rot: rnd(0, 6.28), spin: rnd(-14, 14), s0: 0.55, s1: 1.2, hdr: 3.1 });
    this.quads.spawn('bloom', 'bill', at, { size: 0.8, life: 0.035, rot: rnd(0, 6), col: 0xffffff, hdr: 3.8 });
    if (this.gatN % 3 === 0) { _a.copy(at).addScaledVector(dir, 0.35); this.quads.spawn('ring', 'face', _a, { size: 0.45, life: 0.11, dir, s0: 1, s1: 3.6, col: 0xffe2b0, hdr: 1.6, a: 0.5 }); }
    if (this.gatN % 2 === 0) this.g.fx.light(at, 0xffa840, 22, 0.06, 9);
    if (this.gatN % 4 === 0) this.smoke.spawn(_a.copy(at).addScaledVector(dir, rnd(0.2, 0.8)), _b.copy(dir).multiplyScalar(rnd(2, 6)).add(_s.set(rnd(-.4, .4), rnd(0.3, 1.1), rnd(-.4, .4))), { life: rnd(0.9, 1.5), s0: 0.2, s1: 0.8, buoy: 0.8, drag: 1.6, heat: 0.7, tint: [1.4, 1.4, 1.45] });
    for (let i = 0; i < 3; i++) this.sparks.spawn(at, _b.copy(dir).multiplyScalar(rnd(25, 60)).add(_s.set(rnd(-8, 8), rnd(-4, 8), rnd(-8, 8))), rnd(0.1, 0.24), 0.04);
  }
  /** public pass-throughs so authored props can share the pooled, instanced layers */
  smokePuff(p: THREE.Vector3, v: THREE.Vector3, o: { life: number; s0: number; s1: number; buoy?: number; drag?: number; heat?: number; tint?: [number, number, number] }) { this.smoke.spawn(p, v, o); }
  firePuff(p: THREE.Vector3, v: THREE.Vector3, o: { life: number; s0: number; s1: number; buoy?: number; drag?: number; heat?: number }) { this.fire.spawn(p, v, o); }
  spark(p: THREE.Vector3, v: THREE.Vector3, life = 0.4, w = 0.05, hot = 0) { this.sparks.spawn(p, v, life, w, hot); }
  chunk(p: THREE.Vector3, v: THREE.Vector3, size: [number, number, number], color: number, life = 3) { this.debris.spawn(p, v, size, color, life); }
  quad(name: string, mode: QMode, at: THREE.Vector3, o: Parameters<Quads['spawn']>[3]) { this.quads.spawn(name, mode, at, o); }
  /** Claymore: a forward fan of steel shrapnel streaks + a flat orange disc of flame, much tighter than a round grenade. */
  claymoreBlast(at: THREE.Vector3, dir: THREE.Vector3, size = 1) {
    const side = _s.set(-dir.z, 0, dir.x);
    this.quads.spawn('crown', 'bill', at, { size: 3.2 * size, life: 0.2, col: 0xffa040, hdr: 2.6, rot: rnd(0, 6), spin: 3, s0: 0.3, s1: 1.2 });
    this.quads.spawn('bloom', 'bill', at, { size: 2.0 * size, life: 0.12, col: 0xffffff, hdr: 3.4, rot: rnd(0, 6) });
    this.quads.spawn('gat2', 'axis', at, { size: 6.5 * size, wid: 0.9, life: 0.14, dir, roll: 0, s0: 0.3, s1: 1.1, col: 0xffb05a, hdr: 2.6 });
    for (let i = 0; i < 46 * size; i++) { _b.copy(dir).multiplyScalar(rnd(26, 60)).addScaledVector(side, rnd(-17, 17)); _b.y += rnd(-3, 9); this.sparks.spawn(at, _b, rnd(0.25, 0.7), 0.05, i % 5 === 0 ? 1 : 0); }
    for (let i = 0; i < 5; i++) this.chunk(at, _b.copy(dir).multiplyScalar(rnd(5, 12)).add(_s.set(rnd(-3, 3), rnd(2, 6), rnd(-3, 3))), [0.1, 0.1, 0.1], pick([0x3a3a42, 0x55585f, 0x7a7e86]), 2.2);
    for (let i = 0; i < 7; i++) this.fire.spawn(_a.copy(at).addScaledVector(dir, rnd(0, 1.2)), _b.copy(dir).multiplyScalar(rnd(2, 7)).add(_s.set(rnd(-1, 1), rnd(0, 2), rnd(-1, 1))), { life: rnd(0.25, 0.5), s0: 0.45 * size, s1: 1.2 * size, heat: 1 });
    for (let i = 0; i < 3; i++) this.smoke.spawn(_a.copy(at).addScaledVector(dir, rnd(0, 1.5)), _b.set(rnd(-1.5, 1.5), rnd(1.5, 4), rnd(-1.5, 1.5)), { life: rnd(1.2, 2.0), s0: 0.5 * size, s1: 1.5 * size, drag: 1.4, buoy: 0.9, heat: 0.9 });
    this.g.fx.light(at, 0xff8a30, 40, 0.25, 14); this.shake = Math.max(this.shake, 0.55 * size);
  }
  /** One slice of a mushroom cloud: stem (u<1) feeding a rolling cap. Call each frame with the age `u` 0→1 of the column. */
  mushroom(at: THREE.Vector3, size: number, u: number, density = 1) {
    const H = size * 15 * (1 - Math.pow(1 - u, 2.2)), n = Math.max(1, Math.round(3 * density));
    for (let i = 0; i < n; i++) {
      const h = Math.random() * H, w = 1.1 * size * (1 - Math.min(1, h / (size * 15)) * 0.35);
      this.smoke.spawn(_a.set(at.x + rnd(-w, w) * 0.6, at.y + h * 0.9, at.z + rnd(-w, w) * 0.6), _b.set(rnd(-0.5, 0.5), rnd(2, 4.5), rnd(-0.5, 0.5)), { life: rnd(2.4, 3.8), s0: 1.5 * size, s1: 3.1 * size, drag: 0.9, buoy: 0.5, heat: 0.55 + (1 - h / Math.max(1, H)) * 0.4 });
    }
    // cap: toroidal roll — puffs thrown outward and upward from the top, fire-lit from beneath
    for (let i = 0; i < Math.max(1, Math.round(4 * density)); i++) {
      const a = rnd(0, 6.283), out = rnd(1.5, 4.8) * size;
      this.smoke.spawn(_a.set(at.x + Math.cos(a) * 1.2 * size, at.y + H, at.z + Math.sin(a) * 1.2 * size), _b.set(Math.cos(a) * out, rnd(0.8, 3.0), Math.sin(a) * out), { life: rnd(2.2, 3.6), s0: 1.7 * size, s1: 3.6 * size, drag: 1.3, buoy: -0.25, heat: 0.7 });
    }
    if (Math.random() < 0.5) this.fire.spawn(_a.set(at.x + rnd(-1, 1) * size, at.y + rnd(0.3, 1.8) * size, at.z + rnd(-1, 1) * size), _b.set(rnd(-1, 1), rnd(2, 5), rnd(-1, 1)), { life: rnd(0.5, 1.0), s0: 1.2 * size, s1: 2.2 * size, heat: 1, buoy: 2 });
  }
  /** pixel skull as a lit hologram / decal using the shared texture */
  get skullTexture() { return tex('skull'); }

  // ---------------------------------------------------------------- lobbed grenade (arc, tumble, blinking LED, spark trail)
  lob(a: THREE.Vector3, b: THREE.Vector3, T: number, arc: number, done: () => void) {
    const m = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.2), new THREE.MeshToonMaterial({ color: 0x4c5a3f })), led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.08), new THREE.MeshBasicMaterial({ color: hdr(0xff3020, 3.5) }));
    led.position.y = 0.18; m.add(body, led); m.position.copy(a); this.root.add(m); this.lobs.push({ m, a: a.clone(), b: b.clone(), t: 0, T, arc, done, led });
  }

  update(dt: number) {
    if (this.shake > 0) { this.g.shake(Math.min(0.9, 0.3 + this.shake * 0.28)); this.shake = 0; }
    this.quads.update(dt); this.smoke.update(dt); this.fire.update(dt); this.tracers.update(dt); this.sparks.update(dt); this.brass.update(dt); this.debris.update(dt);
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i]; b.t += dt; const k = b.t / b.life;
      if (k >= 1) { this.root.remove(b.m); (b.m.material as THREE.Material).dispose(); this.blasts.splice(i, 1); continue; }
      b.m.scale.setScalar(b.r * (1 - Math.pow(1 - k, 3)) * b.grow + 0.1); (b.m.material as THREE.ShaderMaterial).uniforms.uA.value = 1 - k * k;
    }
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const l = this.lobs[i]; l.t += dt; const k = Math.min(1, l.t / l.T);
      l.m.position.lerpVectors(l.a, l.b, k); l.m.position.y += l.arc * 4 * k * (1 - k); l.m.rotation.x += dt * 13; l.m.rotation.z += dt * 9;
      (l.led.material as THREE.MeshBasicMaterial).color.copy(hdr(Math.sin(l.t * 40) > 0 ? 0xffffff : 0xff3020, 3.5));
      this.sparks.spawn(l.m.position, _b.set(rnd(-1, 1), rnd(0, 2), rnd(-1, 1)), 0.25, 0.04);
      if (k >= 1) { this.g.fx.removeObj(l.m); this.lobs.splice(i, 1); l.done(); }
    }
  }
}
