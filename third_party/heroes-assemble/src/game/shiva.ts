import * as THREE from 'three';
import { Player, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { ULTIMATES } from './ultimateNames';
import { buildShiva, type ShivaModel } from './shivaModel';
import { SV_CHAINS, SV_COST, SV_HUD_SKILLS, SV_STANCE, SV_CHARGE, SV_DODGE_BACK, SV_DODGE_FWD, shivaLocomotion } from './shivaMoves';
import type { HitDef, MoveDef } from './moves';
import { ADD, P_EMBER, rnd } from './fx';
import { burn, CinematicHold } from './fighterUtil';
import { Layer, flameRing, glyphHalo, beamMesh, shockDome, lightColumn } from './divine';
import { merge, torso } from './poses';
import type { Pose } from './rig';
import { characterAudio } from './audio';
const audio = characterAudio('shiva');

const FIRE = 0xff6a1a, GOLD = 0xffd060, HOT = 0xfff0b8, ASH = 0xe6e2e8, DEEP = 0xb02a08;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const BEAT = 0.75;

interface Wave { mesh: THREE.Mesh; pos: THREE.Vector3; dir: THREE.Vector3; speed: number; life: number; age: number; dmg: number; r: number; hit: Set<Target>; big: boolean }
interface Zone { pos: THREE.Vector3; r: number; age: number; life: number; delay: number; dps: number; tick: number; mesh: THREE.Mesh; erupt: boolean; done: boolean }

/**
 * Shiva — Nataraja. A fighter of *rhythm*, not speed.
 *  • Nhãn Lực (Third Eye): fed by every blow, by unbroken tempo and by landing a strike exactly on the beat of his
 *    damaru; it also swallows damage when he holds Abhaya Mudra. At 60 he can open Tāṇḍava; 30 buys a Trinetra ray.
 *  • Tāṇḍava (12 s, extended by landed blows): a beat clock drives the whole arena. Each beat is a shockwave from his feet;
 *    each fourth beat completes a cycle, grows the circle, leaves a fire zone under the foe and — from cycle II — calls
 *    telegraphed eruptions across the floor. The battlefield visibly burns toward Shiva's tempo.
 *  • Ōgi: Nataraja Tāṇḍava · Pralaya — six beats of the cosmic dance inside the ring of fire, then the third eye opens
 *    and the world is reset (zones, projectiles, summons erased; his own cooldowns reborn; Tāṇḍava rekindled).
 */
export class Shiva extends Player {
  sm: ShivaModel;
  eye = 20;
  tand = { on: false, t: 0, life: 12, beat: 0, beatT: 0, free: false };
  readonly layer: Layer;
  readonly zones: Zone[] = [];
  private waves: Wave[] = [];
  private ring: ReturnType<typeof flameRing> | null = null; private ringObj: THREE.Object3D | null = null; private ringK = 0;
  private beatClock = 0; private lastHitT = -9; private tempo = 0; private eyeOpen = 0;
  private beam: ReturnType<typeof beamMesh> | null = null; private beamT = 0; private beamTick = 0; private beamEnd = new THREE.Vector3();
  get ultimateBrow() { return this.ultOrb; }
  private ultHold = new CinematicHold(); private ultOpp: Target | null = null; private ultRing: ReturnType<typeof flameRing> | null = null; private ultRingObj: THREE.Object3D | null = null;
  private ultBeam: ReturnType<typeof beamMesh> | null = null; private ultBeamObj: THREE.Object3D | null = null; private ultOrb: THREE.Mesh | null = null;
  private tipW = new THREE.Vector3(); private fireMats: THREE.MeshToonMaterial[] = [];

  constructor(g: Game) {
    super(g);
    this.sm = this.m as ShivaModel;
    this.char = 'shiva';
    this.maxHp = 270; this.hp = 270;
    this.walkSpeed = 6.4; this.runSpeed = 9.4;
    this.radius = 0.58; this.height = 2.2;
    this.auraCols = [0xff5a1a, 0xffd060];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'sv_damaru', skl: 'sv_tandava' };
    this.chargeTimes = { atk: 0.7, skl: 0.55 };
    this.hudSkills = SV_HUD_SKILLS;
    this.hurtDur = 0.34;
    this.introQuote = 'Ta là điệu vũ cuối cùng. Mọi thứ rồi sẽ trở về tro.';
    this.winQuotes = ['Hủy diệt chỉ là cánh cửa của tái sinh.', 'Hãy ngủ yên trong tro tàn, rồi sinh ra lần nữa.', 'Nhịp trống đã dứt.'];
    this.layer = new Layer(g.fx.scene);
    this.fireMats = this.sm.fireMats;
  }

  protected build(): HeroModel { return buildShiva(); }
  protected trailColors(): number[] { return [FIRE, GOLD]; }
  protected trailInk() { return false; }
  stance(s: number): Pose { return SV_STANCE[s] ?? SV_STANCE[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return merge(shivaLocomotion(phase, speed01), { head: [0.02, 0, 0] }); }
  protected chargePose(): Pose { return SV_CHARGE; }
  protected dodgePose(back: boolean): Pose { return back ? SV_DODGE_BACK : SV_DODGE_FWD; }
  protected onDodgeStart() { this.g.fx.dustPuff(this.pos, 6, 0x6a5a50, 1); this.g.fx.ring(this.pos, 1.6, FIRE, 0.25, 0.08); }
  protected onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.04; this.g.fx.ghost(this.root, DEEP, 0.22, 0.4); } }
  override updateSpirit() { /* no spirit blade */ }
  override setVisible(v: boolean) { this.root.visible = v; this.m.spirit.visible = false; if (!v) this.clearFx(); }
  override applyStyle(s: number, force = false) {
    if (s === this.style && !force) return;
    const prev = this.style; this.style = s;
    const sw = this.m.swords[0], grip = this.m.rig.gripR;
    if (sw.group.parent !== grip) { grip.add(sw.group); sw.group.position.set(0, 0, 0); sw.group.rotation.set(0, 0, 0); }
    if (!force && prev === 0 && s > 0) audio.draw();
  }
  protected override updateTrails(act: boolean) {
    const sw = this.m.swords[0];
    const b = sw.base.getWorldPosition(_a), tp = sw.tip.getWorldPosition(_b);
    this.trails[0]?.push(b, tp, act && this.style >= 1);
    this.trails[1]?.push(_c.copy(b).lerp(tp, 0.6), _d.copy(tp).addScaledVector(_d.copy(tp).sub(b).normalize(), 0.5), act && (this.tand.on || this.move?.finisher === true));
  }

  // ------------------------------------------------------------ resources
  override get resource(): Resource {
    const t = this.tand;
    return { v: t.on ? 100 * (1 - t.t / t.life) : this.eye, max: 100, label: t.on ? `TĀṆḌAVA · NHỊP ${t.beat}` : this.eye >= 60 ? 'NHÃN THỨ BA · SẴN SÀNG' : 'NHÃN THỨ BA', color: t.on ? '#ffd060' : '#ff6a2a', hot: t.on || this.eye >= 60 };
  }
  override get statusText(): string | null {
    const t = this.tand;
    if (t.on) return `Tāṇḍava ${Math.ceil(t.life - t.t)}s · chu kỳ ${Math.floor(t.beat / 4) + 1} · đánh đúng nhịp trống để cộng sát thương & kéo dài`;
    if (this.eye >= 60) return 'Nhãn Lực ≥ 60: giữ K để khởi Tāṇḍava, →K cho Trinetra';
    return null;
  }
  override get duelAttachments() { const m = this.sm; return { posed: [m.swords[0].group, m.jata, m.ganga, m.scarf, m.snake] }; }
  protected override moveSpeedMult(): number { return this.tand.on ? 1.16 : 1; }
  gainEye(a: number) { if (this.state === 'ult') return; this.eye = Math.min(100, this.eye + a); }
  private get beatPhase() { return (this.beatClock % BEAT) / BEAT; }
  private clearFx() {
    this.layer.clear(); this.waves.length = 0; this.zones.length = 0; this.ring = null; this.ringObj = null;
    this.beam = null; this.ultRing = null; this.ultRingObj = null; this.ultBeam = null; this.ultBeamObj = null; this.ultOrb = null;
  }
  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.clearFx(); this.ultHold.clear(); this.ultOpp = null; this.ultTargets = [];
    this.eye = 20; this.tand.on = false; this.tand.t = 0; this.tand.beat = 0; this.beatClock = 0; this.tempo = 0; this.beamT = 0; this.eyeOpen = 0;
    this.moodDim = 0;
  }

  // ------------------------------------------------------------ Tāṇḍava
  startTandava(free = false) {
    const g = this.g, t = this.tand;
    if (t.on) { t.t = Math.max(0, t.t - 4); return; }
    t.on = true; t.t = 0; t.beat = 0; t.beatT = 0; t.life = free ? 9 : 12; t.free = free;
    this.beatClock = 0;
    g.callout('TĀṆḌAVA', 'Nhịp trống khởi lên — chiến trường chuyển động theo Shiva', 'skill', this === g.player ? 'p' : 'b');
    audio.gong(); audio.charge(); g.flash(0.45); g.shake(0.5); g.post.impactFrame(0.05, FIRE);
    g.fx.ring(this.pos, 8, FIRE, 0.6); g.fx.ring(this.pos, 5, GOLD, 0.5); g.fx.runeCircle(() => this.pos, 1.2, FIRE, 3.4);
    g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.8, 1.2, 0.6);
    const fr = flameRing(2.4, 22, FIRE, GOLD, true); this.ring = fr; this.ringK = 0;
    this.ringObj = this.layer.add(fr.group, Infinity, (_k, _dt, age) => {
      this.ringK = Math.min(1, this.ringK + 0.03);
      fr.group.position.set(this.pos.x, this.pos.y + 1.4, this.pos.z); fr.group.rotation.y = this.yaw + Math.PI / 2;
      fr.group.scale.setScalar(0.4 + 0.6 * this.ringK + Math.floor(t.beat / 4) * 0.08);
      fr.update(age, 0.8 + Math.min(0.8, t.beat * 0.05));
    });
    glyphHalo(this.layer, () => this.pos, 2.4, 2.2, 7, FIRE, '#ffb060', 1.5, 1.1, 0.75);
    this.eyeOpen = 1;
  }
  endTandava() {
    const t = this.tand; if (!t.on) return;
    t.on = false; this.eye = Math.max(this.eye * 0.2, 8);
    if (this.ringObj) this.layer.kill(this.ringObj); this.ringObj = null; this.ring = null;
    this.g.fx.ring(this.pos, 6, FIRE, 0.5); this.g.fx.sparks(this.pos.clone().setY(this.pos.y + 1), 22, GOLD, 9, 0.07);
  }
  /** one beat of the dance: an expanding shock from the feet. Every 4th closes a cycle and escalates the arena. */
  private pulse() {
    const g = this.g, t = this.tand;
    t.beat++;
    const cycle = Math.floor(t.beat / 4), big = t.beat % 4 === 0, R = 4.2 + Math.min(cycle, 3) * 1.3;
    audio.stomp(); audio.boom();
    g.fx.ring(this.pos, R * (big ? 1.3 : 1), big ? GOLD : FIRE, 0.4, 0.08);
    if (big) g.fx.ring(this.pos, R * 0.7, HOT, 0.35, 0.1);
    shockDome(this.layer, this.pos.clone(), R * 0.8, FIRE, 0.45);
    g.fx.sparks(this.pos.clone().setY(this.pos.y + 0.2), big ? 28 : 12, big ? GOLD : FIRE, 10, 0.07);
    g.shake(big ? 0.55 : 0.22); g.post.shockAt(this.pos.clone().setY(this.pos.y + 0.5), big ? 1.0 : 0.6, 1.3, 0.5);
    g.world.tint(this.pos.x, this.pos.z, R, DEEP, 0.55, 0.03);
    if (big && cycle > 0) g.callout(`CHU KỲ ${['', 'I', 'II', 'III', 'IV', 'V', 'VI'][Math.min(6, cycle)]}`, cycle >= 2 ? 'Sàn đấu bùng cháy — trụ lửa trồi lên theo nhịp' : 'Vòng xung kích nở rộng', 'skill', this === g.player ? 'p' : 'b');
    for (const e of this.foes) {
      if (!e.alive || e.state === 'ult') continue;
      const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
      if (d > R + e.radius || Math.abs(e.pos.y - this.pos.y) > 3) continue;
      const dir = _a.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z).normalize().clone();
      if (big) {
        this.strike(e, 6 + cycle * 2, 6, 3, 'heavy', dir, 'heavy', 0.08, 0.4, true);
        this.addZone(e.pos.clone(), 2.3, 4.2, 0, 2.6 + cycle * 0.6, false);
      } else if (burn(g, this, e, 2 + cycle, dir)) { e.vel.x += dir.x * 4; e.vel.z += dir.z * 4; g.fx.sparks(e.center(_b), 6, FIRE, 6, 0.05); }
    }
    for (const mn of this.opp?.minions ?? []) if (mn.alive && Math.hypot(mn.pos.x - this.pos.x, mn.pos.z - this.pos.z) < R) mn.hit(this, 6, _a.set(mn.pos.x - this.pos.x, 0, mn.pos.z - this.pos.z).normalize());
    // cycle II+: telegraphed eruptions around the foe's path
    if (cycle >= 2) {
      const o = this.hostile;
      const n = cycle >= 3 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const base = o ? o.pos : this.pos, a = this.g.combatRange(0, 6.28), r = this.g.combatRange(0.5, 4.5);
        this.addZone(new THREE.Vector3(base.x + Math.cos(a) * r, base.y, base.z + Math.sin(a) * r), 1.9, 1.0, 0.8, 0, true);
      }
    }
  }
  private addZone(at: THREE.Vector3, r: number, life: number, delay: number, dps: number, erupt: boolean) {
    const g = this.g;
    at = this.groundPoint(at.clone());
    if (!g.tower && Math.hypot(at.x, at.z) > g.world.limit) at.multiplyScalar((g.world.limit - 0.5) / Math.hypot(at.x, at.z)).setY(at.y);
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 28), ADD(erupt ? GOLD : FIRE, 0.4, 1.5));
    mesh.rotation.x = -Math.PI / 2; mesh.position.copy(at).setY(at.y + 0.06); mesh.userData.ownGeo = mesh.userData.ownMat = true; mesh.scale.setScalar(r);
    const z: Zone = { pos: at, r, age: 0, life, delay, dps, tick: 0, mesh, erupt, done: false };
    this.zones.push(z);
    this.layer.add(mesh, delay + life + 0.05, (_k, _dt, age) => { const tele = age < z.delay; (mesh.material as THREE.MeshBasicMaterial).opacity = tele ? 0.25 + 0.35 * Math.abs(Math.sin(age * 14)) : 0.4 + 0.15 * Math.sin(age * 9); mesh.scale.setScalar(tele ? r * (0.4 + 0.6 * age / Math.max(0.01, z.delay)) : r); });
    if (!erupt) { g.fx.ring(at, r * 1.2, FIRE, 0.3, 0.06); g.fx.crack(at, r * 1.1, FIRE); }
    else g.fx.ring(at, r, GOLD, delay, 0.06);
  }
  private updateZones(dt: number) {
    const g = this.g;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]; z.age += dt;
      if (z.age >= z.delay + z.life) { this.zones.splice(i, 1); continue; }
      if (z.age < z.delay) continue;
      if (z.erupt && !z.done) {
        z.done = true; audio.boom(); g.shake(0.3);
        lightColumn(this.layer, z.pos.clone(), z.r * 0.8, 9, FIRE, 0.7); g.fx.ring(z.pos, z.r * 2, GOLD, 0.35, 0.1); g.fx.debris(z.pos, 8, 0x3a2a20);
        g.world.deform(z.pos.x, z.pos.z, z.r * 1.2, 0.5, 4, 'dent'); g.world.blast(z.pos, z.r * 2.5, 9); g.world.tint(z.pos.x, z.pos.z, z.r * 1.4, DEEP, 0.7, 0.04);
        for (const e of this.foesNear(z.pos, 3)) if (e.alive && e.state !== 'ult' && Math.hypot(e.pos.x - z.pos.x, e.pos.z - z.pos.z) < z.r + e.radius) this.strike(e, 7, 3, 9, 'launch', _a.set(e.pos.x - z.pos.x, 0, e.pos.z - z.pos.z).normalize().clone(), 'heavy', 0.1, 0.5, true);
      }
      if (z.dps > 0) {
        z.tick -= dt;
        if (Math.random() < dt * 24) g.fx.glow.spawn(z.pos.x + rnd(-z.r, z.r) * 0.8, z.pos.y + 0.1, z.pos.z + rnd(-z.r, z.r) * 0.8, rnd(-0.3, 0.3), rnd(1.5, 3), rnd(-0.3, 0.3), 0.6, 0.12, Math.random() < 0.4 ? GOLD : FIRE, -0.5, 1, { kind: P_EMBER, hdr: 2.2 });
        if (z.tick <= 0) {
          z.tick = 0.45;
          for (const e of this.foesNear(z.pos, 3)) if (e.alive && Math.hypot(e.pos.x - z.pos.x, e.pos.z - z.pos.z) < z.r + e.radius * 0.5 && Math.abs(e.pos.y - z.pos.y) < 2) burn(g, this, e, z.dps, _a.set(0, 0, 0));
        }
      }
    }
  }
  /** AI / perfect-dodge reading: telegraphed eruptions and travelling shock crescents are threats */
  override threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    for (const w of this.waves) {
      const rx = px.x - w.pos.x, rz = px.z - w.pos.z, along = rx * w.dir.x + rz * w.dir.z;
      if (along < 0 || along > w.speed * 1.1) continue;
      if (Math.abs(rx * w.dir.z - rz * w.dir.x) < w.r + 0.6) best = Math.min(best, along / w.speed);
    }
    for (const z of this.zones) if (z.erupt && z.age < z.delay && Math.hypot(px.x - z.pos.x, px.z - z.pos.z) < z.r + 0.5) best = Math.min(best, z.delay - z.age);
    return best;
  }

  // ------------------------------------------------------------ crescents of shock
  private fireWave(dmg: number, big: boolean, dir?: THREE.Vector3) {
    const g = this.g, fw = (dir ?? this.facing(new THREE.Vector3())).clone().setY(0).normalize();
    const r = big ? 2.4 : 1.6;
    const geo = new THREE.RingGeometry(r * 0.72, r, 24, 1, -1.0, 2.0); geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, ADD(big ? GOLD : FIRE, 0.85, 2.0)); mesh.userData.ownGeo = mesh.userData.ownMat = true;
    const pos = this.pos.clone().addScaledVector(fw, 1.3); pos.y = this.floorAt(pos) + 0.25;
    mesh.rotation.y = Math.atan2(fw.x, fw.z) - Math.PI / 2; mesh.position.copy(pos);
    const w: Wave = { mesh, pos, dir: fw, speed: big ? 17 : 15, life: big ? 1.1 : 0.9, age: 0, dmg, r, hit: new Set(), big };
    this.waves.push(w);
    this.layer.add(mesh, w.life + 0.05, (k) => { (mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - k * k); mesh.position.copy(w.pos); });
    audio.swing(1.3); g.fx.ring(pos, 2.5, FIRE, 0.25, 0.1);
  }
  private updateWaves(dt: number) {
    const g = this.g;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]; w.age += dt;
      if (w.age >= w.life) { this.waves.splice(i, 1); continue; }
      w.pos.addScaledVector(w.dir, w.speed * dt); w.pos.y = this.floorAt(w.pos) + 0.25;
      if (!g.tower && Math.hypot(w.pos.x, w.pos.z) > g.world.limit + 2) { w.age = w.life; continue; }
      w.mesh.scale.setScalar(1 + w.age * 0.5);
      if (Math.random() < dt * 40) g.fx.glow.spawn(w.pos.x + rnd(-1, 1) * w.r * 0.5, w.pos.y + 0.1, w.pos.z + rnd(-1, 1) * w.r * 0.5, 0, rnd(1, 2.5), 0, 0.45, 0.14, Math.random() < 0.4 ? GOLD : FIRE, -0.5, 1, { kind: P_EMBER, hdr: 2.2 });
      for (const e of this.foes) {
        if (!e.alive || w.hit.has(e) || e.state === 'ult') continue;
        if (Math.hypot(e.pos.x - w.pos.x, e.pos.z - w.pos.z) > e.radius + w.r * (1 + w.age * 0.5)) continue;
        if (Math.abs(e.pos.y - w.pos.y) > 1.8) continue;
        w.hit.add(e);
        if (this.strike(e, w.dmg, w.big ? 7 : 4, w.big ? 5 : 2, w.big ? 'knock' : 'heavy', w.dir.clone(), w.big ? 'huge' : 'heavy', 0.07, 0.4, true)) { g.fx.ring(e.pos, 3, FIRE, 0.3, 0.1); g.fx.sparks(e.center(_b), 14, GOLD, 10, 0.07); g.post.shockAt(e.center(_c).clone(), 0.6, 1.3, 0.4); }
      }
    }
  }

  // ------------------------------------------------------------ hits earn Nhãn Lực — and the beat pays interest
  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, h?: HitDef) {
    const g = this.g; void dir; void h;
    if (this.state === 'ult') return;
    let gain = 2.2 + d * 0.1;
    if (g.time - this.lastHitT < 1.0) { this.tempo = Math.min(6, this.tempo + 1); gain += this.tempo * 0.55; } else this.tempo = 0;
    this.lastHitT = g.time;
    if (this.move?.finisher) gain += 4;
    const ph = this.beatPhase, onBeat = ph < 0.13 || ph > 0.9;
    if (onBeat && this.move && this.move.hits) {
      gain += 6; g.damageNumber(e.pos.clone().setY(e.pos.y + 2.6), 0, 'info', 'ĐÚNG NHỊP');
      g.fx.ring(e.pos, 2.6, GOLD, 0.25, 0.1); g.fx.star(e.center(_b), GOLD, 3, 0.12, 4);
      burn(g, this, e, this.tand.on ? 4 : 2, _a.set(0, 0, 0));
    }
    if (this.tand.on) this.tand.t = Math.max(0, this.tand.t - 0.35);
    this.gainEye(gain);
  }
  protected override hitFx(h: HitDef) {
    super.hitFx(h);
    const g = this.g;
    if (h.radial && h.dmg >= 9) g.fx.ring(this.pos, h.range * 1.1, GOLD, 0.3, 0.1);
    if (h.dmg >= 14) g.fx.pressureLines(this.pos.clone().setY(this.pos.y + 1.2), this.facing(), 8, FIRE, 1.4);
  }
  override doHit(h: HitDef) {
    if (this.tand.on) h = { ...h, dmg: Math.round(h.dmg * 1.1), range: h.range * 1.1 };
    super.doHit(h);
  }

  // ------------------------------------------------------------ Abhaya Mudra: stillness swallows a blow
  protected override tryCustomDefense(_dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    if (this.state === 'attack' && this.move?.special === 'svparry' && this.mt >= 0.03 && this.mt <= 0.42 && !this.fired.has('par')) {
      this.fired.add('par');
      audio.clang(); audio.perfect(); g.hitstop(0.12); g.shake(0.5); g.flash(0.3); g.slowmo(0.3, 0.4);
      const c = this.center(_c).clone().addScaledVector(this.facing(_d), 1.2); c.y += 0.3;
      g.fx.clash(c, this.theme, attacker instanceof Player ? attacker.theme : this.theme);
      g.fx.ring(this.pos, 5, FIRE, 0.4, 0.1); g.fx.sparks(c, 18, GOLD, 11, 0.07);
      g.callout('ABHAYA!', fromProj ? 'Hấp thụ đòn tầm xa — mắt thứ ba rực sáng' : 'Hấp thụ đòn — Nhãn Lực dâng, phản chiếu mở ra', 'perfect', this === g.player ? 'p' : 'b');
      if (attacker instanceof Player && !fromProj) attacker.recoil(dir.clone().negate().setY(0).normalize(), 0.5, 6);
      this.gainEye(_dmg * 0.8 + 22); this.invulnT = 0.45; this.counterT = 1.8; this.eyeOpen = 1;
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ selection
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = SV_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'sv_phankich'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'sv_ap';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'sv_phan';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = SV_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'sv_ha';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'sv_lingam';
    else { const r = this.intent(); id = r === 'fwd' ? 'sv_netra' : r === 'back' ? 'sv_bhasma' : 'sv_song'; }
    const ok = (k: string) => (this.cds[k] || 0) <= 0 && (this.tand.on || (SV_COST[k] ?? 0) <= this.eye);
    if (!ok(id)) {
      if (!this.grounded) return null;
      const alt = ['sv_song', 'sv_bhasma', 'sv_lingam', 'sv_netra'].find(ok);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  override startMove(id: string) {
    const g = this.g;
    let cost = SV_COST[id] ?? 0;
    if (this.tand.on) cost = id === 'sv_tandava' ? 0 : 0;
    if (id === 'sv_tandava' && this.tand.on) { audio.ui(); return; }
    if (cost > 0 && this.eye < cost) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', `CẦN ${cost} NHÃN LỰC`); return; }
    if (cost > 0) this.eye -= cost;
    super.startMove(id);
  }

  // ------------------------------------------------------------ move logic
  protected override moveStarted(mv: MoveDef) {
    const g = this.g;
    if (mv.special === 'svtandava' || mv.special === 'svdamaru') { audio.charge(); g.fx.chargeIn(this.pos, FIRE, 5, 3.2); }
    if (mv.special === 'svspin') audio.wind(1.0);
    if (mv.special === 'svnetra') { audio.charge(); this.eyeOpen = 1; g.fx.chargeIn(this.eyePos(_a).clone(), FIRE, 6, 2.2); }
    this.beamT = 0;
  }
  private eyePos(out: THREE.Vector3) { return this.sm.thirdEye.getWorldPosition(out); }
  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, fw = this.facing(new THREE.Vector3()), o = this.hostile;
    const first = mv.hits?.[0]?.t ?? 0.3;
    switch (mv.special) {
      case 'svstep': {
        if (t >= first && prevT < first) { const tip = this.m.swords[0].tip.getWorldPosition(new THREE.Vector3()); g.fx.sparks(tip, 10, FIRE, 9, 0.06); g.fx.ring(this.pos, 2, GOLD, 0.2, 0.08); g.fx.dustPuff(this.pos, 5, 0x7a5a48, 1); }
        break;
      }
      case 'svspin': {
        if (t > 0.04 && Math.random() < dt * 30) { const a = rnd(0, 6.28); g.fx.glow.spawn(this.pos.x + Math.cos(a) * 2.8, this.pos.y + 1.2, this.pos.z + Math.sin(a) * 2.8, Math.sin(a) * 3, rnd(0.5, 2), -Math.cos(a) * 3, 0.5, 0.12, Math.random() < 0.5 ? FIRE : GOLD, 0, 1, { kind: P_EMBER, hdr: 2.2 }); }
        break;
      }
      case 'svdance': {
        for (const k of [0.24, 0.44, 0.66]) if (t >= k && prevT < k) { g.fx.ring(this.pos, 3.4 + k * 3, k > 0.6 ? GOLD : FIRE, 0.35, 0.1); audio.stomp(); g.shake(0.2 + k * 0.4); g.fx.tornado(() => this.pos, 0.5); }
        if (this.tand.on && g.combatRandom() < dt * 10) this.tand.t = Math.max(0, this.tand.t - dt * 0.5);
        break;
      }
      case 'svlaunch': {
        if (t >= first && prevT < first) { g.fx.crack(this.groundPoint(this.pos.clone().addScaledVector(fw, 2.2)), 2, FIRE); g.fx.sparks(this.pos.clone().addScaledVector(fw, 2.2).setY(this.pos.y + 1), 14, GOLD, 10, 0.07); }
        break;
      }
      case 'svstomp': {
        if (t >= first && !this.fired.has('st')) {
          this.fired.add('st'); const at = this.groundPoint(this.pos.clone().addScaledVector(fw, 0.9));
          g.fx.ring(at, 7, FIRE, 0.5, 0.1); g.fx.ring(at, 4.2, GOLD, 0.4, 0.1); g.fx.crack(at, 3.2, FIRE); g.fx.debris(at, 14, 0x4a3a30); g.fx.dustPuff(at, 9, 0x8a6a58, 2);
          g.world.deform(at.x, at.z, 3, 0.45, 5, 'dent'); g.world.blast(at, 8, 10); g.world.tint(at.x, at.z, 3, DEEP, 0.6, 0.04);
          g.post.shockAt(at.clone().setY(at.y + 0.5), 1.0, 1.4, 0.55); audio.stomp(); audio.boom(); shockDome(this.layer, at.clone(), 4, FIRE, 0.45);
          this.fireWave(5, false);
          if (this.tand.on) { this.tand.beatT = BEAT; } // a stamp calls the next beat now
        }
        break;
      }
      case 'svsmash': {
        if (t >= (mv.hits?.[0]?.t ?? mv.dash?.[0]?.t1 ?? 0.38) && !this.fired.has('sm')) {
          this.fired.add('sm'); const at = this.groundPoint(this.pos.clone().addScaledVector(fw, 2.5));
          g.fx.ring(at, 8, FIRE, 0.6, 0.1); g.fx.ring(at, 5, GOLD, 0.45, 0.1); g.fx.crack(at, 3.8, FIRE); g.fx.debris(at, 22, 0x4a3a30); g.fx.pillar(at.clone(), FIRE, 0.7, 1.4, 12);
          g.world.deform(at.x, at.z, 3.6, 0.6, 5, 'dent'); g.world.blast(at, 11, 13); g.world.tint(at.x, at.z, 3.8, DEEP, 0.7, 0.04);
          g.post.shockAt(at.clone().setY(at.y + 0.6), 1.2, 1.4, 0.6); audio.boom(); g.shake(0.8);
          this.fireWave(8, true);
          this.addZone(at.clone(), 2.2, 3.4, 0, 2.4, false);
        }
        break;
      }
      case 'svwave': {
        if (t >= first && !this.fired.has('wv')) { this.fired.add('wv'); this.fireWave(8, false); }
        break;
      }
      case 'svdamaru': {
        if (t < 0.5 && Math.random() < dt * 25) g.fx.chargeIn(this.pos, GOLD, 2, 3);
        if (t >= 0.5 && !this.fired.has('dm')) {
          this.fired.add('dm'); audio.gong(); audio.stomp(); this.gainEye(14);
          for (let i = 0; i < 3; i++) g.fx.ring(this.pos, 4 + i * 2.6, i % 2 ? GOLD : FIRE, 0.4 + i * 0.12, 0.1 + i * 0.1);
          g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 1.4, 1.5, 0.7); shockDome(this.layer, this.pos.clone(), 6.5, GOLD, 0.6);
          g.flash(0.5); g.shake(0.8);
          for (let i = g.projs.length - 1; i >= 0; i--) { const p = g.projs[i]; if (!g.hostileProjectile(p, this) || p.pos.distanceTo(this.pos) > 8) continue; g.fx.dissipate(p.pos, p.kind); g.fx.removeObj(p.mesh); g.projs.splice(i, 1); }
          if (this.tand.on) this.tand.beatT = BEAT;
        }
        break;
      }
      case 'svnetra': {
        // the brow opens (0.3–0.95): a ray that scorches through guard, drawing its path in fire
        if (t >= 0.3 && t < 0.95) {
          if (!this.beam) {
            this.beam = beamMesh(FIRE, HOT); this.beamEnd.copy(this.pos);
            const bm = this.beam; this.layer.add(bm.group, 0.8, (k) => { bm.group.visible = k < 0.99; });
            audio.thunder(); g.flash(0.4); g.shake(0.5); g.post.impactFrame(0.05, FIRE);
          }
          const from = this.eyePos(_a).clone();
          let dir = fw.clone();
          if (o) { const to = o.center(_b).clone().sub(from); to.y = THREE.MathUtils.clamp(to.y, -2.4, 1.2); if (to.lengthSq() > 1) dir = to.normalize(); }
          const L = 14, to = from.clone().addScaledVector(dir, L);
          const gy = this.floorAt(to) + 0.3; if (to.y < gy) to.y = gy;
          this.beam.set(from, to, 0.28 + 0.07 * Math.sin(t * 60)); this.beamEnd.copy(to);
          this.beamTick -= dt;
          g.fx.sparks(to, 2, HOT, 7, 0.06); g.fx.glow.spawn(to.x, to.y, to.z, rnd(-2, 2), rnd(1, 3), rnd(-2, 2), 0.5, 0.2, FIRE, 0, 1, { kind: P_EMBER, hdr: 2.6 });
          if (Math.random() < dt * 50) g.fx.scorch(this.groundPoint(to.clone()), 1.3, FIRE);
          if (this.beamTick <= 0) {
            this.beamTick = 0.1;
            const seg = to.clone().sub(from), segLen = seg.length(); seg.normalize();
            for (const e of this.foes) {
              if (!e.alive || e.state === 'ult') continue;
              const rel = e.center(_c).clone().sub(from), along = rel.dot(seg);
              if (along < 0 || along > segLen) continue;
              if (rel.addScaledVector(seg, -along).length() > 1.0 + e.radius * 0.5) continue;
              if (burn(g, this, e, 2.4, seg.clone().setY(0).normalize())) { g.fx.sparks(e.center(_d), 4, HOT, 7, 0.05); this.gainEye(0.6); }
              if (e instanceof Player) { e.slowT = Math.max(e.slowT, 0.5); e.slowAmt = 0.35; }
            }
            for (const mn of this.opp?.minions ?? []) { const rel = _d.set(mn.pos.x - from.x, mn.pos.y + 1 - from.y, mn.pos.z - from.z), al = rel.dot(seg); if (mn.alive && al > 0 && al < segLen && rel.addScaledVector(seg, -al).length() < 1.2 + mn.radius) mn.hit(this, 4, seg.clone()); }
          }
        }
        if (t >= 0.95 && !this.fired.has('ne')) {
          this.fired.add('ne'); this.beam = null;
          const at = this.groundPoint(this.beamEnd.clone());
          g.fx.ring(at, 5, FIRE, 0.5, 0.1); g.fx.pillar(at.clone(), FIRE, 0.7, 1.2, 12); g.world.tint(at.x, at.z, 3, DEEP, 0.7, 0.04); audio.boom();
          this.addZone(at, 2.3, 3.6, 0, 2.6, false);
        }
        break;
      }
      case 'svbhasma': {
        if (t >= first && !this.fired.has('bh')) {
          this.fired.add('bh'); audio.boom();
          g.fx.ring(this.pos, 7, ASH, 0.5, 0.1); g.fx.ring(this.pos, 4, FIRE, 0.4, 0.1); g.fx.dustPuff(this.pos, 22, 0xddd8e0, 4); g.fx.smoke(this.pos.clone().setY(this.pos.y + 1), 10, 0xcfcad6, 2.5, 1.2);
          g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 1.0, 1.4, 0.55);
          for (let i = g.projs.length - 1; i >= 0; i--) { const p = g.projs[i]; if (!g.hostileProjectile(p, this) || p.pos.distanceTo(this.pos) > 6) continue; g.fx.dissipate(p.pos, p.kind); g.fx.removeObj(p.mesh); g.projs.splice(i, 1); }
          this.addZone(this.pos.clone(), 2.6, 2.4, 0, 2.2, false);
          this.gainEye(6);
        }
        break;
      }
      case 'svlingam': {
        if (this.dashes.some((r) => r.started && !r.done) && Math.random() < dt * 40) g.fx.glow.spawn(this.pos.x, this.pos.y + 0.8, this.pos.z, rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1), 0.5, 0.14, FIRE, 0, 1, { kind: P_EMBER, hdr: 2.2 });
        if (t >= 0.2 && !this.fired.has('lg')) { this.fired.add('lg'); audio.dash(); g.fx.dashLine(this.pos.clone(), this.pos.clone().addScaledVector(fw, 7), this.theme, 1.1); g.speedLines(0.35); }
        if (t >= 0.4 && !this.fired.has('lp')) {
          this.fired.add('lp'); const at = this.groundPoint(this.pos.clone().addScaledVector(fw, 1.4));
          lightColumn(this.layer, at.clone(), 1.3, 10, FIRE, 0.9); g.fx.ring(at, 5, GOLD, 0.45, 0.1); g.fx.crack(at, 3, FIRE); audio.boom(); g.shake(0.5);
          this.addZone(at, 2.2, 4, 0, 2.6, false);
        }
        break;
      }
      case 'svtandava': {
        if (t >= 0.62 && !this.fired.has('td')) { this.fired.add('td'); this.startTandava(false); this.tand.beatT = BEAT * 0.9; }
        break;
      }
    }
    if (mv.special === 'svdive' && this.fired.has('land') && !this.fired.has('svland')) {
      this.fired.add('svland');
      const P = this.groundPoint(this.pos.clone());
      g.fx.crack(P, 3.6, FIRE); g.fx.ring(P, 7, FIRE, 0.5, 0.1); g.fx.ring(P, 4, GOLD, 0.4, 0.1); g.world.deform(P.x, P.z, 3, 0.55, 5, 'dent'); g.world.tint(P.x, P.z, 3.4, DEEP, 0.7, 0.04);
      g.post.shockAt(P.clone().setY(P.y + 0.6), 1.1, 1.4, 0.6); audio.boom(); shockDome(this.layer, P.clone(), 5, FIRE, 0.5);
      if (mv.id === 'sv_ha') { this.addZone(P.clone(), 2.8, 3.4, 0, 2.4, false); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; lightColumn(this.layer, P.clone().add(new THREE.Vector3(Math.cos(a) * 2.8, 0, Math.sin(a) * 2.8)), 0.45, 4, FIRE, 0.6); } g.callout('THIÊN ĐỊA CHẤN', 'Vòng lửa lan khắp mặt đất', 'skill', this === g.player ? 'p' : 'b'); }
      if (this.tand.on) this.tand.beatT = BEAT;
    }
  }

  // ------------------------------------------------------------ Ōgi: Nataraja Tāṇḍava · Pralaya
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear(); this.applyStyle(1);
    const o = this.cinematicTarget(); this.ultOpp = o;
    if (o && o.state !== 'ult') this.ultHold.take(o);
    if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); if (this.distTo(o) > 9 && !g.tower) this.pos.copy(o.pos).addScaledVector(d, -5).setY(0); }
    if (this.tand.on) this.endTandava();
    g.callout(...ULTIMATES.shiva, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Nataraja Tāṇḍava');
    g.cineShot('sv_ult', this);
    g.say2(this, 'Hãy xem — vũ trụ nhảy múa rồi tan biến.');
    audio.gong(); g.flash(0.5);
    g.fx.runeCircle(() => this.pos, 1.8, FIRE, 4.6);
    g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.9, 1.5, 0.7);
  }
  updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT, o = this.ultOpp;
    const T1 = 1.7, N = 6, STEP = 0.46, T2 = T1 + N * STEP + 0.1, T3 = T2 + 1.0, T4 = T3 + 0.5, T5 = T4 + 1.4;
    let pose: Pose = SV_STANCE[1];
    this.moodDim = t < T5 ? Math.min(0.7, t * 0.8) : 0; this.moodCol = 0x140402;
    const eyeGlow = Math.min(1, t / 1.2); this.eyeOpen = Math.max(this.eyeOpen, eyeGlow);
    if (t < T1) {
      g.fx.aura(this.pos, Math.random() < 0.5 ? FIRE : GOLD, 4, 2.6); g.fx.chargeIn(this.pos, FIRE, 3, 4);
      if (t > 0.25 && !this.fired.has('c0')) {
        this.fired.add('c0');
        const fr = flameRing(3.6, 30, FIRE, GOLD, true); this.ultRing = fr;
        this.ultRingObj = this.layer.add(fr.group, Infinity, (_k, _dt, age) => {
          const k = Math.min(1, age / 1.2);
          fr.group.position.set(this.pos.x, this.ultBaseY + 1.7 + (this.pos.y - this.ultBaseY) * 0.6, this.pos.z); fr.group.rotation.y = this.yaw + Math.PI / 2;
          fr.group.scale.setScalar(Math.max(0.05, k * (1 + Math.min(0.5, (this.ultT - T1) * 0.12))));
          fr.update(age, 1 + Math.min(1.2, this.ultT * 0.25));
        }, fr.veil);
        audio.charge(); g.fx.ring(this.pos, 8, FIRE, 0.7); g.shake(0.3);
        glyphHalo(this.layer, () => this.pos, 6, 2.8, 8, FIRE, '#ffb060', 1.7, 0.8, 0.9);
        g.fx.pillar(this.pos.clone(), FIRE, 1.2, 1.5, 14, .82);
      }
      if (t > 1.1 && !this.fired.has('c2')) { this.fired.add('c2'); audio.charge(); g.fx.ring(this.pos, 10, GOLD, 0.6); g.flash(0.4); g.post.punch(0.6); g.fx.star(this.pos.clone().setY(this.pos.y + 2.2), FIRE, 4, 0.3, 4, 0xffffff, 0); }
      pose = t < 0.8 ? merge(SV_CHARGE, torso(0.2, -0.1)) : merge(torso(0, -0.2), { thighR: [0.04, 0, -0.12], kneeR: [0.4, 0, 0], thighL: [-1.45, 0, -0.1], kneeL: [1.5, 0, 0], footL: [-0.3, 0, 0], armR: [-0.5, 0.2, -0.3], elbowR: [-1.3, 0, 0], handR: [-1.1, 0, 0], armL: [-2.5, -0.2, 0.3], elbowL: [-0.4, 0, 0] });
    } else if (t < T2) {
      // six beats of the dance: stamp, ring, fire column, a blow that cannot be turned aside
      const i = Math.floor((t - T1) / STEP);
      if (o && i < N && i >= this.ultIdx) {
        this.ultIdx = i + 1;
        const R = 5 + i * 1.6, c = o.pos.clone();
        audio.stomp(); audio.boom(); g.fx.ring(this.pos, R, i % 2 ? GOLD : FIRE, 0.45, 0.1); g.fx.ring(this.pos, R * 0.6, HOT, 0.35, 0.12);
        shockDome(this.layer, this.pos.clone(), R * 0.8, FIRE, 0.5, .78); g.shake(0.4 + i * 0.1); g.post.shockAt(this.pos.clone().setY(this.pos.y + 0.5), 0.8 + i * 0.1, 1.3, 0.5);
        g.world.tint(this.pos.x, this.pos.z, R, DEEP, 0.7, 0.02); g.world.deform(this.pos.x, this.pos.z, 3, 0.4, 5, 'dent');
        for (let k = 0; k < 3; k++) { const a = (i * 2.1 + k * 2.09), p = c.clone().add(new THREE.Vector3(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6)); lightColumn(this.layer, this.groundPoint(p), 0.7 + i * 0.1, 8 + i, k % 2 ? GOLD : FIRE, 0.7, .79); g.fx.crack(this.groundPoint(p.clone()), 2.4, FIRE); }
        g.fx.slash(o.pos, this.yaw + i, { roll: (i % 3) * 1.1 - 1, a0: -140, a1: 130, r: 3.6, w: 1.6, col: i % 2 ? GOLD : FIRE }, 1.3, 1, { power: 0.9, theme: this.theme });
        this.strike(o, 7 + i, 0.4, 0, 'light', this.dirTo(o), 'heavy', 0.02, 0.35);
        g.callout(`NHỊP ${['I', 'II', 'III', 'IV', 'V', 'VI'][i]}`, ['Bước đầu — hơi thở', 'Xoay — thế giới nghiêng', 'Giậm — đất nứt', 'Vung — lửa ngập', 'Gầm — trời rung', 'Tận — mọi thứ dừng lại'][i], 'skill', this === g.player ? 'p' : 'b');
      }
      const stamp = (t - T1) % STEP < STEP * 0.5;
      pose = this.ultIdx % 2
        ? merge(torso(stamp ? 0.7 : -0.5, 0.2), stamp ? { thighR: [-1.4, 0, -0.12], kneeR: [1.35, 0, 0], thighL: [0.04, 0, 0.1], kneeL: [0.28, 0, 0] } : { thighL: [-0.2, 0, 0.5], kneeL: [0.62, 0, 0], thighR: [-0.2, 0, -0.5], kneeR: [0.62, 0, 0], P: [0, -0.3, 0] }, { armR: [-0.5, 0.3, -1.25], elbowR: [-0.3, 0, 0], handR: [0.6, 0, 0], armL: [-0.5, -0.2, 1.3], elbowL: [-0.2, 0, 0] })
        : merge(torso(stamp ? -0.7 : 0.5, 0.2), stamp ? { thighL: [-1.4, 0, 0.12], kneeL: [1.35, 0, 0], thighR: [0.04, 0, -0.1], kneeR: [0.28, 0, 0] } : { thighL: [-0.2, 0, 0.5], kneeL: [0.62, 0, 0], thighR: [-0.2, 0, -0.5], kneeR: [0.62, 0, 0], P: [0, -0.3, 0] }, { armR: [-2.6, 0.2, -0.4], elbowR: [-0.4, 0, 0], handR: [1.2, 0, 0], armL: [-1.45, -0.2, 0.5], elbowL: [-1.35, 0, 0] });
      this.m.rig.body.rotation.y = 0;
      if (o && !g.tower) { const dd = this.dirTo(o); this.yaw = Math.atan2(dd.x, dd.z); }
      g.fx.aura(this.pos, FIRE, 2, 2.4);
    } else if (t < T3) {
      // the leap: the ring swells and a sun gathers on the brow
      const k = Math.min(1, (t - T2) / 0.9), e = 1 - Math.pow(1 - k, 3);
      if (!this.fired.has('l1')) {
        this.fired.add('l1'); g.cineShot('sv_ultEnd', this); audio.charge(); g.flash(0.4); g.fx.ring(this.pos, 9, GOLD, 0.7);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), ADD(HOT, 0.9, 2.4)); orb.userData.ownGeo = orb.userData.ownMat = true; this.ultOrb = orb;
        this.layer.add(orb, 3.2, () => { orb.position.copy(this.eyePos(_a)).y += 0.2; }, [[orb.material, .66]]);
      }
      this.pos.y = this.ultBaseY + 6.6 * e;
      if (this.ultOrb) this.ultOrb.scale.setScalar(0.2 + 1.3 * k);
      g.fx.glow.spawn(this.pos.x + rnd(-1, 1), this.pos.y, this.pos.z + rnd(-1, 1), 0, -2, 0, 0.5, 0.1, FIRE, 0, 1, { kind: P_EMBER, hdr: 2.4 });
      g.fx.chargeIn(this.eyePos(_a).clone(), HOT, 4, 3.2);
      pose = merge(torso(0, -0.2), { thighL: [-1.45, 0, -0.1], kneeL: [1.5, 0, 0], thighR: [-0.5, 0, -0.1], kneeR: [1.2, 0, 0], armR: [-2.7, 0.15, -0.3], elbowR: [-0.45, 0, 0], handR: [1.3, 0, 0], armL: [-2.5, -0.2, 0.3], elbowL: [-0.4, 0, 0] });
    } else if (t < T4) {
      const k = (t - T3) / (T4 - T3), e = k * k;
      this.pos.y = this.ultBaseY + 6.6 * (1 - e) + Math.sin(k * 9) * 0.05;
      if (o) { const dd = this.dirTo(o); this.yaw = Math.atan2(dd.x, dd.z); if (!g.tower) { const dist = 5.5 * (1 - e) + 2.2 * e; this.pos.x = o.pos.x - dd.x * (dist + o.radius); this.pos.z = o.pos.z - dd.z * (dist + o.radius); } }
      if (!this.fired.has('b1') && o) {
        this.fired.add('b1'); audio.thunder(); g.shake(0.6); g.post.impactFrame(0.07, FIRE);
        const bm = beamMesh(FIRE, HOT); this.ultBeam = bm; this.ultBeamObj = this.layer.add(bm.group, 1.4, (_kk, _dt, age) => { bm.set(this.eyePos(_a).clone(), o.center(_b).clone(), 0.9 + Math.sin(age * 50) * 0.15); });
      }
      g.speedLines(0.5); g.fx.dashLine(this.pos.clone().setY(this.pos.y + 3), this.pos.clone(), this.theme);
      pose = merge(torso(0, 0.9), { thighL: [-0.95, 0, 0.12], kneeL: [1.05, 0, 0], thighR: [0.55, 0, -0.12], kneeR: [0.2, 0, 0], armR: [-0.4, 0.2, -0.3], elbowR: [-0.3, 0, 0], handR: [1.4, 0, 0], armL: [-1.4, -0.2, 0.9], elbowL: [-0.3, 0, 0] });
    } else if (t < T5) {
      pose = merge(torso(0, 0.8), { thighL: [-0.95, 0, 0.12], kneeL: [1.05, 0, 0], thighR: [0.55, 0, -0.12], kneeR: [0.2, 0, 0], P: [0, -0.3, 0.1], armR: [-0.4, 0.2, -0.3], elbowR: [-0.3, 0, 0], handR: [1.4, 0, 0], armL: [-1.4, -0.2, 0.9], elbowL: [-0.3, 0, 0] });
      this.pos.y = this.ultBaseY;
      if (!this.fired.has('imp')) {
        this.fired.add('imp');
        const fw = this.facing(), at = this.pos.clone().addScaledVector(fw, 2.4);
        audio.boom(); audio.thunder(); audio.gong();
        g.flash(1); g.shake(1.7); g.slowmo(0.2, 1.1); g.post.impactFrame(0.09, FIRE);
        if (this.ultBeamObj) this.layer.kill(this.ultBeamObj); if (this.ultOrb) this.layer.kill(this.ultOrb);
        g.fx.worldCut(this.pos.clone().addScaledVector(fw, 1.5), this.yaw, 50, FIRE, .93);
        for (const [r, c] of [[12, FIRE], [18, GOLD], [7, HOT], [24, DEEP]] as [number, number][]) g.fx.ring(at, r, c, 0.9);
        for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.28, p = at.clone().add(new THREE.Vector3(Math.cos(a) * 5, 0, Math.sin(a) * 5)); g.fx.crack(this.groundPoint(p), 3.4, FIRE); lightColumn(this.layer, this.groundPoint(p.clone()), 0.8, 14, k % 2 ? GOLD : FIRE, 1.1, .85); }
        g.fx.pillar(at.clone(), FIRE, 1.2, 3, 24, .88); g.fx.pillar(at.clone(), HOT, 0.9, 1.3, 24, .92);
        g.world.deform(at.x, at.z, 6, 1.1, 6, 'dent'); g.world.blast(at, 28, 18); g.world.tint(at.x, at.z, 9, DEEP, 0.9, 0.015); g.post.shockAt(at.clone().setY(at.y + 1), 1.7, 1.5, 0.9);
        if (o) {
          g.fx.lightning(o.pos.clone(), 16, FIRE, .74); g.fx.impact(o.center(), fw, 1.7, this.theme, .94);
          this.ultHold.release(o);
          this.strike(o, 92, 12, 14, 'launch', this.dirTo(o), 'huge', 0.02, 0.2);
        }
        // ---- Tái lập: the arena is reborn. Hazards, shots and summons are erased; Shiva is renewed; the dance resumes.
        for (let i = g.projs.length - 1; i >= 0; i--) { g.fx.removeObj(g.projs[i].mesh); }
        g.projs.length = 0;
        this.opp?.minions.forEach((mn) => { if (mn.alive) mn.hit(this, 999, _a.set(0, 0, 1)); });
        const opp = this.opp as (Player & { zones?: unknown[] }) | null;
        if (opp && Array.isArray(opp.zones)) opp.zones.length = 0;
        this.zones.length = 0; this.cds = {};
        this.slowT = this.curseT = this.rootT = this.noDodgeT = this.dreadT = 0; this.vulnMul = 1;
        const heal = Math.round((this.maxHp - this.hp) * 0.2 + 12); this.hp = Math.min(this.maxHp, this.hp + heal);
        g.damageNumber(this.pos.clone().setY(this.pos.y + 2.6), 0, 'info', `TÁI SINH +${heal}`);
        g.callout('TÁI LẬP', 'Hủy diệt đã xong — chiến trường sinh ra lần nữa', 'perfect', this === g.player ? 'p' : 'b');
        g.say2(this, 'Mọi thứ kết thúc… để bắt đầu lại.');
        this.eye = 60;
      }
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear();
      this.ultHold.clear(); this.moodDim = 0; this.applyStyle(0);
      if (this.ultRingObj) this.layer.kill(this.ultRingObj); this.ultRingObj = null; this.ultRing = null; this.ultBeamObj = null; this.ultBeam = null; this.ultOrb = null;
      this.startTandava(true);
    }
    return pose;
  }

  // ------------------------------------------------------------ per-frame
  protected override postUpdate(dt: number) {
    const g = this.g, tm = g.time, m = this.sm;
    this.beatClock += dt;
    this.layer.update(dt);
    this.updateZones(dt); this.updateWaves(dt);
    // Tāṇḍava clock
    const t = this.tand;
    if (t.on && this.state !== 'ult') {
      t.t += dt; t.beatT += dt;
      if (t.beatT >= BEAT && this.state !== 'dead') { t.beatT -= BEAT; this.beatClock = 0; this.pulse(); }
      if (t.t >= t.life || this.state === 'dead') this.endTandava();
      if (Math.random() < dt * 20) { const p = this.m.swords[0].tip.getWorldPosition(_a); g.fx.glow.spawn(p.x, p.y, p.z, rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1), 0.4, 0.07, FIRE, -0.5, 1, { kind: P_EMBER, hdr: 2.4 }); }
    } else if (this.calmT > 5 && this.state === 'move') this.eye = Math.max(0, this.eye - dt * 1.5);
    this.eyeOpen += ((this.state === 'ult' ? 1 : t.on ? 0.8 : this.eye / 120) - this.eyeOpen) * Math.min(1, dt * 3);
    // ---- model: third eye, flames, damaru & torch arms keep the beat
    const open = Math.min(1.4, this.eyeOpen + (this.beam ? 0.6 : 0));
    m.eyeMat.emissive.setRGB(0.3 + open * 1.6, 0.05 + open * 0.4, 0.02 + open * 0.08);
    m.thirdEye.scale.set(1 + open * 0.5, 1 + open * 0.8, 1 + open * 0.5);
    this.fireMats.forEach((mm, i) => mm.emissive.setRGB(0.6 + 0.4 * Math.sin(tm * 11 + i * 2) + open * 0.5, 0.2 + 0.15 * Math.sin(tm * 9 + i) + open * 0.2, 0.02));
    const sp = Math.hypot(this.vel.x, this.vel.z), atk = this.state === 'attack' ? 0.3 : 0;
    const bp = this.beatPhase * Math.PI * 2, beatAmp = t.on || this.state === 'ult' ? 1 : 0.25;
    m.extra.shR.rotation.set(-0.7 - Math.sin(bp) * 0.5 * beatAmp - atk, 0.2, -1.0 - Math.cos(bp) * 0.2 * beatAmp);
    m.extra.elR.rotation.set(-1.15 + Math.sin(bp * 2) * 0.3 * beatAmp, 0, 0);
    m.damaru.rotation.set(0, 0, Math.sin(bp * 4) * 0.5 * (0.3 + beatAmp) + Math.PI / 2); // the damaru twists, its beads striking the skin
    m.extra.shL.rotation.set(-0.9 + Math.cos(bp) * 0.35 * beatAmp, -0.2, 1.0 + Math.sin(bp) * 0.2 * beatAmp + atk);
    m.extra.elL.rotation.set(-1.0 - Math.sin(bp) * 0.25 * beatAmp, 0, 0);
    const swayK = 0.04 + Math.min(0.9, sp * 0.05) + atk * 0.8;
    m.jata.rotation.x = swayK + Math.sin(tm * 2.1) * 0.03 + Math.max(0, -this.vel.y) * 0.02; m.jata.rotation.z = Math.sin(tm * 1.5) * 0.05;
    m.ganga.rotation.x = swayK * 0.8 + Math.sin(tm * 4) * 0.1; m.ganga.rotation.z = Math.sin(tm * 3.2) * 0.08;
    m.scarf.rotation.x = 0.1 + Math.min(1.0, sp * 0.09) + Math.sin(tm * 3 + 1) * 0.05 + atk;
    m.tiger.rotation.x = Math.sin(tm * 3.4) * 0.03 + Math.min(0.2, sp * 0.02);
    m.snake.rotation.y = Math.sin(tm * 2.2) * 0.05;
  }
}
