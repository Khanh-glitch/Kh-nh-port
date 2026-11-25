import { sufferHit, sufferPose, type SufferKind } from './suffering';
import * as THREE from 'three';
import type { Game } from '../game';
import type { Player, Target } from '../player';
import { samplePose, type Pose } from '../rig';
import { merge, torso, L_STANCE, L_LUNGE, L_LUNGE_R, L_WIDE, L_CROUCH, L_TUCK, L_AIR, L_STAND, L_KICKBACK, A_GUARD_R, A_GUARD_L, A_HIGH_R, A_HIGH_L, A_BACK_R, A_BACK_L, A_LOW_R, A_LOW_L, A_THRUST_R, A_THRUST_L, A_THRUST_PREP_R, A_CROSS, A_OUT, POSE_HURT, POSE_DOWN, POSE_SHEATHE } from '../poses';
import { ArtVFX } from './vfx';
import { createArtSfx, type ArtSfx } from './sfx';
import { combatSfx } from '../combatSfx';
import type { CharId } from '../roster';
import { OPENERS, pulse, source, type OpenerAnchor } from './opener';
import { cover, joint, stageFloor } from './blocking';

// ------------------------------------------------------------------ pose vocabulary
export const P: Record<string, Pose> = {
  ready: merge(torso(0.25, 0.12), L_STANCE, A_GUARD_R, A_GUARD_L),
  charge: merge(torso(0, 0.25), L_WIDE, { armR: [0.3, 0, -0.9], armL: [0.3, 0, 0.9], elbowR: [-0.6, 0, 0], elbowL: [-0.6, 0, 0], P: [0, -0.25, 0] }),
  cast: merge(torso(0, -0.25), L_WIDE, A_HIGH_R, A_HIGH_L),
  castOne: merge(torso(0.2, -0.1), L_STANCE, A_HIGH_R, A_GUARD_L),
  point: merge(torso(-0.3, 0.05), L_STANCE, A_THRUST_R, A_GUARD_L),
  palm: merge(torso(-0.4, 0.15), L_LUNGE, A_THRUST_R, A_THRUST_L),
  punchR: merge(torso(-0.6, 0.18), L_LUNGE, A_THRUST_R, A_GUARD_L),
  punchL: merge(torso(0.6, 0.18), L_LUNGE_R, A_THRUST_L, A_GUARD_R),
  prepR: merge(torso(0.7, 0.1), L_STANCE, A_THRUST_PREP_R, A_GUARD_L),
  upper: merge(torso(-0.5, -0.3), L_LUNGE, A_HIGH_R, A_GUARD_L),
  kickR: merge(torso(0.2, -0.25), { thighR: [-1.7, 0, -0.1], kneeR: [0.15, 0, 0], footR: [0.4, 0, 0], thighL: [0.1, 0, 0.05], kneeL: [0.2, 0, 0] }, A_OUT),
  kickHigh: merge(torso(0.3, -0.45), { thighR: [-2.4, 0, -0.2], kneeR: [0.05, 0, 0], thighL: [0.15, 0, 0.05], kneeL: [0.25, 0, 0] }, A_BACK_R, A_BACK_L),
  slashHigh: merge(torso(0.5, -0.2), L_STANCE, A_HIGH_R, A_HIGH_L),
  slashDown: merge(torso(-0.4, 0.45), L_LUNGE, A_LOW_R, A_LOW_L),
  slashSide: merge(torso(-0.9, 0.15), L_LUNGE, { armR: [-1.4, -0.9, -0.3], elbowR: [-0.1, 0, 0], handR: [1.4, 0, 0] }, A_BACK_L),
  slashBack: merge(torso(0.9, 0.15), L_LUNGE_R, { armR: [-1.2, 1.2, -0.5], elbowR: [-0.2, 0, 0] }, A_GUARD_L),
  thrust: merge(torso(-0.2, 0.3), L_LUNGE, A_THRUST_R, A_BACK_L),
  throwBack: merge(torso(0.8, -0.1), L_KICKBACK, A_BACK_R, { armL: [-1.3, 0, 0.3] }),
  throwFwd: merge(torso(-0.7, 0.25), L_LUNGE, A_THRUST_R, A_BACK_L),
  slam: merge(torso(0, 0.5), L_CROUCH, A_LOW_R, A_LOW_L),
  land: merge(torso(0.2, 0.55), L_CROUCH, { armR: [-0.4, 0, -0.9], armL: [0.6, 0, 0.6], elbowR: [-0.3, 0, 0] }),
  kneel: merge(torso(0, 0.3), { thighL: [-1.5, 0, 0.1], kneeL: [1.5, 0, 0], thighR: [0.1, 0, -0.1], kneeR: [1.9, 0, 0], footR: [-0.3, 0, 0], P: [0, -0.55, 0] }, A_GUARD_R, A_GUARD_L),
  air: merge(torso(0, 0.1), L_TUCK, A_CROSS),
  airSpread: merge(torso(0, -0.3), L_AIR, A_OUT),
  dive: merge(torso(0, 0.9), L_AIR, A_HIGH_R, A_HIGH_L),
  spin: merge(torso(1.4, 0.1), L_WIDE, A_OUT),
  guard: merge(torso(0, 0.1), L_STANCE, A_CROSS),
  cross: merge(torso(0, 0.05), L_STAND, A_CROSS),
  sheathe: POSE_SHEATHE,
  stand: merge(torso(0, 0), L_STAND, { armR: [0.1, 0, -0.15], armL: [0.1, 0, 0.15] }),
  meditate: merge(torso(0, 0), { thighL: [-1.4, 0.6, 0.9], kneeL: [2.2, 0, 0], thighR: [-1.4, -0.6, -0.9], kneeR: [2.2, 0, 0], P: [0, -0.5, 0] }, { armR: [-0.6, 0.5, -0.2], elbowR: [-1.4, 0, 0], armL: [-0.6, -0.5, 0.2], elbowL: [-1.4, 0, 0] }),
  hurt: POSE_HURT,
  float: merge(torso(0, -0.5), { hips: [-0.4, 0, 0], thighL: [-0.3, 0, 0.2], thighR: [-0.1, 0, -0.2], kneeL: [0.6, 0, 0], kneeR: [0.4, 0, 0], armR: [0.3, 0, -1.1], armL: [0.3, 0, 1.1], head: [-0.5, 0, 0] }),
  bound: merge(torso(0, 0), L_STAND, { armR: [0.15, 0, -0.05], armL: [0.15, 0, 0.05], elbowR: [-0.2, 0, 0], elbowL: [-0.2, 0, 0], head: [-0.3, 0, 0] }),
  down: POSE_DOWN,
  armsWide: merge(torso(0, -0.35), L_WIDE, A_OUT),
  lean: merge(torso(0.3, 0.6), L_LUNGE, A_BACK_R, A_BACK_L),
};

