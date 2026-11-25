import * as THREE from 'three';
import { Player, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { ULTIMATES } from './ultimateNames';
import { buildVishnu, type VishnuModel } from './vishnuModel';
import { VS_CHAINS, VS_COST, VS_HUD_SKILLS, VS_STANCE, VS_CHARGE, VS_DODGE_BACK, VS_DODGE_FWD, vishnuLocomotion } from './vishnuMoves';
import type { HitDef, MoveDef } from './moves';
import { ADD, P_EMBER, rnd } from './fx';
import { burn, CinematicHold } from './fighterUtil';
import { Layer, chakraDisc, glyphHalo, lotus, petalGeo, shockDome, lightColumn, box, toon } from './divine';
import { merge, torso } from './poses';
import type { Pose } from './rig';
import { characterAudio } from './audio';
const audio = characterAudio('vishnu');

const GOLD = 0xffc43a, PALE = 0xfff2b0, DEEP = 0xc47a10, BLUE = 0x6aa0ff;
const AV_COL = { matsya: 0x35d8ff, kurma: 0x58e0a0, narasimha: 0xff8a2a } as const;
type Avatar = keyof typeof AV_COL;
const AV_NAME: Record<Avatar, [string, string]> = {
  matsya: ['MATSYA', 'Cá Thần — dòng chảy: nhanh hơn, đòn kéo địch về phía mình'],
  kurma: ['KURMA', 'Rùa Thần — vỏ giáp: giảm 55% sát thương, phản xung kích'],
  narasimha: ['NARASIMHA', 'Người-Sư-Tử — hung mãnh: không thể khựng, móng vuốt xé giáp'],
};
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();

interface Ck { st: 'held' | 'out' | 'back' | 'orbit'; u: number; p0: THREE.Vector3; p1: THREE.Vector3; p2: THREE.Vector3; p3: THREE.Vector3; len: number; pos: THREE.Vector3; hit: Set<Target>; orbitT: number; orbitA: number; tick: number; side: number; t: number; auto: boolean }
interface Wave { mesh: THREE.Mesh; pos: THREE.Vector3; dir: THREE.Vector3; speed: number; life: number; age: number; dmg: number; r: number; hit: Set<Target> }
const bez = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, u: number, out: THREE.Vector3) => {
  const k = 1 - u, w0 = k * k * k, w1 = 3 * k * k * u, w2 = 3 * k * u * u, w3 = u * u * u;
  return out.set(a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3, a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3, a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3);
};

/**
 * Vishnu — the adaptive guardian.
 *  • Four relics with four jobs that *chain*: Sudarshana flies a curved arc through the foe and, on its return pass, drags them
 *    back onto the Kaumodaki; the mace breaks armour (foe takes +30% damage for 5s) so the chakra and everything after hits harder;
 *    Panchajanya clears the space and cancels projectiles; Padma and the garland feed Dharma.
 *  • Dharma (0–100): earned by guarding, perfect Dharma Thủ parries, cutting shots and chakra passes. 50 buys an Avatar (10 s),
 *    chosen with the direction held: Narasimha (→) = unstoppable claws; Kurma (←) = shell, −55% damage and reflected force;
 *    Matsya = flow, speed and a current that pulls the foe back into reach. Each Avatar changes his neutral K and how he moves.
 *  • Ōgi: Viśvarūpa · Dharma Sudarśana — the four relics form a mandala, strike in sequence, then a colossal wheel passes judgement,
 *    leaving a ward around Vishnu and a binding circle around the foe.
 */
export class Vishnu extends Player {
  vm: VishnuModel;
  dharma = 25;
  av: { kind: Avatar | null; t: number; life: number } = { kind: null, t: 0, life: 10 };
  ward = 0; wardT = 0;
  readonly layer: Layer;
  ck: Ck;
  readonly circles: { pos: THREE.Vector3; r: number; t: number; life: number }[] = [];
  private ckMesh: ReturnType<typeof chakraDisc>;
  private waves: Wave[] = [];
  private breaks: { e: Target; until: number }[] = [];
  private tempo = 0; private lastHitT = -9; private avIntent: 'fwd' | 'back' | 'side' | 'none' = 'none'; private shellT = 0; private throwSide = 1;
  get ultimateLotus() { return this.ultLotus?.group ?? null; }
  private ultHold = new CinematicHold(); private ultOpp: Target | null = null; private ultRelics: THREE.Group | null = null; private ultWheels: THREE.Group[] = []; private ultBig: THREE.Group | null = null; private ultLotus: ReturnType<typeof lotus> | null = null;
  private ultMandala: THREE.Group | null = null;
  private wings: THREE.Group | null = null; private avatarAura = 0;

