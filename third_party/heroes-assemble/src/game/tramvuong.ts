import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildTramVuong, type TramVuongModel } from './tramvuongModel';
import { TVST, TV_CHAINS, TV_COST, TV_HUD_SKILLS, TV_CHARGE, tramvuongLocomotion } from './tramvuongMoves';
import type { HitDef, MoveDef } from './moves';
import { THEMES, P_EMBER, rnd, type FxTheme } from './fx';
import { LimbRibbon } from './charVfx';
import { CutFx } from './vfx/cutFx';
import { merge, torso } from './poses';
import type { Pose } from './rig';
import { burn, CinematicHold } from './fighterUtil';
import { characterAudio } from './audio';
const audio = characterAudio('tramvuong');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Vector3();
const RED = 0xff3b22, EMB = 0xffa24a, WH = 0xffffff, DEEP = 0xb01020;
const POSE_PINNED: Pose = merge(torso(0, -0.25), { thighL: [-0.3, 0, 0.25], thighR: [-0.2, 0, -0.25], kneeL: [0.5, 0, 0], kneeR: [0.4, 0, 0], armR: [-0.4, 0.3, -0.9], armL: [-0.4, -0.3, 0.9], elbowR: [-0.7, 0, 0], elbowL: [-0.7, 0, 0], head: [0.3, 0, 0.1] });

type Kind = 'H' | 'V' | 'D1' | 'D2';
interface CutOpt { tele: number; width: number; dmg: number; layer: 'low' | 'full'; kb?: number; up?: number; react?: 'light' | 'heavy' | 'knock' | 'launch'; label?: string; col?: number; domain?: boolean }
interface Patch { pos: THREE.Vector3; t: number; life: number; tick: number }

/**
 * Trảm Vương — Quỷ Vương Đoạn Vật.
 *  The blade is never rendered. A cut is a *line in space* that exists first as a faint shimmer, then fires instantly:
 *  the screen tears, the floor scars, matter drifts apart, the victim shears. Cuts ignore guards (piercing).
 *  Close range → thin and deep; long range → wide and shallow. Fists burn at high Sát Khí.
 *  Lãnh Địa Đoạn Giới — a shrinking arena in which telegraphed cuts rain on the foe on a rhythm (low lines can be jumped,
 *  full lines must be left), and every blow Trảm Vương lands is followed by a free cut. Break it with 45 damage or leave the circle.
 */
export class TramVuong extends Player {
  tvm: TramVuongModel;
  cx: CutFx;
  ribbons: { R: LimbRibbon; L: LimbRibbon; FR: LimbRibbon };
  /** Sát Khí */
  sat = 30; private lastHitT = -9;
  patches: Patch[] = [];
  private sched: { t: number; fn: () => void }[] = [];
  private shears: { e: Target; t: number; s: number }[] = [];
  dom = { on: false, t: 0, life: 8.5, R: 10, c: new THREE.Vector3(), taken: 0, tick: 0, n: 0 };
  private ultHold = new CinematicHold();
  private zone = new THREE.Vector3(); private zoneR = 0;

