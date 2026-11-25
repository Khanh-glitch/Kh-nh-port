import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Target } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildGarou, type GarouModel } from './garouModel';
import { GST, G_CHAINS, G_HUD_SKILLS, garouLocomotion, garouWeavePose, GAROU_COIL_CHARGE } from './garouMoves';
import type { HitDef, MoveDef } from './moves';
import { THEMES, type FxTheme } from './fx';
import { LimbRibbon } from './charVfx';
import { merge, torso } from './poses';
import type { Pose } from './rig';
import { characterAudio } from './audio';
const audio = characterAudio('garou');

const _p1 = new THREE.Vector3();
const _ax = new THREE.Vector3();

export class Garou extends Player {
  gm: GarouModel;
  /** Real-time Combat Adaptation & Monster Evolution (0..100) */
  evo = 0;
  prevEvoStage = 0;
  /** Stored kinetic energy from Water Stream Redirection (`Tá Lực Đả Lực`) */
  redirectBonus = 0;
  limbRibbons: { R: LimbRibbon; L: LimbRibbon; FR: LimbRibbon; FL: LimbRibbon };

  constructor(g: Game) {
    super(g);
    this.gm = this.m as GarouModel;
    this.char = 'garou';
    this.maxHp = 265;
    this.hp = 265;
    this.walkSpeed = 7.4;
    this.runSpeed = 10.6;
    this.auraCols = [0x2ce8ff, 0xff2e58];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'g_mach_punch', skl: 'g_dragon_slayer' };
    this.chargeTimes = { atk: 0.52, skl: 0.62 };
    this.hudSkills = G_HUD_SKILLS;
    const tU = g.fx.timeU;
    this.limbRibbons = {
      R: new LimbRibbon(g.scene, 0x2ce8ff, 0xb8ffff, tU, 0.25),
      L: new LimbRibbon(g.scene, 0x2ce8ff, 0xb8ffff, tU, 0.25),
      FR: new LimbRibbon(g.scene, 0x80ffdf, 0xffffff, tU, 0.28),
      FL: new LimbRibbon(g.scene, 0x80ffdf, 0xffffff, tU, 0.28),
    };
  }

  protected build(): HeroModel { return buildGarou(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return GST[s] ?? GST[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return garouLocomotion(phase, speed01); }
  protected chargePose(): Pose { return GAROU_COIL_CHARGE; }
  updateSpirit() { /* Bare-handed martial artist */ }
  setVisible(v: boolean) {
    this.root.visible = v;
    this.m.spirit.visible = false;
    if (this.limbRibbons) {
      Object.values(this.limbRibbons).forEach((r) => (r.mesh.visible = v));
    }
  }

  get evoStage(): 0 | 1 | 2 {
    return this.evo >= 80 ? 2 : this.evo >= 40 ? 1 : 0;
  }

  override get theme(): FxTheme {
    return this.evoStage >= 2 ? THEMES.garouEvo : THEMES.garou;
  }

  /** Garou's martial rhythm accelerates as he reads & adapts to the opponent! */
  protected override moveSpeedMult(): number {
    return this.evoStage === 2 ? 1.22 : this.evoStage === 1 ? 1.12 : 1.0;
  }

  override applyStyle(s: number, force = false) {
    if (s === this.style && !force) return;
    this.style = s;
  }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.evo = 0;
    this.prevEvoStage = 0;
    this.redirectBonus = 0;
    this.walkSpeed = 7.4;
    this.runSpeed = 10.6;
    if (this.gm) this.syncEvolutionVisuals();
  }

  private gainEvo(amt: number) {
    this.evo = Math.min(100, this.evo + amt);
    const st = this.evoStage;
    if (st > this.prevEvoStage) {
      this.prevEvoStage = st;
      const g = this.g;
      audio.evolve();
      this.syncEvolutionVisuals();
      if (st === 1) {
        this.walkSpeed = 7.9;
        this.runSpeed = 11.2;
        g.fx.ring(this.pos, 4.5, 0xff2e58, 0.45);
        g.fx.cvfx.waterStreamSpiral(() => this.pos, 0.65, 0x2ce8ff, 0xff2e58);
        g.callout('THÍCH NGHI CHIẾN ĐẤU!', `${this.displayName} bắt đầu đọc vị nhịp đánh — Bán Quái Nhân`, 'skill', this === g.player ? 'p' : 'b');
      } else if (st === 2) {
        this.walkSpeed = 8.4;
        this.runSpeed = 11.9;
        audio.boom();
        g.flash(0.5);
        g.shake(0.75);
        g.fx.cvfx.tectonicSlam(this.pos, 3.8, 0xff2e58);
        g.fx.pillar(this.pos.clone(), 0xff2e58, 0.9, 1.3, 14);
        g.post.impactFrame(0.065, 0xff3860);
        g.callout('QUÁI NHÂN THỨC TỈNH!', 'Giao Long Sát Thần — Tốc độ & Kình lực cực hạn', 'ult', this === g.player ? 'p' : 'b');
      }
    }
  }

  /** Reapply native colors after a temporary R costume, including evolution gained on its last hit. */
  syncEvolutionVisuals() {
    const st = this.evoStage;
    const hairCol = st === 2 ? 0x3a1020 : st === 1 ? 0xc42c44 : 0xe6ecf5;
    const hairEm = st === 2 ? 0x550c20 : st === 1 ? 0x300610 : 0x10141c;
    this.gm.hairMeshes.forEach((m) => {
      const mt = m.material as THREE.MeshToonMaterial;
      mt.color.setHex(hairCol);
      mt.emissive.setHex(hairEm);
    });
    const eyeRM = this.gm.eyeR.material as THREE.MeshToonMaterial;
    const eyeLM = this.gm.eyeL.material as THREE.MeshToonMaterial;
    eyeRM.color.setHex(st >= 1 ? 0xff1e3c : 0xffcf24);
    eyeRM.emissive.setHex(st >= 1 ? 0xe01030 : 0xd89800);
    eyeLM.emissive.setHex(st === 2 ? 0xffe850 : 0xd89800);
    this.gm.evoVeins.forEach((v) => (v.visible = st >= 1));
    this.gm.evoArmor.visible = st >= 2;
  }

  // ---------------- Martial Slip-Weave & Pivot Evasion ----------------
  protected override dodgePose(back: boolean, k: number): Pose {
    return garouWeavePose(back, this.sideSign, k);
  }
  protected override onDodgeStart() {
    audio.martialSwing(0.9);
    this.gainEvo(4.5);
    const col = this.evoStage >= 2 ? 0xff2e58 : 0x2ce8ff;
    this.g.fx.ring(this.pos, 1.5, col, 0.24, 0.1);
  }
  protected override onDodgeTick(dt: number) {
    this.ghostT -= dt;
    if (this.ghostT <= 0) {
      this.ghostT = 0.045;
      this.g.fx.ghost(this.root, this.evoStage >= 2 ? 0xff2e58 : 0x2ce8ff, 0.18, 0.38);
    }
  }

  // ---------------- Fighting Spirit (Zenkai) + Water Stream Force Redirection ----------------
  override takeHit(dmg: number, dir: THREE.Vector3, big: boolean, src?: Parameters<Player['takeHit']>[3], kb = 0, up = 0, silent = false, fromProj = false, by?: Player): boolean {
    const hit = super.takeHit(dmg, dir, big, src, kb, up, silent, fromProj, by);
    if (hit && this.alive) {
      // Canon Fighting Spirit: surviving blows fuels Garou's mid-battle adaptation!
      this.gainEvo(Math.min(14, 2.5 + this.lastDmg * 0.42));
    }
    return hit;
  }

  protected override tryCustomDefense(dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    // Water Stream Rock Smashing Fist: Force Redirection (`← + J` active window 0.02..0.46s)
    if (this.state === 'attack' && this.move?.special === 'redirect' && this.mt >= 0.02 && this.mt <= 0.46 && !this.fired.has('redirected')) {
      this.fired.add('redirected');
      audio.waterStream();
      audio.perfect();
      g.fx.cvfx.waterStreamSpiral(() => this.pos, 0.6, 0x2ce8ff, 0xffffff);
      g.fx.ring(this.pos, 5.0, 0x2ce8ff, 0.45);
      g.hitstop(0.14);
      g.shake(0.65);
      g.flash(0.42);
      g.slowmo(0.26, 0.52);
      this.haki = Math.min(100, this.haki + 14);
      this.gainEvo(22);

      if (fromProj) {
        // Bare-handed projectile redirection: catch & hurl back a pressurized Azure Fist-Wave!
        g.callout('LƯU THỦY HÓA GIẢI!', 'Tay không gạt chưởng — Phản kích khí áp!', 'perfect', this === g.player ? 'p' : 'b');
        const backDir = attacker?.alive ? this.dirTo(attacker) : dir.clone().negate().setY(0).normalize();
        this.yaw = Math.atan2(backDir.x, backDir.z);
        g.spawnProj('fistWave', this.pos.clone().setY(this.pos.y + 1.2), backDir, {
          t: 0, kind: 'fistWave', dmg: Math.max(20, Math.round(dmg * 1.35)), speed: 34, range: 28, react: 'knock',
        }, this);
        this.invulnT = 0.5;
        return true;
      }

      // Melee Force Redirection (`Tá Lực Đả Lực`): spin attacker off-balance & double-return their force!
      g.callout('TÁ LỰC ĐẢ LỰC!', 'Lưu Thủy Nham Toái — Chuyển hướng kình lực!', 'perfect', this === g.player ? 'p' : 'b');
      this.redirectBonus = Math.min(18, Math.max(6, Math.round(dmg * 0.75)));
      const atk = attacker;
      if (atk?.alive) {
        const pullPast = this.facing();
        atk.recoil(pullPast, 0.72, 6);
        g.damageNumber(atk.pos.clone().setY(atk.pos.y + 2.3), 0, 'info', 'MẤT TRỌNG TÂM!');
      }
      this.invulnT = 0.6;
      this.startMove('g_redirect_strike');
      return true;
    }
    return false;
  }

  // ---------------- Action & Martial Chain Routing ----------------
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) {
      const id = G_CHAINS.air[Math.min(this.airStep, 3)];
      this.airStep++;
      return id;
    }
    if (this.counterT > 0) {
      this.counterT = 0;
      this.gainEvo(10);
      return 'g_redirect_strike';
    }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'g_slip_blow';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'g_redirect';
    if (this.target && this.chainStep === 0) {
      const d = this.distTo(this.target);
      if (d > 4.2 && d < 11.5) {
        this.chainStep = 1;
        return 'g_wolf_knee';
      }
    }
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = G_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }

  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'g_crater_stomp';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'g_adaptive_blitz';
    else {
      const r = this.intent();
      id = r === 'fwd' ? 'g_fang_breaker' : r === 'back' ? 'g_iron_tempest' : 'g_roaring_stream';
    }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['g_roaring_stream', 'g_fang_breaker', 'g_iron_tempest', 'g_adaptive_blitz'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }

  // ---------------- Limb-Trajectory VFX & Force Transfer ----------------
  protected override moveStarted(mv: MoveDef) {
    const col = this.evoStage >= 2 ? 0xff2e58 : 0x2ce8ff;
    if (mv.special === 'redirect' || mv.id === 'g_roaring_stream' || mv.id === 'g_dragon_slayer') {
      audio.waterStream();
      this.g.fx.cvfx.waterStreamSpiral(() => this.pos, mv.id === 'g_dragon_slayer' ? 1.1 : 0.55, 0x2ce8ff, this.evoStage >= 1 ? 0xff2e58 : 0xb8ffff);
    }
    if (mv.id === 'g_sui2' || mv.id === 'g_mawashi' || mv.id === 'g_pivot_hook' || mv.id === 'g_tornado_kick') {
      this.g.fx.cvfx.pivotStep(this.pos, this.yaw, this.sideSign, col);
    }
  }

  protected override onHitVfx(h: HitDef) {
    const g = this.g;
    const fw = this.facing();
    const mainCol = this.evoStage >= 2 ? 0xff2e58 : 0x2ce8ff;
    const fistPos = this.gm.fistR.getWorldPosition(new THREE.Vector3());
    if (h.vfx === 'waterPalm') {
      g.fx.cvfx.machStrike(fistPos, fw, 0.72, 0x2ce8ff, 0xffffff);
    } else if (h.vfx === 'waterBarrage') {
      for (let i = 0; i < 3; i++) {
        const off = this.pos.clone().addScaledVector(fw, 1.3).add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.85 + Math.random() * 0.75, (Math.random() - 0.5) * 0.9));
        g.fx.cvfx.machStrike(off, fw, 0.45, i % 2 && this.evoStage >= 1 ? 0xff2e58 : 0x2ce8ff, 0xffffff);
      }
    } else if (h.vfx === 'faJin' || h.vfx === 'machPunch') {
      g.fx.cvfx.machStrike(fistPos, fw, h.vfx === 'faJin' ? 1.25 : 1.05, mainCol, 0xffffff);
    } else if (h.vfx === 'whirlKick') {
      const center = this.pos.clone().addScaledVector(fw, 1.5).setY(this.pos.y + 1.1);
      g.fx.cvfx.whirlwindCuts(center, 2.4, this.evoStage >= 1 ? 7 : 5, this.evoStage >= 2 ? 0xff4068 : 0x80ffdf);
    } else if (h.vfx === 'axeSlam') {
      const impact = this.groundPoint(this.pos.clone().addScaledVector(fw, 1.5));
      g.fx.cvfx.tectonicSlam(impact, 3.0, mainCol);
    } else if (h.vfx === 'crossFang') {
      g.fx.cvfx.machStrike(fistPos, fw, 1.35, 0xff2e58, 0x2ce8ff);
      g.fx.cvfx.whirlwindCuts(this.pos.clone().addScaledVector(fw, 1.8).setY(this.pos.y + 1.15), 2.9, 8, 0x2ce8ff);
    }
  }

  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, h?: HitDef) {
    this.gainEvo(Math.min(7.5, 1.8 + d * 0.25));
    // Apply stored `Tá Lực Đả Lực` bonus kinetic damage on redirected counter!
    if (this.redirectBonus > 0 && this.move?.id === 'g_redirect_strike') {
      const extra = this.redirectBonus;
      this.redirectBonus = 0;
      if (e instanceof Player) e.hp = Math.max(1, e.hp - extra);
      else e.hp = Math.max(0, e.hp - extra);
      this.g.damageNumber(e.pos.clone().setY(e.pos.y + 2.5), extra, 'crit', `+${extra} PHẢN LỰC!`);
    }
    // Signature One Punch Man / Garou rear exit-blow shockwave behind opponent's back on heavy martial blows!
    if ((h && (h.sfx === 'heavy' || h.sfx === 'huge')) || d >= 11) {
      const col = this.evoStage >= 2 ? 0xff2e58 : 0x2ce8ff;
      if (!this.authoredArtFinish(e)) this.g.fx.cvfx.exitBlowout(e.center(), dir, d >= 16 ? 1.15 : 0.78, col);
      this.g.world.blast(e.pos, 10, d >= 16 ? 12 : 7);
    }
  }

  protected override updateTrails(act: boolean) {
    const limbs = this.state === 'attack' && this.move?.limbs ? this.move.limbs : null;
    const whirl =
      this.state === 'attack' && !!this.move &&
      (this.move.id.includes('mawashi') || this.move.id.includes('pivot') || this.move.id.includes('tornado') || this.move.id.includes('rankyaku') || this.move.id.includes('iron'));
    const evo = this.evoStage;

    // Style ribbons dynamically: Stage 0 = Azure Water / Emerald Whirlwind; Stage 1+ = Dual Water + Crimson Cross-Fang!
    this.limbRibbons.L.setStyle(0x2ce8ff, 0xc8ffff, whirl);
    this.limbRibbons.R.setStyle(evo >= 1 ? 0xff2e58 : 0x2ce8ff, evo >= 1 ? 0xffb868 : 0xc8ffff, whirl || evo >= 2);
    this.limbRibbons.FR.setStyle(evo >= 2 ? 0xff2e58 : 0x80ffdf, 0xffffff, true);
    this.limbRibbons.FL.setStyle(0x2ce8ff, 0x80ffdf, true);

    const fw = this.facing();
    _ax.set(-fw.z, 0.35, fw.x).normalize();

    const rOn = (act && (!limbs || limbs.includes('R'))) || this.state === 'dodge' || this.state === 'ult';
    const lOn = (act && (!limbs || limbs.includes('L'))) || this.state === 'dodge' || this.state === 'ult';
    const frOn = (act && !!limbs && limbs.includes('FR')) || this.state === 'ult';
    const flOn = (act && !!limbs && limbs.includes('FL')) || this.state === 'ult';

    this.limbRibbons.R.push(this.gm.fistR.getWorldPosition(_p1), _ax, rOn);
    this.limbRibbons.L.push(this.gm.fistL.getWorldPosition(_p1), _ax, lOn);
    this.limbRibbons.FR.push(this.gm.heelR.getWorldPosition(_p1), _ax, frOn);
    this.limbRibbons.FL.push(this.gm.heelL.getWorldPosition(_p1), _ax, flOn);
  }

  // ---------------- Ultimate: Ōgi — Shinsatsuken · Thần Sát Quyền (God Slayer Instant Attack) ----------------
  override startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult';
    this.ultT = 0;
    this.ultIdx = 0;
    this.haki = 0;
    this.gainEvo(100); // Full Awakened Monster Transformation!
    this.move = null;
    this.vel.set(0, 0, 0);
    this.fired.clear();
    this.applyStyle(3);
    if (!g.tower) g.enemyFreeze = true;

    const o = this.opp;
    if (g.duel) {
      this.ultTargets = o && o.alive ? new Array(8).fill(o) : [];
      if (o && o.state !== 'ult') o.frozen = true;
    } else {
      this.ultTargets = this.foes
        .filter((e) => e.alive && Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 24)
        .sort((a, b) => this.distTo(a) - this.distTo(b))
        .slice(0, 8);
    }
    const mainTgt = o ?? this.ultTargets[0] ?? null;
    if (mainTgt) {
      const d = this.dirTo(mainTgt);
      this.yaw = Math.atan2(d.x, d.z);
    }

    g.callout(...ULTIMATES.garou, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Kaigō. Shinsatsuken');
    g.cineShot('g_ult', this);
    g.say2(this, 'Võ thuật tối thượng của ta... sẽ nghiền nát mọi công lý giả tạo!');
    audio.gong();
    audio.evolve();
    g.flash(0.6);
    g.fx.cvfx.tectonicSlam(this.pos, 4.5, 0xff2e58);
    g.fx.cvfx.waterStreamSpiral(() => this.pos, 1.45, 0x2ce8ff, 0xff2e58);
    g.post.shockAt(this.pos.clone().setY(this.pos.y + 1.1), 1.1, 1.6, 0.7);
  }

  override updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT;
    const N = 8, step = 0.1, T1 = 1.35, T2 = T1 + N * step + 0.18, T3 = T2 + 1.05;
    let pose: Pose = GAROU_COIL_CHARGE;

    if (t < T1) {
      // Phase 1: God Slayer Stance — twin crimson-cyan martial dragons coil & fracture the earth!
      g.fx.aura(this.pos, Math.random() < 0.5 ? 0xff2e58 : 0x2ce8ff, 5, 2.5);
      g.fx.chargeIn(this.pos, Math.random() < 0.5 ? 0xff2e58 : 0x2ce8ff, 4, 4.2);
      if (t > 0.65 && !this.fired.has('gc1')) {
        this.fired.add('gc1');
        audio.waterStream();
        g.fx.ring(this.pos, 6.5, 0x2ce8ff, 0.55);
        g.fx.ring(this.pos, 4.5, 0xff2e58, 0.45);
        g.shake(0.5);
      }
    } else if (t < T2) {
      // Phase 2: Omnidirectional Hypersonic Martial Blitz (8 consecutive punches, elbows, knees & kicks!)
      if (!this.fired.has('gu1')) {
        this.fired.add('gu1');
        audio.martialHit('huge');
        g.flash(0.9);
        g.post.impactFrame(0.07, 0xff3860);
      }
      const i = Math.floor((t - T1) / step);
      const targets = this.ultTargets;
      if (targets.length && i < N && i >= this.ultIdx) {
        const e = targets[i % targets.length];
        this.ultIdx = i + 1;
        if (e && e.alive) {
          const from = this.pos.clone();
          const a = i * 2.35 + 0.5;
          if (!g.tower) this.pos.set(e.pos.x + Math.sin(a) * 2.2, (i % 3 === 2 ? 0.9 : 0), e.pos.z + Math.cos(a) * 2.2);
          this.collideTerrain();
          const dd = this.dirTo(e);
          this.yaw = Math.atan2(dd.x, dd.z);
          g.fx.ghost(this.root, i % 2 ? 0x2ce8ff : 0xff2e58, 0.36, 0.65);
          g.fx.dashLine(from, this.pos, this.theme, 1.0);
          g.fx.cvfx.machStrike(e.center(), dd, 0.95, i % 2 ? 0x2ce8ff : 0xff2e58, 0xffffff);
          audio.martialHit('heavy');
          if (g.duel) this.strike(e, 5, 0.3, 0, 'light', dd, 'heavy', 0.02, 0.25);
        }
      }
      pose = this.ultIdx % 2
        ? merge(torso(-0.95, 0.42), GST[2])
        : merge(torso(0.95, -0.25), GST[1]);
    } else if (t < T3) {
      // Phase 3: Final God Slayer Earth-Shattering Fa-Jin Straight Punch!
      if (!this.fired.has('gu2')) {
        this.fired.add('gu2');
        const mainTgt = this.opp ?? this.ultTargets[0] ?? null;
        if (mainTgt) {
          const dd = this.dirTo(mainTgt);
          if (!g.tower) this.pos.copy(mainTgt.pos).addScaledVector(dd, -(2.4 + mainTgt.radius)).setY(0);
          this.collideTerrain();
          this.yaw = Math.atan2(dd.x, dd.z);
        }
        g.cineShot('g_ultEnd', this);
        audio.charge();
      }
      pose = t < T2 + 0.36
        ? GAROU_COIL_CHARGE
        : merge(torso(-1.1, 0.58), GST[1], { armR: [-1.54, 0.06, 0], elbowR: [0, 0, 0], armL: [0.55, -0.3, 0.35], elbowL: [-1.85, 0, 0] });

      if (t > T2 + 0.36 && !this.fired.has('gu3')) {
        this.fired.add('gu3');
        g.enemyFreeze = false;
        if (this.opp) this.opp.frozen = false;
        const fw = this.facing();
        audio.martialHit('huge');
        audio.boom();
        audio.thunder();
        g.flash(1);
        g.shake(1.5);
        g.slowmo(0.18, 1.15);
        g.post.impactFrame(0.11, 0xff3860);

        const fistOrigin = this.pos.clone().addScaledVector(fw, 1.5).setY(this.pos.y + 1.25);
        g.fx.cvfx.machStrike(fistOrigin, fw, 2.4, 0xff2e58, 0x2ce8ff);
        g.fx.cvfx.tectonicSlam(this.pos.clone().addScaledVector(fw, 2.5), 6.0, 0xff2e58);
        for (let k = 1; k <= 6; k++) {
          const p = this.pos.clone().addScaledVector(fw, k * 3.6);
          g.fx.ring(p.clone().setY(p.y + 1.2), 2.5 + k * 0.7, k % 2 ? 0x2ce8ff : 0xff2e58, 0.42, 0, true);
          g.fx.crack(p, 3.0, k % 2 ? 0x2ce8ff : 0xff2e58);
        }
        g.world.blast(this.pos.clone().addScaledVector(fw, 8), 26, 18);

        const hitSet = g.duel ? (this.opp && this.opp.alive ? [this.opp] : []) : this.foes.filter((e) => e.alive);
        for (const e of hitSet) {
          g.fx.cvfx.exitBlowout(e.center(), fw, 1.8, 0xff2e58);
          this.strike(e, g.duel ? 80 : e.kind === 'boss' ? 235 : 95, 14, 13, 'launch', this.dirTo(e), 'huge', 0.03, 0.35);
        }
        g.say2(this, 'Ta đã đọc thấu mọi chuyển động của ngươi rồi!');
      }
    } else {
      this.state = 'move';
      this.invulnT = 0.55;
      this.fired.clear();
      g.enemyFreeze = false;
      if (this.opp) this.opp.frozen = false;
    }
    return pose;
  }

  protected override postUpdate(dt: number) {
    const g = this.g;
    // Pull nearby sakura petals into a flowing martial vortex during Water Stream / Cross-Fang / Charging!
    if (
      this.chargeAtk > 0.15 || this.chargeSkl > 0.15 || this.state === 'ult' ||
      (this.state === 'attack' && (this.move?.special === 'redirect' || this.move?.id === 'g_roaring_stream' || this.move?.id === 'g_dragon_slayer'))
    ) {
      g.world.swirl(this.pos, 10.5, 12, dt);
    }
    // Ambient martial chi steam & Cross-Fang hand wisps at Stage 1+
    if (this.evoStage >= 1 && this.root.visible && Math.random() < dt * (this.evoStage === 2 ? 14 : 6)) {
      g.fx.aura(this.pos, Math.random() < 0.5 ? 0x2ce8ff : 0xff2e58, 1, 1.9);
      const lh = this.gm.fistL.getWorldPosition(new THREE.Vector3());
      const rh = this.gm.fistR.getWorldPosition(new THREE.Vector3());
      g.fx.glow.spawn(lh.x, lh.y, lh.z, 0, 1.5, 0, 0.25, 0.05, 0x2ce8ff, -0.5, 1);
      g.fx.glow.spawn(rh.x, rh.y, rh.z, 0, 1.5, 0, 0.25, 0.05, 0xff2e58, -0.5, 1);
    }
  }
}
