import { combatSfx } from './combatSfx';
import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { batchRig } from './scenery';
import { FIGHTER_INFO, type CharId } from './roster';
import { buildHero, type HeroModel, type Sword } from './models';
import { samplePose, arcArmQuat, eulerQ, JI, type ArcDef, type Pose } from './rig';
import { MOVES, CHAINS, type MoveDef, type HitDef, type React } from './moves';
import { STANCE, merge, torso, locomotion, idleBreath, L_CROUCH, L_KICKBACK, L_AIR, L_TUCK, A_BACK_R, A_BACK_L, A_CROSS, POSE_HURT, POSE_DOWN, POSE_SHEATHE } from './poses';
import { Trail, THEMES, type FxTheme } from './fx';
import type { Game } from './game';
import type { Enemy, HitInfo } from './enemy';
import type { FighterAI } from './ai';
import type { Action, DuelControls } from './input';
import { cameraWish, groundAccel, GROUND_TURN } from './input';
import type { DuelAttachments } from './duelVisual';
import { characterAudio } from './audio';
import { HakiAura } from './vfx/hakiAura';
import type { HakiStyle } from './vfx/hakiStyles';

const HAKI_CHARGE_VISIBLE = .20;

export type Target = Enemy | Player;
export type PState = 'move' | 'attack' | 'dodge' | 'hurt' | 'down' | 'ult' | 'dead' | 'fly';
export type { CharId } from './roster';
export interface Resource { v: number; max: number; label: string; color: string; hot?: boolean }
export type IncomingVerdict = 'none' | 'block' | 'parry';
/** a summoned entity / tactical clone that fights for `owner` and can be struck by the other fighter */
export interface Minion { pos: THREE.Vector3; radius: number; alive: boolean; owner: Player; hit(by: Player, dmg: number, dir: THREE.Vector3): void }
const UP = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const WRIST = eulerQ([1.45, 0, 0], new THREE.Quaternion());
const ELB = eulerQ([-0.2, 0, 0], new THREE.Quaternion());

export function angDiff(a: number, b: number) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
const easeOut = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
const _flashCol = new THREE.Color(1.6, 1.5, 1.4);

interface DashRun { def: { t0: number; t1: number; extra: number; max: number; dmg: number; react: React; kb: number; up?: number; delayed?: number; angle?: number }; from: THREE.Vector3; to: THREE.Vector3; hit: Set<Target>; started: boolean; done: boolean }

export class Player {
  private _combatAudio?: ReturnType<typeof characterAudio>;
  protected get combatAudio() { return this._combatAudio ??= characterAudio(this.char,this); }

  g: Game;
  m: HeroModel;
  root: THREE.Group;
  pos: THREE.Vector3;
  vel = new THREE.Vector3();
  yaw = 0;
  grounded = true;
  hp = 100; maxHp = 100;
  haki = 0;
  state: PState = 'move';
  st = 0;
  move: MoveDef | null = null;
  mt = 0;
  hitIdx = 0;
  fired = new Set<string>();
  dashes: DashRun[] = [];
  delayed: { e: Target; d: DashRun['def'] }[] = [];
  moveHitAny = false;
  chainStep = 0;
  lastAtkEnd = -10;
  cancelOpenAt = -10;
  lastMoveId = '';
  buffer: { a: Action; t: number } | null = null;
  style = 0;
  heldStyle = 1;
  calmT = 10;
  dodgeDir = new THREE.Vector3();
  dodgeChain = 0;
  lastDodge = -10;
  airDodged = false;
  counterT = 0;
  invulnT = 0;
  target: Target | null = null;
  cds: Record<string, number> = {};
  chargeAtk = 0; chargeSkl = 0;
  chargeReady = false;
  airStep = 0;
  jumps = 0;
  runT = 0;
  phase = 0;
  ghostT = 0;
  lastGhostMt = -1;
  flipT = 0;
  trails: Trail[];
  flashMats: THREE.MeshToonMaterial[] = [];
  flashOrig: THREE.Color[] = [];
  hitFlashT = 0;
  spiritPos = new THREE.Vector3();
  spiritDir = new THREE.Vector3(0, -1, 0);
  spiritStrike = 0;
  spiritAng = 0;
  ultT = 0;
  ultTargets: Target[] = [];
  ultBlades: THREE.Object3D[] = [];
  ultIdx = 0;
  wish = new THREE.Vector3();
  sideSign = 1;
  lastWishT = -10;
  // ---- duel / multi-fighter support ----
  ai: FighterAI | null = null;
  humanInput: DuelControls | null = null;
  get controls() { return this.humanInput ?? this.ai?.inp ?? this.g.input; }
  opp: Player | null = null;
  char: CharId = 'kaito';
  get displayName() { return FIGHTER_INFO[this.char].name; }
  radius = 0.5; height = 1.8; kind: 'fighter' = 'fighter';
  frozen = false;
  /** seconds of air time where air-control must not cancel a throw / leap */
  ballisticT = 0;
  // ---- status effects (applied by other fighters' powers) ----
  slowT = 0; slowAmt = 0.6; curseT = 0; rootT = 0; noDodgeT = 0; dreadT = 0;
  speedMul = 1; vulnMul = 1;
  wadeMul = 1; // ground movement in the Hạ Bì flood
  storyDuel = false; // opt-in duel hit rules for the two story finales
  /** Campaign boss scaling (Marineford): reach / damage output / incoming damage / poise. */
  reachMul = 1; dmgOut = 1; armorMul = 1; poiseMax = 0; poiseCur = 0; bossActor = false;
  minions: Minion[] = [];
  /** arena lighting mood requested by this fighter's powers (0..1) and its tint */
  moodDim = 0; moodCol = 0xffffff; moodAmt = 0.55;
  /** set while this fighter's blow ignores guards, parries and block-type defences (magma pierces) */
  piercing = false;
  /** super-armour for every action (Cương Nham while ablaze) */
  hyperArmor = false;
  ultBaseY = 0;
  /** seconds of ult intro during which the arena darkens */
  ultIntroT = 1.5;
  introQuote = 'Hôm nay, ta sẽ vượt qua kiếm sĩ mạnh nhất thế giới.';
  winQuotes = ['Ta sẽ không dừng lại ở đây!', 'Tam Kiếm Lưu — bất bại!', 'Xin lỗi, ta đã thắng.'];
  /** true for fighters whose basic attacks are bladed (drives clash wording) */
  bladed = true;
  lastSwingT = -10; swingHit = false;
  beaten = 0; beatenT = 0; hurtDur = 0.38; lastDmg = 0;
  walkSpeed = 7.2; runSpeed = 10;
  auraCols: [number, number] = [0x45c8ff, 0xffe066];
  private readonly hakiAura: HakiAura | null;
  chargeStyle = 3;
  chargeMoves = { atk: 'tenchi', skl: 'senko' };
  chargeTimes = { atk: 0.55, skl: 0.6 };
  hudSkills = [
    { id: 'arashi', key: 'K' }, { id: 'mikazuki', key: '→K' }, { id: 'kojin', key: 'Lướt+K' }, { id: 'hien', key: '←K' }, { id: 'rakurai', key: 'Không+K' }, { id: 'senko', key: 'Giữ K' },
  ];

  constructor(g: Game) {
    this.g = g;
    this.m = this.build();
    if (g.world.towerMode || (g.manualView && !g.steppedFull)) batchRig(this.m.rig);
    this.root = this.m.rig.root;
    this.pos = this.root.position;
    this.m.aura.userData.noGhost = true;
    this.hakiAura = g.headless ? null : new HakiAura(this.m.aura, this.m.rig);
    g.scene.add(this.root);
    g.scene.add(this.m.spirit);
    this.trails = this.trailColors().map((c) => new Trail(g.scene, c, this.trailInk()));
    // per-fighter material copies so hit-flash never bleeds into the other fighter (shared toon cache)
    const mm = new Map<THREE.Material, THREE.MeshToonMaterial>();
    this.root.traverse((o) => {
      const me = o as THREE.Mesh;
      const mt = me.material as THREE.MeshToonMaterial;
      if (!me.isMesh || !mt || !(mt as THREE.MeshToonMaterial).isMeshToonMaterial) return;
      let c = mm.get(mt);
      if (!c) { c = mt.clone(); mm.set(mt, c); }
      me.material = c;
    });
    this.flashMats = [...mm.values()];
    this.flashOrig = this.flashMats.map((m) => m.emissive.clone());
    this.m.rig.setTarget(this.stance(0));
    this.m.rig.snap();
    this.spiritPos.set(0, 1.6, -0.6);
    this.applyStyle(0, true);
  }

