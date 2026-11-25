import { ULTIMATES } from './ultimateNames';
import * as THREE from 'three';
import { Player, type Target, type IncomingVerdict } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import type { HitDef, MoveDef } from './moves';
import { buildTranSon, buildShieldDisc, type TranSonModel } from './transonModel';
import { TST, TS_CHAINS, TS_HUD_SKILLS, tsLocomotion, SA_GUARD, SA_CHAMBER_R, SA_OVERHEAD_BOTH, SA_SLAM_DOWN, SA_THROW_WIND, SA_THROW_OUT, L_PLANT } from './transonMoves';
import { merge, torso, L_STANCE, L_CROUCH, L_TUCK, L_AIR, L_LUNGE, idleBreath } from './poses';
import type { Pose } from './rig';
import { ShieldFX } from './vfx/shieldFx';
import { Trail } from './fx';
import { characterAudio } from './audio';
const audio = characterAudio('transon');

const Y = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

type NodeKind = 'target' | 'bounce' | 'ground' | 'return';
interface Node { kind: NodeKind; p: THREE.Vector3; target?: Target }
interface Flight {
  mesh: THREE.Group; pos: THREE.Vector3; prev: THREE.Vector3; dir: THREE.Vector3; speed: number;
  nodes: Node[]; cur: Node | null; hit: Set<Target>; passHit: Set<Target>;
  dmg: number; react: 'light' | 'heavy' | 'knock' | 'slam'; kb: number; up: number;
  spin: number; bank: number; trail: Trail; whirrT: number; t: number; kind: 'throw' | 'skip' | 'ult'; bounces: number;
}

/**
 * Trấn Sơn — Thuẫn Vệ Binh. A grounded shield-warden whose every answer is spacing:
 * the disc controls the mid-range by ricocheting between enemies and walls, the guard turns
 * pressure into counters, and every chain ends by breaking the floor.
 */
export class TranSon extends Player {
  tm: TranSonModel;
  sfx: ShieldFX;
  flight: Flight | null = null;
  barrier: ReturnType<ShieldFX['barrier']>;
  guardHits = 0;
  blockFlashT = 0;
  lastCatch = -10;
  ultOpp: Target | null = null;
  ultFrom = new THREE.Vector3();
  ultTo = new THREE.Vector3();

  constructor(g: Game) {
    super(g);
    this.tm = this.m as TranSonModel;
    this.char = 'transon';
    this.maxHp = 300; this.hp = 300;
    this.walkSpeed = 6.8; this.runSpeed = 9.4;
    this.auraCols = [0x3fc9a0, 0xffc24a];
    this.chargeStyle = 3;
    this.chargeMoves = { atk: 'ts_quake', skl: 'ts_roar' };
    this.chargeTimes = { atk: 0.6, skl: 0.65 };
    this.hudSkills = TS_HUD_SKILLS;
    this.bladed = false;
    this.ultIntroT = 1.4;
    this.introQuote = 'Núi không lùi bước trước gió. Tới đi.';
    this.winQuotes = ['Vững như núi. Ngươi đã thấy chưa?', 'Thuẫn này chưa từng hạ xuống.', 'Đứng dậy. Ta chờ.'];
    this.sfx = new ShieldFX(g.fx);
    this.barrier = this.sfx.barrier(() => this.pos, () => this.yaw);
  }
  protected build(): HeroModel { return buildTranSon(); }
  protected trailColors(): number[] { return []; }
  stance(s: number): Pose { return TST[s] ?? TST[1]; }
  applyStyle(s: number) { this.style = s; }
  updateSpirit() { /* no spirit blade */ }
  get shieldOut() { return !!this.flight; }
  get statusText() { return this.flight ? 'THUẪN ĐANG BAY · K gọi về' : this.counterT > 0 ? 'PHẢN THUẪN SẴN SÀNG' : null; }

  reset(x = 0, z = 4, yaw = Math.PI) {
    super.reset(x, z, yaw);
    this.killFlight();
    this.guardHits = 0;
    this.barrier.a = 0;
  }

