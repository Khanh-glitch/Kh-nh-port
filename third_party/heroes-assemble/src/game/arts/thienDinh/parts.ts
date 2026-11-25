import * as THREE from 'three';
import { sm, SHELL_VS, shellMat, shellGeo, V3 } from '../sonkongRig';
import {
  VS_BASIC, VS_FLAT, VS_DOME, VS_PETAL, VS_GHOST, VS_CLOUD, VS_PILLAR, VS_CAP, VS_PALM, VS_DRAGON, VS_SPHERE, GLYPH,
  FS_SEA, FS_SKY, FS_MANDALA, FS_SCRIPT_RING, FS_PETAL, FS_PILLAR, FS_CAP, FS_GHOST, FS_PALM, FS_DRAGON, FS_CLOUD,
  FS_FLOOD_WALL, FS_FLOOD_DOME, FS_FLOOD_DISC, FS_GOLD_SHELL,
} from './glsl';

/** One shared, freezable clock: every shader here reads it, so "time stops" is a single number. */
export type Clock = THREE.IUniform<number>;
const UP = V3(0, 1, 0);
const C = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sstep = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export { clamp01, sstep };

const u1 = (value: number): THREE.IUniform<number> => ({ value });
function frozenMesh<T extends THREE.Object3D>(o: T): T { o.frustumCulled = false; return o; }
/** deterministic PRNG so the Mandala / cloud sea look identical on every cast */
export function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ================================================================== Biển mây vàng kim
export class SeaField {
  readonly group = new THREE.Group();
  private layers: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }[] = [];
  private puffs: THREE.InstancedMesh; private puffMat: THREE.ShaderMaterial; private puffSeed: { a: number; r: number; y: number; s: number; sq: number }[] = [];
  private dummy = new THREE.Object3D();
  constructor(private clk: Clock, origin: THREE.Vector3, full: boolean) {
    const heights = full ? [0.03, 0.4, 0.8, 1.25] : [0.03, 0.6];
    const plane = new THREE.PlaneGeometry(330, 330, 1, 1); plane.rotateX(-Math.PI / 2);
    heights.forEach((h, i) => {
      const mat = sm(VS_BASIC, FS_SEA, { uT: clk, uLayer: u1(i === 0 ? 0 : (i + 1) / heights.length), uReveal: u1(0), uGlow: u1(0), uAlpha: u1(1), uC: { value: new THREE.Vector2(origin.x, origin.z) } }, { transparent: true, depth: false });
      const mesh = frozenMesh(new THREE.Mesh(plane, mat)); mesh.position.set(origin.x, h, origin.z); mesh.renderOrder = 2 + i;
      this.layers.push({ mesh, mat }); this.group.add(mesh);
    });
    const n = full ? 150 : 56, rnd = rng(1187);
    this.puffMat = sm(VS_CLOUD, FS_CLOUD, { uT: clk, uTone: u1(1) }, { depth: true, transparent: false, side: THREE.FrontSide });
    this.puffs = frozenMesh(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), this.puffMat, n));
    for (let i = 0; i < n; i++) {
      const far = i % 5 === 0;
      this.puffSeed.push({ a: rnd() * Math.PI * 2, r: far ? 72 + rnd() * 36 : 21 + rnd() * 46, y: far ? -3 + rnd() * 2 : 0.2 + rnd() * 2.4, s: far ? 11 + rnd() * 9 : 2.2 + rnd() * 4.5, sq: far ? 0.55 : 0.5 });
    }
    this.puffs.position.copy(origin); this.puffs.renderOrder = 1;
    this.group.add(this.puffs);
    this.update(0, 0, 0, 1);
  }
  /** reveal = world radius covered by the golden sea; puffs pop in as the front passes them */
  update(t: number, reveal: number, glow: number, alpha: number, mist = 1) {
    for (const l of this.layers) { l.mat.uniforms.uReveal.value = reveal; l.mat.uniforms.uGlow.value = glow * (l.mat.uniforms.uLayer.value > 0 ? 0.25 : 1); l.mat.uniforms.uAlpha.value = l.mat.uniforms.uLayer.value > 0 ? alpha * mist : alpha; l.mesh.visible = reveal > 0.5 && alpha > 0.01; }
    const d = this.dummy;
    for (let i = 0; i < this.puffSeed.length; i++) {
      const p = this.puffSeed[i], on = sstep(p.r - 6, p.r + 4, reveal) * alpha;
      const a = p.a + t * 0.012 * (i % 2 ? 1 : -1);
      d.position.set(Math.cos(a) * p.r, p.y + Math.sin(t * 0.8 + i) * 0.35, Math.sin(a) * p.r);
      const s = Math.max(1e-4, p.s * on); d.scale.set(s, s * p.sq, s); d.rotation.set(0, a + i, 0); d.updateMatrix(); this.puffs.setMatrixAt(i, d.matrix);
    }
    this.puffs.instanceMatrix.needsUpdate = true; this.puffs.visible = reveal > 0.5 && alpha > 0.01;
  }
  get objects(): THREE.Object3D[] { return [this.group]; }
}

