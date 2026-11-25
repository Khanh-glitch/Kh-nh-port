import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Resource, type IncomingVerdict, type Target } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import type { HitDef, MoveDef } from './moves';
import type { Action } from './input';
import { buildHuyenVan, type HuyenVanModel } from './huyenvanModel';
import { HVT, HV_CHAINS, HV_HUD_SKILLS, hvLocomotion, fl, HL_FLOAT, HL_TUCK, HL_SPLAY, HL_TRAIL, HA_REST, HA_RAISE, HA_SPREAD, HA_CRUSH, HA_THROW, HA_PALMS } from './huyenvanMoves';
import { merge, torso, idleBreath } from './poses';
import type { Pose } from './rig';
import { PsychicFX, Gyro, Bubble, Thread, type Rock } from './vfx/psychicFx';
import { rnd, P_STREAK } from './fx';
import { characterAudio } from './audio';
const audio = characterAudio('huyenvan');
import { burn, grabbable, takeUltTarget } from './fighterUtil';
import type { Collider } from './world';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _h = new THREE.Vector3();
const MAX_STONES = 6;
const GRIP_IDS = new Set(['hv_grip', 'hv_slam', 'hv_squeeze']);
const GAIN: Record<string, number> = { hv_flick: 1, hv_pull: 2, hv_push: 1, hv_blink: 1, hv_whip: 1, hv_lift: 1, hv_spiral: 1, hv_airflick1: 1, hv_airflick2: 1, hv_airpush: 1, hv_glide: 1 };
const POSE_SEIZED: Pose = merge(torso(0, -0.5), { head: [-0.6, 0, 0], thighL: [0.25, 0, 0.12], kneeL: [0.5, 0, 0], footL: [0.6, 0, 0], thighR: [0.1, 0, -0.12], kneeR: [0.35, 0, 0], footR: [0.6, 0, 0], armR: [0.3, 0, -0.9], elbowR: [-0.3, 0, 0], armL: [0.3, 0, 0.9], elbowL: [-0.3, 0, 0], P: [0, 0, 0] });

interface Wave { pos: THREE.Vector3; dir: THREE.Vector3; dist: number; hit: Set<Target>; slabT: number }
interface Well { c: THREE.Vector3; t: number; life: number; tick: number; R: number }
const ez = (k: number) => 1 - (1 - k) * (1 - k);

/**
 * Huyền Vân — "Tâm Vực Chủ". Every fight is a negotiation with the space around her:
 * stones torn from the floor orbit her as living armour, a lifted finger hits like a shove, an open palm
 * becomes a wave of pressure; K locks the opponent in mid-air for a throw or a slow crushing squeeze,
 * rifts split the arena, vortices twist space, and a gravity well crushes a whole district at once.
 */
export class HuyenVan extends Player {
  hm: HuyenVanModel;
  psy: PsychicFX;
  gyro: Gyro; gripGyro: Gyro; bubble: Bubble; ultBubble: Bubble; thread: Thread;
  orbit: Rock[] = []; holdRocks: Rock[] = []; ultRocks: Rock[] = [];
  orbitAng = 0;
  seized: Target | null = null; seizeT = 0; seizeY = 0; slamFrom = new THREE.Vector3(); slamTo = new THREE.Vector3();
  bubbleT = 0; bubbleHits = 0; absorbCd = 0;
  pending: { t: number; fn: () => void }[] = [];
  waves: Wave[] = [];
  wells: Well[] = [];
  riftCols: { c: Collider; t: number }[] = [];
  gravC: THREE.Vector3 | null = null; gravT = 0; gravR = 3.8;
  hoverT = 0; crystalAng = 0; castGlow = 0; chargeGatherT = 0;
  ultOpp: Target | null = null; ultFrom = new THREE.Vector3(); ultTo = new THREE.Vector3(); ultTicks = 0;

