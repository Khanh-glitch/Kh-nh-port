import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildThietQuyen, type ThietQuyenModel } from './thietquyenModel';
import { TQ_ST, TQ_CHAINS, TQ_HUD_SKILLS, tqLocomotion, TQ_CHARGE, TQ_FLEX } from './thietquyenMoves';
import type { HitDef, MoveDef } from './moves';
import { THEMES, P_STREAK, P_EMBER, rnd, type FxTheme } from './fx';
import { LimbRibbon } from './charVfx';
import { PsychicFX, type Rock } from './vfx/psychicFx';
import { merge, torso, L_CROUCH } from './poses';
import type { Pose } from './rig';
import { CinematicHold, grabbable, holdable } from './fighterUtil';
import { characterAudio } from './audio';
const audio = characterAudio('thietquyen');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Vector3(), _w = new THREE.Vector3();
const SEA = 0x6fb8ff, RED = 0xff2a2a, IRONC = 0x1a0606, WHITE = 0xffffff, DUST = 0x9a8a78;
/** moves that ignore guards, parries and block-type defences (pure force) */
const GUARD_BREAK = new Set(['tq_raybao', 'tq_phaco', 'tq_vantan', 'tq_loibo', 'tq_phanquyen', 'tq_diachan', 'tq_bachliet', 'tq_thiengiang', 'tq_daiphao']);
const POSE_HELD: Pose = merge(torso(0, -0.3), { thighL: [-0.6, 0, 0.3], thighR: [-0.4, 0, -0.3], kneeL: [0.9, 0, 0], kneeR: [0.7, 0, 0], armR: [-1.0, 0.3, -1.2], armL: [-1.0, -0.3, 1.2], elbowR: [-0.8, 0, 0], elbowL: [-0.8, 0, 0], head: [0.3, 0, 0] });

interface Ball { mesh: THREE.Mesh; pos: THREE.Vector3; vel: THREE.Vector3; t: number; big: boolean; alive: boolean; spin: THREE.Vector3 }
interface Wave { c: THREE.Vector3; r: number; maxR: number; speed: number; hit: Set<Target>; dmg: number; idx: number }

let ballGeo: THREE.BufferGeometry | null = null;
const ballMat = () => new THREE.MeshToonMaterial({ color: 0x2a2d33, emissive: 0x000000 });

/**
 * Thiết Quyền — Huyền Thoại Quyền Hải Quân. Inspired by the archetype of a legendary naval vice-admiral
 * who fights with nothing but his fists: overwhelming physical force, explosive bursts of speed and
 * blows whose collision shakes the battlefield.
 *
 * Resource: Chiến Ý (fighting spirit) 0..100 — rises with every landed blow and every clean parry.
 *   ≥ 50  Quyền Cương: punches emit a travelling shock cone.
 *   = 100 Thiết Quyền Bá Khí (12 s): iron-coated fists crackling with crimson lightning,
 *         super-armour, every punch breaks guard and leaves a crater ring.
 */
export class ThietQuyen extends Player {
  tm: ThietQuyenModel;
  psy: PsychicFX;
  spirit = 15;
  ironT = 0;
  ironCd = 0;
  /** set by a successful fist-parry: next J becomes the counter */
  parryArmed = 0;
  balls: Ball[] = [];
  waves: Wave[] = [];
  ribbons: { R: LimbRibbon; L: LimbRibbon; FR: LimbRibbon };
  private ultHold = new CinematicHold();
  ultRocks: Rock[] = [];
  private chargeLv = 0;
  private heldBall: Ball | null = null;
  private coatVel = 0; private coatAng = 0;
  private sparkT = 0;

