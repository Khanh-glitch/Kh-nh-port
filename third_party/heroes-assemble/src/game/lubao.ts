import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, angDiff, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildLubao, buildXichTho, type LubaoModel, type HorseModel } from './lubaoModel';
import { LBST, LB_CHAINS, LB_COST, LB_HUD_SKILLS, LB_CHARGE, LB_RIDE, LB_REAR, lubaoLocomotion } from './lubaoMoves';
import type { HitDef, MoveDef } from './moves';
import { THEMES, P_EMBER, rnd, type FxTheme } from './fx';
import { merge, torso, L_AIR } from './poses';
import type { Pose } from './rig';
import { CinematicHold, holdable } from './fighterUtil';
import { characterAudio } from './audio';
const audio = characterAudio('chienthan');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Vector3();
const FIRE = 0xff6a2a, GOLD = 0xffd060, EMB = 0xff3a10, WH = 0xffffff;
const ULT_RIDE_RADIUS = 9;
const bGeo = new THREE.BoxGeometry(1, 1, 1);
const easeIO = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

/** Xích Thố: a real entity with its own gait cycle, rearing, hoof impacts and landing — never just a summon sprite. */
class Horse {
  m: HorseModel; mul = 1; on = false; scale = 0; phase = 0; rear = 0; rearV = 0; lag = 0; air = 0; step = 0;
  constructor(scene: THREE.Object3D) { this.m = buildXichTho(); this.m.group.visible = false; scene.add(this.m.group); }
  summon(g: Game, at: THREE.Vector3, yaw: number) {
    if (!this.on) {
      this.on = true; this.scale = 0.05; this.lag = yaw;
      g.fx.ring(at, 3.2, FIRE, 0.45, 0.1); g.fx.ring(at, 1.8, GOLD, 0.35, 0.12); g.fx.pillar(at.clone(), FIRE, 0.45, 1.3, 7); g.fx.sparks(at.clone().setY(at.y + 0.6), 20, GOLD, 9, 0.08);
      audio.boom();
    }
  }
  dismiss(g: Game, at: THREE.Vector3) {
    if (!this.on) return; this.on = false;
    g.fx.sparks(at.clone().setY(at.y + 1.1), 22, FIRE, 9, 0.08); g.fx.ring(at, 2.4, FIRE, 0.35, 0.1);
  }
  update(dt: number, pos: THREE.Vector3, yaw: number, speed: number, airborne: boolean, time: number) {
    const target = this.on ? 1 : 0;
    this.scale += (target - this.scale) * Math.min(1, dt * (this.on ? 10 : 12));
    if (!this.on && this.scale < 0.03) { this.m.group.visible = false; return; }
    const M = this.m, k = Math.min(1, speed / 14);
    this.m.group.visible = true;
    // the body trails the rider a touch when turning: weight
    let d = yaw - this.lag; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283;
    this.lag += d * Math.min(1, dt * 14);
    M.group.position.copy(pos); M.group.rotation.y = this.lag; M.group.rotation.z = THREE.MathUtils.clamp(-d * 0.6, -0.3, 0.3);
    const s = 1.36 * (0.7 + this.scale * 0.3) * Math.min(1, this.scale * 1.6); M.group.scale.setScalar(Math.max(0.01, s) * this.mul);
    this.rearV += (this.rear - this.rearV) * Math.min(1, dt * 12); const r = this.rearV;
    this.air += ((airborne ? 1 : 0) - this.air) * Math.min(1, dt * 10);
    this.phase += dt * (2.5 + speed * 0.62);
    const ph = this.phase;
    for (const L of M.legs) {
      const off = (L.front ? 0 : Math.PI * 0.85) + (L.side > 0 ? 0.55 : 0);
      const sw = Math.sin(ph + off), cs = Math.cos(ph + off);
      let hipX = sw * (0.25 + k * 0.7), kneeX = Math.max(0, L.front ? -cs : cs) * (0.4 + k * 1.1) + 0.12;
      if (L.front) { hipX = hipX * (1 - r) - 1.2 * r; kneeX = kneeX * (1 - r) + 1.5 * r; }
      hipX = hipX * (1 - this.air) + (L.front ? -0.8 : 0.5) * this.air; kneeX = kneeX * (1 - this.air) + 1.0 * this.air;
      L.hip.rotation.x = hipX; L.knee.rotation.x = kneeX;
    }
    M.body.rotation.x = -0.62 * r + Math.sin(ph * 2) * 0.03 * k; M.body.position.y = 0.52 * r + Math.abs(Math.sin(ph)) * 0.09 * k - this.air * 0.1;
    M.neck.rotation.x = -0.65 - 0.25 * r + Math.sin(ph * 2 + 1) * 0.06 * k; M.head.rotation.x = 1.0 - 0.3 * r;
    M.tail.rotation.x = 0.35 + k * 0.9 + Math.sin(time * 5) * 0.12;
    M.manes.forEach((mn, i) => { mn.rotation.x = 0.15 + k * 0.55 + Math.sin(time * 9 + i) * 0.16; });
    for (const mt of M.mats) { mt.emissiveIntensity = 1 + k * 1.2 + Math.sin(time * 7) * 0.25; }
  }
}

interface Wave { c: THREE.Vector3; r: number; maxR: number; speed: number; hit: Set<Target>; dmg: number; kb: number; up: number; col: number }
interface KiKhi { m: THREE.Group; pos: THREE.Vector3; dir: THREE.Vector3; t: number; life: number; hit: Set<Target>; dmg: number }

/**
 * Lubo — Chiến Thần Phương Thiên.
 *  CHIẾN Ý rises from fighting at close range, from taking hits, and from armoured, risky actions.
 *  At 100 he enters CHIẾN THẦN: faster, longer reach, heavier hits, every heavy swing throws a crescent of Kích Khí.
 *  XÍCH THỐ is a living war-horse: charge (K), chase (→K), leap (Shift+K), a 3-pass rampage (hold K) and the ultimate.
 */
export class Lubao extends Player {
  lm: LubaoModel;
  horse: Horse;
  /** Chiến Ý */
  ci = 0; private lastActT = -9; private lastHp = 0;
  god = { on: false, t: 0 };
  waves: Wave[] = [];
  kikhi: KiKhi[] = [];
  private hitPass = new Set<Target>(); private ghostN = 0;
  private defyHp = 0; private stepT = 0; private baseWalk = 7.0; private baseRun = 9.6;
  private ultHold = new CinematicHold();
  private ult = { ctr: new THREE.Vector3(), A: new THREE.Vector3(), B: new THREE.Vector3(), last: new THREE.Vector3(), pass: -1 };
  private bigBlade: THREE.Group | null = null;

