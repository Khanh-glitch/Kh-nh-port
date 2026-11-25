import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Resource, type IncomingVerdict, type Target } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import type { HitDef, MoveDef, React } from './moves';
import type { Action } from './input';
import { buildCuongNham, type CuongNhamModel } from './cuongnhamModel';
import { CNT, CN_CHAINS, CN_HUD_SKILLS, CN_COST, cnLocomotion, CA_OVERHEAD, CA_SMASH, POSE_ROOT, L_ROOT } from './cuongnhamMoves';
import { merge, torso } from './poses';
import type { Pose } from './rig';
import { LavaFX } from './vfx/lavaFx';
import { CONTACT_MAGMA_ORB } from './vfx/remaster/look';
import { rnd, P_EMBER, ZV } from './fx';
import { characterAudio } from './audio';
const audio = characterAudio('cuongnham');
import { burn, takeUltTarget } from './fighterUtil';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const G = 24;
/** heavy moves burn straight through guards, parries and blocks */
const PIERCE = new Set(['l_hammer', 'l_blast', 'l_megafist', 'l_megapunch', 'l_vent', 'l_erupt', 'l_fissure', 'l_upper', 'l_counter', 'l_dive', 'l_lunge', 'l_shoulder', 'l_tide', 'l_meteor', 'l_magma']);
/** [t0, t1, scale, hand] — the arm swells while it strikes */
const INFLATE: Record<string, [number, number, number, 'R' | 'L' | 'B']> = {
  l_fist: [0.08, 0.5, 1.45, 'R'], l_elbow: [0.08, 0.46, 1.35, 'R'], l_hammer: [0.18, 0.7, 1.75, 'B'], l_blast: [0.1, 0.6, 1.4, 'B'], l_upper: [0.1, 0.55, 1.6, 'R'],
  l_megafist: [0.1, 0.85, 2.0, 'R'], l_megapunch: [0.1, 1.0, 2.25, 'R'], l_sweep: [0.1, 0.58, 1.6, 'R'], l_backhand: [0.08, 0.46, 1.4, 'R'], l_counter: [0.05, 0.7, 1.7, 'R'],
  l_airfist1: [0.05, 0.4, 1.4, 'R'], l_airfist2: [0.05, 0.44, 1.4, 'R'], l_dive: [0.0, 0.7, 1.6, 'B'], l_magma: [0.1, 0.6, 1.5, 'R'], l_fissure: [0.1, 0.8, 1.6, 'B'], l_erupt: [0.1, 1.9, 1.7, 'B'], l_meteor: [0.05, 0.9, 1.5, 'R'], l_vent: [0.1, 0.7, 1.3, 'B'],
};
const BASE_CRUST = new THREE.Color(0x2a1f23), MOLTEN = new THREE.Color(0xff5a14), LAVA_E = new THREE.Color(1.0, 0.3, 0.06);

interface Blob { mesh: THREE.Group; pos: THREE.Vector3; vel: THREE.Vector3; t: number; size: number; dmg: number; kind: 'orb' | 'meteor' | 'shard'; pool: boolean; sky?: boolean }
interface FistProj { mesh: THREE.Group; pos: THREE.Vector3; dir: THREE.Vector3; dist: number; hit: Set<Target>; poolAt: number; sky?: boolean; t: number; dur: number; tgt: THREE.Vector3; big: boolean }

/**
 * Cương Nham — "Hỏa Nham Tướng Quân". Nothing he does is quick and nothing he does is subtle.
 * Heat is the resource: it builds from combat itself, pays for the huge skills, and at 100 he ignites —
 * super-armour, unblockable blows and a molten body. His fists are lava; where they land the ground
 * becomes lava; and the lava keeps burning long after the blow.
 */
export class CuongNham extends Player {
  cm: CuongNhamModel;
  lava: LavaFX;
  heat = 25; overdriveT = 0; molten = 0; armS: [number, number] = [1, 1]; heatDmgT = 0;
  blobs: Blob[] = []; fists: FistProj[] = [];
  pending: { t: number; fn: () => void }[] = [];
  crustT = 0; crustHits = 0; shell: THREE.Mesh;
  eruptC: THREE.Vector3 | null = null; eruptT = 0;
  fissureLine: { a: THREE.Vector3; b: THREE.Vector3; t: number } | null = null;
  dripT = 0; ashT = 0; pierceHint: boolean | null = null; ultOpp: Target | null = null; ultArm = 0; ultN = 0;
  /** Set by the R art (Đại Phun Hỏa) while it runs: molten body level and right-arm scale. */
  artMolten = 0; artArm = 0;
  private baseMats: THREE.MeshToonMaterial[] = [];
  private lavaMats: THREE.MeshToonMaterial[] = [];

