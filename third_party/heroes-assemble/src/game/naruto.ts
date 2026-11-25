import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Target, type Resource, type IncomingVerdict } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import type { HitDef, MoveDef } from './moves';
import { buildNaruto, type NarutoModel } from './narutoModel';
import { NARUTO_ULT } from './narutoUltimateTiming';
import { NRT, N_CHAINS, N_HUD_SKILLS, narutoLocomotion, NA_SEAL, NA_RASEN_PREP, NA_RASEN_THRUST, NA_SHURIKEN_HIGH, NA_JAB_R } from './narutoMoves';
import { merge, torso, L_STANCE, L_LUNGE, L_AIR, idleBreath } from './poses';
import { L_PLANT } from './transonMoves';
import type { Pose } from './rig';
import { ChakraFX, ZV } from './vfx/chakraFx';
import { characterAudio } from './audio';
const audio = characterAudio('naruto');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

interface ShadowClone {
  model: NarutoModel;
  active: boolean;
  pos: THREE.Vector3;
  yaw: number;
  phase: number;
  t: number;
  life: number;
  atkCd: number;
  atkT: number;
  role: 'flank' | 'blitz' | 'assistCharge';
  slot: number;
}

interface FlyingProj {
  kind: 'kunai' | 'shuriken';
  variant: 'wind' | 'kurama';
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  target: Target | null;
  t: number;
  life: number;
  dmg: number;
  done: boolean;
}

const MAX_CLONES = 3;
const PALM_DROP = -.1;
const ULT_CHARGE = merge(torso(0, -.25), L_AIR, {
  armR: [-2.7, .2, -.45], elbowR: [-.1, 0, 0], armL: [-2.7, -.2, .45], elbowL: [-.1, 0, 0],
});
const ULT_THROW = merge(torso(-.2, .58), L_AIR, {
  armR: [-1.45, .12, -.2], elbowR: [-.08, 0, 0], handR: [-.35, 0, 0],
  armL: [-1.45, -.12, .2], elbowL: [-.08, 0, 0], handL: [-.35, 0, 0],
});

/**
 * Naruto Uzumaki — Lục Đạo Tiên Nhân · Cửu Vĩ Chakra.
 * High-speed tactical shinobi who combines Taijutsu, Ninjutsu, Rasengan/Rasenshuriken
 * variations, 3-tier Chakra transformations (Base → Toad Sage → Six Paths Kurama Mode),
 * and up to 3 autonomous 3D Shadow Clones that flank, assist combos, and swap positions.
 */
export class Naruto extends Player {
  nm: NarutoModel;
  cfx: ChakraFX;
  clones: ShadowClone[] = [];
  projs: FlyingProj[] = [];

  /**Handheld 3D Rasengan & Rasenshuriken meshes mounted on right/left palms */
  palmRasenBlue: THREE.Group;
  palmRasenGold: THREE.Group;
  palmShuriken: THREE.Group;
  palmLShuriken: THREE.Group;

  /** Chakra & Transformation State (0 = Base, 1 = Sage Mode, 2 = Kurama Chakra Mode) */
  chakra = 35;
  maxChakra = 100;
  kcmTimer = 0;
  ultBlitzCount = 0;
  ultTargetPos = new THREE.Vector3();
  private ultDiscsInFlight = false;
  private readonly ultDiscFrom = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly ultDiscPoint = new THREE.Vector3();

  constructor(g: Game) {
    super(g);
    this.nm = this.m as NarutoModel;
    this.char = 'naruto';
    this.maxHp = 275;
    this.hp = 275;
    this.walkSpeed = 7.6;
    this.runSpeed = 10.6;
    this.auraCols = [0x45d8ff, 0xff8c1a];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'n_giantrasengan', skl: 'n_kuramamode' };
    this.chargeTimes = { atk: 0.55, skl: 0.62 };
    this.hudSkills = N_HUD_SKILLS;
    this.bladed = false;
    this.ultIntroT = 1.5;
    this.introQuote = 'Ta không bao giờ rút lại lời nói của mình — đó là Nhẫn Đạo của ta!';
    this.winQuotes = [
      `Đừng bao giờ bỏ cuộc! Đó là Nhẫn Đạo của ${this.displayName}!`,
      'Dù có bao nhiêu đối thủ, ta và các phân thân sẽ vượt qua tất cả!',
      'Kurama, chúng ta thắng rồi!',
    ];
    this.cfx = new ChakraFX(g.fx);

    // Mount handheld Rasengan & Rasenshuriken meshes onto Naruto's palms
    this.palmRasenBlue = this.cfx.makeRasengan('blue');
    this.palmRasenGold = this.cfx.makeRasengan('gold');
    this.palmShuriken = this.cfx.makeRasenshuriken('wind');
    this.fxSceneDetachAndMount(this.palmShuriken, this.nm.palmR);
    this.palmLShuriken = this.cfx.makeRasenshuriken('kurama');
    this.fxSceneDetachAndMount(this.palmLShuriken, this.nm.palmL);
    this.nm.palmR.add(this.palmRasenBlue, this.palmRasenGold);
    this.hidePalmConstructs();

