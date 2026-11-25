import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildThor, buildMjolnirMesh, type ThorModel } from './thorModel';
import { TRST, TR_CHAINS, TR_COST, TR_HUD_SKILLS, TR_CHARGE, thorLocomotion } from './thorMoves';
import type { HitDef, MoveDef } from './moves';
import { THEMES, P_EMBER, P_STREAK, rnd, type FxTheme } from './fx';
import { merge, torso, L_AIR } from './poses';
import type { Pose } from './rig';
import { CinematicHold, holdable } from './fighterUtil';
import { characterAudio } from './audio';
const audio = characterAudio('thor');

const _v = new THREE.Vector3();
const _c = new THREE.Vector3();
const BLUE = 0x38b6ff;
const GOLD = 0xffd860;
const WHITE = 0xffffff;

interface StormWave {
  c: THREE.Vector3;
  r: number;
  maxR: number;
  speed: number;
  hit: Set<Target>;
  dmg: number;
  kb: number;
  up: number;
  col: number;
}

interface StormZone {
  pos: THREE.Vector3;
  r: number;
  t: number;
  maxT: number;
  zapT: number;
  mesh: THREE.Object3D | null;
}

interface ThrownHammer {
  active: boolean;
  phase: 'out' | 'hover' | 'back';
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  t: number;
  hitOut: Set<Target>;
  hitBack: Set<Target>;
  mesh: THREE.Group;
  mat: THREE.MeshToonMaterial;
}

/**
 * Thor — Lôi Đế, Chiến Thần Sấm Sét.
 *  - Physical vs Lightning Distinction: uncharged blows emphasize sheer crushing hammer weight, ground craters and debris;
 *    charged blows (Storm >= 50) unleash branching high-voltage arcs; at 100 he enters CUỒNG NỘ SẤM SÉT (Storm Rage).
 *  - Mjölnir Throw & Steered Return: thrown hammer punches through foes, hovers in a storm vortex, and curves back
 *    to Thor's live position so his movement steers the return trajectory.
 */
export class Thor extends Player {
  tm: ThorModel;
  /** Storm Charge (0..100) */
  storm = 0;
  rage = { on: false, t: 0 };
  private lastActT = -9;
  private lastHp = 315;
  private defyHp = 315;
  private baseWalk = 6.8;
  private baseRun = 9.5;
  waves: StormWave[] = [];
  stormZones: StormZone[] = [];
  thrown: ThrownHammer;
  private ultHold = new CinematicHold();
  private ult = { ctr: new THREE.Vector3(), pass: -1, stage: 0 };

  constructor(g: Game) {
    super(g);
    this.tm = this.m as ThorModel;
    this.char = 'thor';
    this.maxHp = 315;
    this.hp = 315;
    this.lastHp = 315;
    this.walkSpeed = this.baseWalk;
    this.runSpeed = this.baseRun;
    this.radius = 0.64;
    this.height = 2.38;
    this.auraCols = [BLUE, GOLD];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'tr_chan_dia', skl: 'tr_cuong_phong' };
    this.chargeTimes = { atk: 0.55, skl: 0.6 };
    this.hudSkills = TR_HUD_SKILLS;
    this.bladed = false;
    this.hurtDur = 0.33;
    this.introQuote = 'Sấm sét của Asgard đang gầm vang — ngươi có trụ nổi một búa của ta không?!';
    this.winQuotes = [
      'Một trận chiến xứng đáng! Nhưng chưa ai chịu nổi Mjölnir khi bão tố thức tỉnh.',
      'Ngươi nghe thấy tiếng sấm khi búa đã giáng xuống thì đã quá muộn rồi!',
      'Cửu Giới rung chuyển dưới từng bước chân của Lôi Đế!',
    ];

