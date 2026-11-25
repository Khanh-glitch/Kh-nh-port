import { hoalucStorm } from './arts/kastelArt';
import * as THREE from 'three';
import { Player, angDiff, type Target, type Resource } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { buildHoaLuc, type HoaLucModel, type Weapon } from './hoalucModel';
import { HLST, HL_CHAINS, HL_HUD_SKILLS, HL_CHARGE, HL_SHOTS, HL_WEAPON, HL_SLIDE_POSE, HL_DODGE_BACK, HL_FLARE, A_AKIMBO_R, A_AKIMBO_WIDE, A_SHOT, L_BRACE, L_FWD, hoalucLocomotion, type Shot } from './hoalucMoves';
import type { HitDef, MoveDef, React } from './moves';
import { THEMES, P_EMBER, P_STREAK, rnd, type FxTheme } from './fx';
import { GunFx } from './vfx/gunFx';
import { merge, torso } from './poses';
import type { Pose } from './rig';
import { burn, CinematicHold } from './fighterUtil';
import { ULTIMATES } from './ultimateNames';
import { characterAudio } from './audio';
const audio = characterAudio('hoaluc');

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _c = new THREE.Vector3();
const AMB = 0xffb02e, HOT = 0xff5a1a, WH = 0xfff4dc;
const POSE_PINNED: Pose = merge(torso(0, -0.25), { thighL: [-0.3, 0, 0.25], thighR: [-0.2, 0, -0.25], kneeL: [0.5, 0, 0], kneeR: [0.4, 0, 0], armR: [-0.4, 0.3, -0.9], armL: [-0.4, -0.3, 0.9], elbowR: [-0.7, 0, 0], elbowL: [-0.7, 0, 0], head: [0.3, 0, 0.1] });

const MAXAMMO: Record<Weapon, number> = { pistol: 12, rifle: 30, shotgun: 6 };
const REGEN: Record<Weapon, number> = { pistol: 5, rifle: 8, shotgun: 1.5 };
const WNAME: Record<Weapon, string> = { pistol: 'SÚNG NGẮN', rifle: 'SÚNG TRƯỜNG', shotgun: 'SHOTGUN' };
const WCOL: Record<Weapon, number> = { pistol: 0xf2f0e6, rifle: 0xffb02e, shotgun: 0xff4a2a };
const WEAPONS = ['pistol', 'rifle', 'shotgun'] as const;
const SPEED: Record<Weapon, number> = { pistol: 58, rifle: 74, shotgun: 42 };

interface Volley { acc: Map<Target, number>; done: Set<Target>; kb: number; up: number; react: React; dir: THREE.Vector3; pierce: boolean }
interface Bullet {
  pos: THREE.Vector3; prev: THREE.Vector3; vel: THREE.Vector3; life: number; dmg: number; kb: number; up: number; react: React; w: Weapon;
  pierce: boolean; slow: boolean; mesh: THREE.Mesh; vol: Volley | null; hit: Set<Target>; trav: number; vis: boolean; grav: number;
}
interface Grenade { kind: 'frag' | 'jam'; pos: THREE.Vector3; vel: THREE.Vector3; t: number; mesh: THREE.Object3D; light: THREE.Mesh; beep: number; bounces: number }
interface Mine { pos: THREE.Vector3; dir: THREE.Vector3; t: number; life: number; armed: boolean; mesh: THREE.Object3D; beam: THREE.Mesh; blink: number }
interface Fog { pos: THREE.Vector3; t: number; life: number; r: number }
interface Patch { pos: THREE.Vector3; t: number; life: number; tick: number }

const baseGeo = new THREE.BoxGeometry(1, 1, 1);
const mat = (c: number, hdrK = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(hdrK) });

export function kastelProp(kind: 'frag' | 'jam' | 'mine') {
  const mk = (parts: [number, number, number, number, number, number, number][]) => { const grp = new THREE.Group(); for (const [w, h, d, col, x, y, z] of parts) { const m = new THREE.Mesh(baseGeo, mat(col)); m.scale.set(w, h, d); m.position.set(x, y, z); grp.add(m); } grp.visible = false; return grp; };
  if (kind === 'frag') return mk([[0.1, 0.13, 0.1, 0x4c5a3f, 0, 0.0, 0], [0.11, 0.025, 0.11, 0x262e21, 0, 0.04, 0], [0.03, 0.05, 0.03, 0xffb02e, 0, 0.1, 0]]);
  if (kind === 'jam') return mk([[0.09, 0.15, 0.09, 0xd8e0e8, 0, 0, 0], [0.095, 0.03, 0.095, 0x2a95ff, 0, 0.04, 0], [0.012, 0.12, 0.012, 0x222222, 0.03, 0.12, 0]]);
  return mk([[0.24, 0.12, 0.05, 0x4c5a3f, 0, 0, 0], [0.2, 0.02, 0.055, 0xffb02e, 0, 0.02, 0.02]]);
}

export function claymoreMesh() {
  const grp = kastelProp('mine'); grp.visible = true;
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(baseGeo, mat(0x222222)); leg.scale.set(0.015, 0.14, 0.015); leg.position.set(s * 0.09, -0.08, 0.03); leg.rotation.z = s * 0.4; grp.add(leg); }
  const beam = new THREE.Mesh(baseGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a1a).multiplyScalar(3), transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }));
  beam.scale.set(0.03, 0.03, 4.6); beam.position.set(0, 0, 2.5); grp.add(beam);
  return { grp, beam };
}

/**
 * Kastel — Hỏa Lực. A gunfighter who never stops moving.
 *  • Three firearms, each with its own ammunition and rhythm. The J chain swaps weapons mid-combo (pistol → rifle → shotgun → butt),
 *    stowed weapons reload on their own — so rotating weapons *is* the reload.
 *  • Every round is a real projectile (speed, drop, swept hit-test, ricochet dust on the floor); shotgun pellets resolve as one volley.
 *  • Recoil is procedural: muzzle climb, body lean, brass ejection and pump action follow each weapon's weight and delay.
 *  • Tactical kit: frag grenade (bounces, proximity sensor), directional mine with tripwire, jammer that blinds dodge and slows the foe.
 *  • Ōgi: flare → akimbo hail → shotgun volley → called-in mortar barrage over a napalm-scorched field.
 */
export class HoaLuc extends Player {
  hm: HoaLucModel;
  gx: GunFx;
  weapon: Weapon = 'pistol';
  ammo: Record<Weapon, number> = { pistol: 12, rifle: 30, shotgun: 6 };
  bullets: Bullet[] = []; grenades: Grenade[] = []; mines: Mine[] = []; fogs: Fog[] = []; patches: Patch[] = [];
  private kick = 0; private pumpT = 0; private flick = 0; private lastFire = -9; private lastQuick = -9; private dryT = -9; private jolts: { e: Target; t: number; s: number }[] = [];
  private sched: { t: number; fn: () => void }[] = [];
  private ledMats: THREE.MeshToonMaterial[];
  private prop = new THREE.Group(); private propKind: 'none' | 'frag' | 'jam' | 'mine' = 'none';
  private ultHold = new CinematicHold();
  private shells: THREE.Vector3[] = [];
  private finalShell: { at: THREE.Vector3; t: number } | null = null;
  get ultimateShell() { return this.finalShell; }
  private offOn = false;
  private laser: THREE.Mesh;

