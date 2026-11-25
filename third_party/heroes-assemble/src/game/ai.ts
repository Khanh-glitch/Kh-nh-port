import * as THREE from 'three';
import { angDiff, type Player } from './player';
import type { Game } from './game';
import type { HuyenVan } from './huyenvan';
import type { CuongNham } from './cuongnham';
import { CN_COST } from './cuongnhamMoves';
import { grabbable } from './fighterUtil';
import type { HuVuong } from './hu';
import type { BangVuc } from './bangvuc';
import type { QuangToc } from './quangtoc';
import type { Kagetsu } from './kagetsu';
import type { BaThien } from './bathien';
import { BV_COST } from './bangvucMoves';
import { QT_COST } from './quangtocMoves';
import { frostTier, isIceLocked, offBalance } from './frost';
import type { ThietQuyen } from './thietquyen';
import type { KimQuang } from './kimquang';
import type { VoCuc } from './vocuc';
import type { TramVuong } from './tramvuong';
import type { Action } from './input';
import type { CharId } from './roster';
import type { LinhHau } from './linhhau';
import type { HoaLuc } from './hoaluc';
import type { ThachHoc } from './thachhoc';
import type { QuanVu } from './quanvu';
import type { MissileFighter } from './missile';
import type { Lubao } from './lubao';
import type { Hancock } from './hancock';
import type { Odin } from './odin';
import type { Loki } from './loki';
import type { Thor } from './thor';
import type { Shiva } from './shiva';
import type { Vishnu } from './vishnu';
import type { Brahma } from './brahma';
import { isStatue, stoneRatio } from './stone';
import { LEVELS, type Level } from './duelLevels';

const UP = new THREE.Vector3(0, 1, 0);
const IDLE_RANGE: Record<CharId, number> = {
  kaito: 3.8, mihawk: 5, transon: 3.4, thienco: 5.4, sasuke: 4.6, garou: 3.4,
  huyenvan: 6.6, cuongnham: 3.4, imu: 6.8, naruto: 3.8,
  bangvuc: 4.4, quangtoc: 7.2, kagetsu: 4.8, bathien: 3.6,
  thietquyen: 3.2, kimquang: 5.2, vocuc: 5.4, tramvuong: 3.0,
  linhhau: 4.4, hoaluc: 6.6, thachhoc: 5.4, quanvu: 4.4, missile: 8.6,
  chienthan: 4.5, nuvuong: 5.5,
  odin: 5.4, loki: 4.8,
  thor: 3.8,
  shiva: 4.2, vishnu: 4.6, brahma: 6.0,
};

class VInput {
  pressed: Action[] = [];
  released: Action[] = [];
  held: Record<Action, boolean> = { atk: false, skl: false, dodge: false, jump: false, ult: false };
  axis() { return { x: 0, y: 0 }; }
}

export type FighterAI = Pick<DuelAI, 'inp' | 'wish' | 'insightText' | 'leadFor' | 'reset' | 'update'>;

interface Task { label: string; t0: number; timeout: number; tick?: (t: number) => void; until: (t: number) => boolean; end?: () => void }
type Intent = 'fwd' | 'back' | 'side' | 'none';
type Opt = [number, () => Task[]];

/**
 * Duel AI. It never "rolls dice for a random skill": every few tenths of a second it
 * (1) observes spacing, the opponent's state, frame data of their current attack and their habits,
 * (2) either reacts defensively (dodge / parry / armoured counter) or
 * (3) builds a weighted plan of *movement + attack* tasks (approach, weave, combo with hit-confirm, retreat, bait).
 */
export class DuelAI {
  g: Game; me: Player; foe: Player; lv: Level;
  inp = new VInput();
  wish = new THREE.Vector3();
  plan: Task[] = [];
  thinkT = 0.8;
  circle = 1; circleT = 0;
  abort = false;
  pend: Action[] = [];
  rx: { at: number; fn: () => void } | null = null;
  rxCd = 0; lastSig = ''; parryAt = 0;
  pressedNow = false;
  insightText = 'Đang quan sát đối thủ...';
  mem = { closing: 0, dodges: 0, atks: 0, ranged: 0, dodgeSide: 0, moves: {} as Record<string, number>, idle: 0, jumps: 0 };
  private prevD = 10; private prevFoeState = ''; private lastFoeMove = '';
  private _a = new THREE.Vector3(); private _b = new THREE.Vector3();

  constructor(g: Game, me: Player, foe: Player, level: number) {
    this.g = g; this.me = me; this.foe = foe; this.lv = LEVELS[Math.max(0, Math.min(3, level))];
  }
  reset() {
    this.plan = []; this.rx = null; this.thinkT = 0.8 + Math.random() * 0.5; this.pend = []; this.abort = false;
    this.inp.pressed.length = 0; this.inp.released.length = 0; (Object.keys(this.inp.held) as Action[]).forEach((k) => (this.inp.held[k] = false));
    this.mem.closing = 0; this.rxCd = 0; this.lastSig = '';
  }

  // ----------------------------------------------------------- helpers
  private dist() { return this.me.distTo(this.foe); }
  private toFoe(out = this._a) { return this.me.dirTo(this.foe, out); }
  private steer(i: Intent) {
    const d = this.toFoe(this._b);
    if (i === 'fwd') this.wish.copy(d);
    else if (i === 'back') this.wish.copy(d).negate();
    else if (i === 'side') this.wish.set(d.z, 0, -d.x).multiplyScalar(this.circle);
    else this.wish.set(0, 0, 0);
  }
  private pulse(a: Action) {
    this.inp.pressed.push(a); this.inp.held[a] = true; this.pend.push(a); this.pressedNow = true;
  }
  private act(a: Action, i: Intent, label = ''): Task {
    return { label: label || a, t0: -1, timeout: 0.3, until: () => true, tick: () => { this.steer(i); this.pulse(a); } };
  }
  private wait(sec: number, i: Intent = 'none'): Task {
    return { label: 'wait', t0: -1, timeout: sec + 0.1, until: (t) => t >= sec, tick: () => this.steer(i) };
  }
  private ready(requireHit = false, maxWait = 1.0): Task {
    return { label: 'ready', t0: -1, timeout: maxWait, tick: () => { if (this.me.state === 'attack') { this.steer('fwd'); this.wish.multiplyScalar(0.0); } },
      until: () => {
        const me = this.me;
        const ok = me.state === 'move' || (me.state === 'attack' && !!me.move && me.mt >= me.move.cancel * 0.9);
        if (ok && requireHit && !me.moveHitAny) this.abort = true;
        return ok;
      } };
  }
  private approach(to: number, weave = 0.3, timeout = 2.4): Task {
    const seed = Math.random() * 6.28;
    return { label: 'approach', t0: -1, timeout, until: () => this.dist() <= to,
      tick: (t) => {
        const off = Math.sin(t * 3.1 + seed) * weave + this.mem.dodgeSide * 0.22 * this.lv.adapt;
        this.toFoe(this.wish).applyAxisAngle(UP, off);
      } };
  }
  private sprintTo(to: number, timeout = 2.4): Task {
    return { label: 'sprint', t0: -1, timeout, until: () => this.dist() <= to || (this.me.sprinting && this.dist() < 12.5), tick: () => this.steer('fwd') };
  }
  private retreat(sec: number, minD = 99): Task {
    const s = (Math.random() < 0.5 ? 1 : -1) * 0.5;
    return { label: 'retreat', t0: -1, timeout: sec + 0.1, until: (t) => t >= sec || this.dist() >= minD, tick: () => this.toFoe(this.wish).negate().applyAxisAngle(UP, s) };
  }
  private strafe(sec: number, range: number): Task {
    return { label: 'strafe', t0: -1, timeout: sec + 0.1, until: (t) => t >= sec, tick: () => this.footsies(range) };
  }
  private holdTask(a: Action, sec: number): Task {
    let started = false;
    return { label: 'hold', t0: -1, timeout: sec + 0.2, until: (t) => t >= sec,
      tick: () => { if (!started) { started = true; this.inp.pressed.push(a); } this.inp.held[a] = true; this.steer('none'); },
      end: () => { this.inp.held[a] = false; this.inp.released.push(a); } };
  }
  private footsies(range: number) {
    const d = this.dist();
    const rad = THREE.MathUtils.clamp((d - range) * 0.45, -1, 1);
    const f = this.toFoe(this._b);
    this.wish.set(f.z, 0, -f.x).multiplyScalar(this.circle * 0.9).addScaledVector(f, rad);
    if (this.wish.lengthSq() > 1) this.wish.normalize();
  }
  private cd(id: string) { return (this.me.cds[id] || 0) <= 0; }
  private pick(opts: Opt[]): Task[] {
    const tot = opts.reduce((s, o) => s + Math.max(0, o[0]), 0);
    if (tot <= 0) return [];
    let r = Math.random() * tot;
    for (const o of opts) { r -= Math.max(0, o[0]); if (r <= 0) return o[1](); }
    return opts[opts.length - 1][1]();
  }
  /** predicted aim offset (radians) for projectiles, reading the opponent's movement */
  leadFor(speed: number): number {
    const me = this.me, foe = this.foe;
    const dx = foe.pos.x - me.pos.x, dz = foe.pos.z - me.pos.z;
    const t = Math.hypot(dx, dz) / speed;
    const k = 0.35 + 0.65 * this.lv.adapt;
    const want = Math.atan2(foe.pos.x + foe.vel.x * t * k - me.pos.x, foe.pos.z + foe.vel.z * t * k - me.pos.z);
    const err = (Math.random() - 0.5) * this.lv.mistake * 0.9;
    return THREE.MathUtils.clamp(angDiff(me.yaw, want) + err, -0.7, 0.7);
  }

  // ----------------------------------------------------------- observation
  private observe(dt: number) {
    const foe = this.foe, m = this.mem;
    const d = this.dist();
    if (dt > 0) {
      m.closing += ((this.prevD - d) / dt - m.closing) * Math.min(1, dt * 2);
      const k = Math.exp(-dt / 25);
      m.dodges *= k; m.atks *= k; m.ranged *= k; m.dodgeSide *= k; m.jumps *= k;
      for (const key in m.moves) m.moves[key] *= k;
      const still = Math.hypot(foe.vel.x, foe.vel.z) < 0.6 && foe.state === 'move';
      m.idle = still ? m.idle + dt : Math.max(0, m.idle - dt * 2);
    }
    this.prevD = d;
    const fm = foe.state === 'attack' && foe.move ? foe.move.id : '';
    if (fm && fm !== this.lastFoeMove) {
      m.atks++; m.moves[fm] = (m.moves[fm] || 0) + 1;
      if (foe.move?.proj) m.ranged++;
    }
    this.lastFoeMove = fm;
    if (foe.state === 'dodge' && this.prevFoeState !== 'dodge') {
      m.dodges++;
      const f = this.toFoe(this._b);
      const cr = f.x * foe.dodgeDir.z - f.z * foe.dodgeDir.x;
      if (Math.abs(cr) > 0.4) m.dodgeSide += cr > 0 ? 1 : -1;
    }
    if (foe.state === 'move' && !foe.grounded && this.prevFoeState === 'move' && foe.vel.y > 9) m.jumps++;
    this.prevFoeState = foe.state;
    // human-readable read-out
    const adapt = this.lv.adapt;
    if (adapt <= 0) this.insightText = 'Đang quan sát đối thủ...';
    else if (m.dodges > 3.5) this.insightText = 'Bạn né liên tục → bot dùng đòn quét rộng, đánh lệch nhịp';
    else if (m.closing > 1.6) this.insightText = 'Bạn hay lao vào → bot lùi, chặn và phản công';
    else if (m.closing < -1.4 || m.ranged > 2.5) this.insightText = 'Bạn giữ khoảng cách → bot bắn kiếm khí và áp sát chớp nhoáng';
    else if (m.atks > 7) this.insightText = 'Bạn tấn công dồn dập → bot canh nhịp né / đỡ đòn';
    else if (m.idle > 2.5) this.insightText = 'Bạn đứng yên → bot gài bẫy, nhử đòn';
    else this.insightText = 'Đang đọc hướng di chuyển của bạn...';
  }
  private flags() {
    const m = this.mem, a = this.lv.adapt;
    return { rush: m.closing > 1.5 && a > 0, kite: (m.closing < -1.3 || m.ranged > 2.5) && a > 0, dodgy: m.dodges > 3.5 && a > 0, spam: a > 0 && Math.max(0, ...Object.values(m.moves)) > 5, passive: m.idle > 2 && a > 0, aggro: m.atks > 6 && a > 0 };
  }
  private foeVulnerable() {
    const foe = this.foe;
    if (foe.state === 'hurt' || foe.state === 'down') return true;
    if (foe.state === 'attack' && foe.move && !foe.move.armor && !foe.move.cine) {
      const hs = foe.move.hits, last = hs && hs.length ? hs[hs.length - 1].t : (foe.move.dash?.length ? foe.move.dash[foe.move.dash.length - 1].t1 : 0.15);
      const proj = foe.move.proj ? Math.max(...foe.move.proj.map((p) => p.t)) : 0;
      return foe.mt > Math.max(last, proj) + 0.03 && foe.mt < foe.move.dur - 0.08;
    }
    return false;
  }

  // ----------------------------------------------------------- main update
  update(dt: number) {
    const g = this.g, me = this.me, foe = this.foe;
    this.inp.pressed.length = 0; this.inp.released.length = 0;
    for (const a of this.pend) { this.inp.held[a] = false; this.inp.released.push(a); }
    this.pend.length = 0;
    this.pressedNow = false;
    this.wish.set(0, 0, 0);
    if (g.inputLocked() || me.state === 'dead' || !foe.alive) { this.plan.length = 0; this.rx = null; return; }
    if (me.frozen || me.state === 'ult') { this.plan.length = 0; this.rx = null; return; }
    this.observe(dt);
    if (me.state === 'hurt' || me.state === 'down') { this.plan.length = 0; this.rx = null; this.thinkT = Math.min(this.thinkT, 0.25); return; }
    if (foe.state === 'ult' || (foe.frozen && !isIceLocked(foe))) { this.plan.length = 0; return; }
    this.circleT -= dt;
    if (this.circleT <= 0) { this.circle = Math.random() < 0.5 + (this.mem.dodgeSide > 1 ? -0.2 : 0.0) ? 1 : -1; this.circleT = 1.2 + Math.random() * 1.8; }

    const reacted = this.react();
    if (!reacted) {
      if (this.plan.length) this.runPlan(dt);
      else {
        this.thinkT -= dt;
        if (this.thinkT <= 0) this.think();
        else this.idleMove();
      }
    }
    // keep away from the arena wall (unless a precise stance is being input this frame)
    const r = Math.hypot(me.pos.x, me.pos.z), lim = g.world.limit;
    if (!this.pressedNow && r > lim - 3 && this.wish.lengthSq() > 0.01) {
      const inward = this._b.set(-me.pos.x, 0, -me.pos.z).normalize();
      if (this.wish.dot(inward) < 0.3) this.wish.addScaledVector(inward, 1.3).normalize();
    }
  }

  private runPlan(dt: number) {
    const g = this.g;
    const task = this.plan[0];
    if (task.t0 < 0) task.t0 = g.time;
    const t = g.time - task.t0;
    task.tick?.(t);
    if (task.until(t) || t > task.timeout) { task.end?.(); this.plan.shift(); }
    if (this.abort) { this.abort = false; this.plan.forEach((x) => x.end?.()); this.plan.length = 0; this.thinkT = 0.1 + Math.random() * 0.15; }
    if (!this.plan.length) this.thinkT = this.lv.think * (0.3 + Math.random() * 0.5);
    void dt;
  }
  private idleMove() {
    this.footsies(IDLE_RANGE[this.me.char] + (this.flags().rush ? 1.5 : 0));
  }