    const hm = buildMjolnirMesh();
    hm.group.visible = false;
    hm.group.userData.noGhost = true;
    g.scene.add(hm.group);
    this.thrown = {
      active: false,
      phase: 'out',
      pos: new THREE.Vector3(),
      dir: new THREE.Vector3(0, 0, 1),
      t: 0,
      hitOut: new Set(),
      hitBack: new Set(),
      mesh: hm.group,
      mat: hm.mat,
    };
  }

  protected build(): HeroModel {
    return buildThor();
  }
  protected trailColors(): number[] {
    return [BLUE, GOLD];
  }
  stance(s: number): Pose {
    return TRST[s] ?? TRST[1];
  }
  protected locoPose(phase: number, speed01: number): Pose {
    return thorLocomotion(phase, speed01);
  }
  protected chargePose(): Pose {
    return TR_CHARGE;
  }
  override updateSpirit() {
    /* Mjölnir is in gripR */
  }
  override applyStyle(s: number, force = false) {
    if (s === this.style && !force) return;
    this.style = s;
  }
  override get theme(): FxTheme {
    return this.rage.on ? THEMES.thorRage : THEMES.thor;
  }
  override setVisible(v: boolean) {
    this.root.visible = v;
    this.m.spirit.visible = false;
    if (!v) this.clearAll();
  }

  override get resource(): Resource {
    return {
      v: this.storm,
      max: 100,
      label: this.rage.on
        ? 'CUỒNG NỘ SẤM SÉT · LÔI ĐẾ'
        : this.storm >= 50
          ? 'STORM CHARGE · TÍCH ĐIỆN CAO ÁP'
          : 'STORM CHARGE · ĐIỆN NĂNG',
      color: this.rage.on ? '#ffe066' : this.storm >= 50 ? '#62dcff' : '#38b6ff',
      hot: this.rage.on,
    };
  }

  override get statusText(): string | null {
    if (this.rage.on) {
      return `Cuồng Nộ Sấm Sét (${Math.max(0, Math.ceil(this.storm / 9))}s) — tốc độ, phạm vi và sát thương tăng mạnh; mỗi đòn nặng giáng Thiên Lôi`;
    }
    if (this.thrown.active) {
      return 'Mjölnir đang bay — di chuyển ngang để điều hướng quỹ đạo búa quay về xuyên lưng đối thủ!';
    }
    if (this.storm >= 50) {
      return 'Mjölnir đã tích điện cao áp: mọi đòn kết thúc phóng hồ quang điện lan — đạt 100 để mở Cuồng Nộ Sấm Sét';
    }
    return null;
  }

  protected override moveSpeedMult(): number {
    return this.rage.on ? 1.18 : 1;
  }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.clearAll();
    this.storm = 0;
    this.lastHp = this.hp;
    this.lastActT = this.g.time;
    this.endRage(true);
  }

  private clearAll() {
    this.thrown.active = false;
    this.thrown.mesh.visible = false;
    this.thrown.hitOut.clear();
    this.thrown.hitBack.clear();
    this.tm.hammer.visible = true;
    this.waves.length = 0;
    for (const z of this.stormZones) {
      if (z.mesh) this.g.fx.expireTimed(z.mesh);
    }
    this.stormZones.length = 0;
    this.ultHold.clear();
  }

  gainStorm(amount: number) {
    this.lastActT = this.g.time;
    if (this.rage.on) {
      this.storm = Math.min(100, this.storm + amount * 0.5);
      return;
    }
    this.storm = Math.min(100, Math.max(0, this.storm + amount));
    if (this.storm >= 100) this.startRage();
  }

  private startRage() {
    const g = this.g;
    if (this.rage.on) return;
    this.rage.on = true;
    this.rage.t = 0;
    this.storm = 100;
    this.walkSpeed = this.baseWalk * 1.16;
    this.runSpeed = this.baseRun * 1.18;
    g.callout(
      'CUỒNG NỘ SẤM SÉT!',
      'Thiên lôi giáng xuống Mjölnir — tốc độ, sức công phá và phạm vi sấm sét bùng nổ',
      'perfect',
      this === g.player ? 'p' : 'b',
    );
    audio.thunder();
    audio.boom();
    g.flash(0.5);
    g.shake(0.8);
    g.slowmo(0.35, 0.38);
    g.post.impactFrame(0.07, BLUE);
    g.fx.lightning(this.pos, 15, BLUE);
    g.fx.norse.divinePillar(this.pos, 1.5, 14, 0.7, BLUE, GOLD);
    g.fx.norse.runeSeal(this.pos, 4.2, BLUE, GOLD, 1.1);
    g.fx.ring(this.pos, 6.5, BLUE, 0.55, 0.1);
    g.fx.ring(this.pos, 4.0, GOLD, 0.45, 0.12);
    g.world.deform(this.pos.x, this.pos.z, 3.2, 0.28, 5, 'dent');
    this.addWave(this.pos, 7.5, 19, 0, 0, 0, BLUE);
  }

  private endRage(silent = false) {
    if (!this.rage.on && !silent) return;
    this.rage.on = false;
    this.walkSpeed = this.baseWalk;
    this.runSpeed = this.baseRun;
    if (!silent) {
      this.g.fx.ring(this.pos, 3.8, BLUE, 0.38, 0.1);
      this.g.callout('BÃO SÉT LẮNG XUỐNG', 'Điện năng trở về trạng thái tích tụ', 'skill', this === this.g.player ? 'p' : 'b');
    }
    this.storm = 0;
  }

  private addWave(c: THREE.Vector3, maxR: number, speed: number, dmg: number, kb: number, up: number, col: number) {
    this.waves.push({
      c: this.groundPoint(c.clone()),
      r: 0.6,
      maxR,
      speed,
      hit: new Set(),
      dmg,
      kb,
      up,
      col,
    });
  }

  private updateWaves(dt: number) {
    const g = this.g;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.r += w.speed * dt;
      if (w.r >= w.maxR) {
        this.waves.splice(i, 1);
        continue;
      }
      const n = Math.ceil((w.r * 3.0 * dt * 60) / 4) + 5;
      for (let k = 0; k < n; k++) {
        const a = rnd(0, Math.PI * 2);
        g.fx.glow.spawn(
          w.c.x + Math.cos(a) * w.r,
          w.c.y + 0.12,
          w.c.z + Math.sin(a) * w.r,
          Math.cos(a) * 1.8,
          rnd(1.5, 4.2),
          Math.sin(a) * 1.8,
          0.36,
          rnd(0.08, 0.15),
          k % 3 === 0 ? GOLD : w.col,
          2,
          1,
          { kind: P_EMBER, hdr: 2.6 },
        );
      }
      if (w.dmg <= 0) continue;
      for (const e of this.foesNear(w.c, 3)) {
        if (!e.alive || w.hit.has(e) || e.state === 'ult') continue;
        const dx = e.pos.x - w.c.x;
        const dz = e.pos.z - w.c.z;
        const d = Math.hypot(dx, dz);
        if (Math.abs(d - w.r) > 1.35 + e.radius * 0.6) continue;
        if (e.pos.y - this.floorAt(e.pos) > 1.4) continue;
        if (e instanceof Player && e.state === 'dodge' && e.st < 0.25) continue;
        w.hit.add(e);
        this.strike(e, w.dmg, w.kb, w.up, 'knock', _v.set(dx, 0, dz).normalize().clone(), 'heavy', 0.05, 0.35, true);
      }
    }
  }

  private spawnStormZone(at: THREE.Vector3, radius = 3.6, life = 5.0) {
    const g = this.g;
    const gp = this.groundPoint(at.clone());
    if (this.stormZones.length >= 2) {
      const old = this.stormZones.shift()!;
      if (old.mesh) g.fx.expireTimed(old.mesh);
    }
    const mesh = g.fx.norse.stormField(gp, radius, life, BLUE, GOLD);
    this.stormZones.push({ pos: gp, r: radius, t: 0, maxT: life, zapT: 0.45, mesh });
  }

  private launchHammer() {
    const g = this.g;
    const o = this.hostile;
    const H = this.thrown;
    if (H.active) {
      if (H.phase !== 'back') {
        H.phase = 'back';
        H.t = 0;
        g.fx.ring(H.pos, 2.0, BLUE, 0.3, 0.1);
      }
      return;
    }
    H.active = true;
    H.phase = 'out';
    H.t = 0;
    H.hitOut.clear();
    H.hitBack.clear();
    this.tm.hammer.visible = false;
    const fw = this.facing(new THREE.Vector3());
    H.pos.copy(this.pos).addScaledVector(fw, 1.0);
    H.pos.y = this.pos.y + 1.25;
    if (o && o.alive) {
      const aim = o.center(new THREE.Vector3()).sub(H.pos);
      aim.y = Math.max(-0.1, Math.min(0.1, aim.y));
      H.dir.copy(aim.normalize());
    } else {
      H.dir.copy(fw);
    }
    H.mesh.position.copy(H.pos);
    H.mesh.visible = true;
    g.fx.ring(H.pos, 1.8, BLUE, 0.3, 0, true);
    audio.swing(1.5);
  }

  private updateThrownHammer(dt: number) {
    const H = this.thrown;
    if (!H.active) return;
    const g = this.g;
    H.t += dt;
    H.mesh.rotation.x += dt * 28;
    H.mesh.rotation.y = Math.atan2(H.dir.x, H.dir.z);

    if (Math.random() < dt * 50) {
      g.fx.glow.spawn(
        H.pos.x + rnd(-0.3, 0.3),
        H.pos.y + rnd(-0.2, 0.2),
        H.pos.z + rnd(-0.3, 0.3),
        -H.dir.x * 3,
        rnd(-0.5, 2),
        -H.dir.z * 3,
        0.3,
        0.1,
        Math.random() < 0.6 ? BLUE : GOLD,
        0,
        1.5,
        { kind: P_STREAK, hdr: 2.8 },
      );
    }

    if (H.phase === 'out') {
      H.pos.addScaledVector(H.dir, 23 * dt);
      for (const e of this.foesNear(H.pos, 2.2)) {
        if (!e.alive || H.hitOut.has(e) || e.state === 'ult') continue;
        if (Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z) > 1.55 + e.radius) continue;
        if (e instanceof Player && e.state === 'dodge' && e.st < 0.25) continue;
        H.hitOut.add(e);
        if (this.strike(e, 14, 7, 3.5, 'heavy', H.dir.clone(), 'huge', 0.07, 0.45, true)) {
          g.fx.sparks(e.center(_c), 16, BLUE, 11, 0.08);
          g.fx.bolt(H.pos, e.center(_c).clone().setY(e.pos.y + 2.4), BLUE, 0.2, 0.4, 0.06, true);
          this.gainStorm(12);
        }
      }
      if (H.t >= 0.42) {
        H.phase = 'hover';
        H.t = 0;
        g.fx.ring(H.pos, 2.5, BLUE, 0.35, 0.1);
        audio.thunder();
      }
    } else if (H.phase === 'hover') {
      if (Math.random() < dt * 25) {
        g.fx.bolt(
          H.pos,
          H.pos.clone().add(_v.set(rnd(-2.2, 2.2), rnd(-1, 1.5), rnd(-2.2, 2.2))),
          BLUE,
          0.16,
          0.35,
          0.05,
          false,
        );
      }
      if (H.t >= 0.28) {
        H.phase = 'back';
        H.t = 0;
      }
    } else {
      // Returning to Thor's live hand position — moving sideways curves the return arc!
      const handPos = this.center(new THREE.Vector3());
      const toHand = handPos.clone().sub(H.pos);
      const dist = toHand.length();
      if (dist > 0.05) toHand.divideScalar(dist);
      H.dir.lerp(toHand, Math.min(1, dt * 14)).normalize();
      H.pos.addScaledVector(H.dir, 27 * dt);

      for (const e of this.foesNear(H.pos, 2.2)) {
        if (!e.alive || H.hitBack.has(e) || e.state === 'ult') continue;
        if (Math.hypot(e.pos.x - H.pos.x, e.pos.z - H.pos.z) > 1.55 + e.radius) continue;
        if (e instanceof Player && e.state === 'dodge' && e.st < 0.25) continue;
        H.hitBack.add(e);
        if (this.strike(e, 12, 6, 4.5, 'launch', H.dir.clone(), 'huge', 0.07, 0.4, true)) {
          g.fx.sparks(e.center(_c), 14, GOLD, 10, 0.08);
          this.gainStorm(10);
        }
      }

      if (dist < 1.15 || H.t > 0.95) {
        H.active = false;
        H.mesh.visible = false;
        this.tm.hammer.visible = true;
        g.fx.ring(this.pos, 2.0, GOLD, 0.28, 0.1);
        g.shake(0.22);
        audio.hit('heavy');
        this.gainStorm(8);
      }
    }
    H.mesh.position.copy(H.pos);
  }

  protected override dodgePose(back: boolean, _k: number): Pose {
    return back ? merge(torso(0, -0.25), TRST[2]) : merge(torso(0, 0.55), TRST[1]);
  }
  protected override onDodgeStart() {
    this.g.fx.dustPuff(this.pos, 7, 0x7a6858, 1.3);
    this.g.fx.ring(this.pos, 1.9, BLUE, 0.26, 0.08);
    if (this.storm >= 50 || this.rage.on) {
      this.g.fx.bolt(this.pos.clone().setY(this.pos.y + 1), this.pos.clone().addScaledVector(this.dodgeDir, 2.5).setY(this.pos.y + 1), BLUE, 0.2, 0.4, 0.06, true);
    }
  }
  protected override onDodgeTick(dt: number) {
    this.ghostT -= dt;
    if (this.ghostT <= 0) {
      this.ghostT = 0.05;
      this.g.fx.ghost(this.root, this.rage.on ? GOLD : BLUE, 0.22, 0.42);
    }
  }

  // ---------------------------------------------------------------- Selection
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) {
      this.airStep = (this.airStep + 1) % 2;
      return this.airStep === 1 ? 'tr_air_1' : 'tr_air_2';
    }
    if (this.counterT > 0) {
      this.counterT = 0;
      return 'tr_phan_loi';
    }
    const rel = this.intent();
    if (rel === 'back') return 'tr_nghenh_loi';
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'tr_phan_loi';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.62;
    if (!inChain) this.chainStep = 0;
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = TR_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }

  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'tr_thien_phat';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'tr_xung_kich';
    else {
      const r = this.intent();
      id = r === 'fwd' ? 'tr_loi_xung' : r === 'back' ? 'tr_goi_sam' : 'tr_nem_bua';
    }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['tr_nem_bua', 'tr_loi_xung', 'tr_goi_sam', 'tr_xung_kich'].find(k => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }

  override startMove(id: string) {
    const cost = TR_COST[id] ?? 0;
    const g = this.g;
    if (cost > 0 && this.storm < cost && !this.rage.on) {
      audio.ui();
      g.flashSkillFail();
      g.damageNumber(this.pos.clone().setY(this.pos.y + 2.8), 0, 'info', `CẦN ${cost} ĐIỆN NĂNG`);
      return;
    }
    if (cost > 0 && !this.rage.on) this.storm -= cost;
    super.startMove(id);
  }

  protected override moveStarted(mv: MoveDef) {
    const g = this.g;
    this.lastActT = g.time;
    if (mv.special === 'trdefy') {
      this.defyHp = this.hp;
      audio.charge();
    }
    if (mv.special === 'trhurricane') {
      g.cineShot('tr_cuong_phong', this);
      g.callout('CUỒNG PHONG BÃO ĐIỆN', 'Bão điện từ cuốn phăng mọi chướng ngại', 'skill', this === g.player ? 'p' : 'b');
      audio.thunder();
    }
  }

  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g;
    const o = this.hostile;
    const fw = this.facing(new THREE.Vector3());

    switch (mv.special) {
      case 'trthrowhammer':
        if (t >= 0.24 && prevT < 0.24) {
          this.launchHammer();
          g.callout('MJÖLNIR TUẦN HOÀN', 'Búa thần càn quét rồi quay trở lại tay Thor', 'skill', this === g.player ? 'p' : 'b');
        }
        break;
      case 'trlightningride':
        if (t >= 0.16 && t < 0.46) {
          this.ghostT -= dt;
          if (this.ghostT <= 0) {
            this.ghostT = 0.04;
            g.fx.ghost(this.root, BLUE, 0.22, 0.48);
            g.fx.bolt(
              this.pos.clone().setY(this.pos.y + 1.0),
              this.pos.clone().addScaledVector(fw, -2.2).setY(this.pos.y + 1.0),
              BLUE,
              0.18,
              0.35,
              0.06,
              false,
            );
          }
        }
        if (t >= 0.18 && prevT < 0.18) {
          audio.thunder();
          g.callout('HÓA THÂN TIA CHỚP', 'Lao theo quỹ đạo búa thần Mjölnir', 'skill', this === g.player ? 'p' : 'b');
        }
        break;
      case 'trcallthunder':
        if (t >= 0.34 && prevT < 0.34) {
          const selfGp = this.groundPoint(this.pos.clone());
          g.fx.lightning(selfGp, 15, BLUE);
          g.fx.norse.divinePillar(selfGp, 1.35, 13, 0.6, BLUE, WHITE);
          this.spawnStormZone(selfGp, 3.8, 5.5);
          this.gainStorm(18);
          if (o && o.alive) {
            const foeGp = this.groundPoint(o.pos.clone());
            g.fx.lightning(foeGp, 15, GOLD);
            g.fx.norse.divinePillar(foeGp, 1.25, 13, 0.55, GOLD, BLUE);
            this.spawnStormZone(foeGp, 3.2, 4.5);
            if (this.distTo(o) >= 4.8 && !(o instanceof Player && o.state === 'dodge' && o.st < 0.25)) {
              this.strike(o, 13, 5, 5, 'launch', this.dirTo(o).clone(), 'huge', 0.08, 0.55, true);
            }
          }
          g.callout('TRIỆU HỒI THIÊN LÔI', 'Sấm sét đánh xuống mở rộng Điện Trường', 'skill', this === g.player ? 'p' : 'b');
          audio.thunder();
        }
        break;
      case 'trdefy':
        if (this.hp < this.defyHp - 0.5) {
          const lost = this.defyHp - this.hp;
          this.defyHp = this.hp;
          this.gainStorm(lost * 0.9 + 12);
          g.damageNumber(this.pos.clone().setY(this.pos.y + 3), 0, 'info', 'LÔI GIÁP +ĐIỆN NĂNG');
          g.fx.bolt(this.pos.clone().setY(this.pos.y + 0.5), this.pos.clone().setY(this.pos.y + 2.6), GOLD, 0.22, 0.4, 0.07, true);
        }
        break;
      case 'trdive':
      case 'trskydive':
        if (this.fired.has('land') && !this.fired.has('trdive_land')) {
          this.fired.add('trdive_land');
          const gp = this.groundPoint(this.pos.clone());
          audio.boom();
          audio.thunder();
          g.fx.lightning(gp, 15, BLUE);
          g.fx.norse.divinePillar(gp, 1.5, 13, 0.6, BLUE, GOLD);
          g.fx.crack(gp, 3.6, BLUE);
          g.world.deform(gp.x, gp.z, 2.8, 0.34, 5, 'dent');
          g.fx.debris(gp, 18, 0x5a4c42);
          this.spawnStormZone(gp, 3.8, 5.0);
          this.addWave(gp, 8.5, 18, 8, 5, 4, BLUE);
        }
        break;
      case 'trmegislam':
        if (t < 0.48 && Math.random() < dt * 40) {
          g.fx.chargeIn(this.tm.hammerHead.getWorldPosition(new THREE.Vector3()), BLUE, 3, 2.4);
        }
        if (t >= 0.54 && prevT < 0.54) {
          const gp = this.groundPoint(this.pos.clone().addScaledVector(fw, 2.4));
          if (g.post.stageScope === 'assist') {
            // A bench assist gets one crisp hammer tick and a low floor echo,
            // not the full active Thor sky column on top of the player's move.
            const head = this.tm.hammerHead.getWorldPosition(new THREE.Vector3());
            audio.shieldHit(.85);
            g.fx.sparks(head, 7, 0xc4e9ff, 5);
            g.fx.bolt(head, gp, BLUE, .10, .5, .055, false);
            g.fx.ring(gp, 4.2, 0x91cdf9, .31);
          } else {
            audio.boom(); audio.thunder();
            g.fx.lightning(gp, 16, WHITE);
            g.fx.norse.divinePillar(gp, 1.8, 14, 0.7, BLUE, GOLD);
          }
          g.fx.crack(gp, 4.2, BLUE);
          g.world.deform(gp.x, gp.z, 3.2, 0.42, 5, 'dent');
          g.fx.debris(gp, 22, 0x5a4c42);
          this.spawnStormZone(gp, 4.2, 5.5);
          this.addWave(gp, 10.5, 19, 10, 7, 4.5, BLUE);
        }
        break;
    }
  }

  override doHit(h: HitDef) {
    const charged = this.rage.on || this.storm >= 50;
    if (this.rage.on) {
      h = { ...h, range: h.range * 1.25, dmg: Math.round(h.dmg * 1.2), kb: h.kb * 1.15 };
    }
    super.doHit(h);
    // Physical vs Lightning-Empowered distinction:
    if (charged && h.dmg >= 12) {
      const head = this.tm.hammerHead.getWorldPosition(new THREE.Vector3());
      const o = this.hostile;
      if (o && o.alive && this.distTo(o) < 7.5) {
        this.g.fx.bolt(head, o.center(_c), this.rage.on ? GOLD : BLUE, 0.22, 0.4, 0.06, true);
      }
    }
  }

  protected override hitFx(h: HitDef) {
    if (this.g.post.stageScope === 'assist' && this.move?.special === 'trmegislam') {
      // Keep the authored hammer arc but omit its second, white slash sheet.
      // Only this call receives the edited FX; doHit keeps the original HitDef.
      const swing = Array.isArray(h.fx) ? h.fx[0] : h.fx;
      super.hitFx({ ...h, fx: swing && { ...swing, r: 3.2, w: .56, col: 0x3c8dc2 } });
    } else super.hitFx(h);
  }

  protected override onHitVfx(h: HitDef) {
    const g = this.g;
    const fw = this.facing(new THREE.Vector3());
    const head = this.tm.hammerHead.getWorldPosition(new THREE.Vector3());
    const gp = this.groundPoint(this.pos.clone().addScaledVector(fw, 2.2));

    switch (h.vfx) {
      case 'shock':
        g.fx.sparks(head, 12, BLUE, 10, 0.08);
        g.fx.dustPuff(gp, 7, 0x7a6858, 1.3);
        break;
      case 'skybolt':
        g.fx.lightning(gp, 13, BLUE);
        g.fx.sparks(head, 16, GOLD, 11, 0.08);
        audio.thunder();
        break;
      case 'thunderslam':
        const bench = g.post.stageScope === 'assist';
        if (!bench) audio.boom();
        g.fx.crack(gp, 3.2, BLUE);
        g.world.deform(gp.x, gp.z, 2.4, 0.3, 4, 'dent');
        g.fx.debris(gp, 16, 0x5a4c42);
        if (this.rage.on || this.storm >= 50) {
          if (!bench) { g.fx.lightning(gp, 14, GOLD); g.fx.norse.divinePillar(gp, 1.4, 12, 0.55, BLUE, GOLD); }
          this.addWave(gp, 8.0, 17, 7, 5, 3.5, BLUE);
          audio.thunder();
        } else {
          g.fx.ring(gp, 4.5, BLUE, 0.4, 0.1);
        }
        break;
    }
  }

  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, _h?: HitDef) {
    const g = this.g;
    const risky = this.move?.armor ? 1.35 : 1.0;
    this.gainStorm(Math.min(11, 3 + d * 0.36) * risky);
    if (d >= 14) {
      if (g.post.stageScope === 'assist') g.fx.dustPuff(this.groundPoint(e.pos.clone()), 4, 0xb6a790, .8);
      else if (!this.authoredArtFinish(e)) g.fx.cvfx.exitBlowout(e.center(_c), dir, 0.95, BLUE);
      g.world.blast(e.pos, 8, 8);
    }
  }

  protected override postUpdate(dt: number) {
    const g = this.g;
    if (!this.alive) {
      this.clearAll();
      this.endRage(true);
      return;
    }

    this.updateWaves(dt);
    this.updateThrownHammer(dt);

    // Taking hits in close combat fuels Thor's battle-lust & Storm Charge
    if (this.hp < this.lastHp - 0.5 && !this.rage.on) {
      this.gainStorm((this.lastHp - this.hp) * 0.32 + 2.5);
    }
    this.lastHp = this.hp;

    if (this.rage.on) {
      this.rage.t += dt;
      this.storm -= dt * 8.8;
      if (this.storm <= 0) this.endRage();
      if (Math.random() < dt * 35) {
        g.fx.glow.spawn(
          this.pos.x + rnd(-0.7, 0.7),
          this.pos.y + rnd(0.1, 2.5),
          this.pos.z + rnd(-0.7, 0.7),
          rnd(-1.5, 1.5),
          rnd(2, 5),
          rnd(-1.5, 1.5),
          0.45,
          0.09,
          Math.random() < 0.6 ? BLUE : GOLD,
          0,
          0.8,
          { kind: P_STREAK, hdr: 2.8 },
        );
      }
      g.fx.aura(this.pos, Math.random() < 0.6 ? BLUE : GOLD, 1, 2.5);
    } else if (g.time - this.lastActT > 6.5) {
      this.storm = Math.max(0, this.storm - dt * 2.0);
    }

    // Active Storm Zones shock & slow enemies standing inside
    for (let i = this.stormZones.length - 1; i >= 0; i--) {
      const z = this.stormZones[i];
      z.t += dt;
      z.zapT -= dt;
      if (z.t >= z.maxT) {
        this.stormZones.splice(i, 1);
        continue;
      }
      if (z.zapT <= 0) {
        z.zapT = 0.55;
        for (const e of this.foesNear(z.pos, z.r + 0.5)) {
          if (!e.alive || e.state === 'ult') continue;
          if (Math.hypot(e.pos.x - z.pos.x, e.pos.z - z.pos.z) <= z.r + e.radius) {
            e.vel.x *= 0.65;
            e.vel.z *= 0.65;
            g.fx.bolt(z.pos.clone().setY(z.pos.y + 0.1), e.center(_c), BLUE, 0.18, 0.35, 0.05, false);
            this.strike(e, 3, 1, 0.5, 'light', this.dirTo(e).clone(), 'light', 0.02, 0.15, true);
            this.gainStorm(3);
          }
        }
      }
    }

    // Animate cape, beard, hammer strap & storm-disc emissives
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.tm.cape.rotation.x = 0.07 + Math.min(0.95, sp * 0.07) + Math.sin(g.time * 2.4) * 0.04;
    this.tm.beard.rotation.x = -0.04 + Math.sin(g.time * 2.8) * 0.03;
    this.tm.strap.rotation.z = Math.sin(g.time * 8) * (0.2 + sp * 0.05);
    const chargeGlow = this.rage.on ? 3.5 : 1.1 + this.storm * 0.018;
    for (const m of this.tm.glowMats) m.emissiveIntensity = chargeGlow + Math.sin(g.time * 7) * 0.25;
    this.tm.eyeMat.emissiveIntensity = this.rage.on ? 5.0 : 1.8 + this.storm * 0.025;
    this.moodDim = this.state === 'ult' ? 0.72 : 0;
    this.moodCol = BLUE;
    this.moodAmt = 0.5;
  }

  protected override hakiAuraBoost() { return this.rage.on ? .70 : 0; }

  // ---------------------------------------------------------------- Ultimate (Ōgi)
  override startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.clearAll();
    this.state = 'ult';
    this.ultT = 0;
    this.ultIdx = 0;
    this.haki = 0;
    this.move = null;
    this.vel.set(0, 0, 0);
    this.fired.clear();
    if (!g.tower && !g.allyActing) g.enemyFreeze = true;

    this.ultTargets = this.foesNear(this.pos, 3.5)
      .filter(e => holdable(e) && (g.duel || this.distTo(e) < 16))
      .sort((a, b) => this.distTo(a) - this.distTo(b))
      .slice(0, 5);
    for (const e of this.ultTargets) if (e.kind !== 'boss') this.ultHold.take(e);

    const main = this.ultTargets[0];
    if (main) {
      const d = this.dirTo(main);
      this.yaw = Math.atan2(d.x, d.z);
      this.ult.ctr.copy(main.pos);
    } else {
      this.ult.ctr.copy(this.pos).addScaledVector(this.facing(_v), 5.5);
    }
    this.ult.ctr.y = this.floorAt(this.ult.ctr);
    this.ult.pass = -1;
    this.ult.stage = 0;

    g.callout(...ULTIMATES.thor, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Mjölnir. Cuồng Phong Sấm Sét Cửu Giới');
    g.cineShot('tr_ult', this);
    g.say2(this, 'Hỡi Bão Tố Cửu Giới — hãy nghiền nát tất cả dưới búa thần Mjölnir!');
    audio.thunder();
    audio.boom();
    g.flash(0.5);
    g.fx.lightning(this.pos, 16, BLUE);
    g.fx.norse.runeSeal(this.ult.ctr, 8.0, BLUE, GOLD, 2.7);
    g.fx.norse.stormField(this.ult.ctr, 7.5, 2.7, BLUE, WHITE);
  }

  override updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT;
    const ctr = this.ult.ctr;
    let pose: Pose = TRST[1];

    for (let i = 0; i < this.ultTargets.length; i++) {
      const e = this.ultTargets[i];
      if (!e.alive) continue;
      const a = (i / Math.max(1, this.ultTargets.length)) * Math.PI * 2;
      const r = i === 0 ? 0 : 1.1;
      e.pos.set(ctr.x + Math.cos(a) * r, ctr.y + (t > 0.65 && t < 1.85 ? 1.2 : 0), ctr.z + Math.sin(a) * r);
    }

    if (t < 0.65) {
      // Phase 1: Thor raises Mjölnir and hurls it into the storm clouds
      pose = merge(TR_CHARGE);
      if (Math.random() < dt * 35) {
        g.fx.chargeIn(this.center(_c), BLUE, 4, 4.0);
      }
    } else if (t < 1.8) {
      // Phase 2: 4 Supersonic Mjölnir Ricochet Passes & Sky-Bolts across the arena
      pose = merge(TRST[3]);
      const step = Math.floor((t - 0.65) / 0.26);
      while (this.ultIdx <= step && this.ultIdx < 4) {
        const idx = this.ultIdx++;
        const a = idx * 1.65 + 0.4;
        const pA = new THREE.Vector3(ctr.x + Math.cos(a) * 8.5, ctr.y + 1.4, ctr.z + Math.sin(a) * 8.5);
        const pB = new THREE.Vector3(ctr.x - Math.cos(a) * 8.5, ctr.y + 1.4, ctr.z - Math.sin(a) * 8.5);
        g.fx.bolt(pA, pB, idx % 2 === 0 ? BLUE : GOLD, 0.28, 0.45, 0.09, true);
        g.fx.norse.gungnirLanceTrail(pA, pB, BLUE, GOLD);
        g.fx.lightning(ctr.clone().add(_v.set(rnd(-1.5, 1.5), 0, rnd(-1.5, 1.5))), 15, idx % 2 === 0 ? BLUE : GOLD);
        audio.thunder();
        g.shake(0.45);
        for (const e of this.ultTargets) {
          if (e.alive) this.strike(e, 7, 1, 1, 'heavy', this.dirTo(e).clone(), 'huge', 0.03, 0.35, true);
        }
      }
      // Leap into the storm clouds at the end of Phase 2
      if (t > 1.4) {
        const u = (t - 1.4) / 0.4;
        this.pos.y = this.ultBaseY + u * 7.5;
      }
    } else if (t < 2.6) {
      // Phase 3: God-Blast Meteor Slam at the center of the storm
      if (this.ult.stage === 0) {
        this.ult.stage = 1;
        if (!g.allyActing) g.enemyFreeze = false;
        this.ultHold.clear();
        this.pos.set(ctr.x, this.ultBaseY, ctr.z);
        this.vel.set(0, 0, 0);
        g.cineShot('tr_ultEnd', this);
        g.slowmo(0.2, 0.55);
        g.post.impactFrame(0.11, BLUE);
        g.post.punch(1.3, 1.1, ctr.clone().setY(ctr.y + 1), g.camera);
        g.flash(0.85);
        g.shake(1.5);
        audio.boom();
        audio.thunder();
        audio.gong();

        g.fx.lightning(ctr, 20, WHITE, .73);
        g.fx.norse.divinePillar(ctr, 3.2, 20, 1.2, BLUE, WHITE, .84);
        g.fx.norse.stormField(ctr, 9.0, 2.2, BLUE, GOLD);
        for (const R of [12, 8, 4.5]) g.fx.ring(ctr, R, R > 8 ? BLUE : GOLD, 0.7, 0.12);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const p = ctr.clone().add(_v.set(Math.cos(a) * 3.8, 0, Math.sin(a) * 3.8));
          g.fx.lightning(p, 14, k % 2 === 0 ? BLUE : GOLD, .86);
          g.fx.crack(p, 4.5, BLUE);
          g.world.deform(p.x, p.z, 3.0, 0.48, 5, 'dent');
        }
        g.world.blast(ctr, 18, 15);
        g.fx.debris(ctr, 36, 0x5a4c42);
        this.addWave(ctr, 14, 22, 0, 0, 0, BLUE);

        const targets = this.ultTargets.length ? this.ultTargets : this.foesNear(ctr, 8.5);
        for (const e of targets) {
          if (!e.alive) continue;
          this.strike(e, g.duel ? 36 : e.kind === 'boss' ? 230 : 105, 13, 11, 'launch', this.dirTo(e).clone(), 'huge', 0.18, 1.1, true);
        }
        this.storm = 100;
        this.startRage();
      }
      pose = merge(torso(0, 0.85), TRST[1]);
    } else {
      this.ultHold.clear();
      this.pos.y = this.ultBaseY;
      this.grounded = true;
      this.state = 'move';
      this.invulnT = 0.5;
      this.fired.clear();
      this.ultTargets = [];
      this.moodDim = 0;
      if (!g.tower && !g.allyActing) g.enemyFreeze = false;
    }
    return pose;
  }
}
