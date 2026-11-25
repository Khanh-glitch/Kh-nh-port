import * as THREE from 'three';
import { ULTIMATES } from './ultimateNames';
import { Player, type Target, type Resource, type Minion, type IncomingVerdict } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import type { HitDef, MoveDef } from './moves';
import { buildLinhHau, type LinhHauModel, type MorphStaff } from './linhhauModel';
import { LH_ST, LH_CHAINS, LH_HUD_SKILLS, LH_STAFF_MORPH, lhLocomotion } from './linhhauMoves';
import { merge, torso, L_STANCE, L_LUNGE, L_WIDE, L_CROUCH, L_TUCK, L_AIR } from './poses';
import type { Pose } from './rig';
import { THEMES, P_EMBER, P_STREAK, rnd, type FxTheme } from './fx';
import { MythicFX } from './vfx/mythicFx';
import { characterAudio } from './audio';
const audio = characterAudio('linhhau');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _d = new THREE.Vector3();

type CloneRole = 'vaultSlam' | 'whirlSpin' | 'extendPoke' | 'airDive';

interface MonkeyClone {
  model: LinhHauModel;
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  phase: number;
  t: number;
  life: number;
  role: CloneRole;
  atkT: number;
  struck: boolean;
  staffLen: number;
  staffRad: number;
  staffSpin: number;
  minion: Minion;
}

interface ThrownStaff {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  t: number;
  returning: boolean;
  hit: Set<Target>;
  done: boolean;
}

const MAX_CLONES = 5;

export function staffNodes(st: MorphStaff) { return [st.pivot, st.body, st.core, st.tipA, st.tipB]; }

export function thrownStaffMesh() {
  const grp = new THREE.Group();
  const GOLD = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffcb3b).multiplyScalar(2.2) });
  const CORE = new THREE.MeshBasicMaterial({ color: 0xb8242c });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 3.4), CORE);
  const cap1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.45), GOLD);
  cap1.position.z = 1.6;
  const cap2 = cap1.clone();
  cap2.position.z = -1.6;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.85, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffcb3b).multiplyScalar(2.4), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  grp.add(bar, cap1, cap2, ring);
  return grp;
}

function applyStaffMorph(st: MorphStaff, len: number, rad: number, bias: number) {
  const l = Math.max(0.5, len);
  const r = Math.max(0.6, rad);
  st.core.scale.set(r, l, r);
  st.tipA.position.y = l * 0.5;
  st.tipB.position.y = -l * 0.5;
  st.tipA.scale.set(r, 1, r);
  st.tipB.scale.set(r, 1, r);
  st.body.position.y = bias * (l * 0.42);
}

const CLONE_POSES: Record<CloneRole, [Pose, Pose]> = {
  vaultSlam: [
    merge(torso(0, -0.3), L_TUCK, { armR: [-2.6, 0.2, -0.2], elbowR: [-0.3, 0, 0], armL: [-2.4, -0.2, 0.2], elbowL: [-0.4, 0, 0] }),
    merge(torso(0.15, 0.75), L_LUNGE, { armR: [-0.35, 0.2, -0.2], elbowR: [-0.2, 0, 0], handR: [1.3, 0, 0], armL: [-0.45, -0.2, 0.2] }),
  ],
  whirlSpin: [
    merge(torso(-0.5, 0.2), L_WIDE, { armR: [-1.1, 0.6, -0.5], elbowR: [-0.6, 0, 0], armL: [-0.8, -0.5, 0.5] }),
    merge(torso(0.6, 0.3), L_LUNGE, { armR: [-1.1, -0.5, -0.4], elbowR: [-0.4, 0, 0], armL: [-0.8, 0.4, 0.4] }),
  ],
  extendPoke: [
    merge(torso(-0.4, 0.25), L_CROUCH, { armR: [-0.6, 0.4, -0.4], elbowR: [-0.9, 0, 0], armL: [-1.2, -0.3, 0.2] }),
    merge(torso(0.35, 0.42), L_LUNGE, { armR: [-1.45, 0.15, -0.1], elbowR: [-0.1, 0, 0], handR: [1.4, 0, 0], armL: [-1.3, -0.3, 0.2] }),
  ],
  airDive: [
    merge(torso(0, -0.25), L_AIR, { armR: [-2.5, 0.2, -0.2], elbowR: [-0.35, 0, 0], armL: [-2.3, -0.2, 0.2] }),
    merge(torso(0.1, 0.7), L_LUNGE, { armR: [-0.4, 0.2, -0.2], handR: [1.2, 0, 0], armL: [-0.5, -0.2, 0.2] }),
  ],
};

/**
 * Sonkong — Tề Thiên Như Ý Côn (inspired by Sun Wukong).
 * Mythic trickster sage built around real-time telescoping/thickening staff morphing,
 * 3D aerial acrobatics & pole-vaulting, multi-pose autonomous clones, and shape-shift decoys.
 */
