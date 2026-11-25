import * as THREE from 'three';
import type { HitInfo } from '../enemy';
import type { Game } from '../game';
import type { Pose } from '../rig';
import { merge, torso, L_STANCE, L_LUNGE, L_WIDE, L_CROUCH, L_TUCK, L_STAND, A_HIGH_R, A_HIGH_L, A_LOW_R, A_LOW_L, A_THRUST_R, A_THRUST_PREP_R, A_OUT, A_CROSS } from '../poses';
import { audio } from '../audio';
import { General, type GeneralDef } from '../war/bosses';
import { mkCaoThuan, mkTruongLieu, mkTranCung, mkThanhLiem } from './troops';
import type { HaBiCampaign } from './campaign';

export type HBBoss = 'gaoshun' | 'zhangliao' | 'chengong' | 'chenglian';
const HB_DEFS: Record<HBBoss, GeneralDef> = {
  gaoshun: { name: 'CAO THUẬN', title: 'Hãm Trận Thiết Bích', kind: 'boss', scale: 1.42, radius: 0.7, hp: 3000, speed: 4.8, poise: 340, mk: mkCaoThuan, shadow: true, h: 2.7, color: 0xff4a2a },
  zhangliao: { name: 'TRƯƠNG LIÊU', title: 'Uy Chấn Tiêu Dao', kind: 'boss', scale: 1.36, radius: 0.62, hp: 3300, speed: 7.2, poise: 280, mk: mkTruongLieu, shadow: true, h: 2.6, color: 0xdfe8ff },
  chengong: { name: 'TRẦN CUNG', title: 'Mưu Sĩ Bát Trận', kind: 'boss', scale: 1.3, radius: 0.6, hp: 2500, speed: 4.6, poise: 260, mk: mkTranCung, shadow: true, h: 2.5, color: 0x5fd0ff },
  chenglian: { name: 'THÀNH LIÊM', title: 'Thần Nỏ Tịnh Châu', kind: 'boss', scale: 1.34, radius: 0.6, hp: 2800, speed: 5.4, poise: 280, mk: mkThanhLiem, shadow: true, h: 2.6, color: 0xff9a3a },
};

const IDLE_SHIELD: Pose = merge(torso(-0.1, 0.25), L_WIDE, { armL: [-1.2, -0.3, 0.2], elbowL: [-1.0, 0, 0], handL: [0, 0, 0], armR: [-0.3, 0.2, -0.3], elbowR: [-0.8, 0, 0], handR: [1.2, 0, 0] });
const IDLE_POLE: Pose = merge(torso(-0.5, 0.1), L_STANCE, { armR: [-0.9, 0.5, -0.2], elbowR: [-0.8, 0, 0], handR: [1.4, 0, 0], armL: [-1.1, -0.4, 0.2], elbowL: [-0.5, 0, 0] });
const IDLE_SAGE: Pose = merge(torso(0, -0.05), L_STAND, { armR: [-0.4, 0.1, -0.3], elbowR: [-0.6, 0, 0], armL: [-1.2, -0.2, 0.3], elbowL: [-1.2, 0, 0], head: [0.05, 0, 0] });
const IDLE_BOW: Pose = merge(torso(-0.4, 0.05), L_STANCE, { armR: [-1.4, 0.3, 0], elbowR: [-0.2, 0, 0], handR: [1.57, 0, 0], armL: [-0.9, -0.3, 0.3], elbowL: [-1.2, 0, 0] });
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
const P_BASH: Pose = merge(torso(-0.5, 0.5), L_LUNGE, { armL: [-1.6, -0.6, 0.2], elbowL: [-0.2, 0, 0], armR: [0.3, 0, -0.4] });
const P_AIM: Pose = merge(torso(-0.4, 0.05), L_STANCE, { armR: [-1.55, 0.35, 0], elbowR: [0, 0, 0], handR: [1.57, 0, 0], armL: [-1.45, -0.2, 0.25], elbowL: [-0.5, 0, 0] });
const P_KICK: Pose = merge(torso(-0.3, -0.2), { thighR: [-1.6, 0, 0], kneeR: [0.1, 0, 0], thighL: [0.2, 0, 0], kneeL: [0.4, 0, 0], armR: [-0.4, 0, -0.8], armL: [-0.4, 0, 0.8] });

