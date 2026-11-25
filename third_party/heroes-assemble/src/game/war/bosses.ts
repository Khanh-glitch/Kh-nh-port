import * as THREE from 'three';
import type { HitInfo } from '../enemy';
import type { Game } from '../game';
import type { Pose } from '../rig';
import { merge, torso, L_STANCE, L_LUNGE, L_WIDE, L_CROUCH, L_TUCK, L_STAND, A_HIGH_R, A_HIGH_L, A_LOW_R, A_LOW_L, A_THRUST_R, A_THRUST_PREP_R, A_OUT, A_CROSS } from '../poses';
import { audio } from '../audio';
import { buildKagetsu, buildColossus, type ColossusModel } from '../kagetsuModel';
import { KST, kagetsuLocomotion } from '../kagetsuMoves';
import { batchRig } from '../scenery';
import { Alien, type SDef } from './aliens';
import { mkKael, mkVreya, mkMorgrath, mkGorrak, quadPose, removeWarObject, type VoxelModel } from './voxel';
import type { WarCampaign } from './campaign';
import { WAR_FINAL_BOSS } from './chapters';

export type BossId = 'kael' | 'vreya' | 'morgrath' | 'gorrak' | 'kagetsu';
interface BMove {
  id: string; name: string; wind: number; dur: number; reach: number; cd: number; ph?: number;
  w: (d: number) => number;
  pw: (t: number) => Pose; pa: (t: number) => Pose;
  begin?: () => void; tick?: (t: number, dt: number) => void; windTick?: (t: number, dt: number) => void; end?: () => void;
}
const MOON = 0xc58bff, BLOOD_MOON = 0xff547e, MOON_GOLD = 0xffd698;
const DOOM_TIME = 9;

/** Same rig and Nguyệt Đao as the playable fighter, with campaign-owned flash materials. */
function mkKagetsuBoss(): VoxelModel {
  const { rig, glaive, aura } = buildKagetsu();
  aura.removeFromParent(); aura.geometry.dispose(); (aura.material as THREE.Material).dispose();
  batchRig(rig);
  rig.gripR.add(glaive.group);
  const materials = new Map<THREE.MeshToonMaterial, THREE.MeshToonMaterial>();
  const body: THREE.Mesh[] = [];
  rig.root.traverse(o => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshToonMaterial)) return;
    const original = o.material;
    let owned = materials.get(original);
    // The joint batches already own their vertex-colored material; the unbatched boxes share player materials.
    if (!owned) { owned = original.vertexColors ? original : original.clone(); materials.set(original, owned); }
    o.material = owned;
    body.push(o);
  });
  return { rig, weapon: glaive.group, mats: [...materials.values()], body, glow: [] };
}

export type GeneralDef = SDef & { title: string; color: number };
const DEFS: Record<BossId, GeneralDef> = {
  kael: { name: 'KAEL', title: 'Huyết Nguyệt Song Đao', kind: 'boss', scale: 1.32, radius: 0.6, hp: 2600, speed: 6.4, poise: 260, mk: mkKael, shadow: true, h: 2.5, color: 0xff3a3a },
  vreya: { name: 'VREYA', title: 'Nữ Hoàng Thương Hư Không', kind: 'boss', scale: 1.36, radius: 0.6, hp: 2900, speed: 5.6, poise: 300, mk: mkVreya, shadow: true, h: 2.6, color: 0xb36bff },
  morgrath: { name: 'MORGRATH', title: 'Hư Linh Đại Pháp Sư', kind: 'boss', scale: 1.4, radius: 0.65, hp: 2700, speed: 4.2, poise: 280, mk: mkMorgrath, shadow: true, h: 2.7, color: 0x5ff0ff },
  gorrak: { name: 'GORRAK', title: 'Cự Phá Thành Trì', kind: 'boss', scale: 2.25, radius: 1.2, hp: 3600, speed: 4.4, poise: 380, mk: mkGorrak, shadow: true, h: 4.2, color: 0xff8a2a },
  kagetsu: { name: WAR_FINAL_BOSS.name.toUpperCase(), title: WAR_FINAL_BOSS.title, kind: 'boss', scale: 3.05, radius: 1.28, hp: 11200, speed: 6.2, poise: 620, mk: mkKagetsuBoss, shadow: true, h: 6.55, color: MOON },
};

const IDLE_BLADES: Pose = merge(torso(-0.3, 0.2), L_STANCE, { armR: [-0.6, 0.3, -0.6], elbowR: [-0.9, 0, 0], handR: [1.2, 0, 0], armL: [-0.6, -0.3, 0.6], elbowL: [-0.9, 0, 0], handL: [1.2, 0, 0] });
const IDLE_SPEAR: Pose = merge(torso(-0.5, 0.1), L_STANCE, { armR: [-0.9, 0.5, -0.2], elbowR: [-0.8, 0, 0], handR: [1.4, 0, 0], armL: [-1.1, -0.4, 0.2], elbowL: [-0.5, 0, 0] });
const IDLE_CAST: Pose = merge(torso(0, -0.05), L_STAND, A_OUT, { armR: [-0.4, 0, -1.0], armL: [-0.4, 0, 1.0], head: [0.1, 0, 0] });
const IDLE_HAMMER: Pose = merge(torso(0, 0.35), L_WIDE, { armR: [-0.5, 0.4, -0.4], elbowR: [-1.0, 0, 0], handR: [1.4, 0, 0], armL: [-0.3, -0.3, 0.5], elbowL: [-0.8, 0, 0] });
const P_WIND_HIGH: Pose = merge(torso(-0.7, -0.1), L_STANCE, A_HIGH_R, A_HIGH_L);
const P_SLASH_LOW: Pose = merge(torso(0.7, 0.6), L_LUNGE, A_LOW_R, A_LOW_L);
const P_SLASH_X: Pose = merge(torso(0.4, 0.5), L_LUNGE, A_CROSS);
const P_THRUST_W: Pose = merge(torso(-0.6, 0.0), L_STANCE, A_THRUST_PREP_R, { armL: [-1.1, -0.4, 0.2] });
const P_THRUST: Pose = merge(torso(0.3, 0.45), L_LUNGE, A_THRUST_R, { armL: [-1.4, -0.3, 0.2], elbowL: [-0.2, 0, 0] });
const P_SPIN: Pose = merge(torso(0, 0.1), L_WIDE, A_OUT);
const P_CAST_UP: Pose = merge(torso(0, -0.4), L_WIDE, A_HIGH_R, A_HIGH_L, { head: [-0.5, 0, 0] });
const P_CAST_FWD: Pose = merge(torso(0, 0.2), L_STANCE, { armR: [-1.5, 0.2, -0.1], elbowR: [0, 0, 0], armL: [-1.5, -0.2, 0.1], elbowL: [0, 0, 0] });
const P_CROUCH: Pose = merge(torso(0, 0.5), L_CROUCH, A_LOW_R, A_LOW_L);
const P_AIR: Pose = merge(torso(0, -0.3), L_TUCK, A_HIGH_R, A_HIGH_L);
const P_GUARD: Pose = merge(torso(-0.2, 0.15), L_STANCE, A_CROSS);
const P_KNEEL: Pose = merge(torso(0, 0.6), { hips: [0.2, 0, 0], thighL: [-1.4, 0, 0.1], kneeL: [1.5, 0, 0], thighR: [0.1, 0, -0.1], kneeR: [1.9, 0, 0], footR: [0.4, 0, 0], armR: [0.2, 0, -0.3], armL: [-0.6, 0, 0.3], head: [0.5, 0, 0], P: [0, -0.45, 0] });

