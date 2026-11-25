import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Target } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildSasuke, type SasukeModel } from './sasukeModel';
import { SST, S_CHAINS, S_HUD_SKILLS, sasukeLocomotion, SASUKE_SEAL_CHARGE } from './sasukeMoves';
import type { HitDef, MoveDef } from './moves';
import { merge, torso, L_CROUCH, L_KICKBACK, L_LUNGE, A_BACK_R } from './poses';
import type { Pose } from './rig';
import { characterAudio } from './audio';
const audio = characterAudio('sasuke');

const _v = new THREE.Vector3();

export class Sasuke extends Player {
  sm: SasukeModel;
  /** Sharingan -> Mangekyō -> Six-Paths Rinnegan insight (0..100) */
  eyePower = 0;
  /** Active Amaterasu black-flame burn on a target */
  burnTarget: Target | null = null;
  burnT = 0;
  burnTick = 0;
  private arcTimer = 0;

  constructor(g: Game) {
    super(g);
    this.sm = this.m as SasukeModel;
    this.char = 'sasuke';
    this.maxHp = 255;
    this.hp = 255;
    this.walkSpeed = 7.7;
    this.runSpeed = 10.8;
    this.auraCols = [0x45a8ff, 0xb458ff];
    this.chargeStyle = 0;
    this.chargeMoves = { atk: 's_gokakyu', skl: 's_kirin' };
    this.chargeTimes = { atk: 0.52, skl: 0.62 };
    this.hudSkills = S_HUD_SKILLS;
  }

  protected build(): HeroModel { return buildSasuke(); }
  protected trailColors() { return [0x4db8ff, 0xb458ff]; }
  protected trailInk() { return false; }
  stance(s: number): Pose { return SST[s] ?? SST[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return sasukeLocomotion(phase, speed01, this.style); }
  protected chargePose(): Pose { return SASUKE_SEAL_CHARGE; }
  updateSpirit() { /* Sasuke uses Susanoo & Ninjutsu instead of floating sword */ }
  setVisible(v: boolean) { this.root.visible = v; this.m.spirit.visible = false; }

  get eyeStage(): 0 | 1 | 2 {
    return this.eyePower >= 75 ? 2 : this.eyePower >= 35 ? 1 : 0;
  }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.eyePower = 0;
    this.burnTarget = null;
    this.burnT = 0;
    this.m.rig.body.scale.set(1, 1, 1);
    if (this.sm) {
      this.sm.chidoriHand.visible = false;
      this.sm.susanooRibs.visible = false;
      this.sm.susanooAvatar.visible = false;
    }
  }

