import * as THREE from 'three';
import { ULTIMATES } from './ultimateNames';
import { Player, type Target, type Resource, type Minion } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildMissile, type MissileModel } from './missileModel';
import { MPST, MP_CHAINS, MP_COST, MP_HUD_SKILLS, MP_SHOTS, MP_CHARGE, MP_DODGE_BACK, MP_DODGE_FWD, missileLocomotion, type Shot } from './missileMoves';
import type { HitDef, MoveDef } from './moves';
import { P_EMBER, rnd } from './fx';
import { MissileSys, missileMesh } from './missileSys';
import { burn, CinematicHold } from './fighterUtil';
import { merge, torso } from './poses';
import type { Pose } from './rig';
import { characterAudio } from './audio';
const audio = characterAudio('missile');

const RED = 0xc4182a, FIRE = 0xff6a2a, GOLD = 0xf0c040, BLUE = 0x2a58c8, WHITE = 0xffffff;
const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const BOX = new THREE.BoxGeometry(1, 1, 1);
const QUIPS_SPEECH = ['Tên lửa của tôi — đẹp nhất, lớn nhất, chưa ai từng thấy!', 'Hãy tin tôi: đây là màn khóa mục tiêu tuyệt vời nhất lịch sử.', 'Nhiều người nói đây là bài phát biểu hay nhất. Nhiều người lắm!', 'Họ bảo tôi không làm được. Giờ thì nhìn đi!'];
const QUIPS_HURT = ['Bất công! Tôi sẽ kiện cú đánh đó!', 'Đây là tin giả! Tin giả hoàn toàn!', 'Không ai từng bị đánh dữ như tôi. Không ai!', 'Cái đó không tính. Tôi chưa sẵn sàng!'];
const lam = (c: number) => new THREE.MeshLambertMaterial({ color: c });
const part = (g: THREE.Object3D, m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const me = new THREE.Mesh(BOX, m); me.scale.set(sx, sy, sz); me.position.set(x, y, z); me.rotation.set(rx, ry, rz); me.castShadow = true; g.add(me); return me; };

export function turretMesh() {
  const g = new THREE.Group(), head = new THREE.Group(), muzzle = new THREE.Object3D();
  part(g, lam(0x39432b), 1.1, 0.25, 1.1, 0, 0.12, 0); part(g, lam(0x4d5a3a), 0.5, 0.6, 0.5, 0, 0.5, 0); part(g, lam(0xc4182a), 0.52, 0.06, 0.52, 0, 0.35, 0);
  g.add(head); head.position.y = 0.95;
  part(head, lam(0x4d5a3a), 0.7, 0.4, 0.7); part(head, lam(0x14284e), 0.18, 0.18, 0.8, 0.2, 0, 0.5); part(head, lam(0x14284e), 0.18, 0.18, 0.8, -0.2, 0, 0.5);
  part(head, lam(0xaab2bd), 0.1, 0.1, 0.2, 0.2, 0, 0.95); part(head, lam(0xaab2bd), 0.1, 0.1, 0.2, -0.2, 0, 0.95);
  part(head, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf0c040).multiplyScalar(1.6) }), 0.12, 0.12, 0.04, 0, 0.26, 0.2);
  const dish = part(head, lam(0xdedee6), 0.5, 0.05, 0.5, -0.1, 0.42, -0.1, 0.5, 0, 0);
  muzzle.position.set(0, 0, 1.05); head.add(muzzle);
  return { group: g, head, muzzle, dish };
}

export function launcherMesh() {
  const g = new THREE.Group(), rack = new THREE.Group();
  part(g, lam(0x4d5a3a), 1.5, 0.6, 2.6, 0, 0.75, -0.2); part(g, lam(0x39432b), 1.5, 0.7, 0.9, 0, 0.95, 1.4); part(g, lam(0x9ac8ee), 1.3, 0.3, 0.05, 0, 1.1, 1.86);
  for (const sx of [-1, 1]) for (const z of [-0.9, 1.2]) part(g, lam(0x111114), 0.3, 0.6, 0.6, sx * 0.85, 0.32, z);
  part(g, lam(0xc4182a), 1.5, 0.08, 2.6, 0, 0.4, -0.2); part(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf0c040).multiplyScalar(1.6) }), 0.5, 0.5, 0.04, 0.78, 0.8, 0.0);
  g.add(rack); rack.position.set(0, 1.1, -0.8);
  part(rack, lam(0x39432b), 1.2, 0.3, 1.8, 0, 0, 0);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { part(rack, lam(0x15151a), 0.32, 0.32, 0.12, -0.38 + c * 0.38, 0.24 + r * 0.36, 0.95); part(rack, lam(0xdedee6), 0.22, 0.22, 1.6, -0.38 + c * 0.38, 0.24 + r * 0.36, 0.14); }
  rack.rotation.x = 0;
  return { group: g, rack };
}

export function lecternMesh() {
  const lect = new THREE.Group();
  part(lect, lam(0x14284e), 0.9, 1.1, 0.5, 0, 0.55, 0); part(lect, lam(0xf0c040), 0.96, 0.06, 0.56, 0, 1.12, 0); part(lect, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf0c040).multiplyScalar(1.8) }), 0.22, 0.22, 0.04, 0, 0.62, 0.27, 0, 0, 0.78); part(lect, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf0c040).multiplyScalar(1.8) }), 0.22, 0.22, 0.04, 0, 0.62, 0.27);
  part(lect, lam(0x15151a), 0.04, 0.4, 0.04, 0.1, 1.35, 0.1); part(lect, lam(0x15151a), 0.1, 0.08, 0.1, 0.1, 1.58, 0.1);
  return lect;
}

export function jetMesh() {
  const jet = new THREE.Group();
  part(jet, lam(0x9aa4b0), 0.5, 0.4, 3.4); part(jet, lam(0x9aa4b0), 3.8, 0.07, 1.2, 0, 0, -0.2); part(jet, lam(0x14284e), 0.08, 0.7, 0.8, 0, 0.4, -1.3); part(jet, lam(0xc4182a), 0.52, 0.12, 0.8, 0, 0.05, 0.6);
  part(jet, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a3a).multiplyScalar(2.4), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }), 0.3, 0.3, 1.0, 0, 0, -2.2);
  return jet;
}