export class General extends Alien {
  bid: string; color: number;
  bphase = 1; maxPhase = 2; thresholds: number[] = [0.5];
  moves: BMove[] = []; cur: BMove | null = null; cds: Record<string, number> = {};
  transT = -1; prefMin = 2; prefMax = 4;
  counterT = 0; barrier = 0; armorBreaks = 0; armored = false;
  doom = 0; doomBar = 0; doomMax = 0; finalT = -1;
  aimP = new THREE.Vector3(); misc = 0;
  speak: (t: string) => void;
  constructor(bid: string, war: WarCampaign, pos: THREE.Vector3, d: GeneralDef) {
    super('general', war, pos, { ...d, hp: Math.round(d.hp * war.bossHp()) });
    this.bid = bid; this.color = d.color; this.label = d.name; this.title = d.title; this.isBoss = true;
    this.maxHp = this.hp = Math.round(d.hp * war.bossHp());
    this.atkCd = 1.2; this.stunImmune = true;
    this.speak = (t) => war.bossSay(this, t);
  }
  idlePose(): Pose { return IDLE_BLADES; }
  locoPose(sp: number, base: Pose): Pose { return merge(super.locoPose(sp, base), { armR: this.idlePose().armR ?? [0, 0, 0], armL: this.idlePose().armL ?? [0, 0, 0], elbowR: [-0.9, 0, 0], elbowL: [-0.9, 0, 0] }); }
  get pct() { return this.hp / this.maxHp; }
  get invulnT() { return this.cine || this.transT >= 0 ? 1 : super.invulnT; }
  threat(px: THREE.Vector3): number {
    if (!this.alive || !this.cur || this.frozen || this.invulnT > 0 || Math.abs(px.y - this.pos.y) > 4) return Infinity;
    const d = Math.hypot(px.x - this.pos.x, px.z - this.pos.z) - this.radius;
    if (this.state === 'windup' && d < this.cur.reach + 1.5) return this.cur.wind - this.st;
    if (this.state === 'attack' && this.st < 0.1 && d < this.cur.reach + 0.8) return 0.06;
    return Infinity;
  }
  private resist(damage: number, g: Game, pierceBarrier = false) {
    let dm = damage;
    if (this.barrier > 0) {
      const absorbed = Math.min(this.barrier, dm * (pierceBarrier ? 0.425 : 0.85));
      this.barrier -= absorbed; dm -= absorbed;
      g.fx.sparks(this.center(), 5, 0x5ff0ff, 6);
      if (this.barrier <= 0) {
        g.callout('PHÁ HƯ KÍNH!', 'Kết giới sụp đổ', 'break');
        this.war.wfx.dome(this.pos, 3, 0x5ff0ff, 0.5); audio.clang();
      }
    }
    if (this.armored) dm *= 0.5;
    else if (this.armorBreaks >= 3) dm *= 1.25;
    if (this.doom > 0) {
      this.doomBar = Math.max(0, this.doomBar - dm);
      g.fx.sparks(this.center().setY(this.pos.y + 5), 4, 0xffffff, 6);
      if (this.doomBar <= 0) this.doomBroken(g);
      return null; // The seal absorbs the whole hit, even the hit that breaks it.
    }
    return dm;
  }
  protected damageAmount(damage: number, g: Game, minimum = 0) {
    const actual = super.damageAmount(damage, g, minimum);
    // A large hit or a damage-over-time tick must not skip a story phase or the Doom Seal.
    if (this.doom > 0) return 0;
    const threshold = this.thresholds[this.bphase - 1];
    return threshold === undefined ? actual : Math.min(actual, Math.max(0, this.hp - Math.floor(this.maxHp * threshold)));
  }
  private maybeAdvance(g: Game) {
    const threshold = this.thresholds[this.bphase - 1];
    if (threshold !== undefined && this.hp <= Math.floor(this.maxHp * threshold) && this.alive) this.startTransition(g);
  }
  takeHit(h: HitInfo, g: Game): boolean {
    if (!this.alive) return false;
    if (this.invulnT > 0) { g.fx.sparks(this.center(), 4, this.color, 5); return false; }
    if (this.counterT > 0 && h.by === g.player) { this.counterT = 0; this.onCountered(g); return false; }
    const prevPoiseState = this.state;
    const dmg = this.resist(h.dmg, g, h.react === 'launch' || h.react === 'slam');
    if (dmg === null) return true;
    const hit = super.takeHit({ ...h, dmg: Math.max(1, Math.round(dmg)) }, g);
    if (this.state === 'stagger' && prevPoiseState !== 'stagger') { this.clearMove(); this.onBreak(g); }
    this.maybeAdvance(g);
    return hit;
  }
  dot(damage: number, g: Game, dir: THREE.Vector3) {
    if (!this.alive || this.invulnT > 0) return 0;
    const dmg = this.resist(damage, g);
    if (dmg === null) return 0;
    const dealt = super.dot(dmg, g, dir);
    this.maybeAdvance(g);
    return dealt;
  }
  onBreak(_g: Game) { if (this.armored) { this.armorBreaks++; if (this.armorBreaks >= 3) { this.armored = false; this.war.g.callout('VỠ GIÁP!', `${this.label} mất lớp giáp — sát thương ×1.25`, 'break'); this.war.wfx.shatter(this.center(), new THREE.Vector3(2, 3, 2), [0x4b4a58, 0x33323e, 0xff8a2a], 30, 8, 7); } } }
  protected clearMove() {
    this.cur?.end?.(); this.cur = null;
    this.clearTeles(); this.mark.visible = false; this.keepMomentum = false;
  }
  die(dir: THREE.Vector3, g: Game, h?: HitInfo) {
    this.clearMove();
    super.die(dir, g, h);
  }
  onCountered(g: Game) {
    const t = this.tgt;
    g.callout('PHẢN ĐÒN!', `${this.label} đọc được đòn đánh của ngươi`, 'break', 'b');
    audio.clang(); g.hitstop(0.08); this.war.wfx.fx.clash(this.center(), this.war.theme(this.color), this.war.theme(0xffffff));
    if (t) { this.war.blinkTo(this, t.pos.clone().addScaledVector(this.dirT().clone(), -1.6)); this.face(t.pos, 1, 100); }
    this.cur = this.moves.find((m) => m.id === 'counterHit') ?? null;
    if (this.cur) { this.setState('attack'); this.hitThisAttack = false; this.cur.begin?.(); }
  }
  startTransition(g: Game) {
    this.bphase++; this.transT = 0; this.clearMove(); this.setState('chase'); this.vel.set(0, 0, 0);
    this.war.bossPhase(this, this.bphase);
    g.slowmo(0.3, 1.0);
  }
  doomBroken(_g: Game) { /* implemented by the final boss */ }