/** shared base: one-shot keys per move, campaign access, readable helpers */
abstract class HBGeneral extends General {
  fired = new Set<string>();
  constructor(id: HBBoss, readonly hb: HaBiCampaign, pos: THREE.Vector3) { super(id, hb, pos, HB_DEFS[id]); }
  once(k: string) { if (this.fired.has(k)) return false; this.fired.add(k); return true; }
  run(mv: Parameters<General['run']>[0]) { this.fired.clear(); super.run(mv); }
  lead(speed: number) {
    const t = this.tgt; if (!t) return this.fw().clone();
    const to = t.pos.clone().sub(this.pos).setY(0);
    const vel = (t as unknown as { p?: { vel?: THREE.Vector3 } }).p?.vel;
    if (vel) to.addScaledVector(vel.clone().setY(0), to.length() / speed * 0.7);
    return to.normalize();
  }
  th() { return this.war.theme(this.color); }
}

// =====================================================================================
// CAO THUẬN — Hãm Trận Doanh: the iron wall. Frontal shield, charges, formation summons, counter stance.
// =====================================================================================
export class CaoThuan extends HBGeneral {
  guardT = 0;
  constructor(war: HaBiCampaign, pos: THREE.Vector3) {
    super('gaoshun', war, pos);
    this.prefMin = 1.5; this.prefMax = 3.5; this.maxPhase = 2; this.thresholds = [0.5];
    const W = this.war;
    this.moves = [
      { id: 'cleave', name: 'Trảm Mã Liên Đao', wind: 0.45, dur: 1.0, reach: 3.4, cd: 2.4, w: (d) => (d < 5 ? 3 : 0.4), pw: () => P_WIND_HIGH, pa: (t) => (t < 0.45 ? P_SLASH_LOW : P_SLASH_X), windTick: () => this.aimFace(),
        tick: (t) => { for (const [k, at] of [['a', 0.05], ['b', 0.5]] as const) if (t >= at && this.once(k)) { this.aimFace(); this.dashFwd(Math.min(2, Math.max(0, this.distT() - 0.5))); this.slash(3.4, this.color, k === 'a' ? -0.4 : 0.5); W.meleeHit(this, 3.4, 80, 15, k === 'b'); } } },
      { id: 'charge', name: 'Hãm Trận Xung Phong', wind: 0.7, dur: 0.75, reach: 12, cd: 5.5, w: (d) => (d > 4 ? 2.4 : 0.6), pw: () => P_BASH, pa: () => P_BASH,
        windTick: () => this.aimFace(), begin: () => { this.ltele(12, 2.6, 0.01); audio.warHorn(); },
        tick: (t, dt) => { if (t < 0.55) { const from = this.pos.clone(); this.pos.addScaledVector(this.fw(), dt * 22); W.g.world.collide(this.pos, this.radius); W.g.fx.dustPuff(this.pos, 2); W.sweepHit(this, 2.2, 20, true); W.bfBlast(this.pos, 2.5, 30); if (Math.random() < 0.3) W.g.fx.dashLine(from, this.pos, this.th()); } else if (this.once('end')) { W.shakeAt(this.pos, 0.6); audio.boom(); } } },
      { id: 'slam', name: 'Thiết Thuẫn Chấn Địa', wind: 0.65, dur: 0.6, reach: 4.6, cd: 6, w: (d) => (d < 5 ? 2 : 0.3), pw: () => P_CAST_UP, pa: () => P_CROUCH,
        begin: () => { this.tele(4.8, this.pos, 0.01); },
        tick: (t) => { if (t > 0.08 && this.once('h')) { W.aoe(this.pos, 4.8, 22, this, true); W.g.fx.ring(this.pos, 6, this.color, 0.6); W.g.fx.crack(this.pos, 4, this.color); W.shakeAt(this.pos, 1); audio.boom(); W.bfBlast(this.pos, 5, 50); } } },
      { id: 'formation', name: 'Hãm Trận Liệt Trận', wind: 0.8, dur: 0.5, reach: 0, cd: 18, w: () => (W.canSpawn(4) ? 1.4 : 0), pw: () => P_CAST_UP, pa: () => P_CAST_UP,
        begin: () => { this.hb.formationAt(this.pos.clone().addScaledVector(this.fw(), 3), this.yaw, ['hamtran', 'heavy', 'heavy', this.bphase >= 2 ? 'hamtran' : 'spear']); this.speak('Hãm Trận Doanh — LẬP TRẬN! Không một bước lùi!'); } },
      { id: 'fortress', name: 'Bất Động Như Sơn', ph: 2, wind: 0.4, dur: 1.4, reach: 3, cd: 11, w: () => 1.6, pw: () => IDLE_SHIELD, pa: () => IDLE_SHIELD,
        begin: () => { this.counterT = 1.4; this.armored = true; this.guardT = 7; W.wfx.dome(this.pos, 3, this.color, 1.2); W.g.callout('BẤT ĐỘNG NHƯ SƠN', 'Cao Thuận thủ thế phản đòn — đừng đánh bừa!', 'break', 'b'); } },
      { id: 'counterHit', name: 'Thiết Bích Phản Kích', wind: 0.05, dur: 0.6, reach: 4, cd: 0, w: () => 0, pw: () => P_WIND_HIGH, pa: () => P_SLASH_LOW,
        tick: (t) => { if (t > 0.05 && this.once('c')) { this.slash(4.2, 0xffffff, 0); W.meleeHit(this, 4.2, 120, 28, true); W.shakeAt(this.pos, 0.8); } } },
    ];
  }
  idlePose() { return IDLE_SHIELD; }
  update(dt: number, g: Game) { this.guardT -= dt; if (this.guardT <= 0 && this.armored && this.bphase >= 2) this.armored = false; super.update(dt, g); }
  takeHit(h: HitInfo, g: Game): boolean {
    const heavy = h.react === 'launch' || h.react === 'knock' || h.react === 'slam' || h.dmg >= 24;
    const front = h.dir.x * Math.sin(this.yaw) + h.dir.z * Math.cos(this.yaw) < -0.3;
    if (this.alive && front && !heavy && this.state !== 'stagger' && this.state !== 'attack' && this.invulnT <= 0 && this.counterT <= 0) {
      g.fx.sparks(this.center().addScaledVector(this.fw(), 0.8), 8, 0xffd080, 7); audio.shieldHit(0.6);
      if (Math.random() < 0.35) g.damageNumber(this.center().setY(this.pos.y + this.height + 0.4), 0, 'info', 'THIẾT THUẪN — ĐÁNH SƯỜN/ĐÒN NẶNG');
      return super.takeHit({ ...h, dmg: Math.max(1, Math.round(h.dmg * 0.25)) }, g);
    }
    return super.takeHit(h, g);
  }
}

