import * as THREE from 'three';
import type { Player, Target } from '../player';
import type { Action } from '../input';
import type { FighterAI } from '../ai';
import type { Enemy } from '../enemy';
import { toonGrad } from '../rig';
import { soldierGeos, mergeBoxes, B, glowMat, type SoldierStyle } from './voxel';
import type { Alien } from './aliens';
import type { WarCampaign } from './campaign';
import type { Friendly } from './types';
import { audio } from '../audio';

class VInput {
  pressed: Action[] = [];
  released: Action[] = [];
  held: Record<Action, boolean> = { atk: false, skl: false, dodge: false, jump: false, ult: false };
  axis() { return { x: 0, y: 0 }; }
}

/**
 * Drives one of the roster fighters as an allied hero. It uses the exact same input pipe as a human
 * (virtual key presses), so every hero fights with its real moveset, combos and mechanics.
 */
export class AllyAI implements FighterAI {
  inp = new VInput();
  wish = new THREE.Vector3();
  insightText = 'Đồng minh';
  me: Player; war: WarCampaign;
  tgt: Target | null = null;
  private thinkT = 0; private atkT = 0; private sklT = 1.5 + Math.random() * 2; private dodgeCd = 0; private jumpCd = 2;
  private holdA = 0; private holdS = 0; private strafe = Math.random() < 0.5 ? 1 : -1;
  constructor(me: Player, war: WarCampaign) { this.me = me; this.war = war; }
  leadFor(_speed: number) { return 0; }
  reset() { this.inp.pressed.length = 0; this.inp.released.length = 0; (Object.keys(this.inp.held) as Action[]).forEach((k) => (this.inp.held[k] = false)); }
  private press(a: Action, hold = 0.06) {
    if (this.me.char === 'imu') hold = Math.min(hold, 0.06); this.inp.pressed.push(a); this.inp.held[a] = true; if (a === 'atk') this.holdA = hold; else if (a === 'skl') this.holdS = hold; else this.inp.held[a] = false; }
  update(dt: number) {
    const inp = this.inp;
    inp.pressed.length = 0; inp.released.length = 0;
    if (inp.held.atk) { this.holdA -= dt; if (this.holdA <= 0) { inp.held.atk = false; inp.released.push('atk'); } }
    if (inp.held.skl) { this.holdS -= dt; if (this.holdS <= 0) { inp.held.skl = false; inp.released.push('skl'); } }
    const me = this.me, g = this.war.g;
    this.dodgeCd -= dt; this.jumpCd -= dt; this.atkT -= dt; this.sklT -= dt; this.thinkT -= dt;
    if (me.state === 'dead' || me.frozen) { this.wish.set(0, 0, 0); return; }
    if (this.thinkT <= 0) { this.thinkT = 0.3 + Math.random() * 0.3; this.tgt = this.war.allyTarget(me); if (Math.random() < 0.2) this.strafe *= -1; }
    const low = me.hp < me.maxHp * 0.28;
    const t = this.tgt;
    if (!t || !t.alive || low) {
      const anchor = low ? this.war.safePoint(me) : g.player.pos;
      const dx = anchor.x - me.pos.x, dz = anchor.z - me.pos.z, d = Math.hypot(dx, dz);
      if (d > (low ? 2 : 7)) this.wish.set(dx / d, 0, dz / d); else this.wish.set(0, 0, 0);
      return;
    }
    const dx = t.pos.x - me.pos.x, dz = t.pos.z - me.pos.z;
    const dist = Math.max(0, Math.hypot(dx, dz) - t.radius);
    const dir = new THREE.Vector3(dx, 0, dz).normalize();
    // evade telegraphed attacks
    let threat = Math.min(t.threat(me.pos), g.bulletThreat(me.pos, me));
    for (const e of g.enemies) if (e !== t && e.alive && e.pos.distanceToSquared(me.pos) < 100) threat = Math.min(threat, e.threat(me.pos));
    if (threat < 0.32 && this.dodgeCd <= 0 && Math.random() < 0.8) {
      this.wish.set(-dir.z * this.strafe, 0, dir.x * this.strafe).addScaledVector(dir, -0.4).normalize();
      this.press('dodge'); this.dodgeCd = 1.1 + Math.random() * 0.8; return;
    }
    const big = t.radius > 1.2;
    const want = big ? t.radius * 0.4 + 1.6 : 1.8;
    if (dist > want + 0.8) this.wish.copy(dir).addScaledVector(new THREE.Vector3(-dir.z, 0, dir.x), this.strafe * 0.25).normalize();
    else this.wish.set(-dir.z * this.strafe * 0.3, 0, dir.x * this.strafe * 0.3);
    if (dist < 3.6 && this.atkT <= 0) { this.wish.copy(dir); this.press('atk', Math.random() < 0.07 ? 0.75 : 0.06); this.atkT = 0.2 + Math.random() * 0.22; }
    if (dist < 8 && this.sklT <= 0) {
      const r = Math.random();
      if (r < 0.45) this.wish.copy(dir); else if (r < 0.62) this.wish.copy(dir).negate(); else if (r < 0.8) this.wish.set(-dir.z, 0, dir.x);
      this.press('skl', Math.random() < 0.1 ? 0.8 : 0.06); this.sklT = 2.0 + Math.random() * 2.6;
    }
    if (t.airborne && dist < 3 && this.jumpCd <= 0 && me.grounded) { this.press('jump'); this.jumpCd = 3.5; this.atkT = 0.12; }
  }
}