  update(dt: number, g: Game) {
    if (this.holdPose(dt, g)) { this.tickStatus(dt); return; }
    for (const k in this.cds) this.cds[k] -= dt;
    this.counterT -= dt;
    if (this.transT >= 0) {
      this.tickStatus(dt);
      this.transT += dt;
      this.st += dt;
      const rig = this.model.rig;
      rig.setTarget(this.transT < 1.2 ? P_KNEEL : P_CAST_UP); rig.update(dt, 6);
      this.root.rotation.y = this.yaw;
      if (Math.random() < 0.6) g.fx.aura(this.pos, this.color, 2, this.height);
      if (this.transT >= 1.2 && this.transT - dt < 1.2) { this.war.wfx.dome(this.pos, 9, this.color, 0.7); g.fx.ring(this.pos, 12, this.color, 0.8); this.war.shakeAt(this.pos, 1); audio.thunder(); this.war.aoe(this.pos, 6, 10, this, true); }
      if (this.transT > 2.4) { this.transT = -1; this.atkCd = 0.4; }
      this.syncAux(g);
      return;
    }
    super.update(dt, g);
  }

  think(dt: number, g: Game, move: THREE.Vector3): { pose: Pose; rate?: number; move: boolean } {
    const t = this.ensureTarget();
    const idle = this.idlePose();
    if (!t) return { pose: idle, move: false };
    const d = this.distT();
    const m = this.cur;
    if (this.state === 'windup' && m) {
      m.windTick?.(this.st, dt);
      if (this.st >= m.wind) { this.setState('attack'); this.hitThisAttack = false; this.mark.visible = false; m.begin?.(); }
      return { pose: m.pw(this.st), rate: 12, move: false };
    }
    if (this.state === 'attack' && m) {
      m.tick?.(this.st, dt);
      if (this.pos.y > 0.05) this.vel.y = 0;
      if (this.st >= m.dur) { m.end?.(); this.setState('recover'); this.keepMomentum = false; this.clearTeles(); }
      return { pose: m.pa(this.st), rate: 18, move: false };
    }
    if (this.state === 'recover') { if (this.st > (this.bphase >= 3 ? 0.25 : 0.45)) { this.cur = null; this.setState('chase'); this.atkCd = (this.bphase >= 2 ? 0.35 : 0.65) + Math.random() * 0.5; } return { pose: m ? m.pa(9) : idle, rate: 6, move: false }; }
    // positioning: keep preferred range, strafe
    const dir = this.dirT();
    if (d > this.prefMax) this.seek(t.pos, move, 1);
    else if (d < this.prefMin) move.copy(dir).negate().multiplyScalar(0.8);
    else move.set(-dir.z, 0, dir.x).multiplyScalar(this.circleDir * 0.6);
    if (Math.random() < dt * 0.4) this.circleDir *= -1;
    this.face(t.pos, dt, 7);
    this.atkCd -= dt;
    if (this.atkCd <= 0) this.choose(d, g);
    return { pose: idle, move: true };
  }
  choose(d: number, _g: Game) {
    const opts = this.moves.filter((mv) => (mv.ph ?? 1) <= this.bphase && (this.cds[mv.id] ?? 0) <= 0 && mv.id !== 'counterHit');
    let tot = 0; const ws = opts.map((mv) => { const w = Math.max(0, mv.w(d)); tot += w; return w; });
    if (tot <= 0) { this.atkCd = 0.3; return; }
    let r = Math.random() * tot;
    let pick = opts[0];
    for (let i = 0; i < opts.length; i++) { r -= ws[i]; if (r <= 0) { pick = opts[i]; break; } }
    this.run(pick);
  }
  run(mv: BMove) {
    this.cur = mv; this.cds[mv.id] = mv.cd;
    this.atkWind = mv.wind; this.atkReach = mv.reach;
    this.setState('windup'); this.hitSet.clear(); this.hitThisAttack = false; this.mark.visible = true;
    if (mv.name) this.war.g.callout(mv.name, `${this.label} · ${this.title}`, 'normal', 'b');
    this.aimP.copy(this.tgt?.pos ?? this.pos);
  }
  // ---- helpers
  slash(r = 3, col = this.color, roll = 0) { this.war.g.fx.slash(this.pos, this.yaw, { roll, a0: -100, a1: 100, r, w: 1.1 }, 1.4, this.scale * 0.7, { power: 0.9, theme: this.war.theme(col) }); audio.swing(1.3); }
  dashFwd(dist: number) { const fw = this.fw().clone(); const from = this.pos.clone(); this.pos.addScaledVector(fw, dist); this.war.g.world.collide(this.pos, this.radius); this.war.g.fx.dashLine(from, this.pos, this.war.theme(this.color)); }
  aimFace() { if (this.tgt) this.face(this.tgt.pos, 1, 100); }
  tele(r: number, at?: THREE.Vector3, dur?: number) { this.teles.push(this.war.wfx.telegraph(at ?? this.pos, r, dur ?? this.atkWind, 0xff3a5a)); }
  ltele(len: number, w: number, dur?: number) { this.teles.push(this.war.wfx.lineTele(this.pos, this.fw().clone(), len, w, dur ?? this.atkWind, 0xff3a5a)); }
}