  // ---------------- poses ----------------
  protected locoPose(phase: number, speed01: number): Pose { return tsLocomotion(phase, speed01); }
  protected airPose(): Pose { return merge(TST[1], this.vel.y > 0 ? L_TUCK : L_AIR); }
  protected idlePose(): Pose {
    if (this.g.time - this.lastCatch < 0.3) return merge(torso(-0.5, 0.3), L_STANCE, SA_GUARD, SA_CHAMBER_R);
    return idleBreath(this.stance(this.style), this.g.time);
  }
  protected chargePose(): Pose { return merge(torso(0, -0.3), L_PLANT, SA_OVERHEAD_BOTH); }
  protected chargeFx(ready: boolean) {
    const g = this.g;
    if (Math.random() < 0.5) g.fx.aura(this.pos, ready ? this.theme.accent : this.theme.main, 2);
    if (Math.random() < 0.5) g.fx.dust.spawn(this.pos.x + (Math.random() - 0.5) * 1.6, 0.1, this.pos.z + (Math.random() - 0.5) * 1.6, 0, 1.5 + Math.random(), 0, 0.5, 0.1, 0xcbb89a, -0.5, 1);
    if (ready && Math.random() < 0.2) g.fx.sparks(this.pos.clone().setY(this.pos.y + 2.2), 3, this.theme.accent, 4, 0.05);
  }