  // ----------------------------------------------------------- defence
  private react(): boolean {
    const g = this.g, me = this.me, foe = this.foe, lv = this.lv;
    if (this.rx) {
      if (g.time >= this.rx.at) { this.rx.fn(); this.rx = null; this.rxCd = g.time + 0.45 + (1 - lv.react) * 0.5; return true; }
      return false;
    }
    if (g.time < this.rxCd || me.state === 'dodge') return false;
    const tf = foe.threat(me.pos), tb = g.bulletThreat(me.pos, me);
    const tt = Math.min(tf, tb);
    if (!isFinite(tt) || tt > 0.6) { if (!isFinite(tt)) this.lastSig = ''; return false; }
    const sig = tb < tf ? 'proj' + Math.round(g.time * 2) : `${foe.move?.id}:${foe.hitIdx}:${foe.dashes.length}`;
    if (sig === this.lastSig) return false;
    this.lastSig = sig;
    if (Math.random() > lv.react) return false;                        // didn't notice in time
    if (me.state === 'attack' && me.move && (me.move.armor || me.move.invuln) && Math.random() < 0.6) return false; // trust the armour
    const d = this.dist();
    const isProj = tb < tf || (!!foe.move?.proj && !foe.move.hits) || (foe.char === 'hoaluc' && (foe as HoaLuc).bullets.some(b => !b.vis));
    const noise = (1 - lv.react) * 0.22 * (Math.random() - 0.3);
    const fd = this.toFoe(new THREE.Vector3());
    const sideSign = (this.mem.dodgeSide >= 0 ? -1 : 1) * (Math.random() < 0.7 ? 1 : -1);
    let at = Math.max(0, tt - 0.13 + noise);
    // --- Garou: Water Stream Force Redirection (`Tá Lực Đả Lực`) against BOTH melee & projectiles!
    if (me.char === 'garou' && tt < 0.46 && tt > 0.05 && g.time >= this.parryAt && Math.random() < 0.35 + 0.45 * lv.dodge) {
      this.parryAt = g.time + 2.1;
      at = Math.max(0, tt - 0.19 + noise * 0.5);
      this.rx = { at: g.time + at, fn: () => { this.steer('back'); this.pulse('atk'); } };
      this.plan.length = 0; return false;
    }
    // --- Garou: Adaptive Slip-Blitz right through an enemy's swing!
    if (me.char === 'garou' && !isProj && d < 6.5 && tt < 0.42 && this.cd('g_adaptive_blitz') && Math.random() < 0.3) {
      this.rx = { at: g.time + Math.max(0, tt - 0.22), fn: () => { this.wish.set(fd.z * sideSign, 0, -fd.x * sideSign); this.pulse('dodge'); this.plan = [this.wait(0.06, 'fwd'), this.act('skl', 'fwd', 'blitz')]; } };
      this.plan.length = 0; return false;
    }
    // --- Sasuke: Rinnegan Amenotejikara Space-Time Swap to flip the tables on an incoming attack!
    if (me.char === 'sasuke' && d < 14 && tt < 0.45 && tt > 0.12 && this.cd('s_amenotejikara') && Math.random() < 0.34 + 0.25 * lv.adapt) {
      this.rx = { at: g.time + Math.max(0, tt - 0.22), fn: () => { this.steer('back'); this.pulse('skl'); } };
      this.plan.length = 0; return false;
    }
    // --- Sasuke: Susanoo Ribcage Guard counter at close range!
    if (me.char === 'sasuke' && !isProj && d < 5.5 && tt < 0.42 && tt > 0.06 && g.time >= this.parryAt && Math.random() < 0.28 + 0.32 * lv.dodge) {
      this.parryAt = g.time + 2.5;
      this.rx = { at: g.time + Math.max(0, tt - 0.18), fn: () => { this.steer('back'); this.pulse('atk'); } };
      this.plan.length = 0; return false;
    }
    // --- Hư Vương: never trades blows if it can blink — it steps through space and answers from behind
    if (me.char === 'imu' && Math.random() < 0.2 + 0.5 * lv.dodge && (me as HuVuong).voidE >= 6 && me.noDodgeT <= 0) {
      this.rx = { at: g.time + Math.max(0, tt - 0.14 + noise), fn: () => {
        this.wish.copy(isProj ? new THREE.Vector3(fd.z * sideSign, 0, -fd.x * sideSign) : fd.clone().negate().applyAxisAngle(UP, sideSign * 0.9)); this.pulse('dodge');
        if (lv.aggr > 0.5 && Math.random() < 0.6) this.plan = [this.wait(0.1, 'none'), this.act('skl', 'fwd', 'rift')];
      } };
      this.plan.length = 0; return false;
    }
    // --- Mihawk: read the swing and parry it
    if (['mihawk', 'transon', 'naruto'].includes(me.char) && !isProj && d < 6 && tt < 0.45 && tt > 0.05 && g.time >= this.parryAt && Math.random() < 0.25 + 0.4 * lv.dodge) {
      this.parryAt = g.time + 2.4;
      at = Math.max(0, tt - 0.17 + noise * 0.6);
      this.rx = { at: g.time + at, fn: () => { this.steer('back'); this.pulse('atk'); } };
      this.plan.length = 0; return false;
    }
    // --- Huyền Vân: wrap herself in the membrane (←K) or blast the attacker away (←J)
    if (me.char === 'huyenvan' && tt < 0.4 && tt > 0.06 && d < 9) {
      if (this.cd('h_bubble') && Math.random() < 0.3 + 0.5 * lv.dodge) {
        this.rx = { at: g.time + Math.max(0, tt - 0.3), fn: () => { this.steer('back'); this.pulse('skl'); } };
        this.plan.length = 0; return false;
      }
      if (!isProj && d < 4.2 && Math.random() < 0.25 + 0.4 * lv.dodge) {
        this.rx = { at: g.time + Math.max(0, tt - 0.22), fn: () => { this.steer('back'); this.pulse('atk'); } };
        this.plan.length = 0; return false;
      }
    }
    // --- Cương Nham: heavy and slow — he sets his obsidian shell instead of dodging
    if (me.char === 'cuongnham') {
      if (!isProj && d < 5 && tt < 0.4 && tt > 0.1 && Math.random() < 0.22 + 0.4 * lv.dodge) {
        this.rx = { at: g.time + Math.max(0, tt - 0.25), fn: () => { this.steer('back'); this.pulse('atk'); } };
        this.plan.length = 0; return false;
      }
      if (Math.random() < 0.4) return false;
    }
    // --- Băng Vực: never panics — a crystal mirror against melee; frozen victims are not a threat
    if (me.char === 'bangvuc') {
      if (isIceLocked(foe)) return false;
      if (!isProj && d < 5 && tt < 0.42 && tt > 0.07 && g.time >= this.parryAt && Math.random() < 0.25 + 0.4 * lv.dodge) {
        this.parryAt = g.time + 2.2;
        this.rx = { at: g.time + Math.max(0, tt - 0.16 + noise * 0.5), fn: () => { this.steer('back'); this.pulse('atk'); } };
        this.plan.length = 0; return false;
      }
      if (Math.random() < 0.25) return false;   // unhurried: often just walks out of it
    }
    // --- Quang Tốc: becomes light — steps to a flanking Light Mark and punishes with an accelerated kick
    if (me.char === 'quangtoc') {
      const q = me as QuangToc;
      if (q.markerCount > 0 && me.noDodgeT <= 0 && Math.random() < 0.4 + 0.5 * lv.dodge) {
        this.rx = { at: g.time + Math.max(0, tt - 0.12 + noise * 0.5), fn: () => {
          this.wish.set(0, 0, 0); this.pulse('dodge');
          if (lv.aggr > 0.4) this.plan = [this.wait(0.12, 'none'), this.act('atk', Math.random() < 0.5 ? 'none' : 'fwd', 'accel'), this.ready(true), this.act('atk', 'none')];
        } };
        this.plan.length = 0; return false;
      }
      if (!isProj && d < 5 && tt < 0.4 && tt > 0.06 && g.time >= this.parryAt && Math.random() < 0.22 + 0.3 * lv.dodge) {
        this.parryAt = g.time + 2.4;
        this.rx = { at: g.time + Math.max(0, tt - 0.14), fn: () => { this.steer('back'); this.pulse('atk'); } };
        this.plan.length = 0; return false;
      }
    }
    // --- Kagetsu: reads the lane of the blow — dodge at the last instant (Đọc Thế Hoàn Hảo) then riposte, or ←J read-parry
    if (me.char === 'kagetsu' && tt > 0.05) {
      if (Math.random() < 0.5 + 0.4 * lv.dodge) {
        this.rx = { at: g.time + Math.max(0, tt - 0.13 + noise * 0.4), fn: () => {
          this.wish.copy(isProj ? new THREE.Vector3(fd.z * sideSign, 0, -fd.x * sideSign) : fd.clone().negate().applyAxisAngle(UP, sideSign * 0.9)); this.pulse('dodge');
          if (lv.aggr > 0.45 && Math.random() < 0.75) this.plan = [this.wait(0.12, 'none'), this.act('atk', 'none', 'riposte')];
        } };
        this.plan.length = 0; return false;
      }
      if (!isProj && d < 6 && tt < 0.45 && g.time >= this.parryAt) {
        this.parryAt = g.time + 2.2;
        this.rx = { at: g.time + Math.max(0, tt - 0.17 + noise * 0.6), fn: () => { this.steer('back'); this.pulse('atk'); } };
        this.plan.length = 0; return false;
      }
    }
    // --- Bá Thiên: he does not dodge — he plants his feet and swallows the blow (←J), or simply walks through it in Collapse
    if (me.char === 'bathien') {
      const bt = me as BaThien;
      if (bt.collapseT > 0 && Math.random() < 0.75) return false;
      if (d < 6 && tt < 0.42 && tt > 0.08 && Math.random() < 0.3 + 0.5 * lv.dodge) {
        this.rx = { at: g.time + Math.max(0, tt - 0.26 + noise * 0.4), fn: () => { this.steer('back'); this.pulse('atk'); this.plan = [this.wait(0.55, 'none'), this.act('atk', 'fwd', 'phanluc')]; } };
        this.plan.length = 0; return false;
      }
      if (isProj && this.cd('b_xungap') && d < 9 && Math.random() < 0.4) { this.rx = { at: g.time + Math.max(0, tt - 0.3), fn: () => { this.steer('fwd'); this.pulse('skl'); } }; this.plan.length = 0; return false; }
      if (Math.random() < 0.45) return false; // tanks it and keeps walking forward
    }
    // --- Thiết Quyền: meets the blow with his own fist (←J), or simply bursts out of it and counter-rushes
    if (me.char === 'thietquyen') {
      const tq = me as ThietQuyen;
      if (tq.ironT > 0 && !isProj && Math.random() < 0.6) return false; // iron-coated: trades through it
      if (tt < 0.42 && tt > 0.05 && d < (isProj ? 10 : 5.5) && g.time >= this.parryAt && Math.random() < 0.3 + 0.5 * lv.dodge) {
        this.parryAt = g.time + 1.8;
        this.rx = { at: g.time + Math.max(0, tt - 0.2 + noise * 0.5), fn: () => { this.steer('back'); this.pulse('atk'); this.plan = [this.wait(0.42, 'none'), this.act('atk', 'fwd', 'phanquyen')]; } };
        this.plan.length = 0; return false;
      }
      if (!isProj && d < 6 && tt < 0.35 && Math.random() < 0.35 * lv.dodge) {
        const dir = new THREE.Vector3(fd.z * sideSign, 0, -fd.x * sideSign);
        this.rx = { at: g.time + Math.max(0, tt - 0.18), fn: () => { this.wish.copy(dir); this.pulse('dodge'); this.plan = [this.wait(0.08, 'fwd'), this.act('atk', 'fwd', 'burst')]; } };
        this.plan.length = 0; return false;
      }
    }
    // --- Kim Quang: the avatar shields him (←J) against both blades and projectiles, then he answers with Phản Chấn
    if (me.char === 'kimquang') {
      if (tt < 0.45 && tt > 0.05 && d < (isProj ? 14 : 6) && g.time >= this.parryAt && Math.random() < 0.35 + 0.5 * lv.dodge) {
        this.parryAt = g.time + 2.0;
        this.rx = { at: g.time + Math.max(0, tt - 0.25 + noise * 0.4), fn: () => { this.steer('back'); this.pulse('atk'); this.plan = [this.wait(0.5, 'none'), this.act('atk', 'fwd', 'phanchan')]; } };
        this.plan.length = 0; return false;
      }
      if (isProj && this.cd('kq_chanba') && d > 6 && Math.random() < 0.3) { this.rx = { at: g.time + Math.max(0, tt - 0.35), fn: () => { this.steer('none'); this.pulse('skl'); } }; this.plan.length = 0; return false; }
    }
    // --- Vô Cực: uses Thiên Nhãn to read trajectories — stands still with ←J (Tĩnh Giới) then teleports behind with Đảo Vị, or blasts away with Xung Phân Kỳ
    if (me.char === 'vocuc' && tt > 0.04) {
      if (!isProj && d < 5.5 && tt < 0.44 && g.time >= this.parryAt && Math.random() < 0.45 + 0.4 * lv.dodge) {
        this.parryAt = g.time + 2.0;
        this.rx = { at: g.time + Math.max(0, tt - 0.22 + noise * 0.35), fn: () => {
          this.steer('back'); this.pulse('atk');
          this.plan = [this.wait(0.32, 'none'), this.act('atk', 'none', 'vc_counter')];
        } };
        this.plan.length = 0; return false;
      }
      if (!isProj && d < 4.5 && this.cd('vc_repel') && Math.random() < 0.38) {
        this.rx = { at: g.time + Math.max(0, tt - 0.25), fn: () => { this.steer('fwd'); this.pulse('skl'); } };
        this.plan.length = 0; return false;
      }
    }
    // --- Trảm Vương: never retreats — cuts the blow out of the air (←J) or steps through it; otherwise tanks on armour
    if (me.char === 'tramvuong') {
      if (d < 5.5 && tt < 0.44 && tt > 0.08 && g.time >= this.parryAt && Math.random() < 0.3 + 0.45 * lv.dodge) {
        this.parryAt = g.time + 1.8;
        this.rx = { at: g.time + Math.max(0, tt - 0.17 + noise * 0.5), fn: () => { this.steer('back'); this.pulse('atk'); } };
        this.plan.length = 0; return false;
      }
      if (!isProj && Math.random() < 0.3 * lv.dodge) {
        this.rx = { at: g.time + Math.max(0, tt - 0.14), fn: () => { this.wish.copy(fd.clone().applyAxisAngle(UP, sideSign * 1.1).negate()); this.pulse('dodge'); this.plan = [this.wait(0.1, 'fwd'), this.act('atk', 'fwd', 'pounce')]; } };
        this.plan.length = 0; return false;
      }
      if (Math.random() < 0.45) return false;
    }
    // --- Lubo: an armoured war god — he does not retreat. Absorbs the blow with Bất Khuất (←J) and sweeps it back, or simply trades.
    if (me.char === 'chienthan') {
      const lb = me as Lubao;
      if (!isProj && d < 5.2 && tt < 0.5 && tt > 0.1 && g.time >= this.parryAt && Math.random() < 0.28 + 0.4 * lv.dodge) {
        this.parryAt = g.time + 2.2;
        this.rx = { at: g.time + Math.max(0, tt - 0.26 + noise * 0.4), fn: () => { this.steer('back'); this.pulse('atk'); } };
        this.plan.length = 0; return false;
      }
      if (isProj && d > 5 && this.cd('lb_chan') && Math.random() < 0.4) { this.rx = { at: g.time + Math.max(0, tt - 0.3), fn: () => { this.steer('back'); this.pulse('skl'); } }; this.plan.length = 0; return false; }
      if (isProj && d > 6 && this.cd('lb_xung') && Math.random() < 0.35) { this.rx = { at: g.time + Math.max(0, tt - 0.2), fn: () => { this.steer('none'); this.pulse('skl'); } }; this.plan.length = 0; return false; }
      if (lb.god.on || Math.random() < 0.5) return false;
    }
    // --- Hanquin: composed. Strikes a Kiêu Hãnh pose into melee, steps aside from heavy blows, and never lets an enemy stand in her aura.
    if (me.char === 'nuvuong') {
      if (!isProj && d < 4.8 && tt < 0.46 && tt > 0.1 && g.time >= this.parryAt && Math.random() < 0.34 + 0.45 * lv.dodge) {
        this.parryAt = g.time + 1.8;
        this.rx = { at: g.time + Math.max(0, tt - 0.2 + noise * 0.4), fn: () => { this.steer('back'); this.pulse('atk'); this.plan = [this.wait(0.42, 'none'), this.act('atk', 'fwd', 'phan')]; } };
        this.plan.length = 0; return false;
      }
    }
    // --- Thor: braces with Lôi Giáp Nghênh Kích (←J) into close-range strikes to supercharge Storm Charge, or rides lightning through projectiles.
    if (me.char === 'thor') {
      const tr = me as Thor;
      if (!isProj && d < 5.0 && tt < 0.5 && tt > 0.08 && g.time >= this.parryAt && Math.random() < 0.32 + 0.42 * lv.dodge) {
        this.parryAt = g.time + 2.0;
        this.rx = { at: g.time + Math.max(0, tt - 0.24 + noise * 0.38), fn: () => { this.steer('back'); this.pulse('atk'); } };
        this.plan.length = 0; return false;
      }
      if (isProj && d > 5.5 && this.cd('tr_loi_xung') && Math.random() < 0.4) {
        this.rx = { at: g.time + Math.max(0, tt - 0.2), fn: () => { this.steer('fwd'); this.pulse('skl'); } };
        this.plan.length = 0; return false;
      }
      if (tr.rage.on && Math.random() < 0.45) return false;
    }
    // --- Sonkong: shape-shifts into a stone decoy (←K) when pressed up close, dropping from the sky behind
    if (me.char === 'linhhau' && !isProj && d < 4.8 && tt < 0.42 && this.cd('lh_bienhoa') && g.time >= this.parryAt && Math.random() < 0.4 + 0.4 * lv.dodge) {
      this.parryAt = g.time + 2.4;
      this.rx = { at: g.time + Math.max(0, tt - 0.24 + noise * 0.35), fn: () => { this.steer('back'); this.pulse('skl'); } };
      this.plan.length = 0; return false;
    }
    // --- Kastel: reads the line of fire and slides out of it (the slide shoots back); at point-blank he parries with the shotgun
    if (me.char === 'hoaluc') {
      if (!isProj && d < 3.8 && tt < 0.44 && tt > 0.08 && g.time >= this.parryAt && Math.random() < 0.3 + 0.4 * lv.dodge) {
        this.parryAt = g.time + 1.9;
        this.rx = { at: g.time + Math.max(0, tt - 0.17 + noise * 0.5), fn: () => { this.steer('back'); this.pulse('atk'); this.plan = [this.wait(0.5, 'none'), this.act('atk', 'fwd', 'truy')]; } };
        this.plan.length = 0; return false;
      }
      if (Math.random() < 0.25 + 0.55 * lv.dodge) {
        this.rx = { at: g.time + Math.max(0, tt - 0.15 + noise), fn: () => { this.wish.copy(fd.clone().applyAxisAngle(UP, sideSign * (isProj ? 1.5 : 0.9)).multiplyScalar(isProj ? 1 : -1)); this.pulse('dodge'); this.plan = [this.wait(0.12, 'fwd'), this.act('atk', 'none', 'slide-shot')]; } };
        this.plan.length = 0; return false;
      }
    }
    // --- Zenku: insulated plate against melee, smoke against shots, otherwise a springy sidestep
    if (me.char === 'thachhoc') {
      const th = me as unknown as ThachHoc;
      if (!isProj && d < 4.6 && tt < 0.44 && tt > 0.08 && g.time >= this.parryAt && Math.random() < 0.3 + 0.4 * lv.dodge) {
        this.parryAt = g.time + 1.9;
        this.rx = { at: g.time + Math.max(0, tt - 0.17 + noise * 0.5), fn: () => { this.steer('back'); this.pulse('atk'); this.plan = [this.wait(0.5, 'none'), this.act('atk', 'fwd', 'truy')]; } };
        this.plan.length = 0; return false;
      }
      if (isProj && d > 5 && this.cd('th_khoi') && th.afford('th_khoi') && Math.random() < 0.4) {
        this.rx = { at: g.time + Math.max(0, tt - 0.3), fn: () => { this.steer('back'); this.pulse('skl'); } };
        this.plan.length = 0; return false;
      }
    }
    // --- Quan Vũ: a sovereign does not scurry. He plants the dao and answers a blade with Phản Đao (←J) then the head-on counter; most pokes are simply absorbed.
    if (me.char === 'quanvu') {
      if (!isProj && d < 6.2 && tt < 0.44 && tt > 0.06 && g.time >= this.parryAt && Math.random() < 0.35 + 0.5 * lv.dodge) {
        this.parryAt = g.time + 1.9;
        this.rx = { at: g.time + Math.max(0, tt - 0.17 + noise * 0.5), fn: () => { this.steer('back'); this.pulse('atk'); this.plan = [this.wait(0.44, 'none'), this.act('atk', 'fwd', 'phankich')]; } };
        this.plan.length = 0; return false;
      }
      if (!isProj && Math.random() < 0.42) return false;
    }
    // --- Missile President: never trades — a back-hop with covering fire (←J) when pressed; his tower laughs at projectiles
    if (me.char === 'missile') {
      const mp = me as MissileFighter;
      if (isProj && mp.turret?.alive && Math.random() < 0.6) return false;
      if (!isProj && d < 6.5 && tt < 0.46 && tt > 0.06 && g.time >= this.parryAt && Math.random() < 0.4 + 0.45 * lv.dodge) {
        this.parryAt = g.time + 1.6;
        this.rx = { at: g.time + Math.max(0, tt - 0.16 + noise * 0.4), fn: () => { this.steer('back'); this.pulse('atk'); } };
        this.plan.length = 0; return false;
      }
    }
    // --- Odin: uses Con Mắt Tiên Tri (←J) to foresee and counter incoming strikes or blinks through space
    if (me.char === 'odin' && tt < 0.45 && tt > 0.06) {
      if (this.cd('od_tientri') && g.time >= this.parryAt && Math.random() < 0.38 + 0.45 * lv.dodge) {
        this.parryAt = g.time + 2.8;
        this.rx = { at: g.time + Math.max(0, tt - 0.22 + noise * 0.4), fn: () => { this.steer('back'); this.pulse('atk'); } };
        this.plan.length = 0; return false;
      }
      if (this.cd('od_dichchuyen') && d < 6.5 && Math.random() < 0.32) {
        this.rx = { at: g.time + Math.max(0, tt - 0.2), fn: () => { this.wish.set(fd.z * sideSign, 0, -fd.x * sideSign); this.pulse('dodge'); this.plan = [this.wait(0.06, 'fwd'), this.act('skl', 'fwd', 'blink')]; } };
        this.plan.length = 0; return false;
      }
    }
    // --- Loki: swaps places with an active Illusion Clone (←K) or triggers Thế Thân Xà Ảnh (←J) to slither behind the attacker!
    if (me.char === 'loki' && tt < 0.46 && tt > 0.06) {
      const lk = me as Loki;
      if (lk.activeClonesCount > 0 && this.cd('lk_hoanvi') && Math.random() < 0.42 + 0.35 * lv.adapt) {
        this.rx = { at: g.time + Math.max(0, tt - 0.2), fn: () => { this.steer('back'); this.pulse('skl'); } };
        this.plan.length = 0; return false;
      }
      if (this.cd('lk_thethan') && g.time >= this.parryAt && Math.random() < 0.36 + 0.45 * lv.dodge) {
        this.parryAt = g.time + 2.6;
        this.rx = { at: g.time + Math.max(0, tt - 0.22 + noise * 0.4), fn: () => { this.steer('back'); this.pulse('atk'); } };
        this.plan.length = 0; return false;
      }
    }
    // --- Kaito: slip through with the invulnerable Mikazuki dash and counter
    if (me.char === 'kaito' && !isProj && d < 6.5 && tt < 0.4 && tt > 0.2 && this.cd('mikazuki') && Math.random() < 0.28) {
      this.rx = { at: g.time + Math.max(0, tt - 0.3), fn: () => { this.steer('fwd'); this.pulse('skl'); } };
      this.plan.length = 0; return false;
    }
    if (Math.random() > 0.35 + 0.65 * lv.dodge) return false;           // chose to trade / tank
    // --- evasive step: perpendicular to projectiles, backward-diagonal for melee, sideways for dashes
    let dir: THREE.Vector3;
    if (isProj || foe.move?.dash) dir = new THREE.Vector3(fd.z * sideSign, 0, -fd.x * sideSign);
    else dir = fd.clone().negate().applyAxisAngle(UP, sideSign * 0.7);
    this.rx = { at: g.time + at, fn: () => {
      this.wish.copy(dir); this.pulse('dodge');
      // reaction → counter: the follow-up is a dash-slash (or a true counter on a perfect dodge)
      if (lv.aggr > 0.5 && Math.random() < 0.55 + 0.4 * lv.aggr) this.plan = [this.wait(0.1 + Math.random() * 0.08, 'fwd'), this.act('atk', 'fwd', 'counter')];
    } };
    this.plan.length = 0;
    return false;
  }

