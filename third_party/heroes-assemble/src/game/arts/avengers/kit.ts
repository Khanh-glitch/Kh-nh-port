import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../game';
import { BEAM_FS, BEAM_VS, COL_FS, COL_VS, DISC_FS, DISC_VS, DOME_FS, DOME_VS, FEATHER_FS, FEATHER_VS, FLOOR_FS, FLOOR_VS, GEO_FS, GEO_VS, STAR_FS, STAR_VS } from './shaders';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const col = (c: number) => new THREE.Color(c);
const Y = V(0, 1, 0), Z = V(0, 0, 1);
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const sm = (u: number) => u * u * (3 - 2 * u);
export const FLOOR_R = 36;

/** Owns every GPU object of one combo scene; one dispose() returns the renderer to its pre-scene state. */
export class Rig {
  readonly group = new THREE.Group();
  readonly T: THREE.IUniform;
  private done = false;
  private arena: THREE.Object3D | null = null; private arenaWas = true;
  constructor(readonly g: Game) { this.T = g.fx.timeU; g.scene.add(this.group); }
  add<M extends THREE.Object3D>(o: M): M { this.group.add(o); return o; }
  shader(p: THREE.ShaderMaterialParameters) { return new THREE.ShaderMaterial({ fog: false, transparent: true, depthWrite: false, ...p }); }
  /** Hide the real arena meshes while a blueprint replaces it; restored by dispose(). */
  hideArena(on: boolean) {
    const a = this.g.combatArena?.group; if (!a) return;
    if (on && !this.arena) { this.arena = a; this.arenaWas = a.visible; a.visible = false; }
    else if (!on && this.arena) { a.visible = this.arenaWas; this.arena = null; }
  }
  dispose() {
    if (this.done) return; this.done = true;
    this.hideArena(false);
    this.g.scene.remove(this.group);
    this.group.traverse(o => {
      const m = o as THREE.Mesh; m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach(x => x.dispose()); else mat?.dispose();
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    });
  }
}