// ------------------------------------------------------------------ definitions
export type TriggerKind = 'rush' | 'shot' | 'field' | 'grab' | 'dive' | 'mark';
export interface Trigger { kind: TriggerKind; range: number; speed?: number; radius?: number; time?: number }
export type ArtStyle = 'speed' | 'power' | 'space' | 'magic' | 'tech' | 'weapon';
export interface ArtDef {
  id: string; name: string; vi: string; quote?: string; style: ArtStyle;
  trigger: Trigger; dmg: number; dur: number;
  /** Optional per-cast duration for native-R relay compositions. */
  sceneDuration?: (s: ArtScene) => number;
  col: [number, number, number];
  motif: { notes: number[]; base: number; type: OscillatorType };
  /** Optional windup staging. For field/mark, also called during travel. */
  startup?: (s: ArtScene, k: number) => void;
  /** Cosmetic shot root; the director still owns the projectile's path and hit test. */
  shotProp?: (s: ArtScene, pos: () => V, dir: () => V) => THREE.Object3D | null;
  travelFx?: (s: ArtScene, dt: number) => void;
  /** Default scene seconds to hold a confirmed KO, when the script does not specify a cue. */
  koEcho?: number;
  /** The timeline provides the finish audio, contact FX and camera impulse. */
  authoredFinish?: boolean;
  /** Own the finish accents (keep the stock impact clock). Any KO echo is presentation time, not team recovery time. */
  authoredResolution?: boolean;
  /** The Art supplies its own hit particles/sounds. Keep all contact accounting and clocks. */
  authoredHitFx?: boolean;
  /** An individual Art may charge a different hand than its team opener. */
  tellAnchor?: OpenerAnchor;
  /** Optional rate of the confirmed scene. The simulation and status clocks
   * advance together; telegraph, whiff and the network round clock do not use it. */
  sceneStep?: (sceneTime: number, dt: number) => number;
  script: (s: ArtScene) => void;
  /** Optional late simulation sample (after Team has recorded prevHp, before FX updates). */
  afterStep?: (s: ArtScene, dt: number) => void;
  /** Renderer-only layer sampled from confirmed scene time. No combat callbacks. */
  paint?: (s: ArtScene) => void;
}
export interface TeamArtDef extends ArtDef { members: CharId[][]; desc: string; strict?: boolean; reserveOrder?: boolean }

type V = THREE.Vector3;
type Vf = V | (() => V);
type Dial = number | (() => number);
export interface Shot { pos: Vf; look: Vf; fov?: Dial; blend?: number; roll?: Dial; matchedLens?: boolean }
const val = <T>(v: T | (() => T)): T => (typeof v === 'function' ? (v as () => T)() : v);

