import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, angDiff, type Minion, type Resource, type Target } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import type { Action } from './input';
import { MOVES, type HitDef, type MoveDef } from './moves';
import { buildKagetsu, buildColossus, type KagetsuModel, type ColossusModel } from './kagetsuModel';
import { KST, K_CHAINS, K_HUD_SKILLS, L_KST, kagetsuLocomotion, kagetsuSlidePose } from './kagetsuMoves';
import { merge, torso, L_LUNGE, L_WIDE, L_STAND, A_BACK_R, A_HIGH_R, A_LOW_R, A_THRUST_PREP_R, A_THRUST_R, POSE_SHEATHE } from './poses';
import { Rig, type Pose, samplePose } from './rig';
import { THEMES, type FxTheme, type WorldCutFx, hdr, rnd } from './fx';
import { LunarFX } from './vfx/lunarFx';
import { burn, CinematicHold, grabbable } from './fighterUtil';
import { characterAudio } from './audio';
const audio = characterAudio('kagetsu');

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Quaternion();
const eo = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const VIO = THEMES.kagetsu.main, BLOOD = THEMES.kagetsuBlood.main;
const LA: Pose = { armL: [0.1, 0.1, 0.38], elbowL: [-0.6, 0, 0], handL: [0, 0, 0] };

// ---------- mirror-clone strike animations (arm IK is not available to clones, so they carry explicit arm keys) ----------
const R_HIGH: Pose = { armR: [-2.4, 0.3, -0.5], elbowR: [-0.5, 0, 0], handR: [1.2, 0, 0] };
const R_LOW: Pose = { armR: [-1.15, -0.45, -0.1], elbowR: [-0.1, 0, 0], handR: [1.4, 0, 0] };
const CLONE_ANIMS: { keys: [number, Pose][]; hitT: number; dur: number; slash: { roll: number; a0: number; a1: number }; kind: 'cut' | 'thrust' | 'kick' }[] = [
  { keys: [[0, merge(torso(0.9, 0), L_KST, R_HIGH, LA)], [0.16, merge(torso(-0.9, 0.3), L_LUNGE, R_LOW, LA)], [0.5, KST[1]]], hitT: 0.16, dur: 0.5, slash: { roll: -0.6, a0: 115, a1: -120 }, kind: 'cut' },
  { keys: [[0, merge(torso(-0.9, 0.1), L_KST, { armR: [-0.4, 0.5, -0.6], elbowR: [-0.5, 0, 0], handR: [1.3, 0, 0] }, LA)], [0.16, merge(torso(0.85, 0.25), L_LUNGE, { armR: [-1.4, 0.7, -0.1], elbowR: [-0.1, 0, 0], handR: [1.4, 0, 0] }, LA)], [0.5, KST[1]]], hitT: 0.16, dur: 0.5, slash: { roll: 0.5, a0: -120, a1: 90 }, kind: 'cut' },
  { keys: [[0, merge(torso(-0.7, 0.15), L_KST, A_THRUST_PREP_R, LA)], [0.14, merge(torso(0.2, 0.5), L_LUNGE, A_THRUST_R, LA)], [0.5, KST[1]]], hitT: 0.14, dur: 0.5, slash: { roll: 0, a0: 0, a1: 0 }, kind: 'thrust' },
  { keys: [[0, merge(torso(0.7, 0), L_KST, LA, A_LOW_R)], [0.15, merge(torso(-0.9, 0.2), { thighL: [-0.02, 0, 0.08], kneeL: [0.12, 0, 0], footL: [-0.1, 0, 0], thighR: [-1.6, 0, -0.1], kneeR: [0.2, 0, 0], footR: [0.8, 0, 0], P: [0, -0.04, 0] }, LA, A_LOW_R)], [0.5, KST[1]]], hitT: 0.15, dur: 0.5, slash: { roll: 0, a0: 0, a1: 0 }, kind: 'kick' },
];

// ---------- colossus poses (the harness is slow and heavy: low pose rate, big wind-ups) ----------
const C_ARMS_L: Pose = { armL: [-0.5, -0.2, 0.4], elbowL: [-0.9, 0, 0], handL: [0, 0, 0] };
const C_IDLE: Pose = merge(torso(-0.15, 0.06), { thighL: [-0.1, 0, 0.22], kneeL: [0.25, 0, 0], footL: [-0.1, 0, -0.2], thighR: [-0.1, 0, -0.22], kneeR: [0.25, 0, 0], footR: [-0.1, 0, 0.2], P: [0, -0.05, 0] }, A_LOW_R, C_ARMS_L);
const C_WIND_SWEEP: Pose = merge(torso(1.0, 0.0), L_WIDE, A_BACK_R, { armL: [-0.8, 0.4, 0.8], elbowL: [-1.2, 0, 0] });
const C_SWEEP: Pose = merge(torso(-1.2, 0.3), L_WIDE, { armR: [-1.5, 0.05, -0.05], elbowR: [-0.05, 0, 0], handR: [1.55, 0, 0] }, { armL: [-1.3, -0.4, 0.4], elbowL: [-0.7, 0, 0] });
const C_WIND_SLAM: Pose = merge(torso(0, -0.35), L_WIDE, A_HIGH_R, { armL: [-2.5, 0, 0.3], elbowL: [-0.6, 0, 0] });
const C_SLAM: Pose = merge(torso(0, 0.95), L_LUNGE, A_LOW_R, { armL: [-1.2, 0, 0.3], elbowL: [-0.3, 0, 0] });
const C_WIND_STAB: Pose = merge(torso(-0.7, 0.15), L_WIDE, A_THRUST_PREP_R, C_ARMS_L);
const C_STAB: Pose = merge(torso(0.3, 0.55), L_LUNGE, A_THRUST_R, { armL: [-1.4, -0.6, 0.4], elbowL: [-0.8, 0, 0] });
const C_RISE: Pose = merge(torso(0, -0.3), L_WIDE, { armR: [-0.4, 0.2, -1.0], elbowR: [-0.5, 0, 0], handR: [1.4, 0, 0], armL: [-0.4, -0.2, 1.0], elbowL: [-0.5, 0, 0] });

// Share each tint within a clone, without retaining finished clones' materials globally.
function ghostify(root: THREE.Object3D, tint = 0x9a6aff, op = 0.62) {
  const ghostMats = new Map<THREE.Material, THREE.MeshToonMaterial>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const src = m.material as THREE.MeshToonMaterial;
    if (!src || !(src as THREE.MeshToonMaterial).isMeshToonMaterial) return;
    let c = ghostMats.get(src);
    if (!c) { c = src.clone(); c.transparent = true; c.opacity = op; c.depthWrite = false; c.color.lerp(new THREE.Color(tint), 0.4); c.emissive.lerp(new THREE.Color(tint), 0.55); ghostMats.set(src, c); }
    m.material = c; m.castShadow = false;
  });
}