  constructor(g: Game) {
    super(g);
    this.hm = this.m as HoaLucModel;
    this.char = 'hoaluc';
    this.maxHp = 280; this.hp = 280;
    this.walkSpeed = 7.0; this.runSpeed = 10.4;
    this.radius = 0.55; this.height = 2.05;
    this.auraCols = [AMB, HOT];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'hl_snip', skl: 'hl_quet' };
    this.chargeTimes = { atk: 0.62, skl: 0.55 };
    this.hudSkills = HL_HUD_SKILLS;
    this.bladed = false;
    this.introQuote = 'Không lời thừa. Chỉ có băng đạn.';
    this.winQuotes = ['Nạp đạn xong rồi. Còn ai nữa?', 'Đã nói là đừng đứng yên.', 'Chiến trường không có hiệp phụ.'];
    this.gx = new GunFx(g);
    this.ledMats = this.hm.leds.map((l) => l.material as THREE.MeshToonMaterial);
    // prop holder in the right hand (grenade / jammer / mine)
    for (const kind of ['frag', 'jam', 'mine'] as const) { const prop = kastelProp(kind); prop.name = kind; this.prop.add(prop); }
    this.prop.position.set(0, -0.12, 0.02); this.rig.gripR.add(this.prop);
    this.laser = new THREE.Mesh(baseGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a1a).multiplyScalar(3), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.laser.visible = false; this.laser.frustumCulled = false; g.scene.add(this.laser);
    g.fx.duelVisual(this.laser, ['beam', 0xff2a1a], () => (this.laser.material as THREE.MeshBasicMaterial).opacity);
    this.setWeapon('pistol', false);
  }

  protected build(): HeroModel { return buildHoaLuc(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return HLST[s] ?? HLST[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return hoalucLocomotion(phase, speed01); }
  protected chargePose(): Pose { return HL_CHARGE; }
  protected override updateTrails() { /* firearms leave tracers, not ribbons */ }
  override updateSpirit() { /* no spirit blade */ }
  override applyStyle(s: number, force = false) { if (s === this.style && !force) return; this.style = s; }
  override get theme(): FxTheme { return THEMES.hoaluc; }
  override setVisible(v: boolean) {
    this.root.visible = v; this.m.spirit.visible = false;
    if (!v) this.clearField();
  }
  override get duelAttachments() {
    const hm = this.hm;
    return {
      toggles: [...WEAPONS.flatMap(w => [hm.hand[w].group, hm.stow[w]]), hm.offPistol.group, this.prop, ...this.prop.children],
      posed: [hm.aimR, hm.aimL, hm.hand.shotgun.pump!],
    };
  }
  override get resource(): Resource {
    const w = this.weapon, a = this.ammo[w];
    return { v: a, max: MAXAMMO[w], label: `ĐẠN · ${WNAME[w]}`, color: a / MAXAMMO[w] < 0.25 ? '#ff5a3a' : '#ffb02e', hot: a / MAXAMMO[w] < 0.25 };
  }
  override get statusText(): string | null {
    const a = this.ammo, r = (w: Weapon) => `${Math.floor(a[w])}/${MAXAMMO[w]}`;
    return `Ngắn ${r('pistol')} · Trường ${r('rifle')} · Shotgun ${r('shotgun')} — súng cất sau lưng tự nạp đạn${this.mines.length ? ` · Mìn ${this.mines.length}` : ''}`;
  }

  override reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.ultHold.clear(); this.ultTargets = [];
    this.ammo = { pistol: 12, rifle: 30, shotgun: 6 }; this.kick = 0; this.clearField(); this.setWeapon('pistol', false); this.showProp('none'); this.setOff(false);
  }
  private clearField() {
    for (const b of this.bullets) this.gx.release(b.mesh);
    this.bullets.length = 0; this.sched.length = 0; this.fogs.length = 0; this.patches.length = 0; this.shells.length = 0; this.finalShell = null;
    for (const gr of this.grenades) this.g.fx.removeObj(gr.mesh);
    for (const m of this.mines) this.g.fx.removeObj(m.mesh);
    this.grenades.length = 0; this.mines.length = 0; this.gx.clear(); this.laser.visible = false;
    for (const j of this.jolts) { j.e.rig.body.rotation.z = 0; j.e.rig.body.position.x = 0; }
    this.jolts.length = 0;
  }
  private later(sec: number, fn: () => void) { this.sched.push({ t: sec, fn }); }

  // ---------------------------------------------------------------- weapons
  private setWeapon(w: Weapon, fx = true) {
    const hm = this.hm;
    if (fx && w !== this.weapon) { this.flick = 1; audio.reload(); if (w === 'shotgun') audio.pump(); this.g.fx.sparks(this.rig.gripR.getWorldPosition(_c), 4, 0xfff2b0, 4, 0.04); }
    this.weapon = w;
    for (const k of ['pistol', 'rifle', 'shotgun'] as Weapon[]) { hm.hand[k].group.visible = k === w && this.propKind === 'none'; hm.stow[k].visible = k !== w; }
    const aim = w === 'pistol' ? 0.1 : 0.0;
    hm.aimR.rotation.y = aim;
  }
  private showProp(k: 'none' | 'frag' | 'jam' | 'mine') {
    this.propKind = k;
    for (const c of this.prop.children) c.visible = c.name === k;
    this.prop.visible = k !== 'none';
    for (const w of ['pistol', 'rifle', 'shotgun'] as Weapon[]) this.hm.hand[w].group.visible = k === 'none' && w === this.weapon;
  }
  private setOff(on: boolean) { this.offOn = on; this.hm.offPistol.group.visible = on; this.hm.aimL.rotation.y = on ? -0.1 : 0; }
  private addKick(p: number) { this.kick = Math.min(2.4, this.kick + p); }

  /** the aim point for a shot: foe torso with a little lead, or straight ahead */
  private aimPoint(from: THREE.Vector3, speed: number, o: Target | null, lead = 0.6): THREE.Vector3 {
    if (!o) return from.clone().addScaledVector(this.facing(_v3), 12);
    const d = from.distanceTo(o.pos), t = (d / speed) * lead;
    return new THREE.Vector3(o.pos.x + o.vel.x * t, o.pos.y + o.height * 0.5 + o.vel.y * t * 0.5, o.pos.z + o.vel.z * t);
  }
  get activeMuzzle() { return this.hm.hand[this.weapon].muzzle; }

  private muzzlePos(hand: 'R' | 'L', w: Weapon, out: THREE.Vector3) {
    const gun = hand === 'L' ? this.hm.offPistol : this.hm.hand[w];
    gun.muzzle.updateWorldMatrix(true, false);
    return gun.muzzle.getWorldPosition(out);
  }

  private spawnBullet(w: Weapon, from: THREE.Vector3, dir: THREE.Vector3, o: { dmg: number; kb: number; up: number; react: React; pierce?: boolean; slow?: boolean; vol?: Volley | null; spd?: number; vis?: boolean; life?: number }) {
    const sp = o.spd ?? SPEED[w], mesh = this.gx.tracer(WCOL[w] === 0xf2f0e6 ? 0xffe9b0 : WCOL[w], w === 'shotgun' ? 0.045 : w === 'rifle' ? 0.06 : 0.05, w === 'shotgun' ? 0.35 : w === 'rifle' ? 1.5 : 0.9);
    mesh.position.copy(from);
    this.g.fx.duelVisual(mesh, ['shot', w === 'pistol' ? 0xffe9b0 : WCOL[w]]);
    this.bullets.push({ pos: from.clone(), prev: from.clone(), vel: dir.clone().multiplyScalar(sp), life: o.life ?? (w === 'shotgun' ? 0.34 : 0.62), dmg: o.dmg, kb: o.kb, up: o.up, react: o.react, w, pierce: !!o.pierce, slow: !!o.slow, mesh, vol: o.vol ?? null, hit: new Set(), trav: 0, vis: !!o.vis, grav: w === 'shotgun' ? 5 : 0.6 });
  }

  /** one entry of HL_SHOTS: weapon swap safety, ammo, aim (foe / up / low / sweep), spread, muzzle FX, recoil, brass */
  private fireShot(mv: MoveDef, s: Shot, idx: number, list: Shot[]) {
    const g = this.g, w = s.w, hand = s.hand ?? 'R';
    if (w !== this.weapon) this.setWeapon(w);
    if (hand === 'L' && !this.offOn) this.setOff(true);
    if (this.ammo[w] < 1) { this.dryFire(w); return; }
    this.ammo[w] -= 1; this.lastFire = g.time;
    const o = this.hostile, from = this.muzzlePos(hand, w, new THREE.Vector3()), spd = s.spd ?? SPEED[w];
    const target = this.aimPoint(from, spd, o, w === 'shotgun' ? 0.2 : 0.7);
    const dir = target.sub(from);
    if (!o) dir.y = 0;
    dir.normalize();
    if (s.aim === 'up') dir.y += 0.55;
    else if (s.aim === 'low') dir.y -= 0.25;
    else if (s.aim === 'sweep') { const t0 = list[0].t, t1 = list[list.length - 1].t, k = (s.t - t0) / Math.max(0.01, t1 - t0); dir.applyAxisAngle(_v2.set(0, 1, 0), ((k - 0.5) * (s.sw ?? 40) * Math.PI) / 180); }
    if (s.aim === 'fwd') this.facing(dir);
    dir.normalize();
    const n = s.n ?? 1, vol: Volley | null = n > 1 ? { acc: new Map(), done: new Set(), kb: s.kb ?? 3, up: s.up ?? 0, react: s.react ?? 'light', dir: dir.clone().setY(0).normalize(), pierce: !!s.pierce } : null;
    const base = dir.clone();
    for (let i = 0; i < n; i++) {
      const sp = ((s.spread ?? 0) + (s.jitter ?? 0)) * Math.PI / 180, d = base.clone();
      if (sp > 0) { d.applyAxisAngle(_v2.set(0, 1, 0), this.g.combatRange(-sp, sp)); d.y += this.g.combatRange(-sp, sp) * 0.5; d.normalize(); }
      this.spawnBullet(w, from, d, { dmg: s.dmg, kb: s.kb ?? 1, up: s.up ?? 0, react: s.react ?? 'light', pierce: s.pierce, slow: s.slow, vol, spd: s.spd });
    }
    this.fireFx(w, hand, from, base, s.recoil ?? 0.5);
    if (w === 'shotgun' && s.pump) this.later(0.22, () => this.pumpAction());
    void mv; void idx;
  }
  private fireFx(w: Weapon, hand: 'R' | 'L', from: THREE.Vector3, dir: THREE.Vector3, recoil: number) {
    const g = this.g, gun = hand === 'L' ? this.hm.offPistol : this.hm.hand[w];
    this.gx.muzzle(from, dir, w, WCOL[w] === 0xf2f0e6 ? 0xffd98a : WCOL[w]);
    if (w === 'pistol') audio.pistolShot(); else if (w === 'rifle') audio.rifleShot(); else audio.shotgunShot();
    this.addKick(recoil);
    if (w === 'shotgun') { g.shake(0.3); g.post.shockAt(from.clone(), 0.4, 1.1, 0.25); g.fx.pressureLines(from, dir, 8, 0xfff0d0, 1.4); } else g.shake(w === 'rifle' ? 0.05 : 0.04);
    if (w !== 'shotgun') { gun.eject.updateWorldMatrix(true, false); const ep = gun.eject.getWorldPosition(new THREE.Vector3()); const rt = _v.set(dir.z, 0.3, -dir.x).normalize(); this.gx.eject(ep, rt.clone(), false); }
    if (hand === 'R' && w === 'shotgun') this.pumpT = 0.0;
  }
  private pumpAction() {
    audio.pump(); this.pumpT = 0.0001;
    const gun = this.hm.hand.shotgun; gun.eject.updateWorldMatrix(true, false);
    const ep = gun.eject.getWorldPosition(new THREE.Vector3()), fw = this.facing(_v);
    this.gx.eject(ep, _v2.set(fw.z, 0.4, -fw.x).normalize().clone(), true);
  }
  private dryFire(w: Weapon) {
    if (this.g.time - this.dryT < 0.5) return;
    this.dryT = this.g.time; audio.ui();
    this.g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', `HẾT ĐẠN ${WNAME[w]} — NẠP NHANH`);
    this.later(0.45, () => { this.ammo[w] = Math.max(this.ammo[w], MAXAMMO[w] * 0.4); audio.reload(); });
  }

  // ---------------------------------------------------------------- bullets
  private updateBullets(dt: number) {
    const g = this.g, vols = new Set<Volley>();
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.prev.copy(b.pos); b.vel.y -= b.grav * dt; b.pos.addScaledVector(b.vel, dt); b.life -= dt; b.trav += b.vel.length() * dt;
      b.mesh.position.copy(b.pos).addScaledVector(b.vel, -dt * 0.4); b.mesh.lookAt(_v.copy(b.mesh.position).add(b.vel));
      if (Math.random() < 0.5 && b.w !== 'shotgun') g.fx.glow.spawn(b.pos.x, b.pos.y, b.pos.z, 0, 0, 0, 0.14, 0.04, WCOL[b.w] === 0xf2f0e6 ? 0xffe9b0 : WCOL[b.w], 0, 3, { kind: P_STREAK, hdr: 1.6, heat: 1 });
      let dead = b.life <= 0 || Math.hypot(b.pos.x, b.pos.z) > 46;
      if (!dead && g.interceptProjectile(b.prev, b.pos, { shooter: this, owner: 'player' } as never)) { g.fx.sparks(b.pos, 6, 0xffffff, 6, 0.05); dead = true; }
      if (!dead && !b.vis) {
        const ab = _v.subVectors(b.pos, b.prev), l2 = Math.max(1e-6, ab.x * ab.x + ab.z * ab.z);
        for (const e of this.foesNear(b.pos, 8)) {
          if (!e.alive || b.hit.has(e) || e.state === 'ult' || (b.vol && b.vol.done.has(e))) continue;
          const t = THREE.MathUtils.clamp(((e.pos.x - b.prev.x) * ab.x + (e.pos.z - b.prev.z) * ab.z) / l2, 0, 1);
          const px = b.prev.x + ab.x * t, pz = b.prev.z + ab.z * t, py = b.prev.y + (b.pos.y - b.prev.y) * t;
          if (Math.hypot(px - e.pos.x, pz - e.pos.z) > e.radius + 0.2 || py < e.pos.y - 0.1 || py > e.pos.y + e.height + 0.1) continue;
          b.hit.add(e);
          if (this.bulletHit(b, e, _c.set(px, py, pz), vols) && !b.pierce) { dead = true; break; }
        }
        if (!dead && this.opp) for (const mn of this.opp.minions) {
          if (!mn.alive || Math.hypot(mn.pos.x - b.pos.x, mn.pos.z - b.pos.z) > mn.radius + 0.2 || Math.abs(mn.pos.y + 1 - b.pos.y) > 1.6) continue;
          mn.hit(this, b.dmg, _v.copy(b.vel).setY(0).normalize()); dead = true; break;
        }
      }
      if (!dead) { const fy = this.floorAt(b.pos); if (b.pos.y <= fy + 0.03) { b.pos.y = fy + 0.03; this.gx.hitGround(b.pos, b.w === 'shotgun' ? 0.3 : b.w === 'rifle' ? 0.55 : 0.4, WCOL[b.w] === 0xf2f0e6 ? 0xffd98a : WCOL[b.w]); if (b.w === 'shotgun' && Math.random() < 0.3) g.world.deform(b.pos.x, b.pos.z, 0.5, 0.05, 0.8, 'dent'); dead = true; } }
      if (dead) { this.gx.release(b.mesh); this.bullets.splice(i, 1); }
    }
    for (const v of vols) this.flushVolley(v);
  }
  private bulletHit(b: Bullet, e: Target, at: THREE.Vector3, vols: Set<Volley>): boolean {
    const dir = _v2.copy(b.vel).setY(0).normalize().clone();
    const fall = b.w === 'shotgun' ? THREE.MathUtils.clamp(1.15 - (b.trav - 2) / 12, 0.3, 1) : 1;
    if (b.vol) { b.vol.acc.set(e, (b.vol.acc.get(e) ?? 0) + b.dmg * fall); vols.add(b.vol); this.gx.hitFlesh(at, dir, WCOL[b.w]); return true; }
    this.piercing = b.pierce;
    const light = b.react === 'light';
    const ok = this.strike(e, b.dmg * fall, b.kb, b.up, b.react, dir, b.dmg >= 14 ? 'huge' : light ? 'light' : 'heavy', light ? 0.025 : 0.08, light ? 0.08 : 0.3, true);
    this.piercing = false;
    if (!ok) return false;
    this.gx.hitFlesh(at, dir, WCOL[b.w]);
    this.afterHit(e, b);
    return true;
  }
  private flushVolley(v: Volley) {
    for (const [e, dmg] of v.acc) {
      if (dmg <= 0 || v.done.has(e)) continue;
      v.done.add(e);
      this.piercing = v.pierce;
      const ok = this.strike(e, dmg, v.kb, v.up, v.react, v.dir, dmg >= 12 ? 'huge' : 'heavy', 0.09, 0.4, true);
      this.piercing = false;
      if (ok) { this.afterHit(e, null); this.g.fx.cvfx.exitBlowout(e.center(_c), v.dir, 0.6, AMB); }
      v.acc.set(e, 0);
    }
  }
  private afterHit(e: Target, b: Bullet | null) {
    if (b?.slow && e instanceof Player) { e.slowT = Math.max(e.slowT, 0.55); e.slowAmt = 0.72; }
    if (b) this.ammo[b.w] = Math.min(MAXAMMO[b.w], this.ammo[b.w] + 0.3);
    const j = this.jolts.find((x) => x.e === e);
    if (j) j.t = 0.16; else this.jolts.push({ e, t: 0.16, s: this.g.combatRandom() < 0.5 ? 1 : -1 });
  }

  // ---------------------------------------------------------------- tactical kit
  private throwGrenade(kind: 'frag' | 'jam') {
    const g = this.g, o = this.hostile, from = this.rig.gripR.getWorldPosition(new THREE.Vector3());
    const aim = o ? new THREE.Vector3(o.pos.x + o.vel.x * 0.5, o.pos.y, o.pos.z + o.vel.z * 0.5) : this.pos.clone().addScaledVector(this.facing(_v), 8);
    const dx = aim.x - from.x, dz = aim.z - from.z, d = Math.hypot(dx, dz), T = THREE.MathUtils.clamp(d / 15, 0.4, 0.9), G = 24;
    const vel = new THREE.Vector3(dx / T, (aim.y + 0.3 - from.y + 0.5 * G * T * T) / T, dz / T);
    const mesh = this.prop.getObjectByName(kind)!.clone(); mesh.visible = true; mesh.position.copy(from); mesh.scale.setScalar(1.1);
    const light = new THREE.Mesh(baseGeo, mat(kind === 'frag' ? 0xffb02e : 0x4aa8ff, 3)); light.scale.set(0.07, 0.07, 0.07); light.position.y = 0.12; mesh.add(light);
    g.scene.add(mesh);
    g.fx.duelVisual(mesh, ['grenade', kind]);
    this.grenades.push({ kind, pos: from.clone(), vel, t: kind === 'frag' ? 1.05 : 0.85, mesh, light, beep: 0, bounces: 0 });
    audio.pinPull(); audio.swing(0.9);
    g.fx.sparks(from, 5, 0xfff2b0, 4, 0.04);
    this.showProp('none'); this.setWeapon(this.weapon, false);
  }
  private updateGrenades(dt: number) {
    const g = this.g, o = this.hostile;
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const gr = this.grenades[i];
      gr.t -= dt; gr.vel.y -= 24 * dt; gr.pos.addScaledVector(gr.vel, dt);
      const fy = this.floorAt(gr.pos) + 0.1;
      if (gr.pos.y < fy) { gr.pos.y = fy; if (Math.abs(gr.vel.y) > 2) { gr.bounces++; audio.clang(); g.fx.dustPuff(gr.pos, 2, 0x9a8a72, 0.4); g.fx.sparks(gr.pos, 3, 0xffd98a, 4, 0.04); } gr.vel.y *= -0.45; gr.vel.x *= 0.68; gr.vel.z *= 0.68; if (Math.abs(gr.vel.y) < 1.2) gr.vel.y = 0; }
      gr.mesh.position.copy(gr.pos); gr.mesh.rotation.x += dt * 9; gr.mesh.rotation.z += dt * 6;
      gr.beep -= dt; if (gr.beep <= 0) { gr.beep = Math.max(0.08, gr.t * 0.28); audio.beep(gr.t < 0.4); (gr.light.material as THREE.MeshBasicMaterial).color.setHex(gr.beep > 0.1 ? 0xffffff : 0xff3a1a).multiplyScalar(3.5); g.fx.light(gr.pos, gr.kind === 'frag' ? AMB : 0x4aa8ff, 6, 0.06, 4); }
      const near = o && gr.t < 0.85 && Math.hypot(o.pos.x - gr.pos.x, o.pos.z - gr.pos.z) < 1.5 && Math.abs(o.pos.y - gr.pos.y) < 2;
      if (gr.t <= 0 || near) { this.grenades.splice(i, 1); g.fx.removeObj(gr.mesh); if (gr.kind === 'frag') this.explode(gr.pos.clone(), 4.0, 16, 9, 6) ; else this.jamBurst(gr.pos.clone()); }
    }
  }
  /** radial blast: damage falls with distance, props are thrown, the ground is cratered and scorched */
  private explode(at: THREE.Vector3, R: number, dmg: number, kb: number, up: number, silent = false) {
    const g = this.g, fy = this.floorAt(at); at.y = Math.max(at.y, fy + 0.1);
    g.fx.sphereBurst(at, R * 0.5, 0xffc25a, 0.3); g.fx.ring(at, R, AMB, 0.4, 0.1); g.fx.ring(at, R * 0.6, WH, 0.3, 0.1);
    g.fx.pillar(at.clone().setY(fy), HOT, 0.5, R * 0.3, 8); g.fx.crack(at.clone().setY(fy), R * 0.6, HOT); g.fx.debris(at, 14, 0x3a2a1a); g.fx.smoke(at, 8, 0x55555c, 2.4, 0.9);
    for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), sp = rnd(4, 13); g.fx.glow.spawn(at.x, at.y + 0.2, at.z, Math.cos(a) * sp, rnd(2, 9), Math.sin(a) * sp, rnd(0.3, 0.7), rnd(0.07, 0.15), i % 3 ? AMB : 0xffe08a, 9, 0.5, { kind: P_EMBER, hdr: 2.8, heat: 1 }); }
    g.post.shockAt(at.clone().setY(at.y + 0.5), 1.1, 1.5, 0.55); g.post.impactFrame(0.05, AMB); g.world.deform(at.x, at.z, R * 0.55, 0.3, 4, 'dent'); g.world.blast(at, R * 1.5, 12); g.world.tint(at.x, at.z, R * 0.9, 0x120c08, 0.8, 0.02);
    g.fx.light(at, AMB, 50, 0.3, 14); audio.explode(1); g.shake(silent ? 0.4 : 0.8);
    for (const e of this.foesNear(at, 4)) {
      if (!e.alive || e.state === 'ult') continue;
      const rel = _v.set(e.pos.x - at.x, 0, e.pos.z - at.z), d = Math.max(0, rel.length() - e.radius);
      if (d > R || Math.abs(e.pos.y - at.y) > 3.2) continue;
      const f = 1 - (d / R) * 0.55, dir = rel.lengthSq() > 0.01 ? rel.normalize().clone() : this.dirTo(e).clone();
      if (this.strike(e, dmg * f, kb * f, up, 'launch', dir, 'huge', 0.1, 0.5, true)) g.fx.cvfx.exitBlowout(e.center(_c), dir, 0.8, AMB);
    }
    if (this.opp) for (const mn of this.opp.minions) if (mn.alive && Math.hypot(mn.pos.x - at.x, mn.pos.z - at.z) < R) mn.hit(this, dmg, _v.set(mn.pos.x - at.x, 0, mn.pos.z - at.z).normalize());
  }
  /** jammer: white-out flash, then the foe can't dodge, is slowed, and has skills pushed further out */
  private jamBurst(at: THREE.Vector3) {
    const g = this.g;
    g.fx.ring(at, 6, 0x6fc4ff, 0.5, 0.1); g.fx.ring(at, 3.6, 0xffffff, 0.35, 0.1); g.fx.star(at.clone().setY(at.y + 0.4), 0xdff4ff, 5, 0.2, 8); g.fx.light(at, 0x9fdcff, 60, 0.35, 16);
    g.flash(0.75); g.post.impactFrame(0.07, 0xffffff); audio.crackle(); audio.fizz(0.8); g.shake(0.4); g.fx.smoke(at, 10, 0xc8d4e0, 2, 1.2);
    for (let i = 0; i < 6; i++) g.fx.bolt(at.clone().setY(at.y + 0.3), at.clone().add(_v.set(rnd(-3, 3), rnd(0.3, 2), rnd(-3, 3))), 0x9fdcff, 0.12, 0.3, 0.025, false);
    this.fogs.push({ pos: at.clone(), t: 0, life: 4, r: 3.4 });
    for (const e of this.foesNear(at, 4)) {
      if (!e.alive || e.state === 'ult' || Math.hypot(e.pos.x - at.x, e.pos.z - at.z) > 6 + e.radius) continue;
      if (e instanceof Player) {
        e.noDodgeT = Math.max(e.noDodgeT, 1.5); e.slowT = Math.max(e.slowT, 1.4); e.slowAmt = 0.55;
        for (const k of Object.keys(e.cds)) if (e.cds[k] > 0) e.cds[k] += 1.5;
        for (const k of Object.keys(e.cds)) if (e.cds[k] <= 0 && this.g.combatRandom() < 0.6) e.cds[k] = 1.2;
      }
      this.strike(e, 4, 1, 0, 'light', this.dirTo(e).clone(), 'heavy', 0.05, 0.2, true);
      g.damageNumber(e.pos.clone().setY(e.pos.y + 2.5), 0, 'info', 'NHIỄU SÓNG — KHÔNG THỂ NÉ');
    }
  }
  private placeMine() {
    const g = this.g, fw = this.facing(new THREE.Vector3()), pos = this.groundPoint(this.pos.clone().addScaledVector(fw, 1.3));
    while (this.mines.length >= 2) { const m = this.mines.shift()!; g.fx.removeObj(m.mesh); g.fx.ring(m.pos, 1.4, 0xffffff, 0.2); }
    const { grp, beam } = claymoreMesh();
    grp.position.copy(pos).setY(pos.y + 0.12); grp.rotation.y = this.yaw; grp.scale.setScalar(1.5);
    g.scene.add(grp);
    g.fx.duelVisual(grp, ['claymore'], () => (beam.material as THREE.MeshBasicMaterial).opacity);
    this.mines.push({ pos, dir: fw.clone(), t: 0, life: 14, armed: false, mesh: grp, beam, blink: 0 });
    audio.pinPull(); g.fx.ring(pos, 1.2, AMB, 0.3, 0.05); g.fx.dustPuff(pos, 3, 0x9a8a72, 0.5);
    g.damageNumber(pos.clone().setY(pos.y + 1.2), 0, 'info', 'MÌN ĐANG KÍCH HOẠT…');
    this.showProp('none'); this.setWeapon(this.weapon, false);
  }
  private updateMines(dt: number) {
    const g = this.g;
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i]; m.t += dt;
      if (!m.armed && m.t > 0.6) { m.armed = true; audio.beep(true); }
      m.blink += dt; (m.beam.material as THREE.MeshBasicMaterial).opacity = m.armed ? 0.35 + Math.sin(m.blink * 14) * 0.15 : 0;
      if (m.armed && Math.random() < dt * 16) g.fx.glow.spawn(m.pos.x + m.dir.x * rnd(0.5, 4.5), m.pos.y + 0.15, m.pos.z + m.dir.z * rnd(0.5, 4.5), 0, 0, 0, 0.2, 0.04, 0xff3a2a, 0, 1, { kind: P_EMBER, hdr: 2.2 });
      let boom = m.t > m.life;
      if (m.armed && !boom) for (const e of this.foesNear(m.pos, 3)) {
        if (!e.alive || e.state === 'ult' || Math.abs(e.pos.y - m.pos.y) > 2.2) continue;
        const rel = _v.set(e.pos.x - m.pos.x, 0, e.pos.z - m.pos.z), d = rel.length() - e.radius;
        if (d > 4.8 || d < -0.5) continue;
        if (d > 0.8 && rel.normalize().dot(m.dir) < Math.cos(0.68)) continue;
        boom = true; break;
      }
      if (boom) { this.mines.splice(i, 1); g.fx.removeObj(m.mesh); this.claymoreBlast(m); }
    }
  }
  private claymoreBlast(m: Mine) {
    const g = this.g, o = m.pos.clone().setY(m.pos.y + 0.3);
    audio.shotgunShot(); audio.explode(0.8); g.shake(0.6); g.flash(0.3);
    g.fx.star(o, AMB, 5, 0.14, 8); g.fx.light(o, AMB, 50, 0.25, 12); g.post.shockAt(o.clone(), 0.9, 1.4, 0.5);
    for (let k = 0; k < 28; k++) { const a = rnd(-0.62, 0.62), d = m.dir.clone().applyAxisAngle(_v2.set(0, 1, 0), a); d.y = rnd(-0.03, 0.22); d.normalize(); this.spawnBullet('shotgun', o, d, { dmg: 0, kb: 0, up: 0, react: 'light', vis: true, spd: rnd(30, 46), life: 0.22 }); }
    for (let k = 0; k < 8; k++) g.fx.smoke(o.clone().addScaledVector(m.dir, k * 0.5), 2, 0x8a8a92, 1.2, 0.5);
    g.fx.pressureLines(o, m.dir, 14, 0xffd98a, 2.4);
    for (const e of this.foesNear(o, 3)) {
      if (!e.alive || e.state === 'ult' || Math.abs(e.pos.y - o.y) > 2.6) continue;
      const rel = _v.set(e.pos.x - o.x, 0, e.pos.z - o.z), d = rel.length() - e.radius;
      if (d > 5.6 || (d > 0.8 && rel.normalize().dot(m.dir) < Math.cos(0.75))) continue;
      if (this.strike(e, 15 * (1 - Math.max(0, d) / 12), 10, 5, 'knock', m.dir.clone(), 'huge', 0.12, 0.6, true)) { g.damageNumber(e.pos.clone().setY(e.pos.y + 2.5), 0, 'info', 'MÌN ĐỊNH HƯỚNG!'); g.fx.cvfx.exitBlowout(e.center(_c), m.dir, 0.9, AMB); }
    }
  }
  private updateFogs(dt: number) {
    const g = this.g;
    for (let i = this.fogs.length - 1; i >= 0; i--) {
      const f = this.fogs[i]; f.t += dt;
      if (Math.random() < dt * 14) g.fx.smoke(_v.set(f.pos.x + rnd(-f.r, f.r), f.pos.y + 0.2, f.pos.z + rnd(-f.r, f.r)), 1, 0xb8c4d0, 1.2, 0.4);
      if (Math.random() < dt * 5) g.fx.bolt(f.pos.clone().setY(f.pos.y + 0.2), f.pos.clone().add(_v.set(rnd(-f.r, f.r), rnd(0.5, 2), rnd(-f.r, f.r))), 0x9fdcff, 0.08, 0.3, 0.02, false);
      if (f.t > f.life) this.fogs.splice(i, 1);
    }
  }
  private updatePatches(dt: number) {
    const g = this.g;
    for (const p of this.patches) {
      p.t += dt; p.tick += dt;
      if (Math.random() < dt * 30) g.fx.glow.spawn(p.pos.x + rnd(-1.6, 1.6), p.pos.y + 0.1, p.pos.z + rnd(-1.6, 1.6), rnd(-0.5, 0.5), rnd(2, 5), rnd(-0.5, 0.5), rnd(0.4, 0.8), rnd(0.08, 0.16), Math.random() < 0.6 ? AMB : HOT, 0, 0.5, { kind: P_EMBER, hdr: 2.4 });
      if (Math.random() < dt * 4) g.fx.smoke(_v.set(p.pos.x + rnd(-1, 1), p.pos.y + 0.3, p.pos.z + rnd(-1, 1)), 1, 0x33333a, 2.4, 0.3);
      if (p.tick >= 0.5) { p.tick = 0; for (const e of this.foesNear(p.pos, 1.2)) if (e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 2.3 + e.radius && Math.abs(e.pos.y - p.pos.y) < 1.4) burn(g, this, e, g.duel ? 2.5 : 5, _v.set(0, 0, 1), 'NAPALM'); }
    }
    this.patches = this.patches.filter((p) => p.t < p.life);
  }

  // ---------------------------------------------------------------- defence: Phản Công Cận Chiến
  protected override tryCustomDefense(_dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    if (this.state === 'attack' && this.move?.special === 'riposte' && this.mt >= 0.03 && this.mt <= 0.44 && !this.fired.has('rip')) {
      this.fired.add('rip');
      audio.clang(); audio.perfect(); g.hitstop(0.1); g.shake(0.45); g.flash(0.25); g.slowmo(0.35, 0.4);
      const src = attacker && attacker.alive ? attacker : null, at = src ? src.center(new THREE.Vector3()) : this.center(new THREE.Vector3()).addScaledVector(dir, -1.6);
      this.setWeapon('shotgun'); g.fx.sparks(at, 16, WH, 11, 0.07); g.fx.ring(this.pos, 2.8, AMB, 0.3, 0.1); g.post.impactFrame(0.06, AMB);
      g.callout('PHẢN CÔNG!', fromProj ? 'Gạt văng viên đạn khỏi đường ngắm' : 'Gạt tay, kẹp nòng — kẻ ra đòn lộ sơ hở', 'perfect', this === g.player ? 'p' : 'b');
      if (src && !fromProj) { this.strike(src, 9, 4, 2, 'heavy', dir.clone().negate().setY(0).normalize(), 'heavy', 0.1, 0.4, true); if (src instanceof Player) src.recoil(dir.clone().negate().setY(0).normalize(), 0.5, 5); }
      this.invulnT = 0.4; this.counterT = 1.6;
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- dodge: trượt thấp, bắn khi trượt
  protected override dodgePose(back: boolean, _k: number): Pose { return back ? HL_DODGE_BACK : HL_SLIDE_POSE; }
  protected override onDodgeStart() {
    const g = this.g, o = this.hostile;
    g.fx.dustPuff(this.pos, 7, 0x9a8a72, 1.2); g.fx.ring(this.pos, 1.4, AMB, 0.25, 0.08);
    this.setWeapon('pistol');
    if (o && this.distTo(o) < 14 && g.time - this.lastQuick > 0.5 && this.ammo.pistol >= 1) {
      this.lastQuick = g.time; this.ammo.pistol -= 1;
      const from = this.muzzlePos('R', 'pistol', new THREE.Vector3()), dir = this.aimPoint(from, SPEED.pistol, o, 0.8).sub(from).normalize();
      this.spawnBullet('pistol', from, dir, { dmg: 3.4, kb: 1, up: 0, react: 'light' }); this.fireFx('pistol', 'R', from, dir, 0.6);
    }
  }
  protected override onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.05; this.g.fx.ghost(this.root, AMB, 0.18, 0.3); if (Math.random() < 0.7) this.g.fx.dustPuff(this.pos, 1, 0x9a8a72, 0.6); } }

  // ---------------------------------------------------------------- selection
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { this.airStep++; return 'hl_air1'; }
    if (this.counterT > 0) { this.counterT = 0; return 'hl_truy'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.45 || this.sprinting) return 'hl_slide';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'hl_phan';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = HL_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'hl_air2';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'hl_nhieu';
    else { const r = this.intent(); id = r === 'fwd' ? 'hl_ap' : r === 'back' ? 'hl_min' : 'hl_nem'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['hl_nem', 'hl_ap', 'hl_min', 'hl_nhieu'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }
  override startMove(id: string) {
    if ((this.cds[id] || 0) > 0 && (id === 'hl_snip' || id === 'hl_quet')) { id = 'hl_j1'; }
    const w = HL_WEAPON[id];
    if (w) this.setWeapon(w);
    super.startMove(id);
  }
  protected override moveStarted(mv: MoveDef) {
    if (mv.special === 'grenade') this.showProp('frag');
    else if (mv.special === 'jammer') this.showProp('jam');
    else if (mv.special === 'claymore') this.showProp('mine');
    else this.showProp('none');
    if (mv.id === 'hl_a4') this.setOff(true);
    if (mv.special === 'snipe') { audio.lockOn(); this.g.fx.chargeIn(this.pos, AMB, 3, 2.5); }
    if (mv.special === 'riposte') audio.charge();
    if (mv.id === 'hl_quet') { audio.charge(); this.g.fx.chargeIn(this.pos, AMB, 6, 3.5); }
    if (mv.id !== 'hl_a4' && this.offOn && this.state !== 'ult') this.setOff(false);
  }

  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, o = this.hostile, fw = this.facing(new THREE.Vector3());
    // aim assist: the torso keeps coming around to the foe while firing
    if (o && t < mv.dur * 0.88 && mv.special !== 'claymore') this.yaw += angDiff(this.yaw, Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z)) * Math.min(1, (mv.id === 'hl_quet' || mv.id === 'hl_air2' ? 7 : 13) * dt);
    const shots = HL_SHOTS[mv.id];
    if (shots) for (let i = 0; i < shots.length; i++) if (prevT < shots[i].t && t >= shots[i].t) this.fireShot(mv, shots[i], i, shots);
    switch (mv.special) {
      case 'grenade': if (t >= 0.26 && prevT < 0.26) this.throwGrenade('frag'); break;
      case 'jammer': if (t >= 0.24 && prevT < 0.24) { this.throwGrenade('jam'); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', 'TẦN SỐ NHIỄU ĐÃ KHÓA'); } break;
      case 'claymore': if (t >= 0.3 && prevT < 0.3) this.placeMine(); break;
      case 'snipe': {
        const from = this.muzzlePos('R', 'rifle', new THREE.Vector3());
        if (t < 0.46) {
          const tgt = this.aimPoint(from, 120, o, 0.2), d = tgt.clone().sub(from), len = Math.min(40, d.length());
          d.normalize(); this.laser.visible = true; this.laser.position.copy(from).addScaledVector(d, len / 2); this.laser.scale.set(0.02 + t * 0.03, 0.02 + t * 0.03, len); this.laser.lookAt(from.clone().addScaledVector(d, len));
          (this.laser.material as THREE.MeshBasicMaterial).opacity = 0.35 + t * 1.0;
          if (o) g.fx.glow.spawn(tgt.x, tgt.y, tgt.z, 0, 0, 0, 0.1, 0.12, 0xff2a1a, 0, 0, { kind: P_EMBER, hdr: 3 });
          if (Math.floor(t * 12) !== Math.floor(prevT * 12)) audio.beep(true);
        } else this.laser.visible = false;
        break;
      }
    }
    if (mv.id === 'hl_a4' && t >= 0.14 && !this.fired.has('akim')) this.fired.add('akim');
    void fw;
  }
  protected override onHitVfx(h: HitDef) {
    const g = this.g, fw = this.facing(new THREE.Vector3());
    if (h.vfx === 'butt') { const hp = this.rig.gripR.getWorldPosition(_c).clone(); g.fx.cvfx.machStrike(hp, fw, 0.9, AMB, WH); g.fx.sparks(hp, 8, AMB, 8, 0.07); }
    else if (h.vfx === 'kick') { g.fx.cvfx.machStrike(this.hm.boots.R.getWorldPosition(_c).clone(), fw, 0.8, AMB, WH); g.fx.dustPuff(this.pos, 6, 0x9a8a72, 1.2); }
  }
  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3) {
    if (d >= 12 && !this.authoredArtFinish(e)) this.g.fx.cvfx.exitBlowout(e.center(_c), dir, 0.8, AMB);
  }
  override threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    for (const b of this.bullets) {
      if (b.vis) continue;
      const rel = _v.set(px.x - b.pos.x, 0, px.z - b.pos.z), sp = Math.hypot(b.vel.x, b.vel.z) || 1, dx = b.vel.x / sp, dz = b.vel.z / sp, along = rel.x * dx + rel.z * dz;
      if (along < 0 || along > 38) continue;
      if (Math.hypot(rel.x - dx * along, rel.z - dz * along) < (b.w === 'shotgun' ? 1.6 : 0.9)) best = Math.min(best, along / sp);
    }
    for (const gr of this.grenades) if (Math.hypot(px.x - gr.pos.x, px.z - gr.pos.z) < 4.6) best = Math.min(best, Math.max(0.05, gr.t));
    for (const m of this.mines) if (m.armed) { const rx = px.x - m.pos.x, rz = px.z - m.pos.z, d = Math.hypot(rx, rz); if (d < 5 && (rx * m.dir.x + rz * m.dir.z) / Math.max(0.01, d) > 0.7) best = Math.min(best, 0.12); }
    return best;
  }

  // ---------------------------------------------------------------- per-frame
  protected override postUpdate(dt: number) {
    const g = this.g, hm = this.hm;
    this.gx.update(dt, (p) => this.floorAt(p));
    for (let i = this.sched.length - 1; i >= 0; i--) { const s = this.sched[i]; s.t -= dt; if (s.t <= 0) { this.sched.splice(i, 1); s.fn(); } }
    this.updateBullets(dt); this.updateGrenades(dt); this.updateMines(dt); this.updateFogs(dt); this.updatePatches(dt);
    // ammo: stowed weapons reload, the one in hand recovers a little when idle
    if (this.state !== 'ult') for (const w of ['pistol', 'rifle', 'shotgun'] as Weapon[]) {
      const rate = w === this.weapon ? (g.time - this.lastFire > 0.7 ? REGEN[w] * 0.35 : 0) : REGEN[w];
      const before = Math.floor(this.ammo[w]); this.ammo[w] = Math.min(MAXAMMO[w], this.ammo[w] + rate * dt);
      if (w !== this.weapon && Math.floor(this.ammo[w]) !== before && this.ammo[w] >= MAXAMMO[w] && before < MAXAMMO[w]) { audio.reload(); g.fx.sparks(this.pos.clone().setY(this.pos.y + 1.5), 3, WCOL[w] === 0xf2f0e6 ? 0xffffff : WCOL[w], 3, 0.04); }
    }
    // recoil: muzzle climb, body lean back, shoulder push — all damped springs over the animated pose
    this.kick *= Math.exp(-dt * 13);
    this.flick = Math.max(0, this.flick - dt * 6);
    const k = this.kick, body = this.rig.body;
    body.rotation.x = -k * 0.07; body.position.z = -k * 0.045;
    hm.aimR.rotation.x = -k * 0.3 - this.flick * 0.8; hm.aimR.position.z = -k * 0.07;
    hm.aimL.rotation.x = -k * 0.3; hm.aimL.position.z = -k * 0.07;
    if (this.pumpT > 0) { this.pumpT += dt; const p = hm.hand.shotgun.pump; if (p) p.position.z = 0.8 - Math.sin(Math.min(1, this.pumpT / 0.3) * Math.PI) * 0.22; if (this.pumpT > 0.32) { this.pumpT = 0; if (p) p.position.z = 0.8; } }
    // LEDs: one lit per weapon in hand
    ['pistol', 'rifle', 'shotgun'].forEach((w, i) => { const m = this.ledMats[i], on = w === this.weapon; m.emissive.setHex(on ? WCOL[w as Weapon] : 0x050505); m.color.setHex(on ? WCOL[w as Weapon] : 0x30343a); m.emissiveIntensity = on ? 1.4 : 0; });
    // victims flinch for a moment after each round
    for (let i = this.jolts.length - 1; i >= 0; i--) {
      const j = this.jolts[i]; j.t -= dt; const b = j.e.rig.body, kk = Math.max(0, j.t / 0.16);
      if (b) { b.rotation.z = Math.sin(kk * 9) * 0.07 * j.s * kk; b.position.x = Math.sin(kk * 7) * 0.05 * j.s; }
      if (j.t <= 0) { if (b) { b.rotation.z = 0; b.position.x = 0; } this.jolts.splice(i, 1); }
    }
    if (this.state !== 'attack' || this.move?.special !== 'snipe') this.laser.visible = false;
    this.updateShells(dt);
    this.moodDim = this.state === 'ult' ? 0.5 : 0; this.moodCol = 0x331208; this.moodAmt = 0.5;
  }

  // ---------------------------------------------------------------- Ōgi: Quân Đoàn Một Người · Đêm Rực Lửa
  private updateShells(dt: number) {
    void dt;
  }
  private shellStrike(at: THREE.Vector3, R: number, dmg: number, big: boolean) {
    const g = this.g, from = at.clone().add(_v.set(rnd(-10, 10), 34, rnd(-10, 10)));
    this.gx.streak(from, at.clone(), 0xffc25a, 0.09, 0.2); audio.whistle();
    g.fx.ring(at, R, HOT, 0.55, 0.06);
    this.later(0.5, () => {
      if (!this.alive && !this.ultTargets.length) return;
      this.explode(at.clone(), R, dmg, big ? 10 : 6, big ? 8 : 4, true);
      this.patches.push({ pos: this.groundPoint(at.clone()), t: 0, life: big ? 5 : 3, tick: 0 });
    });
  }
  private fxVolley(hand: 'R' | 'L', w: Weapon, target: Target | null) {
    if (w !== this.weapon) this.setWeapon(w);
    const from = this.muzzlePos(hand, w, new THREE.Vector3()), to = target ? target.center(new THREE.Vector3()).add(_v.set(this.g.combatRange(-0.25, 0.25), this.g.combatRange(-0.4, 0.5), this.g.combatRange(-0.25, 0.25))) : from.clone().addScaledVector(this.facing(_v3), 8);
    const dir = to.clone().sub(from).normalize();
    this.fireFx(w, hand, from, dir, w === 'shotgun' ? 1.8 : 0.9);
    this.gx.streak(from, to, WCOL[w] === 0xf2f0e6 ? 0xffe9b0 : WCOL[w], 0.06, 0.08);
    this.gx.hitFlesh(to, dir, AMB);
    return dir;
  }
  override startUlt() {
    const g = this.g;
    // L remains an immediate, guaranteed-target cinematic. No R rush/aim gate.
    const victim = this.cinematicTarget();
    if (g.artDirector && victim && 'char' in victim && victim.alive) {
      const auto = { ...hoalucStorm, id: 'hoaluc-l', trigger: { kind: 'field' as const, range: 1000, radius: 1000, time: 0 } };
      if (g.artDirector.start(auto, this, victim as Player)) { this.haki = 0; return; }
    }
    this.finalShell = null;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.laser.visible = false; this.showProp('none');
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0); this.fired.clear();
    if (!g.tower && !g.allyActing) g.enemyFreeze = true;
    this.ultTargets = this.foesNear(this.pos, 3.5).filter((e) => e.alive && (g.duel || this.distTo(e) < 16)).sort((a, b) => this.distTo(a) - this.distTo(b)).slice(0, 5);
    for (const e of this.ultTargets) if (e.kind !== 'boss') this.ultHold.take(e);
    const main = this.ultTargets[0];
    if (main) { const d = this.dirTo(main); this.yaw = Math.atan2(d.x, d.z); }
    this.ammo = { pistol: 12, rifle: 30, shotgun: 6 }; this.setWeapon('pistol');
    g.callout(...ULTIMATES.hoaluc, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Quân đoàn một người. Đêm rực lửa');
    g.cineShot('hl_ult', this);
    g.say2(this, 'Đây là tọa độ của mày. Pháo kích, bắt đầu.');
    audio.gong(); audio.radio(); g.flash(0.4);
    g.fx.runeCircle(() => this.pos, 2.0, AMB, 5);
  }
  override updateUlt(dt: number): Pose {
    const g = this.g; this.ultT += dt; const t = this.ultT;
    const T1 = 1.1, T2 = 2.5, T3 = 3.4, T4 = 5.6, k = g.duel ? 1 : 2.4;
    const tg = this.ultTargets.filter((e) => e.alive), main = tg[0] ?? null;
    let pose: Pose = this.stance(1);
    const anchor = main ? main.pos.clone() : this.pos.clone().addScaledVector(this.facing(_v), 6);
    const pin = (lift: number) => { for (const e of tg) { const y = this.ultHold.height(e); if (y == null) continue; e.pos.y += (y + lift - e.pos.y) * Math.min(1, 7 * dt); e.grounded = false; e.rig.setTarget(POSE_PINNED); } };
    const deal = (e: Target, dmg: number, kb: number, up: number, react: React, sfx: 'light' | 'heavy' | 'huge') => this.strike(e, dmg * (e.kind === 'boss' ? k * 1.1 : k), kb, up, react, this.dirTo(e).clone(), sfx, 0.012, 0.15, true);
    if (t < T1) {
      // I: flare — a signal shot arcs into the sky; the arena goes dark and red
      pose = HL_FLARE;
      if (!this.fired.has('u0') && t > 0.3) {
        this.fired.add('u0'); audio.missileLaunch(); audio.radio(); g.slowmo(0.35, 0.5); g.post.impactFrame(0.05, HOT);
        const from = this.muzzlePos('R', 'pistol', new THREE.Vector3()); this.fireFx('pistol', 'R', from, _v.set(0, 1, 0), 1.0);
        const top = this.pos.clone().setY(15); this.gx.streak(from, top, 0xff5a3a, 0.16, 0.5); g.fx.light(top, 0xff4a2a, 90, 1.6, 40); g.fx.star(top, 0xff6a4a, 8, 0.8, 6);
        for (let i = 0; i < 24; i++) g.fx.glow.spawn(top.x, top.y, top.z, rnd(-3, 3), rnd(-4, 0), rnd(-3, 3), rnd(0.8, 1.8), rnd(0.1, 0.22), 0xff5a3a, 1, 1, { kind: P_EMBER, hdr: 3 });
        g.fx.ring(anchor, 8, HOT, 0.9, 0.08); g.fx.ring(anchor, 5, AMB, 0.8, 0.1);
      }
      for (const e of tg) { const d = this.dirTo(e); void d; }
      g.shake(0.04 + t * 0.1);
    } else if (t < T2) {
      // II: hail — akimbo pistols, a round every 45 ms from alternating hands
      pose = merge(torso(Math.sin(t * 9) * 0.4, 0.3), L_FWD, A_AKIMBO_R, { armR: [-1.52, 0.2 + Math.sin(t * 17) * 0.1, -0.2], armL: [-1.45, -0.2 + Math.cos(t * 17) * 0.1, 0.3] });
      if (!this.offOn) this.setOff(true);
      const i = Math.floor((t - T1) / 0.045);
      if (i >= this.ultIdx && i < 31) {
        this.ultIdx = i + 1;
        for (const e of tg) { deal(e, 1.0, 0.1, 0, 'light', 'light'); }
        this.fxVolley(i % 2 ? 'L' : 'R', 'pistol', main);
      }
      pin(0.15 + Math.sin(t * 30) * 0.03); for (const e of tg) e.rig.body.rotation.z = Math.sin(t * 50) * 0.1;
    } else if (t < T3) {
      // III: shotgun — three volleys with a pump between; each lifts the pinned foe
      pose = merge(torso(0, 0.3), L_BRACE, A_SHOT);
      if (this.offOn) this.setOff(false);
      if (this.weapon !== 'shotgun') this.setWeapon('shotgun');
      for (let n = 0; n < 3; n++) if (t >= T2 + 0.1 + n * 0.32 && !this.fired.has('s' + n)) {
        this.fired.add('s' + n);
        for (const e of tg) deal(e, 5, 0.1, 0, 'heavy', 'heavy');
        for (let q = 0; q < 6; q++) this.fxVolley('R', 'shotgun', main);
        this.ammo.shotgun = 6; this.later(0.16, () => this.pumpAction()); g.shake(0.5); g.post.shockAt(anchor.clone().setY(anchor.y + 1.3), 0.7, 1.3, 0.4);
      }
      pin(0.5 + Math.min(2, (t - T2) * 1.5));
    } else if (t < T4) {
      // IV: radio — "pháo kích". Shells whistle in around the pinned foe; the last one lands directly on it.
      pose = merge(torso(0.2, 0.0), L_BRACE, { armR: [-2.0, 0.6, -0.2], elbowR: [-1.9, 0, 0], armL: [-1.0, -0.4, 0.3], elbowL: [-1.2, 0, 0] });
      if (!this.fired.has('u3')) { this.fired.add('u3'); g.cineShot('hl_ultEnd', this); audio.radio(); g.slowmo(0.4, 0.5); g.callout('PHÁO KÍCH!', 'Tọa độ đã khóa — thả đạn', 'ult', this === g.player ? 'p' : 'b'); g.damageNumber(anchor.clone().setY(anchor.y + 2.6), 0, 'info', 'TỌA ĐỘ ĐÃ KHÓA'); }
      for (let n = 0; n < 8; n++) if (t >= T3 + 0.25 + n * 0.17 && !this.fired.has('sh' + n)) {
        this.fired.add('sh' + n);
        const a = (n / 8) * 6.28 + this.g.combatRange(0, 0.6), r = 3.2 + (n % 3) * 1.6, at = this.groundPoint(anchor.clone().add(_v.set(Math.cos(a) * r, 0, Math.sin(a) * r)));
        this.shellStrike(at, 3.0, 2.4 * k, false);
      }
      if (t >= T3 + 1.75 && !this.fired.has('fin')) {
        this.fired.add('fin'); if (!g.allyActing) g.enemyFreeze = false;
        for (const e of tg) this.ultHold.release(e);
        const at = this.groundPoint(anchor.clone());
        this.finalShell = { at, t };
        this.gx.streak(at.clone().setY(40), at.clone(), WH, 0.35, 0.3); audio.whistle();
        g.fx.ring(at, 5, WH, 0.5, 0.06); g.flash(0.5);
        this.later(0.45, () => {
          this.explode(at.clone(), 5.8, 14 * (g.duel ? 1 : 2.4), 12, 10, true);
          for (const e of tg) if (e.kind === 'boss') this.strike(e, 160, 8, 6, 'launch', this.dirTo(e).clone(), 'huge', 0.1, 0.8, true);
          g.fx.pillar(at.clone().setY(this.ultBaseY), HOT, 1.1, 2.2, 22); g.fx.pillar(at.clone().setY(this.ultBaseY), AMB, 1.3, 3.2, 20);
          g.flash(1); g.slowmo(0.2, 0.9); audio.thunder(); g.shake(1.5); g.post.impactFrame(0.1, WH);
          for (let q = 0; q < 6; q++) this.patches.push({ pos: this.groundPoint(at.clone().add(_v.set(this.g.combatRange(-4, 4), 0, this.g.combatRange(-4, 4)))), t: 0, life: 5, tick: 0 });
          g.world.tint(at.x, at.z, 9, 0x0c0806, 1, 0.01);
        });
      }
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear(); this.ultTargets = []; this.ultHold.clear(); this.finalShell = null; this.setOff(false); this.setWeapon('pistol', false);
    }
    return pose;
  }
}
void L_BRACE; void HL_CHAINS; void A_AKIMBO_WIDE; void burn; void HL_SLIDE_POSE; void P_STREAK;