  constructor(g: Game) {
    super(g);
    this.tm = this.m as ThietQuyenModel;
    this.char = 'thietquyen';
    this.maxHp = 300; this.hp = 300;
    this.walkSpeed = 7.0; this.runSpeed = 10.6;
    this.radius = 0.6; this.height = 2.05;
    this.auraCols = [0x6fb8ff, 0xff2a2a];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'tq_vantan', skl: 'tq_daiphao' };
    this.chargeTimes = { atk: 0.55, skl: 0.6 };
    this.hudSkills = TQ_HUD_SKILLS;
    this.bladed = false;
    this.introQuote = 'Ha! Lão già này vẫn còn đấm được đấy. Chuẩn bị tinh thần đi, nhóc!';
    this.winQuotes = ['Về rèn luyện thêm đi! Lần sau ta đấm nhẹ tay hơn.', 'Một nắm đấm có tâm còn cứng hơn mọi bức tường.', 'Hahaha! Đói bụng rồi, đi ăn thôi!'];
    this.psy = new PsychicFX(g.fx, () => g.combatRandom());
    this.psy.th = THEMES.thietquyen;
    (this.psy.rocks.cage.material as THREE.MeshBasicMaterial).color.set(0xff5a3a).multiplyScalar(1.2);
    const tU = g.fx.timeU;
    this.ribbons = {
      R: new LimbRibbon(g.scene, SEA, WHITE, tU, 0.32),
      L: new LimbRibbon(g.scene, SEA, WHITE, tU, 0.32),
      FR: new LimbRibbon(g.scene, 0xbfd8ff, WHITE, tU, 0.28),
    };
  }

  protected build(): HeroModel { return buildThietQuyen(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return TQ_ST[s] ?? TQ_ST[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return tqLocomotion(phase, speed01); }
  protected chargePose(): Pose { return this.chargeSkl > this.chargeAtk ? TQ_FLEX : TQ_CHARGE; }
  override updateSpirit() { /* no spirit blade */ }
  override applyStyle(s: number, force = false) { if (s === this.style && !force) return; this.style = s; }
  override get theme(): FxTheme { return this.ironT > 0 ? THEMES.thietquyenIron : THEMES.thietquyen; }
  override setVisible(v: boolean) {
    this.root.visible = v; this.m.spirit.visible = false;
    Object.values(this.ribbons).forEach((r) => (r.mesh.visible = v));
    if (!v) { this.psy.clear(); this.clearBalls(); this.heldBall = null; }
  }
  get stage(): 0 | 1 | 2 { return this.ironT > 0 ? 2 : this.spirit >= 50 ? 1 : 0; }
  override get resource(): Resource {
    return {
      v: this.ironT > 0 ? this.ironT / 12 * 100 : this.spirit, max: 100,
      label: this.ironT > 0 ? 'THIẾT QUYỀN BÁ KHÍ' : this.spirit >= 50 ? 'CHIẾN Ý · QUYỀN CƯƠNG' : 'CHIẾN Ý',
      color: this.ironT > 0 ? '#ff3a3a' : this.spirit >= 50 ? '#9fd0ff' : '#6fb8ff', hot: this.ironT > 0,
    };
  }
  override get statusText(): string | null {
    if (this.ironT > 0) return 'Bá Khí: siêu giáp · mọi cú đấm phá thủ và tạo hố chấn';
    if (this.parryArmed > 0) return 'Đã hóa giải — J để phản quyền!';
    if (this.spirit >= 50) return 'Quyền Cương: cú đấm phóng sóng xung kích';
    return null;
  }
  protected override moveSpeedMult(): number { return this.ironT > 0 ? 1.1 : 1; }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.resetUltHold(); this.ultTargets = [];
    this.spirit = 15; this.ironT = 0; this.ironCd = 0; this.parryArmed = 0;
    this.waves = []; this.ultRocks = [];
    this.chargeLv = this.coatVel = this.coatAng = this.sparkT = 0;
    if (this.psy) this.psy.clear();
    if (this.balls) this.clearBalls();
    this.heldBall = null;
    if (this.tm) this.syncVisuals();
  }

  // ---------------- Chiến Ý ----------------
  gainSpirit(a: number) {
    if (this.ironT > 0) return;
    const before = this.spirit;
    this.spirit = Math.min(100, this.spirit + a);
    const g = this.g;
    if (before < 50 && this.spirit >= 50) {
      audio.charge(); g.fx.ring(this.pos, 3, SEA, 0.4); g.fx.star(this.center(_c), WHITE, 2.0, 0.16, 6);
      g.callout('QUYỀN CƯƠNG!', 'Mỗi cú đấm giờ phóng ra sóng xung kích', 'skill', this === g.player ? 'p' : 'b');
    }
    if (this.spirit >= 100 && this.ironCd <= 0 && this.state !== 'ult') this.startIron();
    this.syncVisuals();
  }
  private startIron() {
    const g = this.g;
    this.ironT = 12; this.spirit = 100;
    audio.boom(); audio.thunder(); g.flash(0.55); g.shake(0.8); g.slowmo(0.35, 0.5);
    const c = this.center(_c).clone();
    g.post.shockAt(c, 1.2, 1.4, 0.7); g.post.impactFrame(0.08, RED);
    g.fx.ring(this.pos, 6, RED, 0.6); g.fx.ring(this.pos, 4, WHITE, 0.45); g.fx.crack(this.pos, 3.4, RED); g.fx.debris(this.pos, 18);
    for (let i = 0; i < 5; i++) { const a = rnd(0, 6.28); g.fx.bolt(c, c.clone().add(new THREE.Vector3(Math.cos(a) * 3, rnd(-0.5, 2), Math.sin(a) * 3)), RED, 0.25, 0.5, 0.06, true); }
    g.world.deform(this.pos.x, this.pos.z, 3.5, 0.3, 5, 'ring'); g.world.blast(this.pos, 10, 10);
    g.callout('THIẾT QUYỀN BÁ KHÍ!', 'Nắm đấm hóa sắt — không phòng tuyến nào trụ nổi', 'ult', this === g.player ? 'p' : 'b');
    g.say2(this, 'Giờ thì lão nghiêm túc rồi đấy!');
    this.syncVisuals();
  }
  private syncVisuals() {
    const st = this.stage;
    for (const m of [...this.tm.ironR, ...this.tm.ironL]) m.visible = st === 2;
    this.tm.veinMat.emissive.setHex(st === 2 ? 0xff2020 : st === 1 ? 0x601010 : 0x000000);
    this.hyperArmor = st === 2;
    this.moodDim = st === 2 ? 0.3 : 0; this.moodCol = RED; this.moodAmt = 0.4;
  }

  // ---------------- defence: Quyền Đối Quyền ----------------
  protected override tryCustomDefense(dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    if (this.state === 'attack' && this.move?.special === 'fistParry' && this.mt >= 0.03 && this.mt <= 0.4 && !this.fired.has('parried')) {
      this.fired.add('parried');
      audio.martialHit('huge'); audio.perfect(); audio.boom();
      g.hitstop(0.13); g.shake(0.6); g.flash(0.35); g.slowmo(0.3, 0.4);
      const fist = this.tm.fistL.getWorldPosition(new THREE.Vector3());
      g.post.shockAt(fist.clone(), 1.0, 1.4, 0.5); g.post.impactFrame(0.07, WHITE);
      g.fx.cvfx.machStrike(fist, dir.clone().negate().setY(0).normalize(), 1.2, SEA, WHITE);
      g.fx.star(fist, WHITE, 2.6, 0.14, 8); g.fx.ring(this.pos, 3, SEA, 0.35, 0.1);
      g.fx.pressureLines(fist, dir.clone().negate().setY(0).normalize(), 14, WHITE, 1.6);
      this.gainSpirit(Math.min(30, 10 + dmg * 0.8)); this.haki = Math.min(100, this.haki + 8);
      g.callout('QUYỀN ĐỐI QUYỀN!', fromProj ? 'Đấm nát cả đòn tầm xa' : 'Sức mạnh thuần túy đè bẹp đòn đánh', 'perfect', this === g.player ? 'p' : 'b');
      if (attacker?.alive && !fromProj) { attacker.recoil(dir.clone().negate().setY(0).normalize(), 0.6, 7); g.damageNumber(attacker.pos.clone().setY(attacker.pos.y + 2.3), 0, 'info', 'BỊ ĐẨY LÙI!'); }
      this.invulnT = 0.4;
      this.parryArmed = 1.4; this.counterT = 1.4;
      return true;
    }
    return false;
  }

  // ---------------- selection ----------------
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = TQ_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.parryArmed > 0 || this.counterT > 0) { this.parryArmed = 0; this.counterT = 0; return 'tq_phanquyen'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.4 || this.sprinting) return 'tq_xung';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'tq_doiquyen';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = TQ_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'tq_thiengiang';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'tq_bachliet';
    else { const r = this.intent(); id = r === 'fwd' ? 'tq_loibo' : r === 'back' ? 'tq_diachan' : 'tq_phaocau'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['tq_phaocau', 'tq_loibo', 'tq_diachan', 'tq_bachliet'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  override startMove(id: string) {
    if (id === 'tq_daiphao' && this.spirit < 30 && this.ironT <= 0) { audio.ui(); this.g.flashSkillFail(); this.g.damageNumber(this.pos.clone().setY(this.pos.y + 2.3), 0, 'info', 'CẦN 30 CHIẾN Ý'); return; }
    // the charge level is still readable here: the engine clears it after startMove
    if (id === 'tq_vantan') this.chargeLv = Math.min(1, Math.max(0, (this.chargeAtk - 0.55) / 0.9));
    super.startMove(id);
  }

  // ---------------- dodge: explosive burst step ----------------
  protected override dodgePose(back: boolean, _k: number): Pose { return back ? merge(torso(0, -0.25), TQ_ST[1]) : merge(torso(-0.4, 0.6), L_CROUCH, TQ_ST[1]); }
  protected override onDodgeStart() {
    const g = this.g;
    audio.dash(); audio.stomp();
    g.fx.dustPuff(this.pos, 12, DUST, 1.4); g.fx.ring(this.pos, 1.8, WHITE, 0.22, 0.08); g.fx.crack(this.pos, 1.2, SEA);
    g.post.shockAt(this.pos.clone().setY(this.pos.y + 0.4), 0.4, 1.6, 0.3);
  }
  protected override onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.035; this.g.fx.ghost(this.root, this.stage === 2 ? RED : SEA, 0.18, 0.35); } }

  // ---------------- move hooks ----------------
  protected override moveStarted(mv: MoveDef) {
    const g = this.g;
    if (mv.id === 'tq_daiphao' && this.ironT <= 0) { this.spirit = Math.max(0, this.spirit - 30); this.syncVisuals(); }
    if (mv.special === 'fistParry') { audio.servo(); g.fx.ring(this.pos, 1.6, SEA, 0.25, 0.1); }
    if (mv.id === 'tq_xung' || mv.special === 'rushPunch') { audio.dash(); g.fx.dustPuff(this.pos, 10, DUST, 1.2); g.fx.crack(this.pos, 1.3, SEA); g.post.shockAt(this.pos.clone().setY(this.pos.y + 0.4), 0.5, 1.6, 0.35); }
    if (mv.id === 'tq_vantan') {
      audio.charge(); g.fx.chargeIn(this.pos, this.chargeLv > 0.5 ? RED : SEA, 4, 3);
      if (this.chargeLv > 0.6) g.callout('VẠN TẤN QUYỀN · TOÀN LỰC!', 'Dồn hết trọng lượng cơ thể vào một điểm', 'finisher', this === g.player ? 'p' : 'b');
    }
    if (mv.id === 'tq_phanquyen') { audio.charge(); g.fx.chargeIn(this.pos, WHITE, 3, 2.4); }
    if (mv.special === 'barrage') audio.wind(1.0);
    if (mv.id === 'tq_thiengiang') { audio.jump(); g.fx.windBurst(this.pos, SEA); }
  }

  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g;
    const fw = this.facing(_v);
    switch (mv.special) {
      case 'cannon': {
        for (const tk of [0.16, 0.46, 0.78]) if (t >= tk && prevT < tk) this.throwBall(false, tk === 0.78);
        break;
      }
      case 'bigCannon': {
        if (t < 0.76) {
          // the iron ball is held overhead: a projectile mesh parked over his hands
          if (!this.fired.has('bigBall')) { this.fired.add('bigBall'); const b = this.spawnBall(true); b.alive = false; b.mesh.visible = true; this.heldBall = b; audio.servo(); g.fx.dustPuff(this.pos, 10, DUST, 1.2); }
          const hb = this.heldBall;
          if (hb) { const hr = this.tm.fistR.getWorldPosition(_c), hl = this.tm.fistL.getWorldPosition(_w); hb.pos.copy(hr).add(hl).multiplyScalar(0.5).setY(Math.max(hr.y, hl.y) + 0.75); hb.mesh.position.copy(hb.pos); hb.mesh.rotation.y += dt; }
        } else if (!this.fired.has('bigThrow')) {
          this.fired.add('bigThrow');
          const hb = this.heldBall;
          if (hb) {
            hb.alive = true; hb.t = 0;
            const tgt = this.hostile; const dist = tgt ? Math.min(16, Math.max(5, this.distTo(tgt))) : 11;
            const T = 0.55 + dist * 0.025;
            hb.vel.set(fw.x * dist / T, 3 + 9.8 * 1.6 * T * 0.5, fw.z * dist / T);
            this.heldBall = null;
          }
          audio.boom(); audio.martialSwing(1.6); g.shake(0.4); g.fx.windBurst(this.pos, SEA);
        }
        break;
      }
      case 'quakeWaves': {
        if (t >= 0.36 && prevT < 0.36) {
          const at = this.groundPoint(this.pos.clone().addScaledVector(fw, 1.2));
          g.fx.cvfx.tectonicSlam(at, 3.2, this.stage === 2 ? RED : SEA); g.fx.crack(at, 3, this.stage === 2 ? RED : SEA);
          g.world.deform(at.x, at.z, 3, 0.4, 5, 'dent'); g.post.shockAt(at.clone().setY(at.y + 0.5), 1.2, 1.4, 0.6); g.post.impactFrame(0.07, WHITE);
          this.flyRocks(at, 5); audio.stomp(); audio.boom(); g.shake(0.9); g.flash(0.4);
          const base = g.duel ? 11 : 18;
          for (let i = 0; i < 3; i++) this.waves.push({ c: at.clone(), r: 0.5 - i * 2.6, maxR: 4 + i * 2.4, speed: 13, hit: new Set(), dmg: base + i * 2, idx: i });
        }
        break;
      }
      case 'barrage': {
        if (t >= 0.14 && t < 1.1) {
          const step = Math.floor((t - 0.14) / 0.07), pstep = Math.floor((prevT - 0.14) / 0.07);
          if (step !== pstep && prevT >= 0.14 || (prevT < 0.14)) {
            const right = step % 2 === 0;
            const fist = (right ? this.tm.fistR : this.tm.fistL).getWorldPosition(new THREE.Vector3());
            const side = _v2.set(-fw.z, 0, fw.x);
            const p = fist.clone().addScaledVector(fw, rnd(0.4, 1.4)).addScaledVector(side, rnd(-0.7, 0.7)).setY(fist.y + rnd(-0.4, 0.5));
            g.fx.cvfx.machStrike(p, fw, 0.45, this.stage === 2 ? RED : SEA, WHITE);
            if (step % 2 === 0) g.fx.thrust(this.pos, this.yaw + rnd(-0.25, 0.25), 2.8, WHITE, 1.0 + rnd(0, 0.7), 0.35, this.theme);
            audio.martialSwing(0.8);
            if (step % 2 === 0) for (const e of this.foes) {
              if (!e.alive) continue;
              const rel = _w.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z); const d = rel.length() - e.radius;
              if (d > 3.0 || rel.normalize().dot(fw) < 0.4 || Math.abs(e.pos.y - this.pos.y) > 2.4) continue;
              if (this.strike(e, g.duel ? 2 : 4, 0.6, 0.4, 'light', fw.clone(), 'light', 0.015, 0.08)) { g.fx.sparks(e.center(_c), 4, WHITE, 6, 0.05); if (e instanceof Player) e.vel.multiplyScalar(0.2); }
            }
          }
          if (Math.random() < dt * 20) g.fx.dust.spawn(this.pos.x + fw.x * 2 + rnd(-1, 1), this.pos.y + 0.1, this.pos.z + fw.z * 2 + rnd(-1, 1), fw.x * 6, rnd(1, 3), fw.z * 6, 0.5, 0.09, DUST, 6, 1.2);
        }
        break;
      }
      case 'dive': {
        if (this.fired.has('vy') && !this.grounded && Math.random() < dt * 40) {
          g.fx.glow.spawn(this.pos.x + rnd(-0.4, 0.4), this.pos.y + rnd(0.5, 2), this.pos.z + rnd(-0.4, 0.4), 0, 8, 0, 0.25, 0.06, this.stage === 2 ? RED : WHITE, 0, 0.5, { kind: P_STREAK, hdr: 2.2 });
        }
        if (this.fired.has('land') && !this.fired.has('tqland')) {
          this.fired.add('tqland');
          const big = mv.id === 'tq_thiengiang';
          const col = this.stage === 2 ? RED : SEA;
          g.fx.cvfx.tectonicSlam(this.pos, big ? 5 : 3.4, col); g.fx.crack(this.pos, big ? 4.5 : 3, col);
          g.world.deform(this.pos.x, this.pos.z, big ? 4.5 : 3, big ? 0.6 : 0.4, 5, 'dent'); g.world.blast(this.pos, big ? 11 : 7, big ? 13 : 8);
          g.post.impactFrame(0.08, WHITE); g.post.shockAt(this.pos.clone().setY(this.pos.y + 0.5), big ? 1.5 : 1, 1.4, 0.6);
          this.flyRocks(this.pos, big ? 8 : 4); audio.stomp(); audio.boom();
          if (big) {
            g.fx.sphereBurst(this.pos.clone().setY(this.pos.y + 0.5), 4.2, WHITE, 0.35); g.slowmo(0.3, 0.4);
            for (const e of this.foes) if (e.alive && this.distTo(e) < 5.5 && Math.abs(e.pos.y - this.pos.y) < 2.5) this.strike(e, g.duel ? 14 : 24, 8, 8, 'launch', this.dirTo(e), 'huge', 0.12, 0.6);
            this.waves.push({ c: this.pos.clone(), r: 2, maxR: 8, speed: 16, hit: new Set(), dmg: g.duel ? 7 : 12, idx: 9 });
          }
        }
        break;
      }
    }
    // Quyền Cương / Bá Khí fists: ambient sparks while attacking
    if (this.stage >= 1 && mv.martial && Math.random() < dt * 22) {
      const f = this.tm.fistR.getWorldPosition(_c);
      g.fx.glow.spawn(f.x, f.y, f.z, rnd(-1, 1), rnd(0, 2), rnd(-1, 1), 0.22, 0.06, this.stage === 2 ? RED : SEA, 0, 1, { kind: P_EMBER, hdr: 2 });
    }
  }

  override endMove() { this.dropHeldBall(); super.endMove(); }
  private dropHeldBall() {
    const hb = this.heldBall; if (!hb) return;
    this.heldBall = null; hb.alive = true; hb.vel.set(0, -2, 0); hb.t = 0; // falls and detonates where it stands
  }

  // ---------------- cannonballs ----------------
  private spawnBall(big: boolean): Ball {
    if (!ballGeo) ballGeo = new THREE.IcosahedronGeometry(1, 1);
    const mesh = new THREE.Mesh(ballGeo, ballMat());
    mesh.scale.setScalar(big ? 1.1 : 0.32); mesh.castShadow = true;
    this.g.scene.add(mesh);
    const b: Ball = { mesh, pos: new THREE.Vector3(), vel: new THREE.Vector3(), t: 0, big, alive: true, spin: new THREE.Vector3(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)) };
    this.balls.push(b);
    return b;
  }
  private throwBall(big: boolean, last: boolean) {
    const g = this.g, fw = this.facing(_v).clone();
    const b = this.spawnBall(big);
    const hand = this.tm.fistR.getWorldPosition(new THREE.Vector3());
    b.pos.copy(hand); b.mesh.position.copy(hand);
    const tgt = this.hostile;
    const lead = this.ai ? this.ai.leadFor(28) : 0;
    let dir = fw;
    if (tgt && this.distTo(tgt) < 22) { dir = _v2.set(tgt.pos.x - this.pos.x, 0, tgt.pos.z - this.pos.z).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), lead).clone(); }
    const sp = last ? 32 : 28;
    b.vel.copy(dir).multiplyScalar(sp).setY(tgt ? THREE.MathUtils.clamp((tgt.pos.y + 1 - hand.y) * 1.5, -6, 6) + 1.5 : 1.5);
    audio.martialSwing(1.3); audio.shot();
    g.fx.ring(hand, 0.9, WHITE, 0.2, 0, true); g.fx.pressureLines(hand, dir, 6, WHITE, 1.0);
    g.post.shockAt(hand.clone(), 0.3, 1.8, 0.25);
  }
  private updateBalls(dt: number) {
    const g = this.g, source = { shooter: this, owner: 'player' as const };
    for (const b of this.balls) {
      if (!b.alive) continue;
      b.t += dt;
      b.vel.y -= (b.big ? 16 : 6) * dt;
      const next = _w.copy(b.pos).addScaledVector(b.vel, dt);
      if (g.interceptProjectile(b.pos, next, source)) {
        b.alive = false;
        b.mesh.visible = false; b.mesh.removeFromParent();
        (b.mesh.material as THREE.Material).dispose();
        continue;
      }
      b.pos.copy(next);
      b.mesh.position.copy(b.pos);
      b.mesh.rotation.x += b.spin.x * dt; b.mesh.rotation.y += b.spin.y * dt;
      if (Math.random() < dt * (b.big ? 40 : 25)) g.fx.smoke(b.pos, 1, 0x55555f, 0.4, 0.15);
      const R = b.big ? 1.3 : 0.45;
      let hit: Target | null = null;
      for (const e of this.foesNear(b.pos, 4)) { if (!e.alive) continue; if (b.pos.distanceTo(e.center(_c)) < e.radius + R + 0.2) { hit = e; break; } }
      if (this.opp && !hit) for (const mn of this.opp.minions) if (mn.alive && b.pos.distanceTo(mn.pos) < mn.radius + R + 0.6) { mn.hit(this, b.big ? 30 : 10, b.vel.clone().setY(0).normalize()); this.explodeBall(b); break; }
      if (!b.alive) continue;
      const floor = g.tower?.surfaceAt(b.pos.x, b.pos.z, b.pos.y + R) ?? 0;
      if (hit || b.pos.y - R * 0.6 <= floor || b.t > 2.2 || (!g.tower && Math.hypot(b.pos.x, b.pos.z) > g.world.limit)) {
        if (hit && !b.big) {
          const dir = b.vel.clone().setY(0).normalize();
          if (!(hit instanceof Player && g.tryClash(this, hit))) this.strike(hit, g.duel ? 8 : 14, 6, 2, 'heavy', dir, 'heavy', 0.06, 0.3, true);
        }
        this.explodeBall(b);
      }
    }
    this.balls = this.balls.filter(b => b.alive || b === this.heldBall);
  }
  private explodeBall(b: Ball) {
    const g = this.g;
    b.alive = false; b.mesh.visible = false; g.scene.remove(b.mesh); (b.mesh.material as THREE.Material).dispose();
    const at = b.pos.clone(); const gp = this.groundPoint(at.clone());
    if (b.big) {
      g.fx.sphereBurst(at, 3.6, 0xffb060, 0.35); g.fx.burst(at, [0xffd080, 0xff6a2a, WHITE], 40); g.fx.ring(gp, 6, 0xffa040, 0.5); g.fx.crack(gp, 3.6, 0xff6a2a);
      g.fx.debris(gp, 26); g.fx.smoke(at, 10, 0x4a4a52, 2.5, 1.5); g.world.deform(gp.x, gp.z, 3.6, 0.5, 5, 'dent'); g.world.blast(gp, 12, 14);
      g.post.shockAt(at.clone(), 1.5, 1.6, 0.7); g.post.impactFrame(0.08, 0xffb060); g.flash(0.6); g.shake(1.1); g.slowmo(0.3, 0.4);
      audio.explode(); audio.boom(); audio.thunder();
      this.flyRocks(gp, 6);
      for (const e of this.foesNear(at, 4)) if (e.alive && e.pos.distanceTo(at) < 4.6) this.strike(e, g.duel ? 26 : 50, 12, 9, 'launch', this.dirTo(e), 'huge', 0.14, 0.8, true);
      if (this.opp) for (const mn of this.opp.minions) if (mn.alive && mn.pos.distanceTo(at) < 4.6) mn.hit(this, 40, this.dirTo(mn as unknown as Target));
    } else {
      g.fx.burst(at, [0xffd080, 0xff8a3a, WHITE], 14); g.fx.ring(gp, 1.8, 0xffa040, 0.3); g.fx.debris(gp, 6); g.fx.smoke(at, 3, 0x4a4a52, 1.2, 0.5);
      g.world.blast(gp, 5, 6); g.post.shockAt(at.clone(), 0.5, 1.6, 0.3); audio.explode();
    }
  }
  private clearBalls() { for (const b of this.balls) { this.g.scene.remove(b.mesh); (b.mesh.material as THREE.Material).dispose(); } this.balls = []; }

  // ---------------- travelling shock rings ----------------
  private updateWaves(dt: number) {
    const g = this.g;
    for (const w of this.waves) {
      const prev = w.r;
      w.r += w.speed * dt;
      if (prev <= 0 && w.r > 0) { g.fx.ring(w.c, w.maxR, w.idx % 2 ? WHITE : (this.stage === 2 ? RED : SEA), w.maxR / w.speed + 0.15); audio.stomp(); g.shake(0.35); }
      if (w.r <= 0) continue;
      // dust curtain and cracks travelling with the front
      const n = Math.floor(w.r * 1.2);
      for (let i = 0; i < n * dt * 30; i++) {
        const a = rnd(0, 6.28);
        g.fx.dust.spawn(w.c.x + Math.cos(a) * w.r, w.c.y + 0.1, w.c.z + Math.sin(a) * w.r, Math.cos(a) * 4, rnd(2, 5), Math.sin(a) * 4, 0.6, rnd(0.08, 0.16), DUST, 8, 1.2);
      }
      if (Math.floor(prev / 1.6) !== Math.floor(w.r / 1.6)) { const a = rnd(0, 6.28); g.fx.crack(_c.set(w.c.x + Math.cos(a) * w.r, w.c.y, w.c.z + Math.sin(a) * w.r).clone(), 1.0, this.stage === 2 ? RED : SEA); }
      for (const e of this.foesNear(w.c, 2.5)) {
        if (!e.alive || w.hit.has(e) || Math.abs(e.pos.y - w.c.y) > 2.5) continue;
        const d = Math.hypot(e.pos.x - w.c.x, e.pos.z - w.c.z);
        if (d > w.r + e.radius || d < w.r - 1.6) continue;
        // airborne foes leap over the ground wave
        if (e.pos.y - this.floorAt(e.pos) > 0.9) continue;
        w.hit.add(e);
        const dir = _v2.set(e.pos.x - w.c.x, 0, e.pos.z - w.c.z).normalize().clone();
        this.strike(e, w.dmg, 5, 6, 'launch', dir, 'heavy', 0.06, 0.4, true);
      }
    }
    this.waves = this.waves.filter((w) => w.r < w.maxR);
  }

  private flyRocks(at: THREE.Vector3, n: number) {
    for (const r of this.psy.tear(at, n, 2.2)) {
      r.mode = 'fall'; r.t = 0; r.tag = 8;
      r.vel.set(this.g.combatRange(-1, 1), this.g.combatRange(0.8, 1.6), this.g.combatRange(-1, 1)).normalize().multiplyScalar(this.g.combatRange(8, 15));
    }
  }
  private rockHit = (r: Rock): boolean => {
    if (r.tag === 8) for (const e of this.foes) { if (!e.alive) continue; if (r.pos.distanceTo(e.center(_c)) < e.radius + 0.7) { this.strike(e, this.g.duel ? 3 : 6, 2, 1, 'light', r.vel.clone().setY(0).normalize(), 'light', 0.02, 0.1, true); this.psy.rocks.kill(r, true); return true; } }
    return false;
  };

  // ---------------- hit visuals ----------------
  protected override onHitVfx(h: HitDef) {
    const g = this.g, fw = this.facing(_v), st = this.stage;
    const col = st === 2 ? RED : SEA;
    const left = this.move?.limbs?.[0] === 'L';
    const fist = (left ? this.tm.fistL : this.tm.fistR).getWorldPosition(new THREE.Vector3());
    const iron = st === 2;
    if (h.vfx === 'jab' || h.vfx === 'punch' || h.vfx === 'upper' || h.vfx === 'sweep') {
      const p = h.vfx === 'jab' ? 0.6 : h.sfx === 'heavy' ? 1.0 : 0.8;
      g.fx.cvfx.machStrike(fist, h.vfx === 'upper' ? new THREE.Vector3(fw.x * 0.5, 0.85, fw.z * 0.5).normalize() : fw, p, col, WHITE);
      if (st >= 1 && h.vfx !== 'jab') this.shockCone(fist, fw, iron ? 5 : 3.6, iron ? 7 : 4);
      if (h.vfx === 'sweep') { g.fx.ring(this.pos, 3.4, col, 0.3, 0.9); g.post.warpKey('tqsw', this.center(_c).clone(), 0, 3.5, 0.6, 0.2); }
      if (iron) this.redBolts(fist, 2);
    } else if (h.vfx === 'megaPunch') {
      const lv = this.move?.id === 'tq_vantan' ? this.chargeLv : 0.6;
      g.fx.cvfx.machStrike(fist, fw, 1.4 + lv * 0.6, col, WHITE);
      g.fx.sphereBurst(fist, 1.2 + lv, WHITE, 0.25);
      g.fx.pressureLines(fist, fw, 20, WHITE, 2.4);
      g.post.shockAt(fist.clone(), 1.2 + lv * 0.6, 1.6, 0.6); g.post.punch(0.6, 0.3, fist, g.camera); g.post.impactFrame(0.08, iron ? RED : WHITE);
      this.shockCone(fist, fw, 6 + lv * 5, (g.duel ? 6 : 10) + lv * 8);
      // the air in front is torn open: a gouge line ploughed through the ground
      for (let k = 1; k <= 5 + Math.round(lv * 4); k++) { const p = this.pos.clone().addScaledVector(fw, 1 + k * 1.3); g.fx.dust.spawn(p.x + rnd(-0.6, 0.6), p.y + 0.1, p.z + rnd(-0.6, 0.6), fw.x * 10, rnd(2, 5), fw.z * 10, 0.6, 0.12, DUST, 8, 1); if (k % 2) g.fx.crack(this.groundPoint(p.clone()), 0.9, col); }
      g.world.blast(this.pos.clone().addScaledVector(fw, 4), 9, 12 + lv * 6); g.shake(0.8 + lv * 0.5);
      if (iron || lv > 0.6) this.redBolts(fist, 5);
      audio.boom(); audio.martialHit('huge');
    } else if (h.vfx === 'quake' || h.vfx === 'stomp' || h.vfx === 'crater') {
      const at = h.vfx === 'stomp' ? this.groundPoint() : this.groundPoint(this.pos.clone().addScaledVector(fw, 1.4));
      const big = h.vfx === 'crater';
      g.fx.cvfx.tectonicSlam(at, big ? 4.4 : h.vfx === 'stomp' ? 4 : 3.2, col); g.fx.crack(at, big ? 3.6 : 2.6, col);
      g.world.deform(at.x, at.z, big ? 3.8 : 3, big ? 0.5 : 0.32, 4, h.vfx === 'stomp' ? 'ring' : 'dent'); g.world.blast(at, 8, big ? 11 : 8);
      g.post.shockAt(at.clone().setY(at.y + 0.5), big ? 1.3 : 1.0, 1.3, 0.5);
      this.flyRocks(at, big ? 5 : 3); audio.stomp(); audio.boom();
      if (st >= 1) this.waves.push({ c: at.clone(), r: 1.5, maxR: big ? 7 : 5.5, speed: 14, hit: new Set(), dmg: g.duel ? 5 : 9, idx: 1 });
      if (iron) this.redBolts(at.clone().setY(at.y + 0.5), 4);
    }
  }
  /** a travelling cone of compressed air in front of the fist */
  private shockCone(from: THREE.Vector3, fw: THREE.Vector3, len: number, dmg: number) {
    const g = this.g;
    this.psy.pressWave(from, fw, { size: 0.8 + len * 0.12, speed: 22, life: 0.22 + len * 0.02 });
    g.fx.ring(from.clone().addScaledVector(fw, 1.2), 1.0, WHITE, 0.2, 0, true);
    for (const e of this.foes) {
      if (!e.alive) continue;
      const rel = _w.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z); const along = rel.dot(fw);
      if (along < 3.1 + e.radius || along > len + 3.1) continue;
      const perp = Math.hypot(rel.x - fw.x * along, rel.z - fw.z * along);
      if (perp > 1.0 + along * 0.15 + e.radius || Math.abs(e.pos.y - this.pos.y) > 2.5) continue;
      this.strike(e, Math.round(dmg * 0.5), 6, 1.5, 'heavy', fw.clone(), 'heavy', 0.04, 0.25, true);
      g.fx.cvfx.exitBlowout(e.center(_c), fw, 0.6, this.stage === 2 ? RED : SEA);
    }
  }
  private redBolts(at: THREE.Vector3, n: number) {
    const g = this.g;
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), r = rnd(0.8, 2.2); g.fx.bolt(at, at.clone().add(new THREE.Vector3(Math.cos(a) * r, rnd(-0.6, 1.2), Math.sin(a) * r)), i % 2 ? RED : IRONC, 0.16, 0.45, 0.05, false); }
  }
  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, h?: HitDef) {
    const g = this.g;
    this.gainSpirit(Math.min(8, 1.2 + d * 0.3));
    const heavy = (h && (h.sfx === 'heavy' || h.sfx === 'huge')) || d >= 12;
    if (heavy) {
      if (!this.authoredArtFinish(e)) g.fx.cvfx.exitBlowout(e.center(_c), dir, d >= 18 ? 1.1 : 0.7, this.stage === 2 ? RED : SEA);
      g.world.blast(e.pos, 8, d >= 18 ? 10 : 6);
      if (d >= 18 && !this.authoredArtFinish(e)) { g.fx.debris(e.pos, 6); g.post.warpKey('tqhit', e.center(_c).clone(), 2, 1.8, 0.8, 0.12); }
    }
    if (h?.sfx === 'huge' && e instanceof Player && GUARD_BREAK.has(this.move?.id ?? '')) g.damageNumber(e.pos.clone().setY(e.pos.y + 2.7), 0, 'info', 'PHÁ THỦ!');
  }

  protected override updateTrails(act: boolean) {
    const limbs = this.state === 'attack' && this.move?.limbs ? this.move.limbs : null;
    const st = this.stage;
    const col = st === 2 ? RED : SEA, acc = st === 2 ? 0x220000 : WHITE;
    this.ribbons.R.setStyle(col, acc, st >= 1);
    this.ribbons.L.setStyle(col, acc, st >= 1);
    this.ribbons.FR.setStyle(0xbfd8ff, WHITE, true);
    const fw = this.facing(_v); _v2.set(-fw.z, 0.3, fw.x).normalize();
    const on = (k: 'R' | 'L' | 'FR') => (act && (!limbs || limbs.includes(k))) || this.state === 'ult';
    this.ribbons.R.push(this.tm.fistR.getWorldPosition(_c), _v2, on('R'));
    this.ribbons.L.push(this.tm.fistL.getWorldPosition(_c), _v2, on('L'));
    this.ribbons.FR.push(this.tm.footR.getWorldPosition(_c), _v2, on('FR') && !!limbs);
  }

  protected override postUpdate(dt: number) {
    const g = this.g;
    if (this.ironT > 0) {
      this.ironT -= dt;
      this.sparkT -= dt;
      if (this.sparkT <= 0) {
        this.sparkT = rnd(0.08, 0.2);
        const f = (Math.random() < 0.5 ? this.tm.fistR : this.tm.fistL).getWorldPosition(new THREE.Vector3());
        g.fx.bolt(f, f.clone().add(new THREE.Vector3(rnd(-0.6, 0.6), rnd(-0.3, 0.8), rnd(-0.6, 0.6))), RED, 0.1, 0.4, 0.035, false);
      }
      const pulse = 0.5 + Math.sin(g.time * 14) * 0.5;
      this.tm.ironMat.emissive.setRGB(0.25 + pulse * 0.35, 0.02, 0.03);
      if (this.ironT <= 0) { this.ironT = 0; this.spirit = 30; this.ironCd = 10; this.syncVisuals(); g.callout('Bá Khí tan', 'Chiến Ý cần tích tụ lại', 'skill', this === g.player ? 'p' : 'b'); }
    }
    if (this.ironCd > 0) this.ironCd -= dt;
    if (this.parryArmed > 0) this.parryArmed -= dt;
    // Chiến Ý slowly cools when he stops fighting
    if (this.ironT <= 0 && this.state !== 'attack' && g.time - this.lastAtkEnd > 4) this.spirit = Math.max(0, this.spirit - dt * 1.5);
    // guard break: heavy blows, or any punch while iron-coated
    this.piercing = this.state === 'attack' && !!this.move && (GUARD_BREAK.has(this.move.id) || (this.ironT > 0 && !!this.move.martial));
    // greatcoat: damped spring driven by velocity & body twist (secondary motion)
    const sp = Math.hypot(this.vel.x, this.vel.z);
    const want = 0.05 + Math.min(0.9, sp * 0.06) + (this.grounded ? 0 : 0.4) + (this.state === 'attack' ? 0.15 : 0);
    this.coatVel += ((want - this.coatAng) * 60 - this.coatVel * 9) * dt;
    this.coatAng += this.coatVel * dt;
    this.tm.coatL.rotation.x = this.coatAng + Math.sin(g.time * 2.1) * 0.03;
    this.tm.coatR.rotation.x = this.coatAng * 0.92 + Math.sin(g.time * 2.1 + 1) * 0.03;
    this.tm.coatL.rotation.z = Math.min(0.4, this.coatAng * 0.25); this.tm.coatR.rotation.z = -Math.min(0.4, this.coatAng * 0.25);
    if (this.sprinting && Math.random() < dt * 7) { audio.stomp(); g.fx.dustPuff(this.pos, 3, DUST, 0.8); }
    if (this.state === 'move' && this.chargeAtk > 0.5 && Math.random() < dt * 30) {
      const f = this.tm.fistR.getWorldPosition(_c); const a = rnd(0, 6.28), r = rnd(0.8, 2);
      g.fx.glow.spawn(f.x + Math.cos(a) * r, f.y + rnd(-0.8, 0.8), f.z + Math.sin(a) * r, -Math.cos(a) * 6, 0, -Math.sin(a) * 6, 0.25, 0.05, this.chargeAtk > 1.2 ? RED : SEA, 0, 0.5, { kind: P_STREAK, hdr: 2.4 });
      if (this.chargeAtk > 1.2) g.post.warpKey('tqchg', f.clone(), 2, 1.6, 0.6, 0.1);
    }
    if (this.heldBall && (this.state !== 'attack' || this.move?.special !== 'bigCannon')) this.dropHeldBall();
    this.updateBalls(dt);
    this.updateWaves(dt);
    this.psy.update(dt, this.rockHit);
  }

  // ---------------- Ōgi: Ngân Hà Phá Thiên Quyền ----------------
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
    this.ultTargets = this.foesNear(this.pos, 3.5).filter(e => e.alive && (g.duel || this.distTo(e) < 16)).sort((a, b) => this.distTo(a) - this.distTo(b)).slice(0, 8);
    for (const e of this.ultTargets) if (e.kind !== 'boss') this.ultHold.take(e);
    const main = this.ultTargets[0];
    if (main) { const d = this.dirTo(main); this.yaw = Math.atan2(d.x, d.z); }
    this.ultRocks = this.psy.tear(this.pos, 10, 4.5); for (const r of this.ultRocks) { r.mode = 'hold'; r.tag = 9; }
    g.callout(...ULTIMATES.thietquyen, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Ngân Hà Phá Thiên Quyền');
    g.cineShot('tq_ult', this);
    g.say2(this, 'Nắm đấm này... chứa cả một đời bảo vệ biển cả!');
    audio.gong(); audio.charge(); g.flash(0.4);
    g.fx.runeCircle(() => this.pos, 2.0, RED, 4); g.post.shockAt(this.center(_c).clone(), 0.8, 1.2, 0.6);
  }
  override updateUlt(dt: number): Pose {
    const g = this.g; this.ultT += dt; const t = this.ultT;
    const T1 = 1.4, T2 = 1.85, T3 = 3.4, T4 = 4.2;
    const tg = this.ultTargets.filter((e) => e.alive);
    const main = tg[0] ?? null;
    const fw = this.facing(_v).clone();
    let pose: Pose = merge(torso(1.35, 0.3), { thighL: [-0.35, 0.05, 0.25], kneeL: [0.95, 0, 0], footL: [-0.5, 0, -0.2], thighR: [-0.1, -0.05, -0.26], kneeR: [1.1, 0, 0], footR: [-0.9, 0, 0.2], P: [0, -0.32, -0.08] }, { armR: [0.8, 0.5, -0.6], elbowR: [-2.3, 0, 0], handR: [0.3, 0, 0], armL: [-1.5, -0.3, 0.3], elbowL: [-0.4, 0, 0] });
    if (t < T1) {
      // Phase 1 — gather: the world holds its breath. Rocks rise, black-red lightning crawls into the fist.
      for (const e of tg) { const y = this.ultHold.height(e); if (y == null) continue; e.rig.setTarget(POSE_HELD); e.pos.y = y + Math.min(0.4, t * 0.3); }
      this.ultRocks.forEach((r, i) => { if (!r.alive) return; const a = i * 0.63 + t * 0.4; const rad = 2.5 + (i % 3) * 0.9; r.pos.set(this.pos.x + Math.cos(a) * rad, this.ultBaseY + 0.3 + Math.min(1, t / 1.2) * (0.8 + (i % 4) * 0.5), this.pos.z + Math.sin(a) * rad); });
      const f = this.tm.fistR.getWorldPosition(new THREE.Vector3());
      if (Math.random() < dt * 50) { const a = rnd(0, 6.28), r = rnd(1.5, 4); g.fx.glow.spawn(f.x + Math.cos(a) * r, f.y + rnd(-1.5, 1.5), f.z + Math.sin(a) * r, -Math.cos(a) * 9, 0, -Math.sin(a) * 9, 0.3, 0.06, Math.random() < 0.5 ? RED : WHITE, 0, 0.4, { kind: P_STREAK, hdr: 2.6 }); }
      if (Math.random() < dt * 14) this.redBolts(f, 1);
      g.post.warpKey('tqult', f.clone(), 2, 1.5 + t * 1.5, 0.9, 0.1);
      for (const tk of [0.4, 0.8, 1.2]) if (t >= tk && !this.fired.has('g' + tk)) { this.fired.add('g' + tk); g.fx.ring(this.pos, 2 + tk * 4, RED, 0.5); g.fx.crack(this.pos, 1 + tk * 2, RED); audio.stomp(); g.shake(0.2 + tk * 0.3); g.world.deform(this.pos.x, this.pos.z, 1 + tk * 2.5, 0.12, 3, 'ring'); }
    } else if (t < T2) {
      // Phase 2 — burst: one explosive step closes the distance; the punch is thrown.
      const k = (t - T1) / (T2 - T1);
      if (!this.fired.has('dash')) {
        this.fired.add('dash'); audio.dash(); audio.wind(1.4); g.cineShot('tq_ultEnd', this);
        const from = this.pos.clone();
        if (main && !g.tower) { const d = this.dirTo(main); this.pos.x = main.pos.x - d.x * 1.9; this.pos.z = main.pos.z - d.z * 1.9; this.collideTerrain(); }
        g.fx.dashLine(from, this.pos, this.theme); g.fx.crack(from, 2, RED); g.fx.dustPuff(from, 16, DUST, 2);
      }
      pose = k < 0.5 ? pose : merge(torso(-1.3, 0.6), { thighL: [-1.05, 0.05, 0.2], kneeL: [1.0, 0, 0], footL: [-0.05, 0, -0.15], thighR: [0.62, -0.05, -0.18], kneeR: [0.15, 0, 0], footR: [-0.75, 0, 0.15], P: [0, -0.26, 0.2] }, { armR: [-1.6, 0.12, -0.06], elbowR: [-0.03, 0, 0], handR: [0.15, 0, 0], armL: [0.35, -0.3, 0.5], elbowL: [-2.0, 0, 0] });
      if (k >= 0.5 && !this.fired.has('impact')) {
        this.fired.add('impact');
        if (!g.allyActing) g.enemyFreeze = false;
        this.resetUltHold();
        const f = this.tm.fistR.getWorldPosition(new THREE.Vector3());
        const L = this.groundPoint(this.pos.clone().addScaledVector(fw, 2));
        audio.boom(); audio.thunder(); audio.martialHit('huge'); audio.explode();
        g.flash(1); g.shake(1.8); g.hitstop(0.18); g.slowmo(0.15, 1.2); g.post.impactFrame(0.14, WHITE);
        g.post.shockAt(f.clone(), 2.2, 1.6, 1.0); g.post.punch(1, 0.5, f, g.camera);
        // the dome: an expanding white hemisphere of compressed air
        g.fx.sphereBurst(f, 3, WHITE, 0.3, 2.0, .57); g.fx.sphereBurst(L.clone().setY(L.y + 1), 9, 0xfff0e0, 0.9, 1.4, .69); g.fx.sphereBurst(L.clone().setY(L.y + 1), 6, RED, 0.6, 1.6, .65);
        g.fx.cvfx.machStrike(f, fw, 2.4, RED, WHITE); g.fx.pressureLines(f, fw, 30, WHITE, 3.2);
        g.fx.cvfx.tectonicSlam(L, 8, RED); g.fx.crack(L, 7, RED); g.fx.debris(L, 40); g.fx.lightning(L.clone(), 16, RED);
        for (let k2 = 1; k2 <= 5; k2++) g.fx.ring(L, 2.5 + k2 * 2.6, k2 % 2 ? WHITE : RED, 0.45 + k2 * 0.12);
        g.world.deform(L.x, L.z, 8, 1.0, 9, 'dent'); g.world.blast(L, 18, 24);
        this.redBolts(f, 10);
        for (const r of this.ultRocks) if (r.alive) { r.mode = 'fall'; r.t = 0; r.tag = 0; r.vel.copy(r.pos).sub(L).setY(0).normalize().multiplyScalar(this.g.combatRange(14, 22)).setY(this.g.combatRange(6, 12)); }
        this.flyRocks(L, 10);
        for (const e of tg) this.strike(e, g.duel ? 64 : e.kind === 'boss' ? 250 : 115, 16, 10, 'launch', this.dirTo(e), 'huge', 0.02, 0.3);
        this.waves.push({ c: L.clone(), r: 2, maxR: 14, speed: 18, hit: new Set(tg), dmg: 10, idx: 0 });
      }
    } else if (t < T3) {
      // Phase 3 — follow-through: fist extended, dust walls rolling outward
      pose = merge(torso(-1.3, 0.6), { thighL: [-1.05, 0.05, 0.2], kneeL: [1.0, 0, 0], thighR: [0.62, -0.05, -0.18], kneeR: [0.15, 0, 0], footR: [-0.75, 0, 0.15], P: [0, -0.26, 0.2] }, { armR: [-1.6, 0.12, -0.06], elbowR: [-0.03, 0, 0], armL: [0.35, -0.3, 0.5], elbowL: [-2.0, 0, 0] });
      const k = (t - T2) / (T3 - T2);
      if (Math.random() < dt * 60) { const a = rnd(0, 6.28), r = 3 + k * 12; g.fx.dust.spawn(this.pos.x + Math.cos(a) * r, this.ultBaseY + 0.1, this.pos.z + Math.sin(a) * r, Math.cos(a) * 6, rnd(2, 6), Math.sin(a) * 6, 1.0, rnd(0.12, 0.25), DUST, 6, 0.8); }
      if (k > 0.3 && !this.fired.has('ring2')) { this.fired.add('ring2'); g.fx.ring(this.pos, 16, WHITE, 0.8); audio.boom(); g.shake(0.6); }
    } else if (t < T4) {
      pose = merge(TQ_ST[1], torso(-0.2, 0.1));
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear();
      this.resetUltHold(); this.ultTargets = [];
      this.gainSpirit(25);
    }
    void grabbable; void holdable;
    return pose;
  }
}
