import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildVoCuc, type VoCucModel } from './vocucModel';
import { VC_STANCE, VC_CHAINS, VC_HUD_SKILLS, vocucLocomotion, VC_CHARGE } from './vocucMoves';
import type { HitDef, MoveDef } from './moves';
import { THEMES, P_STREAK, P_EMBER, rnd, type FxTheme } from './fx';
import { LimbRibbon } from './charVfx';
import { SpatialFX, COL_CONV, COL_DIV, COL_HARM, COL_ASTRAL } from './vfx/spatialFx';
import { merge, torso, L_CROUCH, L_STAND } from './poses';
import type { Pose } from './rig';
import { burn, CinematicHold, grabbable, holdable } from './fighterUtil';
import { characterAudio } from './audio';
const audio = characterAudio('vocuc');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Vector3();

interface ConvergenceNode {
  pos: THREE.Vector3;
  t: number;
  life: number;
  R: number;
  tick: number;
  visual: THREE.Object3D;
}

interface RefractionZone {
  pos: THREE.Vector3;
  t: number;
  life: number;
  R: number;
  visual: THREE.Object3D;
}

interface HarmonicSphere {
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  t: number;
  life: number;
  speed: number;
  hit: Set<Target>;
  fxObj: ReturnType<SpatialFX['makeHarmonicOrb']>;
}

/**
 * Kūgen Sora (Vô Cực) — Thiên Nhãn Vô Cực.
 * Spatial manipulation & hyper-perception fighter:
 *  • Thiên Nhãn (Hyper-Perception `insight` 0..100): reads enemy attack/projectile trajectories in real time,
 *    draws 3D prediction vectors, accelerates cooldowns, and enables effortless spatial slip counters.
 *  • Tĩnh Giới (Asymptotic Spatial Horizon): slows approaching foes, bends incoming projectiles away,
 *    and halts attacks before contact at the cost of Insight stability (with overload counterplay).
 *  • Điểm Hội Tụ (Attraction) + Xung Phân Kỳ (Repulsion) = Giao Thoa Không Gian (Harmonic Annihilation).
 *  • Vô Cực Nhận Thức Giới: battlefield-wide perception domain that overloads enemy reaction speed.
 */
export class VoCuc extends Player {
  vm: VoCucModel;
  sfx: SpatialFX;
  horizonShell: ReturnType<SpatialFX['makeHorizonShell']>;
  domainFx: ReturnType<SpatialFX['makePerceptionDomain']>;
  /** Thiên Nhãn & Tĩnh Giới stability gauge (0..100) */
  insight = 75;
  /** Seconds remaining while Tĩnh Giới is overloaded/shattered (counterplay window) */
  barrierBreakT = 0;
  /** Cooldown between automatic passive Tĩnh Giới melee stops */
  autoStopCd = 0;
  /** Cooldown for drawing 3D trajectory prediction lines */
  readLineCd = 0;
  /** Active Convergence (Attraction) nodes in the arena */
  nodes: ConvergenceNode[] = [];
  /** Active Non-Euclidean Refraction Zones */
  zones: RefractionZone[] = [];
  /** Active travelling Harmonic Singularity Orbs (Hỗn Nguyên Cầu) */
  harmonics: HarmonicSphere[] = [];
  /** Active Perception Domain (Vô Cực Nhận Thức Giới) */
  domain = { on: false, pos: new THREE.Vector3(), r: 9.8, t: 0, life: 7.5, tick: 0 };
  domainK = 0;
  ribbons: { R: LimbRibbon; L: LimbRibbon; FR: LimbRibbon };
  private ultHold = new CinematicHold();

