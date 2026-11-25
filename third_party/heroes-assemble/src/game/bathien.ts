import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildBaThien, type BaThienModel } from './bathienModel';
import { BST, B_CHAINS, B_HUD_SKILLS, bathienLocomotion, BT_CHARGE, BT_ABSORB } from './bathienMoves';
import type { HitDef, MoveDef } from './moves';
import { THEMES, P_STREAK, P_EMBER, rnd, type FxTheme } from './fx';
import { LimbRibbon } from './charVfx';
import { PsychicFX, type Rock } from './vfx/psychicFx';
import { merge, torso, L_CROUCH, POSE_DOWN } from './poses';
import type { Pose } from './rig';
import { burn, CinematicHold, grabbable, holdable } from './fighterUtil';
import { characterAudio } from './audio';
const audio = characterAudio('bathien');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const POSE_SEIZED: Pose = merge(torso(0, -0.3), { thighL: [-0.6, 0, 0.3], thighR: [-0.4, 0, -0.3], kneeL: [0.9, 0, 0], kneeR: [0.7, 0, 0], armR: [-1.0, 0.3, -1.2], armL: [-1.0, -0.3, 1.2], elbowR: [-0.8, 0, 0], elbowL: [-0.8, 0, 0], head: [0.3, 0, 0] });

interface Well { c: THREE.Vector3; t: number; life: number; R: number; rocks: Rock[]; tick: number }

/**
 * Bá Thiên — Chinh Phục Giả Tinh Hà.
 * A calm, calculating conqueror whose power is *mass*: siege boxing, seizes, slams and a gravity
 * core that swallows kinetic energy. Every exchange feeds the Star-Core; at 50 he enters
 * Pressure (shockwave fists), at 100 the Collapse state — a walking gravity well.
 */
export class BaThien extends Player {
  bm: BaThienModel;
  psy: PsychicFX;
  /** Tinh Hạch — Star-Core kinetic charge 0..100 */
  core = 20;
  /** seconds remaining in the Collapse state (0 = inactive) */
  collapseT = 0;
  collapseCd = 0;
  /** kinetic energy stored by a successful absorb, released by b_phanluc */
  stored = 0;
  seized: Target | null = null;
  seizeY = 0;
  wells: Well[] = [];
  slamFrom = new THREE.Vector3(); slamTo = new THREE.Vector3();
  ribbons: { R: LimbRibbon; L: LimbRibbon; FR: LimbRibbon };
  private ultHold = new CinematicHold();
  private seizeHold = new CinematicHold();
  ultRocks: Rock[] = [];
  ultLift = 0;

  ultimateHoldHeight(target: Target) { return this.ultHold.height(target); }