// =====================================================================================
// KAEL — twin crimson blades: dash combos, whirlwind, crescent waves, phantom steps, counters
// =====================================================================================
export class Kael extends General {
  constructor(war: WarCampaign, pos: THREE.Vector3) {
    super('kael', war, pos, DEFS.kael);
    this.prefMin = 1.5; this.prefMax = 4;
    const W = this.war;
    this.moves = [
      { id: 'twin', name: 'Song Nguyệt Liên Trảm', wind: 0.4, dur: 1.0, reach: 4, cd: 2.5, w: (d) => d < 6 ? 3 : 0.5, pw: () => P_WIND_HIGH, pa: (t) => (Math.floor(t / 0.32) % 2 ? P_SLASH_X : P_SLASH_LOW),
        windTick: () => this.aimFace(),
        tick: (t) => { const k = Math.floor((t + 0.0001) / 0.32); if (k < 3 && !this.hitSet.has(this.fakeF(k))) { this.hitSet.add(this.fakeF(k)); this.aimFace(); this.dashFwd(Math.min(3.2, Math.max(0, this.distT() - 0.6))); this.slash(3, 0xff3a3a, (k - 1) * 0.6); W.meleeHit(this, 3, 75, 13, k === 2); } } },
      { id: 'spin', name: 'Huyết Toàn Phong', wind: 0.55, dur: 1.3, reach: 4, cd: 6, w: (d) => d < 5 ? 1.6 : 0.3, pw: () => P_CROUCH, pa: () => P_SPIN,
        windTick: (t, dt) => { if (t <= dt) this.tele(4); },
        begin: () => { this.spinV = 30; this.tickT = 0; },
        tick: (_t, dt) => { this.spinV = 30; if (this.tgt) { const dd = this.dirT(); this.pos.addScaledVector(dd, dt * 3.5); } this.tickT -= dt; if (this.tickT <= 0) { this.tickT = 0.16; W.aoe(this.pos, 3.6, 7, this, false); this.slash(3.4, 0xff3a3a, Math.random()); } } },
      { id: 'wave', name: 'Nguyệt Nha Phi Trảm', wind: 0.45, dur: 0.5, reach: 16, cd: 4.5, w: (d) => d > 5 ? 2.2 : 0.4, pw: () => P_WIND_HIGH, pa: () => P_SLASH_X,
        windTick: () => this.aimFace(),
        begin: () => { const fw = this.fw().clone(); for (const a of [-0.32, 0, 0.32]) W.fireBolt(this.center().setY(1.3), fw.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a), this, 15, 21, 'crescent'); this.slash(2.4); } },
      { id: 'phantom', name: 'Ảo Ảnh Bộ', wind: 0.3, dur: 0.55, reach: 3, cd: 5, w: (d) => (d > 6 ? 1.8 : 0.4) + W.trk.far * 3 + W.trk.dodges * 0.4, pw: () => P_CROUCH, pa: () => P_SLASH_LOW,
        windTick: (t, dt) => { if (t <= dt) W.g.fx.ghost(this.root, 0xff3a3a, 0.4, 0.6); },
        begin: () => { const t = this.tgt; if (t) { const fwT = t.fk === 'player' ? W.g.player.facing() : this.dirT().clone().negate(); W.blinkTo(this, t.pos.clone().addScaledVector(fwT, -1.8)); this.aimFace(); } },
        tick: (t) => { if (t > 0.22 && !this.hitThisAttack) { this.hitThisAttack = true; this.slash(3); W.meleeHit(this, 3, 100, 18, true); } } },
      { id: 'counter', name: '', wind: 0.05, dur: 0.95, reach: 0, cd: 7, w: () => W.trk.spam > 5 ? 4 : 0, pw: () => P_GUARD, pa: () => P_GUARD,
        begin: () => { this.counterT = 0.9; W.g.fx.runeCircle(() => this.pos, 0.9, 0xff3a3a, 1.6); W.g.damageNumber(this.center().setY(this.pos.y + 3), 0, 'info', 'THẾ PHẢN KÍCH'); } },
      { id: 'counterHit', name: 'Phản Nguyệt', wind: 0, dur: 0.45, reach: 3, cd: 0, w: () => 0, pw: () => P_GUARD, pa: () => P_SLASH_X,
        begin: () => { this.slash(3.4); W.meleeHit(this, 3.4, 140, 20, true); } },
      { id: 'bloodmoon', name: 'Huyết Nguyệt Thiên Trảm', wind: 1.1, dur: 1.4, reach: 12, cd: 11, ph: 2, w: () => 2.4, pw: () => P_CAST_UP, pa: () => P_SLASH_LOW,
        windTick: (t, dt) => { if (t <= dt && this.tgt) { this.misc = Math.random() * 6; for (let i = 0; i < 4; i++) { const a = this.misc + (i / 4) * Math.PI; const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); const from = this.tgt.pos.clone().addScaledVector(dir, -9); this.teles.push(W.wfx.lineTele(from, dir, 18, 2.2, 1.1 + i * 0.22, 0xff2a2a)); } } },
        tick: (t) => { const k = Math.floor(t / 0.22); if (k < 4 && !this.hitSet.has(this.fakeF(k)) && this.tgt) { this.hitSet.add(this.fakeF(k)); const a = this.misc + (k / 4) * Math.PI; const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); const from = this.aimP.clone().addScaledVector(dir, -9); W.line(from, dir, 18, 2.2, 16, this, true); W.g.fx.dashLine(from, from.clone().addScaledVector(dir, 18), W.theme(0xff2a2a)); W.g.fx.slash(from.clone().addScaledVector(dir, 9), Math.atan2(dir.x, dir.z), { roll: 0, a0: -60, a1: 60, r: 3, w: 1.4 }, 1.2, 1.4, { power: 1, theme: W.theme(0xff2a2a) }); audio.swing(1.5); } } },
    ];
  }
  private fakes: { fk: 'objective'; pos: THREE.Vector3; radius: number; alive: boolean; weight: number; hurt: () => boolean }[] = [];
  /** unique markers so multi-hit moves can use hitSet as "fired" flags */
  fakeF(k: number) { while (this.fakes.length <= k) this.fakes.push({ fk: 'objective', pos: new THREE.Vector3(), radius: 0, alive: false, weight: 0, hurt: () => false }); return this.fakes[k]; }
}

// =====================================================================================
// VREYA — void glaive: long lunges, sweeps, javelin, vaulting slam, spear rain, hunting packs
// =====================================================================================
export class Vreya extends General {
  constructor(war: WarCampaign, pos: THREE.Vector3) {
    super('vreya', war, pos, DEFS.vreya);
    this.prefMin = 4; this.prefMax = 8;
    const W = this.war;
    this.moves = [
      { id: 'lunge', name: 'Hư Không Đột Thích', wind: 0.55, dur: 0.5, reach: 10, cd: 3, w: (d) => d > 3 && d < 11 ? 2.5 : 0.6, pw: () => P_THRUST_W, pa: () => P_THRUST,
        windTick: (t, dt) => { this.aimFace(); if (t <= dt) this.ltele(10, 1.8); },
        begin: () => { const from = this.pos.clone(); this.dashFwd(9); W.line(from, this.fw().clone(), 10, 1.8, 18, this, true); W.g.fx.thrust(from, this.yaw, 10, 0xb36bff, 1.4, 0.9); audio.thrust(0.4, 0.4); } },
      { id: 'sweep', name: 'Bán Nguyệt Hoành Tảo', wind: 0.5, dur: 0.45, reach: 4.5, cd: 3, w: (d) => d < 4.5 ? 3 : 0.2, pw: () => merge(P_SPIN, { armR: [0, 1.2, -1.2] }), pa: () => P_SPIN,
        windTick: (t, dt) => { if (t <= dt) this.tele(4.6); },
        begin: () => { this.spinV = 14; W.aoe(this.pos, 4.6, 16, this, true); this.slash(4.4, 0xb36bff); } },
      { id: 'javelin', name: 'Phi Thương Hư Không', wind: 0.6, dur: 0.7, reach: 30, cd: 5, w: (d) => d > 7 ? 2.6 : 0.3, pw: () => merge(P_WIND_HIGH, { armL: [-1.3, -0.3, 0.2] }), pa: () => P_THRUST,
        windTick: () => this.aimFace(),
        begin: () => { this.vm.weapon.visible = false; W.fireBolt(this.center().setY(1.8), this.fw().clone(), this, 18, 30, 'javelin'); },
        end: () => { this.vm.weapon.visible = true; W.g.fx.sparks(this.vm.weapon.getWorldPosition(new THREE.Vector3()), 8, 0xb36bff, 5); } },
      { id: 'vault', name: 'Thiên Giáng Thương', wind: 0.45, dur: 1.25, reach: 5, cd: 6, w: (d) => 1.2 + (d > 6 ? 1 : 0) + W.trk.air * 2, pw: () => P_CROUCH, pa: (t) => (t < 0.9 ? P_AIR : P_THRUST),
        begin: () => { this.aimP.copy(this.tgt?.pos ?? this.pos); this.teles.push(W.wfx.telegraph(this.aimP, 4.6, 1.0)); this.misc = 0; W.g.fx.dustPuff(this.pos, 10); audio.jump(); },
        tick: (t) => { const k = Math.min(1, t / 0.95); this.pos.x += (this.aimP.x - this.pos.x) * 0.08; this.pos.z += (this.aimP.z - this.pos.z) * 0.08; this.pos.y = Math.sin(k * Math.PI) * 8; if (t >= 0.95 && !this.hitThisAttack) { this.hitThisAttack = true; this.pos.y = 0; W.aoe(this.pos, 4.6, 24, this, true); W.g.fx.ring(this.pos, 6, 0xb36bff, 0.6); W.g.fx.crack(this.pos, 3.5, 0xb36bff); W.shakeAt(this.pos, 0.9); audio.boom(); W.bfBlast(this.pos, 5, 40); } } },
      { id: 'rain', name: 'Vạn Thương Vũ', wind: 0.8, dur: 1.8, reach: 12, cd: 9, w: () => 1.4 + this.bphase * 0.5, pw: () => P_CAST_UP, pa: () => P_CAST_UP,
        begin: () => { this.misc = 0; this.tickT = 0; },
        tick: (_t, dt) => { this.tickT -= dt; const n = this.bphase >= 2 ? 16 : 10; if (this.tickT <= 0 && this.misc < n && this.tgt) { this.tickT = 1.6 / n; this.misc++; const p = this.tgt.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 10, 0, (Math.random() - 0.5) * 10)); if (this.misc % 3 === 0) p.copy(this.tgt.pos); W.fireShell(p.clone().setY(18), p, this, 12, 0.85, 1.9, 'spear'); } } },
      { id: 'pack', name: 'Bầy Săn Hư Không', wind: 0.6, dur: 0.4, reach: 0, cd: 18, w: () => (W.canSpawn(4) ? 1.2 : 0), pw: () => P_CAST_UP, pa: () => P_CAST_UP,
        begin: () => { W.summon(this.pos.clone().addScaledVector(this.fw(), -3), 3, ['raider', 'raider', 'raider']); this.speak('Bầy săn — xé xác chúng!'); } },
    ];
  }
  idlePose() { return IDLE_SPEAR; }
}