  constructor(g: Game) {
    super(g);
    this.vm = this.m as VoCucModel;
    this.char = 'vocuc';
    this.maxHp = 265;
    this.hp = 265;
    this.walkSpeed = 7.5;
    this.runSpeed = 10.6;
    this.auraCols = [COL_CONV, COL_HARM];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'vc_palm', skl: 'vc_harmonic' };
    this.chargeTimes = { atk: 0.52, skl: 0.58 };
    this.hudSkills = VC_HUD_SKILLS;
    this.bladed = false;
    this.ultIntroT = 1.65;
    this.introQuote = 'Khoảng cách giữa ngươi và ta… nhìn thì gần, nhưng thực chất là vô tận.';
    this.winQuotes = [
      'Đừng buồn. Ngươi chưa từng chạm tới được vạt áo của ta đâu.',
      'Mọi quỹ đạo của ngươi đều nằm gọn trong Thiên Nhãn rồi.',
      'Không gian ở đây vận hành theo quy luật của ta.',
    ];
    this.sfx = new SpatialFX(g.fx);
    this.horizonShell = this.sfx.makeHorizonShell();
    this.domainFx = this.sfx.makePerceptionDomain();
    const tU = g.fx.timeU;
    this.ribbons = {
      R: new LimbRibbon(g.scene, COL_DIV, 0xffffff, tU, 0.28),
      L: new LimbRibbon(g.scene, COL_CONV, 0xffffff, tU, 0.28),
      FR: new LimbRibbon(g.scene, COL_HARM, COL_CONV, tU, 0.26),
    };
  }

  protected build(): HeroModel { return buildVoCuc(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return VC_STANCE[s] ?? VC_STANCE[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return vocucLocomotion(phase, speed01); }
  protected chargePose(): Pose { return VC_CHARGE; }
  override updateSpirit() { /* no spirit sword */ }
  override applyStyle(s: number, force = false) { if (s === this.style && !force) return; this.style = s; }
  // Domain and Harmonic have their own SpatialFX colors; generic combat FX use the registered theme.
  override get theme(): FxTheme { return THEMES.vocuc; }

  get barrierActive(): boolean {
    return this.alive && this.barrierBreakT <= 0 && this.insight >= 25;
  }

  override get resource(): Resource {
    if (this.barrierBreakT > 0) {
      return {
        v: Math.max(0, (1 - this.barrierBreakT / 4.5) * 100),
        max: 100,
        label: 'QUÁ TẢI KHÔNG GIAN',
        color: '#ff4969',
      };
    }
    return {
      v: this.insight,
      max: 100,
      label: this.domain.on ? 'VÔ CỰC NHẬN THỨC GIỚI' : this.insight >= 65 ? 'THIÊN NHÃN · TĨNH GIỚI' : 'THIÊN NHÃN',
      color: this.domain.on ? '#b85cff' : this.insight >= 65 ? '#38e8ff' : '#7ac8ff',
      hot: this.domain.on || this.insight >= 80,
    };
  }

  override get statusText(): string | null {
    if (this.domain.on) return `VÔ CỰC NHẬN THỨC GIỚI · ${Math.max(0, this.domain.life - this.domain.t).toFixed(1)}s`;
    if (this.barrierBreakT > 0) return `Tĩnh Giới rạn vỡ (${this.barrierBreakT.toFixed(1)}s) — đang khôi phục`;
    if (this.nodes.length > 0) return 'Điểm Hội Tụ đang mở — dùng →K (Xung Phân Kỳ) để kích nổ Giao Thoa!';
    if (this.counterT > 0) return 'Đã đọc quỹ đạo — nhấn J để Đảo Vị Phản Kích';
    if (this.barrierActive) return 'Tĩnh Giới: làm chậm tiếp cận · bẻ cong đạn · triệt tiêu đòn';
    return null;
  }

  protected override moveSpeedMult(): number {
    const inRefract = this.zones.some(z => Math.abs(this.pos.y - z.pos.y) < 2.5 && Math.hypot(this.pos.x - z.pos.x, this.pos.z - z.pos.z) < z.R);
    return (this.domain.on ? 1.16 : 1) * (inRefract ? 1.18 : 1);
  }

  private clearWorld() {
    for (const node of this.nodes) this.g.fx.expireTimed(node.visual);
    for (const zone of this.zones) this.g.fx.expireTimed(zone.visual);
    this.nodes.length = this.zones.length = 0;
    for (const h of this.harmonics) h.fxObj.dispose();
    this.harmonics.length = 0;
    this.domain.on = false;
    this.domainK = 0;
    this.domainFx.set(this.pos, 1, 0, 0);
    this.horizonShell.update(this.pos, 0, 0);
    this.moodDim = 0;
  }

  override setVisible(v: boolean) {
    this.root.visible = v;
    this.m.spirit.visible = false;
    Object.values(this.ribbons).forEach((r) => (r.mesh.visible = v));
    if (!v) this.clearWorld();
  }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.resetUltHold();
    this.ultTargets = [];
    this.clearWorld();
    this.insight = 75;
    this.barrierBreakT = 0;
    this.autoStopCd = 0;
    this.readLineCd = 0;
  }

  gainInsight(amt: number) {
    if (this.barrierBreakT > 0) return;
    this.insight = Math.min(100, Math.max(0, this.insight + amt));
  }

  private breakBarrier() {
    const g = this.g;
    this.insight = 0;
    this.barrierBreakT = 4.5;
    this.horizonShell.pulseHit(COL_DIV);
    audio.collapse(1.0);
    g.fx.ring(this.pos, 3.2, COL_DIV, 0.45);
    g.fx.sparks(this.center(_c), 18, COL_CONV, 9);
    g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', 'TĨNH GIỚI VỠ!');
  }

  // ---------------- Projectile Interception: Asymptotic Bending & Nullification ----------------
  /** Called by Game.interceptProjectile: bends & halts hostile projectiles entering Tĩnh Giới or Refraction Zones */
  interceptProjectile(from: THREE.Vector3, to: THREE.Vector3): boolean {
    if (!this.alive) return false;
    const g = this.g;
    // 1. Inside an active Refraction Zone: projectiles hitting the center lens shatter
    for (const z of this.zones) {
      if (Math.hypot(to.x - z.pos.x, to.z - z.pos.z) < 1.35 && Math.abs(to.y - (z.pos.y + 1)) < 2.2) {
        g.fx.ring(to, 1.8, COL_CONV, 0.28, 0, true);
        g.fx.sparks(to, 10, COL_CONV, 7);
        return true;
      }
    }
    // 2. Asymptotic Horizon Shell (Tĩnh Giới) around Sora
    if (!this.barrierActive) return false;
    const d = Math.hypot(to.x - this.pos.x, to.z - this.pos.z);
    if (d < 1.85 && Math.abs(to.y - (this.pos.y + 1.1)) < 2.0) {
      this.horizonShell.pulseHit(COL_CONV);
      g.fx.ring(to, 1.6, COL_CONV, 0.3, 0, true);
      g.fx.star(to.clone(), COL_ASTRAL, 1.8, 0.12, 4);
      g.fx.sparks(to, 10, COL_CONV, 6);
      g.post.warpKey('vcproj', to.clone(), 0, 2.2, 0.75, 0.16);
      g.damageNumber(this.pos.clone().setY(this.pos.y + 2.3), 0, 'info', 'VÔ HIỆU ĐẠN!');
      audio.shieldCatch();
      this.insight = Math.max(0, this.insight - 10);
      if (this.insight < 15) this.breakBarrier();
      void from;
      return true;
    }
    return false;
  }

  // ---------------- Spatial Defense: Tĩnh Giới & Thiên Nhãn Read ----------------
  protected override tryCustomDefense(
    dmg: number,
    dir: THREE.Vector3,
    big: boolean,
    _kb: number,
    _up: number,
    fromProj = false,
    attacker?: Target,
  ): boolean {
    const g = this.g;
    // 1. Active Thiên Nhãn Read (←J: vc_read): effortless spatial nullification + instant counter ready
    if (this.state === 'attack' && this.move?.special === 'spatialRead' && this.mt >= 0.01 && this.mt <= 0.54) {
      this.horizonShell.pulseHit(COL_HARM);
      audio.perfect();
      audio.implode();
      g.hitstop(0.11);
      g.shake(0.45);
      g.flash(0.35);
      g.slowmo(0.28, 0.5);
      const c = this.center(_c).clone();
      g.post.warpKey('vcread', c, 0, 3.6, 0.95, 0.32);
      g.post.shockAt(c, 0.95, 1.3, 0.5);
      g.fx.ring(this.pos, 3.4, COL_CONV, 0.4);
      g.fx.star(c, COL_HARM, 2.6, 0.16, 6);
      this.gainInsight(22);
      this.haki = Math.min(100, this.haki + 14);
      this.invulnT = 0.55;
      this.counterT = 2.2;
      g.callout('THIÊN NHÃN · BẤT KHẢ XÂM!', 'Đòn đánh bị dừng lại trong khoảng không vô cực', 'perfect', this === g.player ? 'p' : 'b');
      if (attacker?.alive && !fromProj) {
        attacker.recoil(dir.clone().negate().setY(0).normalize(), 0.52, 5.5);
        if (attacker instanceof Player) {
          attacker.slowT = Math.max(attacker.slowT, 1.1);
          attacker.slowAmt = 0.4;
        }
        this.sfx.reticle(attacker.center(), 1.35, 0.65, COL_HARM);
      }
      return true;
    }

    // 2. Passive Tĩnh Giới Auto-Stop: when Insight is high (>= 50) and autoStopCd is ready,
    //    halts an incoming non-piercing attack inches from Sora's body!
    const piercingAtk = attacker instanceof Player && attacker.piercing;
    if (
      this.barrierActive &&
      !piercingAtk &&
      this.insight >= 50 &&
      this.autoStopCd <= 0 &&
      this.state !== 'hurt' &&
      this.state !== 'down'
    ) {
      const drain = big ? 36 : 24 + Math.min(12, dmg * 0.4);
      this.insight = Math.max(0, this.insight - drain);
      this.autoStopCd = 3.4;
      this.horizonShell.pulseHit(COL_CONV);
      audio.shieldCatch();
      g.hitstop(0.07);
      const c = this.center(_c).clone();
      g.post.warpKey('vcauto', c, 0, 2.8, 0.85, 0.22);
      g.fx.ring(this.pos, 2.5, COL_CONV, 0.32, 0.1);
      g.fx.star(c, COL_ASTRAL, 2.0, 0.12, 4);
      g.damageNumber(this.pos.clone().setY(this.pos.y + 2.35), 0, 'info', 'TĨNH GIỚI CHẶN!');
      if (attacker?.alive && !fromProj) {
        attacker.recoil(dir.clone().negate().setY(0).normalize(), 0.32, 4.2);
      }
      this.invulnT = 0.28;
      this.counterT = Math.max(this.counterT, 1.2);
      if (this.insight < 20) this.breakBarrier();
      return true;
    }
    return false;
  }

  override takeHit(
    dmg: number,
    dir: THREE.Vector3,
    big: boolean,
    src?: Parameters<Player['takeHit']>[3],
    kb = 0,
    up = 0,
    silent = false,
    fromProj = false,
    by?: Player,
  ): boolean {
    // If Tĩnh Giới is active even during cooldown, it cushions 18% of non-piercing damage
    const cushioned = this.barrierActive && !(by?.piercing) ? Math.max(1, Math.round(dmg * 0.82)) : dmg;
    const ok = super.takeHit(cushioned, dir, big, src, kb, up, silent, fromProj, by);
    if (ok && this.alive) {
      if (big && this.barrierBreakT <= 0 && this.insight < 32) {
        this.breakBarrier();
      } else if (this.barrierBreakT <= 0) {
        this.insight = Math.max(15, this.insight - (big ? 14 : 6));
      }
    }
    return ok;
  }

  // ---------------- Effortless Spatial Step Dodge ----------------
  protected override dodgePose(back: boolean, _k: number): Pose {
    return back
      ? merge(torso(-0.1, -0.18), L_STAND, VC_STANCE[2])
      : merge(torso(-0.15, 0.22), L_CROUCH, VC_STANCE[1]);
  }
  protected override onDodgeStart() {
    const g = this.g;
    audio.dash();
    g.fx.ring(this.pos, 1.8, COL_CONV, 0.26, 0.08);
    g.post.warpKey('vcdodge', this.center(_c).clone(), 0, 2.2, 0.65, 0.16);
    // Hyper-perception read bonus when dodging near an active threat
    let threat = g.bulletThreat(this.pos, this);
    for (const e of this.foes) threat = Math.min(threat, e.threat(this.pos));
    if (threat < 0.42) {
      this.gainInsight(16);
      this.counterT = Math.max(this.counterT, 1.6);
      if (this.hostile) this.sfx.reticle(this.hostile.center(), 1.2, 0.45, COL_CONV);
    }
  }
  protected override onDodgeTick(dt: number) {
    this.ghostT -= dt;
    if (this.ghostT <= 0) {
      this.ghostT = 0.035;
      this.g.fx.ghost(this.root, COL_CONV, 0.26, 0.42);
    }
  }

  // ---------------- Move & Skill Selection ----------------
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) {
      const id = VC_CHAINS.air[Math.min(this.airStep, 3)];
      this.airStep++;
      return id;
    }
    if (this.counterT > 0) {
      this.counterT = 0;
      return 'vc_counter';
    }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'vc_rush1';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.58;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'vc_read';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = VC_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }

  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'vc_sky_repel';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'vc_vacuum';
    else {
      const r = this.intent();
      id = r === 'fwd' ? 'vc_repel' : r === 'back' ? 'vc_refract' : 'vc_attract';
    }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['vc_attract', 'vc_repel', 'vc_refract', 'vc_vacuum'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }

  // ---------------- Move Execution Hooks ----------------
  protected override moveStarted(mv: MoveDef) {
    const g = this.g;
    if (mv.special === 'spatialRead') {
      audio.charge();
      this.horizonShell.pulseHit(COL_CONV);
      g.fx.ring(this.pos, 2.4, COL_CONV, 0.35, 0.1);
      g.post.warpKey('vcreadstart', this.center(_c).clone(), 0, 2.8, 0.65, 0.4);
      // Draw trajectory read on hostile if present
      if (this.hostile) {
        this.sfx.drawTrajectoryRead(this.hostile.center(), this.center(_c), COL_CONV, 0.4);
      }
    }
    if (mv.id === 'vc_counter') {
      // Instant spatial fold behind the opponent's back!
      const tgt = this.cinematicTarget();
      if (tgt && this.distTo(tgt) < 14) {
        const from = this.pos.clone();
        const tfw = new THREE.Vector3(Math.sin(tgt.yaw), 0, Math.cos(tgt.yaw));
        const dest = tgt.pos.clone().addScaledVector(tfw, -1.55);
        g.world.collide(dest, this.radius);
        if (g.tower) {
          const floor = g.tower.surfaceAt(dest.x, dest.z, tgt.pos.y + 0.55);
          if (Math.abs(floor - tgt.pos.y) > 1.2 || Math.abs(floor - this.pos.y) > 3.5) return;
          dest.y = floor;
        } else this.groundPoint(dest);
        this.pos.copy(dest);
        this.collideTerrain();
        this.yaw = Math.atan2(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z);
        g.fx.dashLine(from, this.pos, this.theme, 1.4);
        g.fx.ring(this.pos, 2.2, COL_HARM, 0.32);
        g.post.warpKey('vcblink', this.center(_c).clone(), 0, 2.8, 0.85, 0.2);
        audio.dash();
      }
    }
    if (mv.id === 'vc_palm') {
      this.piercing = true;
      audio.charge();
      g.fx.chargeIn(this.pos, COL_HARM, 4, 2.6);
    }
  }

  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g;
    const o = this.hostile;
    const fw = this.facing(_v);

    switch (mv.special) {
      case 'attractOrb': {
        if (t >= 0.24 && prevT < 0.24) {
          const tgt = o ?? this.nearestFoe(13);
          const at = tgt && this.distTo(tgt) < 12
            ? tgt.pos.clone().addScaledVector(this.dirTo(tgt), -1.2)
            : this.pos.clone().addScaledVector(fw, 5.2);
          this.groundPoint(at);
          g.world.collide(at, 0.4);
          this.spawnConvergenceNode(at);
        }
        break;
      }
      case 'repelPulse': {
        if (t >= 0.24 && prevT < 0.24) {
          const palm = this.vm.palmR.getWorldPosition(new THREE.Vector3());
          this.sfx.divergenceBurst(palm, fw, 1.15);
          g.world.blast(this.pos.clone().addScaledVector(fw, 2.8), 8, 12);
          audio.boom();
          audio.plasmaBig();

          // Check if the Repulsion pulse intersects or passes near an active Convergence Node!
          // If so -> GIAO THOA SỤP ĐỔ (Harmonic Singularity Annihilation)!
          for (let i = this.nodes.length - 1; i >= 0; i--) {
            const nd = this.nodes[i];
            const rel = _v2.set(nd.pos.x - this.pos.x, 0, nd.pos.z - this.pos.z);
            const along = rel.dot(fw);
            const perp = Math.hypot(rel.x - fw.x * along, rel.z - fw.z * along);
            if (Math.abs(nd.pos.y - this.pos.y) <= 3.5 && ((along > -1 && along < 11 && perp < 3.8) || nd.pos.distanceTo(this.pos) < 5.5)) {
              const blastPos = nd.pos.clone();
              nd.t = nd.life; g.fx.expireTimed(nd.visual);
              this.triggerHarmonicInterference(blastPos);
              break;
            }
          }
        }
        break;
      }
      case 'refractZone': {
        if (t >= 0.26 && prevT < 0.26) {
          const at = this.groundPoint(this.pos.clone());
          this.spawnRefractionZone(at);
        }
        break;
      }
      case 'vacuumRush': {
        // Pull nearby foes into Sora's palm while dashing forward
        if (t >= 0.05 && t < 0.54) {
          const palm = this.vm.palmL.getWorldPosition(new THREE.Vector3());
          g.post.warpKey('vcvac', palm, 2, 3.6, 0.85, 0.12);
          for (const e of this.foesNear(this.pos, 3)) {
            if (!e.alive || e.kind === 'boss' || !grabbable(e) || !holdable(e)) continue;
            const d = this.distTo(e);
            if (d < 5.5) {
              const want = this.pos.clone().addScaledVector(fw, 1.65);
              e.pos.x += (want.x - e.pos.x) * Math.min(1, 14 * dt);
              e.pos.z += (want.z - e.pos.z) * Math.min(1, 14 * dt);
              if (e instanceof Player) { e.slowT = Math.max(e.slowT, 0.35); e.slowAmt = 0.4; }
            }
          }
        }
        break;
      }
      case 'skyRepel': {
        if (t >= 0.24 && prevT < 0.24) {
          const from = this.vm.palmR.getWorldPosition(new THREE.Vector3());
          const impact = this.groundPoint(this.pos.clone().addScaledVector(fw, 4.5));
          g.world.collide(impact, 0.4);
          g.fx.bolt(from, impact, COL_DIV, 0.32, 0.28, 0.14, true);
          g.fx.bolt(from, impact, 0xffffff, 0.22, 0.14, 0.06, false);
          this.sfx.divergenceBurst(impact.clone().setY(impact.y + 0.5), fw, 1.25);
          g.world.deform(impact.x, impact.z, 3.8, 0.4, 3.5, 'dent');
          g.world.blast(impact, 9, 12);
          g.shake(0.8);
          audio.boom();
          for (const e of this.foesNear(impact, 3.5)) {
            if (!e.alive) continue;
            if (Math.hypot(e.pos.x - impact.x, e.pos.z - impact.z) < 4.2 + e.radius) {
              this.strike(e, g.duel ? 18 : 30, 10, 6.5, 'launch', fw.clone(), 'huge', 0.11, 0.7);
            }
          }
          // Also check if skyRepel hits an active Convergence Node!
          for (const nd of this.nodes) {
            if (Math.abs(nd.pos.y - impact.y) < 3.5 && Math.hypot(nd.pos.x - impact.x, nd.pos.z - impact.z) < 4.5) {
              nd.t = nd.life; g.fx.expireTimed(nd.visual);
              this.triggerHarmonicInterference(nd.pos.clone());
              break;
            }
          }
        }
        break;
      }
      case 'harmonicOrb': {
        const pL = this.vm.palmL.getWorldPosition(new THREE.Vector3());
        const pR = this.vm.palmR.getWorldPosition(new THREE.Vector3());
        if (t < 0.5) {
          if (Math.random() < dt * 50) {
            g.fx.glow.spawn(pL.x + rnd(-0.4, 0.4), pL.y + rnd(-0.4, 0.4), pL.z + rnd(-0.4, 0.4), 0, 1.2, 0, 0.24, 0.07, COL_CONV, 0, 0.5, { kind: P_STREAK, hdr: 2.6 });
            g.fx.glow.spawn(pR.x + rnd(-0.4, 0.4), pR.y + rnd(-0.4, 0.4), pR.z + rnd(-0.4, 0.4), 0, 1.2, 0, 0.24, 0.07, COL_DIV, 0, 0.5, { kind: P_STREAK, hdr: 2.6 });
          }
          const mid = pL.clone().lerp(pR, 0.5);
          g.post.warpKey('vcharmcharge', mid, 2, 3.2, 0.85, 0.1);
        }
        if (t >= 0.52 && prevT < 0.52) {
          this.fireHarmonicOrb();
        }
        break;
      }
      case 'dive': {
        if (this.fired.has('land') && !this.fired.has('vcland')) {
          this.fired.add('vcland');
          this.sfx.harmonicCollision(this.pos, 4.0);
        }
        break;
      }
    }
  }

  private nearestFoe(r: number): Target | null {
    let best: Target | null = null, bd = r;
    for (const e of this.foes) {
      if (!e.alive) continue;
      const d = this.distTo(e);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  // ---------------- Convergence Node, Refraction Zone & Harmonic Interference ----------------
  private spawnConvergenceNode(at: THREE.Vector3) {
    const g = this.g;
    if (this.nodes.length >= 2) g.fx.expireTimed(this.nodes.shift()!.visual);
    const pos = at.clone(), R = 5.4, life = 4.5;
    this.nodes.push({ pos, R, life, t: 0, tick: 0, visual: this.sfx.convergenceNode(() => pos, R, life) });
    g.fx.ring(at, R, COL_CONV, 0.5, 0.1);
    g.post.shockAt(at.clone().setY(at.y + 1.2), 0.85, 1.2, 0.5);
    audio.implode();
    this.gainInsight(10);
    g.callout('ĐIỂM HỘI TỤ!', 'Không gian co rút — bắn Xung Phân Kỳ (→K) vào tâm để kích nổ Giao Thoa', 'skill', this === g.player ? 'p' : 'b');
  }

  private triggerHarmonicInterference(at: THREE.Vector3) {
    const g = this.g;
    this.sfx.harmonicCollision(at, 6.2);
    g.world.deform(at.x, at.z, 5.2, 0.55, 5, 'dent');
    g.world.tint(at.x, at.z, 5.0, 0x1a0836, 0.85, 0.06);
    g.world.blast(at, 12, 16);
    g.shake(1.15);
    g.flash(0.65);
    g.slowmo(0.28, 0.55);
    audio.boom();
    audio.thunder();
    audio.implode();
    this.gainInsight(25);
    g.callout('GIAO THOA SỤP ĐỔ!', 'Hội Tụ và Phân Kỳ va chạm — xóa sổ không gian!', 'ult', this === g.player ? 'p' : 'b');
    for (const e of this.foesNear(at, 4)) {
      if (!e.alive) continue;
      const d = Math.hypot(e.pos.x - at.x, e.pos.z - at.z);
      if (d < 6.2 + e.radius) {
        const dir = _v2.set(e.pos.x - at.x, 0, e.pos.z - at.z);
        if (dir.lengthSq() < 0.01) dir.copy(this.facing()); else dir.normalize();
        this.strike(e, g.duel ? 28 : 52, 13, 8, 'launch', dir, 'huge', 0.15, 0.95);
      }
    }
  }

  private spawnRefractionZone(at: THREE.Vector3) {
    const g = this.g;
    if (this.zones.length >= 1) g.fx.expireTimed(this.zones.shift()!.visual);
    const pos = at.clone(), R = 5.8, life = 5.8;
    this.zones.push({ pos, R, life, t: 0, visual: this.sfx.spawnRefractionZone(() => pos, R, life) });
    g.fx.ring(at, R, COL_CONV, 0.55, 0.08);
    g.post.shockAt(at.clone().setY(at.y + 1), 0.9, 1.3, 0.55);
    audio.charge();
    this.gainInsight(15);
    g.callout('VÙNG LỆCH QUỸ ĐẠO!', 'Bóp méo quy luật vật lý — làm lệch hướng đòn và tăng tốc bản thân', 'skill', this === g.player ? 'p' : 'b');
  }

  private fireHarmonicOrb() {
    const g = this.g;
    const fw = this.facing(_v).clone();
    const start = this.pos.clone().addScaledVector(fw, 1.6).setY(this.pos.y + 1.3);
    const fxObj = this.sfx.makeHarmonicOrb(1.1);
    fxObj.group.position.copy(start);
    this.harmonics.push({
      pos: start,
      dir: fw,
      t: 0,
      life: 1.05,
      speed: 16.5,
      hit: new Set(),
      fxObj,
    });
    this.sfx.harmonicCollision(start.clone().setY(this.pos.y), 3.6);
    g.shake(0.95);
    g.flash(0.55);
    audio.plasmaBig();
    audio.thunder();
    this.gainInsight(18);
    g.callout('GIAO THOA · HỖN NGUYÊN CẦU!', 'Dung hợp Hội Tụ và Phân Kỳ thành dị điểm hủy diệt', 'skill', this === g.player ? 'p' : 'b');
  }

  // ---------------- Hit VFX & Combo Extensions ----------------
  protected override onHitVfx(h: HitDef) {
    const g = this.g;
    const fw = this.facing(_v);
    const palm = this.vm.palmR.getWorldPosition(new THREE.Vector3());
    if (h.vfx === 'spatialPalm') {
      g.fx.cvfx.machStrike(palm, fw, 0.9, COL_CONV, 0xffffff);
      g.post.warpKey('vcpalm', palm, 0, 2.2, 0.65, 0.14);
    } else if (h.vfx === 'spatialPullKick') {
      const c = this.pos.clone().addScaledVector(fw, 2.2).setY(this.pos.y + 1.1);
      g.post.warpKey('vcpullk', c, 2, 3.2, 0.85, 0.2);
      g.fx.ring(c, 2.6, COL_CONV, 0.3, 0, true);
    } else if (h.vfx === 'spatialSnap') {
      const c = this.pos.clone().addScaledVector(fw, 2.0).setY(this.pos.y + 1.2);
      g.fx.star(c, COL_HARM, 2.4, 0.15, 6, 0xffffff);
      g.post.shockAt(c, 0.75, 1.3, 0.38);
    } else if (h.vfx === 'spatialRepelHit') {
      this.sfx.divergenceBurst(palm, fw, 1.0);
    } else if (h.vfx === 'harmonicHit') {
      this.sfx.harmonicCollision(this.pos.clone().addScaledVector(fw, 2.0), 3.4);
    }
  }

  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, h?: HitDef) {
    const g = this.g;
    this.gainInsight(Math.min(10, 2 + d * 0.3));
    // If an active Convergence Node exists, hits tug the opponent slightly toward the node to extend combos!
    const nd = this.nodes.find(n => n.t < n.life && Math.abs(n.pos.y - e.pos.y) < 3.5);
    if (nd && e.kind !== 'boss' && holdable(e)) {
      const dx = nd.pos.x - e.pos.x, dz = nd.pos.z - e.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.6 && dist < 8.5) {
        e.pos.x += (dx / dist) * 0.65;
        e.pos.z += (dz / dist) * 0.65;
      }
    }
    if (h?.vfx === 'spatialRepelHit' || h?.vfx === 'harmonicHit') {
      g.fx.cvfx.exitBlowout(e.center(_c), dir, 1.05, h.vfx === 'harmonicHit' ? COL_HARM : COL_DIV);
    }
  }

  protected override updateTrails(act: boolean) {
    const limbs = this.state === 'attack' && this.move?.limbs ? this.move.limbs : null;
    const fw = this.facing(_v);
    _v2.set(-fw.z, 0.3, fw.x).normalize();
    const on = (k: 'R' | 'L' | 'FR') => (act && (!limbs || limbs.includes(k))) || this.state === 'ult';
    this.ribbons.R.push(this.vm.palmR.getWorldPosition(_c), _v2, on('R'));
    this.ribbons.L.push(this.vm.palmL.getWorldPosition(_c), _v2, on('L'));
    this.ribbons.FR.push(this.vm.footR.getWorldPosition(_c), _v2, on('FR') && !!limbs);
  }

  override endMove() {
    this.piercing = false;
    super.endMove();
  }

  // ---------------- Per-Frame Spatial Physics & Hyper-Perception ----------------
  protected override postUpdate(dt: number) {
    const g = this.g;
    if (!this.alive) { this.clearWorld(); return; }
    this.autoStopCd = Math.max(0, this.autoStopCd - dt);
    this.readLineCd = Math.max(0, this.readLineCd - dt);

    // 1. Insight & Barrier Recovery + Cooldown Optimization
    if (this.barrierBreakT > 0) {
      this.barrierBreakT = Math.max(0, this.barrierBreakT - dt);
      if (this.barrierBreakT <= 0) {
        this.insight = 55;
        g.fx.ring(this.pos, 2.8, COL_CONV, 0.38);
        audio.charge();
      }
    } else {
      this.insight = Math.min(100, this.insight + dt * 3.8);
    }

    // Hyper-Perception Cooldown Optimization: high Insight accelerates skill recovery!
    if (this.insight >= 60) {
      const bonus = dt * 0.32;
      for (const k of Object.keys(this.cds)) {
        if (this.cds[k] > 0) this.cds[k] = Math.max(0, this.cds[k] - bonus);
      }
    }

    // 2. Real-Time Trajectory Reading (Thiên Nhãn)
    const foe = this.hostile;
    if (foe && foe.alive && this.readLineCd <= 0 && this.insight >= 30) {
      const fThreat = foe.threat(this.pos);
      if (fThreat < 0.48) {
        this.readLineCd = 0.42;
        this.sfx.drawTrajectoryRead(foe.center(), this.center(_c), COL_CONV, 0.28);
      }
    }

    // 3. Asymptotic Spatial Field (Tĩnh Giới):
    //    Slows approaching enemies within 2.8m and curves hostile projectiles away!
    if (this.barrierActive) {
      for (const e of this.foesNear(this.pos, 2.5)) {
        if (!e.alive || e.state === 'ult') continue;
        const d = this.distTo(e);
        if (d < 2.85 && d > 0.05) {
          // Zeno's paradox deceleration: the closer they get, the stronger the spatial damping
          const closeness = 1 - d / 2.85;
          const toMe = _v2.set(this.pos.x - e.pos.x, 0, this.pos.z - e.pos.z).normalize();
          const approachSpeed = e.vel.x * toMe.x + e.vel.z * toMe.z;
          if (approachSpeed > 0) {
            const damp = Math.min(1, closeness * 11 * dt);
            e.vel.x -= toMe.x * approachSpeed * damp;
            e.vel.z -= toMe.z * approachSpeed * damp;
          }
          if (e instanceof Player && (e.slowT <= 0 || e.slowAmt > 0.62)) {
            e.slowT = Math.max(e.slowT, 0.18);
            e.slowAmt = 0.62;
          }
        }
      }
      // Curve hostile projectiles entering the 3.4m asymptotic lens
      for (const p of g.projs) {
        if (!g.hostileProjectile(p, this)) continue;
        const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.4 && d > 1.7 && Math.abs(p.pos.y - (this.pos.y + 1.1)) < 2.2) {
          const cross = dx * p.dir.z - dz * p.dir.x;
          const sign = cross >= 0 ? 1 : -1;
          p.dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), sign * dt * 2.8).normalize();
          p.speed = Math.max(6, p.speed * (1 - dt * 1.8));
        }
      }
    }

    // 4. Update Convergence Nodes (Điểm Hội Tụ)
    for (const nd of this.nodes) {
      nd.t += dt;
      if (nd.t >= nd.life) continue;
      nd.tick += dt;
      const k = nd.t / nd.life;
      g.post.warpKey('vcnode' + nd.pos.x.toFixed(0), nd.pos.clone().setY(nd.pos.y + 1.2), 2, 3.8, 0.78 * (1 - k * 0.4), 0.1);
      for (const e of this.foesNear(nd.pos, 3)) {
        if (!e.alive || e.state === 'ult') continue;
        const dx = nd.pos.x - e.pos.x, dz = nd.pos.z - e.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > nd.R || d < 0.05) continue;
        const pull = (1 - d / nd.R) * 7.2 + 1.8;
        if (e.kind !== 'boss' && holdable(e) && grabbable(e)) {
          e.pos.x += (dx / d) * pull * dt;
          e.pos.z += (dz / d) * pull * dt;
        }
        if (e instanceof Player) {
          e.slowT = Math.max(e.slowT, 0.25);
          e.slowAmt = Math.min(e.slowAmt, 0.55);
        }
        if (nd.tick >= 0.55 && d < 2.8) {
          burn(g, this, e, g.duel ? 3 : 6, _v2.set(-dx, 0, -dz).normalize(), 'HỘI TỤ');
        }
      }
      if (nd.tick >= 0.55) nd.tick = 0;
    }
    this.nodes = this.nodes.filter((n) => n.t < n.life);

    // 5. Update Refraction Zones (Vùng Lệch Quỹ Đạo)
    for (const zn of this.zones) {
      zn.t += dt;
      for (const e of this.foesNear(zn.pos, 2.5)) {
        if (!e.alive || e.state === 'ult') continue;
        const dx = e.pos.x - zn.pos.x, dz = e.pos.z - zn.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < zn.R && d > 0.1) {
          // Tangential trajectory drift inside warped space
          const tx = -dz / d, tz = dx / d;
          if (e.kind !== 'boss' && holdable(e)) {
            e.pos.x += tx * 2.4 * dt;
            e.pos.z += tz * 2.4 * dt;
          }
          if (e instanceof Player) {
            e.slowT = Math.max(e.slowT, 0.2);
            e.slowAmt = Math.min(e.slowAmt, 0.68);
          }
        }
      }
    }
    this.zones = this.zones.filter((z) => z.t < z.life);

    // 6. Update Travelling Harmonic Orbs (Hỗn Nguyên Cầu)
    for (let i = this.harmonics.length - 1; i >= 0; i--) {
      const hm = this.harmonics[i];
      hm.t += dt;
      hm.pos.addScaledVector(hm.dir, hm.speed * dt);
      hm.fxObj.group.position.copy(hm.pos);
      hm.fxObj.r1.rotation.z += dt * 9;
      hm.fxObj.r2.rotation.x += dt * 9;
      g.post.warpKey('vcharmorb' + i, hm.pos.clone(), 2, 3.6, 0.9, 0.1);
      g.world.deform(hm.pos.x, hm.pos.z, 2.4, 0.25, 2.5, 'dent');
      g.world.tint(hm.pos.x, hm.pos.z, 2.0, 0x16052c, 0.8, 0.08);
      if (Math.random() < dt * 45) {
        g.fx.glow.spawn(hm.pos.x + rnd(-1, 1), hm.pos.y + rnd(-0.8, 0.8), hm.pos.z + rnd(-1, 1), 0, rnd(1, 4), 0, 0.3, 0.08, Math.random() < 0.5 ? COL_CONV : COL_DIV, 0, 1, { kind: P_EMBER, hdr: 2.6 });
      }
      for (const e of this.foesNear(hm.pos, 3.5)) {
        if (!e.alive || hm.hit.has(e)) continue;
        const d = Math.hypot(e.pos.x - hm.pos.x, e.pos.z - hm.pos.z);
        if (d < 2.6 + e.radius) {
          hm.hit.add(e);
          this.sfx.harmonicCollision(e.pos.clone(), 3.8);
          this.strike(e, g.duel ? 32 : 64, 15, 7, 'knock', hm.dir.clone(), 'huge', 0.16, 1.0);
        }
      }
      if (hm.t >= hm.life) {
        this.sfx.harmonicCollision(hm.pos.clone().setY(this.floorAt(hm.pos)), 4.2);
        hm.fxObj.dispose();
        this.harmonics.splice(i, 1);
      }
    }

    // 7. Update Perception Domain (Vô Cực Nhận Thức Giới)
    if (this.domain.on) {
      this.domain.t += dt;
      this.domain.tick += dt;
      this.domainK = Math.min(1, this.domainK + dt * 3.2);
      this.moodDim = 0.52;
      this.moodCol = COL_CONV;
      this.moodAmt = 0.55;
      for (const e of this.foesNear(this.domain.pos, 4)) {
        if (!e.alive || e.state === 'ult') continue;
        const d = Math.hypot(e.pos.x - this.domain.pos.x, e.pos.z - this.domain.pos.z);
        if (d < this.domain.r) {
          // Sensory & cognitive overload inside the domain
          if (e instanceof Player) {
            e.slowT = Math.max(e.slowT, 0.35);
            e.slowAmt = 0.38;
            e.dreadT = Math.max(e.dreadT, 0.35);
            e.noDodgeT = Math.max(e.noDodgeT, 0.25);
          }
          if (this.domain.tick >= 0.75) {
            burn(g, this, e, g.duel ? 3 : 6, this.dirTo(e), 'QUÁ TẢI NHẬN THỨC');
            this.sfx.reticle(e.center(), 1.15, 0.45, COL_CONV);
          }
        }
      }
      if (this.domain.tick >= 0.75) this.domain.tick = 0;
      if (this.domain.t >= this.domain.life) {
        this.domain.on = false;
        this.moodDim = 0;
      }
    } else {
      this.domainK = Math.max(0, this.domainK - dt * 3.5);
    }
    this.domainFx.set(this.domain.pos, this.domain.r, this.domainK, dt);

    // 8. Sync Model Visuals (Astrolabe Halo, Visor lift,Horizon Shell)
    const highInsight = this.insight >= 65 || this.domain.on || this.state === 'ult';
    this.vm.visor.position.y += ((highInsight ? 0.215 : 0.165) - this.vm.visor.position.y) * Math.min(1, dt * 10);
    this.vm.ringConv.rotation.z += dt * (highInsight ? 3.2 : 1.4);
    this.vm.ringDiv.rotation.z -= dt * (highInsight ? 4.0 : 1.8);
    this.vm.prismCore.rotation.y += dt * 3.5;

    const shellAlpha = this.state === 'attack' && this.move?.special === 'spatialRead'
      ? 0.78
      : this.barrierActive && (this.hostile && this.distTo(this.hostile) < 4.8)
        ? 0.34
        : 0.08 * (this.barrierActive ? 1 : 0);
    this.horizonShell.update(this.pos, shellAlpha, dt, this.domain.on);
  }

  // ---------------- Ōgi: Thiên Nhãn · Vô Cực Nhận Thức Giới ----------------
  private resetUltHold() {
    for (const e of this.ultTargets) {
      const y = this.ultHold.height(e);
      if (y == null) continue;
      this.ultHold.release(e);
      e.rig.body.rotation.set(0, 0, 0);
      if (e.alive) {
        e.pos.y = y;
        e.grounded = Math.abs(e.pos.y - this.floorAt(e.pos)) < 0.08;
      }
    }
  }

  override startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult';
    this.ultT = 0;
    this.ultIdx = 0;
    this.haki = 0;
    this.move = null;
    this.vel.set(0, 0, 0);
    this.fired.clear();
    if (!g.tower && !g.allyActing) g.enemyFreeze = true;
    this.ultTargets = this.foesNear(this.pos, 4)
      .filter((e) => e.alive && (g.duel || this.distTo(e) < 16))
      .sort((a, b) => this.distTo(a) - this.distTo(b))
      .slice(0, 8);
    for (const e of this.ultTargets) if (e.kind !== 'boss') this.ultHold.take(e);
    const main = this.ultTargets[0];
    if (main) {
      const d = this.dirTo(main);
      this.yaw = Math.atan2(d.x, d.z);
    }

    // Activate the Astral Perception Domain immediately so it persists after the cinematic!
    this.domain.on = true;
    this.domain.pos.copy(this.pos);
    this.domain.t = 0;
    this.domain.life = 9.5;
    this.domain.tick = 0;

    g.callout(...ULTIMATES.vocuc, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Thiên Nhãn Vô Cực Nhận Thức Giới');
    g.cineShot('vc_ult', this);
    g.say2(this, 'Nhìn thấy tất cả… nhưng không thể cử động. Chào mừng tới Vô Cực Nhận Thức Giới.');
    audio.gong();
    audio.voidDrone();
    g.flash(0.55);
    g.post.shockAt(this.center(_c).clone(), 1.2, 1.5, 0.75);
  }

  override updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT;
    const T1 = 1.4, T2 = 2.5, T3 = 3.6;
    const tg = this.ultTargets.filter((e) => e.alive);
    const fw = this.facing(_v);
    let pose: Pose = VC_STANCE[2];

    if (t < T1) {
      // Phase 1: Two fingers raised — the Perception Horizon expands, freezing the opponent's mind in starlight
      const pulse = Math.floor(t / 0.22) !== Math.floor((t - dt) / 0.22);
      for (const e of tg) {
        const y = this.ultHold.height(e);
        if (y != null) {
          e.pos.y += (y + 1.6 - e.pos.y) * Math.min(1, 5 * dt);
          e.grounded = false;
        }
        if (pulse) this.sfx.reticle(e.center(), 1.5, 0.24, COL_CONV);
      }
      if (Math.random() < dt * 45) {
        const a = rnd(0, 6.28), r = rnd(1.5, 8);
        g.fx.glow.spawn(
          this.pos.x + Math.cos(a) * r,
          this.ultBaseY + rnd(0.2, 3.5),
          this.pos.z + Math.sin(a) * r,
          0, rnd(2, 6), 0, 0.5, 0.07,
          Math.random() < 0.5 ? COL_CONV : COL_HARM,
          0, 0.3, { kind: P_STREAK, hdr: 2.6 },
        );
      }
    } else if (t < T2) {
      // Phase 2: Convergence (Cyan) and Divergence (Crimson) suns manifest and spiral into one Harmonic Singularity
      pose = VC_CHARGE;
      const k = (t - T1) / (T2 - T1);
      const sep = (1 - k) * 2.2;
      const center = this.pos.clone().addScaledVector(fw, 2.2).setY(this.ultBaseY + 1.5);
      const right = _v2.set(-fw.z, 0, fw.x);
      const pConv = center.clone().addScaledVector(right, -sep);
      const pDiv = center.clone().addScaledVector(right, sep);
      g.fx.star(pConv, COL_CONV, 1.8, 0.08, 4);
      g.fx.star(pDiv, COL_DIV, 1.8, 0.08, 4);
      g.post.warpKey('vcultfuse', center, 2, 4.5, 0.9, 0.1);
      if (!this.fired.has('u2')) {
        this.fired.add('u2');
        audio.charge();
        audio.implode();
        g.cineShot('vc_ultEnd', this);
      }
    } else if (t < T3) {
      // Phase 3: Point-blank release of the Harmonic Singularity — space shatters and annihilates the target
      pose = VC_STANCE[3];
      if (!this.fired.has('u3')) {
        this.fired.add('u3');
        if (!g.allyActing) g.enemyFreeze = false;
        this.resetUltHold();
        const blastAt = tg[0] ? tg[0].pos.clone() : this.pos.clone().addScaledVector(fw, 5);
        this.sfx.harmonicCollision(blastAt, 8.2);
        g.world.deform(blastAt.x, blastAt.z, 7, 0.85, 7, 'dent');
        g.world.blast(blastAt, 16, 22);
        g.flash(1.0);
        g.shake(1.5);
        g.slowmo(0.2, 1.0);
        audio.plasmaBig();
        audio.boom();
        audio.thunder();
        for (const e of tg) {
          this.strike(
            e,
            g.duel ? 60 : e.kind === 'boss' ? 230 : 110,
            15,
            10,
            'launch',
            this.dirTo(e),
            'huge',
            0.04,
            0.4,
          );
        }
        this.insight = 100;
      }
    } else {
      this.state = 'move';
      this.invulnT = 0.5;
      this.fired.clear();
      this.resetUltHold();
      this.ultTargets = [];
    }
    return pose;
  }
}