  // ----------------------------------------------------------- decisions
  private think() {
    const me = this.me, g = this.g;
    const lv = this.lv;
    const d = this.dist();
    this.thinkT = lv.think * (0.6 + Math.random() * 0.8);
    const f = this.flags();
    const vuln = this.foeVulnerable();
    if (me.haki >= 100 && this.foe.state !== 'ult' && (vuln || d < 8) && Math.random() < 0.8) { this.plan = [this.act('ult', 'none')]; return; }
    if (me.counterT > 0.15) { this.plan = [this.act('atk', 'none', 'counter')]; return; }
    if (Math.random() < lv.mistake * 0.5) { this.plan = [this.wait(0.2 + Math.random() * 0.3)]; return; }   // human-like hesitation
    // low health → play safer, high aggression → press
    const desperate = me.hp < me.maxHp * 0.3;
    void desperate; void g;
    switch (me.char) {
      case 'mihawk': this.plan = this.thinkMihawk(d, f, vuln); break;
      case 'sasuke': this.plan = this.thinkSasuke(d, f, vuln); break;
      case 'garou': this.plan = this.thinkGarou(d, f, vuln); break;
      case 'imu': this.plan = this.thinkImu(d, f, vuln); break;
      case 'naruto': this.plan = this.thinkNaruto(d, f, vuln); break;
      case 'huyenvan': this.plan = this.thinkHuyenVan(d, f, vuln); break;
      case 'cuongnham': this.plan = this.thinkCuongNham(d, f, vuln); break;
      case 'bangvuc': this.plan = this.thinkBangVuc(d, f, vuln); break;
      case 'quangtoc': this.plan = this.thinkQuangToc(d, f, vuln); break;
      case 'kagetsu': this.plan = this.thinkKagetsu(d, f, vuln); break;
      case 'bathien': this.plan = this.thinkBaThien(d, f, vuln); break;
      case 'thietquyen': this.plan = this.thinkThietQuyen(d, f, vuln); break;
      case 'kimquang': this.plan = this.thinkKimQuang(d, f, vuln); break;
      case 'vocuc': this.plan = this.thinkVoCuc(d, f, vuln); break;
      case 'tramvuong': this.plan = this.thinkTramVuong(d, f, vuln); break;
      case 'linhhau': this.plan = this.thinkLinhHau(d, f, vuln); break;
      case 'hoaluc': this.plan = this.thinkHoaLuc(d, f, vuln); break;
      case 'thachhoc': this.plan = this.thinkThachHoc(d, f, vuln); break;
      case 'quanvu': this.plan = this.thinkQuanVu(d, f, vuln); break;
      case 'shiva': this.plan = this.thinkShiva(d, f, vuln); break;
      case 'vishnu': this.plan = this.thinkVishnu(d, f, vuln); break;
      case 'brahma': this.plan = this.thinkBrahma(d, f, vuln); break;
      case 'missile': this.plan = this.thinkMissile(d, f, vuln); break;
      case 'chienthan': this.plan = this.thinkLubao(d, f, vuln); break;
      case 'nuvuong': this.plan = this.thinkHancock(d, f, vuln); break;
      case 'odin': this.plan = this.thinkOdin(d, f, vuln); break;
      case 'loki': this.plan = this.thinkLoki(d, f, vuln); break;
      case 'thor': this.plan = this.thinkThor(d, f, vuln); break;
      case 'thienco': this.plan = d > 4.5 ? [this.act('skl', 'fwd', 'repulsor'), this.strafe(0.5, 5.8)] : this.thinkKaito(d, f, vuln); break;
      case 'transon': this.plan = d > 5 ? [this.act('skl', 'none', 'shield'), this.approach(3)] : this.thinkKaito(d, f, vuln); break;
      default: this.plan = this.thinkKaito(d, f, vuln);
    }
  }

  private combo(n: number, i: Intent, finisher?: () => Task[]): Task[] {
    const t: Task[] = [this.act('atk', i)];
    for (let k = 1; k < n; k++) t.push(this.ready(true), this.act('atk', k === 1 && i === 'side' ? 'side' : i));
    if (finisher) t.push(...finisher());
    return t;
  }