// =====================================================================================
// MORGRATH — four-armed archon: telekinetic debris, gravity wells, homing souls, barrier, boulder crush
// =====================================================================================
export class Morgrath extends General {
  rocks: THREE.Mesh[] = [];
  constructor(war: WarCampaign, pos: THREE.Vector3) {
    super('morgrath', war, pos, DEFS.morgrath);
    this.prefMin = 8; this.prefMax = 14;
    const W = this.war;
    this.moves = [
      { id: 'debris', name: 'Thạch Vân Trịch', wind: 0.9, dur: 1.2, reach: 25, cd: 4, w: (d) => d > 5 ? 2.4 : 0.8, pw: () => P_CAST_UP, pa: () => P_CAST_FWD,
        windTick: (t, dt) => { if (t <= dt) this.liftRocks(3, 1.2); this.rocks.forEach((r, i) => { r.position.y += dt * 3; r.position.x += Math.cos(t * 3 + i) * dt; r.rotation.x += dt * 3; }); },
        tick: (t) => { const k = Math.floor(t / 0.3); if (k < this.rocks.length && !this.hitSet.has(this.fakeF(k)) && this.tgt) { this.hitSet.add(this.fakeF(k)); const r = this.rocks[k]; r.visible = false; const dir = this.tgt.pos.clone().setY(1).sub(r.position).setY(0).normalize(); W.fireBolt(r.position.clone(), dir, this, 16, 22, 'rock'); } },
        end: () => this.dropRocks() },
      { id: 'well', name: 'Hấp Lực Hư Không', wind: 0.5, dur: 1.6, reach: 8, cd: 7, w: () => 1.6 + W.trk.far * 2, pw: () => P_CAST_FWD, pa: () => P_CAST_FWD,
        begin: () => { this.aimP.copy(this.tgt?.pos ?? this.pos); this.teles.push(W.wfx.telegraph(this.aimP, 6, 1.5, 0x5ff0ff)); this.tickT = 0; },
        tick: (t, dt) => { W.pull(this.aimP, 9, 6.5, dt); if (Math.random() < 0.6) W.g.fx.chargeIn(this.aimP.clone().setY(1), 0x5ff0ff, 2, 6); if (t > 1.5 && !this.hitThisAttack) { this.hitThisAttack = true; W.aoe(this.aimP, 6, 22, this, true); W.wfx.explosion(this.aimP.clone().setY(1), 1.6, 0x5ff0ff, { scorch: true }); W.shakeAt(this.aimP, 0.7); audio.riftOpen(1); } } },
      { id: 'orbs', name: 'Linh Cầu Truy Hồn', wind: 0.6, dur: 0.8, reach: 20, cd: 5, w: () => 1.8, pw: () => P_CAST_UP, pa: () => P_CAST_FWD,
        begin: () => { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; W.fireBolt(this.center().setY(2.6).add(new THREE.Vector3(Math.cos(a), 0, Math.sin(a))), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), this, 10, 8.5, 'orb', this.tgt ?? undefined); } audio.riftOpen(0.6); } },
      { id: 'blink', name: 'Huyễn Ảnh Độn', wind: 0.15, dur: 0.6, reach: 0, cd: 4, w: (d) => d < 4 ? 6 : 0, pw: () => P_CAST_UP, pa: () => P_CAST_FWD,
        begin: () => { for (let i = 0; i < 3; i++) W.g.fx.ghost(this.root, 0x5ff0ff, 0.6 + i * 0.1, 0.5); W.blink(this, this.dirT().clone().negate().applyAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * 1.6), 11); if (this.tgt) for (let i = 0; i < 2; i++) W.fireBolt(this.center().setY(2), this.dirT().clone(), this, 9, 10, 'orb', this.tgt); } },
      { id: 'barrier', name: 'Hư Kính Kết Giới', wind: 0.4, dur: 0.5, reach: 0, cd: 14, w: () => (this.barrier <= 0 ? 1.4 : 0), pw: () => P_CAST_UP, pa: () => P_CAST_UP,
        begin: () => { this.barrier = 180 + this.bphase * 60; W.wfx.dome(this.pos, 3.2, 0x5ff0ff, 0.8); W.g.damageNumber(this.center().setY(this.pos.y + 3.5), 0, 'info', 'HƯ KÍNH KẾT GIỚI'); } },
      { id: 'crush', name: 'Thiên Thạch Cự Áp', wind: 1.7, dur: 0.5, reach: 6, cd: 12, ph: 2, w: () => 2.5, pw: () => P_CAST_UP, pa: () => P_CAST_FWD,
        windTick: (t, dt) => { if (t <= dt) { this.aimP.copy(this.tgt?.pos ?? this.pos); this.teles.push(W.wfx.telegraph(this.aimP, 6.5, 1.7, 0x5ff0ff)); this.liftRocks(1, 4.5, this.aimP); } const r = this.rocks[0]; if (r) { r.position.lerp(this.aimP.clone().setY(9), dt * 3); r.rotation.y += dt; } },
        begin: () => { this.dropRocks(); W.fireShell(this.aimP.clone().setY(9), this.aimP, this, 34, 0.3, 6.5, 'meteor'); } },
    ];
  }
  idlePose() { return IDLE_CAST; }
  liftRocks(n: number, size: number, at?: THREE.Vector3) {
    this.dropRocks();
    for (let i = 0; i < n; i++) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.8, size), new THREE.MeshToonMaterial({ color: 0x6a5a4c }));
      const a = (i / n) * Math.PI * 2;
      const p = at ? at.clone().setY(0.5) : this.pos.clone().add(new THREE.Vector3(Math.cos(a) * 2.5, 0.3, Math.sin(a) * 2.5));
      r.position.copy(p); r.castShadow = true;
      this.war.wfx.group.add(r); this.rocks.push(r);
      this.war.g.fx.debris(p, 8); this.war.g.fx.ring(p, 1.5 * size, 0x5ff0ff, 0.4);
    }
  }
  dropRocks() { this.rocks.forEach(removeWarObject); this.rocks = []; }
  dispose(scene: THREE.Scene) { this.dropRocks(); super.dispose(scene); }
  update(dt: number, g: Game) { this.hover = 1.4 + Math.sin(this.phase * 1.7) * 0.2; super.update(dt, g); if (this.barrier > 0 && Math.random() < 0.15) this.war.wfx.dome(this.pos, 2.6, 0x5ff0ff, 0.3); if (!this.alive) this.dropRocks(); }
  private fakes: { fk: 'objective'; pos: THREE.Vector3; radius: number; alive: boolean; weight: number; hurt: () => boolean }[] = [];
  fakeF(k: number) { while (this.fakes.length <= k) this.fakes.push({ fk: 'objective', pos: new THREE.Vector3(), radius: 0, alive: false, weight: 0, hurt: () => false }); return this.fakes[k]; }
}