// ====================================================================================================
//  HƯ ẢNH — a reflection stepped out of the mirror dimension. Follows, flanks, intercepts, extends combos.
// ====================================================================================================
class MirrorClone implements Minion {
  pos = new THREE.Vector3(); radius = 0.55; alive = true; owner: Kagetsu;
  model: KagetsuModel; rig: Rig;
  life: number; state: 'spawn' | 'follow' | 'dash' | 'strike' = 'spawn'; st = 0; yaw = 0; slot: number; cd = 0.4; seed: number; phase = 0;
  anim = CLONE_ANIMS[0]; landed = false; foe: Target | null = null; dmg = 0; from = new THREE.Vector3(); to = new THREE.Vector3(); delay = 0; vis = 0; temp: boolean;
  constructor(owner: Kagetsu, at: THREE.Vector3, slot: number, life = 14, temp = false) {
    this.owner = owner; this.seed = owner.g.combatRandom() * 9; this.slot = slot; this.life = life; this.temp = temp; this.pos.copy(at);
    this.model = buildKagetsu(); this.rig = this.model.rig;
    // glaive into the right hand, ghost-tinted
    const gl = this.model.swords[0].group; this.rig.gripR.add(gl); gl.position.set(0, 0, 0); gl.rotation.set(0, 0, 0);
    ghostify(this.rig.root);
    this.rig.root.traverse((o) => { o.userData.noGhost = true; });
    owner.g.scene.add(this.rig.root);
    this.rig.setTarget(KST[1]); this.rig.snap();
    this.yaw = owner.yaw;
    this.rig.root.position.copy(at); this.rig.root.visible = true;
    owner.lfx.ripple(at.clone(), 2.2); owner.lfx.shatter(at.clone().setY(at.y + 1.2), VIO, 0.5);
  }
  // Minion API
  hit(by: Player, _dmg: number, _dir: THREE.Vector3) {
    if (!this.alive) return;
    this.owner.g.damageNumber(this.pos.clone().setY(this.pos.y + 2.2), 0, 'info', 'HƯ ẢNH TAN!');
    by.haki = Math.min(100, by.haki + 3);
    this.die(true);
  }
  die(struck: boolean) {
    if (!this.alive) return; this.alive = false;
    const g = this.owner.g;
    this.owner.lfx.shatter(this.pos.clone().setY(this.pos.y + 1.2), this.owner.phase >= 2 ? BLOOD : VIO, struck ? 1 : 0.7);
    audio.clonePoof(); g.fx.removeObj(this.rig.root);
  }
  /** order a strike on a foe from a chosen angle after `delay` seconds. */
  order(foe: Target, delay: number, dmg: number, angle: number, kind = -1) {
    if (!this.alive || this.state === 'strike' || this.state === 'dash' || this.state === 'spawn') return false;
    this.foe = foe; this.dmg = dmg; this.delay = delay; this.cd = 0.55;
    this.anim = CLONE_ANIMS[kind >= 0 ? kind : Math.floor(this.owner.g.combatRandom() * CLONE_ANIMS.length)];
    const d = _v.set(this.pos.x - foe.pos.x, 0, this.pos.z - foe.pos.z).normalize();
    this.to.set(foe.pos.x + Math.sin(angle) * (foe.radius + 1.8), foe.pos.y, foe.pos.z + Math.cos(angle) * (foe.radius + 1.8));
    void d;
    this.state = 'dash'; this.st = -delay; this.from.copy(this.pos);
    return true;
  }
  private slotPos(out: THREE.Vector3) {
    const o = this.owner, a = o.yaw + Math.PI + (this.slot - 0.5) * 1.9 + Math.sin(o.g.time * 0.9 + this.seed) * 0.12;
    return out.set(o.pos.x + Math.sin(a) * 2.9, o.pos.y, o.pos.z + Math.cos(a) * 2.9);
  }
  update(dt: number) {
    if (!this.alive) return;
    const o = this.owner, g = o.g, t = g.time;
    this.life -= dt; this.cd -= dt;
    if (this.life <= 0) { this.die(false); return; }
    this.vis = Math.min(1, this.vis + dt * 3);
    let pose: Pose = KST[1], rate = 18;
    if (this.state === 'spawn') { this.st += dt; if (this.st > 0.35) { this.state = 'follow'; this.st = 0; } pose = KST[1]; }
    else if (this.state === 'follow') {
      this.slotPos(_w);
      const d = Math.hypot(_w.x - this.pos.x, _w.z - this.pos.z), sp = Math.min(d * 5, 12);
      if (d > 0.1) { this.pos.x += ((_w.x - this.pos.x) / d) * sp * dt; this.pos.z += ((_w.z - this.pos.z) / d) * sp * dt; }
      const foe = o.hostile;
      const want = foe ? Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z) : o.yaw;
      this.yaw += angDiff(this.yaw, want) * Math.min(1, dt * 8);
      if (sp > 1.5) { this.phase += dt * (6 + sp); pose = kagetsuLocomotion(this.phase, Math.min(1, sp / 9)); } else pose = KST[1];
    } else if (this.state === 'dash') {
      this.st += dt;
      if (this.st >= 0) {
        const k = Math.min(1, this.st / 0.12);
        this.pos.lerpVectors(this.from, this.to, eo(k));
        if (!this.fired1) { this.fired1 = true; o.lfx.ripple(this.from.clone(), 1.6); g.fx.dashLine(this.from, this.to, o.theme, 1.2); }
        if (k >= 1) { this.state = 'strike'; this.st = 0; this.landed = false; this.fired1 = false; }
      }
      const foe = this.foe; if (foe) this.yaw = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z);
      pose = this.anim.keys[0][1]; rate = 30;
    } else if (this.state === 'strike') {
      this.st += dt;
      const foe = this.foe;
      if (foe && foe.alive) this.yaw = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z);
      const out: THREE.Quaternion[] = this.rig.tq, hp = this.rig.hipT;
      samplePose(this.anim.keys, this.st, out, hp); pose = null as unknown as Pose; rate = 28;
      if (!this.landed && this.st >= this.anim.hitT) {
        this.landed = true;
        if (foe && foe.alive && Math.abs(foe.pos.y - this.pos.y) < 3 && Math.hypot(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z) < 6) {
          const dir = _v.set(foe.pos.x - this.pos.x, 0, foe.pos.z - this.pos.z).normalize().clone();
          const c = foe.center();
          if (this.anim.kind === 'thrust') g.fx.thrust(this.pos, this.yaw, 4, VIO, 1.3, 0.6, o.theme);
          else if (this.anim.kind === 'cut') g.fx.slash(this.pos, this.yaw, { roll: this.anim.slash.roll, a0: this.anim.slash.a0, a1: this.anim.slash.a1, r: 3.2, col: o.phase >= 2 ? BLOOD : VIO }, 1.3, 1, { power: 0.7, theme: o.theme });
          else g.fx.ring(this.pos, 2.4, VIO, 0.25, 1, true);
          o.cloneStrike(foe, this.dmg, dir, this.anim.kind === 'kick' ? 'knock' : 'heavy');
          g.fx.sparks(c, 8, VIO, 8); audio.swing(0.9);
        }
      }
      if (this.st >= this.anim.dur) { this.state = 'follow'; this.st = 0; }
    }
    if (pose) { this.rig.setTarget(pose); }
    this.rig.update(dt, rate);
    const r = this.rig.root;
    r.position.set(this.pos.x, this.pos.y + Math.sin(t * 2 + this.seed) * 0.03, this.pos.z); r.rotation.y = this.yaw;
    g.world.collide(this.pos, 0.4);
    // glassy shimmer
    if (Math.random() < dt * 8) g.fx.glow.spawn(this.pos.x + rnd(-0.3, 0.3), this.pos.y + rnd(0.2, 1.9), this.pos.z + rnd(-0.3, 0.3), 0, 0.8, 0, 0.5, 0.05, VIO, 0, 0, { kind: 2, hdr: 2 });
    const fade = Math.min(1, this.life / 1.2) * (this.state === 'spawn' ? this.st / 0.35 : 1);
    r.scale.setScalar(1.06 * Math.max(0.05, 0.6 + 0.4 * fade)); r.visible = fade > 0.05;
  }
  private fired1 = false;
}