  private thinkKaito(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr;
    const rushChain = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.2), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const launcher = (): Task[] => [
      this.act('atk', 'back', 'launcher'),
      { label: 'follow', t0: -1, timeout: 0.5, until: () => this.me.state !== 'attack' || !this.me.moveHitAny || !this.me.grounded, tick: () => { const me = this.me; if (me.state === 'attack' && me.move?.id === 'tenku' && me.mt > 0.09 && me.moveHitAny) this.pulse('jump'); } },
      { label: 'air', t0: -1, timeout: 0.9, until: () => this.me.grounded, tick: () => {
        const me = this.me;
        if (!me.grounded && (me.state === 'move' || (me.state === 'attack' && me.move && me.mt >= me.move.cancel * 0.9)) && me.airStep < 4 && this.dist() < 4.2) this.pulse('atk');
      } },
    ];
    if (vuln) {
      if (d > 5) return this.pick([[3, rushChain], [1.5, () => [this.act('skl', 'fwd')]]]);
      if (d < 3.8) return this.pick([[3, () => this.combo(4, 'none')], [2 * aggr, launcher], [1.2, () => this.combo(3, 'side')], [f.dodgy ? 0 : 0.8, () => [this.holdTask('skl', 0.7)]]]);
      return [this.approach(3.0, 0.1), ...this.combo(4, 'none')];
    }
    if (d > 5.2) {
      const pr = this.pick([
        [3 * aggr, () => [...rushChain()]],
        [this.cd('kojin') && d > 6 && d < 12.5 ? 1.8 : 0, () => [this.sprintTo(11), this.act('skl', 'fwd', 'kojin')]],
        [this.cd('mikazuki') && d < 10.5 ? 1.2 : 0, () => [this.act('skl', 'fwd')]],
        [(this.cd('hien') ? 1 : 0) * (f.rush ? 3 : 0.8), () => [this.act('skl', 'back')]],
        [f.kite || f.passive ? 1.8 : 0.5, () => [this.holdTask('atk', 0.66)]],
        [1.2 * (f.aggro || f.rush ? 2 : 1), () => [this.approach(7.5, 0.5, 1.2), this.retreat(0.45), this.strafe(0.5, 5.5)]],
        [f.kite ? 2.2 : 0.7, () => [this.sprintTo(4.5), ...this.combo(3, 'none')]],
      ]);
      return pr;
    }
    // close / mid-close game
    return this.pick([
      [3, () => [this.approach(2.9, 0.2), ...this.combo(4, 'none')]],
      [1.4 + (f.dodgy ? 1.6 : 0), () => [this.approach(3.0, 0.2), ...this.combo(3, 'side')]],
      [d < 3.6 ? 0.7 * aggr : 0, launcher],
      [1.3, () => [{ ...this.act('dodge', 'side', 'cross-up'), tick: () => { this.steer('side'); this.pulse('dodge'); } }, this.wait(0.1, 'fwd'), this.act('atk', 'fwd', 'kagero')]],
      [this.cd('mikazuki') ? 1.1 : 0, () => [this.act('skl', 'fwd')]],
      [(this.cd('arashi') ? 1 : 0) * (f.aggro || f.rush || d < 2.4 ? 1.6 : 0.5), () => [this.act('skl', 'none')]],
      [f.rush || f.aggro ? 2.2 : 0.6, () => [this.retreat(0.4, 6), this.strafe(0.35, 4.2)]],
      [f.dodgy ? 1.8 : 0.5, () => [this.approach(3.0, 0.1), this.act('atk', 'none'), this.ready(false, 0.5), this.wait(0.22), this.act('atk', 'none'), this.ready(true), this.act('atk', 'fwd')]],
    ]);
  }

  private thinkMihawk(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr;
    const base = (n: number) => [this.approach(3.9, 0.15), ...this.combo(n, 'none')];
    const rush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.2), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const hawk = (): Task[] => [this.act('skl', 'none', 'hawk')];
    if (vuln) {
      if (this.cd('m_senmetsu') && d < 8 && this.foe.state === 'down') return [this.holdTask('skl', 0.7)];
      if (d > 6.5) return this.pick([[2, () => [this.act('skl', 'fwd', 'kokuto')]], [2, rush], [this.cd('m_hawk') ? 2 : 0, hawk]]);
      return this.pick([[3, () => base(4)], [1.2, () => [this.approach(4.0), ...this.combo(3, 'side')]], [1, () => [this.approach(4.0), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')]]]);
    }
    if (d > 6.8) {
      return this.pick([
        [this.cd('m_hawk') ? 3 * (f.kite ? 1.8 : 1) : 0, hawk],
        [this.cd('m_kokuto') && d < 13 ? 1.4 : 0, () => [this.act('skl', 'fwd', 'kokuto')]],
        [2 * aggr, rush],
        [f.kite || f.passive ? 1.8 : 0.6, () => [this.holdTask('atk', 0.72)]],
        [1.1, () => [this.strafe(0.5, 6), this.act('atk', 'fwd')]],
        [this.cd('m_sansen') && f.rush ? 2.5 : 0, () => [this.act('skl', 'back')]],
      ]);
    }
    if (d > 4.3) {
      return this.pick([
        [3, () => base(4)],
        [2 * aggr, rush],
        [this.cd('m_hawk') ? 1.4 + (f.dodgy ? 0.8 : 0) : 0, hawk],
        [f.dodgy ? 2.2 : 0.8, () => [this.approach(4.4), this.act('atk', 'none'), this.ready(false, 0.6), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none')]],
        [1.1, () => [this.strafe(0.45, 5.0), this.act('atk', 'side'), this.ready(true), this.act('atk', 'side'), this.ready(true), this.act('atk', 'side')]],
        [f.rush || f.aggro ? 2 : 0.5, () => [this.strafe(0.5, 5.2)]],
      ]);
    }
    return this.pick([
      [3, () => this.combo(4, 'none')],
      [1.6, () => this.combo(3, 'side')],
      [(f.rush || f.aggro ? 2.4 : 0.8), () => [this.act('atk', 'back', 'parry'), this.wait(0.55), this.act('atk', 'fwd')]],
      [this.cd('m_sansen') ? 1.2 + (f.rush ? 1 : 0) : 0, () => [this.act('skl', 'back')]],
      [this.cd('m_shadow') ? 1.3 : 0, () => [{ ...this.act('dodge', 'side'), tick: () => { this.steer('side'); this.pulse('dodge'); } }, this.wait(0.1, 'fwd'), this.act('skl', 'fwd', 'shadow')]],
      [f.dodgy ? 2 : 0.7, () => this.combo(1, 'none').concat([this.ready(false, 0.6), this.wait(0.12), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')])],
      [1, () => [this.retreat(0.45, 6.5), ...(this.cd('m_hawk') ? hawk() : [])]],
    ]);
  }

  // ----------------------------------------------------------- Hư Vương: a controller. Sets rules (curse, domain), pins the foe, then punishes.
  private thinkImu(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const me = this.me as HuVuong, foe = this.foe, aggr = this.lv.aggr;
    const e = me.voidE;
    const curse = (): Task[] => [this.act('skl', 'none', 'curse')];
    const rift = (): Task[] => [this.act('skl', 'fwd', 'rift')];
    const wraith = (): Task[] => [this.act('skl', 'back', 'wraith')];
    const domain = (): Task[] => [this.holdTask('skl', 0.88)];
    const grasp = (): Task[] => [this.holdTask('atk', 0.62)];
    const sing = (): Task[] => [{ ...this.act('dodge', 'side', 'blink'), tick: () => { this.steer('side'); this.pulse('dodge'); } }, this.wait(0.12, 'none'), this.act('skl', 'none', 'singularity')];
    const close = (n: number): Task[] => [this.approach(3.6, 0.1), ...this.combo(n, 'none')];
    const afford = (id: string, cost: number) => this.cd(id) && e >= cost;
    // 1) the field is the plan: set it up once the foe is inside a comfortable range
    if (afford('h_domain', 40) && !me.field.on && d < 11 && d > 3 && this.foe.state !== 'ult') return this.pick([[3, domain], [1, curse]]);
    if (vuln) {
      if (foe.state === 'down' || foe.state === 'hurt') { if (d < 3.8) return this.combo(4, 'none'); if (afford('h_rift', 20)) return rift(); }
      if (d > 5.5) return this.pick([[afford('h_rift', 20) ? 3 : 0, rift], [afford('h_grasp', 15) && d < 9 ? 2.2 : 0, grasp], [afford('h_curse', 18) ? 1.6 : 0, curse], [1, () => [this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')]]]);
      return this.pick([[3, () => close(4)], [afford('h_grasp', 15) ? 2 : 0, grasp], [1.2, () => close(3)]]);
    }
    // 2) keep the opponent *under the rules*: curse first, pins second
    if (d > 8) return this.pick([
      [afford('h_curse', 18) && foe.curseT <= 0 ? 3 * (f.kite ? 1.4 : 1) : 0, curse],
      [afford('h_rift', 20) ? 2.4 + (f.dodgy ? -0.8 : 0.4) : 0, rift],
      [afford('h_wraith', 28) && !me.wraiths.length ? 2.2 : 0, wraith],
      [afford('h_singularity', 25) && d < 12 ? 1.4 : 0, sing],
      [f.rush ? 0.5 : 1.2 * aggr, () => [this.approach(6.0, 0.4, 1.0), this.strafe(0.5, 6.5)]],
    ]);
    if (d > 4.2) return this.pick([
      [afford('h_grasp', 15) && d < 9 ? 3 + (f.dodgy ? -1.5 : 0) : 0, grasp],
      [afford('h_rift', 20) ? 2.2 : 0, rift],
      [afford('h_wraith', 28) && !me.wraiths.length ? 2.4 : 0, wraith],
      [afford('h_singularity', 25) ? 1.8 + (f.dodgy ? 1.5 : 0) : 0, sing],
      [afford('h_curse', 18) && foe.curseT <= 0 ? 2 : 0, curse],
      [2.2 * aggr, () => [this.act('atk', 'fwd'), this.ready(true, 1.2), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')]],
      [1.1, () => [this.strafe(0.45, 6)]],
    ]);
    // close range: pressure wave to peel away, otherwise short chains that end in slow/crush
    return this.pick([
      [3, () => this.combo(4, 'none')],
      [(f.rush || f.aggro ? 2.6 : 0.8) * (e >= 10 ? 1 : 0), () => [this.act('atk', 'back', 'pulse')]],
      [afford('h_grasp', 15) && !f.dodgy ? 1.8 : 0, grasp],
      [1.4, () => this.combo(3, 'side')],
      [afford('h_curse', 18) && foe.curseT <= 0 ? 2 : 0, curse],
      [afford('h_singularity', 25) ? 1.2 : 0, sing],
      [(f.rush || f.aggro) ? 2 : 0.5, () => [{ ...this.act('dodge', 'back'), tick: () => { this.steer('back'); this.pulse('dodge'); } }, this.wait(0.15, 'none'), ...(afford('h_rift', 20) ? rift() : curse())]],
    ]);
  }

  private thinkHuyenVan(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const me = this.me as HuyenVan, foe = this.foe, aggr = this.lv.aggr;
    const stones = me.orbit.length;
    const gripCombo = (): Task[] => {
      let sent = false; const squeeze = Math.random() < 0.5;
      return [this.act('skl', 'none', 'grip'),
        { label: 'grip-follow', t0: -1, timeout: 2.0, until: () => !me.seized && me.state !== 'attack', tick: () => {
          this.steer('none');
          if (!sent && me.seized && me.state === 'attack' && me.move?.id === 'hv_grip' && me.mt >= 0.62) { sent = true; this.pulse(squeeze ? 'skl' : 'atk'); }
        } }];
    };
    const base = (n: number): Task[] => this.combo(n, 'none');
    const pokes = (): Task[] => [this.approach(5.4, 0.3, 1.2), ...this.combo(4, 'none')];
    const orbit = (): Task[] => [this.act('atk', 'side'), this.ready(false, 0.7), this.act('atk', 'side'), this.ready(false, 0.7), this.act('atk', 'side'), this.ready(false, 0.8), this.act('atk', 'side')];
    const rain = (): Task[] => [this.act('jump', 'none'), this.wait(0.28), this.act('skl', 'none', 'rain')];
    const canGrip = this.cd('hv_grip') && grabbable(foe) && d < 10.5;
    if (vuln) {
      if (foe.state === 'down' && this.cd('hv_gravity') && d < 9) return [this.holdTask('skl', 0.78)];
      if (canGrip) return gripCombo();
      return this.pick([[3, pokes], [stones >= 3 ? 2 : 0, () => [this.act('atk', 'none'), this.ready(false, 0.6), this.act('atk', 'none'), this.ready(false, 0.6), this.act('atk', 'none'), this.ready(false, 0.6), this.act('atk', 'none')]], [this.cd('hv_rift') ? 1 : 0, () => [this.act('skl', 'fwd')]]]);
    }
    if (d > 8.5) {
      return this.pick([
        [canGrip ? 2.6 : 0, gripCombo],
        [this.cd('hv_rain') ? 1.4 * (this.mem.dodges > 3 ? 2 : 1) : 0, rain],
        [1.8, orbit],
        [this.cd('hv_rift') ? 1.2 : 0, () => [this.act('skl', 'fwd')]],
        [this.cd('hv_gravity') ? 1.4 + (this.mem.idle > 1.5 ? 2 : 0) : 0, () => [this.holdTask('skl', 0.78)]],
        [f.kite || f.passive ? 1.8 : 0.6, () => [this.holdTask('atk', 0.6)]],
        [1, () => [this.approach(7.2, 0.4, 1.4)]],
      ]);
    }
    if (d > 4.2) {
      return this.pick([
        [canGrip ? 3 : 0, gripCombo],
        [3, pokes],
        [1.6 * aggr, orbit],
        [this.cd('hv_vortex') ? 1.2 + (f.dodgy ? 1.6 : 0) : 0, () => [{ ...this.act('dodge', 'fwd'), tick: () => { this.steer('fwd'); this.pulse('dodge'); } }, this.wait(0.12, 'none'), this.act('skl', 'none', 'vortex')]],
        [2 * aggr, () => [this.act('atk', 'fwd'), this.ready(true, 1.2), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')]],
        [this.cd('hv_rift') ? 1.4 : 0, () => [this.act('skl', 'fwd')]],
        [f.rush || f.aggro ? 1.8 : 0.4, () => [this.act('skl', 'back')]],
        [this.cd('hv_gravity') ? (f.passive || f.dodgy ? 2 : 0.7) : 0, () => [this.holdTask('skl', 0.78)]],
      ]);
    }
    return this.pick([
      [this.cd('hv_bubble') ? 1.4 + (f.rush || f.aggro ? 2 : 0) : 0, () => [this.act('skl', 'back')]],
      [2, () => [this.act('atk', 'back', 'repel'), this.wait(0.35), ...pokes()]],
      [canGrip ? 3 : 0, gripCombo],
      [2.2, () => base(3)],
      [1.4, () => [this.retreat(0.45, 7), ...orbit()]],
      [this.cd('hv_vortex') ? 1.2 : 0, () => [this.act('skl', 'none', 'vortex')]],
    ]);
  }

  /** Cương Nham: relentless forward pressure, big armoured blows, lava zoning, heat spent on huge skills */
  private thinkCuongNham(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const me = this.me as CuongNham, aggr = this.lv.aggr, od = me.overdriveT > 0;
    const can = (id: string) => this.cd(id) && (od || me.heat >= (CN_COST[id] ?? 0));
    const chain = (n: number, i: 'none' | 'fwd' | 'side' = 'none'): Task[] => [this.approach(2.6, 0.12, 2.0), ...this.combo(n, i)];
    const rush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.3), this.act('atk', 'fwd'), this.ready(true, 1.0), this.act('atk', 'fwd'), this.ready(true, 1.3), this.act('atk', 'fwd')];
    const megapunch = (): Task[] => [this.approach(3.6, 0.1, 1.6), this.holdTask('atk', 0.72)];
    const erupt = (): Task[] => [this.holdTask('skl', 0.82), this.wait(1.6)];
    if (vuln) {
      if (d > 5) return this.pick([[3, rush], [can('l_tide') ? 2 : 0, () => [this.act('skl', 'none', 'tide'), ] ], [can('l_fissure') ? 2 : 0, () => [this.act('skl', 'fwd')]]]);
      return this.pick([[3, () => chain(4)], [1.4, megapunch], [can('l_erupt') ? 1.5 : 0, erupt]]);
    }
    if (d > 8.5) {
      return this.pick([
        [this.cd('l_magma') ? 3.2 : 0, () => [this.act('skl', 'none', 'magma'), this.wait(0.7), ...(this.cd('l_magma') ? [] : [this.approach(6, 0.3, 1.2)])]],
        [can('l_tide') && d < 13.5 ? 2 : 0, () => [this.sprintTo(11), { ...this.act('dodge', 'fwd'), tick: () => { this.steer('fwd'); this.pulse('dodge'); } }, this.wait(0.1, 'fwd'), this.act('skl', 'fwd', 'tide')]],
        [can('l_fissure') ? 2 : 0, () => [this.act('skl', 'fwd')]],
        [can('l_erupt') ? (f.passive || f.kite ? 3 : 1.2) : 0, erupt],
        [2 * aggr, () => [this.approach(3.8, 0.25, 3.0), ...this.combo(3, 'none')]],
        [f.kite ? 2 : 0.6, rush],
      ]);
    }
    if (d > 4.2) {
      return this.pick([
        [3, () => chain(4)],
        [2.2 * aggr, rush],
        [this.cd('l_magma') ? 1.4 : 0, () => [this.act('skl', 'none', 'magma')]],
        [can('l_fissure') ? 1.6 : 0, () => [this.act('skl', 'fwd')]],
        [f.passive || f.dodgy ? 1.6 : 0.3, megapunch],
        [can('l_erupt') ? (f.dodgy ? 1.2 : 0.6) : 0, erupt],
        [can('l_meteor') ? 0.6 : 0, () => [this.act('jump', 'none'), this.wait(0.26), this.act('skl', 'none', 'meteor')]],
      ]);
    }
    return this.pick([
      [3, () => this.combo(4, 'none')],
      [1.6, () => this.combo(3, 'side')],
      [f.rush || f.aggro ? 2.4 : 0.7, () => [this.act('atk', 'back', 'crust'), this.wait(0.7), this.act('atk', 'fwd')]],
      [can('l_vent') ? (f.aggro || f.rush ? 2.6 : 0.9) : 0, () => [this.act('skl', 'back')]],
      [1.2, megapunch],
      [can('l_erupt') && f.passive ? 1.6 : 0, erupt],
      [f.dodgy ? 1.8 : 0.6, () => [this.act('atk', 'none'), this.ready(false, 0.6), this.wait(0.2), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')]],
    ]);
  }



  /** Naruto Uzumaki AI: summons Shadow Clones, coordinates surround blitzes, swaps positions, and chains Rasengan / Rasenshuriken */
  private thinkNaruto(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr;
    const rushChain = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.1), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const airLauncher = (): Task[] => [
      this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd', 'uzumakilaunch'),
      { label: 'follow', t0: -1, timeout: 0.5, until: () => this.me.state !== 'attack' || !this.me.moveHitAny || !this.me.grounded, tick: () => { const me = this.me; if (me.state === 'attack' && me.move?.id === 'n_uzumakilaunch' && me.mt > 0.14 && me.moveHitAny) this.pulse('jump'); } },
      { label: 'air', t0: -1, timeout: 0.9, until: () => this.me.grounded, tick: () => {
        const me = this.me;
        if (!me.grounded && (me.state === 'move' || (me.state === 'attack' && me.move && me.mt >= me.move.cancel * 0.9)) && me.airStep < 4 && this.dist() < 4.5) this.pulse('atk');
      } },
    ];

    if (vuln) {
      if (this.cd('n_kuramamode') && d < 6.0) return [this.holdTask('skl', 0.7)];
      if (d > 5.5) return this.pick([[2.8, () => [this.act('skl', 'fwd', 'rasenganbarrage')]], [2.5, () => [this.act('skl', 'back', 'rasenshuriken')]], [2.0, rushChain]]);
      return this.pick([[3.2, () => [this.approach(2.8), ...this.combo(4, 'none')]], [2.2 * aggr, airLauncher], [1.5, () => [this.holdTask('atk', 0.62)]]]);
    }

    if (d > 5.8) {
      return this.pick([
        [this.cd('n_kagebunshin') ? 3.5 : 0, () => [this.act('skl', 'none', 'kagebunshin')]],
        [this.cd('n_rasenshuriken') ? 2.8 * (f.kite ? 1.6 : 1) : 0, () => [this.act('skl', 'back', 'rasenshuriken')]],
        [this.cd('n_rasenganbarrage') && d < 12.5 ? 2.6 : 0, () => [this.act('skl', 'fwd', 'rasenganbarrage')]],
        [2.6 * aggr, rushChain],
        [this.cd('n_kuramamode') ? 2.0 : 0, () => [this.holdTask('skl', 0.7)]],
        [1.6, () => [this.sprintTo(5.0), this.act('skl', 'fwd', 'kuramaclaw')]],
      ]);
    }

    // Close / mid-close: clone pressure, tactical Clone Swap, and Rasengan finishers
    return this.pick([
      [3.2, () => [this.approach(2.7, 0.2), ...this.combo(4, 'none')]],
      [2.6 * aggr, airLauncher],
      [this.cd('n_kagebunshin') ? 2.4 : 0, () => [this.act('skl', 'none', 'kagebunshin')]],
      [1.8, () => [this.act('atk', 'back', 'cloneSwap'), this.ready(false, 0.45), ...this.combo(3, 'none')]],
      [1.7 + (f.dodgy ? 1.4 : 0), () => [this.approach(3.0, 0.2), ...this.combo(3, 'side')]],
      [1.6, () => [{ ...this.act('dodge', 'side'), tick: () => { this.steer('side'); this.pulse('dodge'); } }, this.wait(0.08, 'fwd'), this.act('atk', 'fwd', 'shunshin')]],
      [this.cd('n_rasenganbarrage') ? 1.5 : 0, () => [this.act('skl', 'fwd')]],
      [f.passive ? 1.6 : 0.6, () => [this.holdTask('atk', 0.62)]],
    ]);
  }

  private thinkBangVuc(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const me = this.me as BangVuc, foe = this.foe, aggr = this.lv.aggr, adapt = this.lv.adapt;
    const can = (id: string) => this.cd(id) && me.cold >= (BV_COST[id] ?? 0);
    const tier = frostTier(foe), locked = isIceLocked(foe), slipping = offBalance(foe) && !locked;
    const foeIce = me.iceUnder(foe.pos), myIce = me.onIce;
    const heavyFinish = (): Task[] => this.pick([[3, () => [this.holdTask('atk', 0.66)]], [2, () => [this.act('atk', 'side'), this.ready(false, 0.8), this.act('atk', 'side')]], [1.5, () => [this.act('atk', 'fwd'), this.ready(false, 0.9), this.act('atk', 'fwd')]]]);
    if (locked) { this.insightText = 'Đối thủ bị đóng băng → bot áp sát tung đòn nặng Vỡ Băng'; return d > 3.4 ? [this.approach(2.6, 0.05, 1.1), ...heavyFinish()] : heavyFinish(); }
    if (slipping) { this.insightText = 'Đối thủ trượt ngã trên băng → bot trừng phạt'; return [this.approach(2.4, 0.05, 0.9), ...this.combo(4, 'none')]; }
    if (vuln) return d > 4.5 ? [this.approach(3.2, 0.1, 1.4), ...this.combo(4, 'fwd')] : this.pick([[3, () => this.combo(4, 'none')], [1.6, () => this.combo(3, 'side')]]);
    if (tier >= 2) { this.insightText = 'Đối thủ tê liệt, không thể né → bot dồn ép bằng vũ khí băng'; return this.pick([[3, () => [this.approach(3.4, 0.1, 1.5), ...this.combo(4, 'fwd')]], [can('ice_age') && d < 7 ? 2.2 : 0, () => [this.holdTask('skl', 0.82), this.wait(0.8)]], [1.4, () => [this.approach(3, 0.1, 1.3), this.holdTask('atk', 0.66)]]]); }
    // ---- set up the territory ----
    if (!myIce && !foeIce && can('ice_field') && d < 10 && Math.random() < 0.55) { this.insightText = 'Bot đóng băng mặt đất để tạo lãnh địa'; return [{ ...this.act('dodge', 'fwd', 'skate'), tick: () => { this.steer('fwd'); this.pulse('dodge'); } }, this.wait(0.06, 'fwd'), this.act('skl', 'none', 'field')]; }
    const opts: [number, () => Task[]][] = [
      [can('ice_wall') && me.ice.walls.length === 0 && d > 3.5 && d < 12 ? (f.kite || f.dodgy ? 2.8 : 1.1) * (0.5 + adapt) : 0, () => [this.act('skl', 'fwd', 'wall'), this.approach(3, 0.1, 1.6), ...this.combo(3, 'fwd')]],
      [can('ice_trap') && me.ice.traps.length < 3 && d > 3 && d < 11 ? (f.kite || f.passive ? 2.2 : 1.0) : 0, () => [this.act('skl', 'back', 'trap'), this.strafe(0.5, 5)]],
      [can('ice_spikes') && d > 3.8 && d < 11 ? 1.6 : 0, () => [this.act('skl', 'none', 'spikes'), this.approach(3, 0.1, 1.2)]],
      [can('ice_age') && d < 7 && tier >= 1 ? 1.8 : 0, () => [this.holdTask('skl', 0.82), this.wait(0.7)]],
      [d > 4.5 && d < 9 ? (myIce ? 2.6 : 1.2) * aggr : 0, () => this.combo(3, 'fwd')],
      [d > 5 ? 1.2 : 0, () => [this.approach(3.6, 0.2, 2.0), ...this.combo(3, 'none')]],
      [d < 4.2 ? 3 * aggr : 0, () => this.combo(4, 'none')],
      [d < 4.2 ? (foeIce ? 2.4 : 1.0) : 0, () => this.combo(3, 'side')],
      [d < 4 && (f.rush || f.aggro) ? 1.6 : 0, () => [this.act('atk', 'back', 'mirror'), this.ready(false, 0.8)]],
      [d < 6 ? 0.8 : 0, () => [this.approach(3.4, 0.1, 1.2), this.holdTask('atk', 0.66)]],
      [0.6, () => [this.strafe(0.6, 4.6)]],
    ];
    return this.pick(opts);
  }

  private thinkQuangToc(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const me = this.me as QuangToc, aggr = this.lv.aggr;
    const can = (id: string) => this.cd(id) && me.photon >= (QT_COST[id] ?? 0);
    const m = me.markerCount;
    const flank = (): Task[] => [{ ...this.act('dodge', 'none', 'lightstep'), tick: () => { this.wish.set(0, 0, 0); this.pulse('dodge'); } }, this.wait(0.1, 'none'), ...this.combo(3, 'none')];
    if (vuln) {
      if (d > 5) return m ? flank() : [this.act('atk', 'fwd', 'dart'), this.ready(true, 0.8), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
      return this.pick([[3, () => this.combo(4, 'none')], [1.5, () => this.combo(3, 'side')], [aggr, () => [this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')]]]);
    }
    if (m > 0 && d < 12) this.insightText = 'Bot đặt Quang Ấn quanh bạn → chuẩn bị đánh từ hướng bất ngờ';
    const opts: [number, () => Task[]][] = [
      [can('lux_marker') && m < 2 && d < 13 ? 2.4 : 0, () => [this.act('skl', 'fwd', 'marks'), this.strafe(0.4, 7)]],
      [m >= 1 && d < 12 ? 2.6 * aggr : 0, flank],
      [can('lux_prism') && m >= 2 && d < 10 ? 2.4 : 0, () => [{ ...this.act('dodge', 'side', 'dash'), tick: () => { this.steer('side'); this.pulse('dodge'); } }, this.wait(0.05, 'side'), this.act('skl', 'none', 'prism')]],
      [can('lux_beam') && d > 4.5 && d < 17 ? (f.kite || f.passive ? 2.6 : 1.3) : 0, () => [this.act('skl', 'none', 'beam'), this.strafe(0.5, 7)]],
      [can('lux_nova') && d > 4 && d < 13 && (f.passive || f.kite) ? 1.6 : 0, () => [this.holdTask('skl', 0.76), this.strafe(0.6, 8)]],
      [can('lux_rain') && d < 7 && (f.rush || f.aggro) ? 2 : 0, () => [this.act('skl', 'back', 'rain'), this.strafe(0.5, 8)]],
      [can('lux_clones') && d < 8 ? 1.0 : 0, () => [this.act('jump', 'none'), this.wait(0.16), this.act('skl', 'none', 'clones'), this.wait(0.5)]],
      [d > 3.5 && d < 9 ? 1.5 : 0, () => [this.holdTask('atk', 0.6)]],
      [d > 4.5 && d < 11 ? 1.6 * aggr : 0, () => [this.act('atk', 'fwd', 'dart'), this.ready(true, 0.9), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')]],
      [d < 4.5 ? 2.6 * aggr : 0, () => this.combo(4, 'none')],
      [d < 4.5 ? 1.6 : 0, () => this.combo(3, 'side')],
      [d < 4 && (f.rush || f.aggro) ? 1.4 : 0, () => [this.act('atk', 'back', 'refract'), this.ready(false, 0.7)]],
      [d < 3.5 ? 1.2 : 0, () => [{ ...this.act('dodge', 'back', 'away'), tick: () => { this.steer('back'); this.pulse('dodge'); } }, this.strafe(0.4, 7.5)]],
      [0.7, () => [this.strafe(0.6, 7.2)]],
    ];
    return this.pick(opts);
  }

  private thinkKagetsu(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const me = this.me as Kagetsu, foe = this.foe, aggr = this.lv.aggr;
    const cd = (id: string) => this.cd(id);
    const clone = (): Task[] => [this.act('skl', 'fwd', 'clone')];
    const swap = (): Task[] => [this.act('skl', 'back', 'swap')];
    const fire = (): Task[] => [this.act('skl', 'none', 'fire'), this.strafe(0.4, 6)];
    const phantom = (): Task[] => [{ ...this.act('dodge', 'fwd', 'step'), tick: () => { this.steer('fwd'); this.pulse('dodge'); } }, this.wait(0.1, 'fwd'), this.act('skl', 'none', 'phantom')];
    const colossus = (): Task[] => [this.holdTask('skl', 0.82)];
    const gaze = (): Task[] => [this.holdTask('atk', 0.62)];
    const close = (n: number, i: 'none' | 'side' | 'fwd' = 'none'): Task[] => [this.approach(3.6, 0.12), ...this.combo(n, i)];
    const live = me.clones.filter((c) => c.alive).length;
    if (live < me.maxClones && cd('k_clone') && d > 3 && foe.state !== 'ult') return clone();
    if ((me.moon >= 50 || me.phase >= 2) && !me.armor && cd('k_colossus') && d < 13 && foe.state !== 'ult') return colossus();
    if (vuln || foe.state === 'hurt' || foe.state === 'down') {
      if (d < 3.8) return this.pick([[3, () => this.combo(4, 'none')], [1.6, () => this.combo(4, 'side')]]);
      return this.pick([[cd('k_phantom') ? 3 : 0, phantom], [2, () => close(4)], [cd('k_swap') ? 1.5 : 0, swap]]);
    }
    if (d > 9) return this.pick([
      [cd('k_fire') || cd('k_thorn') || cd('k_dragon') ? 3 * (f.kite ? 1.4 : 1) : 0, fire], [cd('k_gaze') ? 1.8 : 0, gaze],
      [cd('k_phantom') ? 1.8 : 0, phantom], [2 * aggr, () => [this.approach(6, 0.3, 1.8), this.strafe(0.4, 6)]],
    ]);
    if (d > 4.4) return this.pick([
      [cd('k_phantom') ? 2.6 : 0, phantom], [cd('k_swap') ? 2.2 : 0, swap], [cd('k_gaze') && f.dodgy ? 2.6 : cd('k_gaze') ? 1.2 : 0, gaze],
      [cd('k_fire') ? 1.8 : 0, fire], [2.2 * aggr, () => this.combo(4, 'fwd')], [1, () => [this.strafe(0.5, 5.5)]],
    ]);
    return this.pick([
      [3, () => this.combo(4, 'none')], [1.8, () => this.combo(4, 'side')], [cd('k_swap') ? 1.5 : 0, swap],
      [f.rush || f.aggro ? 2 : 0.6, () => [this.act('atk', 'back', 'read')]], [cd('k_gaze') && !f.dodgy ? 1.2 : 0, gaze], [1.2, () => this.combo(3, 'fwd')],
    ]);
  }

  private thinkBaThien(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr, bt = this.me as BaThien;
    const grabSlam = (): Task[] => [this.approach(2.6, 0.1, 1.4), this.act('atk', 'fwd'), this.ready(true, 1.0), this.act('atk', 'fwd', 'seize')];
    const pullCombo = (): Task[] => [this.act('skl', 'none', 'pull'), this.ready(false, 1.2), ...this.combo(3, 'none')];
    const wellThenPress = (): Task[] => [this.act('skl', 'back', 'well'), this.ready(false, 1.0), this.sprintTo(4.2), ...this.combo(3, 'fwd')];
    const lance = (): Task[] => [this.holdTask('skl', 0.66)];
    const megaton = (): Task[] => [this.holdTask('atk', 0.7)];
    const heavyChain = (): Task[] => [this.act('atk', 'none'), this.ready(true, 1.1), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none')];
    const collapse = bt.collapseT > 0;
    if (vuln) {
      if (d > 6 && this.cd('b_danluc')) return pullCombo();
      if (d > 5 && bt.core >= 25 && this.cd('b_tinhhach')) return lance();
      if (d < 3.6) return this.pick([[3, grabSlam], [2 * aggr, megaton], [2, heavyChain], [this.cd('b_nentinh') ? 1.5 : 0, () => [this.act('skl', 'fwd', 'crush')]]]);
      return [this.approach(3.0, 0.1), ...heavyChain()];
    }
    if (d > 6) {
      return this.pick([
        [this.cd('b_danluc') ? 3.2 : 0, pullCombo],
        [this.cd('b_trongtruong') && (f.kite || f.passive || f.dodgy) ? 2.6 : 0.8, wellThenPress],
        [bt.core >= 25 && this.cd('b_tinhhach') && d < 14 ? 2.0 : 0, lance],
        [this.cd('b_nentinh') && d < 10 ? 1.6 * aggr : 0, () => [this.sprintTo(8), this.act('skl', 'fwd', 'crush')]],
        [2 * aggr, () => [this.sprintTo(5), this.act('atk', 'fwd', 'shoulder'), this.ready(true), this.act('atk', 'fwd')]],
        [1.2, () => [this.approach(4.5, 0.3, 1.6), ...heavyChain()]],
      ]);
    }
    return this.pick([
      [3, () => [this.approach(3.0, 0.15), ...heavyChain()]],
      [2.2 * aggr + (collapse ? 1.5 : 0), grabSlam],
      [this.cd('b_xungap') && (f.aggro || f.rush) ? 2.2 : 0.5, () => [this.act('skl', 'fwd', 'push'), this.ready(false, 0.8), ...(this.cd('b_danluc') ? [this.act('skl', 'none', 'pull')] : [this.sprintTo(4)])]],
      [this.cd('b_danluc') && d > 3.5 ? 1.6 : 0, pullCombo],
      [1.4, () => this.combo(3, 'side')],
      [f.dodgy ? 1.8 : 0.6, () => [this.act('atk', 'back', 'absorb-bait'), this.wait(0.5), this.act('atk', 'fwd')]],
      [d < 3.4 ? 1.2 : 0, megaton],
      [this.cd('b_trongtruong') ? 0.9 : 0, wellThenPress],
    ]);
  }

  private thinkThietQuyen(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr, tq = this.me as ThietQuyen;
    const boxing = (): Task[] => [this.approach(2.4, 0.15), this.act('atk', 'none'), this.ready(true, 1.0), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none')];
    const rushCombo = (): Task[] => [this.sprintTo(4.5), this.act('atk', 'fwd', 'xung'), this.ready(true, 1.0), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const launchPlunge = (): Task[] => [this.approach(2.4, 0.1), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none', 'upper'),
      { label: 'tq_air', t0: -1, timeout: 1.1, until: () => this.me.grounded && this.me.state !== 'attack', tick: () => { const me = this.me; if (me.grounded && me.state === 'move' && me.moveHitAny) this.pulse('jump'); else if (!me.grounded && me.state === 'move' && me.vel.y < 2) this.pulse(this.cd('tq_thiengiang') ? 'skl' : 'atk'); } }];
    const megaton = (): Task[] => [this.approach(3.0, 0.1), this.holdTask('atk', 0.9 + Math.random() * 0.6)];
    const cannons = (): Task[] => [this.act('skl', 'none', 'cannon'), this.ready(false, 1.1)];
    const quake = (): Task[] => [this.approach(4.5, 0.1), this.act('skl', 'back', 'quake'), this.ready(false, 1.2), this.sprintTo(3.5), this.act('atk', 'fwd')];
    const barrage = (): Task[] => [this.sprintTo(3.8), this.act('skl', 'none', 'barrage')];
    const bigBall = (): Task[] => [this.holdTask('skl', 0.7)];
    const iron = tq.ironT > 0;
    if (vuln) {
      if (d < 3.4) return this.pick([[3, boxing], [2.2 * aggr, launchPlunge], [this.cd('tq_bachliet') ? 1.6 : 0, barrage], [1.8, megaton]]);
      if (d < 9 && this.cd('tq_loibo')) return [this.act('skl', 'fwd', 'loibo'), this.ready(true, 0.9), ...boxing().slice(1)];
      return rushCombo();
    }
    if (d > 7) {
      return this.pick([
        [this.cd('tq_phaocau') ? 2.6 + (f.kite ? 1.5 : 0) : 0, cannons],
        [this.cd('tq_daiphao') && (tq.spirit >= 30 || iron) && d < 16 ? 1.8 : 0, bigBall],
        [this.cd('tq_loibo') && d < 12 ? 2.2 * aggr + 0.6 : 0, () => [this.act('skl', 'fwd', 'loibo'), this.ready(true, 0.9), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none')]],
        [2.4 * aggr + 0.5, rushCombo],
        [1.0, () => [this.approach(4, 0.4, 1.8), ...boxing()]],
      ]);
    }
    return this.pick([
      [3 + (iron ? 1 : 0), boxing],
      [2 * aggr, rushCombo],
      [1.6 + aggr, launchPlunge],
      [1.2, () => this.combo(3, 'side')],
      [this.cd('tq_diachan') && (f.dodgy || f.aggro) ? 2.0 : 0.6, quake],
      [this.cd('tq_bachliet') && d < 5 ? 1.4 * aggr : 0, barrage],
      [d < 3.6 ? 1.3 + (iron ? 1 : 0) : 0, megaton],
      [f.aggro || f.rush ? 1.6 : 0.4, () => [this.act('atk', 'back', 'parry-bait'), this.wait(0.4), this.act('atk', 'fwd')]],
    ]);
  }

  private thinkKimQuang(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr, kq = this.me as KimQuang;
    const palms = (): Task[] => [this.approach(2.6, 0.15), this.act('atk', 'none'), this.ready(true, 1.0), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none')];
    const reach = (): Task[] => [this.act('atk', 'fwd'), this.ready(false, 0.9), this.act('atk', 'fwd', 'reach')];
    const clapChain = (): Task[] => [this.approach(4.5, 0.2), this.act('atk', 'fwd'), this.ready(false), this.act('atk', 'fwd'), this.ready(false), this.act('atk', 'fwd', 'clap')];
    const sweep = (): Task[] => [this.approach(3.6, 0.2), this.act('atk', 'side'), this.ready(false), this.act('atk', 'side', 'sweep')];
    const wave = (): Task[] => [this.act('skl', 'none', 'wave'), this.ready(false, 0.8)];
    const sky = (): Task[] => [this.act('skl', 'back', 'sky'), this.ready(false, 1.0), ...(this.cd('kq_chanba') ? wave() : [this.strafe(0.6, 7)])];
    const barrage = (): Task[] => [this.approach(4.0, 0.1), this.act('skl', 'fwd', 'barrage')];
    const meditate = (): Task[] => [this.retreat(0.5, 9), this.holdTask('skl', 0.9 + Math.random() * 0.8)];
    const chargePalm = (): Task[] => [this.approach(5.5, 0.1), this.holdTask('atk', 0.8 + Math.random() * 0.5)];
    const charge = (): Task[] => [this.sprintTo(7), this.act('skl', 'none', 'avcharge')];
    const rich = kq.quang >= 55 || kq.manifest;
    if (vuln) {
      if (d < 3.2) return this.pick([[3, palms], [this.cd('kq_lienquyen') ? 2 : 0, () => [this.act('skl', 'fwd', 'barrage')]], [1.4, sweep]]);
      if (d < 11) return this.pick([[2.5, reach], [this.cd('kq_thienthu') ? 2 : 0, sky], [1.5, chargePalm], [this.cd('kq_xungphong') ? 1.2 * aggr : 0, charge]]);
      return this.cd('kq_chanba') ? wave() : [this.approach(6, 0.2)];
    }
    if (d > 9) {
      return this.pick([
        [this.cd('kq_chanba') ? 2.6 : 0, wave],
        [this.cd('kq_thienthu') ? 2.2 + (f.passive || f.kite ? 1.2 : 0) : 0, sky],
        [!rich && this.cd('kq_thiendinh') ? 2.4 : 0.4, meditate],
        [this.cd('kq_xungphong') && d < 14 ? 1.4 * aggr : 0, charge],
        [1.2, () => [this.approach(6, 0.3, 1.6), ...reach()]],
      ]);
    }
    if (d > 4.2) {
      return this.pick([
        [2.6, reach],
        [1.8, clapChain],
        [this.cd('kq_thienthu') ? 1.6 : 0, sky],
        [this.cd('kq_chanba') ? 1.4 : 0, wave],
        [1.2, sweep],
        [1.2, chargePalm],
        [this.cd('kq_lienquyen') ? 1.2 * aggr : 0, barrage],
        [!rich && this.cd('kq_thiendinh') && f.passive ? 1.6 : 0.2, meditate],
      ]);
    }
    return this.pick([
      [2.4, palms],
      [1.8, sweep],
      [this.cd('kq_lienquyen') ? 1.8 * aggr + 0.4 : 0, barrage],
      [f.aggro || f.rush ? 2 : 0.6, () => [this.act('atk', 'back', 'guard-bait'), this.wait(0.45), this.act('atk', 'fwd')]],
      [1.2, () => [this.retreat(0.5, 5.5), ...reach()]],
      [this.cd('kq_chanba') && f.rush ? 1.4 : 0.3, wave],
    ]);
  }

  private thinkVoCuc(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr;
    const vc = this.me as VoCuc;
    const hasNode = vc.nodes.length > 0;
    const attractThenRepel = (): Task[] => [
      this.act('skl', 'none', 'attract'),
      this.ready(false, 0.85),
      ...(this.cd('vc_repel') ? [this.act('skl', 'fwd', 'harmonic_trigger')] : this.combo(3, 'fwd')),
    ];
    const harmonicBeam = (): Task[] => [this.holdTask('skl', 0.64)];
    const breakPalm = (): Task[] => [this.holdTask('atk', 0.58)];
    const vacuumBlitz = (): Task[] => [this.sprintTo(8.5), this.act('skl', 'none', 'vacuum'), this.ready(false, 1.1), ...this.combo(3, 'none')];
    const rushChain = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.1), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];

    // If a Convergence Node is active and Xung Phân Kỳ (→K) is ready, detonate Giao Thoa Sụp Đổ!
    if (hasNode && this.cd('vc_repel') && d < 11) {
      return [this.act('skl', 'fwd', 'detonate_interference'), this.strafe(0.4, 5.5)];
    }

    if (vuln) {
      if (this.cd('vc_harmonic') && d < 14 && d > 3.5) return harmonicBeam();
      if (d > 5.5 && this.cd('vc_vacuum')) return vacuumBlitz();
      if (d < 3.8) return this.pick([[3, () => this.combo(4, 'none')], [2 * aggr, breakPalm], [1.8, rushChain]]);
      return [this.approach(3.2, 0.12), ...this.combo(4, 'none')];
    }

    if (d > 6.2) {
      return this.pick([
        [this.cd('vc_attract') ? 3.2 : 0, attractThenRepel],
        [this.cd('vc_harmonic') && d < 15 ? 2.4 * (f.kite || f.passive ? 1.5 : 1) : 0, harmonicBeam],
        [this.cd('vc_refract') && !vc.zones.length ? 2.0 : 0, () => [this.act('skl', 'back', 'refract'), this.strafe(0.5, 5.8)]],
        [this.cd('vc_vacuum') && d < 10.5 ? 2.2 * aggr : 0, vacuumBlitz],
        [1.8 * aggr, rushChain],
        [1.2, () => [this.strafe(0.55, 5.6)]],
      ]);
    }

    return this.pick([
      [2.8, () => [this.approach(3.1, 0.18), ...this.combo(4, 'none')]],
      [2.2 * aggr, rushChain],
      [this.cd('vc_attract') && !hasNode ? 2.4 : 0, attractThenRepel],
      [this.cd('vc_repel') && (f.rush || f.aggro || d < 3.0) ? 2.5 : 0.7, () => [this.act('skl', 'fwd', 'repel'), this.strafe(0.45, 5.8)]],
      [1.8 + (f.dodgy ? 1.4 : 0), () => this.combo(3, 'side')],
      [(f.rush || f.aggro) && vc.insight >= 35 ? 2.4 : 0.8, () => [this.act('atk', 'back', 'read'), this.wait(0.45), this.act('atk', 'none')]],
      [d < 3.6 ? 1.5 * aggr : 0, breakPalm],
      [this.cd('vc_refract') && !vc.zones.length ? 1.5 : 0, () => [this.act('skl', 'back', 'refract')]],
    ]);
  }

  private thinkLubao(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const lb = this.me as Lubao, aggr = this.lv.aggr, god = lb.god.on;
    const base = (): Task[] => this.combo(4, 'none');
    const rush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.1), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const charge = (): Task[] => [this.act('skl', 'none', 'xung'), this.ready(false, 1.7), ...this.combo(2, 'fwd')];
    const chase = (): Task[] => [this.act('skl', 'fwd', 'truy'), this.ready(false, 2.0), ...this.combo(2, 'none')];
    const rampage = (): Task[] => [this.holdTask('skl', 0.68)];
    const roar = (): Task[] => [this.act('skl', 'back', 'chan'), this.ready(false, 1.2), ...this.combo(2, 'fwd')];
    const leap = (): Task[] => [this.sprintTo(7.5), this.act('skl', 'none', 'phi'), this.ready(false, 1.3), ...this.combo(2, 'none')];
    const quake = (): Task[] => [this.holdTask('atk', 0.62)];
    const defy = (): Task[] => [this.act('atk', 'back', 'defy'), this.ready(false, 1.0)];
    const chaseOk = this.cd('lb_truy') && (god || lb.ci >= 15), vanOk = this.cd('lb_van') && (god || lb.ci >= 35);
    const foeAir = !this.foe.grounded && d < 7;
    if (foeAir) return [this.act('atk', 'none', 'air'), this.ready(false, 0.8), this.act('atk', 'none'), this.ready(false, 0.8), this.act('atk', 'none')];
    if (vuln && d < 6) return this.pick([[3, base], [2, rush], [1.4, quake]]);
    if (d > 9.5) return this.pick([
      [chaseOk ? 3.2 + (f.kite ? 2 : 0) : 0, chase], [this.cd('lb_xung') ? 2.6 : 0, charge], [vanOk ? 1.6 : 0, rampage], [1.4, () => [this.sprintTo(5), ...rush()]],
    ]);
    if (d > 4.6) return this.pick([
      [this.cd('lb_xung') ? 2.4 : 0, charge], [chaseOk ? 1.8 : 0, chase], [vanOk ? 2.2 : 0, rampage], [this.cd('lb_phi') ? 1.4 : 0, leap],
      [2.0 * (1 + aggr), () => [this.approach(3.2, 0.2, 1.6), ...rush()]], [f.dodgy ? 1.6 : 0.4, () => [this.approach(3.4, 0.15, 1.6), this.act('atk', 'side'), this.ready(true), this.act('atk', 'side')]],
    ]);
    return this.pick([
      [3 * (1 + aggr * 0.5), base], [2, rush], [vuln ? 1.4 : 0.5, quake],
      [f.aggro || f.rush ? 2.2 : 0.7, defy], [this.cd('lb_chan') && d < 5 ? 1.5 : 0, roar],
      [f.dodgy ? 1.8 : 0.6, () => [this.act('atk', 'side'), this.ready(true), this.act('atk', 'side'), this.ready(true), this.act('atk', 'side')]],
      [f.kite ? 2 : 0, charge],
    ]);
  }

  private thinkHancock(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const hc = this.me as Hancock, foe = this.foe, aggr = this.lv.aggr;
    const kiss = (): Task[] => [this.act('skl', 'none', 'kiss'), this.ready(false, 0.9)];
    const gaze = (): Task[] => [this.act('skl', 'fwd', 'gaze'), this.ready(false, 1.4)];
    const zone = (): Task[] => [this.act('skl', 'back', 'zone'), this.ready(false, 1.3), this.approach(3.2, 0.2, 1.4)];
    const fan = (): Task[] => [this.holdTask('skl', 0.68)];
    const dance = (): Task[] => [this.sprintTo(7), this.act('skl', 'none', 'dance'), this.ready(false, 1.1), ...this.combo(2, 'none')];
    const kicks = (): Task[] => this.combo(4, 'none');
    const rush = (): Task[] => this.combo(3, 'fwd');
    const shatter = (): Task[] => [this.holdTask('atk', 0.62)];
    const pose = (): Task[] => [this.wait(1.1 + Math.random() * 0.6, 'none')];
    const ratio = stoneRatio(foe);
    // the finishing kick: anything turned to stone is shattered
    if (isStatue(foe) || ratio >= 0.4) return d < 4.2 ? shatter() : [this.approach(3.4, 0.15, 1.8), ...shatter()];
    const fanOk = hc.mi >= 40 && this.cd('nv_fan'), zoneOk = hc.mi >= 25 && this.cd('nv_zone'), gazeOk = hc.mi >= 12 && this.cd('nv_gaze'), kissOk = hc.mi >= 8 && this.cd('nv_kiss');
    if (vuln && d < 4.4) return this.pick([[3, kicks], [2, rush], [gazeOk ? 1 : 0, gaze]]);
    if (d > 7.5) return this.pick([
      [kissOk ? 3.2 : 0, kiss], [fanOk ? 2.0 + (f.kite ? 1.5 : 0) : 0, fan], [hc.mi < 60 ? 1.8 : 0.4, pose], [gazeOk ? 1.6 : 0, gaze], [1.2, () => [this.approach(5, 0.3, 1.8), ...kiss()]],
    ]);
    if (d > 3.6) return this.pick([
      [gazeOk ? 2.4 + (f.passive || f.rush ? 1.6 : 0) : 0, gaze], [kissOk ? 2.2 : 0, kiss], [fanOk ? 2.2 : 0, fan], [this.cd('nv_dance') ? 1.6 * (1 + aggr * 0.5) : 0, dance],
      [zoneOk && (f.aggro || f.rush) ? 2.2 : 0, zone], [1.4, () => [this.approach(2.8, 0.2, 1.6), ...rush()]],
    ]);
    return this.pick([
      [3 * (1 + aggr * 0.4), kicks], [2, rush], [f.aggro || f.rush ? 2.4 : 0.8, () => [this.act('atk', 'back', 'pose'), this.wait(0.5, 'none')]],
      [zoneOk ? 1.6 : 0, zone], [this.cd('nv_dance') ? 1.4 : 0, dance],
      [kissOk ? 1.2 : 0, () => [this.retreat(0.5, 6), ...kiss()]], [f.dodgy ? 1.6 : 0.5, () => [this.act('atk', 'side'), this.ready(true), this.act('atk', 'side'), this.ready(true), this.act('atk', 'side')]],
    ]);
  }

  private thinkThor(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const tr = this.me as Thor, aggr = this.lv.aggr, rage = tr.rage.on;
    const base = (): Task[] => this.combo(4, 'none');
    const rush = (): Task[] => this.combo(4, 'fwd');
    const throwHammer = (): Task[] => [this.act('skl', 'none', 'mjolnir'), this.strafe(0.55, 5.2)];
    const lightningRide = (): Task[] => [this.act('skl', 'fwd', 'ride'), this.ready(false, 1.0), ...this.combo(2, 'none')];
    const callThunder = (): Task[] => [this.act('skl', 'back', 'thunder'), this.ready(false, 1.1)];
    const blitz = (): Task[] => [this.sprintTo(6.5), this.act('skl', 'none', 'blitz'), this.ready(false, 1.0), ...this.combo(2, 'fwd')];
    const hurricane = (): Task[] => [this.holdTask('skl', 0.66)];
    const megaSlam = (): Task[] => [this.holdTask('atk', 0.62)];
    const defy = (): Task[] => [this.act('atk', 'back', 'defy'), this.ready(false, 0.95)];

    const hurrOk = this.cd('tr_cuong_phong') && (rage || tr.storm >= 30);
    if (vuln && d < 5.2) return this.pick([[3, base], [2.4, rush], [1.8, megaSlam]]);
    if (d > 8.0) {
      return this.pick([
        [this.cd('tr_loi_xung') ? 3.2 + (f.kite ? 1.8 : 0) : 0, lightningRide],
        [this.cd('tr_nem_bua') ? 2.8 : 0, throwHammer],
        [this.cd('tr_goi_sam') ? 2.0 : 0, callThunder],
        [1.6, () => [this.sprintTo(4.2), ...rush()]],
      ]);
    }
    if (d > 4.2) {
      return this.pick([
        [this.cd('tr_nem_bua') ? 2.6 : 0, throwHammer],
        [this.cd('tr_loi_xung') ? 2.4 : 0, lightningRide],
        [this.cd('tr_xung_kich') ? 2.0 * (1 + aggr * 0.5) : 0, blitz],
        [this.cd('tr_goi_sam') ? 1.8 : 0, callThunder],
        [hurrOk ? 2.0 : 0, hurricane],
        [2.0, () => [this.approach(3.0, 0.2, 1.6), ...rush()]],
      ]);
    }
    return this.pick([
      [3.2 * (1 + aggr * 0.5), base],
      [2.4, rush],
      [hurrOk ? 2.2 : 0, hurricane],
      [f.aggro || f.rush ? 2.3 : 0.8, defy],
      [1.5, megaSlam],
      [f.dodgy ? 1.8 : 0.7, () => this.combo(3, 'side')],
      [this.cd('tr_goi_sam') ? 1.5 : 0, callThunder],
    ]);
  }

  private thinkTramVuong(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr, tv = this.me as TramVuong;
    const rush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.1), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const brawl = (): Task[] => [this.act('atk', 'none'), this.ready(true, 1.1), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none')];
    const lattice = (): Task[] => [this.act('skl', 'fwd', 'lattice'), this.ready(false, 1.3), this.approach(3, 0.2, 1.4), ...this.combo(2, 'fwd')];
    const barrage = (): Task[] => [this.holdTask('skl', 0.68)];
    const flame = (): Task[] => [this.act('skl', 'back', 'flame'), this.ready(false, 1.2), this.sprintTo(4)];
    const pounce = (): Task[] => [this.sprintTo(8), this.act('skl', 'none', 'pounce'), this.ready(false, 0.9), ...this.combo(3, 'none')];
    const snipe = (): Task[] => [this.act('skl', 'none', 'snipe'), this.ready(false, 0.9)];
    const fireSlam = (): Task[] => [this.holdTask('atk', 0.64)];
    if (tv.dom.on) {
      // inside his own domain every blow is followed by a cut: press hard, keep the foe inside the shrinking ring
      if (d > 3.6) return [this.approach(3, 0.15, 1.6), ...brawl()];
      return this.pick([[3, brawl], [2, rush], [this.cd('tv_tran') ? 1.6 : 0, snipe], [tv.sat >= 25 ? 1.2 : 0, fireSlam]]);
    }
    if (vuln) {
      if (d > 5.5) return this.pick([[this.cd('tv_tran') ? 3 : 0, snipe], [this.cd('tv_luoi') && tv.sat >= 20 ? 2.4 : 0, lattice], [2, rush]]);
      if (tv.sat >= 25) return this.pick([[3, brawl], [1.8 * aggr, fireSlam], [2, rush]]);
      return this.pick([[3, brawl], [2, rush]]);
    }
    if (d > 6) {
      return this.pick([
        [this.cd('tv_tran') ? 3.0 : 0, snipe],
        [this.cd('tv_luoi') && tv.sat >= 20 ? 2.6 : 0, lattice],
        [tv.sat >= 40 && this.cd('tv_vantram') && (f.kite || f.passive || f.dodgy) ? 3.0 : 0, barrage],
        [this.cd('tv_phanthien') && tv.sat >= 18 && (f.kite || d < 10) ? 2.2 : 0, flame],
        [this.cd('tv_san') ? 2.0 * aggr : 0, pounce],
        [2.2 * aggr, () => [this.sprintTo(4.6), ...rush()]],
      ]);
    }
    return this.pick([
      [3, () => [this.approach(2.8, 0.2), ...brawl()]],
      [2 * aggr, rush],
      [this.cd('tv_tran') ? 1.8 : 0, snipe],
      [f.dodgy ? 2.4 : 0.8, () => [this.act('atk', 'back', 'riposte'), this.wait(0.55), this.act('atk', 'fwd')]],
      [this.cd('tv_luoi') && tv.sat >= 20 ? 1.6 : 0, lattice],
      [tv.sat >= 25 && (f.passive || f.spam) ? 2 : 0.5, fireSlam],
      [this.cd('tv_san') ? 1.4 : 0, pounce],
      [1.2, () => this.combo(3, 'side')],
    ]);
  }

  private thinkSasuke(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr;
    const rushChain = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.1), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const eagleAir = (): Task[] => [
      this.act('atk', 'back', 's_launcher'),
      { label: 's_follow', t0: -1, timeout: 0.45, until: () => this.me.state !== 'attack' || !this.me.moveHitAny || !this.me.grounded, tick: () => { const me = this.me; if (me.state === 'attack' && me.move?.id === 's_susanoo_guard' && me.mt > 0.14 && me.moveHitAny) this.pulse('jump'); } },
      { label: 's_air', t0: -1, timeout: 0.95, until: () => this.me.grounded, tick: () => {
        const me = this.me;
        if (!me.grounded && (me.state === 'move' || (me.state === 'attack' && me.move && me.mt >= me.move.cancel * 0.9)) && me.airStep < 4 && this.dist() < 5.2) this.pulse('atk');
      } },
    ];
    if (vuln) {
      if (this.cd('s_kirin') && (this.foe.state === 'down' || d > 5.5)) return [this.holdTask('skl', 0.68)];
      if (d > 5.5) return this.pick([
        [this.cd('s_amaterasu') ? 2.5 : 0, () => [this.act('skl', 'fwd', 'amaterasu')]],
        [this.cd('s_chidori') ? 2.5 : 0, () => [this.act('skl', 'none', 'chidori')]],
        [2, rushChain],
      ]);
      return this.pick([
        [3, () => this.combo(4, 'none')],
        [2 * aggr, eagleAir],
        [this.cd('s_chidori') ? 1.6 : 0, () => [this.act('skl', 'none', 'chidori')]],
      ]);
    }
    if (d > 6.2) {
      return this.pick([
        [this.cd('s_amaterasu') && d < 15 ? 2.6 * (f.kite || f.passive ? 1.6 : 1) : 0, () => [this.act('skl', 'fwd', 'amaterasu')]],
        [this.cd('s_amenotejikara') && d < 16 ? 2.2 * aggr : 0, () => [this.act('skl', 'back', 'swap'), this.ready(false, 0.5), ...this.combo(3, 'none')]],
        [this.cd('s_goryuka') ? 1.8 : 0, () => [this.sprintTo(11.5), this.act('skl', 'fwd', 'goryuka')]],
        [2.2, () => this.combo(3, 'side')],
        [f.kite || f.passive ? 2.0 : 0.8, () => [this.holdTask('atk', 0.58)]],
        [this.cd('s_kirin') && f.passive ? 1.8 : 0, () => [this.holdTask('skl', 0.68)]],
        [2 * aggr, rushChain],
      ]);
    }
    return this.pick([
      [3.0, () => [this.approach(3.1, 0.25), ...this.combo(4, 'none')]],
      [2.0 + (f.dodgy ? 1.5 : 0), () => rushChain()],
      [1.7, () => this.combo(3, 'side')],
      [d < 3.6 ? 1.2 * aggr : 0, eagleAir],
      [this.cd('s_chidori') ? 1.6 * aggr : 0, () => [this.act('skl', 'none', 'chidori')]],
      [this.cd('s_amenotejikara') && (f.aggro || f.rush) ? 2.2 : 0.6, () => [this.act('skl', 'back', 'swap'), this.ready(false, 0.45), this.act('atk', 'fwd')]],
      [1.4, () => [{ ...this.act('dodge', 'side', 'shunshin'), tick: () => { this.steer('side'); this.pulse('dodge'); } }, this.wait(0.08, 'fwd'), this.act('atk', 'fwd', 's_raikou')]],
      [f.rush || f.aggro ? 1.8 : 0.6, () => [this.retreat(0.38, 6.2), ...this.combo(2, 'side')]],
    ]);
  }

  private thinkGarou(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr;
    const rushChain = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.1), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const fangAir = (): Task[] => [
      this.act('skl', 'fwd', 'fang_breaker'),
      { label: 'g_jump', t0: -1, timeout: 0.6, until: () => !this.me.grounded || (this.me.state === 'move' && this.dist() > 5), tick: () => {
        const me = this.me;
        if (me.state === 'attack' && me.move?.id === 'g_fang_breaker' && me.mt >= 0.48 && me.moveHitAny) this.pulse('jump');
      } },
      { label: 'g_air', t0: -1, timeout: 0.95, until: () => this.me.grounded, tick: () => {
        const me = this.me;
        if (!me.grounded && (me.state === 'move' || (me.state === 'attack' && me.move && me.mt >= me.move.cancel * 0.9)) && me.airStep < 4 && this.dist() < 4.2) this.pulse('atk');
      } },
    ];
    if (vuln) {
      if (this.cd('g_dragon_slayer') && d < 8.5) return [this.holdTask('skl', 0.68)];
      if (d > 5.0) return this.pick([
        [2.5, rushChain],
        [this.cd('g_adaptive_blitz') ? 2.0 : 0, () => [this.sprintTo(9.5), this.act('skl', 'fwd', 'blitz')]],
        [1.4, () => [this.holdTask('atk', 0.58)]],
      ]);
      return this.pick([
        [3.2, () => [this.approach(2.7, 0.15), ...this.combo(4, 'none')]],
        [this.cd('g_roaring_stream') ? 2.4 : 0, () => [this.act('skl', 'none', 'stream')]],
        [this.cd('g_fang_breaker') ? 2.0 * aggr : 0, fangAir],
      ]);
    }
    if (d > 5.6) {
      return this.pick([
        [3.0 * aggr, () => [this.sprintTo(4.0), ...rushChain()]],
        [this.cd('g_adaptive_blitz') && d < 11 ? 2.0 : 0, () => [this.sprintTo(9.5), this.act('skl', 'fwd', 'blitz')]],
        [this.cd('g_iron_tempest') ? 1.6 * (f.kite ? 1.7 : 1) : 0, () => [this.act('skl', 'back', 'tempest')]],
        [f.kite || f.passive ? 2.2 : 0.8, () => [this.holdTask('atk', 0.58)]],
        [1.5 * (f.aggro || f.rush ? 2 : 1), () => [this.approach(4.8, 0.55, 1.1), this.act('atk', 'back', 'redirect_bait')]],
      ]);
    }
    // Close-quarters martial arts dominance!
    return this.pick([
      [3.2, () => [this.approach(2.65, 0.25), ...this.combo(4, 'none')]],
      [2.2 + (f.dodgy ? 2.0 : 0), () => [this.approach(2.9, 0.2), ...this.combo(3, 'side')]],
      [2.2 * aggr, rushChain],
      [this.cd('g_roaring_stream') ? 1.8 : 0, () => [this.approach(2.8, 0.15), this.act('skl', 'none', 'stream')]],
      [this.cd('g_fang_breaker') && (f.passive || d < 3.4) ? 1.7 * aggr : 0, fangAir],
      [(f.rush || f.aggro ? 2.8 : 0.9), () => [this.act('atk', 'back', 'redirect'), this.wait(0.45), this.act('atk', 'fwd')]],
      [1.8, () => [{ ...this.act('dodge', 'side', 'slip'), tick: () => { this.steer('side'); this.pulse('dodge'); } }, this.wait(0.08, 'fwd'), this.act('atk', 'fwd', 'slip_blow')]],
      [this.cd('g_dragon_slayer') && aggr > 0.7 ? 1.1 : 0, () => [this.holdTask('skl', 0.68)]],
    ]);
  }

  private thinkLinhHau(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr, lh = this.me as LinhHau;
    const needClones = lh.activeClones < 2 && this.cd('lh_phanthans');
    const summon = () => [this.act('skl', 'none', 'clones'), this.ready(false, 0.75)];
    const longPoke = () => [this.act('skl', 'fwd', 'vuondai'), this.ready(false, 0.9), ...this.combo(2, 'side')];
    const throwStaff = () => [this.sprintTo(8.5), this.act('skl', 'fwd', 'nemcon'), this.ready(false, 0.85)];
    const cloudAir = (): Task[] => [
      this.act('jump', 'fwd'),
      this.wait(0.18, 'fwd'),
      this.act('skl', 'none', 'candau'),
      { label: 'lh_air', t0: -1, timeout: 1.0, until: () => this.me.grounded, tick: () => {
        const me = this.me;
        if (!me.grounded && (me.state === 'move' || (me.state === 'attack' && me.move && me.mt >= me.move.cancel * 0.9)) && me.airStep < 4 && this.dist() < 5.2) this.pulse('atk');
      } },
    ];
    const vaultRush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.1), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const titanPillar = () => [this.holdTask('skl', 0.7)];

    if (needClones && (d > 4.2 || f.passive || Math.random() < 0.55)) {
      return [...summon(), this.strafe(0.35, 5.2)];
    }
    if (vuln) {
      if (this.cd('lh_trutroi') && d < 9.5 && (this.foe.state === 'down' || lh.linhKhi >= 60)) return titanPillar();
      if (d > 5.5) return this.pick([[this.cd('lh_vuondai') ? 3 : 0, longPoke], [2.4, vaultRush], [1.6, cloudAir]]);
      return this.pick([[3.2, () => this.combo(4, 'none')], [2.2 * aggr, cloudAir], [1.8, () => this.combo(4, 'side')]]);
    }
    if (d > 6.2) {
      return this.pick([
        [this.cd('lh_vuondai') && d < 10.5 ? 2.8 : 0, longPoke],
        [this.cd('lh_nemcon') ? 2.4 * (f.kite ? 1.5 : 1) : 0, throwStaff],
        [this.cd('lh_candau') ? 2.0 * aggr : 0, cloudAir],
        [2.2 * aggr, () => [this.sprintTo(5.0), ...vaultRush()]],
        [this.cd('lh_trutroi') && f.passive ? 1.4 : 0, titanPillar],
      ]);
    }
    return this.pick([
      [2.8, () => [this.approach(3.0, 0.2), ...this.combo(4, 'none')]],
      [2.4 + (f.dodgy ? 1.5 : 0), () => this.combo(4, 'side')],
      [2.2 * aggr, vaultRush],
      [this.cd('lh_candau') ? 2.0 * aggr : 0, cloudAir],
      [this.cd('lh_bienhoa') && (f.rush || f.aggro) ? 2.2 : 0.7, () => [this.act('skl', 'back', 'morph'), this.ready(false, 0.8)]],
      [this.cd('lh_vuondai') && d > 4.0 ? 1.6 : 0, longPoke],
      [1.5, () => [{ ...this.act('dodge', 'side', 'trick'), tick: () => { this.steer('side'); this.pulse('dodge'); } }, this.wait(0.08, 'fwd'), this.act('atk', 'fwd')]],
    ]);
  }

  private thinkHoaLuc(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr, hl = this.me as HoaLuc;
    const base = (): Task[] => [this.act('atk', 'none'), this.ready(true, 1.1), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none')];
    const rush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.1), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const strafeFire = (): Task[] => [this.act('atk', 'side'), this.ready(false, 1.0), this.act('atk', 'side'), this.ready(false, 1.0), this.act('atk', 'side')];
    const grenade = (): Task[] => [this.act('skl', 'none', 'grenade'), this.ready(false, 1.0), this.strafe(0.5, 6)];
    const suppress = (): Task[] => [this.act('skl', 'fwd', 'suppress'), this.ready(false, 1.6)];
    const mine = (): Task[] => [this.act('skl', 'back', 'mine'), this.ready(false, 1.3), this.retreat(0.5, 9)];
    const jam = (): Task[] => [this.sprintTo(9, 1.0), this.act('skl', 'fwd', 'jammer'), this.ready(false, 1.0), this.approach(3, 0.2, 1.4), ...base()];
    const sweep = (): Task[] => [this.holdTask('skl', 0.62)];
    const snipe = (): Task[] => [this.holdTask('atk', 0.72)];
    const slide = (): Task[] => [this.sprintTo(7, 1.5), this.act('atk', 'fwd', 'slide'), this.ready(false, 1.0), ...base()];
    const low = hl.ammo.rifle < 8;
    if (vuln) {
      if (d > 6) return this.pick([[this.cd('hl_quet') && !low ? 3 : 0, sweep], [2, strafeFire], [this.cd('hl_snip') ? 2 : 0, snipe]]);
      return this.pick([[3, base], [2 * aggr, rush], [this.cd('hl_nem') ? 1.5 : 0, grenade]]);
    }
    if (d > 9) return this.pick([
      [this.cd('hl_nem') ? 3 : 0, grenade], [this.cd('hl_snip') && (f.kite || f.passive || f.dodgy) ? 3.2 : 0.8, snipe], [this.cd('hl_ap') && !low ? 2.4 : 0, suppress],
      [this.cd('hl_quet') && !low ? 1.6 : 0, sweep], [1.4 * aggr, () => [this.sprintTo(7, 1.6), ...strafeFire()]],
    ]);
    if (d > 5.5) return this.pick([
      [2.4, strafeFire], [this.cd('hl_ap') && !low ? 2.4 : 0, suppress], [this.cd('hl_nem') ? 2.2 : 0, grenade], [this.cd('hl_nhieu') ? 2 : 0, jam],
      [this.cd('hl_min') && (f.rush || f.aggro) ? 3 : 0.6, mine], [this.cd('hl_snip') && f.passive ? 2 : 0, snipe], [1.6 * aggr, slide],
    ]);
    if (d > 3.4) return this.pick([
      [3, () => [this.approach(3.0, 0.2), ...base()]], [2.2, strafeFire], [1.6 * aggr, rush], [this.cd('hl_nem') ? 1.4 : 0, grenade],
      [this.cd('hl_nhieu') ? 1.8 : 0, jam], [f.dodgy ? 2.2 : 0.6, () => [this.act('atk', 'back', 'riposte'), this.wait(0.55), this.act('atk', 'fwd')]],
    ]);
    return this.pick([
      [3, base], [2.4 * aggr, rush], [1.4, () => this.combo(3, 'side')],
      [f.dodgy ? 2.4 : 0.8, () => [this.act('atk', 'back', 'riposte'), this.wait(0.55), this.act('atk', 'fwd')]],
      [this.cd('hl_min') && (f.rush || f.aggro) ? 2.4 : 0, () => [this.retreat(0.4), ...mine()]], [this.cd('hl_nhieu') ? 1.2 : 0, jam],
      [this.cd('hl_quet') && !low && f.passive ? 2 : 0, sweep],
    ]);
  }

  private thinkThachHoc(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr, th = this.me as ThachHoc;
    const has = (k: string) => th.devices.some((x) => x.kind === k && !x.used);
    const ready = (id: string) => this.cd(id) && th.afford(id);
    const cast = (i: 'fwd' | 'back' | 'side' | 'none', label: string): Task[] => [this.act('skl', i, label), this.ready(false, 1.5)];
    const brawl = (): Task[] => [this.act('atk', 'none'), this.ready(true, 1.1), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none'), this.ready(true), this.act('atk', 'none')];
    const rush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.1), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const side = (): Task[] => [this.act('atk', 'side'), this.ready(false, 1.0), this.act('atk', 'side'), this.ready(false, 1.0), this.act('atk', 'side')];
    const chain = (): Task[] => [this.holdTask('atk', 0.6), this.ready(false, 1.3)];
    const beam = (): Task[] => [this.holdTask('skl', 0.66), this.ready(false, 2.0)];
    const pad = (): Task[] => [this.sprintTo(5, 1.2), this.act('skl', 'fwd', 'pad'), this.ready(false, 1.2), this.act('skl', 'none', 'cannon'), this.ready(false, 1.2)];
    const nDev = th.devices.filter((x) => x.kind !== 'slick').length;
    if (nDev >= 2 && d < 10 && Math.random() < 0.55 && this.cd('th_kich')) return chain();
    if (vuln) {
      if (d > 4.5) return this.pick([[ready('th_khi') ? 3 : 0, () => cast('none', 'cannon')], [ready('th_tia') ? 2.4 : 0, beam], [2, side]]);
      return this.pick([[3, brawl], [2 * aggr, rush], [ready('th_khi') ? 2 : 0, () => cast('none', 'cannon')]]);
    }
    if (d > 7) return this.pick([
      [!has('coil') && ready('th_tesla') ? 3.4 : 0, () => cast('fwd', 'tesla')], [ready('th_bay') && !has('trap') ? 2.4 : 0, () => cast('side', 'trap')],
      [(f.kite || f.dodgy) && ready('th_khoi') && !has('smoke') ? 2.4 : 0, () => cast('back', 'smoke')], [ready('th_tia') && (has('slick') || has('trap')) ? 3 : 0, beam],
      [ready('th_khi') ? 1.4 : 0, () => [this.approach(6, 0.2), ...cast('none', 'cannon')]], [1.6 * aggr, () => [this.sprintTo(5, 1.6), ...rush()]],
    ]);
    if (d > 4) return this.pick([
      [ready('th_khi') ? 3 : 0, () => cast('none', 'cannon')], [ready('th_bay') && !has('trap') ? 2.2 : 0, () => cast('side', 'trap')], [!has('coil') && ready('th_tesla') ? 2.6 : 0, () => cast('fwd', 'tesla')],
      [ready('th_hoi') && has('coil') ? 2 : 0, pad], [2, side], [2 * aggr, () => [this.approach(2.8, 0.2), ...brawl()]], [ready('th_tia') ? 1.6 : 0, beam],
    ]);
    return this.pick([
      [3, brawl], [2.2 * aggr, rush], [1.6, () => this.combo(3, 'side')], [ready('th_khoi') && !has('smoke') && (f.aggro || f.rush) ? 2.6 : 0, () => cast('back', 'smoke')],
      [f.dodgy ? 2.4 : 0.8, () => [this.act('atk', 'back', 'riposte'), this.wait(0.55), this.act('atk', 'fwd')]], [ready('th_khi') ? 1.8 : 0, () => cast('none', 'cannon')],
      [ready('th_bay') && !has('trap') && f.rush ? 2.4 : 0, () => cast('side', 'trap')],
    ]);
  }

  /** Shiva — rhythm: build the Third Eye in melee, open Tāṇḍava at 60, answer pressure with Abhaya, scorch with Trinetra when the foe will not close. */
  private thinkShiva(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr, sv = this.me as Shiva, tand = sv.tand.on, eye = sv.eye;
    const base = (): Task[] => this.combo(4, 'none');
    const rush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.2), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const side = (): Task[] => this.combo(4, 'side');
    const wave = (): Task[] => [this.act('skl', 'none', 'song'), this.ready(false, 1.0), this.strafe(0.5, 5)];
    const netra = (): Task[] => [this.act('skl', 'fwd', 'netra'), this.ready(false, 1.5)];
    const bhasma = (): Task[] => [this.act('skl', 'back', 'bhasma'), this.ready(false, 1.0), ...this.combo(2, 'none')];
    const lingam = (): Task[] => [{ ...this.act('dodge', 'fwd', 'dodge'), tick: () => { this.steer('fwd'); this.pulse('dodge'); } }, this.wait(0.1, 'fwd'), this.act('skl', 'fwd', 'lingam'), this.ready(false, 1.1), ...this.combo(2, 'none')];
    const tandava = (): Task[] => [this.holdTask('skl', 0.7)];
    const damaru = (): Task[] => [this.holdTask('atk', 0.8)];
    const bait = (): Task[] => [this.act('atk', 'back', 'phan'), this.wait(0.5), this.act('atk', 'fwd', 'phankich')];
    const canNetra = this.cd('sv_netra') && (tand || eye >= 30), canTand = !tand && eye >= 60 && this.cd('sv_tandava');
    if (vuln) {
      if (d > 5.4) return this.pick([[canNetra ? 2.4 : 0, netra], [2, rush], [this.cd('sv_lingam') ? 2 : 0, lingam]]);
      return this.pick([[3, base], [canTand ? 2.6 : 0, tandava], [2 * aggr, side], [1.4, rush]]);
    }
    if (d > 8.5) return this.pick([[canNetra ? 3.2 : 0, netra], [this.cd('sv_song') ? 2.6 : 0, wave], [2 * aggr, () => [this.sprintTo(4.5), ...rush()]], [canTand ? 2 : 0, tandava]]);
    if (d > 5) return this.pick([[canNetra ? 2.2 : 0, netra], [this.cd('sv_song') ? 2.2 : 0, wave], [this.cd('sv_lingam') ? 2 * aggr : 0, lingam], [2, () => [this.approach(3.4, 0.2, 1.8), ...base()]], [canTand ? 2.4 : 0, tandava], [f.kite || f.passive ? 1.6 : 0.4, damaru]]);
    return this.pick([[3, () => [this.approach(3.2, 0.12), ...base()]], [2.2 * aggr, rush], [1.8, side], [canTand ? 3 : 0, tandava], [this.cd('sv_bhasma') ? 1.6 : 0, bhasma], [(f.rush || f.aggro) ? 2.6 : 0.7, bait], [tand ? 1.2 : 0.5, damaru], [canNetra && f.dodgy ? 1.2 : 0, netra]]);
  }

  /** Vishnu — adaptive guardian: break armour, loop the chakra back into the mace, clear shots with the conch, read the room before choosing an Avatar. */
  private thinkVishnu(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr, vs = this.me as Vishnu, av = vs.av.kind, dh = vs.dharma;
    const kId = av === 'matsya' ? 'vs_dong' : av === 'narasimha' ? 'vs_vo' : av === 'kurma' ? 'vs_giap' : 'vs_chakra';
    const base = (): Task[] => this.combo(4, 'none');
    const rush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.2), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const side = (): Task[] => this.combo(4, 'side');
    const kskill = (): Task[] => [this.act('skl', 'none', 'k'), this.ready(false, 1.0)];
    const chakraCombo = (): Task[] => [this.act('skl', 'none', 'chakra'), this.ready(false, 0.9), this.approach(3.4, 0.1, 1.2), ...this.combo(3, 'none')];
    const conch = (): Task[] => [this.act('skl', 'fwd', 'shankha'), this.ready(false, 1.2)];
    const chuy = (): Task[] => [this.act('skl', 'back', 'chuy'), this.ready(false, 1.2), ...this.combo(3, 'none')];
    const orbit = (): Task[] => [{ ...this.act('dodge', 'side', 'dodge'), tick: () => { this.steer('side'); this.pulse('dodge'); } }, this.wait(0.1, 'none'), this.act('skl', 'none', 'quy'), this.ready(false, 1.0), ...this.combo(2, 'none')];
    const avatar = (i: Intent): Task[] => { let st = false; return [{ label: 'avatar', t0: -1, timeout: 1.0, until: (t) => t >= 0.8, tick: () => { if (!st) { st = true; this.inp.pressed.push('skl'); } this.inp.held.skl = true; this.steer(i); }, end: () => { this.inp.held.skl = false; this.inp.released.push('skl'); } }]; };
    const heavy = (): Task[] => [this.holdTask('atk', 0.8)];
    const bait = (): Task[] => [this.act('atk', 'back', 'phan'), this.wait(0.5), this.act('atk', 'fwd', 'phankich')];
    const avOk = !av && dh >= 50 && this.cd('vs_avatar');
    const lowHp = this.me.hp < this.me.maxHp * 0.4;
    const pickAv = (): Task[] => avatar(lowHp ? 'back' : d < 5 ? 'fwd' : 'none');
    const nar = av === 'narasimha';
    if (vuln) {
      if (d > 5.6) return this.pick([[nar ? 0 : (this.cd(kId) ? 3 : 0), kskill], [2, rush], [this.cd('vs_chuy') ? 1.2 : 0, chuy]]);
      return this.pick([[3, base], [this.cd('vs_chuy') ? 2.4 : 0, chuy], [2 * aggr, side], [avOk ? 2 : 0, pickAv]]);
    }
    if (d > 8.5) return this.pick([[!nar && this.cd(kId) ? 3.4 : 0, chakraCombo], [this.cd('vs_shankha') ? 1.6 : 0, conch], [2 * aggr, () => [this.sprintTo(5), ...rush()]], [avOk ? 1.4 : 0, pickAv]]);
    if (d > 5) return this.pick([[this.cd(kId) ? 2.8 : 0, nar ? rush : chakraCombo], [this.cd('vs_shankha') ? 2.2 : 0, conch], [2, () => [this.approach(3.5, 0.15, 1.8), ...base()]], [avOk ? 2.4 : 0, pickAv], [f.kite || f.passive ? 1.6 : 0.4, heavy], [(f.rush || f.aggro) ? 2 : 0.6, bait]]);
    return this.pick([[3, () => [this.approach(3.4, 0.12), ...base()]], [2.2 * aggr, rush], [1.6, side], [this.cd('vs_chuy') ? 2.4 : 0, chuy], [!nar && this.cd('vs_quy') ? 1.4 : 0, orbit], [(f.rush || f.aggro) ? 2.8 : 0.8, bait], [avOk ? 2.6 : 0, pickAv], [this.cd('vs_shankha') && f.rush ? 1.6 : 0, conch], [f.passive ? 1.4 : 0.3, heavy]]);
  }

  /** Brahma — architect: stay at range, place structures first (blades → pillars → lotus), let the lattice work, fuse when the board is full. */
  private thinkBrahma(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr, br = this.me as Brahma, n = br.cons.length, cre = br.cre;
    const base = (): Task[] => this.combo(4, 'none');
    const rush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.2), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const blades = (): Task[] => [this.act('skl', 'none', 'kiem'), this.ready(false, 1.0), this.strafe(0.6, 6.5)];
    const pillar = (): Task[] => [this.act('skl', 'fwd', 'tru'), this.ready(false, 1.2), this.strafe(0.5, 6)];
    const lotusT = (): Task[] => [this.act('skl', 'back', 'sen'), this.ready(false, 1.0), this.strafe(0.5, 6)];
    const arm = (): Task[] => [{ ...this.act('dodge', 'side', 'dodge'), tick: () => { this.steer('side'); this.pulse('dodge'); } }, this.wait(0.1, 'none'), this.act('skl', 'none', 'tay'), this.ready(false, 1.2)];
    const square = (): Task[] => [this.act('jump', 'none', 'jump'), this.wait(0.2, 'none'), this.act('skl', 'none', 'dai'), this.ready(false, 1.4), this.strafe(0.6, 7)];
    const fuse = (): Task[] => [this.holdTask('skl', 0.7), this.ready(false, 1.3)];
    const om = (): Task[] => [this.holdTask('atk', 0.8)];
    const bait = (): Task[] => [this.act('atk', 'back', 'phan'), this.wait(0.5), this.act('atk', 'fwd', 'phankich')];
    const can = (id: string, cost: number) => this.cd(id) && cre >= cost;
    if (n >= 3 && this.cd('br_hop') && d < 12) return this.pick([[4, fuse], [1.5, base]]);
    if (vuln) {
      if (d > 5.5) return this.pick([[can('br_kiem', 10) ? 3 : 0, blades], [can('br_tru', 20) ? 2.4 : 0, pillar], [2, rush]]);
      return this.pick([[3, base], [can('br_tay', 26) ? 2.4 : 0, arm], [1.4 * aggr, rush]]);
    }
    if (d > 7.5) return this.pick([[can('br_dai', 45) ? 3 : 0, square], [can('br_kiem', 10) && n < 6 ? 3 : 0, blades], [can('br_tru', 20) ? 2.6 : 0, pillar], [1.4, () => [this.approach(6, 0.2, 2), ...base()]]]);
    if (d > 4.2) return this.pick([[can('br_tru', 20) && n < 5 ? 3 : 0, pillar], [can('br_kiem', 10) && n < 6 ? 2.6 : 0, blades], [can('br_dai', 45) ? 2 : 0, square], [can('br_tay', 26) ? 2.2 : 0, arm], [2, () => [this.approach(3.4, 0.15, 1.8), ...base()]], [f.kite || f.passive ? 1.4 : 0.3, om]]);
    return this.pick([[3, base], [can('br_sen', 14) ? 2.4 : 0, lotusT], [can('br_tay', 26) ? 2.6 : 0, arm], [2 * aggr, rush], [(f.rush || f.aggro) ? 2.4 : 0.7, bait], [can('br_kiem', 10) ? 1.6 : 0, blades], [0.8, om]]);
  }

  private thinkQuanVu(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr, qv = this.me as QuanVu;
    const hot = qv.form.on, canRise = hot || qv.uy >= 35;
    const base = (): Task[] => this.combo(4, 'none');
    const rush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.2), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const side = (): Task[] => this.combo(4, 'side');
    const qi = (): Task[] => [this.act('skl', 'none', 'long'), this.ready(false, 1.0)];
    const dash = (): Task[] => [this.act('skl', 'fwd', 'xuyen'), this.ready(false, 1.1), this.approach(3.6, 0.1, 1.0), ...this.combo(2, 'none')];
    const quake = (): Task[] => [this.act('skl', 'back', 'tran'), this.ready(false, 1.2)];
    const whirl = (): Task[] => [{ ...this.act('dodge', 'side', 'dodge'), tick: () => { this.steer('side'); this.pulse('dodge'); } }, this.wait(0.1, 'none'), this.act('skl', 'none', 'whirl'), this.ready(false, 1.4)];
    const rise = (): Task[] => [this.holdTask('skl', 0.8)];
    const huge = (): Task[] => [this.holdTask('atk', 0.75)];
    const bait = (): Task[] => [this.act('atk', 'back', 'phan'), this.wait(0.52), this.act('atk', 'fwd', 'phankich')];
    const launcher = (): Task[] => [
      ...this.combo(3, 'side'), this.ready(true, 1.0), this.act('atk', 'side', 'nguyet'),
      { label: 'follow', t0: -1, timeout: 0.55, until: () => this.me.state !== 'attack' || !this.me.moveHitAny || !this.me.grounded, tick: () => { const me = this.me; if (me.state === 'attack' && me.move?.id === 'gy_nguyet' && me.mt > 0.2 && me.moveHitAny) this.pulse('jump'); } },
      { label: 'air', t0: -1, timeout: 1.0, until: () => this.me.grounded, tick: () => { const me = this.me; if (!me.grounded && (me.state === 'move' || (me.state === 'attack' && me.move && me.mt >= me.move.cancel * 0.9)) && me.airStep < 4 && this.dist() < 5.4) this.pulse('atk'); } },
    ];
    if (qv.form.on && d > 6) return this.pick([[3, qi], [2.4, dash], [2, () => [this.sprintTo(5), ...rush()]]]);
    if (vuln) {
      if (d > 5.6) return this.pick([[this.cd('gy_xuyen') ? 3 : 0, dash], [2, rush], [this.cd('gy_long') ? 1.6 : 0, qi]]);
      if (d < 4.4) return this.pick([[3, base], [canRise && this.cd('gy_vanthe') ? 2.6 : 0, rise], [2 * aggr, launcher], [1.4, side], [this.cd('gy_tran') ? 1.4 : 0, quake]]);
      return [this.approach(3.4, 0.1), ...base()];
    }
    if (d > 8.5) {
      return this.pick([
        [this.cd('gy_long') ? 3.2 : 0, qi],
        [this.cd('gy_xuyen') && d < 12.5 ? 2.2 * aggr : 0, dash],
        [2 * aggr, () => [this.sprintTo(5), ...rush()]],
        [1.4, () => [this.approach(5.2, 0.2, 2.2), ...base()]],
      ]);
    }
    if (d > 5.2) {
      return this.pick([
        [this.cd('gy_long') ? 2.4 : 0, qi],
        [2, () => [this.approach(3.8, 0.12, 1.8), ...base()]],
        [this.cd('gy_xuyen') ? 1.8 * aggr : 0, dash],
        [f.kite || f.passive ? 2.0 : 0.5, huge],
        [canRise && this.cd('gy_vanthe') && (f.kite || f.passive || f.dodgy) ? 2.2 : 0, rise],
        [(f.rush || f.aggro) ? 2.0 : 0.6, bait],
      ]);
    }
    return this.pick([
      [3, () => [this.approach(3.3, 0.12), ...base()]],
      [2.2 * aggr, rush],
      [1.6, side],
      [this.cd('gy_tran') ? 1.6 : 0, quake],
      [this.cd('gy_sao') ? 1.5 : 0, whirl],
      [(f.rush || f.aggro) ? 2.8 : 0.8, bait],
      [canRise && this.cd('gy_vanthe') ? 1.6 : 0, rise],
      [hot ? 2.4 : 0.6, launcher],
      [f.passive ? 1.6 : 0.4, huge],
    ]);
  }

  private thinkMissile(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const aggr = this.lv.aggr, mp = this.me as MissileFighter, auth = mp.auth;
    const can = (cost: number) => mp.cmd.on || auth >= cost;
    const jab = (): Task[] => [this.act('atk', 'none'), this.ready(false, 1.0), this.act('atk', 'none'), this.ready(false, 1.0), this.act('atk', 'none'), this.ready(false, 1.0), this.act('atk', 'none')];
    const sfire = (): Task[] => [this.act('atk', 'side'), this.ready(false, 0.9), this.act('atk', 'side'), this.ready(false, 0.9), this.act('atk', 'none')];
    const lock = (): Task[] => [this.act('skl', 'none', 'lock'), this.ready(false, 1.5), this.strafe(0.6, 8.6)];
    const mirv = (): Task[] => [this.act('skl', 'fwd', 'mirv'), this.ready(false, 1.4), this.retreat(0.5, 10)];
    const turret = (): Task[] => [this.act('skl', 'back', 'turret'), this.ready(false, 1.1), this.strafe(0.6, 8.6)];
    const mines = (): Task[] => [{ ...this.act('dodge', 'back', 'dodge'), tick: () => { this.steer('back'); this.pulse('dodge'); } }, this.wait(0.1, 'none'), this.act('skl', 'none', 'mines'), this.ready(false, 1.1), this.retreat(0.6, 11)];
    const launcher = (): Task[] => [this.act('jump', 'none', 'jump'), this.wait(0.2, 'none'), this.act('skl', 'none', 'launcher'), this.ready(false, 1.3)];
    const airstrike = (): Task[] => [this.holdTask('skl', 0.82)];
    const speech = (): Task[] => [this.holdTask('atk', 0.62), this.wait(0.5, 'none')];
    const shove = (): Task[] => [this.act('atk', 'fwd'), this.ready(false, 0.8), this.act('atk', 'fwd'), this.ready(false, 0.9)];
    const hop = (): Task[] => [this.act('atk', 'back', 'lui'), this.ready(false, 0.9), this.act('skl', 'none', 'lock'), this.ready(false, 1.4)];
    if (mp.cmd.on) {
      if (d < 4) return this.pick([[2, shove], [2.4, hop]]);
      return this.pick([[this.cd('mp_khoa') ? 3 : 0, lock], [this.cd('mp_chum') ? 2.6 : 0, mirv], [this.cd('mp_bephong') ? 2.4 : 0, launcher], [this.cd('mp_khongkich') ? 2.6 : 0, airstrike], [2, sfire], [1.4, jab]]);
    }
    if (vuln) {
      return this.pick([[3, jab], [this.cd('mp_khoa') ? 2.4 : 0, lock], [this.cd('mp_khongkich') && can(35) ? 3.0 : 0, airstrike], [this.cd('mp_chum') && can(15) ? 2 : 0, mirv]]);
    }
    if (d < 4.2) {
      return this.pick([
        [3, shove], [2.6, hop],
        [this.cd('mp_thap') && can(12) && !mp.turret?.alive ? 2 : 0, turret],
        [this.cd('mp_min') ? 1.6 : 0, mines],
        [f.rush || f.aggro ? 1.6 : 0.4, () => [this.act('atk', 'back', 'lui'), this.ready(false, 0.9), ...sfire()]],
      ]);
    }
    if (d > 11) {
      return this.pick([
        [3, () => [this.approach(8.8, 0.3, 2.0)]],
        [this.cd('mp_khoa') ? 2.6 : 0, lock],
        [this.cd('mp_phat') && auth < 75 ? 2.4 : 0.2, speech],
        [this.cd('mp_bephong') && can(25) ? 2.0 : 0, launcher],
        [this.cd('mp_khongkich') && can(35) ? 1.8 : 0, airstrike],
      ]);
    }
    return this.pick([
      [this.cd('mp_khoa') ? 3.0 : 0, lock],
      [this.cd('mp_chum') && can(15) ? 2.4 : 0, mirv],
      [2.2, sfire],
      [this.cd('mp_min') ? 1.4 : 0, mines],
      [this.cd('mp_thap') && can(12) && !mp.turret?.alive ? 1.8 : 0, turret],
      [2 * aggr, jab],
      [this.cd('mp_phat') && auth < 70 && (f.passive || d > 7) ? 2.0 : 0.3, speech],
      [(f.kite || f.passive || f.dodgy) && this.cd('mp_khongkich') && can(35) ? 2.8 : 0.5, airstrike],
      [this.cd('mp_bephong') && can(25) && d > 6 ? 1.6 : 0, launcher],
    ]);
  }

  private thinkOdin(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const od = this.me as Odin, aggr = this.lv.aggr;
    const base = (): Task[] => this.combo(4, 'none');
    const rush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.1), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const side = (): Task[] => this.combo(3, 'side');
    const runeZone = (): Task[] => [this.act('skl', 'none', 'congu'), this.ready(false, 0.85)];
    const throwGungnir = (): Task[] => [this.act('skl', 'fwd', 'gungnir'), this.ready(false, 0.9), this.strafe(0.45, 5.4)];
    const ravens = (): Task[] => [this.act('skl', 'back', 'qua'), this.ready(false, 0.75)];
    const blinkStrike = (): Task[] => [{ ...this.act('dodge', 'side', 'dodge'), tick: () => { this.steer('side'); this.pulse('dodge'); } }, this.wait(0.08, 'fwd'), this.act('skl', 'fwd', 'dichchuyen'), this.ready(false, 0.9)];
    const detonate = (): Task[] => [this.holdTask('atk', 0.62)];
    const skySpears = (): Task[] => [this.holdTask('skl', 0.7)];
    const foresight = (): Task[] => [this.act('atk', 'back', 'tientri'), this.wait(0.48, 'none')];

    const hasMarkOrZone = od.fateMarkT > 0 || od.runeZones.length > 0;
    if (vuln) {
      if (hasMarkOrZone && d < 6.0) return this.pick([[3.0, detonate], [this.cd('od_phandinh') ? 2.6 : 0, skySpears], [2.4, base]]);
      if (d > 5.5) return this.pick([[this.cd('od_gungnir') ? 3.2 : 0, throwGungnir], [this.cd('od_phandinh') ? 2.4 : 0, skySpears], [2.0, rush]]);
      return this.pick([[3.0, base], [2.2 * aggr, rush], [this.cd('od_qua') ? 1.8 : 0, ravens]]);
    }
    if (d > 7.2) {
      return this.pick([
        [this.cd('od_gungnir') ? 3.2 : 0, throwGungnir],
        [this.cd('od_qua') ? 2.6 : 0, ravens],
        [this.cd('od_congu') && od.runeZones.length < 2 ? 2.4 : 0, runeZone],
        [this.cd('od_phandinh') && (f.kite || f.passive) ? 2.5 : 0, skySpears],
        [2.0 * aggr, () => [this.approach(4.6, 0.2, 1.8), ...rush()]],
      ]);
    }
    if (d > 4.2) {
      return this.pick([
        [this.cd('od_congu') && od.runeZones.length === 0 ? 2.8 : 0, runeZone],
        [this.cd('od_qua') && od.fateMarkT <= 0 ? 2.6 : 0, ravens],
        [this.cd('od_gungnir') ? 2.4 : 0, throwGungnir],
        [hasMarkOrZone ? 2.5 : 0.6, detonate],
        [this.cd('od_dichchuyen') ? 1.8 * aggr : 0, blinkStrike],
        [2.2, () => [this.approach(3.8, 0.15, 1.5), ...base()]],
        [(f.rush || f.aggro) && this.cd('od_tientri') ? 2.4 : 0.5, foresight],
      ]);
    }
    return this.pick([
      [3.0, base],
      [2.2 * aggr, rush],
      [1.8 + (f.dodgy ? 1.4 : 0), side],
      [(f.rush || f.aggro) && this.cd('od_tientri') ? 2.8 : 0.8, foresight],
      [hasMarkOrZone ? 2.4 : 0.5, detonate],
      [this.cd('od_congu') ? 1.8 : 0, runeZone],
      [this.cd('od_dichchuyen') ? 1.6 : 0, blinkStrike],
    ]);
  }


  private thinkLoki(d: number, f: ReturnType<DuelAI['flags']>, vuln: boolean): Task[] {
    const lk = this.me as Loki, aggr = this.lv.aggr;
    const base = (): Task[] => this.combo(4, 'none');
    const rush = (): Task[] => [this.act('atk', 'fwd'), this.ready(true, 1.1), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd'), this.ready(true), this.act('atk', 'fwd')];
    const side = (): Task[] => this.combo(3, 'side');
    const summonClone = (): Task[] => [this.act('skl', 'none', 'phanthans'), this.ready(false, 0.75)];
    const trapBlink = (): Task[] => [this.act('skl', 'fwd', 'bay'), this.ready(false, 0.78), ...this.combo(2, 'none')];
    const swapClone = (): Task[] => [this.act('skl', 'back', 'hoanvi'), this.ready(false, 0.7), ...this.combo(3, 'none')];
    const serpent = (): Task[] => [this.sprintTo(7.5), this.act('skl', 'fwd', 'manxa'), this.ready(false, 0.95), ...this.combo(2, 'none')];
    const feintAmbush = (): Task[] => [this.holdTask('atk', 0.6)];
    const convergence = (): Task[] => [this.holdTask('skl', 0.68)];
    const trickStance = (): Task[] => [this.act('atk', 'back', 'thethan'), this.wait(0.46, 'none')];

    if (lk.activeClonesCount === 0 && this.cd('lk_phanthans') && (d > 3.6 || Math.random() < 0.65)) {
      return [...summonClone(), this.strafe(0.35, 5.0)];
    }
    if (vuln) {
      if (d > 4.5) return this.pick([[2.8, feintAmbush], [this.cd('lk_mecung') ? 2.6 : 0, convergence], [this.cd('lk_hoanvi') && lk.activeClonesCount > 0 ? 2.5 : 0, swapClone]]);
      return this.pick([[3.2, base], [2.4, feintAmbush], [2.0 * aggr, rush]]);
    }
    if (d > 6.5) {
      return this.pick([
        [this.cd('lk_phanthans') && lk.activeClonesCount < 2 ? 3.0 : 0, summonClone],
        [this.cd('lk_hoanvi') && lk.activeClonesCount > 0 ? 2.8 : 0, swapClone],
        [this.cd('lk_manxa') ? 2.4 * aggr : 0, serpent],
        [this.cd('lk_mecung') ? 2.2 : 0, convergence],
        [2.2, feintAmbush],
      ]);
    }
    if (d > 3.6) {
      return this.pick([
        [this.cd('lk_bay') ? 2.6 : 0, trapBlink],
        [this.cd('lk_phanthans') && lk.activeClonesCount < 3 ? 2.4 : 0, summonClone],
        [this.cd('lk_hoanvi') && lk.activeClonesCount > 0 ? 2.5 : 0, swapClone],
        [2.6, feintAmbush],
        [this.cd('lk_manxa') ? 2.0 * aggr : 0, serpent],
        [this.cd('lk_mecung') ? 1.8 : 0, convergence],
      ]);
    }
    return this.pick([
      [3.0, base],
      [2.2 * aggr, rush],
      [2.2 + (f.dodgy ? 1.5 : 0), side],
      [2.4, feintAmbush],
      [(f.rush || f.aggro) && this.cd('lk_thethan') ? 2.8 : 0.8, trickStance],
      [this.cd('lk_hoanvi') && lk.activeClonesCount > 0 ? 2.2 : 0, swapClone],
      [this.cd('lk_bay') ? 1.8 : 0, trapBlink],
    ]);
  }
}