/** per-execution context handed to scripts */
export class ArtScene {
  t = 0; dt = 0; prevT = -1;
  readonly vfx: ArtVFX; readonly sfx: ArtSfx;
  /** caster→victim ground direction at capture, its right vector, and the captured victim anchor */
  fwd = new THREE.Vector3(0, 0, 1); right = new THREE.Vector3(1, 0, 0); origin = new THREE.Vector3(); start = new THREE.Vector3();
  dealt = 0; finished = false;
  koEchoUntil = 0;
  vars: Record<string, unknown> = {};
  private restorers: (() => void)[] = [];
  private victimStockPose: Pose | undefined;
  /** Temporary cosmetic props are restored on hit, whiff, KO, rematch or leave. */
  onExit(restore: () => void) { this.restorers.push(restore); }
  restore() {
    combatSfx.stop(this);
    for (const fn of this.restorers.splice(0).reverse()) {
      try { fn(); } catch (e) { console.warn('art restore error', this.def.id, e); }
    }
  }
  get full() { return this.g.post.cinematic; }
  constructor(public g: Game, public c: Player, public v: Player, public def: ArtDef, public mates: Player[], private dir: ArtDirector) { this.vfx = dir.vfx; this.sfx = createArtSfx(this,c.char); }
  get k() { return this.t / this.def.dur; }
  get col() { return this.def.col; }
  /** fire once when the timeline crosses `time` */
  at(time: number, fn: () => void) { if (this.prevT < time && this.t >= time) fn(); }
  /** continuous segment with normalised u */
  span(t0: number, t1: number, fn: (u: number) => void) { if (this.t >= t0 && this.prevT < t1) fn(THREE.MathUtils.clamp((this.t - t0) / (t1 - t0), 0, 1)); }
  every(t0: number, t1: number, gap: number, fn: (i: number) => void) {
    if (this.t < t0 || this.prevT >= t1) return;
    const a = Math.floor((this.prevT - t0) / gap), b = Math.floor((Math.min(this.t, t1) - t0) / gap);
    for (let i = Math.max(0, a + 1); i <= b; i++) fn(i);
  }
  cam(s: Shot) { this.dir.setShot(s); }
  // ---- point helpers (relative to captured frame) ----
  /** point at victim anchor + fwd*f + right*r + up*u */
  rel(f: number, r: number, u: number, base: V = this.origin) { return base.clone().addScaledVector(this.fwd, f).addScaledVector(this.right, r).setY(base.y + u); }
  cpos(u = 1) { return this.c.pos.clone().setY(this.c.pos.y + u); }
  vpos(u = 1) { return this.v.pos.clone().setY(this.v.pos.y + u); }
  // ---- camera builders ----
  orbit(center: Vf, radius: number, height: number, a0: number, speed: number, fov = 50, blend = 0.35) {
    const t0 = this.t;
    this.cam({ pos: () => { const c = val(center), a = a0 + (this.t - t0) * speed, yaw = Math.atan2(this.fwd.x, this.fwd.z) + a; return new THREE.Vector3(c.x + Math.sin(yaw) * radius, c.y + height, c.z + Math.cos(yaw) * radius); }, look: () => val(center), fov, blend });
  }
  over(from: () => V, to: () => V, back = 4, side = 1.4, up = 1.4, fov = 48, blend = 0.3) {
    this.cam({ pos: () => { const a = from(), b = to(), d = b.clone().sub(a).setY(0).normalize(), r = new THREE.Vector3(d.z, 0, -d.x); return a.clone().addScaledVector(d, -back).addScaledVector(r, side).setY(a.y + up); }, look: () => to().clone().lerp(from(), 0.25), fov, blend });
  }
  wide(center: Vf, dist: number, height: number, yawOff: number, fov = 52, blend = 0.4) {
    this.cam({ pos: () => { const c = val(center), yaw = Math.atan2(this.fwd.x, this.fwd.z) + yawOff; return new THREE.Vector3(c.x + Math.sin(yaw) * dist, c.y + height, c.z + Math.cos(yaw) * dist); }, look: center, fov, blend });
  }
  low(subject: Vf, dist: number, yawOff: number, fov = 44, blend = 0.25) {
    this.cam({ pos: () => { const c = val(subject), yaw = Math.atan2(this.fwd.x, this.fwd.z) + yawOff; return new THREE.Vector3(c.x + Math.sin(yaw) * dist, 0.7, c.z + Math.cos(yaw) * dist); }, look: () => val(subject).clone().setY(val(subject).y + 1.5), fov, blend });
  }
  top(center: Vf, h: number, fov = 55, blend = 0.4) {
    this.cam({ pos: () => val(center).clone().add(new THREE.Vector3(this.fwd.x * -2, h, this.fwd.z * -2)), look: center, fov, blend });
  }
  // ---- actor control ----
  pose(p: Player, pose: Pose, snap = false) {
    const stock = p === this.v && (pose === P.hurt || pose === P.float || pose === P.bound);
    if (p === this.v) this.victimStockPose = stock ? pose : undefined;
    if (stock && p.alive && this.mates.length && sufferPose(this, pose === P.float)) {
      this.victimStockPose = pose; return;
    }
    p.m.rig.setTarget(pose); if (snap) p.m.rig.snap();
  }
  refreshSuffering() {
    const pose = this.victimStockPose;
    if (pose && this.v.alive && this.mates.length) {
      sufferPose(this, pose === P.float); this.victimStockPose = pose;
    }
  }
  react(kind: SufferKind) { sufferHit(this, kind); }
  animate(p: Player, keys: [number, Pose][], time: number, snap = false) {
    if (p === this.v) this.victimStockPose = undefined;
    const r = p.rig;
    samplePose(keys, time, r.tq, r.hipT);
    if (snap) r.snap();
  }
  place(p: Player, at: V, face?: V) {
    p.pos.copy(at); p.pos.y = Math.max(0, at.y);
    const lim = this.g.world.limit - 0.8, r = Math.hypot(p.pos.x, p.pos.z); if (r > lim) { p.pos.x *= lim / r; p.pos.z *= lim / r; }
    if (face) this.face(p, face);
  }
  face(p: Player, at: V) { const yaw = Math.atan2(at.x - p.pos.x, at.z - p.pos.z); p.yaw = yaw; p.root.rotation.y = yaw; }
  glide(p: Player, to: V, rate: number) { const lim = this.g.world.limit - 0.8; p.pos.lerp(to, Math.min(1, rate * this.dt)); const r = Math.hypot(p.pos.x, p.pos.z); if (r > lim) { p.pos.x *= lim / r; p.pos.z *= lim / r; } p.pos.y = Math.max(0, p.pos.y); }
  show(p: Player, on: boolean, puff = true) {
    if (puff) { this.g.fx.smoke(p.pos.clone().setY(p.pos.y + 0.8), 6, 0xe8e0d0, 1.6, 0.6); this.g.fx.ring(p.pos, 1.4, 0xffffff, 0.3); }
    p.setVisible(on);
  }
  afterimage(p: Player, col: number, life = 0.35) { this.g.fx.ghost(p.root, col, life, 0.55); }
  // ---- combat ----
  /** fraction of the art's total damage; non-lethal until the finisher. */
  hit(frac: number, o: { power?: number; sfx?: 'light' | 'heavy' | 'huge'; at?: V; target?: Player; stop?: number; flash?: number } = {}) {
    const tgt = o.target ?? this.v;
    if (!tgt.alive) return;
    if (this.mates.length && tgt === this.v && !this.vars.reactionAuthored) sufferHit(this, this.c.char === 'thor' ? 'shock' : 'crush');
    const amount = Math.max(1, Math.round(this.def.dmg * frac * this.c.dmgOut * tgt.vulnMul));
    const d = Math.max(0, Math.min(amount, Math.ceil(tgt.hp) - 1));
    this.dealt += frac;
    if (d <= 0) return;
    tgt.hp -= d;
    if (o.flash !== 0) tgt.hitFlashT = o.flash ?? .12;
    const dir = tgt.pos.clone().sub(this.c.pos).setY(0); if (dir.lengthSq() < 1e-4) dir.copy(this.fwd);
    this.g.onHit(tgt, d, o.sfx ?? 'heavy', o.stop ?? .035, 0.25 * (o.power ?? 1), 'art', this.c, dir.normalize());
  }
  finish(o: { kb?: number; up?: number; dir?: V; koEchoUntil?: number } = {}) {
    if (this.finished) return;
    // Optional authored echo *after* the lethal damage. Bound it to the scene
    // and half a game second; a downed slot cannot take inputs or receive hits.
    this.koEchoUntil = Math.min(o.koEchoUntil ?? (this.def.koEcho ? this.t + this.def.koEcho : 0), this.t + .5, this.def.dur);
    this.dir.finish(this, o);
  }
  slow(scale: number, dur: number) { this.g.slowScale = scale; this.g.slowT = dur; }
  stop(dur: number) { this.g.hitstopT = Math.max(this.g.hitstopT, dur); }
  flash(a = 0.6) { this.g.flash(Math.min(a, this.full ? .26 : .17)); }
  shake(a = 0.6) { this.g.shake(a); }
  grade(col: number, amt: number) { this.g.post.setGrade(col, amt); }
  say(text: string) { this.g.say2(this.c, text); }
}