  constructor(g: Game) {
    super(g);
    this.bm = this.m as BaThienModel;
    this.char = 'bathien';
    this.maxHp = 320; this.hp = 320;
    this.walkSpeed = 6.6; this.runSpeed = 9.6;
    this.radius = 0.62; this.height = 2.15;
    this.auraCols = [0x5f7cff, 0xffb347];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'b_vancan', skl: 'b_tinhhach' };
    this.chargeTimes = { atk: 0.62, skl: 0.6 };
    this.hudSkills = B_HUD_SKILLS;
    this.bladed = false;
    this.introQuote = 'Vũ trụ không hề công bằng. Ta chỉ đến để cân bằng lại nó.';
    this.winQuotes = ['Mọi thứ rồi sẽ rơi về phía ta.', 'Ngươi đã chiến đấu tốt. Nhưng trọng lực không thương lượng.', 'Một thế giới nữa đã khuất phục.'];
    this.psy = new PsychicFX(g.fx, () => g.combatRandom());
    this.psy.th = THEMES.bathien;
    (this.psy.rocks.cage.material as THREE.MeshBasicMaterial).color.set(0x5f7cff).multiplyScalar(1.6);
    const tU = g.fx.timeU;
    this.ribbons = {
      R: new LimbRibbon(g.scene, 0x5f7cff, 0xffb347, tU, 0.34),
      L: new LimbRibbon(g.scene, 0x5f7cff, 0xffb347, tU, 0.34),
      FR: new LimbRibbon(g.scene, 0x8fa4ff, 0xffffff, tU, 0.3),
    };
  }

  protected build(): HeroModel { return buildBaThien(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return BST[s] ?? BST[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return bathienLocomotion(phase, speed01); }
  protected chargePose(): Pose { return BT_CHARGE; }
  override updateSpirit() { /* no spirit blade */ }
  override applyStyle(s: number, force = false) { if (s === this.style && !force) return; this.style = s; }
  override get theme(): FxTheme { return this.collapseT > 0 ? THEMES.bathienCollapse : THEMES.bathien; }
  override setVisible(v: boolean) { this.root.visible = v; this.m.spirit.visible = false; Object.values(this.ribbons).forEach((r) => (r.mesh.visible = v)); if (!v) this.psy.clear(); }
  get stage(): 0 | 1 | 2 { return this.collapseT > 0 ? 2 : this.core >= 50 ? 1 : 0; }
  override get resource(): Resource { return { v: this.collapseT > 0 ? this.collapseT / 12 * 100 : this.core, max: 100, label: this.collapseT > 0 ? 'SỤP ĐỔ TINH HÀ' : this.core >= 50 ? 'TINH HẠCH · ÁP SUẤT' : 'TINH HẠCH', color: this.collapseT > 0 ? '#ffb347' : this.core >= 50 ? '#9fb3ff' : '#5f7cff', hot: this.collapseT > 0 }; }
  override get statusText(): string | null {
    if (this.collapseT > 0) return 'Sụp Đổ: siêu giáp · mọi đòn đều hút địch · trường làm chậm';
    if (this.stored > 0) return `Đã nuốt ${this.stored} động năng — J để trả lại`;
    if (this.core >= 50) return 'Áp Suất: quyền tạo sóng xung kích';
    return null;
  }
  protected override moveSpeedMult(): number { return this.collapseT > 0 ? 1.12 : 1; }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.resetUltHold(); this.ultTargets = [];
    this.core = 20; this.collapseT = 0; this.collapseCd = 0; this.stored = 0;
    this.releaseSeize(true);
    this.wells = []; this.ultRocks = []; this.ultLift = 0;
    if (this.psy) this.psy.clear();
    if (this.bm) this.syncVisuals();
  }

  // ---------------- Star-Core ----------------
  gainCore(a: number) {
    if (this.collapseT > 0) return;
    const before = this.core;
    this.core = Math.min(100, this.core + a);
    const g = this.g;
    if (before < 50 && this.core >= 50) {
      audio.charge(); g.fx.ring(this.pos, 3.2, 0x5f7cff, 0.4); g.fx.star(this.center(_c), 0xffb347, 2.2, 0.16, 6);
      g.callout('ÁP SUẤT TINH HẠCH!', 'Mỗi cú đấm giờ mang theo sóng xung kích', 'skill', this === g.player ? 'p' : 'b');
    }
    if (this.core >= 100 && this.collapseCd <= 0 && this.state !== 'ult') this.startCollapse();
    this.syncVisuals();
  }
  private startCollapse() {
    const g = this.g;
    this.collapseT = 12; this.core = 100;
    audio.implode(); audio.boom(); g.flash(0.6); g.shake(0.9); g.slowmo(0.35, 0.6);
    g.post.shockAt(this.center(_c).clone(), 1.2, 1.4, 0.7); g.post.impactFrame(0.08, 0x5f7cff);
    g.fx.ring(this.pos, 6, 0x5f7cff, 0.6); g.fx.ring(this.pos, 4, 0xffb347, 0.5); g.fx.crack(this.pos, 3.4, 0x5f7cff); g.fx.debris(this.pos, 20);
    g.fx.pillar(this.pos.clone(), 0x5f7cff, 1.0, 1.4, 16);
    g.world.deform(this.pos.x, this.pos.z, 4, 0.35, 6, 'dent'); g.world.blast(this.pos, 10, 10);
    g.callout('SỤP ĐỔ TINH HÀ!', `${this.displayName} trở thành một giếng trọng lực di động`, 'ult', this === g.player ? 'p' : 'b');
    g.say2(this, 'Giờ thì… hãy cảm nhận sức nặng của cả một tinh hà.');
    this.syncVisuals();
  }
  private syncVisuals() {
    const st = this.stage;
    const vm = this.bm.ventMat, cm = this.bm.coreMat;
    vm.emissive.setHex(st === 2 ? 0xffb347 : st === 1 ? 0x5f7cff : 0x1a2a80);
    vm.color.setHex(st === 2 ? 0xfff0c8 : st === 1 ? 0xaebcff : 0x5f7cff);
    cm.emissive.setHex(st === 2 ? 0xffffff : st === 1 ? 0xffb347 : 0xff9a3c);
    this.bm.haloRing.visible = st === 2;
    this.hyperArmor = st === 2;
    this.moodDim = st === 2 ? 0.45 : 0; this.moodCol = 0x5f7cff; this.moodAmt = 0.5;
  }

  // ---------------- defence: Hấp Thu Động Năng ----------------
  protected override tryCustomDefense(dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    if (this.state === 'attack' && this.move?.special === 'absorb' && this.mt >= 0.02 && this.mt <= 0.5 && !this.fired.has('absorbed')) {
      this.fired.add('absorbed');
      const gain = Math.min(45, 10 + dmg * 1.1);
      this.stored = Math.min(40, Math.max(8, Math.round(dmg * 0.9)));
      audio.shieldCatch(); audio.implode(); audio.perfect();
      g.hitstop(0.12); g.shake(0.5); g.flash(0.35); g.slowmo(0.3, 0.45);
      const c = this.center(_c).clone();
      g.post.warpKey('babs', c, 2, 3.2, 1, 0.3); g.post.shockAt(c, 0.9, 1.2, 0.5);
      g.fx.ring(this.pos, 3.4, 0x5f7cff, 0.4, 0.1); g.fx.star(c, 0xffb347, 2.4, 0.14, 6);
      for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), r = rnd(1.5, 3.5), y = this.pos.y + rnd(0.2, 2.2); g.fx.glow.spawn(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r, -Math.cos(a) * 9, (c.y - y) * 3, -Math.sin(a) * 9, 0.32, 0.07, i % 3 ? 0x5f7cff : 0xffb347, 0, 0.5, { kind: P_STREAK, hdr: 2.4 }); }
      this.gainCore(gain); this.haki = Math.min(100, this.haki + 10);
      g.callout('HẤP THU ĐỘNG NĂNG!', `Nuốt ${Math.round(dmg)} lực đòn vào Tinh Hạch`, 'perfect', this === g.player ? 'p' : 'b');
      if (attacker?.alive && !fromProj) { attacker.recoil(dir.clone().negate().setY(0).normalize(), 0.5, 5); g.damageNumber(attacker.pos.clone().setY(attacker.pos.y + 2.3), 0, 'info', 'BỊ HÚT LỰC!'); }
      this.invulnT = 0.45;
      this.counterT = 1.6;
      return true;
    }
    return false;
  }
  override takeHit(dmg: number, dir: THREE.Vector3, big: boolean, src?: Parameters<Player['takeHit']>[3], kb = 0, up = 0, silent = false, fromProj = false, by?: Player): boolean {
    const ok = super.takeHit(dmg, dir, big, src, kb, up, silent, fromProj, by);
    if (ok && this.alive && this.lastDmg > 0) this.gainCore(Math.min(12, 2 + this.lastDmg * 0.35));
    return ok;
  }

  // ---------------- selection ----------------
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = B_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.stored > 0 || this.counterT > 0) { this.counterT = 0; return 'b_phanluc'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'b_vai';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'b_hapthu';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = B_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'b_tinhvan';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'b_nentinh';
    else { const r = this.intent(); id = r === 'fwd' ? 'b_xungap' : r === 'back' ? 'b_trongtruong' : 'b_danluc'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['b_danluc', 'b_xungap', 'b_trongtruong', 'b_nentinh'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  override startMove(id: string) {
    if (id === 'b_tinhhach' && this.core < 25 && this.collapseT <= 0) { audio.ui(); this.g.flashSkillFail(); this.g.damageNumber(this.pos.clone().setY(this.pos.y + 2.3), 0, 'info', 'CẦN 25 TINH HẠCH'); return; }
    super.startMove(id);
  }

  // ---------------- dodge: a heavy, short step ----------------
  protected override dodgePose(back: boolean, _k: number): Pose { return back ? merge(torso(0, -0.3), BST[1]) : merge(torso(0, 0.55), L_CROUCH, BST[1]); }
  protected override onDodgeStart() { audio.stomp(); this.g.fx.dustPuff(this.pos, 10, 0x9a8a78, 1.3); this.g.fx.ring(this.pos, 1.6, 0x5f7cff, 0.25, 0.08); }
  protected override onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.05; this.g.fx.ghost(this.root, 0x5f7cff, 0.2, 0.32); } }

  // ---------------- move hooks ----------------
  protected override moveStarted(mv: MoveDef) {
    const g = this.g;
    if (mv.id === 'b_tinhhach' && this.collapseT <= 0) { this.core = Math.max(0, this.core - 25); this.syncVisuals(); }
    if (mv.special === 'absorb') { audio.charge(); g.fx.ring(this.pos, 2.2, 0x5f7cff, 0.3, 0.1); g.post.warpKey('babsw', this.center(_c).clone(), 2, 2.4, 0.5, 0.5); }
    if (mv.special === 'pull') { audio.wind(0.8); audio.servo(); }
    if (mv.id === 'b_vai') audio.stomp();
    if (mv.id === 'b_vancan' || mv.id === 'b_phanluc') { audio.charge(); g.fx.chargeIn(this.pos, 0xffb347, 4, 3); }
  }

  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, o = this.hostile;
    const fw = this.facing(_v);
    switch (mv.special) {
      case 'pull': {
        if (t >= 0.08 && t < 0.52) {
          const tgt = o ?? this.nearestFoe(12);
          if (tgt && tgt.kind !== 'boss' && Math.abs(tgt.pos.y - this.pos.y) < 3 && this.distTo(tgt) < 12 && grabbable(tgt) && tgt.state !== 'down') {
            const want = _v2.copy(this.pos).addScaledVector(fw, 2.6);
            const d = Math.hypot(want.x - tgt.pos.x, want.z - tgt.pos.z);
            if (d > 0.3) { const sp = Math.min(d / Math.max(0.05, 0.52 - t), 30); tgt.pos.x += (want.x - tgt.pos.x) / d * sp * dt; tgt.pos.z += (want.z - tgt.pos.z) / d * sp * dt; }
            if (tgt instanceof Player) { tgt.slowT = Math.max(tgt.slowT, 0.3); tgt.slowAmt = 0.35; tgt.ballisticT = 0.1; }
            g.post.warpKey('bpull', tgt.center(_c).clone(), 2, 2.6, 0.7, 0.1);
            if (t < 0.12 && prevT < 0.08) { g.fx.ring(tgt.pos, 2.4, 0x5f7cff, 0.3, 0.1); g.damageNumber(tgt.pos.clone().setY(tgt.pos.y + 2.3), 0, 'info', 'BỊ KÉO!'); }
            if (Math.random() < dt * 40) { const c = tgt.center(_c); g.fx.glow.spawn(c.x + rnd(-0.6, 0.6), c.y + rnd(-0.6, 0.6), c.z + rnd(-0.6, 0.6), -fw.x * 10, 0, -fw.z * 10, 0.25, 0.06, 0x5f7cff, 0, 0.5, { kind: P_STREAK, hdr: 2.2 }); }
          }
          if (t < 0.1 && prevT < 0.08) this.flyRocks(this.pos.clone().addScaledVector(fw, 6), 3, () => this.bm.fistR.getWorldPosition(new THREE.Vector3()));
        }
        break;
      }
      case 'push': {
        if (t >= 0.3 && prevT < 0.3) {
          const c = this.center(_c).clone();
          this.psy.pressWave(c, fw, { size: 2.4, speed: 26, life: 0.45, key: 'bpush' });
          g.fx.pressureLines(c, fw, 14, 0x5f7cff, 1.6); g.fx.ring(c, 2.5, 0xffb347, 0.3, 0, true);
          g.post.shockAt(c, 1.0, 1.4, 0.5); g.post.punch(0.4, 0.25, c, g.camera);
          g.world.blast(this.pos.clone().addScaledVector(fw, 2.5), 7, 10);
          for (let i = 0; i < 18; i++) { const sp = rnd(10, 24); g.fx.dust.spawn(this.pos.x + fw.x * 1.5 + rnd(-1, 1), this.pos.y + 0.1, this.pos.z + fw.z * 1.5 + rnd(-1, 1), fw.x * sp + rnd(-3, 3), rnd(1, 4), fw.z * sp + rnd(-3, 3), 0.7, rnd(0.07, 0.14), 0x8a7a68, 8, 1.5); }
          audio.boom(); audio.wind(1.2);
          // minions in the cone are shoved too
          if (this.opp) for (const mn of this.opp.minions) if (mn.alive && this.dirTo(mn as unknown as Target, _v2).dot(fw) > 0.6 && mn.pos.distanceTo(this.pos) < 6) mn.hit(this, 10, fw.clone());
        }
        break;
      }
      case 'well': {
        if (t >= 0.3 && prevT < 0.3) {
          const tgt = o ?? this.nearestFoe(14);
          const at = tgt && this.distTo(tgt) < 14 ? tgt.pos.clone() : this.pos.clone().addScaledVector(fw, 6);
          this.groundPoint(at); g.world.collide(at, 0.4);
          this.spawnWell(at);
        }
        break;
      }
      case 'grab': {
        if (t >= 0.16 && prevT < 0.16) this.trySeize(2.8, 0.18);
        if (this.seized) {
          if (t < 0.72) this.holdFoe(dt, t < 0.42 ? 0.6 : 2.4 + Math.sin(t * 10) * 0.1, 1.6);
          if (t >= 0.72 && !this.fired.has('slam')) this.doSlam(24, 1.0);
        }
        break;
      }
      case 'crush': {
        if (t >= 0.26 && prevT < 0.26) this.trySeize(3.0, 0.3);
        if (this.seized) {
          const o2 = this.seized;
          if (t < 1.1) this.holdFoe(dt, t < 0.5 ? 0.9 : t < 0.9 ? 1.3 : 2.6, 1.5);
          for (const tk of [0.55, 0.75, 0.95]) if (t >= tk && prevT < tk) {
            const c = o2.center(_c).clone();
            burn(g, this, o2, 5, this.dirTo(o2), 'NGHIỀN');
            g.post.warpKey('bcrush', c, 2, 2.2, 1, 0.2); g.fx.star(c, 0xffb347, 1.6, 0.1, 4); g.fx.sparks(c, 6, 0xffffff, 6, 0.05);
            g.hitstop(0.04); g.shake(0.3); audio.martialHit('heavy');
            if (o2 instanceof Player) { o2.rig.body.scale.set(0.92, 0.95, 0.92); }
          }
          if (t >= 1.1 && !this.fired.has('slam')) this.doSlam(26, 1.2);
        }
        break;
      }
      case 'coreBeam': {
        if (t >= 0.52 && prevT < 0.52) this.fireCoreLance();
        if (t < 0.5 && Math.random() < dt * 60) { const f = this.bm.fistR.getWorldPosition(_c); const a = rnd(0, 6.28), r = rnd(0.8, 2.2); g.fx.glow.spawn(f.x + Math.cos(a) * r, f.y + rnd(-1, 1), f.z + Math.sin(a) * r, -Math.cos(a) * 7, 0, -Math.sin(a) * 7, 0.3, 0.06, Math.random() < 0.5 ? 0xffb347 : 0x5f7cff, 0, 0.5, { kind: P_STREAK, hdr: 2.6 }); }
        if (t < 0.5) g.post.warpKey('bcore', this.bm.fistR.getWorldPosition(new THREE.Vector3()), 2, 2.0 + t * 2, 0.9, 0.1);
        break;
      }
      case 'dive': {
        // Tinh Vẫn: while falling, the impact point pulls the foe in
        if (mv.id === 'b_tinhvan' && this.fired.has('vy') && !this.grounded) {
          const tgt = o ?? this.nearestFoe(8);
          if (tgt && tgt.kind !== 'boss' && holdable(tgt) && grabbable(tgt) && Math.abs(tgt.pos.y - this.pos.y) < 2.5) { const d = Math.hypot(this.pos.x - tgt.pos.x, this.pos.z - tgt.pos.z); if (d > 1.2 && d < 8) { tgt.pos.x += (this.pos.x - tgt.pos.x) / d * 9 * dt; tgt.pos.z += (this.pos.z - tgt.pos.z) / d * 9 * dt; if (tgt instanceof Player) tgt.slowT = Math.max(tgt.slowT, 0.2); } }
          g.post.warpKey('btv', this.groundPoint(), 2, 4, 0.8, 0.1);
          if (Math.random() < dt * 30) g.fx.glow.spawn(this.pos.x + rnd(-0.5, 0.5), this.pos.y + rnd(0, 2), this.pos.z + rnd(-0.5, 0.5), 0, 6, 0, 0.3, 0.07, 0xffb347, 0, 0.5, { kind: P_EMBER, hdr: 2.4 });
        }
        if (this.fired.has('land') && !this.fired.has('bland')) {
          this.fired.add('bland');
          const big = mv.id === 'b_tinhvan';
          g.fx.cvfx.tectonicSlam(this.pos, big ? 4.6 : 3.4, 0x5f7cff);
          g.world.deform(this.pos.x, this.pos.z, big ? 4 : 3, 0.4, 4, 'dent'); g.world.blast(this.pos, big ? 10 : 7, big ? 12 : 8);
          g.post.impactFrame(0.07, 0x5f7cff); this.flyRocks(this.pos, big ? 6 : 3, null, true);
          audio.stomp(); audio.implode();
        }
        break;
      }
    }
    // Pressure / Collapse fists: ambient streaks
    if (this.stage >= 1 && this.move?.martial && Math.random() < dt * 20) { const f = this.bm.fistR.getWorldPosition(_c); g.fx.glow.spawn(f.x, f.y, f.z, rnd(-1, 1), rnd(0, 2), rnd(-1, 1), 0.25, 0.06, this.stage === 2 ? 0xffb347 : 0x5f7cff, 0, 1, { kind: P_EMBER, hdr: 2 }); }
  }

  private nearestFoe(r: number): Target | null { let best: Target | null = null, bd = r; for (const e of this.foes) { if (!e.alive) continue; const d = this.distTo(e); if (d < bd) { bd = d; best = e; } } return best; }

  // ---------------- seize / slam ----------------
  private trySeize(range: number, _dur: number) {
    const g = this.g;
    const o = this.opp && this.opp.alive ? this.opp : this.nearestFoe(range + 0.6);
    const ok = o && o.kind !== 'boss' && this.distTo(o) <= range + o.radius && Math.abs(o.pos.y - this.pos.y) < 2 && grabbable(o) && !(o instanceof Player && o.state === 'dodge');
    if (!ok || !this.seizeHold.take(o)) { g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', 'HỤT'); if (this.move) this.mt = Math.max(this.mt, this.move.dur - 0.35); return; }
    this.seized = o; this.seizeY = o.pos.y;
    o.st = 0;
    g.hitstop(0.08); g.shake(0.45); g.flash(0.25);
    const c = o.center(_c).clone();
    g.fx.ring(o.pos, 2.4, 0x5f7cff, 0.35, 0.1); g.fx.star(c, 0xffffff, 1.6, 0.1, 4); g.post.shockAt(c, 0.6, 1.2, 0.4);
    g.damageNumber(o.pos.clone().setY(o.pos.y + 2.4), 0, 'info', 'BỊ TÚM!');
    audio.shieldCatch(); audio.martialHit('heavy');
  }
  releaseSeize(silent = false) {
    const o = this.seized; if (!o) return;
    this.seized = null;
    this.seizeHold.release(o); o.rig.body.rotation.set(0, 0, 0); o.rig.body.scale.set(1, 1, 1);
    if (o.alive && !silent) { if (o instanceof Player && o.state === 'hurt') o.state = 'move'; o.grounded = false; o.vel.set(0, -3, 0); }
  }
  private holdFoe(dt: number, y: number, dist: number) {
    const o = this.seized; if (!o) return;
    const fw = this.facing(_v);
    const tx = this.pos.x + fw.x * dist, tz = this.pos.z + fw.z * dist;
    o.pos.x += (tx - o.pos.x) * Math.min(1, 12 * dt); o.pos.z += (tz - o.pos.z) * Math.min(1, 12 * dt);
    if (o.kind === 'fighter') o.collideTerrain(); else this.g.world.collide(o.pos, o.radius);
    o.pos.y += (this.seizeY + y - o.pos.y) * Math.min(1, 10 * dt);
    o.grounded = false;
    o.rig.setTarget(POSE_SEIZED);
    o.rig.body.rotation.z = Math.sin(this.g.time * 6) * 0.08;
    const d = this.dirTo(o); o.root.rotation.y = Math.atan2(-d.x, -d.z);
  }
  private doSlam(dmg: number, power: number) {
    const g = this.g, o = this.seized; if (!o) return;
    this.fired.add('slam');
    const fw = this.facing(_v);
    const L = this.groundPoint(this.pos.clone().addScaledVector(fw, 1.9)); g.world.collide(L, 0.4);
    this.seized = null;
    this.seizeHold.release(o); o.rig.body.rotation.set(0, 0, 0); o.rig.body.scale.set(1, 1, 1); o.pos.copy(L); o.grounded = true; o.vel.set(0, 0, 0);
    const wall = !g.tower && Math.hypot(L.x, L.z) > g.world.limit - 2.4;
    this.strike(o, dmg + (wall ? 8 : 0), 8, -2, 'slam', fw.clone(), 'huge', 0.16, 1.0);
    if (wall) g.damageNumber(o.pos.clone().setY(o.pos.y + 2.9), 0, 'info', 'NGHIỀN VÀO TƯỜNG!');
    g.fx.cvfx.tectonicSlam(L, 3.4 * power, 0x5f7cff); g.world.deform(L.x, L.z, 3.4, 0.45, 4, 'dent'); g.world.blast(L, 8, 9);
    g.post.impactFrame(0.08, 0x5f7cff); g.post.shockAt(L.clone().setY(L.y + 0.6), 1.1, 1.3, 0.55); g.slowmo(0.3, 0.45); g.flash(0.45);
    this.flyRocks(L, 4, null, true);
    audio.stomp(); audio.boom(); audio.martialHit('huge');
    this.gainCore(14);
  }

  // ---------------- gravity well ----------------
  private spawnWell(at: THREE.Vector3) {
    const g = this.g;
    const w: Well = { c: at.clone(), t: 0, life: 3.4, R: 5.2, rocks: [], tick: 0 };
    for (const r of this.psy.tear(at, 6, 2.6)) { r.mode = 'hold'; r.tag = 7; w.rocks.push(r); }
    this.wells.push(w);
    this.psy.vortex(() => w.c, 3.2, w.life);
    g.fx.ring(at, w.R, 0x5f7cff, 0.6, 0.1); g.fx.runeCircle(() => w.c, w.life, 0x5f7cff, 2.4);
    g.fx.pillar(at.clone(), 0x5f7cff, 0.6, 0.9, 10); g.post.shockAt(at.clone().setY(at.y + 1), 0.9, 1.1, 0.6);
    audio.implode(); audio.voidDrone();
    g.callout('TRỌNG TRƯỜNG!', 'Giếng trọng lực kéo và nghiền mọi thứ về tâm', 'skill', this === g.player ? 'p' : 'b');
  }
  private updateWells(dt: number) {
    const g = this.g;
    for (const w of this.wells) {
      w.t += dt; w.tick += dt;
      const k = w.t / w.life;
      g.post.warpKey('bwell' + w.c.x.toFixed(0), w.c.clone().setY(w.c.y + 1), 2, 4.2 + Math.sin(w.t * 6) * 0.3, 0.75 * (1 - k * 0.5), 0.1);
      // orbiting debris spiralling inward
      w.rocks.forEach((r, i) => { if (!r.alive) return; const a = w.t * (2.2 + i * 0.25) + i * 1.1; const rad = (2.6 - k * 1.6) * (0.7 + (i % 3) * 0.2); r.pos.set(w.c.x + Math.cos(a) * rad, w.c.y + 0.5 + Math.sin(w.t * 3 + i) * 0.5 + (i % 2) * 0.8, w.c.z + Math.sin(a) * rad); });
      if (Math.random() < dt * 30) { const a = rnd(0, 6.28), r = rnd(2, w.R); g.fx.glow.spawn(w.c.x + Math.cos(a) * r, w.c.y + rnd(0.1, 2), w.c.z + Math.sin(a) * r, -Math.cos(a) * 6, 0.5, -Math.sin(a) * 6, 0.4, 0.06, 0x5f7cff, 0, 0.6, { kind: P_STREAK, hdr: 2.2 }); }
      if (Math.random() < dt * 14) g.fx.dust.spawn(w.c.x + rnd(-3, 3), w.c.y + 0.1, w.c.z + rnd(-3, 3), 0, rnd(1, 3), 0, 0.6, 0.08, 0x8a7a68, 0, 1);
      for (const e of this.foesNear(w.c, 2.5)) {
        if (!e.alive || e.state === 'ult') continue;
        const dx = w.c.x - e.pos.x, dz = w.c.z - e.pos.z, d = Math.hypot(dx, dz);
        if (d > w.R || d < 0.001) continue;
        const pull = (1 - d / w.R) * 6.5 + 1.5;
        if (e.kind !== 'boss' && holdable(e) && grabbable(e)) { e.pos.x += dx / d * pull * dt; e.pos.z += dz / d * pull * dt; }
        if (e.slowT <= 0 || e.slowAmt >= 0.5) { e.slowT = Math.max(e.slowT, 0.25); e.slowAmt = 0.5; }
        if (w.tick >= 0.5 && d < 2.4) { burn(g, this, e, this.g.duel ? 3 : 6, _v2.set(-dx, 0, -dz).normalize(), 'NGHIỀN'); g.fx.sparks(e.center(_c), 3, 0x5f7cff, 4, 0.05); }
      }
      if (w.tick >= 0.5) w.tick = 0;
      if (w.t >= w.life) {
        // collapse: debris implodes then bursts outward, knocking anyone still inside
        for (const r of w.rocks) if (r.alive) { r.mode = 'fly'; r.t = 0; r.tag = 8; r.vel.copy(r.pos).sub(w.c).setY(0.4).normalize().multiplyScalar(16); r.homing = null; }
        g.fx.ring(w.c, w.R, 0xffb347, 0.5); g.fx.crack(w.c, 3, 0x5f7cff); g.post.shockAt(w.c.clone().setY(w.c.y + 1), 1.2, 1.5, 0.6); g.world.blast(w.c, 7, 8); audio.boom();
        for (const e of this.foesNear(w.c, 2.5)) if (e.alive && Math.hypot(e.pos.x - w.c.x, e.pos.z - w.c.z) < 3.2) this.strike(e, this.g.duel ? 14 : 24, 7, 7, 'launch', this.dirTo(e), 'huge', 0.1, 0.6);
      }
    }
    this.wells = this.wells.filter((w) => w.t < w.life);
  }

  /** tear stones and hurl them toward a point (or just scatter them) — physical feedback for gravity */
  private flyRocks(at: THREE.Vector3, n: number, homing: (() => THREE.Vector3) | null, scatter = false) {
    for (const r of this.psy.tear(at, n, 2.2)) {
      r.mode = 'fly'; r.t = 0; r.tag = scatter ? 8 : 6; r.speed = 18; r.turn = 7;
      if (scatter) { r.vel.set(this.g.combatRange(-1, 1), this.g.combatRange(0.6, 1.4), this.g.combatRange(-1, 1)).normalize().multiplyScalar(this.g.combatRange(8, 15)); r.mode = 'fall'; }
      else { r.vel.copy(this.pos).sub(r.pos).normalize().multiplyScalar(14).setY(this.g.combatRange(2, 5)); r.homing = homing; }
    }
  }
  private rockHit = (r: Rock): boolean => {
    if (r.tag === 6) { // rock pulled into Bá Thiên's fist: absorbed into the core
      if (r.pos.distanceTo(this.center(_c)) < 1.3) { this.psy.rocks.kill(r, true); this.gainCore(1.5); return true; }
      return false;
    }
    if (r.tag === 8) { for (const e of this.foes) { if (!e.alive) continue; if (r.pos.distanceTo(e.center(_c)) < e.radius + 0.8) { this.strike(e, this.g.duel ? 4 : 8, 3, 1, 'light', r.vel.clone().setY(0).normalize(), 'light', 0.02, 0.15, true); this.psy.rocks.kill(r, true); return true; } } }
    return false;
  };

  // ---------------- Tinh Hạch Nén: focused gravity lance ----------------
  private fireCoreLance() {
    const g = this.g, fw = this.facing(_v).clone();
    const from = this.bm.fistR.getWorldPosition(new THREE.Vector3());
    const len = 15;
    const to = from.clone().addScaledVector(fw, len);
    const bonus = this.collapseT > 0 ? 10 : 0;
    g.fx.thrust(this.pos, this.yaw, len, 0xffb347, 1.4, 1.2, this.theme);
    g.fx.bolt(from, to, 0x5f7cff, 0.3, 0.3, 0.14, true); g.fx.bolt(from, to, 0xffffff, 0.22, 0.15, 0.06, false);
    g.fx.pressureLines(from, fw, 18, 0xffffff, 2.2); g.fx.ring(from, 2.2, 0xffb347, 0.3, 0, true);
    g.post.shockAt(from.clone(), 1.3, 1.8, 0.6); g.post.punch(0.6, 0.35, from, g.camera); g.post.impactFrame(0.08, 0xffb347);
    for (let k = 1; k <= 7; k++) { const p = from.clone().addScaledVector(fw, k * 2); g.fx.ring(p, 1.2 + k * 0.2, k % 2 ? 0x5f7cff : 0xffb347, 0.3, 0, true); g.fx.dust.spawn(p.x + rnd(-1, 1), 0.1, p.z + rnd(-1, 1), rnd(-3, 3), rnd(2, 6), rnd(-3, 3), 0.7, 0.1, 0x8a7a68, 8, 1); }
    g.world.blast(this.pos.clone().addScaledVector(fw, 6), 9, 12); g.shake(1.0); g.flash(0.6);
    audio.plasmaBig(); audio.boom(); audio.thunder();
    for (const e of this.foes) {
      if (!e.alive) continue;
      const rel = _v2.set(e.pos.x - from.x, 0, e.pos.z - from.z); const along = rel.dot(fw);
      if (along < 0 || along > len + e.radius) continue;
      const perp = Math.hypot(rel.x - fw.x * along, rel.z - fw.z * along);
      if (perp > 1.6 + e.radius) continue;
      if (e instanceof Player && g.tryClash(this, e)) continue;
      g.fx.impact(e.center(_c), fw, 1.2, this.theme); g.fx.star(e.center(_c), 0xffb347, 3, 0.16, 6);
      this.strike(e, (g.duel ? 30 : 60) + bonus, 15, 6, 'knock', fw.clone(), 'huge', 0.16, 1.0, false);
    }
    if (this.opp) for (const mn of this.opp.minions) { if (!mn.alive) continue; const rel = _v2.set(mn.pos.x - from.x, 0, mn.pos.z - from.z); const along = rel.dot(fw); if (along > 0 && along < len && Math.hypot(rel.x - fw.x * along, rel.z - fw.z * along) < 2) mn.hit(this, 40, fw.clone()); }
    g.callout('TINH HẠCH NÉN!', 'Năng lượng vũ trụ nén thành một đường xuyên', 'skill', this === g.player ? 'p' : 'b');
  }

  // ---------------- hit visuals ----------------
  protected override onHitVfx(h: HitDef) {
    const g = this.g, fw = this.facing(_v), st = this.stage;
    const col = st === 2 ? 0xffb347 : 0x5f7cff;
    const fist = this.bm.fistR.getWorldPosition(new THREE.Vector3());
    if (h.vfx === 'massPunch') {
      g.fx.cvfx.machStrike(fist, fw, h.sfx === 'huge' ? 1.3 : h.sfx === 'heavy' ? 1.0 : 0.75, col, 0xffffff);
      if (st >= 1) { this.psy.pressWave(fist, fw, { size: 0.9 + st * 0.3, speed: 20, life: 0.25 }); g.fx.dustPuff(this.pos, 4, 0x9a8a78, 0.9); }
    } else if (h.vfx === 'quake' || h.vfx === 'stomp') {
      const at = h.vfx === 'stomp' ? this.groundPoint() : this.groundPoint(this.pos.clone().addScaledVector(fw, 1.6));
      g.fx.cvfx.tectonicSlam(at, h.vfx === 'stomp' ? 4.2 : 3.4, col); g.world.deform(at.x, at.z, 3.2, 0.3, 3, h.vfx === 'stomp' ? 'ring' : 'dent'); g.world.blast(at, 7, 8);
      g.post.shockAt(at.clone().setY(at.y + 0.5), 1.0, 1.3, 0.5); this.flyRocks(at, 3, null, true); audio.stomp(); audio.boom();
    } else if (h.vfx === 'pullSpin') {
      g.post.warpKey('bspin', this.center(_c).clone(), 0, 4.5, 0.9, 0.25); g.fx.ring(this.pos, 3.6, col, 0.3, 0.1); audio.wind(0.8);
    } else if (h.vfx === 'coreBurst') {
      g.fx.cvfx.machStrike(fist, fw, 1.6, 0xffb347, 0x5f7cff); g.fx.cvfx.exitBlowout(this.pos.clone().addScaledVector(fw, 2).setY(this.pos.y + 1.3), fw, 1.2, col);
      g.fx.sphereBurst(fist, 1.4, 0xffb347, 0.3); g.post.shockAt(fist.clone(), 1.1, 1.5, 0.55); g.post.impactFrame(0.07, 0xffb347); audio.plasmaBig();
    } else if (h.vfx === 'push') { /* handled in moveTick */ }
  }
  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, h?: HitDef) {
    const g = this.g;
    this.gainCore(Math.min(9, 1.5 + d * 0.28));
    if (this.stored > 0 && this.move?.id === 'b_phanluc') {
      const extra = this.stored; this.stored = 0;
      if (e instanceof Player) e.hp = Math.max(1, e.hp - extra); else e.hp = Math.max(0, e.hp - extra);
      g.damageNumber(e.pos.clone().setY(e.pos.y + 2.6), extra, 'crit', `+${extra} PHẢN LỰC!`);
    }
    const heavy = (h && (h.sfx === 'heavy' || h.sfx === 'huge')) || d >= 12;
    if (heavy) { if (!this.authoredArtFinish(e)) g.fx.cvfx.exitBlowout(e.center(_c), dir, d >= 18 ? 1.1 : 0.7, this.stage === 2 ? 0xffb347 : 0x5f7cff); g.world.blast(e.pos, 9, d >= 18 ? 11 : 6); if (!this.authoredArtFinish(e)) g.fx.debris(e.pos, 6); }
    // Collapse state: every blow drags the victim back toward him (nothing escapes the well)
    if (this.collapseT > 0 && e instanceof Player && e.alive && e.state !== 'ult') { e.vel.x *= 0.35; e.vel.z *= 0.35; e.slowT = Math.max(e.slowT, 0.5); e.slowAmt = 0.55; g.post.warpKey('bcol', e.center(_c).clone(), 2, 2.4, 0.8, 0.2); }
  }

  protected override updateTrails(act: boolean) {
    const limbs = this.state === 'attack' && this.move?.limbs ? this.move.limbs : null;
    const st = this.stage;
    this.ribbons.R.setStyle(st === 2 ? 0xffb347 : 0x5f7cff, 0xffffff, st >= 1);
    this.ribbons.L.setStyle(st === 2 ? 0xffb347 : 0x5f7cff, 0xffffff, st >= 1);
    this.ribbons.FR.setStyle(0x8fa4ff, 0xffffff, true);
    const fw = this.facing(_v); _v2.set(-fw.z, 0.3, fw.x).normalize();
    const on = (k: 'R' | 'L' | 'FR') => (act && (!limbs || limbs.includes(k))) || this.state === 'ult';
    this.ribbons.R.push(this.bm.fistR.getWorldPosition(_c), _v2, on('R'));
    this.ribbons.L.push(this.bm.fistL.getWorldPosition(_c), _v2, on('L'));
    this.ribbons.FR.push(this.bm.footR.getWorldPosition(_c), _v2, on('FR') && !!limbs);
  }

  // ---------------- per-frame ----------------
  protected override postUpdate(dt: number) {
    const g = this.g;
    this.collapseCd = Math.max(0, this.collapseCd - dt);
    if (this.collapseT > 0) {
      this.collapseT = Math.max(0, this.collapseT - dt);
      // walking gravity well: slows everything nearby, lifts dust and shards toward him
      for (const e of this.foesNear(this.pos, 2.5)) {
        if (e.kind === 'boss' || !holdable(e) || Math.abs(e.pos.y - this.pos.y) > 2.5) continue;
        const d = this.distTo(e);
        if (d >= 6) continue;
        if (e.slowT <= 0 || e.slowAmt >= 0.72) { e.slowT = Math.max(e.slowT, 0.2); e.slowAmt = 0.72; }
        if (e.grounded && d > 2.2 && (e.state === 'move' || e.state === 'chase') && grabbable(e)) {
          const dd = this.dirTo(e); e.pos.x -= dd.x * 1.3 * dt; e.pos.z -= dd.z * 1.3 * dt;
        }
      }
      g.post.warpKey('bcolaura', this.center(_c).clone(), 2, 5.5, 0.35, 0.1);
      if (Math.random() < dt * 24) { const a = rnd(0, 6.28), r = rnd(2.5, 5.5); g.fx.glow.spawn(this.pos.x + Math.cos(a) * r, this.pos.y + rnd(0, 2.4), this.pos.z + Math.sin(a) * r, -Math.cos(a) * 4, 0.6, -Math.sin(a) * 4, 0.5, 0.06, Math.random() < 0.3 ? 0xffb347 : 0x5f7cff, 0, 0.5, { kind: P_STREAK, hdr: 2.2 }); }
      if (Math.random() < dt * 10) g.fx.dust.spawn(this.pos.x + rnd(-3, 3), this.pos.y + 0.1, this.pos.z + rnd(-3, 3), 0, rnd(1, 2.5), 0, 0.8, rnd(0.05, 0.1), 0x8a7a68, -2, 1);
      if (this.collapseT <= 0) { this.core = 0; this.collapseCd = 6; this.syncVisuals(); g.fx.ring(this.pos, 4, 0x5f7cff, 0.4); audio.sheathe(); }
    }
    // halo spin, core pulse, cloak sway
    this.bm.haloRing.rotation.z += dt * (this.collapseT > 0 ? 3.2 : 1);
    const pulse = 0.5 + Math.sin(g.time * (4 + this.core * 0.06)) * 0.5;
    this.bm.core.scale.setScalar(1 + pulse * (0.08 + this.core * 0.003));
    this.bm.coreMat.emissiveIntensity = 0.8 + pulse * (0.4 + this.core * 0.012);
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.bm.cloak.rotation.x = 0.05 + Math.min(0.6, sp * 0.05) + Math.sin(g.time * 1.7) * 0.03;
    // heavy footfalls while sprinting
    if (this.sprinting && Math.random() < dt * 6) { audio.stomp(); g.fx.dustPuff(this.pos, 3, 0x9a8a78, 0.8); if (this.stage >= 1) g.shake(0.05); }
    this.updateWells(dt);
    this.psy.update(dt, this.rockHit);
    if (this.seized && (this.state !== 'attack' || !['grab', 'crush'].includes(this.move?.special as string))) this.releaseSeize();
    if (this.state !== 'attack' && this.stored > 0 && g.time - this.lastAtkEnd > 2.5) this.stored = 0;
  }
  override endMove() { if (this.seized) this.releaseSeize(); super.endMove(); }

  // ---------------- Ōgi: Tinh Hà Sụp Đổ ----------------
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
    this.releaseSeize(true);
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0); this.fired.clear();
    if (!g.tower && !g.allyActing) g.enemyFreeze = true;
    this.ultTargets = this.foesNear(this.pos, 3.5).filter(e => e.alive && (g.duel || this.distTo(e) < 16)).sort((a, b) => this.distTo(a) - this.distTo(b)).slice(0, 8);
    for (const e of this.ultTargets) if (e.kind !== 'boss') this.ultHold.take(e);
    const main = this.ultTargets[0];
    if (main) { const d = this.dirTo(main); this.yaw = Math.atan2(d.x, d.z); }
    this.ultLift = 0;
    this.ultRocks = this.psy.tear(main ? main.pos : this.pos, 10, 4.5); for (const r of this.ultRocks) { r.mode = 'hold'; r.tag = 9; }
    g.callout(...ULTIMATES.bathien, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Tinh Hà Sụp Đổ');
    g.cineShot('b_ult', this);
    g.say2(this, 'Hãy nhìn lên. Đó là toàn bộ bầu trời đang rơi xuống ngươi.');
    audio.gong(); audio.voidDrone(); g.flash(0.5);
    g.fx.runeCircle(() => this.pos, 2.2, 0x5f7cff, 5); g.fx.pillar(this.pos.clone(), 0x5f7cff, 1.4, 1.2, 18);
    g.post.shockAt(this.center(_c).clone(), 1.0, 1.4, 0.7);
  }
  override updateUlt(dt: number): Pose {
    const g = this.g; this.ultT += dt; const t = this.ultT;
    const T1 = 1.5, T2 = 2.5, T3 = 3.45, T4 = 4.6;
    const tg = this.ultTargets.filter((e) => e.alive);
    const main = tg[0] ?? null;
    let pose: Pose = merge(torso(0, -0.2), BST[1], { armR: [-2.9, 0.3, -0.3], elbowR: [-0.3, 0, 0], handR: [-0.8, 0, 0] });
    const anchor = main ? main.pos : this.pos.clone().addScaledVector(this.facing(_v), 5);
    if (t < T1) {
      // Phase 1: open hand — everything rises. The victim and the broken ground float upward.
      this.ultLift = Math.min(1, t / 1.2);
      const lift = this.ultLift * this.ultLift * 5;
      for (const e of tg) { const y = this.ultHold.height(e); if (y == null) continue; e.pos.y += (y + lift - e.pos.y) * Math.min(1, 6 * dt); e.grounded = false; e.rig.setTarget(POSE_SEIZED); e.rig.body.rotation.z = Math.sin(t * 2) * 0.3; }
      this.ultRocks.forEach((r, i) => { if (!r.alive) return; const a = t * 1.6 + i * 0.63; const rad = 3.2 + (i % 3); r.pos.set(anchor.x + Math.cos(a) * rad, this.ultBaseY + 0.4 + lift * (0.6 + (i % 4) * 0.25), anchor.z + Math.sin(a) * rad); });
      g.post.warpKey('bult', anchor.clone().setY(this.ultBaseY + 2.5), 2, 7, 0.9, 0.1);
      if (Math.random() < dt * 50) { const a = rnd(0, 6.28), r = rnd(1, 7); g.fx.glow.spawn(anchor.x + Math.cos(a) * r, this.ultBaseY + rnd(0, 0.5), anchor.z + Math.sin(a) * r, 0, rnd(3, 8), 0, 0.7, 0.07, Math.random() < 0.5 ? 0x5f7cff : 0xffb347, 0, 0.3, { kind: P_STREAK, hdr: 2.4 }); }
      if (Math.random() < dt * 20) g.fx.dust.spawn(anchor.x + rnd(-6, 6), this.ultBaseY + 0.1, anchor.z + rnd(-6, 6), 0, rnd(2, 5), 0, 1.2, rnd(0.06, 0.14), 0x8a7a68, -4, 0.5);
      if (t > 0.5 && !this.fired.has('u1')) { this.fired.add('u1'); audio.wind(1.4); g.fx.ring(anchor, 7, 0x5f7cff, 0.7); g.world.deform(anchor.x, anchor.z, 6, -0.3, 4, 'ring'); }
    } else if (t < T2) {
      // Phase 2: the fist closes — implosion. Debris slams into the suspended victim.
      pose = merge(torso(0.4, 0.1), BST[1], { armR: [-1.6, 0.2, -0.2], elbowR: [-1.2, 0, 0], handR: [0.4, 0, 0] });
      if (!this.fired.has('u2')) {
        this.fired.add('u2'); audio.implode(); audio.boom(); g.flash(0.7); g.shake(1.0); g.slowmo(0.3, 0.6); g.post.impactFrame(0.09, 0x5f7cff);
        g.post.shockAt(anchor.clone().setY(this.ultBaseY + 5), 1.5, 1.8, 0.7);
        for (const r of this.ultRocks) if (r.alive) { r.mode = 'fly'; r.t = 0; r.tag = 9; r.speed = 26; r.turn = 10; r.homing = main ? () => main.center(_c) : null; r.vel.copy(anchor).setY(this.ultBaseY + 5).sub(r.pos).normalize().multiplyScalar(26); }
        g.callout('SỤP ĐỔ!', 'Toàn bộ không gian co lại về một điểm', 'ult', this === g.player ? 'p' : 'b');
      }
      for (const e of tg) { const y = this.ultHold.height(e); if (y == null) continue; e.pos.y = y + 5 + Math.sin(t * 30) * 0.08; e.rig.setTarget(POSE_SEIZED); }
      const k = (t - T1) / (T2 - T1);
      g.post.warpKey('bult', anchor.clone().setY(this.ultBaseY + 5), 2, 7 - k * 5, 1, 0.1);
      for (const tk of [0.25, 0.5, 0.75]) if (t - T1 >= tk && !this.fired.has('ui' + tk)) { this.fired.add('ui' + tk); for (const e of tg) { const c = e.center(_c).clone(); g.fx.star(c, 0xffb347, 2.4, 0.12, 5); g.fx.sparks(c, 10, 0xffffff, 8, 0.06); g.fx.impact(c, this.dirTo(e), 1.0, this.theme); if (g.duel) this.strike(e, 12, 0, 0, 'light', this.dirTo(e), 'heavy', 0.04, 0.4); } audio.martialHit('huge'); g.hitstop(0.03); }
    } else if (t < T3) {
      // Phase 3: he leaps and hammers the compressed victim back into the earth.
      const k = (t - T2) / (T3 - T2);
      pose = k < 0.55 ? merge(torso(0, -0.4), L_CROUCH, { armR: [-3.0, 0.3, -0.3], armL: [-3.0, -0.3, 0.3], elbowR: [-0.4, 0, 0], elbowL: [-0.4, 0, 0] }) : merge(torso(0, 1.0), BST[3]);
      if (!this.fired.has('u3')) { this.fired.add('u3'); audio.jump(); audio.wind(1.2); g.fx.windBurst(this.pos, 0x5f7cff); g.cineShot('b_ultEnd', this); }
      const arc = Math.sin(Math.min(1, k / 0.55) * Math.PI);
      const tx = anchor.x - Math.sin(this.yaw) * 1.8, tz = anchor.z - Math.cos(this.yaw) * 1.8;
      if (!g.tower) { this.pos.x += (tx - this.pos.x) * Math.min(1, 6 * dt); this.pos.z += (tz - this.pos.z) * Math.min(1, 6 * dt); }
      this.pos.y = this.ultBaseY + (k < 0.55 ? arc * 6.5 : 0);
      if (k < 0.55) for (const e of tg) { const y = this.ultHold.height(e); if (y != null) { e.pos.y = y + 5; e.rig.setTarget(POSE_SEIZED); } }
      if (k >= 0.55 && !this.fired.has('u4')) {
        this.fired.add('u4');
        if (!g.allyActing) g.enemyFreeze = false;
        this.resetUltHold();
        audio.stomp(); audio.boom(); audio.thunder(); audio.martialHit('huge');
        g.flash(1); g.shake(1.6); g.slowmo(0.18, 1.1); g.post.impactFrame(0.12, 0xffb347);
        const L = anchor.clone().setY(this.ultBaseY);
        g.fx.cvfx.tectonicSlam(L, 7, 0x5f7cff); g.fx.pillar(L.clone(), 0xffb347, 1.2, 2.2, 22); g.fx.lightning(L.clone(), 16, 0x5f7cff);
        g.world.deform(L.x, L.z, 7, 0.9, 8, 'dent'); g.world.blast(L, 16, 20); g.fx.debris(L, 30); g.fx.crack(L, 6, 0xffb347);
        for (let k2 = 1; k2 <= 4; k2++) g.fx.ring(L, 3 + k2 * 2.5, k2 % 2 ? 0x5f7cff : 0xffb347, 0.5 + k2 * 0.08);
        g.post.shockAt(L.clone().setY(L.y + 1), 1.8, 2.0, 0.9);
        this.flyRocks(L, 10, null, true);
        for (const e of tg) this.strike(e, g.duel ? 62 : e.kind === 'boss' ? 240 : 110, 9, 11, 'launch', this.dirTo(e), 'huge', 0.02, 0.3);
        this.gainCore(30);
      }
    } else if (t < T4) {
      pose = merge(torso(0, 0.6), BST[3]);
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear();
      this.resetUltHold(); this.ultTargets = [];
      this.psy.update(0);
    }
    return pose;
  }
}