// ====================================================================================================
//  THẦN GIÁP NGUYỆT CƯƠNG — a colossal spirit harness acting as an extension of Kagetsu.
// ====================================================================================================
class SpiritArmor implements Minion {
  pos = new THREE.Vector3(); radius = 1.7; alive = true; owner: Kagetsu;
  model: ColossusModel; rig: Rig;
  state: 'rise' | 'idle' | 'wind' | 'strike' | 'recover' | 'fall' = 'rise'; st = 0; yaw = 0; life: number; maxLife: number; integrity = 90; maxIntegrity = 90;
  kind: 'sweep' | 'slam' | 'stab' = 'sweep'; hitDone = false; cd = 1.2; guardCd = 0; phase = 0; flash = 0; stepT = 0; lastStep = 0; riseT = 1.0;
  constructor(owner: Kagetsu, life = 13) {
    this.owner = owner; this.life = this.maxLife = life;
    this.model = buildColossus(); this.rig = this.model.rig;
    const o = owner; o.g.scene.add(this.rig.root);
    this.rig.root.traverse((m) => { (m as THREE.Mesh).castShadow = false; });
    const fw = o.facing(_f);
    this.pos.set(o.pos.x - fw.x * 3.4 - fw.z * 2.8, o.pos.y, o.pos.z - fw.z * 3.4 + fw.x * 2.8);
    this.yaw = o.yaw;
    this.rig.setTarget(C_RISE); this.rig.snap();
    this.rig.root.position.set(this.pos.x, this.pos.y - 7, this.pos.z);
    this.riseT = 1.1;
    o.lfx.plates(this.pos.clone(), 3.4, 36, true, o.phase >= 2 ? BLOOD : VIO);
    o.lfx.ripple(this.pos.clone(), 5); o.lfx.eyeSigil(this.pos.clone().setY(this.pos.y + 0.12), 6.5, 1.4, o.phase >= 2 ? BLOOD : VIO, true);
    o.g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.9, 1.1, 0.7);
    audio.boom();
  }
  hit(by: Player, dmg: number, dir: THREE.Vector3) {
    if (!this.alive || this.state === 'rise') return;
    this.integrity -= Math.max(2, dmg * 0.8); this.flash = 0.12;
    this.owner.g.fx.sparks(this.pos.clone().setY(this.pos.y + 2.5), 8, VIO, 9);
    by.haki = Math.min(100, by.haki + 2);
    audio.clang();
    void dir;
    if (this.integrity <= 0) this.collapse(true);
  }
  collapse(broken: boolean) {
    if (!this.alive) return; this.alive = false;
    const o = this.owner, g = o.g;
    const c = this.pos.clone();
    o.lfx.plates(c.clone().setY(c.y + 1), 3, 40, false, VIO); o.lfx.ripple(c, 5);
    g.fx.dustPuff(c, 14, 0x7a6aa0, 3); g.fx.debris(c, 20, 0x3a2a60);
    g.shake(broken ? 0.7 : 0.35); audio.collapse(1.2); g.fx.removeObj(this.rig.root);
    if (broken) g.damageNumber(c.setY(c.y + 4), 0, 'info', 'GIÁP VỠ!');
  }
  /** called by Kagetsu when it attacks: the harness answers with a matching heavy blow */
  assist(foe: Target) {
    if (!this.alive || this.state !== 'idle' || this.cd > 0) return false;
    const d = Math.hypot(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z);
    this.kind = d < 3.6 ? 'slam' : d < 8.2 ? 'sweep' : 'stab';
    if (d > 15) return false;
    this.state = 'wind'; this.st = 0; this.hitDone = false; this.cd = 1.5;
    return true;
  }
  update(dt: number) {
    if (!this.alive) return;
    const o = this.owner, g = o.g, foe = o.hostile;
    this.life -= dt; this.cd -= dt; this.guardCd -= dt; this.flash = Math.max(0, this.flash - dt); this.st += dt;
    if (this.life <= 0) { this.collapse(false); return; }
    let pose: Pose = C_IDLE, rate = 9;
    const fw = o.facing(_f);
    const wantFoe = foe ? Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z) : o.yaw;
    if (this.state === 'rise') {
      const k = Math.min(1, this.st / this.riseT);
      this.rig.root.position.y = this.pos.y - 7 * (1 - eo(k));
      pose = k < 0.7 ? C_RISE : C_IDLE;
      if (Math.random() < dt * 40) g.fx.dust.spawn(this.pos.x + rnd(-2.5, 2.5), this.pos.y + 0.2, this.pos.z + rnd(-2.5, 2.5), rnd(-2, 2), rnd(1, 4), rnd(-2, 2), 0.8, 0.2, 0x7a6aa0, 3, 1);
      if (this.st > this.riseT) { this.state = 'idle'; this.st = 0; g.shake(0.6); o.lfx.ripple(this.pos.clone(), 6); }
    } else {
      this.rig.root.position.y = this.pos.y;
      if (this.state === 'idle') {
        // follow Kagetsu: behind and to the flank, then drift toward the foe's side of the field
        let gx = o.pos.x - fw.x * 3.4 - fw.z * 2.8, gz = o.pos.z - fw.z * 3.4 + fw.x * 2.8;
        if (foe) { const dx = foe.pos.x - o.pos.x, dz = foe.pos.z - o.pos.z, dl = Math.hypot(dx, dz) || 1; if (dl > 4) { gx = o.pos.x + (dx / dl) * 2.2 - (dz / dl) * 3.2; gz = o.pos.z + (dz / dl) * 2.2 + (dx / dl) * 3.2; } }
        const d = Math.hypot(gx - this.pos.x, gz - this.pos.z), sp = Math.min(d * 2.2, 6.2);
        if (d > 0.4) { this.pos.x += ((gx - this.pos.x) / d) * sp * dt; this.pos.z += ((gz - this.pos.z) / d) * sp * dt; this.phase += dt * (2.6 + sp * 0.5); }
        this.yaw += angDiff(this.yaw, wantFoe) * Math.min(1, dt * 3.2);
        pose = merge(C_IDLE, d > 0.5 ? { ...kagetsuLocomotion(this.phase, 0.15), armR: C_IDLE.armR, elbowR: C_IDLE.elbowR, handR: C_IDLE.handR, armL: C_IDLE.armL, elbowL: C_IDLE.elbowL, handL: C_IDLE.handL } : {});
        // footfalls: weight you can feel
        const stepPh = Math.floor(this.phase / Math.PI);
        if (d > 0.5 && stepPh !== this.lastStep) { this.lastStep = stepPh; g.shake(0.1); g.fx.dustPuff(this.pos, 4, 0x8a7ab0, 1.4); g.fx.ring(this.pos, 1.8, VIO, 0.25, 0.05); audio.stomp(); }
        // autonomous aggression
        if (foe && this.cd <= 0 && o.state !== 'ult') { const dd = Math.hypot(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z); if (dd < 8.5) this.assist(foe); }
      } else if (this.state === 'wind') {
        this.yaw += angDiff(this.yaw, wantFoe) * Math.min(1, dt * 7);
        const T = 0.42;
        pose = this.kind === 'sweep' ? C_WIND_SWEEP : this.kind === 'slam' ? C_WIND_SLAM : C_WIND_STAB; rate = 12;
        if (this.st > T * 0.4 && Math.random() < dt * 30) g.fx.glow.spawn(this.pos.x, this.pos.y + 5, this.pos.z, rnd(-1, 1), 1, rnd(-1, 1), 0.4, 0.1, VIO, 0, 0, { kind: 2, hdr: 2.4 });
        if (this.st >= T) { this.state = 'strike'; this.st = 0; this.hitDone = false; audio.martialSwing(1.6); }
      } else if (this.state === 'strike') {
        pose = this.kind === 'sweep' ? C_SWEEP : this.kind === 'slam' ? C_SLAM : C_STAB; rate = 22;
        if (this.kind === 'stab' && this.st < 0.2) { this.pos.x += Math.sin(this.yaw) * 22 * dt; this.pos.z += Math.cos(this.yaw) * 22 * dt; }
        if (!this.hitDone && this.st >= 0.12) { this.hitDone = true; this.strikeFx(); }
        if (this.st >= 0.32) { this.state = 'recover'; this.st = 0; }
      } else if (this.state === 'recover') {
        pose = C_IDLE; rate = 7;
        if (this.st >= 0.5) { this.state = 'idle'; this.st = 0; }
      }
      g.world.collide(this.pos, 1.2);
    }
    this.rig.setTarget(pose); this.rig.update(dt, rate);
    const r = this.rig.root; r.position.x = this.pos.x; r.position.z = this.pos.z; r.rotation.y = this.yaw;
    r.position.y += Math.sin(g.time * 1.4) * 0.08;
    // shimmer + damage flash + eye fire
    const m = this.model;
    m.mats.forEach((mt) => { mt.emissiveIntensity = 1 + this.flash * 8 + Math.sin(g.time * 3) * 0.12; mt.opacity = Math.min(0.9, 0.5 + (this.integrity / this.maxIntegrity) * 0.4) * (this.state === 'rise' ? Math.min(1, this.st / 0.8) : 1) * Math.min(1, this.life / 1.5); });
    (m.core.material as THREE.MeshToonMaterial).emissiveIntensity = 1.6 + Math.sin(g.time * 6) * 0.5;
    if (Math.random() < dt * 10) g.fx.glow.spawn(this.pos.x + rnd(-1.4, 1.4), this.pos.y + rnd(0.5, 5), this.pos.z + rnd(-1.4, 1.4), 0, 1.2, 0, 0.8, 0.07, o.phase >= 2 ? BLOOD : VIO, 0, 0, { kind: 2, hdr: 2.2 });
    if (o.phase >= 2) m.mats.forEach((mt) => mt.emissive.setHex(0x701030));
  }
  private strikeFx() {
    const o = this.owner, g = o.g, fw = _v.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).clone();
    const col = o.phase >= 2 ? BLOOD : VIO;
    const hit = (range: number, arcDeg: number, dmg: number, kb: number, up: number, react: 'light' | 'heavy' | 'launch' | 'knock' | 'spin' | 'slam', radial = false) => {
      for (const e of o.foes) {
        if (!e.alive) continue;
        const rel = _w.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z), d = rel.length() - e.radius;
        if (d > range || Math.abs(e.pos.y - this.pos.y) > 4) continue;
        if (!radial && d > 0.5) { rel.normalize(); if (Math.acos(THREE.MathUtils.clamp(rel.dot(fw), -1, 1)) * 180 / Math.PI > arcDeg) continue; }
        const dir = _w.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z).normalize().clone();
        o.cloneStrike(e, dmg, dir, react, kb, up, 'huge');
      }
    };
    if (this.kind === 'sweep') {
      g.fx.slash(this.pos, this.yaw, { roll: 0.05, a0: -130, a1: 130, r: 8, w: 3, col }, 2.6, 1.4, { power: 1, theme: o.theme });
      g.fx.slash(this.pos, this.yaw, { roll: 0.05, a0: -130, a1: 130, r: 7, w: 2, col: 0xffffff }, 2.4, 1.2, { power: 1, theme: o.theme });
      g.fx.ring(this.pos, 8, col, 0.4); g.shake(0.7); audio.boom();
      hit(8.2, 85, 15, 10, 3, 'knock');
      g.world.blast(this.pos.clone().addScaledVector(fw, 4), 10, 10);
    } else if (this.kind === 'slam') {
      const at = o.groundPoint(this.pos.clone().addScaledVector(fw, 4.2));
      g.fx.slash(this.pos, this.yaw, { roll: Math.PI / 2, a0: 130, a1: -50, r: 7, w: 3, col }, 3, 1.4, { power: 1, theme: o.theme });
      g.fx.ring(at, 7, col, 0.5); g.fx.ring(at, 4, 0xffffff, 0.4); g.fx.crack(at, 5, col); g.fx.debris(at, 24, 0x3a2a60); g.fx.dustPuff(at, 12, 0x8a7ab0, 3);
      g.post.shockAt(at.clone().setY(at.y + 1), 0.9, 1.3, 0.6); g.shake(1.0); audio.boom(); audio.stomp();
      const keep = this.pos.clone(); this.pos.copy(at); hit(6, 180, 20, 4, 8, 'slam', true); this.pos.copy(keep);
      g.world.blast(at, 12, 14);
    } else {
      const from = this.pos.clone().setY(this.pos.y + 2.4);
      g.fx.thrust(this.pos, this.yaw, 11, col, 2.4, 1, o.theme);
      g.fx.pressureLines(from.clone().addScaledVector(fw, 3), fw, 14, col, 3);
      g.shake(0.6); audio.boom();
      hit(11, 22, 17, 4, 10, 'launch');
      g.world.blast(this.pos.clone().addScaledVector(fw, 6), 10, 10);
    }
  }
}