type Phase = 'idle' | 'windup' | 'travel' | 'cine' | 'whiff' | 'outro';
export type ArtOutcome = 'hit' | 'miss' | 'interrupted';
export interface ArtRun { def: ArtDef; caster: Player; victim: Player; mates: Player[]; team: boolean }

/**
 * Drives one Ultimate Art at a time:
 *   windup (telegraph, 0.45 s) → travel (dodgeable trigger) → cine (scripted cinematic)
 *   → outro (camera hands back over 0.55 s) or whiff (punishable recovery).
 */
export class ArtDirector {
  readonly vfx: ArtVFX;
  phase: Phase = 'idle';
  run: ArtRun | null = null;
  scene: ArtScene | null = null;
  private pt = 0; private travelObj: THREE.Object3D | null = null;
  private tp = new THREE.Vector3(); private tv = new THREE.Vector3(); private markAt = new THREE.Vector3();
  private shot: Shot | null = null; private camPos = new THREE.Vector3(); private camLook = new THREE.Vector3();
  private camFov = 50; private camRoll = 0; private camW = 0; private blend = 0.3;
  onEnd?: (run: ArtRun, outcome: ArtOutcome) => void;
  constructor(private g: Game) { this.vfx = new ArtVFX(g); }
  get busy() { return this.phase !== 'idle'; }
  hasAuthoredImpact(by: Player, target: Target) {
    return this.phase === 'cine' && this.scene?.finished && this.run?.caster === by && this.run.victim === target && this.run.def.authoredFinish;
  }
  ownsHitFx(by: Player, target: Target) {
    return this.phase === 'cine' && !!this.run?.def.authoredHitFx && this.run.caster === by && this.run.victim === target;
  }
  ownsFinishFx(by: Player, target: Target) {
    return this.phase === 'cine' && !!this.scene?.finished && !!this.run?.def.authoredResolution && this.run.caster === by && this.run.victim === target;
  }
  get cinematic() { return this.phase === 'cine' || this.phase === 'outro'; }
  stepClock(dt: number) { return this.phase === 'cine' && this.scene ? this.scene.def.sceneStep?.(this.scene.t, dt) ?? dt : dt; }
  afterStep(dt: number) {
    if (dt > 0 && this.phase === 'cine' && this.scene) this.scene.def.afterStep?.(this.scene, dt);
  }
  get cameraWeight() { return THREE.MathUtils.smoothstep(this.camW, 0, 1); }

