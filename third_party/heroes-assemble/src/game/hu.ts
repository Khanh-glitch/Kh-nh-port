import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, angDiff, type Minion, type Resource, type Target } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { MOVES, type HitDef, type MoveDef } from './moves';
import type { Action } from './input';
import { buildHuVuong, type HuModel } from './huModel';
import { HT, H_CHAINS, H_HUD_SKILLS, H_STRETCH, H_STATUS, huLocomotion, HA_SPREAD, HA_RAISE, HA_HANG, HA_PALMS, L_DRIFT, L_FLOAT_UP, L_DRIFT_F, H_POSE_HURT_LIFT } from './huMoves';
import { merge, torso } from './poses';
import type { Pose } from './rig';
import { box, toon } from './rig';
import { VoidFX } from './vfx/voidFx';
import { hdr, THEMES, rnd } from './fx';
import { characterAudio } from './audio';
const audio = characterAudio('imu');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const MAG = THEMES.imu.main, GOLD = THEMES.imu.accent;
const eo = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

// ---------------------------------------------------------------- Ảnh Vệ — a wraith woven from the sovereign's shadow
function buildWraith() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const V = toon(0x0a0712), VL = toon(0x1a1230), B = toon(0xe6e0f0), M = toon(0xff3bb0, 0xff3bb0, true), GD = toon(0xc8a860);
  box(body, 0.46, 1.25, 0.28, V, 0, 0.9, 0); box(body, 0.34, 0.5, 0.3, VL, 0, 1.25, 0);
  for (let i = 0; i < 5; i++) box(body, 0.1, 0.45 + (i % 2) * 0.15, 0.1, V, -0.2 + i * 0.1, 0.22, i % 2 ? 0.07 : -0.07);
  box(body, 0.5, 0.05, 0.3, GD, 0, 0.5, 0);
  box(body, 0.22, 0.26, 0.2, B, 0, 1.72, 0.04); box(body, 0.3, 0.34, 0.28, V, 0, 1.76, -0.05); box(body, 0.34, 0.1, 0.1, V, 0, 1.92, 0.08);
  const eyes: THREE.Mesh[] = [box(body, 0.04, 0.04, 0.03, M, 0.055, 1.76, 0.15), box(body, 0.04, 0.04, 0.03, M, -0.055, 1.76, 0.15)];
  box(body, 0.14, 0.03, 0.03, V, 0, 1.66, 0.15); for (let i = 0; i < 4; i++) box(body, 0.02, 0.025, 0.03, B, -0.045 + i * 0.03, 1.66, 0.16);
  const mkArm = (sx: number) => { const a = new THREE.Group(); a.position.set(sx * 0.3, 1.42, 0); body.add(a); box(a, 0.1, 0.85, 0.1, V, 0, -0.42, 0); box(a, 0.12, 0.04, 0.12, GD, 0, -0.3, 0); box(a, 0.07, 0.14, 0.06, B, 0, -0.9, 0); box(a, 0.02, 0.18, 0.02, B, 0, -1.04, 0); return a; };
  const armR = mkArm(-1), armL = mkArm(1);
  root.traverse((o) => { (o as THREE.Mesh).castShadow = false; });
  return { root, body, armR, armL, eyes };
}

class Wraith implements Minion {
  pos = new THREE.Vector3(); radius = 0.55; alive = true; owner: HuVuong;
  m = buildWraith(); life = 7.5; state: 'rise' | 'chase' | 'wind' | 'rec' = 'rise'; st = 0; cd = 0.5; yaw = 0; seed = Math.random() * 9; slot: number;
  constructor(owner: HuVuong, at: THREE.Vector3, slot: number) {
    this.owner = owner; this.slot = slot; this.pos.copy(at);
    this.owner.g.scene.add(this.m.root);
    this.m.root.position.set(at.x, at.y - 1.4, at.z);
    const o = owner.hostile; if (o) this.yaw = Math.atan2(o.pos.x - at.x, o.pos.z - at.z);
  }
  hit(by: Player) {
    if (!this.alive) return;
    const g = this.owner.g;
    g.damageNumber(this.pos.clone().setY(this.pos.y + 2.2), 0, 'info', 'TAN BIẾN!');
    by.haki = Math.min(100, by.haki + 3);
    this.die(true);
  }
  die(struck: boolean) {
    if (!this.alive) return; this.alive = false;
    const g = this.owner.g, v = this.owner.vfx, c = this.pos.clone().setY(this.pos.y + 1.2);
    v.inflow(c, 16, 1.8, 0.25); g.fx.sparks(c, struck ? 16 : 8, MAG, 8); g.fx.star(c, MAG, 2.2, 0.14, 2, 0xffffff, Math.PI / 2);
    for (let i = 0; i < 8; i++) g.fx.dust.spawn(c.x, c.y + rnd(-0.6, 0.6), c.z, rnd(-3, 3), rnd(0, 3), rnd(-3, 3), 0.6, 0.14, 0x07030d, 6, 1.5);
    audio.implode();
    g.fx.removeObj(this.m.root);
  }
  update(dt: number) {
    if (!this.alive) return;
    const o = this.owner.hostile, g = this.owner.g;
    this.life -= dt; if (this.life <= 0) { this.die(false); return; }
    const t = g.time;
    if (!o || !o.alive) { this.sync(t); return; }
    this.st += dt; this.cd -= dt;
    const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    const want = Math.atan2(dx, dz);
    this.yaw += angDiff(this.yaw, want) * Math.min(1, dt * 9);
    if (this.state === 'rise') { if (this.st > 0.5) { this.state = 'chase'; this.st = 0; } }
    else if (this.state === 'chase') {
      // orbit slightly so the pair pincers the target instead of stacking
      const side = this.slot ? 1 : -1, nx = dx / (d || 1), nz = dz / (d || 1);
      const sp = d > 2.2 ? 6.2 : 0;
      this.pos.x += (nx * sp + -nz * side * 1.4) * dt; this.pos.z += (nz * sp + nx * side * 1.4) * dt;
      if (this.cd <= 0 && d < 2.9) { this.state = 'wind'; this.st = 0; audio.whisper(); }
    } else if (this.state === 'wind') {
      if (this.st >= 0.4) {
        this.state = 'rec'; this.st = 0; this.cd = 1.15;
        const dir = _v.set(dx, 0, dz).normalize().clone();
        if (d < 3.2) {
          const ok = this.owner.strike(o, 7, 3, 0, 'light', dir, 'light', 0.05, 0.2);
          if (ok) { o.slowT = Math.max(o.slowT, 1.0); o.slowAmt = 0.7; }
        }
        const c = this.pos.clone().setY(this.pos.y + 1.3).addScaledVector(dir, 1.2);
        this.owner.vfx.ring(c, 1.8, 0.3, 0, true); g.fx.star(c, MAG, 2, 0.1, 4); audio.swing(1);
        this.owner.vfx.tendril(() => this.pos.clone().setY(this.pos.y + 1.5), () => o.center(_v2).clone(), 0.28, 0.5, 0.14);
      }
    } else if (this.st > 0.5) { this.state = 'chase'; this.st = 0; }
    // keep two wraiths apart & in the arena
    for (const w of this.owner.wraiths) if (w !== this && w.alive) { const ax = this.pos.x - w.pos.x, az = this.pos.z - w.pos.z, ad = Math.hypot(ax, az); if (ad < 1.4 && ad > 0.01) { this.pos.x += (ax / ad) * (1.4 - ad) * 0.5; this.pos.z += (az / ad) * (1.4 - ad) * 0.5; } }
    g.world.collide(this.pos, 0.4);
    this.owner.groundPoint(this.pos);
    this.sync(t);
  }
  private sync(t: number) {
    const r = this.m.root, k = this.state === 'rise' ? eo(this.st / 0.5) : 1;
    r.position.set(this.pos.x, this.pos.y - 1.4 * (1 - k) + 0.35 + Math.sin(t * 2.4 + this.seed) * 0.08, this.pos.z);
    r.rotation.y = this.yaw;
    const fade = Math.min(1, this.life / 0.8);
    r.scale.set(1, fade, 1);
    const wind = this.state === 'wind' ? Math.min(1, this.st / 0.38) : 0;
    const rec = this.state === 'rec' ? 1 - Math.min(1, this.st / 0.4) : 0;
    this.m.armR.rotation.x = -wind * 2.5 + rec * -1.6; this.m.armL.rotation.x = -wind * 2.5 + rec * -1.6;
    this.m.armR.scale.y = 1 + (wind + rec) * 0.4; this.m.armL.scale.y = 1 + (wind + rec) * 0.4;
    this.m.body.rotation.x = rec * 0.35 - wind * 0.15;
    if (this.state === 'wind' && Math.random() < 0.5) this.owner.g.fx.glow.spawn(this.pos.x, this.pos.y + 1.7, this.pos.z, 0, 1, 0, 0.3, 0.06, MAG, 0, 0, { kind: 2, hdr: 2.4 });
  }
}