// =====================================================================================
// GORRAK — siege colossus: armoured, fissure smashes, spin sweeps, structure-wrecking charges, grabs
// =====================================================================================
export class Gorrak extends General {
  grabbed = false;
  constructor(war: WarCampaign, pos: THREE.Vector3) {
    super('gorrak', war, pos, DEFS.gorrak);
    this.prefMin = 0; this.prefMax = 3.5; this.armored = true;
    const W = this.war;
    this.moves = [
      { id: 'smash', name: 'Địa Chấn Chùy', wind: 0.9, dur: 0.7, reach: 15, cd: 3.5, w: (d) => d < 12 ? 2.4 : 0.5, pw: () => P_WIND_HIGH, pa: () => P_SLASH_LOW,
        windTick: (t, dt) => { if (t < 0.5) this.aimFace(); if (t <= dt) this.ltele(15, 2.6); },
        begin: () => { const fw = this.fw().clone(); W.line(this.pos, fw, 15, 2.6, 22, this, true); for (let i = 1; i <= 6; i++) { const p = this.pos.clone().addScaledVector(fw, i * 2.4); W.g.fx.crack(p, 2, 0xff8a2a); W.g.fx.debris(p, 6); W.bfBlast(p, 2.5, 30); } W.shakeAt(this.pos, 1); audio.boom(); audio.stomp(); } },
      { id: 'sweep', name: 'Hoành Tảo Thiên Quân', wind: 0.7, dur: 0.6, reach: 5, cd: 4, w: (d) => d < 5 ? 2.6 : 0, pw: () => merge(P_SPIN, { armR: [0, 1.4, -1.0] }), pa: () => P_SPIN,
        windTick: (t, dt) => { if (t <= dt) this.tele(5.2); },
        begin: () => { this.spinV = 16; W.aoe(this.pos, 5.2, 20, this, true); this.slash(5, 0xff8a2a); W.bfBlast(this.pos, 6, 40); } },
      { id: 'charge', name: 'Phá Thành Xung', wind: 0.8, dur: 1.1, reach: 4, cd: 7, w: (d) => d > 7 ? 2.6 : 0.2, pw: () => merge(P_CROUCH, { armR: [0.6, 0, -0.4] }), pa: () => merge(P_THRUST, { armR: [0.8, 0, -0.4] }),
        windTick: (t, dt) => { this.aimFace(); this.aimDir.copy(this.fw()); if (t <= dt) this.ltele(20, 3.2); },
        begin: () => { this.keepMomentum = true; },
        tick: (t) => { if (t < 0.95) { this.vel.x = this.aimDir.x * 19; this.vel.z = this.aimDir.z * 19; W.sweepHit(this, this.radius + 1.3, 24, true); W.bfBlast(this.pos.clone().addScaledVector(this.aimDir, 2), 3.5, 300); if (Math.random() < 0.5) W.wfx.smokePuff(this.pos, 1, 1.4, 0x6a5e56, 1); } else this.vel.multiplyScalar(0.8); } },
      { id: 'grab', name: 'Thiết Thủ Cầm Nã', wind: 0.45, dur: 1.4, reach: 2.6, cd: 8, w: (d) => (d < 2.6 && this.tgt?.fk === 'player' ? 3 : 0), pw: () => P_CAST_FWD, pa: (t) => (t < 0.9 ? merge(P_CAST_UP, { armL: [-0.4, 0, 0.6] }) : P_SLASH_LOW),
        begin: () => { const pl = W.g.player; if (this.tgt?.fk === 'player' && this.distT() < 3 && pl.invulnT <= 0 && pl.state !== 'dodge' && pl.state !== 'ult') { this.grabbed = true; pl.frozen = true; W.g.callout('BỊ TÓM!', 'Gorrak nhấc bổng ngươi lên', 'break', 'b'); audio.hurt(); } },
        tick: (t) => { const pl = W.g.player; if (this.grabbed) { const hand = this.vm.rig.j.handR.getWorldPosition(new THREE.Vector3()); pl.pos.set(hand.x, Math.max(0.5, hand.y - 1.2), hand.z); if (t > 0.9) { this.grabbed = false; pl.frozen = false; const dir = this.fw().clone(); pl.pos.y = 1.5; pl.takeHit(26, dir, true, this); pl.vel.set(dir.x * 16, 9, dir.z * 16); W.shakeAt(pl.pos, 0.8); audio.boom(); } } },
        end: () => { if (this.grabbed) { this.grabbed = false; W.g.player.frozen = false; } } },
      { id: 'boulder', name: 'Liệt Thạch Trịch', wind: 0.9, dur: 0.5, reach: 30, cd: 6, w: (d) => d > 9 ? 2.2 + W.trk.far * 2 : 0, pw: () => P_CROUCH, pa: () => P_CAST_FWD,
        windTick: (t, dt) => { this.aimFace(); if (t <= dt) W.g.fx.debris(this.pos, 16); },
        begin: () => { W.fireBolt(this.center().setY(3), this.fw().clone(), this, 22, 20, 'rock', undefined, 2.2); } },
      { id: 'quake', name: 'Thiên Băng Địa Liệt', wind: 1.0, dur: 1.2, reach: 14, cd: 10, ph: 2, w: () => 2.4, pw: () => P_CROUCH, pa: (t) => (t < 0.6 ? P_AIR : P_SLASH_LOW),
        begin: () => { this.misc = Math.random() * 6; for (let i = 0; i < 3; i++) { const a = this.misc + (i / 3) * Math.PI * 2; this.teles.push(W.wfx.lineTele(this.pos, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), 14, 2.6, 0.6)); } audio.jump(); },
        tick: (t) => { this.pos.y = t < 0.6 ? Math.sin((t / 0.6) * Math.PI) * 4 : 0; if (t >= 0.6 && !this.hitThisAttack) { this.hitThisAttack = true; this.pos.y = 0; W.aoe(this.pos, 5, 24, this, true); for (let i = 0; i < 3; i++) { const a = this.misc + (i / 3) * Math.PI * 2; const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); W.line(this.pos, dir, 14, 2.6, 20, this, true); for (let k = 1; k < 6; k++) W.g.fx.crack(this.pos.clone().addScaledVector(dir, k * 2.6), 1.8, 0xff5a1a); } W.g.fx.ring(this.pos, 12, 0xff8a2a, 0.7); W.shakeAt(this.pos, 1.3); audio.boom(); audio.stomp(); W.bfBlast(this.pos, 10, 80); } } },
    ];
  }
  idlePose() { return IDLE_HAMMER; }
  update(dt: number, g: Game) {
    if (this.grabbed && (this.state !== 'attack' || this.cur?.id !== 'grab' || !this.alive)) { this.grabbed = false; g.player.frozen = false; g.player.pos.y = Math.max(g.player.pos.y, 0.5); }
    super.update(dt, g);
  }
}

