import { QT_AUDIO_PHASES } from './quangtocAudioPlan';
import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Resource, type IncomingVerdict, type Target } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { MOVES, type HitDef, type MoveDef, type React } from './moves';
import type { Action } from './input';
import { buildQuangToc, type QuangTocModel } from './quangtocModel';
import { QTT, QT_CHAINS, QT_HUD_SKILLS, QT_COST, qtLocomotion, POSE_DASH, POSE_BRAKE, QA_SNAP } from './quangtocMoves';
import { merge, torso, L_AIR, L_TUCK, L_STAND } from './poses';
import { samplePose, type Pose } from './rig';
import { LightFX, LightClone, type Marker } from './vfx/lightFx';
import { rnd } from './fx';
import { quangtocAudio as audio, kizaruReference } from './kizaruAudioLab';
import { CinematicHold } from './fighterUtil';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const GOLD_E = new THREE.Color(1.0, 0.82, 0.35);
const easeIO = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

interface Blink { from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; hit: Set<Target>; marker: Marker | null; arrived: boolean }
interface Orb { pos: THREE.Vector3; vel: THREE.Vector3; t: number; to: THREE.Vector3; fall: boolean; delay: number }
interface CloneJob { c: LightClone; p: THREE.Vector3; yaw: number; t: number; hit: boolean; last: boolean }

/** closest distance (xz) from p to segment ab */
function segDist(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  const abx = b.x - a.x, abz = b.z - a.z, L2 = abx * abx + abz * abz;
  const k = L2 > 0 ? THREE.MathUtils.clamp(((p.x - a.x) * abx + (p.z - a.z) * abz) / L2, 0, 1) : 0;
  return Math.hypot(p.x - (a.x + abx * k), p.z - (a.z + abz * k));
}

/**
 * Senkō Akira — "Quang Tốc". Speed is the weapon, not a stat:
 *  · Quang Bộ: with Light Marks on the field, Shift turns him into light and carries him to the mark that
 *    best matches the input (or the best flank). The path is drawn the whole way and cuts whoever stands on it.
 *  · Gia Tốc: a kick right after a light-step, and kicks thrown at high momentum, hit much harder and
 *    throw Mach-cone shockwaves.
 *  · Photon (Quang Năng) is earned by travelling fast and landing blows; it pays for lasers, marks, the
 *    prism chain, optical clones and the nova.
 */
export class QuangToc extends Player {
  qm: QuangTocModel;
  lfx: LightFX;
  photon = 50;
  accelT = 0; momentum = 0; lightBody = 0;
  blink: Blink | null = null;
  lastMarkT = -10; streakT = 0; lastP = new THREE.Vector3(); sprintP = new THREE.Vector3(); sprintT = 0;
  pending: { t: number; fn: () => void }[] = [];
  orbs: Orb[] = [];
  clones: LightClone[] = [];
  jobs: CloneJob[] = [];
  blade: THREE.Mesh | null = null;
  novaCore: THREE.Mesh | null = null; novaAt: THREE.Vector3 | null = null; novaT = 0;
  beamAim: { dir: THREE.Vector3; t: number } | null = null;
  refractFrom: Target | null = null;
  orbit: { c: THREE.Vector3; r: number; a0: number; sgn: number } | null = null;
  flashPath: { from: THREE.Vector3; to: THREE.Vector3 } | null = null;
  prismHops: THREE.Vector3[] = []; prismIdx = 0; prismHit = new Set<string>();
  private audioProjectile: string | null = null;
  private audioStrike(id: string, fn: () => boolean) { const old = this.audioProjectile; this.audioProjectile = id; try { return fn(); } finally { this.audioProjectile = old; } }
  private ultHold = new CinematicHold();
  ultOpp: Target | null = null; ultPts: THREE.Vector3[] = []; ultFil: THREE.Mesh[] = [];
  private lbApplied = false; private origE: THREE.Color[] = []; private trimMats: THREE.MeshToonMaterial[] = [];
  private baseWalk = 5.0; private baseRun = 12.5;

