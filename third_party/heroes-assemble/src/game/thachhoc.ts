import * as THREE from 'three';
import { Player, angDiff, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildThachHoc, type ThachHocModel } from './thachhocModel';
import { THST, TH_CHAINS, TH_COST, TH_BLUEPRINT, TH_HUD_SKILLS, TH_CHARGE, TH_PLATE, TH_DODGE, TH_DODGE_BACK, MAT_NAME, MAT_COL, thachhocLocomotion, A_BUILD, A_BUILD2, A_RAISE, A_WIDE, L_CRAFT, L_SPRING, type MatKey } from './thachhocMoves';
import type { HitDef, MoveDef, React } from './moves';
import { THEMES, P_EMBER, rnd, hdr, type FxTheme } from './fx';
import { SciFx } from './vfx/sciFx';
import { merge, torso } from './poses';
import type { Pose } from './rig';
import { burn, CinematicHold } from './fighterUtil';
import { ULTIMATES } from './ultimateNames';
import { characterAudio } from './audio';
const audio = characterAudio('thachhoc');
import type { LabDevice } from './duelVisual';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Vector3(), _c2 = new THREE.Vector3();
const TEAL = 0x3fe0c0, AMB = 0xffb35a, WH = 0xf4fffb, ACID = 0x7dffa0, VIO = 0xb06cff;
const POSE_PINNED: Pose = merge(torso(0, -0.25), { thighL: [-0.3, 0, 0.25], thighR: [-0.2, 0, -0.25], kneeL: [0.5, 0, 0], kneeR: [0.4, 0, 0], armR: [-0.4, 0.3, -0.9], armL: [-0.4, -0.3, 0.9], elbowR: [-0.7, 0, 0], elbowL: [-0.7, 0, 0], head: [0.3, 0, 0.1] });
const MAXMAT = 6;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const bm = (c: number, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
const EQUATIONS = ['E = mc²', 'F = ma', 'V = IR', 'PV = nRT', 'ΔS ≥ 0', '∇·B = 0', 'λ = h/p', 'Q = mcΔT', 'f = R/2', 'ε = −dΦ/dt'];

type DKind = LabDevice;
interface Device { kind: DKind; pos: THREE.Vector3; t: number; life: number; mesh: THREE.Object3D; tick: number; yaw: number; armed: boolean; hp: number; r: number; ion: boolean; used: boolean; orb?: THREE.Mesh; rise: number; cd: number }
interface Pickup { pos: THREE.Vector3; kind: MatKey; t: number; mesh: THREE.Mesh; phase: number }
interface Flask { pos: THREE.Vector3; vel: THREE.Vector3; acid: boolean; mesh: THREE.Mesh; t: number }

export function labDeviceMesh(kind: LabDevice, radius: number) {
  const grp = new THREE.Group();
  const stone = new THREE.MeshToonMaterial({ color: 0x9a9486 }), stoneD = new THREE.MeshToonMaterial({ color: 0x6f6a60 }), cu = new THREE.MeshToonMaterial({ color: 0xc77b3b, emissive: 0x301000 }), steel = new THREE.MeshToonMaterial({ color: 0x8d97a3 });
  const part = (m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(BOX, m); b.scale.set(sx, sy, sz); b.position.set(x, y, z); b.castShadow = true; grp.add(b); return b; };
  let orb: THREE.Mesh | undefined;
  if (kind === 'coil') {
    part(stoneD, 1.1, 0.3, 1.1, 0, 0.15, 0); part(stone, 0.7, 0.35, 0.7, 0, 0.45, 0);
    for (let i = 0; i < 6; i++) part(cu, 0.62 - i * 0.03, 0.1, 0.62 - i * 0.03, 0, 0.75 + i * 0.16, 0);
    part(steel, 0.1, 1.2, 0.1, 0, 1.0, 0);
    orb = part(bm(TEAL, 3) as unknown as THREE.Material, 0.4, 0.4, 0.4, 0, 2.0, 0); orb.castShadow = false;
  } else if (kind === 'trap') { part(stoneD, 1.5, 0.08, 1.5, 0, 0.04, 0); part(cu, 1.2, 0.05, 1.2, 0, 0.1, 0); for (let i = 0; i < 4; i++) part(steel, 0.05, 0.22, 0.05, (i % 2 ? 0.5 : -0.5), 0.2, (i < 2 ? 0.5 : -0.5)); }
  else if (kind === 'wall') { part(stone, 3.4, 2.4, 0.7, 0, 1.2, 0); part(stoneD, 3.5, 0.25, 0.8, 0, 0.12, 0); part(new THREE.MeshToonMaterial({ color: 0xe8e0cc }), 3.0, 0.1, 0.72, 0, 2.2, 0); for (let i = 0; i < 4; i++) part(stoneD, 0.2, rnd(0.5, 1.2), 0.72, rnd(-1.4, 1.4), rnd(0.5, 1.8), 0.0); part(cu, 0.15, 2.2, 0.75, -1.6, 1.2, 0); part(cu, 0.15, 2.2, 0.75, 1.6, 1.2, 0); }
  else if (kind === 'pad') { part(stoneD, 1.9, 0.18, 1.9, 0, 0.09, 0); part(steel, 1.4, 0.1, 1.4, 0, 0.22, 0); part(cu, 0.9, 0.12, 0.9, 0, 0.3, 0); part(steel, 0.18, 0.5, 0.18, 0.8, 0.4, 0.8); part(steel, 0.18, 0.5, 0.18, -0.8, 0.4, -0.8); }
  else if (kind === 'smoke') { part(steel, 0.25, 0.3, 0.25, 0, 0.15, 0); part(cu, 0.27, 0.06, 0.27, 0, 0.32, 0); }
  else { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.04, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(ACID).multiplyScalar(1.6), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); m.scale.set(radius, 1, radius); m.position.y = 0.04; grp.add(m); }
  return { grp, orb };
}

/**
 * Zenku — Thạch Học. A fighter who wins with preparation.
 *  • Materials (Quặng / Dây Đồng / Hóa Chất) trickle in as pickups that are pulled to him, and drop from hammer blows — every device spends them.
 *  • Gadget moves show the work: parts fly into his hands, a blueprint hologram spins, a scan sweeps the foe with a read-out of the formula in use.
 *  • Deployed devices (Tesla coil, smoke, trap, stone slab, steam pad, acid slick) are linked by live wires and *react with each other*:
 *      ion smoke × coil → longer, stronger arcs   • slick × spark/beam → explosion   • pad × cannon → juggle   • slab × cannon → shrapnel   • trap × beam → ×1.8
 *  • Giữ J — Kích Hoạt Chuỗi fires every device in sequence.  Ōgi: analyse → build a four-pillar coil array + lens → chain → solar beam.
 */
export class ThachHoc extends Player {
  tm: ThachHocModel;
  sci: SciFx;
  mat: Record<MatKey, number> = { ore: 2, wire: 2, chem: 2 };
  devices: Device[] = [];
  private pickups: Pickup[] = []; private flasks: Flask[] = []; private pickT = 1.6; private regenT = 0;
  private sched: { t: number; fn: () => void }[] = [];
  private launched = new Map<Target, number>();
  private lastScan = -9; private lastChain = -9; private beamT = 0;
  private ultHold = new CinematicHold();
  private rigU: { towers: ReturnType<SciFx['tower']>[]; lens: THREE.Mesh; frame: THREE.Mesh; beam: THREE.Mesh; built: number } | null = null;
  private vialMats: THREE.MeshToonMaterial[]; private gaugeMat: THREE.MeshToonMaterial; private gogMats: THREE.MeshToonMaterial[];
  private heat = 0;

