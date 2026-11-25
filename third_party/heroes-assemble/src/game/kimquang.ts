import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildKimQuang, buildAvatar, type KimQuangModel, type AvatarModel } from './kimquangModel';
import { KQ_ST, KQ_CHAINS, KQ_HUD_SKILLS, kqLocomotion, KQ_CHARGE, KQ_MEDITATE, AV_CLIPS, type AvClip, type AvHit } from './kimquangMoves';
import type { HitDef, MoveDef } from './moves';
import { THEMES, P_STREAK, P_EMBER, rnd, type FxTheme } from './fx';
import { LimbRibbon } from './charVfx';
import { PsychicFX } from './vfx/psychicFx';
import { merge, torso, L_WIDE, L_STAND } from './poses';
import { samplePose, box, toon, JOINTS, type Pose } from './rig';
import { CinematicHold } from './fighterUtil';
import { characterAudio } from './audio';
const audio = characterAudio('kimquang');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Vector3(), _w = new THREE.Vector3();
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
const GOLD = 0xffc53a, PALE = 0xfff2b0, WHITE = 0xffffff, EMBERC = 0xff8a3a, DUST = 0x9a8a78;
const POSE_HELD: Pose = merge(torso(0, -0.3), { thighL: [-0.6, 0, 0.3], thighR: [-0.4, 0, -0.3], kneeL: [0.9, 0, 0], kneeR: [0.7, 0, 0], armR: [-1.0, 0.3, -1.2], armL: [-1.0, -0.3, 1.2], elbowR: [-0.8, 0, 0], elbowL: [-0.8, 0, 0], head: [0.3, 0, 0] });

// ---- the avatar's own ultimate clip: pray → open → clap → raise → heaven palm ----
const A_PRAY: Pose = { armR: [-1.1, 0.75, -0.2], elbowR: [-1.75, 0, 0], handR: [-0.2, 0, 0], armL: [-1.1, -0.75, 0.2], elbowL: [-1.75, 0, 0], handL: [-0.2, 0, 0] };
const A_OPEN: Pose = { armR: [-1.5, -0.2, -1.3], elbowR: [-0.2, 0, 0], handR: [-0.2, 0, -0.4], armL: [-1.5, 0.2, 1.3], elbowL: [-0.2, 0, 0], handL: [-0.2, 0, 0.4] };
const A_CLAP: Pose = { armR: [-1.75, 0.75, -0.1], elbowR: [-0.2, 0, 0], handR: [-0.2, 0, 0], armL: [-1.75, -0.75, 0.1], elbowL: [-0.2, 0, 0], handL: [-0.2, 0, 0] };
const A_SKY: Pose = { armR: [-3.05, 0.1, -0.2], elbowR: [-0.1, 0, 0], handR: [-1.3, 0, 0], armL: [-0.8, -0.5, 0.6], elbowL: [-1.5, 0, 0] };
const A_DOWN: Pose = { armR: [-0.9, 0.1, -0.15], elbowR: [-0.05, 0, 0], handR: [-1.5, 0, 0], armL: [-0.5, -0.5, 0.6], elbowL: [-1.5, 0, 0] };
const ULT_CLIP: AvClip = {
  dur: 4.4, rate: 7, place: 'behind', grow: 2.4,
  keys: [[0, merge(torso(0, 0), L_STAND, A_PRAY)], [1.15, merge(torso(0, -0.1), L_WIDE, A_PRAY)], [1.45, merge(torso(0, -0.2), L_WIDE, A_OPEN)], [1.8, merge(torso(0, 0.2), L_WIDE, A_CLAP)], [2.3, merge(torso(0.2, -0.3), L_WIDE, A_SKY)], [2.85, merge(torso(0.2, -0.35), L_WIDE, A_SKY)], [3.0, merge(torso(-0.2, 0.8), L_WIDE, A_DOWN)], [4.4, merge(torso(0, 0.5), L_WIDE, A_DOWN)]],
  reach: [2.4, 3.0, 4.2, 1.2, 'R'], hits: [],
};

// =====================================================================================================
//  PHÁP TƯỚNG — companion entity driven by four animation layers:
//   L0 ECHO      delayed copy of the commander's live joint rotations (same 17-joint skeleton → 1:1 retarget)
//   L1 CLIP      avatar-only keyframed clip with its own clock (AV_CLIPS[moveId]); cross-faded with L0 by weight
//   L2 ADDITIVE  procedural breathing, head look-at toward the foe, halo spin, ribbon spring sway
//   L3 IK-ISH    arm reach: elbow / hand joints slide along the bone axis with light-sleeves filling the gap
//  Root motion: critically-damped spring follow behind (or over / in front of) the commander, plus clip lunges.
// =====================================================================================================
class PhapTuong {
  m: AvatarModel;
  vis = 0; visWant = 0;
  baseScale = 2.55; grow = 1; growWant = 1;
  pos = new THREE.Vector3(); vel = new THREE.Vector3(); yaw = 0;
  clip: AvClip | null = null; clipId = ''; ct = 0; fired = new Set<number>();
  weight = 0;
  private hist: { t: number; q: THREE.Quaternion[] }[] = [];
  private histIdx = 0;
  private echoQ = JOINTS.map(() => new THREE.Quaternion());
  private clipQ = JOINTS.map(() => new THREE.Quaternion());
  private clipP = new THREE.Vector3();
  private ribbonVel = 0; private ribbonAng = 0;
  private sleeves: { R: THREE.Mesh[]; L: THREE.Mesh[] };
  ext = { R: 0, L: 0 };
  flash = 0;
  private placed = false;

  constructor(private o: KimQuang) {
    this.m = buildAvatar();
    o.g.scene.add(this.m.rig.root);
    this.m.rig.root.visible = false;
    for (let i = 0; i < 36; i++) this.hist.push({ t: -10, q: JOINTS.map(() => new THREE.Quaternion()) });
    const SLEEVE = toon(0xfff0b0, 0xffb020, true); SLEEVE.transparent = true; SLEEVE.opacity = 0.55; SLEEVE.depthWrite = false; this.m.mats.push(SLEEVE); SLEEVE.userData.baseOp = 0.55;
    const mk = (parent: THREE.Object3D) => { const b = box(parent, 0.16, 1, 0.16, SLEEVE, 0, 0, 0); b.visible = false; b.castShadow = false; b.renderOrder = 2; return b; };
    const J = this.m.rig.j;
    this.sleeves = { R: [mk(J.armR), mk(J.elbowR)], L: [mk(J.armL), mk(J.elbowL)] };
  }
  get manifested() { return this.vis > 0.5; }
  get active() { return this.vis > 0.05; }
  play(id: string, clip: AvClip) {
    this.clip = clip; this.clipId = id; this.ct = 0; this.fired.clear(); this.visWant = 1; this.flash = 0.5;
    this.growWant = clip.grow ?? 1;
  }
  stop() { this.clip = null; this.clipId = ''; this.growWant = 1; }
  palm(h: 'R' | 'L', out = new THREE.Vector3()) { return (h === 'R' ? this.m.palmR : this.m.palmL).getWorldPosition(out); }
  chest(out = new THREE.Vector3()) { return this.m.rig.j.chest.getWorldPosition(out); }
  hide() { this.visWant = 0; this.stop(); }
  snapTo() { this.placed = false; }