interface Orb { pos: THREE.Vector3; vel: THREE.Vector3; t: number; mesh: THREE.Group; done: boolean }

/**
 * HƯ VƯƠNG — the Void Sovereign (original). Resource: HƯ NĂNG. Plays as a zoner/controller that
 * never rushes: it drifts, tilts its head, and lets space, shadow and gravity do the work.
 *  • Hư Bộ (Shift)     — blink through a rift; i-frames; costs a little void.
 *  • Statuses          — Nguyền (+22% damage taken), Áp Chế (slow), Khống Chế (frozen/rooted), Kinh Hãi, Cấm Né.
 *  • Lãnh Địa Hư Vô    — an arena-wide field that disables dodging, slows & weighs down the enemy, and lets thorns erupt.
 *  • Triệu Ảnh Vệ      — two summoned wraiths that pincer the foe.
 *  • Ōgi: Hư Vô Giáng Thế — the foe is lifted, impaled by seven shadow spears, cut by space, and collapsed into a singularity.
 */
export class HuVuong extends Player {
  hm: HuModel; vfx: VoidFX;
  voidE = 100; maxVoid = 100;
  field = { on: false, pos: new THREE.Vector3(), r: 9.5, t: 0, life: 9, tick: 1.2 };
  fieldFx: ReturnType<VoidFX['makeField']>; fieldK = 0;
  wraiths: Wraith[] = [];
  sched: { t: number; fn: () => void }[] = [];
  zones: { pos: THREE.Vector3; r: number; at: number }[] = [];
  orbs: Orb[] = [];
  sing: { pos: THREE.Vector3; t: number; tele: number; pull: number; k: number } | null = null;
  grip: { opp: Target; t: number; y0: number } | null = null;
  lastFramePos = new THREE.Vector3(); pendSkl = -1; pendId: string | null = null;
  blinkVis = 0; stR = 1; stL = 1; stN = 1; moteT = 0;
  mark: THREE.Mesh; light: THREE.PointLight;
  ultOpp: Target | null = null; ultSpikes: THREE.Vector3[] = [];

