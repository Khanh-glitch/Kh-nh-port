import * as THREE from 'three';
import { ULTIMATES } from './ultimateNames';
import { Player, angDiff, type Target, type Resource, type IncomingVerdict } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import type { HitDef, MoveDef } from './moves';
import { buildOdin, buildRaven, buildThrownGungnir, type OdinModel, type RavenModel } from './odinModel';
import { OD_ST, OD_CHAINS, OD_HUD_SKILLS, OD_CHARGE, OD_PROPHECY_STANCE, odinLocomotion } from './odinMoves';
import { merge, torso, L_AIR } from './poses';
import type { Pose } from './rig';
import { THEMES, P_EMBER, P_STREAK, rnd, type FxTheme } from './fx';
import { NorseFX, COL_ODIN_MAIN, COL_ODIN_GOLD } from './vfx/norseClassicFx';
import { CinematicHold, holdable } from './fighterUtil';
import { characterAudio } from './audio';
const audio = characterAudio('odin');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Vector3();
const easeIO = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

interface RuneZone {
  pos: THREE.Vector3;
  radius: number;
  t: number;
  life: number;
  pulseT: number;
  detonated: boolean;
  visual: ReturnType<NorseFX['makeRuneZoneMesh']>;
}

interface ThrownGungnir {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  dir: THREE.Vector3;
  t: number;
  returning: boolean;
  outHit: Set<Target>;
  retHit: Set<Target>;
  active: boolean;
}

interface RavenEntity {
  name: 'Huginn' | 'Muninn';
  isMuninn: boolean;
  m: RavenModel;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  pitch: number;
  bank: number;
  flapPhase: number;
  mode: 'orbit' | 'scout' | 'dive' | 'return';
  modeT: number;
  startPos: THREE.Vector3;
  diveTargetPos: THREE.Vector3;
  diveTarget: Target | null;
  struck: boolean;
}

/**
 * Odin — Allfather · Thần Vương Tiên Tri.
 *  • TIÊN TRI (0..100): Built by reading enemy movements, landing Gungnir strikes, and Raven scouting.
 *    At 100, enters NHÃN QUAN ALLFATHER (11s): Runic Halo blazes, heavy strikes project astral Gungnir lances,
 *    and Huginn & Muninn automatically dive-assist on combo finishers.
 *  • CON MẮT TIÊN TRI (←J): Bounded foresight stance (0.42s active read window, 3.5s cooldown) that projects
 *    the foe's predicted trajectory; if attacked during the window, Odin bends space and answers with Gungnir Phán Quyết.
 *  • GUNGNIR (→K): Thrown divine spear that pierces multiple targets, plants a Rune Zone at its apex, and boomerangs back.
 *  • CỔ NGỮ TRẬN (K) & HUGINN / MUNINN (←K): Spatial rune zones and two autonomous 3D ravens that mark and detonate zones.
 */
export class Odin extends Player {
  om: OdinModel;
  nfx: NorseFX;
  ravens: [RavenEntity, RavenEntity];
  runeZones: RuneZone[] = [];
  thrown: ThrownGungnir;
  /** Tiên Tri (Foresight 0..100) */
  tienTri = 25;
  allfather = { on: false, t: 0 };
  /** Target currently marked by Ấn Định Mệnh (Fate Mark) and remaining duration */
  markedTarget: Target | null = null;
  fateMarkT = 0;
  private markRing: THREE.Mesh;
  private markMat: THREE.MeshBasicMaterial;
  private prophecyCounterReady = false;
  private baseWalk = 6.9;
  private baseRun = 9.6;
  private ultHold = new CinematicHold();
  private ultCtr = new THREE.Vector3();
  private ultSpears: { mesh: THREE.Group; from: THREE.Vector3; to: THREE.Vector3; fired: boolean }[] = [];
  get ultimateLance() { return this.bigGungnir; }
  private bigGungnir: THREE.Group | null = null;

  constructor(g: Game) {
    super(g);
    this.om = this.m as OdinModel;
    this.char = 'odin';
    this.maxHp = 275;
    this.hp = 275;
    this.walkSpeed = this.baseWalk;
    this.runSpeed = this.baseRun;
    this.radius = 0.56;
    this.height = 2.15;
    this.auraCols = [COL_ODIN_MAIN, COL_ODIN_GOLD];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'od_trungphat', skl: 'od_phandinh' };
    this.chargeTimes = { atk: 0.55, skl: 0.62 };
    this.hudSkills = OD_HUD_SKILLS;
    this.bladed = true;
    this.ultIntroT = 1.4;
    this.introQuote = 'Ta đã nhìn thấy kết cục của trận chiến này từ trước khi ngươi bước vào đấu trường.';
    this.winQuotes = [
      'Định mệnh không thể bị bẻ gãy bởi những kẻ mù quáng.',
      'Huginn và Muninn đã báo trước từng bước chân của ngươi.',
      'Gungnir một khi đã rời tay thì không bao giờ chệch hướng.',
    ];
    this.nfx = g.fx.norseClassic;

    // Pre-build thrown Gungnir mesh
    const tMesh = buildThrownGungnir(false);
    tMesh.visible = false;
    g.scene.add(tMesh);
    this.thrown = {
      mesh: tMesh,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      dir: new THREE.Vector3(0, 0, 1),
      t: 0,
      returning: false,
      outHit: new Set(),
      retHit: new Set(),
      active: false,
    };