  /** record the commander's current skeleton for the delayed echo layer */
  private record(t: number) {
    const slot = this.hist[this.histIdx];
    slot.t = t;
    const list = this.o.rig.list;
    for (let i = 0; i < list.length; i++) slot.q[i].copy(list[i].quaternion);
    this.histIdx = (this.histIdx + 1) % this.hist.length;
  }
  private sampleEcho(t: number) {
    // newest frame not newer than t (frames are in ring order)
    let best = this.hist[(this.histIdx - 1 + this.hist.length) % this.hist.length];
    for (let k = 1; k <= this.hist.length; k++) {
      const f = this.hist[(this.histIdx - k + this.hist.length) % this.hist.length];
      if (f.t <= t) { best = f; break; }
    }
    for (let i = 0; i < this.echoQ.length; i++) this.echoQ[i].copy(best.q[i]);
  }
  private reachProfile(r: AvClip['reach'], t: number) {
    if (!r) return 0;
    const [t0, t1, t2, e] = r;
    if (t < t0 || t > t2 + 0.2) return 0;
    if (t < t1) { const k = (t - t0) / Math.max(0.01, t1 - t0); return e * (1 - Math.pow(1 - k, 3)); }
    if (t < t2) return e;
    return e * (1 - (t - t2) / 0.2);
  }

  update(dt: number) {
    const o = this.o, g = o.g, rig = this.m.rig, J = rig.j;
    this.record(g.time);
    // ---- visibility / dissolve ----
    this.vis += (this.visWant > this.vis ? 4.5 : -3) * dt;
    this.vis = THREE.MathUtils.clamp(this.vis, 0, 1);
    const wasVisible = rig.root.visible;
    rig.root.visible = this.vis > 0.01 && o.root.visible;
    if (!rig.root.visible) { this.placed = false; this.weight = 0; return; }
    if (!wasVisible) { audio.charge(); g.fx.pillar(o.pos.clone(), GOLD, 0.6, 1.4, 10); }
    this.flash = Math.max(0, this.flash - dt * 2);
    const op = (0.2 + 0.8 * this.vis) * (0.9 + Math.sin(g.time * 7) * 0.05);
    for (const m of this.m.mats) { m.opacity = (m.userData.baseOp ?? 0.6) * op; m.emissiveIntensity = 1 + this.flash * 2 + o.quang * 0.006; }
    // ---- clip clock ----
    const clip = this.clip;
    if (clip) { this.ct += dt; if (this.ct >= clip.dur) this.stop(); }
    // ---- scale (grow on manifest, clip growth, ultimate growth) ----
    this.grow += (this.growWant - this.grow) * Math.min(1, 3 * dt);
    const s = this.baseScale * this.grow * (0.55 + 0.45 * (1 - Math.pow(1 - this.vis, 3)));
    rig.root.scale.setScalar(s);
    // ---- root placement: spring-damper follow ----
    const fw = o.facing(_v);
    const place = clip?.place ?? 'behind';
    const tgt = _w.copy(o.pos);
    if (place === 'behind') tgt.addScaledVector(fw, -1.35 * this.grow).setY(o.pos.y + 0.12);
    else if (place === 'over') tgt.addScaledVector(fw, -0.6).setY(o.pos.y + 1.2);
    else tgt.addScaledVector(fw, 1.3).setY(o.pos.y);
    if (o.state === 'ult') tgt.setY(o.ultBaseY + 0.2);
    if (clip?.lunge) { const [a, b, d] = clip.lunge; const k = THREE.MathUtils.clamp((this.ct - a) / Math.max(0.01, b - a), 0, 1); const back = clip.dur - this.ct < 0.3 ? (clip.dur - this.ct) / 0.3 : 1; tgt.addScaledVector(fw, d * (1 - Math.pow(1 - k, 2)) * back); }
    // hover bob
    tgt.y += Math.sin(g.time * 1.4) * 0.08;
    if (!this.placed) { this.pos.copy(tgt).setY(tgt.y - 2.5); this.vel.set(0, 0, 0); this.yaw = o.yaw; this.placed = true; }
    const k = place === 'front' ? 140 : 70, c = 2 * Math.sqrt(k);
    this.vel.x += ((tgt.x - this.pos.x) * k - this.vel.x * c) * dt;
    this.vel.y += ((tgt.y - this.pos.y) * k - this.vel.y * c) * dt;
    this.vel.z += ((tgt.z - this.pos.z) * k - this.vel.z * c) * dt;
    this.pos.addScaledVector(this.vel, dt);
    rig.root.position.copy(this.pos);
    let dy = o.yaw - this.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    this.yaw += dy * Math.min(1, (clip ? 10 : 6) * dt);
    rig.root.rotation.y = this.yaw;
    // ---- L0 echo + L1 clip, cross-faded ----
    this.sampleEcho(g.time - (o.state === 'attack' ? 0.08 : 0.16));
    if (clip) samplePose(clip.keys, this.ct, this.clipQ, this.clipP);
    this.weight += ((clip ? 1 : 0) - this.weight) * Math.min(1, (clip ? 14 : 5) * dt);
    for (let i = 0; i < rig.tq.length; i++) rig.tq[i].slerpQuaternions(this.echoQ[i], this.clipQ[i], this.weight);
    rig.hipT.lerpVectors(o.rig.hipT, this.clipP, this.weight);
    // ---- L2 additive procedural ----
    const br = Math.sin(g.time * 1.6) * 0.035;
    rig.tq[1].multiply(_q.setFromEuler(_e.set(br, 0, 0)));
    rig.tq[2].multiply(_q.setFromEuler(_e.set(-br * 0.6, 0, 0)));
    const foe = o.hostile;
    if (foe) {
      const d = _v2.set(foe.pos.x - this.pos.x, 0, foe.pos.z - this.pos.z);
      let ly = Math.atan2(d.x, d.z) - this.yaw; while (ly > Math.PI) ly -= Math.PI * 2; while (ly < -Math.PI) ly += Math.PI * 2;
      rig.tq[4].multiply(_q.setFromEuler(_e.set(0.12, THREE.MathUtils.clamp(ly, -0.7, 0.7) * 0.6, 0)));
    }
    rig.update(dt, clip ? clip.rate : 9);
    // ---- L3 arm reach ----
    const er = clip ? this.reachProfile(clip.reach, this.ct) : 0;
    const hand = clip?.reach?.[4] ?? 'R';
    const wantR = hand === 'R' || hand === 'RL' ? er : 0, wantL = hand === 'L' || hand === 'RL' ? er : 0;
    this.ext.R += (wantR - this.ext.R) * Math.min(1, 22 * dt); this.ext.L += (wantL - this.ext.L) * Math.min(1, 22 * dt);
    for (const side of ['R', 'L'] as const) {
      const e = this.ext[side];
      const elbow = side === 'R' ? J.elbowR : J.elbowL, hnd = side === 'R' ? J.handR : J.handL;
      elbow.position.y = -0.3 - e * 0.32; hnd.position.y = -0.27 - e * 0.32;
      const [s1, s2] = this.sleeves[side];
      const len1 = e * 0.32, on = e > 0.05;
      s1.visible = s2.visible = on;
      if (on) { s1.scale.set(1, len1 + 0.15, 1); s1.position.set(0, -0.3 - len1 * 0.5 + 0.05, 0); s2.scale.set(0.9, len1 + 0.15, 0.9); s2.position.set(0, -0.27 - len1 * 0.5 + 0.05, 0); }
      if (on && Math.random() < dt * 30 * e) { const p = this.palm(side, _c); g.fx.glow.spawn(p.x, p.y, p.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), 0.3, 0.12, PALE, 0, 1, { kind: P_EMBER, hdr: 2.4 }); }
    }
    // ---- halo, eye, ribbons ----
    const activity = clip ? 1 : o.state === 'attack' ? 0.6 : 0.1;
    this.m.halo.rotation.z += dt * (0.3 + activity * 2.5);
    this.m.eye.scale.setScalar(1 + Math.sin(g.time * 5) * 0.15 + this.flash);
    this.m.core.rotation.z = Math.PI / 4 + g.time * 0.8;
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.ribbonVel += ((Math.min(1.2, sp * 0.12) + 0.1 - this.ribbonAng) * 40 - this.ribbonVel * 7) * dt;
    this.ribbonAng += this.ribbonVel * dt;
    this.m.ribbons.forEach((r, i) => { r.rotation.x = this.ribbonAng + Math.sin(g.time * 2.3 + i) * 0.12; });
    // ambient motes rising from the form
    if (Math.random() < dt * 18 * this.vis) { const c2 = this.chest(_c); g.fx.glow.spawn(c2.x + rnd(-1.4, 1.4) * this.grow, c2.y + rnd(-2, 1) * this.grow, c2.z + rnd(-1.4, 1.4) * this.grow, 0, rnd(1, 2.5), 0, 0.9, 0.08, Math.random() < 0.7 ? GOLD : PALE, -0.5, 0.4, { kind: P_EMBER, hdr: 2 }); }
    // ---- clip hit events ----
    if (clip) clip.hits.forEach((h, i) => { if (this.ct >= h.t && !this.fired.has(i)) { this.fired.add(i); o.avHit(h); } });
  }
  dispose() { this.o.g.scene.remove(this.m.rig.root); }
}

