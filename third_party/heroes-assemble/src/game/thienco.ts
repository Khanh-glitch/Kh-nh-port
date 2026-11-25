import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, angDiff, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import type { HitDef, MoveDef } from './moves';
import type { Action } from './input';
import { buildThienCo, type ThienCoModel } from './thiencoModel';
import { TCT, T_CHAINS, T_HUD_SKILLS, T_SHOTS, tcLocomotion, POSE_FLIGHT, POSE_HOVER, POSE_LAND, TA_SPREAD, TA_PALMS_BOTH, TA_BRACE_BACK, type ShotDef } from './thiencoMoves';
import { merge, torso, L_CROUCH, L_AIR, L_TUCK, L_WIDE, idleBreath } from './poses';
import { L_PLANT } from './transonMoves';
import type { Pose } from './rig';
import { TechFX, Thruster, Beam } from './vfx/techFx';
import { characterAudio } from './audio';
const audio = characterAudio('thienco');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const ZV = new THREE.Vector3(0, 0, 1);

interface Shot { kind: 'bolt' | 'orb' | 'missile'; mesh: THREE.Group; pos: THREE.Vector3; vel: THREE.Vector3; t: number; life: number; dmg: number; target: Target | null; done: boolean; seed: number }

/**
 * Thiên Cơ — Mk.Ø "Steel Crane" armour. A weight-class brawler who cheats gravity with thrusters:
 * ground servos hit like pistons, palms open into plasma cannons, micro-missiles hunt, the chest core
 * fires a sweeping beam, and the whole fight can lift into the air on a finite energy budget.
 */
export class ThienCo extends Player {
  tcm: ThienCoModel;
  tfx: TechFX;
  energy = 100; maxEnergy = 100; overheatT = 0;
  flying = false; hoverY = 3.0; boostT = 0; jumpBurstT = 0; landT = 0; fallV = 0; wasAir = false; steamT = 0;
  palmT: [number, number] = [0, 0];
  thr: { back: Thruster[]; feet: Thruster[]; palms: Thruster[] };
  shots: Shot[] = [];
  beam: Beam | null = null; beamDir = new THREE.Vector3(); beamTick = 0;
  ultOpp: Target | null = null; ultFrom = new THREE.Vector3(); ultTo = new THREE.Vector3(); ultShots = 0;