/** Friendly wrapper around a Player (the human or an allied hero). */
export class FighterRef implements Friendly {
  fk: 'player' | 'hero'; p: Player; weight: number; radius = 0.5; name: string;
  constructor(p: Player, human: boolean) { this.p = p; this.fk = human ? 'player' : 'hero'; this.weight = human ? 1.25 : 1; this.name = p.displayName; }
  get pos() { return this.p.pos; }
  get alive() { return this.p.state !== 'dead' && this.p.root.visible; }
  hurt(dmg: number, dir: THREE.Vector3, big: boolean, src?: Enemy, projectile = false) {
    if (this.fk === 'hero') { dmg = Math.round(dmg * 0.55); if (this.p.hp - dmg < 1) dmg = Math.max(0, this.p.hp - 1); if (dmg <= 0) return false; }
    return this.p.takeHit(dmg, dir, big, src, 0, 0, false, projectile);
  }
}

// =====================================================================================
// SOLDIERS — instanced crowd (5 draw calls for the whole army)
// =====================================================================================
export class Soldier implements Friendly {
  fk = 'soldier' as const; radius = 0.4; weight = 0.55; name = 'Lính phòng vệ';
  pos = new THREE.Vector3(); home = new THREE.Vector3(); vel = new THREE.Vector3();
  hp = 40; yaw = Math.PI; fireT = Math.random(); tgt: Alien | null = null; scanT = Math.random() * 0.5;
  deadT = 0; fallDir = 0; recoil = 0; walk = Math.random() * 6; panicT = 0; aim = 0; idx = 0;
  get alive() { return this.hp > 0; }
  hurt(dmg: number, dir: THREE.Vector3) { if (this.hp <= 0) return false; this.hp -= dmg; this.vel.addScaledVector(dir, 3); if (this.hp <= 0) { this.deadT = 0.0001; this.fallDir = Math.atan2(dir.x, dir.z); } return true; }
}
export class SoldierCrowd {
  list: Soldier[] = [];
  cap = 72;
  body: THREE.InstancedMesh; gun: THREE.InstancedMesh; legL: THREE.InstancedMesh; legR: THREE.InstancedMesh;
  group = new THREE.Group();
  private _m = new THREE.Matrix4(); private _q = new THREE.Quaternion(); private _e = new THREE.Euler(); private _p = new THREE.Vector3(); private _s = new THREE.Vector3(1, 1, 1);
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  constructor(scene: THREE.Scene, private readonly style: SoldierStyle = 'modern') {
    const g = soldierGeos(style);
    const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad() });
    this.body = new THREE.InstancedMesh(g.body, mat, this.cap);
    this.gun = new THREE.InstancedMesh(g.gun, mat, this.cap);
    this.legL = new THREE.InstancedMesh(g.legL, mat, this.cap);
    this.legR = new THREE.InstancedMesh(g.legL, mat, this.cap);
    for (const m of [this.body, this.gun, this.legL, this.legR]) { m.frustumCulled = false; m.castShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < this.cap; i++) m.setMatrixAt(i, this.zero); this.group.add(m); }
    scene.add(this.group);
  }
  clear() { this.list = []; for (const m of [this.body, this.gun, this.legL, this.legR]) { for (let i = 0; i < this.cap; i++) m.setMatrixAt(i, this.zero); m.instanceMatrix.needsUpdate = true; } }
  add(pos: THREE.Vector3, yaw = Math.PI) {
    if (this.list.length >= this.cap) { const dead = this.list.findIndex((s) => !s.alive); if (dead < 0) return null; this.list.splice(dead, 1); }
    const s = new Soldier(); s.pos.copy(pos); s.home.copy(pos); s.yaw = yaw;
    this.list.push(s);
    return s;
  }
  get aliveCount() { let n = 0; for (const s of this.list) if (s.alive) n++; return n; }
  update(dt: number, war: WarCampaign) {
    const g = war.g;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      if (!s.alive) { s.deadT += dt; if (s.deadT > 9) this.list.splice(i, 1); continue; }
      s.panicT -= dt; s.recoil = Math.max(0, s.recoil - dt * 6);
      s.scanT -= dt;
      if (s.scanT <= 0) {
        s.scanT = 0.5 + Math.random() * 0.4;
        let best: Alien | null = null, bd = 30 * 30;
        for (const e of war.aliens) { if (!e.alive || (e.state === 'spawn' && e.pos.y > 3)) continue; const d = e.pos.distanceToSquared(s.pos); if (d < bd) { bd = d; best = e; } }
        s.tgt = best;
      }
      // movement: hold home, back off from melee threats, advance with the front when ordered
      const goal = war.advance ? s.home.clone().lerp(war.front, 0.65) : s.home;
      const to = goal.clone().sub(s.pos).setY(0);
      let mv = to.length() > 1.2 ? to.normalize() : new THREE.Vector3();
      if (s.tgt && s.tgt.pos.distanceTo(s.pos) < 4.5) mv = s.pos.clone().sub(s.tgt.pos).setY(0).normalize();
      s.vel.x += (mv.x * 3.4 - s.vel.x) * Math.min(1, dt * 5); s.vel.z += (mv.z * 3.4 - s.vel.z) * Math.min(1, dt * 5);
      s.pos.addScaledVector(s.vel, dt);
      g.world.collide(s.pos, 0.35);
      const sp = Math.hypot(s.vel.x, s.vel.z);
      s.walk += dt * sp * 3;
      if (s.tgt && s.tgt.alive) {
        const want = Math.atan2(s.tgt.pos.x - s.pos.x, s.tgt.pos.z - s.pos.z);
        let d = want - s.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        s.yaw += d * Math.min(1, dt * 8);
        s.fireT -= dt;
        if (s.fireT <= 0 && s.panicT <= 0 && Math.abs(d) < 0.4) {
          s.fireT = 0.3 + Math.random() * 0.7;
          const fw = new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw));
          const muzzle = s.pos.clone().addScaledVector(fw, 0.8).setY(1.2);
          const tc = s.tgt.center().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8));
          war.wfx.tracer(muzzle, tc, this.style === 'han' ? 0xd8b07a : 0xffd27a);
          if (Math.random() < 0.7) { s.tgt.chip(3 + Math.round(Math.random() * 2), g); if (Math.random() < 0.3) g.fx.sparks(tc, 2, 0xffd27a, 4); }
          s.recoil = 1;
          if (Math.random() < 0.08 && s.pos.distanceToSquared(g.camera.position) < 900) { if (this.style === 'han') audio.swing(0.5); else audio.battleGunfire(); }
        }
      } else if (sp > 0.3) s.yaw = Math.atan2(s.vel.x, s.vel.z);
    }
    // write instances
    for (let i = 0; i < this.cap; i++) {
      const s = this.list[i];
      if (!s) { this.body.setMatrixAt(i, this.zero); this.gun.setMatrixAt(i, this.zero); this.legL.setMatrixAt(i, this.zero); this.legR.setMatrixAt(i, this.zero); continue; }
      const dead = !s.alive;
      const fall = dead ? Math.min(1, s.deadT * 3) : 0;
      const sink = dead && s.deadT > 7 ? (s.deadT - 7) * 0.5 : 0;
      this._e.set(-fall * 1.45 - s.recoil * 0.08, dead ? s.fallDir + Math.PI : s.yaw, 0, 'YXZ');
      this._q.setFromEuler(this._e);
      this._p.set(s.pos.x, -sink - fall * 0.15, s.pos.z);
      this._m.compose(this._p, this._q, this._s);
      this.body.setMatrixAt(i, this._m); this.gun.setMatrixAt(i, this._m);
      const sw = dead ? 0 : Math.sin(s.walk) * Math.min(1, Math.hypot(s.vel.x, s.vel.z) / 2) * 0.7;
      for (const [mesh, side, ph] of [[this.legL, 0.1, sw], [this.legR, -0.1, -sw]] as [THREE.InstancedMesh, number, number][]) {
        const hip = new THREE.Vector3(side, 0.92, 0).applyQuaternion(this._q).add(this._p);
        const q2 = this._q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), ph));
        this._m.compose(hip, q2, this._s);
        mesh.setMatrixAt(i, this._m);
      }
    }
    for (const m of [this.body, this.gun, this.legL, this.legR]) m.instanceMatrix.needsUpdate = true;
  }
}