  constructor(g: Game) {
    super(g);
    this.hm = this.m as HuyenVanModel;
    this.char = 'huyenvan';
    this.maxHp = 255; this.hp = 255;
    this.walkSpeed = 6.4; this.runSpeed = 9.2;
    this.radius = 0.45; this.height = 1.6;
    this.auraCols = [0xff62b8, 0x8ffff0];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'hv_cannon', skl: 'hv_gravity' };
    this.chargeTimes = { atk: 0.55, skl: 0.7 };
    this.hudSkills = HV_HUD_SKILLS;
    this.bladed = false;
    this.ultIntroT = 1.5;
    this.introQuote = 'Ngươi đang đứng trong lãnh địa của ta. Đừng nhúc nhích.';
    this.winQuotes = ['Nặng quá nhỉ? Đó là trọng lượng của sự yếu đuối.', 'Ta chưa hề chạm vào ngươi.', 'Mặt đất vẫn còn nhớ hình dáng của ngươi.'];
    this.psy = new PsychicFX(g.fx, () => g.combatRandom());
    this.gyro = new Gyro(g.fx, this.theme, 1.7, 3);
    this.gripGyro = new Gyro(g.fx, this.theme, 1.5, 3);
    this.bubble = new Bubble(g.fx, this.theme, 1.9);
    this.ultBubble = new Bubble(g.fx, this.theme, 2.6);
    this.thread = new Thread(g.fx, this.theme, 3);
  }
  protected build(): HeroModel { return buildHuyenVan(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return HVT[s] ?? HVT[1]; }
  applyStyle(s: number) { this.style = s; }
  updateSpirit() { /* no spirit blade */ }
  get resource(): Resource { return { v: this.orbit.length, max: MAX_STONES, label: 'VẬT THỂ', color: '#ff62b8' }; }
  get statusText() {
    if (this.seized) return 'TÂM KHÓA · J: Quăng · K: Bóp nghiền';
    if (this.bubbleT > 0) return `TÂM GIỚI · còn ${this.bubbleHits} lớp`;
    return null;
  }
  get foe(): Target | null { return this.hostile; }

  reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.releaseSeize(false, true);
    this.releaseUltTarget();
    this.psy.clear();
    this.gyro.clear(); this.gripGyro.clear();
    this.orbit = []; this.holdRocks = []; this.ultRocks = []; this.pending = []; this.waves = []; this.wells = [];
    for (const rc of this.riftCols) { const k = this.g.world.colliders.indexOf(rc.c); if (k >= 0) this.g.world.colliders.splice(k, 1); }
    this.riftCols = [];
    this.bubbleT = 0; this.gravC = null; this.gravT = 0; this.castGlow = 0;
  }
  setVisible(v: boolean) { super.setVisible(v); if (!v) { this.releaseUltTarget(); this.psy.clear(); this.gyro.clear(); this.gripGyro.clear(); this.orbit = []; this.holdRocks = []; this.ultRocks = []; } }

  // ---------------- poses ----------------
  protected locoPose(phase: number, speed01: number): Pose { return hvLocomotion(phase, speed01); }
  protected airPose(): Pose { return fl(merge(torso(0, -0.1), this.vel.y > 1 ? HL_TUCK : HL_FLOAT, HA_REST), 0.2); }
  protected idlePose(): Pose {
    const t = this.g.time;
    return fl(idleBreath(merge(torso(Math.sin(t * 0.9) * 0.05, 0.03), HL_FLOAT, HA_REST), t), 0.3 + Math.sin(t * 1.7) * 0.05);
  }
  protected chargePose(): Pose { return fl(merge(torso(0, -0.1), HL_TUCK, { armR: [-0.7, 0.35, -0.5], elbowR: [-1.9, 0, 0], handR: [-0.3, 0, 0], armL: [-0.7, -0.35, 0.5], elbowL: [-1.9, 0, 0], handL: [-0.3, 0, 0] })); }
  protected chargeFx(ready: boolean) {
    const g = this.g;
    g.fx.chargeIn(this.pos.clone().setY(this.pos.y + 1.1), ready ? this.theme.accent : this.theme.main, 2, 2.6);
    this.chargeGatherT -= g.realDt;
    if (this.chargeGatherT <= 0 && this.chargeAtk > 0.1) { this.chargeGatherT = 0.2; this.gather(1); }
    g.post.warpKey('hvcharge', this.pos.clone().setY(this.pos.y + 1.1), 0, 2.4, 0.3 + (ready ? 0.4 : 0), 0.15);
  }

  // ---------------- selection ----------------
  selectAttack(): string {
    const g = this.g;
    if (this.seized) return 'hv_slam';
    if (!this.grounded) { const id = HV_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'hv_counter'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.4 || this.sprinting) return 'hv_glide';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'hv_repel';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = HV_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  selectSkill(): string | null {
    if (this.seized) return 'hv_squeeze';
    let id: string;
    if (!this.grounded) id = 'hv_rain';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'hv_vortex';
    else { const r = this.intent(); id = r === 'fwd' ? 'hv_rift' : r === 'back' ? 'hv_bubble' : 'hv_grip'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['hv_grip', 'hv_rift', 'hv_bubble', 'hv_vortex'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  tryAction(a: Action): boolean { return super.tryAction(a); }

  // ---------------- stones ----------------
  gather(n = 1, at?: THREE.Vector3) {
    const room = MAX_STONES - this.orbit.length;
    if (room <= 0) return;
    for (const r of this.psy.tear(at ?? this.pos, Math.min(n, room), 1.9)) { r.tag = 0; this.orbit.push(r); }
  }
  later(sec: number, fn: () => void) { this.pending.push({ t: sec, fn }); }
  private updateOrbit(dt: number) {
    const t = this.g.time, n = this.orbit.length;
    const spd = this.state === 'attack' || this.state === 'ult' ? 3.4 : 1.7;
    this.orbitAng += dt * spd;
    for (let i = 0; i < n; i++) {
      const r = this.orbit[i];
      if (!r.alive) continue;
      const a = this.orbitAng + (i / n) * Math.PI * 2, rad = 1.45 + Math.sin(t * 1.3 + i) * 0.12;
      _v.set(this.pos.x + Math.cos(a) * rad, this.pos.y + 1.0 + Math.sin(t * 2 + i * 1.7) * 0.3 + (i % 2) * 0.25, this.pos.z + Math.sin(a) * rad);
      if (r.mode === 'rise') {
        if (r.t < 0) continue;
        const k = Math.min(1, r.t / 0.55);
        r.pos.lerpVectors(r.from, _v, ez(k)); r.pos.y += Math.sin(k * Math.PI) * 0.8;
        if (k >= 1) r.mode = 'orbit';
      } else if (r.mode === 'orbit') {
        r.pos.lerp(_v, Math.min(1, 14 * dt));
        // faint path ribbon so the orbit itself reads as a trajectory
        if (dt > 0 && Math.random() < dt * 7) this.g.fx.glow.spawn(r.pos.x, r.pos.y, r.pos.z, -Math.sin(a) * 2.4, 0.1, Math.cos(a) * 2.4, 0.3, 0.04, 0xff9ad6, 0, 1.5, { kind: P_STREAK, hdr: 1.8 });
      }
    }
  }
  private updateHold(dt: number) {
    const o = this.seized; if (!o) return;
    const n = this.holdRocks.length, t = this.g.time, c = o.center(_h);
    this.orbitAng += dt * 2.2;
    for (let i = 0; i < n; i++) {
      const r = this.holdRocks[i]; if (!r.alive) continue;
      const a = this.orbitAng * 2.4 + (i / n) * Math.PI * 2, rad = 1.35 - Math.min(0.5, this.seizeT * 0.15);
      _v.set(c.x + Math.cos(a) * rad, c.y + Math.sin(a * 0.5 + i) * 0.8, c.z + Math.sin(a) * rad);
      r.pos.lerp(_v, Math.min(1, 16 * dt));
      if (dt > 0 && Math.random() < dt * 8) this.g.fx.glow.spawn(r.pos.x, r.pos.y, r.pos.z, -Math.sin(a) * 4, 0, Math.cos(a) * 4, 0.25, 0.045, 0xffffff, 0, 1.5, { kind: P_STREAK, hdr: 2 });
    }
    void t;
  }
  private takeStones(n: number): Rock[] { const out: Rock[] = []; while (out.length < n && this.orbit.length) out.push(this.orbit.shift()!); return out; }

  // ---------------- defence: stones & membrane ----------------
  protected onIncomingHit(dmg: number, dir: THREE.Vector3, big: boolean, _kb: number, _up: number, attacker?: Target): IncomingVerdict {
    const g = this.g;
    if (this.state === 'ult') return 'none';
    if (this.bubbleT > 0) {
      this.bubbleHits--;
      this.bubble.hit(dir.clone().negate().setY(0.2));
      const c = this.pos.clone().setY(this.pos.y + 1.1).addScaledVector(dir, -1.7);
      g.fx.star(c, this.theme.accent, 2.2, 0.12, 6); g.fx.ring(c, 1.6, this.theme.main, 0.25, 0, true);
      g.post.shockAt(c, 0.5, 0.8, 0.35); audio.shieldHit(1); g.hitstop(0.05); g.shake(0.25);
      g.damageNumber(this.pos.clone().setY(this.pos.y + 2.3), 0, 'info', 'TÂM GIỚI CHẶN');
      if (attacker?.state === 'attack' && this.foesNear(this.pos, 3).includes(attacker) && this.distTo(attacker) < 3) attacker.recoil(this.dirTo(attacker), 0.3, 5);
      if (this.bubbleHits <= 0) this.popBubble(true);
      return 'parry';
    }
    if (this.orbit.length && this.absorbCd <= 0) {
      this.absorbCd = 0.4;
      const lose = big || dmg >= 20 ? Math.min(2, this.orbit.length) : 1;
      for (let i = 0; i < lose; i++) { const r = this.orbit.pop()!; this.psy.rocks.kill(r, true); }
      g.damageNumber(this.pos.clone().setY(this.pos.y + 2.3), 0, 'info', lose > 1 ? 'ĐÁ VỠ!' : 'THẠCH CHẶN');
      audio.ping();
      return dmg >= 20 || big ? 'none' : 'block';
    }
    return 'none';
  }
  private popBubble(burst: boolean) {
    this.bubbleT = 0;
    const g = this.g, c = this.pos.clone().setY(this.pos.y + 1);
    g.fx.ring(this.pos, 4, this.theme.accent, 0.35, 0.1);
    g.fx.sparks(c, 16, this.theme.accent, 8);
    if (burst) {
      this.psy.pressWave(c, this.facing(), { size: 1.4, speed: 16, life: 0.3 });
      const o = this.foe;
      if (o && this.distTo(o) < 3.6) { this.strike(o, 6, 7, 3, 'knock', this.dirTo(o), 'heavy', 0.06, 0.4); }
    }
  }

  // ---------------- hit visuals ----------------
  private hand(out: THREE.Vector3, which: 'L' | 'R' = 'R') { return (which === 'R' ? this.m.rig.j.handR : this.m.rig.j.handL).getWorldPosition(out); }
  protected hitFx(h: HitDef) {
    const g = this.g, fx = g.fx, th = this.theme, fw = this.facing();
    const n = this.move ? GAIN[this.move.id] ?? 0 : 0;
    if (n) this.gather(n, this.foe ? this.foe.pos.clone().lerp(this.pos, 0.5) : undefined);
    this.castGlow = 0.35;
    const p = this.hand(_v).clone();
    switch (h.vfx) {
      case 'flick':
        this.psy.pressWave(p, fw, { size: 0.7, speed: 30, life: 0.22 });
        fx.star(p, th.accent, 1.2, 0.08, 4); audio.swing(0.8); audio.ping(); break;
      case 'pull': {
        const o = this.foe;
        if (o) { g.post.warpKey('pullw', o.center(_v2), 2, 2.4, 0.9, 0.25); for (let i = 0; i < 10; i++) { const a = rnd(0, 6.28); fx.glow.spawn(o.pos.x + Math.cos(a) * 1.8, o.pos.y + rnd(0.3, 1.8), o.pos.z + Math.sin(a) * 1.8, -fw.x * 8, 0, -fw.z * 8, 0.3, 0.05, i % 2 ? th.main : 0xffffff, 0, 1, { kind: P_STREAK, hdr: 2.2 }); } }
        this.psy.tear(this.pos.clone().addScaledVector(fw, 2), 1, 1.5); audio.wind(0.4); break;
      }
      case 'push': {
        const c = this.pos.clone().setY(this.pos.y + 1.2).addScaledVector(fw, 1.2);
        this.psy.pressWave(c, fw, { size: 2.0, speed: 24, life: 0.34 });
        fx.pressureLines(c.clone().addScaledVector(fw, 1.5), fw, 8, th.accent, 1.0);
        fx.ring(c, 2.2, th.main, 0.25, 0, true); g.speedLines(0.25); audio.swing(1.2); audio.thrust(0.2, 0.15); break;
      }
      case 'whip': {
        g.post.warpKey('whipw', this.pos.clone().setY(this.pos.y + 1.1), 0, 3.4, 1, 0.25);
        for (let i = -1; i <= 1; i++) this.psy.pressWave(this.pos.clone().setY(this.pos.y + 1), _v2.copy(fw).applyAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.9), { size: 1.1, speed: 22, life: 0.26 });
        fx.ring(this.pos, 4.6, th.accent, 0.3, 0.12); audio.swing(1.1); break;
      }
      case 'lift': {
        const o = this.foe, at = this.groundPoint(o ? o.pos.clone() : this.pos.clone().addScaledVector(fw, 2.5));
        for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28 + rnd(0, 1); this.psy.slabs.spawn(at.x + Math.cos(a) * 1.0, at.z + Math.sin(a) * 1.0, 0.5, rnd(0.8, 1.5), 0.5, a, 0.12, 0.9, rnd(-0.4, 0.4), 0, at.y); }
        fx.ring(at, 2.6, th.accent, 0.3); g.post.shockAt(at.clone().setY(at.y + 0.5), 0.6, 1, 0.4); audio.stomp(); break;
      }
      case 'spiral':
        this.psy.vortex(() => this.pos, 2.6, 0.55); fx.ring(this.pos, 4.4, th.main, 0.3, 0.1); audio.wind(0.5); break;
      case 'repel': {
        const c = this.pos.clone().setY(this.pos.y + 1);
        for (let i = 0; i < 6; i++) this.psy.pressWave(c, _v2.set(Math.sin((i / 6) * 6.28), 0, Math.cos((i / 6) * 6.28)), { size: 1.0, speed: 18, life: 0.3 });
        g.post.warpKey('repel', c, 2, 4.8, 1, 0.25); g.post.shockAt(c, 0.9, 1.3, 0.5);
        fx.ring(this.pos, 5.4, 0xffffff, 0.3, 0.1); fx.ring(this.pos, 4, th.accent, 0.4, 0.1);
        for (let i = 0; i < 14; i++) { const a = rnd(0, 6.28); fx.dust.spawn(this.pos.x, 0.2, this.pos.z, Math.cos(a) * 7, rnd(0.5, 2), Math.sin(a) * 7, 0.6, 0.1, 0xbfae9a, 2, 2); }
        audio.thrust(0.3, 0.3); audio.boom(); break;
      }
      case 'none': break;
      default: audio.swing(1);
    }
  }
  protected dashHitFx(e: Target) {
    const c = e.center();
    this.g.fx.ring(c, 2, this.theme.main, 0.2, 0, true); this.g.post.warpKey('dashw', c, 2, 2, 0.9, 0.2); audio.swing(1);
  }
  protected dashEndFx(from: THREE.Vector3, to: THREE.Vector3) {
    this.g.fx.dashLine(from, to, this.theme, 1.0); this.gather(1);
  }

  // ---------------- moves ----------------
  protected moveStarted(mv: MoveDef) {
    const g = this.g;
    if (this.seized && !GRIP_IDS.has(mv.id)) this.releaseSeize(false);
    if (mv.special === 'hurl') { audio.charge(); if (this.orbit.length < 3) this.gather(3 - this.orbit.length); }
    if (mv.special === 'grip' || mv.special === 'gravity' || mv.special === 'vortex') { audio.charge(); g.post.warpKey('cast', this.pos.clone().setY(this.pos.y + 1.2), 0, 2.2, 0.7, 0.3); }
    if (mv.special === 'cannon') audio.charge();
    this.castGlow = 0.5;
  }
  protected moveTick(mv: MoveDef, t: number, _prev: number, dt: number) {
    const g = this.g, th = this.theme, fw = this.facing();
    const o = this.foe;
    switch (mv.special) {
      case 'blink':
        if (t >= 0.08 && !this.fired.has('blink')) {
          this.fired.add('blink');
          if (o) {
            const from = this.pos.clone();
            const side = g.combatRandom() < 0.5 ? 1 : -1;
            const d = this.dirTo(o);
            const to = o.pos.clone().addScaledVector(d, -2.5).addScaledVector(_v.set(-d.z, 0, d.x), side * 1.6).setY(this.pos.y);
            g.fx.ghost(this.root, th.main, 0.4, 0.6);
            g.fx.ring(from, 2.4, th.accent, 0.3, 0.1); g.post.warpKey('blink0', from.clone().setY(from.y + 1.1), 2, 2.4, 1, 0.3);
            this.pos.copy(to);
            this.collideTerrain();
            to.copy(this.pos);
            g.post.warpKey('blink1', to.clone().setY(to.y + 1.1), 0, 2.4, 1, 0.3);
            g.fx.ring(to, 2.4, th.main, 0.3, 0.1); g.fx.dashLine(from, to, th, 1.1);
            const dd = this.dirTo(o); this.yaw = Math.atan2(dd.x, dd.z);
            audio.dash(); audio.wind(0.3);
          }
        }
        break;
      case 'orbitshot':
        if (t >= 0.14 && !this.fired.has('os')) {
          this.fired.add('os');
          let r = this.takeStones(1)[0];
          if (!r) { const g2 = this.psy.tear(this.pos, 1, 1.4)[0]; if (g2) { g2.t = 0.5; g2.mode = 'fly'; r = g2; } }
          if (r) {
            const side = mv.strafe && mv.strafe[2] < 0 ? -1 : 1;
            r.mode = 'fly'; r.tag = 1; r.t = 0; r.speed = 25; r.turn = 3.4; r.dmg = 6;
            const right = _v.set(fw.z, 0, -fw.x).multiplyScalar(side);
            r.vel.copy(fw).multiplyScalar(5).addScaledVector(right, 13).setY(2);
            const tg = o;
            r.homing = () => (tg && tg.alive ? tg.center(_h) : null);
            if (!tg) r.vel.copy(fw).multiplyScalar(22);
            g.fx.ring(r.pos, 1.2, th.accent, 0.2, 0, true); audio.swing(1);
          }
        }
        break;
      case 'hurl':
        if (t >= 0.2 && !this.fired.has('hurl')) { this.fired.add('hurl'); this.doHurl(); }
        break;
      case 'grip':
        if (t >= 0.3 && !this.fired.has('grip')) { this.fired.add('grip'); this.castGrip(); }
        break;
      case 'slam': this.tickSlam(t); break;
      case 'squeeze': this.tickSqueeze(t); break;
      case 'rift':
        if (t >= 0.22 && !this.fired.has('rift')) { this.fired.add('rift'); this.castRift(); }
        break;
      case 'bubble':
        if (t >= 0.15 && !this.fired.has('bub')) {
          this.fired.add('bub');
          this.bubbleT = 3; this.bubbleHits = 3; this.bubble.hit(fw);
          g.fx.ring(this.pos, 3.4, th.accent, 0.35, 0.1); g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.6, 1, 0.4); g.post.warpKey('bubw', this.pos.clone().setY(this.pos.y + 1), 0, 2.6, 1, 0.3);
          audio.shieldWhirr(0.5); audio.ping();
          // anything already flying at me turns around
          for (const p of g.projs) if (g.hostileProjectile(p, this) && Math.abs(p.pos.y - this.pos.y - 1) < 2.5 && Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) < 4.5) this.reflect(p);
        }
        break;
      case 'vortex':
        if (t >= 0.28 && !this.fired.has('vx')) { this.fired.add('vx'); this.castVortex(); }
        break;
      case 'rain':
        if (t >= 0.25 && !this.fired.has('rain')) { this.fired.add('rain'); this.castRain(); }
        break;
      case 'gravity':
        if (t >= 0.3 && !this.fired.has('gt')) {
          this.fired.add('gt');
          const at = o ? o.pos.clone() : this.pos.clone().addScaledVector(fw, 6);
          const R = this.gravR;
          const h = this.psy.crushTelegraph(at, R, 0.95, () => (o && o.alive ? o.pos : null));
          this.gravC = h.pos; this.gravT = 0.95;
          g.damageNumber(at.clone().setY(at.y + 2.5), 0, 'info', 'TRỌNG LỰC!'); audio.charge();
        }
        if (t >= 1.25 && !this.fired.has('gi')) { this.fired.add('gi'); this.gravityImpact(); }
        break;
      case 'cannon':
        if (t >= 0.45 && !this.fired.has('cn')) {
          this.fired.add('cn');
          const from = this.pos.clone().setY(this.pos.y + 1.1).addScaledVector(fw, 1.0);
          const dir = fw.clone();
          if (o && this.distTo(o) < 18) dir.copy(this.dirTo(o));
          this.psy.pressWave(from, dir, { size: 2.6, speed: 24, life: 0.7, key: 'cannonw' });
          this.waves.push({ pos: this.pos.clone().addScaledVector(dir, 1), dir, dist: 0, hit: new Set(), slabT: 0 });
          g.shake(0.6); g.speedLines(0.4); audio.thrust(0.4, 0.4); audio.boom();
          this.vel.addScaledVector(dir, -4);
        }
        break;
      case 'dive':
        if (this.fired.has('land') && !this.fired.has('land2')) {
          this.fired.add('land2');
          this.psy.crushImpact(this.pos, 3, 0.8); g.world.deform(this.pos.x, this.pos.z, 3.2, 0.3, 2.2, 'dent'); this.gather(2);
        }
        break;
      default:
    }
    void dt;
  }
  private reflect(p: Game['projs'][number]) {
    p.shooter = this; p.owner = this.g.duel && this !== this.g.player ? 'enemy' : 'player'; p.dir.negate(); p.hit.clear(); p.dist = 0; p.speed *= 1.2;
    this.g.fx.star(p.pos, this.theme.accent, 2.4, 0.12, 4); this.g.damageNumber(p.pos.clone().setY(p.pos.y + 0.8), 0, 'info', 'PHẢN XẠ!'); audio.ping();
  }

  // ---------------- stone volley ----------------
  private doHurl() {
    const g = this.g, o = this.foe;
    const rocks = this.orbit.splice(0);
    const n = rocks.length;
    this.castGlow = 0.6;
    rocks.forEach((r, i) => {
      this.later(i * 0.055, () => {
        if (!r.alive) return;
        r.mode = 'fly'; r.tag = 1; r.t = 0; r.speed = 27; r.turn = 7; r.dmg = i === n - 1 ? 9 : 5;
        const fw = this.facing(_v);
        if (o && o.alive) { r.vel.copy(o.center(_h)).sub(r.pos).normalize().multiplyScalar(8).add(_v2.set(this.g.combatRange(-4, 4), this.g.combatRange(1, 5), this.g.combatRange(-4, 4))); r.homing = () => (o.alive ? o.center(_h) : null); }
        else { r.vel.copy(fw).multiplyScalar(24); r.homing = null; }
        g.fx.ring(r.pos, 1.3, this.theme.accent, 0.2, 0, true); audio.swing(1.3);
      });
    });
    g.shake(0.2); g.post.warpKey('hurlw', this.pos.clone().setY(this.pos.y + 1.2), 2, 2.6, 0.8, 0.3);
  }
  /** per-frame collision for flying / falling stones */
  private rockHit = (r: Rock): boolean => {
    const g = this.g;
    if (r.tag === 1) {
      for (const e of this.foesNear(r.pos)) {
        if (!e.alive) continue;
        const dd = Math.hypot(e.pos.x - r.pos.x, e.pos.z - r.pos.z);
        if (dd < e.radius + 0.75 && r.pos.y > e.pos.y - 0.3 && r.pos.y < e.pos.y + e.height + 0.4) {
          const dir = _v.copy(r.vel).setY(0).normalize().clone();
          const big = r.dmg >= 8;
          this.strike(e, r.dmg, big ? 7 : 1.5, big ? 4 : 0, big ? 'knock' : 'light', dir, big ? 'heavy' : 'light', big ? 0.08 : 0.03, big ? 0.4 : 0.12, true);
          this.psy.rocks.kill(r, true);
          return true;
        }
      }
    } else if (r.tag === 2 && r.pos.y <= this.floorAt(r.pos) + 0.7) {
      const c = this.groundPoint(r.pos.clone());
      g.fx.ring(c, 1.7, this.theme.accent, 0.25); g.fx.crack(c, 1.4, this.theme.main); g.post.shockAt(c.clone().setY(c.y + 0.4), 0.4, 0.9, 0.35);
      g.world.deform(c.x, c.z, 1.8, 0.18, 1.2, 'dent'); audio.stomp(); g.shake(0.12);
      for (const e of this.foes) {
        if (!e.alive) continue;
        if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 1.7 + e.radius && Math.abs(e.pos.y - c.y) < 1.2) this.strike(e, 8, 5, 3, 'heavy', this.dirTo(e).clone(), 'heavy', 0.06, 0.3);
      }
      this.psy.rocks.kill(r, true);
      return true;
    }
    return false;
  };

  // ---------------- Tâm Khóa: seize → slam / squeeze ----------------
  private castGrip() {
    const g = this.g, o = this.foe, th = this.theme;
    if (!o || this.distTo(o) > 11.5 || Math.abs(o.pos.y - this.pos.y) > 4) { g.damageNumber(this.pos.clone().setY(this.pos.y + 2.3), 0, 'info', 'HỤT'); g.post.warpKey('gripmiss', this.pos.clone().addScaledVector(this.facing(), 4).setY(this.pos.y + 1), 0, 2.4, 0.8, 0.3); this.whiffGrip(); return; }
    if (!grabbable(o)) {
      g.damageNumber(o.pos.clone().setY(o.pos.y + 2.3), 0, 'info', 'THOÁT ĐƯỢC!');
      g.fx.ring(o.pos, 2.4, th.accent, 0.3, 0.1); audio.perfect(); this.whiffGrip(); return;
    }
    this.seized = o; this.seizeT = 0; this.seizeY = o.pos.y;
    o.frozen = true; o.st = 0; o.vel.set(0, 0, 0);
    if (o instanceof Player) { o.move = null; o.dashes = []; o.state = 'hurt'; o.chargeAtk = 0; o.chargeSkl = 0; o.chainStep = 0; }
    // pull the foe's stones into orbit around them
    this.holdRocks = this.orbit.splice(0);
    for (const r of this.holdRocks) r.mode = 'hold';
    if (this.holdRocks.length < 3) for (const r of this.psy.tear(o.pos, 3 - this.holdRocks.length, 2.2)) { r.mode = 'hold'; this.holdRocks.push(r); }
    g.hitstop(0.1); g.flash(0.35); g.shake(0.5); g.slowmo(0.5, 0.35);
    g.fx.ring(o.pos, 3, th.accent, 0.4, 0.1); g.fx.ring(o.pos, 2, th.main, 0.3, 0.1);
    g.post.shockAt(o.center(_v2), 0.9, 1.1, 0.5); g.post.punch(0.5, 0.3, o.center(_v2), g.camera);
    g.damageNumber(o.pos.clone().setY(o.pos.y + 2.4), 0, 'info', 'BỊ KHÓA!');
    audio.charge(); audio.shieldCatch();
  }
  /** a missed lock recovers quickly instead of holding the pose */
  private whiffGrip() { if (this.move) this.mt = Math.max(this.mt, this.move.dur - 0.5); }
  releaseSeize(toss: boolean, silent = false) {
    const o = this.seized;
    if (!o) return;
    this.seized = null;
    o.frozen = false; o.rig.body.rotation.set(0, 0, 0); o.rig.body.scale.set(1, 1, 1);
    if (o.alive) { if (o instanceof Player && o.state === 'hurt') o.state = 'move'; o.grounded = false; o.vel.set(0, toss ? -2 : -4, 0); }
    if (!silent) { for (const r of this.holdRocks) if (r.alive) { r.mode = 'rise'; r.from.copy(r.pos); r.t = 0; this.orbit.push(r); } } else for (const r of this.holdRocks) this.psy.rocks.kill(r, false);
    if (this.orbit.length > MAX_STONES) { for (const r of this.orbit.splice(MAX_STONES)) this.psy.rocks.kill(r, true); }
    this.holdRocks = [];
  }
  private holdFoe(dt: number, y: number, pull = true) {
    const o = this.seized; if (!o) return;
    const fw = this.facing(_v);
    const tx = this.pos.x + fw.x * 4.4, tz = this.pos.z + fw.z * 4.4;
    if (pull) { o.pos.x += (tx - o.pos.x) * Math.min(1, 2.4 * dt); o.pos.z += (tz - o.pos.z) * Math.min(1, 2.4 * dt); }
    this.g.world.collide(o.pos, 0.4);
    o.pos.y += (this.floorAt(o.pos) + y + Math.sin(this.g.time * 3) * 0.12 - o.pos.y) * Math.min(1, 7 * dt);
    o.grounded = false;
    o.rig.setTarget(POSE_SEIZED);
    o.rig.body.rotation.z = Math.sin(this.g.time * 1.7) * 0.25; o.rig.body.rotation.y += dt * 1.4;
    const d = this.dirTo(o); o.root.rotation.y = Math.atan2(-d.x, -d.z);
  }
  private tickSlam(t: number) {
    const g = this.g, o = this.seized, th = this.theme;
    if (!o) return;
    const dt = g.realDt * g.timeScale;
    if (t < 0.18) { this.holdFoe(dt, 3.8, false); return; }
    if (!this.fired.has('sg')) {
      this.fired.add('sg');
      this.slamFrom.copy(o.pos);
      const fw = this.facing(_v);
      this.groundPoint(this.slamTo.copy(this.pos).addScaledVector(fw, 4.4));
      g.world.collide(this.slamTo, 0.4);
      audio.swing(1.6); g.speedLines(0.5);
    }
    const k = Math.min(1, (t - 0.18) / 0.2);
    o.pos.lerpVectors(this.slamFrom, this.slamTo, k * k); o.pos.y = THREE.MathUtils.lerp(this.slamFrom.y, this.slamTo.y, k*k);
    o.rig.body.rotation.x = -k * Math.PI * 1.5;
    o.rig.setTarget(POSE_SEIZED);
    if (g.timeScale > 0.5) g.fx.glow.spawn(o.pos.x, o.pos.y + 1, o.pos.z, 0, 0, 0, 0.3, 0.07, th.main, 0, 1, { kind: P_STREAK, hdr: 2.2 });
    if (k >= 1 && !this.fired.has('sh')) {
      this.fired.add('sh');
      const L = this.slamTo.clone();
      const wall = g.tower ? g.tower.inside(L.x, L.y + 0.8, L.z) : Math.hypot(L.x, L.z) > g.world.limit - 2.4;
      const dir = this.facing().clone();
      this.seized = null;
      o.frozen = false; o.rig.body.rotation.set(0, 0, 0); o.rig.body.scale.set(1, 1, 1); o.pos.y = this.slamTo.y; o.grounded = true; o.vel.set(0, 0, 0);
      this.strike(o, 30 + (wall ? 10 : 0), 9, 8, 'slam', dir, 'huge', 0.16, 1.0);
      if (wall) g.damageNumber(o.pos.clone().setY(o.pos.y + 2.9), 0, 'info', 'NGHIỀN VÀO TƯỜNG!');
      this.psy.crushImpact(L, 3.0, 1.2); g.world.deform(L.x, L.z, 3.4, 0.4, 3, 'dent'); g.world.tint(L.x, L.z, 3.2, 0x2a1a38, 0.8, 0.06);
      g.post.impactFrame(0.08, th.impact); g.slowmo(0.3, 0.5); g.flash(0.5);
      for (const r of this.holdRocks) { if (!r.alive) continue; r.mode = 'fall'; r.tag = 3; r.vel.set(this.g.combatRange(-3, 3), this.g.combatRange(2, 6), this.g.combatRange(-3, 3)); }
      this.holdRocks = [];
      this.gather(2);
    }
  }
  private tickSqueeze(t: number) {
    const g = this.g, o = this.seized, th = this.theme;
    if (!o) return;
    const dt = g.realDt * g.timeScale;
    const k = Math.min(1, t / 0.9);
    this.holdFoe(dt, 2.6, false);
    o.rig.body.scale.set(1 - k * 0.28, 1 - k * 0.12, 1 - k * 0.28);
    this.gripGyro.spin = 1 + k * 4;
    g.post.warpKey('squeeze', o.center(_v2), 2, 2.4, 0.4 + k * 0.6, 0.15);
    for (let i = 1; i <= 4; i++) if (t >= i * 0.2 && !this.fired.has('q' + i)) {
      this.fired.add('q' + i);
      this.strike(o, 5, 0, 0, 'light', this.dirTo(o).clone(), 'light', 0.04, 0.3);
      g.fx.star(o.center(_v2), th.accent, 1.6 + i * 0.3, 0.1, 4); g.shake(0.2 + i * 0.05); audio.shieldHit(0.8 + i * 0.15);
    }
    if (t >= 0.9 && !this.fired.has('imp')) {
      this.fired.add('imp');
      const c = o.center(new THREE.Vector3());
      const dir = this.facing().clone();
      this.seized = null;
      o.frozen = false; o.rig.body.rotation.set(0, 0, 0); o.rig.body.scale.set(1, 1, 1);
      this.strike(o, 16, 5, 10, 'launch', dir, 'huge', 0.14, 0.9);
      g.fx.sphereBurst(c, 4.5, th.accent, 0.4, 1.8); g.fx.ring(c, 6, 0xffffff, 0.35, 0, true);
      g.post.shockAt(c, 1.2, 1.5, 0.6); g.post.impactFrame(0.07, th.impact); g.flash(0.6); g.shake(0.9); g.slowmo(0.3, 0.5);
      g.fx.pressureLines(c, dir, 14, th.accent, 2.0);
      for (const r of this.holdRocks) if (r.alive) { r.mode = 'fly'; r.tag = 0; r.t = 0; r.vel.copy(r.pos).sub(c).normalize().multiplyScalar(16); r.homing = null; }
      this.holdRocks = [];
      audio.boom(); audio.explode(1.5);
    }
  }

  // ---------------- Địa Liệt ----------------
  private castRift() {
    const g = this.g, o = this.foe, fw = this.facing();
    const dist = o ? THREE.MathUtils.clamp(this.distTo(o) + 3, 6, 14) : 11;
    const dir = o ? this.dirTo(o).clone() : fw.clone();
    const from = this.groundPoint(this.pos.clone().addScaledVector(dir, 1.8)), to = this.groundPoint(this.pos.clone().addScaledVector(dir, dist));
    this.psy.riftLine(from, to, { sweepT: 0.32, life: 3 });
    g.world.deform(this.pos.x + dir.x * dist * 0.5, this.pos.z + dir.z * dist * 0.5, dist * 0.6, 0.3, 0.9, 'ring');
    g.fx.crack(from.clone().lerp(to, 0.3), 3, this.theme.main); g.fx.crack(from.clone().lerp(to, 0.7), 3, this.theme.accent);
    const mid = from.clone().lerp(to, 0.5);
    g.post.warpKey('riftw', mid.setY(mid.y + 0.8), 2, 4, 0.8, 0.5);
    g.shake(0.6); audio.boom(); audio.stomp();
    // the fault sweeps outward: strikes whoever it passes under, then stands as a wall
    const L = from.distanceTo(to), n = Math.max(2, Math.floor(L / 1.6));
    const struck = new Set<Target>();
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n, p = from.clone().lerp(to, s);
      this.later(s * 0.32, () => {
        for (const e of this.foesNear(p, 1.5)) {
          if (struck.has(e) || !e.alive || Math.abs(e.pos.y - p.y) >= 1.5 || Math.hypot(e.pos.x - p.x, e.pos.z - p.z) >= 1.6 + e.radius) continue;
          struck.add(e);
          this.strike(e, 15, 6, 11, 'launch', dir, 'heavy', 0.1, 0.6);
          g.fx.pillar(p, this.theme.main, 0.5, 1, 6);
        }
        const c: Collider = { x: p.x, y: p.y, z: p.z, r: 0.75, height: 2 };
        g.world.colliders.push(c); this.riftCols.push({ c, t: 2.6 });
      });
    }
  }

  // ---------------- Xoáy Không Gian ----------------
  private castVortex() {
    const g = this.g, o = this.foe;
    const c = o ? o.pos.clone() : this.pos.clone().addScaledVector(this.facing(), 6);
    this.groundPoint(c);
    this.psy.vortex(() => c, 3.3, 1.7);
    this.wells.push({ c, t: 0, life: 1.7, tick: 0.25, R: 3.4 });
    g.damageNumber(c.clone().setY(c.y + 2.4), 0, 'info', 'XOÁY KHÔNG GIAN!');
    g.post.shockAt(c.clone().setY(c.y + 1), 0.6, 1, 0.4); audio.charge();
    for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28; const p = new THREE.Vector3(c.x + Math.cos(a) * 2.6, c.y + 0.2, c.z + Math.sin(a) * 2.6); const r = this.psy.rocks.add(p); if (r) { r.mode = 'hold'; r.tag = 3; this.ultRocks.push(r); r.slot = i; r.t = 0; } }
  }
  private tickWells(dt: number) {
    const g = this.g;
    for (let i = this.wells.length - 1; i >= 0; i--) {
      const w = this.wells[i];
      w.t += dt;
      const o = this.foe;
      if (o && o.state !== 'ult' && !o.frozen) {
        const dx = w.c.x - o.pos.x, dz = w.c.z - o.pos.z, d = Math.hypot(dx, dz);
        if (d < w.R && d > 0.3 && Math.abs(o.pos.y - w.c.y) < 1.5) {
          const k = (1 - d / w.R);
          o.pos.x += (dx / d) * dt * (3 + 6 * k); o.pos.z += (dz / d) * dt * (3 + 6 * k);
          g.world.collide(o.pos, 0.4);
          w.tick -= dt;
          if (w.tick <= 0) { w.tick = 0.25; burn(g, this, o, 3, _v.set(-dx, 0, -dz).normalize(), '3'); g.fx.sparks(o.center(_v2), 4, this.theme.accent, 5, 0.05); }
        }
      }
      if (w.t >= w.life) {
        this.wells.splice(i, 1);
        g.fx.sphereBurst(w.c.clone().setY(w.c.y + 1), 3.4, this.theme.accent, 0.3, 1.5); g.fx.ring(w.c, 5, 0xffffff, 0.35, 0.1);
        g.post.shockAt(w.c.clone().setY(w.c.y + 1), 0.9, 1.2, 0.5); audio.boom();
        if (o && Math.hypot(o.pos.x - w.c.x, o.pos.z - w.c.z) < w.R + o.radius && Math.abs(o.pos.y - w.c.y) < 2) this.strike(o, 13, 8, 9, 'launch', this.dirTo(o).clone(), 'heavy', 0.1, 0.6);
        for (const r of this.ultRocks) if (r.alive && r.tag === 3 && r.mode === 'hold') { r.mode = 'fly'; r.t = 0; r.vel.copy(r.pos).sub(w.c).setY(0.3).normalize().multiplyScalar(15); r.homing = null; }
      }
    }
    // swirling stones belonging to a vortex
    for (const r of this.ultRocks) {
      if (!r.alive || r.mode !== 'hold') continue;
      const w = this.wells[0]; if (!w) continue;
      const a = Math.atan2(r.pos.z - w.c.z, r.pos.x - w.c.x) + dt * 4.5, rad = 2.4 * (1 - 0.2 * Math.min(1, w.t));
      r.pos.set(w.c.x + Math.cos(a) * rad, w.c.y + 0.6 + Math.abs(Math.sin(w.t * 3 + r.slot)) * 1.2, w.c.z + Math.sin(a) * rad);
    }
  }

  // ---------------- Thiên Vũ Thạch ----------------
  private castRain() {
    const g = this.g, o = this.foe;
    const c = o ? o.pos.clone() : this.pos.clone().addScaledVector(this.facing(), 7);
    g.damageNumber(c.clone().setY(c.y + 2.6), 0, 'info', 'MƯA ĐÁ!'); audio.charge();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = this.g.combatRange(0, 6.28), rr = i < 2 ? 0.4 : this.g.combatRange(0.8, 3.6);
      const p = new THREE.Vector3(c.x + Math.cos(a) * rr, c.y, c.z + Math.sin(a) * rr);
      g.world.collide(p, 0.1);
      this.later(0.06 * i, () => { g.fx.ring(p, 1.7, this.theme.accent, 0.55, 0.07); g.fx.ring(p, 1.0, this.theme.main, 0.4, 0.08); });
      this.later(0.5 + 0.09 * i, () => {
        const r = this.psy.rocks.add(new THREE.Vector3(p.x, p.y + 15, p.z), this.g.combatRange(0.55, 0.85));
        if (r) { r.mode = 'fall'; r.tag = 2; r.vel.set(0, -22, 0); }
      });
    }
  }

  // ---------------- Trọng Lực Nghiền ----------------
  private gravityImpact() {
    const g = this.g, c = this.gravC ? this.gravC.clone() : null, th = this.theme;
    this.gravC = null; this.gravT = 0;
    if (!c) return;
    const R = this.gravR;
    this.groundPoint(c); this.psy.crushImpact(c, R, 1.5);
    g.world.deform(c.x, c.z, R + 1.4, 0.55, 3.2, 'dent'); g.world.tint(c.x, c.z, R + 1, 0x241036, 0.9, 0.05);
    g.world.deform(c.x, c.z, R + 6, 0.35, 0.8, 'ring');
    g.post.impactFrame(0.1, th.impact); g.flash(0.7); g.shake(1.1); g.slowmo(0.25, 0.7);
    for (const e of this.foes) {
      if (!e.alive) continue;
      if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < R + e.radius && Math.abs(e.pos.y - c.y) < 2.4) this.strike(e, 34, 6, 13, 'launch', this.dirTo(e).clone(), 'huge', 0.18, 1.0);
    }
    this.gather(3);
  }

  // ---------------- cannon waves ----------------
  private tickWaves(dt: number) {
    const g = this.g;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      const step = 24 * dt;
      w.pos.addScaledVector(w.dir, step); w.dist += step; w.slabT -= dt;
      if (w.slabT <= 0 && dt > 0) { w.slabT = 0.07; const sx = -w.dir.z, sz = w.dir.x; for (const s of [-1, 1]) this.psy.slabs.spawn(w.pos.x + sx * s * 1.7, w.pos.z + sz * s * 1.7, 0.5, rnd(0.5, 1.2), 0.5, Math.atan2(w.dir.x, w.dir.z), 0.08, 0.5, rnd(-0.3, 0.3), 0, this.floorAt(w.pos)); }
      for (const e of this.foesNear(w.pos, 2.5)) {
        if (!e.alive || w.hit.has(e)) continue;
        if (Math.hypot(e.pos.x - w.pos.x, e.pos.z - w.pos.z) < 1.8 + e.radius && Math.abs(e.pos.y - w.pos.y) < 2.5) {
          w.hit.add(e);
          this.strike(e, 20, 12, 5, 'knock', w.dir.clone(), 'huge', 0.12, 0.8, true);
          g.post.shockAt(e.center(_v2), 0.9, 1.1, 0.5);
        }
      }
      if (w.dist > 15 || (!g.tower && Math.hypot(w.pos.x, w.pos.z) > g.world.limit + 1)) this.waves.splice(i, 1);
    }
  }

  // ---------------- AI / dodge: what she is about to hit ----------------
  threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    for (const w of this.waves) {
      const rx = px.x - w.pos.x, rz = px.z - w.pos.z, along = rx * w.dir.x + rz * w.dir.z;
      if (along < 0) continue;
      const perp = Math.hypot(rx - w.dir.x * along, rz - w.dir.z * along);
      if (perp < 2.2) best = Math.min(best, along / 24);
    }
    for (const r of this.psy.rocks.list) {
      if (r.tag !== 1 || r.mode !== 'fly') continue;
      const sp = r.vel.length(); if (sp < 1) continue;
      const rx = px.x - r.pos.x, rz = px.z - r.pos.z, vx = r.vel.x / sp, vz = r.vel.z / sp, along = rx * vx + rz * vz;
      if (along < 0) continue;
      if (Math.hypot(rx - vx * along, rz - vz * along) < 1.3) best = Math.min(best, along / sp);
    }
    if (this.gravC && this.gravT > 0 && Math.hypot(px.x - this.gravC.x, px.z - this.gravC.z) < this.gravR + 0.8) best = Math.min(best, Math.max(0.05, this.gravT - 0.05));
    for (const r of this.psy.rocks.list) if (r.tag === 2 && r.mode === 'fall' && Math.hypot(px.x - r.pos.x, px.z - r.pos.z) < 2.2) best = Math.min(best, Math.max(0.05, r.pos.y / 26));
    return best;
  }

  // ---------------- per-frame ----------------
  update(dt: number) {
    if (!this.grounded && this.vel.y < -3.2 && this.state === 'move' && !this.frozen) this.vel.y = -3.2;   // she drifts down, never falls
    super.update(dt);
    this.tickWorld(dt);
  }
  private tickWorld(dt: number) {
    const g = this.g, th = this.theme;
    this.absorbCd -= dt; this.castGlow = Math.max(0, this.castGlow - dt);
    this.gravT = Math.max(0, this.gravT - dt);
    // seize housekeeping
    if (this.seized) {
      const o = this.seized;
      const gripping = this.state === 'attack' && !!this.move && GRIP_IDS.has(this.move.id);
      if (!o.alive || !gripping || this.state === 'dead') this.releaseSeize(true);
      else {
        this.seizeT += dt;
        if (this.move?.id === 'hv_grip') this.holdFoe(dt, 2.4);
      }
    }
    // scheduled events
    for (let i = this.pending.length - 1; i >= 0; i--) { const p = this.pending[i]; p.t -= dt; if (p.t <= 0) { this.pending.splice(i, 1); p.fn(); } }
    // rift walls expire
    for (let i = this.riftCols.length - 1; i >= 0; i--) { const rc = this.riftCols[i]; rc.t -= dt; if (rc.t <= 0) { const k = g.world.colliders.indexOf(rc.c); if (k >= 0) g.world.colliders.splice(k, 1); this.riftCols.splice(i, 1); } }
    this.orbit = this.orbit.filter((r) => r.alive); this.holdRocks = this.holdRocks.filter((r) => r.alive); this.ultRocks = this.ultRocks.filter((r) => r.alive);
    this.updateOrbit(dt); this.updateHold(dt);
    this.tickWaves(dt); this.tickWells(dt);
    this.psy.update(dt, this.rockHit);
    // bubble
    if (this.bubbleT > 0 && this.state !== 'dead') {
      this.bubbleT -= dt;
      if (this.bubbleT <= 0) this.popBubble(false);
      else for (const p of g.projs) if (g.hostileProjectile(p, this) && Math.abs(p.pos.y - this.pos.y - 1) < 2.5 && Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) < 2.3 && p.dist > 0.1) this.reflect(p);
    }
    this.bubble.update(dt, this.pos, this.bubbleT > 0 ? 1 : 0, g.camera, 1 + Math.sin(g.time * 6) * 0.015);
    // gyroscopes
    const gyroWant = this.state === 'ult' ? 1 : this.state === 'attack' || this.chargeAtk > 0.2 || this.chargeSkl > 0.2 ? 0.55 : this.orbit.length >= 4 ? 0.25 : 0;
    this.gyro.update(dt, _v.set(this.pos.x, this.pos.y + 1.1, this.pos.z), gyroWant, this.state === 'ult' ? 1.9 : 1);
    const o = this.seized;
    this.gripGyro.update(dt, o ? o.center(_v2) : _v2.set(0, -9, 0), o ? 1 : 0, o ? 1 - Math.min(0.5, this.seizeT * 0.18) : 1);
    this.thread.set(o ? this.hand(_v, 'R') : null, o ? o.center(_v2) : null, g.time, 0.14);
    if (o && dt > 0) g.post.warpKey('grip', o.center(_v2), 0, 2.4, 0.55, 0.12);
    // hover under her
    if (dt > 0 && this.grounded && this.state !== 'dead') {
      this.hoverT -= dt;
      if (this.hoverT <= 0) { this.hoverT = Math.hypot(this.vel.x, this.vel.z) > 3 ? 0.18 : 0.8; this.psy.hoverRipple(this.pos, Math.hypot(this.vel.x, this.vel.z) > 3 ? 0.9 : 0.4); }
    }
    // crystals, hair locks, eyes, ribbons glow
    const hm = this.hm, t = g.time;
    this.crystalAng += dt * (this.state === 'attack' || this.state === 'ult' ? 3.2 : 1.1);
    hm.crystals.forEach((c, i) => {
      const a = this.crystalAng + (i / 3) * Math.PI * 2;
      c.position.set(Math.cos(a) * 0.8, 1.35 + Math.sin(t * 1.6 + i * 2) * 0.12 + this.pos.y * 0.0, Math.sin(a) * 0.8);
      c.rotation.y += dt * 2; c.visible = this.root.visible;
    });
    hm.locks.forEach((l, i) => { l.rotation.z = (i ? -1 : 1) * (0.5 + Math.sin(t * 1.9 + i * 2) * 0.22 + Math.min(0.5, Math.hypot(this.vel.x, this.vel.z) * 0.03)); l.rotation.x = Math.sin(t * 1.4 + i) * 0.2; });
    hm.cloak.rotation.x = 0.1 + Math.min(0.5, Math.hypot(this.vel.x, this.vel.z) * 0.05) + Math.sin(t * 1.5) * 0.04;
    const glow = 0.45 + this.castGlow * 1.4 + (this.state === 'ult' ? 1 : 0) + Math.sin(t * 2.2) * 0.1;
    for (const m of hm.glow) { const mt = m.material as THREE.MeshToonMaterial; if (mt.isMeshToonMaterial) mt.emissive.setRGB(th.main >> 16 & 255, th.main >> 8 & 255, th.main & 255).multiplyScalar(glow / 255 * 0.55); }
    if (dt > 0 && this.castGlow > 0 && Math.random() < 0.5) g.fx.glow.spawn(this.pos.x + rnd(-0.4, 0.4), this.pos.y + rnd(0.5, 1.8), this.pos.z + rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(0.4, 1.4), rnd(-0.4, 0.4), 0.7, 0.04, Math.random() < 0.5 ? th.main : th.accent, 0, 1, { hdr: 2.2 });
  }

  endMove() { super.endMove(); if (this.seized) this.releaseSeize(true); }

  // ---------------- Ōgi: Tâm Giới Triển Khai — Thiên Địa Nghịch Chuyển ----------------
  private releaseUltTarget() {
    const o = this.ultOpp;
    if (!o) return;
    this.ultOpp = null;
    o.frozen = false;
    o.rig.body.rotation.set(0, 0, 0); o.rig.body.scale.set(1, 1, 1);
  }
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    if (this.seized) this.releaseSeize(false);
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear(); this.ultTicks = 0;
    this.applyStyle(3);
    const o = this.cinematicTarget();
    this.ultOpp = takeUltTarget(o);
    this.groundPoint(this.slamTo.copy(this.pos));
    if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); }
    g.callout(...ULTIMATES.huyenvan, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Thiên Địa Nghịch Chuyển');
    g.cineShot('hvUlt', this);
    g.say2(this, 'Mặt đất, bầu trời, trọng lực — từ giờ đều nghe lệnh ta.');
    audio.gong(); audio.charge(); g.flash(0.4);
    this.ultFrom.copy(this.pos);
    g.post.shockAt(this.pos.clone().setY(this.ultBaseY + 1), 0.9, 1.5, 0.7);
    this.orbit.forEach((r) => { r.mode = 'orbit'; });
  }
  updateUlt(dt: number): Pose {
    const g = this.g, th = this.theme, o = this.ultOpp;
    this.ultT += dt;
    const t = this.ultT;
    const T1 = 1.5, T2 = T1 + 1.6, T3 = T2 + 0.4, T4 = T3 + 1.0;
    const center = _v.set(this.pos.x, this.pos.y + 1.1, this.pos.z);
    let pose: Pose = fl(merge(torso(0, 0.05), HL_SPLAY, HA_RAISE), 0.3);
    if (t < T1) {
      const k = Math.min(1, t / 1.0);
      this.pos.y = this.ultBaseY + 3.4 * ez(k); this.grounded = false;
      pose = fl(merge(torso(0, -0.15), HL_SPLAY, HA_SPREAD), 0.3);
      g.post.warpKey('ultswirl', this.pos.clone().setY(this.ultBaseY + 2), 0, 7, 0.4 + k * 0.9, 0.15);
      // the arena rips itself loose
      const want = Math.floor(t / 0.09);
      while (this.ultTicks < Math.min(want, 14)) {
        const a = this.g.combatRange(0, 6.28), rr = this.g.combatRange(4, 9);
        const r = this.psy.rocks.add(new THREE.Vector3(this.pos.x + Math.cos(a) * rr, this.ultBaseY + 0.2, this.pos.z + Math.sin(a) * rr), this.g.combatRange(0.5, 1.0));
        if (r) { r.mode = 'hold'; r.tag = 3; r.slot = this.ultTicks; r.from.set(Math.cos(a) * rr, 0, Math.sin(a) * rr); this.ultRocks.push(r); this.psy.rocks.shatter(r.pos, 0.3); }
        this.ultTicks++;
      }
      if (!this.fired.has('ring')) {
        this.fired.add('ring');
        for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.28; this.psy.slabs.spawn(this.pos.x + Math.cos(a) * 10, this.pos.z + Math.sin(a) * 10, 1.1, rnd(1.5, 3.5), 0.8, -a, 0.5, 3.2, rnd(-0.25, 0.25), i * 0.02, this.ultBaseY); }
        g.world.deform(this.pos.x, this.pos.z, 13, 0.5, 1.2, 'ring'); g.shake(0.6); audio.boom(); audio.stomp();
      }
      if (t > 0.9 && !this.fired.has('c2')) { this.fired.add('c2'); g.flash(0.4); g.post.punch(0.7, 0.4, this.pos.clone().setY(this.ultBaseY + 2.5), g.camera); audio.thunder(); }
      if (dt > 0) g.fx.chargeIn(center, Math.random() < 0.5 ? th.main : th.accent, 4, 5);
    } else if (t < T2) {
      if (!this.fired.has('u1')) { this.fired.add('u1'); g.flash(0.8); g.post.impactFrame(0.07, th.impact); if (o) { this.target = o; } audio.thunder(); this.ultFrom.copy(o ? o.pos : this.pos); }
      this.pos.y = this.ultBaseY + 3.4 + Math.sin(t * 2) * 0.12;
      pose = fl(merge(torso(0, -0.2), HL_SPLAY, HA_CRUSH), 0.3);
      const k = (t - T1) / (T2 - T1);
      if (o) {
        const fw = this.facing(_v2), tx = this.pos.x + fw.x * 5.2, tz = this.pos.z + fw.z * 5.2;
        o.pos.x += (tx - o.pos.x) * Math.min(1, 4 * dt); o.pos.z += (tz - o.pos.z) * Math.min(1, 4 * dt);
        o.pos.y += (this.ultBaseY + 4.2 + Math.sin(t * 3) * 0.15 - o.pos.y) * Math.min(1, 6 * dt); o.grounded = false;
        g.world.collide(o.pos, 0.4);
        o.rig.setTarget(POSE_SEIZED); o.rig.body.rotation.y += dt * 2; o.rig.body.rotation.z = Math.sin(t * 2) * 0.3;
        o.rig.body.scale.set(1 - k * 0.3, 1 - k * 0.12, 1 - k * 0.3);
        this.ultBubble.update(dt, _v2.set(o.pos.x, o.pos.y - 0.1, o.pos.z), 1, g.camera, 1.2 - k * 0.45);
        g.post.warpKey('ultcrush', o.center(_v2), 2, 3.5, 0.5 + k * 0.5, 0.15);
        this.gripGyro.update(dt, o.center(_v2), 1, 1.3 - k * 0.6); this.gripGyro.spin = 1 + k * 5;
        // crushing pulses
        const nTick = Math.floor((t - T1 - 0.2) / 0.24);
        while (this.ultIdx <= nTick && this.ultIdx < 5) {
          this.ultIdx++;
          this.strike(o, 6, 0, 0, 'light', this.dirTo(o).clone(), 'heavy', 0.05, 0.4);
          g.fx.star(o.center(_v2), th.accent, 2.2, 0.1, 4); g.fx.ring(o.center(_v2), 2.8 - k, th.main, 0.2, 0, true); g.shake(0.35); audio.shieldHit(1.2);
        }
        this.thread.set(this.hand(_v, 'R'), o.center(_v2), g.time, 0.2);
      }
      // stones swirl in the sky
      this.ultRocks.forEach((r, i) => {
        if (!r.alive || r.mode !== 'hold') return;
        const a = Math.atan2(r.from.z, r.from.x) + t * (1.2 + (i % 3) * 0.3), rr = Math.hypot(r.from.x, r.from.z) * (1 - 0.35 * k);
        r.pos.set(this.pos.x + Math.cos(a) * rr, this.ultBaseY + 1.5 + (i % 5) * 1.1 + k * 3 + Math.sin(t * 2 + i) * 0.4, this.pos.z + Math.sin(a) * rr);
      });
      if (!this.fired.has('u2cam') && t > T1 + 0.8) { this.fired.add('u2cam'); g.cineShot('hvUltEnd', this); }
    } else if (t < T3) {
      pose = fl(merge(torso(0, 0.3), HL_TRAIL, HA_THROW), 0.3);
      this.pos.y += (this.ultBaseY + 2.4 - this.pos.y) * Math.min(1, 6 * dt);
      if (o) {
        if (!this.fired.has('u3')) { this.fired.add('u3'); this.slamFrom.copy(o.pos); this.slamTo.copy(this.pos).addScaledVector(this.facing(_v2), 6).setY(this.ultBaseY); g.world.collide(this.slamTo, 0.4); audio.swing(1.8); g.speedLines(0.7); this.ultBubble.hit(this.facing()); }
        const k = Math.min(1, (t - T2) / (T3 - T2));
        o.pos.lerpVectors(this.slamFrom, this.slamTo, k * k); o.pos.y = THREE.MathUtils.lerp(this.slamFrom.y, this.slamTo.y, k * k);
        o.rig.body.rotation.x = -k * Math.PI * 2;
        this.ultBubble.update(dt, _v2.set(o.pos.x, o.pos.y, o.pos.z), 1 - k, g.camera, 0.8);
      }
    } else if (t < T4) {
      pose = fl(merge(torso(0, 0.05), HL_FLOAT, HA_PALMS), 0.3);
      this.pos.y = Math.max(this.ultBaseY, this.pos.y - dt * 4); this.grounded = this.pos.y - this.ultBaseY <= 0.01;
      this.ultBubble.update(dt, _v2.set(0, -9, 0), 0, g.camera);
      if (!this.fired.has('u4')) {
        this.fired.add('u4');
        const L = this.slamTo.clone();
        if (o) {
          this.releaseUltTarget();
          o.pos.y = this.ultBaseY; o.grounded = true;
          this.strike(o, 62, 10, 14, 'launch', this.facing().clone(), 'huge', 0.04, 0.5);
        }
        this.psy.crushImpact(L, 7, 2); this.psy.crushImpact(L, 4, 1.4);
        g.world.deform(L.x, L.z, 8, 0.7, 5, 'dent'); g.world.deform(L.x, L.z, 18, 0.45, 1.2, 'ring'); g.world.tint(L.x, L.z, 7, 0x1c0c2a, 1, 0.04);
        g.post.impactFrame(0.12, th.impact); g.flash(1); g.shake(1.4); g.slowmo(0.2, 1.2);
        g.post.shockAt(L.clone().setY(this.ultBaseY + 0.6), 1.4, 2, 0.8); g.post.punch(1.2, 1.0, L.clone().setY(this.ultBaseY + 1), g.camera);
        g.fx.pillar(L.clone(), th.main, 1.2, 1.6, 16); g.fx.blast(L, 20, 16);
        for (const r of this.ultRocks) if (r.alive) { r.mode = 'fall'; r.tag = 3; r.vel.set(this.g.combatRange(-2, 2), -this.g.combatRange(8, 18), this.g.combatRange(-2, 2)); }
        this.ultRocks = [];
        g.say2(this, 'Đủ rồi. Mặt đất xin lỗi vì đã để ngươi đứng lên.');
        audio.boom(); audio.thunder(); audio.explode(2.5);
      }
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear();
      this.releaseUltTarget();
      this.pos.y = this.ultBaseY; this.grounded = true;
      this.ultBubble.update(dt, _v2.set(0, -9, 0), 0, g.camera);
      this.gather(MAX_STONES);
    }
    return pose;
  }
}
