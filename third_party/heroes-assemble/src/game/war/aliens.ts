import * as THREE from 'three';
import { Enemy, type EKind, type HitInfo } from '../enemy';
import type { Game } from '../game';
import type { Pose } from '../rig';
import { merge, torso, L_STANCE, L_LUNGE, L_WIDE, L_AIR, L_TUCK, L_STAND, L_CROUCH, POSE_HURT, POSE_DOWN, locomotion, A_HIGH_R, A_HIGH_L, A_LOW_R, A_LOW_L, A_THRUST_R, A_THRUST_PREP_R, A_OUT } from '../poses';
import { audio } from '../audio';
import { mkDrone, mkRaider, mkLancer, mkBulwark, mkHerald, mkBrute, mkBehemoth, mkWalker, mkAnchor, quadPose, type VoxelModel } from './voxel';
import type { Tele } from './warFx';
import type { WarCampaign } from './campaign';
import type { Friendly } from './types';

export type Species = 'drone' | 'raider' | 'lancer' | 'bulwark' | 'herald' | 'brute' | 'behemoth' | 'walker' | 'anchor' | 'general';
export interface SDef { name: string; kind: EKind; scale: number; radius: number; hp: number; speed: number; poise: number; quad?: boolean; mk: () => VoxelModel; shadow: boolean; h: number }
export const SPECIES: Record<Exclude<Species, 'general'>, SDef> = {
  drone: { name: 'Trùng Binh', kind: 'grunt', scale: 0.95, radius: 0.42, hp: 46, speed: 4.4, poise: 0, mk: mkDrone, shadow: false, h: 1.8 },
  raider: { name: 'Liệp Thú', kind: 'grunt', scale: 1.1, radius: 0.6, hp: 62, speed: 8.2, poise: 0, quad: true, mk: mkRaider, shadow: false, h: 1.3 },
  lancer: { name: 'Xạ Thủ Hư Quang', kind: 'gunner', scale: 1.0, radius: 0.45, hp: 52, speed: 3.8, poise: 0, mk: mkLancer, shadow: false, h: 1.9 },
  bulwark: { name: 'Thuẫn Giáp', kind: 'grunt', scale: 1.28, radius: 0.7, hp: 170, speed: 2.9, poise: 0, mk: mkBulwark, shadow: true, h: 2.4 },
  herald: { name: 'Sứ Giả Chỉ Huy', kind: 'gunner', scale: 1.18, radius: 0.55, hp: 240, speed: 3.4, poise: 0, mk: mkHerald, shadow: true, h: 2.3 },
  brute: { name: 'Cuồng Bạo', kind: 'boss', scale: 1.55, radius: 0.85, hp: 380, speed: 4.6, poise: 110, mk: mkBrute, shadow: true, h: 2.9 },
  behemoth: { name: 'Cự Thú Leviathan', kind: 'boss', scale: 4.3, radius: 2.6, hp: 2100, speed: 2.6, poise: 420, quad: true, mk: mkBehemoth, shadow: true, h: 5.4 },
  walker: { name: 'Chiến Cơ Tứ Túc', kind: 'boss', scale: 3.3, radius: 2.1, hp: 1500, speed: 2.2, poise: 360, quad: true, mk: mkWalker, shadow: true, h: 4.6 },
  anchor: { name: 'Neo Không Gian', kind: 'boss', scale: 1, radius: 1.6, hp: 900, speed: 0, poise: 9999, mk: mkAnchor, shadow: false, h: 7 },
};

// ------------------------------------------------------------------ poses
const D_IDLE: Pose = merge(torso(-0.2, 0.35), L_STANCE, { armR: [-0.5, 0.2, -0.5], elbowR: [-1.0, 0, 0], armL: [-0.5, -0.2, 0.5], elbowL: [-1.0, 0, 0], head: [0.15, 0, 0] });
const D_WIND: Pose = merge(torso(-0.6, 0.1), L_CROUCH, A_HIGH_R, { armL: [0.6, 0, 0.6], elbowL: [-1.2, 0, 0] });
const D_SLASH: Pose = merge(torso(0.5, 0.5), L_LUNGE, A_LOW_R, { armL: [-1.2, 0, 0.3] });
const L_IDLE: Pose = merge(torso(-0.4, 0.05), L_STANCE, { armR: [-0.6, 0.3, -0.1], elbowR: [-0.6, 0, 0], handR: [1.4, 0, 0], armL: [-0.7, -0.4, 0.2], elbowL: [-0.6, 0, 0] });
const L_AIM: Pose = merge(torso(-0.4, 0.05), L_STANCE, { armR: [-1.55, 0.35, 0], elbowR: [0, 0, 0], handR: [1.57, 0, 0], armL: [-1.45, -0.2, 0.25], elbowL: [-0.5, 0, 0] });
const BW_IDLE: Pose = merge(torso(0, 0.15), L_WIDE, { armL: [-1.2, -0.3, 0.2], elbowL: [-1.0, 0, 0], handL: [0, 0, 0], armR: [-0.3, 0.2, -0.3], elbowR: [-0.8, 0, 0], handR: [1.2, 0, 0] });
const BW_WIND: Pose = merge(torso(-0.3, -0.2), L_STANCE, A_HIGH_R, { armL: [-1.3, -0.3, 0.2], elbowL: [-1.0, 0, 0] });
const BW_SMASH: Pose = merge(torso(0.3, 0.6), L_LUNGE, A_LOW_R, { armL: [-1.0, -0.3, 0.2], elbowL: [-0.8, 0, 0] });
const BW_BASH: Pose = merge(torso(-0.5, 0.4), L_LUNGE, { armL: [-1.6, -0.6, 0.2], elbowL: [-0.2, 0, 0], armR: [0.3, 0, -0.4] });
const H_IDLE: Pose = merge(torso(0, 0), L_STAND, { armR: [-0.8, 0.2, -0.2], elbowR: [-0.9, 0, 0], handR: [1.3, 0, 0], armL: [-0.3, -0.3, 0.4], elbowL: [-1.2, 0, 0], head: [0.1, 0, 0] });
const H_CAST: Pose = merge(torso(0, -0.3), L_WIDE, A_HIGH_R, { armL: [-1.6, -0.6, 0.4], elbowL: [-0.2, 0, 0], head: [-0.3, 0, 0] });
const BR_IDLE: Pose = merge(torso(0, 0.45), L_WIDE, { armR: [-0.4, 0.4, -0.5], elbowR: [-0.9, 0, 0], handR: [1.2, 0, 0], armL: [-0.4, -0.4, 0.5], elbowL: [-0.9, 0, 0], handL: [1.2, 0, 0], head: [0.2, 0, 0] });
const BR_CLEAVE_W: Pose = merge(torso(-0.8, 0.0), L_STANCE, A_HIGH_R, A_HIGH_L);
const BR_CLEAVE: Pose = merge(torso(0.7, 0.7), L_LUNGE, A_LOW_R, A_LOW_L);
const BR_SLAM_W: Pose = merge(torso(0, -0.5), L_WIDE, A_HIGH_R, A_HIGH_L, { head: [-0.5, 0, 0] });
const BR_SLAM: Pose = merge(torso(0, 0.9), L_CROUCH, A_LOW_R, A_LOW_L);
const BR_CHARGE: Pose = merge(torso(0, 0.8), L_LUNGE, { armR: [0.9, 0, -0.5], armL: [0.9, 0, 0.5], head: [0.3, 0, 0] });