  constructor(g: Game) {
    super(g);
    this.hm = this.m as HuModel;
    this.char = 'imu';
    this.maxHp = 255; this.hp = 255;
    this.walkSpeed = 6.3; this.runSpeed = 9.0;
    this.auraCols = [0xff3bb0, 0xffe28a];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'h_grasp', skl: 'h_domain' };
    this.chargeTimes = { atk: 0.55, skl: 0.75 };
    this.hudSkills = H_HUD_SKILLS;
    this.bladed = false;
    this.ultIntroT = 1.6;
    this.introQuote = 'Quỳ xuống. Thế giới này vốn đã thuộc về ta.';
    this.winQuotes = ['Ngươi chưa từng có quyền đứng ở đây.', 'Biến mất đi. Không ai sẽ nhớ tên ngươi.', 'Ta không thắng. Ta chỉ… cho phép.'];
    this.vfx = new VoidFX(g.fx);
    this.fieldFx = this.vfx.makeField();
    const mat = new THREE.MeshBasicMaterial({ map: g.fx.rune, color: hdr(GOLD, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.mark = new THREE.Mesh(g.fx.planeGeo, mat); this.mark.scale.set(1.5, 1.5, 1); this.mark.visible = false; this.mark.renderOrder = 6;
    g.scene.add(this.mark);
    this.light = new THREE.PointLight(MAG, 0, 9, 2); g.scene.add(this.light);
  }
  protected build(): HeroModel { return buildHuVuong(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return HT[s] ?? HT[1]; }
  applyStyle(s: number) { this.style = s; }
  updateSpirit() { /* no spirit blade */ }
  get resource(): Resource { return { v: this.voidE, max: this.maxVoid, label: 'HƯ NĂNG', color: this.voidE < 20 ? '#ff9ad0' : '#ff3bb0' }; }
  get statusText() { return this.field.on ? `LÃNH ĐỊA HƯ VÔ · ${Math.max(0, this.field.life - this.field.t).toFixed(1)}s` : this.grip ? 'ĐANG KHỐNG CHẾ' : null; }

  // ---------------------------------------------------------------- housekeeping
  later(sec: number, fn: () => void) { this.sched.push({ t: sec, fn }); }
  inField(p: THREE.Vector3) { return this.field.on && Math.hypot(p.x - this.field.pos.x, p.z - this.field.pos.z) < this.field.r; }
  private clearWorld() {
    this.wraiths.forEach((w) => w.die(false)); this.wraiths = [];
    this.minions = [];
    this.sched = []; this.zones = []; this.sing = null; this.releaseGrip();
    for (const o of this.orbs) this.g.fx.removeObj(o.mesh); this.orbs = [];
    this.field.on = false; this.fieldK = 0; this.fieldFx.set(this.pos, 1, 0, 0);
    this.mark.visible = false; this.light.intensity = 0;
    this.moodDim = 0;
  }
  reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.clearWorld(); this.voidE = this.maxVoid; this.blinkVis = 0; this.root.visible = true;
    this.stR = this.stL = this.stN = 1;
  }
  setVisible(v: boolean) { super.setVisible(v); if (!v) this.clearWorld(); }

  // ---------------------------------------------------------------- selection
  selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = H_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'h_counter'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.45 || this.sprinting) return 'h_spike';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'h_pulse';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = H_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'h_judgement';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'h_singularity';
    else { const r = this.intent(); id = r === 'fwd' ? 'h_rift' : r === 'back' ? 'h_wraith' : 'h_curse'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['h_curse', 'h_rift', 'h_wraith', 'h_singularity'].find((k) => (this.cds[k] || 0) <= 0 && this.voidE >= (MOVES[k].energy ?? 0));
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  startMove(id: string) {
    const mv = MOVES[id];
    if (mv?.energy && this.voidE < mv.energy) { this.noEnergy(); return; }
    super.startMove(id);
  }
  private noEnergy() { audio.ui(); this.g.flashSkillFail(); this.g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', 'THIẾU HƯ NĂNG'); }
  tryAction(a: Action): boolean {
    if (a === 'dodge' && this.noDodgeT <= 0) {
      if (this.g.time - this.lastDodge < 0.42) return true;
      if (this.voidE < 5) { this.noEnergy(); return true; }
      this.blink(); return true;
    }
    if (a === 'skl' && this.pendSkl < 0 && this.grounded && this.state === 'move' && (this.cds[this.chargeMoves.skl] || 0) <= 0 && this.voidE >= (MOVES[this.chargeMoves.skl].energy ?? 0) && this.controls.held.skl) {
      // tap = normal skill, hold = charged technique: decide after a short window
      this.pendSkl = this.g.time; this.pendId = this.selectSkill(); return true;
    }
    return super.tryAction(a);
  }

  // ---------------------------------------------------------------- Hư Bộ: blink through a rift
  blink() {
    const g = this.g, from = this.pos.clone();
    if (this.state === 'attack') this.endMove();
    this.finishDelayed();
    let dir: THREE.Vector3;
    if (this.wish.lengthSq() > 0.01) dir = this.wish.clone().normalize();
    else dir = this.hostile ? this.dirTo(this.hostile).negate() : this.facing().negate();
    // perfect dodge read (same rule as the standard dodge)
    let threat = Infinity;
    for (const e of this.foes) threat = Math.min(threat, e.threat(this.pos));
    threat = Math.min(threat, g.bulletThreat(this.pos, this));
    this.state = 'move'; this.move = null; this.chainStep = 0; this.lastDodge = g.time; this.invulnT = 0.32;
    this.voidE = Math.max(0, this.voidE - 6);
    g.fx.ghost(this.root, MAG, 0.4, 0.5);
    this.vfx.rift(from.clone().setY(from.y + 1.3), this.yaw + Math.PI / 2, 2.4, 0.5, 0.6);
    this.pos.addScaledVector(dir, 4.8); this.collideTerrain();
    this.vel.set(0, Math.max(0, this.vel.y), 0);
    this.vfx.rift(this.pos.clone().setY(this.pos.y + 1.3), Math.atan2(dir.x, dir.z) + Math.PI / 2, 2.4, 0.5, 0.6);
    this.vfx.inflow(this.pos.clone().setY(this.pos.y + 1.2), 14, 2, 0.25);
    this.vfx.cut(from.clone().setY(from.y + 1.2), this.pos.clone().setY(this.pos.y + 1.2), 0.25);
    if (this.hostile) this.yaw = Math.atan2(this.hostile.pos.x - this.pos.x, this.hostile.pos.z - this.pos.z);
    this.blinkVis = 0.13; audio.blink();
    g.speedLines(0.2);
    if (threat < 0.26) g.perfectDodge(this);
  }

  // ---------------------------------------------------------------- hits
  doHit(h: HitDef) {
    if (this.inField(this.pos) && h.vfx === 'rend') super.doHit({ ...h, range: h.range * 1.25 });
    else super.doHit(h);
  }
  strike(e: Parameters<Player['strike']>[0], dmg: number, kb: number, up: number, react: Parameters<Player['strike']>[4], dir: THREE.Vector3, sfx: 'light' | 'heavy' | 'huge', stop: number, shake: number, fromProj = false, hDef?: HitDef) {
    const ok = super.strike(e, dmg, kb, up, react, dir, sfx, stop, shake, fromProj, hDef);
    if (ok) {
      this.voidE = Math.min(this.maxVoid, this.voidE + 2.5 + dmg * 0.08);
      const st = this.move ? H_STATUS[this.move.id] : undefined;
      if (st) {
        if (st.slow) { e.slowT = Math.max(e.slowT, st.slow[0]); e.slowAmt = st.slow[1]; }
        if (st.dread) e.dreadT = Math.max(e.dreadT, st.dread);
        if (st.curse) e.curseT = Math.max(e.curseT, st.curse);
        if (st.root) e.rootT = Math.max(e.rootT, st.root);
      }
    }
    return ok;
  }
  /** circular strike zone (rifts, spikes, singularity). Also pops enemy minions. */
  areaHit(c: THREE.Vector3, radius: number, dmg: number, kb: number, up: number, react: 'light' | 'heavy' | 'launch' | 'knock' | 'spin' | 'slam', sfx: 'light' | 'heavy' | 'huge' = 'heavy', stop = 0.08, shake = 0.4) {
    let any = false;
    for (const e of this.foes) {
      if (!e.alive) continue;
      const dd = Math.hypot(e.pos.x - c.x, e.pos.z - c.z);
      if (dd < radius + e.radius && Math.abs(e.pos.y + 1 - c.y) < 3.4) {
        const dir = _v.set(e.pos.x - c.x, 0, e.pos.z - c.z); if (dir.lengthSq() < 0.01) dir.copy(this.facing()); dir.normalize();
        if (this.strike(e, dmg, kb, up, react, dir.clone(), sfx, stop, shake)) any = true;
      }
    }
    if (this.opp) for (const mn of this.opp.minions) if (mn.alive && Math.hypot(mn.pos.x - c.x, mn.pos.z - c.z) < radius + mn.radius) mn.hit(this, dmg, _v2.set(mn.pos.x - c.x, 0, mn.pos.z - c.z).normalize());
    return any;
  }
  protected hitFx(h: HitDef) {
    const g = this.g, fx = g.fx, th = this.theme, v = this.vfx, fw = this.facing(_v3);
    const front = this.pos.clone().addScaledVector(fw, Math.min(h.range * 0.75, 2.8)).setY(this.pos.y + 1.3);
    switch (h.vfx) {
      case 'touch': v.ring(front, 1.7, 0.34, 0, true); v.inflow(front, 8, 1.4, 0.18); fx.star(front, th.main, 1.5, 0.1, 2, th.core, Math.PI / 2); audio.swing(0.8); audio.whisper(); break;
      case 'rend': {
        v.rift(front, this.yaw, 2.8, 0.55, 0.6, (Math.random() - 0.5) * 0.35); v.cut(front.clone().setY(front.y + 1.3), front.clone().setY(front.y - 1.3), 0.3);
        fx.post?.shockAt(front, 0.35, 0.9, 0.35); audio.riftOpen(0.8); audio.swing(1.1); g.speedLines(0.2); break;
      }
      case 'lash': {
        const o = this.pos.clone().setY(this.pos.y + 1.4);
        for (let i = 0; i < 6; i++) {
          const a = this.yaw + (i / 5 - 0.5) * 2.6, len = h.range * rnd(0.85, 1.15);
          const end = o.clone().add(new THREE.Vector3(Math.sin(a) * len, -0.7 + rnd(-0.2, 0.5), Math.cos(a) * len));
          v.tendril(() => o, () => end, 0.4, 0.8, 0.16, i * 0.025);
        }
        v.ring(this.pos, h.range * 1.15, 0.42, 0.1); audio.swing(1.2); audio.voidDrone(0.4); break;
      }
      case 'crush': {
        const c = this.pos.clone().addScaledVector(fw, 1.5);
        v.ring(c, h.range * 1.5, 0.7, 0.1); v.ring(c, h.range, 0.5, 0.12); v.sigilFloor(c, h.range * 0.9, 0.9, GOLD, 1.4);
        fx.crack(c, 3, MAG); fx.debris(c, 14, 0x2a1a30); fx.light(c.clone().setY(c.y + 1), MAG, 30, 0.3, 10);
        fx.post?.shockAt(c.clone().setY(c.y + 0.5), 0.8, 1.2, 0.55); audio.implode(); audio.boom(); break;
      }
      case 'sweep': {
        const o = this.pos.clone().setY(this.pos.y + 0.9);
        for (let i = 0; i < 4; i++) { const a = this.yaw + (i / 3 - 0.5) * 1.9, end = o.clone().add(new THREE.Vector3(Math.sin(a) * h.range, -0.35, Math.cos(a) * h.range)); v.tendril(() => o, () => end, 0.34, 0.5, 0.14, i * 0.02); }
        v.ring(front.setY(this.floorAt(front) + 0.2), 2.2, 0.35, 0.1); audio.swing(1); break;
      }
      case 'pulse': {
        v.ring(this.pos, h.range * 1.6, 0.6, 0.1); v.ring(this.pos.clone().setY(this.pos.y + 1.2), h.range * 1.1, 0.4, 0, true); v.sigilFloor(this.pos, h.range * 0.8, 0.7, GOLD, 2);
        fx.pressureLines(this.pos.clone().setY(this.pos.y + 1.2), fw, 16, MAG, 1.8); fx.post?.shockAt(this.pos.clone().setY(this.pos.y + 1), 1.0, 1.4, 0.6); audio.implode(); break;
      }
      case 'phase': {
        v.rift(front, this.yaw, 2.4, 0.5, 0.5, 0.4); v.cut(front.clone().add(new THREE.Vector3(-1.2, 1.2, 0)), front.clone().add(new THREE.Vector3(1.2, -1.0, 0)), 0.3); audio.riftOpen(0.6); audio.swing(1); break;
      }
      default: audio.swing(1);
    }
  }
  protected dashHitFx() { /* none */ }
  protected dashEndFx() { /* none */ }

  // ---------------------------------------------------------------- moves with their own logic
  protected moveStarted(mv: MoveDef) {
    const g = this.g;
    if (mv.energy) this.voidE = Math.max(0, this.voidE - mv.energy);
    if (mv.special === 'counter') {
      const from = this.lastFramePos.clone();
      this.vfx.rift(from.clone().setY(from.y + 1.3), this.yaw + Math.PI / 2, 2.4, 0.5, 0.6);
      this.vfx.rift(this.pos.clone().setY(this.pos.y + 1.3), this.yaw + Math.PI / 2, 2.4, 0.5, 0.6);
      this.vfx.cut(from.clone().setY(from.y + 1.3), this.pos.clone().setY(this.pos.y + 1.3), 0.3);
      audio.blink(); this.blinkVis = 0.1;
    }
    if (mv.special === 'curse') audio.whisper();
    if (mv.special === 'domain') { audio.voidDrone(2.2); g.flash(0.25); }
    if (mv.special === 'wraith' || mv.special === 'riftCut' || mv.special === 'singularity') audio.voidDrone(0.8);
    if (mv.special === 'grasp') audio.charge();
  }
  private predict(o: Target, lead: number, out = new THREE.Vector3()) {
    out.set(o.pos.x + o.vel.x * lead, o.pos.y, o.pos.z + o.vel.z * lead); this.groundPoint(out);
    this.g.world.collide(out, 0.2); return out;
  }
  protected moveTick(mv: MoveDef, t: number, _p: number, dt: number) {
    const g = this.g, o = this.hostile, v = this.vfx;
    const fired = this.fired;
    switch (mv.special) {
      case 'groundSpike': {
        if (t >= 0.16 && !fired.has('sp')) {
          fired.add('sp');
          const at = o ? this.predict(o, 0.28) : this.pos.clone().addScaledVector(this.facing(), 3);
          v.sigilFloor(at, 1.5, 0.9, GOLD, 3); v.ring(at, 1.8, 0.4, 0.1);
          this.zones.push({ pos: at.clone(), r: 1.8, at: g.time + 0.4 });
          audio.whisper();
          this.later(0.4, () => {
            v.spike(at, 3.2, 0.5, 0, 0.8); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; v.spike(_v.set(at.x + Math.cos(a) * 1.0, at.y, at.z + Math.sin(a) * 1.0).clone(), 1.6, 0.26, 0.03 * i, 0.7); }
            this.areaHit(at, 1.8, 10, 3, 9, 'launch', 'heavy', 0.1, 0.45); audio.implode();
          });
        }
        break;
      }
      case 'curse': {
        if (t >= 0.35 && !fired.has('cs')) {
          fired.add('cs');
          const from = this.hm.palmR.getWorldPosition(new THREE.Vector3());
          const dir = o ? o.center(new THREE.Vector3()).sub(from).setY(0).normalize() : this.facing().clone();
          this.spawnOrb(from, dir);
          v.inflow(from, 14, 1.4, 0.3); audio.riftOpen(0.5);
        }
        break;
      }
      case 'riftCut': {
        if (t >= 0.28 && !fired.has('r1')) {
          fired.add('r1');
          const at = o ? this.predict(o, 0.4) : this.pos.clone().addScaledVector(this.facing(), 5);
          this.cutAt = at;
          v.sigilFloor(at, 2.3, 1.0, GOLD, 2); v.ring(at, 2.5, 0.5, 0.1);
          v.rift(at.clone().setY(at.y + 1.5), this.yaw, 3.2, 0.1, 0.6);
          this.zones.push({ pos: at.clone(), r: 2.4, at: g.time + 0.55 });
          audio.whisper();
        }
        if (t >= 0.84 && !fired.has('r2') && this.cutAt) {
          fired.add('r2');
          const at = this.cutAt.clone(), c = at.clone().setY(at.y + 1.5);
          v.rift(c, this.yaw + 0.7, 4, 0.8, 0.9, 0.55); audio.riftOpen(1.1);
          this.later(0.1, () => { v.rift(c, this.yaw - 0.7, 4, 0.8, 0.9, -0.55); audio.riftOpen(1.2); g.shake(0.4); });
          fx2(this, c);
          this.areaHit(at, 2.3, 14, 5, 7, 'launch', 'huge', 0.1, 0.5);
          this.later(0.12, () => this.areaHit(at, 2.3, 6, 2, 3, 'heavy', 'heavy', 0.05, 0.3));
        }
        break;
      }
      case 'wraith': {
        if (t >= 0.36 && !fired.has('w')) {
          fired.add('w');
          this.wraiths.filter((w) => w.alive).slice(0, -1).forEach((w) => w.die(false));
          this.wraiths = this.wraiths.filter((w) => w.alive);
          const base = o ? Math.atan2(this.pos.x - o.pos.x, this.pos.z - o.pos.z) : this.yaw + Math.PI;
          const centre = o ? o.pos : this.pos.clone().addScaledVector(this.facing(), 5);
          for (let i = 0; i < 2; i++) {
            const a = base + (i ? 1 : -1) * 1.15, at = new THREE.Vector3(centre.x + Math.sin(a) * 3.6, centre.y, centre.z + Math.cos(a) * 3.6);
            g.world.collide(at, 0.5);
            v.rift(at.clone().setY(at.y + 1.2), a + Math.PI / 2, 2.6, 0.6, 0.9); v.sigilFloor(at, 1.2, 0.8, GOLD, 2);
            const w = new Wraith(this, at, i); this.wraiths.push(w); this.minions.push(w);
            v.tendril(() => this.pos.clone().setY(this.pos.y + 1.4), () => w.pos.clone().setY(w.pos.y + 1.2), 0.9, 0.9, 0.15, i * 0.05);
          }
          audio.riftOpen(1); audio.voidDrone(1.2); g.shake(0.25);
        }
        break;
      }
      case 'singularity': {
        if (t >= 0.32 && !fired.has('sg')) {
          fired.add('sg');
          const at = o ? this.predict(o, 0.25) : this.pos.clone().addScaledVector(this.facing(), 5.5);
          this.sing = { pos: at, t: 0, tele: 0.5, pull: 1.3, k: 0 };
          v.sigilFloor(at, 3.4, 2.2, MAG, 2.2); v.ring(at, 3.4, 0.6, 0.1);
          const S = this.sing;
          v.singularity(() => S.pos, 6.4, 0.5 + 1.3 + 0.35, () => S.k);
          this.zones.push({ pos: at.clone(), r: 3.6, at: g.time + 0.5 + 1.3 });
          audio.voidDrone(1.8);
        }
        break;
      }
      case 'domain': {
        if (t < 0.85) {
          if (Math.random() < 0.6) v.inflow(this.pos.clone().setY(this.pos.y + 1.4), 4, 3, 0.35);
          if (!fired.has('d0')) { fired.add('d0'); v.sigilFloor(this.pos, 3, 1.0, GOLD, 2); v.ring(this.pos, 4, 0.8, 0.1); }
          this.pos.y += (this.floorAt() + 1.1 - this.pos.y) * Math.min(1, dt * 3); this.grounded = false; this.vel.y = 0;
        }
        if (t >= 0.88 && !fired.has('d1')) { fired.add('d1'); this.establishDomain(); }
        break;
      }
      case 'grasp': {
        if (t >= 0.3 && !fired.has('gr')) {
          fired.add('gr');
          const hand = this.hm.palmR.getWorldPosition(new THREE.Vector3());
          v.inflow(hand, 14, 1.6, 0.3);
          const tgt = o && this.distTo(o) < 9.5 ? o : null;
          if (tgt && Math.abs(tgt.pos.y - this.pos.y) < 4 && tgt.state !== 'ult' && !tgt.frozen && tgt.invulnT <= 0 && !(tgt.state === 'dodge' && tgt.st < 0.26)) {
            this.grip = { opp: tgt, t: 0, y0: tgt.pos.y };
            tgt.frozen = true; if (tgt instanceof Player) tgt.finishDelayed();
            const dirv = this.dirTo(tgt);
            this.yaw = Math.atan2(dirv.x, dirv.z);
            for (let i = 0; i < 5; i++) v.tendril(() => hand, () => tgt.center(new THREE.Vector3()), 1.0, 0.7, 0.13, i * 0.03);
            this.strike(tgt, 5, 0, 0, 'light', dirv.clone(), 'light', 0.08, 0.3);
            g.damageNumber(tgt.pos.clone().setY(tgt.pos.y + 2.3), 0, 'info', 'BỊ KHỐNG CHẾ!');
            v.sigilFloor(tgt.pos, 1.8, 1.2, GOLD, 3); audio.riftOpen(1.2); g.shake(0.4);
          } else { g.damageNumber(this.pos.clone().setY(this.pos.y + 2.3), 0, 'info', 'TRƯỢT'); }
        }
        break;
      }
      case 'dive': {
        if (fired.has('land') && !fired.has('land2')) {
          fired.add('land2');
          v.ring(this.pos, 8, 0.75, 0.1); v.sigilFloor(this.pos, 4, 1.2, GOLD, 2);
          for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28, p = new THREE.Vector3(this.pos.x + Math.cos(a) * 3, this.floorAt(), this.pos.z + Math.sin(a) * 3); v.spike(p, 2.2, 0.32, i * 0.03, 0.8); }
          if (o && Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) < 5) { o.slowT = Math.max(o.slowT, 2); o.slowAmt = 0.65; }
          audio.implode();
        }
        break;
      }
    }
  }
  cutAt: THREE.Vector3 | null = null;