  // ---------------- action selection ----------------
  selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = TS_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'ts_counter'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.4 || this.sprinting) return 'ts_slide';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.55;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back' && !this.flight) return 'ts_guard';
    if (this.flight) { const id = TS_CHAINS.unarmed[this.chainStep]; this.chainStep = (this.chainStep + 1) % 4; return id; }
    if (this.target && this.chainStep === 0) {
      const d = this.distTo(this.target);
      if (d > 4.6 && d < 12) { this.chainStep = 1; return 'ts_charge'; }
    }
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = TS_CHAINS[chain][this.chainStep];
    this.chainStep = (this.chainStep + 1) % 4;
    return id;
  }
  selectSkill(): string | null {
    if (this.flight) return this.flight.kind === 'ult' ? null : 'ts_recall';
    let id: string;
    if (!this.grounded) id = 'ts_meteor';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'ts_overhead';
    else { const r = this.intent(); id = r === 'fwd' ? 'ts_bulwark' : r === 'back' ? 'ts_skip' : 'ts_throw'; }
    if ((this.cds[id] || 0) > 0) {
      if (!this.grounded) return null;
      const alt = ['ts_throw', 'ts_bulwark', 'ts_skip', 'ts_overhead'].find((k) => (this.cds[k] || 0) <= 0);
      if (!alt) return null;
      id = alt;
    }
    return id;
  }

  // ---------------- hit visuals ----------------
  protected hitFx(h: HitDef) {
    const g = this.g, fx = g.fx, th = this.theme;
    const power = Math.min(1.2, (h.sfx === 'huge' ? 0.85 : h.sfx === 'heavy' ? 0.6 : 0.35) + Math.min(0.3, h.dmg / 60));
    const fw = this.facing();
    switch (h.vfx) {
      case 'bash': this.sfx.bashArc(this.pos, this.yaw, 0.12 + (Math.random() - 0.5) * 0.2, -105, 65, 1.9 + power * 0.4, power); break;
      case 'spin': this.sfx.bashArc(this.pos, this.yaw, 0.04, -180, 180, 2.3, power); this.sfx.shockDisc(this.pos, 3.2, th.main, 0.26, 0.12); audio.swing(1.2); break;
      case 'punch': { const p = this.m.rig.j.handR.getWorldPosition(_v).clone(); fx.star(p, th.accent, 1.1 + power, 0.08, 4); fx.pressureLines(p, fw, 6, th.accent, 0.5 + power * 0.5); for (let i = 0; i < 5; i++) fx.glow.spawn(p.x, p.y, p.z, fw.x * 9, 1, fw.z * 9, 0.14, 0.05, th.spark, 0, 4, { kind: 1, hdr: 2.2 }); audio.swing(0.9 + power * 0.4); break; }
      case 'kick': { const p = this.m.rig.j.footR.getWorldPosition(_v).clone(); fx.star(p, th.main, 1 + power, 0.08, 4); this.sfx.bashArc(this.pos, this.yaw, Math.PI / 2 + 0.4, -90, 60, 1.6, power * 0.8); audio.swing(1.0); break; }
      case 'slam': { const at = this.pos.clone().addScaledVector(fw, 1.5); this.sfx.groundSlam(at, power); break; }
      case 'quake': this.sfx.groundSlam(this.pos.clone(), 1.2); this.sfx.shockDisc(this.pos, h.range * 1.6, th.accent, 0.4, 0.1); break;
      case 'none': break;
      default: audio.swing(1);
    }
    if (h.vfx !== 'none') this.sfx.plant(this.pos, 3);
  }
  protected dashHitFx(e: Target) {
    const c = e.center();
    this.sfx.shockDisc(c, 2.2, this.theme.main, 0.22, 0, true);
    this.g.fx.pressureLines(c, this.facing(), 10, this.theme.accent, 1.0);
    this.g.fx.star(c, this.theme.accent, 2.4, 0.12, 6);
    audio.shieldHit(1.1);
  }
  protected dashEndFx(from: THREE.Vector3) {
    this.g.fx.dashLine(from, this.pos, this.theme, 1.0);
    this.sfx.plant(this.pos, 8);
  }

  // ---------------- guard ----------------
  get guarding() { return this.state === 'attack' && this.move?.special === 'guard'; }
  protected onIncomingHit(_dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, attacker?: Target): IncomingVerdict {
    if (!this.guarding) return 'none';
    const fw = this.facing(_v2);
    const frontal = -(fw.x * dir.x + fw.z * dir.z) > 0.2 || (dir.lengthSq() < 1e-3);
    if (!frontal) return 'none';
    const g = this.g;
    if (this.mt <= 0.2 && !this.fired.has('pb')) { this.fired.add('pb'); this.perfectBlock(dir, attacker); return 'parry'; }
    this.guardHits++;
    this.barrier.hit(dir);
    this.sfx.blockSpark(this.pos, this.yaw);
    g.hitstop(0.04); g.shake(0.15);
    this.haki = Math.min(100, this.haki + 3);
    if (this.guardHits >= 4) { this.guardHits = 0; this.endMove(); this.recoil(dir, 0.45, 7); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.3), 0, 'info', 'VỠ THẾ THỦ!'); }
    return 'block';
  }
  perfectBlock(dir: THREE.Vector3, attacker?: Target) {
    const g = this.g, mine = this === g.player;
    this.sfx.perfectGuard(this.pos, this.yaw);
    this.barrier.hit(dir); this.barrier.pulse = 1;
    g.hitstop(0.14); g.shake(0.6); g.flash(0.4); g.slowmo(0.3, 0.5);
    g.callout('PHẢN THUẪN!', 'Đỡ hoàn hảo — J để phản kích', 'perfect', mine ? 'p' : 'b');
    this.counterT = 1.7; this.invulnT = 0.45;
    this.haki = Math.min(100, this.haki + 14);
    if (mine) { g.stats.perfect++; g.stylePts += 30; g.tintA = 0.6; }
    const o = attacker;
    if (o?.alive && o.state !== 'ult' && this.distTo(o) < 6 && Math.abs(o.pos.y - this.pos.y) < 4) {
      const d = this.dirTo(o);
      o.recoil(d, 0.7, 10);
      g.damageNumber(o.pos.clone().setY(o.pos.y + 2.3), 0, 'info', 'BỊ ĐỠ!');
    }
    this.endMove();
    this.guardHits = 0;
  }

  // ---------------- moves ----------------
  protected moveStarted(mv: MoveDef) {
    if (mv.special === 'guard') { this.guardHits = 0; audio.servo(); this.sfx.plant(this.pos, 4); }
    if (mv.special === 'recall' && this.flight) this.recall();
    if (mv.id === 'ts_charge' || mv.id === 'ts_bulwark') audio.stomp();
  }
  protected moveTick(mv: MoveDef, t: number, prevT: number) {
    const g = this.g;
    const inp = this.controls;
    if (mv.special === 'guard') {
      if (t > 0.22 && !inp.held.atk) { this.endMove(); return; }
      if (t > 0.3 && this.wish.lengthSq() > 0.01) { this.vel.x = this.wish.x * 2.2; this.vel.z = this.wish.z * 2.2; }
      return;
    }
    if ((mv.special === 'throw' || mv.special === 'skip') && t >= 0.14 && !this.fired.has('throw')) {
      this.fired.add('throw');
      this.throwShield(mv.special === 'skip' ? 'skip' : 'throw');
    }
    if (mv.special === 'bulwark') {
      const d = this.dashes[0];
      if (d && d.done && !this.fired.has('wall')) {
        this.fired.add('wall');
        for (const e of d.hit) {
          if (!e.alive) continue;
          const r = Math.hypot(e.pos.x, e.pos.z);
          if (!g.tower && r > g.world.limit - 1.6) {
            const nrm = new THREE.Vector3(-e.pos.x, 0, -e.pos.z).normalize();
            this.sfx.wallSlam(e.pos, nrm);
            g.hitstop(0.12); g.shake(0.8); g.slowmo(0.35, 0.4);
            g.callout('ÉP TƯỜNG!', 'Thuẫn Xung Phá nghiền vào vách đấu trường', 'finisher', this === g.player ? 'p' : 'b');
            this.strike(e, 12, 2, 7, 'launch', nrm.clone().negate(), 'huge', 0.1, 0.5);
          }
        }
      }
    }
    if (mv.special === 'roar' && t >= 0.45 && prevT < 0.45) {
      this.sfx.stompWave(() => this.pos, 7.5, 0.3);
      g.speedLines(0.4);
    }
    if (mv.special === 'dive' && this.fired.has('land') && !this.fired.has('land2')) {
      this.fired.add('land2');
      this.sfx.groundSlam(this.pos.clone(), mv.big ? 1.3 : 0.8);
    }
  }

  // ---------------- the disc ----------------
  private disc: THREE.Group | null = null;
  private discTrail: Trail | null = null;
  private makeDisc() {
    if (this.disc) { this.disc.visible = true; return this.disc; }
    const d = buildShieldDisc();
    const grp = new THREE.Group();
    grp.add(d.group);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.03, 8).toNonIndexed(), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5fe6b4).multiplyScalar(1.6), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    grp.add(glow);
    grp.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true; });
    this.g.scene.add(grp);
    this.disc = grp;
    return grp;
  }
  private makeTrail() {
    if (!this.discTrail) this.discTrail = this.sfx.makeTrail();
    return this.discTrail;
  }
  private handPos(out = new THREE.Vector3()) { return this.m.rig.j.handL.getWorldPosition(out); }
  throwShield(kind: 'throw' | 'skip' | 'ult', opts?: { dmg?: number; speed?: number; bounces?: number }) {
    if (this.flight) return;
    const g = this.g;
    const start = this.handPos(new THREE.Vector3());
    const fw = this.facing();
    const tgt = this.hostile;
    const nodes: Node[] = [];
    if (kind === 'skip') {
      const dir = tgt ? this.dirTo(tgt) : fw;
      const d = tgt ? this.distTo(tgt) : 7;
      for (const distance of [Math.min(2.6, d * 0.4), Math.min(5.2, d * 0.75)]) {
        const p = this.pos.clone().addScaledVector(dir, distance);
        g.world.collide(p, 0.35);
        p.y = this.floorAt(p) + 0.15;
        nodes.push({ kind: 'ground', p });
      }
      if (tgt) nodes.push({ kind: 'target', p: tgt.center(), target: tgt });
      else nodes.push({ kind: 'bounce', p: this.pos.clone().addScaledVector(dir, 9).setY(this.pos.y + 0.6) });
    } else if (kind === 'ult' && tgt) {
      const N = opts?.bounces ?? 7;
      for (let i = 0; i < N; i++) {
        nodes.push({ kind: 'target', p: tgt.center(), target: tgt });
        const a = i * 2.3 + 0.8;
        nodes.push({ kind: 'bounce', p: new THREE.Vector3(tgt.pos.x + Math.sin(a) * 3.4, tgt.pos.y + 0.6 + (i % 3) * 0.9, tgt.pos.z + Math.cos(a) * 3.4) });
      }
    } else {
      // standard throw: first target, then up to N extra passes using other foes or wall bounces
      const foes = this.foes.filter((e) => e.alive && Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 15).sort((a, b) => this.distTo(a) - this.distTo(b));
      const maxB = opts?.bounces ?? 3;
      if (!foes.length) nodes.push({ kind: 'bounce', p: this.pos.clone().addScaledVector(fw, 9).setY(this.pos.y + 1.2) });
      let side = 1;
      let last: THREE.Vector3 = this.pos.clone();
      for (let i = 0, fi = 0; i < maxB && (foes.length || i === 0); i++) {
        const f = foes[fi % foes.length];
        if (!f) break;
        nodes.push({ kind: 'target', p: f.center(), target: f });
        if (foes.length > 1) { fi++; last = f.pos.clone(); continue; }
        if (i < maxB - 1) {
          // bounce point: off to the side of the target, so the disc comes back from a different angle
          const dir = f.pos.clone().sub(last).setY(0).normalize();
          const perp = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(side * 3.2);
          const bp = f.pos.clone().add(perp).addScaledVector(dir, 1.6);
          g.world.collide(bp, 0.5);
          bp.y = f.pos.y + 1.1 + g.combatRandom() * 0.8;
          nodes.push({ kind: 'bounce', p: bp });
          side = -side; last = bp;
        }
      }
    }
    nodes.push({ kind: 'return', p: start.clone() });
    const mesh = this.makeDisc();
    mesh.position.copy(start);
    const first = nodes[0].p;
    const dir = first.clone().sub(start).normalize();
    const fl: Flight = {
      mesh, pos: start.clone(), prev: start.clone(), dir, speed: opts?.speed ?? (kind === 'ult' ? 36 : kind === 'skip' ? 24 : 27),
      nodes, cur: null, hit: new Set(), passHit: new Set(),
      dmg: opts?.dmg ?? (kind === 'ult' ? 6 : kind === 'skip' ? 12 : 14), react: kind === 'skip' ? 'slam' : kind === 'ult' ? 'light' : 'heavy', kb: kind === 'skip' ? 2 : 4, up: kind === 'skip' ? -6 : 2,
      spin: 0, bank: 0, trail: this.makeTrail(), whirrT: 0, t: 0, kind, bounces: 0,
    };
    fl.trail.reset(start, start.clone().setY(start.y + 0.4));
    this.flight = fl;
    this.tm.shield.visible = false;
    this.sfx.throwLaunch(start, dir);
    g.speedLines(0.3);
    this.nextNode();
  }
  private nextNode() {
    const fl = this.flight; if (!fl) return;
    fl.cur = fl.nodes.shift() ?? null;
    fl.passHit.clear();
    if (fl.cur) {
      // A ricochet changes the heading immediately. Continuing to steer from
      // the incoming heading can make the disc circle a close next node.
      const heading = fl.cur.p.clone().sub(fl.pos);
      if (heading.lengthSq() > 0.001) fl.dir.copy(heading.normalize());
    }
  }
  recall() {
    const fl = this.flight; if (!fl || fl.kind === 'ult') return;
    fl.nodes = [{ kind: 'return', p: this.handPos(new THREE.Vector3()) }];
    this.nextNode();
    audio.shieldWhirr(0.3);
    this.g.fx.star(fl.pos, this.theme.accent, 1.4, 0.1, 4);
  }
  private killFlight() {
    const fl = this.flight; if (!fl) return;
    fl.mesh.visible = false;
    this.flight = null;
    this.tm.shield.visible = true;
  }
  private updateFlight(dt: number) {
    const fl = this.flight; if (!fl || dt <= 0) return;
    const g = this.g;
    fl.t += dt;
    let node = fl.cur;
    if (!node) { this.catchShield(); return; }
    // live goal position
    const goal = _v.copy(node.p);
    if (node.kind === 'target' && node.target) { if (!node.target.alive) { this.nextNode(); return; } node.target.center(goal); }
    else if (node.kind === 'return') this.handPos(goal);
    const to = _v2.copy(goal).sub(fl.pos);
    const dist = to.length();
    const step = fl.speed * dt;
    if (dist > 0.001) to.divideScalar(dist);
    // steer (homing) toward the goal; faster turn on the return leg
    const turn = node.kind === 'return' ? 14 : 9;
    fl.dir.lerp(to, Math.min(1, turn * dt)).normalize();
    fl.prev.copy(fl.pos);
    fl.pos.addScaledVector(fl.dir, Math.min(step, dist > 0.3 ? step : dist));
    fl.pos.y = Math.max(fl.pos.y, this.floorAt(fl.pos) + 0.12);
    // keep inside the arena
    const r = Math.hypot(fl.pos.x, fl.pos.z);
    if (!g.tower && r > g.world.limit - 0.3 && node.kind !== 'return') { fl.pos.x *= (g.world.limit - 0.3) / r; fl.pos.z *= (g.world.limit - 0.3) / r; const nrm = new THREE.Vector3(-fl.pos.x, 0, -fl.pos.z).normalize(); this.sfx.ricochet(fl.pos, fl.dir, nrm, 0.6); g.fx.crack(new THREE.Vector3(fl.pos.x, 0, fl.pos.z), 1.2, this.theme.accent); fl.dir.reflect(nrm); if (node.kind === 'bounce') this.nextNode(); }
    // en-route hits on anyone the disc clips (not the node target — that one is resolved at arrival)
    for (const e of this.foes) {
      if (!e.alive || fl.passHit.has(e) || (node.kind === 'target' && e === node.target)) continue;
      const dd = Math.hypot(e.pos.x - fl.pos.x, e.pos.z - fl.pos.z);
      if (dd < e.radius + 0.6 && Math.abs(e.pos.y + 1 - fl.pos.y) < 1.4) { fl.passHit.add(e); this.discHit(e, fl, 0.7); }
    }
    // arrival
    if (dist <= Math.max(0.35, step)) {
      if (node.kind === 'target' && node.target) {
        const e = node.target;
        const inDir = fl.dir.clone();
        this.discHit(e, fl, 1);
        fl.bounces++;
        const nx = fl.nodes[0];
        const out = nx ? nx.p.clone().sub(fl.pos).setY(0).normalize() : inDir.clone().negate();
        this.sfx.ricochet(e.center(), inDir, out, fl.kind === 'ult' ? 0.6 : 0.9);
        if (fl.kind === 'ult') this.sfx.discGhost(fl.prev.clone(), fl.pos.clone());
      } else if (node.kind === 'bounce') {
        const nx = fl.nodes[0];
        const out = nx ? nx.p.clone().sub(fl.pos).setY(0).normalize() : fl.dir.clone().negate();
        this.sfx.ricochet(fl.pos, fl.dir, out, 0.6);
        fl.bounces++;
      } else if (node.kind === 'ground') {
        const p0 = this.groundPoint(fl.pos.clone().setY(node.p.y - 0.15));
        this.sfx.shockDisc(p0, 2.4, this.theme.main, 0.25, 0.08);
        g.fx.dustPuff(p0, 10, 0xd8c8a8, 1.5); g.fx.crack(p0, 1.4, this.theme.accent);
        g.fx.debris(p0, 6);
        audio.shieldHit(0.8); audio.stomp();
        g.shake(0.25);
        fl.pos.y = p0.y + 0.9;
        for (const e of this.foesNear(p0, 2)) {
          if (!e.alive || fl.passHit.has(e) || Math.abs(e.pos.y - p0.y) >= 2 || Math.hypot(e.pos.x - p0.x, e.pos.z - p0.z) >= e.radius + 1.6) continue;
          fl.passHit.add(e);
          this.strike(e, 6, 3, 2, 'light', e.pos.clone().sub(p0).setY(0).normalize(), 'heavy', 0.05, 0.3, true);
        }
      } else if (node.kind === 'return') { this.catchShield(); return; }
      this.nextNode();
      node = fl.cur;
    }
    // visuals: banked, spinning disc + ribbon + trail emission
    fl.spin += dt * 34;
    const bankWant = node && node.kind === 'ground' ? 1.3 : 0.55;
    fl.bank += (bankWant - fl.bank) * Math.min(1, dt * 8);
    const nrm = Y.clone().applyAxisAngle(fl.dir, fl.bank).normalize();
    _q.setFromUnitVectors(Y, nrm);
    _q2.setFromAxisAngle(nrm, fl.spin);
    fl.mesh.quaternion.copy(_q2.multiply(_q));
    fl.mesh.position.copy(fl.pos);
    fl.trail.push(fl.pos.clone().addScaledVector(nrm, -0.1), fl.pos.clone().addScaledVector(nrm, 0.45), true);
    this.sfx.flightTrail(fl.pos, fl.dir);
    fl.whirrT -= dt;
    if (fl.whirrT <= 0) { fl.whirrT = 0.3; audio.shieldWhirr(0.32); }
    if (fl.t > 6) this.catchShield();
  }
  private discHit(e: Target, fl: Flight, k: number) {
    const dir = fl.dir.clone().setY(0).normalize();
    const g = this.g;
    const ok = this.strike(e, fl.dmg * k, fl.kb * k, fl.up, fl.react, dir, 'heavy', fl.kind === 'ult' ? 0.03 : 0.07, 0.35);
    if (ok) { this.haki = Math.min(100, this.haki + 2); if (this === g.player) g.stylePts += 6; }
  }
  private catchShield() {
    const fl = this.flight; if (!fl) return;
    const hp = this.handPos(new THREE.Vector3());
    this.sfx.catchFlash(hp);
    this.killFlight();
    this.lastCatch = this.g.time;
    this.haki = Math.min(100, this.haki + 3);
  }

  /** the disc in flight is a threat the AI / perfect-dodge can read */
  threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    const fl = this.flight;
    if (fl && fl.cur) {
      const goal = fl.cur.kind === 'target' && fl.cur.target ? fl.cur.target.pos : fl.cur.p;
      const near = Math.hypot(goal.x - px.x, goal.z - px.z) < 1.6;
      if (near) best = Math.min(best, Math.hypot(goal.x - fl.pos.x, goal.z - fl.pos.z) / fl.speed);
    }
    return best;
  }

  // ---------------- Ōgi: Thiên Thuẫn · Vạn Sơn Quy Nhất ----------------
  startUlt() {
    const g = this.g;
    this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    if (this.flight && this.flight.kind !== 'ult') this.killFlight();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0);
    this.fired.clear();
    this.applyStyle(3);
    const o = this.cinematicTarget();
    this.ultOpp = o && o.alive ? o : null;
    if (o && o.state !== 'ult') o.frozen = true;
    if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); }
    g.callout(...ULTIMATES.transon, 'ult', this === g.player ? 'p' : 'b');
    g.speakMove('Ōgi. Thiên Thuẫn. Vạn Sơn Quy Nhất');
    g.cineShot('tsUlt', this);
    g.say2(this, 'Núi này... sẽ đổ lên đầu ngươi.');
    audio.gong(); audio.stomp();
    g.flash(0.4);
    g.fx.runeCircle(() => this.pos, 1.6, 0xffc24a, 4);
    this.sfx.shockDisc(this.pos, 5, this.theme.main, 0.5, 0.1);
    g.fx.crack(this.pos.clone(), 3, this.theme.accent);
    g.post.shockAt(this.pos.clone().setY(this.ultBaseY + 1), 0.9, 1.5, 0.7);
  }
  updateUlt(dt: number): Pose {
    const g = this.g;
    this.ultT += dt;
    const t = this.ultT, o = this.ultOpp;
    const T1 = 1.4, T2 = T1 + 1.55, T3 = T2 + 0.38, T4 = T3 + 0.28, T5 = T4 + 1.0;
    let pose: Pose = merge(torso(-0.3, 0.3), L_PLANT, SA_GUARD, SA_CHAMBER_R);
    if (t < T1) {
      this.sfx.ultCharge(this.pos);
      if (t > 0.5 && !this.fired.has('c1')) { this.fired.add('c1'); audio.charge(); this.sfx.shockDisc(this.pos, 4, this.theme.accent, 0.5, 0.1); g.shake(0.3); this.sfx.plant(this.pos, 12); }
      if (t > 1.0 && !this.fired.has('c2')) { this.fired.add('c2'); audio.charge(); g.fx.ring(this.pos, 6, this.theme.accent, 0.6); g.flash(0.4); g.fx.star(this.pos.clone().setY(this.ultBaseY + 1.7), this.theme.accent, 3.5, 0.3, 6, 0xffffff); g.post.punch(0.6); }
      pose = t < 0.7 ? merge(torso(0.9, 0.2), L_PLANT, SA_THROW_WIND) : merge(torso(0.95, 0.15), L_CROUCH, SA_THROW_WIND);
      this.tm.eyes.forEach((e) => ((e.material as THREE.MeshToonMaterial).emissive.setHex(0xffe080)));
    } else if (t < T2) {
      if (!this.fired.has('u1')) {
        this.fired.add('u1');
        g.flash(1); g.shake(0.6); g.post.impactFrame(0.07, this.theme.impact); audio.thunder();
        if (o) this.target = o;
        this.throwShield('ult', { bounces: 7 });
      }
      pose = merge(torso(-0.95, 0.45), L_LUNGE, SA_THROW_OUT);
      if (t > T1 + 0.3) pose = merge(torso(-0.4, 0.3), L_PLANT, { armL: [-0.9, -0.3, 0.9], elbowL: [-0.5, 0, 0], handL: [0, 0, 0] }, SA_CHAMBER_R);
    } else if (t < T3) {
      // leap above the opponent while the disc climbs
      if (!this.fired.has('u2')) {
        this.fired.add('u2');
        this.ultFrom.copy(this.pos);
        const base = o && !g.tower ? o.pos : this.pos;
        const d = o ? this.dirTo(o) : this.facing();
        this.ultTo.copy(base).addScaledVector(d, -1.2).setY(this.ultBaseY);
        g.world.collide(this.ultTo, 0.4);
        if (this.flight) { this.flight.nodes = [{ kind: 'bounce', p: this.ultTo.clone().setY(this.ultBaseY + 6.5) }, { kind: 'return', p: this.ultTo.clone().setY(this.ultBaseY + 5.5) }]; this.flight.speed = 30; this.nextNode(); }
        g.fx.windBurst(this.pos, this.theme.main); audio.jump(); audio.dash();
        this.sfx.plant(this.pos, 10);
        g.cineShot('tsUltEnd', this);
      }
      const k = Math.min(1, (t - T2) / (T3 - T2));
      const e = 1 - (1 - k) * (1 - k);
      this.pos.lerpVectors(this.ultFrom, this.ultTo, e); this.pos.y = this.ultBaseY + Math.sin(e * Math.PI * 0.5) * 5.2;
      this.grounded = false;
      pose = merge(torso(0, -0.4), L_TUCK, SA_OVERHEAD_BOTH);
      if (this.flight && k > 0.85) this.catchShield();
    } else if (t < T4) {
      if (this.flight) this.catchShield();
      const k = Math.min(1, (t - T3) / (T4 - T3));
      this.pos.y = this.ultBaseY + 5.2 * (1 - k * k);
      pose = merge(torso(0, 0.6), L_AIR, SA_OVERHEAD_BOTH);
      if (k > 0.5) pose = merge(torso(0, 0.95), L_AIR, SA_SLAM_DOWN);
      if (!this.fired.has('u3') && k >= 1) {
        this.fired.add('u3');
        this.pos.y = this.ultBaseY; this.grounded = true;
        if (o) o.frozen = false;
        g.flash(1); g.shake(1.4); g.slowmo(0.22, 1.1);
        this.sfx.finale(this.pos);
        if (o && o.alive) {
          g.fx.pressureLines(o.center(), this.facing(), 16, this.theme.accent, 2.2);
          this.strike(o, 82, 10, 13, 'launch', this.dirTo(o), 'huge', 0.02, 0.2);
        }
        g.say2(this, 'Vạn sơn... quy nhất.');
      }
    } else if (t < T5) {
      pose = t < T4 + 0.5 ? merge(torso(0, 0.95), L_CROUCH, SA_SLAM_DOWN) : merge(torso(-0.3, 0.3), L_PLANT, SA_GUARD, SA_CHAMBER_R);
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear();
      if (o) o.frozen = false;
      this.tm.eyes.forEach((e) => ((e.material as THREE.MeshToonMaterial).emissive.setHex(0x7a4a00)));
    }
    return pose;
  }

  protected postUpdate(dt: number) {
    const g = this.g;
    this.updateFlight(dt);
    this.barrier.update(dt, this.guarding ? 1 : 0);
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.tm.tabard.rotation.x = Math.min(0.8, sp * 0.06) + Math.sin(g.time * 3) * 0.03;
    if (this.state !== 'ult') {
      const hot = this.haki >= 100 || this.counterT > 0;
      this.tm.eyes.forEach((e) => ((e.material as THREE.MeshToonMaterial).emissive.setHex(hot ? 0xffe080 : 0x7a4a00)));
    }
    // crest glow when the disc is primed
    const cr = this.tm.crest;
    const glow = this.flight ? 0.1 : this.counterT > 0 ? 0.5 + Math.sin(g.time * 14) * 0.3 : 0.15;
    for (const c of cr) { const m = c.material as THREE.MeshToonMaterial; if (m.isMeshToonMaterial) m.emissive.setRGB(glow, glow * 0.8, glow * 0.4); }
    if (this.sprinting && Math.random() < dt * 6) this.sfx.plant(this.pos, 1);
    if (!this.flight && this.discTrail && this.discTrail.alpha > 0.01) { const hp = this.handPos(_v); this.discTrail.push(hp, hp, false); }
  }
}