// =====================================================================================
// MADORA · NGUYỆT ẢNH VÔ CỰC — Chapter VI only. The playable kit is unchanged.
// =====================================================================================
export class AscendedKagetsu extends General {
  private echoes: THREE.Group[] = [];
  private echoMat = new THREE.MeshBasicMaterial({ color: MOON, transparent: true, opacity: 0.33, depthWrite: false, blending: THREE.AdditiveBlending });
  private colossus: ColossusModel | null = null;

  constructor(war: WarCampaign, pos: THREE.Vector3) {
    super('kagetsu', war, pos, DEFS.kagetsu);
    this.maxPhase = 4; this.thresholds = [0.7, 0.35, 0.12]; this.prefMin = 1.6; this.prefMax = 5.6;
    const W = this.war;
    const ring = (at: THREE.Vector3, r: number, t: number) => this.teles.push(W.wfx.telegraph(at, r, t, 0xff4989));
    const impact = (at: THREE.Vector3, r: number, dmg: number, col = MOON) => {
      W.aoe(at, r, dmg, this, true);
      W.g.fx.ring(at, r, col, 0.55); W.g.fx.crack(at, r * 0.72, col);
      W.shakeAt(at, 0.7); audio.boom();
    };
    this.moves = [
      { id: 'moon-chain', name: 'Nguyệt Đao · Song Trảm', wind: 0.65, dur: 1.05, reach: 5.7, cd: 2.9,
        w: d => d < 5.7 ? 3.6 : 0, pw: () => P_WIND_HIGH, pa: t => t < 0.42 ? P_SLASH_LOW : P_SLASH_X,
        windTick: (t, dt) => { if (t <= dt) ring(this.pos, 5.7 + this.radius * 0.5, 0.77); },
        begin: () => { this.misc = 0; },
        tick: t => {
          if (this.misc === 0 && t >= 0.12) { this.misc = 1; this.slash(5.0, MOON, -0.22); W.meleeHit(this, 5.6, 105, 21, false); }
          if (this.misc === 1 && t >= 0.56) { this.misc = 2; this.slash(5.6, MOON_GOLD, 0.37); W.meleeHit(this, 5.7, 115, 29, true); }
        } },
      { id: 'moon-fire', name: 'Hiken: Nguyệt Thực Trảm', wind: 0.72, dur: 0.62, reach: 30, cd: 5.4,
        w: d => d > 29 ? 0 : d > 5 ? 2.8 : 0.55, pw: () => P_WIND_HIGH, pa: () => P_SLASH_LOW,
        windTick: (t, dt) => { if (t <= dt) this.ltele(30, 3.6, 0.72); },
        begin: () => {
          W.fireBolt(this.pos.clone().setY(1.1), this.fw(), this, 20, 27, 'wave', undefined, 1, MOON);
          this.slash(4.7, MOON, 0.24); W.g.fx.star(this.center(), MOON, 3.1, 0.22, 5);
        } },
      { id: 'moon-thorns', name: 'Thạch Nguyệt Trào Dâng', wind: 1.0, dur: 0.76, reach: 22, cd: 6.4,
        w: d => d < 21 ? 1.6 : 0, pw: () => KST[3], pa: () => P_CAST_UP,
        windTick: (t, dt) => { if (t <= dt) { this.aimP.setY(0); ring(this.aimP, 5.2, 1.0); } },
        begin: () => {
          impact(this.aimP, 5.2, 32);
          W.wfx.shatter(this.aimP.clone().setY(0.5), new THREE.Vector3(5, 2, 5), [0x3f245e, MOON, MOON_GOLD], 18, 6, 8);
        } },
      { id: 'moon-mirrors', name: 'Ảnh Bộ Liên Trảm', wind: 0.96, dur: 0.92, reach: 20, cd: 8.2, ph: 2,
        w: d => d < 20 ? 2.6 : 0, pw: () => KST[3], pa: t => t < 0.58 ? KST[1] : P_SLASH_LOW,
        windTick: (t, dt) => {
          if (t > dt) return;
          this.aimP.setY(0);
          const forward = this.fw().clone();
          const side = new THREE.Vector3(forward.z, 0, -forward.x);
          // These are attack markers, not enemies. Spaced apart so there is a way out of each ring.
          this.addEcho(this.aimP.clone().addScaledVector(side, -5.6), this.aimP);
          this.addEcho(this.aimP.clone().addScaledVector(side, 5.6), this.aimP);
          this.addEcho(this.aimP.clone().addScaledVector(forward, 5.6), this.aimP);
          this.echoes.forEach((echo, i) => ring(echo.position, 4.4, 0.96 + i * 0.22));
        },
        begin: () => { this.misc = 0; },
        tick: t => {
          const echo = this.echoes[this.misc];
          if (!echo || t < this.misc * 0.22) return;
          const last = this.misc === this.echoes.length - 1;
          if (last) { W.blinkTo(this, echo.position); this.aimFace(); }
          impact(echo.position, 4.4, last ? 33 : 23);
          W.g.fx.slash(echo.position, echo.rotation.y, { roll: last ? 0.4 : -0.25, a0: -100, a1: 100, r: 4.4, w: 1.2 }, 1.7, 1.1, { power: 0.95, theme: W.theme(MOON) });
          echo.visible = false; this.misc++;
        },
        end: () => this.clearEchoes() },
      { id: 'blood-moon', name: 'Huyết Nguyệt Hỏa Long', wind: 1.05, dur: 0.88, reach: 30, cd: 8.8, ph: 3,
        w: d => d > 29 ? 0 : d > 5 ? 3.1 : 0.85, pw: () => KST[3], pa: () => P_CAST_FWD,
        windTick: (t, dt) => { if (t <= dt) this.ltele(30, 5.5, 1.05); },
        begin: () => {
          const dir = this.fw().clone();
          const from = this.pos.clone().setY(1.3);
          const end = from.clone().addScaledVector(dir, 30);
          W.line(this.pos, dir, 30, 5.5, 38, this, true);
          W.wfx.beam(from, end, 2.3, BLOOD_MOON, 0.48);
          for (let i = 1; i <= 6; i++) W.g.fx.star(from.clone().lerp(end, i / 6), BLOOD_MOON, 3.4, 0.3, 4);
          W.shakeAt(this.pos, 0.7); audio.katon(true);
        } },
      { id: 'moon-armor', name: 'Thần Giáp Nguyệt Cương', wind: 1.30, dur: 0.92, reach: 9, cd: 12, ph: 3,
        w: d => d < 8.6 ? 3.5 : 0, pw: () => P_CAST_UP, pa: () => P_CROUCH,
        windTick: (t, dt) => { if (t <= dt) { ring(this.pos, 9, 1.48); this.showColossus(); } },
        tick: t => {
          if (t < 0.18 || this.hitThisAttack) return;
          this.hitThisAttack = true;
          this.colossus?.rig.setTarget(P_SLASH_LOW);
          impact(this.pos, 9, 41, BLOOD_MOON);
          W.wfx.dome(this.pos, 9, MOON, 0.65); W.bfBlast(this.pos, 9, 75);
        },
        end: () => this.colossus?.rig.root.removeFromParent() },
    ];
    this.rig.setTarget(this.idlePose()); this.rig.snap();
  }

