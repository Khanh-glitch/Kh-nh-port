import * as THREE from 'three';
import { ULTIMATES } from './ultimateNames';
import { Player, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildQuanVu, type QuanVuModel } from './quanvuModel';
import { GST, GY_CHAINS, GY_HUD_SKILLS, GY_CHARGE, GY_DODGE_BACK, GY_DODGE_FWD, quanvuLocomotion } from './quanvuMoves';
import type { HitDef, MoveDef } from './moves';
import { P_EMBER, rnd } from './fx';
import { DragonSet, paths } from './vfx/dragonFx';
import { risingDragon } from './quanVuUltimate';
import { CinematicHold } from './fighterUtil';
import { merge, torso } from './poses';
import type { Pose } from './rig';
import { characterAudio } from './audio';
const audio = characterAudio('quanvu');

const JADE = 0x39ffb8, WHITE = 0xe6fff4, GOLD = 0xffe08a, DEEP = 0x0fb27a;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _T = new THREE.Vector3(), _S = new THREE.Vector3(), _E = new THREE.Vector3(), _Tc = new THREE.Vector3(), _sd = new THREE.Vector3(), _pl = new THREE.Vector3();
const _cd = new THREE.Vector3(), _w = new THREE.Vector3(), _ax = new THREE.Vector3(), _g = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion();
const DOWN = new THREE.Vector3(0, -1, 0);
const L_HORSE_ULT: Pose = { thighL: [-0.5, 0, 0.55], kneeL: [0.95, 0, 0], footL: [-0.45, 0, -0.55], thighR: [-0.5, 0, -0.55], kneeR: [0.95, 0, 0], footR: [-0.45, 0, 0.55], P: [0, -0.3, 0] };
const L_TUCK_ULT: Pose = { thighL: [-1.3, 0, 0.2], kneeL: [1.9, 0, 0], footL: [-0.4, 0, 0], thighR: [-0.6, 0, -0.2], kneeR: [1.7, 0, 0], footR: [-0.5, 0, 0], P: [0, 0.05, 0] };
const A_ULT_HIGH: Pose = { armR: [-2.7, 0.15, -0.3], elbowR: [-0.45, 0, 0], handR: [1.3, 0, 0], armL: [-2.5, -0.2, 0.3], elbowL: [-0.5, 0, 0] };
const A_ULT_DOWN: Pose = { armR: [-0.4, 0.2, -0.3], elbowR: [-0.3, 0, 0], handR: [1.4, 0, 0], armL: [-0.5, -0.2, 0.3], elbowL: [-0.4, 0, 0] };

interface Qi { d: ReturnType<DragonSet['spawn']>; dir: THREE.Vector3; speed: number; dmg: number; hit: Set<Target>; r: number; kb: number; up: number; low: boolean; label: string }
const COST: Record<string, number> = { gy_vanthe: 35 };

/**
 * Quan Vũ — Võ Thánh. Close-range sovereign: slow, readable, devastating.
 *  Uy Thế builds from *precise* work — blade-tip spacing, unbroken tempo, trading blows head-on, perfect parries. At 100 it ignites Thanh Long Thức:
 *  a guardian dragon coils the body, strikes are faster and longer, and every cut throws đao khí. All dragon VFX are driven by the real blade tip.
 */
export class QuanVu extends Player {
  qm: QuanVuModel;
  dragons: DragonSet;
  uy = 25;
  form = { on: false, t: 0, life: 13 };
  private qi: Qi[] = [];
  private tipW = new THREE.Vector3(); private tipPrev = new THREE.Vector3(); private tipVel = new THREE.Vector3(); private tipInit = false;
  private glowMats: THREE.MeshToonMaterial[] = []; private bladeMats: THREE.MeshToonMaterial[] = [];
  private ikW = 0; private tempo = 0; private lastHitT = -9; private guardian: ReturnType<DragonSet['spawn']> | null = null;
  private ultHold = new CinematicHold(); private ultOpp: Target | null = null; private ultDragon: ReturnType<DragonSet['spawn']> | null = null;
  readonly ultimateLiftFrom = new THREE.Vector3(); // draw-only offset across the step to the launch mark
  private riseP = new THREE.Vector3(); private riseAt = -1;
  readonly zones: { pos: THREE.Vector3; r: number; t: number; life: number }[] = [];

