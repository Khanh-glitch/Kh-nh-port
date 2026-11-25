import * as THREE from 'three';
import { buildBandit, buildIronOni, type EnemyModel } from './models';
import { merge, torso, L_STANCE, L_LUNGE, L_TUCK, L_AIR, L_WIDE, L_STAND, POSE_HURT, POSE_DOWN, locomotion, A_HIGH_R, A_HIGH_L, A_LOW_R, A_LOW_L } from './poses';
import type { Pose } from './rig';
import type { React } from './moves';
import type { Player } from './player';
import type { Game } from './game';
import { audio } from './audio';

export type EKind = 'grunt' | 'gunner' | 'boss';
type EState = 'spawn' | 'chase' | 'circle' | 'approach' | 'windup' | 'attack' | 'recover' | 'aim' | 'hurt' | 'air' | 'down' | 'getup' | 'dying' | 'stagger';

const P_SPEAR: Pose = merge(torso(-0.3, 0.15), L_STANCE, { armR: [-0.7, 0.3, -0.2], elbowR: [-0.9, 0, 0], handR: [1.1, 0, 0], armL: [-0.9, -0.5, 0.2], elbowL: [-0.6, 0, 0] });
const P_SPEAR_WIND: Pose = merge(torso(-0.7, -0.1), L_STANCE, { armR: [0.4, 0, -0.4], elbowR: [-1.7, 0, 0], handR: [0.4, 0, 0], armL: [-1.0, -0.4, 0.3], elbowL: [-0.4, 0, 0] });
const P_SPEAR_THRUST: Pose = merge(torso(0.2, 0.45), L_LUNGE, { armR: [-1.5, 0.05, 0], elbowR: [0, 0, 0], handR: [1.57, 0, 0], armL: [-1.3, -0.3, 0.2], elbowL: [-0.3, 0, 0] });
const P_AIM: Pose = merge(torso(-0.4, 0.05), L_STANCE, { armR: [-1.55, 0.35, 0], elbowR: [0, 0, 0], handR: [1.57, 0, 0], armL: [-1.45, -0.2, 0.25], elbowL: [-0.5, 0, 0] });
const P_AIR: Pose = merge(torso(0, -0.5), L_TUCK, { armR: [-2.4, 0, -0.8], armL: [-2.4, 0, 0.8] });
const P_SPIN: Pose = merge(torso(0, -0.2), L_AIR, { armR: [0, 0, -1.4], armL: [0, 0, 1.4] });
const P_BOSS: Pose = merge(torso(0, 0.2), L_WIDE, { armR: [-0.5, 0.3, -0.3], elbowR: [-0.8, 0, 0], handR: [1.0, 0, 0], armL: [-0.2, 0, 0.4], elbowL: [-0.5, 0, 0] });
const P_BOSS_SMASH_W: Pose = merge(torso(0, -0.3), L_STANCE, A_HIGH_R, A_HIGH_L);
const P_BOSS_SMASH: Pose = merge(torso(0, 0.7), L_LUNGE, A_LOW_R, A_LOW_L);
const P_BOSS_STOMP_W: Pose = merge(torso(0, -0.1), { thighL: [-1.5, 0, 0.2], kneeL: [1.3, 0, 0], thighR: [0.1, 0, -0.1], armR: [0, 0, -1.2], armL: [0, 0, 1.2], P: [0, 0.05, 0] });
const P_BOSS_STOMP: Pose = merge(torso(0, 0.4), L_WIDE, { armR: [0, 0, -0.9], armL: [0, 0, 0.9] });
const P_BOSS_BEAM_W: Pose = merge(torso(0, -0.5), L_WIDE, { armR: [0.6, 0, -0.6], armL: [0.6, 0, 0.6], head: [-0.6, 0, 0] });
const P_BOSS_BEAM: Pose = merge(torso(0, 0.3), L_WIDE, { armR: [0.4, 0, -0.8], armL: [0.4, 0, 0.8], head: [0.1, 0, 0] });