  idlePose() { return KST[1]; }
  locoPose(sp: number) { return kagetsuLocomotion(this.phase, Math.min(1, sp / this.def.speed)); }

  run(m: BMove) {
    super.run(m);
    // Lock the aim and origin before showing a warning, not on the damage frame.
    this.vel.set(0, 0, 0); this.aimFace();
  }

  private addEcho(at: THREE.Vector3, target: THREE.Vector3) {
    // Reuse the boss's geometry, never its flash materials, hitbox or AI.
    const echo = this.root.clone(true);
    echo.position.copy(at); echo.rotation.y = Math.atan2(target.x - at.x, target.z - at.z);
    echo.traverse(o => { if (o instanceof THREE.Mesh) { o.material = this.echoMat; o.castShadow = o.receiveShadow = false; } });
    this.war.g.scene.add(echo); this.echoes.push(echo);
  }
  private clearEchoes() {
    for (const echo of this.echoes) echo.removeFromParent();
    this.echoes.length = 0;
  }
  private showColossus() {
    const armor = this.colossus ??= buildColossus();
    armor.rig.root.scale.setScalar(4.5);
    armor.rig.root.position.copy(this.pos).addScaledVector(this.fw(), -2.3);
    armor.rig.root.rotation.y = this.yaw;
    armor.rig.setTarget(P_WIND_HIGH); armor.rig.snap();
    this.war.g.scene.add(armor.rig.root);
  }

  startTransition(g: Game) {
    if (this.bphase === 3) { this.bphase = 4; this.startDoom(g); return; }
    super.startTransition(g);
    this.speedMul = this.bphase === 2 ? 1.10 : 1.22;
  }
  startDoom(g: Game) {
    this.clearMove(); this.setState('chase'); this.vel.set(0, 0, 0);
    this.doom = DOOM_TIME; this.doomMax = this.doomBar = Math.round(580 * this.war.bossHp());
    this.war.bossPhase(this, 4);
    this.teles.push(this.war.wfx.telegraph(this.pos, 40, DOOM_TIME, BLOOD_MOON));
    g.callout(WAR_FINAL_BOSS.seal.toLocaleUpperCase('vi'), 'Phá Ấn trước khi nó hoàn tất — dồn toàn lực!', 'ult', 'b');
    audio.doom();
  }
  doomBroken(g: Game) {
    this.doom = this.doomBar = 0; this.clearTeles();
    this.state = 'stagger'; this.st = 0; this.stunT = 7; this.hover = 0; this.pos.y = 0;
    this.war.doomResult(this, true);
    g.slowmo(0.2, 1.5); g.flash(0.9);
  }
  update(dt: number, g: Game) {
    if (this.doom > 0) {
      this.tickStatus(dt);
      if (this.holdPose(dt, g)) return;
      this.doom -= dt;
      this.hover = Math.min(0.8, this.hover + dt * 0.8);
      this.pos.y += (this.hover - this.pos.y) * Math.min(1, dt * 3);
      this.st += dt;
      const rig = this.model.rig;
      rig.setTarget(P_CAST_UP); rig.update(dt, 6);
      this.root.rotation.y += dt * 0.4;
      const orb = this.pos.clone().setY(this.pos.y + this.height + 2.5);
      g.fx.chargeIn(orb, Math.random() < 0.5 ? MOON : MOON_GOLD, 3, 8);
      if (Math.random() < 0.2) g.fx.bolt(orb, this.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 30, 0, (Math.random() - 0.5) * 30)), 0xff3ad9, 0.15, 1, 0.08, true);
      if (Math.random() < dt * 3) this.war.wfx.dome(this.pos, 6 + (DOOM_TIME - this.doom) * 2, MOON, 0.5);
      if (this.doom <= 0) { this.doom = this.doomBar = 0; this.hover = 0; this.war.doomResult(this, false); this.clearTeles(); this.atkCd = 1.5; }
      this.syncAux(g);
      return;
    }
    if (this.finalT >= 0) {
      this.finalT += dt; this.st += dt;
      const rig = this.model.rig;
      rig.setTarget(P_KNEEL); rig.update(dt, 3);
      if (Math.random() < 0.9) { const p = this.center().add(new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 3 - 1, (Math.random() - 0.5) * 2)); this.war.wfx.fire.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 2, 1 + Math.random() * 3, (Math.random() - 0.5) * 2, 1.2, 0.12, Math.random() < 0.5 ? 0xffc845 : 0x8a7a8a, -1, 0.5); }
      this.root.scale.setScalar(this.scale * Math.max(0.05, 1 - Math.max(0, this.finalT - 2.2) * 0.45));
      if (this.finalT > 4.4) { this.dead = true; }
      this.syncAux(g);
      return;
    }
    super.update(dt, g);
    const armor = this.colossus?.rig;
    if (armor?.root.parent && !this.frozen && !g.enemyFreeze) armor.update(dt, 14);
  }
  die(_dir: THREE.Vector3, g: Game) {
    this.clearMove();
    this.state = 'dying'; this.frozen = false; this.st = 0; this.finalT = 0; this.hpBar.visible = false; this.mark.visible = false;
    this.vel.set(0, 0, 0); this.pos.y = 0;
    g.onEnemyKilled(this);
  }
  dispose(scene: THREE.Scene) {
    this.clearEchoes(); this.echoMat.dispose();
    // Rig boxes use a global geometry cache; only dispose the merged, boss-owned joint meshes.
    for (const mesh of this.vm.body) if (!(mesh.geometry instanceof THREE.BoxGeometry)) mesh.geometry.dispose();
    if (this.colossus) {
      this.colossus.rig.root.removeFromParent();
      this.colossus.mats.forEach(m => m.dispose());
      this.colossus = null;
    }
    super.dispose(scene);
  }
}

export function makeBoss(id: BossId, war: WarCampaign, pos: THREE.Vector3): General {
  switch (id) {
    case 'kael': return new Kael(war, pos);
    case 'vreya': return new Vreya(war, pos);
    case 'morgrath': return new Morgrath(war, pos);
    case 'gorrak': return new Gorrak(war, pos);
    case 'kagetsu': return new AscendedKagetsu(war, pos);
  }
}
