import * as THREE from 'three';
import { ULTIMATES } from './ultimateNames';
import { Player, angDiff, type Target, type Resource, type Minion, type IncomingVerdict } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import type { HitDef, MoveDef } from './moves';
import { buildLoki, buildLokiSerpent, buildSeidrDaggerProj, type LokiModel, type SerpentModel } from './lokiModel';
import { LK_ST, LK_CHAINS, LK_HUD_SKILLS, LK_TAUNT_POSE, LK_CHARGE, lokiLocomotion } from './lokiMoves';
import { merge, torso, L_LUNGE, L_WIDE } from './poses';
import { samplePose, type Pose } from './rig';
import { THEMES, P_STREAK, P_EMBER, rnd, type FxTheme } from './fx';
import { NorseFX, COL_LOKI_MAIN, COL_LOKI_GOLD } from './vfx/norseClassicFx';
import { CinematicHold, holdable } from './fighterUtil';
import { characterAudio } from './audio';
const audio = characterAudio('loki');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Vector3();
const easeIO = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

type CloneBehavior = 'stalker' | 'caster' | 'decoy';

interface LokiClone {
  model: LokiModel;
  active: boolean;
  behavior: CloneBehavior;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  phase: number;
  t: number;
  life: number;
  atkCd: number;
  glitchT: number;
  minion: Minion;
}

interface SeidrDagger {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  speed: number;
  t: number;
  life: number;
  dmg: number;
  hit: Set<Target>;
}

interface IllusionTrap {
  pos: THREE.Vector3;
  t: number;
  life: number;
  used: boolean;
  visual: ReturnType<NorseFX['makeRuneZoneMesh']>;
}

const MAX_CLONES = 4;

/**
 * Loki — Huyễn Thần · Chúa Tể Ảo Ảnh.
 *  • ILLUSION CRAFT (Huyễn Thuật 0..100): Built through deceptive movement, backstabs (+25% dmg from behind!),
 *    feint-cancels, and when foes hit or trigger Loki's illusions.
 *  • MULTI-BEHAVIOR CLONES (K / Giữ K): Up to 4 autonomous 3D Loki Clones with distinct combat AI:
 *      - 'stalker': Sprints in and slashes with twin daggers.
 *      - 'caster': Circles at mid-range and fires Emerald Seiðr Energy Daggers.
 *      - 'decoy': Taunts near the foe; if struck, shatters into an Emerald Mirror Snare that slows/disorients the attacker!
 *    Fairness tell: Clones exhibit a subtle emerald holographic scan-glitch every 0.45s and a faint hex-ring at their feet.
 *  • SPATIAL POSITION SWAP (←K): Instantly swaps world position & facing with an active Illusion Clone.
 *  • MID-COMBO VANISH, FEINT AMBUSH (Giữ J) & 3D SERPENT SHAPESHIFT (←J / Lướt+K).
 */
export class Loki extends Player {
  lkm: LokiModel;
  nfx: NorseFX;
  serpent: SerpentModel;
  serpentActive = false;
  clones: LokiClone[] = [];
  daggers: SeidrDagger[] = [];
  traps: IllusionTrap[] = [];
  /** Huyễn Thuật (Illusion Craft 0..100) */
  huyenThuat = 50;
  private nextCloneBehaviorIdx = 0;
  private ultHold = new CinematicHold();
  private ultCtr = new THREE.Vector3();
  private ultPass = -1;

  constructor(g: Game) {
    super(g);
    this.lkm = this.m as LokiModel;
    this.char = 'loki';
    this.maxHp = 250;
    this.hp = 250;
    this.walkSpeed = 7.9;
    this.runSpeed = 11.0;
    this.radius = 0.5;
    this.height = 1.95;
    this.auraCols = [COL_LOKI_MAIN, COL_LOKI_GOLD];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'lk_giachieu', skl: 'lk_mecung' };
    this.chargeTimes = { atk: 0.52, skl: 0.6 };
    this.hudSkills = LK_HUD_SKILLS;
    this.bladed = true;
    this.ultIntroT = 1.35;
    this.introQuote = 'Ngươi thực sự tin rằng kẻ đang đứng trước mặt ngươi lúc này là ta sao?';
    this.winQuotes = [
      'Đừng buồn, ngay cả các vị thần Asgard cũng từng sập bẫy của ta.',
      'Thật hay giả không quan trọng — quan trọng là lưỡi dao sau lưng ngươi hoàn toàn thật.',
      'Một màn kịch tuyệt vời! Cảm ơn vì đã đóng vai kẻ thua cuộc.',
    ];
    this.nfx = g.fx.norseClassic;

    // Build 3D Horned Emerald Serpent for Shapeshift
    this.serpent = buildLokiSerpent();
    this.serpent.group.visible = false;
    g.scene.add(this.serpent.group);