let markTex: THREE.Texture | null = null;
function exclaimTex() {
  if (markTex) return markTex;
  const c = document.createElement('canvas'); c.width = 8; c.height = 12;
  const x = c.getContext('2d')!;
  x.fillStyle = '#200'; x.fillRect(2, 0, 4, 12);
  x.fillStyle = '#ff3b3b'; x.fillRect(3, 1, 2, 7); x.fillRect(3, 9, 2, 2);
  markTex = new THREE.CanvasTexture(c);
  markTex.magFilter = THREE.NearestFilter; markTex.minFilter = THREE.NearestFilter;
  return markTex;
}

export interface HitInfo { dmg: number; kb: number; up: number; react: React; dir: THREE.Vector3; by?: Player }

export class Enemy {
  groundY = 0;
  frozen = false;
  slowT = 0; slowAmt = 1; curseT = 0; rootT = 0; dreadT = 0; noDodgeT = 0;
  get pinned() { return false; }
  get invulnT() { return this.state === 'spawn' && this.pos.y > this.groundY + 2 ? 1 : 0; }
  get rig() { return this.model.rig; }
  get grounded() { return !this.airborne; }
  set grounded(v: boolean) {
    if (!this.alive || this.state === 'spawn') return;
    if (!v && this.kind !== 'boss') this.setState('air');
    if (v && this.state === 'air') this.setState('chase');
  }
  recoil(dir: THREE.Vector3, beats = 0.5, speed = 8) {
    if (!this.alive || this.frozen || this.kind === 'boss' || this.invulnT > 0) return;
    this.setState('hurt'); this.stunT = beats;
    this.vel.x = dir.x * speed; this.vel.z = dir.z * speed;
    this.token = false; this.mark.visible = false;
    if (this.laser) this.laser.visible = false;
  }
  protected damageAmount(damage: number, g: Game, minimum = 0) {
    return Math.max(minimum, Math.round(damage * (g.tower?.damageScale ?? 1) * (this.curseT > 0 ? 1.22 : 1)));
  }
  protected tickStatus(dt: number) {
    for (const k of ['slowT', 'curseT', 'rootT', 'dreadT', 'noDodgeT'] as const) this[k] = Math.max(0, this[k] - dt);
  }
  dot(damage: number, g: Game, dir: THREE.Vector3) {
    if (!this.alive || this.invulnT > 0) return 0;
    const d = this.damageAmount(damage, g, 1);
    if (d <= 0) return 0;
    this.hp = Math.max(0, this.hp - d); this.dmgTaken += d; this.flashT = 0.08;
    this.lastHitAt = g.time; this.hpBar.visible = true;
    if (this.hp <= 0) this.die(dir, g);
    return d;
  }

  homePad = 0;
  spectral = false;
  enraged = false;
  kind: EKind;
  model: EnemyModel;
  root: THREE.Group;
  pos: THREE.Vector3;
  vel = new THREE.Vector3();
  yaw = 0;
  hp: number; maxHp: number;
  radius: number; height: number; scale: number;
  state: EState = 'spawn';
  st = 0;
  stunT = 0;
  flashT = 0;
  token = false;
  atkCd = 1 + Math.random() * 2;
  circleDir = Math.random() < 0.5 ? 1 : -1;
  poise = 0; poiseMax = 0;
  attack = '';
  dead = false;
  phase = Math.random() * 10;
  spinV = 0;
  hpBar: THREE.Group; hpFill: THREE.Mesh;
  mark: THREE.Sprite;
  laser: THREE.Mesh | null = null;
  aimDir = new THREE.Vector3();
  origEmissive: THREE.Color[] = [];
  lastHitAt = -10;
  hitThisAttack = false;
  bounced = false;
  frozenPose = false;
  dmgTaken = 0;