// =====================================================================================
// TRƯƠNG LIÊU — the cavalry storm: lightning thrusts, sweeping halberd, shadow-rider blinks, 800-rider raid lanes.
// =====================================================================================
export class TruongLieu extends HBGeneral {
  constructor(war: HaBiCampaign, pos: THREE.Vector3) {
    super('zhangliao', war, pos);
    this.prefMin = 2; this.prefMax = 6; this.maxPhase = 3; this.thresholds = [0.66, 0.33];
    const W = this.war;
    this.moves = [
      { id: 'thrust', name: 'Liêu Lai Đột Thứ', wind: 0.42, dur: 0.5, reach: 9, cd: 2.6, w: (d) => (d > 3 ? 2.6 : 1), pw: () => P_THRUST_W, pa: () => P_THRUST,
        windTick: () => this.aimFace(), begin: () => { this.ltele(9, 1.8, 0.01); },
        tick: (t, dt) => { if (t < 0.28) { const from = this.pos.clone(); this.pos.addScaledVector(this.fw(), dt * 30); W.g.world.collide(this.pos, this.radius); W.g.fx.dashLine(from, this.pos, this.th()); W.sweepHit(this, 1.8, 17, false); } } },
      { id: 'sweep', name: 'Hoành Tảo Thiên Quân', wind: 0.5, dur: 0.9, reach: 4.4, cd: 4.5, w: (d) => (d < 5 ? 2.4 : 0.3), pw: () => P_WIND_HIGH, pa: () => P_SPIN,
        begin: () => { this.tele(4.4, this.pos, 0.01); },
        tick: (t) => { this.yaw += 0.35; this.root.rotation.y = this.yaw; for (const k of ['a', 'b']) if (t >= (k === 'a' ? 0.1 : 0.5) && this.once(k)) { this.hitSet.clear(); W.g.fx.ring(this.pos, 4.6, this.color, 0.4); W.aoe(this.pos, 4.4, 14, this, k === 'b'); audio.swing(1.6); } } },
      { id: 'shadow', name: 'Ảnh Kỵ Truy Phong', wind: 0.25, dur: 0.55, reach: 3.2, cd: 5, w: () => 1.4 + W.trk.far * 1.5, pw: () => P_CROUCH, pa: () => P_SLASH_X,
        begin: () => { const t = this.tgt; if (t) { this.hb.dashTo(this, t.pos.clone().addScaledVector(this.dirT().clone(), 1.8)); this.face(t.pos, 1, 100); } },
        tick: (t) => { if (t > 0.12 && this.once('h')) { this.slash(3.2, this.color, 0.3); W.meleeHit(this, 3.2, 120, 18, true); } } },
      { id: 'raid', name: 'Bát Bách Kỵ Tập Doanh', ph: 2, wind: 1.1, dur: 1.2, reach: 30, cd: 13, w: () => 1.8, pw: () => P_CAST_UP, pa: () => P_CAST_UP,
        begin: () => { this.speak('Tám trăm kỵ — THEO TA!'); audio.warHorn(); this.hb.cavalryLanes(this.tgt?.pos ?? this.pos, this.bphase >= 3 ? 4 : 3); } },
      { id: 'vault', name: 'Phi Mã Lạc Kích', ph: 2, wind: 0.4, dur: 1.1, reach: 5, cd: 6, w: (d) => 1 + (d > 6 ? 1.2 : 0) + W.trk.air * 2, pw: () => P_CROUCH, pa: (t) => (t < 0.85 ? P_AIR : P_THRUST),
        begin: () => { this.aimP.copy(this.tgt?.pos ?? this.pos); this.teles.push(W.wfx.telegraph(this.aimP, 4.2, 0.95)); W.g.fx.dustPuff(this.pos, 10); audio.jump(); },
        tick: (t) => { const k = Math.min(1, t / 0.9); this.pos.x += (this.aimP.x - this.pos.x) * 0.1; this.pos.z += (this.aimP.z - this.pos.z) * 0.1; this.pos.y = Math.sin(k * Math.PI) * 7; if (t >= 0.9 && this.once('land')) { this.pos.y = 0; W.aoe(this.pos, 4.2, 24, this, true); W.g.fx.ring(this.pos, 6, this.color, 0.6); W.g.fx.crack(this.pos, 3.5, this.color); W.shakeAt(this.pos, 0.9); audio.boom(); W.bfBlast(this.pos, 5, 40); } } },
      { id: 'stance', name: 'Uy Chấn Tiêu Dao', ph: 3, wind: 0.3, dur: 1.2, reach: 3, cd: 9, w: () => 1.4, pw: () => IDLE_POLE, pa: () => IDLE_POLE,
        begin: () => { this.counterT = 1.2; W.wfx.dome(this.pos, 2.6, this.color, 1.2); } },
      { id: 'counterHit', name: 'Tiêu Dao Phản Thứ', wind: 0.05, dur: 0.5, reach: 5, cd: 0, w: () => 0, pw: () => P_THRUST_W, pa: () => P_THRUST,
        tick: (t) => { if (t > 0.05 && this.once('c')) { W.line(this.pos, this.fw().clone(), 6, 2.2, 30, this, true); W.g.fx.dashLine(this.pos, this.pos.clone().addScaledVector(this.fw(), 6), this.th()); W.shakeAt(this.pos, 0.6); } } },
    ];
  }
  idlePose() { return IDLE_POLE; }
}