  start(def: ArtDef, caster: Player, victim: Player, mates: Player[] = [], team = false) {
    if (this.busy || !caster.alive || !victim.alive) return false;
    const g = this.g;
    this.run = { def, caster, victim, mates, team };
    this.phase = 'windup'; this.pt = 0;
    g.shot = null; caster.buffer = null; caster.chargeAtk = caster.chargeSkl = 0;
    caster.frozen = true; caster.move = null; caster.vel.set(0, 0, 0); caster.invulnT = 99; caster.state = 'move';
    const s = this.scene = new ArtScene(g, caster, victim, def, mates, this);
    s.start.copy(caster.pos);
    s.fwd.copy(victim.pos).sub(caster.pos).setY(0); if (s.fwd.lengthSq() < 1e-4) caster.facing(s.fwd); s.fwd.normalize();
    s.right.set(s.fwd.z, 0, -s.fwd.x);
    s.face(caster, victim.pos);
    const cue = OPENERS[caster.char];
    s.pose(caster, P[cue.load]);
    // telegraph: banner + sting + ground sigil + brief world hush so the opponent can read it
    g.callout(def.name, def.vi, 'ult', caster === g.player ? 'p' : 'b');
    s.sfx.activate(team); s.sfx.motif(def.motif.notes, def.motif.base, def.motif.type, 0.08, 0.1);
    this.vfx.glyph(stageFloor(caster.pos), team ? 2.65 : 1.75, def.col[0], team ? 'star' : cue.glyph, .64, { spin: .21 });
    // The core tell survives in Nhẹ: silhouette, one grounded mark and the release.
    if (s.full) g.fx.light(source(caster, def.tellAnchor ?? cue.from), def.col[0], 5, .42, 5);
    return true;
  }

  /** current camera override for Game.updateCamera; weight blends with the gameplay camera. */
  camOverride(rd: number) {
    const want = this.cinematic && this.shot ? 1 : 0;
    this.camW += (want - this.camW) * Math.min(1, rd * (want ? 7 : 3.2));
    if (this.camW < 0.002 && !this.shot) { this.camW = 0; return null; }
    const scene = this.scene;
    if (!this.g.headless && this.cinematic && scene) scene.def.paint?.(scene);
    if (this.shot) {
      const p = val(this.shot.pos).clone(), l = val(this.shot.look), f = val(this.shot.fov ?? 50), bank = val(this.shot.roll ?? 0);
      // keep the lens inside the bowl and above the floor
      p.y = Math.max(0.35, p.y); const r = Math.hypot(p.x, p.z); if (r > 58) { p.x *= 58 / r; p.z *= 58 / r; }
      const k = this.camW < .05 || this.blend <= .001 ? 1 : 1 - Math.exp(-rd * 3 / Math.max(.04, this.blend));
      this.camPos.lerp(p, k); this.camLook.lerp(l, k);
      this.camFov += (f - this.camFov) * k;
      this.camRoll += (bank - this.camRoll) * k;
    }
    return { pos: this.camPos, look: this.camLook, fov: this.camFov, roll: this.camRoll,
      matchedLens: this.shot?.matchedLens, w: THREE.MathUtils.smoothstep(this.camW, 0, 1) };
  }
  setShot(s: Shot) {
    this.shot = s; this.blend = s.blend ?? 0.3;
    // Fit rails to the final posed rig in camOverride, not mid-simulation.
    if (!s.matchedLens && this.blend <= .001) {
      this.camPos.copy(val(s.pos)); this.camLook.copy(val(s.look));
      this.camFov = val(s.fov ?? 50); this.camRoll = val(s.roll ?? 0);
    }
  }