  constructor(kind: EKind, scene: THREE.Scene, pos: THREE.Vector3, model?: EnemyModel) {
    this.kind = kind;
    this.model = model ?? (kind === 'boss' ? buildIronOni() : buildBandit(kind === 'gunner'));
    this.root = this.model.rig.root;
    this.scale = kind === 'boss' ? 1.9 : 1;
    this.root.scale.setScalar(this.scale);
    this.radius = kind === 'boss' ? 1.1 : 0.45;
    this.height = 1.9 * this.scale;
    this.maxHp = this.hp = kind === 'boss' ? 1500 : kind === 'gunner' ? 30 : 42;
    this.poiseMax = kind === 'boss' ? 240 : 0;
    this.pos = this.root.position;
    this.pos.copy(pos);
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; } });
    this.origEmissive = this.model.mats.map((m) => m.emissive.clone());
    // hp bar
    this.hpBar = new THREE.Group();
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.12), new THREE.MeshBasicMaterial({ color: 0x1a0e10, depthTest: false }));
    this.hpFill = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.07), new THREE.MeshBasicMaterial({ color: kind === 'boss' ? 0xff7a1a : 0xff3b4a, depthTest: false }));
    this.hpFill.position.z = 0.001;
    bg.renderOrder = 10; this.hpFill.renderOrder = 11;
    this.hpBar.add(bg, this.hpFill);
    this.hpBar.visible = false;
    scene.add(this.hpBar);
    this.mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: exclaimTex(), depthTest: false }));
    this.mark.scale.set(0.35, 0.5, 1);
    this.mark.visible = false;
    this.mark.renderOrder = 12;
    scene.add(this.mark);
    if (kind === 'gunner' || kind === 'boss') {
      this.laser = new THREE.Mesh(new THREE.BoxGeometry(kind === 'boss' ? 1.2 : 0.04, kind === 'boss' ? 0.04 : 0.04, 1), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
      this.laser.visible = false;
      scene.add(this.laser);
    }
    scene.add(this.root);
    this.pos.y = kind === 'boss' ? 0 : 7;
    this.vel.y = 0;
    this.model.rig.setTarget(P_AIR);
    this.model.rig.snap();
  }

  get airborne() { return this.pos.y > this.groundY + 0.05; }
  get alive() { return this.state !== 'dying' && !this.dead; }
  center(out = new THREE.Vector3()) { return out.copy(this.pos).setY(this.pos.y + this.height * 0.5); }

  /** time until this enemy's attack would hit the player (for perfect dodge) */
  threat(px: THREE.Vector3): number {
    if (!this.alive || this.frozen || Math.abs(px.y - this.pos.y) > 4) return Infinity;
    const d = Math.hypot(px.x - this.pos.x, px.z - this.pos.z);
    if (this.kind === 'grunt' && this.state === 'windup' && d < 3.6) return 0.55 - this.st;
    if (this.kind === 'grunt' && this.state === 'attack' && this.st < 0.08 && d < 3.2) return 0.06 - this.st;
    if (this.kind === 'boss' && this.state === 'windup') {
      const w = this.windupTime();
      if (this.attack === 'stomp' && d < 6) return w - this.st;
      if (this.attack === 'smash' && d < 6) return w - this.st;
      if (this.attack === 'beam') return w - this.st;
      if (this.attack === 'charge' && d < 5) return w - this.st + 0.15;
    }
    return Infinity;
  }
  windupTime() { return this.attack === 'smash' ? 0.85 : this.attack === 'stomp' ? 0.7 : this.attack === 'beam' ? 1.1 : 0.6; }

  takeHit(h: HitInfo, g: Game): boolean {
    if (!this.alive || this.invulnT > 0) return false;
    h = { ...h, dmg: this.damageAmount(h.dmg, g) };
    this.hp -= h.dmg;
    this.dmgTaken += h.dmg;
    this.flashT = 0.09;
    this.lastHitAt = g.time;
    this.hpBar.visible = true;
    if (this.token) { this.token = false; }
    if (this.laser) this.laser.visible = false;
    this.mark.visible = false;
    const dir = h.dir;
    if (this.kind === 'boss') {
      this.poise += h.dmg;
      const st = this.state === 'stagger';
      if (this.hp <= 0) { this.die(dir, g); return true; }
      if (!st && this.poise >= this.poiseMax) {
        this.poise = 0; this.state = 'stagger'; this.st = 0; this.stunT = 2.6; this.vel.set(0, 0, 0);
        g.callout('BREAK!', 'Phá giáp — dồn sát thương!', 'break');
        audio.clang();
        g.shake(0.6);
      }
      this.vel.addScaledVector(dir, Math.min(h.kb, 4) * (st ? 0.6 : 0.15));
      return true;
    }
    if (this.hp <= 0) { this.die(dir, g, h); return true; }
    const r = h.react;
    this.vel.x = dir.x * h.kb; this.vel.z = dir.z * h.kb;
    if (r === 'launch' || r === 'spin' || (this.airborne && r !== 'slam') || (h.up > 0 && r !== 'light') || (h.up > 0 && this.airborne)) {
      this.vel.y = Math.max(this.vel.y, h.up || 4);
      if (h.up > 0 && !this.airborne) this.pos.y = this.groundY + 0.06;
      this.state = 'air'; this.st = 0; this.bounced = false;
      if (r === 'spin') this.spinV = 18;
    } else if (r === 'slam') {
      this.vel.y = Math.min(this.vel.y, h.up || -18);
      this.state = 'air'; this.st = 0; this.bounced = false;
    } else if (r === 'knock') {
      this.vel.y = Math.max(this.vel.y, h.up || 5);
      this.pos.y = Math.max(this.pos.y, this.groundY + 0.06);
      this.state = 'air'; this.st = 0; this.bounced = true;
    } else if (this.state === 'down') {
      this.stunT = 0.6;
    } else {
      this.state = 'hurt'; this.st = 0; this.stunT = r === 'heavy' ? 0.55 : 0.36;
    }
    return true;
  }

  die(dir: THREE.Vector3, g: Game, h?: HitInfo) {
    this.state = 'dying'; this.st = 0; this.frozen = false;
    this.hpBar.visible = false; this.mark.visible = false;
    if (this.laser) this.laser.visible = false;
    this.token = false;
    const p = this.kind === 'boss' ? 0.3 : 1;
    this.vel.set(dir.x * (8 + (h?.kb || 0)) * p, (this.kind === 'boss' ? 4 : 9), dir.z * (8 + (h?.kb || 0)) * p);
    this.pos.y = Math.max(this.pos.y, 0.1);
    this.spinV = 10 + Math.random() * 10;
    g.onEnemyKilled(this);
  }

  face(target: THREE.Vector3, dt: number, rate = 8) {
    const want = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
    let d = want - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, rate * dt);
  }

  setState(s: EState) { this.state = s; this.st = 0; }

  update(dt: number, g: Game) {
    const rig = this.model.rig;
    const pl = g.tower?.targetFor(this) ?? g.player;
    this.st += dt * (this.enraged ? 1.35 : 1);
    this.phase += dt;
    const toP = new THREE.Vector3(pl.pos.x - this.pos.x, 0, pl.pos.z - this.pos.z);
    const dist = toP.length() + (g.tower && Math.abs(pl.pos.y - this.pos.y)>2.8 ? 12 : 0);
    const dirP = dist > 0.001 ? toP.clone().divideScalar(dist) : new THREE.Vector3(0, 0, 1);
    let pose: Pose = P_SPEAR;
    let rate = 14;
    const grav = this.state === 'dying' ? 26 : this.state === 'air' ? 21 : 30;
    this.tickStatus(dt);
    const frozen = (g.enemyFreeze || this.frozen) && this.alive;
    if (frozen) { rig.update(dt * 0.05, rate); this.syncAux(g); return; }
    let move = new THREE.Vector3();
    const spd = this.kind === 'boss' ? 2.6 : this.kind === 'gunner' ? 3.2 : 3.8;
    const idle = this.kind === 'boss' ? P_BOSS : this.kind === 'gunner' ? merge(P_AIM, { armR: [-0.6, 0.3, -0.1], armL: [-0.7, -0.4, 0.2] }) : P_SPEAR;
    pose = idle;

    switch (this.state) {
      case 'spawn':
        pose = P_AIR;
        if (!this.airborne && this.st > 0.1) {
          g.fx.dustPuff(this.pos, 8);
          if (this.kind === 'boss') { g.fx.ring(this.pos, 9, 0xffa040, 0.8); g.fx.crack(this.pos, 4); g.fx.debris(this.pos, 30); g.shake(1.2); audio.boom(); g.callout('TETSU-ONI', 'Quỷ Sắt — Trùm', 'ult'); this.atkCd = 1.5; }
          this.setState('chase');
        }
        break;
      case 'chase': {
        if (this.kind === 'gunner') {
          if (dist > 11) move.copy(dirP); else if (dist < 7) move.copy(dirP).negate(); else move.set(-dirP.z, 0, dirP.x).multiplyScalar(this.circleDir * 0.6);
          this.face(pl.pos, dt);
          this.atkCd -= dt;
          if (this.atkCd <= 0 && dist < 16 && g.countState('aim') < 2) { this.setState('aim'); audio.charge(); }
        } else if (this.kind === 'boss') {
          move.copy(dirP);
          this.face(pl.pos, dt, 4);
          this.atkCd -= dt;
          if (this.atkCd <= 0) this.chooseBossAttack(dist);
        } else {
          move.copy(dirP);
          this.face(pl.pos, dt);
          if (dist < 5.2) this.setState('circle');
        }
        break;
      }
      case 'circle': {
        const tang = new THREE.Vector3(-dirP.z, 0, dirP.x).multiplyScalar(this.circleDir * 0.55);
        const radial = dirP.clone().multiplyScalar((dist - 4.4) * 0.6);
        move.copy(tang).add(radial);
        this.face(pl.pos, dt);
        this.atkCd -= dt;
        if (Math.random() < dt * 0.3) this.circleDir *= -1;
        if (dist > 7.5) this.setState('chase');
        if (this.atkCd <= 0 && g.requestToken(this)) this.setState('approach');
        break;
      }
      case 'approach':
        move.copy(dirP).multiplyScalar(1.4);
        this.face(pl.pos, dt, 12);
        if (dist < 2.4) { this.setState('windup'); this.mark.visible = true; }
        if (this.st > 2.5) { this.token = false; this.atkCd = 1; this.setState('circle'); }
        break;
      case 'windup': {
        if (this.kind === 'boss') { this.bossWindup(dt, g, dist, dirP); pose = this.bossPose(); break; }
        pose = P_SPEAR_WIND;
        this.face(pl.pos, dt, 6);
        this.mark.visible = Math.floor(this.st * 16) % 2 === 0;
        if (this.st >= 0.55) { this.setState('attack'); this.mark.visible = false; this.hitThisAttack = false; audio.swing(0.7); }
        break;
      }
      case 'attack': {
        if (this.kind === 'boss') { this.bossAttack(dt, g, dist, dirP); pose = this.bossPose(); rate = 20; break; }
        pose = P_SPEAR_THRUST; rate = 26;
        const fw = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        if (this.st < 0.12) this.vel.addScaledVector(fw, 50 * dt);
        if (!this.hitThisAttack && this.st >= 0.06 && this.st < 0.16) {
          const ang = fw.dot(dirP);
          if (dist < 2.6 && ang > 0.4) { this.hitThisAttack = true; pl.takeHit(9, fw, false, this); }
        }
        if (this.st > 0.25) { this.setState('recover'); }
        break;
      }
      case 'recover':
        pose = P_SPEAR_THRUST; rate = 6;
        if (this.st > (this.kind === 'boss' ? 0.9 : 0.65)) { this.token = false; this.atkCd = (this.kind === 'boss' ? 0.8 : 2) + Math.random() * 2; this.setState(this.kind === 'grunt' ? 'circle' : 'chase'); }
        break;
      case 'aim': {
        pose = P_AIM;
        if (this.st < 0.9) { this.face(pl.pos, dt, 10); this.aimDir.copy(dirP); }
        if (this.laser) {
          this.laser.visible = Math.floor(this.st * (this.st > 0.9 ? 20 : 6)) % 2 === 0;
          const from = this.center().setY(this.pos.y + 1.35);
          const len = 30;
          this.laser.position.copy(from).addScaledVector(this.aimDir, len / 2);
          this.laser.scale.set(1, 1, len);
          this.laser.lookAt(from.clone().addScaledVector(this.aimDir, len));
        }
        if (this.st >= 1.2) {
          if (this.laser) this.laser.visible = false;
          const from = this.center().setY(this.pos.y + 1.35).addScaledVector(this.aimDir, 0.8);
          g.enemyShot(from, this.aimDir.clone(), this);
          audio.shot();
          this.atkCd = 2.5 + Math.random() * 2.5;
          this.setState('recover');
        }
        break;
      }
      case 'hurt':
        pose = merge(POSE_HURT, { head: [-0.4 + Math.sin(this.st * 40) * 0.1, 0, 0] });
        rate = 30;
        this.stunT -= dt;
        if (this.stunT <= 0) this.setState(this.kind === 'grunt' ? 'circle' : 'chase');
        break;
      case 'stagger':
        pose = merge(POSE_HURT, { P: [0, -0.3, 0], thighL: [-0.9, 0, 0.2], kneeL: [1.6, 0, 0] });
        this.stunT -= dt;
        if (this.stunT <= 0) { this.atkCd = 0.5; this.setState('chase'); }
        break;
      case 'air':
        pose = this.spinV > 1 ? P_SPIN : P_AIR;
        rate = 20;
        if (!this.airborne && this.st > 0.05) {
          if (this.vel.y < -7 || this.bounced) {
            if (!this.bounced) { this.vel.y = 5; this.pos.y = this.groundY + 0.06; this.bounced = true; g.fx.dustPuff(this.pos, 10); audio.land(); }
            else { this.setState('down'); this.stunT = 1.0; g.fx.dustPuff(this.pos, 8); }
          } else { this.setState('hurt'); this.stunT = 0.25; }
        }
        break;
      case 'down':
        pose = POSE_DOWN; rate = 18;
        this.stunT -= dt;
        if (this.stunT <= 0) this.setState('getup');
        break;
      case 'getup':
        pose = merge(L_STAND, torso(0, 0.6), { P: [0, -0.3, 0] });
        if (this.st > 0.4) this.setState(this.kind === 'grunt' ? 'circle' : 'chase');
        break;
      case 'dying':
        pose = P_AIR; rate = 20;
        if ((!this.airborne && this.st > 0.15) || this.st > 1.6) {
          const cols = this.kind === 'boss' ? [0x4a4f5a, 0x2d3038, 0xff6a1a, 0x8a4a2a] : [0x8a3a2a, 0x3b3430, 0xc8a85a, 0xd9a07a];
          g.fx.burst(this.center(), cols, this.kind === 'boss' ? 90 : 30);
          g.fx.dustPuff(this.pos, 10);
          if (this.kind === 'boss') { g.fx.ring(this.pos, 8, 0xff8a3a, 0.8); audio.boom(); }
          this.dead = true;
        }
        break;
    }

    // locomotion
    const ground = !this.airborne;
    const canMove = ['chase', 'circle', 'approach'].includes(this.state);
    if (canMove && ground) {
      const tv = move.multiplyScalar(spd * (this.rootT > 0 ? 0 : 1) * (this.slowT > 0 ? this.slowAmt : 1) * (this.dreadT > 0 ? 0.85 : 1));
      this.vel.x += (tv.x - this.vel.x) * Math.min(1, dt * 8);
      this.vel.z += (tv.z - this.vel.z) * Math.min(1, dt * 8);
      const sp = Math.hypot(this.vel.x, this.vel.z);
      if (sp > 0.5) {
        this.phase += dt * sp * 2.2;
        const loco = locomotion(this.phase * 2, Math.min(1, sp / 6), 0, 0);
        pose = merge(loco, this.kind === 'gunner' ? { armR: [-0.6, 0.3, -0.1], elbowR: [-0.6, 0, 0], handR: [1.4, 0, 0] } : this.kind === 'grunt' ? { armR: [-0.6, 0.3, -0.2], elbowR: [-0.9, 0, 0], handR: [1.1, 0, 0] } : {});
      }
    } else if (ground && this.state !== 'attack') {
      const f = this.state === 'down' ? 6 : 5;
      this.vel.x *= Math.max(0, 1 - f * dt);
      this.vel.z *= Math.max(0, 1 - f * dt);
    } else if (this.state === 'attack' && ground) {
      this.vel.x *= Math.max(0, 1 - 7 * dt); this.vel.z *= Math.max(0, 1 - 7 * dt);
    }
    if (this.airborne || this.vel.y > 0) {
      this.vel.y -= grav * dt;
      if (this.state === 'air' && g.player.state === 'attack' && g.player.move?.air && Math.abs(this.pos.y - g.player.pos.y) < 2.5) this.vel.y = Math.max(this.vel.y, -2.5);
    }
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y < this.groundY) { this.pos.y = this.groundY; if (this.vel.y < 0 && this.state !== 'air' && this.state !== 'dying') this.vel.y = 0; if (this.state === 'dying' || this.state === 'air') { /* handled */ } }
    if (this.pos.y <= this.groundY && this.vel.y < 0 && this.state !== 'air') this.vel.y = 0;
    if (this.state !== 'dying') g.world.collide(this.pos, this.radius);

    // visuals
    this.root.rotation.y = this.yaw;
    if (this.spinV > 0) { rig.body.rotation.y += this.spinV * dt; this.spinV *= Math.max(0, 1 - 1.6 * dt); if (this.spinV < 1) { this.spinV = 0; } }
    else rig.body.rotation.y *= Math.max(0, 1 - 10 * dt);
    if (this.state === 'dying') rig.body.rotation.x += dt * 6;
    rig.setTarget(pose);
    rig.update(dt, rate);
    if (this.state === 'hurt' || this.state === 'stagger') rig.body.position.x = Math.sin(this.st * 70) * 0.04 * Math.max(0, 1 - this.st * 3);
    else rig.body.position.x = 0;
    this.syncAux(g);
  }

  syncAux(g: Game) {
    this.flashT -= 1 / 60;
    const fl = this.flashT > 0;
    this.model.mats.forEach((m, i) => { if (fl) m.emissive.setRGB(0.9, 0.9, 0.9); else m.emissive.copy(this.origEmissive[i]); });
    const top = this.pos.y + this.height + 0.35;
    this.hpBar.position.set(this.pos.x, top, this.pos.z);
    this.hpBar.quaternion.copy(g.camera.quaternion);
    const f = Math.max(0, this.hp / this.maxHp);
    this.hpFill.scale.x = Math.max(0.001, f);
    this.hpFill.position.x = -(1 - f) * 0.47;
    if (this.kind === 'boss') this.hpBar.visible = false;
    this.mark.position.set(this.pos.x, top + 0.35, this.pos.z);
  }

  // ---------------- boss ----------------
  chooseBossAttack(dist: number) {
    const r = Math.random();
    if (dist < 4) this.attack = r < 0.5 ? 'stomp' : 'smash';
    else if (dist < 7) this.attack = r < 0.5 ? 'smash' : r < 0.75 ? 'charge' : 'beam';
    else this.attack = r < 0.55 ? 'beam' : 'charge';
    this.setState('windup');
    this.mark.visible = true;
    if (this.attack === 'beam') audio.charge();
  }
  bossPose(): Pose {
    const w = this.state === 'windup';
    switch (this.attack) {
      case 'smash': return w ? P_BOSS_SMASH_W : P_BOSS_SMASH;
      case 'stomp': return w ? P_BOSS_STOMP_W : P_BOSS_STOMP;
      case 'beam': return w ? P_BOSS_BEAM_W : P_BOSS_BEAM;
      default: return w ? merge(P_BOSS, torso(0, 0.6), { P: [0, -0.25, 0] }) : merge(locomotion(this.phase * 14, 1, 0, 0.6), { armR: [0.8, 0, -0.4], armL: [0.8, 0, 0.4] });
    }
  }
  bossWindup(dt: number, g: Game, _dist: number, dirP: THREE.Vector3) {
    const W = this.windupTime();
    this.mark.visible = Math.floor(this.st * 14) % 2 === 0;
    if (this.attack === 'beam') {
      if (this.st < W - 0.3) { this.face((g.tower?.targetFor(this) ?? g.player).pos, dt, 5); this.aimDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
      if (this.laser) {
        this.laser.visible = Math.floor(this.st * 12) % 2 === 0;
        const from = this.pos.clone().setY(this.groundY + 0.06);
        this.laser.scale.set(1, 1, 24);
        this.laser.position.copy(from).addScaledVector(this.aimDir, 12);
        this.laser.lookAt(from.clone().addScaledVector(this.aimDir, 24));
      }
    } else if (this.attack === 'charge') {
      this.face((g.tower?.targetFor(this) ?? g.player).pos, dt, 6);
      this.aimDir.copy(dirP);
    } else this.face((g.tower?.targetFor(this) ?? g.player).pos, dt, 3);
    if (this.st >= W) {
      this.setState('attack');
      this.mark.visible = false;
      this.hitThisAttack = false;
      if (this.laser) this.laser.visible = false;
      if (this.attack === 'beam') audio.laser();
    }
  }
  bossAttack(_dt: number, g: Game, dist: number, dirP: THREE.Vector3) {
    const pl = g.tower?.targetFor(this) ?? g.player;
    const fw = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    if (this.attack === 'smash' && !this.hitThisAttack && this.st > 0.12) {
      this.hitThisAttack = true;
      const at = this.pos.clone().addScaledVector(fw, 3.2);
      g.fx.ring(at, 4, 0xffa040, 0.5); g.fx.crack(at, 3); g.fx.debris(at, 16); g.shake(0.7); audio.boom();
      const d = Math.hypot(pl.pos.x - at.x, pl.pos.z - at.z);
      if (Math.abs(pl.pos.y - this.pos.y) < 2.8 && (d < 2.4 || (dist < 4.5 && fw.dot(dirP) > 0.6))) pl.takeHit(18, fw, true, this);
    }
    if (this.attack === 'stomp' && !this.hitThisAttack && this.st > 0.08) {
      this.hitThisAttack = true;
      g.fx.ring(this.pos, 6, 0xffa040, 0.6); g.fx.ring(this.pos, 4, 0xffffff, 0.4); g.fx.debris(this.pos, 20); g.shake(0.8); audio.boom();
      if (dist < 5 && !pl.airborne) pl.takeHit(13, dirP, true, this);
    }
    if (this.attack === 'beam') {
      if (this.laser) {
        this.laser.visible = this.st < 0.55;
        const from = this.pos.clone().setY(this.groundY + 1.6 * this.scale * 0.85);
        this.laser.scale.set(1.4 + Math.sin(this.st * 60) * 0.3, 24, 24);
        this.laser.position.copy(from).addScaledVector(this.aimDir, 12);
        this.laser.lookAt(from.clone().addScaledVector(this.aimDir, 24));
        (this.laser.material as THREE.MeshBasicMaterial).color.set(0xffa040);
        if (Math.random() < 0.6) g.fx.sparks(from.clone().addScaledVector(this.aimDir, Math.random() * 20).setY(this.groundY + 0.2), 2, 0xffa040, 5);
      }
      if (!this.hitThisAttack && this.st < 0.5) {
        const rel = pl.pos.clone().sub(this.pos).setY(0);
        const along = rel.dot(this.aimDir);
        const perp = rel.clone().addScaledVector(this.aimDir, -along).length();
        if (along > 0 && along < 24 && perp < 1.1 && Math.abs(pl.pos.y - this.groundY) < 2.2) { this.hitThisAttack = true; pl.takeHit(18, this.aimDir.clone(), true, this); }
      }
      if (this.st > 0.55 && this.laser) { this.laser.visible = false; (this.laser.material as THREE.MeshBasicMaterial).color.set(0xff2a2a); }
    }
    if (this.attack === 'charge') {
      if (this.st < 0.8) {
        this.vel.x = this.aimDir.x * 15; this.vel.z = this.aimDir.z * 15;
        if (Math.random() < 0.5) g.fx.dustPuff(this.pos, 2);
        if (!this.hitThisAttack && dist < this.radius + 1.0) { this.hitThisAttack = true; pl.takeHit(15, this.aimDir.clone(), true, this); g.shake(0.5); }
      } else { this.vel.x *= 0.8; this.vel.z *= 0.8; }
    }
    const dur = this.attack === 'charge' ? 0.9 : this.attack === 'beam' ? 0.7 : 0.45;
    if (this.st > dur) this.setState('recover');
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.root);
    scene.remove(this.hpBar);
    scene.remove(this.mark);
    if (this.laser) { scene.remove(this.laser); this.laser.geometry.dispose(); (this.laser.material as THREE.Material).dispose(); }
    this.hpBar.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    (this.mark.material as THREE.Material).dispose();
    this.model.mats.forEach((m) => m.dispose());
  }
}