interface RingWave { pos: THREE.Vector3; dir: THREE.Vector3; dist: number; max: number; r: number; speed: number; hit: Set<Target>; dmg: number; big: boolean; tick: number }
interface SkyPalm { at: THREE.Vector3; t: number; delay: number; mesh: THREE.Group; track: Target | null; done: boolean; R: number }

let skyHandProto: THREE.Group | null = null;
function skyHand(): THREE.Group {
  if (!skyHandProto) {
    const g = new THREE.Group();
    const M = toon(0xffd060, 0xc08010, true); M.transparent = true; M.opacity = 0.75; M.depthWrite = false;
    const W = toon(0xffffff, 0xffe0a0, true); W.transparent = true; W.opacity = 0.9; W.depthWrite = false;
    box(g, 2.6, 0.5, 2.8, M, 0, 0, 0);                    // palm (horizontal, facing down)
    for (let i = 0; i < 4; i++) box(g, 0.5, 0.42, 1.6, M, -0.95 + i * 0.63, 0, 2.1 + (i === 0 || i === 3 ? -0.2 : 0));
    box(g, 0.55, 0.42, 1.3, M, 1.6, 0, 0.3, 0, -0.6, 0);  // thumb
    box(g, 1.0, 0.1, 1.0, W, 0, -0.27, 0.1);              // sigil
    box(g, 1.6, 1.4, 1.6, M, 0, 0.6, -1.6);               // wrist
    g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.renderOrder = 2; } });
    skyHandProto = g;
  }
  const c = skyHandProto.clone(true);
  c.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = (m.material as THREE.Material).clone(); });
  return c;
}

/**
 * Kim Quang — Đại Thống Soái. Inspired by the archetype of a fleet supreme commander whose power
 * transforms into a divine golden giant. He balances rooted palm-fighting, mid-range avatar strikes
 * and space control, and accumulates Kim Quang (radiance) to keep the Pháp Tướng manifested.
 */
export class KimQuang extends Player {
  km: KimQuangModel;
  av: PhapTuong;
  psy: PsychicFX;
  quang = 25;
  /** sustained manifestation (≥ 60 radiance) */
  manifest = false;
  rings: RingWave[] = [];
  skyPalms: SkyPalm[] = [];
  ribbons: { R: LimbRibbon; L: LimbRibbon };
  private ultHold = new CinematicHold();
  private pendingEcho: { at: number; h: HitDef }[] = [];
  private chargeLv = 0;
  private coatVel = 0; private coatAng = 0;