  update(dt: number, rd: number) {
    const run = this.run, s = this.scene;
    if (!run || !s) return;
    const g = this.g, { def, caster: c, victim: v } = run;
    this.pt += dt;
    if (!c.alive) { this.abort(); return; }
    if (dt <= 0) return;
    switch (this.phase) {
      case 'windup': {
        const k = this.pt / 0.45;
        const cue = OPENERS[c.char];
        if (this.pt - dt < .30 && this.pt >= .30) {
          s.pose(c, P[cue.use]);
          const at = source(c, def.tellAnchor ?? cue.from);
          g.fx.sparks(at, s.full ? 5 : 3, def.col[1], 2.3);
          if (cue.from === 'heel' || def.trigger.kind === 'grab' || def.trigger.kind === 'rush') s.sfx.step(.96);
        }
        combatSfx.scope(s, s.c.char, () => def.startup?.(s, k * 0.3));
        if (this.pt >= 0.45) this.beginTravel();
        break;
      }
      case 'travel': this.travel(dt); break;
      case 'cine': {
        // first frame starts from -1 so beats authored at t = 0 (setup, first camera, entrances) fire
        s.dt = dt; s.prevT = s.vars.__started ? s.t : -1; s.vars.__started = 1; s.t += dt;
        const scope = g.post.stageScope; g.post.stageScope = 'art';
        try {
          try { combatSfx.scope(s, s.c.char, () => { def.script(s); s.refreshSuffering(); }); } catch (e) { console.warn('art script error', def.id, e); s.t = def.dur; }
          if (s.t >= (def.sceneDuration?.(s) ?? def.dur)) { if (!s.finished) s.finish(); this.phase = 'outro'; this.pt = 0; }
        } finally { g.post.stageScope = scope; }
        break;
      }
      case 'whiff': {
        s.pose(c, P.kneel);
        if (this.pt > 0.75) this.end('miss');
        break;
      }
      case 'outro': {
        if (this.pt > 0.35) this.end('hit');
        break;
      }
    }
    void rd;
  }

  private beginTravel() {
    const run = this.run!, s = this.scene!, { def, caster: c, victim: v } = run, g = this.g, tr = def.trigger;
    this.phase = 'travel'; this.pt = 0;
    this.tp.copy(c.pos).setY(1.1);
    this.tv.copy(v.pos).sub(c.pos).setY(0).normalize();
    if (tr.kind === 'shot') {
      const cue = OPENERS[c.char];
      s.pose(c, P[cue.use], true);
      this.travelObj = def.shotProp?.(s, () => this.tp, () => this.tv)
        ?? pulse(s, cue, this.tp, this.tv, () => this.pt, 1.65);
    } else if (tr.kind === 'rush' || tr.kind === 'grab') {
      s.pose(c, P[OPENERS[c.char].use]);
      s.sfx.whoosh(.31, tr.kind === 'grab' ? 1120 : 2140, .23);
      g.fx.dustPuff(stageFloor(joint(c, 'footR')), s.full ? 6 : 3, 0xb9a98d, .75);
    } else if (tr.kind === 'field') {
      s.pose(c, P[OPENERS[c.char].use]);
      this.vfx.shock(stageFloor(c.pos), tr.radius ?? 9, def.col[1], tr.time ?? .5, { ground: true, r0: .75 });
      s.sfx.riser(tr.time ?? 0.5, 200, 1600, 'sawtooth', 0.1);
    } else if (tr.kind === 'dive') {
      s.pose(c, P.air); c.pos.y = 0.2; s.sfx.whoosh(0.5, 900, 0.4); g.fx.dustPuff(c.pos, 12); g.fx.ring(c.pos, 2.5, def.col[0], 0.4);
      this.markAt.copy(v.pos);
    } else if (tr.kind === 'mark') {
      this.markAt.copy(v.pos);
      this.travelObj = this.vfx.glyph(v.pos.clone().setY(0.08), tr.radius ?? 3.2, def.col[0], OPENERS[c.char].glyph, tr.time ?? 1.1, { follow: () => this.markAt.clone().setY(0.08) });
      s.sfx.riser(tr.time ?? 1.1, 300, 2400, 'square', 0.06);
    }
  }