  get ultimateCrest() { return this.bigBlade; }
  get ultimateRideCenter() { return this.ult.ctr; }
  get ultimateRideRadius() { return ULT_RIDE_RADIUS; }

  constructor(g: Game) {
    super(g);
    this.lm = this.m as LubaoModel;
    this.char = 'chienthan';
    this.maxHp = 310; this.hp = 310; this.lastHp = 310;
    this.walkSpeed = this.baseWalk; this.runSpeed = this.baseRun;
    this.radius = 0.62; this.height = 2.4;
    this.auraCols = [FIRE, GOLD];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'lb_nghien', skl: 'lb_van' };
    this.chargeTimes = { atk: 0.55, skl: 0.6 };
    this.hudSkills = LB_HUD_SKILLS;
    this.bladed = true; this.hurtDur = 0.34;
    this.introQuote = 'Thiên hạ rộng lớn, vậy mà không có một kẻ nào đáng để ta nhìn thẳng?';
    this.winQuotes = ['Còn ai? Còn ai dám tiến lên?', 'Xích Thố còn chưa kịp thở, ngươi đã gục rồi.', 'Ta không bại — ta chỉ chưa gặp đủ đối thủ.'];
    this.horse = new Horse(g.scene);
    this.lastHp = this.hp;
  }

  protected build(): HeroModel { return buildLubao(); }
  protected trailColors(): number[] { return [FIRE]; }
  stance(s: number): Pose { return LBST[s] ?? LBST[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return lubaoLocomotion(phase, speed01); }
  protected chargePose(): Pose { return LB_CHARGE; }
  override updateSpirit() { /* the halberd is always in hand */ }
  override applyStyle(s: number, force = false) { if (s === this.style && !force) return; this.style = s; }
  override get theme(): FxTheme { return THEMES.chienthan; }
  override setVisible(v: boolean) { this.root.visible = v; this.m.spirit.visible = false; if (!v) this.clearAll(); }
  get mounted() { return this.horse.on; }
  override get resource(): Resource {
    return { v: this.ci, max: 100, label: this.god.on ? 'CHIẾN THẦN · CHIẾN Ý' : this.ci >= 70 ? 'CHIẾN Ý · SÔI TRÀO' : 'CHIẾN Ý', color: this.god.on || this.ci >= 70 ? '#ffd060' : '#ff5a2a', hot: this.god.on };
  }
  override get statusText(): string | null {
    if (this.god.on) return `Chiến Thần ${Math.max(0, Math.ceil(this.ci / 9))}s · nhanh hơn, tầm xa hơn, mỗi nhát nặng bắn Kích Khí — đánh trúng để kéo dài`;
    if (this.horse.on) return 'Xích Thố: giẫm nát mọi thứ trên đường — nhảy hoặc né ngang để tránh';
    if (this.ci >= 70) return 'Chiến Ý sôi trào: sắp vào Chiến Thần — giao tranh gần để lấp đầy';
    return null;
  }
  protected override moveSpeedMult(): number { return this.god.on ? 1.2 : 1; }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.clearAll(); this.ultTargets = [];
    this.ci = 0; this.lastHp = this.hp; this.lastActT = this.g.time; this.endGod(true); this.god.t = 0; this.stepT = 0; this.ghostN = 0;
  }
  private clearAll() {
    this.horse.on = false; this.horse.scale = this.horse.phase = this.horse.rear = this.horse.rearV = this.horse.air = 0;
    this.horse.m.group.visible = false; this.hitPass.clear();
    this.waves.length = 0; for (const k of this.kikhi) { k.m.removeFromParent(); (k.m.userData.mat as THREE.Material).dispose(); } this.kikhi.length = 0;
    this.ultHold.clear(); if (this.bigBlade) { this.bigBlade.removeFromParent(); (this.bigBlade.userData.mat as THREE.Material).dispose(); this.bigBlade = null; }
  }
  gainCi(a: number) {
    if (this.god.on) { this.ci = Math.min(100, this.ci + a * 0.55); return; }
    this.ci = Math.min(100, this.ci + a); this.lastActT = this.g.time;
    if (this.ci >= 100) this.startGod();
  }
  private startGod() {
    const g = this.g; if (this.god.on) return;
    this.god.on = true; this.god.t = 0; this.ci = 100;
    this.walkSpeed = this.baseWalk * 1.16; this.runSpeed = this.baseRun * 1.2;
    g.callout('CHIẾN THẦN', 'Chiến Ý bùng nổ — nhanh hơn, tầm xa hơn, mỗi nhát nặng bắn Kích Khí', 'perfect', this === g.player ? 'p' : 'b');
    audio.gong(); audio.boom(); g.flash(0.45); g.shake(0.7); g.slowmo(0.4, 0.4); g.post.impactFrame(0.07, FIRE);
    g.fx.ring(this.pos, 7, FIRE, 0.7, 0.1); g.fx.ring(this.pos, 4, GOLD, 0.5, 0.12); g.fx.pillar(this.pos.clone(), FIRE, 0.9, 1.6, 20); g.fx.pillar(this.pos.clone(), GOLD, 0.7, 0.8, 18);
    g.world.deform(this.pos.x, this.pos.z, 3.5, 0.3, 5, 'dent');
    this.addWave(this.pos, 8, 18, 0, 0, 0, FIRE);
  }
  private endGod(silent = false) {
    if (!this.god.on && !silent) return;
    this.god.on = false; this.walkSpeed = this.baseWalk; this.runSpeed = this.baseRun;
    if (!silent) { this.g.fx.ring(this.pos, 4, FIRE, 0.4, 0.1); this.g.callout('CHIẾN THẦN KẾT THÚC', 'Hơi thở dồn lại — Chiến Ý về 0', 'skill', this === this.g.player ? 'p' : 'b'); }
    this.ci = 0;
  }

  // ---------------------------------------------------------------- waves & kích khí
  private addWave(c: THREE.Vector3, maxR: number, speed: number, dmg: number, kb: number, up: number, col: number) {
    this.waves.push({ c: this.groundPoint(c.clone()), r: 0.5, maxR, speed, hit: new Set(), dmg, kb, up, col });
  }
  private updateWaves(dt: number) {
    const g = this.g;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]; w.r += w.speed * dt;
      if (w.r >= w.maxR) { this.waves.splice(i, 1); continue; }
      const n = Math.ceil(w.r * 3.2 * dt * 60 / 4) + 6;
      for (let k = 0; k < n; k++) {
        const a = rnd(0, 6.283);
        g.fx.glow.spawn(w.c.x + Math.cos(a) * w.r, w.c.y + 0.1, w.c.z + Math.sin(a) * w.r, Math.cos(a) * 1.5, rnd(1.5, 4.5), Math.sin(a) * 1.5, 0.4, rnd(0.08, 0.16), k % 3 ? w.col : GOLD, 3, 1, { kind: P_EMBER, hdr: 2.4 });
        if (k % 4 === 0) g.fx.dust.spawn(w.c.x + Math.cos(a) * w.r, w.c.y + 0.1, w.c.z + Math.sin(a) * w.r, Math.cos(a) * 2, rnd(1, 3), Math.sin(a) * 2, 0.6, 0.25, 0x6a5040, 1, 1);
      }
      if (w.dmg <= 0) continue;
      for (const e of this.foesNear(w.c, 3)) {
        if (!e.alive || w.hit.has(e) || e.state === 'ult') continue;
        const dx = e.pos.x - w.c.x, dz = e.pos.z - w.c.z, d = Math.hypot(dx, dz);
        if (Math.abs(d - w.r) > 1.4 + e.radius * 0.6) continue;
        if (e.pos.y - this.floorAt(e.pos) > 1.4) continue;      // the wave runs along the floor: jump it
        if (e instanceof Player && e.state === 'dodge' && e.st < 0.26) continue;
        w.hit.add(e);
        this.strike(e, w.dmg, w.kb, w.up, 'knock', _v.set(dx, 0, dz).normalize().clone(), 'heavy', 0.05, 0.3, true);
      }
    }
  }
  private fireKiKhi(big: boolean) {
    const g = this.g, fw = this.facing(new THREE.Vector3()), grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(big ? GOLD : FIRE).multiplyScalar(2.4), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.2, m = new THREE.Mesh(bGeo, mat); m.scale.set(0.5, 0.08, 0.2 + (1 - Math.abs(i - 3) / 3) * 0.35); m.position.set(Math.sin(a) * 1.6, 0, Math.cos(a) * 0.6 - 0.6); m.rotation.y = a; grp.add(m); }
    grp.userData.mat = mat; grp.userData.noGhost = true;
    const pos = this.center(new THREE.Vector3()).addScaledVector(fw, 1.6); pos.y = this.pos.y + 1.1;
    grp.position.copy(pos); grp.rotation.y = this.yaw; grp.scale.setScalar(big ? 1.5 : 1.0); g.scene.add(grp);
    this.kikhi.push({ m: grp, pos, dir: fw.clone(), t: 0, life: 0.85, hit: new Set(), dmg: big ? 11 : 7 });
    audio.swing(1.5);
  }
  private updateKiKhi(dt: number) {
    const g = this.g;
    for (let i = this.kikhi.length - 1; i >= 0; i--) {
      const k = this.kikhi[i]; k.t += dt;
      if (k.t >= k.life) { g.scene.remove(k.m); (k.m.userData.mat as THREE.Material).dispose(); this.kikhi.splice(i, 1); continue; }
      k.pos.addScaledVector(k.dir, 16 * dt); k.m.position.copy(k.pos); (k.m.userData.mat as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k.t / k.life);
      if (Math.random() < dt * 50) g.fx.glow.spawn(k.pos.x + rnd(-1, 1), k.pos.y + rnd(-0.2, 0.2), k.pos.z + rnd(-1, 1), -k.dir.x * 3, rnd(0, 1.5), -k.dir.z * 3, 0.4, 0.1, Math.random() < 0.5 ? FIRE : GOLD, 0, 1, { kind: P_EMBER, hdr: 2.6 });
      for (const e of this.foesNear(k.pos, 3)) {
        if (!e.alive || k.hit.has(e) || e.state === 'ult') continue;
        if (Math.hypot(e.pos.x - k.pos.x, e.pos.z - k.pos.z) > 1.7 + e.radius || Math.abs(e.pos.y + e.height * 0.5 - k.pos.y) > 1.8) continue;
        if (e instanceof Player && e.state === 'dodge' && e.st < 0.26) continue;
        k.hit.add(e); this.strike(e, k.dmg, 3, 1.5, 'heavy', k.dir.clone(), 'heavy', 0.04, 0.2, true);
        g.fx.sparks(e.center(_c), 10, GOLD, 10, 0.07);
      }
    }
  }
  /** the horse's own blow: hooves and chest. Each target is hit once per pass. */
  private trample(dmg: number, kb: number) {
    const g = this.g, fw = this.facing(new THREE.Vector3());
    for (const e of this.foesNear(this.pos, 3)) {
      if (!e.alive || this.hitPass.has(e) || e.state === 'ult') continue;
      const rel = _v.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z), al = rel.dot(fw);
      if (al < -0.6 || al > 2.6 || Math.abs(rel.x * fw.z - rel.z * fw.x) > 1.25 + e.radius) continue;
      if (e.pos.y - this.floorAt(e.pos) > 1.5) continue;
      if (e instanceof Player && e.state === 'dodge' && e.st < 0.26) continue;
      this.hitPass.add(e);
      const side = _v2.set(fw.z, 0, -fw.x).multiplyScalar(Math.sign(rel.x * fw.z - rel.z * fw.x) || 1);
      const dir = fw.clone().addScaledVector(side, 0.5).normalize();
      if (this.strike(e, dmg, kb, 3.5, 'knock', dir, 'huge', 0.08, 0.5, true)) {
        g.fx.cvfx.machStrike(e.center(_c), fw, 1.2, FIRE, WH); g.fx.sparks(e.pos.clone().setY(e.pos.y + 0.8), 16, GOLD, 11, 0.08); g.fx.dustPuff(e.pos, 6, 0x8a6a50, 1.2);
        g.post.shockAt(e.center(_c).clone(), 0.9, 1.3, 0.4); this.gainCi(7);
      }
    }
  }

  // ---------------------------------------------------------------- defence: Bất Khuất
  protected override dodgePose(back: boolean, _k: number): Pose { return back ? merge(torso(0, -0.3), LBST[1]) : merge(torso(0, 0.7), LBST[3]); }
  protected override onDodgeStart() { this.g.fx.dustPuff(this.pos, 6, 0x8a7060, 1.2); this.g.fx.ring(this.pos, 1.8, FIRE, 0.25, 0.08); }
  protected override onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.05; this.g.fx.ghost(this.root, FIRE, 0.22, 0.4); } }

  // ---------------------------------------------------------------- selection
  override selectAttack(): string {
    const g = this.g, o = this.hostile;
    if (!this.grounded) {
      this.airStep++;
      return 'lb_air1';
    }
    if (this.counterT > 0) { this.counterT = 0; return 'lb_x2'; }
    const rel = this.intent();
    if (rel === 'back') return 'lb_phan';
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'lb_x1';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    // a launched foe is chased: the third strike of the base chain is replaced by a leaping pursuit
    if (o && !o.grounded && this.distTo(o) < 7 && this.chainStep > 0) { this.chainStep = 0; this.grounded && (this.vel.y = 9); return 'lb_air1'; }
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = LB_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'lb_air2';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'lb_phi';
    else { const r = this.intent(); id = r === 'fwd' ? 'lb_truy' : r === 'back' ? 'lb_chan' : 'lb_xung'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['lb_xung', 'lb_chan', 'lb_phi', 'lb_truy'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  override startMove(id: string) {
    const cost = LB_COST[id] ?? 0, g = this.g;
    if (cost > 0 && this.ci < cost && !this.god.on) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.8), 0, 'info', `CẦN ${cost} CHIẾN Ý`); return; }
    if (cost > 0 && !this.god.on) this.ci -= cost;
    super.startMove(id);
  }
  protected override moveStarted(mv: MoveDef) {
    const g = this.g;
    this.hitPass.clear(); this.lastActT = g.time;
    if (mv.special === 'ride' || mv.special === 'leap') { this.horse.summon(g, this.pos, this.yaw); this.horse.rear = mv.special === 'leap' ? 0 : 1; audio.charge(); }
    if (mv.special === 'roar') audio.gong();
    if (mv.special === 'defy') { this.defyHp = this.hp; audio.charge(); }
    if (mv.special === 'quake' || mv.id === 'lb_tran') audio.charge();
  }

  // ---------------------------------------------------------------- move logic
  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, o = this.hostile, fw = this.facing(new THREE.Vector3());
    if (mv.special === 'ride') this.rideTick(mv, t, prevT, dt, o);
    switch (mv.special) {
      case 'leap': {
        this.horse.rear = t < 0.1 ? 1 : 0; this.hitPass.clear();
        if (t > 0.25 && this.grounded && !this.fired.has('lbland')) { this.fired.add('lbland'); this.landImpact(5.5, 12, 'ĐỈNH PHI TRẢM'); this.horse.dismiss(g, this.pos); }
        if (t < 0.66) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.05; g.fx.ghost(this.root, FIRE, 0.2, 0.35); } }
        break;
      }
      case 'airchase': {
        if (t < 0.34 && o) { const want = THREE.MathUtils.clamp((o.pos.y + 0.4 - this.pos.y) * 7, -12, 12); this.vel.y += (want - this.vel.y) * Math.min(1, dt * 9); }
        if (t < 0.34 && Math.random() < dt * 40) g.fx.ghost(this.root, GOLD, 0.15, 0.3);
        break;
      }
      case 'roar': {
        if (t >= 0.44 && prevT < 0.44) {
          const at = this.groundPoint(this.pos.clone());
          audio.boom(); audio.thunder(); g.post.shockAt(this.center(_c).clone(), 1.2, 1.8, 0.7); g.fx.ring(at, 6.5, FIRE, 0.55, 0.1); g.fx.ring(at, 4, GOLD, 0.45, 0.12);
          g.fx.crack(at, 3.4, FIRE); g.world.deform(at.x, at.z, 3.2, 0.3, 4, 'dent'); g.fx.debris(at, 14, 0x5a4538);
          this.addWave(at, 7, 20, 0, 0, 0, FIRE); g.deflectBullets(this, fw, 6.5, 180);
          g.callout('HỐNG THIÊN', 'Tiếng gầm quét sạch đạn, đẩy văng kẻ áp sát', 'skill', this === g.player ? 'p' : 'b');
          if (o && this.distTo(o) < 6) this.gainCi(16);
        }
        break;
      }
      case 'defy': {
        if (this.hp < this.defyHp - 0.5) {
          const d = this.defyHp - this.hp; this.defyHp = this.hp; this.gainCi(d * 0.8 + 5);
          g.damageNumber(this.pos.clone().setY(this.pos.y + 3), 0, 'info', 'BẤT KHUẤT +CHIẾN Ý'); g.fx.sparks(this.center(_c), 10, GOLD, 8, 0.07); g.fx.ring(this.pos, 2.2, FIRE, 0.25, 0.1);
        }
        if (t < 0.4 && Math.random() < dt * 30) g.fx.glow.spawn(this.pos.x + rnd(-0.8, 0.8), this.pos.y + rnd(0, 2.5), this.pos.z + rnd(-0.8, 0.8), 0, rnd(1, 3), 0, 0.5, 0.08, GOLD, 0, 0.5, { hdr: 2.6 });
        break;
      }
      case 'dive': {
        if (this.fired.has('land') && !this.fired.has('lbdive')) { this.fired.add('lbdive'); this.landImpact(5.2, 20, 'THIÊN GIÁNG'); }
        else if (!this.fired.has('land') && Math.random() < dt * 60) g.fx.glow.spawn(this.pos.x, this.pos.y + 1, this.pos.z, rnd(-1, 1), rnd(2, 5), rnd(-1, 1), 0.4, 0.14, FIRE, 0, 1, { kind: P_EMBER, hdr: 2.8 });
        break;
      }
    }
    // charging-up glow of the blade for heavy winds-ups
    if ((mv.special === 'quake') && t < 0.3) g.fx.chargeIn(this.lm.bladeTip.getWorldPosition(_c), FIRE, 2, 2.2);
  }
  /** impact on landing: wave along the floor, crater, direct damage to anyone under the blade */
  private landImpact(R: number, dmg: number, label: string) {
    const g = this.g, at = this.groundPoint(this.pos.clone());
    audio.boom(); g.shake(0.9); g.post.shockAt(at.clone().setY(at.y + 0.6), 1.2, 1.6, 0.6); g.fx.ring(at, R * 1.4, FIRE, 0.5, 0.1); g.fx.ring(at, R * 0.8, GOLD, 0.4, 0.12);
    g.fx.crack(at, R * 0.9, FIRE); g.world.deform(at.x, at.z, R * 0.7, 0.45, 5, 'dent'); g.world.blast(at, R * 1.8, 14); g.fx.debris(at, 18, 0x5a4538);
    this.addWave(at, R * 1.8, 18, 0, 0, 0, FIRE);
    for (const e of this.foesNear(at, 2.5)) {
      if (!e.alive || Math.hypot(e.pos.x - at.x, e.pos.z - at.z) > R + e.radius) continue;
      this.strike(e, dmg, 7, 6, 'knock', this.dirTo(e).clone(), 'huge', 0.1, 0.5, true);
    }
    g.callout(label, 'Mặt đất vỡ vụn dưới chiến kích', 'skill', this === g.player ? 'p' : 'b');
  }
  private rideTick(mv: MoveDef, t: number, prevT: number, dt: number, o: Target | null) {
    const g = this.g, H = this.horse;
    const segs = mv.motion ?? [], gallop = segs.some(([a, b]) => t >= a && t < b), start = segs[0]?.[0] ?? 0.25;
    // rearing before each pass; the pass opens with a burst of hooves
    const passStart = segs.some(([a]) => t >= a && prevT < a);
    const turning = mv.id === 'lb_van' && ((t >= 0.8 && t < 1.04) || (t >= 1.58 && t < 1.86));
    H.rear = t < start - 0.02 || turning ? 1 : 0;
    if (passStart) {
      this.hitPass.clear(); audio.dash(); g.shake(0.3);
      g.fx.ring(this.pos, 3, FIRE, 0.3, 0.1); g.fx.dustPuff(this.pos, 10, 0x8a6a50, 1.6); g.fx.sparks(this.pos.clone().setY(this.pos.y + 0.2), 12, GOLD, 9, 0.08);
      if (mv.id === 'lb_xung') g.callout('XÍCH THỐ XUNG', 'Giẫm nát mọi thứ trên đường', 'skill', this === g.player ? 'p' : 'b');
      if (mv.id === 'lb_truy') g.callout('TRUY PHONG', 'Xích Thố khóa mục tiêu', 'skill', this === g.player ? 'p' : 'b');
      if (mv.id === 'lb_van' && prevT < 0.3) g.callout('VẠN QUÂN PHÁ TRẬN', 'Ba lượt xông xuyên đội hình', 'ult', this === g.player ? 'p' : 'b');
    }
    if (mv.id === 'lb_van' && ((t >= 0.8 && prevT < 0.8) || (t >= 1.58 && prevT < 1.58)) && o) {
      this.yaw = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z); g.fx.dustPuff(this.pos, 10, 0x8a6a50, 1.6); g.fx.ring(this.pos, 2.6, GOLD, 0.3, 0.1); audio.stomp();
    }
    if (gallop) {
      this.trample(mv.id === 'lb_van' ? 8 : 9, 5.5);
      this.stepT -= dt; if (this.stepT <= 0) { this.stepT = 0.1; for (const hv of H.m.hooves) { const p = hv.getWorldPosition(_c); if (Math.random() < 0.5) { g.fx.dustPuff(p, 1, 0x8a6a50, 0.5); g.fx.glow.spawn(p.x, p.y + 0.1, p.z, rnd(-1, 1), rnd(1, 3), rnd(-1, 1), 0.4, 0.09, Math.random() < 0.5 ? FIRE : GOLD, 4, 1, { kind: P_EMBER, hdr: 2.6 }); } } if (Math.random() < 0.3) g.world.deform(this.pos.x, this.pos.z, 1.4, 0.06, 2, 'dent'); }
      this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.05; g.fx.ghost(this.root, FIRE, 0.22, 0.4); if (++this.ghostN % 3 === 0) g.fx.ghost(H.m.group, EMB, 0.2, 0.3); }
      g.post.warpKey('lbride', this.center(new THREE.Vector3()), 1, 3.2, 0.5, 0.15);
    }
    if (mv.id === 'lb_truy' && gallop && o && o.alive) {
      // the chase: the horse steers hard toward the foe
      const want = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z);
      this.yaw += angDiff(this.yaw, want) * Math.min(1, 5.5 * dt);
      if (!this.fired.has('contact') && this.distTo(o) < 1.6) {
        this.fired.add('contact'); this.mt = Math.max(this.mt, 1.1);
        this.strike(o, 8, 6, 5, 'launch', this.dirTo(o).clone(), 'huge', 0.1, 0.6, true);
        g.fx.ring(this.pos, 3.6, GOLD, 0.35, 0.1); g.post.impactFrame(0.05, FIRE); H.rear = 1; this.gainCi(10);
      }
    }
    if (t >= mv.dur - 0.28 && H.on) H.dismiss(g, this.pos);
  }

  // ---------------------------------------------------------------- hits
  override doHit(h: HitDef) {
    if (this.god.on) h = { ...h, range: h.range * 1.22, dmg: Math.round(h.dmg * 1.2), kb: h.kb * 1.12 };
    super.doHit(h);
    if (this.god.on && h.dmg >= 10 && h.vfx !== 'roar' && h.vfx !== 'thrust') this.fireKiKhi(h.dmg >= 17);
  }
  protected override onHitVfx(h: HitDef) {
    const g = this.g, fw = this.facing(new THREE.Vector3()), o = this.hostile;
    const tip = this.lm.bladeTip.getWorldPosition(new THREE.Vector3());
    const foe = o && this.distTo(o) < 6.5 ? o : null, at = foe ? foe.center(new THREE.Vector3()) : tip.clone();
    switch (h.vfx) {
      case 'cleave': g.fx.sparks(at, 8, GOLD, 9, 0.07); break;
      case 'chop': g.fx.sparks(at, 10, GOLD, 10, 0.08); g.post.shockAt(at.clone(), 0.7, 1.2, 0.4); { const gp = this.groundPoint(this.pos.clone().addScaledVector(fw, 2.8)); g.fx.crack(gp, 1.6, FIRE); g.world.deform(gp.x, gp.z, 1.6, 0.14, 3, 'dent'); } break;
      case 'sweep': g.fx.ring(this.pos, 4.2, FIRE, 0.3, 0.9); g.fx.dustPuff(this.pos, 8, 0x8a7060, 1.6); g.fx.sparks(at, 10, GOLD, 10, 0.07); break;
      case 'lift': g.fx.pillar(this.pos.clone().addScaledVector(fw, 2.4).setY(this.floorAt()), FIRE, 0.45, 0.9, 8); g.fx.sparks(at, 14, GOLD, 11, 0.08); g.post.shockAt(at.clone(), 0.8, 1.3, 0.4); break;
      case 'thrust': g.fx.cvfx.machStrike(tip, fw, 1.3, FIRE, WH); g.fx.pressureLines(tip, fw, 8, FIRE, 1.6); g.post.shockAt(tip.clone(), 0.9, 1.4, 0.4); break;
      case 'roar': break;
      case 'quake': {
        const gp = this.groundPoint(this.pos.clone().addScaledVector(fw, 3.0));
        audio.boom(); g.fx.ring(gp, 6, FIRE, 0.5, 0.1); g.fx.ring(gp, 3.6, GOLD, 0.4, 0.12); g.fx.crack(gp, 3.6, FIRE); g.world.deform(gp.x, gp.z, 2.6, 0.4, 5, 'dent'); g.world.blast(gp, 8, 10); g.fx.debris(gp, 18, 0x5a4538);
        g.post.shockAt(gp.clone().setY(gp.y + 0.6), 1.2, 1.6, 0.6); this.addWave(gp, 9.5, 17, 7, 5, 3.5, FIRE);
        for (let i = 0; i < 6; i++) { const a = rnd(0, 6.283); g.fx.crack(gp.clone().add(_v.set(Math.cos(a) * 2.4, 0, Math.sin(a) * 2.4)), 2.2, FIRE); }
        break;
      }
    }
  }
  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, h?: HitDef) {
    const g = this.g, close = this.distTo(e) < 3.2;
    const risky = (this.move?.armor ? 1.35 : 1) * (close ? 1.4 : 1);
    this.gainCi(Math.min(9, 2 + d * 0.32) * risky); this.lastActT = g.time;
    if (d >= 13) { if (!this.authoredArtFinish(e)) g.fx.cvfx.exitBlowout(e.center(_c), dir, 0.9, FIRE); g.world.blast(e.pos, 8, 8); }
    void h;
  }
  override threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    for (const w of this.waves) { if (w.dmg <= 0) continue; const d = Math.hypot(px.x - w.c.x, px.z - w.c.z); if (d > w.r - 0.5 && d < w.r + 4) best = Math.min(best, Math.max(0.03, (d - w.r) / w.speed)); }
    if (this.state === 'attack' && this.move?.special === 'ride' && this.mt > (this.move.motion?.[0]?.[0] ?? 0.2) - 0.12) {
      const fw = this.facing(_v), rel = _v2.set(px.x - this.pos.x, 0, px.z - this.pos.z), al = rel.dot(fw);
      if (al > 0 && al < 14 && Math.hypot(rel.x - fw.x * al, rel.z - fw.z * al) < 2.2) best = Math.min(best, Math.max(0.03, al / 17));
    }
    return best;
  }

  // ---------------------------------------------------------------- per-frame
  protected override postUpdate(dt: number) {
    const g = this.g;
    if (!this.alive) { this.clearAll(); this.endGod(true); return; }
    this.updateWaves(dt); this.updateKiKhi(dt);
    // taking blows feeds Chiến Ý — he does not back down
    if (this.hp < this.lastHp - 0.5 && !this.god.on) this.gainCi((this.lastHp - this.hp) * 0.28 + 2);
    this.lastHp = this.hp;
    if (this.god.on) {
      this.god.t += dt; this.ci -= dt * 9;
      if (this.ci <= 0) this.endGod();
      this.ghostT -= dt; if (this.ghostT <= 0 && (this.state === 'attack' || this.runT > 0.4)) { this.ghostT = 0.06; g.fx.ghost(this.root, GOLD, 0.2, 0.35); }
      if (Math.random() < dt * 40) g.fx.glow.spawn(this.pos.x + rnd(-0.7, 0.7), this.pos.y + rnd(0, 2.8), this.pos.z + rnd(-0.7, 0.7), rnd(-1, 1), rnd(2, 5), rnd(-1, 1), 0.7, 0.09, Math.random() < 0.5 ? FIRE : GOLD, 0, 0.5, { kind: P_EMBER, hdr: 2.8 });
      g.fx.aura(this.pos, Math.random() < 0.5 ? FIRE : GOLD, 1, 2.6);
    } else if (g.time - this.lastActT > 6) this.ci = Math.max(0, this.ci - dt * 2.2);
    // horse: follows the rider, dismissed whenever the move that called it is over
    const riding = this.state === 'ult' || (this.state === 'attack' && !!this.move && (this.move.special === 'ride' || this.move.special === 'leap'));
    if (!riding && this.horse.on) this.horse.dismiss(g, this.pos);
    this.horse.update(dt, this.pos, this.yaw, Math.hypot(this.vel.x, this.vel.z), !this.grounded, g.time);
    // light & cloth
    const heat = this.god.on ? 3.2 : 1.0 + this.ci * 0.014;
    for (const m of this.lm.glowMats) m.emissiveIntensity = heat + Math.sin(g.time * 6) * 0.25;
    this.lm.eyeMat.emissiveIntensity = this.god.on ? 4.5 : 1.2 + this.ci * 0.02;
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.lm.cape.rotation.x = 0.06 + Math.min(1.0, sp * 0.075) + Math.sin(g.time * 2.2) * 0.04;
    this.lm.plumes.rotation.x = -0.1 - Math.min(0.9, sp * 0.07) + Math.sin(g.time * 3) * 0.06;
    this.lm.tassel.rotation.x = Math.min(1.2, sp * 0.08) + Math.sin(g.time * 5) * 0.12;
    this.moodDim = this.state === 'ult' ? 0.4 : 0; this.moodCol = FIRE; this.moodAmt = 0.5;
  }

  protected override hakiAuraBoost() { return this.god.on ? .70 : 0; }

  // ---------------------------------------------------------------- Ōgi
  override startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0); this.fired.clear();
    if (!g.tower && !g.allyActing) g.enemyFreeze = true;
    this.ultTargets = this.foesNear(this.pos, 3.5).filter((e) => holdable(e) && (g.duel || this.distTo(e) < 16)).sort((a, b) => this.distTo(a) - this.distTo(b)).slice(0, 5);
    for (const e of this.ultTargets) if (e.kind !== 'boss') this.ultHold.take(e);
    const main = this.ultTargets[0];
    if (main) { const d = this.dirTo(main); this.yaw = Math.atan2(d.x, d.z); this.ult.ctr.copy(main.pos); } else this.ult.ctr.copy(this.pos).addScaledVector(this.facing(_v), 7);
    this.ult.pass = -1; this.ult.last.copy(this.pos);
    g.callout(...ULTIMATES.chienthan, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Phương Thiên. Xích Thố. Phá Trận');
    g.cineShot('lb_ult', this);
    g.say2(this, 'Thiên hạ vô song — chỉ có một Lubo!');
    audio.gong(); audio.boom(); g.flash(0.45);
    this.horse.summon(g, this.pos, this.yaw); this.horse.rear = 1;
    g.fx.runeCircle(() => this.pos, 2.4, FIRE, 5); g.fx.pillar(this.pos.clone(), FIRE, 1.2, 1.4, 20);
    g.post.shockAt(this.center(_c).clone(), 1.0, 1.4, 0.7);
  }
  override updateUlt(dt: number): Pose {
    const g = this.g; this.ultT += dt; const t = this.ultT;
    const T1 = 1.4, T2 = 3.0, T3 = 3.95, T4 = 4.8, PN = 4, PL = (T2 - T1) / PN;
    const tg = this.ultTargets.filter((e) => e.alive), U = this.ult, ctr = U.ctr;
    let pose: Pose = merge(LB_REAR);
    this.moodDim = 0.4; this.moodCol = FIRE; this.moodAmt = 0.6;
    const hold = () => { for (const e of tg) { const y = this.ultHold.height(e); if (y == null) continue; const k = t < T1 ? 0.4 : t < T2 ? 1.6 + Math.sin(t * 9) * 0.1 : 2.4; e.pos.y += (y + k - e.pos.y) * Math.min(1, 6 * dt); e.grounded = false; } };
    if (t < T1) {
      // I — war cry. The earth splits under the horse; banners of fire climb out of the cracks.
      this.horse.rear = 1; pose = merge(LB_REAR);
      if (!this.fired.has('u0') && t > 0.25) { this.fired.add('u0'); g.slowmo(0.35, 0.6); g.post.impactFrame(0.06, FIRE); g.callout('VÔ SONG', 'Chiến Thần xuất trận', 'ult', this === g.player ? 'p' : 'b'); }
      if (Math.random() < dt * 24) { const a = rnd(0, 6.283), r = rnd(3, 8); g.fx.pillar(new THREE.Vector3(this.pos.x + Math.cos(a) * r, this.ultBaseY, this.pos.z + Math.sin(a) * r), Math.random() < 0.5 ? FIRE : GOLD, 0.6, 0.5, 10); }
      g.fx.aura(this.pos, FIRE, 3, 3); g.fx.chargeIn(this.pos, GOLD, 3, 4.5);
      if (Math.random() < dt * 8) g.fx.crack(this.groundPoint(this.pos.clone().add(_v.set(rnd(-4, 4), 0, rnd(-4, 4)))), 2.6, FIRE);
      g.shake(0.06 + t * 0.14);
      for (const e of tg) { const y = this.ultHold.height(e); if (y != null && !g.tower) { const d = _v.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z).normalize(), tx = this.pos.x + d.x * 5.5, tz = this.pos.z + d.z * 5.5; e.pos.x += (tx - e.pos.x) * Math.min(1, 4 * dt); e.pos.z += (tz - e.pos.z) * Math.min(1, 4 * dt); } }
      if (tg[0]) ctr.copy(tg[0].pos);
      hold();
    } else if (t < T2) {
      // II — four passes through the middle of the formation, each from a different angle; the foe hangs in the air
      const k = Math.min(PN - 1, Math.floor((t - T1) / PL)), u = ((t - T1) - k * PL) / PL;
      this.horse.rear = 0;
      if (U.pass !== k) {
        U.pass = k; this.hitPass.clear();
        const a = 0.5 + k * 1.75 + this.g.combatRange(-0.2, 0.2); _v.set(Math.cos(a), 0, Math.sin(a));
        U.A.copy(ctr).addScaledVector(_v, ULT_RIDE_RADIUS).setY(this.ultBaseY); U.B.copy(ctr).addScaledVector(_v, -ULT_RIDE_RADIUS).setY(this.ultBaseY);
        this.yaw = Math.atan2(U.B.x - U.A.x, U.B.z - U.A.z); g.cineShot(k % 2 ? 'lb_ult2' : 'lb_ult', this);
        audio.dash(); g.shake(0.3); g.fx.ring(U.A, 3, FIRE, 0.3, 0.1);
      }
      this.pos.lerpVectors(U.A, U.B, easeIO(u)); this.pos.y = this.ultBaseY; this.vel.set(0, 0, 0);
      pose = merge(LB_RIDE, { armR: [-1.45, 0.1, -0.2] }); this.ultIdx = k;
      if (!this.fired.has('p' + k) && u >= 0.5) {
        this.fired.add('p' + k);
        const fw = this.facing(new THREE.Vector3());
        for (const e of tg) {
          this.strike(e, g.duel ? 8 : e.kind === 'boss' ? 40 : 30, 1, 0, 'light', this.dirTo(e).clone(), 'huge', 0.02, 0.4, true);
          g.fx.cvfx.machStrike(e.center(_c), fw, 1.3, FIRE, WH); g.fx.slash(e.pos, Math.random() * 6, { roll: Math.random() * 3 - 1.5, a0: -140, a1: 130, r: 2.4, w: 1.6, col: k % 2 ? GOLD : FIRE }, 1.3, 1, { power: 0.9, theme: this.theme });
          g.fx.sparks(e.center(_c), 16, GOLD, 12, 0.08); g.post.shockAt(e.center(_c).clone(), 1.0, 1.5, 0.5);
        }
        audio.hit('huge'); audio.swing(1.6); g.fx.ring(this.pos, 5, FIRE, 0.4, 0.1); g.shake(0.5); g.post.impactFrame(0.05, GOLD);
      }
      this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.04; g.fx.ghost(this.root, FIRE, 0.25, 0.45); if (++this.ghostN % 3 === 0) g.fx.ghost(this.horse.m.group, EMB, 0.22, 0.35); }
      for (let i = 0; i < 3; i++) g.fx.glow.spawn(this.pos.x + rnd(-0.8, 0.8), this.pos.y + rnd(0.1, 2.2), this.pos.z + rnd(-0.8, 0.8), rnd(-2, 2), rnd(0, 3), rnd(-2, 2), 0.5, 0.1, i % 2 ? FIRE : GOLD, 0, 1, { kind: P_EMBER, hdr: 2.8 });
      g.fx.dustPuff(this.pos, 2, 0x8a6a50, 1.2); g.post.warpKey('lbult', this.center(new THREE.Vector3()), 1, 4, 0.6, 0.2);
      U.last.copy(this.pos); hold();
    } else if (t < T3) {
      // III — he leaps from the horse; the halberd gathers a crescent of fire the size of a house
      const u = (t - T2) / (T3 - T2);
      if (!this.fired.has('u2')) {
        this.fired.add('u2'); this.horse.dismiss(g, this.pos); g.cineShot('lb_ultEnd', this); audio.charge(); g.slowmo(0.28, 0.8);
        g.callout('THIÊN KÍCH PHÁ TRẬN', 'Một nhát chém bổ đôi chiến trường', 'ult', this === g.player ? 'p' : 'b');
        this.bigBlade = new THREE.Group(); const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(GOLD).multiplyScalar(2.6), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
        for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.6, m = new THREE.Mesh(bGeo, mat); m.scale.set(0.9, 0.12, 0.4 + (1 - Math.abs(i - 4) / 4) * 0.7); m.position.set(Math.sin(a) * 3.2, 0, Math.cos(a) * 1.2 - 1.2); m.rotation.y = a; this.bigBlade.add(m); }
        this.bigBlade.userData.mat = mat; this.bigBlade.userData.noGhost = true; g.scene.add(this.bigBlade);
      }
      const up = ctr.clone().setY(this.ultBaseY + 8.5);
      if (u < 0.6) { const kk = easeIO(u / 0.6); this.pos.lerpVectors(U.last, up, kk); pose = merge(LB_REAR, { armR: [-2.9, 0.2, -0.3], armL: [-2.9, -0.2, 0.3], thighL: L_AIR.thighL, kneeL: L_AIR.kneeL, thighR: L_AIR.thighR, kneeR: L_AIR.kneeR }); }
      else { this.pos.copy(up); pose = merge(LB_REAR, { armR: [-2.9, 0.2, -0.3], armL: [-2.9, -0.2, 0.3] }); }
      this.yaw = Math.atan2(ctr.x - this.pos.x, ctr.z - this.pos.z) || this.yaw;
      if (this.bigBlade) { const kk = Math.min(1, u / 0.7); this.bigBlade.position.copy(this.pos).setY(this.pos.y + 3.2); this.bigBlade.rotation.set(-0.3, this.yaw, 0); this.bigBlade.scale.setScalar(0.3 + kk * 1.3 + Math.sin(g.time * 20) * 0.04); g.fx.chargeIn(this.bigBlade.position, Math.random() < 0.5 ? FIRE : GOLD, 4, 4); }
      hold();
      if (u > 0.85) pose = merge(LB_REAR, { armR: [-2.9, 0.2, -0.3], armL: [-2.9, -0.2, 0.3] });
    } else if (t < T4) {
      // IV — the slam
      if (!this.fired.has('u3')) {
        this.fired.add('u3');
        if (!g.allyActing) g.enemyFreeze = false; this.ultHold.clear();
        if (this.bigBlade) { g.scene.remove(this.bigBlade); (this.bigBlade.userData.mat as THREE.Material).dispose(); this.bigBlade = null; }
        this.pos.set(ctr.x, this.ultBaseY, ctr.z); this.vel.set(0, 0, 0);
        const at = this.groundPoint(ctr.clone()), fw = this.facing(new THREE.Vector3());
        audio.boom(); audio.thunder(); audio.gong(); g.flash(1); g.shake(1.7); g.slowmo(0.15, 1.2); g.post.impactFrame(0.13, GOLD); g.post.punch(1.4, 1.2, at.clone().setY(at.y + 1), g.camera);
        for (const R of [14, 9, 5]) g.fx.ring(at, R, R > 9 ? FIRE : R > 5 ? GOLD : WH, 0.8, 0.1);
        g.fx.pillar(at.clone(), FIRE, 1.4, 3.2, 28); g.fx.pillar(at.clone(), GOLD, 1.1, 1.4, 26); g.fx.pillar(at.clone(), WH, 0.8, 0.6, 24);
        for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283, p = at.clone().add(_v.set(Math.cos(a) * 3, 0, Math.sin(a) * 3)); g.fx.crack(p, 6, FIRE); g.world.deform(p.x, p.z, 3.2, 0.55, 6, 'dent'); }
        g.world.blast(at, 20, 16); g.fx.blast(at, 20, 16); g.fx.debris(at, 40, 0x5a4538);
        this.addWave(at, 16, 24, 0, 0, 0, FIRE); this.addWave(at, 12, 15, 0, 0, 0, GOLD);
        for (let k = 0; k < 50; k++) { const a = rnd(0, 6.283), sp = rnd(6, 18); g.fx.glow.spawn(at.x, at.y + 1, at.z, Math.cos(a) * sp, rnd(4, 14), Math.sin(a) * sp, rnd(0.6, 1.3), rnd(0.1, 0.22), k % 3 ? FIRE : GOLD, 9, 0.4, { kind: P_EMBER, hdr: 3 }); }
        for (const e of tg) {
          g.fx.impact(e.center(_c), this.dirTo(e), 1.4, this.theme);
          for (let k = 0; k < 3; k++) g.fx.slash(e.pos, Math.random() * 6, { roll: Math.PI / 2 + k * 0.3, a0: 140, a1: -60, r: 2 + k * 0.4, w: 1.8, col: k ? GOLD : FIRE }, 1, 1, { power: 1.0, theme: this.theme });
          this.strike(e, g.duel ? 46 : e.kind === 'boss' ? 240 : 110, 9, 12, 'launch', this.dirTo(e).clone().add(fw).normalize(), 'huge', 0.02, 0.3, true);
        }
        this.ci = 100; this.startGod();
      }
      pose = merge(LB_REAR, LBST[3], { armR: [-0.5, 0.3, -0.4], elbowR: [-0.3, 0, 0], handR: [1.45, 0, 0], armL: [-0.7, -0.4, 0.3] });
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear(); this.ultHold.clear(); this.ultTargets = []; this.moodDim = 0;
      this.horse.dismiss(g, this.pos);
    }
    void LB_CHARGE;
    return pose;
  }
}