// ================================================================== Thiên khung
export class Sky {
  readonly mesh: THREE.Mesh; private mat: THREE.ShaderMaterial;
  constructor(clk: Clock, at: THREE.Vector3) {
    this.mat = sm(VS_DOME, FS_SKY, { uT: clk, uAmt: u1(0), uStorm: u1(0), uFlash: u1(0) }, { transparent: true, depth: false, side: THREE.BackSide });
    this.mesh = frozenMesh(new THREE.Mesh(new THREE.SphereGeometry(230, 32, 20), this.mat));
    this.mesh.position.copy(at); this.mesh.renderOrder = -20; this.mesh.visible = false;
  }
  set(amt: number, storm: number, flash: number) { const u = this.mat.uniforms; u.uAmt.value = amt; u.uStorm.value = storm; u.uFlash.value = flash; this.mesh.visible = amt > 0.01; }
}

// ================================================================== Đại Trận Đồ Liên Hoa (mandala disc)
export class Mandala {
  readonly mesh: THREE.Mesh; readonly mat: THREE.ShaderMaterial;
  constructor(clk: Clock, radius: number) {
    this.mat = sm(VS_FLAT, GLYPH + FS_MANDALA, { uT: clk, uReveal: u1(0), uCollapse: u1(0), uFlash: u1(0), uSpin: u1(0), uAlpha: u1(1) }, { transparent: true, depth: false });
    this.mesh = frozenMesh(new THREE.Mesh(new THREE.CircleGeometry(1, 128), this.mat));
    this.mesh.scale.setScalar(radius); this.mesh.visible = false;
  }
  set(reveal: number, collapse: number, flash: number, spin: number, alpha = 1) {
    const u = this.mat.uniforms; u.uReveal.value = reveal; u.uCollapse.value = collapse; u.uFlash.value = flash; u.uSpin.value = spin; u.uAlpha.value = alpha;
    this.mesh.visible = reveal > 0.01 && alpha > 0.01 && collapse < 0.999;
  }
}

// ================================================================== Vòng cổ ngữ hoàng kim
export class ScriptRing {
  readonly mesh: THREE.Mesh; private mat: THREE.ShaderMaterial;
  constructor(clk: Clock, private R: number, private H: number, dir: number) {
    this.mat = sm(VS_BASIC, GLYPH + FS_SCRIPT_RING, { uT: clk, uA: u1(0), uDir: u1(dir), uRise: u1(0) }, { add: true });
    const g = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true); g.translate(0, 0.5, 0);
    this.mesh = frozenMesh(new THREE.Mesh(g, this.mat)); this.mesh.visible = false; this.mesh.renderOrder = 8;
  }
  /** rise 0..1 grows the glyph band out of the ground; shrink contracts the radius (collapse) */
  set(rise: number, a: number, shrink: number) {
    const k = Math.max(1e-3, 1 - shrink);
    this.mat.uniforms.uRise.value = rise; this.mat.uniforms.uA.value = a;
    this.mesh.scale.set(this.R * k, this.H * k, this.R * k); this.mesh.visible = rise > 0.01 && a > 0.01 && shrink < 0.999;
  }
}