  constructor(g: Game) {
    super(g);
    this.vm = this.m as VishnuModel;
    this.char = 'vishnu';
    this.maxHp = 285; this.hp = 285;
    this.walkSpeed = 6.2; this.runSpeed = 9.0;
    this.radius = 0.62; this.height = 2.3;
    this.auraCols = [GOLD, BLUE];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'vs_nhat', skl: 'vs_avatar' };
    this.chargeTimes = { atk: 0.7, skl: 0.6 };
    this.hudSkills = VS_HUD_SKILLS;
    this.hurtDur = 0.32;
    this.introQuote = 'Trật tự vũ trụ không phải thứ để phá vỡ. Ta là kẻ gìn giữ nó.';
    this.winQuotes = ['Dharma vẫn đứng vững.', 'Ta không thắng — ta chỉ giữ cho thế giới còn nguyên.', 'Mỗi vòng quay, ta vẫn trở về.'];
    this.layer = new Layer(g.fx.scene);
    this.ckMesh = chakraDisc(0.95, GOLD, PALE, 16);
    this.ckMesh.group.visible = false; this.layer.add(this.ckMesh.group, Infinity);
    this.ck = { st: 'held', u: 0, p0: new THREE.Vector3(), p1: new THREE.Vector3(), p2: new THREE.Vector3(), p3: new THREE.Vector3(), len: 1, pos: new THREE.Vector3(), hit: new Set(), orbitT: 0, orbitA: 0, tick: 0, side: 1, t: 0, auto: false };
  }

  protected build(): HeroModel { return buildVishnu(); }
  protected trailColors(): number[] { return [GOLD, PALE]; }
  protected trailInk() { return false; }
  stance(s: number): Pose { return VS_STANCE[s] ?? VS_STANCE[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return merge(vishnuLocomotion(phase, speed01), this.av.kind === 'narasimha' ? { thighL: [-0.4, 0, 0.1], kneeL: [0.7, 0, 0] } : {}); }
  protected chargePose(): Pose { return VS_CHARGE; }
  protected dodgePose(back: boolean): Pose { return back ? VS_DODGE_BACK : VS_DODGE_FWD; }
  protected onDodgeStart() { this.g.fx.dustPuff(this.pos, 5, 0x9a8a60, 1); this.g.fx.ring(this.pos, 1.6, this.av.kind ? AV_COL[this.av.kind] : GOLD, 0.25, 0.08); }
  protected onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.045; this.g.fx.ghost(this.root, this.av.kind ? AV_COL[this.av.kind] : DEEP, 0.22, 0.35); } }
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
    this.trails[1]?.push(_c.copy(b).lerp(tp, 0.5), _d.copy(tp).addScaledVector(_d.copy(tp).sub(b).normalize(), 0.4), act && !!this.av.kind);
  }

  // ------------------------------------------------------------ resources
  override get resource(): Resource {
    const a = this.av;
    return { v: a.kind ? 100 * (1 - a.t / a.life) : this.dharma, max: 100, label: a.kind ? `AVATAR · ${AV_NAME[a.kind][0]}` : this.dharma >= 50 ? 'DHARMA · SẴN SÀNG HÓA THÂN' : 'DHARMA', color: a.kind ? '#' + AV_COL[a.kind].toString(16).padStart(6, '0') : '#ffc43a', hot: !!a.kind || this.dharma >= 50 };
  }
  override get statusText(): string | null {
    const a = this.av;
    if (a.kind) return `${AV_NAME[a.kind][0]} ${Math.ceil(a.life - a.t)}s · ${AV_NAME[a.kind][1]}`;
    if (this.ward > 0) return `Hộ Trì: hấp thụ ${Math.ceil(this.ward)} sát thương`;
    if (this.dharma >= 50) return 'Dharma ≥ 50: giữ K (→ Narasimha · ← Kurma · trung tính Matsya)';
    return null;
  }
  override get duelAttachments() { const m = this.vm; return { posed: [m.swords[0].group, m.hood, m.scarf, m.garland, m.conch] }; }
  protected override moveSpeedMult(): number { return this.av.kind === 'matsya' ? 1.3 : this.av.kind === 'kurma' ? 0.88 : this.av.kind === 'narasimha' ? 1.1 : 1; }
  gainDharma(a: number) { if (this.state === 'ult') return; this.dharma = Math.min(100, this.dharma + a); }
  private clearFx() {
    this.layer.clear(); this.waves.length = 0; this.circles.length = 0; this.breaks.length = 0; this.wings = null;
    this.ultRelics = null; this.ultWheels = []; this.ultBig = null; this.ultLotus = null; this.ultMandala = null;
    // the world chakra mesh lives in the layer too: rebuild and park it
    this.ckMesh = chakraDisc(0.95, GOLD, PALE, 16); this.ckMesh.group.visible = false; this.layer.add(this.ckMesh.group, Infinity);
    this.ck.st = 'held'; this.ck.hit.clear();
  }
  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.endAvatar(true); this.clearFx(); this.ultHold.clear(); this.ultOpp = null; this.ultTargets = [];
    this.dharma = 25; this.ward = 0; this.wardT = 0; this.tempo = 0; this.moodDim = 0; this.shellT = 0;
  }

  // ------------------------------------------------------------ Sudarshana Chakra
  private handPos(out: THREE.Vector3) { return this.vm.chakraHold.getWorldPosition(out); }
  private throwChakra(auto = false) {
    const g = this.g, c = this.ck;
    if (c.st === 'orbit') return;
    if (c.st !== 'held') { this.recallChakra(); return; }
    const o = this.hostile, fw = this.facing(_a).clone();
    const from = this.handPos(new THREE.Vector3());
    let to: THREE.Vector3;
    if (o) { to = o.center(new THREE.Vector3()); fw.set(to.x - this.pos.x, 0, to.z - this.pos.z).normalize(); to.addScaledVector(fw, 2.8); } else to = this.pos.clone().addScaledVector(fw, 9).setY(this.pos.y + 1.2);
    to.y = Math.max(to.y, this.floorAt(to) + 1.0);
    c.side = this.throwSide; this.throwSide *= -1;
    const side = _b.set(fw.z, 0, -fw.x).multiplyScalar(c.side);
    c.p0.copy(from); c.p3.copy(to);
    c.p1.copy(from).addScaledVector(fw, 3).addScaledVector(side, 6.5).setY(from.y + 0.3);
    c.p2.copy(to).addScaledVector(fw, -2).addScaledVector(side, 5.5);
    c.len = Math.max(6, from.distanceTo(to) * 1.25); c.u = 0; c.st = 'out'; c.hit.clear(); c.t = 0; c.auto = auto;
    this.ckMesh.group.visible = true; c.pos.copy(from);
    audio.swing(1.4); g.fx.ring(from, 2.4, GOLD, 0.25, 0, true);
  }
  private recallChakra() {
    const c = this.ck;
    if (c.st === 'held') return;
    c.p0.copy(c.pos); c.u = 0; c.st = 'back'; c.hit.clear();
    const hand = this.handPos(_a), toHand = _b.copy(hand).sub(c.pos), len = toHand.length();
    const perp = _c.set(toHand.z, 0, -toHand.x).normalize().multiplyScalar(-c.side * Math.min(5, len * 0.5));
    c.p1.copy(c.pos).addScaledVector(toHand, 0.3).add(perp); c.p2.copy(hand).addScaledVector(toHand, -0.3).add(perp); c.p3.copy(hand); c.len = Math.max(4, len * 1.2);
  }
  private updateChakra(dt: number) {
    const g = this.g, c = this.ck, mesh = this.ckMesh;
    const speedK = this.av.kind === 'matsya' ? 1.5 : 1;
    if (c.st === 'held') { mesh.group.visible = false; return; }
    mesh.group.visible = true; c.t += dt;
    if (this.state === 'dead' || (c.t > 5 && c.st !== 'orbit')) { c.st = 'held'; return; }
    if (c.st === 'out') {
      c.u += dt * 24 * speedK / c.len; bez(c.p0, c.p1, c.p2, c.p3, Math.min(1, c.u), c.pos);
      if (c.u >= 1) this.recallChakra();
    } else if (c.st === 'back') {
      c.p3.copy(this.handPos(_a)); c.u += dt * 28 * speedK / c.len; bez(c.p0, c.p1, c.p2, c.p3, Math.min(1, c.u), c.pos);
      if (c.u >= 1 || c.pos.distanceTo(c.p3) < 0.7) { c.st = 'held'; g.fx.ring(c.pos, 1.8, PALE, 0.2, 0, true); audio.ping?.(); this.gainDharma(2); return; }
    } else if (c.st === 'orbit') {
      c.orbitT -= dt; c.orbitA += dt * 9;
      this.center(_a); c.pos.set(_a.x + Math.cos(c.orbitA) * 2.5, _a.y + 0.2 + Math.sin(c.orbitA * 2) * 0.35, _a.z + Math.sin(c.orbitA) * 2.5);
      c.tick -= dt; if (c.tick <= 0) { c.tick = 0.4; c.hit.clear(); }
      if (c.orbitT <= 0) { this.recallChakra(); }
    }
    mesh.group.position.copy(c.pos);
    mesh.spin.rotation.y += dt * (c.st === 'orbit' ? 20 : 26);
    mesh.group.rotation.set(c.st === 'orbit' ? 0.25 : Math.PI / 2 - 0.5, 0, c.st === 'orbit' ? 0 : Math.sin(c.t * 5) * 0.2); // blade-edge on in flight
    if (Math.random() < dt * 60) g.fx.glow.spawn(c.pos.x, c.pos.y, c.pos.z, rnd(-0.4, 0.4), rnd(-0.2, 0.6), rnd(-0.4, 0.4), 0.45, 0.14, Math.random() < 0.4 ? PALE : GOLD, 0, 1, { kind: P_EMBER, hdr: 2.4 });
    // contact: a pass that damages every target once; the return pass drags them back onto the mace
    const dmg = c.st === 'out' ? 8 : c.st === 'back' ? 6 : 4;
    let n = 0;
    for (const e of this.foes) {
      if (!e.alive || c.hit.has(e) || e.state === 'ult') continue;
      if (Math.hypot(e.pos.x - c.pos.x, e.pos.z - c.pos.z) > e.radius + 1.3 || Math.abs(c.pos.y - (e.pos.y + 1)) > 1.9) continue;
      c.hit.add(e);
      const toMe = _e.set(this.pos.x - e.pos.x, 0, this.pos.z - e.pos.z).normalize().clone();
      const away = toMe.clone().negate();
      const pull = c.st === 'back' || this.av.kind === 'matsya';
      if (this.strike(e, dmg + (this.av.kind ? 1 : 0), pull ? 6 : 2.5, c.st === 'orbit' ? 1 : 0, c.st === 'orbit' ? 'light' : 'heavy', pull ? toMe : away, 'heavy', 0.05, 0.3, true)) {
        n++; g.fx.star(e.center(_b), PALE, 2.6, 0.12, 6); g.fx.sparks(e.center(_b), 10, GOLD, 9, 0.06); g.fx.ring(e.pos, 2.4, GOLD, 0.25, 0.1); g.post.shockAt(e.center(_c).clone(), 0.5, 1.3, 0.35);
        if (c.st === 'back') g.damageNumber(e.pos.clone().setY(e.pos.y + 2.5), 0, 'info', 'KÉO VỀ');
        this.gainDharma(4);
      }
    }
    if (n > 1) this.gainDharma(n * 3);
    for (const mn of this.opp?.minions ?? []) if (mn.alive && mn.pos.distanceTo(c.pos) < mn.radius + 1.4 && !c.hit.has(mn as unknown as Target)) { c.hit.add(mn as unknown as Target); mn.hit(this, dmg + 6, _d.set(mn.pos.x - c.pos.x, 0, mn.pos.z - c.pos.z).normalize()); }
    for (let i = g.projs.length - 1; i >= 0; i--) {
      const p = g.projs[i];
      if (!g.hostileProjectile(p, this) || p.pos.distanceTo(c.pos) > 1.8) continue;
      g.fx.dissipate(p.pos, p.kind); g.fx.removeObj(p.mesh); g.projs.splice(i, 1); g.damageNumber(p.pos.clone().setY(p.pos.y + 0.8), 0, 'info', 'LUÂN CẮT TAN!'); this.gainDharma(4); audio.clang();
    }
  }
  override threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    const c = this.ck;
    if (c.st === 'out' || c.st === 'back') {
      const d = Math.hypot(px.x - c.pos.x, px.z - c.pos.z);
      if (d < 7) best = Math.min(best, d / 24);
    }
    for (const w of this.waves) {
      const rx = px.x - w.pos.x, rz = px.z - w.pos.z, along = rx * w.dir.x + rz * w.dir.z;
      if (along > 0 && along < w.speed * 1.1 && Math.abs(rx * w.dir.z - rz * w.dir.x) < w.r + 0.6) best = Math.min(best, along / w.speed);
    }
    return best;
  }

  // ------------------------------------------------------------ water current (Matsya)
  private sendWave(dmg: number) {
    const g = this.g, fw = this.facing(new THREE.Vector3()).setY(0).normalize();
    const geo = new THREE.RingGeometry(1.2, 1.7, 24, 1, -1.1, 2.2); geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, ADD(AV_COL.matsya, 0.85, 2)); mesh.userData.ownGeo = mesh.userData.ownMat = true;
    const pos = this.pos.clone().addScaledVector(fw, 1.4); pos.y = this.floorAt(pos) + 0.4;
    mesh.rotation.y = Math.atan2(fw.x, fw.z) - Math.PI / 2; mesh.position.copy(pos);
    const w: Wave = { mesh, pos, dir: fw, speed: 14, life: 1.0, age: 0, dmg, r: 1.7, hit: new Set() };
    this.waves.push(w);
    this.layer.add(mesh, w.life + 0.05, (k) => { (mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - k * k); mesh.position.copy(w.pos); });
    audio.wind(1.2); g.fx.ring(pos, 2.6, AV_COL.matsya, 0.3, 0.1);
  }
  private updateWaves(dt: number) {
    const g = this.g;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]; w.age += dt;
      if (w.age >= w.life) { this.waves.splice(i, 1); continue; }
      w.pos.addScaledVector(w.dir, w.speed * dt); w.pos.y = this.floorAt(w.pos) + 0.4; w.mesh.scale.setScalar(1 + w.age * 0.6);
      if (Math.random() < dt * 40) g.fx.glow.spawn(w.pos.x + rnd(-1, 1), w.pos.y + 0.2, w.pos.z + rnd(-1, 1), 0, rnd(0.5, 2), 0, 0.45, 0.13, AV_COL.matsya, -0.4, 1, { kind: P_EMBER, hdr: 2 });
      for (const e of this.foes) {
        if (!e.alive || w.hit.has(e) || e.state === 'ult') continue;
        if (Math.hypot(e.pos.x - w.pos.x, e.pos.z - w.pos.z) > e.radius + w.r * (1 + w.age * 0.6) || Math.abs(e.pos.y - w.pos.y) > 1.8) continue;
        w.hit.add(e);
        const toMe = _a.set(this.pos.x - e.pos.x, 0, this.pos.z - e.pos.z).normalize().clone();
        if (this.strike(e, w.dmg, 8, 1, 'heavy', toMe, 'heavy', 0.06, 0.4, true)) { g.fx.ring(e.pos, 3, AV_COL.matsya, 0.3, 0.1); g.damageNumber(e.pos.clone().setY(e.pos.y + 2.5), 0, 'info', 'DÒNG CUỐN'); this.gainDharma(3); }
      }
    }
  }

  // ------------------------------------------------------------ avatars
  enterAvatar(kind: Avatar) {
    const g = this.g, a = this.av, m = this.vm;
    this.endAvatar(true);
    a.kind = kind; a.t = 0; a.life = this.dharma >= 100 ? 13 : 10;
    m.avatars[kind].visible = true;
    const col = AV_COL[kind];
    this.auraCols = [col, PALE];
    if (kind === 'narasimha') this.hyperArmor = true;
    g.callout(`AVATAR · ${AV_NAME[kind][0]}`, AV_NAME[kind][1], 'skill', this === g.player ? 'p' : 'b');
    audio.gong(); audio.charge(); g.flash(0.5); g.shake(0.5); g.post.impactFrame(0.05, col);
    g.fx.ring(this.pos, 8, col, 0.6); g.fx.ring(this.pos, 5, PALE, 0.5); g.fx.pillar(this.pos.clone(), col, 0.9, 1.4, 12); g.fx.runeCircle(() => this.pos, 1.4, col, 3.4);
    g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.8, 1.2, 0.6);
    glyphHalo(this.layer, () => this.pos, 2.2, 2, 6, col, '#' + col.toString(16).padStart(6, '0'), 1.5, 1.2, 0.7);
    this.dharma = Math.max(0, this.dharma - (VS_COST.vs_avatar ?? 50));
  }
  endAvatar(silent = false) {
    const a = this.av;
    if (!a.kind) return;
    this.vm.avatars[a.kind].visible = false; this.hyperArmor = false;
    this.auraCols = [GOLD, BLUE];
    if (!silent) { this.g.fx.ring(this.pos, 5, AV_COL[a.kind], 0.4); this.g.fx.sparks(this.pos.clone().setY(this.pos.y + 1), 20, AV_COL[a.kind], 9, 0.07); }
    a.kind = null; a.t = 0;
  }
  /** Hits taken: ward (Ōgi), then Kurma's shell — a guardian's armour answers back. */
  override takeHit(dmg: number, dir: THREE.Vector3, big: boolean, src?: Parameters<Player['takeHit']>[3], kb = 0, up = 0, silent = false, fromProj = false, by?: Player): boolean {
    const g = this.g;
    if (this.state !== 'dead' && this.state !== 'ult' && this.invulnT <= 0) {
      if (this.ward > 0) {
        const ab = Math.min(this.ward, dmg); this.ward -= ab; dmg -= ab;
        g.fx.ring(this.pos, 2.4, PALE, 0.25, 0.8); g.fx.sparks(this.center(_a), 8, PALE, 7, 0.05); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.2), ab, 'info', `HỘ TRÌ -${Math.round(ab)}`); audio.shieldHit?.();
        if (dmg <= 0) { this.gainDharma(3); return false; }
      }
      if (this.av.kind === 'kurma') {
        dmg = Math.max(1, Math.round(dmg * 0.45)); big = false; kb *= 0.4; up = 0;
        g.fx.ring(this.pos, 3, AV_COL.kurma, 0.25, 0.9); g.fx.sparks(this.center(_a), 8, AV_COL.kurma, 7, 0.05);
        if (by && by.alive) burn(g, this, by, Math.max(1, dmg * 0.2), dir.clone().negate(), 'PHẢN XUNG');
        this.gainDharma(2);
      }
    }
    return super.takeHit(dmg, dir, big, src, kb, up, silent, fromProj, by);
  }

  // ------------------------------------------------------------ hit hooks
  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3, h?: HitDef) {
    const g = this.g; void h;
    if (this.state === 'ult') return;
    let gain = 2 + d * 0.08;
    if (g.time - this.lastHitT < 1.0) { this.tempo = Math.min(5, this.tempo + 1); gain += this.tempo * 0.4; } else this.tempo = 0;
    this.lastHitT = g.time;
    if (this.move?.finisher) gain += 3;
    this.gainDharma(gain);
    // Matsya: the current drags the foe back into reach, so combos never break by spacing
    if (this.av.kind === 'matsya' && e instanceof Player) { e.vel.x -= dir.x * 3.2; e.vel.z -= dir.z * 3.2; }
  }
  override doHit(h: HitDef) {
    if (this.av.kind === 'narasimha') h = { ...h, dmg: Math.round(h.dmg * 1.22) };
    super.doHit(h);
  }
  protected override hitFx(h: HitDef) {
    super.hitFx(h);
    const g = this.g, col = this.av.kind ? AV_COL[this.av.kind] : GOLD, fw = this.facing(), at = this.pos.clone().addScaledVector(fw, Math.min(3, h.range * 0.6)).setY(this.pos.y + 1.2);
    switch (h.vfx) {
      case 'conch': g.fx.ring(at, 2.8, PALE, 0.3, 0, true); g.fx.ring(at, 1.6, GOLD, 0.25, 0, true); audio.boom(); break;
      case 'chakraX': for (let i = 0; i < 2; i++) g.fx.slash(this.pos, this.yaw, { roll: i ? 0.8 : -0.8, a0: -120, a1: 120, r: 3.6, w: 1.4, col: i ? GOLD : PALE }, 1.3, 1, { power: 0.9, theme: this.theme }); break;
      case 'chakraS': g.fx.sparks(at, 8, PALE, 8, 0.05); break;
      case 'lotus': g.fx.ring(this.pos, h.range * 1.1, 0xf0a0c8, 0.35, 0.1); g.fx.burst(this.pos.clone().setY(this.pos.y + 0.8), [0xf0a0c8, 0xffffff, GOLD], 18); break;
      case 'wheel': g.fx.ring(this.pos, h.range * 1.2, GOLD, 0.4, 0.1); g.fx.ring(this.pos, h.range * 0.7, PALE, 0.3, 0.14); break;
      case 'claw': for (let i = 0; i < 3; i++) g.fx.slash(this.pos, this.yaw + (i - 1) * 0.25, { roll: 0.7 + i * 0.1, a0: -80, a1: 80, r: 3, w: 0.7, col: col }, 1.3, 1, { power: 0.7, theme: this.theme }); break;
    }
    if (h.dmg >= 14) g.fx.pressureLines(this.pos.clone().setY(this.pos.y + 1.2), this.facing(), 8, col, 1.4);
  }
  private armorBreak(e: Target, secs = 5) {
    if (!e.alive || !(e instanceof Player) || e.state === 'ult') return;
    const g = this.g, ex = this.breaks.find((b) => b.e === e);
    if (!ex) { e.vulnMul = Math.max(e.vulnMul, 1.3); this.breaks.push({ e, until: g.time + secs }); } else ex.until = g.time + secs;
    e.slowT = Math.max(e.slowT, 0.7); e.slowAmt = 0.4;
    g.damageNumber(e.pos.clone().setY(e.pos.y + 2.7), 0, 'info', 'PHÁ GIÁP +30%');
    g.fx.sparks(e.center(_b), 16, GOLD, 10, 0.07); g.fx.ring(e.pos, 2.6, DEEP, 0.3, 0.9);
  }

  // ------------------------------------------------------------ Dharma Thủ: a guardian waits, then answers
  protected override tryCustomDefense(dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    if (this.state === 'attack' && this.move?.special === 'vsparry' && this.mt >= 0.03 && this.mt <= 0.44 && !this.fired.has('par')) {
      this.fired.add('par');
      audio.clang(); audio.perfect(); g.hitstop(0.12); g.shake(0.5); g.flash(0.3); g.slowmo(0.3, 0.4);
      const c = this.center(_c).clone().addScaledVector(this.facing(_d), 1.3); c.y += 0.3;
      g.fx.clash(c, this.theme, attacker instanceof Player ? attacker.theme : this.theme);
      g.fx.ring(this.pos, 5, GOLD, 0.4, 0.1); g.fx.sparks(c, 20, PALE, 12, 0.07);
      g.callout('DHARMA THỦ!', fromProj ? 'Hóa giải đòn tầm xa' : 'Đỡ chuẩn — Thần Luân tự bay ra phản kích', 'perfect', this === g.player ? 'p' : 'b');
      if (attacker instanceof Player && !fromProj) attacker.recoil(dir.clone().negate().setY(0).normalize(), 0.55, 6);
      this.gainDharma(dmg * 0.4 + 22); this.invulnT = 0.45; this.counterT = 1.8;
      if (this.av.kind !== 'narasimha') this.throwChakra(true);
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ selection
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = VS_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'vs_phankich'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'vs_ap';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'vs_phan';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = VS_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  private neutralK(): string { return this.av.kind === 'matsya' ? 'vs_dong' : this.av.kind === 'narasimha' ? 'vs_vo' : this.av.kind === 'kurma' ? 'vs_giap' : 'vs_chakra'; }
  override selectSkill(): string | null {
    let id: string;
    const nar = this.av.kind === 'narasimha';
    if (!this.grounded) id = 'vs_garuda';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = nar ? 'vs_vo' : 'vs_quy';
    else { const r = this.intent(); id = r === 'fwd' ? 'vs_shankha' : r === 'back' ? 'vs_chuy' : this.neutralK(); }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = [this.neutralK(), 'vs_shankha', 'vs_chuy', ...(nar ? [] : ['vs_quy'])].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  override startMove(id: string) {
    const g = this.g, cost = VS_COST[id] ?? 0;
    if (id === 'vs_avatar' && this.av.kind) { audio.ui(); return; }
    if (cost > 0 && this.dharma < cost) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', `CẦN ${cost} DHARMA`); return; }
    super.startMove(id);
  }

  // ------------------------------------------------------------ move logic
  protected override moveStarted(mv: MoveDef) {
    const g = this.g;
    if (mv.special === 'vsavatar') { this.avIntent = this.intent(); audio.charge(); g.fx.chargeIn(this.pos, GOLD, 6, 3.2); }
    if (mv.special === 'vschuy') { audio.charge(); g.fx.chargeIn(this.pos, GOLD, 4, 3); }
    if (mv.special === 'vsswirl') audio.wind(1.0);
    if (mv.special === 'vsdive') this.spawnWings();
    if (mv.special === 'vsshankha') audio.charge();
  }
  private spawnWings() {
    const grp = new THREE.Group(), geo = petalGeo(2.6, 0.9);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const holder = new THREE.Group(); holder.rotation.set(0, 0, s * (0.5 + i * 0.28)); holder.position.x = s * 0.25; grp.add(holder);
      const m = new THREE.Mesh(geo, ADD(i % 2 ? PALE : GOLD, 0.7, 1.9)); m.userData.ownMat = true; m.rotation.x = -Math.PI / 2 + 0.4; holder.add(m); m.position.set(0, 0, 0); m.rotation.z = 0;
      holder.rotation.y = 0; m.rotation.set(0, 0, 0); holder.rotation.z = s * (Math.PI / 2 + 0.2 - i * 0.28) * -1 + s * Math.PI;
    }
    grp.userData.ownGeo = true;
    this.wings = this.layer.add(grp, 0.9, (k, _dt, age) => {
      grp.position.set(this.pos.x, this.pos.y + 1.3, this.pos.z); grp.rotation.y = this.yaw + Math.PI;
      grp.scale.setScalar(Math.min(1, age * 7) * (1 - Math.max(0, k - 0.7) * 3)); grp.rotation.z = Math.sin(age * 22) * 0.18;
    });
  }
  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, fw = this.facing(new THREE.Vector3()), o = this.hostile;
    const first = mv.hits?.[0]?.t ?? 0.3;
    const col = this.av.kind ? AV_COL[this.av.kind] : GOLD;
    switch (mv.special) {
      case 'vsstep': if (t >= first && prevT < first) { g.fx.ring(this.pos, 2.2, GOLD, 0.2, 0.08); g.fx.dustPuff(this.pos, 4, 0x9a8a60, 1); } break;
      case 'vsfinish': if (t >= 0.52 && !this.fired.has('fx')) { this.fired.add('fx'); g.fx.ring(this.pos, 6, PALE, 0.4, 0.1); g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.7, 1.3, 0.4); } break;
      case 'vslaunch': if (t >= first && prevT < first) { g.fx.crack(this.groundPoint(this.pos.clone().addScaledVector(fw, 2.2)), 2, GOLD); g.fx.burst(this.pos.clone().addScaledVector(fw, 2).setY(this.pos.y + 1), [GOLD, PALE], 14); } break;
      case 'vsswirl': if (t > 0.04 && Math.random() < dt * 30) { const a = rnd(0, 6.28); g.fx.glow.spawn(this.pos.x + Math.cos(a) * 2.8, this.pos.y + 1.2, this.pos.z + Math.sin(a) * 2.8, Math.sin(a) * 3, rnd(0.5, 2), -Math.cos(a) * 3, 0.5, 0.12, Math.random() < 0.5 ? 0xf0a0c8 : GOLD, 0, 1, { kind: P_EMBER, hdr: 2 }); } break;
      case 'vstrivikrama':
        for (const k of [0.2, 0.36, 0.52]) if (t >= k && prevT < k) { audio.stomp(); g.fx.ring(this.pos, 3.5 + k * 3, GOLD, 0.35, 0.1); g.fx.crack(this.groundPoint(this.pos.clone()), 2.4, GOLD); g.shake(0.3); g.world.deform(this.pos.x, this.pos.z, 2, 0.3, 4, 'dent'); }
        if (t >= 0.2 && !this.fired.has('tv')) { this.fired.add('tv'); audio.dash(); g.fx.dashLine(this.pos.clone(), this.pos.clone().addScaledVector(fw, 8), this.theme, 1.2); g.speedLines(0.35); }
        break;
      case 'vschakra': {
        if (t >= 0.22 && !this.fired.has('ck')) { this.fired.add('ck'); this.throwChakra(false); }
        break;
      }
      case 'vsorbit': {
        if (t >= 0.24 && !this.fired.has('ob')) {
          this.fired.add('ob'); const c = this.ck;
          if (c.st !== 'held') { c.st = 'held'; }
          c.st = 'orbit'; c.orbitT = 5.5; c.orbitA = this.yaw; c.hit.clear(); c.t = 0; c.pos.copy(this.handPos(_a)); this.ckMesh.group.visible = true;
          audio.charge(); g.fx.ring(this.pos, 5, GOLD, 0.4, 0.9); g.callout('LUÂN QUỸ', 'Thần Luân xoay quanh thân — cắt tan mọi thứ chạm vào', 'skill', this === g.player ? 'p' : 'b');
        }
        break;
      }
      case 'vsshankha': {
        if (t >= 0.38 && !this.fired.has('sh')) {
          this.fired.add('sh'); audio.gong(); audio.boom(); g.flash(0.4); g.shake(0.6);
          const base = this.pos.clone().setY(this.pos.y + 1.4).addScaledVector(fw, 1);
          for (let i = 0; i < 5; i++) {
            const geo = new THREE.RingGeometry(0.9, 1.1, 32), mesh = new THREE.Mesh(geo, ADD(i % 2 ? PALE : GOLD, 0.8, 1.9)); mesh.userData.ownGeo = mesh.userData.ownMat = true;
            mesh.rotation.y = this.yaw; const delay = i * 0.07;
            this.layer.add(mesh, 0.5 + delay, (k, _d2, age) => { const kk = Math.max(0, age - delay) / 0.5; mesh.visible = age >= delay; mesh.position.copy(base).addScaledVector(fw, kk * 9); mesh.scale.setScalar(0.5 + kk * 5.5); (mesh.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - kk) * (1 - k * 0.2); });
          }
          g.post.shockAt(base.clone(), 1.3, 1.4, 0.6);
          for (let i = g.projs.length - 1; i >= 0; i--) {
            const p = g.projs[i]; if (!g.hostileProjectile(p, this)) continue;
            const rel = _a.copy(p.pos).sub(this.pos).setY(0), d = rel.length(); if (d > 11 || (d > 0.5 && rel.normalize().dot(fw) < 0.6)) continue;
            g.fx.dissipate(p.pos, p.kind); g.fx.removeObj(p.mesh); g.projs.splice(i, 1); g.damageNumber(p.pos.clone().setY(p.pos.y + 0.8), 0, 'info', 'ÂM THANH HÓA GIẢI'); this.gainDharma(8);
          }
          for (const e of this.foes) {
            if (!e.alive || e.state === 'ult') continue;
            const rel = _b.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z), d = rel.length();
            if (d > 10 + e.radius || (d > 0.5 && rel.clone().normalize().dot(fw) < 0.62)) continue;
            this.strike(e, 6, 10, 2, 'heavy', fw.clone(), 'heavy', 0.08, 0.5, true);
            if (e instanceof Player) { e.slowT = Math.max(e.slowT, 1.0); e.slowAmt = 0.4; }
          }
          for (const mn of this.opp?.minions ?? []) { const rel = _b.set(mn.pos.x - this.pos.x, 0, mn.pos.z - this.pos.z); if (mn.alive && rel.length() < 10 && rel.normalize().dot(fw) > 0.6) mn.hit(this, 12, fw.clone()); }
        }
        // sustained pressure: the sound keeps shoving for a moment, opening a tactical gap
        if (t >= 0.38 && t < 0.66) for (const e of this.foes) { if (!e.alive || e.state === 'ult' || e.kind === 'boss') continue; const rel = _b.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z), d = rel.length(); if (d < 9 && rel.clone().normalize().dot(fw) > 0.62) e.pos.addScaledVector(fw, dt * 6); }
        break;
      }
      case 'vschuy': {
        const ht = mv.hits?.[0]?.t ?? 0.4;
        if (t >= ht && !this.fired.has('ch')) {
          this.fired.add('ch'); const at = this.groundPoint(this.pos.clone().addScaledVector(fw, 2.4));
          g.fx.ring(at, 7, GOLD, 0.55, 0.1); g.fx.ring(at, 4.2, PALE, 0.4, 0.1); g.fx.crack(at, 3.6, GOLD); g.fx.debris(at, 18, 0x6a5a38); g.fx.dustPuff(at, 10, 0x9a8a60, 2);
          g.world.deform(at.x, at.z, 3.4, 0.6, 5, 'dent'); g.world.blast(at, 10, 12); g.world.tint(at.x, at.z, 3.4, DEEP, 0.6, 0.04);
          g.post.shockAt(at.clone().setY(at.y + 0.5), 1.1, 1.4, 0.6); audio.boom(); audio.clang(); g.shake(0.9); shockDome(this.layer, at.clone(), 4.5, GOLD, 0.5);
          for (const e of this.foesNear(at, 3)) if (e.alive && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < 5.2 + e.radius) this.armorBreak(e, 5);
        }
        break;
      }
      case 'vsdong': if (t >= 0.23 && !this.fired.has('dg')) { this.fired.add('dg'); this.sendWave(8); } break;
      case 'vsvo': if (t > 0.1 && t < 0.32 && Math.random() < dt * 40) g.fx.glow.spawn(this.pos.x, this.pos.y + 1, this.pos.z, rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1), 0.4, 0.12, AV_COL.narasimha, 0, 1, { kind: P_EMBER, hdr: 2 }); break;
      case 'vsgiap': {
        if (t >= 0.3 && !this.fired.has('gp')) {
          this.fired.add('gp'); audio.boom(); audio.stomp(); g.shake(0.6);
          g.fx.ring(this.pos, 7, AV_COL.kurma, 0.5, 0.1); g.fx.ring(this.pos, 4, PALE, 0.4, 0.12); shockDome(this.layer, this.pos.clone(), 5, AV_COL.kurma, 0.5); g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 1, 1.3, 0.5);
          this.circles.push({ pos: this.pos.clone(), r: 4.5, t: 0, life: 4 }); this.ward = Math.max(this.ward, 14); this.wardT = 5;
          g.fx.runeCircle(() => this.pos, 3.5, AV_COL.kurma, 3.6);
        }
        break;
      }
      case 'vsavatar': {
        if (t >= 0.7 && !this.fired.has('av')) { this.fired.add('av'); this.enterAvatar(this.avIntent === 'fwd' ? 'narasimha' : this.avIntent === 'back' ? 'kurma' : 'matsya'); }
        break;
      }
      case 'vscounter': if (t >= 0.17 && !this.fired.has('cc')) { this.fired.add('cc'); g.fx.ring(this.pos, 6, PALE, 0.4, 0.1); if (this.av.kind !== 'narasimha') this.throwChakra(true); } break;
    }
    if (mv.special === 'vsdive' && this.fired.has('land') && !this.fired.has('vsland')) {
      this.fired.add('vsland');
      const P = this.groundPoint(this.pos.clone());
      g.fx.crack(P, 3.4, GOLD); g.fx.ring(P, 7, GOLD, 0.5, 0.1); g.fx.ring(P, 4, PALE, 0.4, 0.1); g.world.deform(P.x, P.z, 3, 0.5, 5, 'dent'); g.post.shockAt(P.clone().setY(P.y + 0.6), 1.1, 1.4, 0.6); audio.boom();
      shockDome(this.layer, P.clone(), 5, GOLD, 0.5); if (this.wings) { this.layer.kill(this.wings); this.wings = null; }
      if (mv.id === 'vs_garuda') g.callout('GARUDA LƯỚT', 'Sóng cánh vàng lan khắp mặt đất', 'skill', this === g.player ? 'p' : 'b');
    }
    if (o && mv.special === 'vsparry' && t > 0.1 && Math.random() < dt * 20) g.fx.glow.spawn(this.pos.x + rnd(-1, 1), this.pos.y + 1.4, this.pos.z + rnd(-1, 1), 0, 1, 0, 0.4, 0.1, col, 0, 1, { kind: P_EMBER, hdr: 2 });
  }

  // ------------------------------------------------------------ Ōgi: Viśvarūpa · Dharma Sudarśana
  private relicSet(): THREE.Group {
    const grp = new THREE.Group();
    const GOLDM = toon(0xf0c24e, 0x6a4a00, true), CREAM = toon(0xf6ecc8, 0x6a6040, true), PINK = toon(0xf0a0c8, 0x7a3a5a, true);
    const halo = (c: number) => { const h = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), ADD(c, 0.28, 1.4)); h.userData.ownGeo = h.userData.ownMat = true; return h; };
    const ck = chakraDisc(0.55, GOLD, PALE, 12); ck.group.userData.spin = ck.spin; ck.group.name = 'chakra'; grp.add(ck.group);
    const mace = new THREE.Group(); mace.name = 'mace'; box(mace, 0.08, 0.08, 0.9, GOLDM, 0, 0, 0); box(mace, 0.3, 0.3, 0.34, GOLDM, 0, 0, 0.55); box(mace, 0.2, 0.2, 0.16, GOLDM, 0, 0, 0.8); mace.add(halo(GOLD)); grp.add(mace);
    const conch = new THREE.Group(); conch.name = 'conch'; box(conch, 0.3, 0.26, 0.4, CREAM, 0, 0, 0); box(conch, 0.22, 0.2, 0.3, CREAM, 0, 0, 0.3); box(conch, 0.14, 0.14, 0.2, PINK, 0, 0, 0.5); conch.add(halo(0xffffff)); grp.add(conch);
    const lot = new THREE.Group(); lot.name = 'lotus'; for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; box(lot, 0.14, 0.34, 0.06, PINK, Math.cos(a) * 0.2, 0.1, Math.sin(a) * 0.2, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); } box(lot, 0.16, 0.16, 0.16, GOLDM, 0, 0.1, 0); lot.add(halo(0xf0a0c8)); grp.add(lot);
    return grp;
  }
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear(); this.applyStyle(1);
    const o = this.cinematicTarget(); this.ultOpp = o;
    if (o && o.state !== 'ult') this.ultHold.take(o);
    if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); if (this.distTo(o) > 9 && !g.tower) this.pos.copy(o.pos).addScaledVector(d, -5).setY(0); }
    this.recallChakra(); this.ck.st = 'held';
    g.callout(...ULTIMATES.vishnu, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Viśvarūpa');
    g.cineShot('vs_ult', this);
    g.say2(this, 'Ta là người gìn giữ. Ngươi sẽ hiểu điều đó — qua bốn thần khí của ta.');
    audio.gong(); g.flash(0.5);
    g.fx.runeCircle(() => this.pos, 2.2, GOLD, 5);
    g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.9, 1.5, 0.7);
  }
  updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT, o = this.ultOpp;
    const T1 = 1.9, S = 0.72, T2 = T1 + 4 * S + 0.2, T3 = T2 + 1.3, T4 = T3 + 0.5, T5 = T4 + 1.5;
    let pose: Pose = VS_STANCE[1];
    this.moodDim = t < T5 ? Math.min(0.65, t * 0.7) : 0; this.moodCol = 0x1a1204;
    const open = merge(torso(0, -0.1), { thighL: [-0.3, 0, 0.5], kneeL: [0.75, 0, 0], thighR: [-0.3, 0, -0.5], kneeR: [0.75, 0, 0], P: [0, -0.1, 0], armR: [-0.5, 0.2, -1.4], elbowR: [-0.2, 0, 0], handR: [0.4, 0, 0], armL: [-0.5, -0.2, 1.4], elbowL: [-0.2, 0, 0], handL: [0.3, 0, 0] });
    if (t < T1) {
      if (t > 0.2 && !this.fired.has('c0')) {
        this.fired.add('c0'); audio.charge(); g.fx.ring(this.pos, 9, GOLD, 0.7); g.shake(0.3);
        const rel = this.relicSet(); this.ultRelics = rel;
        this.layer.add(rel, Infinity, (_k, _dt, age) => {
          const mx = rel.getObjectByName('mace')!, ck = rel.getObjectByName('chakra')!, cn = rel.getObjectByName('conch')!, lt = rel.getObjectByName('lotus')!;
          const a = age * 1.6, R = 2.2 + Math.min(1, age / 1.2) * 0.4, y = this.ultBaseY + 2.2 + Math.sin(age * 2) * 0.15 + (this.pos.y - this.ultBaseY) * 0.7;
          const place = (obj: THREE.Object3D, k: number) => obj.position.set(this.pos.x + Math.cos(a + k * 1.57) * R, y + Math.sin(a * 2 + k) * 0.2, this.pos.z + Math.sin(a + k * 1.57) * R);
          if (!this.fired.has('rel_' + 'mace')) place(mx, 1); if (!this.fired.has('rel_conch')) place(cn, 2); if (!this.fired.has('rel_lotus')) place(lt, 3); if (!this.fired.has('rel_chakra')) place(ck, 0);
          (ck.userData.spin as THREE.Object3D).rotation.y += 0.4; mx.rotation.set(0.6, a, 0); cn.rotation.y = -a; lt.rotation.y = a * 2;
        });
        glyphHalo(this.layer, () => this.pos, 8, 3.2, 8, GOLD, '#ffd870', 1.8, 0.7, 0.9);
        // ground mandala: stacked chakra rings + an opening lotus
        const lt = lotus(5.5, 3, 0xf0a0c8, GOLD); this.ultLotus = lt;
        this.layer.add(lt.group, Infinity, (_k, _dt, age) => { lt.group.position.set(this.pos.x, this.ultBaseY + 0.08, this.pos.z); lt.setOpen(Math.min(1, age / 1.6), age); lt.group.rotation.y = age * 0.15; }, lt.veil);
        const md = chakraDisc(7, GOLD, PALE, 24); this.ultMandala = md.group;
        this.layer.add(md.group, Infinity, (_k, _dt, age) => { md.group.position.set(this.pos.x, this.ultBaseY + 0.06, this.pos.z); md.group.scale.setScalar(Math.min(1, age / 1.4)); md.spin.rotation.y = -age * 0.5; });
      }
      if (t > 1.2 && !this.fired.has('c2')) { this.fired.add('c2'); audio.charge(); g.fx.ring(this.pos, 11, PALE, 0.6); g.flash(0.4); g.post.punch(0.6); g.fx.pillar(this.pos.clone(), GOLD, 1.1, 1.6, 14, .86); }
      g.fx.aura(this.pos, Math.random() < 0.5 ? GOLD : PALE, 3, 2.6); g.fx.chargeIn(this.pos, GOLD, 3, 4);
      this.pos.y = this.ultBaseY + Math.min(1.1, t * 0.8);
      pose = open;
    } else if (t < T2) {
      const i = Math.min(3, Math.floor((t - T1) / S)), local = ((t - T1) % S) / S;
      const rel = this.ultRelics;
      this.pos.y = this.ultBaseY + 1.1;
      if (o && i >= this.ultIdx) {
        this.ultIdx = i + 1; const oc = o.center(new THREE.Vector3()), dd = this.dirTo(o); const fw = this.facing(new THREE.Vector3());
        if (i === 0) { // Sudarshana: three curved passes through the foe
          this.fired.add('rel_chakra'); const ck = rel?.getObjectByName('chakra');
          if (ck) this.layer.add(new THREE.Group(), 0.01);
          audio.swing(1.5); audio.photon?.();
          const tm = this.layer.add(new THREE.Group(), 0.62, (k) => { if (!ck) return; const a = k * Math.PI * 6; ck.position.set(oc.x + Math.cos(a) * (3.2 - k * 1.2), oc.y + Math.sin(k * 9) * 0.6, oc.z + Math.sin(a) * (3.2 - k * 1.2)); });
          void tm; g.fx.slash(o.pos, this.yaw + 0.4, { roll: -0.7, a0: -140, a1: 130, r: 3.6, w: 1.6, col: PALE }, 1.3, 1, { power: 1, theme: this.theme });
          g.fx.slash(o.pos, this.yaw - 0.4, { roll: 0.7, a0: 140, a1: -130, r: 3.6, w: 1.6, col: GOLD }, 1.3, 1, { power: 1, theme: this.theme });
          this.strike(o, 10, 0.4, 0, 'light', dd, 'heavy', 0.03, 0.4); g.callout('SUDARŚANA', 'Thần Luân — không gì thoát khỏi vòng quay', 'skill', this === g.player ? 'p' : 'b');
        } else if (i === 1) { // Kaumodaki falls
          this.fired.add('rel_mace'); const mx = rel?.getObjectByName('mace'); const at = o.pos.clone();
          if (mx) this.layer.add(new THREE.Group(), 0.5, (k) => { const kk = Math.min(1, k * 1.6); mx.position.set(at.x, at.y + 9 * (1 - kk * kk) + 0.4, at.z); mx.rotation.set(Math.PI * 0.5, 0, 0); });
          this.layer.add(new THREE.Group(), 0.34, (k) => { if (k > 0.97) return; });
          audio.boom(); audio.clang(); g.fx.ring(at, 8, GOLD, 0.5, 0.1); g.fx.crack(this.groundPoint(at.clone()), 3.4, GOLD); lightColumn(this.layer, this.groundPoint(at.clone()), 1.2, 12, GOLD, 0.7, .78);
          g.world.deform(at.x, at.z, 3.2, 0.6, 5, 'dent'); g.post.shockAt(at.clone().setY(at.y + 0.5), 1.2, 1.4, 0.6); g.shake(0.9);
          this.strike(o, 12, 0.4, 0, 'light', dd, 'huge', 0.04, 0.5); g.callout('KAUMODAKI', 'Chùy Pháp — nghiền nát giáp trụ', 'skill', this === g.player ? 'p' : 'b');
        } else if (i === 2) { // Panchajanya
          this.fired.add('rel_conch'); const cn = rel?.getObjectByName('conch'); if (cn) this.layer.add(new THREE.Group(), 0.6, () => { cn.position.copy(this.pos).setY(this.pos.y + 1.7).addScaledVector(fw, 0.8); cn.rotation.set(0, this.yaw, 0); });
          audio.gong(); audio.boom(); g.flash(0.5);
          for (let k = 0; k < 6; k++) { const mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.1, 32), ADD(k % 2 ? PALE : GOLD, 0.8, 1.9)); mesh.userData.ownGeo = mesh.userData.ownMat = true; mesh.rotation.y = this.yaw; const base = this.pos.clone().setY(this.pos.y + 1.7), dl = k * 0.07; this.layer.add(mesh, 0.55 + dl, (_k, _d2, age) => { const kk = Math.max(0, age - dl) / 0.55; mesh.visible = age >= dl; mesh.position.copy(base).addScaledVector(fw, kk * 10); mesh.scale.setScalar(0.6 + kk * 6); (mesh.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - kk); }); }
          g.post.shockAt(this.pos.clone().setY(this.pos.y + 1.6), 1.4, 1.4, 0.6);
          this.strike(o, 10, 0.4, 0, 'light', dd, 'heavy', 0.03, 0.5); g.callout('PANCHAJANYA', 'Tiếng Ốc Thiêng — sóng âm xé tan hư không', 'skill', this === g.player ? 'p' : 'b');
        } else { // Padma
          this.fired.add('rel_lotus'); const lt = rel?.getObjectByName('lotus'); const at = o.pos.clone();
          if (lt) this.layer.add(new THREE.Group(), 0.7, (k) => { lt.position.set(at.x, this.ultBaseY + 0.4 + k * 1.2, at.z); lt.scale.setScalar(1 + k * 2); });
          audio.charge(); const L = lotus(3.4, 2, 0xf0a0c8, GOLD); this.layer.add(L.group, 1.0, (k, _d2, age) => { L.group.position.set(at.x, this.ultBaseY + 0.1, at.z); L.setOpen(Math.min(1, k * 3), age); L.group.scale.setScalar(1 + k * 0.6); }, L.veil);
          g.fx.ring(at, 6, 0xf0a0c8, 0.5, 0.1); g.fx.burst(at.clone().setY(at.y + 1), [0xf0a0c8, 0xffffff, GOLD], 30);
          const heal = Math.round(this.maxHp * 0.07); this.hp = Math.min(this.maxHp, this.hp + heal); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.6), 0, 'info', `PADMA +${heal}`);
          this.strike(o, 10, 0.4, 0, 'light', dd, 'heavy', 0.03, 0.4); g.callout('PADMA', 'Hoa Sen — sinh lực lan tỏa', 'skill', this === g.player ? 'p' : 'b');
        }
      }
      void local;
      pose = merge(open, i % 2 ? { armR: [-1.6, 0.2, -0.3], elbowR: [-0.3, 0, 0], handR: [0.2, 0, 0] } : { armL: [-1.7, -0.1, 0.4], elbowL: [-0.3, 0, 0], handL: [0.2, 0, 0] });
      if (o && !g.tower) { const d2 = this.dirTo(o); this.yaw = Math.atan2(d2.x, d2.z); }
    } else if (t < T3) {
      // the array closes: eight wheels circle the foe, then draw in
      const k = Math.min(1, (t - T2) / (T3 - T2));
      if (!this.fired.has('w0') && o) {
        this.fired.add('w0'); g.cineShot('vs_ultEnd', this); audio.charge(); g.flash(0.4);
        this.ultRelics && this.layer.kill(this.ultRelics);
        const oc = o.pos.clone();
        for (let i = 0; i < 8; i++) {
          const w = chakraDisc(0.7, GOLD, PALE, 12), grp = w.group; this.ultWheels.push(grp);
          this.layer.add(grp, 3.4, (kk, _dt, age) => { const a = age * 3 + (i / 8) * 6.28, R = 6 - Math.min(1, age / 1.3) * 3.6 - Math.max(0, kk - 0.4) * 2; grp.position.set(oc.x + Math.cos(a) * R, oc.y + 1.4 + Math.sin(a * 2) * 0.4, oc.z + Math.sin(a) * R); grp.rotation.set(Math.PI / 2, 0, a); w.spin.rotation.y += 0.5; });
        }
        g.fx.ring(oc, 6, GOLD, 1.2, 0.1); g.fx.runeCircle(() => oc, 2.6, GOLD, 5.5);
      }
      this.pos.y = this.ultBaseY + 1.1 + 2.6 * (1 - Math.pow(1 - k, 3));
      g.fx.chargeIn(this.pos.clone().setY(this.pos.y + 1.4), PALE, 3, 3.2);
      pose = merge(torso(0, -0.2), { thighL: [-0.4, 0, 0.3], kneeL: [0.8, 0, 0], thighR: [-0.3, 0, -0.3], kneeR: [0.8, 0, 0], armR: [-2.7, 0.2, -0.5], elbowR: [-0.4, 0, 0], handR: [1.3, 0, 0], armL: [-2.6, -0.2, 0.5], elbowL: [-0.4, 0, 0] });
    } else if (t < T4) {
      pose = merge(torso(0, -0.3), { armR: [-2.9, 0.2, -0.3], elbowR: [-0.3, 0, 0], handR: [1.4, 0, 0], armL: [-2.8, -0.2, 0.3], elbowL: [-0.3, 0, 0] });
      this.pos.y = this.ultBaseY + 3.7 + Math.sin((t - T3) * 8) * 0.1;
      if (!this.fired.has('bg') && o) {
        this.fired.add('bg'); audio.gong(); g.shake(0.7); g.post.impactFrame(0.07, GOLD);
        const oc = o.pos.clone(), big = chakraDisc(4.2, GOLD, PALE, 24); this.ultBig = big.group;
        this.layer.add(big.group, 1.2, (k) => { const kk = Math.min(1, k * 1.15); big.group.position.set(oc.x, oc.y + 0.5 + 16 * Math.pow(1 - kk, 2), oc.z); big.spin.rotation.y += 0.6; big.group.rotation.x = 0.05; });
      }
    } else if (t < T5) {
      pose = merge(torso(0, 0.5), { armR: [-1.6, 0.2, -0.3], elbowR: [-0.3, 0, 0], handR: [0.2, 0, 0], armL: [-1.6, -0.2, 0.3], elbowL: [-0.3, 0, 0], thighL: [-0.5, 0, 0.3], kneeL: [0.8, 0, 0], thighR: [-0.3, 0, -0.3], kneeR: [0.8, 0, 0] });
      this.pos.y = Math.max(this.ultBaseY, this.pos.y - dt * 7);
      if (!this.fired.has('imp') && o) {
        this.fired.add('imp');
        const at = o.pos.clone(), fw = this.facing();
        audio.boom(); audio.thunder(); audio.gong(); g.flash(1); g.shake(1.6); g.slowmo(0.2, 1.1); g.post.impactFrame(0.09, GOLD);
        for (const [r, c] of [[12, GOLD], [18, PALE], [7, 0xffffff], [24, DEEP]] as [number, number][]) g.fx.ring(at, r, c, 0.9);
        g.fx.pillar(at.clone(), GOLD, 1.2, 3, 24, .90); g.fx.pillar(at.clone(), PALE, 0.9, 1.3, 24, .94); g.fx.worldCut(at.clone(), this.yaw, 40, GOLD, .94);
        g.world.deform(at.x, at.z, 6, 1, 6, 'dent'); g.world.blast(at, 26, 18); g.world.tint(at.x, at.z, 8, DEEP, 0.8, 0.02); g.post.shockAt(at.clone().setY(at.y + 1), 1.7, 1.5, 0.9);
        g.fx.lightning(at.clone(), 16, GOLD, .73); for (const wheel of this.ultWheels) this.layer.kill(wheel);
        this.ultHold.release(o);
        this.strike(o, 82, 12, 14, 'launch', this.dirTo(o), 'huge', 0.02, 0.2);
        if (o instanceof Player) { o.rootT = Math.max(o.rootT, 1.6); o.slowT = Math.max(o.slowT, 3.5); o.slowAmt = 0.55; }
        // protection and suppression together: a ward round Vishnu, a binding circle round the foe
        this.ward = 36; this.wardT = 9; this.circles.push({ pos: at.clone(), r: 6.5, t: 0, life: 6 });
        g.fx.runeCircle(() => at, 6, GOLD, 6.5); glyphHalo(this.layer, () => this.pos, 6, 2.4, 8, GOLD, '#ffd870', 1.6, 0.8, 0.8);
        g.callout('DHARMA SUDARŚANA', 'Phán quyết bảo hộ & trấn áp — Hộ Trì quanh Vishnu, vòng trận khóa chân địch', 'perfect', this === g.player ? 'p' : 'b');
        g.say2(this, 'Vòng quay này là phán quyết. Hãy nghỉ yên.');
        void fw; this.dharma = 100;
      }
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear(); this.ultHold.clear(); this.moodDim = 0; this.applyStyle(0);
      // Clear cast-owned props, not the ward or circles earned by the hit.
      for (const prop of [this.ultRelics, this.ultBig, this.ultLotus?.group, this.ultMandala, ...this.ultWheels]) {
        if (prop) this.layer.kill(prop);
      }
      this.ultRelics = null; this.ultBig = null; this.ultWheels = []; this.ultLotus = null; this.ultMandala = null;
      this.ultOpp = null; this.pos.y = this.ultBaseY;
    }
    return pose;
  }

  // ------------------------------------------------------------ per-frame
  protected override postUpdate(dt: number) {
    const g = this.g, tm = g.time, m = this.vm;
    this.layer.update(dt); this.updateChakra(dt); this.updateWaves(dt);
    // armour-break expiry
    for (let i = this.breaks.length - 1; i >= 0; i--) { const b = this.breaks[i]; if (g.time >= b.until || !b.e.alive) { if (b.e instanceof Player) b.e.vulnMul = 1; this.breaks.splice(i, 1); } }
    // ward & binding circles
    if (this.wardT > 0) { this.wardT -= dt; if (this.wardT <= 0) this.ward = 0; }
    for (let i = this.circles.length - 1; i >= 0; i--) {
      const c = this.circles[i]; c.t += dt;
      if (c.t >= c.life) { this.circles.splice(i, 1); continue; }
      for (const e of this.foesNear(c.pos, 3)) if (e instanceof Player && e.alive && Math.hypot(e.pos.x - c.pos.x, e.pos.z - c.pos.z) < c.r && e.state !== 'ult') { e.slowT = Math.max(e.slowT, 0.3); e.slowAmt = 0.4; }
      if (Math.random() < dt * 14) { const a = rnd(0, 6.28); g.fx.glow.spawn(c.pos.x + Math.cos(a) * c.r, c.pos.y + 0.1, c.pos.z + Math.sin(a) * c.r, 0, rnd(1, 2.4), 0, 0.7, 0.12, GOLD, -0.3, 1, { kind: P_EMBER, hdr: 2 }); }
    }
    // avatar clock
    const a = this.av;
    if (a.kind) {
      a.t += dt; if (a.t >= a.life || this.state === 'dead') this.endAvatar();
      else {
        const col = AV_COL[a.kind];
        if (Math.random() < dt * 24) { const p = this.center(_a); g.fx.glow.spawn(p.x + rnd(-0.5, 0.5), p.y + rnd(-0.5, 0.8), p.z + rnd(-0.5, 0.5), rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1), 0.5, 0.08, col, -0.4, 1, { kind: P_EMBER, hdr: 2.2 }); }
        if (a.kind === 'kurma') { this.shellT -= dt; if (this.shellT <= 0 && this.lastDmg > 0 && this.hp > 0 && this.state === 'hurt') { this.shellT = 2.5; g.fx.ring(this.pos, 5, col, 0.4, 0.1); } }
        if (a.kind === 'matsya' && this.state === 'move' && Math.hypot(this.vel.x, this.vel.z) > 3 && Math.random() < dt * 20) g.fx.ring(this.pos, 1.3, col, 0.3, 0.05);
      }
    }
    // ---- model: relics keep the rhythm of a mandala
    const sp = Math.hypot(this.vel.x, this.vel.z), atk = this.state === 'attack' ? 0.3 : 0, held = this.ck.st === 'held';
    const spinRate = held ? (this.state === 'attack' ? 14 : 5) : 0;
    m.chakraSpin.rotation.y += dt * spinRate; m.chakraHold.visible = held && this.state !== 'ult';
    m.chakraHold.rotation.set(Math.PI / 2, 0, 0);
    m.extra.shR.rotation.set(-0.7 - atk, 0.15, -1.15 - Math.sin(tm * 1.4) * 0.05);
    m.extra.elR.rotation.set(-1.25 + Math.sin(tm * 1.7) * 0.05, 0, 0);
    m.extra.shL.rotation.set(-0.75 - atk * 0.5, -0.1, 1.1 + Math.sin(tm * 1.5) * 0.05);
    m.extra.elL.rotation.set(-1.2 + Math.sin(tm * 1.6 + 1) * 0.05, 0, 0);
    m.lotusHold.rotation.z = Math.sin(tm * 1.3) * 0.08;
    m.hood.rotation.x = 0.05 + Math.min(0.3, sp * 0.03) + Math.sin(tm * 2) * 0.02; m.hood.rotation.z = Math.sin(tm * 1.2) * 0.03;
    m.scarf.rotation.x = 0.1 + Math.min(1.0, sp * 0.09) + Math.sin(tm * 3 + 1) * 0.04 + atk;
    m.garland.rotation.x = Math.sin(tm * 2.4) * 0.03 + Math.min(0.2, sp * 0.02);
    m.dhoti.rotation.x = Math.sin(tm * 3) * 0.02 + Math.min(0.12, sp * 0.015);
    const glow = 0.5 + 0.2 * Math.sin(tm * 3) + this.dharma / 200 + (a.kind ? 0.5 : 0) + (this.state === 'ult' ? 0.8 : 0);
    m.gemMats.forEach((mm, i) => mm.emissive.setRGB(0.5 * glow + (i ? 0.2 : 0.3), (i ? 0.45 : 0.04) * glow, (i ? 0.04 : 0.1) * glow));
    if (a.kind === 'matsya') m.avatars.matsya.rotation.z = Math.sin(tm * 6) * 0.04;
    if (a.kind === 'narasimha') m.avatars.narasimha.rotation.x = Math.sin(tm * 8) * 0.03 + atk * 0.2;
  }
}
