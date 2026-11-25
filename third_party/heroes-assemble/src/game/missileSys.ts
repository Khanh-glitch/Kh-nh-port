import * as THREE from 'three';
import type { Player, Target } from './player';
import { P_EMBER, P_STREAK, rnd } from './fx';
import { burn } from './fighterUtil';
import { audio } from './audio';

/**
 * The Missile President's ordnance. Every missile is a real body with its own physics, so each kind behaves differently:
 *  rocket  — straight, fast.          arc   — ballistic lob that lands where the foe *was going*.
 *  homing  — leaves in a curved loop ("bay vòng"), then locks and steers with a limited turn rate (it can be out-turned / dodged).
 *  carrier — climbs, splits at apex into warheads that rain on a telegraphed footprint.     sky — falls from the heavens on a marker.
 *  mines   — proximity traps.   zones — napalm that burns without staggering, forcing the foe to move.
 */
const BOX = new THREE.BoxGeometry(1, 1, 1);
const lam = (c: number) => new THREE.MeshLambertMaterial({ color: c });
const M_BODY = lam(0xefe9dc), M_RED = lam(0xc4182a), M_NOSE = lam(0x2a2f3a), M_NAVY = lam(0x14284e), M_GOLD = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf0c040).multiplyScalar(1.4) });
const M_FLAME = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(2.2), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
const Z = new THREE.Vector3(0, 0, 1);
const G = 22;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();

export function missileMesh(size = 1): THREE.Group {
  const g = new THREE.Group();
  const part = (m: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number) => { const me = new THREE.Mesh(BOX, m); me.scale.set(sx * size, sy * size, sz * size); me.position.set(x * size, y * size, z * size); g.add(me); return me; };
  part(M_BODY, 0.16, 0.16, 0.7, 0, 0, 0); part(M_RED, 0.17, 0.17, 0.12, 0, 0, 0.14); part(M_NOSE, 0.12, 0.12, 0.2, 0, 0, 0.42); part(M_NOSE, 0.07, 0.07, 0.12, 0, 0, 0.55);
  part(M_NAVY, 0.36, 0.025, 0.16, 0, 0, -0.28); part(M_NAVY, 0.025, 0.36, 0.16, 0, 0, -0.28); part(M_GOLD, 0.035, 0.035, 0.035, 0.09, 0, 0.1);
  g.userData.flame = part(M_FLAME, 0.12, 0.12, 0.55, 0, 0, -0.62);
  return g;
}

export function missileMineMesh() {
  const mesh = new THREE.Group();
  const part = (m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(BOX, m); me.scale.set(sx, sy, sz); me.position.set(x, y, z); mesh.add(me); return me; };
  part(lam(0x39432b), 0.8, 0.16, 0.8); part(lam(0x4d5a3a), 0.6, 0.1, 0.6, 0, 0.12, 0); part(M_GOLD, 0.12, 0.05, 0.12, 0, 0.19, 0);
  const lamp = part(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a1a).multiplyScalar(2) }), 0.1, 0.06, 0.1, 0.2, 0.17, 0.2); lamp.name = 'lamp';
  return mesh;
}

type Kind = 'rocket' | 'arc' | 'homing' | 'carrier' | 'sky';
interface Missile {
  kind: Kind; mesh: THREE.Group; pos: THREE.Vector3; vel: THREE.Vector3; t: number; life: number; dmg: number; target: Target | null;
  curl: number; lock: number; size: number; pierce: boolean; napalm: boolean; land: THREE.Vector3 | null; seed: number; speed: number;
  n: number; fly: number; scatter: number; done: boolean; boom: number;
}
export interface Zone { pos: THREE.Vector3; r: number; t: number; life: number; tick: number; dmg: number }
export interface Mine { pos: THREE.Vector3; mesh: THREE.Group; t: number; life: number; trig: number; done: boolean }
export interface BlastOpts { size: number; r: number; dmg: number; kb: number; up: number; react?: 'light' | 'heavy' | 'knock' | 'launch'; napalm?: boolean; pierce?: boolean; label?: string; zoneDmg?: number }