  /** Allow opponents & AI to read Mangekyō Amaterasu & Sky-Dragon Kirin timing for Perfect Dodge! */
  override threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    if (this.state === 'attack' && this.move) {
      const d = Math.hypot(px.x - this.pos.x, px.z - this.pos.z);
      if (this.move.special === 'amaterasu' && d < 16 && this.mt <= 0.25) {
        best = Math.min(best, Math.max(0, 0.24 - this.mt));
      } else if (this.move.special === 'kirin' && d < 20 && this.mt <= 0.58) {
        best = Math.min(best, Math.max(0, 0.56 - this.mt));
      } else if (this.move.special === 'swap' && d < 18 && this.mt <= 0.29) {
        best = Math.min(best, Math.max(0, 0.28 - this.mt));
      }
    }
    return best;
  }

  // ---------------- Shunshin no Jutsu (Body Flicker Vanish & Materialize) ----------------
  protected dodgePose(back: boolean): Pose {
    return back
      ? merge(torso(-0.15, -0.25), L_KICKBACK, A_BACK_R, { armL: [-0.8, -0.5, 0.2], elbowL: [-1.4, 0, 0] })
      : merge(torso(-0.1, 0.65), L_CROUCH, A_BACK_R, { armL: [0.8, 0.1, 0.35], elbowL: [-0.2, 0, 0] });
  }
  protected onDodgeStart() {
    const g = this.g;
    // Leave behind a crackling lightning-and-void Uchiha Shunshin clone at departure point!
    g.fx.ghost(this.root, 0x4db8ff, 0.28, 0.65);
    g.fx.sparks(this.pos.clone().setY(this.pos.y + 1.0), 10, 0x58c8ff, 8, 0.06);
    g.fx.bolt(this.pos.clone().setY(this.pos.y + 0.3), this.pos.clone().setY(this.pos.y + 1.7), 0xb458ff, 0.18, 0.3, 0.05, false);
    this.eyePower = Math.min(100, this.eyePower + 4);
  }
  protected onDodgeTick(dt: number, k: number) {
    const g = this.g;
    // True Shinobi Shunshin: body compresses into a razor-thin lightning streak mid-flicker!
    const vanish = k > 0.08 && k < 0.68;
    if (vanish) {
      this.m.rig.body.scale.set(0.06, 1.25, 0.06);
      this.ghostT -= dt;
      if (this.ghostT <= 0) {
        this.ghostT = 0.045;
        const p = this.pos.clone().setY(this.pos.y + 1.0);
        g.fx.bolt(p.clone().addScaledVector(this.dodgeDir, -0.9), p, Math.random() < 0.5 ? 0x4db8ff : 0xb458ff, 0.14, 0.28, 0.04, false);
      }
    } else {
      this.m.rig.body.scale.set(1, 1, 1);
    }
  }
  protected onDodgeEnd() {
    this.m.rig.body.scale.set(1, 1, 1);
    this.g.fx.ring(this.pos, 1.5, 0x4db8ff, 0.22, 0.08);
  }

  // ---------------- Action & Tactical Move Selection ----------------
  selectAttack(): string {
    const g = this.g;
    if (!this.grounded) {
      const id = S_CHAINS.air[Math.min(this.airStep, 3)];
      this.airStep++;
      return id;
    }
    if (this.counterT > 0) {
      this.counterT = 0;
      return 's_ameno_counter';
    }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 's_raikou';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 's_susanoo_guard';
    if (this.target && this.chainStep === 0) {
      const d = this.distTo(this.target);
      if (d > 4.6 && d < 12.5) {
        this.chainStep = 1;
        return 's_shunshin_giri';
      }
    }
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = S_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }

  selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 's_susanoo_dive';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 's_goryuka';
    else {
      const r = this.intent();
      id = r === 'fwd' ? 's_amaterasu' : r === 'back' ? 's_amenotejikara' : 's_chidori';
    }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['s_chidori', 's_amaterasu', 's_amenotejikara', 's_goryuka'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }

  // ---------------- Amenotejikara True Space-Time Coordinate Swap ----------------
  private executeAmenotejikara(withSwap = true) {
    const g = this.g;
    const tgt = this.cinematicTarget();
    const oldMe = this.pos.clone();
    audio.rinnegan();
    g.fx.cvfx.dojutsuFlash(oldMe.clone().setY(oldMe.y + 1.8), true, 1.85);
    g.fx.cvfx.amenotejikaraRift(oldMe, 0xb458ff, 1.05);
    g.world.blast(oldMe, 8, 7);
    this.eyePower = Math.min(100, this.eyePower + 16);

    if (tgt && this.distTo(tgt) < 18) {
      const oldTgt = tgt.pos.clone();
      g.fx.cvfx.amenotejikaraRift(oldTgt, 0x58c8ff, 1.05);
      g.fx.bolt(oldMe.clone().setY(oldMe.y + 1.1), oldTgt.clone().setY(oldTgt.y + 1.1), 0xc068ff, 0.28, 0.65, 0.06, true);
      if (withSwap && tgt.kind !== 'boss') {
        // Literally swap spatial positions of Sasuke and opponent!
        const dirToOld = oldMe.clone().sub(oldTgt).setY(0);
        if (dirToOld.lengthSq() < 0.01) dirToOld.set(0, 0, 1);
        dirToOld.normalize();
        // Place target at Sasuke's old spot, and place Sasuke right behind target's new spot for a lethal blindside!
        tgt.pos.copy(oldMe).setY(tgt.pos.y);
        if (tgt instanceof Player) tgt.collideTerrain();
        else g.world.collide(tgt.pos, tgt.radius);
        this.pos.copy(tgt.pos).addScaledVector(dirToOld, -(tgt.radius + 1.35)).setY(this.pos.y);
        this.collideTerrain();
        const faceDir = this.dirTo(tgt);
        this.yaw = Math.atan2(faceDir.x, faceDir.z);
        g.damageNumber(tgt.pos.clone().setY(tgt.pos.y + 2.3), 0, 'info', 'HOÁN VỊ KHÔNG GIAN!');
      } else {
        // Against giant boss or counter-blink: warp directly behind their blind spot
        const d = this.dirTo(tgt);
        this.pos.copy(oldTgt).addScaledVector(d, tgt.radius + 1.25).setY(this.pos.y);
        this.collideTerrain();
        const faceDir = this.dirTo(tgt);
        this.yaw = Math.atan2(faceDir.x, faceDir.z);
      }
      g.post.impactFrame(0.055, 0xc068ff);
    } else {
      // Blink forward through space if no target in range
      const fw = this.wish.lengthSq() > 0.01 ? this.wish : this.facing();
      this.pos.addScaledVector(fw, 6.5);
      this.collideTerrain();
      g.fx.cvfx.amenotejikaraRift(this.pos, 0xb458ff, 0.95);
    }
  }

  // ---------------- Move Hooks & Custom Defenses ----------------
  protected moveStarted(mv: MoveDef) {
    this.m.rig.body.scale.set(1, 1, 1);
    if (mv.id === 's_chidori' || mv.id === 's_chidori_rush' || mv.id === 's_eiso' || mv.id === 's_nagashi' || mv.id === 's_ameno_counter') {
      audio.chidori(mv.dur * 0.8);
    } else if (mv.id === 's_gokakyu' || mv.id === 's_goryuka' || mv.id === 's_hosenka') {
      audio.katon(mv.id !== 's_hosenka');
    } else if (mv.id === 's_shuriken' || mv.id === 's_senbon') {
      audio.shuriken();
    } else if (mv.id === 's_amaterasu') {
      audio.amaterasu();
    } else if (mv.id === 's_kirin') {
      audio.thunder();
      audio.chidori(0.9);
    }
    if (mv.id === 's_ameno_counter') {
      this.executeAmenotejikara(false);
    }
  }

  protected tryCustomDefense(_dmg: number, _dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    // Susanoo Crystalline Ribcage Guard (`← + J`): absorbs strike & erupts Amaterasu counter!
    if (this.state === 'attack' && this.move?.special === 'susanooGuard' && this.mt >= 0.02 && this.mt <= 0.36 && !this.fired.has('sguard')) {
      this.fired.add('sguard');
      audio.clang();
      audio.amaterasu();
      const c = this.pos.clone().setY(this.pos.y + 1.2);
      g.fx.cvfx.amaterasuIgnite(this.pos.clone(), 1.15, 1.5);
      g.fx.ring(this.pos, 5.2, 0xb458ff, 0.45);
      g.fx.star(c, 0xc068ff, 3.6, 0.2, 6, 0xffffff);
      g.hitstop(0.14);
      g.shake(0.65);
      g.slowmo(0.28, 0.5);
      g.callout('SUSANOO HỘ THÂN!', 'Hắc Viêm Phản Kích', 'perfect', this === g.player ? 'p' : 'b');
      this.haki = Math.min(100, this.haki + 12);
      this.eyePower = Math.min(100, this.eyePower + 24);
      const target = attacker;
      if (!fromProj && target?.alive) {
        const pushDir = target.pos.clone().sub(this.pos).setY(0).normalize();
        target.recoil(pushDir, 0.65, 8);
      }
      this.counterT = 1.6;
      this.invulnT = 0.55;
      return true;
    }
    return false;
  }

  protected onHitVfx(h: HitDef) {
    const g = this.g;
    const fw = this.facing();
    if (h.vfx === 'chidoriSpear') {
      const handPos = this.sm.chidoriHand.getWorldPosition(new THREE.Vector3());
      g.fx.cvfx.chidoriSpear(handPos, this.yaw, 5.7);
    } else if (h.vfx === 'nagashi') {
      g.fx.cvfx.chidoriNagashi(this.pos, 4.2);
    } else if (h.vfx === 'kagutsuchi') {
      g.fx.cvfx.susanooSlash(this.pos, this.yaw, true);
    } else if (h.vfx === 'chidori') {
      const p = this.pos.clone().addScaledVector(fw, 1.4).setY(this.pos.y + 1.1);
      g.fx.lightning(p, 8, 0x4db8ff);
    }
  }

  protected onStrikeLanded(e: Target, d: number, _dir: THREE.Vector3, h?: HitDef) {
    this.eyePower = Math.min(100, this.eyePower + Math.min(12, 3 + d * 0.28));
    // Kagutsuchi / Enton hits ignite lingering black Amaterasu flames on the victim!
    if (h?.vfx === 'kagutsuchi' || this.move?.id === 's_kagutsuchi' || this.move?.id === 's_susanoo_dive') {
      this.igniteTarget(e, 2.2);
    }
    // Sharingan Stage 2+: extra forked lightning arcs jump off Kusanagi strikes
    if (this.eyeStage >= 1 && Math.random() < 0.55) {
      const c = e.center();
      this.g.fx.bolt(this.center(), c, this.eyeStage >= 2 ? 0xb458ff : 0x4db8ff, 0.16, 0.35, 0.045, false);
    }
  }

  private igniteTarget(e: Target, dur = 2.5) {
    this.burnTarget = e;
    this.burnT = dur;
    this.burnTick = 0.45;
    this.g.fx.cvfx.amaterasuIgnite(e.pos.clone(), 0.95, dur, () => (e.alive ? e.pos : null));
  }

  protected moveTick(mv: MoveDef, t: number, _prevT: number, dt: number) {
    const g = this.g;
    // Chidori ground-furrow sparks while dashing!
    if ((mv.id === 's_chidori' || mv.id === 's_chidori_rush') && t >= 0.18 && t <= 0.37) {
      if (Math.random() < 0.75) g.fx.cvfx.chidoriGroundPlow(this.pos, this.facing());
    }
    // Launch follow-up on Susanoo Guard launcher (`← + J` then Jump or hold J)
    if (mv.id === 's_susanoo_guard' && t >= 0.19 && !this.fired.has('slf')) {
      this.fired.add('slf');
      const inp = this.controls;
      if (this.moveHitAny && (inp.held.atk || this.buffer?.a === 'jump')) {
        this.vel.y = 13.4;
        this.grounded = false;
        this.jumps = 1;
        this.airStep = 0;
        this.airDodged = false;
        g.fx.windBurst(this.pos, 0x4db8ff);
        audio.jump();
      }
    }
    // Rinnegan Amenotejikara (`← + K`): Swap positions at t = 0.15s right before the slash!
    if (mv.special === 'swap' && t >= 0.15 && !this.fired.has('swapped')) {
      this.fired.add('swapped');
      this.executeAmenotejikara(true);
    }
    // Mangekyō Amaterasu (`→ + K`): Sight-ignition at target's exact position!
    if (mv.special === 'amaterasu' && t >= 0.04 && !this.fired.has('amaEye')) {
      this.fired.add('amaEye');
      g.fx.cvfx.dojutsuFlash(this.pos.clone().setY(this.pos.y + 1.85), false, 1.75);
    }
    if (mv.special === 'amaterasu' && t >= 0.24 && !this.fired.has('ama')) {
      this.fired.add('ama');
      const tgt = this.target && this.target.alive && this.distTo(this.target) < 16 ? this.target : null;
      const castPos = tgt ? tgt.pos.clone() : this.pos.clone().addScaledVector(this.facing(), 5.5);
      g.fx.star(this.sm.eyeR.getWorldPosition(new THREE.Vector3()), 0xff1838, 1.4, 0.22, 4, 0xffffff);
      g.post.impactFrame(0.06, 0xd928ff);
      g.fx.cvfx.amaterasuIgnite(castPos, 1.25, 2.6, tgt ? () => (tgt.alive ? tgt.pos : null) : undefined);
      g.world.blast(castPos, 8, 8);
      g.shake(0.5);
      // Hit foes in the Amaterasu sight-ignition zone
      for (const e of this.foes) {
        if (!e.alive) continue;
        if (Math.hypot(e.pos.x - castPos.x, e.pos.z - castPos.z) < e.radius + 2.3) {
          this.strike(e, 15, 3, 4, 'heavy', this.dirTo(e), 'heavy', 0.09, 0.45);
          this.igniteTarget(e, 2.6);
        }
      }
    }
    // Kirin (`Hold K`): Atmospheric storm buildup + Sky-Dragon strike at t = 0.56s!
    if (mv.special === 'kirin') {
      if (t < 0.56) {
        g.darkA = Math.max(g.darkA, 0.55);
        if (Math.random() < dt * 14) {
          const swordTip = this.m.swords[0].tip.getWorldPosition(new THREE.Vector3());
          g.fx.bolt(swordTip, swordTip.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 4 + Math.random() * 4, (Math.random() - 0.5) * 3)), 0x58c8ff, 0.14, 0.45, 0.05, false);
        }
      } else if (!this.fired.has('kirinHit')) {
        this.fired.add('kirinHit');
        const tgt = this.target && this.target.alive && this.distTo(this.target) < 20 ? this.target : null;
        const strikePos = this.groundPoint(tgt ? tgt.pos.clone() : this.pos.clone().addScaledVector(this.facing(), 6.5));
        audio.thunder();
        audio.boom();
        g.flash(0.95);
        g.shake(1.15);
        g.fx.cvfx.kirinStrike(strikePos);
        g.world.blast(strikePos, 18, 14);
        for (const e of this.foes) {
          if (!e.alive) continue;
          if (Math.hypot(e.pos.x - strikePos.x, e.pos.z - strikePos.z) < e.radius + 4.8 && Math.abs(e.pos.y - strikePos.y) < 4) {
            this.strike(e, 34, 9, 12, 'launch', this.dirTo(e), 'huge', 0.15, 0.9);
          }
        }
      }
    }
  }

  // ---------------- Ultimate: Ōgi — Kanseitai Susanoo · Indra no Ya ----------------
  override startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult';
    this.ultT = 0;
    this.ultIdx = 0;
    this.haki = 0;
    this.eyePower = 100;
    this.move = null;
    this.vel.set(0, 0, 0);
    this.fired.clear();
    this.applyStyle(3);
    if (!g.tower) g.enemyFreeze = true;

    const o = this.opp;
    if (g.duel) {
      this.ultTargets = o && o.alive ? new Array(6).fill(o) : [];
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

    this.sm.susanooAvatar.visible = true;
    this.sm.indrasArrow.visible = true;
    g.callout(...ULTIMATES.sasuke, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Susanoo. Indra no Ya');
    g.cineShot('s_ult', this);
    g.say2(this, 'Hãy chiêm ngưỡng sức mạnh tối thượng của Uchiha... Mũi Tên Indra!');
    audio.gong();
    audio.rinnegan();
    audio.chidori(1.3);
    g.flash(0.6);
    g.fx.runeCircle(() => this.pos, 2.0, 0xb458ff, 5.2);
    g.fx.pillar(this.pos.clone(), 0x8c38ff, 1.5, 1.8, 20);
    g.post.shockAt(this.pos.clone().setY(this.pos.y + 1.5), 1.1, 1.6, 0.75);
  }

  get ultimateBow() { return this.sm.susanooAvatar; }
  get ultimateArrow() { return this.sm.indrasArrow; }

  override updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT;
    const T1 = 1.45, N = 6, step = 0.12, T2 = T1 + N * step + 0.2, T3 = T2 + 1.15;
    let pose: Pose = merge(torso(0, 0.12), SST[3], { armL: [-1.45, -0.35, 0.2], armR: [-1.25, 0.65, -0.2] });

    if (t < T1) {
      // Phase 1: Complete Susanoo manifests & draws back the Lightning Bow of Indra!
      const grow = Math.min(1, t / 0.45);
      this.sm.susanooAvatar.scale.setScalar(0.35 + grow * 0.65);
      this.sm.indrasArrow.position.z = 1.8 - Math.min(1, t / T1) * 1.1;
      g.fx.aura(this.pos, Math.random() < 0.5 ? 0x9a42ff : 0x4db8ff, 5, 4.5);
      g.fx.chargeIn(this.pos.clone().setY(this.pos.y + 2.8), Math.random() < 0.5 ? 0x58c8ff : 0xd928ff, 4, 5.5);
      if (Math.random() < 0.22) {
        const bowTip = this.pos.clone().setY(this.pos.y + 3.2).addScaledVector(this.facing(), 2.2);
        g.fx.bolt(bowTip.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6)), bowTip, 0x58c8ff, 0.16, 0.55, 0.06, true);
      }
      if (t > 0.7 && !this.fired.has('sc1')) {
        this.fired.add('sc1');
        audio.thunder();
        g.fx.ring(this.pos, 7, 0xb458ff, 0.65);
        g.shake(0.45);
      }
    } else if (t < T2) {
      // Phase 2: Amenotejikara Six-Paths Space-Time Blitz!
      if (!this.fired.has('su1')) {
        this.fired.add('su1');
        this.sm.susanooAvatar.visible = false;
        audio.rinnegan();
        g.flash(0.85);
        g.post.impactFrame(0.07, 0xb458ff);
      }
      const i = Math.floor((t - T1) / step);
      const targets = this.ultTargets;
      if (targets.length && i < N && i >= this.ultIdx) {
        const e = targets[i % targets.length];
        this.ultIdx = i + 1;
        if (e && e.alive) {
          const from = this.pos.clone();
          const a = i * 2.15 + 0.4;
          if (!g.tower) this.pos.set(e.pos.x + Math.sin(a) * 3.1, 0, e.pos.z + Math.cos(a) * 3.1);
          this.collideTerrain();
          const dd = this.dirTo(e);
          this.yaw = Math.atan2(dd.x, dd.z);
          g.fx.cvfx.amenotejikaraRift(from, 0xb458ff, 0.75);
          g.fx.bolt(from.clone().setY(from.y + 1.1), this.pos.clone().setY(this.pos.y + 1.1), i % 2 ? 0x4db8ff : 0xd928ff, 0.25, 0.45, 0.06, true);
          g.fx.slash(e.pos, this.yaw, { roll: (i % 3) * 0.9 - 0.9, a0: -135, a1: 125, r: 2.8, w: 1.4, col: i % 2 ? 0x4db8ff : 0xb458ff }, 1.2, 1, { power: 0.85, theme: this.theme });
          audio.swing(1.35);
          if (g.duel) this.strike(e, 6, 0.4, 0, 'light', dd, 'heavy', 0.02, 0.25);
        }
      }
      pose = merge(torso(this.ultIdx % 2 ? 0.75 : -0.75, 0.42), L_LUNGE, SST[3]);
    } else if (t < T3) {
      // Phase 3: Re-manifest Towering Susanoo at standoff range & fire INDRA NO YA!
      if (!this.fired.has('su2')) {
        this.fired.add('su2');
        const mainTgt = this.opp ?? this.ultTargets[0] ?? null;
        if (mainTgt) {
          const dd = this.dirTo(mainTgt);
          if (!g.tower) this.pos.copy(mainTgt.pos).addScaledVector(dd, -(7.5 + mainTgt.radius)).setY(0);
          this.collideTerrain();
          this.yaw = Math.atan2(dd.x, dd.z);
        }
        this.sm.susanooAvatar.visible = true;
        this.sm.susanooAvatar.scale.setScalar(1.08);
        this.sm.indrasArrow.visible = true;
        g.cineShot('s_ultEnd', this);
        audio.chidori(0.7);
      }
      if (t > T2 + 0.38 && !this.fired.has('su3')) {
        this.fired.add('su3');
        this.sm.indrasArrow.visible = false;
        g.enemyFreeze = false;
        if (this.opp) this.opp.frozen = false;
        const fw = this.facing();
        audio.thunder();
        audio.boom();
        audio.amaterasu();
        g.flash(1);
        g.shake(1.45);
        g.slowmo(0.2, 1.15);

        // Colossal Arrow of Indra lightning-and-Amaterasu cataclysm!
        const startPt = this.pos.clone().setY(this.pos.y + 2.6).addScaledVector(fw, 2.0);
        const endPt = this.pos.clone().setY(this.pos.y + 1.0).addScaledVector(fw, 32);
        for (let b = 0; b < 6; b++) {
          g.fx.bolt(startPt, endPt.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3)), b === 0 ? 0xffffff : b % 2 ? 0x4db8ff : 0xb458ff, 0.65, 1.4, b === 0 ? 0.24 : 0.11, true);
        }
        g.fx.worldCut(this.pos.clone().addScaledVector(fw, 2), this.yaw, 42, 0x58b8ff, true);
        for (let k = 1; k <= 6; k++) {
          const p = this.pos.clone().addScaledVector(fw, k * 4.5);
          if (k % 2 === 0) g.fx.cvfx.amaterasuIgnite(p, 1.1, 2.2);
          g.fx.crack(p, 3.4, 0x58c8ff);
        }
        g.world.blast(this.pos.clone().addScaledVector(fw, 10), 26, 16);

        const hitSet = g.duel ? (this.opp && this.opp.alive ? [this.opp] : []) : this.foes.filter((e) => e.alive);
        for (const e of hitSet) {
          g.fx.cvfx.kirinStrike(this.groundPoint(e.pos.clone()));
          this.igniteTarget(e, 2.8);
          this.strike(e, g.duel ? 82 : e.kind === 'boss' ? 230 : 95, 12, 14, 'launch', this.dirTo(e), 'huge', 0.03, 0.3);
        }
        g.say2(this, 'Tro tàn cũng không còn... Kết thúc rồi.');
      }
    } else {
      this.sm.susanooAvatar.visible = false;
      this.state = 'move';
      this.invulnT = 0.55;
      this.fired.clear();
      g.enemyFreeze = false;
      if (this.opp) this.opp.frozen = false;
    }
    return pose;
  }

  protected postUpdate(dt: number) {
    const g = this.g;
    // Safety guarantee: Shunshin body flicker compression only applies while actively in dodge state
    if (this.state !== 'dodge') this.m.rig.body.scale.set(1, 1, 1);
    if (this.chargeAtk > 0.15 || this.chargeSkl > 0.15 || this.state === 'ult') {
      g.world.swirl(this.pos, 9.5, 9, dt);
    }
    // Tick Amaterasu Black-Flame DoT on burning target
    if (this.burnT > 0 && this.burnTarget) {
      this.burnT -= dt;
      this.burnTick -= dt;
      if (!this.burnTarget.alive || (this.burnTarget instanceof Player && this.burnTarget.state === 'ult')) {
        this.burnT = 0;
        this.burnTarget = null;
      } else if (this.burnTick <= 0) {
        this.burnTick = 0.52;
        const bt = this.burnTarget;
        if (bt instanceof Player) {
          if (bt.hp > 4) {
            bt.hp = Math.max(1, bt.hp - 3);
            g.damageNumber(bt.pos.clone().setY(bt.pos.y + 2.1), 3, 'hit');
          }
        } else if (bt.hp > 1) {
          bt.hp = Math.max(1, bt.hp - 5);
          g.damageNumber(bt.pos.clone().setY(bt.pos.y + 2.1), 5, 'hit');
        }
        g.fx.sparks(bt.center(), 6, 0xd928ff, 6, 0.06);
      }
    }

    // Rinnegan Stage 2 passive: faster spatial & ninjutsu cooldown recovery
    if (this.eyeStage >= 2) {
      for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt * 0.25);
    }

    // Visual state of Chidori Palm, Kusanagi Lightning Coat, Susanoo Ribcage & Dojutsu Eyes
    const mvId = this.state === 'attack' && this.move ? this.move.id : '';
    const chidoriActive =
      mvId === 's_chidori' || mvId === 's_chidori_rush' || mvId === 's_eiso' || mvId === 's_nagashi' || mvId === 's_senbon' || mvId === 's_ameno_counter' || mvId === 's_air4';
    this.sm.chidoriHand.visible = chidoriActive;
    if (chidoriActive) {
      this.sm.chidoriHand.rotation.y += dt * 22;
      this.sm.chidoriHand.rotation.x += dt * 17;
      const s = 0.85 + Math.sin(g.time * 42) * 0.25;
      this.sm.chidoriHand.scale.setScalar(s);
    }

    const susanooActive =
      (this.state === 'attack' && (this.move?.special === 'susanooGuard' || mvId === 's_kagutsuchi' || mvId === 's_susanoo_dive')) ||
      (this.chargeSkl > 0.2);
    this.sm.susanooRibs.visible = susanooActive;

    // Blade lightning glow & crawling electric arcs along Kusanagi & body
    const bladeMat = this.sm.bladeLightning.material as THREE.MeshBasicMaterial;
    const wantBlade = this.style >= 1 ? (this.eyeStage >= 1 || this.state === 'attack' ? 0.58 : 0.24) : 0;
    bladeMat.opacity += (wantBlade - bladeMat.opacity) * Math.min(1, dt * 12);

    this.arcTimer -= dt;
    if (this.arcTimer <= 0 && (chidoriActive || this.eyeStage >= 1 || this.haki >= 100) && this.root.visible) {
      this.arcTimer = chidoriActive ? 0.045 : 0.14;
      if (chidoriActive) {
        const hp = this.sm.chidoriHand.getWorldPosition(_v);
        g.fx.bolt(hp, hp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 1.1)), 0x58c8ff, 0.09, 0.22, 0.035, false);
      } else if (this.style >= 1) {
        const b = this.m.swords[0].base.getWorldPosition(new THREE.Vector3());
        const tp = this.m.swords[0].tip.getWorldPosition(new THREE.Vector3());
        g.fx.bolt(b, tp, this.eyeStage >= 2 ? 0xb458ff : 0x4db8ff, 0.08, 0.14, 0.028, false);
      }
    }

    // Dynamic cloak flap & Dojutsu eye emissive intensity
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.sm.cloakFlap.rotation.x = 0.08 + Math.min(0.75, sp * 0.065) + Math.sin(g.time * 4.5) * 0.04;
    const shEm = (this.sm.eyeR.material as THREE.MeshToonMaterial).emissive;
    const rnEm = (this.sm.eyeL.material as THREE.MeshToonMaterial).emissive;
    shEm.setHex(this.eyeStage >= 1 || this.state === 'ult' ? 0xff2040 : 0xb00820);
    rnEm.setHex(this.eyeStage >= 2 || this.state === 'ult' ? 0xd880ff : 0x7a28d0);
  }
}