// ================================================================== Liên Hoa — cánh sen sóng xung kích
function petalGeometry() {
  const nu = 8, nv = 18, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv, w = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(v, 0.78))), 0.72) * (1 - 0.22 * v);
    for (let i = 0; i <= nu; i++) {
      const u = i / nu * 2 - 1;
      pos.push(u * w, 0.22 * v * v + 0.07 * u * u * w, v); uv.push(i / nu, v);
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}
interface Tier { n: number; r0: number; L: number; W: number; y: number; open: number; closed: number; phase: number }
const TIERS: Tier[] = [
  { n: 18, r0: 1.7, L: 15.5, W: 3.0, y: 0.14, open: 0.07, closed: 1.32, phase: 0 },
  { n: 14, r0: 1.3, L: 11.6, W: 2.9, y: 0.42, open: 0.34, closed: 1.38, phase: 0.22 },
  { n: 10, r0: 0.9, L: 7.6, W: 2.5, y: 0.72, open: 0.72, closed: 1.45, phase: 0.31 },
];
export class Lotus {
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = []; private mats: THREE.ShaderMaterial[] = []; private dummy = new THREE.Object3D();
  readonly pod: THREE.Mesh; private podMat: THREE.ShaderMaterial; radius = 17;
  constructor(clk: Clock, full: boolean) {
    const rnd = rng(77), base = petalGeometry();
    TIERS.forEach((t, li) => {
      const n = full ? t.n : Math.ceil(t.n * 0.67), geo = base.clone();
      const layer = new Float32Array(n).fill(li), seed = new Float32Array(n).map(() => rnd());
      geo.setAttribute('aLayer', new THREE.InstancedBufferAttribute(layer, 1)); geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
      const mat = sm(VS_PETAL, FS_PETAL, { uT: clk, uOpen: u1(0), uFlash: u1(0) }, { depth: true, transparent: false });
      const mesh = frozenMesh(new THREE.InstancedMesh(geo, mat, n)); mesh.visible = false;
      this.meshes.push(mesh); this.mats.push(mat); this.group.add(mesh);
    });
    const prof = [[0, 0], [3.3, 0], [3.45, 0.16], [3.0, 0.34], [2.5, 0.3], [0.001, 0.3]].map(p => new THREE.Vector2(p[0], p[1]));
    this.podMat = sm(VS_CAP, FS_CAP, { uGlow: u1(0.4), uFlash: u1(0) }, { depth: true, transparent: false });
    this.pod = frozenMesh(new THREE.Mesh(new THREE.LatheGeometry(prof, 32), this.podMat)); this.pod.visible = false; this.group.add(this.pod);
  }
  /** open[i] 0..1 per tier; squeeze 0..1 (palms press the petals inward), collapse 0..1 (spiral into the singularity) */
  update(open: [number, number, number], squeeze: number, collapse: number, spin: number, flash: number) {
    const d = this.dummy; d.rotation.order = 'YXZ';
    const sink = 1 - collapse, any = Math.max(open[0], open[1], open[2]);
    this.pod.visible = any > 0.01 && collapse < 0.995; this.pod.scale.setScalar(Math.max(1e-3, sstep(0, 0.4, any) * sink));
    this.podMat.uniforms.uFlash.value = flash;
    TIERS.forEach((t, li) => {
      const m = this.meshes[li], o = open[li], e = o * o * (3 - 2 * o);
      m.visible = o > 0.01 && collapse < 0.995; this.mats[li].uniforms.uOpen.value = o; this.mats[li].uniforms.uFlash.value = flash;
      const n = m.count, dir = li % 2 ? -1 : 1;
      for (let j = 0; j < n; j++) {
        const yaw = j / n * Math.PI * 2 + t.phase + (spin * dir) * 0.35 + collapse * collapse * 7 * dir;
        const tilt = THREE.MathUtils.lerp(t.closed, t.open, e) + squeeze * (0.5 - li * 0.1) + Math.sin(yaw * 3 + spin * 2) * 0.012 * e;
        const r0 = t.r0 * sink;
        d.position.set(Math.sin(yaw) * r0, t.y + collapse * 1.2, Math.cos(yaw) * r0);
        d.rotation.set(-tilt, yaw, 0);
        const s = Math.max(1e-4, e * Math.pow(sink, 0.7));
        d.scale.set(t.W * s, 0.5 * t.L * s, t.L * s); d.updateMatrix(); m.setMatrixAt(j, d.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    });
  }
}

// ================================================================== Như Ý Thiết Bổng — cột trụ chạm vân vàng
const CAP_PROFILE = [[0.001, 0], [1.25, 0], [1.55, 0.35], [1.35, 0.8], [1.68, 1.15], [1.25, 1.6], [1.42, 2.0], [1.0, 2.5], [0.55, 3.0], [0.001, 3.5]].map(p => new THREE.Vector2(p[0], p[1]));
export class ThienBong {
  readonly group = new THREE.Group();
  private shaftMat: THREE.ShaderMaterial; private capMat: THREE.ShaderMaterial; private shellM: THREE.ShaderMaterial;
  readonly shell: THREE.Mesh; private capA: THREE.Mesh; private capB: THREE.Mesh; private rings: THREE.Mesh[] = [];
  private q = new THREE.Quaternion(); len = 1; rad = 0.1;
  constructor(clk: Clock, shaftSeg = 20, lenSeg = 120) {
    const U = () => ({ uLen: u1(2), uRad: u1(0.05), uHeat: u1(0), uGlow: u1(0), uFlash: u1(0), uT: clk });
    this.shaftMat = sm(VS_PILLAR, FS_PILLAR, U(), { depth: true, transparent: false });
    const shaft = frozenMesh(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, shaftSeg, lenSeg, true), this.shaftMat));
    this.capMat = sm(VS_CAP, FS_CAP, { uGlow: u1(0), uFlash: u1(0) }, { depth: true, transparent: false });
    const capGeo = new THREE.LatheGeometry(CAP_PROFILE, 20);
    this.capA = frozenMesh(new THREE.Mesh(capGeo, this.capMat)); this.capA.rotation.x = Math.PI;
    this.capB = frozenMesh(new THREE.Mesh(capGeo, this.capMat));
    this.shellM = shellMat({ timeU: clk }, 2, 0.05, 0.8, 3.4);
    this.shell = frozenMesh(new THREE.Mesh(shellGeo(), this.shellM));
    const ringMat = new THREE.MeshBasicMaterial({ color: C(0xffc23a, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const ringGeo = new THREE.TorusGeometry(1, 0.08, 6, 36);
    for (let i = 0; i < 5; i++) { const r = frozenMesh(new THREE.Mesh(ringGeo, ringMat.clone())); r.rotation.x = Math.PI / 2; r.visible = false; this.rings.push(r); this.group.add(r); }
    this.group.add(shaft, this.capA, this.capB, this.shell);
  }
  /** butt = base end, dir = unit axis; heat = tam muội fire, glow = carved-gold light, ringT >= 0 → heat-wave rings */
  set(butt: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, heat: number, glow: number, flash: number, ringT = -1) {
    this.len = len; this.rad = rad; this.group.position.copy(butt); this.q.setFromUnitVectors(UP, dir); this.group.quaternion.copy(this.q);
    for (const m of [this.shaftMat, this.shellM]) { m.uniforms.uLen.value = len; m.uniforms.uRad.value = rad; m.uniforms.uHeat.value = m === this.shaftMat ? heat : heat * 0.55; }
    this.shaftMat.uniforms.uGlow.value = glow; this.shaftMat.uniforms.uFlash.value = flash;
    this.capMat.uniforms.uGlow.value = glow; this.capMat.uniforms.uFlash.value = flash;
    this.capA.scale.setScalar(rad); this.capA.position.set(0, 0, 0);
    this.capB.scale.setScalar(rad); this.capB.position.set(0, len, 0);
    this.shell.visible = heat > 0.02;
    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i], on = ringT >= 0; ring.visible = on; if (!on) continue;
      const f = (ringT * 0.9 + i / this.rings.length) % 1;
      ring.position.set(0, f * len, 0); ring.scale.setScalar(rad * (2.0 + f * 3.4));
      (ring.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.PI * f) * 0.85;
    }
  }
}

// ================================================================== Hàng trăm tàn ảnh gậy
export class GhostStaffs {
  readonly mesh: THREE.InstancedMesh; private mat: THREE.ShaderMaterial; private dummy = new THREE.Object3D(); private q = new THREE.Quaternion();
  private d: { from: THREE.Vector3; delay: number; dur: number; turn: number; arch: number; len: number; rad: number }[] = [];
  private p = V3(); private p2 = V3(); private dir = V3();
  constructor(clk: Clock, n: number, sources: THREE.Vector3[], seed = 31) {
    const rnd = rng(seed); this.mat = sm(VS_GHOST, FS_GHOST, { uA: u1(1), uT: clk }, { add: true });
    const g = new THREE.CylinderGeometry(1, 1, 1, 6, 1, false); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(n).map(() => rnd()), 1));
    this.mesh = frozenMesh(new THREE.InstancedMesh(g, this.mat, n)); this.mesh.visible = false; this.mesh.renderOrder = 9;
    for (let i = 0; i < n; i++) {
      const src = sources[i % sources.length];
      this.d.push({ from: src.clone().add(V3((rnd() - 0.5) * 7, (rnd() - 0.2) * 7, (rnd() - 0.5) * 7)), delay: rnd() * 1.6, dur: 1.5 + rnd() * 0.9, turn: (rnd() < 0.5 ? -1 : 1) * (1.6 + rnd() * 1.8), arch: 4 + rnd() * 14, len: 5 + rnd() * 10, rad: 0.16 + rnd() * 0.22 });
    }
  }
  private at(i: number, u: number, target: THREE.Vector3, out: THREE.Vector3) {
    const g = this.d[i], e = u * u * (3 - 2 * u) * 0.35 + u * u * u * u * 0.65;
    out.copy(g.from).lerp(target, e);
    const rx = out.x - target.x, rz = out.z - target.z, a = (1 - e) * g.turn, c = Math.cos(a), s = Math.sin(a);
    out.x = target.x + rx * c - rz * s; out.z = target.z + rx * s + rz * c; out.y += Math.sin(Math.PI * e) * g.arch;
    return out;
  }
  update(t: number, t0: number, target: THREE.Vector3, alpha: number) {
    const dm = this.dummy; let live = 0;
    for (let i = 0; i < this.d.length; i++) {
      const g = this.d[i], u = clamp01((t - t0 - g.delay) / g.dur), fade = u <= 0 || u >= 1 ? 0 : Math.min(1, u * 7) * (1 - sstep(0.9, 1, u));
      if (fade > 0.001) live++;
      this.at(i, u, target, this.p); this.at(i, Math.min(1, u + 0.03), target, this.p2); this.dir.copy(this.p2).sub(this.p);
      if (this.dir.lengthSq() < 1e-8) this.dir.copy(UP); this.dir.normalize(); this.q.setFromUnitVectors(UP, this.dir);
      dm.position.copy(this.p).addScaledVector(this.dir, g.len * 0.5 * fade); dm.quaternion.copy(this.q);
      const s = Math.max(1e-4, fade); dm.scale.set(g.rad * s, g.len * s, g.rad * s); dm.updateMatrix(); this.mesh.setMatrixAt(i, dm.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.mat.uniforms.uA.value = alpha; this.mesh.visible = live > 0 && alpha > 0.01;
  }
}

// ================================================================== Pháp Ấn — bàn tay hoàng kim (extruded outline, not boxes)
function palmGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.40, 0);
  s.bezierCurveTo(-0.52, 0.18, -0.54, 0.34, -0.50, 0.52);          // heel → pinky side of the palm
  s.lineTo(-0.49, 0.64); s.quadraticCurveTo(-0.49, 0.98, -0.40, 0.99); s.quadraticCurveTo(-0.31, 0.98, -0.31, 0.72);   // pinky
  s.lineTo(-0.28, 0.72); s.quadraticCurveTo(-0.29, 1.12, -0.19, 1.13); s.quadraticCurveTo(-0.09, 1.12, -0.12, 0.74);   // ring
  s.lineTo(-0.09, 0.74); s.quadraticCurveTo(-0.10, 1.24, 0.01, 1.25); s.quadraticCurveTo(0.12, 1.24, 0.08, 0.74);     // middle
  s.lineTo(0.11, 0.74); s.quadraticCurveTo(0.11, 1.14, 0.21, 1.15); s.quadraticCurveTo(0.31, 1.14, 0.27, 0.70);       // index
  s.bezierCurveTo(0.36, 0.64, 0.50, 0.78, 0.60, 0.92);               // thumb out
  s.quadraticCurveTo(0.68, 1.02, 0.74, 0.94); s.quadraticCurveTo(0.80, 0.84, 0.64, 0.62);
  s.bezierCurveTo(0.52, 0.46, 0.46, 0.30, 0.38, 0);                  // thumb root → wrist
  s.lineTo(-0.40, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.028, bevelSegments: 2, curveSegments: 10 });
  return g;
}
export class Palm {
  readonly group = new THREE.Group(); private mat: THREE.ShaderMaterial; readonly halo: Mandala;
  constructor(clk: Clock, mirror: boolean) {
    this.mat = sm(VS_PALM, FS_PALM, { uT: clk, uGlow: u1(0.5), uFlash: u1(0), uCup: u1(0.9), uCurl: u1(0.7) }, { depth: true, transparent: false });
    const mesh = frozenMesh(new THREE.Mesh(palmGeometry(), this.mat)); mesh.position.set(0, -0.4, -0.07);
    this.group.add(mesh);
    this.halo = new Mandala(clk, 0.9); this.halo.mesh.position.set(0, 0.2, -0.35); this.group.add(this.halo.mesh);
    this.group.visible = false; if (mirror) this.group.scale.x = -1;
  }
  /** pos = wheel centre, facing = unit vector the open palm points to, size = world scale of the hand */
  set(pos: THREE.Vector3, facing: THREE.Vector3, size: number, glow: number, flash: number, show: boolean) {
    this.group.visible = show; this.group.position.copy(pos);
    this.group.rotation.set(0, Math.atan2(facing.x, facing.z), 0);
    const sx = this.group.scale.x < 0 ? -1 : 1; this.group.scale.set(sx * size, size, size);
    this.mat.uniforms.uGlow.value = glow; this.mat.uniforms.uFlash.value = flash;
  }
}