    // Pre-build Fate Mark ring for marked enemy
    this.markMat = new THREE.MeshBasicMaterial({
      map: this.nfx.runeTex,
      color: new THREE.Color(COL_ODIN_GOLD).multiplyScalar(2.4),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.markRing = new THREE.Mesh(g.fx.planeGeo, this.markMat);
    this.markRing.rotation.x = -Math.PI / 2;
    this.markRing.scale.setScalar(2.2);
    this.markRing.visible = false;
    this.markRing.renderOrder = 4;
    this.markRing.userData.noGhost = true;
    g.scene.add(this.markRing);

    // Pre-build two independent 3D Ravens: Huginn (Cyan) & Muninn (Gold)
    const mkRaven = (isMuninn: boolean): RavenEntity => {
      const m = buildRaven(isMuninn);
      g.scene.add(m.group);
      return {
        name: isMuninn ? 'Muninn' : 'Huginn',
        isMuninn,
        m,
        pos: new THREE.Vector3(isMuninn ? -1.4 : 1.4, 2.8, 0),
        vel: new THREE.Vector3(),
        yaw: 0,
        pitch: 0,
        bank: 0,
        flapPhase: isMuninn ? Math.PI : 0,
        mode: 'orbit',
        modeT: 0,
        startPos: new THREE.Vector3(),
        diveTargetPos: new THREE.Vector3(),
        diveTarget: null,
        struck: false,
      };
    };
    this.ravens = [mkRaven(false), mkRaven(true)];
  }

  protected build(): HeroModel { return buildOdin(); }
  protected trailColors(): number[] { return [COL_ODIN_MAIN]; }
  override get theme(): FxTheme { return THEMES.odin ?? THEMES.vocuc; }
  stance(s: number): Pose { return OD_ST[s] ?? OD_ST[1]; }
  override applyStyle(s: number) { this.style = s; }
  override updateSpirit() { /* Gungnir stays in hand except while thrown */ }
  protected locoPose(phase: number, speed01: number): Pose { return odinLocomotion(phase, speed01); }
  protected chargePose(): Pose { return OD_CHARGE; }

  override setVisible(v: boolean) {
    this.root.visible = v;
    this.m.spirit.visible = false;
    for (const r of this.ravens) r.m.group.visible = v;
    if (!v) this.clearAll();
  }

  override get resource(): Resource {
    return {
      v: this.tienTri,
      max: 100,
      label: this.allfather.on
        ? 'NHÃN QUAN ALLFATHER'
        : this.fateMarkT > 0
          ? 'TIÊN TRI · ĐÃ KHẮC ẤN'
          : 'TIÊN TRI · CỔ NGỮ',
      color: this.allfather.on || this.fateMarkT > 0 ? '#ffd86b' : '#5fd4ff',
      hot: this.allfather.on,
    };
  }

  override get statusText(): string | null {
    if (this.allfather.on) return `Nhãn Quan Allfather ${Math.ceil(this.tienTri / 9)}s · Thương khí Gungnir & Đôi Quạ hiệp kích tự động`;
    if (this.thrown.active) return 'Gungnir đang bay xuyên trận — tự động quay về tay Odin';
    if (this.fateMarkT > 0 && this.markedTarget?.alive) return `Ấn Định Mệnh (${this.fateMarkT.toFixed(1)}s): mục tiêu nhận +18% sát thương — Giữ J để kích nổ`;
    if (this.runeZones.length > 0) return `Cổ Ngữ Trận đang mở (${this.runeZones.length}/2) · Phóng Gungnir hoặc gọi Quạ qua trận để kích nổ`;
    return null;
  }

  protected override moveSpeedMult(): number {
    return this.allfather.on ? 1.16 : 1;
  }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.clearAll();
    this.tienTri = 25;
    this.allfather.on = false;
    this.allfather.t = 0;
    this.prophecyCounterReady = false;
    for (let i = 0; i < 2; i++) {
      const r = this.ravens[i];
      r.mode = 'orbit';
      r.modeT = 0;
      r.pos.set(this.pos.x + (i ? -1.4 : 1.4), this.pos.y + 2.6, this.pos.z);
    }
  }

  private clearAll() {
    this.thrown.active = false;
    this.thrown.mesh.visible = false;
    this.om.spear.group.visible = true;
    this.markedTarget = null;
    this.fateMarkT = 0;
    this.markRing.visible = false;
    for (const z of this.runeZones) {
      this.g.scene.remove(z.visual.grp);
      z.visual.mat.dispose();
      z.visual.rim.dispose();
    }
    this.runeZones.length = 0;
    for (const s of this.ultSpears) s.mesh.removeFromParent();
    this.ultSpears.length = 0;
    if (this.bigGungnir) {
      this.bigGungnir.removeFromParent();
      this.bigGungnir = null;
    }
    this.ultHold.clear();
  }

  gainTienTri(amount: number) {
    if (this.allfather.on) {
      this.tienTri = Math.min(100, this.tienTri + amount * 0.45);
      return;
    }
    this.tienTri = Math.min(100, this.tienTri + amount);
    if (this.tienTri >= 100) this.startAllfather();
  }

  private startAllfather() {
    if (this.allfather.on) return;
    const g = this.g;
    this.allfather.on = true;
    this.allfather.t = 0;
    this.tienTri = 100;
    this.walkSpeed = this.baseWalk * 1.15;
    this.runSpeed = this.baseRun * 1.16;
    g.callout('NHÃN QUAN ALLFATHER', 'Con mắt tiên tri nhìn thấu vạn vật — Gungnir & Đôi Quạ cường hóa', 'perfect', this === g.player ? 'p' : 'b');
    audio.gong();
    g.flash(0.35);
    g.shake(0.5);
    this.nfx.allSeeingEye(this.pos.clone().setY(this.pos.y + 2.8), 2.8, 0.85);
    this.nfx.asgardRuneCircle(this.pos, 3.6, 1.4, COL_ODIN_MAIN, COL_ODIN_GOLD);
    g.fx.pillar(this.pos.clone(), COL_ODIN_MAIN, 0.75, 1.3, 16);
  }

  private endAllfather(silent = false) {
    if (!this.allfather.on && !silent) return;
    this.allfather.on = false;
    this.walkSpeed = this.baseWalk;
    this.runSpeed = this.baseRun;
    this.tienTri = 0;
    if (!silent) {
      this.g.fx.ring(this.pos, 3.2, COL_ODIN_MAIN, 0.35);
    }
  }

  /** Applies Ấn Định Mệnh (Fate Mark) onto a target */
  applyFateMark(t: Target, duration = 6.0) {
    if (!t.alive) return;
    this.markedTarget = t;
    this.fateMarkT = Math.max(this.fateMarkT, duration);
    this.nfx.allSeeingEye(t.pos.clone().setY(t.pos.y + t.height + 0.5), 1.5, 0.45);
    this.g.fx.ring(t.pos, 2.0, COL_ODIN_GOLD, 0.32);
  }

  // ---------------------------------------------------------------- Rune Zones (Cổ Ngữ Trận)
  private spawnRuneZone(at: THREE.Vector3, radius = 3.4) {
    const g = this.g;
    if (this.runeZones.length >= 2) {
      const old = this.runeZones.shift()!;
      g.scene.remove(old.visual.grp);
      old.visual.mat.dispose();
      old.visual.rim.dispose();
    }
    const gp = this.groundPoint(at.clone());
    const vis = this.nfx.makeRuneZoneMesh(radius);
    vis.grp.position.set(gp.x, gp.y + 0.04, gp.z);
    g.scene.add(vis.grp);
    this.runeZones.push({
      pos: gp,
      radius,
      t: 0,
      life: 8.5,
      pulseT: 0,
      detonated: false,
      visual: vis,
    });
    this.nfx.asgardRuneCircle(gp, radius, 0.8, COL_ODIN_MAIN, COL_ODIN_GOLD);
    audio.ping();
  }

