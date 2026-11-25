import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildHancock, type HancockModel } from './hancockModel';
import { HST, NV_CHAINS, NV_COST, NV_HUD_SKILLS, HANCOCK_CHARGE, HANCOCK_PROUD, HU_POSES, hancockLocomotion } from './hancockMoves';
import type { HitDef, MoveDef } from './moves';
import { THEMES, P_EMBER, rnd, type FxTheme } from './fx';
import { LimbRibbon } from './charVfx';
import { merge, torso } from './poses';
import type { Pose } from './rig';
import { burn, CinematicHold, holdable } from './fighterUtil';
import { StoneSystem, isStatue, stoneRatio } from './stone';
import { characterAudio } from './audio';
const audio = characterAudio('nuvuong');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Vector3(), _r = new THREE.Vector3();
const PINK = 0xff5fb0, ROSE = 0xffb0d8, GOLD = 0xffd86a, DEEP = 0xc2185b, WH = 0xffffff;

const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
const bGeo = new THREE.BoxGeometry(1, 1, 1);
/** a pixel-art heart built from cubes (additive, HDR) — spins like a coin so it reads from every angle */
function heartMesh(size: number, col: number, k = 2.2) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false });
  HEART.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== 'X') return;
    const m = new THREE.Mesh(bGeo, mat); m.scale.set(size, size, size * 0.7); m.position.set((x - 3) * size, (HEART.length - 1 - y - 2.5) * size, 0); g.add(m);
  }));
  g.userData.mat = mat; g.userData.noGhost = true;
  return g;
}

interface Orb {
  m: THREE.Group; pos: THREE.Vector3; vel: THREE.Vector3; t: number; life: number; dmg: number; stone: number; charm: number; r: number;
  kind: 'kiss' | 'wave' | 'seek'; hit: Set<Target>; target: Target | null; size: number; fall: boolean; offs: THREE.Vector3;
}

/**
 * Hanquin — Nữ Vương Hóa Thạch.
 *  Mị Lực builds from poise (standing proud), landed kicks and perfect Kiêu Hãnh; it spends on charm techniques.
 *  Every blow seeds MERO MERO in the victim: charm → entranced hold → stone creeping from the point of impact → a statue.
 *  See stone.ts for the four distinct states and how each is countered.
 */
export class Hancock extends Player {
  hm: HancockModel;
  ss: StoneSystem;
  ribbons: { R: LimbRibbon; L: LimbRibbon };
  /** Mị Lực */
  mi = 20; private lastHitT = -9; private poseT = 0; private lastHp = 0; posedAt = -9; private lastGaze = 0;
  orbs: Orb[] = [];
  gaze = { on: false, t: 0, from: new THREE.Vector3(), to: new THREE.Vector3() };
  zone = { on: false, t: 0, life: 6, R: 4.8, c: new THREE.Vector3(), taken: 0, tick: 0 };
  private sched: { t: number; fn: () => void }[] = [];
  private ultHold = new CinematicHold();
  private bigHeart: THREE.Group | null = null;

  get ultimateHeart() { return this.bigHeart; }