  constructor(g: Game) {
    super(g);
    this.tvm = this.m as TramVuongModel;
    this.char = 'tramvuong';
    this.maxHp = 265; this.hp = 265;
    this.walkSpeed = 7.0; this.runSpeed = 10.2;
    this.radius = 0.55; this.height = 2.05;
    this.auraCols = [RED, EMB];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'tv_hoabao', skl: 'tv_vantram' };
    this.chargeTimes = { atk: 0.6, skl: 0.6 };
    this.hudSkills = TV_HUD_SKILLS;
    this.bladed = false;
    this.introQuote = 'Ngươi muốn chết nhanh, hay muốn ta kéo dài thêm một chút?';
    this.winQuotes = ['Yếu. Nhưng cũng đủ làm trò vui.', 'Ngươi đã bị cắt từ lúc ta bước vào.', 'Đừng nhìn xuống. Hãy tin rằng mình còn nguyên vẹn.'];
    this.cx = new CutFx(g.fx, p => this.floorAt(p));
    this.ribbons = {
      R: new LimbRibbon(g.scene, RED, EMB, g.fx.timeU, 0.3),
      L: new LimbRibbon(g.scene, RED, EMB, g.fx.timeU, 0.3),
      FR: new LimbRibbon(g.scene, DEEP, EMB, g.fx.timeU, 0.28),
    };
  }

  protected build(): HeroModel { return buildTramVuong(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return TVST[s] ?? TVST[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return tramvuongLocomotion(phase, speed01); }
  protected chargePose(): Pose { return TV_CHARGE; }
  override updateSpirit() { /* bare-handed */ }
  override applyStyle(s: number, force = false) { if (s === this.style && !force) return; this.style = s; }
  override get theme(): FxTheme { return THEMES.tramvuong; }
  override setVisible(v: boolean) {
    this.root.visible = v; this.m.spirit.visible = false;
    Object.values(this.ribbons).forEach(r => { r.mesh.visible = v; });
    if (!v) this.clearCuts();
  }
  get tier(): 0 | 1 | 2 { return this.dom.on || this.sat >= 75 ? 2 : this.sat >= 35 ? 1 : 0; }
  override get resource(): Resource { return { v: this.sat, max: 100, label: this.dom.on ? 'ĐOẠN GIỚI · SÁT KHÍ' : this.tier === 2 ? 'SÁT KHÍ · HỎA QUYỀN' : this.tier === 1 ? 'SÁT KHÍ · KHÁT MÁU' : 'SÁT KHÍ', color: this.tier === 2 ? '#ff7a3a' : '#ff3b22', hot: this.tier === 2 }; }
  override get statusText(): string | null {
    if (this.dom.on) return `Đoạn Giới ${Math.ceil(this.dom.life - this.dom.t)}s · đường cắt liên tục: tầng thấp nhảy qua, tầng cao rời khỏi đường · đánh vỡ (${Math.round(this.dom.taken)}/45)`;
    if (this.tier === 2) return 'Hỏa Quyền: mọi đòn bốc cháy · đường cắt rộng và sâu hơn';
    if (this.tier === 1) return 'Khát Máu: đường cắt rộng hơn, tăng sát thương';
    return null;
  }
  protected override moveSpeedMult(): number { return (this.tier >= 1 ? 1.05 : 1) * (this.dom.on ? 1.08 : 1); }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.resetUltHold(); this.ultTargets = [];
    this.sat = 30; this.lastHitT = this.g.time; this.dom.taken = 0;
    this.clearCuts();
  }
  private clearCuts() {
    for (const { e } of this.shears) {
      e.rig.body.position.x = 0;
      e.rig.body.rotation.z = 0;
    }
    this.shears.length = this.patches.length = this.sched.length = 0;
    this.dom.on = false; this.cx.clear();
  }
  gainSat(a: number) { const b = this.sat; this.sat = Math.min(100, this.sat + a); if (b < 35 && this.sat >= 35) this.g.fx.ring(this.pos, 2.6, RED, 0.4); if (b < 75 && this.sat >= 75) { this.g.callout('HỎA QUYỀN', 'Nắm đấm bốc cháy — nhiệt xé thịt', 'skill', this === this.g.player ? 'p' : 'b'); audio.charge(); this.g.fx.star(this.center(_c), EMB, 2.2, 0.14, 6); } this.lastHitT = this.g.time; }
  private later(sec: number, fn: () => void) { this.sched.push({ t: sec, fn }); }

  // ---------------------------------------------------------------- cuts
  /** endpoints of a cut of `kind` through `at`, oriented relative to the line me → at */
  private seg(at: THREE.Vector3, kind: Kind, len: number): [THREE.Vector3, THREE.Vector3] {
    const fw = _v.set(at.x - this.pos.x, 0, at.z - this.pos.z); if (fw.lengthSq() < 0.01) this.facing(fw); fw.normalize();
    const rt = _v2.set(-fw.z, 0, fw.x), h = len / 2, a = at.clone(), b = at.clone();
    if (kind === 'H') { a.addScaledVector(rt, -h); b.addScaledVector(rt, h); }
    else if (kind === 'V') { a.y -= h; b.y += h; }
    else { const s = kind === 'D1' ? 1 : -1; a.addScaledVector(rt, -h * 0.75 * s); a.y -= h * 0.75; b.addScaledVector(rt, h * 0.75 * s); b.y += h * 0.75; }
    return [a, b];
  }
  /** visual evidence only (the hit itself is dealt by the move): an instant cut through `e` */
  private markCut(e: Target | null, kind: Kind, len = 3.4, width = 0.5) {
    const at = e ? e.center(new THREE.Vector3()) : this.center(new THREE.Vector3()).addScaledVector(this.facing(_v), 2.6);
    const [a, b] = this.seg(at, kind, len);
    this.cx.cut(a, b, { tele: 0.01, width, col: RED, flat: false, scar: false });
    if (e) this.shear(e);
    if (kind !== 'V') this.cx.scar(a, b, RED, 6);
  }
  private shear(e: Target) { if (!this.shears.find((s) => s.e === e)) this.shears.push({ e, t: 0.2, s: this.g.combatRandom() < 0.5 ? 1 : -1 }); }

  /** a scheduled, telegraphed cut with its own hitbox: layer 'low' lies on the floor, 'full' spans the whole column */
  private zoneCut(a: THREE.Vector3, b: THREE.Vector3, o: CutOpt) {
    const center = a.clone().lerp(b, 0.5);
    this.cx.cut(a, b, {
      tele: o.tele, width: o.width, col: o.col ?? RED, flat: o.layer === 'low',
      fn: () => {
        if (!this.alive || (o.domain && !this.dom.on)) return;
        const g = this.g; g.shake(0.12); audio.swing(1.4);
        for (const e of this.foesNear(center, 3.5)) {
          if (!e.alive || e.state === 'ult' || (o.domain && !this.inDomain(e))) continue;
          if (o.layer === 'low' && e.pos.y - this.floorAt(e.pos) > 0.9) continue;
          const ab = _v.subVectors(b, a).setY(0), l2 = Math.max(1e-4, ab.lengthSq());
          const tt = THREE.MathUtils.clamp(((e.pos.x - a.x) * ab.x + (e.pos.z - a.z) * ab.z) / l2, 0, 1);
          if (Math.hypot(e.pos.x - (a.x + ab.x * tt), e.pos.z - (a.z + ab.z * tt)) > o.width + e.radius * 0.8) continue;
          if (e instanceof Player && e.state === 'dodge' && e.st < 0.26) continue;
          this.cutHit(e, o.dmg, o.kb ?? 3, o.up ?? 1, o.react ?? 'heavy', o.label);
        }
      },
    });
  }
  /** deal a cut's damage: guards do not apply (piercing), the victim shears for an instant */
  private cutHit(e: Target, dmg: number, kb: number, up: number, react: 'light' | 'heavy' | 'knock' | 'launch', label?: string) {
    const g = this.g, d = this.dirTo(e).clone();
    const mult = (this.tier >= 1 ? 1.15 : 1) * (this.dom.on ? 1.1 : 1);
    this.piercing = true; const ok = this.strike(e, Math.round(dmg * mult), kb, up, react, d, dmg >= 14 ? 'huge' : 'heavy', 0.05, 0.3, true); this.piercing = false;
    if (!ok) return false;
    this.shear(e); this.gainSat(2 + dmg * 0.25);
    g.fx.sparks(e.center(_c), 6, EMB, 8, 0.05); g.fx.debris(e.pos, 4, 0x2a1a1a);
    if (label) g.damageNumber(e.pos.clone().setY(e.pos.y + 2.5), 0, 'info', label);
    return true;
  }

  // ---------------------------------------------------------------- defence: Phản Trảm
  protected override tryCustomDefense(dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    if (this.state === 'attack' && this.move?.special === 'riposte' && this.mt >= 0.03 && this.mt <= 0.44 && !this.fired.has('rip')) {
      this.fired.add('rip');
      audio.clang(); audio.perfect(); g.hitstop(0.12); g.shake(0.5); g.flash(0.3); g.slowmo(0.3, 0.45);
      const c = this.center(_c).clone(), src = attacker && attacker.alive ? attacker : null;
      // the incoming attack is cut where it stands: line through the attacker (or the projectile's path)
      const at = src ? src.center(new THREE.Vector3()) : c.clone().addScaledVector(dir, -2.2);
      for (const k of ['D1', 'D2'] as Kind[]) { const [a, b] = this.seg(at, k, 3.8); this.cx.cut(a, b, { tele: 0.01, width: 0.55, col: WH, scar: false }); }
      g.post.impactFrame(0.07, RED); g.fx.sparks(at, 18, WH, 12, 0.07); g.fx.ring(this.pos, 3, RED, 0.3, 0.1);
      g.callout('PHẢN TRẢM!', fromProj ? 'Đòn tầm xa bị cắt đứt giữa không trung' : 'Đòn bị cắt — kẻ ra tay phải trả giá', 'perfect', this === g.player ? 'p' : 'b');
      if (src && !fromProj) { this.cutHit(src, 13, 4, 3, 'heavy', 'BỊ CẮT ĐÒN!'); if (src instanceof Player) src.recoil(dir.clone().negate().setY(0).normalize(), 0.5, 5); }
      this.gainSat(14); this.invulnT = 0.4; this.counterT = 1.6;
      return true;
    }
    return false;
  }
  override takeHit(dmg: number, dir: THREE.Vector3, big: boolean, src?: Parameters<Player['takeHit']>[3], kb = 0, up = 0, silent = false, fromProj = false, by?: Player): boolean {
    const ok = super.takeHit(dmg, dir, big, src, kb, up, silent, fromProj, by);
    if (ok && this.lastDmg > 0) {
      this.gainSat(Math.min(10, 3 + this.lastDmg * 0.4));
      if (this.dom.on) { this.dom.taken += this.lastDmg; if (this.dom.taken >= 45) this.endDomain(true); }
    }
    return ok;
  }
  protected override dodgePose(back: boolean, _k: number): Pose { return back ? merge(torso(0, -0.2), TVST[1]) : merge(torso(0, 0.7), TVST[3]); }
  protected override onDodgeStart() { this.g.fx.dustPuff(this.pos, 6, 0x6a5a52, 1); this.g.fx.ring(this.pos, 1.5, RED, 0.25, 0.08); }
  protected override onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.05; this.g.fx.ghost(this.root, DEEP, 0.2, 0.35); } }

  // ---------------------------------------------------------------- selection
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { this.airStep++; return 'tv_air1'; }
    if (this.counterT > 0) { this.counterT = 0; return 'tv_truy'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'tv_ap1';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'tv_phan';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = TV_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'tv_air2';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'tv_san';
    else { const r = this.intent(); id = r === 'fwd' ? 'tv_luoi' : r === 'back' ? 'tv_phanthien' : 'tv_tran'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['tv_tran', 'tv_luoi', 'tv_phanthien', 'tv_san'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  override startMove(id: string) {
    const cost = TV_COST[id] ?? 0, g = this.g;
    if (cost > 0 && this.sat < cost) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.3), 0, 'info', `CẦN ${cost} SÁT KHÍ`); return; }
    if (cost > 0) this.sat -= this.dom.on ? cost * 0.4 : cost;
    super.startMove(id);
  }
  protected override moveStarted(mv: MoveDef) {
    const g = this.g;
    if (mv.special === 'barrage') { audio.charge(); audio.voidDrone(); const o = this.hostile; this.zone.copy(o ? o.pos : this.pos.clone().addScaledVector(this.facing(_v), 6)); this.zoneR = 7 + this.tier; this.groundPoint(this.zone); g.fx.ring(this.zone, this.zoneR, RED, 0.9, 0.08); g.fx.ring(this.zone, this.zoneR * 0.6, EMB, 0.7, 0.1); }
    if (mv.special === 'flame') { audio.charge(); g.fx.chargeIn(this.pos, EMB, 4, 3); }
    if (mv.id === 'tv_hoabao') { audio.charge(); g.fx.chargeIn(this.pos, EMB, 6, 3.5); }
    if (mv.special === 'snipe' || mv.special === 'lattice') audio.wind(0.7);
    if (mv.special === 'riposte') { audio.charge(); }
  }

  // ---------------------------------------------------------------- move logic
  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, o = this.hostile, fw = this.facing(new THREE.Vector3());
    switch (mv.special) {
      case 'snipe': {
        if (t >= 0.16 && prevT < 0.16) {
          const tgt = o && this.distTo(o) < 13 ? o : null;
          const d = tgt ? this.distTo(tgt) : 5;
          const at = tgt ? tgt.pos.clone().addScaledVector(tgt.vel, 0.12).setY(tgt.pos.y + 1.05) : this.center(new THREE.Vector3()).addScaledVector(fw, 5);
          const kind: Kind = (['H', 'D1', 'D2', 'H'] as Kind[])[Math.floor(this.g.combatRandom() * 4)];
          const [a, b] = this.seg(at, kind, 4.2 + d * 0.45);
          const width = (0.32 + Math.max(0, d - 3) * 0.1) * (this.tier >= 1 ? 1.25 : 1);
          const dmg = THREE.MathUtils.clamp(15 - (d - 2) * 0.9, 8, 15);
          this.zoneCut(a, b, { tele: 0.14, width, dmg, layer: 'full', kb: 3, up: 2, react: 'heavy', label: d < 4 ? 'CẮT SÂU' : d > 8 ? 'CẮT RỘNG' : undefined });
          g.callout('TRẢM TỨC', d < 4 ? 'Mảnh và sâu' : 'Rộng và nông', 'skill', this === g.player ? 'p' : 'b');
          if (!tgt) this.cx.scar(this.groundPoint(a.clone()), this.groundPoint(b.clone()), RED, 6);
        }
        break;
      }
      case 'lattice': {
        if (t >= 0.3 && prevT < 0.3) this.castLattice(o);
        break;
      }
      case 'flame': {
        if (t >= 0.22 && t < 0.85) this.flameTick(t, dt, fw);
        break;
      }
      case 'pounce': {
        if (t >= 0.2 && prevT < 0.2) {
          const tgt = o && this.distTo(o) < 5.5 ? o : null;
          if (tgt) { this.markCut(tgt, 'D1', 4, 0.6); this.cutHit(tgt, 9, 5, 3, 'knock', 'XÉ QUA!'); g.post.shockAt(tgt.center(_c).clone(), 0.8, 1.3, 0.4); }
          g.fx.dashLine(this.pos.clone().addScaledVector(fw, -3), this.pos, this.theme);
        }
        break;
      }
      case 'barrage': {
        if (t < 0.55) { g.post.warpKey('tvch', this.zone.clone().setY(this.zone.y + 1), 1, this.zoneR * 0.5, 0.35 + t * 0.4, 0.1); if (Math.random() < dt * 40) { const a = rnd(0, 6.28), r = rnd(0, this.zoneR); g.fx.glow.spawn(this.zone.x + Math.cos(a) * r, this.zone.y + 0.1, this.zone.z + Math.sin(a) * r, 0, rnd(2, 5), 0, 0.5, 0.06, EMB, 0, 0, { kind: P_EMBER, hdr: 2.2 }); } }
        if (t >= 0.62 && prevT < 0.62) this.castBarrage();
        break;
      }
      case 'dive': {
        if (mv.id === 'tv_air2' && this.fired.has('land') && !this.fired.has('tvland')) {
          this.fired.add('tvland');
          const f = this.facing(new THREE.Vector3()), from = this.pos.clone().setY(this.floorAt()), to = from.clone().addScaledVector(f, 13);
          this.cx.fissure(from, f, 13);
          this.cx.cut(from.clone().setY(from.y + 0.2), to.clone().setY(to.y + 0.2), { tele: 0.01, width: 1.2, col: RED, flat: true, scar: false });
          g.post.cutLine(from.clone().setY(from.y + 1), to.clone().setY(to.y + 1), 0.5, 0.04);
          g.world.deform(from.x, from.z, 3, 0.5, 5, 'dent'); g.world.blast(from, 9, 12); g.fx.debris(from, 18, 0x2a1a1a);
          for (const e of this.foesNear(from, 2.5)) { if (!e.alive) continue; const rel = _v2.set(e.pos.x - from.x, 0, e.pos.z - from.z), al = rel.dot(f); if (al < -1 || al > 13.5) continue; if (Math.hypot(rel.x - f.x * al, rel.z - f.z * al) < 1.4 + e.radius) this.cutHit(e, 16, 6, 6, 'knock', 'ĐẤT BỊ XẺ!'); }
          g.callout('HẠ ĐOẠN', 'Mặt đất bị xẻ thành một khe dài', 'skill', this === g.player ? 'p' : 'b'); audio.boom(); g.shake(0.8);
        }
        break;
      }
    }
    // ambient: ember seams drip heat in hot tiers
    if (this.tier >= 2 && this.move?.martial && Math.random() < dt * 24) { const f = this.tvm.fistR.getWorldPosition(_c); g.fx.glow.spawn(f.x, f.y, f.z, rnd(-1, 1), rnd(1, 3), rnd(-1, 1), 0.3, 0.07, EMB, 0, 1, { kind: P_EMBER, hdr: 2.6 }); }
  }

  private predictPos(e: Target, lead = 0.3) { return e.pos.clone().addScaledVector(e.vel, lead); }
  /** Lưới Trảm: six cuts converge on the foe's predicted position; low ones lie on the floor and can be jumped */
  private castLattice(o: Target | null) {
    const g = this.g;
    const P = o && this.distTo(o) < 15 ? this.predictPos(o, 0.35) : this.pos.clone().addScaledVector(this.facing(_v), 6);
    this.groundPoint(P);
    g.callout('LƯỚI TRẢM', 'Sáu đường cắt đan chéo — tầng thấp nhảy qua, tầng cao rời khỏi đường', 'skill', this === g.player ? 'p' : 'b'); audio.implode();
    const n = 6, base = this.g.combatRandom() * 3;
    for (let i = 0; i < n; i++) {
      const ang = base + (i / n) * Math.PI, dx = Math.cos(ang), dz = Math.sin(ang), low = i % 3 === 0;
      const c = P.clone().add(_v.set(this.g.combatRange(-1.2, 1.2), 0, this.g.combatRange(-1.2, 1.2)));
      const y = low ? c.y + 0.25 : c.y + 1.15, L = 5.2;
      const a = new THREE.Vector3(c.x - dx * L, y, c.z - dz * L), b = new THREE.Vector3(c.x + dx * L, y, c.z + dz * L);
      this.later(i * 0.1, () => this.zoneCut(a, b, { tele: 0.55, width: (low ? 0.9 : 0.6) * (this.tier >= 1 ? 1.2 : 1), dmg: 6, layer: low ? 'low' : 'full', kb: 2, up: low ? 3 : 1, react: i === n - 1 ? 'knock' : 'heavy' }));
    }
  }
  /** Vạn Trảm: a dozen cuts of mixed layer rain across a wide zone, a vertical finale through the centre */
  private castBarrage() {
    const g = this.g, c = this.zone.clone(), R = this.zoneR;
    g.callout('VẠN TRẢM KHU VỰC', 'Đường cắt phủ kín vùng — thoát ra ngoài vòng hoặc né từng đường', 'ult', this === g.player ? 'p' : 'b');
    audio.implode(); g.post.impactFrame(0.07, RED); g.flash(0.5);
    const n = 12;
    for (let i = 0; i < n; i++) {
      const low = i % 3 !== 1, a0 = g.combatRange(0, 6.28), r0 = g.combatRange(0, R * 0.8), ang = g.combatRange(0, Math.PI);
      const mid = new THREE.Vector3(c.x + Math.cos(a0) * r0, c.y + (low ? 0.25 : 1.2), c.z + Math.sin(a0) * r0), L = g.combatRange(4, 6.5);
      const a = mid.clone().add(_v.set(-Math.cos(ang) * L, 0, -Math.sin(ang) * L)), b = mid.clone().add(_v.set(Math.cos(ang) * L, 0, Math.sin(ang) * L));
      this.later(0.05 + i * 0.07, () => this.zoneCut(a, b, { tele: 0.5, width: 0.75, dmg: 4.5, layer: low ? 'low' : 'full', kb: 1.5, up: 1 }));
    }
    this.later(0.05 + n * 0.07 + 0.2, () => {
      const top = c.clone().setY(c.y + 3), bot = c.clone().setY(c.y - 0.2);
      this.zoneCut(bot, top, { tele: 0.45, width: 2.2, dmg: 13, layer: 'full', kb: 7, up: 6, react: 'launch', label: 'ĐOẠN TUYỆT' });
      g.fx.ring(c, R * 0.5, RED, 0.6, 0.1);
    });
  }

  // ---------------------------------------------------------------- fire
  private flameTick(t: number, dt: number, fw: THREE.Vector3) {
    const g = this.g, hand = this.tvm.fistR.getWorldPosition(new THREE.Vector3()), sweep = (t - 0.22) / 0.63, ang = (sweep - 0.5) * 1.1;
    const dir = _v2.copy(fw).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
    for (let i = 0; i < 8; i++) { const sp = rnd(9, 16), sa = rnd(-0.14, 0.14), d2 = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), sa); g.fx.glow.spawn(hand.x, hand.y, hand.z, d2.x * sp, rnd(-0.5, 1.2), d2.z * sp, rnd(0.25, 0.5), rnd(0.1, 0.2), i % 3 ? EMB : 0xffe08a, 0, 1.2, { kind: P_EMBER, hdr: 2.8, heat: 1 }); }
    if (Math.random() < dt * 30) g.fx.dust.spawn(hand.x + dir.x * 3, hand.y, hand.z + dir.z * 3, dir.x * 4, rnd(1, 3), dir.z * 4, 0.6, 0.12, 0x2a1008, 4, 1);
    g.post.warpKey('tvflame', hand.clone().addScaledVector(dir, 3.2), 1, 3.8, 0.8, 0.1); g.shake(0.03);
    if (!this.fired.has('ft' + Math.floor(t * 8))) {
      this.fired.add('ft' + Math.floor(t * 8)); audio.wind(0.5);
      for (const e of this.foesNear(this.pos, 2.5)) {
        if (!e.alive || e.state === 'ult') continue;
        const rel = _c.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z), d = rel.length();
        if (d > 7 + e.radius || d < 0.2 || rel.normalize().dot(dir) < 0.84) continue;
        burn(g, this, e, g.duel ? 5 : 9, dir.clone(), 'THIÊU'); g.fx.sparks(e.center(_v), 4, EMB, 6, 0.06);
        if (this.g.combatRandom() < 0.5) this.patches.push({ pos: e.pos.clone().setY(this.floorAt(e.pos)), t: 0, life: 4, tick: 0 });
        this.gainSat(1.5);
      }
    }
    if (t >= 0.8 && !this.fired.has('fend')) { this.fired.add('fend'); this.patches.push({ pos: this.groundPoint(this.pos.clone().addScaledVector(dir, 4.5)), t: 0, life: 4, tick: 0 }); g.world.blast(this.pos.clone().addScaledVector(dir, 4), 8, 6); }
  }
  private updatePatches(dt: number) {
    const g = this.g;
    for (const p of this.patches) {
      p.t += dt; p.tick += dt;
      if (Math.random() < dt * 28) g.fx.glow.spawn(p.pos.x + rnd(-1.3, 1.3), p.pos.y + 0.1, p.pos.z + rnd(-1.3, 1.3), rnd(-0.5, 0.5), rnd(2, 5), rnd(-0.5, 0.5), rnd(0.4, 0.7), rnd(0.08, 0.16), Math.random() < 0.6 ? EMB : RED, 0, 0.5, { kind: P_EMBER, hdr: 2.4 });
      g.post.warpKey('tvpatch', p.pos.clone().setY(p.pos.y + 1), 1, 2.6, 0.5, 0.1);
      if (p.tick >= 0.5) { p.tick = 0; for (const e of this.foesNear(p.pos, 1.2)) if (e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 1.8 + e.radius && Math.abs(e.pos.y - p.pos.y) < 1.2) burn(g, this, e, g.duel ? 3 : 6, _v.set(0, 0, 1), 'CHÁY'); }
    }
    this.patches = this.patches.filter((p) => p.t < p.life);
  }
  private fireBurst(at: THREE.Vector3, R: number) {
    const g = this.g;
    g.fx.sphereBurst(at, R * 0.55, EMB, 0.35); g.fx.ring(at, R, EMB, 0.45, 0.1); g.fx.ring(at, R * 0.65, RED, 0.4, 0.1); g.fx.pillar(at.clone().setY(this.floorAt(at)), EMB, 0.7, R * 0.4, 12);
    g.fx.crack(this.groundPoint(at.clone()), R * 0.7, EMB); g.fx.debris(at, 14, 0x2a1008);
    g.post.shockAt(at.clone().setY(at.y + 0.6), 1.3, 1.5, 0.6); g.post.warpKey('tvboom', at.clone().setY(at.y + 1), 1, R * 1.3, 1, 0.5); g.post.impactFrame(0.06, EMB);
    for (let i = 0; i < 30; i++) { const a = rnd(0, 6.28), sp = rnd(5, 14); g.fx.glow.spawn(at.x, at.y + 0.3, at.z, Math.cos(a) * sp, rnd(2, 9), Math.sin(a) * sp, rnd(0.4, 0.8), rnd(0.08, 0.18), i % 3 ? EMB : 0xffe08a, 8, 0.5, { kind: P_EMBER, hdr: 2.8, heat: 1 }); }
    g.world.deform(at.x, at.z, R * 0.7, 0.35, 4, 'dent'); g.world.blast(at, R * 1.6, 14); audio.boom(); g.shake(0.8);
  }

  // ---------------------------------------------------------------- hit visuals
  protected override onHitVfx(h: HitDef) {
    const g = this.g, fw = this.facing(new THREE.Vector3()), o = this.hostile, fist = this.tvm.fistR.getWorldPosition(new THREE.Vector3());
    const foe = o && this.distTo(o) < 6 ? o : null, hot = this.tier >= 2;
    switch (h.vfx) {
      case 'punch': g.fx.cvfx.machStrike(fist, fw, h.sfx === 'heavy' ? 1.0 : 0.7, RED, WH); if (hot) g.fx.sparks(fist, 6, EMB, 8, 0.07); break;
      case 'kick': g.fx.cvfx.machStrike(this.tvm.footR.getWorldPosition(new THREE.Vector3()), fw, 0.9, RED, WH); g.fx.dustPuff(this.pos, 4, 0x6a5a52, 0.9); break;
      case 'cutH': this.markCut(foe, 'H', 4.2 + (this.tier ? 1 : 0), 0.5); g.post.shockAt((foe ? foe.center(_c) : fist).clone(), 0.6, 1.2, 0.35); g.world.deform(this.pos.x + fw.x * 2, this.pos.z + fw.z * 2, 1.6, 0.12, 2, 'dent'); break;
      case 'cutV': this.markCut(foe, 'V', 4.4, 0.55); g.post.shockAt((foe ? foe.center(_c) : fist).clone(), 0.8, 1.3, 0.4); g.fx.debris(foe ? foe.pos : this.pos, 6, 0x2a1a1a); break;
      case 'cutD': this.markCut(foe, 'D1', 5, 0.6); this.markCut(foe, 'D2', 4, 0.45); g.post.impactFrame(0.07, RED); g.post.shockAt((foe ? foe.center(_c) : fist).clone(), 1.0, 1.4, 0.5); break;
      case 'cutSpin': { const at = this.center(new THREE.Vector3()); for (const s of [-1, 1]) { const a = at.clone().add(_v2.set(-fw.z * s * 3.4, 0, fw.x * s * 3.4)); this.cx.cut(at.clone().setY(at.y - 0.1), a, { tele: 0.01, width: 0.5, col: RED, flat: true, scar: false }); } if (foe) this.shear(foe); g.fx.ring(this.pos, 3.6, RED, 0.25, 0.1); g.post.warpKey('tvspin', at, 1, 3.4, 0.5, 0.2); audio.wind(0.8); break; }
      case 'fire': { const at = (foe ? foe.center(new THREE.Vector3()) : fist.clone()); g.fx.sphereBurst(at, 0.9, EMB, 0.25); g.fx.sparks(at, 12, EMB, 9, 0.08); g.post.warpKey('tvfire', at, 1, 2.8, 0.8, 0.3); if (foe) this.patches.push({ pos: foe.pos.clone().setY(this.floorAt(foe.pos)), t: 0, life: 2.5, tick: 0 }); break; }
      case 'fireBurst': this.fireBurst(this.groundPoint(this.pos.clone().addScaledVector(fw, 1.6)), 4.4); this.patches.push({ pos: this.groundPoint(this.pos.clone().addScaledVector(fw, 2)), t: 0, life: 4, tick: 0 }); break;
    }
  }
  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, h?: HitDef) {
    const g = this.g;
    this.gainSat(Math.min(8, 2 + d * 0.3));
    if (this.tier >= 2 && this.move?.martial && !this.piercing && h && h.vfx !== 'fire' && h.vfx !== 'fireBurst' && !(this.move?.special === 'fire')) { burn(g, this, e, g.duel ? 2 : 4, dir, 'NHIỆT'); g.fx.sparks(e.center(_c), 6, EMB, 8, 0.06); }
    if (this.dom.on && this.inDomain(e) && !this.piercing && h) {
      // inside Đoạn Giới a cut follows every blow: the victim is "dismantled" a moment after being hit
      const k: Kind = (['H', 'V', 'D1', 'D2'] as Kind[])[Math.floor(this.g.combatRandom() * 4)];
      this.later(0.12, () => { if (e.alive && this.dom.on && this.inDomain(e)) { this.markCut(e, k, 4, 0.55); this.cutHit(e, 3, 1, 1, 'light', 'ĐOẠN GIỚI'); g.post.shockAt(e.center(_c).clone(), 0.5, 1.1, 0.3); } });
    }
    if (d >= 14) { g.fx.cvfx.exitBlowout(e.center(_c), dir, 0.9, RED); g.world.blast(e.pos, 9, 8); }
  }
  override threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    for (const p of this.cx.list) {
      if (p.struck) continue;
      const ab = _v.subVectors(p.b, p.a).setY(0), l2 = Math.max(1e-4, ab.lengthSq());
      const tt = THREE.MathUtils.clamp(((px.x - p.a.x) * ab.x + (px.z - p.a.z) * ab.z) / l2, 0, 1);
      if (Math.hypot(px.x - (p.a.x + ab.x * tt), px.z - (p.a.z + ab.z * tt)) < p.width + 0.9) best = Math.min(best, Math.max(0.03, p.tele - p.t));
    }
    return best;
  }

  protected override updateTrails(act: boolean) {
    const limbs = this.state === 'attack' && this.move?.limbs ? this.move.limbs : null, hot = this.tier >= 2;
    this.ribbons.R.setStyle(hot ? EMB : RED, WH, hot); this.ribbons.L.setStyle(hot ? EMB : RED, WH, hot); this.ribbons.FR.setStyle(DEEP, EMB, hot);
    const fw = this.facing(_v); _v2.set(-fw.z, 0.3, fw.x).normalize();
    const on = (k: 'R' | 'L' | 'FR') => (act && (!limbs || limbs.includes(k))) || this.state === 'ult';
    this.ribbons.R.push(this.tvm.fistR.getWorldPosition(_c), _v2, on('R'));
    this.ribbons.L.push(this.tvm.fistL.getWorldPosition(_c), _v2, on('L'));
    this.ribbons.FR.push(this.tvm.footR.getWorldPosition(_c), _v2, on('FR') && !!limbs);
  }

  // ---------------------------------------------------------------- per-frame
  protected override postUpdate(dt: number) {
    const g = this.g;
    if (!this.alive) { this.clearCuts(); return; }
    this.cx.update(dt);
    for (let i = this.sched.length - 1; i >= 0; i--) { const s = this.sched[i]; s.t -= dt; if (s.t <= 0) { this.sched.splice(i, 1); s.fn(); } }
    // victims "shear": a quick lateral offset of the body then a snap back
    for (let i = this.shears.length - 1; i >= 0; i--) {
      const s = this.shears[i]; s.t -= dt; const body = s.e.rig.body;
      if (body) { const k = Math.max(0, s.t / 0.2); body.rotation.z = Math.sin(k * 3.1) * 0.22 * s.s * (s.e === this.hostile ? 1 : 0.6); body.position.x = Math.sin(k * 3.1) * 0.1 * s.s; }
      if (s.t <= 0) { if (body) { body.rotation.z = 0; body.position.x = 0; } this.shears.splice(i, 1); }
    }
    const fast = this.dom.on ? 1.6 : this.tier >= 1 ? 1.2 : 1, dec = dt * fast - dt;
    if (dec > 0) for (const k of Object.keys(this.cds)) if (this.cds[k] > 0) this.cds[k] = Math.max(0, this.cds[k] - dec);
    if (g.time - this.lastHitT > 5 && !this.dom.on) this.sat = Math.max(0, this.sat - dt * 1.5);
    if (this.dom.on) this.sat = Math.min(100, this.sat + dt * 7);
    this.updatePatches(dt); this.updateDomain(dt);
    // heat: seams and eyes follow Sát Khí; sash whips with speed
    const heat = this.dom.on ? 2.6 : 0.6 + this.sat * 0.025;
    this.tvm.seamMat.emissiveIntensity = heat + Math.sin(g.time * 5) * 0.2; this.tvm.eyeMat.emissiveIntensity = 1 + this.tier * 0.8;
    const sp = Math.hypot(this.vel.x, this.vel.z); this.tvm.sash.rotation.x = 0.06 + Math.min(0.7, sp * 0.06) + Math.sin(g.time * 2.2) * 0.04;
    if (this.tier >= 2 && Math.random() < dt * 14) g.fx.glow.spawn(this.pos.x + rnd(-0.4, 0.4), this.pos.y + rnd(0.2, 2), this.pos.z + rnd(-0.4, 0.4), 0, rnd(1.5, 3.5), 0, 0.5, 0.06, EMB, 0, 0.5, { kind: P_EMBER, hdr: 2.2 });
    this.moodDim = this.dom.on ? 0.4 : 0; this.moodCol = RED; this.moodAmt = 0.55;
  }

  // ---------------------------------------------------------------- domain: Đoạn Giới
  private startDomain(c: THREE.Vector3) {
    const g = this.g, d = this.dom;
    d.on = true; d.t = 0; d.life = 8.5; d.R = 10; d.c.copy(c); d.taken = 0; d.tick = 0.9; d.n = 0;
    this.cx.setDomain(true, c, d.R);
    g.callout('LÃNH ĐỊA: ĐOẠN GIỚI', 'Đường cắt trút xuống theo nhịp — mọi đòn của hắn đều bị xé thêm một nhát', 'perfect', this === g.player ? 'p' : 'b');
    audio.voidDrone(); audio.boom(); g.shake(0.8);
  }
  endDomain(broken = false) {
    const g = this.g, d = this.dom; if (!d.on) return;
    d.on = false; this.cx.setDomain(false);
    g.fx.ring(d.c, d.R, broken ? WH : RED, 0.6, 0.1); audio.implode();
    if (broken) { g.callout('ĐOẠN GIỚI VỠ!', 'Lãnh địa bị phá — Sát Khí tan', 'perfect', this === g.player ? 'p' : 'b'); g.flash(0.4); g.shake(0.6); this.sat = Math.max(0, this.sat - 40); }
  }
  private inDomain(e: Target) {
    const { c, R } = this.dom;
    return Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < R && Math.abs(e.pos.y - c.y) < 3.5;
  }
  private updateDomain(dt: number) {
    const g = this.g, d = this.dom;
    if (!d.on) return;
    d.t += dt; d.R = 10 - 2.6 * Math.min(1, d.t / d.life);
    this.cx.setDomain(true, d.c, d.R);
    if (d.t >= d.life) { this.endDomain(); return; }
    const o = this.hostile;
    if (!o || !o.alive || o.state === 'ult' || g.inputLocked()) return;
    if (!this.inDomain(o)) return;
    // rhythm: the interval tightens as the domain ages. Aimed near (never exactly at) the foe's predicted position.
    d.tick -= dt;
    if (d.tick <= 0) {
      d.tick = Math.max(0.42, 0.85 - d.t * 0.07); d.n++;
      const P = this.predictPos(o, 0.3), low = d.n % 3 === 0, ang = this.g.combatRange(0, Math.PI);
      const off = _v.set(this.g.combatRange(-1.3, 1.3), 0, this.g.combatRange(-1.3, 1.3)), c = P.clone().add(off); this.groundPoint(c);
      const y = low ? c.y + 0.25 : c.y + 1.15, L = 6.5;
      const a = new THREE.Vector3(c.x - Math.cos(ang) * L, y, c.z - Math.sin(ang) * L), b = new THREE.Vector3(c.x + Math.cos(ang) * L, y, c.z + Math.sin(ang) * L);
      this.zoneCut(a, b, { tele: 0.55, width: low ? 0.95 : 0.65, dmg: 5, layer: low ? 'low' : 'full', kb: 1.5, up: 1, domain: true });
    }
    if (Math.random() < dt * 8) { const a = rnd(0, 6.28), r = rnd(2, d.R); this.cx.fx.dust.spawn(d.c.x + Math.cos(a) * r, d.c.y + 0.1, d.c.z + Math.sin(a) * r, 0, rnd(2, 5), 0, 0.8, 0.1, 0x3a1a1a, -2, 1); }
  }

  // ---------------------------------------------------------------- Ōgi: Lãnh Địa Đoạn Giới
  private resetUltHold() {
    for (const e of this.ultTargets) {
      const y = this.ultHold.height(e); if (y == null) continue;
      this.ultHold.release(e); e.rig.body.rotation.set(0, 0, 0);
      if (e.alive) { e.pos.y = y; e.grounded = Math.abs(e.pos.y - this.floorAt(e.pos)) < 0.08; }
    }
  }
  override startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.endDomain();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0); this.fired.clear();
    if (!g.tower && !g.allyActing) g.enemyFreeze = true;
    this.ultTargets = this.foesNear(this.pos, 3.5).filter((e) => e.alive && (g.duel || this.distTo(e) < 16)).sort((a, b) => this.distTo(a) - this.distTo(b)).slice(0, 6);
    for (const e of this.ultTargets) if (e.kind !== 'boss') this.ultHold.take(e);
    const main = this.ultTargets[0];
    if (main) { const d = this.dirTo(main); this.yaw = Math.atan2(d.x, d.z); }
    g.callout(...ULTIMATES.tramvuong, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Lãnh Địa. Đoạn Giới');
    g.cineShot('tv_ult', this);
    g.say2(this, 'Quỳ xuống. Và đếm xem ngươi bị cắt bao nhiêu nhát.');
    audio.gong(); audio.voidDrone(); g.flash(0.45);
    g.fx.runeCircle(() => this.pos, 2.2, RED, 5); g.fx.pillar(this.pos.clone(), RED, 1.2, 1.2, 16);
    g.post.shockAt(this.center(_c).clone(), 1.0, 1.4, 0.7);
  }
  override updateUlt(dt: number): Pose {
    const g = this.g; this.ultT += dt; const t = this.ultT;
    const T1 = 1.0, T2 = 2.0, T3 = 2.9, T4 = 3.7;
    const tg = this.ultTargets.filter((e) => e.alive), main = tg[0] ?? null;
    let pose: Pose = merge(torso(0, 0.1), TVST[1], { armR: [-1.0, 0.8, -0.1], elbowR: [-1.7, 0, 0], armL: [-1.0, -0.8, 0.1], elbowL: [-1.7, 0, 0] });
    const anchor = main ? main.pos.clone() : this.pos.clone().addScaledVector(this.facing(_v), 5);
    if (t < T1) {
      // I: the seal. Distance closes; the shell of cuts opens around both of them.
      if (!this.fired.has('u0') && t > 0.25) { this.fired.add('u0'); this.startDomain(this.groundPoint(this.pos.clone().lerp(anchor, 0.5))); g.slowmo(0.3, 0.5); g.post.impactFrame(0.06, RED); }
      if (main && !g.tower && this.ultHold.height(main) != null) { const tx = this.pos.x + Math.sin(this.yaw) * 3.0, tz = this.pos.z + Math.cos(this.yaw) * 3.0; main.pos.x += (tx - main.pos.x) * Math.min(1, 6 * dt); main.pos.z += (tz - main.pos.z) * Math.min(1, 6 * dt); }
      if (Math.random() < dt * 14) { const a = this.center(new THREE.Vector3()).add(_v.set(rnd(-6, 6), rnd(-1, 2), rnd(-6, 6))); const b = a.clone().add(_v2.set(rnd(-4, 4), rnd(-1, 3), rnd(-4, 4))); g.post.cutLine(a, b, 0.3, 0.02); }
      g.shake(0.05 + t * 0.12);
    } else if (t < T2) {
      // II: dismemberment barrage — ten fast cuts through the pinned foe from every angle
      pose = merge(torso(0.4, 0.3), TVST[3], { armR: [-1.4, -1.0, -0.1], elbowR: [-0.1, 0, 0], armL: [-1.4, 1.0, 0.1], elbowL: [-0.1, 0, 0] });
      const i = Math.floor((t - T1) / 0.1);
      if (i >= this.ultIdx && i < 10) {
        this.ultIdx = i + 1;
        const kinds: Kind[] = ['H', 'D1', 'V', 'D2', 'H'];
        for (const e of tg) {
          this.markCut(e, kinds[i % 5], 4.2, 0.5); g.fx.sparks(e.center(_c), 8, EMB, 11, 0.06);
          this.piercing = true; this.strike(e, g.duel ? 3.2 : 6, 0.2, 0, 'light', this.dirTo(e), 'heavy', 0.015, 0.2, true); this.piercing = false;
        }
        audio.swing(1.6); g.shake(0.18); g.post.shockAt(anchor.clone().setY(anchor.y + 1.3), 0.5, 1.1, 0.3);
      }
      for (const e of tg) { const y = this.ultHold.height(e); if (y == null) continue; e.pos.y += (y + 0.5 - e.pos.y) * Math.min(1, 6 * dt); e.grounded = false; e.rig.setTarget(POSE_PINNED); e.rig.body.rotation.z = Math.sin(t * 40) * 0.12; }
    } else if (t < T3) {
      // III: gathering heat. The world itself is cut: a single, long vertical fissure through the arena.
      pose = merge(torso(0, -0.3), TVST[1], { armR: [-2.9, 0.4, -0.2], elbowR: [-0.2, 0, 0], armL: [-2.3, -0.4, 0.2], elbowL: [-0.5, 0, 0] });
      if (!this.fired.has('u2')) { this.fired.add('u2'); g.cineShot('tv_ultEnd', this); audio.charge(); g.slowmo(0.25, 0.7); g.callout('ĐẠI PHÂN CẮT', 'Cả chiến trường bị xé làm đôi', 'ult', this === g.player ? 'p' : 'b'); }
      if (t > T3 - 0.5 && !this.fired.has('u3')) {
        this.fired.add('u3'); if (!g.allyActing) g.enemyFreeze = false; this.resetUltHold();
        const dir = this.facing(new THREE.Vector3()), mid = anchor.clone(), a = mid.clone().addScaledVector(dir, -16), b = mid.clone().addScaledVector(dir, 16);
        a.y = b.y = this.ultBaseY + 0.1;
        this.cx.fissure(a, dir, 32);
        this.cx.cut(a, b, { tele: 0.01, width: 1.6, col: RED, flat: true, scar: false });
        const top = mid.clone().setY(this.ultBaseY + 8), bot = mid.clone().setY(this.ultBaseY - 0.5);
        this.cx.cut(bot, top, { tele: 0.01, width: 2.4, col: WH, scar: false }); g.post.cutLine(bot, top, 0.7, 0.05); g.post.cutLine(a.clone().setY(a.y + 1), b.clone().setY(b.y + 1), 0.7, 0.04);
        audio.boom(); audio.thunder(); g.flash(1); g.shake(1.6); g.slowmo(0.16, 1.1); g.post.impactFrame(0.12, WH);
        for (let k = 0; k < 6; k++) { const at = mid.clone().addScaledVector(dir, (k - 2.5) * 5.5); g.world.deform(at.x, at.z, 3, 0.7, 6, 'dent'); g.world.blast(at, 8, 12); g.fx.debris(at, 10, 0x2a1008); }
        this.fireBurst(this.groundPoint(mid.clone()), 7.5);
        g.fx.pillar(mid.clone().setY(this.ultBaseY), EMB, 1.2, 2.4, 24); g.fx.pillar(mid.clone().setY(this.ultBaseY), RED, 1.4, 3.4, 22);
        for (const e of tg) { this.piercing = true; this.strike(e, g.duel ? 28 : e.kind === 'boss' ? 230 : 100, 9, 10, 'launch', this.dirTo(e), 'huge', 0.02, 0.3, true); this.piercing = false; }
        this.sat = 100;
      }
    } else if (t < T4) {
      pose = merge(torso(0, 0.5), TVST[3]);
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear(); this.resetUltHold(); this.ultTargets = [];
    }
    return pose;
  }
}