export class LinhHau extends Player {
  lm: LinhHauModel;
  mfx: MythicFX;
  clones: MonkeyClone[] = [];
  thrown: ThrownStaff | null = null;
  cloudMesh: THREE.Group;

  /** Trickster Spirit (Linh Khí 0..100) */
  linhKhi = 40;

  /** Live staff morph state */
  private staffLen = 2.2;
  private staffRad = 1.0;
  private staffBias = 0.0;
  private staffRx = 1.15;
  private staffRy = 0.2;
  private staffRz = 0.45;
  private staffSpin = 0;
  private lastRingLen = 2.2;
  private tailWaveT = 0;
  private ultOpp: Target | null = null;

  constructor(g: Game) {
    super(g);
    this.lm = this.m as LinhHauModel;
    this.char = 'linhhau';
    this.maxHp = 260;
    this.hp = 260;
    this.walkSpeed = 8.0;
    this.runSpeed = 11.2;
    this.auraCols = [0xffcb3b, 0x2ee6a8];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'lh_trutroi', skl: 'lh_trutroi' };
    this.chargeTimes = { atk: 0.56, skl: 0.62 };
    this.hudSkills = LH_HUD_SKILLS;
    this.bladed = false;
    this.ultIntroT = 1.35;
    this.introQuote = 'Gậy Như Ý đã xuất vỏ — đừng chớp mắt kẻo mất dấu đấy!';
    this.winQuotes = [
      'Haha! Ba đầu sáu tay cũng chẳng theo kịp bước nhảy của ta đâu!',
      'Dài hay ngắn, thật hay giả — đoán trúng nổi mới là tài!',
      'Cân Đẩu Vân một cái là tới tận chân trời rồi, hẹn gặp lại nhé!',
    ];
    this.mfx = new MythicFX(g.fx);

    // Build Cân Đẩu Vân cloud platform attached under feet
    this.cloudMesh = this.mfx.makeCloud(1.05);
    this.cloudMesh.visible = false;
    this.cloudMesh.position.set(0, -0.18, 0);
    this.root.add(this.cloudMesh);

