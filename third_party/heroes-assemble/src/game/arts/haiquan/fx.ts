import * as THREE from 'three';
import type { Game } from '../../game';
import type { Player } from '../../player';
import {
  SKY_VS, SKY_FS, FLOOR_VS, FLOOR_FS, SLAB_VS, SLAB_FS, ABYSS_FS, CLOUD_FS, MANDALA_FS, GOLD_VS, GOLD_FS, SHELL_VS, SHELL_FS,
  STAR_VS, STAR_FS, FLARE_VS, FLARE_FS, NEB_VS, NEB_FS, COLUMN_VS, COLUMN_FS, BLAST_VS, BLAST_FS, RAY_FS,
} from './shaders';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const col = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const sm = (o: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({ fog: false, ...o });
/** premultiplied: rgb adds light, alpha darkens what is behind — red-black Haki needs both */
const PREMULT = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

/** Owns every GPU object the scene creates so cleanup is one call, whatever way the scene ends. */
export class Bag {
  private geos = new Set<THREE.BufferGeometry>(); private mats = new Set<THREE.Material>(); private texs = new Set<THREE.Texture>();
  private objs: THREE.Object3D[] = []; private extra: (() => void)[] = [];
  constructor(private scene: THREE.Scene) {}
  geo<T extends THREE.BufferGeometry>(g: T) { this.geos.add(g); return g; }
  mat<T extends THREE.Material>(m: T) { this.mats.add(m); return m; }
  tex<T extends THREE.Texture>(t: T) { this.texs.add(t); return t; }
  add<T extends THREE.Object3D>(o: T, parent: THREE.Object3D = this.scene) { parent.add(o); this.objs.push(o); return o; }
  onDispose(fn: () => void) { this.extra.push(fn); }
  get count() { return this.objs.length; }
  dispose() {
    for (const fn of this.extra.splice(0)) { try { fn(); } catch (e) { console.warn('haiquan cleanup', e); } }
    for (const o of this.objs.splice(0)) { o.parent?.remove(o); if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); }
    for (const m of this.mats) { const mm = (m as THREE.MeshBasicMaterial).map; if (mm) this.texs.add(mm); m.dispose(); }
    for (const g of this.geos) g.dispose();
    for (const t of this.texs) t.dispose();
    this.mats.clear(); this.geos.clear(); this.texs.clear();
  }
}