/** Automated defence tower: shoots enemy projectiles out of the sky, pressures with tracer fire, and lobs a homing micro-missile now and then. */
class Turret implements Minion {
  pos: THREE.Vector3; radius = 0.8; alive = true; hp = 40; t = 0; life = 11; fireT = 0.4; missT = 2.2; flash = 0;
  readonly group: THREE.Group;
  readonly head: THREE.Group;
  readonly muzzle: THREE.Object3D;
  readonly dish: THREE.Mesh;
  constructor(public owner: MissileFighter, at: THREE.Vector3) {
    this.pos = at.clone();
    const { group, head, muzzle, dish } = turretMesh();
    this.group = group; this.head = head; this.muzzle = muzzle; this.dish = dish;
    group.position.copy(at); owner.g.fx.scene.add(group);
    owner.g.fx.duelVisual(group, ['turret'], () => this.head.rotation.y);
    owner.g.fx.ring(at, 3.5, GOLD, 0.4); owner.g.fx.dustPuff(at, 8, 0x8a7a60, 1); audio.servo();
  }
  hit(by: Player, dmg: number, dir: THREE.Vector3) {
    if (!this.alive) return;
    this.hp -= dmg; this.flash = 0.12; this.owner.g.fx.sparks(this.pos.clone().setY(this.pos.y + 1), 10, 0xffc060, 8, 0.06); this.owner.g.damageNumber(this.pos.clone().setY(this.pos.y + 2), dmg, 'hit'); void by; void dir;
    audio.clang();
    if (this.hp <= 0) this.destroy(true);
  }
  destroy(boom: boolean) {
    if (!this.alive) return; this.alive = false;
    if (boom) this.owner.sys.explode(this.pos.clone().setY(this.pos.y + 0.8), { size: 1.2, r: 2.2, dmg: 0, kb: 0, up: 0 });
    this.group.removeFromParent();
  }
  update(dt: number) {
    if (!this.alive) return;
    const o = this.owner, g = o.g;
    this.t += dt; this.flash = Math.max(0, this.flash - dt);
    this.group.scale.setScalar(Math.min(1, this.t / 0.25 + 0.01) * (this.t > this.life - 0.4 ? Math.max(0.01, (this.life - this.t) / 0.4) : 1));
    if (this.t >= this.life) { this.destroy(false); return; }
    this.dish.rotation.y += dt * 4;
    const foe = o.hostile;
    const mp = this.muzzle.getWorldPosition(_a);
    if (foe) { const want = Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z); let d = want - this.head.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; this.head.rotation.y += d * Math.min(1, dt * 9); }
    this.fireT -= dt; this.missT -= dt;
    // 1) shoot hostile projectiles out of the air
    if (this.fireT <= 0) {
      for (let i = g.projs.length - 1; i >= 0; i--) {
        const p = g.projs[i];
        if (!g.hostileProjectile(p, o) || p.pos.distanceTo(this.pos) > 10) continue;
        this.fireT = 0.22;
        g.fx.bolt(mp.clone(), p.pos.clone(), GOLD, 0.1, 0.2, 0.05, false); g.fx.dissipate(p.pos, p.kind); g.fx.sparks(p.pos, 10, 0xffc060, 8, 0.06); g.fx.light(p.pos, GOLD, 12, 0.1, 6);
        g.fx.removeObj(p.mesh); g.projs.splice(i, 1); audio.zap(); g.damageNumber(p.pos.clone().setY(p.pos.y + 0.8), 0, 'info', 'THÁP HẠ ĐẠN!'); o.gainAuth(3);
        break;
      }
    }
    // 2) steady tracer pressure: damage that never staggers, so it forces the foe to move rather than locks them down
    if (this.fireT <= 0 && foe && foe.alive && foe.pos.distanceTo(this.pos) < 13) {
      this.fireT = 0.3;
      const c = foe.center(_b);
      g.fx.bolt(mp.clone(), c.clone().add(_c.set(rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(-0.4, 0.4))), 0xffd36a, 0.07, 0.1, 0.035, false);
      g.fx.sparks(mp, 3, 0xffc060, 5, 0.04); audio.zap();
      if (Math.random() < 0.78) { if (burn(g, o, foe, 2, _d.copy(c).sub(this.pos).setY(0).normalize())) g.fx.sparks(c, 3, 0xffd36a, 5, 0.04); }
    }
    if (this.missT <= 0 && foe && foe.alive && foe.pos.distanceTo(this.pos) < 16) {
      this.missT = 3.4;
      o.sys.homing(mp.clone(), _d.set(Math.sin(this.head.rotation.y) * 0.4, 1, Math.cos(this.head.rotation.y) * 0.4), foe, { dmg: 6, curl: 0.5, lock: 0.3, size: 0.6, speed: 20 });
    }
    if (this.flash > 0) this.group.position.y = this.pos.y + Math.sin(this.t * 90) * 0.02; else this.group.position.y = this.pos.y;
  }
}

/** Mobile launcher: drops in, unfolds its rack and shells six marked circles around the foe's predicted path, then drives away. */
class Launcher implements Minion {
  pos: THREE.Vector3; radius = 1.1; alive = true; hp = 52; t = 0; shots = 0; landed = false;
  readonly group: THREE.Group; readonly rack: THREE.Group;
  constructor(public owner: MissileFighter, at: THREE.Vector3, public yaw: number) {
    this.pos = at.clone();
    const { group, rack } = launcherMesh(); this.group = group; this.rack = rack;
    group.rotation.y = yaw; group.position.copy(at).setY(at.y + 20); owner.g.fx.scene.add(group);
    owner.g.fx.duelVisual(group, ['launcher'], () => this.rack.rotation.x);
    owner.sys.marker(at, 3.2, 0.6, GOLD);
  }
  hit(_by: Player, dmg: number) {
    if (!this.alive) return;
    this.hp -= dmg; this.owner.g.fx.sparks(this.pos.clone().setY(this.pos.y + 1.2), 10, 0xffc060, 8, 0.06); this.owner.g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), dmg, 'hit'); audio.clang();
    if (this.hp <= 0) this.destroy(true);
  }
  destroy(boom: boolean) {
    if (!this.alive) return; this.alive = false;
    if (boom) this.owner.sys.explode(this.pos.clone().setY(this.pos.y + 1), { size: 2, r: 2.8, dmg: 0, kb: 0, up: 0 });
    this.group.removeFromParent();
  }
  update(dt: number) {
    if (!this.alive) return;
    const o = this.owner, g = o.g; this.t += dt;
    if (this.t < 0.45) { const k = this.t / 0.45; this.group.position.y = this.pos.y + 20 * (1 - k * k); return; }
    if (!this.landed) { this.landed = true; this.group.position.y = this.pos.y; g.fx.ring(this.pos, 6, GOLD, 0.5); g.fx.dustPuff(this.pos, 14, 0x8a7a60, 2); g.fx.debris(this.pos, 12, 0x5a4a38); g.world.deform(this.pos.x, this.pos.z, 2.4, 0.4, 4, 'dent'); g.shake(0.5); audio.boom(); g.post.shockAt(this.pos.clone().setY(this.pos.y + 0.5), 0.7, 1.3, 0.5); }
    const tt = this.t - 0.45;
    this.rack.rotation.x = -Math.min(1, tt / 0.4) * 0.95;
    const total = o.cmd.on ? 9 : 6, want = Math.min(total, Math.floor((tt - 0.5) / 0.36) + 1);
    const foe = o.hostile;
    while (this.shots < want && this.shots >= 0) {
      this.shots++;
      const tube = this.rack.localToWorld(_a.set(-0.38 + (this.shots % 3) * 0.38, 0.4, 1.0)).clone();
      const P = foe ? foe.pos.clone().addScaledVector(foe.vel, 0.55 + 0.05 * this.shots) : this.pos.clone().addScaledVector(_b.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 8);
      const ang = g.combatRange(0, 6.28), rr = this.shots % 2 ? g.combatRange(0, 1.2) : g.combatRange(2.2, 4.0);
      P.x += Math.cos(ang) * rr; P.z += Math.sin(ang) * rr; P.y = o.floorAt(P);
      o.sys.arc(tube, P, { fly: 1.0 + g.combatRange(0, 0.1), dmg: 11, napalm: true, size: 1.1 });
      g.fx.smoke(tube, 4, 0xe8e8f0, 1.4, 0.3); audio.missileLaunch();
    }
    if (tt > 0.5 + total * 0.36 + 1.4) { this.group.position.addScaledVector(_c.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), -dt * 14); this.group.scale.setScalar(Math.max(0.01, 1 - (tt - (0.5 + total * 0.36 + 1.4)) / 0.7)); if (this.group.scale.x <= 0.02) this.destroy(false); }
  }
}