/* ============================================================================= STAGE: floor + sky */
export class Stage {
  readonly floor: THREE.Mesh; readonly dome: THREE.Mesh;
  readonly fu: Record<string, THREE.IUniform>; readonly du: Record<string, THREE.IUniform>;
  constructor(rig: Rig, origin: THREE.Vector3, floorMode: 0 | 1 | 2, domeMode: 0 | 1 | 2) {
    this.fu = { uT: rig.T, uMode: { value: floorMode }, uK: { value: 0 }, uPulse: { value: 0 }, uR: { value: FLOOR_R }, uBreak: { value: 0 }, uSpin: { value: 0 }, uFlash: { value: 0 }, uAlpha: { value: 1 } };
    const fg = new THREE.CircleGeometry(FLOOR_R + 6, 96); fg.rotateX(-Math.PI / 2);
    this.floor = rig.add(new THREE.Mesh(fg, rig.shader({ vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS, uniforms: this.fu, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    this.floor.position.set(origin.x, 0.03, origin.z); this.floor.renderOrder = -5; this.floor.frustumCulled = false;
    this.du = { uT: rig.T, uMode: { value: domeMode }, uK: { value: 0 }, uFlash: { value: 0 }, uWhite: { value: 0 }, uPull: { value: 0 } };
    this.dome = rig.add(new THREE.Mesh(new THREE.SphereGeometry(150, 40, 20), rig.shader({ vertexShader: DOME_VS, fragmentShader: DOME_FS, uniforms: this.du, side: THREE.BackSide, blending: THREE.NormalBlending })));
    this.dome.position.set(origin.x, 0, origin.z); this.dome.renderOrder = -6; this.dome.frustumCulled = false;
  }
  set(o: { reveal?: number; sky?: number; pulse?: number; spin?: number; brk?: number; flash?: number; white?: number; pull?: number; alpha?: number }) {
    if (o.reveal !== undefined) this.fu.uK.value = o.reveal;
    if (o.pulse !== undefined) this.fu.uPulse.value = o.pulse;
    if (o.spin !== undefined) this.fu.uSpin.value = o.spin;
    if (o.brk !== undefined) this.fu.uBreak.value = o.brk;
    if (o.flash !== undefined) { this.fu.uFlash.value = o.flash; this.du.uFlash.value = o.flash; }
    if (o.alpha !== undefined) this.fu.uAlpha.value = o.alpha;
    if (o.sky !== undefined) { this.du.uK.value = o.sky; this.dome.visible = o.sky > 0.002; }
    if (o.white !== undefined) this.du.uWhite.value = o.white;
    if (o.pull !== undefined) this.du.uPull.value = o.pull;
    this.floor.visible = (this.fu.uK.value as number) > 0.002 && (this.fu.uAlpha.value as number) > 0.002;
  }
}

/* ===================================================================== BEAM BANK (instanced, 3 layers) */
const beamGeo = () => { const g = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.5); return g; };
export class BeamBank {
  private layers: { mesh: THREE.InstancedMesh; mul: number }[] = [];
  private n = 0; private d = new THREE.Object3D(); private c = new THREE.Color(); private dir = new THREE.Vector3();
  constructor(rig: Rig, readonly max: number, gain = 1.5) {
    const geo = beamGeo();
    for (const [mul, alpha, pow, white] of [[2.8, 0.16, 1.2, 0], [1, 0.8, 1.8, 0.35], [0.36, 1, 1.4, 1]] as const) {
      const mat = rig.shader({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uT: rig.T, uAlpha: { value: alpha }, uWhite: { value: white }, uPow: { value: pow }, uFlow: { value: mul < 0.5 ? 0.15 : 0.45 }, uGain: { value: gain } } });
      const mesh = new THREE.InstancedMesh(geo, mat, max); mesh.setColorAt(0, this.c.set(0xffffff)); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.count = 0; mesh.visible = false;
      rig.add(mesh); this.layers.push({ mesh, mul });
    }
  }
  begin() { this.n = 0; }
  push(from: THREE.Vector3, to: THREE.Vector3, radius: number, color: number | THREE.Color) {
    if (this.n >= this.max) return; const i = this.n++;
    this.dir.copy(to).sub(from); const len = this.dir.length(); this.c.set(color as number);
    this.d.position.copy(from); if (len > 1e-4) this.d.lookAt(to); this.d.scale.set(radius, radius, Math.max(1e-4, len));
    for (const { mesh, mul } of this.layers) {
      this.d.scale.x = this.d.scale.y = radius * mul; this.d.updateMatrix();
      mesh.setMatrixAt(i, this.d.matrix); mesh.setColorAt(i, this.c);
    }
  }
  end() {
    for (const { mesh } of this.layers) {
      mesh.count = this.n; mesh.visible = this.n > 0;
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}

/* =============================================================================================== FLEET */
/** Veronica-style nano gunships: one hull + one glow InstancedMesh for the whole ring. */
export class Fleet {
  private hull: THREE.InstancedMesh; private glow: THREE.InstancedMesh;
  private d = new THREE.Object3D(); private fwd: THREE.Vector3[] = []; private at: THREE.Vector3[] = []; private sc: number[] = [];
  private c = new THREE.Color();
  constructor(rig: Rig, readonly n: number) {
    const box = (w: number, h: number, dd: number, x = 0, y = 0, z = 0) => { const b = new THREE.BoxGeometry(w, h, dd); b.translate(x, y, z); return b; };
    const hullG = mergeGeometries([box(1.4, .5, 2.4), box(3.4, .12, 1.1, 0, 0, -.45), box(.5, .5, 1.6, 1.25, .1, .1), box(.5, .5, 1.6, -1.25, .1, .1), box(.26, .26, 2.2, 0, 0, 1.9), box(.12, .8, .8, 0, .5, -1), box(.9, .34, .9, 0, .35, .2)])!;
    const glowG = mergeGeometries([box(1.5, .08, .5, 0, .27, .1), box(.34, .34, .3, 0, 0, 3.05), box(.8, .3, .2, 0, 0, -1.25), box(3.5, .05, .12, 0, .07, -.9)])!;
    this.hull = new THREE.InstancedMesh(hullG, new THREE.MeshStandardMaterial({ color: 0x24324a, metalness: .7, roughness: .38, emissive: 0x0a1830, flatShading: true }), n);
    this.glow = new THREE.InstancedMesh(glowG, new THREE.MeshBasicMaterial({ color: col(0xffffff).multiplyScalar(2.6), toneMapped: false }), n);
    this.glow.setColorAt(0, this.c.set(0x44d4ff));
    for (const m of [this.hull, this.glow]) { m.frustumCulled = false; m.count = 0; rig.add(m); }
    for (let i = 0; i < n; i++) { this.fwd.push(V(0, 0, 1)); this.at.push(V()); this.sc.push(0); this.glow.setColorAt(i, this.c.set(i % 3 === 2 ? 0xffc050 : 0x44d4ff)); }
    if (this.glow.instanceColor) this.glow.instanceColor.needsUpdate = true;
  }
  place(i: number, pos: THREE.Vector3, target: THREE.Vector3, scale: number) {
    this.at[i].copy(pos); this.sc[i] = scale; this.fwd[i].copy(target).sub(pos).normalize();
    this.d.position.copy(pos); this.d.lookAt(target); this.d.scale.setScalar(Math.max(1e-4, scale)); this.d.updateMatrix();
    this.hull.setMatrixAt(i, this.d.matrix); this.glow.setMatrixAt(i, this.d.matrix);
  }
  commit(count: number) {
    for (const m of [this.hull, this.glow]) { m.count = count; m.visible = count > 0; m.instanceMatrix.needsUpdate = true; }
  }
  muzzle(i: number, out = new THREE.Vector3()) { return out.copy(this.at[i]).addScaledVector(this.fwd[i], 3.05 * this.sc[i]); }
}

/* ============================================================================ GEODESIC SOUND DOME */
export class GeoDome {
  readonly mesh: THREE.Mesh; readonly u: Record<string, THREE.IUniform>;
  constructor(rig: Rig, c1: number, c2: number, detail = 2) {
    const base = new THREE.IcosahedronGeometry(1, detail), geo = base.index ? base.toNonIndexed() : base; const n = geo.attributes.position.count;
    const bary = new Float32Array(n * 3), face = new Float32Array(n);
    for (let i = 0; i < n; i++) { bary[i * 3 + (i % 3)] = 1; face[i] = Math.floor(i / 3); }
    geo.setAttribute('aBary', new THREE.BufferAttribute(bary, 3)); geo.setAttribute('aFace', new THREE.BufferAttribute(face, 1));
    this.u = { uT: rig.T, uAlpha: { value: 1 }, uWave: { value: 0 }, uHeat: { value: 1 }, uC1: { value: col(c1) }, uC2: { value: col(c2) } };
    this.mesh = rig.add(new THREE.Mesh(geo, rig.shader({ vertexShader: GEO_VS, fragmentShader: GEO_FS, uniforms: this.u, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })));
    this.mesh.renderOrder = 7; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  set(center: THREE.Vector3, radius: number, alpha: number, wave: number, heat = 1) {
    this.mesh.visible = radius > 0.05 && alpha > 0.01; this.mesh.position.copy(center); this.mesh.scale.setScalar(Math.max(0.01, radius));
    this.u.uAlpha.value = alpha; this.u.uWave.value = wave; this.u.uHeat.value = heat;
  }
}

/* ===================================================================================== COLUMN */
export class Column {
  readonly mesh: THREE.Mesh; readonly u: Record<string, THREE.IUniform>;
  private q = new THREE.Quaternion(); private d = new THREE.Vector3();
  /** mode 0 Bifrost spectrum, 1 thunder crystal (c1/c2), 2 plasma gradient (c1→c2) */
  constructor(rig: Rig, mode: 0 | 1 | 2, c1 = 0xffffff, c2 = 0x80c0ff) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true); g.translate(0, 0.5, 0);
    this.u = { uT: rig.T, uAlpha: { value: 1 }, uMode: { value: mode }, uGrow: { value: 1 }, uC1: { value: col(c1) }, uC2: { value: col(c2) } };
    this.mesh = rig.add(new THREE.Mesh(g, rig.shader({ vertexShader: COL_VS, fragmentShader: COL_FS, uniforms: this.u, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })));
    this.mesh.renderOrder = 8; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  /** base at `from`, tip at `to`; grow 0..1 reveals from base to tip */
  span(from: THREE.Vector3, to: THREE.Vector3, radius: number, grow = 1, alpha = 1) {
    this.d.copy(to).sub(from); const len = this.d.length();
    this.mesh.visible = grow > 0.002 && alpha > 0.01 && len > 1e-3; if (!this.mesh.visible) return;
    this.q.setFromUnitVectors(Y, this.d.normalize()); this.mesh.quaternion.copy(this.q);
    this.mesh.position.copy(from); this.mesh.scale.set(radius, len, radius);
    this.u.uGrow.value = grow; this.u.uAlpha.value = alpha;
  }
}

/* =============================================================================== DISC (shield / gate / panel) */
export class Disc {
  readonly mesh: THREE.Mesh; readonly u: Record<string, THREE.IUniform>; private q = new THREE.Quaternion();
  /** mode 0 Vibranium shield, 1 accelerator gate, 2 hex panel */
  constructor(rig: Rig, mode: 0 | 1 | 2, c1: number, c2: number) {
    this.u = { uT: rig.T, uMode: { value: mode }, uAlpha: { value: 1 }, uHit: { value: 0 }, uSpin: { value: 0 }, uOpen: { value: 1 }, uC1: { value: col(c1) }, uC2: { value: col(c2) } };
    this.mesh = rig.add(new THREE.Mesh(new THREE.CircleGeometry(1, 56), rig.shader({ vertexShader: DISC_VS, fragmentShader: DISC_FS, uniforms: this.u, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })));
    this.mesh.renderOrder = 9; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  set(center: THREE.Vector3, normal: THREE.Vector3, radius: number, open = 1, alpha = 1) {
    this.mesh.visible = radius > 0.02 && open > 0.01 && alpha > 0.01; if (!this.mesh.visible) return;
    this.q.setFromUnitVectors(Z, normal.clone().normalize()); this.mesh.quaternion.copy(this.q);
    this.mesh.position.copy(center); this.mesh.scale.setScalar(radius); this.u.uOpen.value = open; this.u.uAlpha.value = alpha;
  }
}

/* ===================================================================================== STAR / HOLE */
export class Star {
  readonly mesh: THREE.Mesh; readonly u: Record<string, THREE.IUniform>;
  constructor(rig: Rig, c1: number, c2: number, mode: 0 | 1 = 0) {
    this.u = { uT: rig.T, uMode: { value: mode }, uAlpha: { value: 1 }, uWhite: { value: 0 }, uC1: { value: col(c1) }, uC2: { value: col(c2) } };
    this.mesh = rig.add(new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), rig.shader({ vertexShader: STAR_VS, fragmentShader: STAR_FS, uniforms: this.u, blending: mode ? THREE.NormalBlending : THREE.AdditiveBlending })));
    this.mesh.renderOrder = 10; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  set(center: THREE.Vector3, radius: number, alpha = 1, white = 0, mode?: 0 | 1) {
    this.mesh.visible = radius > 0.02 && alpha > 0.01; this.mesh.position.copy(center); this.mesh.scale.setScalar(Math.max(0.01, radius));
    this.u.uAlpha.value = alpha; this.u.uWhite.value = white;
    if (mode !== undefined && this.u.uMode.value !== mode) {
      this.u.uMode.value = mode; const m = this.mesh.material as THREE.ShaderMaterial; m.blending = mode ? THREE.NormalBlending : THREE.AdditiveBlending; m.needsUpdate = true;
    }
  }
}

/* ======================================================================== NANO WINGS + PHÁP LUÂN */
const featherGeo = () => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); return g; };
export class Wings {
  private mesh: THREE.InstancedMesh; readonly u: Record<string, THREE.IUniform>;
  private d = new THREE.Object3D(); private basis = new THREE.Matrix4(); private root = new THREE.Matrix4(); private c = new THREE.Color();
  readonly wheel = new THREE.Group(); private rings: THREE.Mesh[] = []; private hub: Disc;
  private spin = 0; readonly tiers: number; readonly per: number;
  constructor(rig: Rig, c1: number, c2: number, tiers = 4, per = 8) {
    this.tiers = tiers; this.per = per; const n = tiers * per * 2;
    this.u = { uT: rig.T, uAlpha: { value: 1 }, uHeat: { value: 0 }, uC1: { value: col(c1) }, uC2: { value: col(c2) } };
    this.mesh = new THREE.InstancedMesh(featherGeo(), rig.shader({ vertexShader: FEATHER_VS, fragmentShader: FEATHER_FS, uniforms: this.u, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), n);
    this.mesh.setColorAt(0, this.c.set(0xffffff)); for (let i = 0; i < n; i++) this.mesh.setColorAt(i, this.c.setRGB(Math.random(), 0.5, 0.5));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; rig.add(this.mesh);
    // mechanical dharma wheel: toothed rim + counter-rotating rings + spokes + aperture
    const gold = new THREE.MeshBasicMaterial({ color: col(0xffc860).multiplyScalar(2.2), toneMapped: false });
    const cyan = new THREE.MeshBasicMaterial({ color: col(0x50e0ff).multiplyScalar(2.4), toneMapped: false });
    const steel = new THREE.MeshStandardMaterial({ color: 0x2a3a50, metalness: .75, roughness: .4, flatShading: true, emissive: 0x081428 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.2, .14, 6, 48), gold); this.wheel.add(rim); this.rings.push(rim);
    const teeth: THREE.BufferGeometry[] = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, t = new THREE.BoxGeometry(.34, .6, .3); t.rotateZ(a); t.translate(Math.cos(a) * 3.55, Math.sin(a) * 3.55, 0); teeth.push(t); }
    const tm = new THREE.Mesh(mergeGeometries(teeth)!, steel); this.wheel.add(tm); this.rings.push(tm);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(2.2, .1, 6, 40), cyan); this.wheel.add(inner); this.rings.push(inner);
    const spokes: THREE.BufferGeometry[] = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, s = new THREE.BoxGeometry(2.0, .12, .12); s.translate(1.6, 0, 0); s.rotateZ(a); spokes.push(s); }
    const sp = new THREE.Mesh(mergeGeometries(spokes)!, cyan); sp.position.z = .05; this.wheel.add(sp); this.rings.push(sp);
    const seal: THREE.BufferGeometry[] = []; for (let i = 0; i < 3; i++) { const t = new THREE.TorusGeometry(2.8 - i * .25, .05, 4, 3); t.rotateZ(i * Math.PI / 3); seal.push(t); }
    this.hub = new Disc(rig, 1, c1, c2); this.hub.mesh.visible = false; rig.group.remove(this.hub.mesh); this.wheel.add(this.hub.mesh); this.hub.mesh.scale.setScalar(1.3); this.hub.mesh.position.z = .02;
    seal.forEach(s => s.dispose());
    this.wheel.visible = false; rig.add(this.wheel);
  }
  /** origin = fighter's back anchor, yaw = fighter facing. open 0..1 fans the feathers. */
  update(origin: THREE.Vector3, yaw: number, open: number, heat: number, scale: number, dt: number, rpm: number, alpha = 1) {
    this.u.uHeat.value = heat; this.u.uAlpha.value = alpha;
    this.root.makeRotationY(yaw).setPosition(origin);
    let i = 0;
    for (const s of [-1, 1]) for (let k = 0; k < this.tiers; k++) for (let j = 0; j < this.per; j++, i++) {
      const u = j / (this.per - 1), L = (2.6 + k * 1.7) * scale, phi = (-0.25 + (u * (2.7 - k * 0.22))) * Math.min(1, open * (1.15 - k * 0.06));
      const yAx = V(s * Math.sin(phi), Math.cos(phi), -0.28 - k * 0.04).normalize();
      const zAx = Z.clone().addScaledVector(yAx, -Z.dot(yAx)).normalize(), xAx = new THREE.Vector3().crossVectors(yAx, zAx);
      this.basis.makeBasis(xAx, yAx, zAx);
      this.d.position.set(s * 0.45 * scale, 1.55 * scale - k * 0.04, -0.4 - k * 0.14); this.d.quaternion.setFromRotationMatrix(this.basis);
      const w = L * (0.26 + 0.03 * k) * Math.min(1, open * 1.4); this.d.scale.set(w, L * Math.min(1, 0.15 + open), 1); this.d.updateMatrix();
      this.mesh.setMatrixAt(i, this.d.matrix.premultiply(this.root));
    }
    this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.visible = open > 0.01 && alpha > 0.01;
    // wheel hangs behind the shoulders, spins with rpm (rad/s) and faces back
    this.wheel.visible = open > 0.05 && alpha > 0.01; this.spin += rpm * dt;
    const back = V(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(-1.6 * scale);
    this.wheel.position.copy(origin).add(back).setY(origin.y + 1.9 * scale); this.wheel.rotation.set(0, yaw, 0);
    this.wheel.scale.setScalar(scale * (0.4 + 0.6 * Math.min(1, open * 1.3)));
    this.rings[0].rotation.z = this.spin * 0.6; this.rings[1].rotation.z = -this.spin; this.rings[2].rotation.z = this.spin * 1.7; this.rings[3].rotation.z = this.spin * 2.4;
    this.hub.u.uSpin.value = this.spin; this.hub.u.uOpen.value = Math.min(1, open * 1.5); this.hub.u.uAlpha.value = alpha; this.hub.mesh.visible = this.wheel.visible;
    this.hub.mesh.rotation.y = Math.PI;
  }
  /** aperture position in world space (muzzle of the wheel cannon) */
  aperture(out = new THREE.Vector3()) { this.wheel.updateMatrixWorld(); return this.hub.mesh.getWorldPosition(out); }
}

/* ================================================================================== INSTANCED PROPS */
export class Props {
  readonly mesh: THREE.InstancedMesh; private d = new THREE.Object3D(); private c = new THREE.Color();
  constructor(rig: Rig, geo: THREE.BufferGeometry, mat: THREE.Material, readonly n: number, color?: (i: number) => number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.setColorAt(0, this.c.set(0xffffff));
    if (color) for (let i = 0; i < n; i++) this.mesh.setColorAt(i, this.c.set(color(i)));
    rig.add(this.mesh);
  }
  set(i: number, pos: THREE.Vector3, scale: THREE.Vector3 | number, face?: THREE.Vector3, up?: THREE.Vector3) {
    this.d.position.copy(pos); if (face) this.d.lookAt(face); else this.d.rotation.set(0, 0, 0);
    if (up) this.d.quaternion.setFromUnitVectors(Y, up);
    if (typeof scale === 'number') this.d.scale.setScalar(Math.max(1e-4, scale)); else this.d.scale.copy(scale);
    this.d.updateMatrix(); this.mesh.setMatrixAt(i, this.d.matrix);
  }
  commit(count: number) { this.mesh.count = count; this.mesh.visible = count > 0; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
}

export const glowMat = (c: number, k = 2.4) => new THREE.MeshBasicMaterial({ color: col(c).multiplyScalar(k), toneMapped: false });
export const steelMat = (c = 0x2a3a50, emissive = 0x081428) => new THREE.MeshStandardMaterial({ color: c, metalness: .75, roughness: .4, flatShading: true, emissive });

/** Mjölnir / Stormbreaker / generic shield-disc props used by every combo */
export function mjolnir(rig: Rig, s = 1) {
  const g = new THREE.Group(), steel = steelMat(0x707c8c, 0x101828), glow = glowMat(0x80d0ff, 2.8);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.3, .8, .8), steel); const band = new THREE.Mesh(new THREE.BoxGeometry(1.36, .14, .86), glow);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 1.6, 6), steelMat(0x4a3a2c, 0x100800)); handle.position.y = -1.15;
  const knob = new THREE.Mesh(new THREE.BoxGeometry(.24, .2, .24), glow); knob.position.y = -2;
  g.add(head, band, handle, knob); g.scale.setScalar(s); g.visible = false; rig.add(g); return g;
}
export function stormbreaker(rig: Rig, s = 1) {
  const g = new THREE.Group(), steel = steelMat(0x5a6678, 0x0c1424), glow = glowMat(0xa0e8ff, 3);
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 3.4, 6), steelMat(0x4a3a2c, 0x100800)); g.add(haft);
  for (const sx of [-1, 1]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.7, .22), steel); blade.position.set(sx * .9, 1.35, 0); g.add(blade);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.7, .26), glow); edge.position.set(sx * 1.62, 1.35, 0); g.add(edge);
    const rune = new THREE.Mesh(new THREE.BoxGeometry(.7, .1, .26), glow); rune.position.set(sx * .85, 1.35, 0); g.add(rune);
  }
  const pommel = new THREE.Mesh(new THREE.BoxGeometry(.26, .26, .26), glow); pommel.position.y = -1.8; g.add(pommel);
  g.scale.setScalar(s); g.visible = false; rig.add(g); return g;
}
/** thrown / carried Vibranium shield: a thick disc with the Vibranium kinetic shader on its face */
export function shieldProp(rig: Rig, c1 = 0x9a50ff, c2 = 0xe8c8ff, r = 1.2) {
  const g = new THREE.Group(), rimM = glowMat(0xc890ff, 2.2);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .14, 28), steelMat(0x3a2a5a, 0x180830)); body.rotation.x = Math.PI / 2; g.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, .06, 6, 36), rimM); g.add(rim);
  const face = new Disc(rig, 0, c1, c2); rig.group.remove(face.mesh); face.mesh.position.z = .09; face.mesh.scale.setScalar(r * .96); face.mesh.visible = true; face.u.uHit.value = .3; g.add(face.mesh);
  const back = face.mesh.clone(); back.position.z = -.09; back.rotation.y = Math.PI; g.add(back);
  g.visible = false; rig.add(g); return { group: g, face, hit: (k: number) => { face.u.uHit.value = k; } };
}