// ================================================================== Rồng vàng — swept tube
export class FireDragon {
  readonly group = new THREE.Group(); private mat: THREE.ShaderMaterial; private geo = new THREE.BufferGeometry();
  private pos: Float32Array; private N: number; private M = 10; private horns: THREE.Mesh[] = [];
  private t = V3(); private sd = V3(); private up2 = V3(); private pa = V3(); private pb = V3();
  constructor(clk: Clock, private size: number, N = 60) {
    this.N = N; const M = this.M; this.pos = new Float32Array((N + 1) * (M + 1) * 3);
    const uv = new Float32Array((N + 1) * (M + 1) * 2), idx: number[] = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const k = i * (M + 1) + j; uv[k * 2] = i / N; uv[k * 2 + 1] = j / M; }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + 1, c = a + M + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setIndex(idx);
    this.mat = sm(VS_DRAGON, FS_DRAGON, { uT: clk, uA: u1(1) }, { depth: true, transparent: false });
    const body = frozenMesh(new THREE.Mesh(this.geo, this.mat)); this.group.add(body);
    const hornMat = new THREE.MeshBasicMaterial({ color: C(0xffd070, 1.6) });
    for (let i = 0; i < 2; i++) { const h = frozenMesh(new THREE.Mesh(new THREE.ConeGeometry(0.16 * size, 2.0 * size, 6), hornMat)); this.horns.push(h); this.group.add(h); }
    this.group.visible = false;
  }
  /** path(s, t): s = 0 head … 1 tail */
  update(path: (s: number, out: THREE.Vector3) => THREE.Vector3, show: boolean) {
    this.group.visible = show; if (!show) return;
    const { N, M, size } = this;
    for (let i = 0; i <= N; i++) {
      const s = i / N; path(s, this.pa); path(Math.min(1, s + 0.012), this.pb);
      this.t.copy(this.pb).sub(this.pa); if (i === N) { path(s - 0.012, this.pb); this.t.copy(this.pa).sub(this.pb); }
      if (this.t.lengthSq() < 1e-10) this.t.set(0, 0, 1); this.t.normalize();
      this.sd.crossVectors(this.t, UP); if (this.sd.lengthSq() < 1e-6) this.sd.set(1, 0, 0); this.sd.normalize();
      this.up2.crossVectors(this.sd, this.t);
      const head = Math.exp(-Math.pow((s - 0.05) * 14, 2)) * 0.55, r = size * (0.34 + head + 0.5 * Math.sin(Math.PI * Math.min(1, s * 1.6)) * (1 - s) - 0.28 * s);
      for (let j = 0; j <= M; j++) {
        const a = j / M * Math.PI * 2, k = (i * (M + 1) + j) * 3, rr = Math.max(0.02 * size, r);
        this.pos[k] = this.pa.x + (this.sd.x * Math.cos(a) + this.up2.x * Math.sin(a)) * rr;
        this.pos[k + 1] = this.pa.y + (this.sd.y * Math.cos(a) + this.up2.y * Math.sin(a)) * rr;
        this.pos[k + 2] = this.pa.z + (this.sd.z * Math.cos(a) + this.up2.z * Math.sin(a)) * rr;
      }
      if (i === 2) {
        const sdv = this.sd.clone(), upv = this.up2.clone(), fw = this.t.clone().negate();
        this.horns.forEach((h, n) => { const side = n ? 1 : -1; h.position.copy(this.pa).addScaledVector(sdv, side * 0.5 * size).addScaledVector(upv, 0.8 * size).addScaledVector(fw, -0.6 * size); h.quaternion.setFromUnitVectors(UP, upv.clone().multiplyScalar(0.8).addScaledVector(fw, -0.9).addScaledVector(sdv, side * 0.35).normalize()); });
      }
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}

// ================================================================== Đại Hồng Thủy Kim Quang
export class Flood {
  readonly group = new THREE.Group();
  private wall: THREE.Mesh; private wallM: THREE.ShaderMaterial; private dome: THREE.Mesh; private domeM: THREE.ShaderMaterial;
  private disc: THREE.Mesh; private discM: THREE.ShaderMaterial; private pillar: THREE.Mesh; private pillarM: THREE.ShaderMaterial;
  private storms: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; a: number; r: number; w: number; h: number }[] = [];
  constructor(clk: Clock, stormCount: number) {
    this.wallM = sm(VS_BASIC, FS_FLOOD_WALL, { uT: clk, uA: u1(0) }, { add: true });
    const wg = new THREE.CylinderGeometry(1, 1, 1, 128, 1, true); wg.translate(0, 0.5, 0);
    this.wall = frozenMesh(new THREE.Mesh(wg, this.wallM));
    this.domeM = sm(VS_SPHERE, FS_FLOOD_DOME, { uT: clk, uA: u1(0), uWhite: u1(0) }, { add: true });
    this.dome = frozenMesh(new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), this.domeM));
    this.discM = sm(VS_FLAT, FS_FLOOD_DISC, { uT: clk, uA: u1(0), uR: u1(30) }, { add: true });
    this.disc = frozenMesh(new THREE.Mesh(new THREE.CircleGeometry(1, 96), this.discM)); this.disc.rotation.x = -Math.PI / 2;
    this.pillarM = shellMat({ timeU: clk }, 60, 3.5, 0.9, 7); this.pillarM.uniforms.uHeat.value = 0;
    this.pillar = frozenMesh(new THREE.Mesh(shellGeo(), this.pillarM));
    for (const o of [this.wall, this.dome, this.disc, this.pillar]) { o.visible = false; this.group.add(o); }
    const rnd = rng(909);
    for (let i = 0; i < stormCount; i++) {
      const w = 1.6 + rnd() * 1.6, h = 22 + rnd() * 20, mat = shellMat({ timeU: clk }, h, w, 0.7 + rnd() * 0.5, 5 + rnd() * 4);
      const mesh = frozenMesh(new THREE.Mesh(shellGeo(), mat)); mesh.visible = false; this.group.add(mesh);
      this.storms.push({ mesh, mat, a: rnd() * Math.PI * 2, r: 8 + rnd() * 24, w, h });
    }
  }
  /** k = seconds since the singularity detonated; wall/dome/disc expand, then recede */
  update(k: number, fade: number, white: number) {
    const on = k > 0 && fade > 0.01;
    const R = 6 + 78 * (1 - Math.pow(1 - clamp01(k / 2.6), 2.2));
    const H = (22 * Math.exp(-k * 0.55) + 3) * (0.4 + 0.6 * sstep(0, 0.3, k));
    this.wall.visible = on; this.wall.scale.set(R, H, R); this.wallM.uniforms.uA.value = fade * (1 - 0.6 * sstep(1.5, 3.2, k));
    const dR = 3 + 44 * (1 - Math.pow(1 - clamp01(k / 1.4), 3));
    this.dome.visible = on && k < 2.2; this.dome.scale.setScalar(dR); this.domeM.uniforms.uA.value = fade * (1 - sstep(0.8, 2.2, k)); this.domeM.uniforms.uWhite.value = white;
    this.disc.visible = on; this.disc.position.y = 0.3 + 0.5 * Math.sin(Math.min(1, k) * Math.PI); this.disc.scale.setScalar(R * 1.02);
    this.discM.uniforms.uA.value = fade * (1 - 0.7 * sstep(1.2, 3.4, k)); this.discM.uniforms.uR.value = R;
    this.pillar.visible = on && k < 3.0; this.pillar.scale.set(1, 1, 1);
    this.pillarM.uniforms.uHeat.value = fade * (1 - sstep(1.4, 3.0, k)) * 1.2;
    for (const s of this.storms) {
      const e = clamp01((k - 0.15) / 2.2), life = sstep(0, 0.4, k) * (1 - sstep(2.6, 4.6, k));
      s.mesh.visible = on && life > 0.02; const rr = s.r * (0.25 + 0.75 * e) + R * 0.08, a = s.a + k * (0.9 - s.r * 0.02);
      s.mesh.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr); s.mesh.scale.set(1, life, 1); s.mat.uniforms.uHeat.value = life * 1.1;
    }
  }
  get objects(): THREE.Object3D[] { return [this.group]; }
}