  private detonateRuneZone(z: RuneZone, reason = 'CỔ NGỮ CỘNG HƯỞNG') {
    if (z.detonated) return;
    z.detonated = true;
    const g = this.g;
    const at = z.pos.clone();
    audio.boom();
    g.shake(0.65);
    g.fx.pillar(at.clone(), COL_ODIN_MAIN, 0.7, z.radius * 0.65, 15);
    g.fx.pillar(at.clone(), COL_ODIN_GOLD, 0.55, z.radius * 0.35, 14);
    this.nfx.asgardRuneCircle(at, z.radius * 1.25, 0.75, COL_ODIN_GOLD, COL_ODIN_MAIN);
    g.fx.ring(at, z.radius * 1.45, COL_ODIN_GOLD, 0.45);
    g.fx.sparks(at.clone().setY(at.y + 0.8), 24, COL_ODIN_GOLD, 12);
    g.post.shockAt(at.clone().setY(at.y + 0.8), 0.95, 1.4, 0.45);
    for (const e of this.foesNear(at, z.radius + 1.0)) {
      if (!e.alive || e.state === 'ult') continue;
      if (Math.hypot(e.pos.x - at.x, e.pos.z - at.z) > z.radius + e.radius) continue;
      const dir = _v.set(e.pos.x - at.x, 0, e.pos.z - at.z);
      if (dir.lengthSq() < 0.01) dir.copy(this.facing(_v2));
      else dir.normalize();
      this.strike(e, 14, 6.5, 8.5, 'launch', dir.clone(), 'huge', 0.09, 0.45, true);
      this.applyFateMark(e, 6.0);
      this.gainTienTri(12);
    }
    g.callout(reason, 'Cổ Ngữ Trận phát nổ bẻ cong không gian', 'skill', this === g.player ? 'p' : 'b');
  }