// =====================================================================================
// TRẦN CUNG — the strategist: arrow storms, fire stratagems, bodyguards, Bát Trận barrier, reverse-sluice water waves.
// =====================================================================================
export class TranCung extends HBGeneral {
  constructor(war: HaBiCampaign, pos: THREE.Vector3) {
    super('chengong', war, pos);
    this.prefMin = 7; this.prefMax = 13; this.maxPhase = 2; this.thresholds = [0.5];
    this.barrier = 500;
    const W = this.war;
    this.moves = [
      { id: 'volley', name: 'Vạn Tiễn Tề Phát', wind: 0.7, dur: 1.6, reach: 16, cd: 6, w: () => 2.2, pw: () => P_CAST_UP, pa: () => P_CAST_FWD,
        begin: () => { this.misc = 0; this.tickT = 0; audio.warHorn(); },
        tick: (_t, dt) => { this.tickT -= dt; const n = this.bphase >= 2 ? 16 : 11; if (this.tickT <= 0 && this.misc < n && this.tgt) { this.tickT = 1.4 / n; this.misc++; const p = this.tgt.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 11, 0, (Math.random() - 0.5) * 11)); if (this.misc % 3 === 0) p.copy(this.tgt.pos); W.fireShell(p.clone().add(new THREE.Vector3(0, 20, 8)), p, this, 11, 0.9, 1.8, 'spear'); } } },
      { id: 'fire', name: 'Hỏa Kế Liên Hoàn', wind: 0.6, dur: 0.5, reach: 14, cd: 8, w: () => 1.8, pw: () => P_CAST_FWD, pa: () => P_CAST_FWD,
        begin: () => { const c = this.tgt?.pos ?? this.pos; for (let i = 0; i < (this.bphase >= 2 ? 5 : 3); i++) { const p = c.clone().add(new THREE.Vector3((Math.random() - 0.5) * 9, 0, (Math.random() - 0.5) * 9)); if (i === 0) p.copy(c); this.hb.fireTrap(p, 3, 1.3 + i * 0.25, this); } this.speak(['Gió đông đã nổi — đốt!', 'Một mồi lửa đủ thiêu cả đạo quân.'][Math.floor(Math.random() * 2)]); } },
      { id: 'fan', name: 'Phiến Phong Phá Trận', wind: 0.45, dur: 0.4, reach: 18, cd: 4, w: (d) => (d < 9 ? 2.2 : 0.8), pw: () => P_CAST_FWD, pa: () => P_CAST_FWD, windTick: () => this.aimFace(),
        begin: () => { for (const o of this.bphase >= 2 ? [-0.35, 0, 0.35] : [0]) W.fireBolt(this.center().setY(1.2), this.fw().clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), o), this, 14, 16, 'wave', undefined, 1, 0x9fe8ff); audio.riftOpen(0.4); } },
      { id: 'guards', name: 'Cận Vệ Hộ Giá', wind: 0.7, dur: 0.4, reach: 0, cd: 16, w: () => (W.canSpawn(3) ? 1.4 : 0), pw: () => P_CAST_UP, pa: () => P_CAST_UP,
        begin: () => { this.hb.formationAt(this.pos.clone().addScaledVector(this.dirT().clone(), 3), this.yaw, ['guard', 'guard', 'archer']); this.speak('Hộ vệ — giữ trận!'); } },
      { id: 'step', name: 'Bát Quái Thối Bộ', wind: 0.15, dur: 0.3, reach: 3, cd: 4, w: (d) => (d < 4 ? 4 : 0), pw: () => P_CROUCH, pa: () => IDLE_SAGE,
        begin: () => { this.hb.dashTo(this, this.pos.clone().addScaledVector(this.dirT().clone(), -9)); W.aoe(this.pos, 2.6, 8, this, true); } },
      { id: 'tide', name: 'Thủy Tẩu Nghịch Lưu', ph: 2, wind: 1.0, dur: 0.8, reach: 30, cd: 12, w: () => 2, pw: () => P_CAST_UP, pa: () => P_CAST_FWD, windTick: () => this.aimFace(),
        begin: () => { const fw = this.fw().clone(), side = new THREE.Vector3(fw.z, 0, -fw.x); for (const o of [-4, 0, 4]) W.fireBolt(this.pos.clone().addScaledVector(side, o).setY(1), fw, this, 18, 13, 'wave', undefined, 1.4, 0x6fc8ff); this.speak('Nước sông Tứ — quay đầu!'); audio.thunder(); } },
    ];
  }
  idlePose() { return IDLE_SAGE; }
}

