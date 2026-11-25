import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Resource, type IncomingVerdict, type Target } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import type { HitDef, MoveDef, React } from './moves';
import type { Action } from './input';
import { buildBangVuc, type BangVucModel } from './bangvucModel';
import { BVT, BV_CHAINS, BV_HUD_SKILLS, BV_COST, BV_FROST, bvLocomotion, bvSkate, POSE_GROUND, BA_EXHALE, BA_FINGER, L_SKATE_A } from './bangvucMoves';
import { merge, torso, L_STAND, L_WIDE, L_AIR, L_TUCK } from './poses';
import type { Pose } from './rig';
import { IceFX, type IceTrap } from './vfx/iceFx';
import { FrostSystem, frostOf, frostTier, isIceLocked, offBalance, peekFrost } from './frost';
import { rnd } from './fx';
import { characterAudio } from './audio';
const audio = characterAudio('bangvuc');
import { burn, CinematicHold } from './fighterUtil';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const VEIN_E = new THREE.Color(0.25, 0.75, 1.0), CRYS_E = new THREE.Color(0.1, 0.4, 0.65);

interface Icicle { mesh: THREE.Group; pos: THREE.Vector3; vel: THREE.Vector3; t: number; to: THREE.Vector3 }

/**
 * Shirase Fuyuhiko — "Băng Vực". He doesn't chase. He turns the ground into his territory and lets the
 * opponent come to him: every blow leaves cold behind, every step on his ice is a step he controls.
 *  · Cold (Hàn Khí) is the resource: it regenerates, faster on his own ice, and pays for the skills.
 *  · Frost (Hàn Độ) accumulates on the victim: slowed → can't dodge → frozen solid (see frost.ts).
 *  · Terrain: ice sheets (opponent slides and may stumble; he skates faster), walls that cage, traps.
 *  · Ice weapons grow in his hand mid-combo (lance, saber, axe) and shatter after the blow.
 */
export class BangVuc extends Player {
  bm: BangVucModel;
  ice: IceFX;
  frost: FrostSystem;
  cold = 40;
  onIce = false;
  weapon: THREE.Group | null = null;
  pending: { t: number; fn: () => void }[] = [];
  icicles: Icicle[] = [];
  spikeLine: { a: THREE.Vector3; b: THREE.Vector3; t: number } | null = null;
  ageC: THREE.Vector3 | null = null; ageT = 0;
  mirrorFrom: Target | null = null;
  breathT = 1.5; stepT = 0; auraT = 0; skatePhase = 0;
  private ultHold = new CinematicHold();
  private trapContacts = new WeakMap<IceTrap, Set<Target>>();
  ultOpp: Target | null = null; ultBlock: THREE.Group | null = null; ultN = 0;
  private veinMats: THREE.MeshToonMaterial[] = [];
  private crysMats: THREE.MeshToonMaterial[] = [];
  private baseWalk = 5.3; private baseRun = 8.4;