  constructor(g: Game) {
    super(g);
    this.cm = this.m as CuongNhamModel;
    this.char = 'cuongnham';
    this.maxHp = 320; this.hp = 320;
    this.walkSpeed = 5.6; this.runSpeed = 8.2;
    this.radius = 0.62; this.height = 2.2;
    this.auraCols = [0xff6a1a, 0xffc23a];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'l_megapunch', skl: 'l_erupt' };
    this.chargeTimes = { atk: 0.6, skl: 0.75 };
    this.hudSkills = CN_HUD_SKILLS;
    this.bladed = false;
    this.ultIntroT = 1.6;
    this.hurtDur = 0.3;
    this.introQuote = 'Chính nghĩa của ta nóng hơn bất cứ thứ gì ngươi từng chạm vào.';
    this.winQuotes = ['Tro tàn không cần lý do để tồn tại.', 'Cháy hết rồi. Chỉ còn lại ta.', 'Sức mạnh tuyệt đối không cần giải thích.'];
    this.lava = new LavaFX(g);
    this.shell = this.lava.shellMesh(1.45);
    const seen = new Set<THREE.Material>();
    for (const m of this.cm.crust) { const mt = m.material as THREE.MeshToonMaterial; if (!seen.has(mt)) { seen.add(mt); this.baseMats.push(mt); } }
    const seen2 = new Set<THREE.Material>();
    for (const m of this.cm.lava) { const mt = m.material as THREE.MeshToonMaterial; if (!seen2.has(mt)) { seen2.add(mt); this.lavaMats.push(mt); } }
  }
  protected build(): HeroModel { return buildCuongNham(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return CNT[s] ?? CNT[1]; }
  applyStyle(s: number) { this.style = s; }
  updateSpirit() { /* no spirit blade */ }
  get resource(): Resource {
    const od = this.overdriveT > 0;
    return { v: this.heat, max: 100, label: od ? 'BÙNG CHÁY' : 'NHIỆT', color: od ? '#ffe066' : this.heat > 70 ? '#ff7a1a' : '#e0481a', hot: od };
  }
  get statusText() {
    if (this.overdriveT > 0) return `${this.overdriveT.toFixed(1)}s · giáp cứng · xuyên phá`;
    if (this.crustT > 0) return 'GIÁP NHAM · phản nhiệt';
    return null;
  }
  get foe(): Target | null { return this.hostile; }

  reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.releaseUltTarget();
    this.heat = 25; this.overdriveT = 0; this.molten = 0; this.armS = [1, 1]; this.hyperArmor = false; this.piercing = false;
    for (const b of this.blobs) this.g.fx.removeObj(b.mesh);
    for (const f of this.fists) this.g.fx.removeObj(f.mesh);
    this.blobs = []; this.fists = []; this.pending = []; this.crustT = 0; this.eruptC = null; this.eruptT = 0; this.fissureLine = null;
    this.shell.visible = false; this.lava.clear();
  }

  override setVisible(v: boolean) {
    super.setVisible(v);
    if (!v) this.releaseUltTarget();
  }

  // ---------------- poses ----------------
  protected locoPose(phase: number, speed01: number): Pose { return cnLocomotion(phase, speed01); }
  protected airPose(): Pose { return merge(this.stance(1), this.vel.y > 0 ? { thighL: [-1.0, 0, 0.15], kneeL: [1.3, 0, 0], thighR: [-0.5, 0, -0.15], kneeR: [1.1, 0, 0] } : { thighL: [-0.5, 0, 0.3], kneeL: [0.6, 0, 0], thighR: [-0.3, 0, -0.3], kneeR: [0.5, 0, 0] }); }
  protected idlePose(): Pose {
    const t = this.g.time, b = Math.sin(t * 1.6) * 0.03;
    const base = this.stance(this.style);
    return { ...base, spine: [0.07 + b, 0, 0], chest: [0.07 - b, Math.sin(t * 0.7) * 0.04, 0], P: [0, -0.12 + b * 0.5, 0] };
  }
  protected chargePose(): Pose { return POSE_ROOT; }
  protected chargeFx(ready: boolean) {
    const g = this.g, p = this.hand(_v, 'R');
    g.fx.chargeIn(p.clone(), ready ? 0xffe066 : 0xff6a1a, 2, 2.2);
    if (Math.random() < 0.6) g.fx.glow.spawn(this.pos.x + rnd(-0.8, 0.8), 0.1, this.pos.z + rnd(-0.8, 0.8), 0, rnd(2, 5), 0, 0.7, 0.06, 0xff6a1a, 0, 0.5, { kind: P_EMBER, hdr: 2.4 });
    this.addHeat(g.realDt * 6);
  }

  // ---------------- heat ----------------
  addHeat(n: number) {
    if (this.overdriveT > 0) return;
    this.heat = Math.min(100, this.heat + n);
    if (this.heat >= 100) this.ignite();
  }
  private ignite() {
    const g = this.g;
    this.overdriveT = 8; this.heat = 100;
    g.callout('BÙNG CHÁY!', 'Cơ thể hóa dung nham — giáp cứng, đòn xuyên phá', 'perfect', this === g.player ? 'p' : 'b');
    g.flash(0.6); g.shake(0.8); g.hitstop(0.1); g.slowmo(0.4, 0.45);
    this.lava.heatDome(this.pos, 5.5, 0.6);
    audio.boom(); audio.thunder();
  }
  private canPay(id: string) { return this.overdriveT > 0 || this.heat >= (CN_COST[id] ?? 0); }

  // ---------------- selection ----------------
  selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = CN_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'l_counter'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.4 || this.sprinting) return 'l_shoulder';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'l_crust';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = CN_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'l_meteor';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'l_tide';
    else { const r = this.intent(); id = r === 'fwd' ? 'l_fissure' : r === 'back' ? 'l_vent' : 'l_magma'; }
    if ((this.cds[id] || 0) > 0 || !this.canPay(id)) {
      if (!this.grounded) return null;
      const alt = ['l_magma', 'l_fissure', 'l_vent', 'l_tide'].find((k) => (this.cds[k] || 0) <= 0 && this.canPay(k));
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  tryAction(a: Action): boolean {
    const g = this.g;
    if (a === 'skl') {
      const id = this.selectSkill();
      if (id && !this.canPay(id)) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.8), 0, 'info', 'THIẾU NHIỆT'); return true; }
    }
    return super.tryAction(a);
  }

  // ---------------- defence: obsidian shell ----------------
  protected onIncomingHit(dmg: number, dir: THREE.Vector3): IncomingVerdict {
    const g = this.g;
    if (this.state === 'ult' || this.crustT <= 0) return 'none';
    this.crustHits--;
    const c = this.pos.clone().setY(this.pos.y + 1.3).addScaledVector(dir, -0.9);
    this.lava.fistHit(c, dir.clone().negate(), 0.8);
    g.hitstop(0.07); g.shake(0.35); audio.clang(); audio.clang();
    g.damageNumber(this.pos.clone().setY(this.pos.y + 3), 0, 'info', 'GIÁP NHAM CHẶN');
    const o = this.hostile;
    if (o) { burn(g, this, o, Math.max(5, Math.round(dmg * 0.35)), dir, 'PHẢN NHIỆT'); o.recoil(dir, 0.35, 6); }
    if (this.crustHits <= 0) {
      this.crustT = 0.01;
      this.lava.heatDome(this.pos, 3.2, 0.4);
      if (o && this.distTo(o) < 3.4) this.hitFoe(o, 8, 7, 3, 'knock', this.dirTo(o).clone(), 'heavy', 0.08, 0.5, true);
    }
    return 'parry';
  }

  // ---------------- striking ----------------
  strike(e: Target, dmg: number, kb: number, up: number, react: React, dir: THREE.Vector3, sfx: 'light' | 'heavy' | 'huge', stop: number, shake: number, fromProj = false, hDef?: HitDef, contactFx = 0): boolean {
    const od = this.overdriveT > 0;
    this.piercing = od || (this.pierceHint ?? (this.move ? PIERCE.has(this.move.id) : false));
    const ok = super.strike(e, od ? Math.round(dmg * 1.2) : dmg, kb, up, react, dir, sfx, stop, shake, fromProj, hDef, contactFx);
    this.piercing = false;
    if (ok) this.addHeat(3 + dmg * 0.08);
    return ok;
  }
  private hitFoe(e: Target, dmg: number, kb: number, up: number, react: React, dir: THREE.Vector3, sfx: 'light' | 'heavy' | 'huge', stop: number, shake: number, pierce = true, contactFx = 0) {
    this.pierceHint = pierce;
    const r = this.strike(e, dmg, kb, up, react, dir, sfx, stop, shake, false, undefined, contactFx);
    this.pierceHint = null;
    return r;
  }
  private hand(out: THREE.Vector3, which: 'L' | 'R' = 'R') { return (which === 'R' ? this.m.rig.j.handR : this.m.rig.j.handL).getWorldPosition(out); }

  protected hitFx(h: HitDef) {
    const g = this.g, fx = g.fx, lava = this.lava, th = this.theme, fw = this.facing();
    const power = Math.min(1.4, (h.sfx === 'huge' ? 1.0 : h.sfx === 'heavy' ? 0.7 : 0.4) + h.dmg / 60);
    const front = this.pos.clone().addScaledVector(fw, Math.min(h.range * 0.8, 3.4)).setY(this.pos.y + 1.2);
    switch (h.vfx) {
      case 'fist':
        lava.fistHit(front, fw, power); fx.scorch(this.groundPoint(front.clone()), 0.7, th.main); audio.swing(1.3); audio.thrust(0.15, 0.15); break;
      case 'hammer': {
        const c = this.groundPoint(this.pos.clone().addScaledVector(fw, 2.6));
        lava.splash(c, 1.2); lava.addPool(c.x, c.z, 1.5, 4.5, false, c.y); fx.crack(c, 3.2, th.main); fx.crack(c, 2.2, th.accent);
        g.world.deform(c.x, c.z, 2.8, 0.3, 2.5, 'dent'); g.post.shockAt(c.clone().setY(c.y + 0.4), 0.8, 1.2, 0.5);
        this.slabs(c, 8, 2.6); audio.stomp(); audio.boom(); break;
      }
      case 'upper': {
        const c = this.groundPoint(this.pos.clone().addScaledVector(fw, 2.2));
        lava.column(c, 0.9, 6, 0.55); lava.fistHit(front.clone().setY(this.pos.y + 1.8), fw, power); lava.addPool(c.x, c.z, 1.1, 3.5, false, c.y);
        audio.boom(); break;
      }
      case 'sweep': {
        for (let i = 0; i < 22; i++) { const a = rnd(-1.4, 1.4), s = rnd(5, 11); const d = _v2.copy(fw).applyAxisAngle(new THREE.Vector3(0, 1, 0), a); fx.glow.spawn(this.pos.x + d.x, this.pos.y + rnd(0.6, 1.6), this.pos.z + d.z, d.x * s, rnd(0, 3), d.z * s, rnd(0.4, 0.8), rnd(0.06, 0.12), i % 3 ? th.main : th.accent, 6, 0.8, { kind: P_EMBER, hdr: 2.5, heat: 0.7 }); }
        g.post.warpKey('sweepw', this.pos.clone().setY(this.pos.y + 1.2), 1, 3.6, 1, 0.3); fx.ring(this.pos, 4.6, th.main, 0.3, 0.12); audio.swing(1.5); audio.wind(0.4); break;
      }
      case 'blast': {
        lava.heatDome(this.pos, 5.2, 0.55);
        for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28 + this.g.combatRange(0, 1); lava.addPool(this.pos.x + Math.cos(a) * 3.1, this.pos.z + Math.sin(a) * 3.1, 0.9, 3.2, false, this.floorAt()); }
        lava.splash(this.pos.clone().setY(this.floorAt() + 0.4), 1.4); audio.boom(); audio.thunder(); break;
      }
      case 'vent': {
        lava.heatDome(this.pos, 6, 0.7);
        for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28 + this.g.combatRange(0, 0.5); const to = new THREE.Vector3(this.pos.x + Math.cos(a) * this.g.combatRange(3.5, 5.6), this.pos.y, this.pos.z + Math.sin(a) * this.g.combatRange(3.5, 5.6)); this.groundPoint(to); g.world.collide(to, 0.1); this.lob(this.pos.clone().setY(this.pos.y + 1.6), to, 0.7, 0.55, 5, 'shard', true); }
        audio.boom(); audio.wind(0.8);
        if (this.overdriveT <= 0) this.heat = Math.max(0, this.heat - 5);
        break;
      }
      case 'mega': {
        const c = this.groundPoint(this.pos.clone().addScaledVector(fw, 3.4));
        lava.heatDome(c, 4.8, 0.6); lava.fistHit(front, fw, 1.4); lava.addPool(c.x, c.z, 2.3, 6, false, c.y);
        fx.crack(c, 4.5, th.main); fx.crack(c, 3, th.accent); g.world.deform(c.x, c.z, 4.2, 0.45, 3.5, 'dent'); g.world.deform(c.x, c.z, 12, 0.3, 0.9, 'ring');
        this.slabs(c, 12, 3.4); g.post.impactFrame(0.08, th.impact); g.post.punch(0.9, 0.7, c.clone().setY(c.y + 1), g.camera); g.flash(0.5);
        audio.boom(); audio.thunder(); break;
      }
      case 'none': break;
      default: audio.swing(1);
    }
  }
  /** a ring of obsidian slabs thrown up around a point */
  private slabs(c: THREE.Vector3, n: number, R: number) {
    const fx = this.g.fx;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + this.g.combatRange(-0.2, 0.2), rr = R * this.g.combatRange(0.7, 1.1);
      randDebris(fx, new THREE.Vector3(c.x + Math.cos(a) * rr, c.y + 0.1, c.z + Math.sin(a) * rr), a);
    }
  }
  protected dashHitFx(e: Target) {
    const c = e.center();
    this.lava.fistHit(c, this.facing(), 1.1); this.g.post.warpKey('dashhaze', c, 1, 2.6, 1, 0.3); audio.boom();
  }
  protected dashEndFx(from: THREE.Vector3, to: THREE.Vector3) {
    const g = this.g;
    g.fx.dashLine(from, to, this.theme, 1.0);
    const n = Math.max(2, Math.floor(from.distanceTo(to) / 2.4));
    for (let i = 0; i <= n; i++) { const p = from.clone().lerp(to, i / n); this.lava.addPool(p.x, p.z, 0.9, 3.4, i === n, this.floorAt(p)); }
    this.lava.splash(this.pos.clone().setY(this.floorAt() + 0.4), 0.9);
  }

  // ---------------- moves ----------------
  protected moveStarted(mv: MoveDef) {
    const g = this.g;
    const cost = CN_COST[mv.id] ?? 0;
    if (cost > 0 && !this.canPay(mv.id)) {
      this.cds[mv.id] = 0; this.endMove();
      audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.8), 0, 'info', 'THIẾU NHIỆT');
      return;
    }
    if (cost > 0 && this.overdriveT <= 0) this.heat -= cost;
    if (mv.special === 'mega' || mv.special === 'fistshot' || mv.special === 'erupt') audio.charge();
    if (mv.special === 'molten' || mv.special === 'tide') audio.wind(0.5);
  }
  protected moveTick(mv: MoveDef, t: number) {
    const g = this.g, th = this.theme, fw = this.facing(), o = this.foe;
    // arms swell while striking
    const inf = INFLATE[mv.id];
    if (inf) {
      const on = t >= inf[0] && t <= inf[1];
      if (on) { if (inf[3] !== 'L') this.armS[0] = Math.max(this.armS[0], inf[2] * Math.min(1, (t - inf[0]) / 0.12 + 0.3)); if (inf[3] !== 'R') this.armS[1] = Math.max(this.armS[1], inf[2] * Math.min(1, (t - inf[0]) / 0.12 + 0.3)); }
    }
    switch (mv.special) {
      case 'fistshot':
        if (t >= 0.42 && !this.fired.has('fs')) {
          this.fired.add('fs');
          const dir = o ? this.dirTo(o).clone() : fw.clone();
          this.fireFist(this.hand(_v).clone().setY(this.pos.y + 1.5), dir);
          g.shake(0.7); g.speedLines(0.4); this.vel.addScaledVector(dir, -3);
        }
        break;
      case 'magma':
        for (let i = 0; i < 3; i++) if (t >= 0.3 + i * 0.12 && !this.fired.has('m' + i)) {
          this.fired.add('m' + i);
          const base = o ? o.pos.clone() : this.pos.clone().addScaledVector(fw, 8);
          const lead = o ? _v.copy(o.vel).multiplyScalar(0.6) : _v.set(0, 0, 0);
          const to = this.groundPoint(base.add(lead).add(new THREE.Vector3(this.g.combatRange(-1, 1) * (i ? 2.2 : 0.2), 0, this.g.combatRange(-1, 1) * (i ? 2.2 : 0.2))));
          g.world.collide(to, 0.1);
          const from = this.hand(_v2).clone();
          const tau = THREE.MathUtils.clamp(from.distanceTo(to) / 12, 0.6, 1.15);
          this.lob(from, to, tau, 0.85, 14, 'orb', true);
          this.lava.telegraph(to, 1.7, tau);
          g.speedLines(0.2); audio.swing(1.1); audio.thrust(0.2, 0.2);
        }
        break;
      case 'fissure':
        if (t >= 0.3 && !this.fired.has('fi')) { this.fired.add('fi'); this.castFissure(); }
        break;
      case 'meteors':
        if (t >= 0.3 && !this.fired.has('me')) { this.fired.add('me'); this.castMeteors(); }
        break;
      case 'crust':
        if (t >= 0.2 && !this.fired.has('cr')) {
          this.fired.add('cr'); this.crustT = 2.4; this.crustHits = 2;
          g.fx.ring(this.pos, 2.6, th.main, 0.3, 0.1); this.lava.splash(this.pos.clone().setY(this.floorAt() + 0.4), 0.7); g.shake(0.3); audio.clang();
        }
        break;
      case 'tide':
        if (t >= 0.2 && t < 0.62) {
          if (!this.fired.has('tr' + Math.floor(t / 0.12))) { this.fired.add('tr' + Math.floor(t / 0.12)); this.lava.addPool(this.pos.x, this.pos.z, 1.15, 3.6, false, this.floorAt()); }
          g.speedLines(0.3);
        }
        if (t >= 0.64 && !this.fired.has('tend')) {
          this.fired.add('tend');
          this.lava.heatDome(this.pos, 4, 0.5); this.lava.splash(this.pos.clone().setY(this.floorAt() + 0.4), 1.3);
          if (o && this.distTo(o) < 3.4) this.hitFoe(o, 10, 8, 4, 'knock', this.dirTo(o).clone(), 'heavy', 0.1, 0.6);
        }
        break;
      case 'erupt':
        if (t >= 0.55 && !this.fired.has('et')) {
          this.fired.add('et');
          const at = o ? o.pos.clone() : this.pos.clone().addScaledVector(fw, 6);
          this.eruptC = this.lava.telegraph(at, 4.4, 0.95, () => (o && o.alive ? o.pos : null)); this.eruptT = 0.95;
          g.damageNumber(at.clone().setY(at.y + 2.8), 0, 'info', 'PHUN TRÀO!'); g.post.warpKey('eruptc', at.clone().setY(at.y + 1), 1, 5, 0.6, 0.5);
          audio.charge();
        }
        if (t >= 0.55 && t < 1.5 && Math.random() < 0.5) g.shake(0.05);
        if (t >= 1.5 && !this.fired.has('ei')) { this.fired.add('ei'); this.eruption(); }
        break;
      case 'dive':
        if (this.fired.has('land') && !this.fired.has('land2')) {
          this.fired.add('land2');
          this.lava.splash(this.pos.clone().setY(this.floorAt() + 0.4), 1.5); this.lava.addPool(this.pos.x, this.pos.z, 1.9, 5, true, this.floorAt()); this.lava.heatDome(this.pos, 4.2, 0.5);
          g.world.deform(this.pos.x, this.pos.z, 3.4, 0.4, 3, 'dent'); this.slabs(this.pos, 10, 3);
        }
        break;
      default:
    }
  }

  // ---------------- molten matter in flight ----------------
  /** a lobbed blob that lands exactly on `to` after `tau` seconds */
  private lob(from: THREE.Vector3, to: THREE.Vector3, tau: number, size: number, dmg: number, kind: Blob['kind'], pool: boolean, sky = false) {
    const mesh = this.lava.blobMesh(size, 1);
    const vel = new THREE.Vector3((to.x - from.x) / tau, 0, (to.z - from.z) / tau);
    vel.y = (to.y - from.y + 0.5 * G * tau * tau) / tau;
    mesh.position.copy(from);
    this.blobs.push({ mesh, pos: from.clone(), vel, t: 0, size, dmg, kind, pool, sky });
  }
  private explodeBlob(b: Blob) {
    const g = this.g;
    const c = this.groundPoint(b.pos.clone());
    const big = b.kind === 'meteor', orb = b.kind === 'orb';
    this.lava.splash(new THREE.Vector3(b.pos.x, Math.max(c.y + 0.2, b.pos.y), b.pos.z), b.size * (big ? 1.8 : 1.2));
    if (b.pool) this.lava.addPool(c.x, c.z, 1.15 * b.size * (big ? 1.6 : 1.2), big ? 5 : 4, true, c.y);
    if (big) { this.lava.heatDome(c, 3.2, 0.4); g.world.deform(c.x, c.z, 2.6, 0.3, 2.4, 'dent'); g.shake(0.4); }
    if (orb) g.fx.magmaOrb(c, b.vel, b.size);
    const R = (big ? 2.4 : 1.7) * b.size + 0.4;
    for (const e of this.foes) {
      if (!e.alive) continue;
      if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < R + e.radius && Math.abs(e.pos.y - c.y) < 2) this.hitFoe(e, b.dmg, big ? 7 : 5, big ? 6 : 3, big ? 'knock' : 'heavy', this.dirTo(e).clone(), big ? 'huge' : 'heavy', 0.08, 0.5, true, orb ? CONTACT_MAGMA_ORB : 0);
    }
    this.g.fx.removeObj(b.mesh);
    this.blobs.splice(this.blobs.indexOf(b), 1);
  }
  private tickBlobs(dt: number) {
    const g = this.g;
    for (const b of [...this.blobs]) {
      if (dt > 0) {
        b.t += dt; b.vel.y -= G * dt; b.pos.addScaledVector(b.vel, dt);
        b.mesh.position.copy(b.pos); b.mesh.rotation.x += dt * 3; b.mesh.rotation.z += dt * 2;
        // clear trajectory: a molten ribbon + dripping droplets + smoke behind every blob
        for (let i = 0; i < 2; i++) g.fx.glow.spawn(b.pos.x + rnd(-0.2, 0.2), b.pos.y + rnd(-0.2, 0.2), b.pos.z + rnd(-0.2, 0.2), -b.vel.x * 0.1, rnd(-1, 1), -b.vel.z * 0.1, rnd(0.25, 0.5), rnd(0.06, 0.1) * b.size + 0.03, Math.random() < 0.5 ? 0xff6a1a : 0xffc23a, 6, 0.8, { kind: P_EMBER, hdr: 2.4, heat: 0.6 });
        if (Math.random() < 0.7) g.fx.dust.spawn(b.pos.x, b.pos.y, b.pos.z, rnd(-0.4, 0.4), rnd(0.2, 1), rnd(-0.4, 0.4), rnd(0.6, 1.0), rnd(0.12, 0.2) * b.size + 0.05, Math.random() < 0.5 ? 0x2a2224 : 0x4a3a34, -0.4, 1);
        if (Math.random() < 0.3) g.fx.light(b.pos, 0xff6a1a, 6 + b.size * 4, 0.12, 6);
      }
      let hit = false;
      if (!b.sky) for (const e of this.foes) { if (e.alive && Math.hypot(e.pos.x - b.pos.x, e.pos.z - b.pos.z) < e.radius + 0.8 * b.size && b.pos.y > e.pos.y && b.pos.y < e.pos.y + e.height + 0.3) hit = true; }
      if (hit || b.pos.y <= this.floorAt(b.pos) + 0.22 * b.size || b.t > 4 || (!g.tower && Math.hypot(b.pos.x, b.pos.z) > 40)) this.explodeBlob(b);
    }
  }

  /** the giant magma fist: a slow, heavy projectile that paves its path with lava */
  private fireFist(from: THREE.Vector3, dir: THREE.Vector3) {
    const mesh = this.lava.fistMesh();
    mesh.quaternion.setFromUnitVectors(ZV, dir); mesh.scale.setScalar(1.25); mesh.position.copy(from);
    this.fists.push({ mesh, pos: from.clone(), dir: dir.clone(), dist: 0, hit: new Set(), poolAt: 2, t: 0, dur: 0, tgt: from.clone(), big: false });
    this.lava.fistHit(from, dir, 1.0); this.g.post.shockAt(from, 0.8, 1.2, 0.5); audio.boom(); audio.swing(1.6);
  }
  private fistBurst(f: FistProj, size: number) {
    const c = new THREE.Vector3(f.pos.x, this.floorAt(f.pos), f.pos.z);
    this.lava.splash(new THREE.Vector3(f.pos.x, Math.max(c.y + 0.3, f.pos.y), f.pos.z), size); this.lava.heatDome(c, 2.6 + size * 1.6, 0.5);
    this.lava.addPool(c.x, c.z, 1.3 + size, 5, true, c.y);
    this.g.fx.removeObj(f.mesh); this.fists.splice(this.fists.indexOf(f), 1);
  }
  private tickFists(dt: number) {
    const g = this.g;
    for (const f of [...this.fists]) {
      if (dt <= 0) continue;
      if (f.sky) {
        f.t += dt;
        const k = Math.min(1, f.t / f.dur), e = k * k;
        f.pos.set(f.tgt.x, f.tgt.y + 28 * (1 - e) + 0.8 * e, f.tgt.z);
        f.mesh.position.copy(f.pos);
        for (let i = 0; i < 3; i++) g.fx.glow.spawn(f.pos.x + rnd(-1, 1), f.pos.y + rnd(0, 4), f.pos.z + rnd(-1, 1), 0, rnd(-6, 0), 0, 0.4, 0.09, Math.random() < 0.5 ? 0xff6a1a : 0xffc23a, 0, 0.5, { kind: P_EMBER, hdr: 2.5 });
        g.fx.dust.spawn(f.pos.x, f.pos.y + 2, f.pos.z, 0, 3, 0, 0.8, 0.3, 0x2a2224, -0.3, 1);
        g.post.warpKey('skyfist', f.pos.clone().setY(Math.max(f.tgt.y + 1, f.pos.y)), 1, 3, 0.9, 0.12);
        if (k >= 1) {
          const big = f.big, c = f.tgt.clone();
          this.lava.splash(c.clone().setY(c.y + 0.3), big ? 3 : 1.5); this.lava.addPool(c.x, c.z, big ? 5.5 : 1.8, big ? 9 : 5, true, c.y);
          this.lava.heatDome(c, big ? 8 : 3.2, big ? 0.8 : 0.4);
          g.world.deform(c.x, c.z, big ? 6 : 2.6, big ? 0.6 : 0.3, 4, 'dent'); g.shake(big ? 1.2 : 0.5); g.fx.crack(c, big ? 6 : 3, 0xff6a1a); this.slabs(c, big ? 16 : 6, big ? 5 : 2.2);
          audio.boom(); if (big) audio.thunder();
          const o = this.ultOpp;
          if (o && Math.hypot(o.pos.x - c.x, o.pos.z - c.z) < (big ? 6.5 : 2.6) + o.radius) {
            if (big) { this.releaseUltTarget(); this.hitFoe(o, 70, 11, 14, 'launch', this.facing().clone(), 'huge', 0.04, 0.5); g.post.impactFrame(0.12, this.theme.impact); g.flash(1); g.slowmo(0.2, 1.2); g.post.punch(1.2, 1, c.clone().setY(c.y + 1), g.camera); }
            else this.hitFoe(o, 7, 0, 0, 'light', this.dirTo(o).clone(), 'heavy', 0.04, 0.4);
          }
          g.fx.removeObj(f.mesh); this.fists.splice(this.fists.indexOf(f), 1);
        }
        continue;
      }
      f.pos.addScaledVector(f.dir, 15.5 * dt); f.dist += 15.5 * dt;
      f.mesh.position.copy(f.pos); f.mesh.rotation.z += dt * 0.5;
      for (let i = 0; i < 3; i++) g.fx.glow.spawn(f.pos.x - f.dir.x * rnd(0, 2.5) + rnd(-0.5, 0.5), f.pos.y + rnd(-0.5, 0.6), f.pos.z - f.dir.z * rnd(0, 2.5) + rnd(-0.5, 0.5), -f.dir.x * 2, rnd(0, 2), -f.dir.z * 2, rnd(0.4, 0.8), rnd(0.06, 0.12), Math.random() < 0.5 ? 0xff6a1a : 0xffc23a, 4, 0.8, { kind: P_EMBER, hdr: 2.5, heat: 0.7 });
      g.fx.dust.spawn(f.pos.x - f.dir.x * 2.5, f.pos.y + 0.3, f.pos.z - f.dir.z * 2.5, rnd(-0.5, 0.5), rnd(0.5, 1.5), rnd(-0.5, 0.5), 1.0, 0.3, 0x2a2224, -0.4, 1);
      g.post.warpKey('fistw', f.pos, 1, 3, 0.9, 0.12);
      if (Math.random() < 0.4) g.fx.light(f.pos, 0xff6a1a, 18, 0.12, 9);
      if (f.dist >= f.poolAt) { f.poolAt += 2.6; this.lava.addPool(f.pos.x, f.pos.z, 1.15, 3.6, false, this.floorAt(f.pos)); g.fx.scorch(new THREE.Vector3(f.pos.x, this.floorAt(f.pos), f.pos.z), 1.2, 0xff6a1a); }
      for (const e of this.foes) {
        if (!e.alive || f.hit.has(e)) continue;
        if (Math.hypot(e.pos.x - f.pos.x, e.pos.z - f.pos.z) < 1.7 + e.radius && Math.abs(e.pos.y - f.pos.y) < 2.4) {
          f.hit.add(e);
          this.hitFoe(e, 24, 11, 4, 'knock', f.dir.clone(), 'huge', 0.14, 0.9, true);
          this.fistBurst(f, 1.6); break;
        }
      }
      if (this.fists.includes(f) && (f.dist >= 16 || (!g.tower && Math.hypot(f.pos.x, f.pos.z) > g.world.limit + 1))) this.fistBurst(f, 1.0);
    }
  }

  // ---------------- terrain skills ----------------
  private castFissure() {
    const g = this.g, o = this.foe, fw = this.facing();
    const dir = o ? this.dirTo(o).clone() : fw.clone();
    const L = o ? THREE.MathUtils.clamp(this.distTo(o) + 3, 8, 13.5) : 12;
    const a = this.pos.clone().addScaledVector(dir, 1.6), b = this.pos.clone().addScaledVector(dir, L);
    this.fissureLine = { a, b, t: 0.6 };
    const n = 8;
    g.shake(0.6); audio.boom(); audio.stomp();
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n, p = this.groundPoint(a.clone().lerp(b, s));
      this.later(s * 0.5, () => {
        this.lava.column(p, 0.75, 5.2, 0.5); this.lava.addPool(p.x, p.z, 1.2, 4.2, i % 2 === 0, p.y);
        g.fx.crack(p, 2.4, 0xff6a1a); g.world.deform(p.x, p.z, 2, 0.28, 1.6, 'dent'); g.post.shockAt(p.clone().setY(p.y + 0.4), 0.35, 0.8, 0.3); g.shake(0.1);
        const e = this.foe;
        if (e && !this.fired.has('fh') && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 1.7 + e.radius && Math.abs(e.pos.y - p.y) < 1.6) {
          this.fired.add('fh'); this.hitFoe(e, 15, 3, 11, 'launch', dir.clone(), 'heavy', 0.1, 0.7, true);
        }
      });
    }
  }
  private castMeteors() {
    const g = this.g, o = this.foe;
    const base = o ? o.pos.clone() : this.pos.clone().addScaledVector(this.facing(), 7);
    g.damageNumber(base.clone().setY(base.y + 3), 0, 'info', 'THIÊN HỎA!'); audio.charge();
    for (let i = 0; i < 5; i++) {
      const T = i === 0 ? base.clone().add(_v.copy(o ? o.vel : _v.set(0, 0, 0)).multiplyScalar(0.5)).setY(0) : base.clone().add(new THREE.Vector3(this.g.combatRange(-3.4, 3.4), 0, this.g.combatRange(-3.4, 3.4))).setY(0);
      this.groundPoint(T.setY(base.y)); g.world.collide(T, 0.1);
      this.later(i * 0.17, () => {
        const tau = 0.9;
        this.lava.telegraph(T, 2.2, tau);
        const from = T.clone().add(new THREE.Vector3(this.g.combatRange(-9, 9), 24, this.g.combatRange(-9, 9)));
        this.lob(from, T, tau, 1.15, 13, 'meteor', true, true);
      });
    }
  }
  private eruption() {
    const g = this.g, th = this.theme;
    const c = this.eruptC ? this.eruptC.clone() : null;
    this.eruptC = null; this.eruptT = 0;
    if (!c) return;
    this.groundPoint(c);
    const R = 4.4;
    this.lava.column(c, 2.5, 12, 1.3); this.lava.heatDome(c, 9, 0.8); this.lava.splash(c.clone().setY(c.y + 0.4), 2.4);
    this.lava.addPool(c.x, c.z, R + 0.4, 7.5, true, c.y);
    g.world.deform(c.x, c.z, R + 1.6, 0.55, 4, 'dent'); g.world.deform(c.x, c.z, 16, 0.4, 1, 'ring'); g.world.tint(c.x, c.z, R + 2.5, 0x1a0c08, 0.9, 0.03);
    g.fx.crack(c, 6, 0xff6a1a); g.fx.crack(c, 4, 0xffc23a); this.slabs(c, 16, R);
    g.post.impactFrame(0.1, th.impact); g.flash(0.8); g.shake(1.2); g.slowmo(0.28, 0.7); g.post.punch(1.0, 0.8, c.clone().setY(c.y + 1), g.camera);
    audio.boom(); audio.thunder(); audio.explode(2.2);
    for (const e of this.foes) {
      if (!e.alive) continue;
      if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < R + e.radius && Math.abs(e.pos.y - c.y) < 2.4) this.hitFoe(e, 36, 5, 14, 'launch', this.dirTo(e).clone(), 'huge', 0.18, 1.0, true);
    }
    // fallout: molten bombs thrown high that come down around the crater
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.28 + this.g.combatRange(-0.3, 0.3), rr = this.g.combatRange(3.5, 8);
      const to = new THREE.Vector3(c.x + Math.cos(a) * rr, c.y, c.z + Math.sin(a) * rr);
      g.world.collide(to, 0.1);
      this.later(0.25 + i * 0.07, () => { this.lob(c.clone().setY(c.y + 2.5), to, this.g.combatRange(1.0, 1.4), 0.7, 7, 'shard', true); this.lava.telegraph(to, 1.4, 1.0); });
    }
  }
  later(sec: number, fn: () => void) { this.pending.push({ t: sec, fn }); }

  // ---------------- threats the AI / perfect-dodge can read ----------------
  threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    for (const b of this.blobs) {
      // landing prediction
      const disc = b.vel.y * b.vel.y + 2 * G * (b.pos.y - this.floorAt(b.pos));
      const tl = (b.vel.y + Math.sqrt(Math.max(0, disc))) / G;
      const lx = b.pos.x + b.vel.x * tl, lz = b.pos.z + b.vel.z * tl;
      if (Math.hypot(px.x - lx, px.z - lz) < 2.4 * b.size + 0.6) best = Math.min(best, Math.max(0.05, tl));
    }
    for (const f of this.fists) {
      if (f.sky) { if (Math.hypot(px.x - f.tgt.x, px.z - f.tgt.z) < 3) best = Math.min(best, Math.max(0.05, f.dur - f.t)); continue; }
      const rx = px.x - f.pos.x, rz = px.z - f.pos.z, along = rx * f.dir.x + rz * f.dir.z;
      if (along < 0) continue;
      if (Math.hypot(rx - f.dir.x * along, rz - f.dir.z * along) < 2.4) best = Math.min(best, along / 15.5);
    }
    if (this.eruptC && this.eruptT > 0 && Math.hypot(px.x - this.eruptC.x, px.z - this.eruptC.z) < 5.2) best = Math.min(best, Math.max(0.05, this.eruptT - 0.05));
    if (this.fissureLine) {
      const { a, b } = this.fissureLine, ab = _v.copy(b).sub(a), L = ab.length(); ab.divideScalar(L || 1);
      const rx = px.x - a.x, rz = px.z - a.z, along = rx * ab.x + rz * ab.z;
      if (along > 0 && along < L && Math.hypot(rx - ab.x * along, rz - ab.z * along) < 2.2) best = Math.min(best, 0.12);
    }
    return best;
  }

  // ---------------- per-frame ----------------
  update(dt: number) {
    super.update(dt);
    this.tickWorld(dt);
  }
  private tickWorld(dt: number) {
    const g = this.g;
    const o = this.foe;
    this.eruptT = Math.max(0, this.eruptT - dt);
    if (this.fissureLine) { this.fissureLine.t -= dt; if (this.fissureLine.t <= 0) this.fissureLine = null; }
    for (let i = this.pending.length - 1; i >= 0; i--) { const p = this.pending[i]; p.t -= dt; if (p.t <= 0) { this.pending.splice(i, 1); p.fn(); } }
    this.tickBlobs(dt); this.tickFists(dt);
    this.lava.update(dt);
    // heat economy
    if (dt > 0 && this.state !== 'dead' && this.state !== 'ult' && !this.frozen) {
      if (this.overdriveT > 0) {
        this.overdriveT -= dt; this.heat = Math.max(0, (this.overdriveT / 8) * 100);
        if (this.overdriveT <= 0) { this.heat = 20; g.damageNumber(this.pos.clone().setY(this.pos.y + 3), 0, 'info', 'NGUỘI'); this.lava.splash(this.pos.clone().setY(this.floorAt() + 0.3), 0.8); }
      } else if (o && this.distTo(o) < 16) this.addHeat(dt * 1.7);
      else this.heat = Math.max(0, this.heat - dt * 1.5);
    }
    this.hyperArmor = this.overdriveT > 0;
    // lava burns whoever stands in it (never staggers)
    this.heatDmgT -= dt;
    if (o && o.state !== 'ult' && !o.frozen && dt > 0) {
      const pool = this.lava.poolAt(o.pos, o.radius * 0.4);
      if (pool) {
        if (o.state === 'move') { const k = Math.max(0, 1 - 4 * dt); o.vel.x *= k; o.vel.z *= k; }
        if (this.heatDmgT <= 0) { this.heatDmgT = 0.45; burn(g, this, o, 3, _v.set(0, 0, 0).setY(0), 'NÓNG'); g.fx.sparks(o.center(_v2), 5, 0xff6a1a, 6, 0.07); }
      }
    }
    // molten body
    const attacking = this.state === 'attack' && !!this.move;
    const wantMolten = this.artMolten > 0 ? Math.max(this.artMolten, 0.35) : this.overdriveT > 0 ? 1 : this.state === 'ult' ? 1 : attacking && (this.move!.special === 'molten' || this.move!.special === 'tide') ? 1 : attacking ? 0.5 : this.crustT > 0 ? 0.2 : this.heat * 0.004;
    this.molten += (wantMolten - this.molten) * Math.min(1, dt * (wantMolten > this.molten ? 9 : 2.5) + 0.001);
    this.updateBody(dt);
    // shell
    if (this.crustT > 0) {
      this.crustT -= dt;
      this.shell.visible = true; this.shell.position.set(this.pos.x, this.pos.y + 1.25, this.pos.z); this.shell.rotation.y += dt * 0.6;
      this.shell.scale.setScalar(0.8 + 0.2 * Math.min(1, (2.4 - this.crustT) * 8) + Math.sin(g.time * 8) * 0.01);
      if (this.crustT <= 0) { this.shell.visible = false; this.lava.splash(this.pos.clone().setY(1), 0.7); }
    } else this.shell.visible = false;
  }

  private updateBody(dt: number) {
    const g = this.g, cm = this.cm, t = g.time;
    // arms: ease toward 1 unless something this frame asked for more
    for (const k of [0, 1] as const) {
      const wantS = this.state === 'ult' ? this.ultArm || 1 : k === 0 ? Math.max(this.armS[k], this.artArm) : this.armS[k];
      const cur = (k === 0 ? cm.rig.j.armR : cm.rig.j.armL).scale.x;
      const nv = cur + (wantS - cur) * Math.min(1, dt * (wantS > cur ? 22 : 7) + 0.001);
      (k === 0 ? cm.rig.j.armR : cm.rig.j.armL).scale.setScalar(nv);
      this.armS[k] = Math.max(1, this.armS[k] - dt * 3.5);
    }
    // crust → magma, fissures breathe with heat
    const mo = this.molten, heatN = this.heat / 100;
    for (const mt of this.baseMats) { mt.color.copy(BASE_CRUST).lerp(MOLTEN, mo * 0.85); mt.emissive.copy(LAVA_E).multiplyScalar(mo * 1.2); }
    const flick = 0.85 + Math.sin(t * 9) * 0.1 + Math.sin(t * 23) * 0.05;
    for (const mt of this.lavaMats) { mt.emissive.copy(LAVA_E).multiplyScalar((0.55 + heatN * 1.1 + mo * 0.9) * flick); mt.color.setRGB(1, 0.42 + mo * 0.4, 0.1 + mo * 0.3); }
    for (const e of cm.eyes) { const mt = e.material as THREE.MeshToonMaterial; mt.emissive.setRGB(1, 0.6, 0.15).multiplyScalar(0.9 + mo * 1.2); }
    cm.coat.forEach((c, i) => { const sp = Math.hypot(this.vel.x, this.vel.z); c.rotation.x = 0.1 + Math.min(0.7, sp * 0.07) + Math.sin(t * 2.4 + i) * 0.05; c.rotation.z = (i ? -1 : 1) * (0.05 + Math.sin(t * 1.7 + i * 2) * 0.03); });
    this.m.aura.userData.noGhost = true;
    // embers, ash, drips, haze, light
    if (dt <= 0 || this.state === 'dead') return;
    this.ashT -= dt; this.dripT -= dt;
    const hot = Math.max(mo, heatN * 0.6);
    if (this.ashT <= 0 && hot > 0.12) {
      this.ashT = 0.09 / (0.4 + hot);
      g.fx.glow.spawn(this.pos.x + rnd(-0.7, 0.7), this.pos.y + rnd(0.2, 2.2), this.pos.z + rnd(-0.7, 0.7), rnd(-0.3, 0.3), rnd(1, 2.4), rnd(-0.3, 0.3), rnd(0.8, 1.5), rnd(0.04, 0.07), Math.random() < 0.5 ? 0xff6a1a : 0xffc23a, 0, 0.6, { kind: P_EMBER, hdr: 2.4, heat: 0.6 });
      if (Math.random() < 0.5) g.fx.dust.spawn(this.pos.x + rnd(-0.6, 0.6), this.pos.y + rnd(1, 2.4), this.pos.z + rnd(-0.6, 0.6), rnd(-0.3, 0.3), rnd(0.8, 1.8), rnd(-0.3, 0.3), rnd(1.2, 2), rnd(0.14, 0.24), Math.random() < 0.5 ? 0x2a2224 : 0x4a3a34, -0.4, 0.8);
    }
    if (this.dripT <= 0 && mo > 0.3) {
      this.dripT = 0.07;
      const j = [cm.rig.j.handR, cm.rig.j.handL, cm.rig.j.elbowR, cm.rig.j.elbowL, cm.rig.j.chest][Math.floor(Math.random() * 5)];
      const p = j.getWorldPosition(_v);
      g.fx.glow.spawn(p.x, p.y, p.z, rnd(-0.3, 0.3), rnd(-0.5, 0.3), rnd(-0.3, 0.3), rnd(0.5, 0.9), rnd(0.05, 0.09), 0xff8a2a, 14, 0.3, { kind: P_EMBER, hdr: 2.5, heat: 0.7 });
    }
    if (hot > 0.25) g.post.warpKey('cnhaze', this.pos.clone().setY(this.pos.y + 1.4), 1, 2.4 + hot, 0.35 + hot * 0.5);
    if (hot > 0.3 && Math.random() < dt * 8) g.fx.light(this.pos.clone().setY(this.pos.y + 1.4), 0xff6a1a, 6 + hot * 8, 0.18, 8);
  }

  // ---------------- Ōgi: Địa Hỏa Thiên Băng ----------------
  private releaseUltTarget() {
    if (this.ultOpp) this.ultOpp.frozen = false;
    this.ultOpp = null;
  }
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear(); this.ultN = 0; this.ultArm = 1;
    this.applyStyle(3);
    const o = this.cinematicTarget();
    this.ultOpp = takeUltTarget(o);
    if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); }
    g.callout(...ULTIMATES.cuongnham, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Địa Hỏa Thiên Băng');
    g.cineShot('cnUlt', this);
    g.say2(this, 'Bầu trời này sẽ rơi xuống. Và nó sẽ nóng hơn mặt trời.');
    audio.gong(); audio.charge(); g.flash(0.4);
    this.lava.heatDome(this.pos, 6, 0.8);
  }
  updateUlt(dt: number): Pose {
    const g = this.g, th = this.theme, o = this.ultOpp;
    this.ultT += dt;
    const t = this.ultT;
    const T1 = 1.7, TF = T1 + 1.3, TL = T1 + 1.95, END = TL + 1.2;
    let pose: Pose = merge(torso(0, -0.2), L_ROOT, CA_OVERHEAD);
    if (t < T1) {
      this.ultArm = 1 + Math.min(1, t / 1.0) * 1.2;
      g.post.warpKey('ulthaze', this.pos.clone().setY(this.ultBaseY + 2), 1, 8, 0.6 + t * 0.3, 0.15);
      const want = Math.floor(t / 0.16);
      while (this.ultN < want && this.ultN < 10) {
        const a = this.g.combatRange(0, 6.28), rr = this.g.combatRange(3.5, 9);
        const p = new THREE.Vector3(this.pos.x + Math.cos(a) * rr, this.ultBaseY, this.pos.z + Math.sin(a) * rr);
        g.world.collide(p, 0.1);
        this.lava.addPool(p.x, p.z, rnd(1.2, 2.2), 12, true, p.y); this.lava.column(p, 0.8, 5, 0.6); g.fx.crack(p, 3.5, 0xff6a1a); g.shake(0.2);
        this.ultN++;
      }
      if (t > 0.5 && !this.fired.has('u1')) { this.fired.add('u1'); g.flash(0.5); audio.boom(); g.post.punch(0.7, 0.5, this.pos.clone().setY(this.ultBaseY + 2), g.camera); }
      if (t > 1.2 && !this.fired.has('u2')) { this.fired.add('u2'); g.flash(0.6); audio.thunder(); this.lava.heatDome(this.pos, 7, 0.7); }
      if (Math.random() < 0.7) g.fx.chargeIn(this.pos.clone().setY(this.pos.y + 1.6), Math.random() < 0.5 ? 0xff6a1a : 0xffc23a, 4, 5);
    } else if (t < END) {
      this.ultArm = 2.4;
      pose = t > TL ? merge(torso(0, 0.5), L_ROOT, CA_SMASH) : merge(torso(0, -0.15), L_ROOT, CA_OVERHEAD);
      if (!this.fired.has('cam') && t > T1) { this.fired.add('cam'); g.cineShot('cnUltEnd', this); g.flash(0.9); g.post.impactFrame(0.07, th.impact); audio.thunder(); }
      // a rain of fists: each telegraphed, each landing on the frozen target
      if (o && t >= T1) {
        const n = Math.floor((t - T1) / 0.2);
        while (this.ultIdx <= n && this.ultIdx < 6 && t < TF) {
          this.ultIdx++;
          const tgt = this.groundPoint(o.pos.clone().add(new THREE.Vector3(this.g.combatRange(-2.6, 2.6), 0, this.g.combatRange(-2.6, 2.6))));
          g.world.collide(tgt, 0.1);
          this.spawnSkyFist(tgt, 0.62, false);
        }
        if (t >= TF && !this.fired.has('big')) { this.fired.add('big'); this.spawnSkyFist(o.pos.clone().setY(this.ultBaseY + 0), 0.65, true); g.damageNumber(o.pos.clone().setY(this.ultBaseY + 3.4), 0, 'info', 'THIÊN BĂNG!'); }
      }
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear(); this.ultArm = 0;
      this.releaseUltTarget();
      this.heat = 40;
    }
    return pose;
  }
  private spawnSkyFist(tgt: THREE.Vector3, dur: number, big: boolean) {
    const mesh = this.lava.fistMesh();
    mesh.scale.setScalar(big ? 3.4 : 1.7); mesh.quaternion.setFromUnitVectors(ZV, _v.set(0, -1, 0));
    mesh.position.set(tgt.x, tgt.y + 28, tgt.z);
    this.fists.push({ mesh, pos: new THREE.Vector3(tgt.x, tgt.y + 28, tgt.z), dir: new THREE.Vector3(0, -1, 0), dist: 0, hit: new Set(), poolAt: 99, sky: true, t: 0, dur, tgt: tgt.clone(), big });
    this.lava.telegraph(tgt, big ? 6.4 : 2.4, dur);
    audio.swing(1.4);
  }
}

/** a chunk of scorched rock thrown up from the ground, rendered with the shared debris pool */
function randDebris(fx: Game['fx'], p: THREE.Vector3, a: number) {
  for (let i = 0; i < 3; i++) fx.dust.spawn(p.x, p.y + 0.2, p.z, Math.cos(a) * rnd(2, 5), rnd(3, 7), Math.sin(a) * rnd(2, 5), rnd(0.6, 1.1), rnd(0.12, 0.22), i % 2 ? 0x2a1f23 : 0x453439, 16, 1.0);
  fx.glow.spawn(p.x, p.y + 0.3, p.z, Math.cos(a) * 3, rnd(3, 6), Math.sin(a) * 3, rnd(0.5, 0.9), 0.08, 0xff6a1a, 14, 0.5, { kind: P_EMBER, hdr: 2.5 });
}