// =====================================================================================
// THÀNH LIÊM — crossbow master on the inner walls: leading triple bolts, scatter fans, fire-arrow rain, sniping line.
// =====================================================================================
export class ThanhLiem extends HBGeneral {
  constructor(war: HaBiCampaign, pos: THREE.Vector3) {
    super('chenglian', war, pos);
    this.prefMin = 6; this.prefMax = 12; this.maxPhase = 2; this.thresholds = [0.5];
    const W = this.war;
    const bolt = (dir: THREE.Vector3, dmg: number, speed: number) => W.fireBolt(this.center().setY(1.5), dir, this, dmg, speed, 'javelin', undefined, 1, 0xffb070);
    this.moves = [
      { id: 'triple', name: 'Tam Liên Nỏ', wind: 0.45, dur: 0.8, reach: 22, cd: 2.8, w: (d) => (d > 4 ? 2.6 : 0.6), pw: () => P_AIM, pa: () => P_AIM, windTick: () => this.aimFace(),
        tick: (t) => { for (const [k, at] of [['a', 0], ['b', 0.25], ['c', 0.5]] as const) if (t >= at && this.once(k)) { bolt(this.lead(34), 15, 34); audio.swing(0.8); } } },
      { id: 'scatter', name: 'Tán Tiễn Khai Hoa', wind: 0.55, dur: 0.4, reach: 14, cd: 5, w: () => 1.8, pw: () => P_AIM, pa: () => P_AIM, windTick: () => this.aimFace(),
        begin: () => { const n = this.bphase >= 2 ? 9 : 7; for (let i = 0; i < n; i++) bolt(this.fw().clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (i / (n - 1) - 0.5) * 1.1), 11, 26); audio.swing(1.2); } },
      { id: 'kick', name: 'Thối Bộ Liên Cước', wind: 0.25, dur: 0.6, reach: 2.6, cd: 4, w: (d) => (d < 3.2 ? 5 : 0), pw: () => P_CROUCH, pa: (t) => (t < 0.25 ? P_KICK : P_AIR),
        tick: (t) => { if (t > 0.08 && this.once('k')) { W.meleeHit(this, 2.6, 110, 14, true); audio.swing(1.4); } if (t > 0.3 && this.once('away')) this.hb.dashTo(this, this.pos.clone().addScaledVector(this.dirT().clone(), -8)); } },
      { id: 'rain', name: 'Hỏa Tiễn Phần Thành', wind: 0.8, dur: 1.4, reach: 18, cd: 9, w: () => 1.6, pw: () => P_CAST_UP, pa: () => P_CAST_UP,
        begin: () => { this.misc = 0; this.tickT = 0; },
        tick: (_t, dt) => { this.tickT -= dt; if (this.tickT <= 0 && this.misc < 10 && this.tgt) { this.tickT = 0.12; this.misc++; const p = this.tgt.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 12, 0, (Math.random() - 0.5) * 12)); W.fireShell(p.clone().add(new THREE.Vector3(0, 18, 6)), p, this, 10, 1.0, 2, 'spear'); if (this.misc % 3 === 0) this.hb.fireTrap(p, 2.2, 1.0, this); } } },
      { id: 'rally', name: 'Tiễn Trận Tề Xạ', wind: 0.6, dur: 0.4, reach: 0, cd: 16, w: () => (W.canSpawn(3) ? 1.2 : 0), pw: () => P_CAST_UP, pa: () => P_CAST_UP,
        begin: () => { this.hb.formationAt(this.pos.clone().addScaledVector(this.dirT().clone(), -2), this.yaw, ['archer', 'archer', 'heavy']); this.speak('Nỏ thủ — lên dây!'); } },
      { id: 'snipe', name: 'Xuyên Vân Phá Giáp Tiễn', ph: 2, wind: 1.1, dur: 0.4, reach: 30, cd: 8, w: () => 2, pw: () => P_AIM, pa: () => P_AIM,
        windTick: (t) => { this.aimFace(); if (t < 0.05 && this.once('tele')) this.ltele(30, 1.6, 1.05); },
        begin: () => { W.line(this.pos, this.fw().clone(), 30, 1.6, 32, this, true); W.g.fx.dashLine(this.pos.clone().setY(1.5), this.pos.clone().addScaledVector(this.fw(), 30).setY(1.5), this.th()); W.shakeAt(this.pos, 0.5); audio.thunder(); W.bfBlast(this.pos.clone().addScaledVector(this.fw(), 12), 3, 40); } },
    ];
  }
  idlePose() { return IDLE_BOW; }
}

export function makeHBBoss(id: HBBoss, war: HaBiCampaign, pos: THREE.Vector3): General {
  switch (id) {
    case 'gaoshun': return new CaoThuan(war, pos);
    case 'zhangliao': return new TruongLieu(war, pos);
    case 'chengong': return new TranCung(war, pos);
    case 'chenglian': return new ThanhLiem(war, pos);
  }
}