    // Pre-allocate 4 autonomous 3D Loki Clones
    const behaviors: CloneBehavior[] = ['stalker', 'caster', 'decoy', 'stalker'];
    for (let i = 0; i < MAX_CLONES; i++) {
      const cm = buildLoki(true);
      cm.rig.root.visible = false;
      cm.rig.root.userData.noGhost = true;
      g.scene.add(cm.rig.root);
      const clone: LokiClone = {
        model: cm,
        active: false,
        behavior: behaviors[i],
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        yaw: 0,
        phase: i * 1.5,
        t: 0,
        life: 7.5,
        atkCd: 0.4,
        glitchT: i * 0.12,
        minion: {
          pos: new THREE.Vector3(),
          radius: 0.52,
          alive: false,
          owner: this,
          hit: (by: Player, _dmg: number, dir: THREE.Vector3) => this.onCloneStruck(clone, by, dir),
        },
      };
      this.clones.push(clone);
    }
  }

  protected build(): HeroModel { return buildLoki(false); }
  protected trailColors(): number[] { return [COL_LOKI_MAIN, COL_LOKI_GOLD]; }
  override get theme(): FxTheme { return THEMES.loki ?? THEMES.quanvu; }
  stance(s: number): Pose { return LK_ST[s] ?? LK_ST[1]; }
  override applyStyle(s: number) { this.style = s; }
  override updateSpirit() { /* Twin daggers stay in both hands */ }
  protected locoPose(phase: number, speed01: number): Pose { return lokiLocomotion(phase, speed01); }
  protected chargePose(): Pose { return LK_CHARGE; }

  override setVisible(v: boolean) {
    this.root.visible = v && !this.serpentActive;
    this.m.spirit.visible = false;
    if (!v) this.clearAll();
  }

  get activeClonesCount(): number {
    let n = 0;
    for (const c of this.clones) if (c.active) n++;
    return n;
  }

  override get resource(): Resource {
    const n = this.activeClonesCount;
    return {
      v: this.huyenThuat,
      max: 100,
      label: n > 0 ? `ILLUSION CRAFT · ${n} PHÂN THÂN` : 'ILLUSION CRAFT · HUYỄN THUẬT',
      color: this.huyenThuat >= 70 ? '#ffd24a' : '#2ef296',
      hot: n >= 2,
    };
  }

  override get statusText(): string | null {
    const n = this.activeClonesCount;
    if (this.serpentActive) return 'Hình thái Huyễn Xà: lướt tốc độ cao và chuẩn bị tập kích bất ngờ';
    if (n > 0) return `${n} Phân Thân Ảo Ảnh đang hoạt động — nhấn ←K để Đánh Tráo Vị Trí tức thời!`;
    if (this.traps.length > 0) return 'Bẫy Gương Ảo Ảnh đang giăng trên sân — dụ đối thủ bước vào';
    return 'Đâm sau lưng đối thủ gây +25% sát thương và hồi mạnh Huyễn Thuật';
  }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.clearAll();
    this.huyenThuat = 50;
    this.nextCloneBehaviorIdx = 0;
  }

  private clearAll() {
    this.setSerpentMode(false);
    for (const c of this.clones) {
      c.active = false;
      c.minion.alive = false;
      c.model.rig.root.visible = false;
    }
    this.minions.length = 0;
    for (const d of this.daggers) d.mesh.removeFromParent();
    this.daggers.length = 0;
    for (const tr of this.traps) {
      this.g.scene.remove(tr.visual.grp);
      tr.visual.mat.dispose();
      tr.visual.rim.dispose();
    }
    this.traps.length = 0;
    this.ultHold.clear();
  }

  gainHuyenThuat(amount: number) {
    this.huyenThuat = Math.min(100, this.huyenThuat + amount);
  }

  private setSerpentMode(on: boolean) {
    if (this.serpentActive === on) return;
    this.serpentActive = on;
    this.serpent.group.visible = on;
    this.root.visible = !on;
    if (on) {
      this.nfx.mirrorShatter(this.pos, 10, 0.8);
      this.serpent.group.position.copy(this.pos);
      this.serpent.group.rotation.y = this.yaw;
    } else {
      this.nfx.mirrorShatter(this.pos, 10, 0.8);
    }
  }

  // ---------------------------------------------------------------- Emerald Seiðr Energy Daggers
  private fireDaggerFan(origin: THREE.Vector3, baseYaw: number, count: number, spread = 0.22, dmg = 6) {
    const g = this.g;
    for (let i = 0; i < count; i++) {
      const a = baseYaw + (count === 1 ? 0 : (i / (count - 1) - 0.5) * spread * (count - 1));
      const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const mesh = buildSeidrDaggerProj();
      const pos = origin.clone().addScaledVector(dir, 0.9);
      pos.y = origin.y + 1.18;
      mesh.position.copy(pos);
      mesh.rotation.y = a;
      g.scene.add(mesh);
      this.daggers.push({
        mesh,
        pos,
        dir,
        speed: 23,
        t: 0,
        life: 0.78,
        dmg,
        hit: new Set(),
      });
    }
    audio.swing(1.1);
  }

  private updateDaggers(dt: number) {
    const g = this.g;
    for (let i = this.daggers.length - 1; i >= 0; i--) {
      const d = this.daggers[i];
      d.t += dt;
      if (d.t >= d.life) {
        d.mesh.removeFromParent();
        this.daggers.splice(i, 1);
        continue;
      }
      d.pos.addScaledVector(d.dir, d.speed * dt);
      d.mesh.position.copy(d.pos);
      if (Math.random() < 0.7) {
        g.fx.glow.spawn(
          d.pos.x, d.pos.y, d.pos.z,
          -d.dir.x * 3, rnd(-0.5, 1), -d.dir.z * 3,
          0.18, 0.055, Math.random() < 0.6 ? COL_LOKI_MAIN : COL_LOKI_GOLD, 0, 2,
          { kind: P_STREAK, hdr: 2.4 },
        );
      }
      for (const e of this.foesNear(d.pos, 2.0)) {
        if (!e.alive || d.hit.has(e) || e.state === 'ult') continue;
        if (Math.hypot(e.pos.x - d.pos.x, e.pos.z - d.pos.z) > 0.95 + e.radius) continue;
        if (Math.abs(e.pos.y + e.height * 0.5 - d.pos.y) > 1.5) continue;
        if (e instanceof Player && e.state === 'dodge' && e.st < 0.24) continue;
        d.hit.add(e);
        this.strike(e, d.dmg, 2.2, 1.5, 'light', d.dir.clone(), 'light', 0.03, 0.15, true);
        g.fx.sparks(e.center(_c), 8, COL_LOKI_MAIN, 8);
        this.gainHuyenThuat(5);
        d.t = d.life;
        break;
      }
    }
  }

  // ---------------------------------------------------------------- Autonomous Multi-Behavior Illusion Clones
  spawnClone(at: THREE.Vector3, yaw: number, forcedBehavior?: CloneBehavior): LokiClone {
    const behaviors: CloneBehavior[] = ['stalker', 'caster', 'decoy'];
    const behavior = forcedBehavior ?? behaviors[this.nextCloneBehaviorIdx++ % behaviors.length];

    let slot = this.clones.find((c) => !c.active);
    if (!slot) {
      slot = this.clones.reduce((a, b) => (a.t > b.t ? a : b));
      this.dismissClone(slot, false);
    }

    slot.active = true;
    slot.behavior = behavior;
    slot.pos.copy(at);
    slot.pos.y = this.floorAt(at);
    slot.vel.set(0, 0, 0);
    slot.yaw = yaw;
    slot.t = 0;
    slot.life = 7.5;
    slot.atkCd = 0.25;
    slot.glitchT = 0;
    slot.minion.pos.copy(slot.pos);
    slot.minion.alive = true;
    if (!this.minions.includes(slot.minion)) this.minions.push(slot.minion);

    const root = slot.model.rig.root;
    root.visible = true;
    root.position.copy(slot.pos);
    root.rotation.y = slot.yaw;
    slot.model.rig.setTarget(behavior === 'decoy' ? LK_TAUNT_POSE : LK_ST[1]);
    slot.model.rig.snap();

    this.nfx.mirrorShatter(slot.pos, 10, 0.85);
    return slot;
  }

  private dismissClone(c: LokiClone, shatter = true) {
    if (!c.active) return;
    c.active = false;
    c.minion.alive = false;
    c.model.rig.root.visible = false;
    const idx = this.minions.indexOf(c.minion);
    if (idx >= 0) this.minions.splice(idx, 1);
    if (shatter) this.nfx.mirrorShatter(c.pos, 14, 0.95);
  }

  /** When an opponent attacks a Loki Clone, it shatters into an Emerald Mirror Trap! */
  private onCloneStruck(c: LokiClone, by: Player, _dir: THREE.Vector3) {
    if (!c.active) return;
    const g = this.g;
    const pos = c.pos.clone();
    const wasDecoy = c.behavior === 'decoy';
    this.dismissClone(c, true);
    this.gainHuyenThuat(wasDecoy ? 22 : 14);

    // If the clone was a Decoy (or near the attacker), detonate an Emerald Illusion Blast!
    if (by && by.alive && Math.hypot(by.pos.x - pos.x, by.pos.z - pos.z) < 4.5) {
      by.slowT = Math.max(by.slowT, 1.8);
      by.slowAmt = 0.65;
      by.noDodgeT = Math.max(by.noDodgeT, 1.2);
      this.strike(by, wasDecoy ? 9 : 5, 4.0, 3.5, 'heavy', this.dirTo(by).clone(), 'heavy', 0.05, 0.3, true);
      g.callout('SẬP BẪY ẢO ẢNH!', 'Đánh trúng phân thân Loki — nhận phản chấn ma thuật', 'skill', this === g.player ? 'p' : 'b');
    } else {
      g.damageNumber(pos.clone().setY(pos.y + 2.2), 0, 'info', 'ẢO ẢNH VỠ!');
    }
  }

  private updateClones(dt: number) {
    const g = this.g, o = this.hostile;
    for (const c of this.clones) {
      if (!c.active) continue;
      c.t += dt;
      c.atkCd -= dt;
      c.glitchT += dt;
      if (c.t >= c.life) {
        this.dismissClone(c, true);
        continue;
      }

      const target = o && o.alive ? o : null;
      let pose: Pose = LK_ST[1];

      if (target) {
        const dx = target.pos.x - c.pos.x, dz = target.pos.z - c.pos.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const dirX = dx / dist, dirZ = dz / dist;
        const wantYaw = Math.atan2(dirX, dirZ);
        c.yaw += angDiff(c.yaw, wantYaw) * Math.min(1, dt * 10);

        if (c.behavior === 'stalker') {
          // Stalker clone rushes in and performs twin-dagger slashes
          if (dist > 2.2) {
            const sp = 8.4;
            c.pos.x += dirX * sp * dt;
            c.pos.z += dirZ * sp * dt;
            c.phase += dt * 12;
            pose = lokiLocomotion(c.phase, 0.85);
          } else {
            pose = merge(torso(Math.sin(c.t * 10) * 0.6, 0.35), L_LUNGE, LK_ST[3]);
            if (c.atkCd <= 0) {
              c.atkCd = 1.05;
              g.fx.slash(c.pos, c.yaw, { roll: 0.3, a0: -110, a1: 80, r: 2.0, col: COL_LOKI_MAIN }, 1.2, 1, { power: 0.5, theme: this.theme });
              if (target.state !== 'ult' && !(target instanceof Player && target.state === 'dodge' && target.st < 0.24)) {
                this.strike(target, 5, 2.0, 1.5, 'light', new THREE.Vector3(dirX, 0, dirZ), 'light', 0.03, 0.15, true);
              }
            }
          }
        } else if (c.behavior === 'caster') {
          // Caster clone strafes at mid-range and throws Emerald Energy Daggers
          const ideal = 5.8;
          const rad = THREE.MathUtils.clamp((dist - ideal) * 0.6, -1, 1);
          const strafeX = dirZ * 0.7 + dirX * rad;
          const strafeZ = -dirX * 0.7 + dirZ * rad;
          c.pos.x += strafeX * 5.2 * dt;
          c.pos.z += strafeZ * 5.2 * dt;
          c.phase += dt * 9;
          pose = lokiLocomotion(c.phase, 0.55);
          if (c.atkCd <= 0) {
            c.atkCd = 1.45;
            this.fireDaggerFan(c.pos, c.yaw, 1, 0, 5);
          }
        } else {
          // Decoy clone struts toward the opponent and holds a mocking taunt pose to bait attacks!
          if (dist > 3.2) {
            c.pos.x += dirX * 4.5 * dt;
            c.pos.z += dirZ * 4.5 * dt;
            c.phase += dt * 8;
            pose = lokiLocomotion(c.phase, 0.45);
          } else {
            pose = LK_TAUNT_POSE;
          }
        }
      }

      c.pos.x = THREE.MathUtils.clamp(c.pos.x, -g.world.limit + 1.5, g.world.limit - 1.5);
      c.pos.z = THREE.MathUtils.clamp(c.pos.z, -g.world.limit + 1.5, g.world.limit - 1.5);
      c.pos.y = this.floorAt(c.pos);
      c.minion.pos.copy(c.pos);

      // Subtle holographic tell every ~0.45s so observant players can distinguish Clone from Real Loki
      const isGlitching = (c.glitchT % 0.48) > 0.41;
      const jitterX = isGlitching ? (Math.random() - 0.5) * 0.11 : 0;
      const jitterZ = isGlitching ? (Math.random() - 0.5) * 0.11 : 0;

      const root = c.model.rig.root;
      root.position.set(c.pos.x + jitterX, c.pos.y, c.pos.z + jitterZ);
      root.rotation.y = c.yaw;
      c.model.rig.setTarget(pose);
      c.model.rig.update(dt, 18);
      if (c.model.cloneTellRing) {
        c.model.cloneTellRing.rotation.z += dt * 2.5;
        (c.model.cloneTellRing.material as THREE.MeshBasicMaterial).opacity = isGlitching ? 0.55 : 0.22;
      }
      for (const m of c.model.glowMats) {
        m.emissiveIntensity = isGlitching ? 3.5 : 1.5;
      }
    }
  }

  // ---------------------------------------------------------------- Spatial Position Swap (Đánh Tráo Không Gian)
  private performSpatialSwap() {
    const g = this.g, o = this.hostile;
    const active = this.clones.filter((c) => c.active);
    if (active.length === 0) {
      // No clone active yet: leave a Decoy Clone at current spot and blink backward!
      const oldPos = this.pos.clone();
      this.spawnClone(oldPos, this.yaw, 'decoy');
      const back = this.facing(_v).negate();
      this.pos.addScaledVector(back, 4.2);
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -g.world.limit + 2, g.world.limit - 2);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z, -g.world.limit + 2, g.world.limit - 2);
      this.pos.y = this.floorAt(this.pos);
      this.nfx.spatialSwapFx(oldPos, this.pos);
      return;
    }

    // Pick the most tactical clone (closest to the opponent, or behind the opponent)
    let best = active[0];
    if (o && o.alive) {
      best = active.reduce((a, b) => (a.pos.distanceToSquared(o.pos) < b.pos.distanceToSquared(o.pos) ? a : b));
    }

    const myOldPos = this.pos.clone();
    const myOldYaw = this.yaw;
    const clonePos = best.pos.clone();

    this.pos.copy(clonePos);
    best.pos.copy(myOldPos);
    best.minion.pos.copy(best.pos);
    best.yaw = myOldYaw;

    if (o && o.alive) {
      this.yaw = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z);
    }

    this.nfx.spatialSwapFx(myOldPos, clonePos);
    this.fireDaggerFan(myOldPos, best.yaw, 2, 0.25, 5);
    audio.dash();
    g.callout('ĐÁNH TRÁO KHÔNG GIAN!', 'Loki hoán đổi vị trí với Phân Thân Ảo Ảnh', 'skill', this === g.player ? 'p' : 'b');
    this.gainHuyenThuat(14);
  }

  // ---------------------------------------------------------------- Illusion Traps (Bẫy Ảo Giác)
  private placeIllusionTrap(at: THREE.Vector3) {
    const g = this.g;
    if (this.traps.length >= 2) {
      const old = this.traps.shift()!;
      g.scene.remove(old.visual.grp);
      old.visual.mat.dispose();
      old.visual.rim.dispose();
    }
    const gp = this.groundPoint(at.clone());
    const vis = this.nfx.makeRuneZoneMesh(2.2);
    (vis.mat.uniforms.uCol.value as THREE.Color).setHex(COL_LOKI_MAIN).multiplyScalar(1.3);
    (vis.mat.uniforms.uGold.value as THREE.Color).setHex(COL_LOKI_GOLD).multiplyScalar(1.4);
    vis.rim.color.setHex(COL_LOKI_MAIN).multiplyScalar(2.0);
    vis.grp.position.set(gp.x, gp.y + 0.04, gp.z);
    g.scene.add(vis.grp);
    this.traps.push({ pos: gp, t: 0, life: 9.0, used: false, visual: vis });
  }

  private updateTraps(dt: number) {
    const g = this.g;
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      tr.t += dt;
      if (tr.used || tr.t >= tr.life) {
        g.scene.remove(tr.visual.grp);
        tr.visual.mat.dispose();
        tr.visual.rim.dispose();
        this.traps.splice(i, 1);
        continue;
      }
      tr.visual.grp.rotation.y -= dt * 1.4;
      for (const e of this.foesNear(tr.pos, 2.4)) {
        if (!e.alive || e.state === 'ult') continue;
        if (Math.hypot(e.pos.x - tr.pos.x, e.pos.z - tr.pos.z) <= 2.1 + e.radius * 0.5) {
          tr.used = true;
          this.nfx.mirrorShatter(tr.pos, 16, 1.1);
          audio.boom();
          if (e instanceof Player) {
            e.rootT = Math.max(e.rootT, 1.0);
            e.slowT = Math.max(e.slowT, 2.4);
            e.slowAmt = 0.6;
          }
          this.strike(e, 10, 2.0, 5.5, 'launch', this.dirTo(e).clone(), 'heavy', 0.07, 0.35, true);
          this.spawnClone(tr.pos, Math.atan2(e.pos.x - tr.pos.x, e.pos.z - tr.pos.z), 'stalker');
          this.gainHuyenThuat(16);
          g.callout('BẪY GƯƠNG PHÁT NỔ!', 'Đối thủ bị giam trong ảo giác', 'skill', this === g.player ? 'p' : 'b');
          break;
        }
      }
    }
  }

  // ---------------------------------------------------------------- Trickster Defense (Thế Thân Xà Ảnh)
  get inTrickWindow(): boolean {
    return this.state === 'attack' && this.move?.id === 'lk_thethan' && this.mt <= 0.42;
  }

  protected override tryCustomDefense(_dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, _fromProj = false, attacker?: Target): boolean {
    if (!this.inTrickWindow) return false;
    this.triggerSerpentCounter(dir, attacker);
    return true;
  }

  protected override onIncomingHit(_dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, attacker?: Target): IncomingVerdict {
    if (!this.inTrickWindow) return 'none';
    this.triggerSerpentCounter(dir, attacker);
    return 'parry';
  }

  private triggerSerpentCounter(_dir: THREE.Vector3, attacker?: Target) {
    const g = this.g;
    const foe = attacker ?? this.hostile;
    const oldPos = this.pos.clone();
    this.nfx.mirrorShatter(oldPos, 18, 1.15);
    this.spawnClone(oldPos, this.yaw, 'decoy');

    if (foe && foe.alive) {
      const foeFw = foe instanceof Player ? foe.facing(_v) : this.dirTo(foe);
      const behind = foe.pos.clone().addScaledVector(foeFw, -2.3);
      behind.x = THREE.MathUtils.clamp(behind.x, -g.world.limit + 2, g.world.limit - 2);
      behind.z = THREE.MathUtils.clamp(behind.z, -g.world.limit + 2, g.world.limit - 2);
      behind.y = this.floorAt(behind);
      this.nfx.spatialSwapFx(oldPos, behind);
      this.pos.copy(behind);
      this.yaw = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z);
    }

    this.gainHuyenThuat(24);
    this.invulnT = 0.5;
    g.hitstop(0.11);
    g.slowmo(0.28, 0.42);
    g.callout('THẾ THÂN XÀ ẢNH!', 'Người ngươi vừa chém chỉ là ảo ảnh!', 'perfect', this === g.player ? 'p' : 'b');
    super.startMove('lk_ambush');
  }

  // ---------------------------------------------------------------- Action Selection & Move Hooks
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) {
      this.airStep++;
      return 'lk_air1';
    }
    const rel = this.intent();
    if (rel === 'back' && (this.cds.lk_thethan || 0) <= 0) return 'lk_thethan';
    if (g.time - this.lastDodge < 0.4 || this.sprinting) return 'lk_r1';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.56;
    if (!inChain) this.chainStep = 0;
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = LK_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }

  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'lk_air2';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'lk_manxa';
    else {
      const r = this.intent();
      id = r === 'fwd' ? 'lk_bay' : r === 'back' ? 'lk_hoanvi' : 'lk_phanthans';
    }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['lk_phanthans', 'lk_hoanvi', 'lk_bay', 'lk_manxa'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }

  protected override moveStarted(mv: MoveDef) {
    const g = this.g, o = this.hostile;
    if (mv.special === 'midComboVanish') {
      // Leave a vivid emerald hologram finishing the forward slash while blinking to an unexpected angle!
      g.fx.ghost(this.root, COL_LOKI_MAIN, 0.42, 0.7);
      this.nfx.mirrorShatter(this.pos, 10, 0.8);
      if (o && o.alive && this.distTo(o) < 7.0) {
        const toFoe = this.dirTo(o);
        const side = new THREE.Vector3(toFoe.z, 0, -toFoe.x).multiplyScalar(this.g.combatRandom() < 0.5 ? 1 : -1);
        const dst = o.pos.clone().addScaledVector(toFoe, 1.4).addScaledVector(side, 1.3);
        dst.x = THREE.MathUtils.clamp(dst.x, -g.world.limit + 2, g.world.limit - 2);
        dst.z = THREE.MathUtils.clamp(dst.z, -g.world.limit + 2, g.world.limit - 2);
        dst.y = this.floorAt(dst);
        this.pos.copy(dst);
        this.yaw = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z);
      }
    }
    if (mv.special === 'feintAmbush') {
      // Giữ J: Spawn an attacking Stalker Clone in front to bait the opponent, while Loki blinks behind them!
      const decoySpot = this.pos.clone();
      this.spawnClone(decoySpot, this.yaw, 'stalker');
      if (o && o.alive) {
        const foeFw = o instanceof Player ? o.facing(_v) : this.dirTo(o).negate();
        const behind = o.pos.clone().addScaledVector(foeFw, -2.1);
        behind.x = THREE.MathUtils.clamp(behind.x, -g.world.limit + 2, g.world.limit - 2);
        behind.z = THREE.MathUtils.clamp(behind.z, -g.world.limit + 2, g.world.limit - 2);
        behind.y = this.floorAt(behind);
        this.pos.copy(behind);
        this.yaw = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z);
      }
      g.callout('HƯ CHIÊU BIẾN ẢNH!', 'Phân thân nhử đòn phía trước — bản thể tập kích sau lưng!', 'skill', this === g.player ? 'p' : 'b');
    }
    if (mv.special === 'placeTrapBlink') {
      this.placeIllusionTrap(this.pos);
      if (o && o.alive) {
        const toFoe = this.dirTo(o);
        const side = new THREE.Vector3(toFoe.z, 0, -toFoe.x).multiplyScalar(this.sideSign || 1);
        const dst = this.pos.clone().addScaledVector(toFoe, 2.2).addScaledVector(side, 2.8);
        dst.x = THREE.MathUtils.clamp(dst.x, -g.world.limit + 2, g.world.limit - 2);
        dst.z = THREE.MathUtils.clamp(dst.z, -g.world.limit + 2, g.world.limit - 2);
        dst.y = this.floorAt(dst);
        this.nfx.spatialSwapFx(this.pos, dst);
        this.pos.copy(dst);
        this.yaw = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z);
      }
    }
    if (mv.special === 'swapClone') {
      this.performSpatialSwap();
    }
    if (mv.special === 'serpentMorph') {
      this.setSerpentMode(true);
      audio.dash();
    }
  }

  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, o = this.hostile, fw = this.facing(new THREE.Vector3());

    if (mv.special === 'throwFan1' && t >= 0.14 && prevT < 0.14) {
      this.fireDaggerFan(this.pos, this.yaw, 1, 0, 6);
    }
    if (mv.special === 'throwFan2' && t >= 0.16 && prevT < 0.16) {
      this.fireDaggerFan(this.pos, this.yaw, 2, 0.22, 6);
    }
    if (mv.special === 'summonCloneFan' && t >= 0.18 && prevT < 0.18) {
      const side = new THREE.Vector3(fw.z, 0, -fw.x).multiplyScalar(this.g.combatRandom() < 0.5 ? 1.4 : -1.4);
      this.spawnClone(this.pos.clone().add(side), this.yaw);
      this.fireDaggerFan(this.pos, this.yaw, 3, 0.24, 6);
      this.gainHuyenThuat(10);
    }
    if (mv.special === 'airDaggerRain' && t >= 0.18 && prevT < 0.18) {
      this.fireDaggerFan(this.pos, this.yaw, 5, 0.2, 5);
      this.spawnClone(this.groundPoint(this.pos.clone()), this.yaw, 'decoy');
    }

    // 3D Horned Serpent Shapeshift slither & ambush
    if (mv.special === 'serpentMorph') {
      if (t < 0.44) {
        if (!this.serpentActive) this.setSerpentMode(true);
        if (o && o.alive) {
          const want = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z) + Math.sin(t * 22) * 0.45;
          this.yaw += angDiff(this.yaw, want) * Math.min(1, dt * 10);
        }
        this.serpent.group.position.copy(this.pos);
        this.serpent.group.rotation.y = this.yaw;
        for (let i = 0; i < this.serpent.segments.length; i++) {
          this.serpent.segments[i].position.x = Math.sin(t * 26 - i * 0.9) * 0.18;
        }
      } else if (this.serpentActive) {
        this.setSerpentMode(false);
        g.callout('XÀ ẢNH BÙNG NỔ!', 'Loki hiện nguyên hình chém xoáy song dao', 'skill', this === g.player ? 'p' : 'b');
      }
    }

    // Vòng Vây Bản Thể (Giữ K: Clone Convergence)
    if (mv.special === 'cloneConvergence') {
      const center = o && o.alive ? o.pos.clone() : this.pos.clone().addScaledVector(fw, 4.5);
      if (t >= 0.16 && prevT < 0.16) {
        for (let i = 0; i < 2; i++) {
          const a = this.yaw + (i === 0 ? 2.1 : -2.1);
          const spot = center.clone().add(new THREE.Vector3(Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6));
          this.spawnClone(spot, Math.atan2(center.x - spot.x, center.z - spot.z), 'stalker');
        }
      }
      if (t >= 0.36 && prevT < 0.36) {
        for (const c of this.clones) {
          if (c.active) {
            c.yaw = Math.atan2(center.x - c.pos.x, center.z - c.pos.z);
            this.fireDaggerFan(c.pos, c.yaw, 2, 0.2, 5);
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------- Hits & Backstab Bonus
  protected override onHitVfx(h: HitDef) {
    const g = this.g;
    if (h.vfx === 'backstabBurst' || h.vfx === 'backstabCut') {
      this.nfx.mirrorShatter(this.pos.clone().addScaledVector(this.facing(_v), 1.8), 10, 0.85);
    } else if (h.vfx === 'seidrCut') {
      g.fx.sparks(this.pos.clone().setY(this.pos.y + 1.2), 8, COL_LOKI_MAIN, 9);
    }
  }

  protected override onStrikeLanded(e: Target, d: number, _dir: THREE.Vector3, _h?: HitDef) {
    const g = this.g;
    this.gainHuyenThuat(Math.min(10, 3 + d * 0.35));

    // Check if Loki struck from behind the opponent's facing arc (Backstab!)
    if (e instanceof Player && e.alive) {
      const foeFw = e.facing(_v);
      const myToFoe = this.dirTo(e, _v2);
      if (foeFw.dot(myToFoe) > 0.35) {
        const bonus = Math.max(2, Math.round(d * 0.25));
        e.hp = Math.max(0, e.hp - bonus);
        this.gainHuyenThuat(12);
        g.damageNumber(e.pos.clone().setY(e.pos.y + 2.3), bonus, 'crit', `ĐÂM LÉN +${bonus}`);
        this.nfx.mirrorShatter(e.pos, 8, 0.75);
      }
    }
  }

  // ---------------------------------------------------------------- Per-Frame Update
  protected override postUpdate(dt: number) {
    const g = this.g;
    if (!this.alive) {
      this.clearAll();
      return;
    }

    if (this.serpentActive && (this.state !== 'attack' || this.move?.special !== 'serpentMorph')) {
      this.setSerpentMode(false);
    }

    this.updateDaggers(dt);
    this.updateClones(dt);
    this.updateTraps(dt);

    // Passive Illusion Craft regeneration
    this.huyenThuat = Math.min(100, this.huyenThuat + dt * 2.4);

    // Animate Loki's split coattails & emerald glow
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.lkm.coat.rotation.x = 0.08 + Math.min(0.9, sp * 0.07) + Math.sin(g.time * 2.8) * 0.04;
    const glow = 1.2 + (this.huyenThuat / 100) * 1.4 + Math.sin(g.time * 6) * 0.2;
    for (const m of this.lkm.glowMats) m.emissiveIntensity = glow;
    this.lkm.eyeMat.emissiveIntensity = 1.8 + (this.huyenThuat / 100) * 1.8;

    this.moodDim = this.state === 'ult' ? 0.55 : 0;
    this.moodCol = COL_LOKI_MAIN;
    this.moodAmt = 0.55;
  }

  // ---------------------------------------------------------------- Ōgi: Mê Cung Ảo Ảnh · Vạn Hoa Quỷ Kế
  override startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    this.setSerpentMode(false);
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult';
    this.ultT = 0;
    this.ultIdx = 0;
    this.haki = 0;
    this.move = null;
    this.vel.set(0, 0, 0);
    this.fired.clear();
    if (!g.tower && !g.allyActing) g.enemyFreeze = true;

    this.ultTargets = this.foesNear(this.pos, 3.5)
      .filter((e) => holdable(e) && (g.duel || this.distTo(e) < 16))
      .sort((a, b) => this.distTo(a) - this.distTo(b))
      .slice(0, 5);
    for (const e of this.ultTargets) if (e.kind !== 'boss') this.ultHold.take(e);

    const main = this.ultTargets[0];
    if (main) {
      const d = this.dirTo(main);
      this.yaw = Math.atan2(d.x, d.z);
      this.ultCtr.copy(main.pos);
    } else {
      this.ultCtr.copy(this.pos).addScaledVector(this.facing(_v), 6.0);
    }
    this.ultPass = -1;

    // Summon all 4 Illusion Clones around the Mirror Labyrinth perimeter
    for (let i = 0; i < MAX_CLONES; i++) {
      const a = (i / MAX_CLONES) * Math.PI * 2 + 0.4;
      const spot = this.ultCtr.clone().add(new THREE.Vector3(Math.cos(a) * 6.2, 0, Math.sin(a) * 6.2));
      this.spawnClone(spot, Math.atan2(this.ultCtr.x - spot.x, this.ultCtr.z - spot.z), 'stalker');
    }

    g.callout(...ULTIMATES.loki, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Mê Cung Ảo Ảnh. Vạn Hoa Quỷ Kế');
    g.cineShot('lk_ult', this);
    g.say2(this, 'Chào mừng tới Mê Cung Ảo Ảnh — đoán xem bản thể nào sẽ kết liễu ngươi?');
    audio.gong();
    audio.boom();
    g.flash(0.45);
    this.nfx.spawnMirrorLabyrinth(this.ultCtr, 7.6, 4.1);
  }

  override updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT;
    const T1 = 1.15, T2 = 2.95, T3 = 3.8, T4 = 4.75, PN = 5, PL = (T2 - T1) / PN;
    const tg = this.ultTargets.filter((e) => e.alive);
    const ctr = this.ultCtr;
    let pose: Pose = merge(LK_TAUNT_POSE);

    const holdTargets = (lift: number) => {
      for (const e of tg) {
        const y = this.ultHold.height(e);
        if (y == null) continue;
        e.pos.y += (y + lift - e.pos.y) * Math.min(1, 6 * dt);
        e.grounded = false;
      }
    };

    if (t < T1) {
      // Phase I: The Emerald Mirror Labyrinth rises; Loki & 4 clones bow mockingly around the trapped foe
      pose = merge(LK_TAUNT_POSE);
      if (!this.fired.has('u0') && t > 0.25) {
        this.fired.add('u0');
        g.slowmo(0.32, 0.55);
        g.post.impactFrame(0.06, COL_LOKI_MAIN);
      }
      g.fx.chargeIn(ctr, COL_LOKI_MAIN, 3, 5.5);
      holdTargets(0.7);
    } else if (t < T2) {
      // Phase II: 5 rapid-fire phantom ambush passes crisscrossing the Mirror Labyrinth from different angles!
      const k = Math.min(PN - 1, Math.floor((t - T1) / PL));
      const u = ((t - T1) - k * PL) / PL;
      if (this.ultPass !== k) {
        this.ultPass = k;
        const a = k * 1.9 + 0.3;
        const from = ctr.clone().add(new THREE.Vector3(Math.cos(a) * 6.5, 0, Math.sin(a) * 6.5));
        const to = ctr.clone().add(new THREE.Vector3(-Math.cos(a) * 6.5, 0, -Math.sin(a) * 6.5));
        this.pos.lerpVectors(from, to, easeIO(u));
        this.yaw = Math.atan2(to.x - from.x, to.z - from.z);
        this.nfx.mirrorShatter(from, 10, 0.85);
        audio.dash();
      } else {
        const a = k * 1.9 + 0.3;
        const from = ctr.clone().add(new THREE.Vector3(Math.cos(a) * 6.5, 0, Math.sin(a) * 6.5));
        const to = ctr.clone().add(new THREE.Vector3(-Math.cos(a) * 6.5, 0, -Math.sin(a) * 6.5));
        this.pos.lerpVectors(from, to, easeIO(u));
        this.pos.y = this.ultBaseY;
      }
      pose = merge(LK_ST[3], L_LUNGE);

      // Position the 4 clones on intersecting chords across the labyrinth
      for (let i = 0; i < this.clones.length; i++) {
        const c = this.clones[i];
        if (!c.active) continue;
        const ca = (i / 4) * Math.PI * 2 + t * 3.2;
        c.pos.set(ctr.x + Math.cos(ca) * 4.2, this.ultBaseY, ctr.z + Math.sin(ca) * 4.2);
        c.yaw = Math.atan2(ctr.x - c.pos.x, ctr.z - c.pos.z);
        c.model.rig.root.position.copy(c.pos);
        c.model.rig.root.rotation.y = c.yaw;
      }

      if (!this.fired.has('p' + k) && u >= 0.48) {
        this.fired.add('p' + k);
        for (const e of tg) {
          this.strike(e, g.duel ? 7 : e.kind === 'boss' ? 34 : 24, 0.5, 0, 'light', this.dirTo(e).clone(), 'heavy', 0.02, 0.35, true);
          g.fx.slash(e.pos, Math.random() * 6.28, { roll: rnd(-1.2, 1.2), a0: -135, a1: 135, r: 2.4, w: 1.5, col: k % 2 ? COL_LOKI_GOLD : COL_LOKI_MAIN }, 1.2, 1, { power: 0.85, theme: this.theme });
        }
        this.nfx.mirrorShatter(ctr, 12, 1.0);
        audio.hit('heavy');
        g.shake(0.45);
      }
      holdTargets(1.4);
    } else if (t < T3) {
      // Phase III: All clones tighten around the target while the true Loki steps out of a spatial prism behind their back
      if (!this.fired.has('u2')) {
        this.fired.add('u2');
        g.cineShot('lk_ultEnd', this);
        audio.charge();
        g.slowmo(0.28, 0.7);
        g.callout('CHÂN THỂ HIỆN HÌNH', 'Mọi ảo ảnh tan vỡ — nhát đâm thật sự ở ngay sau lưng!', 'ult', this === g.player ? 'p' : 'b');
        this.pos.copy(ctr).add(new THREE.Vector3(0, 0, -2.0));
        this.pos.y = this.ultBaseY;
        this.yaw = Math.atan2(ctr.x - this.pos.x, ctr.z - this.pos.z);
      }
      pose = merge(LK_CHARGE);
      for (let i = 0; i < this.clones.length; i++) {
        const c = this.clones[i];
        if (!c.active) continue;
        const ca = (i / 4) * Math.PI * 2 + t * 5;
        c.pos.set(ctr.x + Math.cos(ca) * 2.2, this.ultBaseY, ctr.z + Math.sin(ca) * 2.2);
        c.yaw = Math.atan2(ctr.x - c.pos.x, ctr.z - c.pos.z);
        c.model.rig.root.position.copy(c.pos);
        c.model.rig.root.rotation.y = c.yaw;
      }
      holdTargets(1.5);
    } else if (t < T4) {
      // Phase IV: All illusions shatter into a hurricane of emerald glass as the true Loki executes the victim
      if (!this.fired.has('u3')) {
        this.fired.add('u3');
        if (!g.allyActing) g.enemyFreeze = false;
        this.ultHold.clear();
        const at = this.groundPoint(ctr.clone());

        audio.boom();
        audio.gong();
        g.flash(0.95);
        g.shake(1.55);
        g.slowmo(0.16, 1.05);
        g.post.impactFrame(0.12, COL_LOKI_MAIN);
        g.post.punch(1.3, 1.1, at.clone().setY(at.y + 1), g.camera);

        this.nfx.mirrorShatter(at, 32, 1.65);
        this.nfx.asgardRuneCircle(at, 7.5, 1.5, COL_LOKI_MAIN, COL_LOKI_GOLD);
        g.fx.pillar(at.clone(), COL_LOKI_MAIN, 1.1, 2.4, 22);
        g.fx.pillar(at.clone(), COL_LOKI_GOLD, 0.9, 1.1, 20);
        for (const R of [11, 7.5, 4]) {
          g.fx.ring(at, R, R > 7.5 ? COL_LOKI_MAIN : COL_LOKI_GOLD, 0.7, 0.1);
        }

        for (const e of tg) {
          g.fx.impact(e.center(_c), this.dirTo(e), 1.35, this.theme);
          for (let k = 0; k < 2; k++) {
            g.fx.slash(e.pos, this.yaw, { roll: k ? 0.75 : -0.75, a0: 135, a1: -65, r: 2.8, w: 1.8, col: k ? COL_LOKI_GOLD : COL_LOKI_MAIN }, 1.2, 1, { power: 1.0, theme: this.theme });
          }
          this.strike(
            e,
            g.duel ? 43 : e.kind === 'boss' ? 230 : 105,
            8.5,
            11,
            'launch',
            this.dirTo(e).clone(),
            'huge',
            0.02,
            0.35,
            true,
          );
        }
        this.huyenThuat = 100;
      }
      pose = merge(LK_ST[3], L_WIDE);
    } else {
      this.state = 'move';
      this.invulnT = 0.5;
      this.fired.clear();
      this.ultHold.clear();
      this.ultTargets = [];
      this.moodDim = 0;
    }

    void samplePose;
    return pose;
  }
}