// =====================================================================================
// TURRETS — allied auto-cannons; destroyed turrets can be repaired by standing next to them
// =====================================================================================
export class Turret implements Friendly {
  fk = 'turret' as const; radius = 1.1; weight = 0.85; name = 'Pháo tháp';
  pos: THREE.Vector3; hp = 320; maxHp = 320; yaw = Math.PI; fireT = 0; repair = 0; tgt: Alien | null = null; scanT = 0;
  grp = new THREE.Group(); head = new THREE.Group();
  get alive() { return this.hp > 0; }
  constructor(pos: THREE.Vector3, scene: THREE.Group) {
    this.pos = pos.clone();
    const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad() });
    this.grp.add(new THREE.Mesh(mergeBoxes([B(1.8, 0.5, 1.8, 0, 0.25, 0, 0x4a4e56), B(1.1, 0.9, 1.1, 0, 0.9, 0, 0x5a5e66), B(1.9, 0.1, 1.9, 0, 0.52, 0, 0xc9a43a)]), mat));
    this.head.add(new THREE.Mesh(mergeBoxes([B(1.2, 0.7, 1.3, 0, 0, 0, 0x6a6e76), B(0.16, 0.16, 1.6, 0.25, 0.05, 1.1, 0x2a2a2e), B(0.16, 0.16, 1.6, -0.25, 0.05, 1.1, 0x2a2a2e), B(0.6, 0.12, 0.05, 0, 0.15, 0.66, 0x3a3e46)]), mat));
    this.head.add(new THREE.Mesh(mergeBoxes([B(0.3, 0.08, 0.05, 0, 0.15, 0.68, 0x7fe6ff, true)]), glowMat(2.4)));
    this.head.position.y = 1.65;
    this.grp.add(this.head);
    this.grp.position.copy(this.pos);
    this.grp.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true; });
    scene.add(this.grp);
  }
  reset() {
    this.hp = this.maxHp; this.yaw = Math.PI;
    this.repair = this.fireT = this.scanT = 0; this.tgt = null;
    this.head.rotation.set(0, this.yaw, 0); this.head.position.y = 1.65;
  }
  hurt(dmg: number) { if (this.hp <= 0) return false; this.hp -= dmg; return true; }
  update(dt: number, war: WarCampaign) {
    const g = war.g;
    if (!this.alive) {
      this.head.rotation.x = 0.5; this.head.position.y = 1.3;
      if (Math.random() < dt * 3) war.wfx.smokePuff(this.pos.clone().setY(1.5), 1, 0.6, 0x2a2224, 1.5);
      const pd = Math.hypot(g.player.pos.x - this.pos.x, g.player.pos.z - this.pos.z);
      if (pd < 3.2 && g.player.alive) { this.repair += dt; if (Math.random() < 0.3) g.fx.sparks(this.pos.clone().setY(1.4), 3, 0x7fe6ff, 4); if (this.repair >= 3) { this.hp = this.maxHp * 0.6; this.repair = 0; this.head.rotation.x = 0; this.head.position.y = 1.65; g.callout('PHÁO THÁP ĐÃ SỬA', 'Hỏa lực phòng thủ khôi phục', 'normal'); audio.ping(); } }
      else this.repair = Math.max(0, this.repair - dt);
      return;
    }
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.4;
      let best: Alien | null = null, bd = 34 * 34;
      for (const e of war.aliens) { if (!e.alive || (e.state === 'spawn' && e.pos.y > 4)) continue; const d = e.pos.distanceToSquared(this.pos); if (d < bd) { bd = d; best = e; } }
      this.tgt = best;
    }
    const t = this.tgt;
    if (t && t.alive) {
      const want = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
      let d = want - this.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * Math.min(1, dt * 5);
      this.fireT -= dt;
      if (this.fireT <= 0 && Math.abs(d) < 0.25) {
        this.fireT = 0.16;
        const fw = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        const side = (Math.random() < 0.5 ? 1 : -1) * 0.25;
        const muzzle = this.pos.clone().addScaledVector(fw, 1.9).add(new THREE.Vector3(fw.z * side, 1.7, -fw.x * side));
        war.wfx.tracer(muzzle, t.center(), 0x7fe6ff);
        g.fx.star(muzzle, 0x7fe6ff, 0.8, 0.05, 4);
        t.chip(5, g);
        if (Math.random() < 0.15 && this.pos.distanceToSquared(g.camera.position) < 1600) audio.battleGunfire(true);
      }
    }
    this.head.rotation.y = this.yaw;
  }
}