  protected build(): HeroModel { return buildHero(); }
  protected trailColors(): number[] { return [0xffe9a0, 0xff8090, 0x7fe6ff]; }
  protected trailInk() { return false; }
  get theme(): FxTheme { return THEMES[this.char] ?? THEMES.kaito; }
  /** decays status timers and resolves them into multipliers */
  protected tickStatus(dt: number) {
    this.slowT = Math.max(0, this.slowT - dt); this.curseT = Math.max(0, this.curseT - dt); this.rootT = Math.max(0, this.rootT - dt);
    this.noDodgeT = Math.max(0, this.noDodgeT - dt); this.dreadT = Math.max(0, this.dreadT - dt);
    this.speedMul = (this.slowT > 0 ? this.slowAmt : 1) * (this.dreadT > 0 ? 0.85 : 1);
    this.vulnMul = this.curseT > 0 ? 1.22 : 1;
    if (this.slowT <= 0 && this.curseT <= 0 && this.rootT <= 0 && this.dreadT <= 0) return;
    if (Math.random() > dt * 22) return;
    const fx = this.g.fx, p = this.pos;
    const cols: number[] = [];
    if (this.curseT > 0) cols.push(0xff3bb0); if (this.slowT > 0) cols.push(0x8a5cff); if (this.rootT > 0) cols.push(0x241034); if (this.dreadT > 0) cols.push(0xffe28a);
    const c = cols[Math.floor(Math.random() * cols.length)];
    const a = Math.random() * 6.28, r = 0.4 + Math.random() * 0.3;
    fx.glow.spawn(p.x + Math.cos(a) * r, p.y + 0.2 + Math.random() * 1.7, p.z + Math.sin(a) * r, 0, 0.8 + Math.random(), 0, 0.5, 0.07, c, 0, 1, { kind: 2, hdr: 2 });
  }
  /** white hit-flash (holds through hitstop since it ticks on game dt) */
  private updateFlash(dt: number) {
    if (this.hitFlashT <= 0 && this.hitFlashT > -1) { this.hitFlashT = -1; this.flashMats.forEach((m, i) => m.emissive.copy(this.flashOrig[i])); return; }
    if (this.hitFlashT > 0) {
      this.hitFlashT -= dt;
      const k = Math.max(0, this.hitFlashT / 0.12);
      this.flashMats.forEach((m, i) => m.emissive.copy(this.flashOrig[i]).lerp(_flashCol, Math.min(1, k * 1.4)));
    }
  }
  stance(s: number): Pose { return STANCE[s]; }
  protected dodgePose(back: boolean, _k: number): Pose {
    return back ? merge(torso(0, -0.35), L_KICKBACK, A_BACK_R, A_BACK_L, { P: [0, -0.1, -0.1] }) : merge(torso(0, 0.7), L_CROUCH, A_BACK_R, this.style >= 2 ? A_BACK_L : {});
  }
  protected onDodgeStart() { /* hook */ }
  protected onDodgeTick(dt: number, _k: number) {
    this.ghostT -= dt;
    if (this.ghostT <= 0) { this.ghostT = 0.035; this.g.fx.ghost(this.root, this.theme.main, 0.22, 0.45); }
  }
  protected onDodgeEnd() { /* hook */ }
  protected moveSpeedMult(): number { return 1; }
  protected tryCustomDefense(_dmg: number, _dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, _fromProj = false, _attacker?: Target): boolean { return false; }
  protected onHitVfx(_h: HitDef) { /* hook */ }
  protected onStrikeLanded(_e: Target, _d: number, _dir: THREE.Vector3, _h?: HitDef) { /* hook */ }
  protected authoredArtFinish(target: Target) { return this.g.team?.director.ownsFinishFx(this, target) === true; }
  protected updateTrails(act: boolean) {
    for (let i = 0; i < this.trails.length; i++) {
      const sw = this.m.swords[i];
      if (!sw) continue; // A single hammer or lance still has only one blade.
      const b = sw.base.getWorldPosition(_v), tp = sw.tip.getWorldPosition(_v2);
      const inHand = i === 2 ? this.style >= 1 : i === 0 ? this.style >= 1 : this.style >= 2;
      this.trails[i].push(b, tp, act && inHand);
    }
  }
  protected postUpdate(_dt: number) { /* hook */ }
  protected hakiAuraBoost(): number { return 0; }
  resetHakiAura() { this.hakiAura?.reset(); }
  setPreviewHakiStyle(style: HakiStyle) {
    if (this.g.manualView) this.hakiAura?.setStyle(style);
  }
  setVisible(v: boolean) { this.root.visible = v; this.m.spirit.visible = v; }
  /** optional secondary gauge shown in the HUD (energy, heat …) */
  get resource(): Resource | null { return null; }
  /** optional one-line status for the HUD (shield in flight, overheating …) */
  get statusText(): string | null { return null; }
  get duelAttachments(): DuelAttachments | null { return null; }
  // ---------------- extension hooks for fighters with their own mechanics ----------------
  /** called once when a move starts (after state/timers are set) */
  protected moveStarted(_mv: MoveDef) { /* hook */ }
  /** called every frame of an attack after motion is applied and before hit windows fire */
  protected moveTick(_mv: MoveDef, _t: number, _prevT: number, _dt: number) { /* hook */ }
  /** visuals + sound of a melee hit window (default: sword slash crescents) */
  protected hitFx(h: HitDef) {
    const g = this.g;
    const fxs = h.fx ? (Array.isArray(h.fx) ? h.fx : [h.fx]) : [];
    const power = Math.min(1.2, (h.sfx === 'huge' ? 0.85 : h.sfx === 'heavy' ? 0.6 : 0.35) + Math.min(0.3, h.dmg / 60));
    fxs.forEach((f) => g.fx.slash(this.pos, this.yaw, f, f.y ?? 1.25, 1, { power, theme: this.theme }));
    if (h.radial && power >= 0.6) g.fx.ring(this.pos, h.range * 1.2, this.theme.main, 0.35);
    if (this.style === 3 && !this.move?.spiritOrbit) this.spiritStrike = 0.22;
    this.onHitVfx(h);
    const powerSfx = h.sfx === 'huge' ? 1.4 : h.sfx === 'heavy' ? 1.15 : 0.9;
    if (!combatSfx.swordEvent(this.char,this,this.move?.id ?? 'ult','swing',this.hitIdx)) {
      if (this.move?.martial) this.combatAudio.martialSwing(powerSfx); else this.combatAudio.swing(powerSfx);
    }
  }
  /** chance to block / parry an incoming hit before damage is applied */
  protected onIncomingHit(_dmg: number, _dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, _attacker?: Target): IncomingVerdict { return 'none'; }
  /** run / walk cycle */
  protected locoPose(phase: number, speed01: number): Pose { return locomotion(phase, speed01, this.style, 0); }
  /** airborne (non-attacking) pose */
  protected airPose(): Pose { return merge(this.stance(Math.max(1, this.style)), this.vel.y > 0 ? L_TUCK : L_AIR); }
  /** standing idle pose */
  protected idlePose(): Pose { return idleBreath(this.stance(this.style), this.g.time); }
  /** pose while charging a held attack */
  protected chargePose(): Pose { return merge(this.stance(3), torso(0, -0.2), { armR: [-2.6, 0.2, -0.4], armL: [-2.6, -0.2, 0.4], handR: [1.4, 0, 0], handL: [1.4, 0, 0] }); }
  /** fighters with extra states (e.g. 'fly') resolve them here */
  protected extraState(_dt: number): { pose: Pose; rate?: number; grav?: number } | null { return null; }
  /** visuals when a dash passes through a target */
  protected dashHitFx(e: Target) {
    this.g.fx.slash(e.pos, this.yaw, { roll: (Math.random() - 0.5) * 1.2, a0: -110, a1: 90, r: 1.5, w: 1.2 }, 1.0, 1, { power: 0.7, theme: this.theme });
  }
  /** visuals when a dash segment completes */
  protected dashEndFx(from: THREE.Vector3, to: THREE.Vector3) {
    this.g.fx.slash(this.pos, this.yaw + Math.PI, { roll: 0.1, a0: -100, a1: 100, r: Math.min(4, from.distanceTo(to) * 0.5), w: 0.6 }, 1.2, 1, { power: 0.5, theme: this.theme });
    this.g.fx.dashLine(from, this.pos, this.theme);
  }
  /** ambient per-frame FX while charging */
  protected chargeFx(ready: boolean) {
    const g = this.g;
    if (Math.random() < 0.6) g.fx.aura(this.pos, ready ? this.auraCols[1] : this.theme.main, 2);
    g.fx.chargeIn(this.pos, ready ? this.theme.accent : this.theme.main, ready ? 1 : 2, 2.4);
  }
  get foes(): Target[] { return this.foesNear(this.pos); }
  /** Remote effects use their own elevation, not the caster's current floor. */
  foesNear(point: THREE.Vector3, vertical = 6): Target[] {
    if (this.g.duel) return this.opp?.alive ? [this.opp] : [];
    const custom = this.g.war?.foesOf(this);
    if (custom) return custom;
    return this.g.tower ? this.g.enemies.filter(e => Math.abs(e.pos.y - point.y) <= vertical) : this.g.enemies;
  }
  get hostile(): Target | null {
    if (this.g.duel) return this.opp?.alive ? this.opp : null;
    if (this.target?.alive && this.distTo(this.target) < 22 && (!this.g.tower || Math.abs(this.target.pos.y - this.pos.y) <= 4)) return this.target;
    let best: Target | null = null, distance = 22;
    for (const enemy of this.foes) if (enemy.alive && enemy.invulnT <= 0 && this.distTo(enemy) < distance) {
      best = enemy; distance = this.distTo(enemy);
    }
    return best;
  }
  get rig() { return this.m.rig; }
  groundPoint(point = this.pos.clone()) { return point.setY(this.floorAt(point)); }
  /** Prevent cutscene translation from moving the party through distant Tower platforms. */
  cinematicTarget(): Target | null {
    const target = this.hostile;
    return target && (!this.g.tower || (this.distTo(target) <= 15 && Math.abs(target.pos.y - this.pos.y) < 4)) ? target : null;
  }
  /** The local walkable plane, not arena Y=0, while climbing. */
  floorAt(point: THREE.Vector3 = this.pos) {
    if (!this.g.tower) return 0;
    const y = this.g.tower.surfaceAt(point.x, point.z, point.y + 0.55);
    return y < point.y - 8 ? point.y : y;
  }
  collideTerrain() {
    this.g.world.collide(this.pos, 0.4);
    this.g.tower?.collide(this);
  }
  get alive() { return this.state !== 'dead'; }
  center(out = new THREE.Vector3()) { return out.set(this.pos.x, this.pos.y + 1.0, this.pos.z); }
  imminentHit(w: number) { const h = this.move?.hits?.[this.hitIdx]; return this.state === 'attack' && !!h && h.t - this.mt <= w && h.t - this.mt >= -0.001; }
  /** knocked back without damage (parry / clash) */
  recoil(dir: THREE.Vector3, t = 0.5, sp = 8) {
    if (this.state === 'dead' || this.state === 'ult' || this.frozen) return;
    this.finishDelayed();
    this.state = 'hurt'; this.st = 0; this.hurtDur = t; this.move = null; this.chainStep = 0;
    this.vel.x = dir.x * sp; this.vel.z = dir.z * sp; this.chargeAtk = 0; this.chargeSkl = 0;
    this.yaw = Math.atan2(-dir.x, -dir.z);
  }
  /** seconds until an attack of mine would land on `px` (Infinity if not threatening) */
  threat(px: THREE.Vector3): number {
    if (this.state !== 'attack' || !this.move) return Infinity;
    const mv = this.move;
    const rx = px.x - this.pos.x, rz = px.z - this.pos.z;
    const d = Math.hypot(rx, rz);
    const fw = this.facing(_v2);
    const cos = d > 0.01 ? (rx * fw.x + rz * fw.z) / d : 1;
    let best = Infinity;
    if (mv.hits) for (let i = this.hitIdx; i < mv.hits.length; i++) {
      const h = mv.hits[i];
      const tt = h.t - this.mt;
      if (tt < -0.02) continue;
      const ang = Math.acos(THREE.MathUtils.clamp(cos, -1, 1)) * 180 / Math.PI;
      if (d < h.range + 0.9 && (h.radial || ang < h.arc + 30)) { best = Math.min(best, tt); break; }
    }
    if (mv.dash) for (const dd of this.dashes) {
      if (dd.done) continue;
      const tt = Math.max(0, (dd.def.t0 + dd.def.t1) / 2 - this.mt);
      if (d < dd.def.max + 1.5 && cos > 0.25) best = Math.min(best, tt);
    }
    if (mv.proj) mv.proj.forEach((p, i) => {
      if (this.fired.has('p' + i)) return;
      const lateral = Math.abs(rx * fw.z - rz * fw.x);
      if (cos > 0.6 && lateral < 2.0 + (p.kind === 'hawkBig' ? 1.5 : 0) && d < p.range) best = Math.min(best, Math.max(0, p.t - this.mt) + d / p.speed);
    });
    return best;
  }
  get airborne() { return !this.grounded; }
  get groundSpeed() {
    const charging = this.chargeAtk > 0.15 || this.chargeSkl > 0.15;
    return (charging ? 2.5 : this.runT > 0.6 ? this.runSpeed : this.walkSpeed) * this.speedMul * (this.grounded ? this.wadeMul : 1) * (this.rootT > 0 ? 0.05 : 1);
  }
  get sprinting() { return this.runT > 0.6 && this.state === 'move'; }
  facing(out = new THREE.Vector3()) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }

  reset(x = 0, z = 4, yaw = Math.PI) {
    this.hp = this.maxHp; this.haki = 0; this.state = 'move'; this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.yaw = yaw; this.cds = {};
    this.st = 0; this.mt = 0; this.fired.clear(); this.target = null; this.ballisticT = 0; this.lastDodge = -10; this.lastAtkEnd = -10;
    this.move = null; this.chainStep = 0; this.counterT = 0; this.invulnT = 0;
    this.frozen = false; this.dashes = []; this.delayed = []; this.buffer = null; this.chargeAtk = 0; this.chargeSkl = 0;
    this.beaten = 0; this.heldStyle = 1; this.grounded = true; this.jumps = 0; this.airStep = 0; this.lastSwingT = -10; this.calmT = 10; this.ultT = 0;
    this.ultBlades.forEach((b) => this.g.fx.removeObj(b)); this.ultBlades = [];
    this.slowT = this.curseT = this.rootT = this.noDodgeT = this.dreadT = 0; this.speedMul = this.vulnMul = this.wadeMul = 1;
    this.piercing = this.hyperArmor = false; this.moodDim = 0; this.resetHakiAura();
    this.root.rotation.set(0, yaw, 0); this.m.rig.body.rotation.set(0, 0, 0); this.m.rig.body.position.y = 0;
    this.applyStyle(0, true);
    this.m.rig.setTarget(this.stance(0)); this.m.rig.snap();
  }

  // ---------------- sword placement ----------------
  applyStyle(s: number, force = false) {
    if (s === this.style && !force) return;
    const prev = this.style;
    this.style = s;
    const [a, b] = this.m.swords;
    const put = (sw: Sword, p: THREE.Object3D) => { if (sw.group.parent !== p) { p.add(sw.group); sw.group.position.set(0, 0, 0); sw.group.rotation.set(0, 0, 0); } };
    put(a, s >= 1 ? this.m.rig.gripR : this.m.sheathAnchors[0]);
    put(b, s >= 2 ? this.m.rig.gripL : this.m.sheathAnchors[1]);
    if (!force) {
      if (s > prev && prev === 0) this.combatAudio.draw();
      if (s === 0 && prev > 0) this.combatAudio.sheathe();
      if (s > prev) { const c = this.m.rig.gripR.getWorldPosition(new THREE.Vector3()); this.g.fx.sparks(c, 5, 0xfff2b0, 4, 0.05); }
    }
  }

  // ---------------- input intent ----------------
  computeWish() {
    if (this.ai) { this.wish.copy(this.ai.wish); if (this.wish.lengthSq() > 0.01) { this.wish.normalize(); this.lastWishT = this.g.time; } return; }
    if (this.g.inputLocked()) { this.wish.set(0, 0, 0); return; }
    if (this.humanInput) {
      this.wish.set(this.humanInput.x, 0, this.humanInput.z);
      if (this.wish.lengthSq() > 0.01) { this.wish.normalize(); this.lastWishT = this.g.time; }
      return;
    }
    const { x, y } = this.g.input.axis();
    const wish = cameraWish(x, y, this.g.camYaw);
    this.wish.set(wish.x, 0, wish.z);
    if (this.wish.lengthSq() > 0.01) this.lastWishT = this.g.time;
  }
  /** direction intent relative to target/facing */
  intent(): 'none' | 'fwd' | 'back' | 'side' {
    if (this.wish.lengthSq() < 0.01) return 'none';
    const ref = this.target && this.distTo(this.target) < 11 ? this.dirTo(this.target) : this.facing();
    const d = this.wish.dot(ref);
    const cr = ref.x * this.wish.z - ref.z * this.wish.x;
    this.sideSign = cr < 0 ? 1 : -1;
    if (d > 0.55) return 'fwd';
    if (d < -0.55) return 'back';
    return 'side';
  }
  distTo(e: Target) { return Math.max(0, Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) - e.radius); }
  dirTo(e: Target, out = new THREE.Vector3()) { out.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z); const l = out.length(); return l > 0.001 ? out.divideScalar(l) : this.facing(out); }

  pickTarget() {
    const ref = this.wish.lengthSq() > 0.01 ? this.wish : this.facing();
    let best: Target | null = null, bs = Infinity;
    for (const e of this.foes) {
      if (!e.alive || (e.state === 'spawn' && e.pos.y - this.pos.y > 1.5) || (this.g.tower && Math.abs(e.pos.y - this.pos.y) > 4)) continue;
      const d = this.distTo(e);
      if (d > 16) continue;
      const dot = this.dirTo(e, _v).dot(ref);
      const s = d * (1.6 - 0.6 * dot) + (e.kind === 'boss' ? -1 : 0);
      if (s < bs) { bs = s; best = e; }
    }
    if (this.target?.alive && this.distTo(this.target) < 13 && (!this.g.tower || Math.abs(this.target.pos.y - this.pos.y) <= 4)) {
      const cd = this.distTo(this.target);
      const cs = cd * (1.6 - 0.6 * this.dirTo(this.target, _v).dot(ref));
      if (best && bs < cs * 0.6 && this.wish.lengthSq() > 0.01) this.target = best;
    } else this.target = best;
  }

  // ---------------- action selection ----------------
  selectAttack(): string {
    const g = this.g;
    if (!this.grounded) {
      const id = CHAINS.air[Math.min(this.airStep, 3)];
      this.airStep++;
      return id;
    }
    if (this.counterT > 0) { this.counterT = 0; return 'utsusemi'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.4 || this.sprinting) return 'kagero';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'tenku';
    if (this.target && this.chainStep === 0) {
      const d = this.distTo(this.target);
      if (d > 4.8 && d < 13) { this.chainStep = 1; return 'hayabusa'; }
    }
    if (inChain && this.chainStep >= 2 && g.time - this.cancelOpenAt > 0.3 && this.lastMoveId !== 'sanren') { this.chainStep = 0; return 'sanren'; }
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'rakurai';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'kojin';
    else { const r = this.intent(); id = r === 'fwd' ? 'mikazuki' : r === 'back' ? 'hien' : 'arashi'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['mikazuki', 'hien', 'arashi', 'kojin'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }

  startMove(id: string) {
    const mv = MOVES[id];
    if (!mv) return;
    if (this.move && this.state === 'attack') this.finishDelayed();
    this.move = mv;
    this.mt = 0;
    this.hitIdx = 0;
    this.fired.clear();
    this.dashes = (mv.dash || []).map((d) => ({ def: d, from: new THREE.Vector3(), to: new THREE.Vector3(), hit: new Set(), started: false, done: false }));
    this.state = 'attack';
    this.moveHitAny = false;
    this.lastMoveId = id;
    this.heldStyle = mv.style || 1;
    this.applyStyle(mv.styleAt ? mv.styleAt[0][1] : mv.style);
    this.calmT = 0;
    if (mv.skill && mv.cd) this.cds[id] = mv.cd;
    if (id === 'senko') this.cds[id] = 8;
    const tier = mv.skill || id === 'senko' || id === 'tenchi' ? 'skill' : mv.finisher || id === 'utsusemi' || id === 'sanren' || id === 'm_hangeki' ? 'finisher' : 'normal';
    const mine = this === this.g.player;
    if (mv.name && (mine || this.g.onlineDuel || this.g.onlineTeam || tier !== 'normal')) this.g.callout(mv.name, mv.vi || '', tier, mine ? 'p' : 'b');
    if (tier === 'skill' && mine) this.g.speakMove(mv.name || '');
    // face target immediately for snappy feel
    if (this.target && this.distTo(this.target) < 9) this.yaw = Math.atan2(this.target.pos.x - this.pos.x, this.target.pos.z - this.pos.z);
    else if (this.wish.lengthSq() > 0.01) this.yaw = Math.atan2(this.wish.x, this.wish.z);
    if (mv.special === 'counter' && this.target) {
      this.g.fx.ghost(this.root, this.theme.main, 0.4, 0.7);
      const d = this.dirTo(this.target);
      const from0 = this.pos.clone();
      const y = this.pos.y; this.pos.copy(this.target.pos).addScaledVector(d, this.target.radius + 1.2).setY(y);
      this.g.fx.dashLine(from0, this.pos, this.theme);
      this.yaw = Math.atan2(-d.x, -d.z);
      this.collideTerrain();
      this.combatAudio.dash();
    }
    if (mv.special === 'tornado') { this.g.fx.tornado(() => this.pos, 1.0); this.combatAudio.wind(1.1); }
    if (mv.cine) this.g.cineShot(mv.shot ?? mv.id, this);
    combatSfx.swordEvent(this.char,this,mv.id,'ready');
    this.moveStarted(mv);
  }

  tryAction(a: Action): boolean {
    const g = this.g;
    if (a === 'ult') {
      if (g.artDirector?.busy) return false;
      if (g.team && (g.team.busy || g.team.ogiActive || g.team.awaitingReplacement || !g.team.canReceiveHit(this))) return false;
      if (this.haki >= 100 && this.state !== 'ult') { this.startUlt(); return true; }
      return this.state !== 'attack';
    }
    if (a === 'jump') {
      if (g.tower?.hanging(this)) return false;
      if (this.grounded) { this.vel.y = 11.5; this.grounded = false; this.jumps = 1; this.airStep = 0; this.airDodged = false; this.state = 'move'; this.move = null; this.combatAudio.jump(); g.fx.dustPuff(this.pos, 5); g.fx.ring(this.pos, 1.4, 0xfff0d0, 0.25); return true; }
      if (this.jumps < 2) { this.vel.y = 10.5; this.jumps = 2; this.flipT = 0.4; this.state = 'move'; this.move = null; this.combatAudio.jump(); g.fx.windBurst(this.pos, this.theme.main); return true; }
      return true;
    }
    if (a === 'dodge') {
      if (this.noDodgeT > 0) { this.combatAudio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.2), 0, 'info', 'KHÔNG THỂ NÉ'); return true; }
      if (!this.grounded && this.airDodged) return true;
      if (g.time - this.lastDodge < 0.22) return false;
      if (this.dodgeChain >= 3 && g.time - this.lastDodge < 0.7) return true;
      this.startDodge();
      return true;
    }
    if (a === 'atk') { this.startMove(this.selectAttack()); return true; }
    if (a === 'skl') {
      const id = this.selectSkill();
      if (!id) { this.combatAudio.ui(); g.flashSkillFail(); return true; }
      this.startMove(id);
      return true;
    }
    return false;
  }

  startDodge() {
    const g = this.g;
    if (this.state === 'attack') this.finishDelayed();
    this.dodgeChain = g.time - this.lastDodge < 0.7 ? this.dodgeChain + 1 : 1;
    this.state = 'dodge';
    this.st = 0;
    this.move = null;
    this.lastDodge = g.time;
    if (!this.grounded) { this.airDodged = true; this.vel.y = Math.max(this.vel.y, 2); }
    if (this.wish.lengthSq() > 0.01) this.dodgeDir.copy(this.wish);
    else this.facing(this.dodgeDir).negate();
    this.invulnT = 0.26;
    this.combatAudio.dash();
    g.fx.dustPuff(this.pos, 6);
    g.fx.dashLine(this.pos, this.pos.clone().addScaledVector(this.dodgeDir, 3.2), this.theme, 0.9);
    // perfect dodge?
    let threat = Infinity;
    for (const e of this.foes) threat = Math.min(threat, e.threat(this.pos));
    threat = Math.min(threat, g.bulletThreat(this.pos, this));
    if (threat < 0.24) g.perfectDodge(this);
    this.onDodgeStart();
  }

  takeHit(dmg: number, dir: THREE.Vector3, big: boolean, _src?: Enemy, kb = 0, up = 0, silent = false, fromProj = false, by?: Player): boolean {
    const g = this.g;
    if (g.onlineDuel && g.duel?.phase !== 'fight') return false;
    if (g.team && !g.team.canReceiveHit(this)) return false;
    if (this.state === 'dead' || this.state === 'ult' || this.invulnT > 0) return false;
    if (this.state === 'dodge' && this.st < 0.26) return false;
    if (this.state === 'attack' && this.move?.invuln && this.mt >= this.move.invuln[0] && this.mt <= this.move.invuln[1]) return false;
    const pierced = !!by?.piercing;
    const attacker = by ?? _src;
    if (!pierced && this.tryCustomDefense(dmg, dir, big, kb, up, fromProj, attacker)) return false;
    if (!pierced && this.state === 'attack' && this.move?.special === 'parry' && this.mt >= 0.04 && this.mt <= 0.34 && !this.fired.has('parried')) {
      this.fired.add('parried');
      g.onParry(this, attacker ?? null);
      return false;
    }
    const verdict = pierced ? 'none' : this.onIncomingHit(dmg, dir, big, kb, up, attacker);
    if (verdict === 'parry') return false;
    if (g.godMode) dmg = 0;
    const fighterDuel = !!g.duel || this.storyDuel || !!by?.storyDuel;
    if (fighterDuel) dmg = Math.max(1, Math.round(dmg * Math.max(0.5, 1 - 0.09 * this.beaten)));
    dmg = Math.round(dmg * this.vulnMul * this.armorMul);
    if (verdict === 'block') {
      // guarded: chip damage, no stagger, keep the current action
      dmg = Math.max(1, Math.round(dmg * 0.12));
      this.lastDmg = dmg; this.hp -= dmg; this.hitFlashT = 0.05;
      if (fighterDuel) this.haki = Math.min(100, this.haki + dmg * 0.6);
      if (this === g.player) g.hurtA = Math.max(g.hurtA, 0.25);
      g.damageNumber(this.pos.clone().setY(this.pos.y + 2.1), dmg, 'info', `${dmg} ĐỠ`);
      this.vel.x += dir.x * 2.5; this.vel.z += dir.z * 2.5;
      if (this.hp <= 0) {
        this.hp = 0; this.finishDelayed(); this.frozen = false; this.state = 'dead'; this.st = 0; this.move = null;
        this.vel.copy(dir).multiplyScalar(fighterDuel ? 8 : 6).setY(fighterDuel ? 8 : 6); this.grounded = false;
        if (g.duel) g.onFighterDown(this); else if (g.tower) g.tower.onDown(this); else if (this === g.player) g.onPlayerDead(); else g.war?.onFighterDown(this);
      }
      return true;
    }
    this.lastDmg = dmg;
    this.hp -= dmg;
    this.hitFlashT = 0.12;
    if (fighterDuel) this.haki = Math.min(100, this.haki + dmg * 0.3);
    if (this === g.player) g.onPlayerDamaged(dmg);
    if (!by || !g.team?.director.ownsHitFx(by, this)) this.combatAudio.hurt();
    if (!silent) {
      g.fx.impact(this.pos.clone().setY(this.pos.y + 1.2), dir, big ? 0.8 : 0.45, THEMES.hurt);
      g.damageNumber(this.pos.clone().setY(this.pos.y + 2), dmg, 'player');
    }
    if (this.hp <= 0) {
      this.hp = 0; this.finishDelayed(); this.frozen = false; this.state = 'dead'; this.st = 0; this.move = null;
      this.vel.copy(dir).multiplyScalar(fighterDuel ? 8 : 6).setY(fighterDuel ? 8 : 6); this.grounded = false;
      if (g.duel) g.onFighterDown(this); else if (g.tower) g.tower.onDown(this); else if (this === g.player) g.onPlayerDead(); else g.war?.onFighterDown(this);
      return true;
    }
    if (this.frozen) return true;
    if (this.bossActor) { g.fx.impact(this.pos.clone().setY(this.pos.y + 1.2), dir, big ? 0.8 : 0.45, THEMES.hurt); }
    if (this.bossActor && this.poiseMax > 0) {
      // Legendary poise: chip away a stagger meter instead of flinching on every hit.
      this.poiseCur -= dmg;
      if (this.poiseCur > 0) { this.invulnT = 0.05; return true; }
      this.poiseCur = this.poiseMax; big = true;
      g.war?.onPoiseBreak(this);
    }
    if (this.state === 'attack' && (this.move?.armor || this.hyperArmor)) { g.shake(0.3); return true; }
    this.finishDelayed();
    this.beaten++; this.beatenT = 0;
    if (fighterDuel && this.beaten >= 6) big = true;
    this.state = big ? 'down' : 'hurt';
    this.st = 0;
    this.move = null;
    this.chainStep = 0;
    this.chargeAtk = 0; this.chargeSkl = 0;
    if (fighterDuel) {
      const h = big ? Math.min(16, Math.max(9, kb * 1.5)) : Math.min(11, Math.max(4, kb * 1.6));
      this.vel.x = dir.x * h; this.vel.z = dir.z * h;
      if (big) { this.vel.y = up < 0 ? up : Math.min(13, Math.max(6, up)); this.grounded = false; }
      this.hurtDur = kb > 3 || dmg >= 12 ? 0.46 : 0.32;
    } else {
      this.vel.x = dir.x * (big ? 9 : 5); this.vel.z = dir.z * (big ? 9 : 5);
      if (big) { this.vel.y = 6; this.grounded = false; }
      this.hurtDur = 0.38;
    }
    this.yaw = Math.atan2(-dir.x, -dir.z);
    const breaker = fighterDuel && this.beaten >= 6;
    this.invulnT = breaker ? 1.0 : big ? (fighterDuel ? (up > 0 ? 0.18 : 0.6) : 1.4) : (fighterDuel ? 0.1 : 0.5);
    g.shake(big ? 0.7 : 0.35);
    return true;
  }

  /** Hit delivered by another fighter. Returns damage actually dealt (0 = evaded / negated). */
  receive(h: HitInfo, by?: Player, fromProj = false): number {
    const big = h.react === 'launch' || h.react === 'knock' || h.react === 'slam' || h.dmg >= 20;
    this.lastDmg = 0;
    const ok = this.takeHit(h.dmg, h.dir, big, undefined, h.kb, h.up, true, fromProj, by);
    return ok ? this.lastDmg : 0;
  }

  // ---------------- hits ----------------
  strike(e: Target, dmg: number, kb: number, up: number, react: React, dir: THREE.Vector3, sfx: 'light' | 'heavy' | 'huge', stop: number, shake: number, fromProj = false, hDef?: HitDef, contactFx = 0) {
    const g = this.g;
    if (!e.alive || (e instanceof Player && !(g.duel ? this.opp === e : e.bossActor ? !this.bossActor : this.bossActor && this.opp === e)) || (g.tower && !fromProj && Math.abs(e.pos.y - this.pos.y) > 8)) return false;
    const mult = (0.9 + this.g.combatRandom() * 0.2) * (e.state === 'stagger' ? 1.5 : 1);
    let d = Math.round(dmg * mult * this.dmgOut);
    if (e instanceof Player) { d = e.receive({ dmg: d, kb, up, react, dir }, this, fromProj); if (!d) return false; }
    else if (!e.takeHit({ dmg: d, kb, up, react, dir, by: this }, g)) return false;
    this.moveHitAny = true; this.swingHit = true;
    g.onHit(e, d, sfx, stop, shake, this.move?.id || 'ult', this, dir, !!this.move?.martial, contactFx);
    this.onStrikeLanded(e, d, dir, hDef);
    return true;
  }

  doHit(h: HitDef) {
    const g = this.g;
    const fw = this.facing();
    this.hitFx(h);
    let any = false;
    this.swingHit = false;
    for (const e of this.foes) {
      if (!e.alive) continue;
      const rel = _v.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z);
      const d = rel.length() - e.radius;
      if (d > h.range * this.reachMul) continue;
      const dy = (e.pos.y + e.height * 0.4) - (this.pos.y + 1);
      if (Math.abs(dy) > 2.2 * this.reachMul + (e instanceof Player ? (e.bossActor ? 1.5 * Math.max(1, e.reachMul) : 0) : e.kind === 'boss' ? 1.5 : 0)) continue;
      if (!h.radial && d > 0.4) {
        rel.normalize();
        const ang = Math.acos(THREE.MathUtils.clamp(rel.dot(fw), -1, 1)) * 180 / Math.PI;
        if (ang > h.arc) continue;
      }
      this.lastSwingT = g.time;
      if (e instanceof Player && g.tryClash(this, e)) { any = true; continue; }
      const dir = h.radial ? rel.clone().normalize() : fw.clone().lerp(rel.clone().normalize(), 0.4).normalize();
      if (h.kb < 0) dir.negate();
      if (this.strike(e, h.dmg, Math.abs(h.kb), h.up ?? 0, h.react, dir, h.sfx || 'light', h.stop ?? (h.react === 'light' ? 0.05 : 0.08), h.shake ?? (h.react === 'light' ? 0.15 : 0.3), false, h)) any = true;
    }
    if (this.opp) for (const mn of this.opp.minions) {
      if (!mn.alive) continue;
      const rel = _v.set(mn.pos.x - this.pos.x, 0, mn.pos.z - this.pos.z);
      const d = rel.length() - mn.radius;
      if (d > h.range || Math.abs(mn.pos.y - this.pos.y) > 2.6) continue;
      if (!h.radial && d > 0.4) { rel.normalize(); if (Math.acos(THREE.MathUtils.clamp(rel.dot(fw), -1, 1)) * 180 / Math.PI > h.arc) continue; }
      mn.hit(this, h.dmg, rel.clone().normalize()); any = true;
    }
    g.deflectBullets(this, fw, h.range + 0.8, h.radial ? 180 : h.arc);
    g.cutProjectiles(this, fw, h.range + 0.6, h.radial ? 180 : h.arc);
    if (!any && h.react !== 'light') g.shake(0.1);
  }

  finishDelayed() {
    if (!this.delayed.length) return;
    const g = this.g;
    this.combatAudio.sheathe();
    g.flash(0.5);
    for (const { e, d } of this.delayed) {
      if (!e.alive) continue;
      const dir = this.dirTo(e);
      for (let i = 0; i < 2; i++) g.fx.slash(e.pos, Math.random() * 6, { roll: Math.random() * 3, a0: -120, a1: 120, r: 1.4, w: 1.2 }, 1, 1, { power: 0.8, theme: this.theme });
      const c = e.center();
      g.fx.star(c, this.theme.accent, 5, 0.18, 2, 0xffffff, 0.6); g.fx.star(c, this.theme.main, 5, 0.18, 2, 0xffffff, -0.7);
      this.strike(e, d.dmg, d.kb, d.up ?? 0, d.react, dir, 'huge', 0.14, 0.8);
    }
    this.delayed = [];
  }

  // ---------------- ultimate: Ōgi — Tenrai Hakken ----------------
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult';
    this.ultT = 0;
    this.ultIdx = 0;
    this.fired.clear();
    this.haki = 0;
    this.move = null;
    this.vel.set(0, 0, 0);
    this.applyStyle(3);
    if (!g.tower) g.enemyFreeze = true;
    g.callout(...ULTIMATES.kaito, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Tenrai Hakken');
    g.cineShot('ult', this);
    this.combatAudio.gong();
    g.fx.runeCircle(() => this.pos, 1.7, 0x7fe6ff, 4);
    g.fx.pillar(this.pos.clone(), 0x7fe6ff, 1.6, 1.0, 16);
    g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.8, 1.4, 0.7);
    if (g.duel) {
      const o = this.opp;
      this.ultTargets = o && o.alive ? new Array(6).fill(o) : [];
      if (o && o.state !== 'ult') o.frozen = true;
    } else this.ultTargets = this.foes.filter((e) => e.alive && Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 22).sort((a, b) => this.distTo(a) - this.distTo(b)).slice(0, 10);
    // The network view can instantiate the same blades without casting the move.
    for (let i = 0; i < 8; i++) this.ultBlades.push(this.createSpectralBlade(i));
  }
  createSpectralBlade(index: number) {
    const blade = this.m.swords[2].group.clone(true);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(index % 2 ? 0x7fe6ff : 0xffe066).multiplyScalar(2.2), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    blade.traverse(o => { const mesh = o as THREE.Mesh; if (mesh.isMesh) mesh.material = mat; });
    this.g.scene.add(blade);
    return blade;
  }
  updateUlt(dt: number) {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT;
    const n = this.ultTargets.length;
    const T1 = 1.5, step = 0.13, T2 = T1 + Math.max(1, n) * step + 0.25, T3 = T2 + 0.75;
    let pose: Pose = merge(torso(0, 0.2), L_CROUCH, A_CROSS);
    if (t < T1) {
      g.fx.aura(this.pos, Math.random() < 0.5 ? 0x7fe6ff : 0xffe066, 4, 2.2);
      g.fx.chargeIn(this.pos, Math.random() < 0.5 ? 0x7fe6ff : 0xffe066, 4, 3.5);
      if (Math.random() < 0.12) g.fx.bolt(this.pos.clone().setY(this.pos.y + 1.2), this.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 3, (Math.random() - 0.5) * 5)), 0x9fe8ff, 0.1, 0.5, 0.04, false);
      if (Math.random() < 0.08) { g.fx.lightning(this.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 10, 0, (Math.random() - 0.5) * 10))); this.combatAudio.thunder(); }
      this.ultBlades.forEach((b, i) => {
        const a = (i / 8) * Math.PI * 2 + t * (2 + t * 3);
        const r = 1.6 + t * 0.5;
        b.position.set(this.pos.x + Math.cos(a) * r, this.pos.y + 1.2 + t * 0.9 + Math.sin(a * 2) * 0.2, this.pos.z + Math.sin(a) * r);
        b.quaternion.setFromUnitVectors(Z, UP);
      });
      if (t > 1.0) pose = merge(torso(0, -0.3), L_CROUCH, { armR: [-2.9, 0, -0.5], armL: [-2.9, 0, 0.5], handR: [1.4, 0, 0], handL: [1.4, 0, 0] });
    } else if (t < T2) {
      if (!this.fired.has('u1')) { this.fired.add('u1'); g.flash(1); this.combatAudio.thunder(); g.slowmo(1, 0.01); g.post.impactFrame(0.07, 0x9fe8ff); g.fx.lightning(this.pos.clone(), 16, 0x9fe8ff); }
      const i = Math.floor((t - T1) / step);
      if (i < n && i >= this.ultIdx) {
        const e = this.ultTargets[i];
        this.ultIdx = i + 1;
        if (e) {
          g.fx.ghost(this.root, 0x7fe6ff, 0.5, 0.7);
          const d = this.dirTo(e);
          const from = this.pos.clone();
          if (!g.tower) this.pos.copy(e.pos).addScaledVector(d, e.radius + 1.0).setY(0);
          this.yaw = Math.atan2(-d.x, -d.z) + Math.PI;
          g.fx.dashLine(from, this.pos, this.theme);
          g.fx.bolt(from.setY(from.y + 1.2), this.pos.clone().setY(this.pos.y + 1.2), 0xffffff, 0.3, 0.3);
          g.fx.slash(e.pos, Math.random() * 6, { roll: Math.random() * 3 - 1.5, a0: -130, a1: 120, r: 1.8, w: 1.4, col: i % 2 ? 0xffe066 : 0x7fe6ff }, 1, 1, { power: 0.75, theme: this.theme });
          this.combatAudio.swing(1.3);
          if (g.duel) this.strike(e, 7, 0.5, 0, 'light', d, 'heavy', 0.02, 0.25);
          const b = this.ultBlades[i % 8];
          if (b) { b.position.copy(e.pos).add(new THREE.Vector3(0, 6, 0)); b.quaternion.setFromUnitVectors(Z, new THREE.Vector3(0, -1, 0)); }
        }
      }
      pose = merge(torso(0.6, 0.4), { thighL: [-0.95, 0, 0.12], kneeL: [1.05, 0, 0], thighR: [0.55, 0, -0.12], kneeR: [0.2, 0, 0], armR: [0, -0.2, -1.45], armL: [0, 0.2, 1.45], handR: [1.45, 0, 0], handL: [1.45, 0, 0], P: [0, -0.2, 0] });
      this.ultBlades.forEach((b) => { b.position.y = Math.max(this.ultBaseY + 0.4, b.position.y - dt * 30); });
    } else if (t < T3) {
      pose = POSE_SHEATHE;
      if (!this.fired.has('u2')) { this.fired.add('u2'); g.cineShot('ultEnd', this); }
      if (t > T3 - 0.3 && !this.fired.has('u3')) {
        this.fired.add('u3');
        g.enemyFreeze = false;
        this.combatAudio.sheathe(); this.combatAudio.boom(); this.combatAudio.thunder();
        g.flash(1); g.shake(1.2); g.slowmo(0.25, 1.1);
        g.fx.ring(this.pos, 14, 0x7fe6ff, 1); g.fx.ring(this.pos, 9, 0xffe066, 0.8);
        g.post.impactFrame(0.12, 0x9fe8ff); g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 1.3, 2, 0.8); g.post.punch(1.3, 1.2, this.pos.clone().setY(this.pos.y + 1), g.camera);
        g.fx.blast(this.pos, 22, 16); g.world.blast(this.pos, 22, 14);
        if (this.opp) this.opp.frozen = false;
        for (const e of new Set(this.ultTargets)) {
          if (!e.alive) continue;
          g.fx.lightning(e.pos.clone());
          g.fx.pillar(e.pos.clone(), 0x7fe6ff, 1.1, 1.3, 18);
          g.fx.impact(e.center(), this.dirTo(e), 1.3, this.theme);
          for (let k = 0; k < 3; k++) g.fx.slash(e.pos, Math.random() * 6, { roll: Math.random() * 3, a0: -150, a1: 150, r: 1.6 + k * 0.3, w: 1.5, col: k ? 0xffe066 : 0x7fe6ff }, 1, 1, { power: 1.0, theme: this.theme });
          this.strike(e, g.duel ? 80 : e.kind === 'boss' ? 220 : 90, 8, 12, 'launch', this.dirTo(e), 'huge', 0.02, 0.2);
        }
        this.ultBlades.forEach((b) => this.g.fx.removeObj(b));
        this.ultBlades = [];
      }
      this.applyStyle(t > T3 - 0.3 ? 0 : 3);
    } else {
      this.state = 'move';
      this.invulnT = 0.5;
      this.fired.clear();
      if (this.opp) this.opp.frozen = false;
    }
    return pose;
  }

  // ---------------- main update ----------------
  update(dt: number) {
    const g = this.g;
    const lock = g.inputLocked();
    const inp = this.controls;
    this.computeWish();
    this.pickTarget();
    this.updateFlash(dt);
    this.tickStatus(dt);
    this.ballisticT = Math.max(0, this.ballisticT - dt);
    if (this.frozen) {
      if (!g.headless) this.updateTrails(false);
      this.m.rig.update(dt, 10);
      return;
    }
    if (this.state === 'move' || this.state === 'attack' || this.state === 'fly') { this.beatenT += dt; if (this.beatenT > 0.6) this.beaten = 0; }
    for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt);
    this.invulnT -= dt;
    this.counterT -= g.realDt;
    this.st += dt;
    this.calmT += dt;

    // buffer inputs
    if (!lock) for (const a of inp.pressed) this.buffer = { a, t: g.time };
    if (this.buffer && g.time - this.buffer.t > 0.4) this.buffer = null;

    // charge: builds while held (free or after an attack's cancel point)
    const canCharge = this.grounded && (this.state === 'move' || (this.state === 'attack' && !!this.move && this.mt >= this.move.cancel && !this.move.cine));
    if (inp.held.atk && canCharge && !lock) this.chargeAtk += dt;
    if (inp.held.skl && canCharge && !lock && (this.cds[this.chargeMoves.skl] || 0) <= 0) this.chargeSkl += dt;
    for (const a of inp.released) {
      if (a === 'atk') { if (this.chargeAtk >= this.chargeTimes.atk && canCharge && !lock) { this.buffer = null; this.startMove(this.chargeMoves.atk); } this.chargeAtk = 0; this.chargeReady = false; }
      if (a === 'skl') { if (this.chargeSkl >= this.chargeTimes.skl && canCharge && !lock && (this.cds[this.chargeMoves.skl] || 0) <= 0) { this.buffer = null; this.startMove(this.chargeMoves.skl); } this.chargeSkl = 0; this.chargeReady = false; }
    }
    if (!inp.held.atk) this.chargeAtk = 0;
    if (!inp.held.skl) this.chargeSkl = 0;

    // consume buffer by state
    if (this.buffer && !lock && this.state !== 'dead' && this.state !== 'ult' && (g.mode === 'play' || g.mode === 'interlude')) {
      const a = this.buffer.a;
      let ok = false;
      if (this.state === 'move' || this.state === 'fly') ok = true;
      else if (this.state === 'attack' && this.move) {
        const firstHit = this.move.hits?.[0]?.t ?? this.move.dash?.[0]?.t1 ?? this.move.cancel * 0.7;
        if (a === 'dodge') ok = this.mt >= (this.move.dodgeCancel ?? Math.min(firstHit + 0.02, this.move.cancel)) && !this.move.cine;
        else if (a === 'jump') ok = this.mt >= this.move.cancel && this.grounded && this.move.special !== 'dive';
        else if (a === 'ult') ok = this.mt >= firstHit;
        else ok = this.mt >= this.move.cancel;
      } else if (this.state === 'dodge') ok = (a === 'dodge' ? this.st >= 0.2 : this.st >= 0.1);
      if (ok && this.tryAction(a)) this.buffer = null;
    }

    let pose: Pose;
    let rate = 16;
    const rig = this.m.rig;
    const fw = this.facing();
    let gravScale = 1;
    let bodySpin = 0;

    switch (this.state) {
      case 'move': {
        const charging = this.chargeAtk > 0.15 || this.chargeSkl > 0.15;
        if ((this.chargeAtk >= this.chargeTimes.atk || this.chargeSkl >= this.chargeTimes.skl) && !this.chargeReady) { this.chargeReady = true; this.combatAudio.charge(); g.fx.ring(this.pos, 1.8, this.theme.accent, 0.35, 0.1); g.fx.star(this.pos.clone().setY(this.pos.y + 1.2), this.theme.accent, 2.2, 0.16, 4); g.fx.runeCircle(() => this.pos, 0.6, this.theme.main, 1.8); g.fx.light(this.pos.clone().setY(this.pos.y + 1.2), this.theme.accent, 14, 0.3, 7); }
        const moving = this.wish.lengthSq() > 0.01;
        if (moving && this.grounded) this.runT += dt; else this.runT = 0;
        const maxSp = this.groundSpeed;
        const tv = _v.copy(this.wish).multiplyScalar(maxSp);
        const acc = this.ballisticT > 0 ? 0 : this.grounded ? groundAccel(moving) : 5;
        this.vel.x += (tv.x - this.vel.x) * Math.min(1, acc * dt);
        this.vel.z += (tv.z - this.vel.z) * Math.min(1, acc * dt);
        if (moving) this.yaw += angDiff(this.yaw, Math.atan2(this.wish.x, this.wish.z)) * Math.min(1, GROUND_TURN * dt);
        const sp = Math.hypot(this.vel.x, this.vel.z);
        // combat awareness -> style
        const near = !lock && this.foes.some((e) => e.alive && Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 13);
        if (near) this.calmT = Math.min(this.calmT, 1);
        const wantStyle = this.calmT > 4.5 ? 0 : Math.max(1, this.heldStyle);
        this.applyStyle(charging ? this.chargeStyle : wantStyle);
        if (!this.grounded) {
          pose = this.airPose();
          if (this.flipT > 0) { this.flipT -= dt; bodySpin = 1 - this.flipT / 0.4; }
        } else if (sp > 0.6) {
          this.phase += dt * (6 + sp * 1.25);
          pose = this.locoPose(this.phase, Math.min(1, Math.max(0, (sp - 3) / 7)));
          if (this.runT > 0.6 && Math.random() < dt * 10) g.fx.dustPuff(this.pos, 1, 0xcbb89a, 0.4);
          if (this.runT > 0.6) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.07; g.fx.ghost(this.root, this.theme.main, 0.18, 0.25); } }
        } else {
          pose = charging ? this.chargePose() : this.idlePose();
          rate = 10;
        }
        if (charging) this.chargeFx(this.chargeReady);
        break;
      }
      case 'attack': {
        const mv = this.move!;
        const prevT = this.mt;
        // dive hold: freeze timeline until landing
        const diving = mv.special === 'dive' && mv.vy && this.mt >= mv.vy[0] + 0.04 && !this.grounded;
        if (!diving) this.mt += dt * this.moveSpeedMult();
        const t = this.mt;
        if (prevT < mv.cancel && t >= mv.cancel) this.cancelOpenAt = g.time;
        if (mv.styleAt) { let s = mv.style as number; for (const [tt, ss] of mv.styleAt) if (t >= tt) s = ss; this.applyStyle(s); }
        const firstHit = mv.hits?.[0]?.t ?? mv.dash?.[0]?.t0 ?? 0.12;
        const tgt = this.target && this.target.alive ? this.target : null;
        const td = tgt ? this.distTo(tgt) : 99;
        // tracking
        if (t < firstHit && tgt && td < 8) this.yaw += angDiff(this.yaw, Math.atan2(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z)) * Math.min(1, 25 * dt);
        else if (t < firstHit && this.wish.lengthSq() > 0.01 && !tgt) this.yaw += angDiff(this.yaw, Math.atan2(this.wish.x, this.wish.z)) * Math.min(1, 20 * dt);
        this.facing(fw);
        let vx = 0, vz = 0;
        // approach
        if (mv.approach && tgt && t < firstHit && td < 14 && !this.dashes.length) {
          const want = td - mv.approach;
          if (want > 0) {
            const sp = Math.min(mv.reach ?? 9, want / Math.max(0.04, firstHit - t));
            const dd = this.dirTo(tgt, _v2);
            vx += dd.x * sp; vz += dd.z * sp;
            if (sp > 12) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.03; g.fx.ghost(this.root, this.theme.main, 0.2, 0.4); } }
          }
        }
        if (mv.motion) for (const [a, b, s] of mv.motion) if (t >= a && t < b) { const k = tgt && td < (mv.approach ?? 1.5) + 0.3 && s > 0 ? 0.2 : 1; vx += fw.x * s * k; vz += fw.z * s * k; }
        if (mv.strafe && t >= mv.strafe[0] && t < mv.strafe[1]) {
          const side = _v2.set(fw.z, 0, -fw.x).multiplyScalar(-this.sideSign * Math.abs(mv.strafe[2]) * (mv.strafe[2] < 0 ? -1 : 1));
          vx += side.x; vz += side.z;
        }
        if (this.grounded) { this.vel.x = vx; this.vel.z = vz; }
        else { this.vel.x = vx * 0.6 + this.vel.x * 0.4; this.vel.z = vz * 0.6 + this.vel.z * 0.4; }
        // air
        if (mv.air) {
          if (mv.hover) { gravScale = 0.15; if (this.vel.y < -1) this.vel.y = -1; if (t < 0.05 && this.vel.y < 1.5) this.vel.y = 1.5; }
          if (mv.vy && t >= mv.vy[0] && !this.fired.has('vy')) { this.fired.add('vy'); this.vel.y = mv.vy[1]; this.combatAudio.dash(); }
          if (mv.special === 'dive' && !this.fired.has('vy')) gravScale = 0.1;
        }
        // hop
        if (mv.hop) { const [a, b, h] = mv.hop; if (t >= a && t <= b) rig.body.position.y = Math.sin(((t - a) / (b - a)) * Math.PI) * h; else rig.body.position.y *= 0.7; }
        // spin
        if (mv.spin) { const [a, b, n] = mv.spin; if (t >= a && t <= b) rig.body.rotation.y = n * Math.PI * 2 * easeOut((t - a) / (b - a)); else rig.body.rotation.y = 0; }
        // fighter-specific mechanics (shield flight, guard, beams, missiles, thrusters …)
        this.moveTick(mv, t, prevT, dt);
        if (this.state !== 'attack' || this.move !== mv) { pose = this.stance(this.style); break; }
        // hits
        while (mv.hits && this.hitIdx < mv.hits.length && t >= mv.hits[this.hitIdx].t) { this.doHit(mv.hits[this.hitIdx]); this.hitIdx++; }
        // dashes
        for (const d of this.dashes) this.runDash(d, t, prevT);
        // projectiles
        mv.proj?.forEach((p, i) => {
          if (t >= p.t && !this.fired.has('p' + i)) {
            this.fired.add('p' + i);
            const n = p.count || 1;
            const lead = this.ai ? this.ai.leadFor(p.speed) : 0;
            const low = p.kind === 'giant' || p.kind === 'hawkBig';
            for (let k = 0; k < n; k++) {
              const a = this.yaw + lead + (n > 1 ? (k / (n - 1) - 0.5) * 2 * (p.spread || 0) : 0);
              g.spawnProj(p.kind, this.pos.clone().setY(this.pos.y + (low ? 0.2 : 1.2)), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), p, this);
            }
            const scoredLaunch = combatSfx.swordEvent(this.char,this,mv.id,'launch',i);
            if (!scoredLaunch) this.combatAudio.swing(1.5);
            if (low) { if (!scoredLaunch) this.combatAudio.boom(); g.shake(0.6); }
          }
        });
        if (mv.ring !== undefined && t >= mv.ring && !this.fired.has('ring')) {
          this.fired.add('ring');
          const at = this.pos.clone().addScaledVector(fw, 1.6);
          if (g.post.stageScope === 'assist') {
            g.fx.ring(at, 3.1, this.theme.main, .34);
            g.fx.dustPuff(at, g.post.cinematic ? 6 : 3, 0xb6a790, .8);
          } else {
            g.fx.ring(at, 4, 0xffffff, 0.45); g.fx.ring(at, 2.5, this.theme.main, 0.35); g.fx.crack(at, 2.6, this.theme.main); g.fx.debris(at, 14); g.fx.star(at.clone().setY(at.y + 0.6), this.theme.main, 3, 0.16, 6); g.post.shockAt(at, 0.8, 1.1, 0.5); g.fx.light(at.clone().setY(at.y + 1), this.theme.main, 30, 0.3, 10); this.combatAudio.boom();
          }
        }
        if (mv.flash !== undefined && t >= mv.flash && !this.fired.has('flash')) { this.fired.add('flash'); g.flash(0.55); g.speedLines(0.4); }
        if (mv.slowmo && t >= mv.slowmo[0] && !this.fired.has('slow')) { this.fired.add('slow'); g.slowmo(mv.slowmo[2], mv.slowmo[1]); }
        // specials
        if (mv.special === 'tornado' && t > 0.1 && t < 0.75) {
          for (const e of this.foes) {
            if (!e.alive || e.kind === 'boss') continue;
            const rel = _v2.set(this.pos.x - e.pos.x, 0, this.pos.z - e.pos.z);
            const d = rel.length();
            if (d < 7 && d > 1.4) { rel.normalize(); e.pos.addScaledVector(rel, dt * 7); e.pos.addScaledVector(_v.set(-rel.z, 0, rel.x), dt * 6); }
          }
        }
        if (mv.special === 'launchFollow' && t >= 0.17 && !this.fired.has('lf')) {
          this.fired.add('lf');
          if (this.moveHitAny && (inp.held.atk || this.buffer?.a === 'jump')) { this.vel.y = 13.2; this.grounded = false; this.jumps = 1; this.airStep = 0; this.airDodged = false; g.fx.windBurst(this.pos, this.theme.main); this.combatAudio.jump(); }
        }
        if (mv.special === 'dive' && this.grounded && this.fired.has('vy') && !this.fired.has('land')) {
          this.fired.add('land');
          this.mt = Math.max(this.mt, (mv.vy?.[0] ?? 0) + 0.1);
          const big = mv.id === 'rakurai' || !!mv.big;
          const th = this.theme;
          g.fx.ring(this.pos, big ? 6 : 4, 0xffffff, 0.5); g.fx.ring(this.pos, big ? 4 : 3, th.main, 0.4); g.fx.crack(this.pos, big ? 3.5 : 2.5, th.main); g.fx.debris(this.pos, 18);
          g.fx.impact(this.pos.clone().setY(this.pos.y + 0.4), this.facing(), big ? 1.1 : 0.75, th);
          g.fx.blast(this.pos, 9, big ? 14 : 8); g.world.blast(this.pos, 9, big ? 10 : 6);
          if (big) { g.fx.lightning(this.pos.clone(), 14, th.main); g.fx.pillar(this.pos.clone(), th.main, 0.7, 1.4, 12); this.combatAudio.thunder(); g.flash(0.6); }
          this.combatAudio.boom(); g.shake(big ? 0.9 : 0.6);
          this.doHit({ t: 0, range: big ? 4.2 : 3.2, arc: 180, radial: true, dmg: big ? 16 : 10, kb: big ? 8 : 6, up: 6, react: 'knock', stop: 0.12, sfx: 'huge', shake: 0.5 });
          this.airStep = 0;
        }
        // spirit orbit
        pose = STANCE[this.style];
        samplePose(mv.keys, t, rig.tq, rig.hipT);
        rate = mv.rate ?? 20;
        if (t >= mv.dur) this.endMove();
        break;
      }
      case 'dodge': {
        const k = Math.min(1, this.st / 0.32);
        const sp = 19 * (1 - k) + 3;
        this.vel.x = this.dodgeDir.x * sp; this.vel.z = this.dodgeDir.z * sp;
        if (!this.grounded) gravScale = 0.3;
        const back = this.dodgeDir.dot(fw) < -0.3;
        if (!back) this.yaw += angDiff(this.yaw, Math.atan2(this.dodgeDir.x, this.dodgeDir.z)) * Math.min(1, 25 * dt);
        pose = this.dodgePose(back, k);
        rate = 26;
        this.onDodgeTick(dt, k);
        if (this.st > 0.34) { this.onDodgeEnd(); this.state = 'move'; this.vel.multiplyScalar(0.5); }
        break;
      }
      case 'hurt':
        pose = POSE_HURT; rate = 30;
        this.vel.x *= 0.88; this.vel.z *= 0.88;
        if (this.st > this.hurtDur) this.state = 'move';
        break;
      case 'down':
        pose = this.st < 0.8 ? POSE_DOWN : merge(this.stance(this.style), L_CROUCH);
        rate = 14;
        if (this.grounded) { this.vel.x *= 0.9; this.vel.z *= 0.9; }
        if (this.st > 1.15) this.state = 'move';
        break;
      case 'ult':
        pose = this.updateUlt(dt);
        rate = 22;
        this.vel.set(0, 0, 0);
        gravScale = 0;
        break;
      case 'dead':
        pose = POSE_DOWN;
        if (this.grounded) this.vel.multiplyScalar(0.9);
        break;
      default: {
        const ex = this.extraState(dt);
        if (ex) { pose = ex.pose; rate = ex.rate ?? 16; gravScale = ex.grav ?? 1; }
        else { this.state = 'move'; pose = this.stance(this.style); }
        break;
      }
    }

    // physics
    if (!this.grounded || this.vel.y > 0) {
      this.vel.y -= 32 * gravScale * dt;
      if (this.vel.y < -30 && !(this.state === 'attack' && this.move?.special === 'dive')) this.vel.y = -30;
    }
    const previousY = this.pos.y;
    this.pos.addScaledVector(this.vel, dt);
    const groundY = g.tower ? g.tower.surface(this.pos, previousY, this.grounded) : 0;
    // Continuous-world stairs: stay glued to steps going down instead of hopping.
    const stick = !!g.tower && this.grounded && this.vel.y <= 0 && this.pos.y - groundY < 0.6 && this.pos.y >= groundY - 0.02;
    if ((this.pos.y <= groundY + 0.025 && this.vel.y <= 0) || stick) {
      if (!this.grounded) {
        this.grounded = true; this.jumps = 0; this.airStep = 0; this.airDodged = false;
        if (this.state === 'down' && g.duel) this.invulnT = Math.max(this.invulnT, 0.6);
        if (this.vel.y < -6) { g.fx.landing(this.pos, Math.min(1, -this.vel.y / 25)); this.combatAudio.land(); }
        if (this.state === 'attack' && this.move?.air && this.move.special !== 'dive') this.endMove();
      }
      this.pos.y = groundY; this.vel.y = 0;
    } else if (this.pos.y > groundY + 0.025) this.grounded = false;
    const dashing = this.dashes.some((d) => d.started && !d.done);
    if (!dashing) {
      // push enemies
      for (const e of this.foes) {
        if (!e.alive || Math.abs(e.pos.y - this.pos.y) > 1.6) continue;
        const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z;
        const d = Math.hypot(dx, dz), m = e.radius + 0.4;
        if (d < m && d > 0.001) {
          const push = (m - d);
          if (e instanceof Player) { this.pos.x -= (dx / d) * push * 0.5; this.pos.z -= (dz / d) * push * 0.5; e.pos.x += (dx / d) * push * 0.5; e.pos.z += (dz / d) * push * 0.5; }
          else if (e.kind === 'boss') { this.pos.x -= (dx / d) * push; this.pos.z -= (dz / d) * push; }
          else { e.pos.x += (dx / d) * push * 0.7; e.pos.z += (dz / d) * push * 0.7; this.pos.x -= (dx / d) * push * 0.3; this.pos.z -= (dz / d) * push * 0.3; }
        }
      }
    }
    this.collideTerrain();

    // ---- animation ----
    this.root.rotation.y = this.yaw;
    if (this.state !== 'attack') {
      rig.setTarget(pose!);
      if (this.state !== 'move' || !this.move) { rig.body.rotation.y *= 0.6; rig.body.position.y *= 0.7; }
    }
    rig.body.rotation.x = bodySpin > 0 ? -bodySpin * Math.PI * 2 : 0;
    rig.update(dt, rate);
    if (this.state === 'attack' && this.move?.arcs) this.applyArcs(this.move.arcs, this.mt, dt);

    // Legacy particles remain separate from the fighter-attached aura.
    if (this.haki >= 100 && Math.random() < 0.3) g.fx.aura(this.pos, this.auraCols[1], 1);
    this.m.tails.forEach((tl, i) => { const s = Math.hypot(this.vel.x, this.vel.z); tl.rotation.x = -0.9 + Math.min(0.8, s * 0.08) + Math.sin(g.time * 9 + i) * 0.12; tl.rotation.y = (i ? 0.2 : -0.2) + Math.sin(g.time * 7 + i * 2) * 0.1; });

    this.updateSpirit(dt);
    this.postUpdate(dt);
    this.paintHaki(g.time, dt, this.grounded);
    // trails
    const act = this.state === 'attack' || this.state === 'ult' || (this.state === 'dodge' && this.style > 0);
    if (!g.headless) this.updateTrails(act);
  }

  /** Presentation-only locomotion for one steerable local player. All other pose
   * states (including jump, evade, hit stun and attacks) remain confirmed. */
  paintDuelStride(dt: number) {
    const speed = Math.hypot(this.vel.x, this.vel.z);
    if (speed <= 0.6) return;
    this.phase += dt * (6 + speed * 1.25);
    this.rig.setTarget(this.locoPose(this.phase, THREE.MathUtils.clamp((speed - 3) / 7, 0, 1)));
    this.rig.update(dt, 36);
  }

  /** Draw a received pose without ticking the combat state machine. */
  paintDuelPose(time: number, dt: number, hit: number) {
    this.hitFlashT = hit;
    this.updateFlash(0);
    this.m.tails.forEach((tail, i) => { tail.rotation.x = -0.9 + Math.min(0.8, Math.hypot(this.vel.x, this.vel.z) * 0.08) + Math.sin(time * 9 + i) * 0.12; });
    this.paintHaki(time, dt, Math.abs(this.pos.y) < .12);
    this.updateTrails(this.state === 'attack' || this.state === 'ult' || (this.state === 'dodge' && this.style > 0));
  }
  private paintHaki(time: number, dt: number, grounded: boolean) {
    if (!this.hakiAura) return;
    const charge = this.chargeAtk > HAKI_CHARGE_VISIBLE || this.chargeSkl > HAKI_CHARGE_VISIBLE
      ? Math.min(1, Math.max(this.chargeAtk / this.chargeTimes.atk, this.chargeSkl / this.chargeTimes.skl)) : 0;
    this.hakiAura.paint(time, dt, this.auraCols, this.haki >= 100, charge, this.chargeReady, this.state === 'ult',
      this.state !== 'dead' && this.state !== 'down', this.hakiAuraBoost(), grounded, this.vel, this.yaw, !this.g.post.cinematic);
  }
  get hitFlash() { return Math.max(0, this.hitFlashT); }

  endMove() {
    if (this.move?.id === 'tenrai' || this.move?.finisher) this.chainStep = 0;
    this.finishDelayed();
    this.state = 'move';
    this.lastAtkEnd = this.g.time;
    this.move = null;
    this.m.rig.body.rotation.y = 0;
  }

  runDash(d: DashRun, t: number, prevT: number) {
    const g = this.g;
    const def = d.def;
    if (!d.started && t >= def.t0) {
      d.started = true;
      d.from.copy(this.pos);
      const tgt = this.target && this.target.alive ? this.target : null;
      let dir = this.facing();
      let len = 6;
      if (tgt && this.distTo(tgt) < def.max + 2) { dir = this.dirTo(tgt); len = this.distTo(tgt) + tgt.radius + def.extra; }
      if (def.angle) dir.applyAxisAngle(UP, def.angle);
      len = THREE.MathUtils.clamp(len, 2.5, def.max);
      d.to.copy(this.pos).addScaledVector(dir, len);
      if (!g.tower) g.world.collide(d.to, 0.4);
      else d.to.y = this.pos.y;
      this.yaw = Math.atan2(dir.x, dir.z);
      this.combatAudio.dash(); if (!combatSfx.swordEvent(this.char,this,this.move?.id ?? '', 'dash')) this.combatAudio.swing(1.2);
      g.speedLines(0.35);
    }
    if (d.started && !d.done) {
      const k = THREE.MathUtils.clamp((t - def.t0) / (def.t1 - def.t0), 0, 1);
      const kp = THREE.MathUtils.clamp((prevT - def.t0) / (def.t1 - def.t0), 0, 1);
      const a = _v.copy(d.from).lerp(d.to, easeOut(kp));
      const b = _v2.copy(d.from).lerp(d.to, easeOut(k));
      this.pos.x = b.x; this.pos.z = b.z;
      this.vel.x = 0; this.vel.z = 0;
      if (t - this.lastGhostMt > 0.03 || t < this.lastGhostMt) { this.lastGhostMt = t; g.fx.ghost(this.root, this.theme.main, 0.28, 0.5); }
      // hit along segment
      const seg = b.clone().sub(a);
      const sl = seg.length();
      for (const e of this.foes) {
        if (!e.alive || d.hit.has(e)) continue;
        if (Math.abs(e.pos.y - this.pos.y) > 2.5) continue;
        const rel = _v.set(e.pos.x - a.x, 0, e.pos.z - a.z);
        let proj = sl > 0 ? rel.dot(seg) / sl : 0;
        proj = THREE.MathUtils.clamp(proj, 0, sl);
        const closest = a.clone().addScaledVector(sl > 0 ? seg.clone().divideScalar(sl) : seg, proj);
        const dd = Math.hypot(e.pos.x - closest.x, e.pos.z - closest.z);
        if (dd < e.radius + 1.3) {
          d.hit.add(e);
          const dir = this.facing();
          this.dashHitFx(e);
          if (def.delayed) { this.delayed.push({ e, d: def }); g.fx.sparks(e.center(), 6, 0xffffff, 4); g.hitstop(0.03); }
          else this.strike(e, def.dmg, def.kb, def.up ?? 0, def.react, dir, def.react === 'knock' ? 'huge' : 'heavy', 0.07, 0.4);
        }
      }
      if (k >= 1) {
        d.done = true;
        this.dashEndFx(d.from, d.to);
      }
    }
    if (def.delayed && d.done && t >= def.delayed && !this.fired.has('delay')) { this.fired.add('delay'); this.finishDelayed(); }
  }

  applyArcs(arcs: ArcDef[], t: number, dt: number) {
    const rig = this.m.rig;
    for (const hand of ['R', 'L'] as const) {
      let best: ArcDef | null = null;
      for (const a of arcs) {
        if (a.hand !== hand) continue;
        if (t >= a.t0 - 0.12 && t <= a.t1 + (a.hold ?? 0.07)) { if (!best || Math.abs(t - a.t0) < Math.abs(t - best.t0) || (t >= a.t0 && t <= a.t1)) best = a; }
      }
      if (!best) continue;
      const k = THREE.MathUtils.clamp((t - best.t0) / (best.t1 - best.t0), 0, 1);
      const th = best.a0 + (best.a1 - best.a0) * easeOut(k);
      arcArmQuat(rig, best, th, _q);
      const arm = hand === 'R' ? rig.j.armR : rig.j.armL;
      const el = hand === 'R' ? rig.j.elbowR : rig.j.elbowL;
      const hd = hand === 'R' ? rig.j.handR : rig.j.handL;
      const inSwing = t >= best.t0 && t <= best.t1;
      const f = inSwing ? 1 : t < best.t0 ? 1 - Math.exp(-48 * dt) : 1 - Math.exp(-30 * dt);
      arm.quaternion.slerp(_q, f);
      el.quaternion.slerp(ELB, f);
      hd.quaternion.slerp(WRIST, f);
      rig.tq[JI[hand === 'R' ? 'armR' : 'armL']].copy(arm.quaternion);
    }
  }

  updateSpirit(dt: number) {
    const sp = this.m.spirit;
    const g = this.g;
    const mv = this.move;
    const orbit = (this.state === 'attack' && mv?.spiritOrbit && this.mt >= mv.spiritOrbit[0] && this.mt <= mv.spiritOrbit[1]) || (this.state === 'move' && (this.chargeAtk > 0.2 || this.chargeSkl > 0.2));
    const fw = this.facing();
    const right = _v.set(-fw.z, 0, fw.x).negate();
    let target = new THREE.Vector3();
    let dir = new THREE.Vector3();
    if (orbit) {
      this.spiritAng += dt * 16;
      const r = 1.5;
      target.set(this.pos.x + Math.cos(this.spiritAng) * r, this.pos.y + 1.2 + Math.sin(this.spiritAng * 0.5) * 0.3, this.pos.z + Math.sin(this.spiritAng) * r);
      dir.set(-Math.sin(this.spiritAng), 0, Math.cos(this.spiritAng));
      this.spiritPos.lerp(target, Math.min(1, dt * 30));
    } else if (this.spiritStrike > 0) {
      this.spiritStrike -= dt;
      const k = 1 - Math.abs(this.spiritStrike / 0.22 - 0.5) * 2;
      target.copy(this.pos).addScaledVector(fw, 0.6 + k * 2.2).setY(this.pos.y + 1.3);
      dir.copy(fw).setY(-0.1).normalize();
      this.spiritPos.lerp(target, Math.min(1, dt * 35));
    } else {
      const bob = Math.sin(g.time * 2.5) * 0.08;
      target.copy(this.pos).addScaledVector(fw, -0.55).addScaledVector(right, 0.45).setY(this.pos.y + 1.75 + bob);
      if (this.style === 0) dir.set(0, -1, 0).addScaledVector(fw, 0.1).normalize();
      else dir.copy(fw).multiplyScalar(0.8).setY(0.6).normalize();
      this.spiritPos.lerp(target, Math.min(1, dt * 12));
    }
    this.spiritDir.lerp(dir, Math.min(1, dt * (orbit ? 40 : 14))).normalize();
    sp.position.copy(this.spiritPos).addScaledVector(this.spiritDir, -0.5);
    sp.quaternion.setFromUnitVectors(Z, this.spiritDir);
    if (Math.random() < 0.25) g.fx.glow.spawn(this.spiritPos.x + this.spiritDir.x * 0.6, this.spiritPos.y + this.spiritDir.y * 0.6, this.spiritPos.z + this.spiritDir.z * 0.6, 0, 0.5, 0, 0.4, 0.05, 0x7fe6ff, -0.5, 1);
  }
}