/* ================================================================================================ SLABS */
/** Jittered polar tiles of the arena floor: one merged mesh, rigid-body fall integrated analytically on the GPU. */
function buildSlabs(O: THREE.Vector3, full: boolean) {
  const radii = full ? [0, 2.6, 6.2, 10.2, 14.8, 19.8, 25.2, 31.2, 38.5] : [0, 3.4, 8.5, 15, 22, 30, 38.5];
  const pos: number[] = [], cen: number[] = [], vel: number[] = [], axs: number[] = [], misc: number[] = [];
  const T = 1.1, rnd = () => Math.random();
  for (let i = 0; i < radii.length - 1; i++) {
    const r0 = radii[i], r1 = radii[i + 1];
    const n = i === 0 ? 7 : Math.max(6, Math.round(Math.PI * (r0 + r1) / (full ? 5.4 : 7.5)));
    const off = rnd() * 6.28;
    for (let j = 0; j < n; j++) {
      const a0 = off + j / n * Math.PI * 2, a1 = off + (j + 1) / n * Math.PI * 2;
      const corner = (r: number, a: number): [number, number] => {
        const rr = r + (r > 0 ? (rnd() - .5) * .16 * (r1 - r0) : 0), aa = a + (rnd() - .5) * .12 * (a1 - a0);
        return [Math.cos(aa) * rr, Math.sin(aa) * rr];
      };
      const P = [corner(r0, a0), corner(r0, a1), corner(r1, a1), corner(r1, a0)];
      const cx = (P[0][0] + P[1][0] + P[2][0] + P[3][0]) / 4, cz = (P[0][1] + P[1][1] + P[2][1] + P[3][1]) / 4;
      const L = P.map(([x, z]) => [(x - cx) * .992, (z - cz) * .992]);
      const r = Math.hypot(cx, cz), d = r > .01 ? [cx / r, cz / r] : [Math.cos(a0), Math.sin(a0)];
      const out = (9 + 30 * Math.exp(-r / 15)) * (.6 + rnd() * .8), up = (13 + 24 * Math.exp(-r / 11)) * (.5 + rnd() * .9);
      const tang = (3 + 8 * rnd()) * Math.exp(-r / 25);
      const v = [d[0] * out - d[1] * tang, up, d[1] * out + d[0] * tang];
      const ax = V(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), sp = (2 + 5 * rnd()) * (rnd() < .5 ? -1 : 1), delay = r * .012 + rnd() * .06;
      const emit = (x: number, y: number, z: number, side: number, h: number) => {
        pos.push(x, y, z); cen.push(O.x + cx, .012 - T / 2, O.z + cz); vel.push(v[0], v[1], v[2]); axs.push(ax.x, ax.y, ax.z); misc.push(sp, delay, side, h);
      };
      for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) for (const k of [a, b, c]) emit(L[k][0], T / 2, L[k][1], 0, 1);
      for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) for (const k of [a, b, c]) emit(L[k][0], -T / 2, L[k][1], 2, 0);
      for (let k = 0; k < 4; k++) {
        const A = L[k], B = L[(k + 1) % 4];
        emit(A[0], T / 2, A[1], 1, 1); emit(B[0], T / 2, B[1], 1, 1); emit(B[0], -T / 2, B[1], 1, 0);
        emit(A[0], T / 2, A[1], 1, 1); emit(B[0], -T / 2, B[1], 1, 0); emit(A[0], -T / 2, A[1], 1, 0);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCenter', new THREE.Float32BufferAttribute(cen, 3));
  g.setAttribute('aVel', new THREE.Float32BufferAttribute(vel, 3));
  g.setAttribute('aAxis', new THREE.Float32BufferAttribute(axs, 3));
  g.setAttribute('aMisc', new THREE.Float32BufferAttribute(misc, 4));
  return g;
}

/* ================================================================================================ STAGE */
/**
 * The whole battlefield transformed: Haki galaxy overhead, golden sigil floor, cloud deck + mandala, the abyss
 * under the cracks and the slabs that carry the sigil when the floor breaks.
 */
export class HaiQuanStage {
  sky = 0; goldH = 0; pulse = 0; drain = 0; rift = 0; draw = 0; crack = 0; lock = 0; grav = 0; heat = 0; spin = 0; gold = 0;
  floorA = 0; abyss = 0; breakT = -1; cloud = 0; hole = 14; mandalaK = 0; mandalaA = 0; cloudGold = 0;
  readonly fist = V(0, 1, 0);
  readonly slabs: THREE.Mesh; readonly floor: THREE.Mesh;
  private su: Record<string, THREE.IUniform>; private skyU: Record<string, THREE.IUniform>; private abyssU: Record<string, THREE.IUniform>;
  private cloudU: Record<string, THREE.IUniform>; private manU: Record<string, THREE.IUniform>; private slabU: Record<string, THREE.IUniform>;
  private arenaWas = true; private arenaHidden = false;

  constructor(private g: Game, readonly O: THREE.Vector3, private bag: Bag, full: boolean) {
    const T = g.fx.timeU;
    this.su = {
      uT: T, uDraw: { value: 0 }, uCrack: { value: 0 }, uLock: { value: 0 }, uGrav: { value: 0 }, uPulse: { value: 0 }, uHeat: { value: 0 }, uSpin: { value: 0 },
      uGold: { value: 0 }, uAlpha: { value: 0 }, uO: { value: new THREE.Vector2(O.x, O.z) }, uShadow: { value: [V(), V(), V()] },
    };
    this.skyU = { uT: T, uK: { value: 0 }, uPulse: { value: 0 }, uDrain: { value: 0 }, uGoldH: { value: 0 }, uRift: { value: 0 }, uFist: { value: V(0, 1, 0) } };
    const skyMat = bag.mat(sm({ vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms: this.skyU, transparent: true, depthWrite: false, side: THREE.BackSide }));
    const sky = new THREE.Mesh(bag.geo(new THREE.SphereGeometry(120, full ? 48 : 32, full ? 24 : 16)), skyMat);
    sky.renderOrder = -6; sky.frustumCulled = false; bag.add(sky);

    const floorMat = bag.mat(sm({
      vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS, uniforms: this.su, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    const fg = bag.geo(new THREE.CircleGeometry(132, 72)); fg.rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(fg, floorMat); this.floor.position.y = .012; this.floor.renderOrder = -5; this.floor.frustumCulled = false; this.floor.visible = false; bag.add(this.floor);

    this.abyssU = { uT: T, uK: { value: 0 }, uHeat: { value: 0 } };
    const ag = bag.geo(new THREE.CircleGeometry(70, 48)); ag.rotateX(-Math.PI / 2);
    const abyss = new THREE.Mesh(ag, bag.mat(sm({ vertexShader: FLOOR_VS, fragmentShader: ABYSS_FS, uniforms: this.abyssU, transparent: true, depthWrite: false })));
    abyss.position.y = -1.6; abyss.renderOrder = -7; abyss.frustumCulled = false; bag.add(abyss);

    this.slabU = { ...this.su, uBT: { value: 0 }, uG: { value: 16 } };
    this.slabs = new THREE.Mesh(bag.geo(buildSlabs(O, full)), bag.mat(sm({ vertexShader: SLAB_VS, fragmentShader: SLAB_FS, uniforms: this.slabU, side: THREE.DoubleSide })));
    this.slabs.frustumCulled = false; this.slabs.visible = false; this.slabs.renderOrder = -4; bag.add(this.slabs);

    this.cloudU = { uT: T, uK: { value: 0 }, uHole: { value: 14 }, uPulse: { value: 0 }, uGold: { value: 0 } };
    const cg = bag.geo(new THREE.CircleGeometry(80, 64)); cg.rotateX(-Math.PI / 2);
    const cloud = new THREE.Mesh(cg, bag.mat(sm({ vertexShader: FLOOR_VS, fragmentShader: CLOUD_FS, uniforms: this.cloudU, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...PREMULT })));
    cloud.position.set(O.x, 30, O.z); cloud.renderOrder = -3; cloud.frustumCulled = false; bag.add(cloud);

    this.manU = { uT: T, uK: { value: 0 }, uA: { value: 0 } };
    const mg = bag.geo(new THREE.CircleGeometry(16, 96));
    const man = new THREE.Mesh(mg, bag.mat(sm({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: MANDALA_FS, uniforms: this.manU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    })));
    man.rotation.x = Math.PI / 2; man.position.set(O.x, 29.1, O.z); man.renderOrder = -2; man.frustumCulled = false; bag.add(man);
    this.mandala = man; this.cloudMesh = cloud;
  }
  readonly mandala: THREE.Mesh; readonly cloudMesh: THREE.Mesh;

  hideArena(on: boolean) {
    const a = this.g.combatArena?.group; if (!a) return;
    if (on && !this.arenaHidden) { this.arenaWas = a.visible; a.visible = false; this.arenaHidden = true; }
    else if (!on && this.arenaHidden) { a.visible = this.arenaWas; this.arenaHidden = false; }
  }
  shadows(pts: THREE.Vector3[]) {
    const arr = this.su.uShadow.value as THREE.Vector3[];
    for (let i = 0; i < 3; i++) { const p = pts[i]; if (p) arr[i].set(p.x, p.z, 1.5 - Math.min(.9, p.y * .15)); else arr[i].set(0, 0, 0); }
  }
  sync() {
    const s = this.su;
    s.uDraw.value = this.draw; s.uCrack.value = this.crack; s.uLock.value = this.lock; s.uGrav.value = this.grav; s.uPulse.value = this.pulse;
    s.uHeat.value = this.heat; s.uSpin.value = this.spin; s.uGold.value = this.gold; s.uAlpha.value = this.floorA;
    this.floor.visible = this.breakT < 0 && this.floorA > .001;
    this.slabs.visible = this.breakT >= 0; this.slabU.uBT.value = Math.max(0, this.breakT);
    Object.assign(this.skyU.uK, { value: this.sky }); this.skyU.uPulse.value = this.pulse; this.skyU.uDrain.value = this.drain; this.skyU.uGoldH.value = this.goldH; this.skyU.uRift.value = this.rift;
    (this.skyU.uFist.value as THREE.Vector3).copy(this.fist).normalize();
    this.abyssU.uK.value = this.abyss; this.abyssU.uHeat.value = this.heat;
    this.cloudU.uK.value = this.cloud; this.cloudU.uHole.value = this.hole; this.cloudU.uPulse.value = this.pulse; this.cloudU.uGold.value = this.cloudGold;
    this.manU.uK.value = this.mandalaK; this.manU.uA.value = this.mandalaA;
    this.mandala.visible = this.mandalaA > .002; this.cloudMesh.visible = this.cloud > .002;
  }
  dispose() { this.hideArena(false); }
}

/* ================================================================================================ SONIC RINGS */
/** Senguko's multi-tier spherical shockwave rings: launched one by one from his palms, they lock around the target as an armillary cage. */
export class RingLattice {
  readonly mesh: THREE.InstancedMesh; private mat: THREE.MeshBasicMaterial;
  private d: { R: number; qF: THREE.Quaternion; ts: number; sp: number; side: number }[] = [];
  lock = 0; alpha = 1;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private q0 = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private dir = new THREE.Vector3();
  constructor(bag: Bag, readonly n: number, t0: number, t1: number) {
    const geo = bag.geo(new THREE.TorusGeometry(1, .022, 6, 72));
    this.mat = bag.mat(new THREE.MeshBasicMaterial({ color: col(0xffc850, 2.4), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.mesh = new THREE.InstancedMesh(geo, this.mat, n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    bag.add(this.mesh);
    const tiers = [1.7, 2.3, 2.9, 3.5, 4.1], z = V(0, 0, 1);
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + .5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996;
      const axis = V(Math.cos(a) * rr, y, Math.sin(a) * rr);
      this.d.push({ R: tiers[i % tiers.length], qF: new THREE.Quaternion().setFromUnitVectors(z, axis), ts: t0 + (t1 - t0) * i / Math.max(1, n - 1), sp: (.5 + (i % 5) * .22) * (i % 2 ? 1 : -1), side: i % 2 });
      this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m);
    }
  }
  update(t: number, hands: [THREE.Vector3, THREE.Vector3], center: THREE.Vector3) {
    const z = V(0, 0, 1);
    for (let i = 0; i < this.n; i++) {
      const r = this.d[i], u = clamp01((t - r.ts) / .9);
      if (t < r.ts) { this.s.setScalar(0); this.m.compose(this.p.set(0, -50, 0), this.q.identity(), this.s); this.mesh.setMatrixAt(i, this.m); continue; }
      const e = u * u * (3 - 2 * u), from = hands[r.side];
      this.p.copy(from).lerp(center, e); this.p.y += Math.sin(u * Math.PI) * 1.1;
      this.dir.copy(center).sub(from).normalize(); this.q0.setFromUnitVectors(z, this.dir);
      this.q.copy(r.qF).multiply(new THREE.Quaternion().setFromAxisAngle(z, r.sp * (t - r.ts)));
      this.q.slerpQuaternions(this.q0, this.q, THREE.MathUtils.smoothstep(u, .4, 1));
      this.s.setScalar(THREE.MathUtils.lerp(.45, r.R * (1 - .1 * this.lock), 1 - Math.pow(1 - u, 3)));
      this.m.compose(this.p, this.q, this.s); this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.mat.opacity = this.alpha;
    this.mat.color.setRGB(2.4 + this.lock * 1.4, 1.75 + this.lock * 1.2, .8 + this.lock * .9);
  }
}

/* ================================================================================================ GOLDEN PALM */
/** Pháp Ấn Bàn Tay Ánh Sáng Hoàng Kim: a hierarchical 24K hand with articulated, curling phalanges and a Dharma wheel on the palm. */
export class GoldenPalm {
  readonly root = new THREE.Group(); readonly mat: THREE.ShaderMaterial; readonly wheelU: Record<string, THREE.IUniform>;
  private fingers: THREE.Group[][] = []; private thumb: THREE.Group[] = [];
  private fingerOpen = [[.1, .12, .1], [.08, .1, .08], [.12, .14, .1], [.18, .2, .14]];
  constructor(g: Game, bag: Bag) {
    const T = g.fx.timeU;
    this.mat = bag.mat(sm({ vertexShader: GOLD_VS, fragmentShader: GOLD_FS, uniforms: { uT: T, uGlow: { value: 0 }, uA: { value: 1 } } }));
    const hand = new THREE.Group(); this.root.add(hand);
    const shape = new THREE.Shape(), w = 1.05, h = 1.1, r = .3;
    shape.moveTo(-w + r, -h); shape.lineTo(w - r, -h); shape.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
    shape.lineTo(w, h - r); shape.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
    shape.lineTo(-w + r, h); shape.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
    shape.lineTo(-w, -h + r); shape.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
    const pg = bag.geo(new THREE.ExtrudeGeometry(shape, { depth: .42, bevelEnabled: true, bevelThickness: .1, bevelSize: .1, bevelSegments: 1, curveSegments: 4 })); pg.translate(0, 0, -.21);
    hand.add(new THREE.Mesh(pg, this.mat));
    const cap = (rad: number, len: number) => bag.geo(new THREE.CapsuleGeometry(rad, len, 2, 6));
    const xs = [-.78, -.26, .26, .78], mult = [.98, 1.1, 1.0, .78], rad = [.2, .21, .2, .17];
    xs.forEach((x, i) => {
      const lens = [.78, .52, .42].map(l => l * mult[i]); const chain: THREE.Group[] = [];
      let parent: THREE.Object3D = hand, y = h - .02;
      lens.forEach((len, k) => {
        const joint = new THREE.Group(); joint.position.set(k ? 0 : x, y, 0); parent.add(joint); chain.push(joint);
        const bone = new THREE.Mesh(cap(rad[i] * (1 - k * .08), len), this.mat); bone.position.y = len / 2; joint.add(bone);
        parent = joint; y = len;
      });
      this.fingers.push(chain);
    });
    let parent: THREE.Object3D = hand; const tj0 = new THREE.Group(); tj0.position.set(w - .05, -.35, 0); tj0.rotation.z = -.95; hand.add(tj0);
    parent = tj0; let y = 0;
    [.66, .5].forEach((len, k) => {
      const j = k ? new THREE.Group() : tj0; if (k) { j.position.y = y; parent.add(j); }
      const bone = new THREE.Mesh(cap(.24 - k * .03, len), this.mat); bone.position.y = len / 2; j.add(bone); this.thumb.push(j); parent = j; y = len;
    });
    // wrist cuff with ornamental rings
    const cuff = new THREE.Mesh(bag.geo(new THREE.CylinderGeometry(.82, .95, .62, 10)), this.mat); cuff.position.y = -h - .45; hand.add(cuff);
    for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(bag.geo(new THREE.TorusGeometry(.9 + i * .06, .07, 4, 10)), this.mat); t.rotation.x = Math.PI / 2; t.position.y = -h - .2 - i * .27; hand.add(t); }
    // Dharma wheel (mandala) glowing on the palm face (+Z), and a gem on the back of the hand (-Z)
    this.wheelU = { uT: T, uK: { value: 1 }, uA: { value: 1 } };
    const wheel = new THREE.Mesh(bag.geo(new THREE.CircleGeometry(.92, 64)), bag.mat(sm({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: MANDALA_FS, uniforms: this.wheelU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }))); wheel.position.z = .33; wheel.renderOrder = 6; hand.add(wheel);
    const gem = new THREE.Mesh(bag.geo(new THREE.OctahedronGeometry(.34)), this.mat); gem.position.z = -.34; gem.scale.set(1, 1.4, .6); hand.add(gem);
    this.root.rotation.order = 'YXZ';
  }
  /** unfurl 0 = loosely closed seal, 1 = fully open palm; press adds the downward bend of the wrist-shove */
  pose(unfurl: number, t: number, glow: number) {
    const k = 1 - unfurl;
    this.fingers.forEach((chain, i) => chain.forEach((j, n) => {
      j.rotation.x = k * (1.15 + n * .2) * (1 - i * .04) + this.fingerOpen[i][n] + Math.sin(t * 1.7 + i * .8) * .035 * unfurl;
      j.rotation.z = n === 0 ? (i - 1.5) * -.11 * unfurl : 0;
    }));
    this.thumb[0].rotation.z = -.95 + k * .6; this.thumb[0].rotation.x = k * .9; this.thumb[1].rotation.x = k * .8 + .1;
    this.mat.uniforms.uGlow.value = glow;
  }
}

/* ================================================================================================ HAKI STAR */
/** Ngôi Sao Bá Vương: black core veined with red lightning, counter-rotating merkaba, 12 radial spikes, gimbal rings and a lens flare. */
export class HakiStar {
  readonly group = new THREE.Group(); private core: THREE.Mesh; private merk: THREE.Group; private spikes: THREE.Group; private rings: THREE.Mesh[] = [];
  private starU: Record<string, THREE.IUniform>; private flareU: Record<string, THREE.IUniform>; private flare: THREE.Mesh;
  constructor(g: Game, bag: Bag) {
    const T = g.fx.timeU;
    this.starU = { uT: T, uI: { value: 0 } };
    this.core = new THREE.Mesh(bag.geo(new THREE.IcosahedronGeometry(1, 2)), bag.mat(sm({ vertexShader: STAR_VS, fragmentShader: STAR_FS, uniforms: this.starU })));
    this.group.add(this.core);
    const wire = bag.mat(new THREE.MeshBasicMaterial({ color: col(0xff2a3a, 2.4), wireframe: true, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.merk = new THREE.Group();
    for (const f of [1, -1]) { const m = new THREE.Mesh(bag.geo(new THREE.TetrahedronGeometry(1.6)), wire); m.rotation.x = f > 0 ? 0 : Math.PI; m.scale.y = f; this.merk.add(m); }
    this.group.add(this.merk);
    const spikeMat = bag.mat(new THREE.MeshBasicMaterial({ color: col(0xff3040, 2.2), transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const sg = bag.geo(new THREE.ConeGeometry(.13, 3.6, 4)); sg.translate(0, 1.8 + 1.1, 0);
    this.spikes = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      const y = 1 - (i + .5) / 12 * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996, dir = V(Math.cos(a) * rr, y, Math.sin(a) * rr);
      const m = new THREE.Mesh(sg, spikeMat); m.quaternion.setFromUnitVectors(V(0, 1, 0), dir); this.spikes.add(m);
    }
    this.group.add(this.spikes);
    const ringMat = bag.mat(new THREE.MeshBasicMaterial({ color: col(0xff2a30, 2), transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(bag.geo(new THREE.TorusGeometry(2.3 + i * .38, .03, 4, 64)), ringMat); r.rotation.set(i * 1.1, i * .7, i * .4); this.rings.push(r); this.group.add(r); }
    this.flareU = { uI: { value: 0 }, uT: T, uC: { value: col(0xff4a50, 1.4) }, uScale: { value: 14 } } as Record<string, THREE.IUniform>;
    this.flare = new THREE.Mesh(bag.geo(new THREE.PlaneGeometry(1, 1)), bag.mat(sm({ vertexShader: FLARE_VS, fragmentShader: FLARE_FS, uniforms: this.flareU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
    this.flare.renderOrder = 12; this.flare.frustumCulled = false; this.group.add(this.flare);
  }
  /** size = core radius in metres; heat 0..1 drives the veins and spikes */
  set(size: number, heat: number, t: number) {
    this.group.visible = size > .02; if (!this.group.visible) return;
    this.group.scale.setScalar(size);
    this.starU.uI.value = heat; this.flareU.uI.value = heat * 1.1; this.flareU.uScale.value = 2.6 + 2.6 * heat;
    this.core.rotation.y = t * .6; this.merk.rotation.set(t * .9, t * -1.3, t * .5); this.spikes.rotation.set(t * .3, t * .5, 0);
    this.rings.forEach((r, i) => { r.rotation.x += .02 * (i + 1); r.rotation.y -= .017 * (i + 1); });
    const k = .6 + heat * .6; this.spikes.scale.setScalar(k);
  }
}
/** Nebula dust spiralling out of the galaxy sky into the fist. */
export class NebulaStream {
  readonly pts: THREE.Points; private u: Record<string, THREE.IUniform>;
  constructor(g: Game, bag: Bag, n: number) {
    const geo = bag.geo(new THREE.BufferGeometry()), aR = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) aR[i] = Math.random();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('aR', new THREE.BufferAttribute(aR, 4));
    this.u = { uK: { value: 0 }, uT: g.fx.timeU, uR: { value: 38 }, uSize: { value: 7 }, uC: { value: V() } };
    this.pts = new THREE.Points(geo, bag.mat(sm({ vertexShader: NEB_VS, fragmentShader: NEB_FS, uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    this.pts.frustumCulled = false; this.pts.renderOrder = 8; bag.add(this.pts);
  }
  set(k: number, at: THREE.Vector3) { this.pts.visible = k > .001 && k < 1.01; this.u.uK.value = k; (this.u.uC.value as THREE.Vector3).copy(at); }
}

/* ================================================================================================ COLUMN / DOME / RAYS */
export class GalaxyColumn {
  readonly mesh: THREE.Mesh; private u: Record<string, THREE.IUniform>;
  constructor(g: Game, bag: Bag) {
    this.u = { uT: g.fx.timeU, uLen: { value: 30 }, uA: { value: 1 } };
    this.mesh = new THREE.Mesh(bag.geo(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true)), bag.mat(sm({ vertexShader: COLUMN_VS, fragmentShader: COLUMN_FS, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...PREMULT })));
    this.mesh.renderOrder = 9; this.mesh.frustumCulled = false; this.mesh.visible = false; bag.add(this.mesh);
  }
  set(top: THREE.Vector3, bottom: THREE.Vector3, radius: number, a: number) {
    const len = top.y - bottom.y; this.mesh.visible = a > .01 && len > .2 && radius > .01; if (!this.mesh.visible) return;
    this.mesh.position.set(top.x, (top.y + bottom.y) / 2, top.z); this.mesh.scale.set(radius, len, radius); this.u.uLen.value = len; this.u.uA.value = a;
  }
}
export class BlastDome {
  readonly a: THREE.Mesh; readonly b: THREE.Mesh; private u: Record<string, THREE.IUniform>;
  constructor(g: Game, bag: Bag, full: boolean) {
    this.u = { uT: g.fx.timeU, uA: { value: 0 } };
    const mat = bag.mat(sm({ vertexShader: BLAST_VS, fragmentShader: BLAST_FS, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...PREMULT }));
    const geo = bag.geo(new THREE.SphereGeometry(1, full ? 56 : 32, full ? 28 : 14, 0, Math.PI * 2, 0, Math.PI / 2));
    this.a = new THREE.Mesh(geo, mat); this.b = new THREE.Mesh(geo, mat); this.b.rotation.y = .6;
    for (const m of [this.a, this.b]) { m.renderOrder = 10; m.frustumCulled = false; m.visible = false; bag.add(m); }
  }
  set(at: THREE.Vector3, R: number, a: number) {
    const on = R > .1 && a > .01; this.a.visible = this.b.visible = on; if (!on) return;
    this.a.position.copy(at); this.b.position.copy(at); this.a.scale.setScalar(R); this.b.scale.setScalar(R * .86); this.u.uA.value = a;
  }
}
export class GodRays {
  readonly mesh: THREE.Mesh; private u: Record<string, THREE.IUniform>;
  constructor(g: Game, bag: Bag) {
    this.u = { uT: g.fx.timeU, uA: { value: 0 } };
    const geo = bag.geo(new THREE.CylinderGeometry(.5, 1, 1, 48, 1, true));
    this.mesh = new THREE.Mesh(geo, bag.mat(sm({ vertexShader: COLUMN_VS, fragmentShader: RAY_FS, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })));
    this.mesh.renderOrder = 7; this.mesh.frustumCulled = false; this.mesh.visible = false; bag.add(this.mesh);
  }
  /** cone with its narrow end at `top`, flaring to radius `r` on the ground */
  set(at: THREE.Vector3, top: number, r: number, a: number) {
    this.mesh.visible = a > .01 && top > .5; if (!this.mesh.visible) return;
    this.mesh.position.set(at.x, top / 2, at.z); this.mesh.scale.set(r, top, r); this.u.uA.value = a;
  }
}

/* ================================================================================================ AURA SHELL */
/** Re-uses the fighter's own geometry in a fresnel shell: Senguko in liquid 24K gold, Garb in Busoshoku black with red lightning. */
export class Aura {
  private pairs: { src: THREE.Mesh; clone: THREE.Mesh }[] = []; readonly mat: THREE.ShaderMaterial;
  constructor(g: Game, readonly owner: Player, mode: 0 | 1, infl = .028) {
    this.mat = sm({ vertexShader: SHELL_VS, fragmentShader: SHELL_FS, transparent: true, depthWrite: false, ...PREMULT, uniforms: { uT: g.fx.timeU, uI: { value: 0 }, uMode: { value: mode }, uInfl: { value: infl } } });
    const found: THREE.Mesh[] = [];
    owner.root.traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
      const mt = m.material as THREE.Material; if (Array.isArray(mt) || mt.transparent || mt.side === THREE.BackSide || !m.geometry.attributes.normal) return;
      found.push(m);
    });
    for (const src of found) {
      const clone = new THREE.Mesh(src.geometry, this.mat);
      clone.position.copy(src.position); clone.quaternion.copy(src.quaternion); clone.scale.copy(src.scale); clone.renderOrder = 4; clone.frustumCulled = false; clone.visible = false;
      src.parent!.add(clone); this.pairs.push({ src, clone });
    }
  }
  private shown(o: THREE.Object3D | null) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
  update(i: number) {
    this.mat.uniforms.uI.value = i;
    for (const { src, clone } of this.pairs) clone.visible = i > .01 && this.shown(src);
  }
  dispose() { for (const { clone } of this.pairs) clone.parent?.remove(clone); this.pairs.length = 0; this.mat.dispose(); }
}

/* ================================================================================================ JUSTICE COAT */
function cloakTexture(style: 'gold' | 'red'): THREE.Texture | null {
  try {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = 256; c.height = 384;
    const x = c.getContext('2d'); if (!x) return null;
    x.fillStyle = '#f2eee2'; x.fillRect(0, 0, 256, 384);
    const g = x.createLinearGradient(0, 0, 0, 384); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(120,100,70,.28)'); x.fillStyle = g; x.fillRect(0, 0, 256, 384);
    x.fillStyle = style === 'gold' ? '#d9a62e' : '#9a1420'; x.fillRect(0, 350, 256, 22); x.fillRect(0, 0, 256, 10);
    x.fillStyle = '#12100e'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 124px "Noto Sans CJK JP","Yu Gothic","Hiragino Sans","Microsoft YaHei","SimHei",serif';
    x.fillText('正', 128, 100); x.fillText('義', 128, 232);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  } catch { return null; }
}
const NX = 7, NY = 10;
/** Áo Choàng Chính Nghĩa: verlet cloth pinned to the shoulders, wind-driven, colliding with torso and hips. */
export class JusticeCloak {
  private pos = new Float32Array(NX * NY * 3); private prev = new Float32Array(NX * NY * 3);
  private springs: [number, number, number][] = []; private geo: THREE.BufferGeometry; readonly mesh: THREE.Mesh; private mat: THREE.MeshLambertMaterial;
  private hidden: { o: THREE.Object3D; was: boolean }[] = []; private tmp = V(); private chest = V(); private hips = V(); private pin = V();
  constructor(bag: Bag, private owner: Player, style: 'gold' | 'red', private len: number, private hw: number, private seed: number) {
    const dx = hw * 2 / (NX - 1), dy = len / (NY - 1), id = (x: number, y: number) => y * NX + x;
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      if (x + 1 < NX) this.springs.push([id(x, y), id(x + 1, y), dx]);
      if (y + 1 < NY) this.springs.push([id(x, y), id(x, y + 1), dy]);
      if (x + 1 < NX && y + 1 < NY) { const dd = Math.hypot(dx, dy); this.springs.push([id(x, y), id(x + 1, y + 1), dd], [id(x + 1, y), id(x, y + 1), dd]); }
      if (y + 2 < NY) this.springs.push([id(x, y), id(x, y + 2), dy * 2]);
    }
    const uv: number[] = [], idx: number[] = [];
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) uv.push(x / (NX - 1), 1 - y / (NY - 1));
    for (let y = 0; y + 1 < NY; y++) for (let x = 0; x + 1 < NX; x++) { const a = id(x, y), b = id(x + 1, y), c = id(x, y + 1), d = id(x + 1, y + 1); idx.push(a, c, b, b, c, d); }
    this.geo = bag.geo(new THREE.BufferGeometry());
    const pa = new THREE.BufferAttribute(this.pos, 3); pa.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', pa); this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); this.geo.setIndex(idx);
    const map = cloakTexture(style); if (map) bag.tex(map);
    this.mat = bag.mat(new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : (style === 'gold' ? 0xf2eee2 : 0xe8e2d6), side: THREE.DoubleSide, emissive: 0x3a3426, emissiveMap: map }));
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; bag.add(this.mesh);
    const m = owner.m as unknown as { coat?: THREE.Object3D; coatBack?: THREE.Object3D };
    for (const o of [m.coat, m.coatBack]) if (o) { this.hidden.push({ o, was: o.visible }); o.visible = false; }
    this.attach(0, true); for (let i = 0; i < this.pos.length; i += 3) { const y = Math.floor(i / 3 / NX); this.pos[i] += 0; this.pos[i + 1] -= y * dy; this.pos[i + 2] -= .06 * y; }
    this.prev.set(this.pos);
    bag.onDispose(() => { for (const h of this.hidden) h.o.visible = h.was; });
  }
  private attach(write = 1, refresh = false) {
    const j = this.owner.rig.j.chest; if (refresh) this.owner.root.updateMatrixWorld(true);
    for (let x = 0; x < NX; x++) {
      this.pin.set((x / (NX - 1) * 2 - 1) * .36, .38, -.2); j.localToWorld(this.pin);
      const i = x * 3; if (!write) { this.pos[i] = this.pin.x; this.pos[i + 1] = this.pin.y; this.pos[i + 2] = this.pin.z; } else { this.pos[i] = this.pin.x; this.pos[i + 1] = this.pin.y; this.pos[i + 2] = this.pin.z; this.prev[i] = this.pin.x; this.prev[i + 1] = this.pin.y; this.prev[i + 2] = this.pin.z; }
    }
  }
  step(dt: number, t: number, gust: number) {
    dt = Math.min(dt, 1 / 30); if (dt <= 0) return;
    const o = this.owner, yaw = o.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), P = this.pos, Q = this.prev;
    o.root.updateMatrixWorld(true); const j = o.rig.j; j.chest.getWorldPosition(this.chest); j.hips.getWorldPosition(this.hips);
    const sc = this.tmp.setFromMatrixScale(j.chest.matrixWorld).x;
    const rc = .44 * sc, rh = .38 * sc, dt2 = dt * dt;
    for (let y = 1; y < NY; y++) for (let x = 0; x < NX; x++) {
      const i = (y * NX + x) * 3, ph = t * 2.3 + y * .55 + x * .3 + this.seed;
      const wind = gust * (7 + 3.2 * Math.sin(ph)) , side = Math.sin(t * 3.1 + y * .8 + this.seed) * 2.4 * gust;
      const ax = -fx * wind + fz * side, az = -fz * wind - fx * side, ay = -11 + gust * (3.4 + 2 * Math.sin(ph * 1.3)) * (y / NY);
      for (let k = 0; k < 3; k++) {
        const a = k === 0 ? ax : k === 1 ? ay : az, v = (P[i + k] - Q[i + k]) * .985; Q[i + k] = P[i + k]; P[i + k] += v + a * dt2;
      }
    }
    for (let it = 0; it < 3; it++) {
      for (const [a, b, rest] of this.springs) {
        const ia = a * 3, ib = b * 3, dx = P[ib] - P[ia], dy = P[ib + 1] - P[ia + 1], dz = P[ib + 2] - P[ia + 2];
        const d = Math.hypot(dx, dy, dz) || 1e-5, diff = (d - rest) / d * .5, wa = a < NX ? 0 : 1, wb = b < NX ? 0 : 1, ws = wa + wb || 1;
        const fa = diff * 2 * wa / ws, fb = diff * 2 * wb / ws;
        P[ia] += dx * fa; P[ia + 1] += dy * fa; P[ia + 2] += dz * fa; P[ib] -= dx * fb; P[ib + 1] -= dy * fb; P[ib + 2] -= dz * fb;
      }
      for (let y = 1; y < NY; y++) for (let x = 0; x < NX; x++) {
        const i = (y * NX + x) * 3;
        for (const [c, r] of [[this.chest, rc], [this.hips, rh]] as const) {
          const dx = P[i] - c.x, dy = P[i + 1] - c.y, dz = P[i + 2] - c.z, d = Math.hypot(dx, dy, dz);
          if (d < r && d > 1e-4) { const k = r / d; P[i] = c.x + dx * k; P[i + 1] = c.y + dy * k; P[i + 2] = c.z + dz * k; }
        }
        if (P[i + 1] < .06) P[i + 1] = .06;
      }
      this.attach();
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true; this.geo.computeVertexNormals();
  }
}