  constructor(g: Game) {
    super(g);
    this.qm = this.m as QuanVuModel;
    this.char = 'quanvu';
    this.maxHp = 290; this.hp = 290;
    this.walkSpeed = 6.0; this.runSpeed = 8.8;
    this.radius = 0.62; this.height = 2.2;
    this.auraCols = [0x12c98a, 0xffe08a];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'gy_nhatdao', skl: 'gy_vanthe' };
    this.chargeTimes = { atk: 0.7, skl: 0.75 };
    this.hudSkills = GY_HUD_SKILLS;
    this.hurtDur = 0.34;
    this.introQuote = 'Quan Vân Trường tại đây. Kẻ nào dám tiến thêm một bước?';
    this.winQuotes = ['Thanh Long Đao chưa từng chém kẻ vô danh.', 'Nghĩa nặng như núi — đao nặng như núi.', 'Bại không đáng hổ thẹn. Chỉ kẻ bỏ chạy mới đáng.'];
    this.dragons = new DragonSet(g.fx);
    this.root.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.MeshToonMaterial | undefined;
      if (!mat || !mat.isMeshToonMaterial) return;
      if (mat.userData.qv === 'glow' && !this.glowMats.includes(mat)) this.glowMats.push(mat);
      if (mat.userData.qv === 'blade' && !this.bladeMats.includes(mat)) this.bladeMats.push(mat);
    });
  }

  protected build(): HeroModel { return buildQuanVu(); }
  protected trailColors(): number[] { return [JADE, WHITE]; }
  protected trailInk() { return true; }
  stance(s: number): Pose { return GST[s] ?? GST[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return merge(quanvuLocomotion(phase, speed01), { head: [-0.07, 0, 0] }); }
  protected chargePose(): Pose { return GY_CHARGE; }
  protected dodgePose(back: boolean, _k: number): Pose { return back ? GY_DODGE_BACK : GY_DODGE_FWD; }
  protected onDodgeStart() { this.g.fx.dustPuff(this.pos, 6, 0x8a9a8e, 1); this.g.fx.ring(this.pos, 1.5, JADE, 0.25, 0.08); }
  protected onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.045; this.g.fx.ghost(this.root, DEEP, 0.22, 0.35); } }
  override updateSpirit() { /* no spirit blade */ }
  override setVisible(v: boolean) { this.root.visible = v; this.m.spirit.visible = false; if (!v) this.clearFx(); }
  /** the dao never leaves the hand; style 0 is simply the calm, planted guard */
  override applyStyle(s: number, force = false) {
    if (s === this.style && !force) return;
    const prev = this.style; this.style = s;
    const sw = this.m.swords[0], grip = this.m.rig.gripR;
    if (sw.group.parent !== grip) { grip.add(sw.group); sw.group.position.set(0, 0, 0); sw.group.rotation.set(0, 0, 0); }
    if (!force && prev === 0 && s > 0) audio.draw();
  }
  protected override updateTrails(act: boolean) {
    const sw = this.m.swords[0];
    const b = sw.base.getWorldPosition(_a), tp = sw.tip.getWorldPosition(_b), mid = _c.copy(b).lerp(tp, 0.55);
    const on = act && this.style >= 1;
    this.trails[0]?.push(b, tp, on);
    this.trails[1]?.push(mid, _d.copy(tp).addScaledVector(_d.copy(tp).sub(b).normalize(), 0.5), on && (this.form.on || this.move?.finisher === true));
  }

  // ------------------------------------------------------------ Uy Thế / Thanh Long Thức
  override get resource(): Resource {
    return { v: this.form.on ? 100 * (1 - this.form.t / this.form.life) : this.uy, max: 100, label: this.form.on ? 'THANH LONG THỨC' : this.uy >= 60 ? 'UY THẾ · ÁP CHẾ' : 'UY THẾ', color: this.form.on ? '#7dffd0' : '#2dffb0', hot: this.form.on || this.uy >= 60 };
  }
  override get statusText(): string | null {
    if (this.form.on) return `Thanh Long Thức ${Math.ceil(this.form.life - this.form.t)}s · ra đòn nhanh +22% · tầm đao +28% · mỗi nhát phóng đao khí`;
    if (this.uy >= 60) return 'Uy Thế cao: nhát nặng có giáp, sắp thức tỉnh Thanh Long';
    return null;
  }
  get ultimateDragonHead() { return this.ultDragon?.alive ? this.ultDragon.head : undefined; }

  override get duelAttachments() {
    const m = this.qm;
    return { posed: [m.swords[0].group, m.beard, m.cape, m.sash, m.tassel, m.ties] };
  }
  protected override moveSpeedMult(): number { return this.form.on ? 1.22 : this.uy >= 60 ? 1.06 : 1; }
  gainUy(a: number) {
    if (this.form.on || this.state === 'ult') return;
    this.uy = Math.min(100, this.uy + a);
    if (this.uy >= 100) this.enterForm();
  }
  private enterForm() {
    const g = this.g;
    this.form.on = true; this.form.t = 0; this.uy = 100;
    g.callout('THANH LONG THỨC', 'Long ảnh nhập thể — đao nhanh hơn, dài hơn, khí tràn theo từng nhát', 'skill', this === g.player ? 'p' : 'b');
    audio.gong(); audio.charge(); g.flash(0.5); g.shake(0.5); g.post.impactFrame(0.06, JADE);
    g.fx.ring(this.pos, 7, JADE, 0.7); g.fx.ring(this.pos, 4, WHITE, 0.5); g.fx.pillar(this.pos.clone(), JADE, 0.9, 1.4, 12);
    g.fx.runeCircle(() => this.pos, 1.2, JADE, 3.2);
    g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.8, 1.2, 0.6);
    this.spawnGuardian();
  }
  private spawnGuardian() {
    if (this.guardian?.alive) return;
    this.guardian = this.dragons.spawn({ life: this.form.life, n: 26, scale: 0.62, col: JADE, fn: paths.orbit(() => this.pos, 1.55, 3.4, 0, 0.7) });
  }
  private endForm() {
    this.form.on = false; this.uy = 30;
    this.guardian?.kill(); this.guardian = null;
    this.g.fx.ring(this.pos, 4, JADE, 0.5);
  }
  private clearFx() {
    this.dragons.clear(); this.qi.length = 0; this.guardian = null; this.ultDragon = null; this.zones.length = 0; this.riseAt = -1;
  }
  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.clearFx(); this.ultHold.clear(); this.ultOpp = null; this.ultTargets = [];
    this.uy = 25; this.form.on = false; this.form.t = 0; this.tempo = 0; this.ikW = 0; this.tipInit = false;
    this.moodDim = 0;
  }

  // ------------------------------------------------------------ hit hooks: precise work earns Uy Thế
  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, h?: HitDef) {
    const g = this.g; void dir; void h;
    if (this.state === 'ult') return;
    const dist = this.distTo(e);
    let gain = 2.5;
    const sweet = dist > 2.2 && dist < 4.8 && !!this.move && !this.move.special?.startsWith('qvl');
    if (sweet && this.move && this.move.hits) { gain += 3.5; if (Math.random() < 0.35) g.damageNumber(e.pos.clone().setY(e.pos.y + 2.5), 0, 'info', 'CHUẨN ĐAO'); }
    if (e instanceof Player && e.state === 'attack') { gain += 6; g.damageNumber(e.pos.clone().setY(e.pos.y + 2.8), 0, 'info', 'ĐỐI ĐẦU'); }
    if (g.time - this.lastHitT < 1.0) { this.tempo = Math.min(5, this.tempo + 1); gain += this.tempo * 0.6; } else this.tempo = 0;
    this.lastHitT = g.time;
    if (this.move?.finisher) gain += 3;
    this.gainUy(gain + d * 0.04);
    if (this.form.on) this.fireQi({ dmg: 4, speed: 22, life: 0.5, scale: 0.42, n: 14, amp: 0.4, low: false, kb: 1, up: 0, label: '' });
  }
  override doHit(h: HitDef) {
    if (this.form.on) h = { ...h, range: h.range * 1.28, dmg: Math.round(h.dmg * 1.12) };
    super.doHit(h);
  }
  protected override hitFx(h: HitDef) {
    super.hitFx(h);
    const g = this.g;
    if (h.dmg >= 14) { g.fx.pressureLines(this.pos.clone().setY(this.pos.y + 1.2), this.facing(), 8, JADE, 1.4); }
  }

  // ------------------------------------------------------------ defence: Phản Đao Thức
  protected override tryCustomDefense(_dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    if (this.state === 'attack' && this.move?.special === 'gyparry' && this.mt >= 0.03 && this.mt <= 0.44 && !this.fired.has('par')) {
      this.fired.add('par');
      audio.clang(); audio.perfect(); g.hitstop(0.12); g.shake(0.55); g.flash(0.3); g.slowmo(0.3, 0.4);
      const c = this.center(_c).clone().addScaledVector(this.facing(_d), 1.4); c.y += 0.3;
      g.fx.clash(c, this.theme, attacker instanceof Player ? attacker.theme : this.theme);
      g.fx.ring(this.pos, 5, JADE, 0.4, 0.1); g.fx.sparks(c, 20, WHITE, 12, 0.07);
      this.dragons.spawn({ life: 0.9, n: 18, scale: 0.6, col: JADE, fn: paths.helix(this.pos, 1.8, 3.2, 1.2, 0.7, rnd(0, 6)) });
      g.callout('PHẢN ĐAO!', fromProj ? 'Đao khí dội ngược' : 'Chuẩn xác — uy thế tăng, phản kích mở ra', 'perfect', this === g.player ? 'p' : 'b');
      if (attacker instanceof Player && !fromProj) attacker.recoil(dir.clone().negate().setY(0).normalize(), 0.55, 6);
      this.gainUy(22); this.invulnT = 0.45; this.counterT = 1.8;
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ selection
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = GY_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'gy_phankich'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'gy_ap';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'gy_phan';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = GY_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'gy_ha';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'gy_sao';
    else { const r = this.intent(); id = r === 'fwd' ? 'gy_xuyen' : r === 'back' ? 'gy_tran' : 'gy_long'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['gy_long', 'gy_xuyen', 'gy_tran', 'gy_sao'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  override startMove(id: string) {
    const cost = this.form.on ? 0 : COST[id] ?? 0, g = this.g;
    if (cost > 0 && this.uy < cost) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', `CẦN ${cost} UY THẾ`); return; }
    if (cost > 0) this.uy -= cost;
    super.startMove(id);
  }

  // ------------------------------------------------------------ move logic
  protected override moveStarted(mv: MoveDef) {
    const g = this.g;
    if (mv.special === 'qvquake' || mv.special === 'qvhuge' || mv.special === 'qvrise') { audio.charge(); g.fx.chargeIn(this.pos, JADE, 5, 3.2); }
    if (mv.special === 'qvwhirl' || mv.special === 'qvspin') audio.wind(1.0);
    if (mv.special === 'qvlunge') audio.wind(0.8);
    this.riseAt = -1;
  }
  /** dragon whose head rides the real blade tip, then coasts on the tip's last velocity */
  private tipDragon(dur: number, scale = 0.55, n = 18) {
    if (this.dragons.count >= 5) return;
    const last = new THREE.Vector3(), vel = new THREE.Vector3();
    this.dragons.spawn({ life: dur + 0.4, n, scale, col: this.form.on ? 0x7dffd0 : JADE, fn: (t, out) => {
      if (t < dur) { out.copy(this.tipW); last.copy(out); vel.copy(this.tipVel); } else out.copy(last).addScaledVector(vel, (t - dur) * 0.5);
    } });
  }
  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, o = this.hostile, fw = this.facing(new THREE.Vector3());
    if (mv.arcs) mv.arcs.forEach((a, i) => {
      if (t >= a.t0 - 0.03 && !this.fired.has('dr' + i)) {
        this.fired.add('dr' + i);
        const heavy = (mv.hits?.[mv.hits.length - 1]?.dmg ?? 0) >= 11 || !!mv.finisher || !!mv.skill;
        if (heavy || this.form.on) this.tipDragon(a.t1 - a.t0 + 0.12, heavy ? 0.62 : 0.5, heavy ? 22 : 16);
      }
    });
    const first = mv.hits?.[0]?.t ?? 0.3;
    switch (mv.special) {
      case 'qvspin': case 'qvwhirl': {
        const dur = mv.special === 'qvwhirl' ? 0.95 : 0.55;
        if (t >= 0.05 && !this.fired.has('sp')) {
          this.fired.add('sp');
          const k = mv.special === 'qvwhirl' ? 3 : 2;
          for (let i = 0; i < k; i++) {
            const ph = (i / k) * Math.PI * 2, ang = (mv.special === 'qvwhirl' ? -14 : -11);
            this.dragons.spawn({ life: dur + 0.2, n: 20, scale: 0.6, col: i % 2 ? 0xbfffe6 : JADE, fn: paths.orbit(() => this.pos, 3.0 + i * 0.35, ang, ph, 1.0 + i * 0.25) });
          }
          if (mv.special === 'qvwhirl') g.fx.tornado(() => this.pos, 0.95);
        }
        if (mv.special === 'qvwhirl' && t > 0.15 && t < 0.95) {
          for (const e of this.foes) {
            if (!e.alive || e.kind === 'boss' || e.state === 'ult') continue;
            const rel = _a.set(this.pos.x - e.pos.x, 0, this.pos.z - e.pos.z), d = rel.length();
            if (d < 8 && d > 1.8) { rel.normalize(); e.pos.addScaledVector(rel, dt * 6.5); e.pos.addScaledVector(_b.set(-rel.z, 0, rel.x), dt * 3); }
          }
          g.shake(0.05);
        }
        break;
      }
      case 'qvthrust': {
        if (t >= first && prevT < first) {
          const tip = this.m.swords[0].tip.getWorldPosition(new THREE.Vector3());
          this.dragons.spawn({ life: 0.42, n: 18, scale: 0.6, col: JADE, fn: paths.swim(tip, fw, 26, 0.18, 9) });
          g.post.shockAt(tip, 0.5, 1.2, 0.35);
        }
        break;
      }
      case 'qvlunge': {
        const d0 = mv.dash?.[0]?.t0 ?? 0.24;
        if (t >= d0 && !this.fired.has('lg')) {
          this.fired.add('lg'); audio.dash();
          const from = this.pos.clone().setY(this.pos.y + 1.1);
          this.dragons.spawn({ life: 0.5, n: 24, scale: 0.78, col: JADE, fn: paths.swim(from, fw, 34, 0.35, 8) });
          g.fx.dashLine(this.pos.clone(), this.pos.clone().addScaledVector(fw, 8), this.theme, 1.1);
          g.speedLines(0.4);
        }
        if (this.dashes.some((r) => r.started && !r.done) && Math.random() < dt * 40) g.fx.dust.spawn(this.pos.x, this.pos.y + 0.1, this.pos.z, rnd(-1, 1), rnd(0.5, 1.5), rnd(-1, 1), 0.5, 0.2, 0x7a8a7e, 0, 2);
        break;
      }
      case 'qvquake': {
        if (t >= first && !this.fired.has('qk')) {
          this.fired.add('qk');
          const at = this.groundPoint(this.pos.clone().addScaledVector(fw, 2.3));
          g.fx.ring(at, 7, JADE, 0.6, 0.1); g.fx.ring(at, 4.2, WHITE, 0.45, 0.1); g.fx.crack(at, 3.4, JADE); g.fx.debris(at, 22, 0x4a5a4e); g.fx.dustPuff(at, 12, 0x8a9a8e, 2);
          g.world.deform(at.x, at.z, 3.4, 0.6, 5, 'dent'); g.world.blast(at, 10, 12); g.world.tint(at.x, at.z, 3.5, DEEP, 0.7, 0.04);
          g.post.shockAt(at.clone().setY(at.y + 0.5), 1.1, 1.4, 0.6); audio.boom(); g.shake(mv.id === 'gy_tran' ? 0.9 : 0.8);
          this.fireQi({ dmg: mv.id === 'gy_tran' ? 7 : 9, speed: 18, life: 0.55, scale: 0.9, n: 22, amp: 0.25, low: true, kb: 5, up: 4, label: 'ĐAO KHÍ ĐỘNG ĐẤT' }, fw);
          if (mv.id === 'gy_tran') {
            this.zones.push({ pos: at.clone(), r: 6, t: 0, life: 2.6 });
            for (const e of this.foesNear(at, 3)) if (e instanceof Player && e.alive && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < 6.8 && e.state !== 'ult') { e.slowT = Math.max(e.slowT, 2.4); e.slowAmt = 0.6; g.damageNumber(e.pos.clone().setY(e.pos.y + 2.5), 0, 'info', 'TRẤN HỒN'); }
            g.fx.runeCircle(() => at, 2.4, JADE, 5.5);
          }
        }
        break;
      }
      case 'qvhuge': {
        if (t >= first && !this.fired.has('qh')) {
          this.fired.add('qh');
          const at = this.groundPoint(this.pos.clone().addScaledVector(fw, 2.6));
          g.fx.ring(at, 8, JADE, 0.7, 0.1); g.fx.crack(at, 4, JADE); g.fx.debris(at, 28, 0x4a5a4e); g.world.deform(at.x, at.z, 4, 0.8, 5, 'dent'); g.world.blast(at, 12, 16);
          g.post.shockAt(at.clone().setY(at.y + 0.5), 1.4, 1.5, 0.7); audio.boom(); audio.thunder(); g.shake(1.1);
          this.fireQi({ dmg: 15, speed: 22, life: 0.75, scale: 1.25, n: 30, amp: 0.2, low: true, kb: 9, up: 5, label: 'NHẤT ĐAO ĐOẠN THỦY' }, fw);
          g.fx.worldCut(at.clone(), this.yaw, 26, JADE);
        }
        break;
      }
      case 'qvqi': {
        if (t >= first && !this.fired.has('qq')) {
          this.fired.add('qq');
          const tip = this.m.swords[0].tip.getWorldPosition(new THREE.Vector3());
          // The launch point is offset from the body by the real blade swing. Aim from it.
          const dir = o && this.distTo(o) < 20 ? o.pos.clone().sub(tip).setY(0) : fw;
          this.fireQi({ dmg: 15, speed: 17, life: 1.2, scale: 1.0, n: 28, amp: 0.85, low: false, kb: 5, up: 3, label: 'LONG NGÂM' }, dir.lengthSq() > 1e-6 ? dir : fw, tip);
          g.post.shockAt(tip, 0.7, 1.3, 0.4); audio.thunder(); g.shake(0.35);
        }
        break;
      }
      case 'qvrise': {
        if (t >= 0.28 && this.riseAt < 0) {
          const tgt = o && this.distTo(o) < 14 ? o : null;
          this.riseP.copy(tgt ? tgt.pos.clone().addScaledVector(tgt.vel, 0.35) : this.pos.clone().addScaledVector(fw, 6));
          this.groundPoint(this.riseP); this.riseAt = g.time;
          g.fx.ring(this.riseP, 7, 0xffe08a, 0.45, 0.08); g.fx.runeCircle(() => this.riseP, 0.55, JADE, 3.4); audio.charge();
          g.damageNumber(this.riseP.clone().setY(this.riseP.y + 1.2), 0, 'info', 'LONG THĂNG!');
        }
        if (this.riseAt >= 0 && t < 0.72 && Math.random() < dt * 45) { const a = rnd(0, 6.28), r = rnd(0, 3.2); g.fx.glow.spawn(this.riseP.x + Math.cos(a) * r, this.riseP.y + 0.1, this.riseP.z + Math.sin(a) * r, 0, rnd(2, 5), 0, 0.5, 0.07, JADE, 0, 1, { kind: P_EMBER, hdr: 2.4 }); }
        if (t >= 0.72 && !this.fired.has('rs')) {
          this.fired.add('rs');
          const P = this.riseP.clone();
          for (let i = 0; i < 2; i++) this.dragons.spawn({ life: 1.5, n: 34, scale: 1.7, col: i ? WHITE : JADE, fn: paths.helix(P, 3.0, 12, 1.6, 1.1, i * Math.PI) });
          g.fx.ring(P, 7, JADE, 0.7, 0.1); g.fx.pillar(P.clone(), JADE, 0.9, 2.4, 16); g.fx.crack(P, 4, JADE); g.fx.debris(P, 24, 0x4a5a4e);
          g.world.deform(P.x, P.z, 3.6, 0.7, 5, 'dent'); g.world.blast(P, 11, 14); g.post.shockAt(P.clone().setY(P.y + 1), 1.4, 1.5, 0.7);
          g.shake(1.0); g.flash(0.5); audio.boom(); audio.thunder();
          for (const e of this.foesNear(P, 3)) {
            if (!e.alive || e.state === 'ult') continue;
            if (Math.hypot(e.pos.x - P.x, e.pos.z - P.z) > 3.6 + e.radius) continue;
            if (e instanceof Player && e.state === 'dodge' && e.st < 0.26) continue;
            this.strike(e, 24, 3, 13, 'launch', this.dirTo(e).clone(), 'huge', 0.14, 0.8, true);
            g.fx.lightning(e.pos.clone(), 12, JADE);
          }
        }
        break;
      }
    }
    // dive landing in the air chain / Thanh Long Hạ Thế
    if (mv.special === 'dive' && this.fired.has('land') && !this.fired.has('gyland')) {
      this.fired.add('gyland');
      const P = this.groundPoint(this.pos.clone());
      g.fx.crack(P, 3.4, JADE); g.fx.ring(P, 6, JADE, 0.5, 0.1); g.world.deform(P.x, P.z, 3, 0.6, 5, 'dent');
      if (mv.id === 'gy_ha') {
        this.dragons.spawn({ life: 0.9, n: 30, scale: 1.2, col: JADE, fn: paths.dive(P, 8, 0.4, rnd(0, 6)) });
        g.fx.pillar(P.clone(), JADE, 0.7, 1.6, 12); g.post.shockAt(P.clone().setY(P.y + 0.6), 1.1, 1.4, 0.6);
        g.callout('THANH LONG HẠ THẾ', 'Rồng xanh giáng xuống cùng nhát đao', 'skill', this === g.player ? 'p' : 'b');
      }
    }
    // ambient: ember and scale dust along the haft in the Thanh Long stance
    if (this.form.on && Math.random() < dt * 30) { const p = this.m.swords[0].tip.getWorldPosition(_a); g.fx.glow.spawn(p.x, p.y, p.z, rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1), 0.4, 0.06, JADE, -0.5, 1, { kind: P_EMBER, hdr: 2.4 }); }
  }

  // ------------------------------------------------------------ đao khí (dragon projectiles)
  private fireQi(o: { dmg: number; speed: number; life: number; scale: number; n: number; amp: number; low: boolean; kb: number; up: number; label: string }, dir?: THREE.Vector3, from?: THREE.Vector3) {
    const dd = (dir ? dir.clone() : this.facing(new THREE.Vector3())).setY(0).normalize();
    const start = from ? from.clone() : this.pos.clone().addScaledVector(dd, 1.4).setY(this.pos.y + (o.low ? 0.5 : 1.3));
    if (o.low) start.y = this.pos.y + 0.55;
    const d = this.dragons.spawn({ life: o.life + 0.25, n: o.n, scale: o.scale, col: JADE, fn: paths.swim(start, dd, o.speed, o.amp, 7) });
    this.qi.push({ d, dir: dd, speed: o.speed, dmg: o.dmg, hit: new Set(), r: 0.9 + o.scale * 0.8, kb: o.kb, up: o.up, low: o.low, label: o.label });
    audio.swing(1.4);
    this.g.fx.ring(start, 2.4, JADE, 0.25, 0, true);
  }
  private updateQi(dt: number) {
    const g = this.g;
    for (let i = this.qi.length - 1; i >= 0; i--) {
      const q = this.qi[i];
      const p = q.d.head;
      if (!q.d.alive || q.d.age * q.speed > 26) { this.qi.splice(i, 1); continue; }
      if (!g.tower && Math.hypot(p.x, p.z) > g.world.limit + 2) { q.d.kill(); this.qi.splice(i, 1); continue; }
      for (const e of this.foes) {
        if (!e.alive || q.hit.has(e) || e.state === 'ult') continue;
        const dx = e.pos.x - p.x, dz = e.pos.z - p.z;
        if (Math.hypot(dx, dz) > e.radius + q.r) continue;
        if (q.low ? p.y > e.pos.y + 1.2 : Math.abs(p.y - (e.pos.y + 1)) > 2.0) continue;
        q.hit.add(e);
        const ok = this.strike(e, q.dmg, q.kb, q.up, q.up > 3 ? 'knock' : 'heavy', _a.copy(q.dir), q.dmg >= 12 ? 'huge' : 'heavy', 0.06, 0.4, true);
        if (ok) {
          g.fx.star(e.center(_b), JADE, 2.6, 0.12, 6); g.fx.sparks(e.center(_b), 14, WHITE, 11, 0.07); g.fx.ring(e.pos, 2.8, JADE, 0.3, 0.1);
          g.post.shockAt(e.center(_c).clone(), 0.6, 1.3, 0.4);
          if (q.label) g.damageNumber(e.pos.clone().setY(e.pos.y + 2.6), 0, 'info', q.label);
        }
      }
      if (q.d.age < 0.4 || Math.random() < dt * 12) g.fx.light(p, JADE, 8, 0.1, 6);
    }
  }
  /** AI / perfect-dodge read incoming đao khí */
  override threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    for (const q of this.qi) {
      if (!q.d.alive) continue;
      const rx = px.x - q.d.head.x, rz = px.z - q.d.head.z, along = rx * q.dir.x + rz * q.dir.z;
      if (along < 0 || along > q.speed * 1.2) continue;
      if (Math.abs(rx * q.dir.z - rz * q.dir.x) < q.r + 0.6) best = Math.min(best, along / q.speed);
    }
    return best;
  }

  // ------------------------------------------------------------ Ōgi: Thanh Long Giáng Thế
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear(); this.applyStyle(1);
    this.ultimateLiftFrom.set(0, 0, 0);
    const o = this.cinematicTarget();
    this.ultOpp = o;
    if (o && o.state !== 'ult') this.ultHold.take(o);
    if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); }
    g.callout(...ULTIMATES.quanvu, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Thanh Long Giáng Thế');
    g.cineShot('gy_ult', this);
    g.say2(this, 'Năm ải ta đã qua. Ngươi chỉ là ải thứ sáu.');
    audio.gong(); g.flash(0.5);
    g.fx.runeCircle(() => this.pos, 1.7, JADE, 4.4);
    g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.9, 1.5, 0.7);
    for (let i = 0; i < 3; i++) this.dragons.spawn({ life: 1.7, n: 28, scale: 0.8, col: i === 1 ? WHITE : JADE, fn: paths.helix(this.pos, 2.4, 6.5, 2.2, 1.55, (i / 3) * Math.PI * 2) });
  }
  updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT, o = this.ultOpp;
    const T1 = 1.7, N = 5, STEP = 0.34, T2 = T1 + N * STEP + 0.15, T3 = T2 + 1.15, T4 = T3 + 0.55, T5 = T4 + 0.32, T6 = T5 + 1.1;
    let pose: Pose = merge(GST[1], torso(0, 0.0));
    const glowAt = (k: number) => this.bladeMats.forEach((m) => m.emissive.setRGB(0.1 + 0.2 * k, 0.2 + 0.9 * k, 0.15 + 0.7 * k));
    this.moodDim = t < T6 ? Math.min(0.7, t * 0.8) : 0; this.moodCol = 0x02120c;
    if (t < T1) {
      glowAt(Math.min(1, t / T1));
      g.fx.aura(this.pos, Math.random() < 0.5 ? JADE : GOLD, 4, 2.6); g.fx.chargeIn(this.pos, JADE, 3, 4);
      if (t > 0.45 && !this.fired.has('c1')) { this.fired.add('c1'); audio.charge(); g.fx.ring(this.pos, 5, JADE, 0.7); g.shake(0.3); g.fx.pillar(this.pos.clone(), JADE, 1.1, 1.3, 14); }
      if (t > 1.1 && !this.fired.has('c2')) { this.fired.add('c2'); audio.charge(); g.fx.ring(this.pos, 7, GOLD, 0.6); g.flash(0.4); g.post.punch(0.6); g.fx.star(this.pos.clone().setY(this.pos.y + 2), JADE, 4, 0.3, 2, 0xffffff, 0); }
      pose = t < 0.7 ? merge(GST[3], torso(0.2, 0.0)) : merge(torso(0, -0.15), L_HORSE_ULT, A_ULT_HIGH);
      this.m.rig.body.position.y = 0;
    } else if (t < T2) {
      if (!this.fired.has('u1')) { this.fired.add('u1'); g.flash(1); audio.thunder(); g.shake(0.6); g.post.impactFrame(0.07, JADE); }
      const i = Math.floor((t - T1) / STEP);
      if (o && i < N && i >= this.ultIdx) {
        this.ultIdx = i + 1;
        g.fx.ghost(this.root, JADE, 0.5, 0.7);
        const from = this.pos.clone().setY(this.pos.y + 1.2);
        const a = i * 2.5 + 0.7;
        if (!g.tower) this.pos.set(o.pos.x + Math.sin(a) * 3.8, 0, o.pos.z + Math.cos(a) * 3.8);
        this.collideTerrain();
        const dd = this.dirTo(o); this.yaw = Math.atan2(dd.x, dd.z);
        const mid = from.clone().lerp(o.center(), 0.5); mid.y += 2.2; mid.x += Math.sin(a + 1.6) * 1.6; mid.z += Math.cos(a + 1.6) * 1.6;
        this.dragons.spawn({ life: 0.55, n: 18, scale: 0.7, col: i % 2 ? WHITE : JADE, fn: paths.sweep(from, mid, o.center().clone(), 0.22) });
        g.fx.dashLine(from, this.pos, this.theme);
        g.fx.slash(o.pos, this.yaw + (i % 2 ? 0.3 : -0.3), { roll: (i % 3) * 1.1 - 1.0, a0: -135, a1: 125, r: 3.8, w: 1.6, col: i % 2 ? WHITE : JADE }, 1.3, 1, { power: 0.9, theme: this.theme });
        g.fx.sparks(o.center(), 10, i % 2 ? JADE : GOLD, 10); audio.swing(1.4);
        g.post.shockAt(o.center(_c).clone(), 0.6, 1.3, 0.35);
        this.strike(o, 7, 0.4, 0, 'light', dd, 'heavy', 0.02, 0.35);
        g.callout(`ẢI ${['NHẤT', 'NHỊ', 'TAM', 'TỨ', 'NGŨ'][i]}`, 'Trảm tướng', 'skill', this === g.player ? 'p' : 'b');
      }
      pose = merge(torso(this.ultIdx % 2 ? 0.8 : -0.8, 0.4), this.ultIdx % 2 ? { thighL: [-0.95, 0, 0.12], kneeL: [1.05, 0, 0], thighR: [0.55, 0, -0.12], kneeR: [0.2, 0, 0] } : { thighR: [-0.95, 0, -0.12], kneeR: [1.05, 0, 0], thighL: [0.55, 0, 0.12], kneeL: [0.2, 0, 0] }, { armR: [-1.0, 0.6, -0.3], elbowR: [-0.6, 0, 0], handR: [1.0, 0, 0] });
    } else if (t < T3) {
      // leap: rise on a column of jade scales, the great dragon coiling around the blade
      const k = Math.min(1, (t - T2) / 0.9), e = 1 - Math.pow(1 - k, 3);
      if (!this.fired.has('l1') && o) {
        this.fired.add('l1');
        this.ultimateLiftFrom.copy(this.pos);
        const dd = this.dirTo(o); if (!g.tower) this.pos.copy(o.pos).addScaledVector(dd, -(6.5 + o.radius)).setY(0);
        this.collideTerrain(); this.yaw = Math.atan2(dd.x, dd.z); this.ultBaseY = this.floorAt();
        this.ultimateLiftFrom.sub(this.pos).setY(0);
        g.cineShot('gy_ultEnd', this); audio.charge(); g.fx.ring(this.pos, 6, JADE, 0.7); g.flash(0.4);
        const base = this.pos.clone(), target = o.pos.clone();
        const clearScales = g.directsUltimate(this);
        const fn = clearScales ? risingDragon(base, target, this.yaw) : (age: number, out: THREE.Vector3) => {
          // The screening-room legacy take and non-directed modes retain their original FX.
          if (age < 0.95) { const kk = age / 0.95, a = kk * Math.PI * 4, r = 3.2 * (1 - 0.3 * kk); out.set(base.x + Math.cos(a) * r, base.y + 0.5 + kk * 9.5, base.z + Math.sin(a) * r); }
          else if (age < 1.5) { const a = (age - 0.95) * 5, r = 2.6; out.set(base.x + Math.cos(a + 3) * r, base.y + 9.8 + Math.sin(age * 5) * 0.6, base.z + Math.sin(a + 3) * r); }
          else { const kk = Math.min(1, (age - 1.5) / 0.55), e2 = kk * kk; const sx = base.x + Math.cos(Math.PI * 4 + 3 + 0.8) * 2.6; const sz = base.z + Math.sin(Math.PI * 4 + 3 + 0.8) * 2.6; out.set(sx + (target.x - sx) * e2, base.y + 9.8 + (target.y + 0.4 - base.y - 9.8) * e2, sz + (target.z - sz) * e2); }
        };
        this.ultDragon = this.dragons.spawn({ life: 2.4, n: 44, scale: 2.3, spacing: 0.3, col: JADE, fn, clearScales });
      }
      this.pos.y = this.ultBaseY + 7.2 * e;
      g.fx.glow.spawn(this.pos.x + rnd(-1, 1), this.pos.y, this.pos.z + rnd(-1, 1), 0, -2, 0, 0.5, 0.08, JADE, 0, 1, { kind: P_EMBER, hdr: 2.4 });
      pose = merge(torso(0, -0.25), L_TUCK_ULT, A_ULT_HIGH);
      glowAt(1);
    } else if (t < T4) {
      pose = merge(torso(0, -0.4), L_TUCK_ULT, A_ULT_HIGH);
      glowAt(1);
      this.pos.y = this.ultBaseY + 7.2 + Math.sin((t - T3) * 8) * 0.12;
      g.fx.chargeIn(this.pos.clone().setY(this.pos.y + 1), JADE, 4, 3.6);
      if (!this.fired.has('h1')) { this.fired.add('h1'); audio.gong(); g.fx.star(this.pos.clone().setY(this.pos.y + 2.6), WHITE, 5, 0.3, 4, 0xffffff, 0); g.post.punch(0.5); g.fx.pillar(this.pos.clone().setY(this.pos.y - 3), JADE, 0.6, 1.2, 10); }
    } else if (t < T5) {
      // the plunge: blade, body and dragon fall as one line onto the foe
      const k = (t - T4) / (T5 - T4), e = k * k;
      if (o) { const dd = this.dirTo(o); this.yaw = Math.atan2(dd.x, dd.z); if (!g.tower) { const dist = 6.5 * (1 - e) + 1.8 * e; this.pos.x = o.pos.x - dd.x * (dist + o.radius); this.pos.z = o.pos.z - dd.z * (dist + o.radius); } }
      this.pos.y = this.ultBaseY + 7.2 * (1 - e);
      pose = merge(torso(0, 0.9), L_TUCK_ULT, A_ULT_DOWN);
      g.speedLines(0.6);
      g.fx.dashLine(this.pos.clone().setY(this.pos.y + 3), this.pos.clone(), this.theme);
    } else if (t < T6) {
      pose = merge(torso(0, 0.8), { thighL: [-0.95, 0, 0.12], kneeL: [1.05, 0, 0], thighR: [0.55, 0, -0.12], kneeR: [0.2, 0, 0], P: [0, -0.3, 0.1] }, A_ULT_DOWN);
      this.pos.y = this.ultBaseY;
      if (!this.fired.has('imp')) {
        this.fired.add('imp');
        const fw = this.facing(), at = this.pos.clone().addScaledVector(fw, 2.2);
        audio.boom(); audio.thunder(); audio.clang();
        g.flash(1); g.shake(1.6); g.slowmo(0.2, 1.1); g.post.impactFrame(0.09, JADE);
        this.ultDragon?.kill(); this.ultDragon = null;
        g.fx.worldCut(this.pos.clone().addScaledVector(fw, 1.5), this.yaw, 50, JADE, true);
        g.fx.ring(at, 11, JADE, 0.9); g.fx.ring(at, 17, WHITE, 0.7); g.fx.ring(at, 6, GOLD, 0.6);
        for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, p = at.clone().add(new THREE.Vector3(Math.cos(a) * 4, 0, Math.sin(a) * 4)); g.fx.crack(p, 3.2, JADE); g.fx.debris(p, 6, 0x3a4a3e); }
        g.fx.pillar(at.clone(), JADE, 1.2, 2.8, 22); g.fx.pillar(at.clone(), WHITE, 0.9, 1.2, 22);
        g.world.deform(at.x, at.z, 5.5, 1.1, 6, 'dent'); g.world.blast(at, 26, 18); g.post.shockAt(at.clone().setY(at.y + 1), 1.6, 1.5, 0.9);
        for (let k = 0; k < 3; k++) this.dragons.spawn({ life: 1.2, n: 30, scale: 1.4, col: k === 1 ? WHITE : JADE, fn: paths.helix(at, 3.5, 14, 1.8, 1.0, (k / 3) * 6.28) });
        if (o) {
          g.fx.lightning(o.pos.clone(), 16, JADE);
          for (let k = 0; k < 3; k++) g.fx.slash(o.pos, this.yaw + k, { roll: Math.PI / 2 + k * 0.3, a0: 135, a1: -62, r: 4.4 + k * 0.4, w: 2.0, col: k ? JADE : WHITE }, 1.2, 1, { power: 1.1, theme: this.theme });
          g.fx.impact(o.center(), fw, 1.6, this.theme);
          this.ultHold.release(o);
          this.strike(o, 88, 12, 14, 'launch', this.dirTo(o), 'huge', 0.02, 0.2);
        }
        g.say2(this, 'Nhát đao này, ta không mang theo thù hận.');
      }
      glowAt(Math.max(0, 1 - (t - T5) / 1.0));
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear();
      this.ultHold.clear(); this.moodDim = 0; this.applyStyle(0);
      this.bladeMats.forEach((m) => m.emissive.setRGB(0.05, 0.1, 0.13));
      this.uy = Math.max(this.uy, 40);
    }
    return pose;
  }

  // ------------------------------------------------------------ per-frame
  protected override postUpdate(dt: number) {
    const g = this.g, sp = Math.hypot(this.vel.x, this.vel.z), tm = g.time;
    const sw = this.m.swords[0];
    this.root.updateMatrixWorld(true);
    sw.tip.getWorldPosition(this.tipW);
    if (!this.tipInit) { this.tipPrev.copy(this.tipW); this.tipInit = true; }
    if (dt > 0) { this.tipVel.copy(this.tipW).sub(this.tipPrev).divideScalar(dt); if (this.tipVel.lengthSq() > 900) this.tipVel.setLength(30); }
    this.tipPrev.copy(this.tipW);
    // off hand: IK onto the haft
    const wantIk = this.state !== 'hurt' && this.state !== 'down' && this.state !== 'dead' && (this.style >= 1 || this.state === 'attack') && (this.state !== 'ult' || this.ultT > 1.4) ? 1 : 0;
    this.ikW += (wantIk - this.ikW) * Math.min(1, dt * 14);
    this.ikLeft(this.ikW);
    // cloth, beard and tassel physics
    const m = this.qm, atk = this.state === 'attack' ? 0.25 : 0;
    m.beard.rotation.x = 0.06 + Math.min(0.8, sp * 0.05) + Math.sin(tm * 2.2) * 0.03 + atk + Math.max(0, -this.vel.y) * 0.02;
    m.beard.rotation.z = Math.sin(tm * 1.7) * 0.04;
    m.cape.rotation.x = 0.08 + Math.min(0.95, sp * 0.08) + Math.sin(tm * 3 + 1) * 0.03 + atk;
    m.sash.rotation.x = 0.1 + Math.min(0.8, sp * 0.07) + Math.sin(tm * 4) * 0.08; m.sash.rotation.z = Math.sin(tm * 3.1) * 0.12;
    m.ties.rotation.x = 0.2 + Math.min(0.9, sp * 0.08) + Math.sin(tm * 5) * 0.1;
    m.tassel.rotation.x = Math.sin(tm * 6 + sp) * 0.2 + Math.min(0.5, sp * 0.04); m.tassel.rotation.z = Math.sin(tm * 4.3) * 0.15;
    // jade inlays brighten with Uy Thế and in the stance
    const k = this.form.on ? 1 : this.state === 'ult' ? 1 : 0.2 + this.uy / 100 * 0.55 + (this.chargeReady ? 0.3 : 0);
    if (this.state !== 'ult') {
      this.glowMats.forEach((mm) => mm.emissive.setRGB(0.04 * k * 2, 0.42 * k, 0.28 * k));
      this.bladeMats.forEach((mm) => mm.emissive.setRGB(0.05 + 0.15 * k * (this.form.on ? 2 : 1), 0.1 + 0.5 * k * (this.form.on ? 1.6 : 0.8), 0.13 + 0.4 * k));
    }
    this.qm.eyes.forEach((e) => (e.material as THREE.MeshToonMaterial).emissive.setHex(this.form.on ? 0x7dffd0 : 0x80601a));
    // Thanh Long Thức clock, Uy Thế decay, footsteps of scale-dust
    if (this.form.on) {
      this.form.t += dt;
      if (!this.guardian?.alive) this.spawnGuardian();
      if (sp > 2 && Math.random() < dt * 24) g.fx.glow.spawn(this.pos.x + rnd(-0.4, 0.4), this.pos.y + 0.1, this.pos.z + rnd(-0.4, 0.4), 0, rnd(0.5, 1.5), 0, 0.5, 0.06, JADE, -0.5, 1, { kind: P_EMBER, hdr: 2.2 });
      if (this.form.t >= this.form.life) this.endForm();
    } else if (this.state !== 'ult' && this.calmT > 3.5) this.uy = Math.max(0, this.uy - dt * 3);
    // lingering Trấn Hồn circle
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]; z.t += dt;
      if (Math.random() < dt * 20) { const a = rnd(0, 6.28), r = rnd(0, z.r); g.fx.glow.spawn(z.pos.x + Math.cos(a) * r, z.pos.y + 0.1, z.pos.z + Math.sin(a) * r, 0, rnd(0.5, 2), 0, 0.5, 0.05, JADE, 0, 1, { kind: P_EMBER, hdr: 2 }); }
      if (z.t >= z.life) this.zones.splice(i, 1);
    }
    this.updateQi(dt);
    this.dragons.update(dt);
  }

  /** two-bone IK: the left hand grips the shaft behind the right hand */
  private ikLeft(w: number) {
    if (w < 0.01) return;
    const J = this.m.rig.j, sw = this.m.swords[0].group;
    const grip = this.m.rig.gripR.getWorldPosition(_g);
    const axis = _ax.set(0, 0, 1).transformDirection(sw.matrixWorld);
    const T = _T.copy(grip).addScaledVector(axis, -0.5);
    const S = J.armL.getWorldPosition(_S);
    const sc = this.root.scale.x, l1 = 0.3 * sc, l2 = 0.34 * sc;
    const toT = _w.copy(T).sub(S); let d = toT.length(); const dir = toT.divideScalar(Math.max(d, 1e-4));
    d = Math.min(Math.max(d, 0.14 * sc), l1 + l2 - 0.01 * sc);
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const side = _sd.set(1, 0, 0).transformDirection(J.chest.matrixWorld);
    const pole = _pl.copy(side).multiplyScalar(0.7).addScaledVector(DOWN, 0.7); pole.addScaledVector(dir, -pole.dot(dir));
    if (pole.lengthSq() < 1e-4) pole.set(0, -1, 0); pole.normalize();
    const E = _E.copy(S).addScaledVector(dir, a).addScaledVector(pole, h);
    const Tc = _Tc.copy(S).addScaledVector(dir, d);
    const pq = J.chest.getWorldQuaternion(_q1), cq = J.armL.getWorldQuaternion(_q2);
    const curDown = _cd.set(0, -1, 0).applyQuaternion(cq);
    const want1 = _a.copy(E).sub(S).normalize();
    const nq = _q3.setFromUnitVectors(curDown, want1).multiply(cq);
    J.armL.quaternion.slerp(_q4.copy(pq).invert().multiply(nq), w);
    J.armL.updateMatrixWorld(true);
    const aq = J.armL.getWorldQuaternion(_q1), eq = J.elbowL.getWorldQuaternion(_q2);
    const curDown2 = _cd.set(0, -1, 0).applyQuaternion(eq);
    const want2 = _b.copy(Tc).sub(E).normalize();
    const nq2 = _q3.setFromUnitVectors(curDown2, want2).multiply(eq);
    J.elbowL.quaternion.slerp(_q4.copy(aq).invert().multiply(nq2), w);
  }
}