// ====================================================================================================
//  KAGETSU
// ====================================================================================================
/**
 * KAGETSU — the Moon-Eyed Phantom (original). Resource NGUYỆT LỰC → three phases:
 *   0 Nhãn Thường — fire arts · 1 Thạch Nguyệt (40) — stone thorns reshape the field · 2 Huyết Nguyệt (80) — blood moon, 3 clones, dragon fire, free colossus.
 * Core mechanics:
 *   • Đọc Chuyển Động — the Moon-Eye draws the lane of an incoming blow; a dodge inside the read window is a "Đọc Thế Hoàn Hảo"
 *     (stack up to 3, opens the foe, enables the riposte). ←J holds a read-parry that vanishes behind the attacker.
 *   • Hư Ảnh — mirror-dimension clones that follow, flank, take a hit for him, and extend every combo from another angle.
 *   • Thần Giáp Nguyệt Cương — a colossal spirit harness that guards, sweeps, slams and stabs in time with his own attacks.
 */
export class Kagetsu extends Player {
  km: KagetsuModel; lfx: LunarFX;
  moon = 0; phase = 0; hot = false; mid = false; prevPhase = 0;
  readStacks = 0; readStackT = 0;
  clones: MirrorClone[] = []; armor: SpiritArmor | null = null;
  guardCd = 0; cloneDealing = false; gazeFoe: Target | null = null; gazeT = 0;
  sched: { t: number; fn: () => void }[] = [];
  held: { opp: Target } | null = null;
  ultOpp: Target | null = null; laneT = 0; readFx = 0; ultMoon = false;