const _tv = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

export class Alien extends Enemy {
  sp: Species; def: SDef; war: WarCampaign; vm: VoxelModel;
  label: string; title = '';
  isBoss = false; cine = false;
  tgt: Friendly | null = null; retarget = 0;
  slotA = Math.random() * Math.PI * 2; slotR = 4;
  buff = 0; speedMul = 1; dmgMul = 1; enrage = false;
  vip: Alien | null = null;
  retreatT = 0; blinkCd = 0; summonT = 6 + Math.random() * 4; chargeCd = 3; roarCd = 10;
  shieldDownT = 0; shielded = false;
  teles: Tele[] = [];
  atkWind = 0.5; atkReach = 2;
  burst = 0; burstT = 0;
  hitSet = new Set<Friendly>();
  sweepA = 0; tickT = 0;
  stunImmune = false;
  tag?: string;
  protected mv = new THREE.Vector3();

  constructor(sp: Species, war: WarCampaign, pos: THREE.Vector3, def?: SDef) {
    const d = def ?? war.speciesDef(sp);
    const vm = d.mk();
    super(d.kind, war.g.scene, pos, vm);
    this.sp = sp; this.def = d; this.war = war; this.vm = vm; this.label = d.name;
    this.scale = d.scale; this.root.scale.setScalar(d.scale);
    this.radius = d.radius; this.height = d.h;
    this.maxHp = this.hp = Math.round(d.hp * war.hpScale(sp));
    this.poiseMax = d.poise; this.poise = 0;
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = d.shadow && m.material !== vm.glow[0]?.material; });
    this.pos.copy(pos);
    if (sp === 'anchor' || sp === 'behemoth' || sp === 'walker') { this.pos.y = 0; this.state = 'chase'; }
    if (d.quad) { this.model.rig.setTarget(quadPose(0, 0)); this.model.rig.snap(); }
    if (sp === 'brute' || sp === 'behemoth' || sp === 'walker') { this.hpFill.scale.y = 1.4; }
    this.hpBar.scale.setScalar(Math.min(2.2, 0.7 + d.scale * 0.35));
    this.atkCd = 0.8 + Math.random() * 1.8;
    if (sp === 'herald') this.stunImmune = true;
  }

  get pinned() { return this.sp === 'anchor'; }
  get quad() { return !!this.def.quad; }
  fw(out = _a) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  distT() { const t = this.tgt; return t ? Math.max(0, Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z) - t.radius - this.radius) : Infinity; }
  dirT(out = _b) { const t = this.tgt; if (!t) return this.fw(out); out.set(t.pos.x - this.pos.x, 0, t.pos.z - this.pos.z); const l = out.length(); return l > 0.001 ? out.divideScalar(l) : this.fw(out); }
  clearTeles() { this.teles.forEach(t => { t.done = true; }); this.teles = []; }

  // ------------------------------------------------------------------ perfect-dodge support
  threat(px: THREE.Vector3): number {
    if (!this.alive || this.frozen || this.cine || Math.abs(px.y - this.pos.y) > 4) return Infinity;
    const d = Math.hypot(px.x - this.pos.x, px.z - this.pos.z) - this.radius;
    if (this.state === 'windup' && d < this.atkReach + 1.2) return this.atkWind - this.st;
    if (this.state === 'attack' && this.st < 0.1 && d < this.atkReach + 0.6) return 0.06;
    return Infinity;
  }

  // ------------------------------------------------------------------ damage intake
  takeHit(h: HitInfo, g: Game): boolean {
    if (!this.alive || this.invulnT > 0) return false;
    const heavy = h.react === 'launch' || h.react === 'knock' || h.react === 'slam' || h.dmg >= 24;
    if (this.sp === 'anchor') {
      if (this.shielded) { g.fx.sparks(this.center(), 6, 0x9dff3a, 6); if (Math.random() < 0.25) g.damageNumber(this.center().setY(this.pos.y + 3), 0, 'info', 'KHIÊN NEO!'); return false; }
      return this.dot(h.dmg, g, h.dir) > 0;
    }
    if (this.sp === 'bulwark' && this.shieldDownT <= 0 && this.state !== 'stagger' && this.state !== 'air' && this.state !== 'down') {
      const front = h.dir.x * Math.sin(this.yaw) + h.dir.z * Math.cos(this.yaw) < -0.25;
      if (front) {
        if (heavy) {
          this.shieldDownT = 4.5; this.state = 'stagger'; this.st = 0; this.stunT = 1.5; this.vel.set(0, 0, 0);
          g.callout('PHÁ KHIÊN!', 'Thuẫn Giáp mất phòng thủ', 'break'); audio.clang(); g.fx.sparks(this.center(), 22, 0xffaa44, 10); g.shake(0.4);
          super.dot(h.dmg * 0.6, g, h.dir);
          return true;
        }
        const dm = super.dot(h.dmg * 0.12, g, h.dir);
        g.fx.sparks(this.center().addScaledVector(this.fw(), 0.7), 7, 0xffd080, 7); audio.shieldHit(0.6);
        if (Math.random() < 0.3) g.damageNumber(this.center().setY(this.pos.y + this.height + 0.3), dm, 'info', 'CHẶN');
        if (this.alive) this.vel.addScaledVector(h.dir, 1.2);
        return true;
      }
    }
    if (this.stunImmune && this.def.kind !== 'boss') {
      const r = h.react;
      if (r === 'light' || r === 'heavy') { this.vel.addScaledVector(h.dir, 1.5); return this.dot(h.dmg, g, h.dir) > 0; }
    }
    if (this.state === 'windup' || this.state === 'attack') { if (this.def.kind !== 'boss') this.clearTeles(); }
    return super.takeHit(h, g);
  }
  dot(damage: number, g: Game, dir: THREE.Vector3) {
    if (this.sp === 'anchor' && this.shielded) return 0;
    return super.dot(damage, g, dir);
  }
  /** chip damage from allied soldiers/turrets: no stagger */
  chip(dmg: number, g: Game) {
    if (!this.alive || this.invulnT > 0) return;
    if (this.sp === 'bulwark' && this.shieldDownT <= 0 && Math.random() < 0.7) { g.fx.sparks(this.center(), 2, 0xffd080, 4); return; }
    this.dot(dmg, g, new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize());
  }
  die(dir: THREE.Vector3, g: Game, h?: HitInfo) {
    this.clearTeles();
    if (this.token) this.war.release(this);
    super.die(dir, g, h);
    if (this.sp === 'anchor' || this.sp === 'behemoth' || this.sp === 'walker' || this.isBoss) { this.vel.set(0, 0, 0); this.spinV = 0; this.pos.y = 0; }
  }

  // ------------------------------------------------------------------ poses
  idlePose(): Pose {
    switch (this.sp) {
      case 'drone': return D_IDLE; case 'lancer': return L_IDLE; case 'bulwark': return BW_IDLE; case 'herald': return H_IDLE; case 'brute': return BR_IDLE;
      default: return this.quad ? quadPose(this.phase * 1.5, 0) : D_IDLE;
    }
  }
  airPose(): Pose { return this.quad ? quadPose(0, 0, { crouch: 0.5 }) : merge(torso(0, -0.5), L_TUCK, { armR: [-2.4, 0, -0.8], armL: [-2.4, 0, 0.8] }); }
  locoPose(sp: number, _base: Pose): Pose {
    if (this.quad) return quadPose(this.phase * (this.sp === 'raider' ? 2.6 : 1.6), Math.min(1, sp / (this.def.speed * 0.9)));
    const loco = locomotion(this.phase * 2, Math.min(1, sp / 6), 0, this.sp === 'drone' ? 0.4 : 0.1);
    if (this.sp === 'bulwark') return merge(loco, { armL: BW_IDLE.armL!, elbowL: BW_IDLE.elbowL!, armR: [-0.3, 0.2, -0.3] });
    if (this.sp === 'lancer') return merge(loco, { armR: [-0.6, 0.3, -0.1], elbowR: [-0.6, 0, 0], handR: [1.4, 0, 0] });
    if (this.sp === 'herald') return merge(H_IDLE, { P: [0, Math.sin(this.phase * 3) * 0.05, 0] });
    if (this.sp === 'brute') return merge(loco, { armR: BR_IDLE.armR!, armL: BR_IDLE.armL!, elbowR: [-0.9, 0, 0], elbowL: [-0.9, 0, 0], chest: [0.35, 0, 0] });
    return merge(loco, { armR: [-0.5, 0.2, -0.6], elbowR: [-1.0, 0, 0], armL: [-0.5, -0.2, 0.6], elbowL: [-1.0, 0, 0] });
  }
  _base: Pose = D_IDLE;

  // ------------------------------------------------------------------ main update
  protected holdPose(dt: number, g: Game) {
    if (!this.alive || (!this.frozen && !g.enemyFreeze && !this.cine)) return false;
    this.model.rig.update(dt * 0.05, 14); this.syncAux(g);
    return true;
  }

  update(dt: number, g: Game) {
    const rig = this.model.rig;
    this.tickStatus(dt);
    if (this.holdPose(dt, g)) return;
    if (this.pinned && this.alive) this.vel.set(0, 0, 0);
    this.st += dt; this.phase += dt;
    this.buff = Math.max(0, this.buff - dt * 0.6);
    this.shieldDownT -= dt; this.blinkCd -= dt; this.retarget -= dt; this.chargeCd -= dt; this.roarCd -= dt;
    let pose: Pose = this.idlePose();
    let rate = 14;
    const move = this.mv.set(0, 0, 0);
    let canMove = false;
    const grav = this.state === 'dying' ? 26 : this.state === 'air' ? 21 : 30;
    switch (this.state) {
      case 'spawn':
        pose = this.airPose();
        if (!this.airborne && this.st > 0.1) {
          g.fx.dustPuff(this.pos, 8);
          if (this.scale > 1.5) { g.fx.ring(this.pos, 4 * this.scale, 0xb36bff, 0.6); g.fx.crack(this.pos, 2 * this.scale, 0x9dff3a); this.war.shakeAt(this.pos, 0.6); audio.stomp(); }
          this.setState('chase');
        }
        break;
      case 'hurt':
        pose = this.quad ? quadPose(0, 0, { crouch: 0.6, head: 0.4 }) : merge(POSE_HURT, { head: [-0.4 + Math.sin(this.st * 40) * 0.1, 0, 0] });
        rate = 30; this.stunT -= dt;
        if (this.stunT <= 0) this.setState('chase');
        break;
      case 'stagger':
        pose = this.quad ? quadPose(0, 0, { crouch: 0.9, head: 0.5 }) : merge(POSE_HURT, { P: [0, -0.3, 0], thighL: [-0.9, 0, 0.2], kneeL: [1.6, 0, 0] });
        this.stunT -= dt;
        if (this.stunT <= 0) { this.atkCd = 0.6; this.setState('chase'); }
        break;
      case 'air':
        pose = this.spinV > 1 ? merge(torso(0, -0.2), L_AIR, { armR: [0, 0, -1.4], armL: [0, 0, 1.4] }) : this.airPose();
        rate = 20;
        if (!this.airborne && this.st > 0.05) {
          if (this.vel.y < -7 || this.bounced) {
            if (!this.bounced) { this.vel.y = 5; this.pos.y = 0.06; this.bounced = true; g.fx.dustPuff(this.pos, 10); audio.land(); }
            else { this.setState('down'); this.stunT = 0.9; g.fx.dustPuff(this.pos, 8); }
          } else { this.setState('hurt'); this.stunT = 0.25; }
        }
        break;
      case 'down':
        pose = this.quad ? quadPose(0, 0, { crouch: 1.2 }) : POSE_DOWN; rate = 18; this.stunT -= dt;
        if (this.stunT <= 0) this.setState('getup');
        break;
      case 'getup':
        pose = this.quad ? quadPose(0, 0, { crouch: 0.4 }) : merge(L_STAND, torso(0, 0.6), { P: [0, -0.3, 0] });
        if (this.st > 0.4) this.setState('chase');
        break;
      case 'dying':
        pose = this.dyingPose(); rate = 10;
        this.updateDying(dt, g);
        break;
      default: {
        const r = this.think(dt, g, move);
        pose = r.pose; rate = r.rate ?? 14; canMove = r.move;
      }
    }
    // locomotion
    const hovering = this.hover > 0 && this.state !== 'air' && this.state !== 'dying';
    const ground = !this.airborne || hovering;
    if (canMove && ground) {
      const spd = this.def.speed * this.speedMul * (1 + this.buff * 0.22) * (this.rootT > 0 ? 0 : 1) * (this.slowT > 0 ? this.slowAmt : 1) * (this.dreadT > 0 ? 0.85 : 1);
      const tv = move.multiplyScalar(spd);
      this.vel.x += (tv.x - this.vel.x) * Math.min(1, dt * 8);
      this.vel.z += (tv.z - this.vel.z) * Math.min(1, dt * 8);
      const sp = Math.hypot(this.vel.x, this.vel.z);
      if (sp > 0.45) { this.phase += dt * sp * (this.quad ? 0.5 : 2.2) / Math.max(1, this.scale * 0.7); pose = this.locoPose(sp, pose); }
    } else if (ground && this.state !== 'attack') {
      const f = this.state === 'down' ? 6 : 5;
      this.vel.x *= Math.max(0, 1 - f * dt); this.vel.z *= Math.max(0, 1 - f * dt);
    } else if (this.state === 'attack' && ground && !this.keepMomentum) {
      this.vel.x *= Math.max(0, 1 - 7 * dt); this.vel.z *= Math.max(0, 1 - 7 * dt);
    }
    if (hovering) this.vel.y = 0;
    else if (this.airborne || this.vel.y > 0) {
      this.vel.y -= grav * dt;
      const pl = g.player;
      if (this.state === 'air' && pl.state === 'attack' && pl.move?.air && Math.abs(this.pos.y - pl.pos.y) < 2.5) this.vel.y = Math.max(this.vel.y, -2.5);
    }
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y < 0) { this.pos.y = 0; if (this.vel.y < 0 && this.state !== 'air') this.vel.y = 0; }
    if (this.hover > 0 && this.state !== 'dying' && this.state !== 'air') this.pos.y += (this.hover - this.pos.y) * Math.min(1, dt * 4);
    if (this.state !== 'dying' && this.sp !== 'anchor') g.world.collide(this.pos, this.radius);
    // visuals
    this.root.rotation.y = this.yaw;
    if (this.spinV > 0) { rig.body.rotation.y += this.spinV * dt; this.spinV *= Math.max(0, 1 - 1.6 * dt); if (this.spinV < 1) this.spinV = 0; }
    else rig.body.rotation.y *= Math.max(0, 1 - 10 * dt);
    if (this.state === 'dying' && !this.bigDeath) rig.body.rotation.x += dt * 6;
    rig.setTarget(pose);
    rig.update(dt, rate);
    if (this.state === 'hurt' || this.state === 'stagger') rig.body.position.x = Math.sin(this.st * 70) * 0.04 * Math.max(0, 1 - this.st * 3);
    else rig.body.position.x = 0;
    this.syncAux(g);
    this.postFx(dt, g);
  }
  dispose(scene: THREE.Scene) { this.clearTeles(); super.dispose(scene); }
  keepMomentum = false;
  hover = 0;
  get bigDeath() { return this.sp === 'behemoth' || this.sp === 'walker' || this.sp === 'anchor' || this.isBoss; }
  dyingPose(): Pose { return this.bigDeath ? (this.quad ? quadPose(0, 0, { crouch: 1.3, head: 0.6 }) : merge(POSE_DOWN, { P: [0, -0.6, 0] })) : merge(torso(0, -0.5), L_TUCK, { armR: [-2.4, 0, -0.8], armL: [-2.4, 0, 0.8] }); }
  updateDying(_dt: number, g: Game) {
    if (this.bigDeath) {
      if (Math.random() < 0.35) this.war.wfx.explosion(this.center().add(new THREE.Vector3((Math.random() - 0.5) * this.scale, Math.random() * this.height * 0.4, (Math.random() - 0.5) * this.scale)), 0.6 + Math.random() * 0.6, 0x9dff3a, { scorch: false });
      if (this.st > 1.8) {
        const c = this.center();
        this.war.wfx.explosion(c, 2.6 + this.scale * 0.2, 0xff7a2a, { fire: 40 });
        this.war.wfx.shatter(c, new THREE.Vector3(this.scale * 1.2, this.height, this.scale * 1.2), [0x2a2140, 0x3d2f5c, 0xc9bfa6, 0x4b4a58], 40, 9, 9);
        g.fx.burst(c, [0x2a2140, 0x3d2f5c, 0x9dff3a], 60);
        this.war.shakeAt(this.pos, 1.0); audio.explode(2);
        this.war.bfBlast(this.pos, 7, 30);
        this.dead = true;
      }
      return;
    }
    if ((!this.airborne && this.st > 0.15) || this.st > 1.6) {
      g.fx.burst(this.center(), [0x2a2140, 0x3d2f5c, 0xc9bfa6, 0x9dff3a], this.scale > 1.2 ? 50 : 26);
      g.fx.dustPuff(this.pos, 8);
      this.dead = true;
    }
  }
  postFx(_dt: number, g: Game) {
    if (this.buff > 0.2 && Math.random() < 0.08) g.fx.aura(this.pos, 0xff3ad9, 1, this.height);
    if (this.enrage && Math.random() < 0.2) g.fx.aura(this.pos, 0xff3a3a, 1, this.height);
  }
  syncAux(g: Game) {
    super.syncAux(g);
    if (this.isBoss) this.hpBar.visible = false;
    else if (this.def.kind === 'boss' && this.hp < this.maxHp && this.alive) this.hpBar.visible = true;
    if (this.sp === 'anchor') this.hpBar.position.y = this.pos.y + 7.6;
    if (this.sp === 'walker' || this.sp === 'behemoth') this.mark.position.y = this.pos.y + this.height + 1.2;
  }

  // ------------------------------------------------------------------ AI core
  face(target: THREE.Vector3, dt: number, rate = 8) {
    const want = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
    let d = want - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, rate * dt);
  }
  protected ensureTarget() {
    if (!this.tgt || !this.tgt.alive || this.retarget <= 0) { this.tgt = this.war.pickTarget(this); this.retarget = 0.8 + Math.random() * 0.8; }
    return this.tgt;
  }
  /** move toward a point, sliding around obstacles */
  protected seek(p: THREE.Vector3, out: THREE.Vector3, k = 1) {
    out.set(p.x - this.pos.x, 0, p.z - this.pos.z);
    const l = out.length();
    if (l < 0.3) return out.set(0, 0, 0);
    out.divideScalar(l).multiplyScalar(Math.min(1, l / 1.5) * k);
    // obstacle avoidance: steer tangentially around nearby colliders in the path
    for (const c of this.war.g.world.colliders) {
      const dx = c.x - this.pos.x, dz = c.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > c.r + this.radius + 2.2 || d < 0.01) continue;
      const ahead = (dx * out.x + dz * out.z) / d;
      if (ahead < 0.3) continue;
      const side = (dx * out.z - dz * out.x) > 0 ? 1 : -1;
      out.x += (-dz / d) * side * -1.2 * ahead; out.z += (dx / d) * side * -1.2 * ahead;
    }
    const l2 = out.length(); if (l2 > 1) out.divideScalar(l2);
    return out;
  }
  protected startAttack(kind: string, wind: number, reach: number) {
    this.attack = kind; this.atkWind = wind / (1 + this.buff * 0.25) * (this.enrage ? 0.75 : 1); this.atkReach = reach;
    this.setState('windup'); this.hitThisAttack = false; this.hitSet.clear();
    this.mark.visible = true;
  }
  protected endAttack(cd: number) {
    this.clearTeles(); this.war.release(this);
    this.atkCd = cd * this.war.cdScale();
    this.setState('chase'); this.mark.visible = false; this.keepMomentum = false;
  }

  /** species brains. Writes desired movement into `move` and returns the pose. */
  think(dt: number, g: Game, move: THREE.Vector3): { pose: Pose; rate?: number; move: boolean } {
    switch (this.sp) {
      case 'drone': return this.thinkMelee(dt, g, move);
      case 'raider': return this.thinkRaider(dt, g, move);
      case 'lancer': return this.thinkLancer(dt, g, move);
      case 'bulwark': return this.thinkBulwark(dt, g, move);
      case 'herald': return this.thinkHerald(dt, g, move);
      case 'brute': return this.thinkBrute(dt, g, move);
      case 'behemoth': return this.thinkBehemoth(dt, g, move);
      case 'walker': return this.thinkWalker(dt, g, move);
      case 'anchor': return this.thinkAnchor(dt, g);
      default: return { pose: this.idlePose(), move: false };
    }
  }

  // ---- Trùng Binh: swarm & surround
  thinkMelee(dt: number, _g: Game, move: THREE.Vector3) {
    const t = this.ensureTarget();
    if (!t) return { pose: D_IDLE, move: false };
    const d = this.distT();
    const tac = this.war.tactic;
    if (this.state === 'windup') {
      this.face(t.pos, dt, 7);
      this.mark.visible = Math.floor(this.st * 16) % 2 === 0;
      if (this.st >= this.atkWind) { this.setState('attack'); this.mark.visible = false; audio.swing(0.7); }
      return { pose: D_WIND, move: false };
    }
    if (this.state === 'attack') {
      const fw = this.fw();
      if (this.st < 0.12) this.vel.addScaledVector(fw, 46 * dt);
      if (!this.hitThisAttack && this.st >= 0.06) { this.hitThisAttack = true; this.war.meleeHit(this, 2.3, 55, 10 * this.dmgMul, false); }
      if (this.st > 0.26) this.setState('recover');
      return { pose: D_SLASH, rate: 26, move: false };
    }
    if (this.state === 'recover') { if (this.st > 0.5) this.endAttack(1.0 + Math.random() * 1.6); return { pose: D_SLASH, rate: 6, move: false }; }
    if (this.retreatT > 0) { this.retreatT -= dt; this.seek(this.war.rally(this), move, 1); this.face(this.pos.clone().add(move), dt); return { pose: D_IDLE, move: true }; }
    // slot around target
    const R = tac === 'swarm' || tac === 'allIn' ? 3.0 : tac === 'siege' ? 6.5 : this.slotR;
    const slot = _tv.set(t.pos.x + Math.cos(this.slotA) * R, 0, t.pos.z + Math.sin(this.slotA) * R);
    if (this.state === 'approach') {
      this.seek(t.pos, move, 1.45); this.face(t.pos, dt, 12);
      if (d < 1.5) { this.startAttack('slash', 0.42, 2.3); return { pose: D_WIND, move: false }; }
      if (this.st > 2.5) { this.war.release(this); this.atkCd = 1; this.setState('chase'); }
      return { pose: D_IDLE, move: true };
    }
    this.seek(slot, move, d > R + 3 ? 1 : 0.7);
    this.face(t.pos, dt);
    this.atkCd -= dt * (tac === 'allIn' ? 2 : tac === 'swarm' ? 1.4 : 1);
    if (this.atkCd <= 0 && d < R + 2.5 && this.war.token(this, t)) this.setState('approach');
    return { pose: D_IDLE, move: true };
  }

  // ---- Liệp Thú: hit & run raids, pounces
  thinkRaider(dt: number, g: Game, move: THREE.Vector3) {
    const t = this.ensureTarget();
    if (!t) return { pose: quadPose(this.phase, 0), move: false };
    const d = this.distT();
    if (this.state === 'windup') {
      this.face(t.pos, dt, 9);
      if (this.st >= this.atkWind) {
        const dir = this.dirT().clone();
        const leap = Math.min(16, 6 + d * 1.6);
        this.vel.set(dir.x * leap, 7.5, dir.z * leap); this.pos.y = 0.08;
        this.setState('attack'); this.keepMomentum = true; this.mark.visible = false; audio.dash(); g.fx.dustPuff(this.pos, 6);
      }
      return { pose: quadPose(0, 0, { crouch: 0.9, head: 0.3 }), move: false };
    }
    if (this.state === 'attack') {
      if (!this.hitThisAttack && this.st > 0.08) { if (this.war.meleeHit(this, 1.6, 120, 13 * this.dmgMul, true) > 0) this.hitThisAttack = true; }
      if (!this.airborne && this.st > 0.15) { this.keepMomentum = false; this.vel.multiplyScalar(0.3); this.setState('recover'); }
      return { pose: quadPose(Math.PI * 0.5, 1, { rear: -0.2 }), rate: 20, move: false };
    }
    if (this.state === 'recover') { if (this.st > 0.35) { this.endAttack(1.4 + Math.random()); this.retreatT = 1.3 + Math.random() * 0.8; } return { pose: quadPose(0, 0, { crouch: 0.4 }), move: false }; }
    if (this.retreatT > 0) {
      this.retreatT -= dt;
      const away = this.dirT().clone().negate();
      move.copy(away).add(_tv.set(-away.z, 0, away.x).multiplyScalar(this.circleDir * 0.7)).normalize();
      this.face(this.pos.clone().add(move), dt, 10);
      return { pose: quadPose(this.phase, 1), move: true };
    }
    this.seek(t.pos, move, 1); this.face(t.pos, dt, 10);
    this.atkCd -= dt;
    if (this.atkCd <= 0 && d < 7.5 && d > 1.2) { this.startAttack('pounce', 0.5, 7); const tl = this.war.wfx.lineTele(this.pos, this.dirT(), Math.min(9, d + 2), 1.6, 0.5, 0xff5a3a); this.teles.push(tl); }
    return { pose: quadPose(this.phase, 1), move: true };
  }

  // ---- Xạ Thủ: keep distance, kite, burst fire
  thinkLancer(dt: number, g: Game, move: THREE.Vector3) {
    const t = this.ensureTarget();
    if (!t) return { pose: L_IDLE, move: false };
    const d = this.distT();
    const tac = this.war.tactic;
    if (this.state === 'aim') {
      if (this.st < 0.65) { this.face(t.pos, dt, 10); this.aimDir.copy(this.dirT()); }
      if (this.laser) {
        this.laser.visible = Math.floor(this.st * (this.st > 0.6 ? 20 : 7)) % 2 === 0;
        const from = this.center().setY(this.pos.y + 1.35);
        this.laser.position.copy(from).addScaledVector(this.aimDir, 15);
        this.laser.scale.set(1, 1, 30);
        this.laser.lookAt(from.clone().addScaledVector(this.aimDir, 30));
        (this.laser.material as THREE.MeshBasicMaterial).color.set(0x9dff3a);
      }
      if (this.st >= 0.85) {
        this.burstT -= dt;
        if (this.burstT <= 0 && this.burst > 0) {
          this.burst--; this.burstT = 0.13;
          const from = this.center().setY(this.pos.y + 1.35).addScaledVector(this.aimDir, 1.2);
          const lead = t.fk === 'player' ? g.player.vel.clone().setY(0).multiplyScalar(0.25) : new THREE.Vector3();
          const dir = t.pos.clone().add(lead).setY(from.y - 0.2).sub(from).setY(0).normalize();
          dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * 0.08);
          this.war.fireBolt(from, dir, this, 9 * this.dmgMul, 24, 'bolt');
          audio.plasma();
        }
        if (this.burst <= 0) { if (this.laser) this.laser.visible = false; this.setState('recover'); }
      }
      return { pose: L_AIM, move: false };
    }
    if (this.state === 'recover') { if (this.st > 0.45) this.endAttack(1.8 + Math.random() * 1.8); return { pose: L_AIM, rate: 6, move: false }; }
    const near = 7, far = tac === 'siege' ? 18 : 14;
    if (d < near) {
      if (d < 3.5 && this.blinkCd <= 0) { this.blinkCd = 5; this.war.blink(this, this.dirT().clone().negate(), 7); }
      move.copy(this.dirT()).negate().add(_tv.set(-this.dirT().z, 0, this.dirT().x).multiplyScalar(this.circleDir * 0.5)).normalize();
    } else if (d > far) this.seek(t.pos, move, 1);
    else move.set(-this.dirT().z, 0, this.dirT().x).multiplyScalar(this.circleDir * 0.55);
    if (Math.random() < dt * 0.3) this.circleDir *= -1;
    this.face(t.pos, dt, 8);
    this.atkCd -= dt * (tac === 'siege' ? 1.7 : 1);
    if (this.atkCd <= 0 && d < 24 && this.war.rangedSlot(this)) { this.setState('aim'); this.burst = 3; this.burstT = 0; audio.charge(); this.atkReach = 0; }
    return { pose: L_IDLE, move: true };
  }

  // ---- Thuẫn Giáp: guards commanders, heavy smash, shield bash
  thinkBulwark(dt: number, _g: Game, move: THREE.Vector3) {
    const t = this.ensureTarget();
    if (!t) return { pose: BW_IDLE, move: false };
    const d = this.distT();
    if (this.state === 'windup') {
      this.face(t.pos, dt, 5);
      this.mark.visible = Math.floor(this.st * 14) % 2 === 0;
      if (this.st >= this.atkWind) { this.setState('attack'); this.mark.visible = false; audio.swing(1.2); }
      return { pose: this.attack === 'bash' ? merge(BW_BASH, { armL: [-0.9, -0.3, 0.2] }) : BW_WIND, move: false };
    }
    if (this.state === 'attack') {
      const fw = this.fw();
      if (this.attack === 'bash') { if (this.st < 0.15) this.vel.addScaledVector(fw, 40 * dt); if (!this.hitThisAttack && this.st > 0.08) { this.hitThisAttack = true; this.war.meleeHit(this, 2.2, 60, 11 * this.dmgMul, true); } }
      else if (!this.hitThisAttack && this.st > 0.1) {
        this.hitThisAttack = true;
        const at = this.pos.clone().addScaledVector(fw, 2.2);
        this.war.aoe(at, 2.3, 18 * this.dmgMul, this, true);
        this.war.wfx.fx.ring(at, 2.8, 0xffa040, 0.4); this.war.wfx.fx.crack(at, 1.8); this.war.shakeAt(at, 0.4); audio.boom();
      }
      if (this.st > 0.4) this.setState('recover');
      return { pose: this.attack === 'bash' ? BW_BASH : BW_SMASH, rate: 22, move: false };
    }
    if (this.state === 'recover') { if (this.st > 0.85) this.endAttack(1.6 + Math.random() * 1.4); return { pose: BW_SMASH, rate: 6, move: false }; }
    // guard duty
    this.vip = this.war.findVip(this);
    if (this.vip && this.war.tactic !== 'allIn') {
      const threat = this.tgt ? this.tgt.pos : this.vip.pos;
      const dir = _tv.set(threat.x - this.vip.pos.x, 0, threat.z - this.vip.pos.z).normalize();
      const side = (this.slotA % 1) - 0.5;
      const gp = this.vip.pos.clone().addScaledVector(dir, 2.8 + this.vip.radius).add(new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(side * 3));
      this.seek(gp, move, 1.2); this.face(threat, dt, 6);
      this.atkCd -= dt;
      if (d < 2.4 && this.atkCd <= 0) this.startAttack('bash', 0.38, 2.2);
      return { pose: BW_IDLE, move: true };
    }
    this.seek(t.pos, move, d > 2.2 ? 1 : 0); this.face(t.pos, dt, 5);
    this.atkCd -= dt;
    if (d < 2.6 && this.atkCd <= 0 && this.war.token(this, t)) { if (Math.random() < 0.4) this.startAttack('bash', 0.38, 2.2); else this.startAttack('smash', 0.75, 3.2); }
    return { pose: BW_IDLE, move: true };
  }

  // ---- Sứ Giả: commander — buffs, summons, tactics, blinks away
  thinkHerald(dt: number, g: Game, move: THREE.Vector3) {
    const t = this.ensureTarget();
    this.hover = 0.45 + Math.sin(this.phase * 2.4) * 0.12;
    // aura buff
    const self: Enemy = this;
    for (const e of g.enemies) { if (e !== self && e.alive && (e as unknown as Alien).war && e.pos.distanceToSquared(this.pos) < 196) (e as unknown as Alien).buff = 1; }
    if (Math.random() < dt * 2) g.fx.ring(this.pos, 14, 0xff3ad9, 0.6);
    this.summonT -= dt;
    if (this.summonT <= 0 && this.war.canSpawn(4)) { this.summonT = 11 + Math.random() * 4; this.war.summon(this.pos, 3, ['drone', 'drone', Math.random() < 0.5 ? 'lancer' : 'raider']); }
    if (!t) return { pose: H_IDLE, move: false };
    const d = this.distT();
    if (this.state === 'aim') {
      this.face(t.pos, dt, 6);
      g.fx.chargeIn(this.vm.weapon.getWorldPosition(new THREE.Vector3()), 0xff3ad9, 1, 1.4);
      if (this.st > 0.9) { const from = this.center().setY(this.pos.y + 2.2); this.war.fireBolt(from, this.dirT().clone(), this, 14 * this.dmgMul, 11, 'orb', t); audio.riftOpen(0.5); this.setState('recover'); }
      return { pose: H_CAST, move: false };
    }
    if (this.state === 'recover') { if (this.st > 0.5) this.endAttack(3 + Math.random() * 2); return { pose: H_CAST, rate: 5, move: false }; }
    if (d < 5 && this.blinkCd <= 0) { this.blinkCd = 7; this.war.blink(this, this.dirT().clone().negate(), 11); }
    const want = 13;
    const away = _tv.set(this.pos.x - t.pos.x, 0, this.pos.z - t.pos.z).normalize();
    const gp = t.pos.clone().addScaledVector(away, want);
    this.seek(gp, move, 0.8); this.face(t.pos, dt, 4);
    this.atkCd -= dt;
    if (this.atkCd <= 0 && d < 22) this.setState('aim');
    return { pose: H_IDLE, move: true };
  }

  // ---- Cuồng Bạo: charges, cleaves, slams
  thinkBrute(dt: number, g: Game, move: THREE.Vector3) {
    const t = this.ensureTarget();
    if (!this.enrage && this.hp < this.maxHp * 0.4) { this.enrage = true; this.speedMul = 1.3; this.dmgMul = 1.25; g.fx.ring(this.pos, 4, 0xff3a3a, 0.5); audio.beastRoar(); }
    if (!t) return { pose: BR_IDLE, move: false };
    const d = this.distT();
    const fw = this.fw();
    if (this.state === 'windup') {
      if (this.attack === 'charge') { this.face(t.pos, dt, 4); this.aimDir.copy(this.fw()); }
      else this.face(t.pos, dt, 3);
      this.mark.visible = Math.floor(this.st * 14) % 2 === 0;
      if (this.st >= this.atkWind) { this.setState('attack'); this.mark.visible = false; this.keepMomentum = this.attack === 'charge'; audio.swing(1.4); }
      return { pose: this.attack === 'cleave' ? BR_CLEAVE_W : this.attack === 'slam' ? BR_SLAM_W : merge(BR_CHARGE, { P: [0, -0.3, 0] }), move: false };
    }
    if (this.state === 'attack') {
      if (this.attack === 'cleave' && !this.hitThisAttack && this.st > 0.1) { this.hitThisAttack = true; this.war.meleeHit(this, 3.2, 85, 20 * this.dmgMul, true); g.fx.slash(this.pos, this.yaw, { roll: 0.2, a0: -90, a1: 90, r: 2.6, w: 1.2 }, 1.5, this.scale * 0.8, { power: 0.8 }); }
      if (this.attack === 'slam' && !this.hitThisAttack && this.st > 0.12) {
        this.hitThisAttack = true;
        const at = this.pos.clone().addScaledVector(fw, 1.6);
        this.war.aoe(at, 4.2, 22 * this.dmgMul, this, true); this.war.bfBlast(at, 4, 30);
        g.fx.ring(at, 5, 0xff5a3a, 0.5); g.fx.crack(at, 3, 0xff5a3a); g.fx.debris(at, 18); this.war.shakeAt(at, 0.7); audio.boom();
      }
      if (this.attack === 'charge') {
        if (this.st < 0.75) {
          this.vel.x = this.aimDir.x * 16 * this.speedMul; this.vel.z = this.aimDir.z * 16 * this.speedMul;
          if (Math.random() < 0.5) g.fx.dustPuff(this.pos, 2);
          this.war.sweepHit(this, this.radius + 1.0, 18 * this.dmgMul, true);
          this.war.bfBlast(this.pos, 2.5, 12);
        } else { this.vel.x *= 0.8; this.vel.z *= 0.8; }
      }
      const dur = this.attack === 'charge' ? 0.9 : 0.5;
      if (this.st > dur) this.setState('recover');
      return { pose: this.attack === 'cleave' ? BR_CLEAVE : this.attack === 'slam' ? BR_SLAM : BR_CHARGE, rate: 20, move: false };
    }
    if (this.state === 'recover') { if (this.st > 0.8) this.endAttack(1.2 + Math.random()); return { pose: BR_SLAM, rate: 6, move: false }; }
    this.seek(t.pos, move, d > 2.8 ? 1 : 0); this.face(t.pos, dt, 5);
    this.atkCd -= dt;
    if (this.atkCd <= 0) {
      if (d > 6 && d < 15 && this.chargeCd <= 0) { this.chargeCd = 7; this.startAttack('charge', 0.65, 3); this.teles.push(this.war.wfx.lineTele(this.pos, this.dirT(), 14, 2.4, 0.65)); }
      else if (d < 3.2 && this.war.token(this, t)) { if (Math.random() < 0.55) this.startAttack('cleave', 0.55, 3.2); else { this.startAttack('slam', 0.85, 4.2); this.teles.push(this.war.wfx.telegraph(this.pos.clone().addScaledVector(fw, 1.6), 4.2, 0.85)); } }
    }
    return { pose: BR_IDLE, move: true };
  }

  // ---- Cự Thú Leviathan: stomp, bite sweep, roar, structure-crushing charge
  thinkBehemoth(dt: number, g: Game, move: THREE.Vector3) {
    const t = this.ensureTarget();
    if (!t) return { pose: quadPose(this.phase, 0), move: false };
    const d = this.distT();
    const fw = this.fw();
    if (this.state === 'windup') {
      if (this.attack !== 'charge' || this.st < this.atkWind * 0.6) this.face(t.pos, dt, 1.6);
      this.aimDir.copy(this.fw());
      if (this.attack === 'roar' && Math.random() < 0.5) g.fx.chargeIn(this.center().setY(this.pos.y + 3), 0x9dff3a, 2, 4);
      if (this.st >= this.atkWind) {
        this.setState('attack'); this.keepMomentum = this.attack === 'charge';
        if (this.attack === 'roar') { audio.beastRoar(); audio.warHorn(); this.war.roar(this); }
      }
      const pose = this.attack === 'stomp' ? quadPose(0, 0, { rear: 0.9 * Math.min(1, this.st / this.atkWind), head: -0.4 }) : this.attack === 'bite' ? quadPose(0, 0, { crouch: 0.5, head: -0.6 }) : this.attack === 'roar' ? quadPose(0, 0, { rear: 0.5, head: -0.9 }) : quadPose(0, 0, { crouch: 0.7, head: 0.2 });
      return { pose, rate: 6, move: false };
    }
    if (this.state === 'attack') {
      if (this.attack === 'stomp' && !this.hitThisAttack && this.st > 0.12) {
        this.hitThisAttack = true;
        const at = this.pos.clone().addScaledVector(fw, 3.2);
        this.war.aoe(at, 8, 30 * this.dmgMul, this, true); this.war.bfBlast(at, 9, 60);
        g.fx.ring(at, 10, 0x9dff3a, 0.7); g.fx.ring(at, 7, 0xffffff, 0.5); g.fx.crack(at, 6, 0x9dff3a); g.fx.debris(at, 40); this.war.wfx.smokePuff(at, 14, 2.4, 0x6a5e56, 2);
        this.war.shakeAt(at, 1.2); audio.stomp(); audio.boom();
      }
      if (this.attack === 'bite' && !this.hitThisAttack && this.st > 0.1) { this.hitThisAttack = true; this.war.meleeHit(this, 8.5, 60, 24 * this.dmgMul, true); g.fx.slash(this.pos, this.yaw, { roll: 0.1, a0: -70, a1: 70, r: 6, w: 2 }, 2.4, 1.6, { power: 1 }); audio.boom(); }
      if (this.attack === 'charge') {
        if (this.st < 1.25) {
          this.vel.x = this.aimDir.x * 19; this.vel.z = this.aimDir.z * 19;
          if (Math.random() < 0.7) this.war.wfx.smokePuff(this.pos, 1, 2, 0x6a5e56, 1);
          this.war.sweepHit(this, this.radius + 1.6, 26 * this.dmgMul, true);
          this.war.bfBlast(this.pos.clone().addScaledVector(this.aimDir, 2.5), 4.5, 200);
          if (Math.random() < 0.25) this.war.shakeAt(this.pos, 0.35);
        } else { this.vel.multiplyScalar(0.85); }
      }
      const dur = this.attack === 'charge' ? 1.5 : this.attack === 'roar' ? 1.2 : 0.7;
      if (this.st > dur) this.setState('recover');
      const pose = this.attack === 'stomp' ? quadPose(0, 0, { crouch: 0.5, head: 0.2 }) : this.attack === 'charge' ? quadPose(this.phase * 3, 1, { head: 0.3 }) : this.attack === 'roar' ? quadPose(0, 0, { rear: 0.4, head: -1.0 }) : quadPose(0, 0, { head: 0.4 });
      if (this.attack === 'charge') this.phase += dt * 3;
      return { pose, rate: 14, move: false };
    }
    if (this.state === 'recover') { if (this.st > 1.0) this.endAttack(1.8 + Math.random() * 1.5); return { pose: quadPose(0, 0, { crouch: 0.3 }), rate: 5, move: false }; }
    this.seek(t.pos, move, d > 5 ? 1 : 0.2); this.face(t.pos, dt, 1.4);
    if (Math.random() < dt * 1.4) { g.fx.dustPuff(this.pos, 3, 0x8a7a6a, 2); }
    this.atkCd -= dt;
    if (this.atkCd <= 0) {
      if (this.roarCd <= 0) { this.roarCd = 20; this.startAttack('roar', 0.8, 0); }
      else if (d > 11 && d < 30 && this.chargeCd <= 0) { this.chargeCd = 9; this.startAttack('charge', 1.3, 4); this.teles.push(this.war.wfx.lineTele(this.pos, this.dirT(), 26, 5.5, 1.3)); g.callout('CỰ THÚ LAO TỚI!', 'Né khỏi đường húc!', 'break'); }
      else if (d < 7.5) { this.startAttack('stomp', 1.1, 8); this.teles.push(this.war.wfx.telegraph(this.pos.clone().addScaledVector(fw, 3.2), 8, 1.1)); }
      else if (d < 9) { this.startAttack('bite', 0.85, 8.5); this.teles.push(this.war.wfx.lineTele(this.pos, fw, 9, 7, 0.85)); }
    }
    return { pose: quadPose(this.phase, 0.6), move: true };
  }

  // ---- Chiến Cơ: artillery barrage, sweeping beam, drone deployment
  thinkWalker(dt: number, g: Game, move: THREE.Vector3) {
    const t = this.ensureTarget();
    this.summonT -= dt;
    if (this.summonT <= 0 && this.war.canSpawn(4)) { this.summonT = 17; this.war.summon(this.pos.clone().setY(3), 3, ['drone', 'drone', 'drone'], false); }
    if (!t) return { pose: quadPose(this.phase, 0), move: false };
    const d = this.distT();
    if (this.state === 'windup') {
      this.face(t.pos, dt, 1.4);
      if (this.st >= this.atkWind) { this.setState('attack'); this.burst = this.attack === 'barrage' ? 7 : 0; this.burstT = 0; this.sweepA = -0.65; this.tickT = 0; if (this.attack === 'beam') audio.beamFire(1.5); }
      return { pose: quadPose(0, 0, { head: this.attack === 'barrage' ? -0.7 : 0.1, crouch: 0.3 }), rate: 5, move: false };
    }
    if (this.state === 'attack') {
      const head = this.vm.rig.j.head.getWorldPosition(new THREE.Vector3()).setY(this.pos.y + this.height * 0.85);
      if (this.attack === 'barrage') {
        this.burstT -= dt;
        if (this.burstT <= 0 && this.burst > 0) {
          this.burst--; this.burstT = 0.16;
          const lead = t.fk === 'player' ? g.player.vel.clone().setY(0).multiplyScalar(0.8) : new THREE.Vector3();
          const to = t.pos.clone().add(lead).add(new THREE.Vector3((Math.random() - 0.5) * 9, 0, (Math.random() - 0.5) * 9)).setY(0);
          this.war.fireShell(head, to, this, 16 * this.dmgMul, 1.35, 2.7);
          g.fx.sparks(head, 6, 0xff8a2a, 6); audio.shot();
        }
        if (this.burst <= 0 && this.burstT <= -0.4) this.setState('recover');
      } else {
        this.sweepA += dt * 0.95;
        const base = this.yaw;
        const dir = new THREE.Vector3(Math.sin(base + this.sweepA), 0, Math.cos(base + this.sweepA));
        const end = this.pos.clone().addScaledVector(dir, 26).setY(0.1);
        if (!this.beamRef) this.beamRef = this.war.wfx.beam(head, end, 0.5, 0xff8a2a, 1.5);
        else this.war.wfx.setBeam(this.beamRef, head, end);
        this.tickT -= dt;
        if (this.tickT <= 0) { this.tickT = 0.12; this.war.line(this.pos, dir, 26, 1.2, 7 * this.dmgMul, this, false); }
        if (Math.random() < 0.6) { const p = this.pos.clone().addScaledVector(dir, 6 + Math.random() * 20); g.fx.sparks(p.setY(0.2), 3, 0xff8a2a, 6); if (Math.random() < 0.12) this.war.wfx.addFire(p.setY(0.1), 0.6, 6, false); this.war.wfx.scorch(p, 1.2); }
        if (this.sweepA > 0.65) { this.beamRef = null; this.setState('recover'); }
      }
      return { pose: quadPose(0, 0, { head: this.attack === 'barrage' ? -0.7 : 0.1, crouch: 0.3 }), rate: 5, move: false };
    }
    if (this.state === 'recover') { if (this.st > 1.1) this.endAttack(2.5 + Math.random() * 2); return { pose: quadPose(0, 0), rate: 4, move: false }; }
    if (d < 14) move.copy(this.dirT()).negate().multiplyScalar(0.8);
    else if (d > 28) this.seek(t.pos, move, 1);
    else move.set(-this.dirT().z, 0, this.dirT().x).multiplyScalar(this.circleDir * 0.4);
    this.face(t.pos, dt, 1.2);
    this.atkCd -= dt;
    if (this.atkCd <= 0 && d < 40) {
      if (d < 24 && Math.random() < 0.45) { this.startAttack('beam', 0.9, 26); this.teles.push(this.war.wfx.lineTele(this.pos, this.dirT(), 26, 1.6, 0.9, 0xff8a2a)); }
      else { this.startAttack('barrage', 1.0, 0); audio.artillery(); }
    }
    return { pose: quadPose(this.phase, 0.5), move: true };
  }
  beamRef: ReturnType<WarCampaign['wfx']['beam']> | null = null;

  // ---- Neo Không Gian: shield linked to guardians, periodic reinforcements
  thinkAnchor(dt: number, g: Game) {
    let guards = 0;
    for (const e of this.war.aliens) if (e !== this && e.alive && e.sp !== 'anchor' && e.pos.distanceToSquared(this.pos) < 225) { guards++; if (Math.random() < dt * 1.2) g.fx.bolt(this.pos.clone().setY(4), e.center(), 0x9dff3a, 0.12, 0.6, 0.05, false); }
    const was = this.shielded;
    this.shielded = guards >= 3;
    if (was && !this.shielded) { g.callout('KHIÊN NEO SỤP ĐỔ!', 'Tấn công Neo Không Gian ngay!', 'break'); this.war.wfx.dome(this.pos, 4, 0x9dff3a, 0.5); audio.clang(); }
    if (this.shielded && Math.random() < dt * 4) this.war.wfx.dome(this.pos, 3.6, 0x9dff3a, 0.4);
    this.summonT -= dt;
    if (this.summonT <= 0 && this.war.canSpawn(5)) { this.summonT = 12 + Math.random() * 3; this.war.summon(this.pos.clone().add(new THREE.Vector3(3, 0, 3)), 3, ['drone', Math.random() < 0.5 ? 'lancer' : 'drone', Math.random() < 0.3 ? 'bulwark' : 'raider']); }
    this.vm.rig.body.rotation.y += dt * 0.6;
    if (Math.random() < dt * 6) g.fx.chargeIn(this.pos.clone().setY(5), 0x9dff3a, 1, 3);
    return { pose: {} as Pose, rate: 2, move: false };
  }
}