  private evading(v: Player) {
    return !v.alive || v.invulnT > 0 || (v.state === 'dodge' && v.st < 0.26) || v.state === 'ult' ||
      (v.state === 'attack' && !!v.move?.invuln && v.mt >= v.move.invuln[0] && v.mt <= v.move.invuln[1]);
  }

  private travel(dt: number) {
    const run = this.run!, s = this.scene!, { def, caster: c, victim: v } = run, g = this.g, tr = def.trigger;
    const lim = g.world.limit - 0.8;
    const T = tr.time ?? 0.9;
    switch (tr.kind) {
      case 'rush': case 'grab': {
        const sp = tr.speed ?? (tr.kind === 'grab' ? 30 : 40);
        const d = v.pos.clone().sub(c.pos).setY(0), dist = d.length();
        if (dist < 1.7) return this.contact();
        const step = Math.min(dist, sp * dt);
        c.pos.addScaledVector(d.normalize(), step); s.face(c, v.pos);
        const r = Math.hypot(c.pos.x, c.pos.z); if (r > lim) { c.pos.x *= lim / r; c.pos.z *= lim / r; }
        if (Math.floor((this.pt - dt) / .155) !== Math.floor(this.pt / .155)) {
          g.fx.dustPuff(stageFloor(joint(c, 'footL')), s.full ? 4 : 2, 0xcfc2a8, .55); s.sfx.step(.82);
        }
        def.travelFx?.(s, dt);
        if (this.pt * sp > tr.range || this.pt > tr.range / sp + 0.15) return this.whiff();
        break;
      }
      case 'shot': {
        const sp = tr.speed ?? 30;
        const want = v.center().sub(this.tp).normalize();
        this.tv.lerp(want, Math.min(1, dt * 2.2)).normalize();
        this.tp.addScaledVector(this.tv, sp * dt);
        if (this.tp.distanceTo(v.center()) < 1.4) { if (this.evading(v)) return this.whiff(); return this.contact(); }
        if (this.pt * sp > tr.range || Math.hypot(this.tp.x, this.tp.z) > lim + 3) return this.whiff();
        break;
      }
      case 'field': {
        combatSfx.scope(s, s.c.char, () => def.startup?.(s, this.pt / (tr.time ?? 0.5)));
        if (this.pt >= (tr.time ?? 0.5)) {
          if (c.distTo(v) <= (tr.radius ?? 9) && !this.evading(v)) return this.contact();
          return this.whiff();
        }
        break;
      }
      case 'dive': {
        const k = this.pt / T;
        if (k < 0.6) this.markAt.lerp(v.pos, Math.min(1, dt * 6));
        const from = s.start, h = Math.sin(Math.min(1, k) * Math.PI) * 9 + (k > 0.8 ? 0 : 0);
        c.pos.lerpVectors(from, this.markAt, Math.min(1, k * k * (3 - 2 * k))); c.pos.y = Math.max(0, h);
        s.face(c, this.markAt); s.pose(c, k > 0.7 ? P.dive : P.air);
        if (k >= 1) {
          g.fx.landing(c.pos, 1); g.shake(0.6); s.sfx.hit(1.2);
          if (c.distTo(v) <= (tr.radius ?? 3) && !this.evading(v)) return this.contact();
          return this.whiff();
        }
        break;
      }
      case 'mark': {
        const k = this.pt / T;
        if (k < 0.62) this.markAt.lerp(v.pos, Math.min(1, dt * 7));
        combatSfx.scope(s, s.c.char, () => def.startup?.(s, k));
        if (k >= 1) {
          if (Math.hypot(v.pos.x - this.markAt.x, v.pos.z - this.markAt.z) <= (tr.radius ?? 3.2) && !this.evading(v)) return this.contact();
          return this.whiff();
        }
        break;
      }
    }
  }

  private whiff() {
    const run = this.run!, g = this.g;
    if (this.travelObj) { g.fx.expireTimed(this.travelObj); this.travelObj = null; }
    const tr = run.def.trigger.kind;
    const at = tr === 'shot' ? this.tp : tr === 'mark' ? this.markAt : run.caster.pos;
    g.fx.dissipate(at.clone(), 'wave');
    g.damageNumber(run.caster.pos.clone().setY(run.caster.pos.y + 2.4), 0, 'info', 'TRƯỢT!');
    run.caster.pos.y = 0;
    this.scene?.sfx.whoosh(0.5, 600, 0.25);
    this.phase = 'whiff'; this.pt = 0;
  }