    // Pre-allocate up to 5 autonomous multi-pose clones
    const roles: CloneRole[] = ['vaultSlam', 'whirlSpin', 'extendPoke', 'airDive', 'whirlSpin'];
    for (let i = 0; i < MAX_CLONES; i++) {
      const cm = buildLinhHau(true);
      cm.rig.root.visible = false;
      cm.rig.root.userData.noGhost = true;
      g.scene.add(cm.rig.root);
      const clone: MonkeyClone = {
        model: cm,
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        yaw: 0,
        phase: i * 1.4,
        t: 0,
        life: 7.5,
        role: roles[i],
        atkT: 0,
        struck: false,
        staffLen: 2.2,
        staffRad: 1.0,
        staffSpin: 0,
        minion: {
          pos: new THREE.Vector3(),
          radius: 0.55,
          alive: false,
          owner: this,
          hit: (_by: Player, _dmg: number, dir: THREE.Vector3) => this.popClone(clone, dir),
        },
      };
      this.clones.push(clone);
    }
  }

  protected build(): HeroModel { return buildLinhHau(false); }
  protected trailColors(): number[] { return [0xffcb3b]; }
  override get theme(): FxTheme { return THEMES.linhhau ?? THEMES.naruto; }
  stance(s: number): Pose { return LH_ST[s] ?? LH_ST[1]; }
  override applyStyle(s: number) { this.style = s; }
  protected locoPose(phase: number, speed01: number): Pose { return lhLocomotion(phase, speed01); }
  updateSpirit() { /* Sonkong uses Morphing Staff, Clones & Cân Đẩu Vân */ }

  override get duelAttachments() { return { posed: [...staffNodes(this.lm.staff), this.cloudMesh] }; }

  get activeClones(): number {
    return this.clones.filter((c) => c.active).length;
  }

  override get resource(): Resource {
    const n = this.activeClones;
    return {
      v: Math.round(this.linhKhi),
      max: 100,
      label: n > 0 ? `Linh Khí · ${n} Phân Thân` : 'Linh Khí',
      color: this.linhKhi >= 60 ? '#2ee6a8' : '#ffcb3b',
      hot: this.linhKhi >= 80 || n >= 2,
    };
  }

  override get statusText(): string | null {
    const parts: string[] = [];
    if (this.activeClones > 0) parts.push(`${this.activeClones} Phân Thân đang hiệp chiến`);
    if (this.thrown) parts.push('Như Ý Côn đang xoay bay');
    if (this.cloudMesh.visible) parts.push('Cân Đẩu Vân');
    return parts.length ? parts.join(' · ') : null;
  }

  gainLinhKhi(v: number) {
    this.linhKhi = THREE.MathUtils.clamp(this.linhKhi + v, 0, 100);
  }

  override setVisible(v: boolean) {
    super.setVisible(v);
    if (!v) {
      this.despawnAllClones(false);
      this.clearThrown();
      this.cloudMesh.visible = false;
    }
  }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.linhKhi = 40;
    this.staffLen = 2.2;
    this.staffRad = 1.0;
    this.staffBias = 0;
    this.despawnAllClones(false);
    this.clearThrown();
    this.cloudMesh.visible = false;
    this.lm.staff.pivot.visible = true;
    applyStaffMorph(this.lm.staff, 2.2, 1.0, 0);
    this.mfx.clear();
  }

  private clearThrown() {
    if (this.thrown) {
      this.g.fx.scene.remove(this.thrown.mesh);
      this.thrown = null;
    }
    this.lm.staff.pivot.visible = true;
  }

  // ---------------- Attack & Skill Selection ----------------
  selectAttack(): string {
    const g = this.g;
    if (!this.grounded) {
      const id = LH_CHAINS.air[Math.min(this.airStep, 3)];
      this.airStep++;
      return id;
    }
    if (this.counterT > 0) {
      this.counterT = 0;
      return 'lh_vuon';
    }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.36 || this.sprinting) return 'lh_chong';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'lh_lat';
    if (this.target && this.chainStep === 0 && this.distTo(this.target) > 5.2 && this.distTo(this.target) < 11.5 && rel === 'fwd') {
      this.chainStep = 1;
      return 'lh_vuon';
    }
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = LH_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }

  selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'lh_candau';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'lh_nemcon';
    else {
      const r = this.intent();
      id = r === 'fwd' ? 'lh_vuondai' : r === 'back' ? 'lh_bienhoa' : 'lh_phanthans';
    }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['lh_phanthans', 'lh_vuondai', 'lh_bienhoa', 'lh_nemcon'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }

  // ---------------- Special Move Triggers & Shape-Shift Evasion ----------------
  protected override onDodgeStart() {
    if (this.linhKhi >= 18) {
      this.linhKhi -= 10;
      this.mfx.spawnClonePoof(this.pos, 0.8, 0xffcb3b);
      if (this.hostile && this.distTo(this.hostile) < 5.0) {
        this.mfx.spawnDecoyStatue(this.pos.clone(), this.yaw, 0.55);
      }
    }
  }

  protected override onIncomingHit(_dmg: number, _dir: THREE.Vector3, _big: boolean): IncomingVerdict {
    if (this.state === 'attack' && this.move?.special === 'tricksterMorph' && this.mt <= 0.34) {
      this.mfx.spawnDecoyStatue(this.pos.clone(), this.yaw, 0.85);
      this.mfx.spawnClonePoof(this.pos, 1.0, 0x2ee6a8);
      this.gainLinhKhi(22);
      const tgt = this.hostile;
      if (tgt) {
        const d = this.dirTo(tgt);
        this.pos.copy(tgt.pos).addScaledVector(d, 1.4).setY(tgt.pos.y + 3.2);
        this.yaw = Math.atan2(-d.x, -d.z);
        this.vel.set(0, -4, 0);
        this.grounded = false;
      }
      this.mt = Math.max(this.mt, 0.32);
      this.g.say2(this, 'Chém trúng cục đá rồi kìa!');
      return 'parry';
    }
    return 'none';
  }

  protected override moveStarted(mv: MoveDef) {
    if (mv.special === 'summonClones') {
      const count = this.linhKhi >= 50 ? 3 : 2;
      this.spawnClones(count, 8.5);
      this.mfx.spawnClonePoof(this.pos, 1.1, 0xffcb3b);
      this.g.say2(this, 'Biến! Xem các phân thân của ta đây!');
      audio.dash();
    } else if (mv.special === 'spawnFlankClone') {
      this.spawnClones(1, 5.5);
    } else if (mv.special === 'tricksterMorph') {
      this.mfx.spawnDecoyStatue(this.pos.clone(), this.yaw, 0.85);
      this.mfx.spawnClonePoof(this.pos, 0.95, 0xffcb3b);
      const tgt = this.hostile;
      if (tgt) {
        const d = this.dirTo(tgt);
        this.pos.copy(tgt.pos).addScaledVector(d, 1.3).setY(tgt.pos.y + 3.0);
        this.yaw = Math.atan2(-d.x, -d.z);
        this.grounded = false;
        this.vel.set(0, 1.5, 0);
      }
      audio.jump();
    } else if (mv.special === 'cloudSurf') {
      this.cloudMesh.visible = true;
      this.mfx.spawnClonePoof(this.pos, 0.9, 0xfff5d6);
      this.spawnClones(1, 6.0);
      audio.wind(1.2);
    }
  }

  protected override moveTick(mv: MoveDef, t: number, prevT: number, _dt: number) {
    if (mv.special === 'throwStaff' && prevT < 0.16 && t >= 0.16 && !this.thrown) {
      this.launchThrownStaff();
    }
    // Pole-vault upward launch during lh_chong
    if (mv.id === 'lh_chong' && prevT < 0.12 && t >= 0.12) {
      this.mfx.spawnStaffRing(this.pos.clone().setY(this.pos.y + 0.3), new THREE.Vector3(0, 1, 0), 0.9, 0xffcb3b);
      this.g.fx.dustPuff(this.pos, 8, 0xffe090);
    }
  }

  protected override onStrikeLanded(_e: Target, _d: number, _dir: THREE.Vector3, h?: HitDef) {
    this.gainLinhKhi(h?.sfx === 'huge' ? 14 : 7);
  }

  protected override hitFx(h: HitDef) {
    super.hitFx(h);
    const g = this.g;
    const fw = this.facing(_v);
    const reach = Math.max(2.0, this.staffLen * 0.65);
    const imp = this.pos.clone().addScaledVector(fw, reach).setY(this.pos.y + 1.15);

    if (h.vfx === 'staffExtend') {
      const tipPos = this.lm.staff.tip.getWorldPosition(_v2);
      this.mfx.spawnStaffRing(imp, fw, 0.95, 0xffcb3b, 0.38);
      this.mfx.spawnStaffRing(tipPos, fw, 0.75, 0x2ee6a8, 0.32);
      g.fx.dashLine(this.pos.clone().setY(this.pos.y + 1.15), tipPos, this.theme);
    } else if (h.vfx === 'staffSlam') {
      g.fx.ring(imp, 3.6, 0xffcb3b, 0.48);
      g.fx.dustPuff(imp, 14, 0xffe090);
      this.mfx.spawnDebris(imp, 9, 1.0, 0x5c4b37, 0xffcb3b);
    } else if (h.vfx === 'pillarImpact') {
      this.mfx.spawnPillarCrash(imp, 4.8, 0xffcb3b);
    } else if (h.vfx === 'staffWhirl') {
      g.fx.ring(this.pos, 2.5, 0xffcb3b, 0.28);
    } else if (h.vfx === 'vaultBurst') {
      g.fx.dustPuff(this.pos, 8, 0xffe090);
      g.fx.ring(this.pos, 2.1, 0x2ee6a8, 0.3);
    }
  }

  protected override updateTrails(act: boolean) {
    const sw = this.m.swords[0];
    if (!sw) return;
    const b = sw.base.getWorldPosition(_v), tp = sw.tip.getWorldPosition(_v2);
    this.trails[0]?.push(b, tp, act && !this.thrown);
  }

  // ---------------- Thrown Spinning Staff Boomerang (Phi Côn Hồi Toàn) ----------------
  private launchThrownStaff() {
    const fw = this.facing(_v);
    const pos = this.pos.clone().addScaledVector(fw, 1.2).setY(this.pos.y + 1.25);
    const grp = thrownStaffMesh();
    grp.position.copy(pos);
    this.g.fx.scene.add(grp);
    this.g.fx.duelVisual(grp, ['staff']);
    this.lm.staff.pivot.visible = false;
    this.thrown = {
      mesh: grp,
      pos,
      vel: fw.clone().multiplyScalar(25),
      t: 0,
      returning: false,
      hit: new Set(),
      done: false,
    };
    audio.swing(1.3);
  }

  private updateThrownStaff(dt: number) {
    const th = this.thrown;
    if (!th) return;
    const g = this.g;
    th.t += dt;
    th.mesh.rotation.y += dt * 32;

    if (!th.returning && th.t >= 0.42) {
      th.returning = true;
      th.hit.clear();
    }
    if (th.returning) {
      const target = this.center(_v);
      const toMe = target.sub(th.pos);
      const d = toMe.length();
      if (d < 1.25 || th.t > 1.45) {
        this.clearThrown();
        this.mfx.spawnStaffRing(this.center(), this.facing(), 0.75, 0xffcb3b, 0.25);
        return;
      }
      th.vel.lerp(toMe.normalize().multiplyScalar(28), Math.min(1, 14 * dt));
    } else if (this.hostile) {
      const toFoe = _v.copy(this.hostile.center()).sub(th.pos).normalize();
      th.vel.lerp(toFoe.multiplyScalar(25), Math.min(1, 5 * dt));
    }

    const nextPos = _v2.copy(th.pos).addScaledVector(th.vel, dt);
    if (g.interceptProjectile(th.pos, nextPos, { owner: this === g.player ? 'player' : 'enemy', shooter: this })) {
      th.returning = true;
    }
    th.pos.copy(nextPos);
    th.mesh.position.copy(th.pos);

    if (Math.random() < 0.85) {
      g.fx.glow.spawn(
        th.pos.x + rnd(-0.6, 0.6), th.pos.y + rnd(-0.2, 0.2), th.pos.z + rnd(-0.6, 0.6),
        0, rnd(0.5, 2.0), 0, 0.2, 0.08, Math.random() < 0.7 ? 0xffcb3b : 0x2ee6a8, 0, 2.2,
        { kind: P_STREAK, hdr: 2.3 },
      );
    }

    for (const f of this.foesNear(th.pos, 4)) {
      if (!f.alive || th.hit.has(f)) continue;
      if (th.pos.distanceTo(f.center()) < f.radius + 1.8) {
        th.hit.add(f);
        const dir = _d.copy(th.vel).setY(0).normalize();
        this.strike(f, 10, 4.5, 2.0, 'spin', dir, 'heavy', 0.04, 0.3, true);
        this.gainLinhKhi(6);
      }
    }
  }

  // ---------------- Autonomous Multi-Pose Clones ----------------
  private spawnClones(count: number, life: number) {
    const tgt = this.hostile;
    const center = tgt ? tgt.pos : this.pos.clone().addScaledVector(this.facing(), 3);
    const roles: CloneRole[] = ['vaultSlam', 'whirlSpin', 'extendPoke', 'airDive'];
    let spawned = 0;

    for (let i = 0; i < this.clones.length && spawned < count; i++) {
      const c = this.clones[i];
      if (c.active) continue;
      const ang = (i / Math.max(2, count)) * Math.PI * 2 + this.g.combatRandom() * 0.8;
      const dist = 2.6 + (i % 2) * 1.1;
      c.active = true;
      c.t = 0;
      c.life = life;
      c.atkT = 0.25 + spawned * 0.18;
      c.struck = false;
      c.role = roles[(i + Math.floor(this.g.time * 2)) % roles.length];
      c.pos.set(center.x + Math.sin(ang) * dist, this.floorAt(center) + (c.role === 'airDive' ? 2.8 : 0), center.z + Math.cos(ang) * dist);
      c.yaw = Math.atan2(center.x - c.pos.x, center.z - c.pos.z);
      c.vel.set(0, 0, 0);
      c.staffLen = 2.2;
      c.staffRad = 1.0;
      c.staffSpin = 0;
      c.model.rig.root.position.copy(c.pos);
      c.model.rig.root.rotation.y = c.yaw;
      c.model.rig.root.visible = true;
      c.minion.alive = true;
      c.minion.pos.copy(c.pos);
      if (!this.minions.includes(c.minion)) this.minions.push(c.minion);
      this.mfx.spawnClonePoof(c.pos, 0.85, 0xffcb3b);
      spawned++;
    }
  }

  private popClone(c: MonkeyClone, _dir?: THREE.Vector3) {
    if (!c.active) return;
    c.active = false;
    c.minion.alive = false;
    c.model.rig.root.visible = false;
    this.mfx.spawnClonePoof(c.pos, 0.95, 0xffcb3b);
    // Retaliation burst if enemy destroys decoy close up
    const tgt = this.hostile;
    if (tgt && tgt.pos.distanceTo(c.pos) < 2.6) {
      this.g.fx.ring(c.pos, 2.2, 0xffcb3b, 0.3);
    }
  }

  private despawnAllClones(poof = true) {
    for (const c of this.clones) {
      if (c.active && poof) this.mfx.spawnClonePoof(c.pos, 0.75, 0xffcb3b);
      c.active = false;
      c.minion.alive = false;
      c.model.rig.root.visible = false;
    }
    this.minions.length = 0;
  }

  private updateClones(dt: number) {
    const tgt = this.hostile;
    for (const c of this.clones) {
      if (!c.active) continue;
      c.t += dt;
      if (c.t >= c.life) {
        this.popClone(c);
        continue;
      }
      const rig = c.model.rig;
      const floorY = this.floorAt(c.pos);

      if (tgt && tgt.alive) {
        const toFoe = _v.copy(tgt.pos).sub(c.pos);
        const dist = Math.hypot(toFoe.x, toFoe.z);
        c.yaw = Math.atan2(toFoe.x, toFoe.z);

        // Role-specific independent movement, pose, and staff morphing!
        const atkPeriod = this.linhKhi >= 60 ? 1.15 : 1.45;
        const cycle = c.t < 0.25 ? 0.99 : (c.t - 0.25 + c.atkT * 0.2) % atkPeriod;
        const attacking = c.t >= 0.25 && cycle < 0.55;

        if (!attacking) {
          const idealD = c.role === 'extendPoke' ? 4.8 : 2.1;
          const moveDir = dist > idealD + 0.5 ? 1 : dist < idealD - 0.6 ? -0.6 : 0;
          const strafeSign = c.phase % 2 > 1 ? 1 : -1;
          const nx = toFoe.x / Math.max(0.1, dist), nz = toFoe.z / Math.max(0.1, dist);
          const sx = -nz * strafeSign, sz = nx * strafeSign;
          c.pos.x += (nx * moveDir * 7.8 + sx * 4.2) * dt;
          c.pos.z += (nz * moveDir * 7.8 + sz * 4.2) * dt;
          c.pos.y += (floorY - c.pos.y) * Math.min(1, 10 * dt);
          c.phase += dt * 11;
          rig.setTarget(lhLocomotion(c.phase, 0.85));
          c.staffLen += (2.1 - c.staffLen) * Math.min(1, 10 * dt);
          c.staffRad += (1.0 - c.staffRad) * Math.min(1, 10 * dt);
          c.model.staff.pivot.rotation.set(1.2, 0.2, 0.45);
          c.struck = false;
        } else {
          const p0 = CLONE_POSES[c.role][0];
          const p1 = CLONE_POSES[c.role][1];
          const hitPhase = cycle > 0.24;
          rig.setTarget(hitPhase ? p1 : p0);

          if (c.role === 'vaultSlam') {
            c.pos.y = floorY + Math.sin((cycle / 0.55) * Math.PI) * 2.4;
            c.staffLen += ((hitPhase ? 4.4 : 2.2) - c.staffLen) * Math.min(1, 16 * dt);
            c.model.staff.pivot.rotation.set(1.5, 0, 0);
          } else if (c.role === 'whirlSpin') {
            c.staffSpin += 26 * dt;
            c.staffLen += (3.6 - c.staffLen) * Math.min(1, 14 * dt);
            c.model.staff.pivot.rotation.set(1.55, c.staffSpin, 1.2);
          } else if (c.role === 'extendPoke') {
            const targetLen = hitPhase ? 5.8 : 1.9;
            c.staffLen += (targetLen - c.staffLen) * Math.min(1, 20 * dt);
            c.model.staff.pivot.rotation.set(1.57, 0, 0);
          } else {
            c.pos.y = floorY + Math.max(0, (1 - cycle / 0.4) * 2.8);
            c.staffLen += (4.6 - c.staffLen) * Math.min(1, 14 * dt);
            c.model.staff.pivot.rotation.set(1.5, 0, 0);
          }

          if (hitPhase && !c.struck) {
            c.struck = true;
            const reach = c.role === 'extendPoke' ? 6.2 : 3.4;
            if (c.role === 'extendPoke') {
              this.mfx.spawnStaffRing(c.pos.clone().setY(c.pos.y + 1.1), new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw)), 0.7, 0xffcb3b);
            }
            if (dist <= reach + tgt.radius && Math.abs(tgt.pos.y - c.pos.y) < 3.0) {
              const dir = _d.copy(toFoe).setY(0).normalize();
              this.strike(tgt, 5.5, 2.2, c.role === 'vaultSlam' ? 2.5 : 0, c.role === 'whirlSpin' ? 'spin' : 'light', dir, 'light', 0.015, 0.12);
              this.gainLinhKhi(4);
            }
          }
        }
      } else {
        rig.setTarget(LH_ST[1]);
      }

      applyStaffMorph(c.model.staff, c.staffLen, c.staffRad, c.role === 'extendPoke' ? 0.85 : 0.25);
      rig.root.position.copy(c.pos);
      rig.root.rotation.y = c.yaw;
      rig.update(dt, 18);
      c.minion.pos.copy(c.pos);
      // Animate clone tail & ribbons
      const tw = Math.sin(this.g.time * 9 + c.phase) * 0.25;
      c.model.tailSegs.forEach((s, idx) => s.rotation.set(0.2 + idx * 0.08, tw, 0));
    }
  }

  // ---------------- Per-Frame Staff Morphing, Tail & Cloud ----------------
  protected override postUpdate(dt: number) {
    const g = this.g;
    this.mfx.update(dt);
    this.updateThrownStaff(dt);
    this.updateClones(dt);

    // Determine target staff morph configuration
    let cfg = LH_STAFF_MORPH._idle1;
    let morphBlend = 0;
    if (this.state === 'attack' && this.move && LH_STAFF_MORPH[this.move.id]) {
      cfg = LH_STAFF_MORPH[this.move.id];
      const peak = cfg.peakT ?? this.move.dur * 0.42;
      morphBlend = THREE.MathUtils.clamp(this.mt / Math.max(0.05, peak), 0, 1);
      if (this.mt > peak + 0.16) {
        const ret = THREE.MathUtils.clamp((this.mt - (peak + 0.16)) / Math.max(0.1, this.move.dur - peak - 0.16), 0, 1);
        morphBlend = 1 - ret * 0.7;
      }
    } else if (this.state === 'move') {
      const spd = Math.hypot(this.vel.x, this.vel.z);
      cfg = spd > 1.2 ? LH_STAFF_MORPH._run : this.style === 0 ? LH_STAFF_MORPH._idle0 : LH_STAFF_MORPH._idle1;
      morphBlend = 1;
    }

    if (this.state === 'ult') this.haki = 0;
    if (this.state !== 'ult') {
      const wantLen = THREE.MathUtils.lerp(cfg.len0, cfg.len1, morphBlend);
      const wantRad = THREE.MathUtils.lerp(cfg.rad0 ?? 1.0, cfg.rad1 ?? 1.0, morphBlend);
      const wantBias = (cfg.bias ?? 0) * morphBlend;
      const rate = 22;
      const k = 1 - Math.exp(-rate * dt);

      const prevLen = this.staffLen;
      this.staffLen += (wantLen - this.staffLen) * k;
      this.staffRad += (wantRad - this.staffRad) * k;
      this.staffBias += (wantBias - this.staffBias) * k;
      this.staffRx += (cfg.rx - this.staffRx) * k;
      this.staffRy += (cfg.ry - this.staffRy) * k;
      this.staffRz += (cfg.rz - this.staffRz) * k;
      if (cfg.spin) this.staffSpin += cfg.spin * dt;
      else {
        const nearest = Math.round(this.staffSpin / (Math.PI * 2)) * Math.PI * 2;
        this.staffSpin += (nearest - this.staffSpin) * Math.min(1, 12 * dt);
      }

      // Spawn golden morph ring when staff suddenly elongates!
      if (this.staffLen - prevLen > 12 * dt && Math.abs(this.staffLen - this.lastRingLen) > 1.1) {
        this.lastRingLen = this.staffLen;
        this.mfx.spawnStaffRing(this.center(), this.facing(), 0.7 * this.staffRad, 0xffcb3b, 0.28);
      }
      if (Math.abs(this.staffLen - 2.2) < 0.3) this.lastRingLen = 2.2;
    }

    applyStaffMorph(this.lm.staff, this.staffLen, this.staffRad, this.staffBias);
    this.lm.staff.pivot.rotation.set(this.staffRx, this.staffRy + this.staffSpin, this.staffRz);

    // Hide Cân Đẩu Vân cloud once back on ground outside ult/cloudSurf
    if (this.state !== 'ult' && this.move?.special !== 'cloudSurf') {
      this.cloudMesh.visible = false;
    }
    if (this.cloudMesh.visible) {
      this.cloudMesh.rotation.y += dt * 2.2;
      const auraMat = this.cloudMesh.userData.auraMat as THREE.ShaderMaterial | undefined;
      if (auraMat) auraMat.uniforms.uTime.value += dt;
    }

    // Articulated tail, scarf, and circlet ribbons whip dynamically with speed & acrobatics
    const spd = Math.hypot(this.vel.x, this.vel.z);
    this.tailWaveT += dt * (4.5 + spd * 0.9);
    this.lm.tailSegs.forEach((seg, idx) => {
      seg.rotation.x = 0.24 + idx * 0.11 + Math.sin(this.tailWaveT - idx * 0.6) * 0.16;
      seg.rotation.y = Math.cos(this.tailWaveT * 0.8 - idx * 0.5) * (0.18 + spd * 0.02);
    });
    const ribSwing = 0.15 + Math.min(0.65, spd * 0.055);
    this.lm.ribbonL.rotation.x = ribSwing + Math.sin(g.time * 7) * 0.12;
    this.lm.ribbonR.rotation.x = ribSwing + Math.cos(g.time * 7) * 0.12;
    this.lm.scarf.rotation.x = ribSwing * 0.9;
  }

  // ---------------- Ōgi: Đại Thánh Hàng Ma · Vạn Quân Như Ý Trụ ----------------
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
    this.applyStyle(3);
    const o = this.cinematicTarget();
    this.ultOpp = o;
    if (o && o.state !== 'ult') o.frozen = true;
    if (o) {
      const d = this.dirTo(o);
      this.yaw = Math.atan2(d.x, d.z);
    }
    this.cloudMesh.visible = true;
    g.callout(...ULTIMATES.linhhau, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Đại Thánh Hàng Ma. Vạn Quân Như Ý Trụ!');
    g.cineShot('mult', this);
    g.say2(this, 'Đủ trò biến hóa rồi — xem gậy Như Ý phá nát bầu trời đây!');
    audio.gong();
    g.flash(0.5);
    g.fx.runeCircle(() => this.pos, 2.0, 0xffcb3b, 4.5);
    this.mfx.spawnClonePoof(this.pos, 1.3, 0xffcb3b);
    this.spawnClones(5, 4.5);
  }

  override updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT;
    const o = this.ultOpp;
    const T1 = 1.35, T2 = 3.05, T3 = 4.45;
    let pose: Pose = LH_ST[3];

    if (t < T1) {
      this.pos.y = this.ultBaseY + Math.min(1.6, t * 1.4);
      this.staffLen = 2.2; this.staffRad = 1.1; this.staffBias = 0;
      this.staffSpin += 20 * dt;
      this.staffRx = 1.5; this.staffRy = 0; this.staffRz = 0.8;
      if (Math.random() < 0.7) g.fx.aura(this.pos, Math.random() < 0.65 ? 0xffcb3b : 0x2ee6a8, 2.3);
      if (t > 1.15 && !this.fired.has('u1')) {
        this.fired.add('u1');
        g.cineShot('rush', this);
      }
    } else if (t < T2) {
      // 5-Clone multi-angle blitz while Sonkong surfs overhead on Cân Đẩu Vân!
      const u = (t - T1) / (T2 - T1);
      const pivot = o ? o.pos : this.pos;
      const orbitA = u * Math.PI * 3.5;
      this.pos.set(pivot.x + Math.sin(orbitA) * 3.4, this.ultBaseY + 2.4 + Math.sin(u * Math.PI) * 1.2, pivot.z + Math.cos(orbitA) * 3.4);
      this.yaw = Math.atan2(pivot.x - this.pos.x, pivot.z - this.pos.z);

      this.staffLen = 4.5 + Math.sin(u * Math.PI * 6) * 1.5;
      this.staffRad = 1.4;
      this.staffBias = 0.7;
      this.staffSpin += 28 * dt;
      this.staffRx = 1.5; this.staffRy = 0; this.staffRz = 0.4;
      pose = merge(torso(0.3, 0.35), L_AIR, { armR: [-1.2, 0.3, -0.3], armL: [-1.1, -0.3, 0.3] });

      const stepIdx = Math.floor(u * 6);
      if (stepIdx >= this.ultIdx && this.ultIdx < 6) {
        this.ultIdx++;
        this.mfx.spawnStaffRing(pivot.clone().setY(pivot.y + 1.2), new THREE.Vector3(Math.sin(orbitA), 0, Math.cos(orbitA)), 1.6, 0xffcb3b);
        g.fx.slash(pivot, this.yaw, { roll: (stepIdx % 2 ? 0.5 : -0.5), a0: -135, a1: 135, r: 3.4, w: 1.2 }, 1.2, 1, { power: 0.9, theme: this.theme });
        audio.martialHit('heavy');
        for (const f of this.foesNear(pivot, 5)) {
          if (f.alive && Math.hypot(f.pos.x - pivot.x, f.pos.z - pivot.z) < 5.5) {
            this.strike(f, 6.5, 0.5, 1.8, 'spin', this.dirTo(f), 'heavy', 0.02, 0.25);
          }
        }
      }
    } else if (t < T3) {
      // Ascend high and crash the 18-meter Titan Sky-Pillar (Vạn Quân Như Ý Trụ) onto the arena!
      const u = (t - T2) / (T3 - T2);
      const pivot = o ? o.pos : this.pos;
      if (u < 0.48) {
        const upK = u / 0.48;
        this.pos.y = this.ultBaseY + 2.5 + upK * 4.8;
        this.staffLen = THREE.MathUtils.lerp(4.5, 17.5, upK);
        this.staffRad = THREE.MathUtils.lerp(1.4, 4.6, upK);
        this.staffBias = 0.85;
        this.staffRx = 1.5; this.staffRy = 0; this.staffRz = 0;
        this.staffSpin = 0;
        pose = merge(torso(0, -0.4), L_TUCK, { armR: [-2.85, 0.2, -0.2], armL: [-2.75, -0.2, 0.2] });
        if (!this.fired.has('sky')) {
          this.fired.add('sky');
          g.cineShot('slam', this);
          this.mfx.spawnStaffRing(this.pos, new THREE.Vector3(0, 1, 0), 3.2, 0xffcb3b, 0.5);
          audio.charge();
        }
      } else if (u < 0.62) {
        const fallK = (u - 0.48) / 0.14;
        this.pos.y = this.ultBaseY + (1 - fallK) * 7.2;
        this.staffLen = 17.5;
        this.staffRad = 4.6;
        this.staffBias = 0.88;
        pose = merge(torso(0.2, 0.85), L_LUNGE, { armR: [-0.35, 0.2, -0.2], handR: [1.3, 0, 0], armL: [-0.45, -0.2, 0.2] });
      } else {
        this.pos.y = this.ultBaseY;
        this.cloudMesh.visible = false;
        const fw = this.facing(_v);
        const impact = this.pos.clone().addScaledVector(fw, 3.0).setY(this.ultBaseY);
        pose = merge(torso(0.2, 0.85), L_LUNGE, { armR: [-0.35, 0.2, -0.2], handR: [1.3, 0, 0], armL: [-0.45, -0.2, 0.2] });
        if (!this.fired.has('crush')) {
          this.fired.add('crush');
          this.despawnAllClones(true);
          this.mfx.spawnPillarCrash(impact, 7.5, 0xffcb3b);
          this.mfx.spawnSpaceRift(impact, this.yaw, 13.0, Math.PI / 2, 0xffcb3b, 0x2ee6a8, 1.2);
          g.post.shockAt(impact.clone().setY(impact.y + 1.0), 1.5, 2.0, 0.95);
          g.shake(1.3);
          g.flash(0.9);
          audio.gong();
          audio.hit('huge');
          for (const f of this.foesNear(pivot, 8)) {
            if (f.alive && Math.hypot(f.pos.x - impact.x, f.pos.z - impact.z) < 11.5) {
              this.strike(f, 45, 13.5, 7.5, 'slam', this.dirTo(f), 'huge', 0.16, 1.25);
            }
          }
          if (o && o.state !== 'ult') o.frozen = false;
          this.gainLinhKhi(40);
        }
        // Shrink staff smoothly back down after impact
        const rec = (u - 0.62) / 0.38;
        this.staffLen = THREE.MathUtils.lerp(17.5, 2.4, rec);
        this.staffRad = THREE.MathUtils.lerp(4.6, 1.0, rec);
      }
    } else {
      this.pos.y = this.ultBaseY;
      this.cloudMesh.visible = false;
      this.staffLen = 2.2;
      this.staffRad = 1.0;
      this.staffBias = 0;
      this.state = 'move';
      this.ultOpp = null;
      this.applyStyle(3);
      return LH_ST[3];
    }
    return pose;
  }
}