  // ---------------------------------------------------------------- curse orb
  private spawnOrb(from: THREE.Vector3, dir: THREE.Vector3) {
    const g = this.g;
    const mesh = new THREE.Group();
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), new THREE.MeshBasicMaterial({ color: 0x050208 }));
    const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), new THREE.MeshBasicMaterial({ color: hdr(MAG, 2.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
    halo.scale.setScalar(1.45);
    const sig = new THREE.Mesh(g.fx.planeGeo, new THREE.MeshBasicMaterial({ map: g.fx.rune, color: hdr(GOLD, 2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); sig.scale.setScalar(1.1);
    mesh.add(core, halo, sig); mesh.position.copy(from); g.scene.add(mesh);
    this.orbs.push({ pos: from.clone(), vel: dir.clone().multiplyScalar(20), t: 0, mesh, done: false });
  }
  private updateOrbs(dt: number) {
    const g = this.g, o = this.hostile;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const b = this.orbs[i];
      b.t += dt;
      if (o?.alive && dt > 0) { const want = o.center(_v).sub(b.pos).normalize().multiplyScalar(20); b.vel.lerp(want, Math.min(1, dt * 1.6)); }
      b.pos.addScaledVector(b.vel, dt); b.mesh.position.copy(b.pos);
      b.mesh.children[2].quaternion.copy(g.camera.quaternion); b.mesh.children[2].rotateZ(b.t * 6);
      if (dt > 0) { g.fx.glow.spawn(b.pos.x, b.pos.y, b.pos.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), 0.35, 0.07, Math.random() < 0.6 ? MAG : GOLD, 0, 1, { kind: 2, hdr: 2.4 }); }
      let hit = false;
      if (o && o.alive && Math.hypot(o.pos.x - b.pos.x, o.pos.z - b.pos.z) < o.radius + 0.9 && Math.abs(o.pos.y + 1 - b.pos.y) < 1.7) {
        if (o.invulnT <= 0 && !(o.state === 'dodge' && o.st < 0.26)) hit = true;
      }
      if (hit && o) { this.applyCurse(o); b.done = true; }
      else if (b.t > 1.6 || (!g.tower && Math.hypot(b.pos.x, b.pos.z) > g.world.limit + 3)) { g.fx.dissipate(b.pos, 'wave'); b.done = true; }
      if (b.done) { g.fx.removeObj(b.mesh); this.orbs.splice(i, 1); }
    }
  }
  applyCurse(o: Target) {
    const g = this.g;
    o.curseT = 7; o.slowT = Math.max(o.slowT, 1.2); o.slowAmt = 0.7; o.dreadT = Math.max(o.dreadT, 2.5);
    const c = o.center(new THREE.Vector3());
    this.vfx.inflow(c, 20, 2.2, 0.3); this.vfx.ring(c, 2.4, 0.5, 0, true); this.vfx.sigilFloor(o.pos, 1.8, 1.4, GOLD, 3);
    g.fx.star(c, GOLD, 3, 0.2, 8, 0xffffff); g.hitstop(0.08); g.shake(0.4); audio.riftOpen(0.8); audio.whisper();
    g.damageNumber(o.pos.clone().setY(o.pos.y + 2.4), 0, 'info', 'NGUYỀN RỦA! +22% SÁT THƯƠNG');
    this.strike(o, 4, 1, 0, 'light', this.dirTo(o).clone(), 'light', 0.05, 0.2);
    this.haki = Math.min(100, this.haki + 6);
  }

  // ---------------------------------------------------------------- domain
  private establishDomain() {
    const g = this.g, o = this.hostile, f = this.field;
    f.on = true; f.t = 0; f.life = 9; f.tick = 1.1;
    f.pos.copy(this.pos); if (o) f.pos.lerp(o.pos, 0.35);
    this.groundPoint(f.pos);
    this.vfx.ring(f.pos, f.r * 1.2, 0.9, 0.1); this.vfx.ring(f.pos, f.r * 0.7, 0.7, 0.12);
    this.vfx.sigilFloor(f.pos, f.r * 0.95, 1.4, GOLD, 0.6);
    g.fx.post?.shockAt(this.pos.clone().setY(this.pos.y + 1), 1.4, 1.2, 0.9); g.flash(0.55); g.shake(0.8); audio.boom(); audio.riftOpen(1.6);
    g.callout('Quy luật đã bị bẻ cong', 'Không thể né · Bị đè nặng · Gai bóng trồi lên', 'perfect', this === g.player ? 'p' : 'b');
    if (o && this.inField(o.pos)) { o.slowT = Math.max(o.slowT, 1); o.slowAmt = 0.72; this.strike(o, 6, 5, 3, 'knock', this.dirTo(o).clone(), 'heavy', 0.1, 0.5); }
  }
  private updateField(dt: number) {
    const f = this.field, o = this.hostile, g = this.g;
    if (f.on) {
      f.t += dt;
      if (f.t >= f.life || this.state === 'dead') { f.on = false; this.vfx.ring(f.pos, f.r, 0.6, 0.1); audio.implode(); }
    }
    const fade = f.on ? Math.min(1, f.t / 0.9) * Math.min(1, (f.life - f.t) / 0.9) : 0;
    this.fieldK += (fade - this.fieldK) * Math.min(1, dt * 7 + (fade < this.fieldK ? dt * 4 : 0));
    this.fieldFx.set(f.pos, f.r, this.fieldK, dt);
    this.moodDim = Math.max(this.state === 'ult' ? Math.min(0.92, this.ultT / 1.0) * (this.ultT < 4.9 ? 1 : 0) : 0, this.fieldK * 0.8);
    this.moodCol = MAG;
    if (!f.on || dt <= 0) return;
    // rules of the domain
    if (o && o.alive && this.inField(o.pos)) {
      o.slowT = Math.max(o.slowT, 0.2); o.slowAmt = Math.min(o.slowAmt, 0.74); o.noDodgeT = Math.max(o.noDodgeT, 0.16);
      if (!o.grounded && !o.frozen) o.vel.y -= 24 * dt;
      f.tick -= dt;
      if (f.tick <= 0 && !g.inputLocked() && o.state !== 'ult') {
        f.tick = 2.3;
        const at = this.predict(o, 0.3);
        this.vfx.sigilFloor(at, 1.3, 0.85, MAG, 3); this.zones.push({ pos: at.clone(), r: 1.7, at: g.time + 0.55 });
        this.later(0.55, () => { this.vfx.spike(at, 3.0, 0.45, 0, 0.8); this.vfx.ring(at, 2, 0.4, 0.1); this.areaHit(at, 1.7, 8, 3, 8, 'launch', 'heavy', 0.08, 0.4); audio.implode(); });
      }
    }
    this.walkSpeed = this.inField(this.pos) ? 7.1 : 6.3; this.runSpeed = this.inField(this.pos) ? 10.2 : 9.0;
    if (Math.random() < dt * 10) this.vfx.motes(_v.set(f.pos.x + rnd(-f.r, f.r) * 0.8, f.pos.y, f.pos.z + rnd(-f.r, f.r) * 0.8), 1, 0.4);
  }
  private releaseGrip() { if (this.grip) { this.grip.opp.frozen = false; this.grip = null; } }
  private updateGrip(dt: number) {
    const G = this.grip; if (!G) return;
    const o = G.opp, g = this.g;
    if (!(this.state === 'attack' && this.move?.id === 'h_grasp') || !o.alive) { this.releaseGrip(); return; }
    G.t += dt;
    const k = eo(G.t / 0.5);
    o.pos.y = G.y0 + (this.floorAt(o.pos) + 2.3 - G.y0) * k; o.grounded = false; o.vel.set(0, 0, 0);
    o.root.position.y = o.pos.y;
    if (Math.random() < dt * 30) this.vfx.motes(o.pos, 1, 0.6);
    if (G.t >= 0.78) {
      const dirv = this.dirTo(o).clone();
      this.releaseGrip();
      o.vel.set(dirv.x * 2, -18, dirv.z * 2);
      this.strike(o, 20, 3, -18, 'slam', dirv, 'huge', 0.12, 0.7);
      this.vfx.ring(o.pos, 5, 0.6, 0.1); this.vfx.sigilFloor(o.pos, 2.4, 0.9, GOLD, 2); g.fx.crack(o.pos, 3, MAG); g.fx.debris(o.pos, 14, 0x2a1a30);
      g.fx.post?.shockAt(o.pos.clone().setY(o.pos.y + 0.5), 0.9, 1.2, 0.55); audio.implode(); audio.boom();
      o.rootT = Math.max(o.rootT, 0.9);
    }
  }
  private updateSing(dt: number) {
    const S = this.sing; if (!S || dt <= 0) return;
    const g = this.g, o = this.hostile;
    S.t += dt;
    S.k = Math.min(1, S.t / (S.tele + S.pull));
    if (S.t > S.tele && S.t < S.tele + S.pull) {
      g.fx.blast(S.pos, 9, -3.5);
      if (o && o.alive && o.state !== 'ult' && !o.frozen) {
        const dx = S.pos.x - o.pos.x, dz = S.pos.z - o.pos.z, d = Math.hypot(dx, dz);
        if (d < 8.5 && d > 0.25 && Math.abs(o.pos.y - S.pos.y) < 3) { const pull = 5.4 * (0.45 + 0.55 * (1 - d / 8.5)); o.pos.x += (dx / d) * pull * dt; o.pos.z += (dz / d) * pull * dt; o.slowT = Math.max(o.slowT, 0.25); o.slowAmt = 0.7; g.world.collide(o.pos, 0.4); }
      }
      if (o && Math.random() < dt * 8) this.vfx.motes(_v.set(S.pos.x, S.pos.y, S.pos.z), 1, 2);
      g.shake(0.03);
    }
    if (S.t >= S.tele + S.pull) {
      this.vfx.collapse(S.pos, 3.4);
      this.areaHit(S.pos, 3.5, 18, 8, 7, 'knock', 'huge', 0.12, 0.7);
      g.world.blast(S.pos, 12, 9); audio.boom(); audio.implode(); g.shake(0.8);
      this.sing = null;
    }
  }

  // ---------------------------------------------------------------- frame update
  threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    const g = this.g;
    for (const z of this.zones) { if (Math.hypot(px.x - z.pos.x, px.z - z.pos.z) < z.r + 0.5) best = Math.min(best, Math.max(0.05, z.at - g.time)); }
    for (const w of this.wraiths) if (w.alive && w.state === 'wind' && Math.hypot(px.x - w.pos.x, px.z - w.pos.z) < 3.3) best = Math.min(best, Math.max(0.04, 0.4 - w.st));
    for (const b of this.orbs) { const rx = px.x - b.pos.x, rz = px.z - b.pos.z, sp = Math.hypot(b.vel.x, b.vel.z) || 1; const along = (rx * b.vel.x + rz * b.vel.z) / sp; if (along > 0 && Math.hypot(rx, rz) < 14) { const perp = Math.hypot(rx - (b.vel.x / sp) * along, rz - (b.vel.z / sp) * along); if (perp < 1.6) best = Math.min(best, along / sp); } }
    return best;
  }
  update(dt: number) {
    this.lastFramePos.copy(this.pos);
    if (this.pendSkl >= 0) {
      const held = this.controls.held.skl;
      if (!held || this.state !== 'move') {
        const id = this.pendId; this.pendSkl = -1; this.pendId = null;
        if (this.state === 'move' && this.chargeSkl < this.chargeTimes.skl) { if (id) this.startMove(id); else { audio.ui(); this.g.flashSkillFail(); } }
      } else if (this.chargeSkl >= this.chargeTimes.skl) { this.pendSkl = -1; this.pendId = null; }
    }
    if (!this.frozen && this.state !== 'dead' && this.state !== 'ult') this.voidE = Math.min(this.maxVoid, this.voidE + dt * (6.5 + (this.field.on && this.inField(this.pos) ? 8 : 0)));
    super.update(dt);
    for (let i = this.sched.length - 1; i >= 0; i--) { const s = this.sched[i]; s.t -= dt; if (s.t <= 0) { this.sched.splice(i, 1); s.fn(); } }
    for (let i = this.zones.length - 1; i >= 0; i--) if (this.zones[i].at < this.g.time - 0.05) this.zones.splice(i, 1);
    if (!this.frozen && !this.g.inputLocked() && this.state !== 'dead') for (const w of this.wraiths) w.update(dt);
    this.wraiths = this.wraiths.filter((w) => w.alive); this.minions = this.minions.filter((m) => m.alive);
    this.updateField(dt); this.updateOrbs(dt); this.updateSing(dt); this.updateGrip(dt);
    this.vfx.update(dt);
    // heavy-form transitions
    if (this.state === 'dead') this.releaseGrip();
  }

  // ---------------------------------------------------------------- poses
  protected locoPose(phase: number, k: number): Pose { return huLocomotion(phase, k); }
  protected idlePose(): Pose {
    const t = this.g.time, s = Math.sin(t * 0.9);
    return merge(HT[this.style] ?? HT[1], { head: [0.04 + Math.sin(t * 0.5) * 0.03, Math.sin(t * 0.35) * 0.18, 0.24 + s * 0.05] });
  }
  protected airPose(): Pose { return this.vel.y > 1 ? merge(torso(0, -0.05), L_FLOAT_UP, HA_RAISE, { head: [-0.2, 0, 0.1] }) : merge(torso(0, 0.05), L_DRIFT, HA_SPREAD, { head: [0.05, 0, 0.2] }); }
  protected chargePose(): Pose { return merge(torso(0, -0.1), L_DRIFT, HA_RAISE, { head: [-0.3, 0, 0.12] }); }
  protected chargeFx(ready: boolean) {
    const g = this.g, c = this.pos.clone().setY(this.pos.y + 1.4);
    if (Math.random() < 0.7) this.vfx.inflow(c, 3, ready ? 2.4 : 3.2, 0.3);
    if (Math.random() < 0.15) this.vfx.sigilFloor(this.pos, ready ? 2.4 : 1.8, 0.6, ready ? GOLD : MAG, 3);
    void g;
  }

  // ---------------------------------------------------------------- Ōgi: Hư Vô Giáng Thế
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.releaseGrip();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear(); this.ultSpikes = [];
    const o = this.cinematicTarget();
    this.ultOpp = o && o.alive ? o : null;
    if (o && o.state !== 'ult') o.frozen = true;
    if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); }
    g.callout(...ULTIMATES.imu, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Hư Vô Giáng Thế');
    g.cineShot('huUlt', this);
    g.say2(this, 'Hãy quên đi cái tên của ngươi.');
    audio.gong(); audio.voidDrone(3.5);
    g.flash(0.35);
    this.vfx.ring(this.pos, 7, 0.9, 0.1); this.vfx.sigilFloor(this.pos, 3.2, 3, GOLD, 1.5);
    if (o) this.vfx.sigilFloor(o.pos, 5, 4.8, MAG, 1.2);
    g.post.shockAt(this.pos.clone().setY(this.ultBaseY + 1), 1.2, 1.4, 0.8);
  }
  updateUlt(dt: number): Pose {
    const g = this.g, v = this.vfx, o = this.ultOpp;
    this.ultT += dt;
    const t = this.ultT;
    const T1 = 1.7, T2 = T1 + 1.3, T3 = T2 + 1.1, T4 = T3 + 1.1, T5 = T4 + 0.8;
    let pose: Pose = merge(torso(0, -0.05), L_FLOAT_UP, HA_SPREAD, { head: [-0.3, 0, 0.1] });
    const rise = (y: number, k = 3) => { this.pos.y += (this.ultBaseY + y - this.pos.y) * Math.min(1, dt * k); this.grounded = false; };
    const oc = () => (o ? o.center(new THREE.Vector3()) : this.pos.clone().addScaledVector(this.facing(), 5).setY(this.ultBaseY + 1.2));
    if (t < T1) {
      rise(1.6, 2.4);
      if (Math.random() < 0.8) v.inflow(this.pos.clone().setY(this.pos.y + 1.4), 4, 4.5, 0.4);
      // seven spears of shadow rise around the foe in sequence
      if (o) for (let i = 0; i < 7; i++) {
        if (t > 0.5 + i * 0.1 && !this.fired.has('sp' + i)) {
          this.fired.add('sp' + i);
          const a = (i / 7) * Math.PI * 2, p = new THREE.Vector3(o.pos.x + Math.cos(a) * 3.2, this.ultBaseY, o.pos.z + Math.sin(a) * 3.2);
          g.world.collide(p, 0.1); this.ultSpikes.push(p);
          v.spike(p, 5.5, 0.55, 0, 3.7); audio.implode();
        }
      }
      if (t > 1.1 && !this.fired.has('r')) { this.fired.add('r'); const c = oc(); v.rift(c.clone().setY(this.ultBaseY + 4.2), this.yaw + Math.PI / 2, 8, 2.2, 3.6); v.rift(c.clone().setY(this.ultBaseY + 4.2), this.yaw, 7, 1.6, 3.4, 0.4); audio.riftOpen(2); g.shake(0.6); g.flash(0.4); }
      if (t > 0.8) g.shake(0.03);
      pose = t < 0.9 ? merge(torso(0, 0.0), L_DRIFT, HA_SPREAD, { head: [-0.3, 0, 0.1] }) : merge(torso(0, -0.2), L_FLOAT_UP, HA_RAISE, { head: [-0.4, 0, 0.1] });
    } else if (t < T2) {
      rise(1.9, 3);
      if (!this.fired.has('lift')) { this.fired.add('lift'); g.flash(0.6); g.post.impactFrame(0.07, MAG); g.cineShot('huUlt', this); audio.thunder(); this.ultSpikes.forEach((p, i) => v.tendril(() => p.clone().setY(this.ultBaseY + 2.5), () => (o ? o.center(new THREE.Vector3()) : p), T2 - T1 + 0.2, 0.7, 0.2, i * 0.04)); }
      if (o) {
        const k = eo((t - T1) / 0.9);
        o.pos.y = this.ultBaseY + 3.2 * k; o.grounded = false; o.vel.set(0, 0, 0); o.root.position.y = o.pos.y;
        o.curseT = 6;
        if (Math.random() < dt * 40) v.motes(o.pos, 1, 0.7);
      }
      pose = merge(torso(0, 0.0), L_FLOAT_UP, { armR: [-2.0, 0.1, -0.6], elbowR: [-0.5, 0, 0], handR: [0.5, 0, 0], armL: [-2.0, -0.1, 0.6], elbowL: [-0.5, 0, 0], handL: [0.5, 0, 0] }, { head: [-0.35, 0, 0.1] });
    } else if (t < T3) {
      rise(1.7, 3);
      const n = Math.floor((t - T2) / 0.16);
      while ((this.ultIdx as number) < Math.min(6, n + 1)) {
        const i = this.ultIdx; this.ultIdx++;
        const c = oc(); const a = i * 1.1 + 0.4;
        const d = new THREE.Vector3(Math.cos(a), Math.sin(i * 1.7) * 0.6, Math.sin(a) * 0.4).normalize().multiplyScalar(2.6);
        v.cut(c.clone().add(d), c.clone().sub(d), 0.45); audio.riftOpen(1.1);
        if (o) { this.strike(o, 6, 0.3, 0, 'light', d.clone().setY(0).normalize(), 'light', 0.02, 0.2); o.pos.y = this.ultBaseY + 3.2; }
        if (i % 2) g.post.impactFrame(0.05, MAG);
        g.shake(0.3); g.fx.star(c, MAG, 3.5, 0.14, 2, 0xffffff, Math.atan2(d.y, d.x));
      }
      if (o) { o.pos.y = this.ultBaseY + 3.2 + Math.sin(t * 20) * 0.04; o.root.position.y = o.pos.y; o.vel.set(0, 0, 0); }
      pose = merge(torso(0.2 * Math.sin(t * 9), 0.2), L_FLOAT_UP, { armR: [-1.5 + Math.sin(t * 22) * 0.4, 0.5, -0.4], elbowR: [-0.2, 0, 0], handR: [0.2, 0, 0], armL: [-1.5 - Math.sin(t * 22) * 0.4, -0.5, 0.4], elbowL: [-0.2, 0, 0], handL: [0.2, 0, 0] }, { head: [-0.2, Math.sin(t * 7) * 0.3, 0.2] });
    } else if (t < T4) {
      rise(1.4, 2);
      if (!this.fired.has('sing')) {
        this.fired.add('sing');
        const S = { pos: o ? o.pos.clone().setY(this.ultBaseY + 0) : this.pos.clone(), k: 0 };
        this.ultSing = S;
        v.singularity(() => _v.set(S.pos.x, (o ? o.pos.y : this.ultBaseY + 3) - 1.3, S.pos.z), 9, T4 - T3 + 0.2, () => S.k);
        g.cineShot('huUltEnd', this); audio.voidDrone(1.5);
      }
      const k = (t - T3) / (T4 - T3);
      if (this.ultSing) this.ultSing.k = k;
      if (o) {
        o.pos.y = this.ultBaseY + 3.2 - 1.2 * eo(k); o.root.position.y = o.pos.y; o.vel.set(0, 0, 0);
        g.fx.blast(o.pos, 10, -5);
      }
      if (Math.random() < 0.9) v.inflow(oc(), 5, 5, 0.35);
      g.shake(0.06 + k * 0.1);
      if (t > T4 - 0.1 && !this.fired.has('end')) {
        this.fired.add('end');
        const c = oc();
        v.collapse(o ? o.pos.clone().setY(o.pos.y - 1) : c, 6); g.flash(1); g.shake(1.5); g.slowmo(0.2, 1.3);
        if (o) {
          o.frozen = false; o.curseT = 8; o.slowT = 2.5; o.slowAmt = 0.65;
          const dir = this.dirTo(o).clone();
          this.strike(o, 62, 12, 12, 'launch', dir, 'huge', 0.02, 0.2);
          g.world.blast(o.pos, 16, 12); g.fx.blast(o.pos, 20, 16);
        }
        this.ultSpikes = []; this.ultSing = null; audio.boom(); audio.thunder();
        g.say2(this, 'Không còn gì cả.');
      }
      pose = merge(torso(0, 0.3), L_DRIFT_F, HA_PALMS, { head: [0.1, 0, 0.1] });
    } else if (t < T5) {
      rise(0, 4);
      pose = merge(torso(0, 0.0), L_DRIFT, HA_HANG, { head: [0.1, 0, 0.3] });
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear(); this.ultIdx = 0; this.ultSing = null;
      if (o) o.frozen = false;
      this.voidE = Math.min(this.maxVoid, this.voidE + 30);
    }
    this.pos.y = Math.max(this.ultBaseY, this.pos.y);
    return pose;
  }
  ultSing: { pos: THREE.Vector3; k: number } | null = null;

  // ---------------------------------------------------------------- visuals every frame
  protected postUpdate(dt: number) {
    const g = this.g, hm = this.hm, J = this.m.rig.j, t = g.time;
    // blink flicker
    this.blinkVis = Math.max(0, this.blinkVis - dt);
    this.root.visible = this.blinkVis <= 0;
    // limb / neck distortion
    const mv = this.state === 'attack' ? this.move : null;
    const st = mv ? H_STRETCH[mv.id] : undefined;
    let kR = 1, kL = 1, kN = 1;
    if (st && this.mt >= st.t0 && this.mt <= st.t1) { if (st.hand !== 'L') kR = st.k; if (st.hand !== 'R') kL = st.k; kN = st.neck ?? 1; }
    if (this.state === 'ult') { kR = kL = 1.3; kN = 1.6; }
    const sm = Math.min(1, dt * 16);
    this.stR += (kR - this.stR) * sm; this.stL += (kL - this.stL) * sm; this.stN += (kN - this.stN) * sm;
    J.armR.scale.y = this.stR; J.armL.scale.y = this.stL; J.neck.scale.y = this.stN;
    // levitation: the feet never touch the floor
    const rig = this.m.rig;
    const lev = this.state === 'dead' || this.state === 'down' ? 0 : 0.16 + Math.sin(t * 1.7) * 0.045;
    if (this.grounded) rig.body.position.y = Math.max(rig.body.position.y, lev);
    if (this.state === 'move' && this.grounded) rig.body.rotation.z = Math.sin(t * 0.8) * 0.025 - this.vel.x * 0.0 ;
    // crown & sigil wheel
    const heavy = this.state === 'ult' || (this.state === 'attack' && !!mv?.skill);
    hm.crown.rotation.y += dt * (1.3 + (heavy ? 5 : 0) + (this.state === 'attack' ? 1.2 : 0));
    hm.crown.position.y = 0.62 + Math.sin(t * 2.1) * 0.035 + (heavy ? 0.08 : 0);
    hm.halo.rotation.z -= dt * (0.5 + (heavy ? 2.4 : 0));
    const hs = 1 + (heavy ? 0.45 : 0) + Math.sin(t * 3) * 0.03; hm.halo.scale.setScalar(hs);
    // cloth: robe & hair drift opposite to travel
    const sp = Math.hypot(this.vel.x, this.vel.z), lat = Math.min(1, sp / 9);
    hm.robe.forEach((r, i) => {
      if (r.userData.rx0 === undefined) { r.userData.rx0 = r.rotation.x; r.userData.rz0 = r.rotation.z; }
      r.rotation.x = r.userData.rx0 + (i < 3 ? 1 : -1) * lat * 0.2 + Math.sin(t * 1.7 + i * 0.9) * 0.06;
      r.rotation.z = r.userData.rz0 + Math.sin(t * 1.3 + i * 1.7) * 0.05;
    });
    hm.hair.forEach((h, i) => { h.rotation.x = -0.05 - lat * 0.55 + Math.sin(t * 1.6 + i * 2) * 0.07; h.rotation.z = Math.sin(t * 1.1 + i) * 0.06 * (i - 1); });
    // eyes, sigils, trims — glow breathes; spikes when attacking or low on void
    const boost = 0.65 + (this.voidE / this.maxVoid) * 0.35 + (this.state === 'attack' ? 0.5 : 0) + (this.state === 'ult' ? 1.2 : 0) + (this.field.on ? 0.4 : 0);
    const pulse = 0.65 + 0.35 * Math.sin(t * 3.2);
    for (const m of hm.glowMeshes) { const mt = m.material as THREE.MeshToonMaterial; if (mt.isMeshToonMaterial) mt.emissive.setRGB(pulse * boost, pulse * boost * 0.23, pulse * boost * 0.69); }
    for (const e of hm.eyes) { const mt = e.material as THREE.MeshToonMaterial; if (mt.isMeshToonMaterial) mt.emissive.setRGB(2.2 * boost, 0.5 * boost, 1.5 * boost); }
    hm.mouth.scale.x = 1 + (this.state === 'attack' ? 0.18 : 0) + Math.sin(t * 0.7) * 0.02;
    // personal light
    this.light.position.set(this.pos.x, this.pos.y + 1.6, this.pos.z);
    const wantL = (this.state === 'ult' ? 9 : this.state === 'attack' ? 3.2 : 1.1) * (this.root.visible ? 1 : 0) * (g.player === this || g.bot === this ? 1 : 0);
    this.light.intensity += (wantL - this.light.intensity) * Math.min(1, dt * 8);
    // ambient menace: slow drifting motes shed from the robe
    this.moteT -= dt;
    if (this.moteT <= 0 && dt > 0) { this.moteT = 0.11; this.vfx.motes(this.pos, 1, 0.55); }
    // curse sigil floating over the afflicted
    const o = this.hostile;
    if (o && o.curseT > 0 && o.alive && this.root.parent) {
      this.mark.visible = true;
      this.mark.position.set(o.pos.x, o.pos.y + 3.0 + Math.sin(t * 3) * 0.08, o.pos.z);
      this.mark.quaternion.copy(g.camera.quaternion); this.mark.rotateZ(t * 1.5);
      (this.mark.material as THREE.MeshBasicMaterial).opacity = Math.min(1, o.curseT / 1.2);
    } else this.mark.visible = false;
    // being hurt while lifted etc.
    if (this.state === 'hurt') { /* keep default pose */ void H_POSE_HURT_LIFT; }
  }
}

function fx2(h: HuVuong, c: THREE.Vector3) {
  const g = h.g;
  h.vfx.collapse(h.groundPoint(c.clone()), 1.4);
  g.shake(0.6); g.post.impactFrame(0.06, MAG); g.hitstop(0.05);
}