  constructor(g: Game) {
    super(g);
    this.tcm = this.m as ThienCoModel;
    this.char = 'thienco';
    this.maxHp = 260; this.hp = 260;
    this.walkSpeed = 6.6; this.runSpeed = 9.6;
    this.auraCols = [0x9a5cff, 0x5ff2ff];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 't_chargedpalm', skl: 't_beam' };
    this.chargeTimes = { atk: 0.6, skl: 0.7 };
    this.hudSkills = T_HUD_SKILLS;
    this.bladed = false;
    this.ultIntroT = 1.4;
    this.introQuote = 'Hệ thống Mk.Ø trực tuyến. Khóa mục tiêu.';
    this.winQuotes = ['Mô phỏng kết thúc. Kết quả: như dự đoán.', 'Lõi còn 40%. Ngươi thì hết rồi.', 'Bay lên đi — nếu ngươi làm được.'];
    this.tfx = new TechFX(g.fx);
    const mk = (anchors: THREE.Group[], size: number) => anchors.map((a) => { const t = this.tfx.thruster(size); a.add(t.group); return t; });
    this.thr = { back: mk(this.tcm.backNozzles, 0.17), feet: mk(this.tcm.footNozzles, 0.11), palms: mk(this.tcm.palmNozzles, 0.075) };
  }
  protected build(): HeroModel { return buildThienCo(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return TCT[s] ?? TCT[1]; }
  applyStyle(s: number) { this.style = s; }
  updateSpirit() { /* no spirit blade */ }
  get resource(): Resource { return { v: this.energy, max: this.maxEnergy, label: this.overheatT > 0 ? 'QUÁ NHIỆT' : 'LÕI', color: this.overheatT > 0 ? '#ff7a40' : this.energy < 25 ? '#ffb050' : '#b06cff', hot: this.overheatT > 0 }; }
  get statusText() { return this.overheatT > 0 ? `QUÁ NHIỆT — làm mát ${this.overheatT.toFixed(1)}s` : this.flying ? 'ĐANG BAY · Space hạ cánh · Shift tăng tốc' : null; }

  reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.energy = this.maxEnergy; this.overheatT = 0; this.flying = false; this.boostT = 0; this.landT = 0;
    this.killShots(); this.killBeam();
    this.m.rig.body.rotation.z = 0;
  }

  // ---------------- poses ----------------
  protected locoPose(phase: number, speed01: number): Pose { return tcLocomotion(phase, speed01); }
  protected airPose(): Pose { return this.vel.y > 2 ? merge(torso(0, -0.1), L_TUCK, TA_BRACE_BACK) : merge(TCT[1], L_AIR); }
  protected idlePose(): Pose { return this.landT > 0 ? POSE_LAND : idleBreath(this.stance(this.style), this.g.time); }
  protected chargePose(): Pose { return merge(torso(0.3, 0.2), L_PLANT, { armR: [0.4, 0.2, -0.4], elbowR: [-2.2, 0, 0], handR: [0, 0, 0], armL: [-1.2, -0.2, 0.3], elbowL: [-0.4, 0, 0], handL: [-0.3, 0, 0] }); }
  protected chargeFx(ready: boolean) {
    const p = this.palmPos('R', _v).clone();
    this.g.fx.chargeIn(p.clone().setY(p.y - 1.1), ready ? this.theme.accent : this.theme.main, 2, 1.8);
    if (Math.random() < 0.5) this.g.fx.glow.spawn(p.x, p.y, p.z, 0, 0.5, 0, 0.2, 0.06, ready ? 0xffffff : this.theme.main, 0, 2, { kind: 2, hdr: 2.6 });
    this.palmT[1] = 0.1;
  }

  // ---------------- selection ----------------
  selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = T_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 't_counterblast'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.4 || this.sprinting) return 't_slideshot';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 't_retreatshot';
    if (this.target && this.chainStep === 0) {
      const d = this.distTo(this.target);
      if (d > 4.8 && d < 12) { this.chainStep = 1; return 't_boostpunch'; }
    }
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = T_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  selectSkill(): string | null {
    if (this.overheatT > 0) return null;
    let id: string;
    if (!this.grounded) id = 't_missilerain';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 't_pulse';
    else { const r = this.intent(); id = r === 'fwd' ? 't_booststrike' : r === 'back' ? 't_missiles' : 't_bolts'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['t_bolts', 't_booststrike', 't_missiles', 't_pulse'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  tryAction(a: Action): boolean {
    const g = this.g;
    if (a === 'jump') {
      if (g.tower?.hanging(this)) return false;
      if (this.grounded) {
        this.vel.y = this.overheatT > 0 ? 10 : 12.5; this.grounded = false; this.jumps = 1; this.airStep = 0; this.airDodged = false; this.state = 'move'; this.move = null;
        this.jumpBurstT = 0.25; this.energy = Math.max(0, this.energy - 2);
        this.tfx.liftoff(this.pos, 0.8); audio.jump();
        return true;
      }
      if (this.flying) { this.land(); return true; }
      if (this.overheatT > 0 || this.energy < 12) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.2), 0, 'info', 'LÕI YẾU'); return true; }
      this.takeOff();
      return true;
    }
    if (a === 'dodge' && this.flying && !this.grounded) {
      if (g.time - this.lastDodge < 0.3) return true;
      if (this.energy < 8) { audio.ui(); return true; }
      this.airDodged = false; this.energy -= 8; this.boostT = 0.32;
      const from = this.pos.clone();
      this.startDodge();
      this.tfx.boostStreak(from.clone().setY(from.y - 0.4), from.clone().addScaledVector(this.dodgeDir, 4).setY(from.y - 0.4));
      return true;
    }
    if (a === 'skl' && this.overheatT > 0) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.2), 0, 'info', 'QUÁ NHIỆT'); return true; }
    if (a === 'skl') {
      const id = this.selectSkill();
      const cost = id ? (T_COST[id] ?? 0) : 0;
      if (id && this.energy < cost) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.2), 0, 'info', 'THIẾU NĂNG LƯỢNG'); return true; }
    }
    return super.tryAction(a);
  }
  takeOff() {
    const g = this.g;
    this.hoverY = this.floorAt() + 3.4;
    this.flying = true; this.state = 'fly'; this.move = null;
    this.vel.y = Math.max(this.vel.y, 4); this.jumps = 2; this.airDodged = false;
    this.energy -= 10;
    this.tfx.liftoff(this.pos, 1.2); audio.thrust(0.5, 0.5); audio.servo();
    g.speedLines(0.3);
    if (this === g.player) g.callout('CẤT CÁNH', 'Phản lực toàn phần — Space để hạ cánh', 'normal', 'p');
  }
  land() {
    this.flying = false;
    if (this.state === 'fly') this.state = 'move';
    this.vel.y = Math.min(this.vel.y, -3);
    audio.thrust(0.2, 0.2);
    this.m.rig.body.rotation.z = 0;
  }
  endMove() {
    super.endMove();
    if (this.flying && !this.grounded) this.state = 'fly';
    if (this.beam) this.killBeam();
  }

  // ---------------- flight state ----------------
  protected extraState(dt: number) {
    if (this.state !== 'fly') return null;
    const g = this.g;
    const want = (g.tower ? Math.max(this.hoverY, this.floorAt() + 1.3) : this.hoverY) + Math.sin(g.time * 2.1) * 0.12;
    this.vel.y += ((want - this.pos.y) * 9 - this.vel.y * 4.5) * dt;
    const moving = this.wish.lengthSq() > 0.01;
    const maxSp = this.boostT > 0 ? 18 : 12.5;
    const tv = _v.copy(this.wish).multiplyScalar(maxSp);
    const acc = moving ? 8 : 5;
    this.vel.x += (tv.x - this.vel.x) * Math.min(1, acc * dt);
    this.vel.z += (tv.z - this.vel.z) * Math.min(1, acc * dt);
    const sp = Math.hypot(this.vel.x, this.vel.z);
    const tgt = this.target && this.target.alive ? this.target : null;
    if (tgt && this.distTo(tgt) < 13 && sp < 9) this.yaw += angDiff(this.yaw, Math.atan2(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z)) * Math.min(1, 8 * dt);
    else if (moving) this.yaw += angDiff(this.yaw, Math.atan2(this.wish.x, this.wish.z)) * Math.min(1, 9 * dt);
    // bank into turns
    const fw = this.facing(_v2);
    const lat = (fw.x * this.vel.z - fw.z * this.vel.x) / 12;
    const body = this.m.rig.body;
    body.rotation.z += (THREE.MathUtils.clamp(lat, -1, 1) * 0.42 - body.rotation.z) * Math.min(1, dt * 6);
    const k = Math.min(1, sp / 12);
    const pose: Pose = merge(POSE_HOVER, k > 0.3 ? { spine: [0.1 + 0.45 * k, 0, 0], chest: [0.1 + 0.4 * k, 0, 0], head: [-0.2 - 0.7 * k, 0, 0], thighL: [0.1 + 0.4 * k, 0, 0.12], thighR: [0.05 + 0.35 * k, 0, -0.12], kneeL: [0.25, 0, 0], kneeR: [0.2, 0, 0] } : {}, k > 0.6 ? POSE_FLIGHT : {});
    if (sp > 10) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.08; g.fx.ghost(this.root, this.theme.accent, 0.2, 0.3); } }
    return { pose, rate: 10, grav: 0 };
  }

  // ---------------- energy ----------------
  private overheat() {
    const g = this.g;
    this.energy = 0; this.overheatT = 2.8;
    if (this.flying) this.land();
    audio.overheat();
    g.callout('QUÁ NHIỆT!', 'Lõi năng lượng ngắt — chỉ còn cận chiến', 'normal', this === g.player ? 'p' : 'b');
    for (const v of this.tcm.chestVents) this.tfx.steam(v.getWorldPosition(_v).clone(), 4);
    g.damageNumber(this.pos.clone().setY(this.pos.y + 2.3), 0, 'info', 'QUÁ NHIỆT');
  }

  update(dt: number) {
    const g = this.g;
    if (!this.frozen && this.state !== 'dead') {
      if (this.overheatT > 0) {
        this.overheatT -= dt;
        this.steamT -= dt;
        if (this.steamT <= 0) { this.steamT = 0.14; const v = this.tcm.chestVents[Math.floor(Math.random() * this.tcm.chestVents.length)]; this.tfx.steam(v.getWorldPosition(_v).clone(), 1); }
        if (this.overheatT <= 0) { this.energy = 40; audio.servo(); audio.lockOn(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.3), 0, 'info', 'LÕI HỒI PHỤC'); this.tfx.corePulse(this.m.rig.j.chest.getWorldPosition(_v).clone(), 0.8); }
      } else if (this.state !== 'ult') {
        const sp = Math.hypot(this.vel.x, this.vel.z);
        if (this.flying) this.energy -= dt * (9 + sp * 0.3);
        else if (!this.beam && !(this.state === 'move' && (this.chargeAtk > 0.15 || this.chargeSkl > 0.15))) this.energy += dt * (this.grounded ? 15 : 5);
        if (this.energy <= 0) this.overheat();
      }
      this.energy = THREE.MathUtils.clamp(this.energy, 0, this.maxEnergy);
    }
    super.update(dt);
    // reconcile flight
    if (this.flying && this.grounded) { this.flying = false; this.m.rig.body.rotation.z = 0; }
    if (this.flying && this.state === 'move' && !this.grounded) this.state = 'fly';
    if (!this.flying && this.state === 'fly') this.state = 'move';
    if (this.state !== 'fly') this.m.rig.body.rotation.z *= Math.max(0, 1 - dt * 8);
  }

  // ---------------- hit visuals ----------------
  private palmPos(hand: 'L' | 'R', out: THREE.Vector3) { return (hand === 'L' ? this.tcm.palmNozzles[0] : this.tcm.palmNozzles[1]).getWorldPosition(out); }
  protected hitFx(h: HitDef) {
    const g = this.g, fx = g.fx, th = this.theme;
    const power = Math.min(1.2, (h.sfx === 'huge' ? 0.85 : h.sfx === 'heavy' ? 0.6 : 0.35) + Math.min(0.3, h.dmg / 60));
    const fw = this.facing();
    switch (h.vfx) {
      case 'piston': { const p = this.m.rig.j.handR.getWorldPosition(_v).clone(); fx.star(p, th.accent, 1 + power, 0.08, 4); for (let i = 0; i < 4; i++) fx.glow.spawn(p.x, p.y, p.z, fw.x * 8 + (Math.random() - 0.5) * 3, 1, fw.z * 8 + (Math.random() - 0.5) * 3, 0.14, 0.05, th.accent, 0, 4, { kind: 1, hdr: 2.2 }); audio.swing(0.9 + power * 0.4); audio.servo(); break; }
      case 'kick': { const p = this.m.rig.j.footR.getWorldPosition(_v).clone(); fx.star(p, th.accent, 1 + power, 0.08, 4); fx.slash(this.pos, this.yaw, { roll: Math.PI / 2 + 0.4, a0: -90, a1: 60, r: 1.6, w: 1.1, col: th.accent }, 1.0, 1, { power: power * 0.7, theme: th }); audio.swing(1.0); break; }
      case 'palmBlast': { const p = this.palmPos('R', _v).clone(); this.tfx.palmFlash(p, fw, power); this.palmT = [0.15, 0.15]; fx.sphereBurst(p.clone().addScaledVector(fw, 0.6), 1 + power, th.main, 0.2, 1.8); audio.zap(); audio.plasmaBig(); g.speedLines(0.25); break; }
      case 'pulse': { const c = this.pos.clone().setY(this.pos.y + 1.1); this.tfx.scanSweep(this.pos, h.range, 0.6); fx.sphereBurst(c, h.range, th.accent, 0.35, 1.3); fx.ring(c, h.range * 1.2, th.main, 0.3, 0, true); fx.pressureLines(c, new THREE.Vector3(0, 1, 0), 14, th.accent, 1.6); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; fx.glow.spawn(c.x, c.y, c.z, Math.cos(a) * 12, 0, Math.sin(a) * 12, 0.4, 0.06, i % 2 ? th.main : th.accent, 0, 2, { kind: 1, hdr: 2.4 }); } fx.light(c, th.accent, 40, 0.3, 14); audio.plasmaBig(); audio.thrust(0.3, 0.3); break; }
      case 'none': break;
      default: audio.swing(1);
    }
  }
  protected dashHitFx(e: Target) {
    const c = e.center();
    this.g.fx.star(c, this.theme.accent, 2.4, 0.12, 4);
    this.g.fx.pressureLines(c, this.facing(), 8, this.theme.accent, 0.9);
    this.g.fx.sphereBurst(c, 1.6, this.theme.main, 0.2, 1.6);
    audio.servo();
  }
  protected dashEndFx(from: THREE.Vector3) {
    this.tfx.boostStreak(from, this.pos);
    this.boostT = 0.1;
  }

  // ---------------- moves ----------------
  protected moveStarted(mv: MoveDef) {
    if (mv.energy) this.energy = Math.max(0, this.energy - mv.energy);
    if (mv.special === 'boostDash') { this.boostT = 0.5; audio.thrust(0.4, 0.45); }
    if (mv.special === 'backBoost') this.boostT = 0.22;
    if (mv.special === 'missiles') { audio.lockOn(); if (this.target && this.target.alive) { const t = this.target; this.tfx.lockOn(() => t.pos, 1.0); } }
    if (mv.special === 'pulse') { audio.charge(); }
    if (mv.special === 'beam') { audio.charge(); this.tfx.corePulse(this.m.rig.j.chest.getWorldPosition(_v).clone(), 0.8); }
    if (mv.id === 't_chargedpalm') this.palmT[1] = 0.4;
  }
  protected moveTick(mv: MoveDef, t: number, _prevT: number, dt: number) {
    const g = this.g;
    const defs = T_SHOTS[mv.id];
    if (defs) for (let i = 0; i < defs.length; i++) { if (t >= defs[i].t && !this.fired.has('s' + i)) { this.fired.add('s' + i); this.fire(defs[i]); } }
    if (mv.special === 'footBoost' && t < 0.25) this.jumpBurstT = 0.08;
    if (mv.special === 'beam') this.tickBeam(t, dt);
    if (mv.special === 'dive' && this.fired.has('land') && !this.fired.has('land2')) { this.fired.add('land2'); this.tfx.landing(this.pos, 1.1); this.landT = 0.3; }
    if (mv.special === 'dive' && !this.fired.has('land')) { this.jumpBurstT = 0.08; this.boostT = 0.05; }
    void g;
  }

  // ---------------- projectiles ----------------
  private fire(def: ShotDef) {
    const g = this.g;
    const origin = this.palmPos(def.hand, new THREE.Vector3());
    const tgt = this.target && this.target.alive ? this.target : null;
    const speed = def.speed ?? (def.kind === 'missile' ? 14 : 36);
    const dir = new THREE.Vector3();
    if (def.kind === 'missile') {
      const side = def.hand === 'L' ? 1 : -1;
      const fw = this.facing(_v2);
      dir.set(fw.x * 0.3 + (-fw.z) * side * 0.5, this.flying ? -0.4 : 1, fw.z * 0.3 + fw.x * side * 0.5).normalize();
      dir.x += (this.g.combatRandom() - 0.5) * 0.3; dir.z += (this.g.combatRandom() - 0.5) * 0.3; dir.normalize();
      audio.missileLaunch();
      if (def.hand === 'L') this.tcm.wings[0].rotation.y = 0.5; else this.tcm.wings[1].rotation.y = -0.5;
      const sm = this.tcm.backNozzles[def.hand === 'L' ? 0 : 1].getWorldPosition(_v3).clone();
      g.fx.smoke(sm, 2, 0xd8dce4, 1.2, 0.2);
    } else {
      if (tgt && this.distTo(tgt) < 22) {
        const c = tgt.center(_v2);
        dir.copy(c).sub(origin).normalize();
        if (this.ai) { const lead = this.ai.leadFor(speed); dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), lead); }
      } else { this.facing(dir); if (!this.grounded) { dir.y = -0.35; dir.normalize(); } }
      this.tfx.palmFlash(origin, dir, def.kind === 'orb' ? 1.1 : 0.55);
      if (def.kind === 'orb') { audio.plasmaBig(); g.shake(0.3); g.speedLines(0.35); g.fx.ring(origin, 2, this.theme.main, 0.25, 0, true); } else audio.zap();
      this.palmT[def.hand === 'L' ? 0 : 1] = 0.14;
      // recoil
      this.vel.addScaledVector(dir, def.kind === 'orb' ? -2.5 : -0.6);
    }
    const mesh = def.kind === 'bolt' ? this.tfx.boltMesh() : def.kind === 'orb' ? this.tfx.orbMesh() : this.tfx.missileMesh();
    mesh.position.copy(origin);
    this.shots.push({ kind: def.kind, mesh, pos: origin.clone(), vel: dir.multiplyScalar(speed), t: 0, life: def.kind === 'bolt' ? 0.75 : def.kind === 'orb' ? 1.6 : 2.8, dmg: def.dmg, target: tgt, done: false, seed: this.g.combatRandom() * 10 });
  }
  private explodeAt(s: Shot, size: number, r: number, react: 'light' | 'heavy' | 'knock', kb: number, up: number) {
    const g = this.g;
    this.tfx.explosion(s.pos, size, this.state === 'ult' ? .996 : 0);
    for (const e of this.foes) {
      if (!e.alive) continue;
      const dd = Math.hypot(e.pos.x - s.pos.x, e.pos.z - s.pos.z);
      if (dd < e.radius + r && Math.abs(e.pos.y + 1 - s.pos.y) < 2.4) {
        const dir = e.pos.clone().sub(s.pos).setY(0).normalize();
        this.strike(e, s.dmg, kb, up, react, dir, size >= 2 ? 'huge' : 'heavy', size >= 2 ? 0.1 : 0.03, size >= 2 ? 0.5 : 0.2, true);
      }
    }
    g.shake(0.15 * size);
  }
  private updateShots(dt: number) {
    if (dt <= 0) return;
    const g = this.g;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.t += dt;
      if (s.kind === 'missile') {
        const tgt = s.target && s.target.alive ? s.target : null;
        if (s.t > 0.22 && tgt) {
          const want = tgt.center(_v).sub(s.pos).normalize().multiplyScalar(26);
          const turn = Math.min(1, (3.5 + s.t * 3) * dt);
          s.vel.lerp(want, turn);
          const sp = s.vel.length(); const wantSp = Math.min(26, 14 + s.t * 18);
          s.vel.multiplyScalar(wantSp / Math.max(0.01, sp));
          // weave
          s.vel.x += Math.sin(s.t * 14 + s.seed) * 1.2; s.vel.z += Math.cos(s.t * 12 + s.seed) * 1.2;
        } else if (s.t > 0.22) s.vel.y -= 14 * dt;
        s.pos.addScaledVector(s.vel, dt);
        s.mesh.position.copy(s.pos);
        s.mesh.quaternion.setFromUnitVectors(ZV, _v.copy(s.vel).normalize());
        this.tfx.missileTrail(s.pos, _v.copy(s.vel).normalize());
        const near = tgt ? Math.hypot(tgt.pos.x - s.pos.x, tgt.pos.z - s.pos.z) < tgt.radius + 0.9 && Math.abs(tgt.pos.y + 1 - s.pos.y) < 1.5 : false;
        const floor = this.floorAt(s.pos);
        if (near || s.pos.y < floor + 0.12 || s.t > s.life || (!g.tower && Math.hypot(s.pos.x, s.pos.z) > g.world.limit + 1)) {
          if (s.pos.y < floor + 0.12) s.pos.y = floor + 0.15;
          this.explodeAt(s, 1, 1.9, 'heavy', 3, 1.5);
          s.done = true;
        }
      } else {
        s.pos.addScaledVector(s.vel, dt);
        s.mesh.position.copy(s.pos);
        s.mesh.quaternion.setFromUnitVectors(ZV, _v.copy(s.vel).normalize());
        if (s.kind === 'bolt') { this.tfx.boltTrail(s.pos, _v.copy(s.vel).normalize()); this.tfx.boltTrail(s.pos.clone().addScaledVector(s.vel, -dt * 0.5), _v); }
        else { s.mesh.rotation.z += dt * 6; this.tfx.orbTrail(s.pos); this.tfx.orbTrail(s.pos); }
        const rad = s.kind === 'orb' ? 1.1 : 0.75;
        for (const e of this.foes) {
          if (!e.alive) continue;
          const dd = Math.hypot(e.pos.x - s.pos.x, e.pos.z - s.pos.z);
          if (dd < e.radius + rad && s.pos.y > e.pos.y - 0.2 && s.pos.y < e.pos.y + e.height + 0.4) {
            if (s.kind === 'orb') this.explodeAt(s, 2.2, 2.6, 'knock', 7, 4);
            else { const dir = _v.copy(s.vel).setY(0).normalize(); this.strike(e, s.dmg, 1.5, 0, 'light', dir.clone(), 'heavy', 0.04, 0.2, true); this.tfx.boltHit(s.pos, dir); }
            s.done = true; break;
          }
        }
        const floor = this.floorAt(s.pos);
        if (!s.done && (s.t > s.life || s.pos.y < floor + 0.05 || (!g.tower && Math.hypot(s.pos.x, s.pos.z) > g.world.limit + 0.5))) {
          if (s.pos.y < floor + 0.05) s.pos.y = floor + 0.08;
          if (s.kind === 'orb') this.explodeAt(s, 2.2, 2.6, 'knock', 7, 4); else this.tfx.boltHit(s.pos, _v.copy(s.vel).normalize());
          s.done = true;
        }
      }
      if (s.done) { g.fx.removeObj(s.mesh); this.shots.splice(i, 1); }
    }
  }
  private killShots() { for (const s of this.shots) this.g.fx.removeObj(s.mesh); this.shots = []; }

  // ---------------- core beam ----------------
  private tickBeam(t: number, dt: number) {
    const g = this.g;
    if (t < 0.35) return;
    if (t >= 1.2) { if (this.beam) this.killBeam(true); return; }
    const chest = this.m.rig.j.chest.getWorldPosition(_v3).clone();
    const from = chest.addScaledVector(this.facing(_v), 0.35);
    if (!this.beam) {
      this.beam = this.tfx.beam();
      this.beamDir.copy(this.facing()); this.beamDir.y = -0.03; this.beamDir.normalize();
      audio.beamFire(0.9); g.speedLines(0.5); g.shake(0.4);
      this.tfx.corePulse(from, 1.4);
      g.fx.ring(this.pos, 3, this.theme.main, 0.4, 0.1);
      this.beamTick = 0;
    }
    const tgt = this.target && this.target.alive ? this.target : null;
    if (tgt) { const want = tgt.center(_v2).sub(from).normalize(); this.beamDir.lerp(want, Math.min(1, 2.6 * dt)).normalize(); }
    this.yaw = Math.atan2(this.beamDir.x, this.beamDir.z);
    const len = 18;
    this.beam.update(from, this.beamDir, len, 1, dt);
    g.shake(0.04);
    if (Math.random() < 0.3) g.fx.light(from, this.theme.main, 20, 0.1, 8);
    this.beamTick -= dt;
    if (this.beamTick <= 0) {
      this.beamTick = 0.1;
      for (const e of this.foes) {
        if (!e.alive) continue;
        const c = e.center(_v2);
        const rel = c.clone().sub(from);
        const along = rel.dot(this.beamDir);
        if (along < 0 || along > len) continue;
        const perp = rel.clone().addScaledVector(this.beamDir, -along).length();
        if (perp < e.radius + 1.0) {
          const dir = this.beamDir.clone().setY(0).normalize();
          this.strike(e, 4, 1.2, 0.3, 'light', dir, 'light', 0.02, 0.1);
          g.fx.sparks(c, 6, this.theme.accent, 10, 0.06);
        }
      }
    }
  }
  private killBeam(finish = false) {
    if (!this.beam) return;
    if (finish) {
      const from = this.m.rig.j.chest.getWorldPosition(_v3).clone().addScaledVector(this.facing(_v), 0.35);
      for (const e of this.foes) {
        if (!e.alive) continue;
        const rel = e.center(_v2).clone().sub(from);
        const along = rel.dot(this.beamDir);
        const perp = rel.clone().addScaledVector(this.beamDir, -along).length();
        if (along > 0 && along < 18 && perp < e.radius + 1.1) {
          const dir = this.beamDir.clone().setY(0).normalize();
          this.strike(e, 12, 9, 5, 'knock', dir, 'huge', 0.12, 0.6);
          this.tfx.explosion(e.center(), 1.6);
        }
      }
      this.g.fx.ring(this.pos, 4, this.theme.accent, 0.35, 0.1);
      this.tfx.corePulse(from, 1.0);
    }
    this.beam.dispose(); this.beam = null;
  }

  /** bolts, orbs, missiles and the beam are threats the AI / perfect-dodge can read */
  threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    for (const s of this.shots) {
      const sp = s.vel.length(); if (sp < 0.1) continue;
      const rx = px.x - s.pos.x, rz = px.z - s.pos.z;
      const vx = s.vel.x / sp, vz = s.vel.z / sp;
      const along = rx * vx + rz * vz;
      if (s.kind === 'missile') { if (s.target && Math.hypot(s.target.pos.x - px.x, s.target.pos.z - px.z) < 1.5) best = Math.min(best, Math.max(0.05, Math.hypot(rx, rz) / 24)); continue; }
      if (along < 0) continue;
      const perp = Math.hypot(rx - vx * along, rz - vz * along);
      if (perp < (s.kind === 'orb' ? 2.4 : 1.1)) best = Math.min(best, along / sp);
    }
    if (this.beam && this.state === 'attack' && this.move?.special === 'beam') {
      const rx = px.x - this.pos.x, rz = px.z - this.pos.z;
      const along = rx * this.beamDir.x + rz * this.beamDir.z;
      const perp = Math.hypot(rx - this.beamDir.x * along, rz - this.beamDir.z * along);
      if (along > 0 && along < 18 && perp < 1.6) best = Math.min(best, 0.05);
    }
    return best;
  }

  // ---------------- Ōgi: Thiên Cơ · Toàn Giáp Giải Phóng ----------------
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.killBeam();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear(); this.ultShots = 0;
    this.applyStyle(3);
    this.flying = false; this.overheatT = 0;
    const o = this.cinematicTarget();
    this.ultOpp = o && o.alive ? o : null;
    if (o && o.state !== 'ult') o.frozen = true;
    if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); }
    g.callout(...ULTIMATES.thienco, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Thiên Cơ. Toàn Giáp Giải Phóng');
    g.cineShot('tcUlt', this);
    g.say2(this, 'Giới hạn an toàn: tắt. Toàn bộ vũ khí: mở.');
    audio.gong(); audio.charge();
    g.flash(0.4);
    this.tfx.scanSweep(this.pos, 6, 1.2);
    if (o) this.tfx.lockOn(() => o.pos, 3.2);
    g.post.shockAt(this.pos.clone().setY(this.ultBaseY + 1), 0.9, 1.5, 0.7);
    this.ultFrom.copy(this.pos);
  }
  updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT, o = this.ultOpp;
    const T1 = 1.4, T2 = T1 + 1.35, T3 = T2 + 0.32, T4 = T3 + 0.9, T5 = T4 + 0.9;
    let pose: Pose = merge(torso(0, 0.1), L_PLANT, TA_SPREAD);
    const chest = () => this.m.rig.j.chest.getWorldPosition(_v3).clone();
    if (t < T1) {
      this.tfx.ultCharge(this.pos);
      this.tcm.wings.forEach((w, i) => { w.rotation.y += ((i ? -0.9 : 0.9) - w.rotation.y) * Math.min(1, dt * 4); w.rotation.z += ((i ? 0.4 : -0.4) - w.rotation.z) * Math.min(1, dt * 4); });
      if (t > 0.4 && !this.fired.has('c1')) { this.fired.add('c1'); this.tfx.corePulse(chest(), 1.0); audio.servo(); audio.servo(); g.shake(0.2); }
      if (t > 0.9 && !this.fired.has('c2')) { this.fired.add('c2'); this.tfx.corePulse(chest(), 1.6); g.flash(0.4); audio.thrust(0.6, 0.6); g.post.punch(0.6); }
      // lift off in the second half
      if (t > 0.7) { const k = Math.min(1, (t - 0.7) / 0.7); this.pos.y = this.ultBaseY + 4.2 * (1 - (1 - k) * (1 - k)); this.grounded = false; }
      pose = t < 0.7 ? merge(torso(0, 0.25), L_CROUCH, TA_BRACE_BACK) : merge(torso(0, -0.15), L_AIR, TA_SPREAD);
    } else if (t < T2) {
      if (!this.fired.has('u1')) { this.fired.add('u1'); g.flash(0.8); audio.thunder(); g.post.impactFrame(0.07, this.theme.impact); if (o) this.target = o; }
      pose = merge(torso(0, -0.2), L_AIR, TA_SPREAD);
      this.pos.y = this.ultBaseY + 4.2 + Math.sin(t * 3) * 0.15;
      // missile swarm
      const want = Math.min(14, Math.floor((t - T1) / 0.085));
      while (this.ultShots < want) { this.fire({ t: 0, kind: 'missile', hand: this.ultShots % 2 ? 'L' : 'R', dmg: 3, aim: 'up' }); this.ultShots++; }
    } else if (t < T3) {
      if (!this.fired.has('u2')) {
        this.fired.add('u2');
        this.ultFrom.copy(this.pos);
        const base = o && !g.tower ? o.pos : this.pos;
        const d = o ? this.dirTo(o) : this.facing();
        this.ultTo.copy(base).addScaledVector(d, -2.4).setY(this.ultBaseY);
        g.world.collide(this.ultTo, 0.4);
        g.cineShot('tcUltEnd', this);
        audio.thrust(0.5, 0.7); g.speedLines(0.6);
      }
      const k = Math.min(1, (t - T2) / (T3 - T2));
      const e = k * k;
      this.pos.lerpVectors(this.ultFrom, this.ultTo, e); this.pos.y = THREE.MathUtils.lerp(this.ultFrom.y, this.ultTo.y, e);
      this.grounded = false;
      pose = merge(torso(0, 0.9), L_DROP_POSE, TA_BRACE_BACK);
      if (k >= 1 && !this.fired.has('u3')) {
        this.fired.add('u3');
        this.pos.y = this.ultBaseY; this.grounded = true;
        this.tfx.landing(this.pos, 1.6, .85); g.shake(0.9);
        if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); }
      }
    } else if (t < T4) {
      pose = t < T3 + 0.25 ? POSE_LAND : merge(torso(0, 0.12), L_PLANT, TA_PALMS_BOTH);
      if (t > T3 + 0.25) {
        const from = chest().addScaledVector(this.facing(_v), 0.35);
        if (!this.beam) { this.beam = this.tfx.beam(); audio.beamFire(0.7); this.beamDir.copy(this.facing()); this.beamDir.y = -0.02; this.beamDir.normalize(); }
        if (o) { const want = o.center(_v2).sub(from).normalize(); this.beamDir.lerp(want, Math.min(1, 6 * dt)).normalize(); }
        this.beam.update(from, this.beamDir, 16, 1.4, dt);
        g.shake(0.08);
        if (!this.fired.has('u4') && t > T3 + 0.4) {
          this.fired.add('u4');
          if (o) o.frozen = false;
          g.flash(1); g.shake(1.4); g.slowmo(0.22, 1.1);
          const dir = this.beamDir.clone().setY(0).normalize();
          if (o && o.alive) { this.tfx.finale(o.pos, dir); this.strike(o, 80, 10, 13, 'launch', dir, 'huge', 0.02, 0.2); }
          else this.tfx.finale(this.pos.clone().addScaledVector(dir, 5), dir);
          g.say2(this, 'Lõi: 100%. Mục tiêu: 0%.');
        }
      }
    } else if (t < T5) {
      if (this.beam) this.killBeam();
      pose = merge(torso(0, 0.2), L_WIDE, TA_BRACE_BACK);
      this.tcm.wings.forEach((w) => { w.rotation.y *= Math.max(0, 1 - dt * 3); w.rotation.z *= Math.max(0, 1 - dt * 3); });
      if (!this.fired.has('u5')) { this.fired.add('u5'); for (const v of this.tcm.chestVents) this.tfx.steam(v.getWorldPosition(_v).clone(), 3); audio.servo(); }
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear();
      if (o) o.frozen = false;
      this.energy = 30;
      this.tcm.wings.forEach((w) => { w.rotation.y = 0; w.rotation.z = 0; });
    }
    return pose;
  }

  protected postUpdate(dt: number) {
    const g = this.g;
    this.updateShots(dt);
    if (this.beam && !(this.state === 'ult' || (this.state === 'attack' && this.move?.special === 'beam'))) this.killBeam();
    // thrusters
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.boostT = Math.max(0, this.boostT - dt); this.jumpBurstT = Math.max(0, this.jumpBurstT - dt); this.landT = Math.max(0, this.landT - dt);
    this.palmT[0] = Math.max(0, this.palmT[0] - dt); this.palmT[1] = Math.max(0, this.palmT[1] - dt);
    const ult = this.state === 'ult';
    const flyI = this.flying || (ult && this.pos.y > 0.3) ? 0.55 + Math.min(0.6, sp * 0.045) : 0;
    const back = this.boostT > 0 ? 1.4 : flyI || (this.state === 'move' && !this.grounded && this.vel.y > 3 ? 0.5 : 0) || (this.state === 'dodge' && this.grounded ? 0.5 : 0);
    const feet = this.jumpBurstT > 0 ? 1.0 : this.flying || (ult && this.pos.y > 0.3) ? 0.45 : 0;
    const palmBase = this.flying ? 0.3 : 0;
    this.thr.back.forEach((th) => th.set(back, dt));
    this.thr.feet.forEach((th) => th.set(feet, dt));
    this.thr.palms[0].set(Math.max(palmBase, this.palmT[0] > 0 ? 1 : 0), dt);
    this.thr.palms[1].set(Math.max(palmBase, this.palmT[1] > 0 ? 1 : 0), dt);
    // wings flare in flight
    if (!ult) this.tcm.wings.forEach((w, i) => { const want = this.flying ? (i ? -0.5 : 0.5) : 0; w.rotation.y += (want - w.rotation.y) * Math.min(1, dt * 5); w.rotation.z *= Math.max(0, 1 - dt * 5); });
    // core & conduit glow
    const hot = this.overheatT > 0;
    const pulse = 0.55 + 0.45 * Math.sin(g.time * (ult ? 18 : 4));
    const e01 = this.energy / this.maxEnergy;
    const core = new THREE.Color();
    if (hot) core.setHSL(0.06, 1, 0.25 + 0.2 * Math.abs(Math.sin(g.time * 22)));
    else core.setRGB(0.45 + 0.4 * pulse * e01, 0.25 + 0.3 * pulse * e01, 0.8 + 0.2 * pulse);
    for (const m of this.tcm.coreMeshes) { const mt = m.material as THREE.MeshToonMaterial; if (mt.isMeshToonMaterial) mt.emissive.copy(core); }
    const line = hot ? new THREE.Color(0.5, 0.15, 0.05) : new THREE.Color(0.28 * e01 + 0.05, 0.1 * e01, 0.6 * e01 + 0.1);
    for (const m of this.tcm.lineMeshes) { const mt = m.material as THREE.MeshToonMaterial; if (mt.isMeshToonMaterial) mt.emissive.copy(line); }
    // heavy landing detection
    if (!this.grounded) { this.wasAir = true; this.fallV = Math.min(this.fallV, this.vel.y); }
    else if (this.wasAir) {
      this.wasAir = false;
      if (this.fallV < -9 && this.state !== 'dead' && !(this.state === 'attack' && this.move?.special === 'dive')) { this.tfx.landing(this.pos, Math.min(1.5, -this.fallV / 20)); this.landT = 0.3; }
      this.fallV = 0;
    }
    if (this.sprinting && Math.random() < dt * 4) audio.servo();
  }
}

/** energy price list (mirrors MoveDef.energy for the skills the HUD / AI reason about) */
export const T_COST: Record<string, number> = { t_bolts: 12, t_booststrike: 15, t_missiles: 25, t_pulse: 20, t_missilerain: 25, t_beam: 35 };
const L_DROP_POSE: Pose = { thighL: [-0.3, 0, 0.15], kneeL: [0.4, 0, 0], footL: [0.3, 0, 0], thighR: [-0.3, 0, -0.15], kneeR: [0.4, 0, 0], footR: [0.3, 0, 0] };