  constructor(g: Game) {
    super(g);
    this.bm = this.m as BangVucModel;
    this.char = 'bangvuc';
    this.maxHp = 280; this.hp = 280;
    this.walkSpeed = this.baseWalk; this.runSpeed = this.baseRun;
    this.radius = 0.5; this.height = 2.05;
    this.auraCols = [0x8fe8ff, 0xf0fdff];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'ice_zero', skl: 'ice_age' };
    this.chargeTimes = { atk: 0.6, skl: 0.75 };
    this.hudSkills = BV_HUD_SKILLS;
    this.bladed = false;
    this.ultIntroT = 1.7;
    this.hurtDur = 0.32;
    this.introQuote = 'Đừng vội. Ở nơi này, ngay cả thời gian cũng đóng băng.';
    this.winQuotes = ['Lạnh quá nhỉ. Nghỉ một chút đi.', 'Ta không cần nhanh. Chỉ cần ngươi đứng yên.', 'Mùa đông này sẽ dài lắm đấy.'];
    this.ice = new IceFX(g);
    this.frost = new FrostSystem(g, this.ice);
    const seen = new Set<THREE.Material>();
    for (const m of this.bm.veins) { const mt = m.material as THREE.MeshToonMaterial; if (!seen.has(mt)) { seen.add(mt); this.veinMats.push(mt); } }
    for (const m of this.bm.crystal) { const mt = m.material as THREE.MeshToonMaterial; if (!seen.has(mt)) { seen.add(mt); this.crysMats.push(mt); } }
  }
  protected build(): HeroModel { return buildBangVuc(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return BVT[s] ?? BVT[1]; }
  applyStyle(s: number) { this.style = s; }
  updateSpirit() { /* no spirit blade */ }
  get resource(): Resource {
    return { v: this.cold, max: 100, label: this.onIce ? 'HÀN KHÍ · LÃNH ĐỊA' : 'HÀN KHÍ', color: this.cold >= 50 ? '#bff2ff' : '#6fcfff', hot: this.onIce };
  }
  get statusText() {
    const o = this.foe;
    if (o && isIceLocked(o)) return 'Đối thủ ĐÓNG BĂNG · đòn nặng để Vỡ Băng';
    if (o && offBalance(o)) return 'Đối thủ trượt ngã · trừng phạt!';
    const tier = o ? frostTier(o) : 0;
    const parts: string[] = [];
    if (tier) parts.push(tier === 2 ? 'Đối thủ Tê Liệt' : 'Đối thủ Lạnh Cóng');
    if (this.onIce) parts.push('Trượt băng');
    if (this.ice.traps.length) parts.push(`${this.ice.traps.length} Hàn Ấn`);
    return parts.length ? parts.join(' · ') : null;
  }
  get foe(): Target | null { return this.hostile; }
  /** AI read-outs */
  foeFrost(): number { const o = this.foe; return o ? (peekFrost(o)?.v ?? 0) : 0; }
  iceUnder(p: THREE.Vector3) { return !!this.ice.fieldAt(p); }

  reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.cold = 40; this.onIce = false; this.hyperArmor = false;
    this.breathT = 1.5; this.stepT = this.auraT = this.skatePhase = 0;
    this.clearWorld();
  }
  private clearWorld() {
    this.ultHold.clear(); this.ultOpp = null;
    this.dropWeapon(false);
    for (const ic of this.icicles) this.ice.disposeObj(ic.mesh);
    this.icicles = []; this.pending = []; this.spikeLine = null; this.ageC = null; this.ageT = 0; this.mirrorFrom = null;
    if (this.ultBlock) { this.ice.disposeObj(this.ultBlock); this.ultBlock = null; }
    this.frost.clear(); this.ice.clear();
  }
  later(sec: number, fn: () => void) { this.pending.push({ t: sec, fn }); }
  private hand(out: THREE.Vector3, which: 'L' | 'R' = 'R') { return (which === 'R' ? this.m.rig.j.handR : this.m.rig.j.handL).getWorldPosition(out); }
  private canPay(id: string) { return this.cold >= (BV_COST[id] ?? 0); }
  private floorP(p: THREE.Vector3) { return this.groundPoint(p); }

  // ---------------- poses ----------------
  protected locoPose(phase: number, speed01: number): Pose {
    if (this.onIce) { this.skatePhase = phase; return bvSkate(phase, speed01); }
    return bvLocomotion(phase, speed01);
  }
  protected airPose(): Pose { return merge(this.stance(1), this.vel.y > 0 ? L_TUCK : L_AIR); }
  protected idlePose(): Pose {
    const t = this.g.time, b = Math.sin(t * 1.3) * 0.025;
    const base = this.style === 0 ? BVT[0] : BVT[1];
    // a slow weight shift and a lazy head tilt — he looks almost bored
    return { ...base, spine: [0.0 + b, Math.sin(t * 0.4) * 0.05, 0], chest: [-0.02 - b * 0.5, 0, 0], head: [-0.05 + Math.sin(t * 0.6) * 0.04, Math.sin(t * 0.35) * 0.18, 0.08], P: [Math.sin(t * 0.4) * 0.025, -0.03 + b * 0.4, 0] };
  }
  protected chargePose(): Pose { return this.chargeSkl > this.chargeAtk ? POSE_GROUND : merge(torso(0.9, 0.05), L_WIDE, { armR: [0.35, 0.1, -0.35], elbowR: [-1.9, 0, 0], handR: [0, 0, 0], armL: [0.32, -0.1, 0.16], elbowL: [-0.75, 0, 0] }); }
  protected chargeFx(ready: boolean) {
    const g = this.g, p = this.hand(_v, 'R');
    g.fx.chargeIn(p.clone(), ready ? 0xffffff : 0x8fe8ff, 2, 2.4);
    if (Math.random() < 0.5) this.ice.mist(this.floorP(this.pos.clone()), 1, 1.2, 0.2);
    if (Math.random() < 0.4) this.ice.sparkle(p, 2, 0.4);
    if (ready && this.g.combatRandom() < 0.08) this.ice.addField(this.pos.x, this.pos.z, 1.6, 2.5, this.floorAt(), 0.4);
    this.cold = Math.min(100, this.cold + g.realDt * 5);
  }
  protected dodgePose(back: boolean): Pose {
    if (this.onIce || !back) return merge(torso(0.2, 0.5), L_SKATE_A, { armR: [0.6, 0.1, -0.35], elbowR: [-0.6, 0, 0], armL: [0.6, -0.1, 0.35], elbowL: [-0.6, 0, 0] });
    return merge(torso(0, -0.25), L_STAND, { armR: [0.3, 0.1, -0.2], elbowR: [-0.7, 0, 0], armL: [0.3, -0.1, 0.2], elbowL: [-0.7, 0, 0], P: [0, -0.08, -0.08] });
  }
  protected onDodgeStart() {
    // he doesn't step, he slides: a sheet of ice forms under the feet first
    this.ice.addField(this.pos.x, this.pos.z, 1.5, 3.5, this.floorAt(), 0.12);
    audio.crackle();
  }
  protected onDodgeTick(dt: number, k: number) {
    if (this.onIce) { this.vel.x *= 1.25; this.vel.z *= 1.25; }
    this.ghostT -= dt;
    if (this.ghostT <= 0) { this.ghostT = 0.05; this.g.fx.ghost(this.root, 0x8fe8ff, 0.24, 0.35); }
    if (Math.random() < 0.7) this.g.fx.glow.spawn(this.pos.x + rnd(-0.2, 0.2), this.pos.y + 0.05, this.pos.z + rnd(-0.2, 0.2), -this.vel.x * 0.15, rnd(0.4, 1.4), -this.vel.z * 0.15, 0.4, 0.04, 0xd8f8ff, 6, 1, { hdr: 2.4 });
    void k;
  }

  // ---------------- selection ----------------
  selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = BV_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'ice_counter'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.4 || this.sprinting) return 'ice_skate';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'ice_mirror';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = BV_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'ice_hail';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'ice_field';
    else { const r = this.intent(); id = r === 'fwd' ? 'ice_wall' : r === 'back' ? 'ice_trap' : 'ice_spikes'; }
    if ((this.cds[id] || 0) > 0 || !this.canPay(id)) {
      if (!this.grounded) return null;
      const alt = ['ice_spikes', 'ice_trap', 'ice_wall', 'ice_field'].find((k) => (this.cds[k] || 0) <= 0 && this.canPay(k));
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  tryAction(a: Action): boolean {
    const g = this.g;
    if (a === 'skl') {
      const id = this.selectSkill();
      if (id && !this.canPay(id)) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.8), 0, 'info', 'THIẾU HÀN KHÍ'); return true; }
    }
    return super.tryAction(a);
  }

  // ---------------- defence: crystal mirror ----------------
  protected onIncomingHit(dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, attacker?: Target): IncomingVerdict {
    if (this.state !== 'attack' || this.move?.special !== 'mirror' || this.mt < 0.04 || this.mt > 0.5 || this.fired.has('mirrored')) return 'none';
    const g = this.g;
    this.fired.add('mirrored');
    const c = this.pos.clone().setY(this.pos.y + 1.3).addScaledVector(dir, -0.7);
    this.ice.contact(c, dir.clone().negate(), 1.2); this.ice.shards(c, 18, 1.2);
    g.hitstop(0.1); g.shake(0.4); audio.shatter(0.8); audio.guardPerfect();
    g.damageNumber(this.pos.clone().setY(this.pos.y + 3), 0, 'info', 'BĂNG KÍNH PHẢN!');
    const o = attacker ?? this.foe;
    if (o && o.alive) {
      this.frost.add(o, 45); this.ice.addField(o.pos.x, o.pos.z, 2.2, 5, o.pos.y, 0.2);
      if (o instanceof Player) o.recoil(this.dirTo(o).clone(), 0.45, 5);
      burn(g, this, o, Math.max(4, Math.round(dmg * 0.25)), dir, 'PHẢN HÀN');
      this.mirrorFrom = o;
    }
    return 'parry';
  }

  // ---------------- striking ----------------
  strike(e: Target, dmg: number, kb: number, up: number, react: React, dir: THREE.Vector3, sfx: 'light' | 'heavy' | 'huge', stop: number, shake: number, fromProj = false, hDef?: HitDef): boolean {
    const g = this.g;
    if (isIceLocked(e) && this.state !== 'ult') {
      if (sfx !== 'light') {
        // VỠ BĂNG: the shell bursts and the blow lands in full
        this.frost.thaw(e, true);
        audio.shatter(1.3);
        g.damageNumber(e.pos.clone().setY(e.pos.y + 3), 0, 'info', 'VỠ BĂNG!');
        g.post.impactFrame(0.06, 0xbff2ff); g.flash(0.35); g.slowmo(0.35, 0.3);
        this.ice.frostWave(e.pos, 3.6, 0.4);
        return super.strike(e, Math.round(dmg * 1.6) + 6, Math.max(kb, 7), Math.max(up, 5), 'knock', dir, 'huge', stop + 0.06, shake + 0.3, fromProj, hDef);
      }
      dmg = Math.max(1, Math.round(dmg * 0.6));
      this.ice.shards(e.pos.clone().setY(e.pos.y + 1.2), 4, 0.4); audio.crackle();
    }
    const bonus = offBalance(e) ? 1.2 : 1;
    return super.strike(e, Math.round(dmg * bonus), kb, up, react, dir, sfx, stop, shake, fromProj, hDef);
  }
  protected onStrikeLanded(e: Target, _d: number, dir: THREE.Vector3) {
    const id = this.move?.id ?? '';
    const base = BV_FROST[id] ?? 0;
    if (base > 0 && !isIceLocked(e)) {
      const tier = this.frost.add(e, base * (this.onIce ? 1.25 : 1));
      if (id === 'ice_zero' && tier >= 2) this.frost.lock(e);
    }
    this.cold = Math.min(100, this.cold + 4);
    const staged = this.authoredArtFinish(e);
    if (!staged) this.ice.contact(e.center(_v), dir, base >= 15 ? 0.9 : 0.5);
    // the cold spreads from the point of contact across the victim and into the ground
    if (base >= 14) this.ice.addField(e.pos.x, e.pos.z, 1.3 + base * 0.03, 5, e.pos.y, 0.25);
    if (base >= 18) this.ice.creep(e.pos.clone().setY(e.pos.y), dir, 1.8, 3, 0.7, 0.9);
    if (!staged) audio.freeze();
  }
  private hitFoe(e: Target, dmg: number, kb: number, up: number, react: React, dir: THREE.Vector3, sfx: 'light' | 'heavy' | 'huge', stop: number, shake: number, frost: number) {
    const ok = this.strike(e, dmg, kb, up, react, dir, sfx, stop, shake, true);
    if (ok && frost > 0 && !isIceLocked(e)) this.frost.add(e, frost);
    return ok;
  }

  protected hitFx(h: HitDef) {
    const g = this.g, fx = g.fx, ice = this.ice, fw = this.facing();
    const power = Math.min(1.4, (h.sfx === 'huge' ? 1.0 : h.sfx === 'heavy' ? 0.7 : 0.4) + h.dmg / 60);
    const front = this.pos.clone().addScaledVector(fw, Math.min(h.range * 0.75, 3.4)).setY(this.pos.y + (h.y ?? 1.2));
    switch (h.vfx) {
      case 'jab': ice.breath(this.hand(_v).clone(), fw, 8, 9); fx.star(front, 0xbff2ff, 1.2, 0.1, 4); audio.martialSwing(0.9); break;
      case 'palm': {
        ice.breath(this.hand(_v).clone(), fw, 14, 10); ice.frostWave(this.floorP(front.clone()), 2.2, 0.35);
        ice.creep(this.floorP(this.pos.clone().addScaledVector(fw, 1)), fw, 2.6, 3, 0.6, 0.8);
        audio.martialSwing(1.1); audio.coldWind(0.3); break;
      }
      case 'kick': {
        // the arc of the kick freezes into a crescent of crystal on the floor
        const fl = this.floorAt();
        for (let i = 0; i < 5; i++) { const a = this.yaw + (i / 4 - 0.5) * 1.8; ice.spikes(new THREE.Vector3(this.pos.x + Math.sin(a) * 2.4, fl, this.pos.z + Math.cos(a) * 2.4), 0.55, 2, 0.7, 0.25, i * 0.025); }
        ice.breath(front, fw, 10, 6); audio.martialSwing(1.2); break;
      }
      case 'stomp': {
        const c = this.floorP(this.pos.clone());
        ice.addField(c.x, c.z, 4.6, 9, c.y, 0.28); ice.frostWave(c, 5.2, 0.5); ice.mist(c, 14, 2.5, 0.5);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; ice.spikes(c.clone().add(_v.set(Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2)), rnd(0.9, 1.5), 3, 0.9, 0.35, 0.08 + i * 0.015); }
        g.world.deform(c.x, c.z, 3.4, 0.18, 2.2, 'dent'); g.post.shockAt(c.clone().setY(c.y + 0.3), 0.8, 1.2, 0.5);
        g.gradeEnvironment(0xa8dcff, 0.3);
        audio.stomp(); audio.freeze(); audio.coldWind(0.6); break;
      }
      case 'lance': {
        const tip = this.pos.clone().addScaledVector(fw, 5).setY(this.pos.y + 1.3);
        fx.thrust(this.pos, this.yaw, 5.2, 0x8fe8ff, 1.3, 0.7, this.theme); ice.breath(tip, fw, 10, 8); ice.sparkle(tip, 8, 0.6);
        audio.thrust(0.25, 0.3); audio.crackle(); break;
      }
      case 'saber': {
        fx.slash(this.pos, this.yaw, { roll: 0.08, a0: -120, a1: 110, r: 2.8, w: 1.1, col: 0x8fe8ff }, 1.25, 1, { power: 0.8, theme: this.theme });
        for (let i = 0; i < 7; i++) { const a = this.yaw + (i / 6 - 0.5) * 2.4; ice.sparkle(new THREE.Vector3(this.pos.x + Math.sin(a) * 2.6, this.pos.y + 1.2, this.pos.z + Math.cos(a) * 2.6), 2, 0.2); }
        audio.swing(1.3); audio.crackle(); break;
      }
      case 'axe': {
        const c = this.floorP(this.pos.clone().addScaledVector(fw, 2.6));
        ice.creep(c, fw, 4.5, 6, 1.4, 1.1); ice.addField(c.x, c.z, 2.6, 7, c.y, 0.2); ice.frostWave(c, 3, 0.4);
        fx.crack(c, 2.8, 0x8fe8ff); g.world.deform(c.x, c.z, 2.4, 0.22, 2, 'dent'); g.post.shockAt(c.clone().setY(c.y + 0.4), 0.7, 1.2, 0.45);
        audio.stomp(); audio.shatter(0.6); break;
      }
      case 'slide': { const c = this.floorP(this.pos.clone()); ice.shards(c.clone().setY(c.y + 0.2), 10, 0.8, 0.6); audio.martialSwing(1); break; }
      case 'counter': ice.contact(front, fw, 1.2); ice.frostWave(this.floorP(front.clone()), 2.6, 0.35); audio.freeze(); break;
      case 'zero': {
        // absolute zero: a cone of frozen world bursting forward from the fist
        const c = this.floorP(this.pos.clone().addScaledVector(fw, 1.4));
        ice.creep(c, fw, 9, 10, 2.0, 1.6);
        for (let i = 0; i < 4; i++) ice.addField(c.x + fw.x * i * 2.4, c.z + fw.z * i * 2.4, 2.2 + i * 0.4, 9, c.y, 0.2 + i * 0.06);
        ice.breath(front, fw, 30, 16); ice.mist(c, 18, 3, 0.6);
        g.post.impactFrame(0.08, 0xbff2ff); g.post.punch(0.7, 0.6, front, g.camera); g.flash(0.4);
        g.gradeEnvironment(0x8fcfff, 0.55);
        audio.boom(); audio.shatter(1); audio.coldWind(1); break;
      }
      case 'none': break;
      default: audio.martialSwing(1);
    }
    if (h.radial && power >= 0.6) fx.ring(this.pos, h.range * 1.1, 0xbff2ff, 0.35);
    // melee near a standing wall breaks it into a storm of blades
    const w = ice.wallNear(front, h.range * 0.6 + 0.6);
    if (w) this.burstWall(w);
  }
  private burstWall(w: { c: THREE.Vector3; half: number }) {
    const g = this.g;
    const c = w.c.clone();
    this.ice.shatterWall(w as never);
    audio.shatter(1.2); g.shake(0.4);
    g.damageNumber(c.clone().setY(c.y + 2.6), 0, 'info', 'BĂNG BÍCH VỠ!');
    for (const e of this.foes) if (e.alive && Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < w.half + 2.2) this.hitFoe(e, 12, 5, 3, 'heavy', _v.set(e.pos.x - c.x, 0, e.pos.z - c.z).normalize().clone(), 'heavy', 0.08, 0.4, 20);
  }
  protected dashHitFx(e: Target) { this.ice.contact(e.center(), this.facing(), 0.9); audio.freeze(); }
  protected dashEndFx(from: THREE.Vector3, to: THREE.Vector3) {
    const n = Math.max(2, Math.floor(from.distanceTo(to) / 2.2));
    for (let i = 0; i <= n; i++) { const p = from.clone().lerp(to, i / n); this.ice.addField(p.x, p.z, 1.4, 6, this.floorAt(p), 0.15 + i * 0.03); }
    this.g.fx.dashLine(from, to, this.theme, 0.9);
  }

  // ---------------- moves ----------------
  protected moveStarted(mv: MoveDef) {
    const g = this.g;
    const cost = BV_COST[mv.id] ?? 0;
    if (cost > 0 && !this.canPay(mv.id)) {
      this.cds[mv.id] = 0; this.endMove();
      audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.8), 0, 'info', 'THIẾU HÀN KHÍ');
      return;
    }
    this.cold -= cost;
    this.dropWeapon(true);
    if (mv.special === 'weapon') this.growWeapon(mv.id === 'ice_lance' ? 'lance' : mv.id === 'ice_saber' ? 'saber' : 'axe');
    if (mv.id === 'ice_zero' || mv.id === 'ice_palm' || mv.id === 'ice_retort' || mv.id === 'ice_counter') this.growWeapon('claw');
    if (mv.special === 'zero' || mv.special === 'age') audio.charge();
    if (mv.special === 'field' || mv.special === 'glide') audio.coldWind(0.5);
  }
  private growWeapon(kind: 'lance' | 'saber' | 'axe' | 'claw') {
    const w = this.ice.weapon(kind);
    w.rotation.x = Math.PI / 2;
    if (kind === 'lance') w.position.set(0, 0, -0.9);
    if (kind === 'claw') w.rotation.x = 0;
    this.m.rig.gripR.add(w);
    this.weapon = w;
    this.ice.sparkle(this.hand(_v), 6, 0.3); audio.freeze();
  }
  private dropWeapon(shatter: boolean) {
    if (!this.weapon) return;
    const p = this.weapon.getWorldPosition(_v3).clone();
    this.weapon.parent?.remove(this.weapon);
    this.ice.disposeObj(this.weapon);
    this.weapon = null;
    if (shatter) { this.ice.shards(p, 8, 0.5); this.ice.sparkle(p, 6, 0.6); audio.crackle(); }
  }
  endMove() { super.endMove(); this.dropWeapon(true); }

  protected moveTick(mv: MoveDef, t: number) {
    const g = this.g, fw = this.facing(), o = this.foe;
    // the weapon crystallises from grip to tip in ~0.12 s, with a bright growth front
    if (this.weapon) { const mt = this.weapon.userData.mat as THREE.ShaderMaterial; mt.uniforms.uCut.value = Math.min(1, t / 0.13); mt.uniforms.uGlow.value = Math.max(0.15, 1 - t * 3); }
    switch (mv.special) {
      case 'mirror':
        if (t < 0.5 && Math.random() < 0.5) this.ice.sparkle(this.hand(_v, 'L'), 1, 0.3);
        if (this.mirrorFrom && !this.fired.has('retort') && t > 0.08) { this.fired.add('retort'); this.mirrorFrom = null; this.startMove('ice_retort'); }
        break;
      case 'glide': case 'skate': case 'slide':
        if (t < 0.36 && !this.fired.has('tr' + Math.floor(t / 0.08))) { this.fired.add('tr' + Math.floor(t / 0.08)); this.ice.addField(this.pos.x, this.pos.z, 1.25, 5, this.floorAt(), 0.1); }
        if (Math.random() < 0.6) this.g.fx.glow.spawn(this.pos.x, this.pos.y + 0.05, this.pos.z, -fw.x * 2 + rnd(-1, 1), rnd(0.5, 2), -fw.z * 2 + rnd(-1, 1), 0.4, 0.05, 0xd8f8ff, 6, 1, { hdr: 2.4 });
        if (mv.special === 'slide' && t > 0.2 && t < 0.3 && o && this.distTo(o) < 3 && frostOf(o).onIce && !this.fired.has('trip')) {
          // sweeping the legs of someone standing on ice puts them on the floor
          this.fired.add('trip'); this.hitFoe(o, 6, 2, 7, 'knock', fw.clone(), 'heavy', 0.1, 0.4, 10);
          g.damageNumber(o.pos.clone().setY(o.pos.y + 2.6), 0, 'info', 'ĐỐN NGÃ TRÊN BĂNG');
        }
        break;
      case 'spikes': if (t >= 0.22 && !this.fired.has('sp')) { this.fired.add('sp'); this.castSpikes(); } break;
      case 'wall': if (t >= 0.18 && !this.fired.has('wl')) { this.fired.add('wl'); this.castWall(); } break;
      case 'trap': if (t >= 0.16 && !this.fired.has('tp')) { this.fired.add('tp'); this.castTrap(); } break;
      case 'field': if (t >= 0.24 && !this.fired.has('fd')) { this.fired.add('fd'); this.castField(); } break;
      case 'hail': if (t >= 0.3 && !this.fired.has('hl')) { this.fired.add('hl'); this.castHail(); } break;
      case 'age':
        if (t < 0.6) { if (Math.random() < 0.6) this.ice.mist(this.pos.clone().addScaledVector(fw, 0.5).setY(this.pos.y + 1.6), 1, 0.1, 0.1); g.post.warpKey('agehaze', this.pos.clone().setY(this.pos.y + 1), 1, 4, 0.3 + t * 0.5, 0.12); }
        if (t >= 0.62 && !this.fired.has('ag')) { this.fired.add('ag'); this.castAge(); }
        break;
      case 'zero':
        if (t < 0.4) { const p = this.hand(_v); g.fx.chargeIn(p.clone(), 0xbff2ff, 2, 2.2); if (Math.random() < 0.5) this.ice.mist(this.floorP(this.pos.clone()), 1, 1.4, 0.15); }
        break;
      case 'dive':
        if (this.fired.has('land') && !this.fired.has('land2')) {
          this.fired.add('land2');
          const c = this.floorP(this.pos.clone());
          this.ice.addField(c.x, c.z, 3.6, 8, c.y, 0.2); this.ice.frostWave(c, 4.4, 0.45);
          for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; this.ice.spikes(c.clone().add(_v.set(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2)), rnd(1.0, 1.8), 3, 1.0, 0.35, i * 0.02); }
          for (const e of this.foes) if (e.alive && Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 3.6) this.frost.add(e, 18);
          audio.shatter(0.8);
        }
        if (!this.grounded && Math.random() < 0.8) this.ice.sparkle(this.pos.clone().setY(this.pos.y - 0.2), 1, 0.3);
        break;
      default:
    }
  }

  // ---------------- terrain skills ----------------
  /** a line of crystal spires erupting from the ground toward the target */
  private castSpikes() {
    const g = this.g, o = this.foe, fw = this.facing();
    const dir = o ? this.dirTo(o).clone() : fw.clone();
    const L = o ? THREE.MathUtils.clamp(this.distTo(o) + 2.5, 6, 12) : 10;
    const a = this.pos.clone().addScaledVector(dir, 1.2), b = this.pos.clone().addScaledVector(dir, L);
    this.spikeLine = { a, b, t: 0.55 };
    g.shake(0.4); audio.crackle(); audio.stomp();
    const n = 8;
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n, p = this.floorP(a.clone().lerp(b, s));
      this.later(s * 0.42, () => {
        this.ice.spikes(p, 1.7 + s * 1.3, 5, 1.1, 0.6);
        if (i % 2 === 0) this.ice.addField(p.x, p.z, 1.5, 7, p.y, 0.15);
        audio.freeze(); g.shake(0.08);
        for (const e of this.foes) {
          if (!e.alive || this.fired.has('sph') || Math.hypot(e.pos.x - p.x, e.pos.z - p.z) > 1.5 + e.radius || Math.abs(e.pos.y - p.y) > 1.8) continue;
          this.fired.add('sph');
          this.hitFoe(e, 14, 2, 11, 'launch', dir.clone(), 'heavy', 0.1, 0.6, 26);
        }
      });
    }
  }
  /** a wall of ice raised *behind* the opponent: caged between Shirase and the wall */
  private castWall() {
    const g = this.g, o = this.foe, fw = this.facing();
    let c: THREE.Vector3, along: THREE.Vector3;
    if (o && this.distTo(o) < 14) {
      const d = this.dirTo(o).clone();
      // aim where they are drifting to, so the wall cuts off the retreat
      const lead = _v.set(o.vel.x, 0, o.vel.z).multiplyScalar(0.35);
      c = o.pos.clone().add(lead).addScaledVector(d, 2.4);
      along = new THREE.Vector3(-d.z, 0, d.x);
    } else { c = this.pos.clone().addScaledVector(fw, 3); along = new THREE.Vector3(-fw.z, 0, fw.x); }
    g.world.collide(c, 0.5); this.floorP(c);
    this.ice.wall(c, along, 6.5, 2.8, 6.5);
    g.damageNumber(c.clone().setY(c.y + 3.2), 0, 'info', 'BĂNG BÍCH');
    audio.shatter(0.5); audio.stomp(); audio.freeze();
  }
  private castTrap() {
    const g = this.g, o = this.foe;
    let p: THREE.Vector3;
    if (o && this.distTo(o) < 11) p = o.pos.clone().add(_v.set(o.vel.x, 0, o.vel.z).multiplyScalar(0.7));
    else p = this.pos.clone().addScaledVector(this.facing(), -1.5);
    g.world.collide(p, 0.3); this.floorP(p);
    this.ice.trap(p, 12);
    audio.freeze();
  }
  private castField() {
    const g = this.g, fw = this.facing();
    const c = this.floorP(this.pos.clone().addScaledVector(fw, 2));
    this.ice.addField(c.x, c.z, 7, 11, c.y, 0.5); this.ice.frostWave(c, 7.5, 0.6);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28; this.ice.spikes(c.clone().add(_v.set(Math.cos(a) * 6.2, 0, Math.sin(a) * 6.2)), rnd(0.6, 1.3), 3, 1.0, 0.3, 0.2 + i * 0.02); }
    g.gradeEnvironment(0xa8dcff, 0.4);
    g.shake(0.5); audio.coldWind(1.2); audio.freeze();
    for (const e of this.foes) if (e.alive && Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 7) { this.frost.add(e, 18); burn(g, this, e, 4, fw, 'HÀN'); }
  }
  private castHail() {
    const g = this.g, o = this.foe;
    const base = o ? o.pos.clone() : this.pos.clone().addScaledVector(this.facing(), 7);
    g.damageNumber(base.clone().setY(base.y + 3), 0, 'info', 'BĂNG VŨ!'); audio.coldWind(0.8);
    for (let i = 0; i < 9; i++) {
      this.later(i * 0.08, () => {
        const tgt = i === 0 && o ? o.pos.clone().add(_v.set(o.vel.x, 0, o.vel.z).multiplyScalar(0.45)) : base.clone().add(_v.set(this.g.combatRange(-3, 3), 0, this.g.combatRange(-3, 3)));
        g.world.collide(tgt, 0.2); this.floorP(tgt);
        const from = tgt.clone().add(_v.set(this.g.combatRange(-3, 3), 14, this.g.combatRange(-3, 3)));
        const mesh = this.ice.icicle(rnd(0.9, 1.3));
        const vel = tgt.clone().sub(from).normalize().multiplyScalar(26);
        mesh.position.copy(from); mesh.lookAt(tgt);
        this.icicles.push({ mesh, pos: from, vel, t: 0, to: tgt });
      });
    }
  }
  /** Kỷ Băng Hà: the temperature collapses around him in an expanding wave */
  private castAge() {
    const g = this.g, c = this.floorP(this.pos.clone()), R = 9;
    this.ageC = c.clone(); this.ageT = 0.6;
    this.ice.frostWave(c, R + 1, 0.7);
    g.gradeEnvironment(0x8fcfff, 0.75);
    g.post.impactFrame(0.07, 0xdff6ff); g.shake(0.9); g.slowmo(0.4, 0.5);
    audio.boom(); audio.coldWind(2); audio.shatter(1.2);
    if (!g.tower) g.world.tint(c.x, c.z, R + 3, 0xe4f6ff, 0.95, 0.012);
    this.ice.addField(c.x, c.z, 5, 12, c.y, 0.3);
    for (let ring = 1; ring <= 2; ring++) {
      const r = ring * 4.2, n = 6 + ring * 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28 + ring;
        const p = c.clone().add(_v.set(Math.cos(a) * r, 0, Math.sin(a) * r)); g.world.collide(p, 0.2);
        this.later(ring * 0.18, () => { this.ice.spikes(p, rnd(1.4, 2.6), 4, 1.3, 0.5); if (i % 3 === 0) this.ice.addField(p.x, p.z, 2.4, 11, p.y, 0.25); });
      }
    }
    this.later(0.25, () => {
      for (const e of this.foes) {
        if (!e.alive || Math.hypot(e.pos.x - c.x, e.pos.z - c.z) > R + e.radius) continue;
        const was = frostTier(e);
        if (this.hitFoe(e, 18, 3, 4, 'heavy', this.dirTo(e).clone(), 'huge', 0.12, 0.6, 55) && was >= 2) this.frost.lock(e);
      }
      this.ageC = null;
    });
  }

  // ---------------- per-frame ----------------
  threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    if (this.spikeLine) {
      const { a, b } = this.spikeLine, ab = _v.copy(b).sub(a), L = ab.length(); ab.divideScalar(L || 1);
      const rx = px.x - a.x, rz = px.z - a.z, along = rx * ab.x + rz * ab.z;
      if (along > -1 && along < L + 1 && Math.hypot(rx - ab.x * along, rz - ab.z * along) < 2) best = Math.min(best, Math.max(0.05, (along / L) * 0.42));
    }
    if (this.ageC && Math.hypot(px.x - this.ageC.x, px.z - this.ageC.z) < 10) best = Math.min(best, Math.max(0.05, this.ageT));
    for (const ic of this.icicles) if (Math.hypot(px.x - ic.to.x, px.z - ic.to.z) < 1.6) best = Math.min(best, Math.max(0.05, (ic.pos.y - ic.to.y) / 26));
    return best;
  }
  update(dt: number) {
    // territory: on his own ice he skates instead of walking
    this.onIce = this.grounded && !!this.ice.fieldAt(this.pos);
    const k = this.onIce ? 1.38 : 1;
    this.walkSpeed = this.baseWalk * k; this.runSpeed = this.baseRun * k;
    super.update(dt);
    if (!this.alive) { this.clearWorld(); return; }
    this.tickWorld(dt);
  }
  private tickWorld(dt: number) {
    this.ageT = Math.max(0, this.ageT - dt);
    if (this.spikeLine) { this.spikeLine.t -= dt; if (this.spikeLine.t <= 0) this.spikeLine = null; }
    for (let i = this.pending.length - 1; i >= 0; i--) { const p = this.pending[i]; p.t -= dt; if (p.t <= 0) { this.pending.splice(i, 1); p.fn(); } }
    this.ice.update(dt);
    if (this.ice.fields.length || this.ice.walls.length) for (const e of this.foes) if (e.alive) this.frost.watch(e);
    this.frost.tick(dt, (p) => !!this.ice.fieldAt(p));
    this.tickIcicles(dt);
    this.tickTraps(dt);
    // cold economy
    if (dt > 0 && this.state !== 'dead' && this.state !== 'ult' && !this.frozen) this.cold = Math.min(100, this.cold + dt * (this.onIce ? 7.5 : 3.2));
    this.updateBody(dt);
  }
  private tickIcicles(dt: number) {
    if (dt <= 0) return;
    const g = this.g;
    for (const ic of [...this.icicles]) {
      ic.t += dt; ic.pos.addScaledVector(ic.vel, dt); ic.mesh.position.copy(ic.pos);
      if (Math.random() < 0.6) g.fx.glow.spawn(ic.pos.x, ic.pos.y, ic.pos.z, -ic.vel.x * 0.05, -ic.vel.y * 0.05, -ic.vel.z * 0.05, 0.3, 0.05, 0xd8f8ff, 0, 1, { hdr: 2.4 });
      if (ic.pos.y <= ic.to.y + 0.2 || ic.t > 2) {
        const c = ic.to;
        this.ice.spikes(c, rnd(0.8, 1.3), 3, 0.8, 0.3); this.ice.shards(c.clone().setY(c.y + 0.2), 8, 0.7); this.ice.addField(c.x, c.z, 1.2, 6, c.y, 0.12);
        audio.crackle();
        for (const e of this.foes) if (e.alive && Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 1.5 + e.radius && Math.abs(e.pos.y - c.y) < 2) this.hitFoe(e, 7, 1, 2, 'light', this.dirTo(e).clone(), 'heavy', 0.05, 0.25, 10);
        this.ice.disposeObj(ic.mesh); this.icicles.splice(this.icicles.indexOf(ic), 1);
      }
    }
  }
  private tickTraps(dt: number) {
    // An offline hitstop still calls actor updates with dt=0. It cannot create a new contact.
    if (dt <= 0) return;
    const g = this.g, foes = this.foes;
    for (const t of [...this.ice.traps]) {
      if (t.dead || t.armT > 0) continue;
      let contacts = this.trapContacts.get(t);
      if (!contacts) this.trapContacts.set(t, contacts = new Set());
      const overlaps = (e: Target) => e.alive && Math.hypot(e.pos.x - t.p.x, e.pos.z - t.p.z) <= 1.35 + e.radius && Math.abs(e.pos.y - t.p.y) <= 1.2;
      for (const e of contacts) if (!overlaps(e)) contacts.delete(e);
      for (const e of foes) {
        if (e.state === 'ult' || contacts.has(e) || !overlaps(e)) continue;
        // A blocked/evaded contact leaves the trap armed for the next entry, not the next frame.
        contacts.add(e);
        if (!this.hitFoe(e, 8, 0, 3, 'light', this.dirTo(e).clone(), 'heavy', 0.08, 0.4, 0)) continue;
        // sprung: the glyph bursts into a cage of spikes and the cold bites deep
        this.ice.removeTrap(t);
        this.ice.spikes(t.p, 1.6, 6, 1.1, 0.9); this.ice.addField(t.p.x, t.p.z, 2.2, 7, t.p.y, 0.15); this.ice.frostWave(t.p, 2.6, 0.4);
        e.rootT = Math.max(e.rootT, 0.9);
        this.frost.add(e, 70);
        g.damageNumber(t.p.clone().setY(t.p.y + 2.6), 0, 'info', 'HÀN ẤN KÍCH HOẠT!');
        audio.shatter(0.7); audio.freeze();
        break;
      }
    }
  }
  /** walls also stop hostile projectiles dead */
  interceptProjectile(from: THREE.Vector3, to: THREE.Vector3) {
    if (!this.ice.projectileImpact(from, to, _v2)) return false;
    this.ice.shards(_v2, 6, 0.6); audio.crackle();
    return true;
  }
  private updateBody(dt: number) {
    const g = this.g, bm = this.bm, t = g.time;
    const coldN = this.cold / 100;
    const surge = this.state === 'ult' ? 1 : this.state === 'attack' && this.move?.special && ['zero', 'age', 'field'].includes(this.move.special) ? 0.8 : 0;
    const flick = 0.85 + Math.sin(t * 3) * 0.1 + Math.sin(t * 11) * 0.05;
    for (const mt of this.veinMats) mt.emissive.copy(VEIN_E).multiplyScalar((0.5 + coldN * 1.1 + surge * 1.2) * flick);
    for (const mt of this.crysMats) mt.emissive.copy(CRYS_E).multiplyScalar(0.7 + coldN * 0.7 + surge * 1.4);
    for (const e of bm.eyes) (e.material as THREE.MeshToonMaterial).emissive.setRGB(0.5, 0.9, 1.0).multiplyScalar(0.8 + surge * 1.5);
    const sp = Math.hypot(this.vel.x, this.vel.z);
    bm.coat.forEach((c, i) => { c.rotation.x = (i < 2 ? -1 : 1) * -0.04 + (i >= 2 ? Math.min(0.75, sp * 0.07) : -Math.min(0.3, sp * 0.03)) + Math.sin(t * 1.8 + i) * 0.04; c.rotation.z = (i % 2 ? -1 : 1) * (0.03 + Math.sin(t * 1.3 + i * 2) * 0.02); });
    bm.scarf.forEach((s, i) => { s.rotation.x = -0.15 - Math.min(1.0, sp * 0.09) + Math.sin(t * 2.2 + i) * 0.06; s.rotation.z = (i ? -1 : 1) * 0.05 + Math.sin(t * 1.7 + i * 1.3) * 0.05; });
    this.m.aura.userData.noGhost = true;
    if (dt <= 0 || this.state === 'dead') return;
    // visible breath in the cold
    this.breathT -= dt;
    if (this.breathT <= 0) {
      this.breathT = this.state === 'move' && sp < 1 ? 2.4 : 1.6;
      const h = this.m.rig.j.head.getWorldPosition(_v).addScaledVector(this.facing(_v2), 0.25);
      this.ice.breath(h, this.facing(_v2), 4, 1.2);
    }
    // a constant low frost haze around his feet; brighter on his own ice
    this.auraT -= dt;
    if (this.auraT <= 0) {
      this.auraT = this.onIce ? 0.08 : 0.16;
      const a = rnd(0, 6.28);
      g.fx.glow.spawn(this.pos.x + Math.cos(a) * 0.6, this.pos.y + rnd(0.1, 2), this.pos.z + Math.sin(a) * 0.6, 0, rnd(-0.3, 0.3), 0, rnd(0.6, 1.1), rnd(0.03, 0.05), Math.random() < 0.5 ? 0xffffff : 0x9feaff, -0.2, 1, { hdr: 2.2 });
      if (Math.random() < 0.35) this.ice.mist(this.floorP(this.pos.clone()), 1, 0.6, 0.1);
    }
    // footsteps frost the ground; skating carves glittering lines
    if (this.state === 'move' && this.grounded && sp > 1) {
      this.stepT -= dt * (this.onIce ? 1.6 : 1);
      if (this.stepT <= 0) { this.stepT = 0.28; this.ice.sparkle(this.floorP(this.pos.clone()), this.onIce ? 3 : 1, 0.25); if (!this.onIce && !g.tower && Math.random() < 0.5) g.world.tint(this.pos.x, this.pos.z, 0.6, 0xdff4ff, 0.6, 0.03); }
    }
    if (this.onIce && sp > 3 && Math.random() < dt * 14) g.fx.glow.spawn(this.pos.x, this.pos.y + 0.04, this.pos.z, -this.vel.x * 0.2 + rnd(-0.5, 0.5), rnd(0.3, 1.2), -this.vel.z * 0.2 + rnd(-0.5, 0.5), 0.45, 0.045, 0xe6faff, 8, 1.2, { hdr: 2.5 });
  }

  // ---------------- Ōgi: Vĩnh Đông · Tuyệt Đối Linh Giới ----------------
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.dropWeapon(false);
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear(); this.ultN = 0;
    const o = this.cinematicTarget();
    this.ultOpp = o && o.alive ? o : null;
    if (o) {
      this.frost.thaw(o, false);
      this.ultHold.take(o);
      const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z);
    }
    g.callout(...ULTIMATES.bangvuc, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Vĩnh Đông');
    g.cineShot('bvUlt', this);
    g.say2(this, 'Hít thở sâu vào. Đây là lần cuối ngươi cảm thấy ấm áp.');
    audio.gong(); audio.coldWind(2.5);
  }
  updateUlt(dt: number): Pose {
    const g = this.g, o = this.ultOpp;
    this.ultT += dt;
    const t = this.ultT;
    const T1 = 1.8, T2 = 3.0, END = 3.75;
    let pose: Pose = merge(torso(0, -0.08), L_STAND, BA_EXHALE);
    g.gradeEnvironment(0x8fcfff, Math.min(0.8, 0.3 + t * 0.3));
    if (t < T1) {
      // 1) the exhale: a freezing wave rolls out across the whole battlefield
      const want = Math.floor(t / 0.2);
      while (this.ultN < want && this.ultN < 9) {
        this.ultN++;
        const r = this.ultN * 2.2;
        this.ice.frostWave(this.pos.clone().setY(this.ultBaseY), r + 2, 0.5);
        if (!g.tower) g.world.tint(this.pos.x, this.pos.z, r + 2, 0xe8f8ff, 0.95, 0.008);
        for (let i = 0; i < 3; i++) { const a = this.g.combatRange(0, 6.28); const p = new THREE.Vector3(this.pos.x + Math.cos(a) * r, this.ultBaseY, this.pos.z + Math.sin(a) * r); g.world.collide(p, 0.2); this.ice.addField(p.x, p.z, this.g.combatRange(2.4, 3.6), 12, p.y, 0.3); if (i === 0) this.ice.spikes(p, this.g.combatRange(1, 2), 4, 2.2, 0.5); }
        audio.crackle();
      }
      if (Math.random() < 0.8) this.ice.mist(this.pos.clone().addScaledVector(this.facing(), 0.4).setY(this.ultBaseY + 1.7), 2, 0.2, 0.1);
      if (o && t > 0.5) {
        if (!this.ultBlock) { this.ultBlock = this.ice.block(o.height * 1.2, o.radius + 0.5); this.ultBlock.position.copy(o.pos); }
        const k = Math.min(1, (t - 0.5) / 1.2);
        this.ultBlock.scale.set(1, Math.max(0.01, k), 1);
        if (Math.random() < 0.5) this.ice.sparkle(o.pos, 2, 0.8);
      }
      if (t > 0.9 && !this.fired.has('u1')) { this.fired.add('u1'); g.flash(0.3); audio.freeze(); g.post.punch(0.5, 0.3, this.pos.clone().setY(this.ultBaseY + 1.6), g.camera); }
    } else if (t < END) {
      pose = t > T2 - 0.35 ? merge(torso(-0.3, 0.1), L_STAND, BA_FINGER) : merge(torso(0, 0.05), L_STAND, BA_EXHALE);
      if (!this.fired.has('cam')) { this.fired.add('cam'); g.cineShot('bvUltEnd', this); audio.boom(); }
      // 2) a glacier grows around the encased opponent, ring after ring
      if (o && t < T2) {
        const n = Math.floor((t - T1) / 0.14);
        while (this.ultIdx <= n && this.ultIdx < 8) {
          this.ultIdx++;
          const r = 1.6 + this.ultIdx * 0.55, cnt = 5 + this.ultIdx;
          for (let i = 0; i < cnt; i++) { const a = (i / cnt) * 6.28 + this.ultIdx; const p = new THREE.Vector3(o.pos.x + Math.cos(a) * r, this.ultBaseY, o.pos.z + Math.sin(a) * r); this.ice.spikes(p, rnd(2.4, 5.5) * (1 - this.ultIdx * 0.06), 4, T2 - t + 0.15, 0.6, 0, .76); }
          this.ice.creep(this.pos.clone().setY(this.ultBaseY), this.dirTo(o).clone(), Math.min(10, this.distTo(o)), 4, 1.2, 1.4);
          g.shake(0.25); audio.crackle();
        }
      }
      // 3) one touch — everything shatters
      if (t >= T2 && !this.fired.has('shatter')) {
        this.fired.add('shatter');
        g.post.impactFrame(0.12, 0xdff6ff); g.flash(1); g.slowmo(0.2, 1.1); g.shake(1.2);
        audio.shatter(2); audio.boom(); audio.thunder();
        if (this.ultBlock) { this.ice.removeBlock(this.ultBlock, true); this.ultBlock = null; }
        if (o) {
          for (let i = 0; i < 4; i++) this.ice.shards(o.pos.clone().setY(this.ultBaseY + 0.5 + i * 0.6), 30, 2.2);
          this.ice.frostWave(o.pos, 9, 0.8); this.ice.sparkle(o.pos, 30, 3);
          g.post.punch(1.2, 1, o.pos.clone().setY(this.ultBaseY + 1), g.camera);
          this.ultHold.release(o);
          this.strike(o, 72, 10, 14, 'launch', this.dirTo(o).clone(), 'huge', 0.04, 0.6, true);
          if (o.alive) this.frost.add(o, 40);
        }
      }
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear();
      this.ultHold.clear(); this.ultOpp = null;
      if (this.ultBlock) { this.ice.removeBlock(this.ultBlock, false); this.ultBlock = null; }
      this.cold = 70;
    }
    return pose;
  }
}