  constructor(g: Game) {
    super(g);
    this.hm = this.m as HancockModel;
    this.char = 'nuvuong';
    this.maxHp = 255; this.hp = 255; this.lastHp = 255;
    this.walkSpeed = 7.2; this.runSpeed = 10.4;
    this.radius = 0.5; this.height = 2.3;
    this.auraCols = [PINK, GOLD];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'nv_vo', skl: 'nv_fan' };
    this.chargeTimes = { atk: 0.55, skl: 0.6 };
    this.hudSkills = NV_HUD_SKILLS;
    this.bladed = false;
    this.introQuote = 'Hãy nhìn ta thật kỹ — đó là điều cuối cùng ngươi còn làm được.';
    this.winQuotes = ['Ta đẹp. Vì thế ta luôn thắng.', 'Đứng yên đi, bức tượng này rất hợp với ngươi.', 'Thua ta không phải điều đáng xấu hổ — đó là vinh dự.'];
    this.ss = new StoneSystem(g, p => this.floorAt(p));
    this.ribbons = {
      R: new LimbRibbon(g.scene, PINK, ROSE, g.fx.timeU, 0.3),
      L: new LimbRibbon(g.scene, PINK, ROSE, g.fx.timeU, 0.3),
    };
  }

  protected build(): HeroModel { return buildHancock(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return HST[s] ?? HST[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return hancockLocomotion(phase, speed01); }
  protected chargePose(): Pose { return HANCOCK_CHARGE; }
  protected override idlePose(): Pose { return this.poseT > 0.4 ? merge(HANCOCK_PROUD, { hips: [0, Math.sin(this.g.time * 1.4) * 0.05, 0] }) : super.idlePose(); }
  override updateSpirit() { /* bare-handed */ }
  override applyStyle(s: number, force = false) { if (s === this.style && !force) return; this.style = s; }
  override get theme(): FxTheme { return THEMES.nuvuong; }
  override setVisible(v: boolean) {
    this.root.visible = v; this.m.spirit.visible = false;
    Object.values(this.ribbons).forEach(r => { r.mesh.visible = v; });
    if (!v) this.clearAll();
  }
  get tier(): 0 | 1 | 2 { return this.mi >= 70 ? 2 : this.mi >= 35 ? 1 : 0; }
  override get resource(): Resource {
    const label = this.zone.on ? 'VƯƠNG GIỚI · MỊ LỰC' : this.tier === 2 ? 'MỊ LỰC · NỮ HOÀNG' : this.tier === 1 ? 'MỊ LỰC · KIÊU SA' : this.poseT > 0.4 ? 'MỊ LỰC · TẠO DÁNG' : 'MỊ LỰC';
    return { v: this.mi, max: 100, label, color: this.tier === 2 ? '#ffd86a' : '#ff5fb0', hot: this.tier === 2 };
  }
  override get statusText(): string | null {
    if (this.zone.on) return `Vương Giới ${Math.ceil(this.zone.life - this.zone.t)}s · địch trong vòng bị chậm, đá nhú dần · vỡ khi nhận 22 sát thương (${Math.round(this.zone.taken)}/22)`;
    if (this.poseT > 0.4) return 'Tạo dáng: hồi Mị Lực nhanh — nhưng bị đánh sẽ mất dáng';
    if (this.tier === 2) return 'Nữ Hoàng: đòn đá gieo đá mạnh · ánh mắt rộng hơn · nụ hôn bắn ba tia';
    if (this.tier === 1) return 'Kiêu Sa: mọi đòn bắt đầu gieo đá một phần';
    return 'Mị Lực thấp: đòn chỉ gây mê mẩn nhẹ — tạo dáng hoặc đá trúng để tăng';
  }
  protected override moveSpeedMult(): number { return (this.tier >= 1 ? 1.05 : 1) * (this.tier >= 2 ? 1.04 : 1); }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.clearAll(); this.ultTargets = [];
    this.mi = 20; this.lastHitT = this.g.time; this.poseT = 0; this.lastHp = this.hp; this.posedAt = -9;
  }
  private clearAll() {
    for (const o of this.orbs) this.killOrb(o, false);
    this.orbs.length = 0; this.sched.length = 0; this.zone.on = false; this.gaze.on = false;
    this.ss.clear(); this.ultHold.clear();
    if (this.bigHeart) { this.bigHeart.removeFromParent(); (this.bigHeart.userData.mat as THREE.Material).dispose(); this.bigHeart = null; }
  }
  gainMi(a: number) {
    const b = this.mi; this.mi = Math.min(100, this.mi + a); this.lastHitT = this.g.time;
    if (b < 35 && this.mi >= 35) this.g.fx.ring(this.pos, 2.6, PINK, 0.4);
    if (b < 70 && this.mi >= 70) { this.g.callout('NỮ HOÀNG', 'Mị Lực đỉnh điểm — đá lan nhanh hơn', 'skill', this === this.g.player ? 'p' : 'b'); audio.charge(); this.g.fx.star(this.center(_c), GOLD, 2.2, 0.14, 6); }
  }
  private later(sec: number, fn: () => void) { this.sched.push({ t: sec, fn }); }

  // ---------------------------------------------------------------- orbs (kisses, heart waves)
  private spawnOrb(kind: Orb['kind'], pos: THREE.Vector3, dir: THREE.Vector3, o: { speed: number; dmg: number; stone: number; charm: number; r: number; size: number; life?: number; target?: Target | null; fall?: boolean }) {
    const m = heartMesh(o.size, kind === 'wave' ? ROSE : PINK, kind === 'kiss' ? 2.6 : 2.0);
    m.position.copy(pos); this.g.scene.add(m);
    this.orbs.push({ m, pos: pos.clone(), vel: dir.clone().normalize().multiplyScalar(o.speed), t: 0, life: o.life ?? 1.8, dmg: o.dmg, stone: o.stone, charm: o.charm, r: o.r, kind, hit: new Set(), target: o.target ?? null, size: o.size, fall: !!o.fall, offs: new THREE.Vector3(this.g.combatRange(-0.3, 0.3), this.g.combatRange(0.3, 1.8), this.g.combatRange(-0.3, 0.3)) });
    audio.photon();
  }
  private killOrb(o: Orb, fx = true) {
    if (fx) { this.g.fx.sphereBurst(o.pos, o.size * 3, ROSE, 0.22); this.g.fx.sparks(o.pos, 8, PINK, 6, 0.05); }
    this.g.scene.remove(o.m); (o.m.userData.mat as THREE.Material).dispose(); o.t = 99;
  }
  private mouth(out: THREE.Vector3) { return this.hm.rig.mouth.getWorldPosition(out); }
  private fireKiss(spread = 0, fall = false) {
    const o = this.hostile, fw = this.facing(_v2).clone();
    if (spread) fw.applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
    const lead = this.ai ? this.ai.leadFor(11) : 0; if (lead) fw.applyAxisAngle(new THREE.Vector3(0, 1, 0), lead);
    const from = this.mouth(new THREE.Vector3()).addScaledVector(fw, 0.4);
    if (fall) fw.y = -0.55;
    const tier = this.tier;
    this.spawnOrb('kiss', from, fw, { speed: 11.5, dmg: 9 + tier * 2, stone: 40 + tier * 10, charm: 24, r: 0.9, size: 0.16, life: 1.7, target: o, fall: !fall });
    this.g.fx.star(from, ROSE, 1.2, 0.12, 4); this.g.fx.ring(from, 0.9, PINK, 0.2, from.y - this.pos.y);
  }
  private updateOrbs(dt: number) {
    const g = this.g;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i]; o.t += dt;
      if (o.t >= o.life || o.t >= 99) { if (o.t < 99) this.killOrb(o); this.orbs.splice(i, 1); continue; }
      const tgt = o.target && o.target.alive ? o.target : null;
      if (tgt && (o.kind === 'seek' || (o.kind === 'kiss' && o.fall))) {
        const want = _v.set(tgt.pos.x, tgt.pos.y + (o.kind === 'seek' ? o.offs.y : tgt.height * 0.55), tgt.pos.z).sub(o.pos);
        const sp = o.vel.length();
        if (o.kind === 'seek') o.vel.lerp(want.normalize().multiplyScalar(sp), Math.min(1, dt * 9));
        else { o.vel.y += (want.y - o.pos.y * 0 - 0) * dt * 1.2; o.vel.y = THREE.MathUtils.clamp(o.vel.y, -3, 3); const h = Math.atan2(want.x, want.z), cur = Math.atan2(o.vel.x, o.vel.z); let d = h - cur; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; const turn = THREE.MathUtils.clamp(d, -dt * 0.9, dt * 0.9) * (this.tier >= 1 ? 1 : 0.4), hs = Math.hypot(o.vel.x, o.vel.z); o.vel.x = Math.sin(cur + turn) * hs; o.vel.z = Math.cos(cur + turn) * hs; }
      }
      o.pos.addScaledVector(o.vel, dt);
      o.m.position.copy(o.pos); o.m.rotation.y += dt * 7; o.m.rotation.z = Math.sin(o.t * 6) * 0.15;
      const pulse = 1 + Math.sin(o.t * 14) * 0.08; o.m.scale.setScalar(pulse);
      if (Math.random() < dt * 60) g.fx.glow.spawn(o.pos.x + rnd(-0.2, 0.2), o.pos.y + rnd(-0.2, 0.2), o.pos.z + rnd(-0.2, 0.2), -o.vel.x * 0.1, rnd(0, 1), -o.vel.z * 0.1, 0.4, o.size * 0.7, Math.random() < 0.5 ? PINK : ROSE, 0, 1, { kind: P_EMBER, hdr: 2.6 });
      if (o.pos.y < this.floorAt(o.pos) + 0.1) { o.pos.y = this.floorAt(o.pos) + 0.1; o.vel.y = Math.abs(o.vel.y) * 0.2; }
      if (o.kind === 'seek') { if (tgt && o.pos.distanceTo(_v.set(tgt.pos.x, tgt.pos.y + o.offs.y, tgt.pos.z)) < 0.7) { this.seekLanded(o, tgt); this.killOrb(o); this.orbs.splice(i, 1); } continue; }
      for (const e of this.foesNear(o.pos, 3)) {
        if (!e.alive || o.hit.has(e) || e.state === 'ult') continue;
        if (Math.hypot(e.pos.x - o.pos.x, e.pos.z - o.pos.z) > o.r + e.radius * 0.8 || Math.abs(e.pos.y + e.height * 0.5 - o.pos.y) > 1.5 + e.height * 0.3) continue;
        if (e instanceof Player && e.state === 'dodge' && e.st < 0.26) continue;
        o.hit.add(e);
        this.orbHit(o, e);
        this.killOrb(o); this.orbs.splice(i, 1); break;
      }
    }
  }
  private orbHit(o: Orb, e: Target) {
    const g = this.g, dir = _v.copy(o.vel).setY(0).normalize().clone();
    const inZ = this.zone.on && this.inZone(e);
    if (!this.strike(e, o.dmg, 2, 1, 'light', dir, 'heavy', 0.05, 0.25, true)) return;
    this.ss.petrify(e, o.stone * (inZ ? 1.3 : 1), o.pos.clone(), this); this.ss.charm(e, o.charm, this);
    this.gainMi(5);
    g.post.shockAt(o.pos.clone(), 0.7, 1.2, 0.4); g.fx.ring(o.pos, 2.2, PINK, 0.35, o.pos.y - e.pos.y);
    this.heartTrace(o.pos.clone(), this.yaw, 0.7, ROSE, false);
    audio.hit('heavy');
  }
  private seekLanded(o: Orb, e: Target) {
    const g = this.g, at = o.pos.clone();
    burn(g, this, e, g.duel ? 3 : 8, _v.set(0, 0, 1), 'MẠN');
    this.ss.burstAt(at, 10, 0.8); g.fx.sparks(at, 8, ROSE, 8, 0.07); g.fx.sphereBurst(at, 0.7, PINK, 0.2); audio.crackle(); g.shake(0.15);
  }

  /** a heart-shaped outline drawn in light around `at` (vertical, or flat on the floor) */
  private heartTrace(at: THREE.Vector3, yaw: number, scale = 1, col = PINK, ground = false) {
    const g = this.g, N = 36;
    const right = _r.set(Math.cos(yaw), 0, -Math.sin(yaw)).clone(), fw = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, hx = Math.pow(Math.sin(a), 3), hy = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16;
      const px = hx * scale * 1.5, py = (hy + 0.1) * scale * 1.5;
      const p = ground ? at.clone().addScaledVector(right, px).addScaledVector(fw, py) : at.clone().addScaledVector(right, px).setY(at.y + py);
      const vx = ground ? right.x * hx * 1.4 + fw.x * hy * 1.4 : right.x * hx * 1.4, vz = ground ? right.z * hx * 1.4 + fw.z * hy * 1.4 : right.z * hx * 1.4;
      g.fx.glow.spawn(p.x, p.y + (ground ? 0.12 : 0), p.z, vx, ground ? rnd(0.2, 0.8) : hy * 1.4, vz, 0.65, 0.12 * Math.max(0.6, scale * 0.6), i % 3 ? col : WH, 0, 2.2, { hdr: 2.8 });
    }
  }

  // ---------------------------------------------------------------- zone: Vương Giới Mị Lực
  private startZone() {
    const g = this.g, z = this.zone;
    z.on = true; z.t = 0; z.life = 6 + this.tier * 0.8; z.R = 4.8 + this.tier * 0.5; z.c.copy(this.groundPoint(this.pos.clone())); z.taken = 0; z.tick = 0;
    g.callout('VƯƠNG GIỚI MỊ LỰC', 'Vòng trái tim: địch trong vòng chậm lại, đá nhú dần — đánh nặng làm vỡ vòng', 'skill', this === g.player ? 'p' : 'b');
    g.fx.runeCircle(() => z.c, z.life, PINK, z.R); g.fx.ring(z.c, z.R, PINK, 0.8, 0.1); g.fx.ring(z.c, z.R * 0.6, GOLD, 0.7, 0.12);
    this.heartTrace(z.c.clone(), this.yaw, z.R * 0.62, PINK, true);
    audio.gong(); g.shake(0.4); g.flash(0.25); this.lastHp = this.hp;
  }
  endZone(broken = false) {
    const z = this.zone; if (!z.on) return; z.on = false;
    this.g.fx.ring(z.c, z.R, broken ? WH : PINK, 0.5, 0.1);
    if (broken) { this.g.callout('VƯƠNG GIỚI VỠ!', 'Vòng trái tim bị đánh nát', 'perfect', this === this.g.player ? 'p' : 'b'); this.mi = Math.max(0, this.mi - 18); this.g.shake(0.4); audio.shatter(0.8); }
  }
  inZone(e: Target) { const z = this.zone; return z.on && Math.hypot(e.pos.x - z.c.x, e.pos.z - z.c.z) < z.R && Math.abs(e.pos.y - z.c.y) < 3.2; }
  private updateZone(dt: number) {
    const g = this.g, z = this.zone; if (!z.on) return;
    z.t += dt;
    if (this.hp < this.lastHp) z.taken += this.lastHp - this.hp;
    if (z.t >= z.life) { this.endZone(); return; }
    if (z.taken >= 22 || Math.hypot(this.pos.x - z.c.x, this.pos.z - z.c.z) > z.R + 4) { this.endZone(true); return; }
    // the sigil breathes: a heart outline of light on the floor edge
    if (Math.random() < dt * 30) {
      const a = rnd(0, 6.283), hx = Math.pow(Math.sin(a), 3), hy = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16, k = z.R * 0.72;
      g.fx.glow.spawn(z.c.x + hx * k, z.c.y + 0.1, z.c.z + hy * k, 0, rnd(1, 2.5), 0, 0.8, 0.09, Math.random() < 0.5 ? PINK : ROSE, 0, 0.5, { kind: P_EMBER, hdr: 2.6 });
    }
    if (Math.hypot(this.pos.x - z.c.x, this.pos.z - z.c.z) < z.R) this.mi = Math.min(100, this.mi + dt * 3.5);
    const o = this.hostile;
    if (o && o.alive && o.state !== 'ult' && this.inZone(o) && !g.inputLocked()) {
      this.ss.charm(o, dt * 14, this); this.ss.petrify(o, dt * 4.2, null, this);
    }
    this.moodDim = 0.25; this.moodCol = PINK; this.moodAmt = 0.45;
  }

  // ---------------------------------------------------------------- defence: Kiêu Hãnh
  protected override tryCustomDefense(_dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    if (this.state === 'attack' && this.move?.special === 'pose' && this.mt >= 0.04 && this.mt <= 0.5 && !this.fired.has('posed') && !fromProj) {
      this.fired.add('posed'); this.posedAt = g.time; this.counterT = 0.9;
      this.gainMi(20);
      g.callout('KIÊU HÃNH', 'Đòn đánh trượt khỏi nữ vương — kẻ ra đòn bị mê hoặc', 'perfect', this === g.player ? 'p' : 'b');
      audio.guardPerfect(); g.hitstop(0.1); g.flash(0.3); g.shake(0.3);
      g.fx.ring(this.pos, 3.4, PINK, 0.5, 0.1); g.fx.star(this.center(_c), WH, 3, 0.16, 8);
      this.heartTrace(this.center(new THREE.Vector3()).setY(this.pos.y + 2.9), this.yaw + Math.PI, 0.8, ROSE, false);
      if (attacker) { this.ss.charm(attacker, 70, this); this.ss.petrify(attacker, 14, null, this); }
      void dir;
      return true;
    }
    return false;
  }

  protected override dodgePose(back: boolean, _k: number): Pose { return back ? merge(torso(0.2, -0.3), HST[1]) : merge(torso(0, 0.6), HST[3]); }
  protected override onDodgeStart() { this.g.fx.dustPuff(this.pos, 4, 0xe0b8c8, 1); this.g.fx.ring(this.pos, 1.5, PINK, 0.25, 0.08); }
  protected override onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.05; this.g.fx.ghost(this.root, PINK, 0.25, 0.4); } }

  // ---------------------------------------------------------------- selection
  override selectAttack(): string {
    const g = this.g, o = this.hostile;
    if (!this.grounded) { this.airStep++; return 'nv_air1'; }
    if (g.time - this.posedAt < 1.3 && this.counterT > 0) { this.counterT = 0; return 'nv_phan'; }
    if (o && this.distTo(o) < 4.2 && (isStatue(o) || stoneRatio(o) >= 0.4)) return 'nv_vo';
    const rel = this.intent();
    if (rel === 'back') return 'nv_pose';
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'nv_r1';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = NV_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'nv_air2';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'nv_dance';
    else { const r = this.intent(); id = r === 'fwd' ? 'nv_gaze' : r === 'back' ? 'nv_zone' : 'nv_kiss'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['nv_kiss', 'nv_gaze', 'nv_dance', 'nv_zone'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  override startMove(id: string) {
    const cost = NV_COST[id] ?? 0, g = this.g;
    if (cost > 0 && this.mi < cost) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.6), 0, 'info', `CẦN ${cost} MỊ LỰC`); return; }
    if (cost > 0) this.mi -= cost;
    super.startMove(id);
  }
  protected override moveStarted(mv: MoveDef) {
    const g = this.g;
    if (mv.special === 'gaze') { audio.charge(); this.gaze.on = false; }
    if (mv.special === 'fan') { audio.charge(); g.fx.chargeIn(this.pos, PINK, 6, 3.2); }
    if (mv.special === 'zone') audio.charge();
    if (mv.special === 'pose') { g.fx.ring(this.pos, 1.6, ROSE, 0.3, 0.1); this.poseT = 0; }
    if (mv.special === 'dance') { audio.dash(); g.fx.ring(this.pos, 2, PINK, 0.3, 0.1); }
  }

  // ---------------------------------------------------------------- move logic
  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, o = this.hostile, fw = this.facing(new THREE.Vector3());
    switch (mv.special) {
      case 'kiss': {
        if (t >= 0.2 && prevT < 0.2) { this.fireKiss(0); if (this.tier >= 2) { this.fireKiss(0.26); this.fireKiss(-0.26); } }
        break;
      }
      case 'airkiss': if (t >= 0.18 && prevT < 0.18) { this.fireKiss(0, true); if (this.tier >= 1) this.fireKiss(0.2, true); } break;
      case 'gaze': this.gazeTick(t, prevT, dt, o, fw); break;
      case 'zone': if (t >= 0.35 && prevT < 0.35) this.startZone(); if (t < 0.35 && Math.random() < dt * 40) g.fx.glow.spawn(this.pos.x + rnd(-1.5, 1.5), this.pos.y + 0.1, this.pos.z + rnd(-1.5, 1.5), 0, rnd(2, 4), 0, 0.6, 0.08, PINK, 0, 0.5, { kind: P_EMBER, hdr: 2.4 }); break;
      case 'fan': {
        if (t < 0.6) { if (Math.random() < dt * 50) { const p = this.center(new THREE.Vector3()).add(_v.set(rnd(-3, 3), rnd(-0.5, 1.5), rnd(-3, 3))); g.fx.glow.spawn(p.x, p.y, p.z, (this.pos.x - p.x) * 2.5, (this.pos.y + 1.3 - p.y) * 2.5, (this.pos.z - p.z) * 2.5, 0.4, 0.09, Math.random() < 0.5 ? PINK : ROSE, 0, 0, { hdr: 2.8 }); } g.post.warpKey('nvfan', this.center(new THREE.Vector3()), 1, 2.2, 0.3 + t * 0.4, 0.1); }
        if (t >= 0.62 && prevT < 0.62) this.castFan();
        break;
      }
      case 'heartspin': {
        if (t >= 0.5 && prevT < 0.5) {
          const from = this.center(new THREE.Vector3()).addScaledVector(fw, 1.2);
          this.spawnOrb('wave', from, fw, { speed: 14, dmg: 6 + this.tier * 2, stone: 22 + this.tier * 6, charm: 16, r: 1.0, size: 0.2, life: 1.0, target: null });
          this.heartTrace(from.clone().addScaledVector(fw, 1.4), this.yaw, 1.2, PINK, false);
        }
        break;
      }
      case 'dance': {
        this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.045; g.fx.ghost(this.root, PINK, 0.25, 0.45); }
        if (Math.random() < dt * 40) g.fx.glow.spawn(this.pos.x + rnd(-0.6, 0.6), this.pos.y + rnd(0.2, 2.2), this.pos.z + rnd(-0.6, 0.6), rnd(-2, 2), rnd(0.5, 2), rnd(-2, 2), 0.7, 0.09, ROSE, 0, 1, { hdr: 2.4 });
        break;
      }
      case 'pose': {
        if (t < 0.5 && Math.random() < dt * 24) g.fx.glow.spawn(this.pos.x + rnd(-0.5, 0.5), this.pos.y + rnd(0.5, 2.6), this.pos.z + rnd(-0.5, 0.5), 0, rnd(0.6, 1.4), 0, 0.7, 0.07, GOLD, 0, 0.5, { hdr: 2.6 });
        break;
      }
    }
  }
  private castFan() {
    const g = this.g, fw = this.facing(new THREE.Vector3()), n = 7 + (this.tier >= 2 ? 2 : 0);
    g.callout('HOA TÂM TRẬN', 'Bảy làn sóng trái tim — mỗi làn gieo đá một phần', 'ult', this === g.player ? 'p' : 'b');
    audio.thunder(); g.post.impactFrame(0.06, PINK); g.flash(0.4); g.shake(0.5);
    const from = this.center(new THREE.Vector3()).addScaledVector(fw, 0.8);
    for (let i = 0; i < n; i++) {
      const ang = (i - (n - 1) / 2) * (1.5 / (n - 1));
      const d = fw.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
      this.later(Math.abs(i - (n - 1) / 2) * 0.05, () => this.spawnOrb('wave', from, d, { speed: 13.5, dmg: 6, stone: 28, charm: 18, r: 0.95, size: 0.2, life: 1.4 }));
    }
    g.fx.ring(this.pos, 4, PINK, 0.5, 0.1); this.heartTrace(from.clone().addScaledVector(fw, 1.5), this.yaw, 1.6, PINK, false);
  }
  private gazeTick(t: number, prevT: number, dt: number, o: Target | null, fw: THREE.Vector3) {
    const g = this.g, hm = this.hm;
    hm.eyeMat.emissiveIntensity = 1 + Math.min(1, t / 0.45) * 5;
    const eye = hm.eyeAnchor.getWorldPosition(new THREE.Vector3());
    const dir = _v2.copy(fw);
    const reach = 13 + this.tier * 2.5, drop = 0.1;
    if (t < 0.45) {
      // telegraph: a thin line of light writes itself along the ray
      if (t < 0.14 && o) { const d2 = this.dirTo(o, _c); this.gaze.to.copy(d2); }
      for (let i = 0; i < 3; i++) { const d = rnd(1.5, reach * (t / 0.45)); g.fx.glow.spawn(eye.x + dir.x * d, eye.y - d * drop, eye.z + dir.z * d, 0, 0, 0, 0.14, 0.05, i ? ROSE : PINK, 0, 0, { hdr: 3.2 }); }
      if (t >= 0.2 && prevT < 0.2) { audio.laser(); g.post.warpKey('nvgaze', eye, 1, 1.6, 0.6, 0.2); }
    }
    if (t >= 0.45 && prevT < 0.45) {
      this.lastGaze = g.time;
      const end = eye.clone().addScaledVector(dir, reach).setY(this.floorAt() + 0.4);
      audio.laser(); audio.boom(); g.shake(0.35); g.post.impactFrame(0.05, PINK);
      g.fx.bolt(eye, end, PINK, 0.42, 0.15, 0.2 + this.tier * 0.06, false); g.fx.bolt(eye, end, WH, 0.3, 0.05, 0.08, false);
      g.fx.dashLine(eye.clone(), end, this.theme, eye.y - this.pos.y);
      g.fx.ring(end, 2.4, PINK, 0.5, 0.1); g.fx.crack(end.clone().setY(this.floorAt(end)), 2, PINK);
      const wid = 0.9 + this.tier * 0.35;
      for (const e of this.foesNear(this.pos, 4)) {
        if (!e.alive || e.state === 'ult') continue;
        const rel = _c.set(e.pos.x - eye.x, 0, e.pos.z - eye.z), al = rel.dot(dir.clone().setY(0));
        if (al < 0.5 || al > reach + 1) continue;
        if (Math.hypot(rel.x - dir.x * al, rel.z - dir.z * al) > wid + e.radius) continue;
        const beamY = eye.y - al * drop; if (Math.abs(e.pos.y + e.height * 0.5 - beamY) > 1.7) continue;       // jump over it
        if (e instanceof Player && e.state === 'dodge' && e.st < 0.26) continue;
        const d = this.dirTo(e).clone();
        if (!this.strike(e, 6, 1.2, 0, 'light', d, 'heavy', 0.05, 0.25, true)) continue;
        const tierHit = this.ss.charm(e, 62 + this.tier * 25, this);
        if (stoneRatio(e) > 0.35) this.ss.petrify(e, 34, e.center(new THREE.Vector3()).setY(e.pos.y + e.height * 0.9), this);
        g.fx.sparks(e.center(_c), 12, ROSE, 10, 0.07); this.gainMi(8);
        void tierHit;
      }
    }
    if (t > 0.5) hm.eyeMat.emissiveIntensity = Math.max(1, hm.eyeMat.emissiveIntensity - dt * 8);
  }

  // ---------------------------------------------------------------- hit visuals
  protected override onHitVfx(h: HitDef) {
    const g = this.g, fw = this.facing(new THREE.Vector3()), o = this.hostile;
    const foot = (h.vfx === 'sweep' ? this.hm.footL : this.hm.footR).getWorldPosition(new THREE.Vector3());
    const foe = o && this.distTo(o) < 6 ? o : null, hot = this.tier >= 2;
    switch (h.vfx) {
      case 'kick': g.fx.cvfx.machStrike(foot, fw, h.sfx === 'heavy' ? 1.0 : 0.7, PINK, WH); g.fx.dustPuff(this.pos, 3, 0xe8c8d0, 0.8); if (hot) g.fx.sparks(foot, 6, GOLD, 8, 0.07); break;
      case 'heart': {
        g.fx.cvfx.machStrike(foot, fw, 1.2, PINK, WH);
        const at = (foe ? foe.center(new THREE.Vector3()) : foot.clone().addScaledVector(fw, 1.2));
        this.heartTrace(at.setY(at.y + 0.4), this.yaw + Math.PI, 1.0, PINK, false); g.fx.sphereBurst(at, 1.0, ROSE, 0.28); g.fx.ring(at, 2.6, PINK, 0.4, at.y - this.pos.y);
        g.post.shockAt(at.clone(), 1.0, 1.4, 0.5); break;
      }
      case 'axe': { const at = this.groundPoint(this.pos.clone().addScaledVector(fw, 2)); g.fx.cvfx.machStrike(foot, fw, 1.0, PINK, WH); g.fx.ring(at, 3, PINK, 0.35, 0.1); g.fx.crack(at, 1.8, PINK); g.world.deform(at.x, at.z, 1.8, 0.2, 3, 'dent'); g.fx.debris(at, 6, 0x6a4a58); break; }
      case 'sweep': g.fx.ring(this.pos, 3.6, ROSE, 0.35, 0.12); g.fx.dustPuff(this.pos, 8, 0xe0c0cc, 1.4); g.fx.cvfx.machStrike(foot, fw, 0.8, PINK, WH); break;
      case 'rise': g.fx.pillar(this.pos.clone().addScaledVector(fw, 1.6).setY(this.floorAt()), ROSE, 0.5, 0.9, 7); g.fx.cvfx.machStrike(foot, fw, 1.2, PINK, WH); g.fx.sparks(foot, 10, ROSE, 10, 0.07); break;
      case 'split': g.fx.ring(this.pos, 3.8, PINK, 0.3, 1.2); g.fx.cvfx.machStrike(foot, fw, 0.9, PINK, WH); g.fx.sparks(foot, 8, GOLD, 9, 0.07); break;
      case 'shatter': g.fx.cvfx.machStrike(foot, fw, 1.4, WH, PINK); g.post.impactFrame(0.05, WH); break;
    }
  }
  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, h?: HitDef) {
    const g = this.g, mv = this.move;
    const inZ = this.zone.on && this.inZone(e), zk = inZ ? 1.45 : 1;
    this.gainMi(Math.min(7, 2 + d * 0.25) * (inZ ? 1.3 : 1));
    if (!h || this.piercing) return;
    if (mv?.special === 'shatterkick' && (isStatue(e) || stoneRatio(e) >= 0.4)) {
      this.ss.shatter(e, this, 16 + stoneRatio(e) * 24, 'CƯỚC VỠ TƯỢNG!'); this.gainMi(14);
      g.callout('CƯỚC VỠ TƯỢNG', 'Bức tượng vỡ thành từng mảnh', 'skill', this === g.player ? 'p' : 'b'); return;
    }
    const k = h.vfx === 'heart' ? 1.8 : h.vfx === 'rise' ? 1.4 : 1;
    const foot = this.hm.footR.getWorldPosition(new THREE.Vector3()), org = foot.lerp(e.center(new THREE.Vector3()), 0.45);
    this.ss.charm(e, (10 + this.tier * 8) * k * zk, this);
    this.ss.petrify(e, (this.tier === 0 ? 4 : this.tier === 1 ? 9 : 16) * k * zk, org, this);
    if (d >= 12) { g.fx.cvfx.exitBlowout(e.center(_c), dir, 0.8, PINK); g.world.blast(e.pos, 8, 7); }
  }
  override threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    for (const o of this.orbs) {
      const rel = _v.copy(px).sub(o.pos).setY(0), sp = Math.hypot(o.vel.x, o.vel.z) || 1;
      const al = (rel.x * o.vel.x + rel.z * o.vel.z) / sp;
      if (al > 0 && al < 12 && Math.hypot(rel.x - o.vel.x / sp * al, rel.z - o.vel.z / sp * al) < o.r + 0.8) best = Math.min(best, Math.max(0.03, al / sp));
    }
    if (this.state === 'attack' && this.move?.special === 'gaze' && this.mt < 0.45) {
      const fw = this.facing(_v), rel = _v2.set(px.x - this.pos.x, 0, px.z - this.pos.z), al = rel.dot(fw);
      if (al > 0 && Math.hypot(rel.x - fw.x * al, rel.z - fw.z * al) < 1.8) best = Math.min(best, Math.max(0.03, 0.45 - this.mt));
    }
    return best;
  }

  protected override updateTrails(act: boolean) {
    const limbs = this.state === 'attack' && this.move?.limbs ? this.move.limbs : null, hot = this.tier >= 2;
    this.ribbons.R.setStyle(hot ? GOLD : PINK, WH, hot); this.ribbons.L.setStyle(hot ? GOLD : PINK, WH, hot);
    const fw = this.facing(_v); _v2.set(-fw.z, 0.3, fw.x).normalize();
    const on = (k: 'FR' | 'FL') => (act && (!limbs || limbs.includes(k))) || this.state === 'ult';
    this.ribbons.R.push(this.hm.footR.getWorldPosition(_c), _v2, on('FR') && !!limbs);
    this.ribbons.L.push(this.hm.footL.getWorldPosition(_c), _v2, on('FL') && !!limbs);
  }

  // ---------------------------------------------------------------- per-frame
  protected override postUpdate(dt: number) {
    const g = this.g;
    if (!this.alive) { this.clearAll(); return; }
    for (let i = this.sched.length - 1; i >= 0; i--) { const s = this.sched[i]; s.t -= dt; if (s.t <= 0) { this.sched.splice(i, 1); s.fn(); } }
    this.updateOrbs(dt); this.updateZone(dt);
    this.ss.tick(dt, e => this.inZone(e) || this.distTo(e) < 6.5);
    // poise: standing proud rebuilds Mị Lực — until someone hits you
    const idle = this.state === 'move' && this.grounded && this.wish.lengthSq() < 0.01 && this.chargeAtk < 0.1 && this.chargeSkl < 0.1;
    if (idle) this.poseT += dt; else this.poseT = 0;
    if (this.hp < this.lastHp - 0.5) { if (this.poseT > 0.4) { g.damageNumber(this.pos.clone().setY(this.pos.y + 2.8), 0, 'info', 'MẤT DÁNG'); this.mi = Math.max(0, this.mi - 10); } this.poseT = 0; this.lastHitT = g.time; }
    this.lastHp = this.hp;
    if (this.poseT > 0.4) { this.mi = Math.min(100, this.mi + dt * 7); if (Math.random() < dt * 8) g.fx.glow.spawn(this.pos.x + rnd(-0.6, 0.6), this.pos.y + rnd(0.2, 2.6), this.pos.z + rnd(-0.6, 0.6), 0, rnd(0.5, 1.2), 0, 0.8, 0.06, GOLD, 0, 0.6, { hdr: 2.4 }); }
    else if (g.time - this.lastHitT > 6 && !this.zone.on) this.mi = Math.max(0, this.mi - dt * 1.4);
    // light & cloth follow her state
    const glow = 0.8 + this.mi * 0.03 + (this.zone.on ? 1.2 : 0);
    this.hm.gemMat.emissiveIntensity = glow + Math.sin(g.time * 4) * 0.25;
    if (!(this.move?.special === 'gaze' && this.state === 'attack')) this.hm.eyeMat.emissiveIntensity += (1 + this.tier * 0.9 - this.hm.eyeMat.emissiveIntensity) * Math.min(1, dt * 6);
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.hm.hair.rotation.x = 0.06 + Math.min(0.8, sp * 0.065) + Math.sin(g.time * 2.4) * 0.05; this.hm.hair.rotation.z = Math.sin(g.time * 1.7) * 0.05;
    this.hm.cape.rotation.x = 0.05 + Math.min(0.9, sp * 0.07) + Math.sin(g.time * 2.0 + 1) * 0.04;
    if (this.tier >= 2 && Math.random() < dt * 12) g.fx.glow.spawn(this.pos.x + rnd(-0.5, 0.5), this.pos.y + rnd(0.2, 2.4), this.pos.z + rnd(-0.5, 0.5), 0, rnd(1, 2.4), 0, 0.7, 0.06, Math.random() < 0.5 ? PINK : GOLD, 0, 0.5, { hdr: 2.2 });
    if (this.state !== 'ult' && !this.zone.on) { this.moodDim = 0; }
  }

  // ---------------------------------------------------------------- Ōgi
  override startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.endZone();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0); this.fired.clear();
    if (!g.tower && !g.allyActing) g.enemyFreeze = true;
    this.ultTargets = this.foesNear(this.pos, 3.5).filter((e) => holdable(e) && (g.duel || this.distTo(e) < 16)).sort((a, b) => this.distTo(a) - this.distTo(b)).slice(0, 5);
    for (const e of this.ultTargets) if (e.kind !== 'boss') this.ultHold.take(e);
    const main = this.ultTargets[0];
    if (main) { const d = this.dirTo(main); this.yaw = Math.atan2(d.x, d.z); }
    g.callout(...ULTIMATES.nuvuong, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Mero Mero. Tuyệt Mỹ');
    g.cineShot('nv_ult', this);
    g.say2(this, 'Đẹp đến mức khiến thời gian cũng phải dừng lại.');
    audio.gong(); g.flash(0.4);
    g.fx.runeCircle(() => this.pos, 3.4, PINK, 5.5); g.fx.pillar(this.pos.clone(), PINK, 1.2, 1.2, 16);
    g.post.shockAt(this.center(_c).clone(), 1.0, 1.4, 0.7);
  }
  override updateUlt(dt: number): Pose {
    const g = this.g; this.ultT += dt; const t = this.ultT;
    const T1 = 1.3, T2 = 2.7, T3 = 3.6, T4 = 4.4;
    const tg = this.ultTargets.filter((e) => e.alive), main = tg[0] ?? null;
    const fw = this.facing(new THREE.Vector3());
    const anchor = main ? main.pos.clone() : this.pos.clone().addScaledVector(fw, 5);
    let pose: Pose = merge(torso(0, -0.1), HST[1], HU_POSES.REGAL);
    this.moodDim = 0.5; this.moodCol = PINK; this.moodAmt = 0.6;
    // sparkles of admiration drift upward all the way through
    if (Math.random() < dt * 50) g.fx.glow.spawn(this.pos.x + rnd(-5, 5), this.pos.y + rnd(0, 1), this.pos.z + rnd(-5, 5), 0, rnd(1.5, 4), 0, 1, 0.08, Math.random() < 0.5 ? PINK : GOLD, 0, 0.3, { hdr: 2.6 });
    if (t < T1) {
      // I — the queen arrives: the foe is drawn to her, held by her gaze; a sigil of light fills the floor
      if (main && !g.tower && this.ultHold.height(main) != null) { const tx = this.pos.x + Math.sin(this.yaw) * 4.2, tz = this.pos.z + Math.cos(this.yaw) * 4.2; main.pos.x += (tx - main.pos.x) * Math.min(1, 5 * dt); main.pos.z += (tz - main.pos.z) * Math.min(1, 5 * dt); }
      pose = merge(torso(0, -0.2 + t * 0.1), HST[1], HU_POSES.REGAL);
      if (!this.fired.has('u0') && t > 0.3) { this.fired.add('u0'); g.slowmo(0.35, 0.5); g.post.impactFrame(0.06, PINK); this.heartTrace(this.pos.clone().setY(this.pos.y + 3.6), this.yaw, 2.4, PINK, false); }
      g.shake(0.04 + t * 0.1);
    } else if (t < T2) {
      // II — twelve hearts pour out of the air; stone climbs the foe from the feet up as each one lands
      pose = merge(torso(0, 0.1), HST[1], HU_POSES.HEART, { head: [-0.2, 0, 0] });
      if (!this.fired.has('u1')) {
        this.fired.add('u1'); g.cineShot('nv_ult2', this);
        for (const e of tg) this.ss.beginStatue(e, this, 8, _v.set(e.pos.x, e.pos.y + 0.1, e.pos.z).clone());
        for (const e of tg) if (e instanceof Player) e.rig.setTarget(merge(torso(0.2, -0.3), { armR: [-1.0, 0.2, -0.5], armL: [-0.6, -0.2, 0.7], elbowR: [-0.8, 0, 0], elbowL: [-1.0, 0, 0], thighL: [-0.4, 0, 0.2], kneeL: [0.5, 0, 0], thighR: [0.3, 0, -0.2], kneeR: [0.3, 0, 0] }));
      }
      const k = (t - T1) / (T2 - T1);
      for (const e of tg) this.ss.setRamp(e, k * 1.02);
      const i = Math.floor((t - T1) / 0.1);
      if (i >= this.ultIdx && i < 12 && main) {
        this.ultIdx = i + 1;
        const a = this.g.combatRange(0, 6.283), from = this.pos.clone().add(_v.set(Math.cos(a) * 4.2, 3.2 + this.g.combatRange(0, 2), Math.sin(a) * 4.2));
        for (const e of tg) this.spawnOrb('seek', from, _v2.copy(e.pos).sub(from), { speed: 24, dmg: 0, stone: 0, charm: 0, r: 0.4, size: 0.2, life: 1.2, target: e });
        audio.photon(); g.shake(0.12);
      }
      for (const e of tg) { const y = this.ultHold.height(e); if (y == null) continue; e.pos.y += (y + 0.15 - e.pos.y) * Math.min(1, 4 * dt); e.grounded = false; }
    } else if (t < T3) {
      // III — a statue stands; the queen composes herself, and a heart the size of a house forms before her
      pose = merge(torso(0, 0.2), HST[1], HU_POSES.WING, { head: [-0.25, 0, 0] });
      for (const e of tg) this.ss.setRamp(e, 1);
      if (!this.fired.has('u2')) {
        this.fired.add('u2'); g.cineShot('nv_ultEnd', this); audio.charge(); g.slowmo(0.25, 0.7);
        g.callout('VƯƠNG MIỆN TUYỆT MỸ', 'Bức tượng hoàn hảo — và cú đá kết thúc', 'ult', this === g.player ? 'p' : 'b');
        this.bigHeart = heartMesh(0.32, PINK, 2.4); this.bigHeart.position.copy(this.pos).addScaledVector(fw, 3.0).setY(this.pos.y + 2.2); g.scene.add(this.bigHeart);
      }
      if (this.bigHeart) { const k = Math.min(1, (t - T2) / 0.6); this.bigHeart.scale.setScalar(0.2 + k * 1.2 + Math.sin(g.time * 18) * 0.04); this.bigHeart.rotation.y += dt * 3; this.bigHeart.position.copy(this.pos).addScaledVector(fw, 3.0).setY(this.pos.y + 2.2); g.fx.chargeIn(this.bigHeart.position, PINK, 3, 3); }
      if (t > T3 - 0.35 && !this.fired.has('u3')) {
        this.fired.add('u3');
        pose = merge(torso(0, 0.5), HST[1], HU_POSES.BAL, HU_POSES.FRONT);
        if (!g.allyActing) g.enemyFreeze = false;
        const mid = anchor.clone();
        if (this.bigHeart) { g.scene.remove(this.bigHeart); (this.bigHeart.userData.mat as THREE.Material).dispose(); this.bigHeart = null; }
        audio.boom(); audio.thunder(); g.flash(1); g.shake(1.5); g.slowmo(0.16, 1.1); g.post.impactFrame(0.12, WH);
        g.fx.ring(mid, 12, PINK, 0.9, 0.1); g.fx.ring(mid, 8, GOLD, 0.7, 0.12); g.fx.ring(mid, 4.5, WH, 0.6, 0.14);
        g.fx.pillar(mid.clone().setY(this.ultBaseY), PINK, 1.3, 2.6, 26); g.fx.pillar(mid.clone().setY(this.ultBaseY), WH, 1.0, 1.0, 22);
        this.heartTrace(mid.clone().setY(this.ultBaseY + 0.1), this.yaw, 6.5, PINK, true); this.heartTrace(mid.clone().setY(this.ultBaseY + 4), this.yaw + Math.PI, 3.6, ROSE, false);
        for (let k = 0; k < 5; k++) { const at = mid.clone().addScaledVector(fw, (k - 2) * 3.2); g.world.deform(at.x, at.z, 3, 0.55, 6, 'dent'); g.world.blast(at, 8, 10); }
        g.world.blast(mid, 18, 14); g.fx.blast(mid, 18, 14);
        for (let k = 0; k < 40; k++) { const a = rnd(0, 6.283), sp = rnd(6, 16); g.fx.glow.spawn(mid.x, mid.y + 1, mid.z, Math.cos(a) * sp, rnd(4, 12), Math.sin(a) * sp, rnd(0.6, 1.2), rnd(0.1, 0.2), k % 3 ? PINK : GOLD, 8, 0.5, { kind: P_EMBER, hdr: 2.8 }); }
        this.ultHold.clear();
        for (const e of tg) this.ss.shatter(e, this, g.duel ? 44 : e.kind === 'boss' ? 240 : 120, 'VỠ VỤN TUYỆT MỸ');
      }
    } else if (t < T4) {
      pose = merge(torso(0, 0.2), HST[3]);
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear(); this.ultHold.clear(); this.ultTargets = []; this.moodDim = 0;
      this.orbs = this.orbs.filter(o => { if (o.kind !== 'seek') return true; this.killOrb(o, false); return false; });
    }
    return pose;
  }
}