    // Pre-allocate 3 full 3D Shadow Clones in the scene
    for (let i = 0; i < MAX_CLONES; i++) {
      const cm = buildNaruto();
      cm.rig.root.visible = false;
      cm.rig.root.userData.noGhost = true;
      g.scene.add(cm.rig.root);
      this.clones.push({
        model: cm,
        active: false,
        pos: new THREE.Vector3(),
        yaw: 0,
        phase: i * 2.1,
        t: 0,
        life: 9.0,
        atkCd: 0.4,
        atkT: 0,
        role: 'flank',
        slot: i,
      });
    }
  }

  private fxSceneDetachAndMount(grp: THREE.Group, parent: THREE.Object3D) {
    this.g.fx.scene.remove(grp);
    grp.position.set(0, PALM_DROP, 0);
    parent.add(grp);
  }

  private hidePalmConstructs() {
    this.palmRasenBlue.visible = false;
    this.palmRasenGold.visible = false;
    this.hideShuriken();
  }

  private hideShuriken() {
    this.palmShuriken.visible = this.palmLShuriken.visible = false;
    if (this.ultDiscsInFlight) {
      this.palmShuriken.position.set(0, PALM_DROP, 0);
      this.palmLShuriken.position.set(0, PALM_DROP, 0);
      this.ultDiscsInFlight = false;
    }
  }

  /** Fly the already mounted effects to the existing vortex centre. This does
   * not create a combat projectile, consume RNG or participate in collisions. */
  private paintUltimateDiscs() {
    if (!this.ultDiscsInFlight) return;
    if (this.state !== 'ult') { this.hideShuriken(); return; }
    const t = (this.ultT - NARUTO_ULT.release) / (NARUTO_ULT.impact - NARUTO_ULT.release);
    const travel = t * (.52 + t * .48);
    const fan = Math.sin(Math.PI * t);
    const sideX = Math.cos(this.yaw) * fan * .72, sideZ = -Math.sin(this.yaw) * fan * .72;
    const target = this.ultTargetPos, point = this.ultDiscPoint;
    const aimY = Math.max(1.1, target.y); // ChakraFX.vortexExplosion centre
    for (const [i, disc] of [this.palmShuriken, this.palmLShuriken].entries()) {
      const side = i === 0 ? -1 : 1;
      // Offset their progress slightly so the blue and gold cores don't stack in profile.
      point.set(target.x, aimY, target.z).lerp(this.ultDiscFrom[i], 1 - travel + side * fan * .085);
      point.x += sideX * side;
      point.z += sideZ * side;
      point.y += fan * .23;
      disc.position.copy(disc.parent!.worldToLocal(point));
    }
  }

  protected build(): HeroModel { return buildNaruto(); }
  protected trailColors(): number[] { return [0x45d8ff, 0xff9a1f]; }
  stance(s: number): Pose { return NRT[s] ?? NRT[1]; }
  applyStyle(s: number) { this.style = s; }
  updateSpirit() { /* Naruto uses Shadow Clones & Truth-Seeking Orbs */ }

  /** Current transformation tier: 0 = Base, 1 = Sage Mode, 2 = Kurama Chakra Mode */
  get modeTier(): 0 | 1 | 2 {
    if (this.kcmTimer > 0 || this.state === 'ult') return 2;
    if (this.chakra >= 45) return 1;
    return 0;
  }

  get activeCloneCount(): number {
    return this.clones.filter((c) => c.active).length;
  }

  setVisible(v: boolean) {
    super.setVisible(v);
    if (!v) {
      this.despawnAllClones(false);
      this.killProjs();
      this.hidePalmConstructs();
    }
  }

  get resource(): Resource {
    const tier = this.modeTier;
    return {
      v: tier === 2 && this.kcmTimer > 0 ? (this.kcmTimer / 12) * 100 : this.chakra,
      max: 100,
      label: tier === 2 ? 'CỬU VĨ CHAKRA (KCM)' : tier === 1 ? 'TIÊN NHÂN MODE' : 'CHAKRA',
      color: tier === 2 ? '#ff9a1f' : tier === 1 ? '#ff5520' : '#45d8ff',
      hot: tier >= 1,
    };
  }

  get statusText(): string | null {
    const parts: string[] = [];
    const n = this.activeCloneCount;
    if (n > 0) parts.push(`PHÂN THÂN ×${n} (←J hoán vị)`);
    if (this.modeTier === 2) parts.push(`CỬU VĨ MODE (${Math.ceil(this.kcmTimer)}s)`);
    else if (this.modeTier === 1) parts.push('TIÊN NHÂN THUẬT');
    return parts.length ? parts.join(' · ') : null;
  }

  reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.chakra = 35;
    this.kcmTimer = 0;
    this.despawnAllClones(false);
    this.killProjs();
    this.hidePalmConstructs();
    this.syncModelState(this.nm, 0, 0);
  }

  // ---------------- Poses ----------------
  protected locoPose(phase: number, speed01: number): Pose { return narutoLocomotion(phase, speed01); }
  protected airPose(): Pose { return merge(NRT[1], L_AIR); }
  protected idlePose(): Pose { return idleBreath(this.stance(this.style), this.g.time); }
  protected chargePose(): Pose { return merge(torso(0.45, 0.3), L_PLANT, NA_RASEN_PREP); }

  protected chargeFx(ready: boolean) {
    const g = this.g;
    const isKcm = this.modeTier === 2;
    if (this.chargeAtk > 0.15) {
      this.palmRasenBlue.visible = !isKcm;
      this.palmRasenGold.visible = isKcm;
      const s = 0.65 + Math.min(1.0, this.chargeAtk * 1.4);
      this.palmRasenBlue.scale.setScalar(s);
      this.palmRasenGold.scale.setScalar(s);
      // Have a Shadow Clone assist the Rasengan charge right beside Naruto!
      this.assistRasenganCharge();
    } else if (this.chargeSkl > 0.15) {
      g.fx.aura(this.pos, 0xff9a1f, 3, 2.0);
      g.fx.chargeIn(this.pos, 0xffe875, 3, 2.8);
    }
    if (Math.random() < 0.6) {
      g.fx.aura(this.pos, ready ? 0xff9a1f : 0x45d8ff, 2);
    }
  }

  // ---------------- Yellow-Flash Shunshin Dodge ----------------
  startDodge() {
    const from = this.pos.clone();
    super.startDodge();
    if (this.modeTier >= 1) {
      const to = this.pos.clone().addScaledVector(this.dodgeDir, 3.4);
      this.cfx.shunshinStreak(from, to, this.modeTier === 2);
    }
  }

  // ---------------- Action Selection ----------------
  selectAttack(): string {
    const g = this.g;
    if (!this.grounded) {
      const id = N_CHAINS.air[Math.min(this.airStep, 3)];
      this.airStep++;
      return id;
    }
    if (this.counterT > 0) {
      this.counterT = 0;
      return 'n_rasenflash';
    }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.4 || this.sprinting) return 'n_shunshinstrike';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'n_subswap';
    if (this.target && this.chainStep === 0) {
      const d = this.distTo(this.target);
      if (d > 4.6 && d < 12) {
        this.chainStep = 1;
        return 'n_flashkick';
      }
    }
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = N_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }

  selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'n_airrasenshuriken';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'n_kuramaclaw';
    else {
      const r = this.intent();
      id = r === 'fwd' ? 'n_rasenganbarrage' : r === 'back' ? 'n_rasenshuriken' : 'n_kagebunshin';
    }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['n_kagebunshin', 'n_rasenganbarrage', 'n_rasenshuriken', 'n_kuramaclaw'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }

  // ---------------- Substitution / Clone Swap Parry ----------------
  protected onIncomingHit(_dmg: number, _dir: THREE.Vector3, _big: boolean): IncomingVerdict {
    if (this.state === 'attack' && this.move?.id === 'n_subswap' && this.mt <= 0.3) {
      const g = this.g;
      this.cfx.cloneSmoke(this.pos, this.modeTier === 2);
      const tgt = this.opp && this.opp.alive ? this.opp : this.target;
      if (tgt && tgt.alive) {
        const d = this.dirTo(tgt);
        const from = this.pos.clone();
        this.pos.copy(tgt.pos).addScaledVector(d, 1.35).setY(this.pos.y);
        this.collideTerrain();
        this.yaw = Math.atan2(-d.x, -d.z);
        this.cfx.shunshinStreak(from, this.pos, true);
      }
      g.hitstop(0.13);
      g.shake(0.55);
      g.flash(0.4);
      g.slowmo(0.28, 0.5);
      const mine = this === g.player;
      g.callout('THẾ THÂN THUẬT!', 'Phân thân chịu đòn · Bản thể xuất hiện sau lưng', 'perfect', mine ? 'p' : 'b');
      this.counterT = 1.6;
      this.invulnT = 0.45;
      this.chakra = Math.min(100, this.chakra + 15);
      this.haki = Math.min(100, this.haki + 12);
      return 'parry';
    }
    return 'none';
  }

  // ---------------- Autonomous 3D Shadow Clone Management ----------------
  spawnCloneAt(pos: THREE.Vector3, yaw: number, role: ShadowClone['role'] = 'flank', life = 9.0): ShadowClone {
    // Pick an inactive clone or recycle the oldest one
    let c = this.clones.find((x) => !x.active);
    if (!c) {
      c = this.clones.reduce((a, b) => (a.t > b.t ? a : b));
      this.cfx.cloneSmoke(c.pos, this.modeTier === 2);
    }
    c.active = true;
    this.groundPoint(c.pos.copy(pos));
    this.g.world.collide(c.pos, 0.4);
    c.yaw = yaw;
    c.t = 0;
    c.life = life;
    c.atkCd = 0.25 + this.g.combatRandom() * 0.25;
    c.atkT = 0;
    c.role = role;
    c.model.rig.root.visible = true;
    c.model.rig.root.position.copy(c.pos);
    c.model.rig.root.rotation.y = yaw;
    this.syncModelState(c.model, this.modeTier, this.g.time);
    this.cfx.cloneSmoke(c.pos, this.modeTier === 2);
    return c;
  }

  despawnClone(c: ShadowClone, smoke = true) {
    if (!c.active) return;
    if (smoke) this.cfx.cloneSmoke(c.pos, this.modeTier === 2);
    c.active = false;
    c.model.rig.root.visible = false;
  }

  despawnAllClones(smoke = false) {
    for (const c of this.clones) this.despawnClone(c, smoke);
  }

  private assistRasenganCharge() {
    let helper = this.clones.find((c) => c.active && c.role === 'assistCharge');
    if (!helper) {
      const fw = this.facing(_v);
      const rt = new THREE.Vector3(-fw.z, 0, fw.x);
      const p = this.pos.clone().addScaledVector(rt, 0.75).addScaledVector(fw, 0.25);
      helper = this.spawnCloneAt(p, this.yaw - 0.5, 'assistCharge', 5.0);
    } else {
      const fw = this.facing(_v);
      const rt = new THREE.Vector3(-fw.z, 0, fw.x);
      helper.pos.copy(this.pos).addScaledVector(rt, 0.72).addScaledVector(fw, 0.22);
      helper.yaw = this.yaw - 0.5;
      helper.t = 0;
    }
  }

  /** Commands all active clones to blitz the target from surrounding angles */
  private commandCloneBlitz() {
    const tgt = this.hostile;
    if (!tgt) return;
    const active = this.clones.filter((c) => c.active);
    active.forEach((c, i) => {
      const ang = (i / Math.max(1, active.length)) * Math.PI * 2 + this.yaw;
      const from = c.pos.clone();
      this.groundPoint(c.pos.set(tgt.pos.x + Math.cos(ang) * 1.45, tgt.pos.y, tgt.pos.z + Math.sin(ang) * 1.45));
      this.g.world.collide(c.pos, 0.4);
      c.yaw = Math.atan2(tgt.pos.x - c.pos.x, tgt.pos.z - c.pos.z);
      c.role = 'blitz';
      c.atkCd = 0.02 + i * 0.08;
      this.cfx.shunshinStreak(from, c.pos, this.modeTier === 2);
    });
  }

  private updateClones(dt: number) {
    if (dt <= 0) return;
    const g = this.g;
    const tgt = this.hostile;
    const tier = this.modeTier;

    for (const c of this.clones) {
      if (!c.active) continue;
      c.t += dt;
      c.atkCd -= dt;
      if (c.t >= c.life) {
        this.despawnClone(c, true);
        continue;
      }

      // If an enemy swings into a clone, the clone intercepts & poofs into smoke!
      if (tgt && Math.abs(tgt.pos.y - c.pos.y) < 2.6 && tgt instanceof Player && tgt.state === 'attack' && tgt.imminentHit(0.08)) {
        const dToEnemy = Math.hypot(tgt.pos.x - c.pos.x, tgt.pos.z - c.pos.z);
        if (dToEnemy < 2.2 && c.t > 0.35) {
          g.damageNumber(c.pos.clone().setY(c.pos.y + 2), 0, 'info', 'PHÂN THÂN ĐỠ!');
          this.despawnClone(c, true);
          continue;
        }
      }

      this.syncModelState(c.model, tier, g.time + c.slot);
      let pose: Pose = NRT[1];

      if (c.role === 'assistCharge') {
        if (!(this.chargeAtk > 0.1 || (this.state === 'attack' && (this.move?.id === 'n_giantrasengan' || this.move?.id === 'n_rasenshuriken')))) {
          c.role = 'flank';
        } else {
          pose = merge(torso(-0.3, 0.3), L_STANCE, NA_SEAL);
        }
      } else if (tgt && Math.abs(tgt.pos.y - c.pos.y) < 4) {
        // Flanking / Surrounding AI
        const flankAng = this.yaw + Math.PI + (c.slot - 1) * 1.15;
        const wantX = tgt.pos.x + Math.sin(flankAng) * 1.85;
        const wantZ = tgt.pos.z + Math.cos(flankAng) * 1.85;
        const dx = wantX - c.pos.x, dz = wantZ - c.pos.z;
        const distWant = Math.hypot(dx, dz);
        const distTgt = Math.hypot(tgt.pos.x - c.pos.x, tgt.pos.z - c.pos.z);

        if (c.atkT > 0) {
          c.atkT -= dt;
          pose = merge(torso(-0.55, 0.4), L_LUNGE, NA_JAB_R);
        } else if (distTgt < 2.35 && c.atkCd <= 0) {
          // Clone executes a flanking Taijutsu strike!
          c.atkCd = 1.15 + this.g.combatRandom() * 0.35;
          c.atkT = 0.25;
          c.yaw = Math.atan2(tgt.pos.x - c.pos.x, tgt.pos.z - c.pos.z);
          const dir = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
          g.fx.star(c.pos.clone().addScaledVector(dir, 1.0).setY(c.pos.y + 1.2), tier === 2 ? 0xff9a1f : 0x45d8ff, 1.4, 0.08, 4);
          audio.swing(0.95);
          if (this.strike(tgt, tier === 2 ? 6 : 4, 2, 1.5, 'light', dir, 'light', 0.03, 0.15)) {
            this.chakra = Math.min(100, this.chakra + 4);
          }
          pose = merge(torso(-0.55, 0.4), L_LUNGE, NA_JAB_R);
        } else if (distWant > 0.4) {
          const sp = tier === 2 ? 11.2 : 9.4;
          c.pos.x += (dx / distWant) * sp * dt;
          c.pos.z += (dz / distWant) * sp * dt;
          this.groundPoint(c.pos);
          g.world.collide(c.pos, 0.4);
          c.yaw = Math.atan2(tgt.pos.x - c.pos.x, tgt.pos.z - c.pos.z);
          c.phase += dt * 14;
          pose = narutoLocomotion(c.phase, 0.85);
        } else {
          c.yaw = Math.atan2(tgt.pos.x - c.pos.x, tgt.pos.z - c.pos.z);
          pose = idleBreath(NRT[1], g.time + c.slot);
        }
      }

      c.model.rig.root.position.copy(c.pos);
      c.model.rig.root.rotation.y = c.yaw;
      c.model.rig.setTarget(pose);
      c.model.rig.update(dt, 18);
    }
  }

  // ---------------- Hit Visuals ----------------
  protected hitFx(h: HitDef) {
    const g = this.g, fx = g.fx, th = this.theme;
    const tier = this.modeTier;
    const isGold = tier === 2;
    const power = Math.min(1.25, (h.sfx === 'huge' ? 0.9 : h.sfx === 'heavy' ? 0.65 : 0.4) + Math.min(0.3, h.dmg / 60));
    const fw = this.facing();
    const palmP = this.nm.palmR.getWorldPosition(_v).clone();

    switch (h.vfx) {
      case 'taijutsu':
        fx.star(palmP, isGold ? 0xff9a1f : th.accent, 1.2 + power, 0.08, 4);
        fx.pressureLines(palmP, fw, 6, isGold ? 0xff9a1f : th.accent, 0.6 + power * 0.5);
        audio.swing(0.95 + power * 0.3);
        break;
      case 'kick': {
        const fp = this.m.rig.j.footR.getWorldPosition(_v).clone();
        fx.star(fp, isGold ? 0xff9a1f : th.main, 1.3 + power, 0.08, 4);
        fx.slash(this.pos, this.yaw, { roll: 0.35, a0: -100, a1: 80, r: 1.9, w: 1.1, col: isGold ? 0xff9a1f : 0x45d8ff }, 1.1, 1, { power, theme: th });
        audio.swing(1.05);
        break;
      }
      case 'frogKata':
        fx.ring(palmP, 2.8, 0xff6a20, 0.28, 0, true);
        fx.sphereBurst(palmP.clone().addScaledVector(fw, 0.8), 2.0, 0xff8c1a, 0.22, 1.8);
        fx.pressureLines(palmP, fw, 12, 0xffe875, 1.2);
        audio.rasenganHit(false);
        break;
      case 'rasenDrill':
        fx.ring(palmP, 1.8, isGold ? 0xff9a1f : 0x45d8ff, 0.2, 0, true);
        fx.sparks(palmP, 8, isGold ? 0xffe875 : 0x45d8ff, 8, 0.05);
        audio.rasenganCharge(0.25);
        break;
      case 'rasenganBoom':
        this.cfx.rasenganImpact(this.pos.clone().addScaledVector(fw, 1.5), fw, isGold ? 'gold' : 'blue');
        break;
      case 'giantRasenBoom':
        this.cfx.rasenganImpact(this.pos.clone().addScaledVector(fw, 1.8), fw, 'giant');
        break;
      case 'kuramaClaw':
        this.cfx.kuramaClawBurst(this.pos, this.yaw, power);
        break;
      default:
        audio.swing(1);
    }
    void g;
  }

  strike(e: Target, dmg: number, kb: number, up: number, react: MoveDef['hits'] extends (infer H)[] | undefined ? H extends { react: infer R } ? R : never : never, dir: THREE.Vector3, sfx: 'light' | 'heavy' | 'huge', stop: number, shake: number, fromProj = false, hDef?: HitDef) {
    // Sage Mode & Kurama Mode grant bonus damage
    const mult = this.modeTier === 2 ? 1.18 : this.modeTier === 1 ? 1.08 : 1.0;
    const ok = super.strike(e, Math.round(dmg * mult), kb, up, react, dir, sfx, stop, shake, fromProj, hDef);
    if (ok) {
      this.chakra = Math.min(100, this.chakra + 5);
    }
    return ok;
  }

  protected dashHitFx(e: Target) {
    this.cfx.rasenganImpact(e.pos, this.facing(), this.modeTier === 2 ? 'gold' : 'blue');
  }

  protected dashEndFx(from: THREE.Vector3) {
    this.cfx.shunshinStreak(from, this.pos, this.modeTier >= 1);
  }

  // ---------------- Move Execution & Clone Coordination ----------------
  protected moveStarted(mv: MoveDef) {
    const g = this.g;
    const sp = mv.special;
    const isGold = this.modeTier === 2;
    this.hidePalmConstructs();

    if (sp === 'rasenganStrike' || sp === 'odamaRasengan' || sp === 'choOdamaRasengan' || sp === 'twinRasenganDash' || mv.id === 'n_rasenflash' || mv.id === 'n_airrasengan') {
      const mesh = isGold ? this.palmRasenGold : this.palmRasenBlue;
      mesh.visible = true;
      const sc = sp === 'choOdamaRasengan' ? 1.85 : sp === 'odamaRasengan' ? 1.4 : 1.0;
      mesh.scale.setScalar(sc);
      audio.rasenganCharge(0.35);
    }

    if (sp === 'throwRasenshuriken') {
      this.palmShuriken.visible = true;
      this.palmShuriken.scale.setScalar(0.85);
      audio.rasenshurikenThrow();
      this.assistRasenganCharge();
    }

    if (sp === 'spawnStrikeClone' || sp === 'pincerClone') {
      const tgt = this.target && this.target.alive ? this.target : null;
      const fw = this.facing();
      if (tgt) {
        // Spawn or teleport a clone behind/beside the target for a pincer attack!
        const d = this.dirTo(tgt);
        const p = tgt.pos.clone().addScaledVector(d, 1.3);
        const cl = this.spawnCloneAt(p, Math.atan2(-d.x, -d.z), 'blitz', 8.0);
        cl.atkCd = 0.05;
      } else {
        const rt = new THREE.Vector3(-fw.z, 0, fw.x);
        this.spawnCloneAt(this.pos.clone().addScaledVector(rt, 1.3).addScaledVector(fw, 0.8), this.yaw, 'flank', 8.0);
      }
    }

    if (sp === 'cloneAssist') {
      // Have an active clone teleport in to strike alongside Naruto
      const cl = this.clones.find((c) => c.active);
      if (cl && this.target && this.target.alive) {
        const d = this.dirTo(this.target);
        const perp = new THREE.Vector3(-d.z, 0, d.x);
        const from = cl.pos.clone();
        this.groundPoint(cl.pos.copy(this.target.pos).addScaledVector(perp, 1.35));
        g.world.collide(cl.pos, 0.4);
        cl.yaw = Math.atan2(this.target.pos.x - cl.pos.x, this.target.pos.z - cl.pos.z);
        cl.atkCd = 0.02;
        this.cfx.shunshinStreak(from, cl.pos, isGold);
      }
    }

    if (sp === 'cloneSwap') {
      // Swap 3D positions with an active Shadow Clone!
      const active = this.clones.filter(c => c.active && (!g.tower || (Math.abs(c.pos.y - this.pos.y) < 3 && c.pos.distanceTo(this.pos) < 12)));
      if (active.length > 0) {
        // Choose the clone closest to the opponent (or most tactical)
        const tgt = this.target && this.target.alive ? this.target : null;
        const best = tgt
          ? active.reduce((a, b) => (Math.hypot(a.pos.x - tgt.pos.x, a.pos.z - tgt.pos.z) < Math.hypot(b.pos.x - tgt.pos.x, b.pos.z - tgt.pos.z) ? a : b))
          : active[0];
        const myOldPos = this.pos.clone();
        const myOldYaw = this.yaw;
        this.pos.copy(best.pos);
        best.pos.copy(myOldPos);
        best.yaw = myOldYaw;
        if (tgt) this.yaw = Math.atan2(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z);
        this.cfx.cloneSmoke(myOldPos, isGold);
        this.cfx.cloneSmoke(this.pos, isGold);
        this.cfx.shunshinStreak(myOldPos, this.pos, true);
        const mine = this === g.player;
        g.callout('HOÁN VỊ PHÂN THÂN!', 'Đổi chỗ tức thì với Ảnh Phân Thân', 'skill', mine ? 'p' : 'b');
      } else {
        // No clone out yet: leave a new clone at the old spot and Shunshin step!
        const oldPos = this.pos.clone();
        const fw = this.facing();
        this.pos.addScaledVector(fw, 3.2);
        this.collideTerrain();
        this.spawnCloneAt(oldPos, this.yaw, 'flank', 8.0);
        this.cfx.shunshinStreak(oldPos, this.pos, isGold);
      }
    }

    if (sp === 'twinRasenganDash') {
      const fw = this.facing();
      const rt = new THREE.Vector3(-fw.z, 0, fw.x);
      this.spawnCloneAt(this.pos.clone().addScaledVector(rt, 1.1), this.yaw, 'blitz', 8.0);
    }
  }

  protected moveTick(mv: MoveDef, t: number, _prevT: number, _dt: number) {
    const sp = mv.special;
    if (sp === 'throwKunai' && t >= 0.1 && !this.fired.has('kn')) {
      this.fired.add('kn');
      this.fireKunai(2);
    }
    if (sp === 'summonClones' && t >= 0.18 && !this.fired.has('sc')) {
      this.fired.add('sc');
      if (this.activeCloneCount >= 2) {
        // Already have 2+ clones: refresh them and trigger an all-out synchronized surround blitz!
        for (const c of this.clones) if (c.active) c.t = 0;
        this.commandCloneBlitz();
        const mine = this === this.g.player;
        this.g.callout('UZUMAKI BAO VÂY LIÊN ĐẠN!', 'Toàn bộ phân thân đồng loạt đột kích', 'skill', mine ? 'p' : 'b');
      } else {
        const fw = this.facing();
        const rt = new THREE.Vector3(-fw.z, 0, fw.x);
        this.spawnCloneAt(this.pos.clone().addScaledVector(rt, 1.4).addScaledVector(fw, 0.5), this.yaw, 'flank', 9.5);
        this.spawnCloneAt(this.pos.clone().addScaledVector(rt, -1.4).addScaledVector(fw, 0.5), this.yaw, 'flank', 9.5);
      }
      this.chakra = Math.min(100, this.chakra + 12);
    }
    if (sp === 'throwRasenshuriken' && t >= 0.32 && !this.fired.has('rs')) {
      this.fired.add('rs');
      this.palmShuriken.visible = false;
      this.fireRasenshuriken();
    }
    if (sp === 'awakenKurama' && t >= 0.32 && !this.fired.has('awk')) {
      this.fired.add('awk');
      this.activateKuramaMode(12.0);
    }
  }

  endMove() {
    super.endMove();
    this.hidePalmConstructs();
  }

  // ---------------- Kurama Chakra Mode Activation ----------------
  activateKuramaMode(dur = 12.0) {
    const g = this.g;
    this.kcmTimer = dur;
    this.chakra = 100;
    this.hp = Math.min(this.maxHp, this.hp + 15);
    audio.kuramaRoar();
    g.flash(0.55);
    g.shake(0.7);
    g.post.shockAt(this.pos.clone().setY(1.2), 0.9, 1.4, 0.55);
    this.cfx.rasenganImpact(this.pos, this.facing(), 'giant');
    const fw = this.facing();
    const rt = new THREE.Vector3(-fw.z, 0, fw.x);
    this.spawnCloneAt(this.pos.clone().addScaledVector(rt, 1.5), this.yaw, 'blitz', 10.0);
    const mine = this === g.player;
    g.callout('CỬU VĨ CHAKRA MODE!', 'Lên nào Kurama! · Sức mạnh Lục Đạo', 'skill', mine ? 'p' : 'b');
  }

  // ---------------- Projectiles: Wind Kunai & Rasenshuriken ----------------
  private fireKunai(count = 2) {
    const isGold = this.modeTier === 2;
    const tgt = this.target && this.target.alive ? this.target : null;
    const fw = this.facing(_v);
    for (let i = 0; i < count; i++) {
      const origin = this.pos.clone().setY(this.pos.y + 1.25);
      const dir = tgt ? tgt.center(_v2).sub(origin).normalize() : fw.clone();
      const spread = (i - (count - 1) * 0.5) * 0.14;
      dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
      const mesh = this.cfx.kunaiMesh(isGold);
      mesh.position.copy(origin);
      mesh.quaternion.setFromUnitVectors(ZV, dir);
      this.projs.push({
        kind: 'kunai',
        variant: isGold ? 'kurama' : 'wind',
        mesh,
        pos: origin,
        vel: dir.multiplyScalar(32),
        target: tgt,
        t: 0,
        life: 0.9,
        dmg: 6,
        done: false,
      });
    }
    audio.swing(1.1);
  }

  private fireRasenshuriken() {
    const isGold = this.modeTier === 2;
    const variant = isGold ? 'kurama' : 'wind';
    const origin = this.pos.clone().setY(this.pos.y + 1.45).addScaledVector(this.facing(), 0.8);
    const tgt = this.target && this.target.alive ? this.target : null;
    const dir = tgt ? tgt.center(_v2).sub(origin).normalize() : this.facing().clone();
    if (!this.grounded && !tgt) {
      dir.y = -0.35;
      dir.normalize();
    }
    const mesh = this.cfx.makeRasenshuriken(variant);
    mesh.position.copy(origin);
    this.projs.push({
      kind: 'shuriken',
      variant,
      mesh,
      pos: origin,
      vel: dir.multiplyScalar(22),
      target: tgt,
      t: 0,
      life: 1.8,
      dmg: isGold ? 24 : 20,
      done: false,
    });
    this.g.speedLines(0.45);
    this.g.shake(0.35);
  }

  private updateProjs(dt: number) {
    if (dt <= 0) return;
    const g = this.g;
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      p.t += dt;
      if (p.kind === 'shuriken' && p.target && p.target.alive && p.t < 0.7) {
        const want = p.target.center(_v).sub(p.pos).normalize().multiplyScalar(22);
        p.vel.lerp(want, Math.min(1, dt * 4.5));
      }
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      const dir = _v2.copy(p.vel).normalize();

      if (p.kind === 'kunai') {
        p.mesh.quaternion.setFromUnitVectors(ZV, dir);
        this.cfx.kunaiTrail(p.pos, dir, p.variant === 'kurama');
      } else {
        p.mesh.rotation.y += dt * 28;
        this.cfx.kunaiTrail(p.pos, dir, p.variant === 'kurama');
      }

      const hitRad = p.kind === 'shuriken' ? 1.5 : 0.75;
      for (const e of this.foesNear(p.pos)) {
        if (!e.alive) continue;
        const dd = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
        if (dd < e.radius + hitRad && Math.abs(e.pos.y + 1.0 - p.pos.y) < 1.8) {
          const hitDir = dir.clone().setY(0).normalize();
          if (p.kind === 'shuriken') {
            this.detonateShuriken(p);
          } else {
            this.strike(e, p.dmg, 2, 0.5, 'light', hitDir, 'light', 0.03, 0.15, true);
            g.fx.star(p.pos, 0x45d8ff, 1.3, 0.08, 4);
          }
          p.done = true;
          break;
        }
      }

      if (!p.done && (p.t >= p.life || p.pos.y < this.floorAt(p.pos) + 0.08 || (!g.tower && Math.hypot(p.pos.x, p.pos.z) > g.world.limit + 1))) {
        if (p.kind === 'shuriken') this.detonateShuriken(p);
        p.done = true;
      }
      if (p.done) {
        g.fx.removeObj(p.mesh);
        this.projs.splice(i, 1);
      }
    }
  }

  private detonateShuriken(p: FlyingProj) {
    const pos = p.pos.clone();
    pos.y = Math.max(pos.y, this.floorAt(pos) + 0.2);
    this.cfx.vortexExplosion(pos, p.variant, p.variant === 'kurama' ? 1.35 : 1.05);
    const rad = p.variant === 'kurama' ? 3.8 : 3.2;
    for (const e of this.foesNear(pos, 3.2)) {
      if (!e.alive) continue;
      if (Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) < e.radius + rad) {
        const dir = e.pos.clone().sub(pos).setY(0).normalize();
        this.strike(e, p.dmg, 9, 9, 'launch', dir, 'huge', 0.14, 0.75, true);
      }
    }
  }

  private killProjs() {
    for (const p of this.projs) this.g.fx.removeObj(p.mesh);
    this.projs = [];
  }

  threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    for (const p of this.projs) {
      const sp = p.vel.length();
      if (sp < 0.1) continue;
      const d = Math.hypot(px.x - p.pos.x, px.z - p.pos.z);
      if (d < (p.kind === 'shuriken' ? 7 : 4.5)) best = Math.min(best, d / sp);
    }
    for (const c of this.clones) {
      if (!c.active) continue;
      if (Math.hypot(px.x - c.pos.x, px.z - c.pos.z) < 2.6 && c.atkCd < 0.22) {
        best = Math.min(best, Math.max(0.04, c.atkCd));
      }
    }
    return best;
  }

  // ---------------- Ōgi Ultimate: Lục Đạo · Cửu Vĩ Siêu Đại Ngọc Rasenshuriken ----------------
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult';
    this.ultT = 0;
    this.ultIdx = 0;
    this.ultBlitzCount = 0;
    this.hideShuriken();
    this.haki = 0;
    this.move = null;
    this.vel.set(0, 0, 0);
    this.fired.clear();
    this.applyStyle(3);
    this.kcmTimer = 14.0;

    const o = this.cinematicTarget();
    if (o) {
      this.ultTargetPos.copy(o.pos);
      if (o instanceof Player && o.state !== 'ult') o.frozen = true;
      const d = this.dirTo(o);
      this.yaw = Math.atan2(d.x, d.z);
    } else {
      this.ultTargetPos.copy(this.pos).addScaledVector(this.facing(), 5);
    }

    // Spawn 3 Golden Shadow Clones in a triangle around the enemy
    for (let i = 0; i < MAX_CLONES; i++) {
      const a = (i / MAX_CLONES) * Math.PI * 2;
      const p = this.ultTargetPos.clone().add(new THREE.Vector3(Math.cos(a) * 2.8, 0, Math.sin(a) * 2.8));
      this.spawnCloneAt(p, a + Math.PI, 'blitz', 10.0);
    }

    if (!g.tower) g.enemyFreeze = true;
    const mine = this === g.player;
    g.callout(...ULTIMATES.naruto, 'ult', mine ? 'p' : 'b');
    g.speakMove('Ōgi. Lục Đạo. Chō Ōdama Rasenshuriken');
    g.cineShot('ult', this);
    g.say2(this, 'Kurama! Cho hắn thấy toàn bộ sức mạnh của chúng ta!');
    audio.gong();
    audio.kuramaRoar();
    g.flash(0.55);
    g.post.shockAt(this.pos.clone().setY(this.ultBaseY + 1.2), 0.95, 1.5, 0.7);
  }

  updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT;
    const { impact, launch, end, release, gold } = NARUTO_ULT;
    let pose: Pose = merge(torso(0, -0.2), L_AIR, NA_SHURIKEN_HIGH);

    const o = this.cinematicTarget();
    if (o) this.ultTargetPos.copy(o.pos);

    if (t < impact) {
      // Clones keep the target pinned while Naruto ascends and releases the discs.
      const k = Math.min(1, t / impact);
      this.pos.y = this.ultBaseY + 3.8 * (1 - (1 - k) * (1 - k));
      this.grounded = false;
      this.palmShuriken.visible = true;
      this.palmLShuriken.visible = true;
      this.palmShuriken.scale.setScalar(0.4 + k * 0.95);
      this.palmLShuriken.scale.setScalar(0.4 + k * 0.95);

      const wantBlitz = Math.min(8, Math.floor(t / 0.16));
      while (this.ultBlitzCount < wantBlitz) {
        const idx = this.ultBlitzCount++;
        const cl = this.clones[idx % MAX_CLONES];
        if (cl && cl.active) {
          const ang = idx * 2.2;
          const from = cl.pos.clone();
          this.groundPoint(cl.pos.set(this.ultTargetPos.x + Math.cos(ang) * 1.6, this.ultBaseY, this.ultTargetPos.z + Math.sin(ang) * 1.6));
          cl.yaw = Math.atan2(this.ultTargetPos.x - cl.pos.x, this.ultTargetPos.z - cl.pos.z);
          this.cfx.shunshinStreak(from, cl.pos, true);
          if (o && o.alive) {
            this.strike(o, g.duel ? 4 : 8, 0.5, 0.5, 'light', this.dirTo(o), 'heavy', 0.015, 0.18);
          }
        }
      }
      const throwing = t >= release;
      if (!g.headless && throwing && !this.ultDiscsInFlight) {
        // Sample before the animation lowers the arms, at the last held pose.
        this.palmShuriken.getWorldPosition(this.ultDiscFrom[0]);
        this.palmLShuriken.getWorldPosition(this.ultDiscFrom[1]);
        this.ultDiscsInFlight = true;
      }
      pose = throwing ? ULT_THROW : ULT_CHARGE;
    } else if (t < launch) {
      // Impact occurs on the same tick as before; the travelling discs are visual only.
      if (!this.fired.has('u_throw')) {
        this.fired.add('u_throw');
        this.hideShuriken();
        audio.rasenshurikenThrow();
        g.flash(0.8);
        g.post.impactFrame(0.08, this.theme.impact);
        this.cfx.vortexExplosion(this.ultTargetPos, 'wind', 1.4, g.directsUltimate(this));
      }
      this.pos.y = this.ultBaseY + 3.8;
      pose = merge(torso(-0.5, 0.45), L_AIR, NA_RASEN_THRUST);
      if (t > gold && !this.fired.has('u_dome2')) {
        this.fired.add('u_dome2');
        this.cfx.vortexExplosion(this.ultTargetPos, 'kurama', 1.75, g.directsUltimate(this));
        if (o && o.alive) {
          this.strike(o, g.duel ? 18 : 40, 2, 6, 'heavy', this.dirTo(o), 'huge', 0.03, 0.4);
        }
      }
    } else if (t < end) {
      // Phase 3: Cataclysmic Final Detonation
      if (!this.fired.has('u_fin')) {
        this.fired.add('u_fin');
        g.cineShot('ultEnd', this);
        g.enemyFreeze = false;
        if (this.opp) this.opp.frozen = false;
        audio.boom();
        audio.thunder();
        audio.kuramaRoar();
        g.flash(1.0);
        g.shake(1.35);
        g.slowmo(0.22, 1.15);
        this.cfx.vortexExplosion(this.ultTargetPos, 'kurama', 2.1, g.directsUltimate(this));
        g.fx.blast(this.ultTargetPos, 22, 18);
        g.world.blast(this.ultTargetPos, 22, 16);

        const targets = g.duel ? (this.opp && this.opp.alive ? [this.opp] : []) : this.foes.filter((e) => e.alive);
        for (const e of targets) {
          this.strike(e, g.duel ? 48 : e.kind === 'boss' ? 200 : 95, 10, 14, 'launch', this.dirTo(e), 'huge', 0.03, 0.4);
        }
      }
      const desc = Math.min(1, (t - launch) / (end - launch));
      this.pos.y = this.ultBaseY + 3.8 * (1 - desc);
      pose = merge(torso(0, 0.1), L_AIR, NA_SEAL);
    } else {
      this.pos.y = this.ultBaseY + 0;
      this.grounded = true;
      this.state = 'move';
      this.invulnT = 0.5;
      this.fired.clear();
      this.hidePalmConstructs();
      if (this.opp) this.opp.frozen = false;
      g.enemyFreeze = false;
    }
    return pose;
  }

  // ---------------- Visual Transformation Sync (Base / Sage / Kurama KCM) ----------------
  private syncModelState(m: NarutoModel, tier: 0 | 1 | 2, time: number) {
    const isSage = tier >= 1;
    const isKcm = tier === 2;

    for (const p of m.sagePigments) p.visible = isSage;
    for (const kp of m.kcmPlates) kp.visible = isKcm;
    m.truthOrbs.visible = isKcm;
    if (isKcm) {
      m.truthOrbs.rotation.z = time * 1.8;
    }

    // Eye & Whisker emissive shift
    for (const eye of m.eyeMeshes) {
      const mt = eye.material as THREE.MeshToonMaterial;
      if (!mt.isMeshToonMaterial) continue;
      if (isKcm) {
        mt.color.setHex(0xffe875);
        mt.emissive.setHex(0xff8c1a);
      } else if (isSage) {
        mt.color.setHex(0xffb020);
        mt.emissive.setHex(0x993800);
      } else {
        mt.color.setHex(0x28a8ff);
        mt.emissive.setHex(0x083868);
      }
    }
    for (const w of m.whiskerMeshes) {
      const mt = w.material as THREE.MeshToonMaterial;
      if (mt.isMeshToonMaterial) mt.emissive.setHex(isKcm ? 0xff9a1f : 0x000000);
    }
    for (const j of m.jacketMeshes) {
      const mt = j.material as THREE.MeshToonMaterial;
      if (mt.isMeshToonMaterial) mt.emissive.setHex(isKcm ? 0x8f3800 : isSage ? 0x301000 : 0x180600);
    }

    // 6 Articulated Nine-Tails Chakra Tails
    m.chakraTails.forEach(([seg1, seg2], i) => {
      seg1.visible = isKcm;
      if (!isKcm) return;
      const spread = ((i / 5) - 0.5) * 1.5;
      const wave = Math.sin(time * 6.5 + i * 1.1);
      seg1.rotation.y = spread + wave * 0.25;
      seg1.rotation.x = 0.35 + Math.cos(time * 5.2 + i) * 0.22;
      seg2.rotation.y = Math.cos(time * 6.5 + i) * 0.35;
      seg2.rotation.x = 0.25 + wave * 0.25;
    });
  }

  protected postUpdate(dt: number) {
    const g = this.g;
    if (this.kcmTimer > 0 && dt > 0 && this.state !== 'ult') {
      this.kcmTimer = Math.max(0, this.kcmTimer - dt);
    }
    const tier = this.modeTier;
    this.walkSpeed = tier === 2 ? 8.6 : tier === 1 ? 8.0 : 7.6;
    this.runSpeed = tier === 2 ? 12.0 : tier === 1 ? 11.1 : 10.6;

    // Auto-awaken Kurama Mode when Chakra hits 100!
    if (this.chakra >= 100 && this.kcmTimer <= 0 && this.state === 'move') {
      this.kcmTimer = 10.0;
      audio.kuramaRoar();
      g.fx.ring(this.pos, 3.0, 0xff9a1f, 0.35);
    }

    this.syncModelState(this.nm, tier, g.time);
    if (tier === 2 && dt > 0 && Math.random() < 0.45) {
      g.fx.aura(this.pos, Math.random() < 0.6 ? 0xff8c1a : 0xffe875, 1, 1.8);
    } else if (tier === 1 && dt > 0 && Math.random() < 0.25) {
      g.fx.aura(this.pos, 0xff5520, 1, 1.4);
    }

    this.paintUltimateDiscs();

    // Rotate active handheld Rasengan rings
    for (const r of [this.palmRasenBlue, this.palmRasenGold]) {
      if (r.visible) {
        const ud = r.userData as { ring1: THREE.Mesh; ring2: THREE.Mesh };
        ud.ring1.rotation.z += dt * 24;
        ud.ring2.rotation.y += dt * 28;
      }
    }
    for (const sh of [this.palmShuriken, this.palmLShuriken]) {
      if (sh.visible) sh.rotation.y += dt * 30;
    }

    this.updateClones(dt);
    this.updateProjs(dt);
  }
}