  private updateRuneZones(dt: number) {
    const g = this.g;
    for (let i = this.runeZones.length - 1; i >= 0; i--) {
      const z = this.runeZones[i];
      z.t += dt;
      z.pulseT += dt;
      if (z.detonated || z.t >= z.life) {
        g.scene.remove(z.visual.grp);
        z.visual.mat.dispose();
        z.visual.rim.dispose();
        this.runeZones.splice(i, 1);
        continue;
      }
      const fade = Math.min(1, z.t * 4) * Math.min(1, (z.life - z.t) * 2);
      z.visual.mat.uniforms.uA.value = fade * 0.9;
      z.visual.rim.opacity = fade * 0.7;
      z.visual.grp.rotation.y += dt * 0.45;

      // Enemies inside the Rune Zone are slowed and gradually marked by fate
      if (z.pulseT >= 0.45) {
        z.pulseT = 0;
        for (const e of this.foesNear(z.pos, z.radius + 0.6)) {
          if (!e.alive || e.state === 'ult') continue;
          if (Math.hypot(e.pos.x - z.pos.x, e.pos.z - z.pos.z) <= z.radius + e.radius * 0.5) {
            if (e instanceof Player) {
              e.slowT = Math.max(e.slowT, 0.55);
              e.slowAmt = 0.72;
            }
            this.applyFateMark(e, 4.5);
            this.gainTienTri(2.5);
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------- Thrown & Returning Gungnir
  private launchGungnir() {
    const g = this.g, T = this.thrown;
    if (T.active) return;
    const o = this.hostile;
    let aimYaw = this.yaw;
    if (o && o.alive) {
      // If target is marked or read by foresight, lead the throw toward their predicted position!
      const lead = this.markedTarget === o && o instanceof Player ? 0.28 : 0.12;
      const vx = o instanceof Player ? o.vel.x : 0;
      const vz = o instanceof Player ? o.vel.z : 0;
      aimYaw = Math.atan2(o.pos.x + vx * lead - this.pos.x, o.pos.z + vz * lead - this.pos.z);
      this.yaw = aimYaw;
    }
    const fw = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
    T.active = true;
    T.returning = false;
    T.t = 0;
    T.outHit.clear();
    T.retHit.clear();
    T.dir.copy(fw);
    T.pos.copy(this.pos).addScaledVector(fw, 1.4).setY(this.pos.y + 1.32);
    T.vel.copy(fw).multiplyScalar(27);
    T.mesh.position.copy(T.pos);
    T.mesh.rotation.set(0, aimYaw, 0);
    T.mesh.visible = true;
    this.om.spear.group.visible = false;

    this.nfx.gungnirLanceFx(this.pos.clone().setY(this.pos.y + 1.32), fw, 5.5, 0.9);
    audio.swing(1.4);
    g.callout('GUNGNIR XUẤT THƯƠNG', 'Xuyên thủng mục tiêu rồi quay về tay Allfather', 'skill', this === g.player ? 'p' : 'b');
  }

  private updateThrownGungnir(dt: number) {
    const T = this.thrown, g = this.g;
    if (!T.active) return;
    T.t += dt;

    if (!T.returning) {
      T.pos.addScaledVector(T.vel, dt);
      if (T.t >= 0.48) {
        T.returning = true;
        // Plant a mini Rune Zone at the turnaround point if we have < 2 zones!
        if (this.runeZones.length < 2) {
          this.spawnRuneZone(T.pos, 2.9);
        } else {
          this.nfx.asgardRuneCircle(this.groundPoint(T.pos.clone()), 2.4, 0.7, COL_ODIN_GOLD, COL_ODIN_MAIN);
        }
      }
    } else {
      const handPos = this.pos.clone().setY(this.pos.y + 1.32);
      const toMe = handPos.sub(T.pos);
      const dist = toMe.length();
      if (dist < 1.35 || T.t > 1.35) {
        T.active = false;
        T.mesh.visible = false;
        this.om.spear.group.visible = true;
        g.fx.ring(this.pos.clone().setY(this.pos.y + 1.2), 1.8, COL_ODIN_MAIN, 0.25, 0, true);
        audio.clang();
        this.gainTienTri(8);
        return;
      }
      toMe.normalize();
      T.dir.copy(toMe);
      T.pos.addScaledVector(toMe, 29 * dt);
    }

    T.mesh.position.copy(T.pos);
    T.mesh.rotation.y = Math.atan2(T.dir.x, T.dir.z);
    T.mesh.rotation.z += dt * 18;

    // Emit astral trail particles
    g.fx.glow.spawn(
      T.pos.x + rnd(-0.2, 0.2), T.pos.y + rnd(-0.2, 0.2), T.pos.z + rnd(-0.2, 0.2),
      -T.dir.x * 5, rnd(-0.5, 1), -T.dir.z * 5,
      0.22, 0.08, Math.random() < 0.5 ? COL_ODIN_MAIN : COL_ODIN_GOLD, 0, 2,
      { kind: P_STREAK, hdr: 2.6 },
    );

    // Check resonance with active Rune Zones
    for (const z of this.runeZones) {
      if (!z.detonated && Math.hypot(T.pos.x - z.pos.x, T.pos.z - z.pos.z) < z.radius * 0.85) {
        this.detonateRuneZone(z, 'GUNGNIR · CỔ NGỮ BÙNG NỔ');
      }
    }

    // Multi-target piercing on both outbound and return paths!
    const hitSet = T.returning ? T.retHit : T.outHit;
    for (const e of this.foesNear(T.pos, 2.5)) {
      if (!e.alive || hitSet.has(e) || e.state === 'ult') continue;
      if (Math.hypot(e.pos.x - T.pos.x, e.pos.z - T.pos.z) > 1.35 + e.radius) continue;
      if (Math.abs(e.pos.y + e.height * 0.5 - T.pos.y) > 1.8) continue;
      if (e instanceof Player && e.state === 'dodge' && e.st < 0.24) continue;
      hitSet.add(e);
      const kbDir = T.returning ? this.dirTo(e).negate() : T.dir.clone();
      const dmg = T.returning ? 9 : 12;
      if (this.strike(e, dmg, T.returning ? 4.5 : 5.5, 3, 'heavy', kbDir, 'heavy', 0.06, 0.35, true)) {
        this.applyFateMark(e, 6.0);
        this.gainTienTri(9);
        g.fx.star(e.center(_c), COL_ODIN_GOLD, 2.4, 0.16, 6, 0xffffff);
      }
    }
  }

  // ---------------------------------------------------------------- Huginn & Muninn Independent Ravens
  private commandRavensDive(target: Target | null) {
    const g = this.g;
    const goal = target && target.alive
      ? target.pos.clone()
      : this.pos.clone().addScaledVector(this.facing(_v), 5.5);

    for (let i = 0; i < 2; i++) {
      const r = this.ravens[i];
      r.mode = 'dive';
      r.modeT = 0;
      r.struck = false;
      r.startPos.copy(r.pos);
      r.diveTarget = target;
      r.diveTargetPos.copy(goal);
      this.nfx.ravenBurst(r.pos, 6);
    }
    audio.swing(1.2);
    g.callout('HUGINN & MUNINN', 'Đôi quạ thần lao xuống khắc Ấn Định Mệnh', 'skill', this === g.player ? 'p' : 'b');
  }

  private updateRavens(dt: number) {
    const g = this.g, o = this.hostile;
    for (let i = 0; i < 2; i++) {
      const r = this.ravens[i];
      const sign = i === 0 ? 1 : -1;
      r.modeT += dt;
      r.flapPhase += dt * (r.mode === 'dive' ? 22 : 11);

      if (r.mode === 'orbit') {
        // Huginn orbits Odin while Muninn scouts closer to the opponent when marked or in Allfather mode
        const scoutFoe = (this.allfather.on || (i === 1 && this.markedTarget?.alive)) && o && o.alive;
        const anchor = scoutFoe ? o.pos : this.pos;
        const radius = scoutFoe ? 2.4 : 1.55;
        const ang = g.time * (scoutFoe ? 2.4 : 1.75) * sign + (i ? Math.PI : 0);
        const wantX = anchor.x + Math.cos(ang) * radius;
        const wantZ = anchor.z + Math.sin(ang) * radius;
        const wantY = anchor.y + (scoutFoe ? 2.45 : 2.35) + Math.sin(g.time * 3.2 + i * 2) * 0.22;

        const dx = wantX - r.pos.x, dy = wantY - r.pos.y, dz = wantZ - r.pos.z;
        r.pos.x += dx * Math.min(1, dt * 6.5);
        r.pos.y += dy * Math.min(1, dt * 6.5);
        r.pos.z += dz * Math.min(1, dt * 6.5);
        const tangentYaw = ang + (sign > 0 ? Math.PI / 2 : -Math.PI / 2);
        r.yaw += angDiff(r.yaw, tangentYaw) * Math.min(1, dt * 10);
        r.pitch = THREE.MathUtils.lerp(r.pitch, 0.05, Math.min(1, dt * 8));
        r.bank = THREE.MathUtils.lerp(r.bank, -sign * 0.28, Math.min(1, dt * 8));
      } else if (r.mode === 'dive') {
        const dur = 0.56;
        const u = Math.min(1, r.modeT / dur);
        if (r.diveTarget && r.diveTarget.alive) {
          r.diveTargetPos.copy(r.diveTarget.pos);
        }
        // Scissor pincer curve: Huginn curves left-to-right, Muninn curves right-to-left through target chest
        const mid = r.startPos.clone().lerp(r.diveTargetPos, 0.5);
        const dir = r.diveTargetPos.clone().sub(r.startPos).setY(0);
        if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
        dir.normalize();
        const side = new THREE.Vector3(dir.z * sign, 0, -dir.x * sign);
        mid.addScaledVector(side, 2.2);
        mid.y = r.diveTargetPos.y + 1.35;

        const end = r.diveTargetPos.clone().addScaledVector(dir, 2.4).addScaledVector(side, -1.2);
        end.y = r.diveTargetPos.y + 1.8;

        // Quadratic Bezier along start -> mid -> end
        const u1 = 1 - u;
        const nx = u1 * u1 * r.startPos.x + 2 * u1 * u * mid.x + u * u * end.x;
        const ny = u1 * u1 * r.startPos.y + 2 * u1 * u * mid.y + u * u * end.y;
        const nz = u1 * u1 * r.startPos.z + 2 * u1 * u * mid.z + u * u * end.z;

        const vx = nx - r.pos.x, vz = nz - r.pos.z;
        if (vx * vx + vz * vz > 1e-5) r.yaw = Math.atan2(vx, vz);
        r.pitch = u < 0.55 ? 0.45 : -0.35;
        r.bank = -sign * 0.55;
        r.pos.set(nx, ny, nz);

        if (Math.random() < 0.65) {
          g.fx.glow.spawn(
            r.pos.x, r.pos.y, r.pos.z,
            rnd(-1.5, 1.5), rnd(0.5, 2), rnd(-1.5, 1.5),
            0.25, 0.06, r.isMuninn ? COL_ODIN_GOLD : COL_ODIN_MAIN, 0, 2,
            { kind: P_STREAK, hdr: 2.4 },
          );
        }

        // Check hit near the apex of the pincer dive
        if (!r.struck && u >= 0.36 && u <= 0.78) {
          for (const e of this.foesNear(r.pos, 2.2)) {
            if (!e.alive || e.state === 'ult') continue;
            if (Math.hypot(e.pos.x - r.pos.x, e.pos.z - r.pos.z) <= 1.45 + e.radius) {
              r.struck = true;
              this.strike(e, 7, 2.5, 3.5, 'light', dir.clone(), 'heavy', 0.04, 0.25, true);
              this.applyFateMark(e, 6.5);
              this.nfx.ravenBurst(e.center(_c), 10);
              this.gainTienTri(7);
              break;
            }
          }
          // Also check if the raven dove over an active Rune Zone!
          for (const z of this.runeZones) {
            if (!z.detonated && Math.hypot(r.pos.x - z.pos.x, r.pos.z - z.pos.z) < z.radius) {
              this.detonateRuneZone(z, `${r.name.toUpperCase()} KÍCH NỔ CỔ NGỮ`);
            }
          }
        }

        if (u >= 1) {
          r.mode = 'orbit';
          r.modeT = 0;
        }
      }

      // Apply transforms & wing flapping to the 3D Raven model
      const M = r.m;
      M.group.position.copy(r.pos);
      M.group.rotation.set(r.pitch, r.yaw, r.bank, 'YXZ');
      const flap = Math.sin(r.flapPhase) * (r.mode === 'dive' ? 0.72 : 0.48);
      M.wingL.rotation.z = flap;
      M.wingR.rotation.z = -flap;
      M.tail.rotation.x = Math.cos(r.flapPhase) * 0.14;
      M.glowMat.emissiveIntensity = this.allfather.on ? 3.2 : 1.5 + Math.sin(g.time * 5 + i) * 0.3;
    }
  }

  // ---------------------------------------------------------------- Foresight / Prophecy Defense (Con Mắt Tiên Tri)
  get inProphecyWindow(): boolean {
    return this.state === 'attack' && this.move?.id === 'od_tientri' && this.mt <= 0.42;
  }

  protected override tryCustomDefense(_dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, _fromProj = false, attacker?: Target): boolean {
    if (!this.inProphecyWindow) return false;
    this.triggerProphecyCounter(dir, attacker);
    return true;
  }

  protected override onIncomingHit(_dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, attacker?: Target): IncomingVerdict {
    if (!this.inProphecyWindow) return 'none';
    this.triggerProphecyCounter(dir, attacker);
    return 'parry';
  }

  private triggerProphecyCounter(_dir: THREE.Vector3, attacker?: Target) {
    const g = this.g;
    const foe = attacker ?? this.hostile;
    this.nfx.allSeeingEye(this.pos.clone().setY(this.pos.y + 2.5), 2.8, 0.65);
    this.nfx.asgardRuneCircle(this.pos, 2.8, 0.75, COL_ODIN_GOLD, COL_ODIN_MAIN);
    g.fx.ghost(this.root, COL_ODIN_MAIN, 0.4, 0.6);

    // Step through a spatial fold to a flanking angle on the attacker
    if (foe && foe.alive) {
      const toFoe = this.dirTo(foe);
      const flank = new THREE.Vector3(toFoe.z, 0, -toFoe.x).multiplyScalar(this.g.combatRandom() < 0.5 ? 1 : -1);
      const dst = foe.pos.clone().addScaledVector(toFoe, -2.6).addScaledVector(flank, 1.4);
      dst.x = THREE.MathUtils.clamp(dst.x, -g.world.limit + 2, g.world.limit - 2);
      dst.z = THREE.MathUtils.clamp(dst.z, -g.world.limit + 2, g.world.limit - 2);
      dst.y = this.floorAt(dst);
      g.fx.dashLine(this.pos, dst, this.theme, 1.2);
      this.pos.copy(dst);
      this.yaw = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z);
      this.applyFateMark(foe, 7.0);
    }

    this.gainTienTri(22);
    this.invulnT = 0.55;
    this.prophecyCounterReady = false;
    g.hitstop(0.12);
    g.slowmo(0.28, 0.45);
    g.flash(0.35);
    g.callout('THẤU THỊ ĐỊNH MỆNH!', 'Đã nhìn thấu đòn đánh — Gungnir Phán Quyết', 'perfect', this === g.player ? 'p' : 'b');
    super.startMove('od_phankich');
  }

  // ---------------------------------------------------------------- Move Selection & Execution
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) {
      this.airStep++;
      return 'od_air1';
    }
    if (this.prophecyCounterReady || this.counterT > 0) {
      this.prophecyCounterReady = false;
      this.counterT = 0;
      return 'od_phankich';
    }
    const rel = this.intent();
    if (rel === 'back' && (this.cds.od_tientri || 0) <= 0) return 'od_tientri';
    if (g.time - this.lastDodge < 0.4 || this.sprinting) return 'od_r1';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.58;
    if (!inChain) this.chainStep = 0;
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = OD_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }

  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'od_air2';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'od_dichchuyen';
    else {
      const r = this.intent();
      id = r === 'fwd' ? 'od_gungnir' : r === 'back' ? 'od_qua' : 'od_congu';
    }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['od_congu', 'od_qua', 'od_gungnir', 'od_dichchuyen'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }

  protected override moveStarted(mv: MoveDef) {
    const g = this.g, o = this.hostile;
    if (mv.special === 'prophecy') {
      audio.ping();
      this.nfx.allSeeingEye(this.pos.clone().setY(this.pos.y + 2.45), 2.1, 0.55);
      if (o && o.alive) {
        const vx = o instanceof Player ? o.vel.x : 0;
        const vz = o instanceof Player ? o.vel.z : 0;
        const pred = o.pos.clone().add(new THREE.Vector3(vx * 0.38, 0, vz * 0.38));
        this.nfx.fatePredictionThread(this.pos, pred, 0.5);
      }
    }
    if (mv.special === 'runeBlink' && o && o.alive) {
      const from = this.pos.clone();
      this.nfx.asgardRuneCircle(from, 2.0, 0.6, COL_ODIN_MAIN, COL_ODIN_GOLD);
      const toFoe = this.dirTo(o);
      const side = new THREE.Vector3(toFoe.z, 0, -toFoe.x).multiplyScalar(this.sideSign || 1);
      const dst = o.pos.clone().addScaledVector(toFoe, -2.8).addScaledVector(side, 2.2);
      dst.x = THREE.MathUtils.clamp(dst.x, -g.world.limit + 2, g.world.limit - 2);
      dst.z = THREE.MathUtils.clamp(dst.z, -g.world.limit + 2, g.world.limit - 2);
      dst.y = this.floorAt(dst);
      g.fx.dashLine(from, dst, this.theme, 1.2);
      this.pos.copy(dst);
      this.yaw = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z);
    }
  }

  protected override moveTick(mv: MoveDef, t: number, prevT: number, _dt: number) {
    const g = this.g, o = this.hostile, fw = this.facing(new THREE.Vector3());

    // Con Mắt Tiên Tri observation completion
    if (mv.special === 'prophecy' && t >= 0.38 && prevT < 0.38) {
      this.gainTienTri(15);
      if (o && o.alive) {
        this.applyFateMark(o, 4.5);
        g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', 'THẤU THỊ +15');
      }
    }

    // Cổ Ngữ Trận inscription
    if (mv.special === 'runeZone' && t >= 0.25 && prevT < 0.25) {
      const spot = o && this.distTo(o) < 7.5
        ? this.pos.clone().lerp(o.pos, 0.65)
        : this.pos.clone().addScaledVector(fw, 3.2);
      this.spawnRuneZone(spot, 3.4);
      this.gainTienTri(10);
    }

    // Gungnir Throw
    if (mv.special === 'throwGungnir' && t >= 0.22 && prevT < 0.22) {
      this.launchGungnir();
    }

    // Huginn & Muninn Command
    if (mv.special === 'ravenCommand' && t >= 0.18 && prevT < 0.18) {
      this.commandRavensDive(o);
      this.gainTienTri(8);
    }

    // Fate Detonate (Giữ J: Ấn Trừng Phạt Allfather)
    if (mv.special === 'fateDetonate' && t >= 0.24 && prevT < 0.24) {
      for (const z of this.runeZones) {
        if (!z.detonated) this.detonateRuneZone(z, 'ẤN TRỪNG PHẠT ALLFATHER');
      }
      if (this.markedTarget && this.markedTarget.alive && this.fateMarkT > 0) {
        const mt = this.markedTarget;
        this.nfx.allSeeingEye(mt.pos.clone().setY(mt.pos.y + 2.2), 2.0, 0.45);
        // Pull marked target toward Odin's Gungnir line
        const pull = this.pos.clone().addScaledVector(fw, 2.8).sub(mt.pos).setY(0);
        if (pull.length() > 0.5) {
          pull.normalize().multiplyScalar(3.2);
          mt.pos.add(pull);
        }
      }
    }

    // Sky Spears (Giữ K: Phán Quyết Của Vua)
    if (mv.special === 'skySpears') {
      if (t >= 0.2 && prevT < 0.2) {
        this.commandRavensDive(o);
      }
      const center = o && o.alive ? o.pos.clone() : this.pos.clone().addScaledVector(fw, 4.5);
      for (const [idx, fireAt] of [[0, 0.28], [1, 0.38], [2, 0.48]] as const) {
        if (t >= fireAt && prevT < fireAt) {
          const ang = this.yaw + (idx - 1) * 0.9;
          const sky = center.clone().add(new THREE.Vector3(Math.sin(ang) * 4.5, 7.5, Math.cos(ang) * 4.5));
          const ground = this.groundPoint(center.clone().add(new THREE.Vector3(g.combatRange(-0.8, 0.8), 0, g.combatRange(-0.8, 0.8))));
          const dir = ground.clone().sub(sky).normalize();
          this.nfx.gungnirLanceFx(sky, dir, sky.distanceTo(ground), 1.0);
          g.fx.ring(ground, 2.8, idx === 1 ? COL_ODIN_GOLD : COL_ODIN_MAIN, 0.35);
          audio.swing(1.3);
          for (const e of this.foesNear(ground, 3.0)) {
            if (!e.alive || e.state === 'ult') continue;
            if (Math.hypot(e.pos.x - ground.x, e.pos.z - ground.z) <= 2.4 + e.radius) {
              this.strike(e, 6, 2.5, 4, 'heavy', this.dirTo(e).clone(), 'heavy', 0.04, 0.3, true);
              this.applyFateMark(e, 6.0);
            }
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------- Hits & Bonus Fate Damage
  override doHit(h: HitDef) {
    let modH = h;
    if (this.allfather.on) {
      modH = { ...h, range: h.range * 1.18, dmg: Math.round(h.dmg * 1.16) };
    }
    super.doHit(modH);

    // In Nhãn Quan Allfather, heavy finishers automatically command Huginn & Muninn to dive-assist
    if (this.allfather.on && h.dmg >= 14 && this.ravens[0].mode === 'orbit') {
      this.commandRavensDive(this.hostile);
    }
  }

  protected override onHitVfx(h: HitDef) {
    const g = this.g, fw = this.facing(new THREE.Vector3());
    const tip = this.om.bladeTip.getWorldPosition(new THREE.Vector3());
    switch (h.vfx) {
      case 'thrust':
        this.nfx.gungnirLanceFx(this.pos.clone().setY(this.pos.y + 1.32), fw, h.range * 0.95, 0.75);
        break;
      case 'lance':
      case 'lanceBig':
        this.nfx.gungnirLanceFx(this.pos.clone().setY(this.pos.y + 1.32), fw, h.range * 1.15, h.vfx === 'lanceBig' ? 1.2 : 0.95);
        break;
      case 'runeSweep':
        this.nfx.asgardRuneCircle(this.pos, h.range * 0.75, 0.55, COL_ODIN_MAIN, COL_ODIN_GOLD);
        break;
      case 'ravenSlash':
        this.nfx.ravenBurst(tip, 10);
        break;
      case 'decreePillar': {
        const gp = this.groundPoint(this.pos.clone().addScaledVector(fw, 2.8));
        this.nfx.asgardRuneCircle(gp, 3.2, 0.85, COL_ODIN_GOLD, COL_ODIN_MAIN);
        g.fx.pillar(gp.clone(), COL_ODIN_MAIN, 0.55, 1.0, 12);
        // Check if this strike overlaps any active Rune Zone to detonate it!
        for (const z of this.runeZones) {
          if (!z.detonated && Math.hypot(gp.x - z.pos.x, gp.z - z.pos.z) < z.radius + 2.2) {
            this.detonateRuneZone(z, 'PHÁN QUYẾT CỘNG HƯỞNG');
          }
        }
        break;
      }
    }
  }

  protected override onStrikeLanded(e: Target, d: number, _dir: THREE.Vector3, _h?: HitDef) {
    this.gainTienTri(Math.min(10, 3 + d * 0.35));
    // Marked targets suffer bonus Fate Judgment damage!
    if (this.markedTarget === e && this.fateMarkT > 0 && e.alive) {
      const bonus = Math.max(2, Math.round(d * 0.18));
      e.hp = Math.max(0, e.hp - bonus);
      this.g.damageNumber(e.pos.clone().setY(e.pos.y + 2.3), bonus, 'crit', `ẤN ĐỊNH MỆNH +${bonus}`);
      this.g.fx.sparks(e.center(_c), 10, COL_ODIN_GOLD, 10);
    }
  }

  // ---------------------------------------------------------------- Per-Frame Update
  protected override postUpdate(dt: number) {
    const g = this.g;
    if (!this.alive) {
      this.clearAll();
      this.endAllfather(true);
      return;
    }

    this.updateRuneZones(dt);
    this.updateThrownGungnir(dt);
    this.updateRavens(dt);

    // Update Fate Mark ring on marked target
    if (this.fateMarkT > 0 && this.markedTarget && this.markedTarget.alive) {
      this.fateMarkT = Math.max(0, this.fateMarkT - dt);
      this.markRing.visible = true;
      this.markRing.position.set(this.markedTarget.pos.x, this.markedTarget.pos.y + 0.06, this.markedTarget.pos.z);
      this.markRing.rotation.z += dt * 2.2;
      this.markMat.opacity = Math.min(0.85, this.fateMarkT * 1.5);
    } else {
      this.fateMarkT = 0;
      this.markedTarget = null;
      this.markRing.visible = false;
    }

    // Allfather Omniscience state drain & visuals
    if (this.allfather.on) {
      this.allfather.t += dt;
      this.tienTri -= dt * 9.0;
      if (this.tienTri <= 0) this.endAllfather();
      if (Math.random() < dt * 28) {
        g.fx.glow.spawn(
          this.pos.x + rnd(-0.6, 0.6), this.pos.y + rnd(0.2, 2.4), this.pos.z + rnd(-0.6, 0.6),
          rnd(-0.8, 0.8), rnd(1.5, 3.8), rnd(-0.8, 0.8),
          0.55, 0.08, Math.random() < 0.5 ? COL_ODIN_MAIN : COL_ODIN_GOLD, 0, 1,
          { kind: P_EMBER, hdr: 2.6 },
        );
      }
    }

    // Animate Odin's Runic Halo, Gungnir rings, beard & cloak
    const haloSpeed = this.allfather.on ? 2.8 : 0.75 + (this.tienTri / 100) * 1.1;
    this.om.runeHalo.rotation.z += dt * haloSpeed;
    this.om.spearRings.rotation.z -= dt * (haloSpeed * 1.8);
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.om.cape.rotation.x = 0.06 + Math.min(0.85, sp * 0.065) + Math.sin(g.time * 2.1) * 0.035;
    this.om.beard.rotation.x = Math.min(0.35, sp * 0.025) + Math.sin(g.time * 2.6) * 0.025;

    const glowK = this.allfather.on ? 3.2 : 1.1 + (this.tienTri / 100) * 1.4;
    for (const m of this.om.glowMats) m.emissiveIntensity = glowK + Math.sin(g.time * 5) * 0.25;
    this.om.eyeMat.emissiveIntensity = this.allfather.on ? 4.5 : 1.8 + (this.tienTri / 100) * 1.8;

    this.moodDim = this.state === 'ult' ? 0.52 : 0;
    this.moodCol = COL_ODIN_MAIN;
    this.moodAmt = 0.55;
  }

  // ---------------------------------------------------------------- Ōgi: Gungnir · Phán Quyết Cửu Giới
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
      this.ultCtr.copy(this.pos).addScaledVector(this.facing(_v), 6.5);
    }

    // Prepare 6 directional Phantom Gungnir spears around the arena compass
    for (const s of this.ultSpears) s.mesh.removeFromParent();
    this.ultSpears.length = 0;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const from = this.ultCtr.clone().add(new THREE.Vector3(Math.cos(a) * 8.5, 5.5 + (i % 2) * 1.5, Math.sin(a) * 8.5));
      const to = this.ultCtr.clone().add(new THREE.Vector3(-Math.cos(a) * 3.5, 0.2, -Math.sin(a) * 3.5));
      const mesh = buildThrownGungnir(true);
      mesh.position.copy(from);
      mesh.lookAt(this.ultCtr.clone().setY(this.ultCtr.y + 1.1));
      mesh.visible = false;
      g.scene.add(mesh);
      this.ultSpears.push({ mesh, from, to, fired: false });
    }

    g.callout(...ULTIMATES.odin, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Gungnir. Phán Quyết Cửu Giới');
    g.cineShot('od_ult', this);
    g.say2(this, 'Dưới con mắt của Allfather, vận mệnh của ngươi đã khép lại!');
    audio.gong();
    audio.boom();
    g.flash(0.45);
    this.nfx.allSeeingEye(this.ultCtr.clone().setY(this.ultCtr.y + 4.2), 4.8, 3.8);
    this.nfx.asgardRuneCircle(this.ultCtr, 6.5, 4.2, COL_ODIN_MAIN, COL_ODIN_GOLD);
    this.nfx.asgardRuneCircle(this.pos, 3.2, 4.0, COL_ODIN_GOLD, COL_ODIN_MAIN);
    this.commandRavensDive(main ?? null);
  }

  override updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT;
    const T1 = 1.25, T2 = 2.85, T3 = 3.75, T4 = 4.65;
    const tg = this.ultTargets.filter((e) => e.alive);
    const ctr = this.ultCtr;
    let pose: Pose = merge(OD_PROPHECY_STANCE);

    const holdTargets = (lift: number) => {
      for (const e of tg) {
        const y = this.ultHold.height(e);
        if (y == null) continue;
        e.pos.y += (y + lift - e.pos.y) * Math.min(1, 6 * dt);
        e.grounded = false;
      }
    };

    if (t < T1) {
      // Phase I: Allfather imposes his decree; Con Mắt Tiên Tri locks all targets in golden Fate Seals
      pose = merge(OD_PROPHECY_STANCE);
      this.pos.y = this.ultBaseY + easeIO(t / T1) * 1.6;
      if (!this.fired.has('u0') && t > 0.25) {
        this.fired.add('u0');
        g.slowmo(0.32, 0.55);
        g.post.impactFrame(0.06, COL_ODIN_MAIN);
        for (const e of tg) this.applyFateMark(e, 9.0);
      }
      g.fx.chargeIn(this.pos, COL_ODIN_GOLD, 3, 4.0);
      holdTargets(0.8);
    } else if (t < T2) {
      // Phase II: 6 Phantom Gungnir spears materialize around the compass and pierce through the targets from 6 directions
      const u = (t - T1) / (T2 - T1);
      pose = merge(OD_CHARGE);
      this.pos.y = this.ultBaseY + 1.6 + Math.sin(t * 3) * 0.15;

      const idx = Math.min(5, Math.floor(u * 6));
      for (let i = 0; i <= idx; i++) {
        const sp = this.ultSpears[i];
        sp.mesh.visible = true;
        const localU = Math.min(1, (u * 6 - i) * 1.3);
        sp.mesh.position.lerpVectors(sp.from, sp.to, easeIO(localU));
        if (!sp.fired && localU >= 0.45) {
          sp.fired = true;
          const dir = sp.to.clone().sub(sp.from).normalize();
          this.nfx.gungnirLanceFx(sp.from, dir, sp.from.distanceTo(sp.to), 1.05);
          audio.swing(1.5);
          audio.hit('heavy');
          g.shake(0.45);
          for (const e of tg) {
            this.strike(e, g.duel ? 6 : e.kind === 'boss' ? 32 : 22, 0.5, 0, 'light', dir.clone(), 'heavy', 0.02, 0.3, true);
            g.fx.star(e.center(_c), i % 2 ? COL_ODIN_GOLD : COL_ODIN_MAIN, 2.8, 0.16, 6, 0xffffff);
          }
        }
      }
      holdTargets(1.5);
    } else if (t < T3) {
      // Phase III: Odin ascends above the rune constellation and raises the Colossal Astral Gungnir
      const u = (t - T2) / (T3 - T2);
      if (!this.fired.has('u2')) {
        this.fired.add('u2');
        g.cineShot('od_ultEnd', this);
        audio.charge();
        g.slowmo(0.28, 0.7);
        g.callout('GUNGNIR TỐI THƯỢNG', 'Ý chí Allfather giáng xuống từ Cửu Giới', 'ult', this === g.player ? 'p' : 'b');
        this.bigGungnir = buildThrownGungnir(true);
        this.bigGungnir.scale.setScalar(2.6);
        g.scene.add(this.bigGungnir);
      }
      this.pos.y = this.ultBaseY + 1.6 + easeIO(u) * 4.2;
      pose = merge(OD_CHARGE, { thighL: L_AIR.thighL, kneeL: L_AIR.kneeL, thighR: L_AIR.thighR, kneeR: L_AIR.kneeR });
      if (this.bigGungnir) {
        this.bigGungnir.position.copy(this.pos).setY(this.pos.y + 2.4);
        this.bigGungnir.lookAt(ctr.clone().setY(this.ultBaseY));
        g.fx.chargeIn(this.bigGungnir.position, COL_ODIN_GOLD, 4, 4.5);
      }
      holdTargets(1.8);
    } else if (t < T4) {
      // Phase IV: Final Judgment — the Colossal Gungnir pierces the heart of the arena
      if (!this.fired.has('u3')) {
        this.fired.add('u3');
        if (!g.allyActing) g.enemyFreeze = false;
        this.ultHold.clear();
        for (const s of this.ultSpears) s.mesh.removeFromParent();
        this.ultSpears.length = 0;
        if (this.bigGungnir) {
          this.bigGungnir.removeFromParent();
          this.bigGungnir = null;
        }
        this.pos.y = this.ultBaseY;
        const at = this.groundPoint(ctr.clone());
        const sky = this.pos.clone().setY(this.ultBaseY + 7.5);
        this.nfx.gungnirLanceFx(sky, at.clone().sub(sky).normalize(), sky.distanceTo(at), 1.6);
        this.nfx.asgardRuneCircle(at, 8.0, 1.8, COL_ODIN_GOLD, COL_ODIN_MAIN);

        audio.boom();
        audio.thunder();
        audio.gong();
        g.flash(0.95);
        g.shake(1.5);
        g.slowmo(0.16, 1.05);
        g.post.impactFrame(0.12, COL_ODIN_GOLD);
        g.post.punch(1.3, 1.1, at.clone().setY(at.y + 1), g.camera);

        for (const R of [12, 8, 4.5]) {
          g.fx.ring(at, R, R > 8 ? COL_ODIN_MAIN : COL_ODIN_GOLD, 0.75, 0.1);
        }
        g.fx.pillar(at.clone(), COL_ODIN_MAIN, 1.2, 2.8, 26);
        g.fx.pillar(at.clone(), COL_ODIN_GOLD, 1.0, 1.4, 24);
        g.fx.crack(at, 5.5, COL_ODIN_GOLD);
        g.world.deform(at.x, at.z, 3.4, 0.45, 5, 'dent');
        this.nfx.ravenBurst(at.clone().setY(at.y + 1.2), 28);

        for (const e of tg) {
          g.fx.impact(e.center(_c), this.dirTo(e), 1.35, this.theme);
          this.strike(
            e,
            g.duel ? 42 : e.kind === 'boss' ? 230 : 105,
            8.5,
            11,
            'launch',
            this.dirTo(e).clone(),
            'huge',
            0.02,
            0.3,
            true,
          );
          this.applyFateMark(e, 8.0);
        }
        this.tienTri = 100;
        this.startAllfather();
      }
      pose = merge(OD_ST[3]);
    } else {
      this.state = 'move';
      this.invulnT = 0.5;
      this.fired.clear();
      this.ultHold.clear();
      this.ultTargets = [];
      this.moodDim = 0;
    }

    return pose;
  }
}