export class MissileSys {
  list: Missile[] = []; zones: Zone[] = []; mines: Mine[] = []; pending: { t: number; fn: () => void }[] = [];
  onHit?: (e: Target, d: number) => void;
  constructor(public o: Player) {}
  private get g() { return this.o.g; }

  // ------------------------------------------------------------------ launchers
  private add(kind: Kind, from: THREE.Vector3, vel: THREE.Vector3, p: Partial<Missile> & { dmg: number; life: number }) {
    const size = p.size ?? 1, mesh = missileMesh(size);
    mesh.position.copy(from); this.g.fx.scene.add(mesh);
    const m: Missile = { kind, mesh, pos: from.clone(), vel: vel.clone(), t: 0, target: null, curl: 0, lock: 0, size, pierce: false, napalm: false, land: null, seed: this.g.combatRandom() * 10, speed: vel.length(), n: 0, fly: 1, scatter: 0, done: false, boom: 1, ...p };
    this.list.push(m);
    this.g.fx.duelVisual(mesh, ['rocket', size]); this.g.fx.duelLaunch(from);
    this.g.fx.sparks(from, 6, 0xffc060, 6, 0.05); this.g.fx.smoke(from, 3, 0xd8d8e0, 1.2, 0.2); this.g.fx.light(from, 0xffa040, 12, 0.12, 6);
    return m;
  }
  rocket(from: THREE.Vector3, dir: THREE.Vector3, o: { speed?: number; dmg: number; pierce?: boolean; size?: number }) {
    audio.missileLaunch();
    const sp = o.speed ?? 26;
    return this.add('rocket', from, dir.clone().normalize().multiplyScalar(sp), { dmg: o.dmg, life: 1.5, size: o.size ?? 0.9, pierce: o.pierce });
  }
  /** ballistic lob: lands exactly on `to` after `fly` seconds */
  arc(from: THREE.Vector3, to: THREE.Vector3, o: { fly: number; dmg: number; napalm?: boolean; size?: number; marker?: boolean }) {
    audio.missileLaunch();
    const v = new THREE.Vector3((to.x - from.x) / o.fly, (to.y - from.y) / o.fly + 0.5 * G * o.fly, (to.z - from.z) / o.fly);
    if (o.marker !== false) this.marker(to, 2.4, o.fly, 0xff5a2a);
    return this.add('arc', from, v, { dmg: o.dmg, life: o.fly + 0.6, size: o.size ?? 1.15, napalm: o.napalm, land: to.clone() });
  }
  homing(from: THREE.Vector3, dir0: THREE.Vector3, target: Target | null, o: { dmg: number; curl: number; lock: number; speed?: number; size?: number }) {
    audio.missileLaunch();
    return this.add('homing', from, dir0.clone().normalize().multiplyScalar(11), { dmg: o.dmg, life: 3.4, curl: o.curl, lock: o.lock, target, size: o.size ?? 0.85, speed: o.speed ?? 23 });
  }
  /** a carrier that splits at its apex into `n` warheads over a marked footprint around `to` */
  mirv(from: THREE.Vector3, to: THREE.Vector3, o: { n: number; dmg: number; fly: number }) {
    audio.missileLaunch();
    const apexY = from.y + 12, up = new THREE.Vector3((to.x - from.x) * 0.45 / 0.55, 0, (to.z - from.z) * 0.45 / 0.55);
    up.y = 22;
    return this.add('carrier', from, up, { dmg: o.dmg, life: 1.4, size: 1.5, n: o.n, fly: o.fly, land: to.clone(), scatter: apexY, boom: 0.55 });
  }
  /** a bomb that falls from the sky onto a telegraphed circle */
  sky(P: THREE.Vector3, o: { delay: number; dmg: number; r?: number; size?: number; napalm?: boolean; kb?: number; up?: number; label?: string; show?: boolean; fall?: number; h?: number }) {
    if (o.show !== false) this.marker(P, o.r ?? 2.6, o.delay + 0.2, 0xff3a2a);
    const fall = o.fall ?? 0.32, H = o.h ?? 20;
    this.pending.push({ t: Math.max(0, o.delay - fall), fn: () => {
      const from = P.clone().setY(P.y + H);
      const m = this.add('sky', from, new THREE.Vector3(0, -H / fall, 0), { dmg: o.dmg, life: fall + 0.4, size: o.size ?? 1.4, napalm: o.napalm, land: P.clone() });
      m.boom = o.r ?? 2.6; m.n = o.kb ?? 5; m.fly = o.up ?? 4; m.scatter = o.size ?? 1.4;
      if (o.label) (m as unknown as { label: string }).label = o.label;
    } });
  }
  mine(P: THREE.Vector3, life = 14) {
    const mesh = missileMineMesh();
    mesh.position.copy(P).setY(P.y + 0.1); this.g.fx.scene.add(mesh);
    this.mines.push({ pos: P.clone(), mesh, t: 0, life, trig: -1, done: false });
    this.g.fx.duelVisual(mesh, ['mine'], () => mesh.getObjectByName('lamp')?.visible ? 1 : 0);
    this.g.fx.dustPuff(P, 5, 0x6a5a48, 0.6);
  }
  at(sec: number, fn: () => void) { this.pending.push({ t: sec, fn }); }