  constructor(g: Game) {
    super(g);
    this.tm = this.m as ThachHocModel;
    this.char = 'thachhoc';
    this.maxHp = 245; this.hp = 245;
    this.walkSpeed = 7.4; this.runSpeed = 10.8;
    this.radius = 0.52; this.height = 1.95;
    this.auraCols = [TEAL, AMB];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'th_kich', skl: 'th_tia' };
    this.chargeTimes = { atk: 0.55, skl: 0.6 };
    this.hudSkills = TH_HUD_SKILLS;
    this.bladed = false;
    this.introQuote = 'Giả thuyết: mày thua trong ba phút. Bắt đầu thí nghiệm.';
    this.winQuotes = ['Kết quả thí nghiệm: như dự đoán.', 'Khoa học luôn thắng — chỉ cần đủ vật liệu.', 'Ghi lại nhé: hồ quang cộng khói ion hóa, hiệu quả hơn hẳn.'];
    this.sci = new SciFx(g);
    this.vialMats = this.tm.vials.map((v) => v.material as THREE.MeshToonMaterial);
    this.gaugeMat = this.tm.gauge.material as THREE.MeshToonMaterial;
    this.gogMats = this.tm.goggles.map((v) => v.material as THREE.MeshToonMaterial);
    this.setProp('none');
  }

  protected build(): HeroModel { return buildThachHoc(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return THST[s] ?? THST[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return thachhocLocomotion(phase, speed01); }
  protected chargePose(): Pose { return TH_CHARGE; }
  protected override updateTrails() { /* inventions leave arcs, not ribbons */ }
  override updateSpirit() { /* no spirit blade */ }
  override applyStyle(s: number, force = false) { if (s === this.style && !force) return; this.style = s; }
  override get theme(): FxTheme { return THEMES.thachhoc; }
  override setVisible(v: boolean) { this.root.visible = v; this.m.spirit.visible = false; if (!v) this.clearField(); }
  get ultimateReactor() { return this.rigU; }

  override get duelAttachments() {
    const { hammer, propR, propL } = this.tm;
    return { toggles: [hammer, ...propR.children, ...propL.children] };
  }
  get totalMat() { return this.mat.ore + this.mat.wire + this.mat.chem; }
  override get resource(): Resource { return { v: this.totalMat, max: MAXMAT * 3, label: 'VẬT LIỆU', color: '#3fe0c0', hot: this.totalMat >= 12 }; }
  override get statusText(): string | null {
    const d = this.devices.filter((x) => x.kind !== 'slick').length + this.devices.filter((x) => x.kind === 'slick').length;
    const names: Record<DKind, string> = { coil: 'Tesla', smoke: 'Khói', trap: 'Bẫy', wall: 'Vách', pad: 'Bệ Hơi', slick: 'Axit' };
    return `Quặng ${this.mat.ore} · Dây ${this.mat.wire} · Hóa ${this.mat.chem}${d ? ` — Thiết bị: ${this.devices.slice(-5).map((x) => names[x.kind]).join(' → ')}` : ' — hạ đòn để lấy vật liệu, đặt thiết bị rồi nối chuỗi'}`;
  }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.ultHold.clear(); this.ultTargets = [];
    this.mat = { ore: 2, wire: 2, chem: 2 }; this.clearField(); this.clearUltRig(); this.setProp('none');
    this.pickT = 1.6; this.regenT = this.beamT = this.heat = 0; this.lastScan = this.lastChain = -9;
  }
  private clearField() {
    for (const d of this.devices) this.g.fx.removeObj(d.mesh);
    for (const p of this.pickups) this.g.fx.removeObj(p.mesh);
    for (const f of this.flasks) this.g.fx.removeObj(f.mesh);
    this.devices.length = 0; this.pickups.length = 0; this.flasks.length = 0; this.sched.length = 0; this.launched.clear(); this.sci.clearLinks();
  }
  private later(sec: number, fn: () => void) { this.sched.push({ t: sec, fn }); }
  private setProp(name: string, hand: 'R' | 'L' | 'both' = 'R', hammerVisible = true) {
    const tm = this.tm;
    for (const c of tm.propR.children) c.visible = name !== 'none' && c.name === name && hand !== 'L';
    for (const c of tm.propL.children) c.visible = name !== 'none' && c.name === name && hand !== 'R';
    tm.hammer.visible = hammerVisible && !(name !== 'none' && hand !== 'L');
  }

  // ---------------------------------------------------------------- materials
  private gain(k: MatKey, n = 1, from?: THREE.Vector3) {
    const before = this.mat[k]; this.mat[k] = Math.min(MAXMAT, this.mat[k] + n);
    if (this.mat[k] === before) return;
    if (from) this.g.fx.glow.spawn(from.x, from.y, from.z, 0, 3, 0, 0.5, 0.1, MAT_COL[k], 0, 1, { kind: P_EMBER, hdr: 2.6 });
    audio.ping();
  }
  /** can the materials for this move be paid right now? (used by the bot) */
  afford(id: string) { return this.canPay(TH_COST[id] ?? {}); }
  private canPay(c: Partial<Record<MatKey, number>>) { return (Object.keys(c) as MatKey[]).every((k) => this.mat[k] >= (c[k] ?? 0)); }
  private pay(c: Partial<Record<MatKey, number>>) { for (const k of Object.keys(c) as MatKey[]) this.mat[k] -= c[k] ?? 0; }
  private spawnPickup(at: THREE.Vector3, kind: MatKey) {
    const g = this.g, mesh = new THREE.Mesh(BOX, bm(MAT_COL[kind], 2.2)); mesh.scale.set(0.22, 0.22, 0.22); mesh.position.copy(at); g.scene.add(mesh);
    this.pickups.push({ pos: at.clone(), kind, t: 0, mesh, phase: rnd(0, 6) });
    g.fx.duelVisual(mesh, ['pickup', MAT_COL[kind]]);
    g.fx.dustPuff(at, 3, 0x8a7a62, 0.5); g.fx.sparks(at, 4, MAT_COL[kind], 4, 0.05);
  }
  private updatePickups(dt: number) {
    const g = this.g, lim = g.world.limit - 2;
    this.pickT -= dt;
    if (this.pickT <= 0 && this.state !== 'ult') {
      this.pickT = 2.1 + this.g.combatRandom() * 0.8;
      if (this.totalMat < 15 && this.pickups.length < 4) {
        const need = (['ore', 'wire', 'chem'] as MatKey[]).sort((a, b) => this.mat[a] - this.mat[b]), kind = this.g.combatRandom() < 0.6 ? need[0] : need[Math.floor(this.g.combatRandom() * 3)];
        const a = this.g.combatRange(0, 6.28), r = this.g.combatRange(2.6, 4.6), p = this.pos.clone().add(_v.set(Math.cos(a) * r, 0, Math.sin(a) * r));
        const d = Math.hypot(p.x, p.z); if (d > lim) p.multiplyScalar(lim / d);
        this.spawnPickup(this.groundPoint(p), kind);
      }
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i]; p.t += dt;
      const d = Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z), near = d < 3.8;
      if (near || p.t > 0.5) { const sp = near ? (9 - d) * 1.6 : 0; if (sp > 0 && d > 0.05) { p.pos.x += ((this.pos.x - p.pos.x) / d) * sp * dt; p.pos.z += ((this.pos.z - p.pos.z) / d) * sp * dt; } }
      p.mesh.position.set(p.pos.x, p.pos.y + 0.45 + Math.sin(p.t * 4 + p.phase) * 0.12, p.pos.z); p.mesh.rotation.y += dt * 3; p.mesh.rotation.x += dt * 2;
      if (Math.random() < dt * 8) g.fx.glow.spawn(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, 0, 0.8, 0, 0.3, 0.05, MAT_COL[p.kind], 0, 1, { kind: P_EMBER, hdr: 2.2 });
      if (d < 1.15 && this.state !== 'dead') { this.gain(p.kind, 1, p.mesh.position); this.g.fx.removeObj(p.mesh); this.pickups.splice(i, 1); continue; }
      if (p.t > 8) { this.g.fx.removeObj(p.mesh); this.pickups.splice(i, 1); }
    }
  }

  // ---------------------------------------------------------------- devices
  private mk(kind: DKind, pos: THREE.Vector3, o: { life: number; r?: number; yaw?: number; hp?: number } ) {
    const g = this.g, { grp, orb } = labDeviceMesh(kind, o.r ?? 1.8);
    grp.position.copy(pos);
    grp.rotation.y = o.yaw ?? 0; g.scene.add(grp);
    const d: Device = { kind, pos: pos.clone(), t: 0, life: o.life, mesh: grp, tick: 0.3, yaw: o.yaw ?? 0, armed: kind !== 'trap', hp: o.hp ?? 10, r: o.r ?? 1.5, ion: false, used: false, orb, rise: kind === 'wall' || kind === 'coil' ? 0 : 1, cd: 0 };
    if (kind === 'wall' || kind === 'coil') grp.scale.y = 0.05;
    this.devices.push(d);
    g.fx.duelVisual(grp, ['lab', kind, d.r], () => d.ion ? 2 : d.used || !d.armed ? 0 : 1);
    const cap = kind === 'slick' ? 4 : 3;
    const same = this.devices.filter((x) => x.kind === kind); if (same.length > cap) this.removeDevice(same[0], true);
    return d;
  }
  private removeDevice(d: Device, fx = false) {
    const i = this.devices.indexOf(d); if (i < 0) return; this.devices.splice(i, 1);
    if (fx) { this.g.fx.debris(d.pos, d.kind === 'wall' ? 10 : 4, 0x7a746a); this.g.fx.dustPuff(d.pos, 5, 0x8a7a62, 1); }
    this.g.fx.removeObj(d.mesh);
  }
  private inSmoke(p: THREE.Vector3): Device | null { for (const d of this.devices) if (d.kind === 'smoke' && Math.hypot(p.x - d.pos.x, p.z - d.pos.z) < d.r) return d; return null; }

  /** electric arc between points; wakes up any acid slick it passes over */
  private arc(a: THREE.Vector3, b: THREE.Vector3, col = TEAL, w = 0.05) {
    const fx = this.g.fx; fx.bolt(a, b, col, 0.16, 0.5, w, true); fx.star(b, WH, 1.4, 0.07, 4); fx.sparks(b, 4, col, 6, 0.05); fx.light(b, col, 14, 0.1, 6);
    this.reactSlicks(b, 1.4);
  }
  private reactSlicks(p: THREE.Vector3, r: number) {
    for (const d of [...this.devices]) if (d.kind === 'slick' && !d.used && Math.hypot(p.x - d.pos.x, p.z - d.pos.z) < d.r + r) this.igniteSlick(d);
  }
  private igniteSlick(d: Device) {
    const g = this.g; d.used = true; const at = d.pos.clone();
    g.callout('PHẢN ỨNG CHUỖI!', 'Hồ quang gặp hóa chất dễ cháy — nổ lan', 'skill', this === g.player ? 'p' : 'b'); audio.eureka();
    g.fx.sphereBurst(at.clone().setY(at.y + 0.4), d.r * 0.8, 0xffd05a, 0.35); g.fx.ring(at, d.r + 1.6, AMB, 0.4, 0.1); g.fx.ring(at, d.r, ACID, 0.3, 0.1); g.fx.pillar(at, AMB, 0.5, d.r * 0.5, 9);
    g.fx.crack(at, d.r, AMB); g.fx.debris(at, 8, 0x3a2a1a); g.fx.smoke(at, 6, 0x555560, 2, 0.8); g.post.shockAt(at.clone().setY(at.y + 0.5), 0.9, 1.3, 0.45); g.world.deform(at.x, at.z, d.r * 0.6, 0.25, 4, 'dent'); g.world.blast(at, d.r + 3, 9); g.world.tint(at.x, at.z, d.r + 1, 0x1a1408, 0.7, 0.03);
    audio.explode(0.9); g.shake(0.6);
    for (const e of this.foesNear(at, 4)) { if (!e.alive || e.state === 'ult' || Math.hypot(e.pos.x - at.x, e.pos.z - at.z) > d.r + 1.6 + e.radius) continue; if (this.strike(e, 12, 8, 5, 'launch', this.dirTo(e).clone(), 'huge', 0.1, 0.5, true)) g.fx.cvfx.exitBlowout(e.center(_c), this.dirTo(e), 0.8, AMB); }
    this.later(0.05, () => this.removeDevice(d));
  }

  private shock(e: Target, dmg: number, o: { kb?: number; up?: number; react?: React; root?: number; slow?: number; label?: string } = {}) {
    const g = this.g, rooted = e instanceof Player && e.rootT > 0 && e.state !== 'dead', d = dmg * (rooted ? 1.4 : 1);
    const dir = this.dirTo(e).clone();
    const ok = this.strike(e, d, o.kb ?? 1.5, o.up ?? 0, o.react ?? 'light', dir, d >= 9 ? 'heavy' : 'light', 0.03, 0.12, true);
    if (!ok) return false;
    if (e instanceof Player) { if (o.slow) { e.slowT = Math.max(e.slowT, o.slow); e.slowAmt = 0.6; } if (o.root) e.rootT = Math.max(e.rootT, o.root); }
    if (o.label) g.damageNumber(e.pos.clone().setY(e.pos.y + 2.5), 0, 'info', o.label);
    this.gain('wire', 0.25);
    return true;
  }

  private updateDevices(dt: number) {
    const g = this.g, o = this.hostile;
    for (let i = this.devices.length - 1; i >= 0; i--) {
      const d = this.devices[i]; d.t += dt; d.cd -= dt;
      if (d.rise < 1) { d.rise = Math.min(1, d.rise + dt * 5); d.mesh.scale.y = 0.05 + 0.95 * (1 - Math.pow(1 - d.rise, 3)); }
      if (d.t > d.life || d.used && d.kind !== 'slick' && d.t > d.life) { this.removeDevice(d, d.kind === 'wall'); continue; }
      switch (d.kind) {
        case 'coil': {
          d.ion = !!this.inSmoke(d.pos) || this.devices.some((s) => s.kind === 'smoke' && Math.hypot(s.pos.x - d.pos.x, s.pos.z - d.pos.z) < s.r + 5);
          const top = d.pos.clone().setY(d.pos.y + 2.1);
          if (d.orb) { d.orb.rotation.y += dt * 6; (d.orb.material as THREE.MeshBasicMaterial).color.copy(hdr(d.ion ? VIO : TEAL, 2.6 + Math.sin(d.t * 18) * 0.8)); }
          if (Math.random() < dt * 24) g.fx.glow.spawn(top.x + rnd(-0.3, 0.3), top.y + rnd(-0.2, 0.3), top.z + rnd(-0.3, 0.3), rnd(-1, 1), rnd(0, 2), rnd(-1, 1), 0.2, 0.05, d.ion ? VIO : TEAL, 0, 1, { kind: P_EMBER, hdr: 2.6 });
          d.tick -= dt;
          if (d.tick <= 0 && d.rise >= 1) {
            const rng = d.ion ? 12.5 : 8.5;
            for (const e of this.foesNear(d.pos, 3)) {
              if (!e.alive || e.state === 'ult') continue;
              const dist = Math.hypot(e.pos.x - d.pos.x, e.pos.z - d.pos.z);
              if (dist > rng || Math.abs(e.pos.y - d.pos.y) > 4) continue;
              d.tick = d.ion ? 0.55 : 0.78;
              const ec = e.center(new THREE.Vector3()); this.arc(top, ec, d.ion ? VIO : TEAL, d.ion ? 0.09 : 0.06); audio.tesla(); g.shake(0.05);
              this.shock(e, d.ion ? 6 : 4, { kb: 1.2, react: 'light', slow: 0.4, label: d.ion ? 'KHÓI ION HÓA ×2' : undefined });
              this.reactSlicks(e.pos, 2.4);
              break;
            }
            if (d.tick <= 0) d.tick = 0.15;
          }
          break;
        }
        case 'smoke': {
          const n = Math.floor(dt * 70) + (Math.random() < (dt * 70) % 1 ? 1 : 0);
          for (let k = 0; k < n; k++) { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * d.r; g.fx.smoke(_v.set(d.pos.x + Math.cos(a) * r, d.pos.y + rnd(0.2, 2.6), d.pos.z + Math.sin(a) * r), 1, d.ion ? 0x9a88c8 : 0xc8ccd2, 0.5, 0.3); }
          d.ion = this.devices.some((s) => s.kind === 'coil' && Math.hypot(s.pos.x - d.pos.x, s.pos.z - d.pos.z) < d.r + 5);
          if (d.ion && Math.random() < dt * 6) this.g.fx.bolt(d.pos.clone().setY(1), d.pos.clone().add(_v.set(rnd(-d.r, d.r), rnd(0.5, 2.4), rnd(-d.r, d.r))), VIO, 0.1, 0.4, 0.03, false);
          // cover: hostile projectiles die in the cloud; foes in it are slowed
          for (const p of g.projs) if (g.hostileProjectile(p, this) && Math.hypot(p.pos.x - d.pos.x, p.pos.z - d.pos.z) < d.r && p.dist < p.range) { p.dist = p.range; g.fx.sparks(p.pos, 4, 0xdddddd, 3, 0.05); }
          if (o && Math.hypot(o.pos.x - d.pos.x, o.pos.z - d.pos.z) < d.r && o instanceof Player) { o.slowT = Math.max(o.slowT, 0.25); o.slowAmt = 0.8; }
          break;
        }
        case 'trap': {
          if (!d.armed && d.t > 0.6) { d.armed = true; audio.beep(true); g.fx.sparks(d.pos, 4, TEAL, 4, 0.04); }
          if (d.armed && !d.used && Math.random() < dt * 5) g.fx.bolt(d.pos.clone().setY(0.15).add(_v.set(-0.5, 0, -0.5)), d.pos.clone().setY(0.15).add(_c.set(0.5, 0, 0.5)), TEAL, 0.1, 0.15, 0.02, false);
          if (d.armed && !d.used) for (const e of this.foesNear(d.pos, 2)) {
            if (!e.alive || e.state === 'ult' || Math.hypot(e.pos.x - d.pos.x, e.pos.z - d.pos.z) > 1.35 + e.radius * 0.6 || e.pos.y - d.pos.y > 1.1) continue;
            d.used = true; d.life = d.t + 1.2; this.springTrap(d, e); break;
          }
          break;
        }
        case 'wall': this.updateWall(d); break;
        case 'pad': {
          if (Math.random() < dt * 22) g.fx.glow.spawn(d.pos.x + rnd(-0.4, 0.4), d.pos.y + 0.4, d.pos.z + rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(3, 6), rnd(-0.4, 0.4), 0.5, 0.14, 0xdfeaf2, -1, 1.2, { hdr: 0.9, heat: 0 });
          if (d.cd <= 0 && d.rise >= 1) for (const e of [this as Player, ...this.foesNear(d.pos, 2)]) {
            if (!e.alive || e.state === 'ult' || (e instanceof Player && !e.grounded) || Math.hypot(e.pos.x - d.pos.x, e.pos.z - d.pos.z) > 1.3 || Math.abs(e.pos.y - d.pos.y) > 0.7) continue;
            d.cd = 0.8; this.padLaunch(d, e);
          }
          break;
        }
        case 'slick': {
          if (Math.random() < dt * 12) g.fx.glow.spawn(d.pos.x + rnd(-d.r, d.r) * 0.8, d.pos.y + 0.08, d.pos.z + rnd(-d.r, d.r) * 0.8, 0, rnd(0.6, 1.4), 0, 0.5, 0.06, ACID, 0, 1, { kind: P_EMBER, hdr: 2 });
          (d.mesh.children[0] as THREE.Mesh).scale.setScalar(d.r * (1 + Math.sin(d.t * 3) * 0.03));
          const m = (d.mesh.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial; m.opacity = 0.5 * Math.min(1, (d.life - d.t) / 1.2);
          d.tick -= dt;
          if (d.tick <= 0) {
            d.tick = 0.5;
            for (const e of this.foesNear(d.pos, 1.5)) if (e.alive && e.state !== 'ult' && Math.hypot(e.pos.x - d.pos.x, e.pos.z - d.pos.z) < d.r + e.radius * 0.4 && e.pos.y - d.pos.y < 1.2) {
              burn(g, this, e, g.duel ? 1.6 : 3.5, _v.set(0, 0, 1), 'ĂN MÒN'); if (e instanceof Player) e.curseT = Math.max(e.curseT, 0.7);
              g.fx.sparks(e.pos, 2, ACID, 3, 0.04);
            }
          }
          break;
        }
      }
    }
    // linked chain of devices (thin when idle)
    if (this.devices.length > 0) {
      const pts = [this.rig.gripL.getWorldPosition(new THREE.Vector3())]; for (const d of this.devices) if (d.kind !== 'slick') pts.push(d.pos.clone().setY(d.pos.y + (d.kind === 'coil' ? 2 : 0.4)));
      this.sci.drawLinks(pts, g.time, g.time - this.lastChain < 1.4);
    } else this.sci.drawLinks([], g.time, false);
  }
  private springTrap(d: Device, e: Target) {
    const g = this.g, c = e.center(new THREE.Vector3());
    audio.tesla(); audio.clang(); g.shake(0.4); g.flash(0.2);
    for (let i = 0; i < 4; i++) this.arc(d.pos.clone().setY(0.2).add(_v.set(rnd(-0.6, 0.6), 0, rnd(-0.6, 0.6))), c.clone().add(_c2.set(rnd(-0.3, 0.3), rnd(-0.6, 0.6), rnd(-0.3, 0.3))), TEAL, 0.07);
    this.shock(e, 6, { kb: 0.5, react: 'heavy', root: 1.6, slow: 1.6, label: 'MẠCH KÍN — BỊ GIỮ CHẶT' });
    g.fx.ring(d.pos, 2.2, TEAL, 0.4, 0.06); g.fx.sparks(c, 12, TEAL, 8, 0.06);
    g.callout('BẪY DÂY ĐIỆN!', 'Nối mạch qua người đối thủ', 'skill', this === g.player ? 'p' : 'b');
  }
  private padLaunch(d: Device, e: Target) {
    const g = this.g; audio.steam(); g.fx.ring(d.pos, 2.4, 0xdfeaf2, 0.35, 0.1); g.fx.dustPuff(d.pos, 8, 0xe8f0f6, 1.5); g.shake(0.3);
    for (let i = 0; i < 18; i++) g.fx.glow.spawn(d.pos.x, d.pos.y + 0.3, d.pos.z, rnd(-1.5, 1.5), rnd(6, 11), rnd(-1.5, 1.5), 0.55, 0.16, 0xeaf2f8, -2, 1, { hdr: 1, heat: 0 });
    if (e === (this as Player)) { this.vel.y = 17.5; this.grounded = false; this.jumps = 1; this.airDodged = false; this.ballisticT = 0.2; this.vel.x += this.facing(_v).x * 5; this.vel.z += this.facing(_v).z * 5; g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', 'ÁP SUẤT HƠI — BẬT!'); }
    else { if (this.strike(e, 3, 2, 14, 'launch', this.dirTo(e).clone(), 'heavy', 0.06, 0.3, true)) { this.launched.set(e, g.time); g.damageNumber(e.pos.clone().setY(e.pos.y + 2.4), 0, 'info', 'BỊ HƠI NƯỚC HẤT LÊN'); } }
  }
  private updateWall(d: Device) {
    const g = this.g, c = Math.cos(d.yaw), s = Math.sin(d.yaw);
    const push = (e: Target) => {
      if (!e.alive || e.pos.y > d.pos.y + 2.5) return;
      const dx = e.pos.x - d.pos.x, dz = e.pos.z - d.pos.z, lx = dx * c - dz * s, lz = dx * s + dz * c, hx = 1.75 + e.radius * 0.6, hz = 0.4 + e.radius * 0.6;
      if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) return;
      let nx = lx, nz = lz;
      if (hx - Math.abs(lx) < hz - Math.abs(lz)) nx = Math.sign(lx || 1) * hx; else nz = Math.sign(lz || 1) * hz;
      e.pos.x = d.pos.x + nx * c + nz * s; e.pos.z = d.pos.z - nx * s + nz * c;
    };
    if (d.rise >= 1) { push(this); for (const e of this.foesNear(d.pos, 3)) push(e); }
    for (const p of g.projs) {
      if (!g.hostileProjectile(p, this) || p.dist >= p.range) continue;
      const dx = p.pos.x - d.pos.x, dz = p.pos.z - d.pos.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) < 1.9 + p.radius * 0.3 && Math.abs(lz) < 0.6 && p.pos.y < d.pos.y + 2.6) { p.dist = p.range; g.fx.sparks(p.pos, 6, 0xbbb3a0, 5, 0.05); g.fx.debris(p.pos, 3, 0x7a746a); d.hp -= 4; audio.clang(); }
    }
    if (d.hp <= 0 && !d.used) { d.used = true; this.shatterWall(d, this.hostile ? this.dirTo(this.hostile).clone() : this.facing(new THREE.Vector3()), false); }
  }
  private shatterWall(d: Device, dir: THREE.Vector3, boosted: boolean) {
    const g = this.g, at = d.pos.clone().setY(d.pos.y + 1.2);
    audio.shatter(1.3); audio.boom(); g.shake(boosted ? 0.7 : 0.4); g.fx.debris(at, 16, 0x8a847a); g.fx.dustPuff(d.pos, 10, 0x9a948a, 1.8); g.fx.ring(d.pos, 3.2, 0xcfc6b0, 0.4, 0.08);
    for (let i = 0; i < 18; i++) g.fx.glow.spawn(at.x + rnd(-1.5, 1.5), at.y + rnd(-0.8, 0.8), at.z, dir.x * rnd(8, 15) + rnd(-2, 2), rnd(0, 4), dir.z * rnd(8, 15) + rnd(-2, 2), 0.5, rnd(0.08, 0.16), 0xb8b0a0, 8, 0.6, { hdr: 1.2, heat: 0 });
    if (boosted) {
      g.callout('ĐẠN ĐÁ!', 'Sóng khí xé vách thành mảnh đạn', 'skill', this === g.player ? 'p' : 'b');
      for (const e of this.foesNear(d.pos, 4)) { if (!e.alive || e.state === 'ult') continue; const rel = _v.set(e.pos.x - d.pos.x, 0, e.pos.z - d.pos.z), dist = rel.length(); if (dist > 11 || rel.normalize().dot(dir) < 0.55) continue; this.shock(e, 10, { kb: 8, up: 4, react: 'knock', label: 'MẢNH ĐÁ XUYÊN' }); }
    }
    this.later(0.02, () => this.removeDevice(d));
  }

  // ---------------------------------------------------------------- throwables: flasks
  private throwFlask(acid: boolean, offsetSide = 0) {
    const g = this.g, o = this.hostile, from = this.rig.gripR.getWorldPosition(new THREE.Vector3());
    const aim = o ? new THREE.Vector3(o.pos.x + o.vel.x * 0.4, o.pos.y + 1.0, o.pos.z + o.vel.z * 0.4) : this.pos.clone().addScaledVector(this.facing(_v), 6);
    if (offsetSide) { const f = this.dirTo(o ?? this, _v2); aim.x += -f.z * offsetSide; aim.z += f.x * offsetSide; }
    const dx = aim.x - from.x, dz = aim.z - from.z, d = Math.hypot(dx, dz), T = THREE.MathUtils.clamp(d / 15, 0.28, 0.7), G = 22;
    const vel = new THREE.Vector3(dx / T, (aim.y - from.y + 0.5 * G * T * T) / T, dz / T);
    const mesh = new THREE.Mesh(BOX, bm(acid ? 0xff9a4a : ACID, 2)); mesh.scale.set(0.16, 0.2, 0.16); mesh.position.copy(from); g.scene.add(mesh);
    g.fx.duelVisual(mesh, ['flask', acid ? 0xff9a4a : ACID]);
    this.flasks.push({ pos: from.clone(), vel, acid, mesh, t: 0 }); audio.swing(0.8);
  }
  private updateFlasks(dt: number) {
    const g = this.g;
    for (let i = this.flasks.length - 1; i >= 0; i--) {
      const f = this.flasks[i]; f.t += dt; f.vel.y -= 22 * dt; f.pos.addScaledVector(f.vel, dt); f.mesh.position.copy(f.pos); f.mesh.rotation.x += dt * 12; f.mesh.rotation.z += dt * 7;
      if (Math.random() < 0.7) g.fx.glow.spawn(f.pos.x, f.pos.y, f.pos.z, 0, 0, 0, 0.2, 0.05, f.acid ? 0xff9a4a : ACID, 0, 2, { kind: P_EMBER, hdr: 2.2 });
      let hit: Target | null = null;
      for (const e of this.foesNear(f.pos, 4)) if (e.alive && e.state !== 'ult' && Math.hypot(e.pos.x - f.pos.x, e.pos.z - f.pos.z) < e.radius + 0.35 && f.pos.y > e.pos.y - 0.1 && f.pos.y < e.pos.y + e.height + 0.2) { hit = e; break; }
      const fy = this.floorAt(f.pos);
      if (hit || f.pos.y <= fy + 0.1 || f.t > 2) {
        this.flasks.splice(i, 1); g.fx.removeObj(f.mesh);
        const at = f.pos.clone(); at.y = fy;
        audio.shatter(0.7); audio.fizz(0.4); g.fx.sparks(at.clone().setY(at.y + 0.3), 8, f.acid ? 0xff9a4a : ACID, 6, 0.06); g.fx.sphereBurst(at.clone().setY(at.y + 0.3), f.acid ? 1.6 : 1.0, f.acid ? 0xff9a4a : ACID, 0.25); g.fx.ring(at, f.acid ? 3 : 2, f.acid ? 0xff9a4a : ACID, 0.3, 0.06);
        const R = f.acid ? 2.4 : 1.7;
        for (const e of this.foesNear(at, 3)) { if (!e.alive || e.state === 'ult') continue; if (Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < R + e.radius) this.strike(e, f.acid ? 9 : 5, f.acid ? 4 : 2, f.acid ? 3 : 0, f.acid ? 'heavy' : 'light', this.dirTo(e).clone(), 'heavy', 0.05, 0.2, true); }
        this.mk('slick', at, { life: f.acid ? 8 : 6, r: f.acid ? 2.7 : 1.8 });
        this.gain('chem', 0.3);
      }
    }
  }

  // ---------------------------------------------------------------- the moves
  override startMove(id: string) {
    const g = this.g;
    if (id === 'th_a4' && this.mat.ore < 2) id = 'th_j3';
    if (id === 'th_s3' && this.mat.chem < 1) id = 'th_s1';
    if ((this.cds[id] || 0) > 0 && (id === 'th_tia' || id === 'th_kich')) id = 'th_j1';
    if (id === 'th_kich' && !this.devices.length) { g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', 'CHƯA CÓ THIẾT BỊ ĐỂ KÍCH HOẠT'); id = 'th_j1'; }
    const cost = TH_COST[id];
    if (cost && !this.canPay(cost)) {
      const miss = (Object.keys(cost) as MatKey[]).filter((k) => this.mat[k] < (cost[k] ?? 0)).map((k) => `${MAT_NAME[k]} ×${(cost[k] ?? 0) - Math.floor(this.mat[k])}`).join(', ');
      audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', `THIẾU VẬT LIỆU: ${miss}`); return;
    }
    if (cost) this.pay(cost);
    super.startMove(id);
  }
  protected override moveStarted(mv: MoveDef) {
    const g = this.g, bp = TH_BLUEPRINT[mv.id];
    this.setProp('none');
    if (mv.special === 'flask') this.setProp('flask');
    if (bp) {
      this.sci.assemble(bp.parts, this.pos.clone().setY(this.pos.y + 0.5), () => this.rig.gripL.getWorldPosition(_c2).clone(), Math.max(0.35, (mv.id === 'th_tia' ? 0.62 : 0.34)));
      g.damageNumber(this.pos.clone().setY(this.pos.y + 2.9), 0, 'info', `${bp.name} · ${bp.formula.split(' — ')[0]}`);
      const o = this.hostile; if (o && g.time - this.lastScan > 1.8 && this.distTo(o) < 16) { this.lastScan = g.time; this.sci.scan(o.pos.clone(), o.height, 1.3); g.damageNumber(o.pos.clone().setY(o.pos.y + 2.9), 0, 'info', `ĐO · ${this.distTo(o).toFixed(1)}m · v=${Math.hypot(o.vel.x, o.vel.z).toFixed(1)}`); }
      this.gaugeBoost(1);
      const prop = mv.id === 'th_khi' ? 'tube' : mv.id === 'th_tia' ? 'lens' : mv.id === 'th_tesla' ? 'coil' : mv.id === 'th_khoi' || mv.id === 'th_air2' ? 'flask' : mv.id === 'th_hoi' ? 'bellows' : mv.id === 'th_bay' ? 'plate' : 'gear';
      this.setProp(prop, 'both', false);
      audio.ratchet(7);
    }
    if (mv.special === 'riposte') { audio.charge(); this.setProp('plate', 'L'); }
    if (mv.id === 'th_j4' || mv.id === 'th_a2' || mv.id === 'th_truy') this.setProp('baton', 'R', false);
  }
  private gaugeBoost(v: number) { this.heat = Math.min(2, this.heat + v); }

  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { this.airStep++; return 'th_air1'; }
    if (this.counterT > 0) { this.counterT = 0; return 'th_truy'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'th_a1';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'th_phan';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = TH_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'th_air2';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'th_hoi';
    else { const r = this.intent(); id = r === 'fwd' ? 'th_tesla' : r === 'back' ? 'th_khoi' : r === 'side' ? 'th_bay' : 'th_khi'; }
    const ok = (k: string) => (this.cds[k] || 0) <= 0 && this.canPay(TH_COST[k] ?? {});
    if (!ok(id)) {
      if (!this.grounded) { if ((this.cds[id] || 0) > 0) return null; return id; }
      const alt = ['th_khi', 'th_tesla', 'th_khoi', 'th_bay', 'th_hoi'].find(ok);
      if (!alt) return id;
      id = alt;
    }
    return id;
  }

  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, o = this.hostile, fw = this.facing(new THREE.Vector3());
    if (o && t < mv.dur * 0.7 && mv.special !== 'smoke') this.yaw += angDiff(this.yaw, Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z)) * Math.min(1, 12 * dt);
    const at = (x: number) => t >= x && prevT < x;
    switch (mv.id) {
      case 'th_j2': if (at(0.16)) { this.throwFlask(false); this.setProp('none'); } break;
      case 'th_s1': if (at(0.14)) { this.throwFlask(false, -1.8); } if (at(0.26)) { this.throwFlask(false, 1.8); } break;
      case 'th_s3': if (at(0.22)) { this.throwFlask(true); this.setProp('none'); } break;
      case 'th_air2': if (at(0.2)) this.dropAcid(-1); if (at(0.34)) this.dropAcid(1); if (at(0.46)) this.dropAcid(0); break;
      case 'th_khi': if (at(0.44)) this.fireCannon(); break;
      case 'th_tesla': if (at(0.52)) this.placeCoil(); break;
      case 'th_khoi': if (at(0.3)) this.placeSmoke(); break;
      case 'th_bay': if (at(0.46)) this.placeTrap(); break;
      case 'th_hoi': if (at(0.4)) this.placePad(); break;
      case 'th_kich': if (at(0.5)) this.chain(false); break;
    }
    if (mv.special === 'beam') this.beamTick(t, prevT, dt);
    if (mv.id === 'th_a4' && at(0.28)) this.raiseSlab();
    if (mv.special === 'discharge' && at(0.26)) this.discharge();
    if (mv.id === 'th_j2' || mv.id === 'th_s3') if (t > 0.3) this.setProp('none');
    void fw;
  }
  private dropAcid(side: number) {
    const g = this.g, from = this.rig.gripR.getWorldPosition(new THREE.Vector3()), o = this.hostile;
    const f: Flask = { pos: from.clone(), vel: new THREE.Vector3((o ? o.pos.x - from.x : 0) * 0.5 + side * 2.2, -3, (o ? o.pos.z - from.z : 3) * 0.5), acid: true, mesh: new THREE.Mesh(BOX, bm(0xff9a4a, 2)), t: 0 };
    f.mesh.scale.set(0.16, 0.2, 0.16); g.scene.add(f.mesh); this.flasks.push(f); audio.swing(0.6);
    g.fx.duelVisual(f.mesh, ['flask', 0xff9a4a]);
  }
  private fireCannon() {
    const g = this.g, fw = this.facing(new THREE.Vector3()), org = this.rig.gripR.getWorldPosition(new THREE.Vector3());
    audio.boom(); audio.wind(0.5); g.shake(0.6); g.flash(0.25); this.addHeat();
    g.post.shockAt(org.clone().addScaledVector(fw, 2), 1.0, 1.6, 0.5); g.post.warpKey('thcannon', org.clone().addScaledVector(fw, 4), 1, 5, 0.9, 0.2);
    g.fx.pressureLines(org, fw, 16, 0xdff8ff, 3.2);
    for (let k = 0; k < 4; k++) g.fx.ring(org.clone().addScaledVector(fw, 1.5 + k * 2.2).setY(this.pos.y + 0.1), 1.8 + k * 0.7, 0xdff8ff, 0.32, 0.06 + k * 0.5);
    for (let i = 0; i < 30; i++) g.fx.glow.spawn(org.x, org.y, org.z, fw.x * rnd(10, 22) + rnd(-3, 3), rnd(-1, 2), fw.z * rnd(10, 22) + rnd(-3, 3), rnd(0.2, 0.4), 0.09, i % 2 ? 0xdff8ff : TEAL, 0, 1.5, { hdr: 1.6, heat: 1 });
    g.fx.dustPuff(this.pos.clone().addScaledVector(fw, 3), 12, 0xcbb89a, 2.4);
    for (const d of [...this.devices]) {
      const rel = _v.set(d.pos.x - this.pos.x, 0, d.pos.z - this.pos.z), dist = rel.length(), dot = rel.normalize().dot(fw);
      if (dist > 11 || dot < 0.5) continue;
      if (d.kind === 'smoke') { d.life = Math.min(d.life, d.t + 0.5); g.damageNumber(d.pos.clone().setY(2), 0, 'info', 'KHÓI BỊ THỔI TAN'); }
      if (d.kind === 'wall' && !d.used) { d.used = true; this.shatterWall(d, fw.clone(), true); }
      if (d.kind === 'slick') this.sci.line(d.pos.clone().setY(0.2), d.pos.clone().addScaledVector(fw, 3).setY(0.2), ACID, 0.1, 0.2);
    }
    for (const e of this.foesNear(this.pos, 4)) {
      if (!e.alive || e.state === 'ult') continue;
      const rel = _v.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z), dist = rel.length() - e.radius;
      if (dist > 8.4 || rel.normalize().dot(fw) < Math.cos(0.66)) continue;
      const juggle = this.launched.has(e) && g.time - (this.launched.get(e) ?? -9) < 1.4;
      if (this.strike(e, juggle ? 15 : 9, juggle ? 8 : 9, juggle ? 9 : 3.5, juggle ? 'launch' : 'knock', fw.clone(), 'huge', 0.1, 0.5, true)) {
        g.fx.cvfx.exitBlowout(e.center(_c), fw, 0.8, 0xdff8ff);
        if (juggle) { this.launched.delete(e); g.callout('PHÓNG THIÊN HÀ!', 'Hơi nước hất lên — khí nén đón đầu', 'skill', this === g.player ? 'p' : 'b'); audio.eureka(); }
      }
    }
    g.world.blast(this.pos.clone().addScaledVector(fw, 4), 8, 10);
    this.setProp('none');
  }
  private addHeat() { this.heat = Math.min(2, this.heat + 0.7); }
  private placeCoil() {
    const g = this.g, o = this.hostile, fw = this.facing(new THREE.Vector3());
    const p = this.pos.clone().addScaledVector(fw, o ? THREE.MathUtils.clamp(this.distTo(o) * 0.5, 2.8, 4.6) : 3.4); const dl = Math.hypot(p.x, p.z), lim = g.world.limit - 2; if (dl > lim) p.multiplyScalar(lim / dl);
    const at = this.groundPoint(p); const d = this.mk('coil', at, { life: 7.5 });
    g.fx.ring(at, 2.6, TEAL, 0.4, 0.06); g.fx.dustPuff(at, 8, 0x8a7a62, 1.2); g.fx.debris(at, 8, 0x8a847a); g.fx.pillar(at, TEAL, 0.5, 0.5, 6); audio.boom(); audio.ratchet(8); g.shake(0.3); this.setProp('none'); void d;
    g.damageNumber(at.clone().setY(at.y + 3), 0, 'info', 'CUỘN TESLA ĐANG PHÓNG ĐIỆN…');
  }
  private placeSmoke() {
    const g = this.g, at = this.groundPoint(this.pos.clone().addScaledVector(this.facing(new THREE.Vector3()), 1.4));
    this.mk('smoke', at, { life: 6.8, r: 4.6 });
    audio.fizz(0.8); audio.steam(); g.fx.smoke(at, 14, 0xc8ccd2, 2.5, 1.4); g.fx.ring(at, 4.6, 0xdde2e8, 0.5, 0.1); g.fx.dustPuff(at, 8, 0xc8ccd2, 2); this.setProp('none');
    g.damageNumber(at.clone().setY(2.6), 0, 'info', 'KHÓI DÀY — ĐẠN TẦM XA BỊ TIÊU TAN');
  }
  private placeTrap() {
    const g = this.g, o = this.hostile, fw = this.facing(new THREE.Vector3());
    const p = o && this.distTo(o) < 10 ? new THREE.Vector3(o.pos.x + o.vel.x * 0.5, 0, o.pos.z + o.vel.z * 0.5).lerp(this.pos, 0.12) : this.pos.clone().addScaledVector(fw, 3.2);
    const dl = Math.hypot(p.x, p.z), lim = g.world.limit - 2; if (dl > lim) p.multiplyScalar(lim / dl);
    const at = this.groundPoint(p); this.mk('trap', at, { life: 12 });
    this.sci.line(this.rig.gripR.getWorldPosition(new THREE.Vector3()), at.clone().setY(at.y + 0.3), AMB, 0.05, 0.25); g.fx.ring(at, 1.8, AMB, 0.4, 0.06); audio.ratchet(5); this.setProp('none');
    g.damageNumber(at.clone().setY(at.y + 1.2), 0, 'info', 'BẪY ĐANG NẠP ĐIỆN…');
  }
  private placePad() {
    const g = this.g, at = this.groundPoint(this.pos.clone().addScaledVector(this.facing(new THREE.Vector3()), 0.3));
    const d = this.mk('pad', at, { life: 9 }); d.rise = 1; d.cd = 0; this.setProp('none');
    audio.steam(); g.fx.dustPuff(at, 8, 0xe8f0f6, 1.6);
    this.padLaunch(d, this); d.cd = 1.1;
  }
  private raiseSlab() {
    const g = this.g, fw = this.facing(new THREE.Vector3()), o = this.hostile;
    const p = o && this.distTo(o) < 6 ? o.pos.clone() : this.pos.clone().addScaledVector(fw, 3);
    const at = this.groundPoint(p.clone().addScaledVector(fw, 0.4));
    this.mk('wall', at, { life: 8, yaw: Math.atan2(fw.x, fw.z), hp: 14 });
    g.fx.ring(at, 3.4, 0xcfc6b0, 0.45, 0.08); g.fx.crack(at, 3, 0xcfc6b0); g.fx.debris(at, 14, 0x8a847a); g.fx.dustPuff(at, 12, 0x9a948a, 2); audio.boom(); audio.ratchet(6);
    g.damageNumber(at.clone().setY(at.y + 2.8), 0, 'info', 'CaO + H₂O → ĐÁ VÔI DỰNG VÁCH');
  }
  private discharge() {
    const g = this.g, o = this.hostile, hand = this.rig.gripR.getWorldPosition(new THREE.Vector3());
    audio.tesla(); g.shake(0.2);
    if (o && this.distTo(o) < 4.6) { const c = o.center(new THREE.Vector3()); this.arc(hand, c, TEAL, 0.07); this.shock(o, 5, { kb: 2, react: 'heavy', root: 0.5, slow: 0.8 }); this.reactSlicks(o.pos, 3); this.gain('wire', 1, c); }
    for (const d of this.devices) if (d.kind === 'coil' && o && Math.hypot(d.pos.x - this.pos.x, d.pos.z - this.pos.z) < 9) this.sci.line(d.pos.clone().setY(d.pos.y + 2.1), hand, TEAL, 0.05, 0.2);
  }

  /** Giữ K — Tia Quang Tụ: the lens array focuses sunlight; the beam burns acid slicks it crosses and punishes trapped foes */
  private beamTick(t: number, prevT: number, dt: number) {
    const g = this.g, o = this.hostile;
    if (t < 0.74) { if (Math.random() < dt * 40) { const h = this.rig.gripR.getWorldPosition(_c).clone(); g.fx.chargeIn(h, TEAL, 1, 1.6); } if (t > 0.5 && prevT <= 0.5) { audio.lightCharge(0.4); g.fx.ring(this.pos, 2.2, AMB, 0.3, 0.1); } return; }
    if (t > 1.32) return;
    const from = _c.copy(this.rig.gripR.getWorldPosition(_c2)).lerp(this.rig.gripL.getWorldPosition(new THREE.Vector3()), 0.5).clone();
    const tgt = o ? o.center(new THREE.Vector3()) : from.clone().addScaledVector(this.facing(_v), 12), dir = tgt.clone().sub(from).normalize(), L = 22, end = from.clone().addScaledVector(dir, L);
    if (prevT < 0.74) { audio.beamFire(0.7); g.flash(0.35); g.post.impactFrame(0.05, WH); }
    this.sci.line(from, end, WH, 0.16 + Math.sin(t * 60) * 0.03, 0.05, 4); this.sci.line(from, end, TEAL, 0.5, 0.05, 1.6);
    g.fx.star(from, WH, 2.4, 0.06, 6); g.fx.light(from.clone().addScaledVector(dir, 3), TEAL, 22, 0.06, 12); g.shake(0.06);
    const fl = from.clone().addScaledVector(dir, 2); for (let i = 0; i < 4; i++) g.fx.glow.spawn(fl.x + dir.x * i * 3, fl.y + dir.y * i * 3, fl.z + dir.z * i * 3, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), 0.15, 0.08, WH, 0, 1, { hdr: 3, heat: 1 });
    const tick = Math.floor(t * 10) !== Math.floor(prevT * 10);
    if (tick) {
      const flat = _v.copy(dir).setY(0).normalize();
      for (const d of [...this.devices]) if (d.kind === 'slick' && !d.used) { const rel = _v2.set(d.pos.x - from.x, 0, d.pos.z - from.z), al = rel.dot(flat); if (al > 0 && al < L && Math.hypot(rel.x - flat.x * al, rel.z - flat.z * al) < d.r + 0.5) this.igniteSlick(d); }
      for (const e of this.foesNear(from, 4)) {
        if (!e.alive || e.state === 'ult') continue;
        const rel = _v2.set(e.pos.x - from.x, 0, e.pos.z - from.z), al = rel.dot(flat);
        if (al < 0 || al > L || Math.hypot(rel.x - flat.x * al, rel.z - flat.z * al) > 0.9 + e.radius) continue;
        const rooted = e instanceof Player && e.rootT > 0;
        if (this.shock(e, 2.6, { kb: 0.6, react: 'light', slow: 0.3, label: rooted && Math.random() < 0.3 ? 'HỘI TỤ ×1.8 — BỊ GHIM' : undefined })) { g.fx.sparks(e.center(_c), 4, WH, 7, 0.06); if (rooted) this.shock(e, 1.2); }
      }
      const gp = end.clone(); gp.y = this.floorAt(gp); g.world.tint(gp.x, gp.z, 1.4, 0x20120a, 0.7, 0.02); g.fx.scorch(gp, 1.1, 0x331a08);
    }
  }

  /** Kích Hoạt Chuỗi: each device fires in the order it was built; cascading reactions are flagged as they happen */
  private chain(free: boolean) {
    const g = this.g, list = this.devices.filter((d) => !d.used), o = this.hostile; this.lastChain = g.time;
    if (!list.length) return;
    audio.ratchet(10); audio.eureka(); g.flash(0.3);
    g.callout(`CHUỖI ×${list.length}`, 'Một công tắc — mọi thiết bị phản ứng liên tiếp', 'skill', this === g.player ? 'p' : 'b');
    list.forEach((d, i) => this.later(0.16 + i * 0.2, () => {
      if (!this.devices.includes(d) || !this.alive && !free) return;
      const at = d.pos.clone().setY(d.pos.y + 0.5); g.fx.ring(d.pos, 2.4, AMB, 0.35, 0.1); g.fx.star(at, WH, 3, 0.1, 6); audio.ping();
      switch (d.kind) {
        case 'coil': {
          const top = d.pos.clone().setY(d.pos.y + 2.1);
          for (const e of this.foesNear(d.pos, 5)) { if (!e.alive || e.state === 'ult') continue; this.arc(top, e.center(new THREE.Vector3()), VIO, 0.1); this.shock(e, d.ion ? 10 : 7, { kb: 5, up: 2, react: 'heavy', slow: 0.8, label: 'XẢ TOÀN TẢI' }); }
          for (const s of this.devices) if (s !== d && s.kind !== 'slick') this.sci.line(top, s.pos.clone().setY(s.pos.y + 0.6), TEAL, 0.06, 0.25);
          audio.tesla(); g.shake(0.4); break;
        }
        case 'smoke': for (let k = 0; k < 5; k++) g.fx.bolt(at, at.clone().add(_v.set(rnd(-d.r, d.r), rnd(0.2, 2), rnd(-d.r, d.r))), VIO, 0.12, 0.4, 0.03, false); if (o && this.inSmoke(o.pos) === d) this.shock(o, 7, { kb: 2, react: 'heavy', slow: 1, label: 'KHÓI TÍCH ĐIỆN' }); d.ion = true; break;
        case 'slick': this.igniteSlick(d); break;
        case 'trap': if (o && this.distTo(o) < 10) { d.used = true; d.life = d.t + 1; this.springTrap(d, o); } else this.sci.line(d.pos.clone().setY(0.2), this.pos.clone().setY(1), TEAL, 0.05, 0.2); break;
        case 'wall': if (!d.used) { d.used = true; this.shatterWall(d, o ? this.dirTo(o).clone() : this.facing(new THREE.Vector3()), true); } break;
        case 'pad': if (o && Math.hypot(o.pos.x - d.pos.x, o.pos.z - d.pos.z) < 3.2) this.padLaunch(d, o); else { audio.steam(); for (let k = 0; k < 14; k++) g.fx.glow.spawn(d.pos.x, d.pos.y + 0.3, d.pos.z, rnd(-3, 3), rnd(4, 9), rnd(-3, 3), 0.5, 0.14, 0xeaf2f8, -2, 1, { hdr: 1, heat: 0 }); } break;
        default: break;
      }
      this.gain('wire', 0.5);
    }));
    this.later(0.3 + list.length * 0.2, () => { if (o && o.alive && list.length >= 3) { this.shock(o, 4 * list.length, { kb: 6, up: 4, react: 'knock', label: `PHẢN ỨNG DÂY CHUYỀN ×${list.length}` }); g.post.impactFrame(0.06, TEAL); g.shake(0.6); } });
  }

  // ---------------------------------------------------------------- melee visuals + loot
  protected override onHitVfx(h: HitDef) {
    const g = this.g, fw = this.facing(new THREE.Vector3()), hand = this.rig.gripR.getWorldPosition(new THREE.Vector3()), foe = this.hostile && this.distTo(this.hostile) < 6 ? this.hostile : null;
    switch (h.vfx) {
      case 'tool': g.fx.cvfx.machStrike(hand, fw, 0.7, AMB, WH); break;
      case 'smash': { const at = this.groundPoint(this.pos.clone().addScaledVector(fw, 2.2)); g.fx.cvfx.machStrike(hand, fw, 1.0, AMB, WH); g.fx.ring(at, 2.6, 0xcfc6b0, 0.3, 0.08); g.fx.debris(at, 10, 0x8a847a); g.fx.crack(at, 2, 0xcfc6b0); g.world.deform(at.x, at.z, 1.2, 0.15, 2, 'dent'); this.spawnPickup(this.groundPoint(at.clone().add(_v.set(rnd(-1.2, 1.2), 0, rnd(-1.2, 1.2)))), 'ore'); break; }
      case 'shock': { const to = foe ? foe.center(new THREE.Vector3()) : hand.clone().addScaledVector(fw, 2.4); this.arc(hand, to, TEAL, 0.06); audio.tesla(); this.gain('wire', 0.6); break; }
      case 'air': g.fx.ring(this.pos.clone().addScaledVector(fw, 1.8), 2.8, 0xdff8ff, 0.3, 1.0); g.post.shockAt(hand.clone(), 0.7, 1.3, 0.35); g.fx.pressureLines(hand, fw, 10, 0xdff8ff, 2); audio.wind(0.4); break;
      case 'whip': { const to = hand.clone().addScaledVector(fw, 4.5); this.sci.line(hand, to, COPPER_GLOW, 0.06, 0.12); this.arc(hand.clone().addScaledVector(fw, 2), to, TEAL, 0.05); break; }
      case 'kick': g.fx.cvfx.machStrike(this.tm.heels.R.getWorldPosition(_c).clone(), fw, 0.8, TEAL, WH); g.fx.dustPuff(this.pos, 5, 0x9a8a72, 1); break;
      case 'slab': break;
    }
    if (h.vfx === 'tool' || h.vfx === 'smash') this.gain(this.g.combatRandom() < 0.7 ? 'ore' : 'chem', 0.5);
  }
  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3) {
    if (d >= 10 && !this.authoredArtFinish(e)) this.g.fx.cvfx.exitBlowout(e.center(_c), dir, 0.7, TEAL);
    this.heat = Math.min(2, this.heat + 0.15);
    if (this.move?.special === 'zapHit' && e instanceof Player) { e.slowT = Math.max(e.slowT, 0.7); e.slowAmt = 0.7; this.reactSlicks(e.pos, 2.4); }
  }

  // ---------------------------------------------------------------- defence: Tấm Cách Điện
  protected override tryCustomDefense(_dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    if (this.state === 'attack' && this.move?.special === 'riposte' && this.mt >= 0.03 && this.mt <= 0.44 && !this.fired.has('rip')) {
      this.fired.add('rip');
      audio.clang(); audio.perfect(); audio.tesla(); g.hitstop(0.1); g.shake(0.45); g.flash(0.25); g.slowmo(0.35, 0.4);
      const src = attacker && attacker.alive ? attacker : null, at = this.center(new THREE.Vector3()).addScaledVector(dir, -1.2);
      g.fx.ring(this.pos, 2.8, TEAL, 0.3, 0.1); g.post.impactFrame(0.06, TEAL); for (let i = 0; i < 4; i++) g.fx.bolt(at, at.clone().add(_v.set(rnd(-1.5, 1.5), rnd(-0.5, 1.5), rnd(-1.5, 1.5))), TEAL, 0.14, 0.4, 0.04, false);
      g.callout('CÁCH ĐIỆN!', fromProj ? 'Tấm cao su nuốt trọn đòn tầm xa' : 'Đòn bị nuốt vào tấm gỗ — xả ngược bằng tĩnh điện', 'perfect', this === g.player ? 'p' : 'b');
      if (src && !fromProj) { this.shock(src, 8, { kb: 7, up: 2, react: 'heavy', root: 0.7, slow: 1.0 }); if (src instanceof Player) src.recoil(dir.clone().negate().setY(0).normalize(), 0.5, 6); }
      this.gain('wire', 2); this.invulnT = 0.4; this.counterT = 1.6;
      return true;
    }
    return false;
  }
  protected override dodgePose(back: boolean, _k: number): Pose { return back ? TH_DODGE_BACK : TH_DODGE; }
  protected override onDodgeStart() { this.g.fx.dustPuff(this.pos, 6, 0xe8f0f6, 1.2); this.g.fx.ring(this.pos, 1.4, TEAL, 0.25, 0.08); audio.steam(); this.heat = Math.min(2, this.heat + 0.4); }
  protected override onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.05; this.g.fx.ghost(this.root, TEAL, 0.18, 0.3); } }

  override threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    for (const d of this.devices) {
      if (d.kind === 'coil' && d.rise >= 1 && Math.hypot(px.x - d.pos.x, px.z - d.pos.z) < (d.ion ? 12.5 : 8.5)) best = Math.min(best, Math.max(0.05, d.tick));
      if (d.kind === 'trap' && d.armed && !d.used && Math.hypot(px.x - d.pos.x, px.z - d.pos.z) < 1.8) best = Math.min(best, 0.12);
    }
    for (const f of this.flasks) if (Math.hypot(px.x - f.pos.x, px.z - f.pos.z) < 2.8) best = Math.min(best, Math.max(0.05, 0.4 - f.t * 0.4));
    return best;
  }

  // ---------------------------------------------------------------- per-frame
  protected override postUpdate(dt: number) {
    const g = this.g, tm = this.tm;
    for (let i = this.sched.length - 1; i >= 0; i--) { const s = this.sched[i]; s.t -= dt; if (s.t <= 0) { this.sched.splice(i, 1); s.fn(); } }
    this.updateDevices(dt); this.updateFlasks(dt); if (this.state !== 'ult') this.updatePickups(dt);
    for (const [e, t0] of this.launched) if (g.time - t0 > 2) this.launched.delete(e);
    // passive: a scrap of material every few seconds so the lab never runs dry
    this.regenT += dt; if (this.regenT > 4.2 && this.state !== 'ult') { this.regenT = 0; const k = (['ore', 'wire', 'chem'] as MatKey[]).sort((a, b) => this.mat[a] - this.mat[b])[0]; if (this.mat[k] < 3) this.gain(k, 1, this.pos.clone().setY(this.pos.y + 1.6)); }
    // visuals: vials glow with stock, gauge needle follows "work", spool spins with speed, goggles flash while scanning
    this.heat *= Math.exp(-dt * 1.4);
    (['ore', 'wire', 'chem'] as MatKey[]).forEach((k, i) => { const m = this.vialMats[i], f = this.mat[k] / MAXMAT; m.emissive.setHex(MAT_COL[k]); m.emissiveIntensity = f > 0.01 ? 0.3 + f * 1.4 : 0; m.color.setHex(f > 0.01 ? MAT_COL[k] : 0x334049); });
    this.gaugeMat.emissiveIntensity = 0.6 + this.heat * 1.2; tm.gauge.rotation.z = -0.9 + Math.min(1.8, this.heat * 0.9) + Math.sin(g.time * 22) * 0.04 * this.heat;
    tm.spool.rotation.z += dt * (1 + Math.hypot(this.vel.x, this.vel.z) * 0.5 + this.heat * 6);
    const sc = g.time - this.lastScan < 0.7 ? 1 : 0; this.gogMats.forEach((m) => { m.emissiveIntensity = 0.6 + sc * 2 + Math.sin(g.time * 3) * 0.1; });
    const squash = this.state === 'dodge' || (this.state === 'attack' && this.move?.id === 'th_a1') ? 0.6 : 1; tm.heels.R.scale.y += (squash - tm.heels.R.scale.y) * Math.min(1, dt * 14); tm.heels.L.scale.y = tm.heels.R.scale.y;
    if (this.state === 'move' && this.grounded && Math.hypot(this.vel.x, this.vel.z) > 6) tm.pack.rotation.x = Math.sin(g.time * 16) * 0.03;
    if (this.state !== 'attack') { this.setProp('none'); }
    if (this.state === 'attack' && this.move?.special !== 'beam') this.beamT = 0;
    this.moodDim = this.state === 'ult' ? 0.4 : 0; this.moodCol = 0x0a2a28; this.moodAmt = 0.5;
  }

  // ---------------------------------------------------------------- Ōgi: Phương Trình Cuối · Lò Phản Ứng Chiến Trường
  private clearUltRig() {
    if (!this.rigU) return;
    this.rigU.towers.forEach((t) => t.dispose()); for (const m of [this.rigU.lens, this.rigU.frame, this.rigU.beam]) { m.removeFromParent(); (m.material as THREE.Material).dispose(); }
    this.rigU = null;
  }
  override startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.setProp('none'); this.clearUltRig();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0); this.fired.clear();
    if (!g.tower && !g.allyActing) g.enemyFreeze = true;
    this.ultTargets = this.foesNear(this.pos, 3.5).filter((e) => e.alive && (g.duel || this.distTo(e) < 16)).sort((a, b) => this.distTo(a) - this.distTo(b)).slice(0, 5);
    for (const e of this.ultTargets) if (e.kind !== 'boss') this.ultHold.take(e);
    const main = this.ultTargets[0]; if (main) { const d = this.dirTo(main); this.yaw = Math.atan2(d.x, d.z); }
    g.callout(...ULTIMATES.thachhoc, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Phương trình cuối. Lò phản ứng chiến trường');
    g.cineShot('th_ult', this);
    g.say2(this, 'Mọi thứ đã nằm trong phương trình. Chỉ còn đáp số.');
    audio.gong(); audio.scan(); g.flash(0.4);
    this.mat = { ore: MAXMAT, wire: MAXMAT, chem: MAXMAT };
  }
  override updateUlt(dt: number): Pose {
    const g = this.g; this.ultT += dt; const t = this.ultT;
    const T1 = 1.3, T2 = 3.0, T3 = 4.1, T4 = 5.4, k = g.duel ? 1 : 2.4;
    const tg = this.ultTargets.filter((e) => e.alive), main = tg[0] ?? null;
    const anchor = main ? main.pos.clone() : this.pos.clone().addScaledVector(this.facing(_v), 6);
    const pin = (lift: number) => { for (const e of tg) { const y = this.ultHold.height(e); if (y == null) continue; e.pos.y += (y + lift - e.pos.y) * Math.min(1, 6 * dt); e.grounded = false; e.rig.setTarget(POSE_PINNED); e.rig.body.rotation.y += dt * 1.2; } };
    const deal = (e: Target, dmg: number, kb: number, up: number, react: React) => this.strike(e, dmg * (e.kind === 'boss' ? k * 1.1 : k), kb, up, react, this.dirTo(e).clone(), react === 'light' ? 'light' : 'heavy', 0.02, 0.2, true);
    let pose: Pose = this.stance(1);
    const ang0 = this.yaw;
    if (t < T1) {
      // I: analysis — a grid and rotating rune rings lock onto the foe, equations drift out of the air
      pose = merge(torso(0.2, 0.0), L_CRAFT, A_RAISE, { head: [-0.25, 0, 0] });
      if (!this.fired.has('u0')) { this.fired.add('u0'); this.sci.scan(anchor.clone(), 2.2, 3.4); g.fx.runeCircle(() => anchor, 1.3, TEAL, 6); g.fx.ring(anchor, 7, TEAL, 0.9, 0.08); g.fx.ring(anchor, 4.5, AMB, 0.8, 0.1); g.slowmo(0.4, 0.4); g.post.impactFrame(0.05, TEAL); }
      const n = Math.floor(t / 0.2);
      if (n > this.ultIdx) { this.ultIdx = n; g.damageNumber(anchor.clone().add(_v.set(rnd(-3, 3), rnd(1.5, 4), rnd(-3, 3))), 0, 'info', EQUATIONS[n % EQUATIONS.length]); audio.scan(); this.sci.scan(anchor.clone(), 2.2, 3.4 - n * 0.3); }
      pin(0.25 + Math.sin(t * 8) * 0.04); g.shake(0.03 + t * 0.06);
    } else if (t < T2) {
      // II: construction — four stone pillars wound with copper rise around the foe, a lens disc forms above
      const p = (t - T1) / (T2 - T1);
      pose = merge(torso(Math.sin(t * 12) * 0.35, 0.3), L_CRAFT, p < 0.5 ? A_BUILD : A_BUILD2);
      if (!this.rigU) {
        const R = 5.4, base = this.yaw, towers = [0, 1, 2, 3].map((i) => { const a = base + Math.PI / 4 + (i * Math.PI) / 2; return this.sci.tower(this.groundPoint(anchor.clone().add(_v.set(Math.sin(a) * R, 0, Math.cos(a) * R))), 7); });
        const lens = new THREE.Mesh(new THREE.CircleGeometry(3.6, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbafff0).multiplyScalar(1.8), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        const frame = new THREE.Mesh(new THREE.RingGeometry(3.5, 3.9, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc77b3b).multiplyScalar(1.5), transparent: true, opacity: 0, side: THREE.DoubleSide }));
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdfffff).multiplyScalar(3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        for (const m of [lens, frame]) { m.rotation.x = -Math.PI / 2; m.position.copy(anchor).setY(this.ultBaseY + 9); g.scene.add(m); }
        beam.visible = false; g.scene.add(beam); this.rigU = { towers, lens, frame, beam, built: 0 };
        g.fx.duelVisual(lens, ['lens', 0xbafff0], () => lens.material.opacity);
        g.fx.duelVisual(frame, ['lensRing', 0xc77b3b], () => frame.material.opacity);
        g.fx.duelVisual(beam, ['column', 0xdfffff], () => beam.material.opacity);
        audio.ratchet(12); g.cineShot('th_ult2', this);
      }
      const ru = this.rigU;
      ru.towers.forEach((tw, i) => tw.set(THREE.MathUtils.clamp(p * 1.4 - i * 0.08, 0, 1)));
      const lp = THREE.MathUtils.clamp((p - 0.45) / 0.55, 0, 1); (ru.lens.material as THREE.MeshBasicMaterial).opacity = lp * 0.55; (ru.frame.material as THREE.MeshBasicMaterial).opacity = lp; ru.lens.scale.setScalar(0.3 + lp * 0.7); ru.frame.scale.setScalar(0.3 + lp * 0.7); ru.lens.rotation.z += dt * 2; ru.frame.rotation.z -= dt * 1.2;
      for (const tw of ru.towers) if (Math.random() < dt * 30) g.fx.glow.spawn(tw.root.position.x + rnd(-2, 2), tw.root.position.y + 0.2, tw.root.position.z + rnd(-2, 2), 0, rnd(4, 8), 0, 0.5, 0.07, Math.random() < 0.5 ? TEAL : AMB, 0, 1, { kind: P_EMBER, hdr: 2.4 });
      if (Math.random() < dt * 8) audio.ratchet(2);
      if (p > 0.97 && !this.fired.has('u1')) { this.fired.add('u1'); audio.eureka(); g.callout('LẮP RÁP HOÀN TẤT', 'Bốn cuộn Tesla — một thấu kính hội tụ', 'skill', this === g.player ? 'p' : 'b'); g.flash(0.4); }
      pin(0.5 + p * 1.2); g.shake(0.06 + p * 0.1);
    } else if (t < T3) {
      // III: chain — every pillar arcs to the lens and to the foe; all deployed devices fire as well
      pose = merge(torso(0, 0.2), L_SPRING, A_RAISE, { armL: [-2.4, -0.3, 0.3], elbowL: [-0.2, 0, 0] });
      if (!this.fired.has('u2')) { this.fired.add('u2'); this.chain(true); g.slowmo(0.35, 0.5); g.damageNumber(anchor.clone().setY(anchor.y + 4.2), 0, 'info', 'ĐIỆN ÁP: 10⁹ V — KÍCH HOẠT CHUỖI'); audio.thunder(); }
      const ru = this.rigU;
      if (ru) for (let i = 0; i < 4; i++) if (t >= T2 + 0.08 + i * 0.22 && !this.fired.has('a' + i)) {
        this.fired.add('a' + i); const top = ru.towers[i].root.position.clone().setY(this.ultBaseY + 7.3), lensC = anchor.clone().setY(this.ultBaseY + 9);
        this.arc(top, lensC, VIO, 0.12); for (const e of tg) { this.arc(top, e.center(new THREE.Vector3()), TEAL, 0.1); deal(e, 4, 0.1, 0, 'light'); }
        audio.tesla(); audio.ping(); g.shake(0.4); g.fx.ring(top.clone().setY(this.ultBaseY), 2.2, TEAL, 0.3, 0.1);
      }
      if (ru) { (ru.lens.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 30) * 0.15; ru.towers.forEach((tw) => (tw.orb.material as THREE.MeshBasicMaterial).color.copy(hdr(VIO, 2.8 + Math.sin(t * 40) * 0.8))); ru.lens.rotation.z += dt * 6; }
      for (const e of tg) { const y = this.ultHold.height(e); if (y == null) continue; e.pos.y += (y + 1.8 - e.pos.y) * Math.min(1, 6 * dt); e.rig.setTarget(POSE_PINNED); e.rig.body.rotation.z = Math.sin(t * 60) * 0.12; }
    } else if (t < T4) {
      // IV: focus — sunlight through the lens becomes a single column; the foe is released into it
      const ru = this.rigU;
      pose = merge(torso(0, 0.3), L_SPRING, { armR: [-1.6, 0.3, -0.1], armL: [-1.6, -0.3, 0.1], elbowR: [-0.1, 0, 0], elbowL: [-0.1, 0, 0] });
      if (ru) {
        const bt = t - T3; ru.beam.visible = true; const rad = THREE.MathUtils.clamp(bt * 4, 0.1, 1.8) * (1 + Math.sin(t * 50) * 0.08), top = this.ultBaseY + 9;
        ru.beam.position.copy(anchor).setY(this.ultBaseY + top / 2 - 0.0); ru.beam.scale.set(rad, top, rad); (ru.beam.material as THREE.MeshBasicMaterial).opacity = Math.min(0.9, bt * 3);
        g.shake(0.2 + bt * 0.4);
        if (Math.random() < dt * 40) g.fx.glow.spawn(anchor.x + rnd(-1.5, 1.5), this.ultBaseY + 0.2, anchor.z + rnd(-1.5, 1.5), rnd(-2, 2), rnd(4, 10), rnd(-2, 2), 0.5, 0.1, WH, 0, 1, { kind: P_EMBER, hdr: 3 });
        if (bt > 0.1 && !this.fired.has('u3')) {
          this.fired.add('u3'); g.cineShot('th_ultEnd', this); audio.beamFire(1); audio.thunder(); g.flash(1); g.slowmo(0.2, 0.9); g.post.impactFrame(0.1, WH);
          g.callout('PHẢN ỨNG DÂY CHUYỀN', 'Điện – nhiệt – ánh sáng hội tụ vào một điểm', 'ult', this === g.player ? 'p' : 'b');
          if (!g.allyActing) g.enemyFreeze = false; for (const e of tg) this.ultHold.release(e);
          const at = this.groundPoint(anchor.clone());
          g.fx.pillar(at, WH, 1.2, 2.2, 26); g.fx.pillar(at, TEAL, 1.4, 3.4, 22); g.fx.lightning(at.clone(), 20, TEAL); g.fx.ring(at, 9, TEAL, 0.7, 0.08); g.fx.ring(at, 5, WH, 0.6, 0.1); g.fx.crack(at, 6, TEAL); g.fx.debris(at, 24, 0x8a847a); g.fx.smoke(at, 14, 0x888890, 3, 1.6);
          g.world.deform(at.x, at.z, 4.5, 0.6, 6, 'dent'); g.world.blast(at, 12, 14); g.world.tint(at.x, at.z, 8, 0xbfffff, 0.9, 0.012); g.fx.scorch(at, 3.2, 0x1a3a38); g.post.shockAt(at.clone().setY(at.y + 1), 1.4, 1.5, 0.7); g.shake(1.6);
          for (const e of tg) { deal(e, 24, 9, 9, 'launch'); if (e.kind === 'boss') this.strike(e, 150, 8, 6, 'launch', this.dirTo(e).clone(), 'huge', 0.1, 0.8, true); }
        }
        // IV-b: collapse
        if (t > T4 - 0.5) { const f = (T4 - t) / 0.5; ru.towers.forEach((tw) => tw.set(Math.max(0, f))); (ru.lens.material as THREE.MeshBasicMaterial).opacity *= 0.9; (ru.beam.material as THREE.MeshBasicMaterial).opacity *= 0.88; if (!this.fired.has('u4')) { this.fired.add('u4'); audio.shatter(2); for (const tw of ru.towers) { g.fx.debris(tw.root.position, 12, 0x8a847a); g.fx.dustPuff(tw.root.position, 8, 0x9a948a, 2); } } }
      }
    } else {
      this.clearUltRig(); this.state = 'move'; this.invulnT = 0.5; this.fired.clear(); this.ultTargets = []; this.ultHold.clear();
    }
    void ang0; void A_WIDE;
    return pose;
  }
}
const COPPER_GLOW = 0xff9a4a;