export { SHELL_VS, FS_GOLD_SHELL };

/** Kim Thân aura: the Sonkong shell with a pure-gold palette */
export function goldShell(clk: Clock, len: number, rad: number, spread = 1.0, stream = 3.0) {
  return sm(SHELL_VS, FS_GOLD_SHELL, { uLen: u1(len), uRad: u1(rad), uHeat: u1(0), uSpread: u1(spread), uStream: u1(stream), uBend: { value: V3() }, uT: clk }, { add: true });
}

// ================================================================== Lưới điện kim quang — jagged instanced bolts (one draw call)
export class BeamSet {
  readonly mesh: THREE.InstancedMesh; private mat: THREE.ShaderMaterial; private n = 0; private d = new THREE.Object3D();
  private a = V3(); private b = V3(); private dir = V3();
  constructor(clk: Clock, private max: number) {
    this.mat = sm(VS_GHOST, FS_GHOST, { uA: u1(1), uT: clk }, { add: true });
    const g = new THREE.CylinderGeometry(1, 1, 1, 5, 1, false); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(max), 1));
    this.mesh = frozenMesh(new THREE.InstancedMesh(g, this.mat, max)); this.mesh.count = 0; this.mesh.visible = false; this.mesh.renderOrder = 9;
  }
  begin() { this.n = 0; }
  private seg(a: THREE.Vector3, b: THREE.Vector3, rad: number) {
    if (this.n >= this.max) return;
    this.dir.copy(b).sub(a); const len = this.dir.length(); if (len < 1e-4) return; this.dir.divideScalar(len);
    this.d.position.copy(a).addScaledVector(this.dir, len * 0.5); this.d.quaternion.setFromUnitVectors(UP, this.dir); this.d.scale.set(rad, len, rad);
    this.d.updateMatrix(); this.mesh.setMatrixAt(this.n++, this.d.matrix);
  }
  add(from: THREE.Vector3, to: THREE.Vector3, rad: number, jag: number) {
    let prev = this.a.copy(from); const next = this.b;
    for (let k = 1; k <= 3; k++) {
      if (k === 3) next.copy(to); else next.copy(from).lerp(to, k / 3).add(V3((Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag));
      this.seg(prev, next, rad); prev = this.a.copy(next);
    }
  }
  end(alpha: number) {
    this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.mat.uniforms.uA.value = alpha; this.mesh.visible = this.n > 0 && alpha > 0.01;
  }
}