  constructor(g: Game) {
    super(g);
    this.qm = this.m as QuangTocModel;
    this.char = 'quangtoc';
    this.maxHp = 250; this.hp = 250;
    this.walkSpeed = this.baseWalk; this.runSpeed = this.baseRun;
    this.radius = 0.48; this.height = 1.95;
    this.auraCols = [0xffd23a, 0xffffff];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'lux_yata', skl: 'lux_nova' };
    this.chargeTimes = { atk: 0.55, skl: 0.7 };
    this.hudSkills = QT_HUD_SKILLS;
    this.bladed = false;
    this.ultIntroT = 1.4;
    this.hurtDur = 0.3;
    this.introQuote = 'Ồ... ngươi định đánh thật à? Thôi được, ta sẽ nhanh thôi.';
    this.winQuotes = ['Nhanh quá à? Xin lỗi nhé.', 'Ánh sáng không chờ ai cả.', 'Haa... xong rồi. Về nghỉ được chưa?'];
    this.lfx = new LightFX(g);
    this.origE = this.flashMats.map((m) => m.emissive.clone());
    const seen = new Set<THREE.Material>();
    for (const m of this.qm.trim) { const mt = m.material as THREE.MeshToonMaterial; if (!seen.has(mt)) { seen.add(mt); this.trimMats.push(mt); } }
  }
  protected build(): HeroModel { return buildQuangToc(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return QTT[s] ?? QTT[1]; }
  applyStyle(s: number) { this.style = s; }
  updateSpirit() { /* none */ }
  get resource(): Resource { return { v: this.photon, max: 100, label: this.accelT > 0 ? 'QUANG NĂNG · GIA TỐC' : 'QUANG NĂNG', color: this.accelT > 0 ? '#ffffff' : '#ffd23a', hot: this.accelT > 0 }; }
  get statusText() {
    const n = this.lfx.markers.length;
    const parts: string[] = [];
    if (n) parts.push(`${n} Quang Ấn · Shift để Quang Bộ`);
    if (this.accelT > 0) parts.push('GIA TỐC: cú đá kế tiếp');
    return parts.length ? parts.join(' · ') : null;
  }
  get foe(): Target | null { return this.hostile; }
  get markerCount() { return this.lfx.markers.length; }
  markers() { return this.lfx.markers; }

  reset(x = 0, z = 4, yaw = Math.PI) {
    kizaruReference.stopGroup(this);
    super.reset(x, z, yaw);
    this.ultHold.clear(); this.ultOpp = null;
    this.lastMarkT = -10; this.streakT = this.sprintT = 0; this.sprintP.copy(this.pos);
    this.photon = 50; this.accelT = 0; this.momentum = 0; this.lightBody = 0; this.blink = null;
    this.pending = []; this.orbs = []; this.jobs = []; this.prismHops = []; this.refractFrom = null; this.orbit = null; this.flashPath = null; this.beamAim = null;
    this.clones.forEach((c) => { c.root.visible = false; });
    this.dropBlade(); this.killNova();
    this.ultPts = []; this.ultFil = []; this.root.visible = true;
    this.lfx.clear();
    this.lastP.copy(this.pos);
    this.applyLightBody(0, true);
  }
  later(sec: number, fn: () => void) { this.pending.push({ t: sec, fn }); }
  private hand(out: THREE.Vector3, which: 'L' | 'R' = 'R') { return (which === 'R' ? this.m.rig.j.handR : this.m.rig.j.handL).getWorldPosition(out); }
  private foot(out: THREE.Vector3) { return this.m.rig.j.footR.getWorldPosition(out); }
  private canPay(id: string) { return this.photon >= (QT_COST[id] ?? 0); }
  private faceFoe() { const o = this.foe; if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); } }

  // ---------------- poses ----------------
  protected locoPose(phase: number, speed01: number): Pose { return qtLocomotion(phase, speed01); }
  protected airPose(): Pose { return merge(this.stance(1), this.vel.y > 0 ? L_TUCK : L_AIR); }
  protected idlePose(): Pose {
    const t = this.g.time, b = Math.sin(t * 1.1) * 0.02;
    const base = this.style === 0 ? QTT[0] : QTT[1];
    // a lazy yawn-stretch every so often; otherwise a bored sway
    const yawn = Math.max(0, Math.sin(t * 0.35) - 0.93) * 14;
    const p: Pose = { ...base, spine: [-0.06 + b - yawn * 0.15, 0, 0], chest: [-0.05 - yawn * 0.1, Math.sin(t * 0.5) * 0.06, 0], P: [0.03 + Math.sin(t * 0.45) * 0.03, -0.03 + b * 0.4, 0] };
    if (yawn > 0.05) Object.assign(p, merge(p, { armR: [-2.6 * Math.min(1, yawn), 0.1, -0.3], elbowR: [-1.2, 0, 0], head: [0.35, 0, 0] }));
    return p;
  }
  protected chargePose(): Pose { return this.chargeSkl > this.chargeAtk ? QTT[3] : merge(torso(0.85, 0.1), MOVES.lux_yata.keys[1][1]); }
  protected chargeFx(ready: boolean) {
    const p = this.chargeSkl > this.chargeAtk ? this.hand(_v).lerp(this.hand(_v2, 'L'), 0.5) : this.foot(_v);
    this.lfx.gather(p.clone(), ready ? 3 : 2, 2.2, ready ? 0xffffff : 0xffd23a);
    if (Math.random() < 0.3) this.g.post.warpKey('qtcharge', p.clone(), 1, 1.6, 0.4, 0.1);
    this.lightBody = Math.max(this.lightBody, ready ? 0.5 : 0.25);
  }
  protected dodgePose(back: boolean): Pose { return this.blink ? POSE_DASH : back ? merge(torso(0, -0.3), L_STAND, { armR: [0.6, 0, -0.3], armL: [0.6, 0, 0.3] }) : POSE_DASH; }

  // ---------------- Quang Bộ (light-step) ----------------
  private pickMarker(): Marker | null {
    const ms = this.lfx.markers; if (!ms.length) return null;
    const o = this.foe;
    let best: Marker | null = null, bs = -Infinity;
    const wishOn = this.wish.lengthSq() > 0.01;
    for (const m of ms) {
      const dx = m.p.x - this.pos.x, dz = m.p.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < 1.2 || d > 26 || Math.abs(m.p.y - this.pos.y) > 4) continue;
      if (this.g.tower) {
        const top = this.g.tower.surfaceAt(m.p.x, m.p.z, m.p.y + 0.55);
        if (Math.abs(m.p.y - top) > 0.85) continue;
      }
      let s: number;
      if (wishOn) { s = (dx * this.wish.x + dz * this.wish.z) / d; if (s < 0.25) continue; s -= d * 0.01; }
      else if (o) { const fx = o.pos.x - this.pos.x, fz = o.pos.z - this.pos.z, fl = Math.hypot(fx, fz) || 1; const mx = m.p.x - o.pos.x, mz = m.p.z - o.pos.z, ml = Math.hypot(mx, mz) || 1; s = (mx * fx + mz * fz) / (ml * fl) - Math.abs(ml - 3) * 0.1; }
      else s = -d;
      if (s > bs) { bs = s; best = m; }
    }
    return best;
  }
  protected onDodgeStart() {
    const g = this.g;
    kizaruReference.cue(this, 'locomotion:1');
    const m = this.pickMarker();
    if (m) {
      const from = this.pos.clone(), to = m.p.clone().setY(this.floorAt(m.p));
      const dur = THREE.MathUtils.clamp(from.distanceTo(to) / 95, 0.06, 0.14);
      this.blink = { from, to, t: 0, dur, hit: new Set(), marker: m, arrived: false };
      this.dodgeDir.set(to.x - from.x, 0, to.z - from.z).normalize();
      this.st = 0.34 - dur - 0.05;
      this.invulnT = Math.max(this.invulnT, dur + 0.12);
      this.lfx.streak(from.clone().setY(from.y + 1.1), to.clone().setY(to.y + 1.1), 0.7, 0.45, 0xffd23a, dur, 1.2);
      this.lfx.flare(from.clone().setY(from.y + 1.1), 0.7, 0.14);
      g.speedLines(0.5); audio.photon(); audio.blink();
      return;
    }
    // no mark: a raw light-dash, which itself leaves a mark where it started
    this.blink = null;
    if (this.g.time - this.lastMarkT > 2.2) { this.lastMarkT = this.g.time; this.lfx.addMarker(this.groundPoint(this.pos.clone()), 7); }
    this.lastP.copy(this.pos); this.streakT = 0;
    audio.photon();
  }
  protected onDodgeTick(dt: number) {
    const g = this.g;
    this.lightBody = 1;
    if (this.blink) {
      const b = this.blink;
      if (b.arrived) { this.vel.x = this.vel.z = 0; return; }
      const prev = this.pos.clone();
      b.t += dt;
      const k = Math.min(1, b.t / b.dur), want = _v.copy(b.from).lerp(b.to, easeIO(k));
      if (dt > 0) { this.vel.x = (want.x - this.pos.x) / dt; this.vel.z = (want.z - this.pos.z) / dt; this.vel.y = 0; }
      if (dt > 0) g.fx.ghost(this.root, 0xffe9a0, 0.3, 0.45);
      // anyone standing on the path is cut by the light
      for (const e of this.foes) {
        if (!e.alive || b.hit.has(e) || Math.abs(e.pos.y - this.pos.y) > 2.2) continue;
        if (segDist(e.pos, prev, want) < e.radius + 0.8 || segDist(e.pos, b.from, want) < e.radius + 0.6) {
          b.hit.add(e);
          const dir = this.dodgeDir.clone();
          if (this.strike(e, 9, 3, 1, 'heavy', dir, 'heavy', 0.05, 0.3, true)) { this.lfx.flare(e.center(), 0.8, 0.14); g.damageNumber(e.pos.clone().setY(e.pos.y + 2.4), 0, 'info', 'XUYÊN QUANG'); }
        }
      }
      if (k >= 1 && !b.arrived) this.arrive();
      return;
    }
    // raw light-dash: much faster than a step, traced with a continuous streak
    this.vel.x *= 1.55; this.vel.z *= 1.55;
    this.streakT -= dt;
    if (this.streakT <= 0) { this.streakT = 0.04; this.lfx.streak(this.lastP.clone().setY(this.lastP.y + 1.1), this.pos.clone().setY(this.pos.y + 1.1), 0.5, 0.3, 0xffd23a, 0); this.lastP.copy(this.pos); }
    this.ghostT -= dt;
    if (this.ghostT <= 0) { this.ghostT = 0.03; g.fx.ghost(this.root, 0xffe9a0, 0.22, 0.4); }
  }
  private arrive() {
    const g = this.g, b = this.blink!;
    b.arrived = true;
    this.pos.copy(b.to); this.collideTerrain();
    this.vel.set(0, 0, 0);
    if (b.marker) this.lfx.removeMarker(b.marker, true);
    this.accelT = 0.65;
    // sudden brake: heel planted, sparks skidding, flare
    const fp = this.groundPoint(this.pos.clone());
    for (let i = 0; i < 12; i++) g.fx.glow.spawn(fp.x, fp.y + 0.1, fp.z, this.dodgeDir.x * rnd(3, 9) + rnd(-2, 2), rnd(1, 4), this.dodgeDir.z * rnd(3, 9) + rnd(-2, 2), rnd(0.2, 0.4), 0.05, 0xffe066, 14, 2, { hdr: 2.6 });
    g.fx.scorch(fp, 0.8, 0xffa020); g.fx.dustPuff(fp, 5, 0xe8d8a8, 0.6);
    this.lfx.flare(this.pos.clone().setY(this.pos.y + 1.1), 0.9, 0.16);
    g.post.warpKey('qtarrive', this.pos.clone().setY(this.pos.y + 1), 1, 2.2, 0.6, 0.1);
    this.faceFoe();
    audio.photon();
  }
  protected onDodgeEnd() {
    if (this.blink) { this.vel.set(0, 0, 0); this.blink = null; this.faceFoe(); }
    this.lfx.streak(this.lastP.clone().setY(this.lastP.y + 1.1), this.pos.clone().setY(this.pos.y + 1.1), 0.4, 0.25, 0xffd23a, 0);
  }

  // ---------------- selection ----------------
  selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = QT_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'lux_counter'; }
    const rel = this.intent();
    if ((g.time - this.lastDodge < 0.4 && !this.blink && this.accelT <= 0) || this.sprinting) return 'lux_brake';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'lux_mirror';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = QT_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'lux_clones';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'lux_prism';
    else { const r = this.intent(); id = r === 'fwd' ? 'lux_marker' : r === 'back' ? 'lux_rain' : 'lux_beam'; }
    if ((this.cds[id] || 0) > 0 || !this.canPay(id)) {
      if (!this.grounded) return null;
      const alt = ['lux_beam', 'lux_marker', 'lux_rain', 'lux_prism'].find((k) => (this.cds[k] || 0) <= 0 && this.canPay(k));
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  tryAction(a: Action): boolean {
    const g = this.g;
    if (a === 'skl') {
      const id = this.selectSkill();
      if (id && !this.canPay(id)) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.8), 0, 'info', 'THIẾU QUANG NĂNG'); return true; }
    }
    return super.tryAction(a);
  }

  // ---------------- defence: refraction ----------------
  protected onIncomingHit(_dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, attacker?: Target): IncomingVerdict {
    if (this.state !== 'attack' || this.move?.special !== 'refract' || this.mt < 0.02 || this.mt > 0.4 || this.fired.has('refracted')) return 'none';
    this.fired.add('refracted');
    // Trigger the reaction in the guard window, rather than bypassing it via MoveDef.invuln.
    const source = attacker ?? this.foe;
    this.refractFrom = source?.alive && this.distTo(source) < 7 && Math.abs(source.pos.y - this.pos.y) < 2.5 ? source : null;
    this.invulnT = 0.15;
    const c = this.pos.clone().setY(this.pos.y + 1.2);
    this.lfx.flare(c, 1, 0.18); this.g.fx.sparks(c, 14, 0xffe066, 10);
    kizaruReference.cue(this, 'lux_mirror:1');
    this.g.hitstop(0.07); audio.guardPerfect();
    void dir;
    return 'parry';
  }

  takeHit(...args: Parameters<Player['takeHit']>): boolean {
    const accepted = super.takeHit(...args);
    if (accepted) { kizaruReference.stopGroup(this, 'charge'); kizaruReference.stopGroup(this, 'barrage'); kizaruReference.travel(this, false); kizaruReference.cue(this, args[2] ? 'defense:3' : 'defense:2', { gain: .45 }); }
    return accepted;
  }

  // ---------------- striking ----------------
  strike(e: Target, dmg: number, kb: number, up: number, react: React, dir: THREE.Vector3, sfx: 'light' | 'heavy' | 'huge', stop: number, shake: number, fromProj = false, hDef?: HitDef): boolean {
    const g = this.g;
    let mult = 1 + Math.min(0.25, this.momentum / 60);
    const kick = !fromProj && this.state === 'attack' && !!this.move?.martial;
    let accel = false;
    if (kick && this.accelT > 0) { accel = true; mult *= 1.45; kb += 3; sfx = 'huge'; this.accelT = 0; }
    const ok = super.strike(e, Math.round(dmg * mult), kb, up, react, dir, sfx, stop, shake, fromProj, hDef);
    if (ok) {
      const id = this.audioProjectile ?? this.move?.id;
      const contact = id ? QT_AUDIO_PHASES[id]?.contact : undefined;
      if (this.state !== 'ult' && id && contact !== undefined && !(fromProj && ['lux_nova','lux_rain'].includes(id)))
        kizaruReference.cue(this, `${id}:${contact}`, { gain: sfx === 'huge' ? .8 : .6 });
      this.photon = Math.min(100, this.photon + 5);
      if (accel) {
        const c = e.center(_v).clone();
        this.lfx.machCone(c.clone().addScaledVector(dir, -0.6), dir, 5, 1.2); this.lfx.flare(c, 1.3, 0.2);
        g.damageNumber(e.pos.clone().setY(e.pos.y + 2.8), 0, 'info', 'GIA TỐC!');
        g.post.impactFrame(0.05, 0xfff0b8); g.slowmo(0.4, 0.18); audio.lightBurst(0.8);
      }
    }
    return ok;
  }

  protected hitFx(h: HitDef) {
    const id = this.move?.id, action = id ? QT_AUDIO_PHASES[id]?.action : undefined;
    if (id && action !== undefined) { kizaruReference.stopGroup(this, 'charge'); kizaruReference.cue(this, `${id}:${action}`); }
    const g = this.g, fx = g.fx, L = this.lfx, fw = this.facing();
    const front = this.pos.clone().addScaledVector(fw, Math.min(h.range * 0.7, 3)).setY(this.pos.y + (h.y ?? 1.2));
    switch (h.vfx) {
      case 'tap': L.streak(this.hand(_v).clone().addScaledVector(fw, -0.4), front, 0.25, 0.12, 0xffe066, 0.02); fx.star(front, 0xffe066, 1.0, 0.08, 4); audio.martialSwing(0.8); break;
      case 'kick': {
        const f = this.foot(_v).clone();
        L.streak(f.clone().addScaledVector(fw, -1.2), f.clone().addScaledVector(fw, 0.6), 0.4, 0.16, 0xffd23a, 0.02);
        L.machCone(front, fw, 2, 0.6); audio.martialSwing(1.1); audio.photon(); break;
      }
      case 'heel': {
        const fl = this.pos.y + (h.y ?? 1.3);
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 8; i++) { const a = this.yaw - 1.6 + (i / 8) * 3.2; pts.push(new THREE.Vector3(this.pos.x + Math.sin(a) * 2.2, fl, this.pos.z + Math.cos(a) * 2.2)); }
        for (let i = 0; i < 8; i++) L.streak(pts[i], pts[i + 1], 0.35, 0.18, 0xffd23a, 0.012 * i);
        fx.ring(this.pos, 3.2, 0xffe066, 0.3, fl - this.pos.y); audio.martialSwing(1.2); break;
      }
      case 'flashkick': {
        L.machCone(front, fw, 4, 1); L.flare(front, 1.1, 0.18);
        g.post.punch(0.5, 0.3, front, g.camera); audio.lightBurst(0.6); audio.martialSwing(1.4); break;
      }
      case 'knee': L.machCone(front.clone().setY(front.y - 0.2), new THREE.Vector3(fw.x * 0.4, 1, fw.z * 0.4).normalize(), 3, 0.8); L.flare(front, 0.8, 0.14); audio.martialSwing(1.2); break;
      case 'blade': fx.slash(this.pos, this.yaw, { roll: 0.05, a0: -115, a1: 105, r: 2.8, w: 0.8, col: 0xffd23a }, 1.25, 1, { power: 0.7, theme: this.theme }); L.flare(front, 0.6, 0.12); audio.swing(1.3); audio.photon(); break;
      case 'cross': {
        const c = front.clone(), r = this.facing(_v2).clone().set(-fw.z, 0, fw.x);
        L.streak(c.clone().addScaledVector(r, -1.6).setY(c.y + 1.2), c.clone().addScaledVector(r, 1.6).setY(c.y - 0.9), 0.5, 0.25, 0xffd23a, 0.03);
        L.streak(c.clone().addScaledVector(r, 1.6).setY(c.y + 1.2), c.clone().addScaledVector(r, -1.6).setY(c.y - 0.9), 0.5, 0.25, 0xffd23a, 0.03);
        L.flare(c, 1.0, 0.16); audio.swing(1.4); break;
      }
      case 'scatter': {
        const hp = this.hand(_v).clone();
        for (let i = 0; i < 11; i++) { const a = this.yaw + rnd(-0.45, 0.45), r = rnd(3.5, 5.5); const to = new THREE.Vector3(this.pos.x + Math.sin(a) * r, hp.y + rnd(-0.6, 0.5), this.pos.z + Math.cos(a) * r); L.streak(hp, to, 0.16, 0.14, 0xffe066, 0.03); fx.sparks(to, 2, 0xffe066, 4); }
        L.flare(hp, 0.8, 0.12); audio.zap(); audio.photon(); break;
      }
      case 'yata': {
        // the compressed light in the foot releases as a long Mach cone; the floor beneath it scorches
        const f = this.foot(_v).clone();
        for (let i = 0; i < 4; i++) L.machCone(f.clone().addScaledVector(fw, i * 2.2), fw, 3, 1.3 - i * 0.15);
        L.streak(f, f.clone().addScaledVector(fw, 10), 1.4, 0.4, 0xffd23a, 0.05, 1.2);
        L.scorchLine(this.pos, this.pos.clone().addScaledVector(fw, 9.5), this.floorAt());
        L.flare(f, 1.8, 0.24); g.post.impactFrame(0.07, 0xfff0b8); g.post.punch(0.8, 0.6, f, g.camera); g.flash(0.4);
        if (!g.tower) g.world.deform(this.pos.x + fw.x * 4, this.pos.z + fw.z * 4, 3, 0.15, 1.5, 'dent');
        audio.lightBurst(1.3); audio.boom(); break;
      }
      case 'none': break;
      default: audio.martialSwing(1);
    }
  }
  protected dashHitFx(e: Target) { this.lfx.flare(e.center(), 0.9, 0.14); this.lfx.machCone(e.center(), this.facing(), 2, 0.6); audio.photon(); }
  protected dashEndFx(from: THREE.Vector3, to: THREE.Vector3) {
    this.lfx.streak(from.clone().setY(from.y + 1.1), to.clone().setY(to.y + 1.1), 0.75, 0.4, 0xffd23a, 0.04, 1.2);
    this.lfx.addMarker(this.groundPoint(from.clone()), 8);
    const fp = this.groundPoint(this.pos.clone());
    for (let i = 0; i < 8; i++) this.g.fx.glow.spawn(fp.x, fp.y + 0.1, fp.z, this.facing().x * rnd(2, 7), rnd(1, 3), this.facing().z * rnd(2, 7), 0.3, 0.05, 0xffe066, 12, 2, { hdr: 2.6 });
    this.g.fx.scorch(fp, 0.7, 0xffa020);
    this.accelT = Math.max(this.accelT, 0.45);
  }

  // ---------------- moves ----------------
  protected moveStarted(mv: MoveDef) {
    const g = this.g;
    const cost = QT_COST[mv.id] ?? 0;
    if (cost > 0 && !this.canPay(mv.id)) {
      this.cds[mv.id] = 0; this.endMove();
      audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.8), 0, 'info', 'THIẾU QUANG NĂNG');
      return;
    }
    const cuePlan = QT_AUDIO_PHASES[mv.id];
    kizaruReference.stopGroup(this, 'charge'); kizaruReference.stopGroup(this, 'barrage');
    for (const phase of cuePlan?.start ?? []) kizaruReference.cue(this, `${mv.id}:${phase}`, {
      group: 'charge', duration: mv.id === 'lux_beam' ? .24 : mv.id === 'lux_nova' ? .78 : mv.id === 'lux_yata' ? .38 : undefined,
    });
    this.photon -= cost;
    this.dropBlade();
    this.orbit = null; this.flashPath = null;
    if (mv.special === 'blade') { this.blade = this.lfx.bladeMesh(1.8, 0.34); this.m.rig.gripR.add(this.blade); if (mv.id === 'lux_bladex') { const b2 = this.lfx.bladeMesh(1.8, 0.34); this.m.rig.gripL.add(b2); this.blade.userData.twin = b2; } audio.lightCharge(0.2); }
    if (mv.special === 'nova' || mv.special === 'yata') audio.lightCharge(0.7);
    if (mv.special === 'prism') this.setupPrism();
  }
  private dropBlade() {
    if (!this.blade) return;
    const twin = this.blade.userData.twin as THREE.Mesh | undefined;
    for (const b of [this.blade, twin]) if (b) { const p = b.getWorldPosition(_v).clone(); b.parent?.remove(b); this.lfx.disposeObj(b); this.g.fx.sparks(p, 6, 0xffe066, 5); }
    this.blade = null;
  }
  endMove() { kizaruReference.stopGroup(this, 'charge'); kizaruReference.stopGroup(this, 'barrage'); super.endMove(); this.dropBlade(); this.orbit = null; this.flashPath = null; }

  protected moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, fw = this.facing(), o = this.foe;
    if (mv.special === 'rain' && prevT < .2 && t >= .2) kizaruReference.cue(this, 'lux_rain:1', { group: 'barrage', duration: .55 });
    if (this.blade) { const k = Math.min(1, t / 0.08); this.blade.scale.z = 1.8 * k; const tw = this.blade.userData.twin as THREE.Mesh | undefined; if (tw) tw.scale.z = 1.8 * k; }
    switch (mv.special) {
      case 'flash': {
        // become light, cover the gap along a visible path, re-form already kicking
        if (t >= 0.04 && !this.flashPath) {
          const from = this.pos.clone();
          const to = o && this.distTo(o) < 10 ? o.pos.clone().addScaledVector(this.dirTo(o), -(o.radius + 1.3)).setY(this.pos.y) : this.pos.clone().addScaledVector(fw, 3.2);
          g.world.collide(to, 0.4);
          this.flashPath = { from, to };
          this.lfx.streak(from.clone().setY(from.y + 1.1), to.clone().setY(to.y + 1.1), 0.6, 0.35, 0xffd23a, 0.08, 1.2);
          audio.photon(); g.speedLines(0.4);
        }
        if (this.flashPath && t < 0.16 && dt > 0) {
          const k = THREE.MathUtils.clamp((t - 0.05) / 0.09, 0, 1);
          const want = _v.copy(this.flashPath.from).lerp(this.flashPath.to, easeIO(k));
          this.vel.x = (want.x - this.pos.x) / dt; this.vel.z = (want.z - this.pos.z) / dt;
          this.lightBody = 1; g.fx.ghost(this.root, 0xffe9a0, 0.25, 0.4);
          if (k >= 1 && !this.fired.has('fa')) { this.fired.add('fa'); this.accelT = Math.max(this.accelT, 0.3); this.faceFoe(); }
        } else if (t >= 0.16 && !this.fired.has('fstop')) { this.fired.add('fstop'); this.vel.x = 0; this.vel.z = 0; }
        break;
      }
      case 'dart': this.lightBody = t < 0.2 ? 1 : this.lightBody; break;
      case 'orbit': {
        if (o && !this.orbit && t >= 0.04) {
          const d = _v.set(this.pos.x - o.pos.x, 0, this.pos.z - o.pos.z);
          this.orbit = { c: o.pos.clone(), r: THREE.MathUtils.clamp(d.length(), 2.2, 3.0), a0: Math.atan2(d.x, d.z), sgn: this.sideSign || 1 };
          audio.photon();
        }
        if (this.orbit && t < 0.22 && dt > 0) {
          const k = THREE.MathUtils.clamp((t - 0.04) / 0.16, 0, 1), a = this.orbit.a0 + this.orbit.sgn * 1.9 * easeIO(k);
          const want = _v.set(this.orbit.c.x + Math.sin(a) * this.orbit.r, this.pos.y, this.orbit.c.z + Math.cos(a) * this.orbit.r);
          const prev = this.pos.clone();
          this.vel.x = (want.x - this.pos.x) / dt; this.vel.z = (want.z - this.pos.z) / dt;
          this.yaw = Math.atan2(this.orbit.c.x - want.x, this.orbit.c.z - want.z);
          this.lfx.streak(prev.setY(prev.y + 1.1), want.clone().setY(want.y + 1.1), 0.45, 0.3, 0xffd23a, 0);
          this.lightBody = 1;
        } else if (t >= 0.22 && !this.fired.has('ostop')) { this.fired.add('ostop'); this.vel.x = 0; this.vel.z = 0; this.accelT = Math.max(this.accelT, 0.2); }
        break;
      }
      case 'brake':
        if (t < 0.16) { const fp = this.groundPoint(this.pos.clone()); if (Math.random() < 0.8) g.fx.glow.spawn(fp.x, fp.y + 0.08, fp.z, fw.x * rnd(2, 6) + rnd(-1, 1), rnd(0.5, 2.5), fw.z * rnd(2, 6) + rnd(-1, 1), 0.3, 0.05, 0xffe066, 12, 2, { hdr: 2.6 }); if (!this.fired.has('bs' + Math.floor(t / 0.05))) { this.fired.add('bs' + Math.floor(t / 0.05)); g.fx.scorch(fp, 0.6, 0xffa020); } }
        break;
      case 'yata':
        if (t < 0.38) { this.lfx.gather(this.foot(_v).clone(), 2, 1.8); this.lightBody = Math.max(this.lightBody, t * 2); if (Math.random() < 0.4) g.post.warpKey('yatac', this.foot(_v2).clone(), 1, 1.4, 0.5, 0.1); }
        break;
      case 'refract':
        if (t < 0.36) { this.lightBody = 0.6; if (Math.random() < 0.5) g.post.warpKey('refr', this.pos.clone().setY(this.pos.y + 1.1), 1, 1.8, 0.7, 0.1); if (Math.random() < 0.5) g.fx.ghost(this.root, 0xc8f0ff, 0.2, 0.25); }
        if (this.refractFrom && !this.fired.has('rf')) {
          this.fired.add('rf');
          const a = this.refractFrom; this.refractFrom = null;
          if (a.alive) {
            // re-appear behind the attacker along a refracted (bent) path
            const from = this.pos.clone(), back = _v.set(a.pos.x - this.pos.x, 0, a.pos.z - this.pos.z).normalize();
            const to = a.pos.clone().addScaledVector(back, a.radius + 1.2).setY(this.pos.y); g.world.collide(to, 0.4);
            const mid = from.clone().lerp(to, 0.5).add(_v2.set(-back.z, 0, back.x).multiplyScalar(2.2));
            this.lfx.streak(from.clone().setY(from.y + 1.1), mid.clone().setY(mid.y + 1.1), 0.5, 0.35, 0xc8f0ff, 0.04);
            this.lfx.streak(mid.clone().setY(mid.y + 1.1), to.clone().setY(to.y + 1.1), 0.5, 0.35, 0xffd23a, 0.04);
            this.pos.copy(to); this.collideTerrain(); this.yaw = Math.atan2(a.pos.x - this.pos.x, a.pos.z - this.pos.z);
            this.lfx.flare(to.clone().setY(to.y + 1.1), 0.9, 0.16); audio.blink();
            this.accelT = 0.5;
            this.startMove('lux_refract');
          }
        }
        break;
      case 'beam':
        for (let i = 0; i < 3; i++) if (t >= 0.24 + i * 0.12 && !this.fired.has('bm' + i)) { this.fired.add('bm' + i); this.fireBeam(i); }
        if (t < 0.24) { this.lfx.gather(this.hand(_v).clone(), 1, 1.2); if (o) this.beamAim = { dir: this.dirTo(o).clone(), t: 0.24 - t }; }
        else if (t > 0.5) this.beamAim = null;
        break;
      case 'marker': if (t >= 0.14 && !this.fired.has('mk')) { this.fired.add('mk'); this.throwMarkers(); } break;
      case 'rain':
        if (t >= 0.2 && t < 0.75) { const n = Math.floor((t - 0.2) / 0.04); while (this.ultIdx <= n && this.ultIdx < 14) { this.ultIdx++; this.spawnOrb(); } }
        if (t < 0.2) this.ultIdx = 0;
        break;
      case 'prism': this.tickPrism(t, dt); break;
      case 'clones': if (t >= 0.2 && !this.fired.has('cl')) { this.fired.add('cl'); this.spawnClones(); } break;
      case 'nova': this.tickNova(t, prevT); break;
      case 'dive':
        if (this.fired.has('vy') && !this.fired.has('dir')) {
          this.fired.add('dir');
          const d = o && this.distTo(o) < 12 ? this.dirTo(o).clone() : fw.clone();
          this.vel.x = d.x * 16; this.vel.z = d.z * 16; this.yaw = Math.atan2(d.x, d.z);
          this.lastP.copy(this.pos); audio.photon();
        }
        if (this.fired.has('vy') && !this.grounded) { this.vel.x = this.facing(_v2).x * 16; this.vel.z = _v2.z * 16; this.lightBody = 1; this.lfx.streak(this.lastP.clone().setY(this.lastP.y + 0.8), this.pos.clone().setY(this.pos.y + 0.8), 0.6, 0.3, 0xffd23a, 0); this.lastP.copy(this.pos); }
        if (this.fired.has('land') && !this.fired.has('land2')) {
          this.fired.add('land2');
          const c = this.groundPoint(this.pos.clone());
          this.lfx.burst(c.clone().setY(c.y + 0.6), 2.4, 0.35); this.lfx.machCone(c.clone().setY(c.y + 0.3), new THREE.Vector3(0, 1, 0), 4, 1.2);
          for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; this.lfx.scorchLine(c, c.clone().add(_v.set(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6)), c.y); }
          kizaruReference.cue(this, 'lux_meteor:1', { gain: .75 });
          kizaruReference.cue(this, 'lux_meteor:2', { gain: .25 });
          this.accelT = 0.4; audio.lightBurst(0.8);
        }
        break;
      default:
    }
  }

  // ---------------- lasers ----------------
  private fireBeam(i: number) {
    const g = this.g, o = this.foe;
    const from = this.hand(_v).clone();
    let dir: THREE.Vector3;
    if (o) {
      const lead = this.ai ? 0.35 : 0.2;
      const tgt = o.center(_v2).clone().addScaledVector(o.vel, lead * (i * 0.5 + 0.5));
      dir = tgt.sub(from).normalize();
    } else dir = this.facing().clone();
    dir.y = THREE.MathUtils.clamp(dir.y, -0.3, 0.15); dir.normalize();
    const R = 18;
    let end = from.clone().addScaledVector(dir, R);
    let hitE: Target | null = null;
    for (const e of this.foes) {
      if (!e.alive) continue;
      const c = e.center(_v2);
      const along = c.clone().sub(from).dot(dir);
      if (along < 0 || along > R) continue;
      const perp = c.clone().sub(from).addScaledVector(dir, -along).length();
      if (perp < e.radius + 0.55 && (!hitE || along < from.distanceTo(end))) { hitE = e; end = from.clone().addScaledVector(dir, along); }
    }
    // the beam meets the floor if it is angled down
    const fy = this.floorAt();
    if (!hitE && dir.y < -0.02) { const k = (from.y - fy) / -dir.y; if (k < R) end = from.clone().addScaledVector(dir, k); }
    this.lfx.beam(from, end, 0.32);
    this.lfx.scorchLine(from.clone().addScaledVector(dir, 1.5), end, fy);
    this.lfx.burst(end, hitE ? 1.2 : 1.0, 0.3);
    this.lfx.flare(from, 0.6, 0.1);
    kizaruReference.stopGroup(this, 'charge');
    kizaruReference.cue(this, 'lux_beam:1', { gain: .6 });
    g.shake(0.15); audio.laser(); audio.photon();
    if (hitE) this.strike(hitE, 9, 3, 1, 'heavy', dir.clone().setY(0).normalize(), 'heavy', 0.06, 0.3, true);
    else if (i === 0) this.lfx.addMarker(this.groundPoint(end.clone()), 8);
  }
  private throwMarkers() {
    const g = this.g, o = this.foe, fw = this.facing();
    const c = o && this.distTo(o) < 14 ? o.pos.clone() : this.pos.clone().addScaledVector(fw, 6);
    const d = o ? this.dirTo(o).clone() : fw.clone(), side = new THREE.Vector3(-d.z, 0, d.x);
    const pts = [c.clone().addScaledVector(side, 3.2).addScaledVector(d, 0.8), c.clone().addScaledVector(side, -3.2).addScaledVector(d, 0.8)];
    if (this.lfx.markers.length < 2) pts.push(c.clone().addScaledVector(d, 3.2));
    const hp = this.hand(_v).clone();
    pts.forEach((p, i) => {
      g.world.collide(p, 0.4); this.groundPoint(p);
      this.lfx.streak(hp, p.clone().setY(p.y + 1), 0.3, 0.25, 0xffe066, 0.06 + i * 0.02);
      this.later(0.07 + i * 0.02, () => this.lfx.addMarker(p, 10));
    });
    kizaruReference.cue(this, 'lux_marker:0');
    kizaruReference.cue(this, 'lux_marker:1', { gain: .35 });
    audio.photon(); audio.zap();
  }
  private spawnOrb() {
    const o = this.foe;
    const base = o ? o.pos.clone() : this.pos.clone().addScaledVector(this.facing(), 8);
    const to = base.add(_v.set(this.g.combatRange(-3.2, 3.2), 0, this.g.combatRange(-3.2, 3.2)));
    if (o && this.g.combatRandom() < 0.35) to.copy(o.pos).add(_v.set(o.vel.x, 0, o.vel.z).multiplyScalar(0.5));
    this.g.world.collide(to, 0.2); this.groundPoint(to);
    const from = this.hand(_v).clone();
    this.orbs.push({ pos: from, vel: new THREE.Vector3(this.g.combatRange(-3, 3), this.g.combatRange(14, 18), this.g.combatRange(-3, 3)), t: 0, to, fall: false, delay: this.g.combatRange(0.25, 0.45) });
    audio.zap();
  }
  private tickOrbs(dt: number) {
    if (dt <= 0) return;
    const g = this.g;
    for (const ob of [...this.orbs]) {
      ob.t += dt;
      const prev = ob.pos.clone();
      if (!ob.fall) { ob.pos.addScaledVector(ob.vel, dt); ob.vel.multiplyScalar(0.94); if (ob.t > ob.delay) { ob.fall = true; ob.vel.copy(ob.to).sub(ob.pos).normalize().multiplyScalar(34); } }
      else ob.pos.addScaledVector(ob.vel, dt);
      g.fx.glow.spawn(ob.pos.x, ob.pos.y, ob.pos.z, 0, 0, 0, 0.12, 0.16, 0xfff0a0, 0, 0, { hdr: 3 });
      if (ob.fall) this.lfx.streak(prev, ob.pos.clone(), 0.18, 0.08, 0xffd23a, 0, 0.6);
      if (ob.fall && (ob.pos.y <= ob.to.y + 0.15 || ob.t > 2)) {
        const c = ob.to;
        kizaruReference.cue(this, 'lux_rain:2', { gain: .25 });
        this.lfx.burst(c.clone().setY(c.y + 0.3), 0.8, 0.22); g.fx.scorch(c, 0.6, 0xffa020);
        for (const e of this.foes) if (e.alive && Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 1.4 + e.radius && Math.abs(e.pos.y - c.y) < 2) this.audioStrike('lux_rain', () => this.strike(e, 5, 1, 1, 'light', this.dirTo(e).clone(), 'light', 0.03, 0.15, true));
        this.orbs.splice(this.orbs.indexOf(ob), 1);
      }
    }
  }

  // ---------------- prism chain ----------------
  private setupPrism() {
    const o = this.foe;
    this.prismHops = []; this.prismIdx = 0; this.prismHit.clear();
    const c = o ? o.pos.clone() : this.pos.clone().addScaledVector(this.facing(), 4);
    // existing marks become anchor points; the rest of the star is improvised around the target
    const anchors = this.lfx.markers.filter((m) => Math.hypot(m.p.x - c.x, m.p.z - c.z) < 12).map((m) => m.p.clone());
    let a = Math.atan2(this.pos.x - c.x, this.pos.z - c.z);
    for (let i = 0; i < 6; i++) {
      a += Math.PI + (i % 2 ? 0.75 : -0.75);
      const r = 3.4;
      const p = anchors[i] && i < anchors.length ? anchors[i] : new THREE.Vector3(c.x + Math.sin(a) * r, c.y, c.z + Math.cos(a) * r);
      this.g.world.collide(p, 0.4); this.groundPoint(p);
      this.prismHops.push(p);
    }
    for (const m of [...this.lfx.markers]) if (Math.hypot(m.p.x - c.x, m.p.z - c.z) < 12) this.lfx.removeMarker(m, true);
    audio.lightCharge(0.3);
  }
  private tickPrism(t: number, dt: number) {
    const g = this.g, o = this.foe;
    const step = 0.12;
    const idx = Math.floor(t / step);
    this.lightBody = t < 0.82 ? 1 : this.lightBody;
    if (idx < this.prismHops.length && dt > 0) {
      const to = this.prismHops[idx];
      const k = THREE.MathUtils.clamp((t - idx * step) / 0.07, 0, 1);
      if (!this.fired.has('ph' + idx)) {
        this.fired.add('ph' + idx);
        kizaruReference.cue(this, 'lux_prism:1', { gain: .45 });
        const from = this.pos.clone();
        this.lfx.streak(from.clone().setY(from.y + 1.1), to.clone().setY(to.y + 1.1), 0.6, 0.6, idx % 2 ? 0xffe066 : 0xfff6c8, 0.06, 1.3);
        this.lastP.copy(from); audio.photon();
        if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); }
      }
      const want = _v.copy(this.lastP).lerp(to, easeIO(k));
      this.vel.x = (want.x - this.pos.x) / dt; this.vel.z = (want.z - this.pos.z) / dt;
      if (Math.random() < 0.7) g.fx.ghost(this.root, 0xffe9a0, 0.22, 0.4);
      if (o && o.alive && !this.prismHit.has('h' + idx) && segDist(o.pos, this.lastP, want) < o.radius + 0.9) {
        this.prismHit.add('h' + idx);
        const dir = _v2.set(to.x - this.lastP.x, 0, to.z - this.lastP.z).normalize().clone();
        this.strike(o, 7, 1, idx === this.prismHops.length - 1 ? 4 : 0.5, 'light', dir, 'heavy', 0.04, 0.25, true);
        this.lfx.flare(o.center(), 0.7, 0.12);
      }
    } else if (!this.fired.has('pend') && t >= 0.84) {
      this.fired.add('pend'); this.vel.x = 0; this.vel.z = 0;
      this.faceFoe();
      if (o && this.distTo(o) < 4.5) { this.accelT = 0.5; this.doHit({ t: 0, range: 4, arc: 80, dmg: 14, kb: 9, up: 4, react: 'knock', stop: 0.14, shake: 0.6, sfx: 'huge', vfx: 'flashkick', y: 1.2 }); }
    }
  }

  // ---------------- optical clones ----------------
  private getClone(i: number) {
    while (this.clones.length <= i) this.clones.push(new LightClone(this.g.scene, buildQuangToc));
    return this.clones[i];
  }
  private spawnClones() {
    const o = this.foe;
    const c = o ? o.pos.clone() : this.pos.clone().addScaledVector(this.facing(), 4);
    const a0 = Math.atan2(this.pos.x - c.x, this.pos.z - c.z);
    for (let i = 0; i < 3; i++) {
      const a = a0 + (i + 1) * (Math.PI * 2 / 4) + this.g.combatRange(-0.2, 0.2);
      const p = new THREE.Vector3(c.x + Math.sin(a) * 2.4, this.groundPoint(c.clone()).y, c.z + Math.cos(a) * 2.4);
      this.g.world.collide(p, 0.4);
      const cl = this.getClone(i);
      cl.root.visible = false;
      this.jobs.push({ c: cl, p, yaw: Math.atan2(c.x - p.x, c.z - p.z), t: -0.12 * i, hit: false, last: i === 2 });
      this.lfx.streak(this.pos.clone().setY(this.pos.y + 1.1), p.clone().setY(p.y + 1.1), 0.3, 0.3, 0xfff6c8, 0.05 + i * 0.03, 1);
    }
    audio.lightCharge(0.4);
  }
  private tickClones(dt: number) {
    const g = this.g;
    const keys = MOVES.lux_snap.keys, keysH = MOVES.lux_heel.keys;
    for (const j of [...this.jobs]) {
      j.t += dt;
      if (j.t < 0) continue;
      const cl = j.c;
      if (!cl.root.visible) { kizaruReference.cue(this, 'lux_clones:1', { gain: .5 }); cl.root.visible = true; cl.root.position.copy(j.p); cl.root.rotation.y = j.yaw; cl.rig.setTarget(QTT[1]); cl.rig.snap(); this.lfx.flare(j.p.clone().setY(j.p.y + 1.1), 0.7, 0.14); audio.photon(); }
      samplePose(j.last ? keysH : keys, j.t, cl.rig.tq, cl.rig.hipT);
      cl.rig.update(dt, 30);
      if (j.last) cl.root.rotation.y = j.yaw + Math.min(1, j.t / 0.22) * Math.PI * 2;
      cl.mat.opacity = (0.55 + Math.sin(g.time * 40) * 0.1) * Math.min(1, (0.5 - j.t) / 0.15);
      const o = this.foe;
      if (!j.hit && j.t >= (j.last ? 0.16 : 0.08)) {
        j.hit = true;
        const fp = cl.rig.j.footR.getWorldPosition(_v).clone();
        this.lfx.machCone(fp, _v2.set(Math.sin(j.yaw), 0, Math.cos(j.yaw)).clone(), 3, 0.8);
        if (o && o.alive && Math.abs(o.pos.y - j.p.y) < 2.5 && Math.hypot(o.pos.x - j.p.x, o.pos.z - j.p.z) < 3.6) this.audioStrike('lux_clones', () => this.strike(o, j.last ? 12 : 8, j.last ? 3 : 4, j.last ? 11 : 1, j.last ? 'launch' : 'heavy', _v2.set(Math.sin(j.yaw), 0, Math.cos(j.yaw)).clone(), 'heavy', 0.07, 0.35, true));
        audio.martialSwing(1.1);
      }
      if (j.t > 0.5) { kizaruReference.cue(this, 'lux_clones:3', { gain: .22 }); cl.root.visible = false; this.g.fx.sparks(j.p.clone().setY(j.p.y + 1), 8, 0xffe066, 6); this.jobs.splice(this.jobs.indexOf(j), 1); }
    }
  }

  // ---------------- nova ----------------
  private tickNova(t: number, prevT: number) {
    const g = this.g, o = this.foe;
    const hp = this.hand(_v).lerp(this.hand(_v2, 'L'), 0.5).clone();
    if (t < 0.78) {
      if (!this.novaCore) this.novaCore = this.lfx.shell(0xffd23a);
      const k = t / 0.78;
      this.novaCore.position.copy(hp); this.novaCore.scale.setScalar(0.15 + k * 0.45);
      this.lfx.gather(hp, 3, 2.8);
      g.post.warpKey('novac', hp, 1, 2 + k, 0.4 + k * 0.6, 0.1);
      this.lightBody = Math.max(this.lightBody, k * 0.7);
      if (prevT < 0.4 && t >= 0.4) this.lfx.flare(hp, 0.6, 0.15);
    } else if (!this.fired.has('nl')) {
      this.fired.add('nl'); kizaruReference.stopGroup(this, 'charge'); kizaruReference.cue(this, 'lux_nova:1', { group: 'charge', duration: .2, gain: .5 });
      const at = o ? o.pos.clone().add(_v.set(o.vel.x, 0, o.vel.z).multiplyScalar(0.3)) : this.pos.clone().addScaledVector(this.facing(), 8);
      g.world.collide(at, 0.3); this.groundPoint(at);
      this.novaAt = at; this.novaT = 0.2;
      this.lfx.streak(hp, at.clone().setY(at.y + 1), 0.8, 0.3, 0xffd23a, 0.08, 1.2);
      g.fx.ring(at, 4.4, 0xffd23a, 0.3); g.damageNumber(at.clone().setY(at.y + 3), 0, 'info', 'HẰNG TINH!');
      if (this.novaCore) { this.novaCore.position.copy(at).setY(at.y + 1); }
      audio.photon();
    }
  }
  private killNova() { if (this.novaCore) { this.lfx.disposeObj(this.novaCore); this.novaCore = null; } this.novaAt = null; this.novaT = 0; }
  private tickNovaWorld(dt: number) {
    if (!this.novaAt) return;
    const g = this.g;
    this.novaT -= dt;
    if (this.novaCore) this.novaCore.scale.setScalar(0.6 + (0.2 - Math.max(0, this.novaT)) * 8);
    if (this.novaT <= 0) {
      const c = this.novaAt.clone();
      this.killNova();
      this.lfx.burst(c.clone().setY(c.y + 1), 4.4, 0.6); this.lfx.machCone(c.clone().setY(c.y + 0.2), new THREE.Vector3(0, 1, 0), 5, 1.6);
      for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28; this.lfx.scorchLine(c, c.clone().add(_v.set(Math.cos(a) * 4.6, 0, Math.sin(a) * 4.6)), c.y); }
      g.post.impactFrame(0.08, 0xfff0b8); g.flash(0.6); g.shake(0.9); g.slowmo(0.35, 0.4); g.post.punch(0.9, 0.7, c.clone().setY(c.y + 1), g.camera);
      if (!g.tower) g.world.deform(c.x, c.z, 4.4, 0.3, 2.5, 'dent');
      kizaruReference.stopGroup(this, 'charge');
      kizaruReference.cue(this, 'lux_nova:2', { gain: .85 });
      kizaruReference.cue(this, 'lux_nova:3', { gain: .35 });
      audio.lightBurst(1.6); audio.explode(1.8);
      for (const e of this.foes) if (e.alive && Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 4.4 + e.radius && Math.abs(e.pos.y - c.y) < 3) this.audioStrike('lux_nova', () => this.strike(e, 30, 6, 13, 'launch', this.dirTo(e).clone(), 'huge', 0.16, 1.0, true));
    }
  }

  // ---------------- AI-readable threats ----------------
  threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    if (this.beamAim) {
      const rx = px.x - this.pos.x, rz = px.z - this.pos.z, along = rx * this.beamAim.dir.x + rz * this.beamAim.dir.z;
      if (along > 0 && along < 18 && Math.abs(rx * this.beamAim.dir.z - rz * this.beamAim.dir.x) < 1.5) best = Math.min(best, Math.max(0.05, this.beamAim.t));
    }
    if (this.novaAt && Math.hypot(px.x - this.novaAt.x, px.z - this.novaAt.z) < 5.2) best = Math.min(best, Math.max(0.05, this.novaT));
    for (const ob of this.orbs) if (ob.fall && Math.hypot(px.x - ob.to.x, px.z - ob.to.z) < 1.6) best = Math.min(best, Math.max(0.05, (ob.pos.y - ob.to.y) / 34));
    for (const j of this.jobs) if (!j.hit && Math.hypot(px.x - j.p.x, px.z - j.p.z) < 3.4) best = Math.min(best, Math.max(0.05, 0.08 - j.t));
    return best;
  }

  // ---------------- per-frame ----------------
  update(dt: number) {
    if (this.state !== 'attack' && this.state !== 'ult') { kizaruReference.stopGroup(this, 'charge'); kizaruReference.stopGroup(this, 'barrage'); }
    const wasGrounded = this.grounded, wasDodge = this.state === 'dodge';
    super.update(dt);
    if (wasGrounded && !this.grounded && this.vel.y > 0) kizaruReference.cue(this, 'locomotion:4', { gain: .3 });
    if (!wasGrounded && this.grounded && this.move?.id !== 'lux_meteor') kizaruReference.cue(this, 'locomotion:5', { gain: .4 });
    if (wasDodge && this.state !== 'dodge') kizaruReference.cue(this, 'locomotion:3', { gain: .35 });
    const g = this.g;
    for (let i = this.pending.length - 1; i >= 0; i--) { const p = this.pending[i]; p.t -= dt; if (p.t <= 0) { this.pending.splice(i, 1); p.fn(); } }
    this.lfx.update(dt);
    this.tickOrbs(dt); this.tickClones(dt); this.tickNovaWorld(dt);
    if (dt > 0) {
      this.accelT = Math.max(0, this.accelT - dt);
      const sp = Math.hypot(this.vel.x, this.vel.z);
      this.momentum += (Math.min(60, sp) - this.momentum) * Math.min(1, dt * (sp > this.momentum ? 12 : 3));
      const moved = Math.hypot(this.pos.x - this.lastP.x, this.pos.z - this.lastP.z);
      if (this.state !== 'ult' && sp > 9) this.photon = Math.min(100, this.photon + Math.min(2, moved) * 1.3);
      if (this.state !== 'dodge' && this.state !== 'attack') this.lastP.copy(this.pos);
      if (this.state !== 'dead' && this.state !== 'ult') this.photon = Math.min(100, this.photon + dt * 2.2);
      // sprinting turns him into a streak of light
      if (this.sprinting) {
        this.lightBody = Math.max(this.lightBody, 0.55);
        this.sprintT -= dt;
        if (this.sprintT <= 0) { this.sprintT = 0.05; this.lfx.streak(this.sprintP.clone().setY(this.pos.y + 1.0), this.pos.clone().setY(this.pos.y + 1.0), 0.35, 0.25, 0xffd23a, 0, 0.8); this.sprintP.copy(this.pos); }
        if (Math.random() < dt * 20) g.fx.ghost(this.root, 0xffe9a0, 0.18, 0.3);
      } else this.sprintP.copy(this.pos);
    }
    if (this.alive) kizaruReference.travel(this, (this.sprinting || this.state === 'dodge' || (this.lightBody > .8 && this.state === 'attack')) && Math.hypot(this.vel.x, this.vel.z) > 9);
    else kizaruReference.stopGroup(this);
    this.updateBody(dt);
  }
  private applyLightBody(k: number, force = false) {
    if (k < 0.01 && !this.lbApplied && !force) return;
    if (this.hitFlashT > 0 && !force) return;
    this.flashMats.forEach((m, i) => { m.emissive.copy(this.origE[i]).lerp(GOLD_E, Math.min(1, k)).multiplyScalar(1 + k * 1.2); });
    this.lbApplied = k >= 0.01;
  }
  private updateBody(dt: number) {
    const g = this.g, t = g.time;
    this.lightBody = Math.max(this.state === 'ult' && this.ultT > 1.0 ? 1 : 0, this.lightBody - dt * 4);
    this.applyLightBody(this.lightBody);
    const pk = this.photon / 100, acc = this.accelT > 0 ? 1 : 0;
    for (const mt of this.trimMats) mt.emissive.setRGB(0.75, 0.55, 0.1).multiplyScalar(0.7 + pk * 1.0 + acc * 1.4 + this.lightBody * 1.5);
    (this.qm.lens.material as THREE.MeshToonMaterial).emissive.setHSL((t * 0.25) % 1, 0.9, 0.45 + this.lightBody * 0.3);
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.qm.coatTails.forEach((c, i) => { c.rotation.x = 0.08 + Math.min(1.25, sp * 0.06) + Math.sin(t * (2 + sp * 0.4) + i * 1.7) * (0.04 + Math.min(0.15, sp * 0.01)); c.rotation.z = (i ? -1 : 1) * (0.04 + Math.sin(t * 1.6 + i) * 0.03); });
    this.m.aura.userData.noGhost = true;
    if (dt <= 0 || this.state === 'dead') return;
    // drifting photon motes; brighter with the gauge
    if (Math.random() < dt * (3 + pk * 6 + acc * 10)) {
      const a = rnd(0, 6.28);
      g.fx.glow.spawn(this.pos.x + Math.cos(a) * 0.5, this.pos.y + rnd(0.2, 2), this.pos.z + Math.sin(a) * 0.5, 0, rnd(0.4, 1.2), 0, rnd(0.4, 0.8), rnd(0.03, 0.05), acc ? 0xffffff : 0xffe066, 0, 1, { hdr: 2.4 });
    }
    if (acc && Math.random() < dt * 12) { const f = this.foot(_v); g.fx.glow.spawn(f.x, f.y, f.z, rnd(-0.5, 0.5), rnd(0, 1), rnd(-0.5, 0.5), 0.25, 0.06, 0xffffff, 0, 1, { hdr: 3 }); }
  }

  // ---------------- Ōgi: Bách Quang Thiên Võng ----------------
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.dropBlade();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear(); this.ultPts = []; this.ultFil = [];
    const o = this.cinematicTarget();
    this.ultOpp = o && o.alive ? o : null;
    if (o) {
      this.ultHold.take(o);
      const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z);
    }
    g.callout(...ULTIMATES.quangtoc, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Bách Quang Thiên Võng');
    g.cineShot('qtUlt', this);
    g.say2(this, 'Đừng chớp mắt nhé... à mà, chớp cũng chẳng kịp đâu.');
    kizaruReference.speak(this);
    kizaruReference.cue(this, 'ultimate_f:0', { group: 'charge', duration: 1.3 });
    audio.gong(); audio.lightCharge(1.2);
  }
  updateUlt(dt: number): Pose {
    const g = this.g, o = this.ultOpp;
    this.ultT += dt;
    const t = this.ultT;
    const T1 = 1.3, T2 = 3.0, END = 3.7, N = 14;
    let pose: Pose = merge(torso(0.3, -0.1), L_STAND, QA_SNAP);
    if (t < T1) {
      const chest = this.m.rig.j.chest.getWorldPosition(_v).clone();
      this.lfx.gather(chest, 4, 3.2);
      g.post.warpKey('qtult', chest, 1, 3, 0.4 + t * 0.4, 0.12);
      this.lightBody = Math.min(1, t / T1);
      if (t > 1.05 && !this.fired.has('snap')) { this.fired.add('snap'); kizaruReference.cue(this, 'ultimate_f:1', { gain: .45 }); this.lfx.flare(this.hand(_v2).clone(), 1.4, 0.2); audio.photon(); }
    } else if (t < END) {
      if (!this.fired.has('go')) {
        this.fired.add('go');
        kizaruReference.stopGroup(this, 'charge');
        kizaruReference.cue(this, 'ultimate_f:2', { gain: .45 });
        kizaruReference.cue(this, 'ultimate_f:3', { group: 'barrage', duration: 1.7, gain: .6 });
        g.cineShot('qtUltEnd', this); g.flash(0.5); audio.lightBurst(1);
        this.root.visible = false;
        const c = o ? o.pos.clone() : this.pos.clone().addScaledVector(this.facing(), 5);
        // points on a dome around the target; consecutive points sit on opposite sides so every zip crosses it
        let a = Math.atan2(this.pos.x - c.x, this.pos.z - c.z);
        this.ultPts = [this.pos.clone().setY(this.ultBaseY + 1.1)];
        for (let i = 0; i < N; i++) { a += Math.PI + this.g.combatRange(-0.6, 0.6); this.ultPts.push(new THREE.Vector3(c.x + Math.sin(a) * 4.2, this.ultBaseY + this.g.combatRange(0.4, 3.6), c.z + Math.cos(a) * 4.2)); }
      }
      if (t < T2) {
        const n = Math.min(N, Math.floor((t - T1) / 0.1) + 1);
        while (this.ultIdx < n) {
          const a = this.ultPts[this.ultIdx], b = this.ultPts[this.ultIdx + 1];
          this.ultIdx++;
          this.lfx.streak(a, b, 0.9, 0.3, 0xfff6c8, 0.05, 1.3);
          this.ultFil.push(this.lfx.filament(a, b, 0.22, END - t + 0.1));
          this.lfx.flare(b, 0.5, 0.1);
          if (o && o.alive) { this.strike(o, 3, 0, 0, 'light', b.clone().sub(a).setY(0).normalize(), 'light', 0.01, 0.15, true); this.lfx.flare(o.center(), 0.5, 0.08); }
          g.shake(0.15); audio.photon();
        }
      } else if (!this.fired.has('det')) {
        this.fired.add('det'); kizaruReference.stopGroup(this, 'barrage');
        kizaruReference.cue(this, 'ultimate_f:4', { gain: .85 }); kizaruReference.cue(this, 'ultimate_f:5', { gain: .3 });
        const c = o ? o.pos.clone() : this.ultPts[0];
        this.lfx.burst(c.clone().setY(this.ultBaseY + 1.2), 6, 0.8);
        for (let i = 0; i < 5; i++) this.lfx.machCone(c.clone().setY(this.ultBaseY + 0.4), new THREE.Vector3(Math.cos(i * 1.26), 0.6, Math.sin(i * 1.26)).normalize(), 3, 1.4);
        for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28; this.lfx.scorchLine(c, c.clone().add(_v.set(Math.cos(a) * 6, 0, Math.sin(a) * 6)), this.ultBaseY); }
        g.post.impactFrame(0.12, 0xfff0b8); g.flash(1); g.slowmo(0.2, 1.1); g.shake(1.2); g.post.punch(1.2, 1, c.clone().setY(this.ultBaseY + 1), g.camera);
        audio.lightBurst(2); audio.boom(); audio.thunder();
        // re-form on the ground beside the target, braking
        const last = this.ultPts[this.ultPts.length - 1];
        if (!g.tower) { this.pos.set(last.x, this.ultBaseY, last.z); this.collideTerrain(); }
        this.root.visible = true; this.lfx.flare(this.pos.clone().setY(this.pos.y + 1.1), 1, 0.2);
        if (o) {
          const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z);
          this.ultHold.release(o);
          this.strike(o, 55, 10, 14, 'launch', d.clone(), 'huge', 0.04, 0.6, true);
        }
      }
      if (t >= T2) pose = POSE_BRAKE;
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear(); this.root.visible = true;
      this.ultHold.clear(); this.ultOpp = null;
      this.photon = 70; this.accelT = 0.6;
    }
    return pose;
  }
}