  // ------------------------------------------------------------------ visuals
  /** flat danger footprint: a pulsing ring + disc on the floor */
  marker(P: THREE.Vector3, r: number, life: number, col = 0xff4a2a) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.8), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.88, r, 44), mat); ring.rotation.x = -Math.PI / 2;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 36), mat.clone()); disc.rotation.x = -Math.PI / 2; (disc.material as THREE.MeshBasicMaterial).opacity = 0.12;
    const cross = new THREE.Mesh(new THREE.RingGeometry(r * 0.22, r * 0.28, 4), mat.clone()); cross.rotation.x = -Math.PI / 2; cross.rotation.z = Math.PI / 4;
    g.add(ring, disc, cross); g.position.set(P.x, P.y + 0.07, P.z); ring.renderOrder = cross.renderOrder = disc.renderOrder = 3;
    this.g.fx.duelVisual(g, ['danger', col, r], () => mat.opacity);
    this.g.fx.addTimed(g, life, (k) => {
      const age = 1 - k, blink = 0.5 + 0.5 * Math.sin(age * life * 18);
      mat.opacity = 0.35 + 0.5 * blink; (disc.material as THREE.MeshBasicMaterial).opacity = 0.06 + 0.2 * age; (cross.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.5 * blink;
      const s = 1 + (1 - age) * 0.25; g.scale.set(s, 1, s); cross.rotation.z = Math.PI / 4 + age * 3;
    });
  }
  /** locking reticle that tracks a target and snaps tight: yellow → red, with a beep per stage */
  reticle(getPos: () => THREE.Vector3, life: number, col = 0xffd23a) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
    const geo = BOX.clone();
    for (let i = 0; i < 4; i++) {
      const sx = i % 2 ? 1 : -1, sy = i < 2 ? 1 : -1;
      const h = new THREE.Mesh(geo, mat); h.scale.set(0.42, 0.07, 0.05); h.position.set(sx * 0.7, sy * 0.85, 0);
      const v = new THREE.Mesh(geo, mat); v.scale.set(0.07, 0.42, 0.05); v.position.set(sx * 0.88, sy * 0.67, 0);
      g.add(h, v);
    }
    const dot = new THREE.Mesh(geo, mat); dot.scale.setScalar(0.12); g.add(dot);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.02, 32), mat); g.add(ring);
    g.children.forEach((c) => (c.renderOrder = 9));
    this.g.fx.duelVisual(g, ['reticle', col], () => mat.opacity);
    this.g.fx.addTimed(g, life, (k) => {
      const age = 1 - k, lockK = Math.min(1, age * 1.6);
      g.position.copy(getPos()); g.position.y += 1.2;
      const s = 2.4 - 1.4 * lockK * lockK; g.scale.setScalar(s);
      g.rotation.z = (1 - lockK) * 2.2;
      if (this.g.camera) g.quaternion.copy(this.g.camera.quaternion).multiply(_q.setFromAxisAngle(Z, (1 - lockK) * 2.2));
      mat.color.set(lockK > 0.95 ? 0xff2a1a : col).multiplyScalar(lockK > 0.95 ? 2.8 : 1.9);
      mat.opacity = 0.55 + 0.45 * (Math.sin(age * life * 22) > 0 ? 1 : 0.4);
    }, 0, true);
  }

  explode(P: THREE.Vector3, b: BlastOpts) {
    const g = this.g, fx = g.fx, o = this.o, size = b.size;
    // fireball: an additive core + hot shell that expands and fades
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd890).multiplyScalar(2.2), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    core.position.copy(P); core.renderOrder = 5;
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a1a).multiplyScalar(1.5), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    shell.position.copy(P); shell.renderOrder = 4;
    fx.duelVisual(core, ['fireball', 0xffd890], () => core.material.opacity);
    fx.duelVisual(shell, ['fireball', 0xff5a1a], () => shell.material.opacity);
    const life = 0.3 + size * 0.1;
    fx.addTimed(core, life, (k) => { const a = 1 - k, s = (0.5 + size * 0.7) * (0.3 + 0.7 * (1 - Math.pow(1 - a, 3))); core.scale.setScalar(s); (core.material as THREE.MeshBasicMaterial).opacity = Math.pow(k, 1.4); });
    fx.addTimed(shell, life * 1.5, (k) => { const a = 1 - k, s = (0.8 + size * 1.1) * (0.3 + 0.7 * (1 - Math.pow(1 - a, 2.4))); shell.scale.setScalar(s); (shell.material as THREE.MeshBasicMaterial).opacity = 0.6 * k; });
    fx.star(P, 0xffd36a, 2 + size * 1.6, 0.14, 4, 0xffffff); fx.sphereBurst(P, 1.6 + size * 1.5, 0xffa040, 0.22, 1.7);
    fx.sparks(P, Math.round(10 + size * 12), 0xffc890, 10 + size * 3, 0.07);
    for (let i = 0; i < 6 + size * 8; i++) { _v.set(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).normalize(); fx.glow.spawn(P.x, P.y, P.z, _v.x * 6, _v.y * 6 + 1, _v.z * 6, rnd(0.4, 0.9), rnd(0.05, 0.1), i % 2 ? 0xff6a20 : 0xffc060, 8, 1.4, { kind: P_EMBER, hdr: 2.4 }); }
    for (let i = 0; i < 5 + size * 6; i++) { _v.set(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).normalize(); fx.dust.spawn(P.x, P.y, P.z, _v.x * 3, _v.y * 3 + 1.5, _v.z * 3, rnd(0.7, 1.3), rnd(0.14, 0.26), i % 3 ? 0x2a2630 : 0x6a6a78, 1.2, 1.2); }
    fx.light(P, 0xff8a3a, 22 + size * 22, 0.28, 8 + size * 5);
    if (P.y < 2.6) { const f = P.clone().setY(this.o.floorAt(P)); fx.ring(f, 2 + size * 1.8, 0xff7a2a, 0.35); fx.scorch(f, 0.9 + size * 0.6, 0xff6a20); fx.debris(f, Math.round(4 + size * 5), 0x4a4038); g.world.deform(f.x, f.z, 1.2 + size * 0.8, 0.25 + size * 0.15, 3, 'dent'); }
    if (size >= 1.5) { g.post.shockAt(P.clone(), 0.5 + size * 0.3, 1.2, 0.45); g.world.blast(P, 4 + size * 3, 4 + size * 3); fx.blast(P, 5 + size * 3, 6 + size * 4); }
    audio.explode?.(); g.shake(0.1 + 0.12 * size);
    // A destroyed deployable can make a harmless explosion.
    if (b.dmg > 0) for (const e of o.foesNear(P, 4)) {
      if (!e.alive) continue;
      const dx = e.pos.x - P.x, dz = e.pos.z - P.z, d = Math.hypot(dx, dz) - e.radius;
      if (d > b.r || Math.abs(e.pos.y + 1 - P.y) > b.r + 1.2) continue;
      const dir = _w.set(dx, 0, dz); if (dir.lengthSq() < 1e-4) dir.copy(o.facing()); dir.normalize();
      const fall = 1 - 0.4 * Math.max(0, d) / b.r;
      o.piercing = !!b.pierce;
      const ok = o.strike(e, Math.max(1, Math.round(b.dmg * fall)), b.kb, b.up, b.react ?? (b.dmg >= 10 ? 'knock' : 'heavy'), dir.clone(), size >= 2 ? 'huge' : 'heavy', size >= 2 ? 0.1 : 0.04, 0.2 + size * 0.1, true);
      o.piercing = false;
      if (ok) { this.onHit?.(e, b.dmg); if (b.label) g.damageNumber(e.pos.clone().setY(e.pos.y + 2.6), 0, 'info', b.label); }
    }
    if (b.napalm) this.zones.push({ pos: P.clone().setY(this.o.floorAt(P)), r: 1.9 + size * 0.5, t: 0, life: 2.6, tick: 0, dmg: b.zoneDmg ?? 3 });
  }

  // ------------------------------------------------------------------ simulation
  update(dt: number) {
    if (dt <= 0) return;
    const g = this.g, o = this.o;
    for (let i = this.pending.length - 1; i >= 0; i--) { const p = this.pending[i]; p.t -= dt; if (p.t <= 0) { this.pending.splice(i, 1); p.fn(); } }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i];
      m.t += dt;
      const tgt = m.target && m.target.alive ? m.target : null;
      if (m.kind === 'rocket') { m.pos.addScaledVector(m.vel, dt); }
      else if (m.kind === 'arc') { m.vel.y -= G * dt; m.pos.addScaledVector(m.vel, dt); }
      else if (m.kind === 'sky') { m.pos.addScaledVector(m.vel, dt); }
      else if (m.kind === 'carrier') {
        m.vel.y -= 6 * dt; m.pos.addScaledVector(m.vel, dt);
        if (m.t >= m.boom || m.vel.y < 4) { this.split(m); m.done = true; }
      } else if (m.kind === 'homing') {
        if (m.t < m.lock || !tgt) {
          // curved loop-out: the heading rotates about Y while the nose lifts, so it swings wide before it commits
          const sgn = m.seed > 5 ? 1 : -1, sp = Math.min(m.speed, 11 + m.t * 18);
          const ang = m.curl * dt * 5 * sgn; _u.copy(m.vel).applyAxisAngle(THREE.Object3D.DEFAULT_UP, ang); m.vel.copy(_u).setLength(sp); m.vel.y += (m.t < m.lock * 0.6 ? 6 : -3) * dt;
          if (!tgt) m.vel.y -= 8 * dt;
        } else {
          const want = tgt.center(_w).sub(m.pos).normalize().multiplyScalar(m.speed);
          const turn = Math.min(1, (2.8 + (m.t - m.lock) * 2.2) * dt);
          m.vel.lerp(want, turn); m.vel.setLength(Math.min(m.speed, m.vel.length() + 18 * dt));
          m.vel.x += Math.sin(m.t * 13 + m.seed) * 0.7; m.vel.z += Math.cos(m.t * 11 + m.seed) * 0.7;
        }
        m.pos.addScaledVector(m.vel, dt);
      }
      m.mesh.position.copy(m.pos);
      if (m.vel.lengthSq() > 0.01) m.mesh.quaternion.setFromUnitVectors(Z, _v.copy(m.vel).normalize());
      const flame = m.mesh.userData.flame as THREE.Mesh | undefined;
      if (flame) flame.scale.z = (0.4 + Math.random() * 0.35) * m.size;
      // engine smoke + flame streak
      const back = _v.copy(m.vel).normalize().multiplyScalar(-0.5 * m.size);
      g.fx.dust.spawn(m.pos.x + back.x, m.pos.y + back.y, m.pos.z + back.z, rnd(-0.5, 0.5), rnd(0.1, 0.7), rnd(-0.5, 0.5), rnd(0.5, 0.9), rnd(0.1, 0.2) * m.size + 0.05, Math.random() < 0.6 ? 0xdedee6 : 0x9a9aa8, -0.15, 1.3);
      g.fx.glow.spawn(m.pos.x + back.x, m.pos.y + back.y, m.pos.z + back.z, back.x * 3, back.y * 3, back.z * 3, rnd(0.08, 0.16), 0.06 * m.size, 0xffa040, 0, 2, { kind: P_STREAK, hdr: 2.5 });
      // contact
      let boom = false;
      const floor = o.floorAt(m.pos);
      if (m.kind === 'rocket' || m.kind === 'homing') {
        for (const e of o.foes) {
          if (!e.alive || e.state === 'ult') continue;
          if (Math.hypot(e.pos.x - m.pos.x, e.pos.z - m.pos.z) < e.radius + 0.75 && m.pos.y > e.pos.y - 0.3 && m.pos.y < e.pos.y + e.height + 0.3) { boom = true; break; }
        }
      }
      if (m.kind === 'arc') for (const e of o.foes) { if (e.alive && e.state !== 'ult' && m.t > 0.2 && Math.hypot(e.pos.x - m.pos.x, e.pos.z - m.pos.z) < e.radius + 0.7 && Math.abs(m.pos.y - e.pos.y - 1) < 1.2) boom = true; }
      if (!m.done && (boom || m.pos.y < floor + 0.15 || m.t > m.life || (!g.tower && Math.hypot(m.pos.x, m.pos.z) > g.world.limit + 1.5))) {
        if (m.pos.y < floor + 0.15) m.pos.y = floor + 0.2;
        if (m.kind === 'sky') {
          const lbl = (m as unknown as { label?: string }).label;
          this.explode(m.pos, { size: m.scatter, r: m.boom, dmg: m.dmg, kb: m.n, up: m.fly, napalm: m.napalm, pierce: true, label: lbl, react: 'knock' });
        } else if (m.kind === 'carrier') this.split(m);
        else if (m.kind === 'rocket') this.explode(m.pos, { size: m.size * 0.9, r: 2.0, dmg: m.dmg, kb: 4, up: 2, pierce: m.pierce, react: 'heavy' });
        else if (m.kind === 'homing') this.explode(m.pos, { size: 1.1, r: 2.2, dmg: m.dmg, kb: 4, up: 2.5, react: 'heavy' });
        else this.explode(m.pos, { size: 1.7, r: 2.9, dmg: m.dmg, kb: 7, up: 5, napalm: m.napalm, react: 'knock' });
        m.done = true;
      }
      if (m.done) { m.mesh.removeFromParent(); this.list.splice(i, 1); }
    }
    // mines
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mn = this.mines[i]; mn.t += dt;
      const lamp = mn.mesh.getObjectByName('lamp') as THREE.Mesh | undefined;
      if (lamp) lamp.visible = mn.t < 0.8 ? Math.sin(mn.t * 30) > 0 : Math.sin(mn.t * 6) > -0.3;
      if (mn.trig < 0 && mn.t > 0.8) {
        for (const e of o.foes) if (e.alive && e.state !== 'ult' && Math.hypot(e.pos.x - mn.pos.x, e.pos.z - mn.pos.z) < 1.9 + e.radius * 0.5 && e.pos.y - mn.pos.y < 1.3) { mn.trig = 0; audio.lockOn(); break; }
      }
      if (mn.trig >= 0) {
        mn.trig += dt; mn.mesh.position.y = mn.pos.y + 0.1 + Math.sin(Math.min(1, mn.trig / 0.22) * Math.PI * 0.5) * 1.4; mn.mesh.rotation.y += dt * 20;
        if (mn.trig > 0.22) { this.explode(mn.mesh.position, { size: 1.7, r: 3.1, dmg: 14, kb: 6, up: 8, react: 'knock', label: 'DẪM MÌN!', napalm: true }); mn.done = true; }
      }
      if (mn.t > mn.life) mn.done = true;
      if (mn.done) { mn.mesh.removeFromParent(); this.mines.splice(i, 1); }
    }
    // napalm
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]; z.t += dt; z.tick -= dt;
      if (Math.random() < dt * 34) { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * z.r; g.fx.glow.spawn(z.pos.x + Math.cos(a) * r, z.pos.y + 0.1, z.pos.z + Math.sin(a) * r, rnd(-0.3, 0.3), rnd(1.5, 3.2), rnd(-0.3, 0.3), rnd(0.4, 0.8), rnd(0.07, 0.13), Math.random() < 0.5 ? 0xff7a20 : 0xffc040, -1, 1, { kind: P_EMBER, hdr: 2.6 }); }
      if (Math.random() < dt * 8) g.fx.dust.spawn(z.pos.x + rnd(-z.r, z.r) * 0.7, z.pos.y + 0.3, z.pos.z + rnd(-z.r, z.r) * 0.7, 0, rnd(1, 2), 0, rnd(0.8, 1.3), rnd(0.15, 0.25), 0x2a2630, -0.2, 1);
      if (z.tick <= 0) {
        z.tick = 0.45;
        for (const e of o.foes) if (e.alive && Math.hypot(e.pos.x - z.pos.x, e.pos.z - z.pos.z) < z.r + e.radius * 0.6 && e.pos.y - z.pos.y < 1.3) burn(g, o, e, z.dmg, _w.set(e.pos.x - z.pos.x, 0, e.pos.z - z.pos.z).normalize(), 'CHÁY');
      }
      if (z.t >= z.life) this.zones.splice(i, 1);
    }
  }
  private split(m: Missile) {
    const g = this.g, P = m.pos.clone(), to = m.land ?? P;
    g.fx.star(P, 0xffe28a, 3.4, 0.2, 6, 0xffffff); g.fx.ring(P, 2.6, 0xffd36a, 0.3, 0, true); g.fx.sparks(P, 18, 0xffe0a0, 9, 0.06); g.fx.light(P, 0xffd36a, 28, 0.2, 10); audio.explode?.();
    g.callout('ĐẦU ĐẠN TÁCH!', `${m.n} đầu đạn trút xuống vùng khóa`, 'skill', this.o === g.player ? 'p' : 'b');
    for (let k = 0; k < m.n; k++) {
      const a = (k / m.n) * Math.PI * 2 + this.g.combatRange(-0.3, 0.3), r = k === 0 ? 0.4 : this.g.combatRange(2.2, 4.8);
      const land = new THREE.Vector3(to.x + Math.cos(a) * r, this.o.floorAt(to), to.z + Math.sin(a) * r);
      const fly = 0.7 + k * 0.1 + this.g.combatRange(0, 0.1);
      this.arc(P.clone().add(new THREE.Vector3(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4)), land, { fly, dmg: m.dmg, napalm: k % 2 === 0, size: 0.9 });
    }
  }
  clear() {
    for (const m of this.list) m.mesh.removeFromParent();
    for (const mn of this.mines) mn.mesh.removeFromParent();
    this.list.length = this.mines.length = this.zones.length = this.pending.length = 0;
  }
  /** seconds until the nearest incoming ordnance reaches `px` (AI + perfect-dodge) */
  threat(px: THREE.Vector3): number {
    let best = Infinity;
    for (const m of this.list) {
      if (m.land && Math.hypot(px.x - m.land.x, px.z - m.land.z) < 3.2) best = Math.min(best, Math.max(0.05, m.life - m.t - 0.4));
      else if (m.kind === 'rocket' || m.kind === 'homing') {
        _u.set(px.x - m.pos.x, 0, px.z - m.pos.z); const d = _u.length(), sp = Math.max(8, m.vel.length());
        const dir = _v.copy(m.vel).setY(0).normalize();
        if (d > 0.1 && _u.dot(dir) / d > 0.6 && (m.kind === 'homing' ? m.t > m.lock * 0.5 : Math.abs(_u.x * dir.z - _u.z * dir.x) < 1.6)) best = Math.min(best, d / sp);
      }
    }
    for (const mn of this.mines) if (mn.trig >= 0) best = Math.min(best, Math.max(0.05, 0.22 - mn.trig));
    return best;
  }
}
const _q = new THREE.Quaternion();