  constructor(g: Game) {
    super(g);
    this.km = this.m as KimQuangModel;
    this.char = 'kimquang';
    this.maxHp = 290; this.hp = 290;
    this.walkSpeed = 6.8; this.runSpeed = 9.8;
    this.radius = 0.55; this.height = 2.0;
    this.auraCols = [0xffc53a, 0xfff2b0];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'kq_chanchuong', skl: 'kq_thiendinh' };
    this.chargeTimes = { atk: 0.6, skl: 0.6 };
    this.hudSkills = KQ_HUD_SKILLS;
    this.bladed = false;
    this.introQuote = 'Trận này ta đã tính trước mười nước. Ngươi chỉ cần đứng yên mà nhận lấy.';
    this.winQuotes = ['Kỷ luật thắng hỗn loạn. Luôn luôn là vậy.', 'Pháp Tướng chưa cần tới toàn lực.', 'Lui về đi. Trật tự đã được lập lại.'];
    this.psy = new PsychicFX(g.fx, () => g.combatRandom());
    this.psy.th = THEMES.kimquang;
    this.av = new PhapTuong(this);
    const tU = g.fx.timeU;
    this.ribbons = { R: new LimbRibbon(g.scene, GOLD, PALE, tU, 0.3), L: new LimbRibbon(g.scene, GOLD, PALE, tU, 0.3) };
  }

  protected build(): HeroModel { return buildKimQuang(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return KQ_ST[s] ?? KQ_ST[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return kqLocomotion(phase, speed01); }
  protected chargePose(): Pose { return this.chargeSkl > this.chargeAtk ? KQ_MEDITATE : KQ_CHARGE; }
  override updateSpirit() { /* no spirit blade */ }
  override applyStyle(s: number, force = false) { if (s === this.style && !force) return; this.style = s; }
  override get theme(): FxTheme { return this.manifest ? THEMES.kimquangAvatar : THEMES.kimquang; }
  override setVisible(v: boolean) {
    this.root.visible = v; this.m.spirit.visible = false;
    Object.values(this.ribbons).forEach((r) => (r.mesh.visible = v));
    if (!v) { this.psy.clear(); this.av.m.rig.root.visible = false; this.clearSky(); }
  }
  override get resource(): Resource {
    return { v: this.quang, max: 100, label: this.manifest ? 'KIM QUANG · PHÁP TƯỚNG HIỂN HIỆN' : 'KIM QUANG', color: this.manifest ? '#fff2b0' : '#ffc53a', hot: this.manifest };
  }
  override get statusText(): string | null {
    if (this.counterT > 0) return 'Hộ Thể thành công — J để phản chấn!';
    if (this.manifest) return 'Pháp Tướng hiển hiện: mọi đòn được đánh đồng bộ';
    if (this.quang >= 45) return `Kim Quang ${Math.round(this.quang)} — đạt 60 để Pháp Tướng hiển hiện`;
    return null;
  }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.resetUltHold(); this.ultTargets = [];
    this.quang = 25; this.manifest = false; this.rings = []; this.pendingEcho = [];
    this.pendingRing = this.coatVel = this.coatAng = 0;
    this.km.crown.visible = false;
    if (this.psy) this.psy.clear();
    if (this.skyPalms) this.clearSky();
    this.av.hide(); this.av.vis = 0; this.av.m.rig.root.visible = false; this.av.snapTo();
  }

  // ---------------- Kim Quang ----------------
  gainQuang(a: number) {
    const before = this.quang;
    this.quang = THREE.MathUtils.clamp(this.quang + a, 0, 100);
    if (before < 60 && this.quang >= 60 && !this.manifest) this.startManifest();
  }
  private startManifest() {
    const g = this.g;
    this.manifest = true; this.av.visWant = 1; this.av.flash = 1;
    audio.gong(); audio.charge(); g.flash(0.4); g.shake(0.5);
    g.fx.pillar(this.pos.clone(), GOLD, 1.0, 1.8, 16); g.fx.ring(this.pos, 5, GOLD, 0.5); g.fx.runeCircle(() => this.pos, 1.6, GOLD, 3.5);
    g.post.shockAt(this.center(_c).clone(), 1.0, 1.2, 0.6);
    g.callout('PHÁP TƯỚNG HIỂN HIỆN!', 'Kim Thân đứng sau lưng, đánh đồng bộ mọi đòn', 'skill', this === g.player ? 'p' : 'b');
    g.say2(this, 'Hãy chiêm ngưỡng uy quang của Pháp Tướng.');
    this.km.crown.visible = true;
  }
  private endManifest() {
    this.manifest = false; this.km.crown.visible = false;
    if (!this.av.clip) this.av.visWant = 0;
    this.g.callout('Pháp Tướng tan', 'Kim Quang cạn — cần thiền định hoặc đánh trúng', 'skill', this === this.g.player ? 'p' : 'b');
  }

  // ---------------- defence: Kim Cương Hộ Thể ----------------
  protected override tryCustomDefense(dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    if (this.state === 'attack' && this.move?.special === 'avGuard' && this.mt >= 0.04 && this.mt <= 0.62) {
      const first = !this.fired.has('guarded');
      this.fired.add('guarded');
      audio.shieldHit(); audio.gong();
      g.hitstop(0.08); g.shake(0.4);
      const at = this.pos.clone().addScaledVector(dir.clone().negate().setY(0).normalize(), 1.4).setY(this.pos.y + 1.4);
      g.fx.star(at, PALE, 2.4, 0.14, 8); g.fx.ring(at, 2.4, GOLD, 0.3, 0, true); g.fx.sparks(at, 14, GOLD, 9);
      g.post.shockAt(at.clone(), 0.8, 1.3, 0.4);
      this.av.flash = 1;
      if (first) {
        this.gainQuang(10 + dmg * 0.4); this.haki = Math.min(100, this.haki + 6);
        g.callout('KIM CƯƠNG HỘ THỂ!', fromProj ? 'Pháp Tướng chặn đứng đòn tầm xa' : 'Đòn đánh vỡ vụn trên kim thân', 'perfect', this === g.player ? 'p' : 'b');
        if (attacker?.alive && !fromProj) attacker.recoil(dir.clone().negate().setY(0).normalize(), 0.5, 6);
        this.counterT = 1.5;
      }
      return true;
    }
    return false;
  }
  override takeHit(dmg: number, dir: THREE.Vector3, big: boolean, src?: Parameters<Player['takeHit']>[3], kb = 0, up = 0, silent = false, fromProj = false, by?: Player): boolean {
    const ok = super.takeHit(dmg, dir, big, src, kb, up, silent, fromProj, by);
    if (ok && this.alive && this.lastDmg > 0) this.gainQuang(Math.min(6, 1 + this.lastDmg * 0.15));
    return ok;
  }

  // ---------------- selection ----------------
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = KQ_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'kq_phanchan'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'kq_buoc';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'kq_hothe';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = KQ_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'kq_phatgiang';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'kq_xungphong';
    else { const r = this.intent(); id = r === 'fwd' ? 'kq_lienquyen' : r === 'back' ? 'kq_thienthu' : 'kq_chanba'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['kq_chanba', 'kq_lienquyen', 'kq_thienthu', 'kq_xungphong'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  override startMove(id: string) {
    if (id === 'kq_chanchuong') this.chargeLv = Math.min(1, Math.max(0, (this.chargeAtk - 0.6) / 0.9));
    super.startMove(id);
  }

  // ---------------- dodge: Kim Quang Bộ (short radiant glide) ----------------
  protected override dodgePose(back: boolean, _k: number): Pose { return back ? merge(torso(0, -0.2), KQ_ST[1]) : merge(torso(0, 0.35), KQ_ST[1]); }
  protected override onDodgeStart() { audio.blink(); this.g.fx.ring(this.pos, 1.6, GOLD, 0.25, 0.08); this.g.fx.sparks(this.center(_c), 8, PALE, 6, 0.06); }
  protected override onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.04; this.g.fx.ghost(this.root, GOLD, 0.22, 0.4); } }

  // ---------------- move hooks ----------------
  protected override moveStarted(mv: MoveDef) {
    const g = this.g;
    const clip = AV_CLIPS[mv.id];
    if (clip) this.av.play(mv.id, clip);
    else if (this.av.clip && this.av.clipId !== mv.id) this.av.stop();
    if (mv.special === 'avGuard') { audio.gong(); g.fx.ring(this.pos, 2, GOLD, 0.3, 0.1); }
    if (mv.id === 'kq_chanchuong') { audio.charge(); g.fx.chargeIn(this.pos, GOLD, 4, 3); if (this.chargeLv > 0.6) g.callout('CHẤN CHƯỞNG · TOÀN LỰC!', 'Kim quang tụ đầy lòng bàn tay', 'finisher', this === g.player ? 'p' : 'b'); }
    if (mv.special === 'radiantBurst') { audio.charge(); g.fx.runeCircle(() => this.pos, 1.2, GOLD, 3); }
    if (mv.special === 'skyPalm') { audio.gong(); }
    if (mv.special === 'avCharge' || mv.id === 'kq_buoc') { audio.dash(); g.fx.dustPuff(this.pos, 8, DUST, 1.1); }
  }

  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, fw = this.facing(_v);
    switch (mv.special) {
      case 'ringWave': {
        if (t >= 0.22 && prevT < 0.22) {
          this.spawnRing(false);
          if (this.manifest) this.pendingRing = g.time + 0.12;
        }
        break;
      }
      case 'skyPalm': {
        if (t >= 0.55 && prevT < 0.55) {
          const tgt = this.hostile && this.distTo(this.hostile) < 18 ? this.hostile : null;
          const at = tgt ? tgt.pos.clone() : this.pos.clone().addScaledVector(fw, 7);
          this.groundPoint(at);
          this.spawnSkyPalm(at, tgt);
          if (this.manifest && tgt) { const off = tgt.pos.clone().add(new THREE.Vector3(g.combatRange(-2, 2), 0, g.combatRange(-2, 2))); this.groundPoint(off); this.spawnSkyPalm(off, null, 0.35); }
        }
        break;
      }
      case 'radiantBurst': {
        if (t >= 0.52 && prevT < 0.52) this.radiantBurst();
        if (t < 0.5 && Math.random() < dt * 50) { const c = this.center(_c); const a = rnd(0, 6.28), r = rnd(1.5, 4); g.fx.glow.spawn(c.x + Math.cos(a) * r, c.y + rnd(-1, 1.5), c.z + Math.sin(a) * r, -Math.cos(a) * 8, 0, -Math.sin(a) * 8, 0.35, 0.07, Math.random() < 0.6 ? GOLD : PALE, 0, 0.5, { kind: P_STREAK, hdr: 2.6 }); }
        break;
      }
      case 'dive': {
        if (this.fired.has('land') && !this.fired.has('kqland')) {
          this.fired.add('kqland');
          const big = mv.id === 'kq_phatgiang';
          const at = this.groundPoint(this.pos.clone().addScaledVector(fw, big ? 1.4 : 0.6));
          this.goldSlam(at, big ? 4.6 : 3.0, big ? 1.3 : 0.8);
          if (big) for (const e of this.foes) if (e.alive && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < 5 && Math.abs(e.pos.y - this.pos.y) < 2.5) this.strike(e, g.duel ? 14 : 24, 6, -1, 'slam', this.dirTo(e), 'huge', 0.12, 0.6);
        }
        break;
      }
    }
  }
  private pendingRing = 0;

  // ---------------- avatar hit resolution ----------------
  avHit(h: AvHit) {
    const g = this.g, fw = this.facing(_v).clone(), av = this.av;
    const scale = g.duel ? 1 : 1.6;
    const dmg = Math.round(h.dmg * scale);
    let hits: Target[] = [];
    const yOK = (e: Target) => Math.abs(e.pos.y - this.pos.y) < 3.5;
    if (h.kind === 'palm') {
      const p = av.palm(h.hand ?? 'R', new THREE.Vector3());
      hits = this.foes.filter((e) => e.alive && yOK(e) && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < h.r + e.radius);
      this.avFx(h, p, fw);
    } else if (h.kind === 'line') {
      const from = this.pos.clone();
      const len = h.len ?? 8;
      hits = this.foes.filter((e) => {
        if (!e.alive || !yOK(e)) return false;
        const rel = _v2.set(e.pos.x - from.x, 0, e.pos.z - from.z); const along = rel.dot(fw);
        if (along < 0 || along > len + e.radius) return false;
        return Math.hypot(rel.x - fw.x * along, rel.z - fw.z * along) < h.r + e.radius;
      });
      this.avFx(h, av.palm(h.hand ?? 'R', new THREE.Vector3()), fw, len);
    } else if (h.kind === 'radial') {
      const at = this.groundPoint(this.pos.clone().addScaledVector(fw, h.at ?? 3));
      hits = this.foes.filter((e) => e.alive && yOK(e) && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < h.r + e.radius);
      this.avFx(h, at, fw);
    } else if (h.kind === 'clap') {
      const p = av.palm('R', new THREE.Vector3()).add(av.palm('L', _c)).multiplyScalar(0.5);
      const ground = this.groundPoint(p.clone());
      hits = this.foes.filter((e) => e.alive && yOK(e) && Math.hypot(e.pos.x - ground.x, e.pos.z - ground.z) < h.r + e.radius);
      this.avFx(h, p, fw);
    }
    for (const e of hits) {
      if (e instanceof Player && g.tryClash(this, e)) continue;
      const dir = h.kind === 'radial' && h.fx === 'sweep' ? this.dirTo(e).clone() : fw.clone();
      this.strike(e, dmg, h.kb, h.up ?? 0, h.react, dir, dmg >= 18 ? 'huge' : 'heavy', h.react === 'light' ? 0.04 : 0.09, dmg >= 18 ? 0.7 : 0.35);
    }
    if (this.opp) for (const mn of this.opp.minions) if (mn.alive && mn.pos.distanceTo(this.pos) < 9) mn.hit(this, dmg, fw.clone());
  }
  private avFx(h: AvHit, p: THREE.Vector3, fw: THREE.Vector3, len = 0) {
    const g = this.g;
    audio.martialHit(h.dmg >= 15 ? 'huge' : 'heavy');
    if (h.fx === 'punch') {
      g.fx.cvfx.machStrike(p, fw, 1.2, GOLD, WHITE); g.fx.star(p, PALE, 2.2, 0.12, 6);
      g.post.shockAt(p.clone(), 0.8, 1.4, 0.4);
      if (len) { this.psy.pressWave(p, fw, { size: 1.6, speed: 30, life: 0.3 }); g.fx.pressureLines(p, fw, 14, PALE, 2); g.fx.thrust(this.pos, this.yaw, len, GOLD, 1.6, 1.0, this.theme); }
      g.shake(0.35);
    } else if (h.fx === 'wave') {
      g.fx.thrust(this.pos, this.yaw, len || 10, GOLD, 1.5, 1.4, this.theme);
      this.psy.pressWave(p, fw, { size: 2.6, speed: 30, life: 0.45, key: 'kqwave' });
      for (let k = 1; k <= 6; k++) { const q = this.pos.clone().addScaledVector(fw, k * (len || 10) / 6).setY(this.pos.y + 1.4); g.fx.ring(q, 1.2 + k * 0.25, k % 2 ? GOLD : PALE, 0.3, 0, true); }
      g.post.shockAt(p.clone(), 1.3, 1.6, 0.6); g.post.punch(0.5, 0.25, p, g.camera); g.flash(0.4); g.shake(0.8); audio.boom();
      g.world.blast(this.pos.clone().addScaledVector(fw, 5), 9, 11);
    } else if (h.fx === 'slam') {
      this.goldSlam(p, h.r + 0.6, 1.0);
    } else if (h.fx === 'clap') {
      g.fx.sphereBurst(p, 2.4, PALE, 0.3); g.fx.star(p, WHITE, 3.4, 0.16, 8); g.fx.ring(p, 3.2, GOLD, 0.35, 0, true);
      g.post.shockAt(p.clone(), 1.2, 1.5, 0.5); g.post.impactFrame(0.06, GOLD); g.flash(0.35); g.shake(0.6); audio.boom(); audio.gong();
    } else if (h.fx === 'sweep') {
      g.fx.ring(this.pos, h.r + 2, GOLD, 0.4, 1.0); g.fx.slash(this.pos, this.yaw, { roll: 0.05, a0: 130, a1: -130, r: h.r, col: GOLD, w: 1.6 }, 1.6, 1, { power: 1, theme: this.theme });
      g.post.warpKey('kqsw', this.center(_c).clone(), 0, 5, 0.7, 0.2); g.world.blast(this.pos, 8, 9); audio.wind(1.2); g.shake(0.5);
      for (let i = 0; i < 20; i++) { const a = rnd(-1.6, 1.6) + this.yaw; g.fx.dust.spawn(this.pos.x + Math.sin(a) * 4, this.pos.y + 0.1, this.pos.z + Math.cos(a) * 4, Math.sin(a) * 8, rnd(1, 3), Math.cos(a) * 8, 0.6, 0.12, DUST, 6, 1.2); }
    }
  }
  /** golden palm crashing into the ground: concentric light rings, crater, rubble */
  private goldSlam(at: THREE.Vector3, R: number, power: number) {
    const g = this.g;
    g.fx.cvfx.tectonicSlam(at, R, GOLD); g.fx.crack(at, R * 0.8, GOLD);
    for (let k = 1; k <= 3; k++) g.fx.ring(at, R * (0.5 + k * 0.35), k % 2 ? GOLD : PALE, 0.35 + k * 0.1);
    g.world.deform(at.x, at.z, R * 0.9, 0.35 * power, 5, 'dent'); g.world.blast(at, R * 2, 10 * power);
    g.post.shockAt(at.clone().setY(at.y + 0.6), 1.0 * power, 1.4, 0.55); g.post.impactFrame(0.06, GOLD);
    for (const r of this.psy.tear(at, Math.round(3 * power) + 1, R * 0.6)) { r.mode = 'fall'; r.t = 0; r.tag = 0; r.vel.set(this.g.combatRange(-1, 1), this.g.combatRange(0.8, 1.5), this.g.combatRange(-1, 1)).normalize().multiplyScalar(this.g.combatRange(7, 13)); }
    g.flash(0.3 * power); g.shake(0.6 * power); audio.stomp(); audio.boom();
  }

  // ---------------- Chấn Ba: golden ring waves ----------------
  private spawnRing(big: boolean) {
    const g = this.g, fw = this.facing(_v).clone();
    const lead = this.ai ? this.ai.leadFor(18) : 0;
    const dir = fw.applyAxisAngle(new THREE.Vector3(0, 1, 0), lead);
    const from = big ? this.av.chest(new THREE.Vector3()).setY(this.pos.y + 1.6) : this.km.palmR.getWorldPosition(new THREE.Vector3()).add(this.km.palmL.getWorldPosition(_c)).multiplyScalar(0.5);
    this.rings.push({ pos: from, dir, dist: 0, max: big ? 17 : 14, r: big ? 1.6 : 0.9, speed: big ? 16 : 19, hit: new Set(), dmg: big ? (g.duel ? 14 : 22) : (g.duel ? 11 : 18), big, tick: 0 });
    audio.gong(); audio.wind(1.0);
    g.fx.ring(from, big ? 2.4 : 1.4, PALE, 0.3, 0, true); g.post.shockAt(from.clone(), big ? 1 : 0.6, 1.6, 0.4);
  }
  private updateRings(dt: number) {
    const g = this.g, source = { shooter: this, owner: 'player' as const };
    for (const w of this.rings) {
      const step = w.speed * dt;
      const next = _v2.copy(w.pos).addScaledVector(w.dir, step);
      if (g.interceptProjectile(w.pos, next, source)) { w.dist = w.max; continue; }
      w.pos.copy(next); w.dist += step;
      w.r = Math.min(w.big ? 3.0 : 2.2, w.r + dt * 2.4);
      w.tick -= dt;
      if (w.tick <= 0) {
        w.tick = 0.045;
        g.fx.ring(w.pos, w.r, w.big ? PALE : GOLD, 0.16, 0, true);
        g.post.warpKey('kqring' + (w.big ? 'b' : 's'), w.pos.clone(), 1, w.r * 1.2, 0.5, 0.06);
      }
      if (Math.random() < dt * 40) { const a = rnd(0, 6.28); g.fx.glow.spawn(w.pos.x + Math.cos(a) * w.r * w.dir.z, w.pos.y + Math.sin(a) * w.r, w.pos.z - Math.cos(a) * w.r * w.dir.x, w.dir.x * 4, 0, w.dir.z * 4, 0.3, 0.07, GOLD, 0, 1, { kind: P_EMBER, hdr: 2.4 }); }
      if (Math.random() < dt * 20) g.fx.dust.spawn(w.pos.x + rnd(-1, 1), this.floorAt(w.pos) + 0.1, w.pos.z + rnd(-1, 1), w.dir.x * 5, rnd(1, 3), w.dir.z * 5, 0.5, 0.1, DUST, 6, 1);
      for (const e of this.foesNear(w.pos, 4)) {
        if (!e.alive || w.hit.has(e)) continue;
        if (Math.hypot(e.pos.x - w.pos.x, e.pos.z - w.pos.z) > w.r * 0.8 + e.radius || Math.abs(e.center(_c).y - w.pos.y) > w.r + 0.6) continue;
        w.hit.add(e);
        if (e instanceof Player && g.tryClash(this, e)) continue;
        this.strike(e, w.dmg, w.big ? 12 : 9, 3, 'knock', w.dir.clone(), w.big ? 'huge' : 'heavy', 0.08, 0.4, true);
        g.fx.star(e.center(_c), PALE, 2, 0.12, 6);
      }
      if (this.opp) for (const mn of this.opp.minions) if (mn.alive && mn.pos.distanceTo(w.pos) < w.r + mn.radius) mn.hit(this, w.dmg, w.dir.clone());
    }
    this.rings = this.rings.filter((w) => w.dist < w.max);
  }

  // ---------------- Thiên Thủ: sky palm ----------------
  private spawnSkyPalm(at: THREE.Vector3, track: Target | null, extraDelay = 0) {
    const g = this.g;
    const mesh = skyHand();
    mesh.scale.setScalar(1.2);
    mesh.position.set(at.x, at.y + 16, at.z);
    mesh.rotation.y = this.yaw;
    g.scene.add(mesh);
    const R = 3.2;
    this.skyPalms.push({ at: at.clone(), t: -extraDelay, delay: 0.75, mesh, track, done: false, R });
    this.psy.crushTelegraph(at, R, 0.75 + extraDelay, track ? () => (track.alive ? track.pos : null) : undefined);
    g.fx.pillar(at.clone(), GOLD, 0.8 + extraDelay, R * 0.6, 18);
    g.callout('THIÊN THỦ TRẤN ÁP!', 'Bàn tay vàng từ trời giáng xuống', 'skill', this === g.player ? 'p' : 'b');
  }
  private updateSky(dt: number) {
    const g = this.g;
    for (const s of this.skyPalms) {
      s.t += dt;
      if (s.t < 0) continue;
      if (!s.done && s.track && s.track.alive && s.t < s.delay * 0.6) { s.at.x += (s.track.pos.x - s.at.x) * Math.min(1, 3 * dt); s.at.z += (s.track.pos.z - s.at.z) * Math.min(1, 3 * dt); s.at.y = this.floorAt(s.at); }
      const fall = THREE.MathUtils.clamp((s.t - s.delay * 0.5) / (s.delay * 0.5), 0, 1);
      const hY = 16 * (1 - fall * fall) + 0.3;
      if (!s.done) { s.mesh.position.set(s.at.x, s.at.y + hY, s.at.z); s.mesh.rotation.x = 0.0; }
      if (!s.done && s.t >= s.delay) {
        s.done = true;
        this.goldSlam(s.at, s.R + 1, 1.4); g.fx.sphereBurst(s.at.clone().setY(s.at.y + 0.5), s.R, PALE, 0.3);
        this.psy.crushImpact(s.at, s.R, 1.2); audio.thunder();
        for (const e of this.foesNear(s.at, 4)) if (e.alive && Math.hypot(e.pos.x - s.at.x, e.pos.z - s.at.z) < s.R + e.radius && Math.abs(e.pos.y - s.at.y) < 4) {
          if (e instanceof Player && e.state === 'dodge' && e.st < 0.26) continue;
          this.strike(e, g.duel ? 20 : 36, 3, -2, 'slam', this.dirTo(e), 'huge', 0.14, 0.9, true);
        }
        if (this.opp) for (const mn of this.opp.minions) if (mn.alive && mn.pos.distanceTo(s.at) < s.R + 1) mn.hit(this, 30, new THREE.Vector3(0, -1, 0));
      }
      if (s.done) {
        const k = (s.t - s.delay) / 0.6;
        s.mesh.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) (m.material as THREE.MeshToonMaterial).opacity = Math.max(0, 0.8 * (1 - k)); });
        s.mesh.position.y = s.at.y + 0.3 + k * 0.6;
        if (k >= 1) this.removeSky(s.mesh);
      }
    }
    this.skyPalms = this.skyPalms.filter((s) => !s.done || (s.t - s.delay) < 0.6);
  }
  private removeSky(mesh: THREE.Group) {
    mesh.removeFromParent();
    const materials = new Set<THREE.Material>();
    mesh.traverse(o => { if (o instanceof THREE.Mesh) materials.add(o.material as THREE.Material); });
    materials.forEach(mat => mat.dispose()); // The rig's box geometries are shared.
  }
  private clearSky() { this.skyPalms.forEach(s => this.removeSky(s.mesh)); this.skyPalms = []; }

  // ---------------- Tụ Quang Bộc Phát ----------------
  private radiantBurst() {
    const g = this.g;
    const spend = Math.min(40, this.quang);
    this.quang -= spend * 0.5;
    const R = 5.5 + spend * 0.06;
    const c = this.center(_c).clone();
    audio.gong(); audio.boom(); audio.lightBurst(); g.flash(0.7); g.shake(0.9); g.slowmo(0.3, 0.45);
    g.fx.sphereBurst(c, R * 0.8, PALE, 0.4); g.fx.sphereBurst(c, R * 0.5, WHITE, 0.25);
    for (let k = 1; k <= 4; k++) g.fx.ring(this.pos, R * k / 3, k % 2 ? GOLD : PALE, 0.35 + k * 0.1);
    g.fx.pillar(this.pos.clone(), GOLD, 1.0, 2.2, 20);
    g.post.shockAt(c, 1.6, 1.6, 0.7); g.post.impactFrame(0.08, GOLD);
    g.world.blast(this.pos, R * 2, 16); g.world.deform(this.pos.x, this.pos.z, R * 0.6, 0.25, 5, 'ring');
    for (let i = 0; i < 40; i++) { const a = rnd(0, 6.28); g.fx.glow.spawn(c.x, c.y, c.z, Math.cos(a) * rnd(10, 20), rnd(-2, 6), Math.sin(a) * rnd(10, 20), 0.5, 0.08, i % 3 ? GOLD : PALE, 0, 1.2, { kind: P_STREAK, hdr: 2.6 }); }
    for (const e of this.foes) if (e.alive && this.distTo(e) < R && Math.abs(e.pos.y - this.pos.y) < 3.5) this.strike(e, (g.duel ? 14 : 24) + Math.round(spend * 0.3), 13, 5, 'knock', this.dirTo(e), 'huge', 0.1, 0.7, true);
    if (this.opp) for (const mn of this.opp.minions) if (mn.alive && mn.pos.distanceTo(this.pos) < R) mn.hit(this, 30, this.dirTo(mn as unknown as Target));
    g.callout('TỤ QUANG BỘC PHÁT!', `Giải phóng ${Math.round(spend)} Kim Quang`, 'skill', this === g.player ? 'p' : 'b');
  }

  // ---------------- hit visuals (commander) ----------------
  protected override onHitVfx(h: HitDef) {
    const g = this.g, fw = this.facing(_v);
    const left = this.move?.limbs?.[0] === 'L';
    const palm = (left ? this.km.palmL : this.km.palmR).getWorldPosition(new THREE.Vector3());
    if (h.vfx === 'palm' || h.vfx === 'doublePalm') {
      g.fx.cvfx.machStrike(palm, fw, h.vfx === 'doublePalm' ? 1.1 : 0.8, GOLD, WHITE);
      g.fx.ring(palm, h.vfx === 'doublePalm' ? 1.6 : 1.0, PALE, 0.2, 0, true);
      if (h.vfx === 'doublePalm') { this.psy.pressWave(palm, fw, { size: 1.4, speed: 22, life: 0.3 }); g.post.shockAt(palm.clone(), 0.7, 1.4, 0.4); }
      if (this.move?.id === 'kq_chanchuong') {
        const lv = this.chargeLv;
        g.fx.sphereBurst(palm, 1 + lv, PALE, 0.25); g.post.shockAt(palm.clone(), 1 + lv * 0.6, 1.6, 0.6); g.post.punch(0.5, 0.3, palm, g.camera);
      }
    }
    // manifested echo: the avatar mirrors every commander blow that has no dedicated clip
    if (this.manifest && !AV_CLIPS[this.move?.id ?? ''] && h.dmg > 0) this.pendingEcho.push({ at: g.time + 0.09, h });
  }
  private fireEcho(h: HitDef) {
    const g = this.g, fw = this.facing(_v).clone();
    const side = this.move?.limbs?.[0] === 'L' ? 'L' : 'R';
    const p = this.av.palm(side, new THREE.Vector3());
    const range = h.range + 2.6;
    g.fx.cvfx.machStrike(p, fw, 1.0, GOLD, WHITE); g.fx.ring(p, 1.8, GOLD, 0.2, 0, true);
    audio.martialHit('heavy');
    for (const e of this.foes) {
      if (!e.alive) continue;
      const rel = _w.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z); const d = rel.length() - e.radius;
      if (d > range || Math.abs(e.pos.y - this.pos.y) > 3) continue;
      if (!h.radial && d > 0.4 && rel.normalize().dot(fw) < Math.cos(THREE.MathUtils.degToRad(Math.min(70, h.arc)))) continue;
      this.strike(e, Math.max(3, Math.round(h.dmg * 0.5)), h.kb * 0.8, h.up ?? 0, h.react === 'light' ? 'heavy' : h.react, fw.clone(), 'heavy', 0.05, 0.25);
    }
  }
  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, h?: HitDef) {
    const g = this.g;
    this.gainQuang(Math.min(7, 1 + d * 0.3));
    if (d >= 14) { if (!this.authoredArtFinish(e)) g.fx.cvfx.exitBlowout(e.center(_c), dir, d >= 20 ? 1.0 : 0.6, GOLD); g.world.blast(e.pos, 8, d >= 20 ? 10 : 6); }
    void h;
  }

  protected override updateTrails(act: boolean) {
    const limbs = this.state === 'attack' && this.move?.limbs ? this.move.limbs : null;
    this.ribbons.R.setStyle(GOLD, PALE, this.manifest);
    this.ribbons.L.setStyle(GOLD, PALE, this.manifest);
    const fw = this.facing(_v); _v2.set(-fw.z, 0.3, fw.x).normalize();
    const on = (k: 'R' | 'L') => (act && (!limbs || limbs.includes(k))) || this.state === 'ult';
    this.ribbons.R.push(this.km.palmR.getWorldPosition(_c), _v2, on('R'));
    this.ribbons.L.push(this.km.palmL.getWorldPosition(_c), _v2, on('L'));
  }

  protected override postUpdate(dt: number) {
    const g = this.g;
    // meditation: holding K channels radiance
    if (this.state === 'move' && this.chargeSkl > 0.12) {
      this.gainQuang(dt * 16);
      if (Math.random() < dt * 40) { const c = this.center(_c); const a = rnd(0, 6.28), r = rnd(1.5, 3.5); g.fx.glow.spawn(c.x + Math.cos(a) * r, c.y + rnd(-1, 2), c.z + Math.sin(a) * r, -Math.cos(a) * 5, -1, -Math.sin(a) * 5, 0.5, 0.07, Math.random() < 0.6 ? GOLD : PALE, 0, 0.4, { kind: P_STREAK, hdr: 2.2 }); }
      if (!this.manifest) this.av.visWant = Math.max(this.av.visWant, 0.35);
    } else if (!this.manifest && !this.av.clip && this.state !== 'ult') this.av.visWant = 0;
    if (this.state === 'move' && this.chargeAtk > 0.5 && Math.random() < dt * 30) { const f = this.km.palmR.getWorldPosition(_c); g.fx.glow.spawn(f.x + rnd(-1, 1), f.y + rnd(-1, 1), f.z + rnd(-1, 1), 0, 0, 0, 0.3, 0.06, PALE, 0, 2, { kind: P_EMBER, hdr: 2.4 }); }
    // sustained manifestation drains radiance
    if (this.manifest && this.state !== 'ult') { this.quang -= dt * 3.2; if (this.quang <= 12) this.endManifest(); else this.av.visWant = 1; }
    // pending echoes
    if (this.pendingEcho.length) { const now = g.time; const due = this.pendingEcho.filter((p) => p.at <= now); this.pendingEcho = this.pendingEcho.filter((p) => p.at > now); for (const p of due) if (this.state === 'attack') this.fireEcho(p.h); }
    if (this.pendingRing && g.time >= this.pendingRing) { this.pendingRing = 0; this.spawnRing(true); }
    // interrupted moves stop their avatar clip (unless it is the ultimate)
    if (this.av.clip && this.state !== 'attack' && this.state !== 'ult' && this.av.clipId !== 'ult' && this.av.ct < this.av.clip.dur - 0.25) this.av.stop();
    // coat-tail spring
    const sp = Math.hypot(this.vel.x, this.vel.z);
    const want = 0.04 + Math.min(0.8, sp * 0.06) + (this.grounded ? 0 : 0.35);
    this.coatVel += ((want - this.coatAng) * 50 - this.coatVel * 8) * dt; this.coatAng += this.coatVel * dt;
    this.km.coatBack.rotation.x = this.coatAng + Math.sin(g.time * 1.8) * 0.03;
    this.km.beard.rotation.x = -Math.min(0.5, this.coatAng * 0.4);
    this.km.crown.rotation.z += dt * 1.2;
    this.km.glowMat.emissiveIntensity = 0.8 + this.quang * 0.012 + Math.sin(g.time * 4) * 0.15;
    this.moodDim = this.manifest ? 0.2 : 0; this.moodCol = GOLD; this.moodAmt = 0.35;
    this.av.update(dt);
    this.updateRings(dt);
    this.updateSky(dt);
    this.psy.update(dt);
  }

  // ---------------- Ōgi: Đại Pháp Tướng · Vạn Quang Thiên Chưởng ----------------
  private resetUltHold() {
    for (const e of this.ultTargets) {
      const y = this.ultHold.height(e);
      if (y == null) continue;
      this.ultHold.release(e);
      e.rig.body.rotation.set(0, 0, 0);
      if (e.alive) { e.pos.y = y; e.grounded = Math.abs(e.pos.y - this.floorAt(e.pos)) < 0.08; }
    }
  }
  override startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0); this.fired.clear();
    if (!g.tower && !g.allyActing) g.enemyFreeze = true;
    this.ultTargets = this.foesNear(this.pos, 3.5).filter(e => e.alive && (g.duel || this.distTo(e) < 18)).sort((a, b) => this.distTo(a) - this.distTo(b)).slice(0, 8);
    for (const e of this.ultTargets) if (e.kind !== 'boss') this.ultHold.take(e);
    const main = this.ultTargets[0];
    if (main) { const d = this.dirTo(main); this.yaw = Math.atan2(d.x, d.z); }
    this.av.play('ult', ULT_CLIP); this.av.visWant = 1;
    this.km.crown.visible = true;
    g.callout(...ULTIMATES.kimquang, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Đại Pháp Tướng. Vạn Quang Thiên Chưởng');
    g.cineShot('kq_ult', this);
    g.say2(this, 'Toàn quân nghe lệnh — Pháp Tướng, giáng thế!');
    audio.gong(); audio.heroicChord(); g.flash(0.5);
    g.fx.runeCircle(() => this.pos, 4.2, GOLD, 6); g.fx.pillar(this.pos.clone(), GOLD, 1.6, 2.4, 24);
    g.post.shockAt(this.center(_c).clone(), 1.2, 1.4, 0.8);
  }
  override updateUlt(dt: number): Pose {
    const g = this.g; this.ultT += dt; const t = this.ultT;
    const T1 = 1.45, T2 = 2.3, T3 = 3.0, T4 = 4.4;
    const tg = this.ultTargets.filter((e) => e.alive);
    const main = tg[0] ?? null;
    const fw = this.facing(_v).clone();
    const anchor = main ? main.pos.clone() : this.pos.clone().addScaledVector(fw, 6);
    // the commander levitates in a lotus of command, then points the verdict
    let pose: Pose = merge(KQ_MEDITATE, { P: [0, -0.62 + Math.min(1, t) * 0.3, 0] });
    this.pos.y = this.ultBaseY + Math.min(1.2, t * 1.2) * (t < T3 ? 1 : Math.max(0, 1 - (t - T3) * 2));
    for (const e of tg) { const y = this.ultHold.height(e); if (y == null || this.fired.has('release')) continue; e.rig.setTarget(POSE_HELD); e.pos.y = y + Math.min(2.2, t * 1.2); e.grounded = false; e.rig.body.rotation.z = Math.sin(t * 3) * 0.2; }
    if (t < T1) {
      if (Math.random() < dt * 40) { const a = rnd(0, 6.28), r = rnd(2, 9); g.fx.glow.spawn(this.pos.x + Math.cos(a) * r, this.ultBaseY + 0.2, this.pos.z + Math.sin(a) * r, 0, rnd(4, 9), 0, 0.8, 0.08, Math.random() < 0.6 ? GOLD : PALE, 0, 0.3, { kind: P_STREAK, hdr: 2.6 }); }
      for (const tk of [0.4, 0.9]) if (t >= tk && !this.fired.has('r' + tk)) { this.fired.add('r' + tk); g.fx.ring(this.pos, 4 + tk * 6, GOLD, 0.6); audio.gong(); g.shake(0.3); }
      g.post.warpKey('kqult', this.av.chest(new THREE.Vector3()), 2, 4 + t * 2, 0.6, 0.1);
    } else if (t < T2) {
      // the giant claps — a dome of light detonates between its palms, over the held foes
      if (t >= 1.8 && !this.fired.has('clap')) {
        this.fired.add('clap');
        const p = this.av.palm('R', new THREE.Vector3()).add(this.av.palm('L', _c)).multiplyScalar(0.5);
        audio.boom(); audio.gong(); audio.thunder(); g.flash(0.8); g.shake(1.2); g.hitstop(0.08); g.post.impactFrame(0.1, GOLD);
        g.fx.sphereBurst(p, 6, PALE, 0.5, 2.0, .55); g.fx.sphereBurst(p, 3.5, WHITE, 0.3, 2.0, .57); g.fx.star(p, WHITE, 8, 0.2, 10);
        g.post.shockAt(p.clone(), 2, 1.6, 0.9);
        for (const e of tg) { g.fx.impact(e.center(_c), fw, 1.1, this.theme); this.strike(e, g.duel ? 14 : 30, 0, 0, 'light', this.dirTo(e), 'huge', 0.04, 0.5); }
        g.callout('HỢP CHƯỞNG!', 'Hai bàn tay kim thân khép lại', 'ult', this === g.player ? 'p' : 'b');
      }
    } else if (t < T3) {
      pose = merge(torso(-0.2, 0.1), L_WIDE, { armR: [-2.9, 0.1, -0.2], elbowR: [-0.1, 0, 0], handR: [-1.2, 0, 0], armL: [-0.3, -0.4, 0.4], elbowL: [-1.5, 0, 0] });
      if (!this.fired.has('cam2')) { this.fired.add('cam2'); g.cineShot('kq_ultEnd', this); audio.wind(1.4); }
      g.post.warpKey('kqult2', anchor.clone().setY(this.ultBaseY + 3), 2, 6, 0.7, 0.1);
      if (Math.random() < dt * 30) g.fx.glow.spawn(anchor.x + rnd(-5, 5), this.ultBaseY + rnd(6, 14), anchor.z + rnd(-5, 5), 0, -14, 0, 0.5, 0.1, PALE, 0, 0.2, { kind: P_STREAK, hdr: 2.6 });
    } else if (t < T4) {
      pose = merge(torso(0, 0.5), L_WIDE, { armR: [-1.4, 0.1, -0.15], elbowR: [-0.05, 0, 0], handR: [-1.4, 0, 0], armL: [-0.3, -0.4, 0.4], elbowL: [-1.5, 0, 0] });
      if (!this.fired.has('slam')) {
        this.fired.add('slam'); this.fired.add('release');
        if (!g.allyActing) g.enemyFreeze = false;
        this.resetUltHold();
        const L = anchor.clone(); L.y = this.floorAt(L);
        audio.boom(); audio.thunder(); audio.explode(); audio.martialHit('huge');
        g.flash(1); g.shake(1.8); g.slowmo(0.16, 1.2); g.post.impactFrame(0.14, GOLD);
        g.post.shockAt(L.clone().setY(L.y + 1), 2.2, 2.0, 1.0);
        g.fx.cvfx.tectonicSlam(L, 8, GOLD); g.fx.crack(L, 7, GOLD); g.fx.debris(L, 36); g.fx.lightning(L.clone(), 18, GOLD);
        g.fx.sphereBurst(L.clone().setY(L.y + 0.5), 7, PALE, 0.6, 1.4, .68); g.fx.pillar(L.clone(), GOLD, 1.4, 4, 26);
        for (let k = 1; k <= 6; k++) g.fx.ring(L, 2 + k * 2.4, k % 2 ? GOLD : PALE, 0.5 + k * 0.12);
        g.world.deform(L.x, L.z, 8, 1.0, 9, 'dent'); g.world.blast(L, 18, 22);
        for (const r of this.psy.tear(L, 10, 5)) { r.mode = 'fall'; r.t = 0; r.tag = 0; r.vel.set(this.g.combatRange(-1, 1), this.g.combatRange(1, 1.8), this.g.combatRange(-1, 1)).normalize().multiplyScalar(this.g.combatRange(10, 18)); }
        for (const e of tg) this.strike(e, g.duel ? 56 : e.kind === 'boss' ? 240 : 110, 10, 9, 'launch', this.dirTo(e), 'huge', 0.02, 0.3);
        this.gainQuang(30);
        this.rings.push({ pos: L.clone().setY(L.y + 1), dir: fw.clone(), dist: 0, max: 14, r: 2.4, speed: 18, hit: new Set(tg), dmg: 10, big: true, tick: 0 });
      }
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear();
      this.resetUltHold(); this.ultTargets = [];
      this.pos.y = this.ultBaseY;
      if (!this.manifest) { this.km.crown.visible = false; this.av.visWant = 0; }
      this.av.stop();
    }
    void EMBERC;
    return pose;
  }
}