  private contact() {
    const run = this.run!, s = this.scene!, g = this.g, { caster: c, victim: v } = run;
    // All six triggers share one contact gate, including rush and grab.
    if (this.evading(v)) { this.whiff(); return; }
    if (this.travelObj) { g.fx.expireTimed(this.travelObj); this.travelObj = null; }
    g.clearProjectiles();
    this.phase = 'cine'; this.pt = 0;
    // capture: freeze victim, cancel its pending action, slide the stage away from the wall
    v.delayed = []; v.buffer = null; v.chargeAtk = v.chargeSkl = 0;
    v.frozen = true; v.move = null; v.state = 'hurt'; v.vel.set(0, 0, 0); v.invulnT = 0; v.beaten = 0;
    c.pos.y = 0; v.pos.y = Math.max(0, v.pos.y);
    const lim = g.world.limit - 9, r = Math.hypot(v.pos.x, v.pos.z);
    if (r > lim) { const k = lim / r, dx = v.pos.x * k - v.pos.x, dz = v.pos.z * k - v.pos.z; v.pos.x += dx; v.pos.z += dz; c.pos.x += dx; c.pos.z += dz; }
    s.origin.copy(v.pos).setY(0); s.start.copy(c.pos);
    s.fwd.copy(v.pos).sub(c.pos).setY(0); if (s.fwd.lengthSq() < 0.01) c.facing(s.fwd); s.fwd.normalize(); s.right.set(s.fwd.z, 0, -s.fwd.x);
    s.face(c, v.pos); s.face(v, c.pos); s.pose(v, P.hurt);
    for (const m of run.mates) { m.frozen = true; m.invulnT = 99; m.opp = v; m.move = null; }
    g.flash(.14); g.hitstopT = .08;
    // This is the confirmed opener, not the finisher. Keep both bodies visible.
    const at = v.center().addScaledVector(s.fwd, -v.radius * .45);
    g.fx.sparks(at, 7, run.def.col[1], 5.5);
    if (s.full) g.fx.light(at, run.def.col[0], 4, .13, 5);
    if (run.def.style === 'weapon') s.sfx.slash(.85); else s.sfx.hit(.72);
    this.camW = 0; this.shot = null;
    cover(s, () => [c, v, at], { yaw: 2.05, radius: 6.9, rise: 1.45, fov: 49, blend: 0 });
  }

  finish(s: ArtScene, o: { kb?: number; up?: number; dir?: V }) {
    if (s.finished) return;
    s.finished = true;
    const run = this.run;
    if (!run || !run.victim.alive) return;
    const { caster: c, victim: v } = run;
    const remain = Math.max(0.05, 1 - s.dealt);
    v.frozen = false; v.state = 'hurt'; v.invulnT = 0; v.beaten = 0; v.st = 0;
    const dir = (o.dir ?? v.pos.clone().sub(c.pos).setY(0)).clone(); if (dir.lengthSq() < 1e-4) dir.copy(s.fwd); dir.normalize();
    const was = c.piercing; c.piercing = true;
    const opp = c.opp; c.opp = v;
    const dmg = Math.max(1, Math.round(run.def.dmg * remain));
    c.strike(v, dmg, o.kb ?? 9, o.up ?? 8, 'launch', dir, 'huge', 0.12, 1.0);
    c.piercing = was; c.opp = opp;
    s.dealt = 1;
  }

  private end(outcome: ArtOutcome, blendOut = true) {
    const run = this.run;
    if (!run) { if (!blendOut) this.camW = 0; return; }
    const g = this.g, { caster: c, victim: v } = run;
    // Disarm before invoking the cleanup callback, which may dispose actors.
    const scene = this.scene;
    this.phase = 'idle'; this.run = null; this.scene = null; this.shot = null;
    scene?.restore();
    if (!blendOut) this.camW = 0;
    if (this.travelObj) { g.fx.expireTimed(this.travelObj); this.travelObj = null; }
    this.vfx.release();
    c.frozen = false; c.invulnT = outcome === 'hit' ? 0.6 : 0; c.buffer = null;
    if (c.alive) {
      c.state = 'move'; c.pos.y = Math.max(0, c.pos.y); c.grounded = c.pos.y < 0.05;
      c.vel.set(0, c.grounded ? 0 : -2, 0);
    }
    if (v.frozen) { v.frozen = false; if (v.alive) v.state = 'move'; }
    for (const m of run.mates) { m.frozen = false; m.invulnT = 0; m.opp = null; }
    // Scripts can hide a real fighter for an illusion; let living actives reappear.
    for (const p of [c, v]) p.setVisible(true);
    for (const p of [c, v]) { const lim = g.world.limit - 0.6, r = Math.hypot(p.pos.x, p.pos.z); if (r > lim) { p.pos.x *= lim / r; p.pos.z *= lim / r; } }
    g.post.setGrade(0xffffff, 0); g.post.barsTarget = 0;
    this.onEnd?.(run, outcome);
  }
  abort(blendOut = false) { this.end('interrupted', blendOut); }
  dispose() { this.abort(); this.vfx.dispose(); }
}