  constructor(g: Game) {
    super(g);
    this.km = this.m as KagetsuModel;
    this.lfx = new LunarFX(g.fx);
    this.char = 'kagetsu';
    this.maxHp = 250; this.hp = 250;
    this.walkSpeed = 6.8; this.runSpeed = 9.8;
    this.auraCols = [0xb36bff, 0xff7a3a];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'k_gaze', skl: 'k_colossus' };
    this.chargeTimes = { atk: 0.55, skl: 0.7 };
    this.hudSkills = K_HUD_SKILLS;
    this.ultIntroT = 1.5;
    this.introQuote = 'Ta đã đọc xong trận đấu này từ trước khi ngươi bước vào.';
    this.winQuotes = ['Mọi chuyển động của ngươi đều nằm trong gương.', 'Trăng đã lặn. Ngươi cũng vậy.', 'Ngươi chỉ là một ảnh phản chiếu của chính mình.'];
  }
  protected build(): HeroModel { return buildKagetsu(); }
  protected trailColors() { return [0xc58bff]; }
  protected trailInk() { return true; }
  stance(s: number): Pose { return KST[s] ?? KST[1]; }
  protected locoPose(phase: number, k: number): Pose { return kagetsuLocomotion(phase, k); }
  protected dodgePose(back: boolean, k: number): Pose { return kagetsuSlidePose(back, this.sideSign, k); }
  updateSpirit() { /* no spirit blade */ }
  setVisible(v: boolean) { this.root.visible = v; this.m.spirit.visible = false; if (!v) this.clearWorld(); }
  override get theme(): FxTheme { return this.phase >= 2 ? THEMES.kagetsuBlood : THEMES.kagetsu; }
  get maxClones() { return this.phase >= 2 ? 3 : 2; }

  get resource(): Resource { return { v: this.moon, max: 100, label: this.phase >= 2 ? 'HUYẾT NGUYỆT' : this.phase === 1 ? 'THẠCH NGUYỆT' : 'NGUYỆT LỰC', color: this.phase >= 2 ? '#ff4a6a' : '#c58bff', hot: this.phase >= 1 }; }
  get statusText(): string | null {
    const dots = '●'.repeat(this.readStacks) + '○'.repeat(3 - this.readStacks);
    return `Đọc ${dots} · Ảnh ${this.clones.filter((c) => c.alive).length}${this.armor?.alive ? ` · Giáp ${Math.ceil(this.armor.life)}s` : ''}`;
  }
  gain(n: number) {
    this.moon = Math.min(100, this.moon + n);
    if (!this.mid && this.moon >= 40) this.mid = true;
    if (!this.hot && this.moon >= 80) this.hot = true;
    this.syncPhase();
  }
  private syncPhase(force = false) {
    const ph = this.hot ? 2 : this.mid ? 1 : 0, g = this.g;
    const eyeCol = ph >= 2 ? 0xff2f55 : ph === 1 ? 0xff9a3a : 0xc58bff;
    this.km.eyes.forEach((e) => { const m = e.material as THREE.MeshToonMaterial; m.color.setHex(eyeCol); m.emissive.setHex(eyeCol); });
    this.auraCols = ph >= 2 ? [0xff2f55, 0xffc0d0] : ph === 1 ? [0xff9a3a, 0xffe0a0] : [0xb36bff, 0xff7a3a];
    if (ph === this.prevPhase && !force) return;
    const up = ph > this.prevPhase; this.prevPhase = ph; this.phase = ph;
    if (force || !up) return;
    const me = this === g.player ? 'p' : 'b';
    audio.rinnegan(); g.flash(0.5); g.shake(0.6);
    this.lfx.eyeSigil(this.pos.clone().setY(this.pos.y + 1.7), 3.4, 0.9, ph >= 2 ? BLOOD : FIREc);
    g.fx.ring(this.pos, 7, ph >= 2 ? BLOOD : FIREc, 0.6); g.post.shockAt(this.pos.clone().setY(this.pos.y + 1.2), 1, 1.3, 0.7);
    if (ph === 1) g.callout('THẠCH NGUYỆT THỨC TỈNH!', 'Nhãn chuyển sắc hổ phách — gai đá trào lên theo ý muốn', 'skill', me);
    else {
      g.post.impactFrame(0.07, 0xff3050);
      g.callout('HUYẾT NGUYỆT!', 'Trăng đỏ lên cao · 3 Hư Ảnh · Hỏa Long · Thần Giáp tự triệu hồi', 'ult', me);
      this.summonArmor(true); this.summonClones(this.maxClones);
    }
  }

  // ---------------------------------------------------------------- housekeeping
  // References to the two existing slash walls, used only for the local close-up.
  ultimateCrossWalls: readonly [WorldCutFx, WorldCutFx] | null = null;
  private ultHold = new CinematicHold();
  private throwHold = new CinematicHold();
  private clearWorld() {
    this.ultHold.clear(); this.ultOpp = null; this.ultimateCrossWalls = null;
    this.clones.forEach((c) => c.die(false)); this.clones = []; this.armor?.collapse(false); this.armor = null; this.minions = [];
    this.gazeFoe = null; this.gazeT = this.readFx = this.readStackT = this.laneT = 0;
    this.sched = []; this.releaseHeld(); this.lfx.hideLane(); this.lfx.moonK = 0; this.lfx.setMoon(0, this.pos); this.moodDim = 0;
  }
  reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.clearWorld(); this.moon = 0; this.hot = this.mid = false; this.phase = this.prevPhase = 0; this.readStacks = 0; this.guardCd = 0;
    this.walkSpeed = 6.8; this.runSpeed = 9.8; this.syncPhase(true);
  }
  private releaseHeld() { if (this.held) { this.throwHold.release(this.held.opp); this.held = null; } }
  later(sec: number, fn: () => void) { this.sched.push({ t: sec, fn }); }
  private liveClones() { return this.clones.filter((c) => c.alive); }
  summonClones(n: number) {
    const g = this.g, foe = this.hostile;
    let made = 0;
    for (let i = this.liveClones().length; i < n; i++) {
      const a = this.yaw + Math.PI + (i - (n - 1) / 2) * 1.5;
      const at = new THREE.Vector3(this.pos.x + Math.sin(a) * 3, this.pos.y, this.pos.z + Math.cos(a) * 3);
      const c = new MirrorClone(this, at, i % 2, 14); c.pos.copy(at); if (foe) c.yaw = Math.atan2(foe.pos.x - at.x, foe.pos.z - at.z);
      this.clones.push(c); made++;
    }
    this.clones.forEach((c) => { c.life = Math.max(c.life, 12); });
    if (made) { audio.clonePoof(); g.callout('HƯ ẢNH!', 'Phân thân từ chiều không gian gương', 'skill', this === g.player ? 'p' : 'b'); }
    this.minions = [...this.clones.filter((c) => c.alive), ...(this.armor?.alive ? [this.armor] : [])];
  }
  summonArmor(free = false) {
    if (this.armor?.alive) { this.armor.life = Math.max(this.armor.life, 10); this.armor.integrity = this.armor.maxIntegrity; return; }
    this.armor = new SpiritArmor(this, free ? 15 : 13);
    this.g.callout('THẦN GIÁP NGUYỆT CƯƠNG!', 'Chiến thần giáp năng lượng — phối hợp từng đòn', 'ult', this === this.g.player ? 'p' : 'b');
    this.minions = [...this.clones.filter((c) => c.alive), this.armor];
  }
  /** damage dealt by a clone / the colossus (does not recurse into combo extension) */
  cloneStrike(e: Target, dmg: number, dir: THREE.Vector3, react: 'light' | 'heavy' | 'launch' | 'knock' | 'spin' | 'slam', kb = 3, up = 0, sfx: 'light' | 'heavy' | 'huge' = 'light') {
    this.cloneDealing = true;
    const ok = this.strike(e, Math.round(dmg * (1 + this.readStacks * 0.06)), kb, up, react, dir, sfx, 0.04, sfx === 'huge' ? 0.5 : 0.18);
    this.cloneDealing = false;
    if (ok) this.gain(1.2);
    return ok;
  }

  // ---------------------------------------------------------------- Đọc Chuyển Động
  protected onDodgeStart() {
    const g = this.g;
    audio.dash();
    let th = Infinity;
    for (const e of this.foes) th = Math.min(th, e.threat(this.pos));
    th = Math.min(th, g.bulletThreat(this.pos, this));
    if (th < 0.32) this.perfectRead();
    g.fx.ghost(this.root, this.phase >= 2 ? BLOOD : VIO, 0.35, 0.5);
  }
  protected onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.04; this.g.fx.ghost(this.root, this.phase >= 2 ? BLOOD : VIO, 0.2, 0.4); } }
  private perfectRead() {
    const g = this.g, o = this.hostile;
    this.readStacks = Math.min(3, this.readStacks + 1); this.readStackT = 6;
    this.gain(10); this.haki = Math.min(100, this.haki + 8); this.counterT = 0.9;
    g.callout('ĐỌC THẾ HOÀN HẢO!', this.readStacks >= 3 ? 'Nguyệt Nhãn tối đa — sơ hở lộ ra hoàn toàn' : `Tầm Nhãn ${this.readStacks}/3 — sơ hở mở ra`, 'perfect', this === g.player ? 'p' : 'b');
    this.lfx.eyeSigil(this.pos.clone().setY(this.pos.y + 1.7), 2.4, 0.55, this.phase >= 2 ? BLOOD : VIO);
    audio.rinnegan();
    if (o && o.alive) {
      o.curseT = Math.max(o.curseT, 2.4);     // the opening: +22% damage taken
      g.damageNumber(o.pos.clone().setY(o.pos.y + 2.4), 0, 'info', 'SƠ HỞ!');
      // a clone punishes immediately from the blind side
      const c = this.liveClones().find((k) => k.cd <= 0);
      if (c) c.order(o, 0.05, 8, o.yaw + Math.PI + this.g.combatRange(-0.5, 0.5), 0);
    }
  }
  protected tryCustomDefense(dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    // 1) ←J read-parry
    if (this.state === 'attack' && this.move?.special === 'read' && this.mt >= 0.03 && this.mt <= 0.55 && !this.fired.has('read')) {
      this.fired.add('read');
      audio.perfect(); g.hitstop(0.12); g.shake(0.5); g.flash(0.35);
      this.lfx.shatter(this.pos.clone().setY(this.pos.y + 1.3), VIO, 0.9);
      this.lfx.eyeSigil(this.pos.clone().setY(this.pos.y + 1.7), 2.8, 0.6, VIO);
      this.perfectRead();
      if (attacker?.alive && !fromProj) attacker.recoil(this.dirTo(attacker), 0.5, 5);
      this.invulnT = 0.4;
      return true;
    }
    if ((this.state as string) === 'ult') return false;
    // 2) the colossus raises its great plate
    const ar = this.armor;
    if (ar && ar.alive && ar.state !== 'rise' && ar.guardCd <= 0 && Math.hypot(ar.pos.x - this.pos.x, ar.pos.z - this.pos.z) < 8) {
      ar.guardCd = 1.6; ar.integrity -= dmg * 1.1; ar.flash = 0.2;
      g.fx.ring(this.pos, 3.2, VIO, 0.3, 1.2, true); g.fx.sparks(this.pos.clone().setY(this.pos.y + 1.4), 16, VIO, 10); audio.shieldHit(1.2); g.hitstop(0.06); g.shake(0.4);
      g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', 'GIÁP CHẶN!');
      this.invulnT = 0.3;
      if (attacker?.alive && !fromProj) ar.assist(attacker);
      if (ar.integrity <= 0) ar.collapse(true);
      return true;
    }
    // 3) a mirror takes the blow
    const c = this.liveClones().find((k) => k.state === 'follow' || k.state === 'spawn');
    if (c && this.guardCd <= 0 && this.state !== 'dodge') {
      this.guardCd = 1.4; this.invulnT = 0.35;
      // the blow lands on the reflection; the real one reappears at its position
      this.g.fx.dashLine(this.pos, c.pos, this.theme, 1.2);
      c.die(true);
      g.hitstop(0.07); g.shake(0.35); audio.shieldHit(0.9);
      g.callout('HƯ ẢNH CHẶN ĐÒN!', 'Phân thân chịu thay một đòn', 'skill', this === g.player ? 'p' : 'b');
      if (attacker?.alive && !fromProj) { attacker.recoil(this.dirTo(attacker), 0.3, 4); this.counterT = 0.5; }
      this.gain(6);
      void dir;
      return true;
    }
    return false;
  }
  override takeHit(dmg: number, dir: THREE.Vector3, big: boolean, src?: Parameters<Player['takeHit']>[3], kb = 0, up = 0, silent = false, fromProj = false, by?: Player): boolean {
    const ok = super.takeHit(dmg, dir, big, src, kb, up, silent, fromProj, by);
    if (ok && this.alive) { this.gain(Math.min(10, 2 + this.lastDmg * 0.4)); this.readStacks = Math.max(0, this.readStacks - 1); }
    return ok;
  }
  strike(e: Target, dmg: number, kb: number, up: number, react: Parameters<Player['strike']>[4], dir: THREE.Vector3, sfx: 'light' | 'heavy' | 'huge', stop: number, shake: number, fromProj = false, hDef?: HitDef) {
    const marked = this.gazeFoe === e && this.gazeT > 0 ? 1.18 : 1;
    return super.strike(e, Math.round(dmg * marked * (this.phase >= 2 ? 1.1 : 1) * (this.cloneDealing ? 1 : 1 + this.readStacks * 0.06)), kb, up, react, dir, sfx, stop, shake, fromProj, hDef);
  }

  // ---------------------------------------------------------------- routing
  selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = K_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; this.readStacks = Math.max(0, this.readStacks - 1); return 'k_riposte'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.4 || this.sprinting) return 'k_shadow';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'k_read';
    if (this.target && this.chainStep === 0) {
      const d = this.distTo(this.target);
      if (d > 5.4 && d < 12) { this.chainStep = 1; return 'k_tsuki'; }
    }
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = K_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  selectSkill(): string | null {
    const fire = this.phase >= 2 ? 'k_dragon' : this.phase === 1 ? 'k_thorn' : 'k_fire';
    let id: string;
    if (!this.grounded) id = 'k_meteor';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'k_phantom';
    else { const r = this.intent(); id = r === 'fwd' ? 'k_clone' : r === 'back' ? 'k_swap' : fire; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = [fire, 'k_clone', 'k_swap', 'k_phantom'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  startMove(id: string) {
    const mv = MOVES[id];
    if (id === 'k_gaze' && (this.cds[id] || 0) > 0) return;
    if (id === 'k_colossus' && !(this.armor?.alive) && this.moon < 50 && this.phase < 2) { this.noEnergy('THIẾU NGUYỆT LỰC (50)'); return; }
    if (mv) super.startMove(id);
  }
  tryAction(a: Action): boolean { return super.tryAction(a); }
  private noEnergy(txt: string) { audio.ui(); this.g.flashSkillFail(); this.g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', txt); }

  protected moveStarted(mv: MoveDef) {
    const g = this.g;
    if (mv.id === 'k_fire' || mv.id === 'k_thorn' || mv.id === 'k_dragon') for (const k of ['k_fire', 'k_thorn', 'k_dragon']) this.cds[k] = mv.cd ?? 5;
    if (mv.special === 'cast' || mv.special === 'thorns') { audio.katon(mv.id === 'k_dragon'); this.lfx.eyeSigil(this.pos.clone().setY(this.pos.y + 1.4).addScaledVector(this.facing(_f), 0.8), 2.2, 0.5, mv.id === 'k_dragon' ? BLOOD : FIREc); }
    if (mv.special === 'swap') this.doSwap();
    if (mv.special === 'gaze') { audio.rinnegan(); }
    if (mv.special === 'colossus') { audio.charge(); g.fx.runeCircle(() => this.pos, 1.5, VIO, 4.5); }
    if (mv.id === 'k_riposte') this.lfx.eyeSigil(this.pos.clone().setY(this.pos.y + 1.7), 2.4, 0.5, VIO);
    // the colossus and the mirrors echo every real attack
    const foe = this.hostile;
    if (foe && !mv.skill && mv.id !== 'k_read' && mv.hits?.length) {
      const heavy = mv.finisher || mv.id === 'k_san';
      if (heavy) this.armor?.assist(foe);
    }
  }
  private doSwap() {
    const g = this.g, foe = this.hostile;
    let c = this.liveClones().find((k) => k.state === 'follow');
    if (!c) { this.summonClones(Math.max(1, this.liveClones().length + 1)); c = this.liveClones()[this.liveClones().length - 1]; if (c) { c.state = 'follow'; } }
    if (!c || !foe) return;
    // choose a flank of the foe; the clone steps into the owner's old place as a decoy
    const a = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z) + (this.g.combatRandom() < 0.5 ? 1 : -1) * 2.2;
    const spot = new THREE.Vector3(foe.pos.x + Math.sin(a) * (foe.radius + 2.0), this.pos.y, foe.pos.z + Math.cos(a) * (foe.radius + 2.0));
    const old = this.pos.clone();
    this.lfx.ripple(old, 2.4); this.lfx.shatter(old.clone().setY(old.y + 1.2), VIO, 0.4);
    c.pos.copy(old); c.state = 'follow';
    this.pos.copy(spot); this.collideTerrain();
    this.yaw = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z);
    this.lfx.ripple(this.pos.clone(), 2.4); g.fx.dashLine(old, this.pos, this.theme, 1.2); audio.shunshin(); g.speedLines(0.2);
  }

  protected moveTick(mv: MoveDef, t: number, _p: number, dt: number) {
    const g = this.g, fw = this.facing(_f), o = this.hostile;
    switch (mv.special) {
      case 'clone': if (t >= 0.28 && !this.fired.has('c')) { this.fired.add('c'); this.summonClones(this.maxClones); this.lfx.eyeSigil(this.pos.clone().setY(this.pos.y + 1.6), 3, 0.7, VIO); } break;
      case 'phantom':
        if (t >= 0.42 && !this.fired.has('p') && o) {
          this.fired.add('p');
          if (this.liveClones().length < 2) this.summonClones(2);
          const base = Math.atan2(this.pos.x - o.pos.x, this.pos.z - o.pos.z);
          this.liveClones().slice(0, 3).forEach((c, i) => { c.state = 'follow'; c.cd = 0; c.order(o, 0, 10, base + (i - 0.5) * 2.1 + Math.PI, i % 4); });
        }
        break;
      case 'meteor':
        if (t >= 0.3 && !this.fired.has('m') && o) { this.fired.add('m'); this.meteors(o); }
        if (!this.fired.has('hv')) { this.fired.add('hv'); }
        break;
      case 'colossus':
        if (t >= 0.5 && !this.fired.has('col')) {
          this.fired.add('col');
          if (!(this.armor?.alive) && this.phase < 2) this.moon = Math.max(0, this.moon - 50);
          this.summonArmor(false);
        }
        break;
      case 'gaze':
        if (t >= 0.4 && !this.fired.has('gz')) {
          this.fired.add('gz');
          if (o && o.alive && this.distTo(o) < 15) {
            this.gazeFoe = o; this.gazeT = 4;
            o.rootT = Math.max(o.rootT, 1.4); o.noDodgeT = Math.max(o.noDodgeT, 2.8); o.curseT = Math.max(o.curseT, 3.2); o.dreadT = Math.max(o.dreadT, 1.2);
            this.lfx.eyeSigil(o.center().setY(o.pos.y + 2.3), 3.4, 1.2, this.phase >= 2 ? BLOOD : VIO);
            this.lfx.eyeSigil(o.pos.clone().setY(o.pos.y + 0.1), 5, 1.4, VIO, true);
            g.fx.bolt(this.pos.clone().setY(this.pos.y + 1.7), o.center(), VIO, 0.25, 0.2, 0.05, false);
            g.callout('NGUYỆT NHÃN KHÓA MỤC!', 'Đối thủ bị đọc thấu — không né, dễ tổn thương', 'skill', this === g.player ? 'p' : 'b'); g.post.impactFrame(0.05, 0xc58bff);
          } else g.damageNumber(this.pos.clone().setY(this.pos.y + 2.3), 0, 'info', 'KHÔNG THẤY MỤC TIÊU');
        }
        if (t >= 0.9 && !this.fired.has('gz2') && this.gazeFoe && this.gazeFoe.alive) {
          this.fired.add('gz2');
          if (this.liveClones().length < 2) this.summonClones(2);
          const foe = this.gazeFoe, base = Math.atan2(this.pos.x - foe.pos.x, this.pos.z - foe.pos.z);
          this.liveClones().forEach((c, i) => { c.state = 'follow'; c.cd = 0; c.order(foe, i * 0.12, 9, base + Math.PI * 0.66 * (i % 2 ? 1 : -1) + i * 0.4, (i + 1) % 4); });
          this.armor?.assist(foe);
        }
        break;
      case 'throw': this.tickThrow(t, fw, o); break;
      case 'thorns': break;
    }
    void dt;
  }
  private tickThrow(t: number, fw: THREE.Vector3, o: Target | null) {
    const g = this.g;
    if (t >= 0.16 && !this.fired.has('grab')) {
      this.fired.add('grab');
      if (o && o.alive && o.kind !== 'boss' && this.distTo(o) < 3.8 && Math.abs(o.pos.y - this.pos.y) < 2 && grabbable(o) && this.throwHold.take(o)) { this.held = { opp: o }; audio.perfect(); g.hitstop(0.08); g.fx.sparks(o.center(), 12, VIO, 8); }
      else { this.mt = Math.max(this.mt, 0.8); }
    }
    const e = this.held?.opp;
    if (!e) return;
    if (!e.alive) { this.releaseHeld(); return; }
    if (t < 0.62) { const k = eo((t - 0.16) / 0.34); e.pos.set(this.pos.x + fw.x * (1.2 - k * 0.3), this.floorAt() + k * 1.9, this.pos.z + fw.z * (1.2 - k * 0.3)); }
    else if (!this.fired.has('th')) {
      this.fired.add('th');
      const at = _v.set(this.pos.x + fw.x * 2.3, this.floorAt(), this.pos.z + fw.z * 2.3).clone();
      e.pos.copy(at); this.releaseHeld();
      audio.boom(); g.shake(0.8); g.fx.crack(at, 3, VIO); g.fx.ring(at, 4, VIO, 0.4); g.fx.debris(at, 12, 0x3a2a60); this.lfx.ripple(at, 3.2);
      this.strike(e, 20, 5, -8, 'slam', fw.clone(), 'huge', 0.14, 0.9);
      const c = this.liveClones().find((k) => k.cd <= 0); if (c) c.order(e, 0.18, 9, Math.atan2(fw.x, fw.z) + Math.PI, 3);
    }
  }
  /** Nguyệt Thạch Giáng — warning sigils, then rocks fall around (and on) the foe. */
  private meteors(o: Target) {
    const g = this.g, fire = this.phase >= 2 ? BLOOD : VIO;
    const base = o.pos.clone();
    for (let i = 0; i < 6; i++) {
      const p = i === 0 ? base.clone() : base.clone().add(new THREE.Vector3(this.g.combatRange(-4.2, 4.2), 0, this.g.combatRange(-4.2, 4.2)));
      p.y = this.floorAt(p);
      const delay = 0.15 + i * 0.2;
      this.later(delay - 0.1, () => this.lfx.eyeSigil(p.clone().setY(p.y + 0.1), 3.4, 0.6, fire, true));
      this.later(delay, () => {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 0), new THREE.MeshToonMaterial({ color: 0x3b2f58, emissive: 0x6a3ab0, emissiveIntensity: 0.8 }));
        rock.position.set(p.x, p.y + 16, p.z); rock.scale.setScalar(1.3);
        g.fx.addTimed(rock, 0.3, (k) => { rock.position.y = p.y + 0.8 + 15 * k * k; rock.rotation.x += 0.3; rock.rotation.z += 0.2; });
        this.later(0.3, () => {
          g.fx.ring(p, 3.6, fire, 0.4); g.fx.crack(p, 2.6, fire); g.fx.debris(p, 14, 0x3b2f58); g.fx.dustPuff(p, 8, 0x8a7ab0, 1.5); g.post.shockAt(p.clone().setY(p.y + 1), 0.6, 1.2, 0.45); g.shake(0.35); audio.boom(); g.world.blast(p, 8, 9);
          for (const e of this.foes) {
            if (!e.alive) continue;
            if (Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 2.5 + e.radius) { const dir = _w.set(e.pos.x - p.x, 0, e.pos.z - p.z); if (dir.lengthSq() < 0.01) dir.copy(this.facing(_f)); dir.normalize(); this.strike(e, i === 0 ? 14 : 8, 4, 7, 'launch', dir.clone(), 'heavy', 0.07, 0.4); }
          }
        });
      });
    }
  }

  // ---------------------------------------------------------------- hit visuals
  protected onHitVfx(h: HitDef) {
    const g = this.g, fw = this.facing(_f);
    const front = this.pos.clone().addScaledVector(fw, Math.min(h.range * 0.75, 2.6)).setY(this.pos.y + 1.1);
    if (h.vfx === 'kick') { g.fx.star(front, VIO, 2.0, 0.12, 4); g.fx.sparks(front, 8, VIO, 8); g.fx.ring(front, 1.6, 0xffffff, 0.2, 0, true); }
    else if (h.vfx === 'kickHeavy') { g.fx.star(front, 0xffffff, 3.0, 0.14, 4); g.fx.ring(front, 2.6, VIO, 0.3, 0, true); g.fx.pressureLines(front, fw, 10, VIO, 1.6); g.fx.sparks(front, 14, VIO, 10); audio.boom(); }
    else if (h.vfx === 'thorns') {
      this.lfx.thornLine(this.pos.clone().setY(this.floorAt()), fw.clone(), h.range, 9, 3.4); this.lfx.ripple(this.pos.clone().addScaledVector(fw, 2), 3); audio.boom(); g.shake(0.5);
      g.world.blast(this.pos.clone().addScaledVector(fw, h.range * 0.5), h.range, 9);
    }
  }
  protected onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, h?: HitDef) {
    this.gain(Math.min(6, 1.5 + d * 0.2));
    if (this.cloneDealing) return;
    // combo extension: a free clone strikes from another angle a beat after the real blow
    if (e.alive && (this.state === 'attack' || this.state === 'ult') && this.move && !this.move.special?.match(/throw|counter/)) {
      const c = this.liveClones().find((k) => k.cd <= 0 && k.state === 'follow');
      if (c && this.g.combatRandom() < 0.75) c.order(e, 0.14, Math.max(3, Math.round(d * 0.45)), Math.atan2(-dir.x, -dir.z) + this.g.combatRange(-1.4, 1.4) + (this.g.combatRandom() < 0.5 ? 1.2 : -1.2), -1);
      if (h && (h.react === 'knock' || h.react === 'launch')) this.armor?.assist(e);
    }
  }

  // ---------------------------------------------------------------- per-frame
  protected postUpdate(dt: number) {
    const g = this.g;
    // schedule
    for (let i = this.sched.length - 1; i >= 0; i--) { const s = this.sched[i]; s.t -= dt; if (s.t <= 0) { this.sched.splice(i, 1); s.fn(); } }
    this.guardCd -= dt; this.gazeT -= dt; this.readStackT -= dt; if (this.readStackT <= 0 && this.readStacks > 0) { this.readStacks--; this.readStackT = 3; }
    // blood-moon phase burns its fuel
    if (this.hot && (this.state as string) !== 'ult') { this.moon -= dt * 2.4; if (this.moon <= 32) { this.hot = false; this.syncPhase(); } }
    else if (this.state === 'move' && this.calmT > 4) this.moon = Math.max(0, this.moon - dt * 1.2);
    if (this.mid && this.moon < 22) { this.mid = false; this.syncPhase(); }
    // minions
    this.clones.forEach((c) => c.update(dt));
    this.clones = this.clones.filter((c) => c.alive);
    this.armor?.update(dt); if (this.armor && !this.armor.alive) this.armor = null;
    this.minions = [...this.clones, ...(this.armor ? [this.armor] : [])];
    if (this.move?.special !== 'throw' && this.held) this.releaseHeld();
    // moon & mood
    const moonWant = (this === g.player || !!g.duel) && (this.state === 'ult' || this.hot) ? 1 : 0;
    this.lfx.setMoon(moonWant, this.pos);
    if (this.hot || (this.state as string) === 'ult') { this.moodDim = Math.max(this.moodDim, 0.28); this.moodCol = 0xff6a88; }
    else if (this.moodDim > 0 && (this.state as string) !== 'ult') this.moodDim = Math.max(0, this.moodDim - dt);
    // cape & hair
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.km.cape.rotation.x = 0.08 + Math.min(0.9, sp * 0.07) + Math.sin(g.time * 3) * 0.03 + (this.state === 'attack' ? 0.25 : 0);
    this.km.hair.rotation.x = Math.min(0.3, sp * 0.03) + Math.sin(g.time * 4) * 0.02;
    // Moon-Eye prediction lane (shown for the human; the AI reads the same data)
    this.updateRead(dt);
    const pulse = this.readFx > 0 ? 1 : 0;
    this.km.eyes.forEach((e) => ((e.material as THREE.MeshToonMaterial).emissiveIntensity = 1 + pulse * 1.5));
  }
  private updateRead(dt: number) {
    const g = this.g;
    let best = 0, from: THREE.Vector3 | null = null, yaw = 0, len = 6, wide = 2.2;
    for (const e of this.foes) {
      if (!e.alive || e.frozen || Math.abs(e.pos.y - this.pos.y) > 3) continue;
      if (e.kind !== 'fighter') {
        const tt = e.threat(this.pos);
        if (tt < 0 || tt > 0.6) continue;
        const a = 1 - tt / 0.6, d = this.distTo(e);
        if (a > best && d < 11) { best = a; from = e.pos; yaw = e.yaw; len = Math.min(10, d + 2); wide = 2.4; }
        continue;
      }
      if (e.state !== 'attack' || !e.move) continue;
      const hs = e.move.hits, h = hs?.[e.hitIdx];
      let tt = Infinity;
      if (h) tt = h.t - e.mt; else if (e.move.dash?.length) tt = e.move.dash[0].t1 - e.mt; else if (e.move.proj?.length) tt = e.move.proj[0].t - e.mt;
      if (tt < -0.05 || tt > 0.6) continue;
      const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
      if (d > 11) continue;
      const a = 1 - Math.max(0, tt) / 0.6;
      if (a > best) { best = a; from = e.pos; yaw = e.yaw; len = Math.min(10, (h?.range ?? e.move.dash?.[0]?.max ?? 8) + 1.5); wide = h && h.arc >= 150 ? len * 1.6 : 2.4; }
    }
    const readShot = (p: { pos: THREE.Vector3; dir: THREE.Vector3 }) => {
      if (Math.abs(p.pos.y - this.pos.y - 1) > 2.5) return;
      const rel = _v.set(this.pos.x - p.pos.x, 0, this.pos.z - p.pos.z), d = rel.length();
      if (d > 16 || rel.normalize().dot(p.dir) < 0.5) return;
      const a = 1 - d / 16;
      if (a > best) { best = a; from = p.pos; yaw = Math.atan2(p.dir.x, p.dir.z); len = Math.min(14, d + 2); wide = 2; }
    };
    for (const p of g.projs) if (g.hostileProjectile(p, this)) readShot(p);
    if (g.war && g.war.kind !== 'trump') for (const p of g.war.projs) if (!p.reflectedBy) readShot(p);
    this.readFx = best > 0.15 ? 1 : Math.max(0, this.readFx - dt * 3);
    if (this === g.player && from && best > 0.1 && (this.state as string) !== 'ult') this.lfx.readLane(new THREE.Vector3(from.x, this.floorAt(), from.z), yaw, len, wide, Math.min(1, best * 1.4), this.phase >= 2);
    else this.lfx.hideLane();
    if (from && best > 0.55 && this.laneT <= 0 && this === g.player) { this.laneT = 0.5; this.lfx.eyeSigil(this.pos.clone().setY(this.pos.y + 1.75), 1.2, 0.3, VIO); }
    this.laneT -= dt;
  }

  // ---------------------------------------------------------------- ULTIMATE: Nguyệt Thực Vô Hạn
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.releaseHeld();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear(); this.applyStyle(3);
    const o = this.cinematicTarget(); this.ultOpp = o;
    if (o) this.ultHold.take(o);
    if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); }
    g.callout(...ULTIMATES.kagetsu, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Nguyệt Thực Vô Hạn');
    g.cineShot('kg_ult', this);
    g.say2(this, 'Hãy nhìn vào mắt ta. Từ giờ, mọi con đường đều là gương.');
    audio.gong(); audio.rinnegan(); g.flash(0.5);
    this.lfx.eyeSigil(this.pos.clone().setY(this.pos.y + 1.7), 4.5, 1.5, BLOOD);
    g.fx.runeCircle(() => this.pos, 1.8, BLOOD, 5);
    g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.9, 1.5, 0.7);
    this.clones.forEach((c) => c.die(false)); this.clones = [];
  }
  updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT, o = this.ultOpp, fw = this.facing(_f);
    const T1 = 1.4, T2 = 3.0, T3 = 4.2, END = 5.4;
    let pose: Pose = merge(KST[3], { armR: [-2.7, 0.1, -0.3], elbowR: [-0.5, 0, 0] });
    if (t < T1) {
      g.fx.aura(this.pos, Math.random() < 0.5 ? BLOOD : VIO, 4, 2.4); g.fx.chargeIn(this.pos, Math.random() < 0.6 ? BLOOD : VIO, 3, 4);
      if (t > 0.4 && !this.fired.has('m')) { this.fired.add('m'); audio.charge(); g.shake(0.35); }
      if (t > 0.9 && !this.fired.has('m2')) { this.fired.add('m2'); g.flash(0.5); g.post.setGrade(0xff8898, 0.5); this.moodDim = 0.5; this.moodCol = 0xff4060; g.fx.ring(this.pos, 7, BLOOD, 0.6); }
      if (o) { g.post.warpKey('ultKg', o.center(), 0, 4, 0.5); if (Math.random() < 0.3) g.fx.glow.spawn(o.pos.x + rnd(-1, 1), o.pos.y + rnd(0, 2), o.pos.z + rnd(-1, 1), 0, 1, 0, 0.5, 0.06, BLOOD, 0, 0, { kind: 2, hdr: 2.4 }); }
    } else if (t < T2) {
      // three reflections of Kagetsu close around the frozen foe and cut in turn
      if (!this.fired.has('tri') && o) {
        this.fired.add('tri'); g.flash(1); audio.thunder(); g.shake(0.7); g.post.impactFrame(0.07, 0xff4060);
        for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283 + 0.5; const at = new THREE.Vector3(o.pos.x + Math.sin(a) * 3.8, this.ultBaseY, o.pos.z + Math.cos(a) * 3.8); const c = new MirrorClone(this, at, i % 2, 6, true); c.yaw = Math.atan2(o.pos.x - at.x, o.pos.z - at.z); c.state = 'follow'; this.clones.push(c); }
        this.lfx.eyeSigil(o.pos.clone().setY(o.pos.y + 0.1), 9, 2.8, BLOOD, true);
      }
      const N = 9, step = (T2 - T1 - 0.2) / N, i = Math.floor((t - T1) / step);
      if (o && i < N && i >= this.ultIdx) {
        this.ultIdx = i + 1;
        const cs = this.liveClones(), c = cs.length ? cs[i % cs.length] : null;
        const dd = this.dirTo(o);
        if (c) { c.state = 'follow'; c.cd = 0; c.order(o, 0, 5, c.slot * 2 + i * 2.1, i % 4); }
        // the real body joins every third cut
        if (i % 3 === 2) { const from = this.pos.clone(); const a = i * 2.4 + 0.6; if (!g.tower) this.pos.set(o.pos.x + Math.sin(a) * 3.4, this.ultBaseY, o.pos.z + Math.cos(a) * 3.4); this.collideTerrain(); const d2 = this.dirTo(o); this.yaw = Math.atan2(d2.x, d2.z); g.fx.dashLine(from, this.pos, this.theme); g.fx.slash(o.pos, this.yaw, { roll: (i % 3) - 1, a0: -130, a1: 120, r: 3, w: 1.4, col: BLOOD }, 1.3, 1, { power: 0.9, theme: this.theme }); this.cloneDealing = true; this.strike(o, 7, 0.3, 0, 'light', dd, 'heavy', 0.03, 0.3); this.cloneDealing = false; audio.swing(1.4); }
        g.fx.sparks(o.center(), 8, i % 2 ? BLOOD : VIO, 9);
      }
      const heldY = o && this.ultHold.height(o);
      if (o?.alive && o.kind !== 'boss' && heldY != null) o.pos.y = heldY + 0.4 + Math.sin(t * 8) * 0.04;
      pose = merge(KST[3], { armR: [-1.4, 0.1, -0.2], elbowR: [-0.2, 0, 0] });
    } else if (t < END) {
      if (t >= T2 && !this.fired.has('ar')) {
        this.fired.add('ar'); audio.boom(); g.shake(0.8); g.cineShot('kg_ultEnd', this);
        if (this.armor?.alive) this.armor.collapse(false);
        this.armor = new SpiritArmor(this, 11); this.armor.riseT = 1.0;
        if (o) { this.armor.pos.set(o.pos.x - fw.x * 4.5, this.ultBaseY, o.pos.z - fw.z * 4.5); this.armor.pos.x += -fw.z * 3; this.armor.pos.z += fw.x * 3; this.armor.yaw = Math.atan2(o.pos.x - this.armor.pos.x, o.pos.z - this.armor.pos.z); }
        this.minions = [...this.clones, this.armor];
      }
      if (this.armor) { this.armor.cd = 99; if (t > T2 + 1.0 && this.armor.state === 'idle' && !this.fired.has('aw')) { this.fired.add('aw'); this.armor.kind = 'slam'; this.armor.state = 'wind'; this.armor.st = 0; this.armor.hitDone = false; } }
      if (t >= T3 && !this.fired.has('fin') && o) {
        this.fired.add('fin');
        const dd = this.dirTo(o);
        this.ultHold.release(o);
        if (this.armor) { this.armor.pos.copy(o.pos).addScaledVector(dd, -5.5); this.armor.state = 'strike'; this.armor.kind = 'slam'; this.armor.st = 0; this.armor.hitDone = true; this.armor.yaw = Math.atan2(dd.x, dd.z); }
        if (!g.tower) this.pos.copy(o.pos).addScaledVector(dd, -(6.5 + o.radius)).setY(this.ultBaseY);
        this.collideTerrain(); this.yaw = Math.atan2(dd.x, dd.z); const f2 = this.facing(_f);
        audio.boom(); audio.thunder(); audio.clang();
        g.flash(1); g.shake(1.6); g.slowmo(0.2, 1.1); g.post.impactFrame(0.09, 0xffffff);
        const redCut = g.fx.worldCut(this.pos.clone().addScaledVector(f2, 1.5), this.yaw, 44, BLOOD, true);
        const violetCut = g.fx.worldCut(this.pos.clone().addScaledVector(f2, 1.5), this.yaw + 0.5, 30, VIO, true);
        this.ultimateCrossWalls = redCut && violetCut ? [redCut, violetCut] : null;
        g.fx.ring(this.pos, 12, BLOOD, 0.8); g.fx.ring(o.pos, 9, 0xffffff, 0.7);
        for (let k = 1; k < 8; k++) { const p = this.pos.clone().addScaledVector(f2, k * 4); g.fx.crack(p, 3, BLOOD); g.fx.debris(p, 6, 0x3a2a60); }
        g.world.blast(o.pos, 24, 18);
        for (let k = 0; k < 3; k++) g.fx.slash(o.pos, this.yaw + k, { roll: Math.PI / 2 + k * 0.3, a0: 130, a1: -60, r: 4 + k * 0.5, w: 2, col: k ? BLOOD : 0xffffff }, 1.2, 1, { power: 1.0, theme: this.theme, stageVeil: .96 });
        this.cloneDealing = true; this.strike(o, 48, 12, 13, 'launch', dd, 'huge', 0.2, 1.4); this.cloneDealing = false;
        g.say2(this, 'Trăng đã tròn. Hết rồi.');
      }
      pose = t < T3 ? merge(KST[3], { armR: [-2.5, 0.1, -0.3], elbowR: [-0.6, 0, 0] }) : POSE_SHEATHE;
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear();
      this.ultHold.clear(); this.ultOpp = null; this.ultimateCrossWalls = null;
      g.post.setGrade(0xffffff, 0); this.moodDim = 0;
      this.gain(24);
    }
    return pose;
  }
}
const FIREc = THEMES.kagetsu.accent;
void [hdr, L_STAND, A_BACK_R, burn];