/**
 * Missile President — the arena is his stage.
 *  Quyền Lực (Presidential Authority) is earned by *performing*: speeches, claiming the Stage, landing ordnance, shooting down enemy fire.
 *  It pays for the heavy toys (cluster warheads, mobile launcher, air strike). At 100 he issues an Executive Order: Tổng Tư Lệnh — more warheads, faster cooldowns.
 *  A speech also provokes the foe (takes +22% damage, slower to act); standing on the Stage speeds cooldowns and lifts damage.
 */
export class MissileFighter extends Player {
  mm: MissileModel;
  sys: MissileSys;
  auth = 20;
  cmd = { on: false, t: 0, life: 11 };
  stage = { on: false, t: 0, life: 9.5, pos: new THREE.Vector3(), r: 5 };
  turret: Turret | null = null; launcher: Launcher | null = null;
  private lampMats: THREE.MeshToonMaterial[] = [];
  private ultHold = new CinematicHold(); private ultOpp: Target | null = null;
  private ultEv: { t: number; fn: () => void }[] = [];
  private quipT = -9; private lockStage = 0;
  private strikeP = new THREE.Vector3(); private strikeDir = new THREE.Vector3(); private strikeSet = false;

  constructor(g: Game) {
    super(g);
    this.mm = this.m as MissileModel;
    this.char = 'missile';
    this.maxHp = 245; this.hp = 245;
    this.walkSpeed = 6.5; this.runSpeed = 9.5;
    this.radius = 0.62; this.height = 2.05;
    this.auraCols = [0xc4182a, 0xf0c040];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'mp_phat', skl: 'mp_khongkich' };
    this.chargeTimes = { atk: 0.55, skl: 0.7 };
    this.hudSkills = MP_HUD_SKILLS;
    this.bladed = false;
    this.introQuote = 'Hôm nay sẽ là trận đấu vĩ đại nhất lịch sử. Tin tôi đi.';
    this.winQuotes = ['Chiến thắng quá lớn. Quá lớn luôn!', 'Tôi đã nói rồi — tên lửa của tôi là đẹp nhất.', 'Đối thủ? Không ai cả. Chỉ là một cái bia hoành tráng.'];
    this.sys = new MissileSys(this);
    this.sys.onHit = (_e, d) => this.gainAuth(2 + d * 0.12);
    this.root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshToonMaterial | undefined; if (m && m.isMeshToonMaterial && m.userData.mp === 'lamp' && !this.lampMats.includes(m)) this.lampMats.push(m); });
  }

  protected build(): HeroModel { return buildMissile(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return MPST[s] ?? MPST[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return missileLocomotion(phase, speed01); }
  protected chargePose(): Pose { return MP_CHARGE; }
  protected dodgePose(back: boolean): Pose { return back ? MP_DODGE_BACK : MP_DODGE_FWD; }
  protected onDodgeStart() { this.g.fx.dustPuff(this.pos, 6, 0x8a8a8a, 1); this.g.fx.ring(this.pos, 1.5, GOLD, 0.25, 0.08); }
  protected onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.05; this.g.fx.ghost(this.root, RED, 0.2, 0.3); } }
  override updateSpirit() { /* none */ }
  override setVisible(v: boolean) { this.root.visible = v; this.m.spirit.visible = false; if (!v) this.clearAll(); }
  override applyStyle(s: number, force = false) { if (s === this.style && !force) return; super.applyStyle(s, force); }

  // ------------------------------------------------------------ Quyền Lực
  get inStage() { return this.stage.on && Math.hypot(this.pos.x - this.stage.pos.x, this.pos.z - this.stage.pos.z) < this.stage.r; }
  override get duelAttachments() {
    const m = this.mm;
    return { posed: [m.podL, m.podR, m.tie, m.hair, m.coat, m.antenna] };
  }
  override get resource(): Resource {
    return { v: this.cmd.on ? 100 * (1 - this.cmd.t / this.cmd.life) : this.auth, max: 100, label: this.cmd.on ? 'TỔNG TƯ LỆNH' : this.inStage ? 'SÂN KHẤU · QUYỀN LỰC' : 'QUYỀN LỰC', color: this.cmd.on ? '#ffd36a' : '#ff6a3a', hot: this.cmd.on || this.inStage };
  }
  override get statusText(): string | null {
    const bits: string[] = [];
    if (this.cmd.on) bits.push(`Tổng Tư Lệnh ${Math.ceil(this.cmd.life - this.cmd.t)}s · +50% đầu đạn · hồi chiêu nhanh`);
    if (this.inStage) bits.push('Trên Sân Khấu: hồi chiêu +50% · sát thương +10%');
    if (this.turret?.alive) bits.push(`Tháp ${Math.max(0, Math.ceil(this.turret.hp))}HP`);
    if (this.sys.mines.length) bits.push(`${this.sys.mines.length} mìn`);
    return bits.length ? bits.join(' · ') : null;
  }
  protected override moveSpeedMult(): number { return this.cmd.on ? 1.12 : 1; }
  private get dmgMult() { return (this.cmd.on ? 1.15 : 1) * (this.inStage ? 1.1 : 1); }
  gainAuth(a: number) {
    if (this.cmd.on || this.state === 'ult') return;
    this.auth = Math.min(100, this.auth + a);
    if (this.auth >= 100) this.enterCmd();
  }
  private enterCmd() {
    const g = this.g;
    this.cmd.on = true; this.cmd.t = 0; this.auth = 100;
    g.callout('SẮC LỆNH TỔNG TƯ LỆNH', 'Quyền lực tối cao — thêm đầu đạn, hồi chiêu nhanh, bệ phóng bắn nhiều hơn', 'skill', this === g.player ? 'p' : 'b');
    audio.siren(); audio.charge(); g.flash(0.5); g.shake(0.5); g.post.impactFrame(0.06, GOLD);
    g.fx.ring(this.pos, 7, GOLD, 0.7); g.fx.ring(this.pos, 4, RED, 0.5); g.fx.pillar(this.pos.clone(), GOLD, 0.9, 1.2, 12);
    this.fireworks(this.pos.clone().setY(this.pos.y + 5), 5, 3.5);
  }
  private fireworks(c: THREE.Vector3, n: number, spread: number) {
    const cols = [RED, WHITE, BLUE, GOLD];
    for (let i = 0; i < n; i++) this.sys.at(i * 0.1, () => {
      const p = c.clone().add(_a.set(rnd(-spread, spread), rnd(-1, 2.5), rnd(-spread, spread))), col = cols[i % 4];
      this.g.fx.star(p, col, 4.2, 0.25, 6, 0xffffff); this.g.fx.sparks(p, 22, col, 9, 0.07); this.g.fx.ring(p, 3, col, 0.4, 0, true); this.g.fx.light(p, col, 20, 0.2, 9); audio.boom();
    });
  }
  private clearAll() {
    this.sys.clear(); this.turret?.destroy(false); this.turret = null; this.launcher?.destroy(false); this.launcher = null;
    this.minions.length = 0; this.stage.on = false; this.ultEv.length = 0;
  }
  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.clearAll(); this.ultHold.clear(); this.ultOpp = null; this.ultTargets = [];
    this.auth = 20; this.cmd.on = false; this.cmd.t = 0; this.moodDim = 0; this.strikeSet = false;
  }

  // ------------------------------------------------------------ hooks
  protected override onStrikeLanded(e: Target, d: number) {
    if (this.state === 'ult') return;
    if (this.move && !this.move.special?.startsWith('mpfire')) this.gainAuth(3 + d * 0.1);
    void e;
  }
  override takeHit(dmg: number, dir: THREE.Vector3, big: boolean, src?: Parameters<Player['takeHit']>[3], kb = 0, up = 0, silent = false, fromProj = false, by?: Player): boolean {
    const ok = super.takeHit(dmg, dir, big, src, kb, up, silent, fromProj, by);
    if (ok && this.lastDmg > 0) {
      this.gainAuth(Math.min(6, 1.5 + this.lastDmg * 0.2));      // "they're attacking me — it's a victory speech waiting to happen"
      const g = this.g;
      if (g.time - this.quipT > 6 && Math.random() < 0.45 && this.state !== 'dead') { this.quipT = g.time; g.say2(this, QUIPS_HURT[Math.floor(Math.random() * QUIPS_HURT.length)]); }
    }
    return ok;
  }
  override threat(px: THREE.Vector3): number { return Math.min(super.threat(px), this.sys.threat(px)); }

  // ------------------------------------------------------------ selection
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = MP_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'mp_phan'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'mp_chi';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'mp_lui';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = MP_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'mp_bephong';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'mp_min';
    else { const r = this.intent(); id = r === 'fwd' ? 'mp_chum' : r === 'back' ? 'mp_thap' : 'mp_khoa'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['mp_khoa', 'mp_chum', 'mp_thap', 'mp_min'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  override startMove(id: string) {
    const g = this.g;
    const cost = (MP_COST[id] ?? 0) * (this.cmd.on ? 0.5 : 1);
    if (id === 'mp_phat' && (this.cds[id] || 0) > 0) { audio.ui(); g.flashSkillFail(); return; }
    if (cost > 0 && this.auth < cost && !this.cmd.on) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', `CẦN ${Math.ceil(cost)} QUYỀN LỰC`); return; }
    if (cost > 0 && !this.cmd.on) this.auth -= cost;
    super.startMove(id);
  }

  // ------------------------------------------------------------ move logic
  protected override moveStarted(mv: MoveDef) {
    this.strikeSet = false; this.lockStage = 0;
    if (mv.special === 'mpspeech') { audio.charge(); this.g.fx.chargeIn(this.pos, GOLD, 4, 3); }
    if (mv.special === 'mpairstrike') audio.radio?.();
  }
  private muzzle(pod: 'L' | 'R' | undefined, out: THREE.Vector3) { return (pod === 'L' ? this.mm.muzzleL : this.mm.muzzleR).getWorldPosition(out); }
  private aim(): THREE.Vector3 | null { const o = this.hostile; return o && o.alive ? o.pos.clone().addScaledVector(o.vel, 0.2 + this.distTo(o) / 55) : null; }
  private fire(s: Shot) {
    const g = this.g, o = this.hostile, fw = this.facing(_d);
    const from = this.muzzle(s.pod, new THREE.Vector3());
    const pods = s.pod === 'L' ? this.mm.podL : this.mm.podR; pods.position.z -= 0.14;
    g.fx.smoke(from, 5, 0xeeeeff, 1.4, 0.3); g.fx.star(from, 0xffd36a, 1.8, 0.1, 4);
    this.vel.addScaledVector(fw, -1.0);
    const P = this.aim(), mult = this.dmgMult;
    if (s.kind === 'rocket') {
      const sp = s.speed ?? 26;
      const dir = new THREE.Vector3();
      if (this.ai) { const a = this.yaw + this.ai.leadFor(sp) + (s.spread ?? 0); dir.set(Math.sin(a), 0, Math.cos(a)); if (P) dir.y = THREE.MathUtils.clamp((P.y + 1 - from.y) / Math.max(4, this.distTo(o!)), -0.3, 0.3); }
      else if (P) { dir.copy(P).setY(P.y + 1).sub(from); dir.applyAxisAngle(UP, s.spread ?? 0); } else dir.copy(fw).applyAxisAngle(UP, s.spread ?? 0);
      if (!this.grounded && !P) dir.y = -0.45;
      this.sys.rocket(from, dir, { speed: sp, dmg: Math.round(s.dmg * mult), pierce: s.pierce });
    } else if (s.kind === 'arc') {
      const land = P ? P.clone() : this.pos.clone().addScaledVector(fw, 8);
      if (s.scatter) { land.x += this.g.combatRange(-s.scatter, s.scatter); land.z += this.g.combatRange(-s.scatter, s.scatter); }
      if (!this.grounded && !P) land.copy(this.pos).addScaledVector(fw, 4);
      land.y = this.floorAt(land);
      this.sys.arc(from, land, { fly: s.fly ?? 0.85, dmg: Math.round(s.dmg * mult), napalm: s.napalm });
    } else if (s.kind === 'homing') {
      const n = (s.n ?? 3) + (this.cmd.on ? Math.ceil((s.n ?? 3) / 2) : 0);
      for (let i = 0; i < n; i++) {
        const side = (i - (n - 1) / 2) * 0.62, dir0 = fw.clone().applyAxisAngle(UP, side); dir0.y = 0.7 + (i % 2) * 0.25;
        const pm = this.muzzle(i % 2 ? 'L' : 'R', new THREE.Vector3());
        this.sys.homing(pm, dir0, o && o.alive ? o : null, { dmg: Math.round(s.dmg * mult), curl: (s.curl ?? 1) * (i % 2 ? 1 : -1) * (0.7 + i * 0.15), lock: (s.lock ?? 0.4) + i * 0.09 });
      }
    } else if (s.kind === 'mirv') {
      const land = P ? P.clone() : this.pos.clone().addScaledVector(fw, 9); land.y = this.floorAt(land);
      this.sys.mirv(from, land, { n: (s.n ?? 6) + (this.cmd.on ? 3 : 0), dmg: Math.round(s.dmg * mult), fly: s.fly ?? 0.9 });
      this.sys.marker(land, 5.2, 1.5, GOLD);
    }
  }
  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, o = this.hostile, fw = this.facing(new THREE.Vector3());
    const gestureFx = () => { if (Math.random() < dt * 16) { const p = this.m.rig.j.handR.getWorldPosition(_a); g.fx.glow.spawn(p.x, p.y, p.z, rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1), 0.4, 0.05, Math.random() < 0.5 ? GOLD : RED, 0, 1, { kind: P_EMBER, hdr: 2.2 }); } };
    switch (mv.special) {
      case 'mpfire': {
        const defs = MP_SHOTS[mv.id];
        if (defs) defs.forEach((s, i) => { if (t >= s.t && !this.fired.has('s' + i)) { this.fired.add('s' + i); this.fire(s); } });
        break;
      }
      case 'mplock': {
        const fast = !!(o && (o as Player).curseT > 0);
        const lockT = fast ? 0.4 : 0.62;
        if (t >= 0.05 && this.lockStage < 1) { this.lockStage = 1; if (o) this.sys.reticle(() => o.pos, lockT - 0.02, 0xffd23a); audio.lockOn(); g.callout('KHÓA MỤC TIÊU', fast ? 'Mục tiêu bị khiêu khích — khóa cực nhanh' : 'Đang khóa...', 'skill', this === g.player ? 'p' : 'b'); }
        if (t >= lockT * 0.5 && this.lockStage < 2) { this.lockStage = 2; audio.lockOn(); }
        if (t >= lockT && this.lockStage < 3) { this.lockStage = 3; audio.lockOn(); g.flash(0.2); const s = MP_SHOTS.mp_khoa[0]; this.fire(s); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.5), 0, 'info', 'ĐÃ KHÓA!'); }
        gestureFx();
        break;
      }
      case 'mpspeech': {
        if (t >= 0.04 && !this.fired.has('st')) {
          this.fired.add('st');
          this.stage.on = true; this.stage.t = 0; this.stage.pos.copy(this.pos).addScaledVector(fw, 0.6).setY(this.floorAt());
          this.makeStage(this.stage.pos, this.stage.life);
          g.say2(this, QUIPS_SPEECH[Math.floor(Math.random() * QUIPS_SPEECH.length)]);
          g.callout('PHÁT BIỂU QUYỀN LỰC', 'Chiếm sân khấu — khiêu khích đối thủ', 'skill', this === g.player ? 'p' : 'b'); audio.heroicChord?.();
        }
        gestureFx();
        if (t >= 0.85 && !this.fired.has('sp')) {
          this.fired.add('sp');
          g.fx.ring(this.pos, 9, GOLD, 0.7); g.fx.ring(this.pos, 5, RED, 0.5); g.post.shockAt(this.pos.clone().setY(this.pos.y + 1.4), 0.8, 1.3, 0.6); g.shake(0.4); audio.boom();
          g.fx.pressureLines(this.pos.clone().setY(this.pos.y + 1.5), fw, 12, GOLD, 1.8);
          this.fireworks(this.pos.clone().setY(this.pos.y + 4.5), 4, 2.5);
          let bonus = 0;
          for (const e of this.foes) if (e instanceof Player && e.alive && this.distTo(e) < 15 && e.state !== 'ult') { e.curseT = Math.max(e.curseT, 4); e.dreadT = Math.max(e.dreadT, 2); bonus = 12; g.damageNumber(e.pos.clone().setY(e.pos.y + 2.6), 0, 'info', 'BỊ KHIÊU KHÍCH!'); }
          this.gainAuth(25 + bonus);
        }
        break;
      }
      case 'mpproclaim': {
        if (t >= 0.4 && !this.fired.has('pr')) { this.fired.add('pr'); g.fx.ring(this.pos, 8, GOLD, 0.6); g.fx.pressureLines(this.pos.clone().setY(this.pos.y + 1.5), fw, 14, GOLD, 1.6); this.gainAuth(10); this.fireworks(this.pos.clone().setY(this.pos.y + 4), 3, 2); g.say2(this, 'Tôi tuyên bố — tôi thắng!'); }
        break;
      }
      case 'mpturret': {
        if (t >= 0.3 && !this.fired.has('tu')) {
          this.fired.add('tu');
          if (this.turret) {
            this.turret.destroy(false);
            this.minions = this.minions.filter(m => m !== this.turret);
          }
          const at = this.pos.clone().addScaledVector(fw, 1.7); at.y = this.floorAt(at);
          this.turret = new Turret(this, at); this.minions.push(this.turret);
          g.callout('THÁP PHÒNG THỦ', 'Tự động bắn hạ đạn địch và áp chế bằng hỏa lực', 'skill', this === g.player ? 'p' : 'b');
        }
        break;
      }
      case 'mpmines': {
        if (t >= 0.28 && !this.fired.has('mn')) {
          this.fired.add('mn');
          const base = o ? this.distTo(o) : 6, dir = o ? this.dirTo(o).clone() : fw.clone();
          const lat = new THREE.Vector3(-dir.z, 0, dir.x);
          for (let i = 0; i < 3; i++) {
            const along = THREE.MathUtils.clamp(base * (0.45 + i * 0.22), 2.5, 11), side = (i - 1) * 2.1;
            const P = this.pos.clone().addScaledVector(dir, along).addScaledVector(lat, side); P.y = this.floorAt(P);
            if (this.sys.mines.length >= 6) { const old = this.sys.mines.shift(); old?.mesh.removeFromParent(); }
            this.sys.mine(P);
          }
          g.callout('BÃI MÌN TÊN LỬA', 'Ba mìn gài sẵn — chạm là bật lên nổ', 'skill', this === g.player ? 'p' : 'b'); audio.lockOn();
        }
        break;
      }
      case 'mplauncher': {
        if (t >= 0.28 && !this.fired.has('ln')) {
          this.fired.add('ln');
          if (this.launcher) {
            this.launcher.destroy(false);
            this.minions = this.minions.filter(m => m !== this.launcher);
          }
          const base = this.pos.clone().addScaledVector(fw, 3.2); base.y = this.floorAt(base);
          this.launcher = new Launcher(this, base, this.yaw + Math.PI * 0.0); this.minions.push(this.launcher);
          g.callout('BỆ PHÓNG DI ĐỘNG', 'Xe phóng thả xuống — sáu tên lửa chia vùng nguy hiểm', 'skill', this === g.player ? 'p' : 'b'); audio.radio?.();
        }
        break;
      }
      case 'mpairstrike': {
        if (t >= 0.34 && !this.strikeSet) {
          this.strikeSet = true;
          const tg = o && o.alive ? o : null;
          const P = tg ? tg.pos.clone().addScaledVector(tg.vel, 0.25) : this.pos.clone().addScaledVector(fw, 8);
          P.y = this.floorAt(P);
          this.strikeP.copy(P);
          const to = _a.copy(P).sub(this.pos).setY(0); if (to.lengthSq() < 0.1) to.copy(fw); to.normalize();
          this.strikeDir.set(-to.z, 0, to.x);      // jets cross perpendicular to the line of sight
          this.flare(P);
          this.laneMarker(P, this.strikeDir, 26, 4.6, 1.15);
          g.callout('GỌI KHÔNG KÍCH', 'Khói báo hiệu — phi đội đang tới!', 'skill', this === g.player ? 'p' : 'b'); audio.siren();
        }
        if (t >= 1.15 && !this.fired.has('as')) { this.fired.add('as'); this.runStrike(this.strikeP, this.strikeDir, 26, 7, 12); }
        break;
      }
    }
    void prevT;
  }

  // ------------------------------------------------------------ set pieces
  private makeStage(P: THREE.Vector3, life: number) {
    const g = this.g;
    const lect = lecternMesh(); lect.position.copy(P);
    lect.rotation.y = this.yaw;
    g.fx.duelVisual(lect, ['lectern']);
    g.fx.addTimed(lect, life, (k) => { lect.scale.setScalar(Math.min(1, (1 - k) * life / 0.3 + 0.01) * (k * life < 0.4 ? Math.max(0.01, k * life / 0.4) : 1)); });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(this.stage.r * 0.55, this.stage.r * 0.95, 22, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe9b0).multiplyScalar(1.4), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.set(P.x, P.y + 11, P.z); cone.renderOrder = 2;
    g.fx.addTimed(cone, life, (k) => { (cone.material as THREE.MeshBasicMaterial).opacity = 0.12 * Math.min(1, k * life / 0.6) * (0.85 + 0.15 * Math.sin(k * life * 6)); });
    g.fx.ring(P, this.stage.r * 1.15, GOLD, 0.7); g.fx.runeCircle(() => this.stage.pos, life, GOLD, this.stage.r * 0.9);
  }
  private flare(P: THREE.Vector3) {
    const g = this.g, from = this.m.rig.j.handR.getWorldPosition(new THREE.Vector3());
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.4, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a1a).multiplyScalar(2) }));
    const v = new THREE.Vector3((P.x - from.x) / 0.7, (P.y - from.y) / 0.7 + 0.5 * 20 * 0.7, (P.z - from.z) / 0.7); const pos = from.clone();
    g.fx.addTimed(tube, 0.7, (k, dt) => { v.y -= 20 * dt; pos.addScaledVector(v, dt); tube.position.copy(pos); tube.rotation.x += dt * 10; g.fx.glow.spawn(pos.x, pos.y, pos.z, 0, 0.4, 0, 0.4, 0.08, 0xff3a2a, 0, 1, { kind: P_EMBER, hdr: 2.6 }); void k; });
    this.sys.at(0.7, () => { for (let i = 0; i < 70; i++) g.fx.dust.spawn(P.x + rnd(-0.4, 0.4), P.y + 0.2, P.z + rnd(-0.4, 0.4), rnd(-0.6, 0.6), rnd(2, 4.5), rnd(-0.6, 0.6), rnd(1.4, 2.2), rnd(0.2, 0.4), i % 2 ? 0xff3a2a : 0xff7a5a, -0.2, 0.8); g.fx.pillar(P.clone(), 0xff2a1a, 1.4, 0.35, 16); });
  }
  private laneMarker(C: THREE.Vector3, axis: THREE.Vector3, len: number, width: number, life: number) {
    const g = this.g;
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(len, width), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a2a).multiplyScalar(1.6), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    lane.rotation.x = -Math.PI / 2; lane.rotation.z = -Math.atan2(axis.z, axis.x) * 1; lane.rotation.order = 'YXZ'; lane.rotation.set(-Math.PI / 2, 0, 0);
    const holder = new THREE.Group(); holder.add(lane); holder.position.set(C.x, C.y + 0.08, C.z); holder.rotation.y = Math.atan2(-axis.z, axis.x); lane.renderOrder = 3;
    g.fx.duelVisual(holder, ['lane', 0xff3a2a, len, width], () => lane.material.opacity);
    g.fx.addTimed(holder, life + 0.7, (k) => { (lane.material as THREE.MeshBasicMaterial).opacity = 0.15 + 0.35 * (Math.sin((1 - k) * (life + 0.7) * 20) > 0 ? 1 : 0.4) * Math.min(1, k * 3); });
  }
  /** two jets sweep the lane, each bomb dropping where it should: a strip of explosions the foe has to leave */
  private runStrike(C: THREE.Vector3, axis: THREE.Vector3, len: number, nBombs: number, dmg: number) {
    const g = this.g, dur = 0.95;
    const start = C.clone().addScaledVector(axis, -len / 2).setY(C.y + 15), end = C.clone().addScaledVector(axis, len / 2).setY(C.y + 15);
    audio.thunder(); audio.siren();
    for (let j = 0; j < 2; j++) {
      const jet = jetMesh(); const off = (j ? 1 : -1) * 2.4;
      const sideV = new THREE.Vector3(-axis.z, 0, axis.x).multiplyScalar(off);
      jet.lookAt(_b.copy(axis).add(jet.position)); jet.rotation.y = Math.atan2(axis.x, axis.z); jet.scale.setScalar(1.3);
      g.fx.duelVisual(jet, ['jet']);
      g.fx.addTimed(jet, dur + 0.5, (k) => {
        const a = Math.min(1, (1 - k) * (dur + 0.5) / dur); jet.position.lerpVectors(start, end, a).add(sideV);
        if (Math.random() < 0.8) g.fx.glow.spawn(jet.position.x - axis.x * 2, jet.position.y, jet.position.z - axis.z * 2, 0, 0, 0, 0.4, 0.2, 0xff8a3a, 0, 2, { kind: P_EMBER, hdr: 2.2 });
        if (Math.random() < 0.9) g.fx.dust.spawn(jet.position.x - axis.x * 2.2, jet.position.y, jet.position.z - axis.z * 2.2, 0, 0, 0, 0.9, 0.3, 0xdedee6, 0, 1);
      });
    }
    g.fx.light(C.clone().setY(C.y + 12), 0xffffff, 10, 0.4, 20);
    for (let i = 0; i < nBombs; i++) {
      const f = (i + 0.5) / nBombs, P = C.clone().addScaledVector(axis, (f - 0.5) * len * 0.9); P.y = this.floorAt(P);
      this.sys.sky(P, { delay: f * dur * 0.9 + 0.15, dmg: Math.round(dmg * this.dmgMult), r: 3.4, size: 1.7, napalm: true, kb: 6, up: 6, label: 'KHÔNG KÍCH', show: false, fall: 0.3, h: 15 });
    }
  }

  // ------------------------------------------------------------ Ōgi: Chiến Dịch Tên Lửa Tổng Lực
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear(); this.applyStyle(1); this.ultEv = [];
    const o = this.cinematicTarget();
    this.ultOpp = o;
    if (o && o.state !== 'ult') this.ultHold.take(o);
    if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); }
    g.callout(...(ULTIMATES.missile as [string, string]), 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Chiến dịch tên lửa tổng lực');
    g.cineShot('mp_ult', this);
    g.say2(this, 'Hôm nay, chúng ta sẽ có chiến dịch đẹp nhất lịch sử. Tin tôi đi!');
    audio.siren(); audio.charge(); g.flash(0.5);
    g.fx.runeCircle(() => this.pos, 1.9, GOLD, 4.4); g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.9, 1.5, 0.7);
    this.stage.on = true; this.stage.t = 0; this.stage.pos.copy(this.pos).setY(this.floorAt());
    this.makeStage(this.stage.pos, 7.5);
    // the whole campaign is a script of timed events
    const at = (t: number, fn: () => void) => this.ultEv.push({ t, fn });
    const foePos = () => (this.ultOpp ? this.ultOpp.pos.clone() : this.pos.clone().addScaledVector(this.facing(), 8));
    const mine = this === g.player ? 'p' : 'b';
    for (let i = 0; i < 3; i++) at(0.5 + i * 0.5, () => { const tgt = this.ultOpp; if (tgt) this.sys.reticle(() => tgt.pos, 0.55, i < 2 ? 0xffd23a : 0xff2a1a); audio.lockOn(); g.flash(0.1); });
    at(1.9, () => g.callout('TẦNG 1 · PHÁO ĐÀI TỪ TRÊN CAO', 'Bom rơi từ bầu trời trên vòng khóa', 'skill', mine));
    for (let i = 0; i < 12; i++) at(1.9 + i * 0.11, () => {
      const c = foePos(), a = i * 2.4, r = i < 3 ? this.g.combatRange(0, 0.5) : 3.6 + (i % 3) * 1.5;
      const P = c.clone(); P.x += Math.cos(a) * r; P.z += Math.sin(a) * r; P.y = this.floorAt(P);
      this.sys.sky(P, { delay: 0.55, dmg: i < 3 ? 6 : 4, r: i < 3 ? 3.0 : 2.4, size: 1.5, napalm: i % 2 === 0, kb: 2, up: 2, label: i < 3 ? 'TẦNG 1' : undefined, fall: 0.3, h: 18 });
    });
    at(3.7, () => g.callout('TẦNG 2 · BÃO TÊN LỬA TRUY ĐUỔI', 'Mười tên lửa bay vòng rồi khóa mục tiêu', 'skill', mine));
    for (let i = 0; i < 10; i++) at(3.7 + i * 0.09, () => {
      const tgt = this.ultOpp, pm = this.muzzle(i % 2 ? 'L' : 'R', new THREE.Vector3()), fw = this.facing(new THREE.Vector3());
      const dir0 = fw.applyAxisAngle(UP, (i - 4.5) * 0.28); dir0.y = 0.9;
      this.sys.homing(pm, dir0, tgt, { dmg: 3.5, curl: (i % 2 ? 1 : -1) * (1.2 + (i % 4) * 0.2), lock: 0.45 + i * 0.05, speed: 26 });
      g.fx.smoke(pm, 4, 0xeeeeff, 1.4, 0.3); this.mm.podL.position.z -= 0.1; this.mm.podR.position.z -= 0.1;
    });
    at(5.5, () => { g.callout('TẦNG 3 · KHÔNG KÍCH DIỆN RỘNG', 'Phi đội oanh tạc một dải dài', 'skill', mine); const C = foePos(), ax = _a.set(-this.facing().z, 0, this.facing().x).normalize().clone(); this.flare(C); this.laneMarker(C, ax, 26, 5, 1.0); this.sys.at(1.0, () => this.runStrike(C, ax, 26, 8, 5)); });
    at(7.1, () => { g.callout('BẮN TÊN LỬA TỔNG THỐNG', 'Quả tên lửa lớn nhất — đẹp nhất — lịch sử', 'ult', mine); g.cineShot('mp_ultEnd', this); audio.siren(); audio.charge(); const C = foePos(); this.sys.marker(C, 8, 1.6, 0xff2a1a); g.fx.runeCircle(() => C, 1.6, RED, 7); g.say2(this, 'Và bây giờ... màn kết thúc.'); });
    at(7.2, () => { const C = foePos(); C.y = this.floorAt(C); this.sys.sky(C, { delay: 1.5, dmg: 52, r: 8.2, size: 4.2, napalm: true, kb: 14, up: 15, label: 'TÊN LỬA TỔNG THỐNG', fall: 0.7, h: 42, show: false }); });
    at(8.75, () => { const C = foePos(); this.fireworks(C.clone().setY(C.y + 6), 14, 7); g.fx.pillar(C.clone(), FIRE, 1.4, 3.4, 26); g.slowmo(0.25, 1.0); g.post.impactFrame(0.08, FIRE); });
  }
  updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT, o = this.ultOpp;
    for (let i = this.ultEv.length - 1; i >= 0; i--) if (this.ultEv[i].t <= t) { const ev = this.ultEv[i]; this.ultEv.splice(i, 1); ev.fn(); }
    this.moodDim = t < 10.8 ? Math.min(0.55, t * 0.5) : 0; this.moodCol = 0x1a0e18;
    const END = 10.6;
    let pose: Pose = merge(MPST[1], torso(0, 0));
    if (t < 1.9) {
      g.fx.aura(this.pos, Math.random() < 0.5 ? RED : GOLD, 3, 2.2); g.fx.chargeIn(this.pos, GOLD, 2, 3.4);
      pose = t < 0.6 ? merge(torso(0, -0.1), MPST[1], { armR: [-2.9, 0.1, -0.2], elbowR: [-0.1, 0, 0], handR: [0.3, 0, 0] }) : merge(torso(0, -0.2), { thighL: [-0.12, 0, 0.4], thighR: [-0.12, 0, -0.4] }, { armR: [-0.3, 0.2, -2.7], elbowR: [-0.2, 0, 0], armL: [-0.3, -0.2, 2.7], elbowL: [-0.2, 0, 0], handL: [0.4, 0, 0], head: [-0.25, 0, 0] });
      if (t > 1.0 && !this.fired.has('c1')) { this.fired.add('c1'); audio.heroicChord?.(); g.fx.ring(this.pos, 6, GOLD, 0.7); g.shake(0.3); g.fx.pillar(this.pos.clone(), GOLD, 1.1, 1.3, 14); }
    } else if (t < 3.7) {
      pose = merge(torso(0, -0.1), { thighL: [-0.12, 0, 0.4], thighR: [-0.12, 0, -0.4] }, { armR: [-1.55, 0.18, -0.1], elbowR: [-0.1, 0, 0], handR: [0.3, 0, 0], armL: [-0.7, -0.5, 1.2], elbowL: [-0.4, 0, 0] }, { head: [-0.2, 0, 0] });
    } else if (t < 5.5) {
      const k = Math.sin(t * 9);
      pose = merge(torso(k * 0.15, 0), { thighL: [-0.12, 0, 0.4], thighR: [-0.12, 0, -0.4] }, { armR: [-1.4 + k * 0.1, 0.3, -0.25], elbowR: [-0.2, 0, 0], handR: [0.2, 0, 0], armL: [-1.4 - k * 0.1, -0.3, 0.25], elbowL: [-0.2, 0, 0], handL: [0.2, 0, 0] }, { head: [-0.15, 0, 0] });
    } else if (t < 7.1) {
      pose = merge(torso(0, -0.1), { thighL: [-0.12, 0, 0.4], thighR: [-0.12, 0, -0.4] }, { armL: [-1.35, -0.4, 0.5], elbowL: [-2.3, 0, 0], handL: [0, 0, 0], armR: [-2.9, 0.1, -0.2], elbowR: [-0.1, 0, 0], handR: [0.3, 0, 0] });
    } else if (t < 8.75) {
      pose = merge(torso(0, -0.15), { thighL: [-0.12, 0, 0.4], thighR: [-0.12, 0, -0.4] }, { armR: [-0.3, 0.2, -1.9], elbowR: [-0.2, 0, 0], armL: [-0.3, -0.2, 1.9], elbowL: [-0.2, 0, 0], head: [-0.3, 0, 0] });
      g.fx.chargeIn(this.pos.clone().setY(this.pos.y + 1), RED, 2, 3.4);
    } else if (t < END) {
      if (!this.fired.has('fin')) { this.fired.add('fin'); audio.heroicChord?.(); if (o) this.ultHold.release(o); g.say2(this, 'Chiến thắng quá lớn. Quá lớn luôn!'); }
      pose = merge(torso(0, -0.2), { thighL: [-0.12, 0, 0.4], thighR: [-0.12, 0, -0.4] }, { armR: [-0.3, 0.2, -2.7], elbowR: [-0.2, 0, 0], armL: [-0.3, -0.2, 2.7], elbowL: [-0.2, 0, 0], head: [-0.3, 0, 0] });
      if (Math.random() < dt * 4) this.fireworks(this.pos.clone().setY(this.pos.y + 6), 1, 5);
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear(); this.ultHold.clear(); this.moodDim = 0; this.ultEv.length = 0; this.auth = Math.max(this.auth, 45);
    }
    // a foe that survived the 3rd tier must not stay frozen forever if the script is cut short
    if (o && t > 8.8 && o.frozen) this.ultHold.release(o);
    return pose;
  }

  // ------------------------------------------------------------ per-frame
  protected override postUpdate(dt: number) {
    const g = this.g, m = this.mm, tm = g.time, sp = Math.hypot(this.vel.x, this.vel.z);
    m.tie.rotation.x = 0.1 + Math.min(1.1, sp * 0.1) + Math.sin(tm * 4) * 0.05 + (this.state === 'hurt' ? 0.7 : 0) + Math.max(0, -this.vel.y) * 0.03;
    m.hair.rotation.x = Math.sin(tm * 3) * 0.04 + (this.state === 'hurt' || this.state === 'down' ? -0.4 : 0); m.hair.position.y = 0.28 + (this.state === 'hurt' ? 0.04 : 0);
    m.coat.rotation.x = 0.08 + Math.min(0.9, sp * 0.07) + (this.state === 'attack' ? 0.2 : 0); m.antenna.rotation.z = Math.sin(tm * 5 + sp) * 0.08 + Math.min(0.4, sp * 0.03);
    m.podL.position.z += (0 - m.podL.position.z) * Math.min(1, dt * 12); m.podR.position.z += (0 - m.podR.position.z) * Math.min(1, dt * 12);
    // humorous flinch on top of the shared hurt pose: the head snaps back, the chest puffs
    if (this.state === 'hurt') { this.m.rig.j.head.rotation.x -= 0.25; this.m.rig.j.chest.rotation.x -= 0.15; }
    const lampOn = this.cmd.on || this.auth >= 60 ? (Math.sin(tm * 10) > 0 ? 1 : 0.3) : this.inStage ? 0.8 : 0.25;
    this.lampMats.forEach((l) => l.emissive.setRGB(0.5 * lampOn, 0.06 * lampOn, 0.04 * lampOn));
    // stage, Executive Order clocks; passive "speed of office" on cooldowns while empowered
    if (this.stage.on) {
      this.stage.t += dt;
      if (this.inStage) { this.auth = this.cmd.on ? this.auth : Math.min(99.5, this.auth + dt * 3.2); if (Math.random() < dt * 14) g.fx.glow.spawn(this.pos.x + rnd(-0.5, 0.5), this.pos.y + 0.1, this.pos.z + rnd(-0.5, 0.5), 0, rnd(1, 3), 0, 0.6, 0.05, GOLD, 0, 1, { kind: P_EMBER, hdr: 2.2 }); }
      if (this.stage.t >= this.stage.life) this.stage.on = false;
    }
    if (this.cmd.on) { this.cmd.t += dt; if (this.cmd.t >= this.cmd.life) { this.cmd.on = false; this.auth = 25; g.fx.ring(this.pos, 4, GOLD, 0.5); } }
    else if (this.state !== 'ult' && this.calmT > 4 && this.auth > 0) this.auth = Math.max(0, this.auth - dt * 1.5);
    if (this.cmd.on || this.inStage) for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt * 0.5);
    this.sys.update(dt);
    this.turret?.update(dt); this.launcher?.update(dt);
    if (this.turret && !this.turret.alive) { this.minions = this.minions.filter((x) => x !== this.turret); this.turret = null; }
    if (this.launcher && !this.launcher.alive) { this.minions = this.minions.filter((x) => x !== this.launcher); this.launcher = null; }
  }
  override doHit(h: HitDef) { super.doHit(h); }
  /** unused default hit visuals are replaced by theatrical ones */
  protected override hitFx(h: HitDef) {
    const g = this.g, fw = this.facing(new THREE.Vector3());
    if (h.vfx === 'speech') return;
    if (h.vfx === 'blast') { const p = this.center(new THREE.Vector3()).addScaledVector(fw, 1.8); g.fx.star(p, 0xffd36a, 3, 0.14, 6); g.fx.sphereBurst(p, 2.4, FIRE, 0.25, 1.6); g.fx.sparks(p, 16, 0xffc060, 11, 0.07); g.shake(0.4); audio.boom(); return; }
    if (h.vfx === 'shoulder') { const p = this.center(new THREE.Vector3()).addScaledVector(fw, 1.1); g.fx.star(p, WHITE, 2.4, 0.1, 4); g.fx.pressureLines(p, fw, 8, GOLD, 1.2); audio.martialSwing(1.2); return; }
    super.hitFx(h);
  }
  protected override tryCustomDefense(): boolean { return false; }
}

export { missileMesh };
