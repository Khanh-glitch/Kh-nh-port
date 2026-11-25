import * as THREE from 'three';
import type { Game } from '../game';
import type { Player } from '../player';
import { TEAM_KEYS, type Action, type DuelControls, type TeamCommand, type TeamControls } from '../input';
import { DuelAI } from '../ai';
import { audio } from '../audio';
import { FIGHTER_INFO, type CharId } from '../roster';
import { StormArena } from '../arena/stormArena';
import { ArtDirector, ART_BY_CHAR, teamArtFor, type ArtDef } from '../arts';
import type { ArtRun, ArtOutcome } from '../arts/director';
import { AssistPerformance } from './assistPerformance';
import { artSfx } from '../arts/sfx';
import { ASSISTS, type AssistKind } from './assists';
import type { TeamSetup } from './setup';

/** Drive (1) team rules: real-kit assists, separate HP/Haki and three bars of Khí Vận. */

class ScriptControls implements DuelControls {
  pressed: Action[] = []; released: Action[] = []; held: Record<Action, boolean> = { atk: false, skl: false, dodge: false, jump: false, ult: false };
  x = 0; z = 0;
  press(a: Action) { if (!this.held[a]) { this.pressed.push(a); this.held[a] = true; } }
  release(a: Action) { if (this.held[a]) { this.held[a] = false; this.released.push(a); } }
  frame() { this.pressed.length = 0; this.released.length = 0; }
  idle() { this.frame(); (Object.keys(this.held) as Action[]).forEach(k => (this.held[k] = false)); this.x = this.z = 0; }
}

export interface Member {
  p: Player; side: 0 | 1; slot: number; char: CharId;
  role: 'active' | 'bench' | 'assist' | 'out';
  assistCd: number; recover: number; ai: DuelAI | null; ctl: ScriptControls;
  assistT: number; assistKind: AssistKind; rescue: boolean; prevHp: number;
}
export interface FeedItem { text: string; side: 0 | 1; t: number }
const SIDES = [0, 1] as const;
type Side = (typeof SIDES)[number];
const other = (side: Side): Side => side === 0 ? 1 : 0;

export class TeamBattle {
  readonly arena: StormArena;
  readonly director: ArtDirector;
  readonly assistPerformance?: AssistPerformance;
  teams: [Member[], Member[]];
  active: [Member, Member];
  storm: [number, number] = [100, 100];
  swapCd: [number, number] = [0, 0];
  dashCd: [number, number] = [0, 0];
  feed: FeedItem[] = [];
  lastArt: { name: string; vi: string; side: 0 | 1; team: boolean; t: number } | null = null;
  private brainT = 0; private brainArtT = 3; private brainAssistT = 4;
  readonly replacement: [number, number] = [-1, -1];
  private downs: [Player | null, Player | null] = [null, null];
  readonly STORM_MAX = 300;

  constructor(private g: Game, readonly setup: TeamSetup, makeFighter: (id: CharId, side: Side) => Player, arena: StormArena, private islandArt: THREE.Object3D[], private readonly controls?: [TeamControls, TeamControls]) {
    this.arena = arena;
    this.director = new ArtDirector(g);
    if (!g.headless) this.assistPerformance = new AssistPerformance();
    const mk = (ids: CharId[], side: 0 | 1): Member[] => ids.map((id, slot) => {
      const p = makeFighter(id, side);
      p.maxHp = FIGHTER_INFO[id].hp; p.hp = p.maxHp;
      return { p, side, slot, char: id, role: slot === 0 ? 'active' : 'bench', assistCd: 3, recover: 0, ai: null, ctl: new ScriptControls(), assistT: 0, assistKind: ASSISTS[id].kind, rescue: false, prevHp: p.maxHp };
    });
    this.teams = [mk(setup.human, 0), mk(setup.foe, 1)];
    this.active = [this.teams[0][0], this.teams[1][0]];
    arena.enter(islandArt);
    this.director.onEnd = (run, outcome) => this.artEnded(run, outcome);
    if (setup.training) this.storm = [300, 300];
  }

  get online() { return !!this.controls; }
  allMembers() { return [...this.teams[0], ...this.teams[1]]; }
  /** Stable slot order; a downed reserve stays on its disabled HUD key. */
  reserves(side: Side) { return this.teams[side].filter(m => m !== this.active[side]); }
  bench(side: Side) { return this.reserves(side).filter(m => m.role === 'bench' && m.p.alive); }
  availableArt(side: Side) { return teamArtFor(this.active[side].char, this.bench(side).map(m => m.p), this.active[side].p); }
  get awaitingReplacement() { return this.replacement.some(t => t >= 0) || this.downs.some(Boolean); }
  sameSide(a: Player, b: Player) { return a === b || this.teams.some(side => side.some(m => m.p === a) && side.some(m => m.p === b)); }
  isAssist(p: Player) { return this.teams.some(side => side.some(m => m.p === p && m.role === 'assist')); }
  hasAssist(side: Side) { return this.teams[side].some(m => m.role === 'assist'); }
  get ogiActive() { return this.active.some(m => m.p.state === 'ult'); }
  canReceiveHit(p: Player) { return this.g.duel?.phase === 'fight' && this.active.some(m => m.p === p && m.role === 'active'); }
  get busy() { return this.director.busy; }
  /** A private relay cast owns both kit simulation and VFX; do not also tick
   * the parked real fighter's subclass update against the same effects. */
  nativeRelayOwns(p: Player) { return (this.director.scene?.vars.relayNativeActors as Set<Player> | undefined)?.has(p) ?? false; }
  /** Keep only the authored, lethal shot on the stage for a bounded echo. A
   * non-Art down or simultaneous KO still settles immediately as before. */
  get holdingArtKO() {
    const s = this.director.scene;
    return !!(s?.finished && this.director.cinematic && s.c.alive && s.t < s.koEchoUntil
      && (this.downs[0] === s.v && !this.downs[1] || this.downs[1] === s.v && !this.downs[0]));
  }
  get human() { return this.active[0].p; }
  get foe() { return this.active[1].p; }

  // ---------------------------------------------------------------- match lifecycle
  setupMatch() {
    const g = this.g, d = g.duel!;
    for (const m of this.allMembers()) {
      const p = m.p; p.reset(0, 0, 0); p.maxHp = FIGHTER_INFO[m.char].hp; p.hp = p.maxHp;
      p.ai = null; p.humanInput = null; p.opp = null; p.setVisible(false);
      m.role = m.slot === 0 ? 'active' : 'bench'; m.assistCd = 3; m.recover = 0; m.prevHp = p.hp; m.ai = null;
    }
    this.active = [this.teams[0][0], this.teams[1][0]];
    const h = this.human, f = this.foe;
    h.reset(0, 12, Math.PI); f.reset(0, -12, 0);
    h.maxHp = FIGHTER_INFO[h.char].hp; f.maxHp = FIGHTER_INFO[f.char].hp; h.hp = h.maxHp; f.hp = f.maxHp;
    h.setVisible(true); f.setVisible(true);
    for (const m of this.active) this.bindControls(m);
    this.relink();
    g.player = h; g.bot = f;
    d.human = h.char; d.foe = f.char;
    // intro line-up: reserves stand beside their captain until "CHIẾN!"
    for (const side of [0, 1] as const) this.teams[side].forEach(m => { if (m.slot === 0) return; const cap = this.active[side].p; m.p.reset(cap.pos.x + (m.slot === 1 ? -2.6 : 2.6), cap.pos.z + (side ? -1.6 : 1.6), cap.yaw); m.p.maxHp = FIGHTER_INFO[m.char].hp; m.p.hp = m.p.maxHp; m.p.setVisible(true); });
    this.storm = this.setup.training ? [300, 300] : [100, 100]; this.swapCd = [0, 0]; this.dashCd = [0, 0];
    this.feed = []; this.replacement.fill(-1); this.downs = [null, null]; this.lastArt = null;
    this.arena.reset(); this.director.abort(); this.assistPerformance?.clear();
    g.camYaw = Math.PI; g.camOff = 0;
    g.banner = { text: 'ĐẤU ĐỘI 3 VS 3', sub: `${this.teams[0].map(m => FIGHTER_INFO[m.char].short).join(' · ')}  VS  ${this.teams[1].map(m => FIGHTER_INFO[m.char].short).join(' · ')}`, t: g.realTime };
    audio.gong();
  }
  private bindControls(m: Member) {
    if (this.controls) { m.p.ai = null; m.p.humanInput = this.controls[m.side]; return; }
    const g = this.g;
    if (m.side === 0) { m.p.ai = null; m.p.humanInput = null; return; }
    if (this.setup.training) { m.p.ai = null; m.ctl.idle(); m.p.humanInput = m.ctl; return; }
    m.ai ??= new DuelAI(g, m.p, this.human, this.setup.level);
    m.ai.foe = this.human; m.ai.reset();
    m.p.ai = m.ai; m.p.humanInput = null;
  }
  dispose() {
    this.director.dispose(); this.assistPerformance?.clear();
    for (const m of this.allMembers()) { this.park(m); m.p.setVisible(false); }
    this.arena.exit(this.islandArt);
    this.downs = [null, null]; this.replacement.fill(-1);
  }
  private relink() {
    for (const side of SIDES) {
      const foe = this.active[other(side)].p;
      for (const m of this.teams[side]) {
        const opp = m.role === 'active' || m.role === 'assist' ? foe : null;
        if (m.p.opp !== opp) { m.p.target = null; m.p.delayed = m.p.delayed.filter(hit => hit.e === opp); }
        m.p.opp = opp;
        if (m.ai && m.p.ai === m.ai) m.ai.foe = foe;
      }
    }
  }
  private park(m: Member, resetKit = true) {
    const p = m.p;
    this.assistPerformance?.cancel(p);
    this.g.clearProjectiles(p);
    // Character reset removes owned clones/traps. Preserve the combat resources
    // that belong to the seat, as well as a KO's physical fall.
    const { hp, haki, cds, state, grounded, st } = p;
    const fall = state === 'dead' ? { pos: p.pos.clone(), vel: p.vel.clone() } : null;
    if (resetKit) p.reset(p.pos.x, p.pos.z, p.yaw);
    p.hp = hp; p.haki = haki; p.cds = cds;
    p.ai = null; p.humanInput = null; p.opp = null; p.target = null;
    p.move = null; p.delayed = []; p.buffer = null;
    p.frozen = false; p.invulnT = 0; p.ballisticT = 0;
    p.vel.set(0, 0, 0);
    if (fall) { p.state = 'dead'; p.pos.copy(fall.pos); p.vel.copy(fall.vel); p.grounded = grounded; p.st = st; }
    m.ctl.idle();
  }
  private say(text: string, side: 0 | 1) { this.feed.push({ text, side, t: this.g.realTime }); if (this.feed.length > 6) this.feed.shift(); }

  // ---------------------------------------------------------------- per frame
  update(dt: number, rd: number, first: Side = 0) {
    const g = this.g, d = g.duel;
    if (!d || d.phase === 'result') return;
    this.assistPerformance?.step(g.time);
    // The end card pauses the match, not the physical echo of the last strike.
    if (d.phase === 'ko') { this.arena.update(dt, g.time, [this.human, this.foe]); return; }
    const fighting = d.phase === 'fight';
    if (d.phase === 'intro' && d.t > 1.55) for (const m of this.allMembers()) if (m.role === 'bench' && m.p.root.visible) { g.fx.smoke(m.p.pos.clone().setY(0.8), 4, 0xe8e0d0, 1.4, 0.5); m.p.setVisible(false); }
    // Do not grant a second window of meter, reserve healing or cooldowns for a new Art's camera-only KO echo.
    // The lethal packet has already landed. Older staged Arts keep their original accounting.
    const echoOnly = this.holdingArtKO && this.director.run?.def.authoredResolution;
    const economyDt = echoOnly ? 0 : dt;
    // gauge & recovery accounting
    for (const side of [0, 1] as const) {
      const me = this.active[side], foe = this.active[other(side)];
      const taken = Math.max(0, me.prevHp - me.p.hp), dealt = Math.max(0, foe.prevHp - foe.p.hp);
      if (fighting && !this.setup.training) this.storm[side] = Math.min(this.STORM_MAX, this.storm[side] + dealt * 0.85 + taken * 0.6 + economyDt * 1.6);
      if (this.setup.training) this.storm[side] = this.STORM_MAX;
      me.recover = Math.min(me.p.maxHp * 0.35, me.recover + taken * 0.4);
      this.swapCd[side] = Math.max(0, this.swapCd[side] - economyDt); this.dashCd[side] = Math.max(0, this.dashCd[side] - economyDt);
    }
    for (const m of this.allMembers()) {
      if (m.role === 'bench') {
        m.assistCd = Math.max(0, m.assistCd - economyDt);
        for (const k in m.p.cds) m.p.cds[k] = Math.max(0, m.p.cds[k] - economyDt);
        if (m.recover > 0 && m.p.alive) { const h = Math.min(m.recover, economyDt * 3.2); m.p.hp = Math.min(m.p.maxHp, m.p.hp + h); m.recover -= h; }
      }
      if (m.role === 'assist' && fighting && !this.ogiActive && !this.busy && !this.awaitingReplacement) this.runAssist(m, dt);
    }
    // art participants that are not the two actives still need their rig animated
    if (this.director.cinematic && this.director.run) for (const p of this.director.run.mates) if (p !== this.human && p !== this.foe && !this.nativeRelayOwns(p)) p.update(dt);
    if (fighting && (!this.downs.some(Boolean) || this.holdingArtKO)) {
      this.director.update(dt, rd);
      for (const side of SIDES) if (this.replacement[side] >= 0) {
        this.replacement[side] -= rd;
        if (this.replacement[side] < 0) this.enterNext(side);
      }
    }
    if (fighting && g.mode === 'play' && !g.inputLocked()) {
      if (this.controls) {
        for (const side of [first, other(first)]) this.runCommands(side, this.controls[side].commands);
      } else this.humanInput();
    }
    if (fighting && !echoOnly && g.mode === 'play' && !this.controls && !this.setup.training) this.brain(dt);
    for (const side of [0, 1] as const) { this.active[side].prevHp = this.active[side].p.hp; }
    this.arena.update(dt, g.time, this.allMembers().map(m => m.p));
  }

  camOverride(rd: number) {
    // Let the native Ōgi take control immediately after an Art has ended.
    if (this.ogiActive && !this.director.busy) { this.director.abort(); return null; }
    return this.director.camOverride(rd);
  }

  // ---------------------------------------------------------------- human input
  private humanInput() {
    const input = this.g.input;
    if (this.g.inputLocked() || !input.enabled) return;
    this.runCommands(0, input.keyPresses.flatMap(code => TEAM_KEYS[code] ?? []));
  }

  private runCommands(side: Side, commands: readonly TeamCommand[]) {
    if (!commands.length) return;
    const reserve = this.reserves(side);
    for (const command of commands) {
      switch (command) {
        case 'assist1': case 'assist2': this.callAssist(side, reserve[command === 'assist1' ? 0 : 1]); break;
        case 'tag1': case 'tag2': this.trySwap(side, reserve[command === 'tag1' ? 0 : 1]); break;
        case 'chase': this.chaseDash(side); break;
        case 'art': case 'teamArt': this.tryArt(side, command === 'teamArt'); break;
      }
    }
  }

  // ---------------------------------------------------------------- actions
  canAct(side: Side) {
    const p = this.active[side].p;
    return this.g.mode === 'play' && !this.busy && !this.awaitingReplacement && !this.ogiActive &&
      p.alive && !p.frozen && this.g.duel?.phase === 'fight';
  }

  trySwap(side: 0 | 1, m: Member) {
    const g = this.g, cur = this.active[side], old = cur.p;
    if (!this.canAct(side) || m.side !== side || m.role !== 'bench' || !m.p.alive || this.swapCd[side] > 0) return false;
    const escaping = old.state === 'hurt' || old.state === 'down';
    if (escaping) { if (this.storm[side] < 50) { this.deny(side, 'CẦN ½ VẠCH KHÍ VẬN'); return false; } this.storm[side] -= 50; }
    if (old.state === 'attack') old.finishDelayed();
    if (this.awaitingReplacement) return false;
    const foe = this.active[other(side)].p;
    // the outgoing fighter vanishes in a puff, keeping its HP (and banking recoverable damage)
    g.fx.smoke(old.pos.clone().setY(0.9), 7, 0xe8e0d0, 1.6, 0.7); g.fx.ring(old.pos, 1.6, old.theme.main, 0.3);
    if (g.shot?.who === old) g.shot = null;
    this.park(cur); old.setVisible(false); old.state = 'move';
    cur.role = 'bench';
    const n = m.p;
    m.role = 'active'; this.active[side] = m; m.prevHp = n.hp;
    n.frozen = false; n.state = 'move'; n.move = null; n.vel.set(0, 0, 0); n.grounded = true; n.invulnT = 0.5; n.calmT = 0; n.applyStyle(1);
    const combo = (foe.state === 'hurt' || foe.state === 'down' || foe.airborne) && old.distTo(foe) < 10;
    if (combo) {
      const dir = foe.pos.clone().sub(old.pos).setY(0).normalize();
      n.pos.copy(foe.pos).addScaledVector(dir, -1.7).setY(0);
    } else n.pos.copy(old.pos).setY(0);
    this.clampIn(n.pos);
    n.yaw = Math.atan2(foe.pos.x - n.pos.x, foe.pos.z - n.pos.z); n.root.rotation.y = n.yaw;
    n.setVisible(true);
    g.fx.ring(n.pos, 2.2, n.theme.accent, 0.4); g.fx.windBurst(n.pos, n.theme.main); g.fx.dashLine(old.pos.clone(), n.pos.clone(), n.theme);
    audio.dash(); audio.draw();
    this.bindControls(m);
    if (side === 0) g.player = n; else g.bot = n;
    this.relink();
    if (g.duel) { g.duel.human = this.human.char; g.duel.foe = this.foe.char; }
    this.swapCd[side] = 4.5;
    if (combo) { n.tryAction('atk'); g.slowmo(0.4, 0.25); this.say(`${FIGHTER_INFO[n.char].short} nối combo!`, side); }
    else this.say(escaping ? `Thoát hiểm · ${FIGHTER_INFO[n.char].short}` : `Hoán đổi · ${FIGHTER_INFO[n.char].short}`, side);
    g.say2(n, n.introQuote);
    return true;
  }

  callAssist(side: 0 | 1, m: Member) {
    const g = this.g, act = this.active[side].p, foe = this.active[other(side)].p;
    if (!this.canAct(side) || m.side !== side || m.role !== 'bench' || !m.p.alive) return false;
    if (m.assistCd > 0) { this.deny(side, `HỖ TRỢ HỒI ${Math.ceil(m.assistCd)}s`); return false; }
    if (this.hasAssist(side)) return false;
    const rescue = act.state === 'hurt' || act.state === 'down';
    if (rescue) { if (this.storm[side] < 50) { this.deny(side, 'CỨU VIỆN CẦN ½ VẠCH'); return false; } this.storm[side] -= 50; }
    const p = m.p, def = ASSISTS[m.char];
    m.role = 'assist'; m.assistT = 0; m.rescue = rescue; m.assistKind = rescue ? 'guard' : def.kind;
    const toFoe = foe.pos.clone().sub(act.pos).setY(0); const dist = toFoe.length(); toFoe.normalize();
    const right = new THREE.Vector3(toFoe.z, 0, -toFoe.x);
    let at: THREE.Vector3;
    switch (m.assistKind) {
      case 'strike': at = act.pos.clone().addScaledVector(right, 1.6).addScaledVector(toFoe, Math.min(3, dist * 0.5)); break;
      case 'ranged': at = act.pos.clone().addScaledVector(toFoe, -2.4).addScaledVector(right, -1.2); break;
      case 'ambush': at = foe.pos.clone().addScaledVector(toFoe, 2.0); break;
      case 'launch': at = foe.pos.clone().addScaledVector(right, 2.4).addScaledVector(toFoe, -0.6); break;
      default: at = act.pos.clone().addScaledVector(toFoe, Math.min(1.8, dist * 0.5));
    }
    this.clampIn(at);
    p.frozen = false; p.state = 'move'; p.move = null; p.vel.set(0, 0, 0); p.grounded = true; p.invulnT = 0.3;
    p.pos.copy(at).setY(0); p.yaw = Math.atan2(foe.pos.x - at.x, foe.pos.z - at.z); p.root.rotation.y = p.yaw;
    p.ai = null; m.ctl.idle(); p.humanInput = m.ctl; p.opp = foe; p.applyStyle(1);
    p.setVisible(true);
    this.assistPerformance?.enter(p, m.assistKind, toFoe, g.time);
    if (m.assistKind === 'ambush') {
      g.fx.ring(at, .9, p.theme.main, .2); artSfx.whoosh(.15, 3400, .14);
    } else {
      g.fx.dustPuff(at, g.post.cinematic ? 5 : 3, 0xb6a790, .6);
      artSfx.step(m.assistKind === 'launch' ? 1.18 : .9);
    }
    if (rescue) {
      act.invulnT = 0.9; act.state = 'move'; act.st = 0; act.vel.set(0, act.vel.y > 0 ? 0 : act.vel.y, 0);
      const dir = foe.pos.clone().sub(p.pos).setY(0).normalize();
      g.fx.sphereBurst(p.pos.clone().setY(1), 3.2, p.theme.main, 0.4); g.fx.ring(p.pos, 4, p.theme.accent, 0.5); audio.guardPerfect?.();
      if (p.distTo(foe) < 5) { const was = p.piercing; p.piercing = true; p.strike(foe, 8, 9, 3, 'knock', dir, 'heavy', 0.08, 0.5); p.piercing = was; }
      this.say(`CỨU VIỆN · ${FIGHTER_INFO[m.char].short}`, side);
    } else this.say(`${def.name}`, side);
    m.assistCd = def.cd * (rescue ? 1.3 : 1);
    return true;
  }

  private runAssist(m: Member, dt: number) {
    const p = m.p, c = m.ctl, foe = this.active[other(m.side)].p, t0 = m.assistT;
    m.assistT += dt;
    const t = m.assistT, at = (x: number) => t0 < x && t >= x;
    c.frame();
    const dir = foe.pos.clone().sub(p.pos).setY(0); const dist = dir.length(); dir.normalize();
    c.x = 0; c.z = 0;
    switch (m.assistKind) {
      case 'strike': if (dist > 1.8 && t < 1.0) { c.x = dir.x; c.z = dir.z; } if (at(0.02) || at(0.3) || at(0.58) || at(0.86)) c.press('atk'); if (at(0.2) || at(0.48) || at(0.76) || at(1.04)) c.release('atk'); break;
      case 'ranged': if (at(0.05) || at(0.85)) c.press('skl'); if (at(0.15) || at(0.95)) c.release('skl'); break;
      case 'ambush': if (at(0.02) || at(0.28)) c.press('atk'); if (at(0.14) || at(0.4)) c.release('atk'); if (at(0.6)) c.press('skl'); if (at(0.7)) c.release('skl'); break;
      case 'launch':
        // Pressing J would start a jab first, so the timer alone doesn't mean
        // the kit has actually charged. Hold, then let Player cast its real J release.
        if (at(0.02)) c.held.atk = true;
        if (p.chargeAtk >= p.chargeTimes.atk) c.release('atk');
        if (t < 0.3 && dist > 2) { c.x = dir.x; c.z = dir.z; }
        break;
      case 'guard': if (at(0.12)) c.press('skl'); if (at(0.22)) c.release('skl'); break;
    }
    if (t < 0.2) { p.yaw = Math.atan2(foe.pos.x - p.pos.x, foe.pos.z - p.pos.z); p.root.rotation.y = p.yaw; }
    // The original move still decides every impact, hitstop and piece of geometry.
    // Only its full-screen mask/impulse is out of place on a reserve's action.
    const post = this.g.post;
    const scope = post.stageScope; post.stageScope = 'assist';
    try { p.update(dt); } finally { post.stageScope = scope; }
    c.frame();
    const life = m.assistKind === 'launch' ? 1.7 : m.assistKind === 'ranged' ? 1.7 : 1.45;
    const done = t > life && (p.state === 'move' || t > life + 0.8);
    if (done || !foe.alive || this.director.cinematic) this.recall(m, true, done && foe.alive && p.grounded && p.state === 'move');
  }
  private recall(m: Member, resetKit = true, retreat = false) {
    const p = m.p, leave = retreat && p.alive && p.root.visible && !this.busy && !this.awaitingReplacement;
    if (leave) { this.g.fx.dustPuff(p.pos, this.g.post.cinematic ? 4 : 2, 0xb6a790, .55); artSfx.step(.78); }
    this.park(m, resetKit); p.setVisible(false);
    if (leave) this.assistPerformance?.leave(p, m.assistKind, this.active[m.side].p.pos, this.g.time);
    if (p.alive) p.state = 'move';
    p.pos.y = 0; m.role = p.alive ? 'bench' : 'out';
  }

  chaseDash(side: 0 | 1) {
    const p = this.active[side].p, foe = this.active[other(side)].p, g = this.g;
    if (!this.canAct(side) || this.dashCd[side] > 0 || p.state !== 'move' || !p.grounded) return false;
    const d = p.distTo(foe); if (d < 5) return false;
    const dir = foe.pos.clone().sub(p.pos).setY(0).normalize();
    p.vel.x = dir.x * 34; p.vel.z = dir.z * 34; p.ballisticT = Math.min(0.5, (d - 2.5) / 34);
    p.yaw = Math.atan2(dir.x, dir.z); p.root.rotation.y = p.yaw; p.runT = 1;
    this.dashCd[side] = 1.4;
    g.fx.dashLine(p.pos.clone(), p.pos.clone().addScaledVector(dir, Math.min(16, d - 2)), p.theme); g.fx.dustPuff(p.pos, 8); g.fx.windBurst(p.pos, p.theme.main);
    audio.dash(); audio.wind(0.3); if (side === g.viewSide) g.speedLines(0.6);
    return true;
  }

  canStartArt(side: Side) {
    const p = this.active[side].p;
    return this.canAct(side) && this.active[other(side)].p.alive &&
      (p.state === 'move' || p.state === 'fly' || (p.state === 'attack' && !!p.move && p.mt >= p.move.cancel * 0.6));
  }

  tryArt(side: 0 | 1, team: boolean) {
    const g = this.g, m = this.active[side], p = m.p, foe = this.active[other(side)].p;
    if (!this.canStartArt(side)) return false;
    let art: ArtDef = ART_BY_CHAR[p.char], mates: Player[] = [];
    if (team) {
      const pick = this.availableArt(side);
      if (!pick) { this.deny(side, 'ĐỘI HÌNH KHÔNG CÓ HỢP KÍCH'); return false; }
      if (this.storm[side] < 200) { this.deny(side, 'HỢP KÍCH CẦN 2 VẠCH'); return false; }
      art = pick.art; mates = pick.mates;
    } else if (this.storm[side] < 100) { this.deny(side, 'TUYỆT KỸ CẦN 1 VẠCH'); return false; }
    this.assistPerformance?.clear();
    // recall any assist on the field before the take
    for (const x of this.teams[side]) if (x.role === 'assist') this.recall(x);
    for (const x of this.teams[other(side)]) if (x.role === 'assist') this.recall(x);
    if (p.state === 'attack') p.finishDelayed();
    if (this.awaitingReplacement || !this.director.start(art, p, foe, mates, team)) return false;
    this.storm[side] -= team ? 200 : 100;
    this.lastArt = { name: art.name, vi: art.vi, side, team, t: g.realTime };
    this.say(team ? `HỢP KÍCH · ${art.name}` : `TUYỆT KỸ · ${art.name}`, side);
    return true;
  }
  private artEnded(run: ArtRun, outcome: ArtOutcome) {
    const side = run.caster === this.human ? 0 : 1;
    if (outcome === 'miss') this.storm[side] = Math.min(this.STORM_MAX, this.storm[side] + (run.team ? 60 : 30));
    for (const p of run.mates) {
      const m = this.allMembers().find(x => x.p === p);
      if (m && m.role !== 'active') this.recall(m, false);
    }
    this.relink();
  }
  private deny(side: Side, text: string) {
    if (side !== this.g.viewSide) return;
    const p = this.active[side].p;
    audio.ui(); this.g.flashSkillFail();
    this.g.damageNumber(p.pos.clone().setY(p.pos.y + 2.3), 0, 'info', text);
  }
  private clampIn(v: THREE.Vector3) { const lim = this.g.world.limit - 1.2, r = Math.hypot(v.x, v.z); if (r > lim) { v.x *= lim / r; v.z *= lim / r; } }

  // ---------------------------------------------------------------- KO flow
  /** A hit can happen inside a cinematic or projectile loop. Batch the two
   * sides at the end of combat, never tear down a script in its own callback. */
  onDown(p: Player, timeUp: boolean) {
    const d = this.g.duel;
    if (!d || d.phase === 'ko' || d.phase === 'result') return;
    if (timeUp) {
      const ratio = (side: Side) => this.teams[side].reduce((sum, m) => sum + Math.max(0, m.p.hp) / m.p.maxHp, 0);
      const diff = ratio(0) - ratio(1);
      this.finishMatch(this.online && Math.abs(diff) < 1e-7 ? null : diff >= 0 ? 0 : 1, 'HẾT GIỜ', false);
      return;
    }
    for (const side of SIDES) if (this.active[side].p === p && this.active[side].role === 'active') this.downs[side] = p;
  }

  resolveDowns() {
    if (!this.downs.some(Boolean) || this.holdingArtKO) return;
    const downs = this.downs; this.downs = [null, null];
    const g = this.g, fromArt = this.director.scene?.finished === true;
    this.director.abort(true);
    // Drop buffered inputs and pre-KO shots after both sides' hits are settled.
    g.input.clear(); g.clearProjectiles(); g.shot = null;
    for (const m of this.allMembers()) if (m.role === 'assist') this.recall(m);
    for (const side of SIDES) if (downs[side]) {
      const m = this.active[side]; this.park(m); m.role = 'out';
    }
    const empty = SIDES.map(side => !!downs[side] && !this.bench(side).length);
    if (empty[0] || empty[1]) {
      this.finishMatch(empty[0] && empty[1] ? null : empty[0] ? 1 : 0, empty[0] && empty[1] ? 'HÒA · K.O. KÉP' : 'K.O.!', fromArt);
      return;
    }
    for (const side of SIDES) if (downs[side]) {
      this.replacement[side] = 1.6;
      const p = this.active[other(side)].p;
      if (p.alive) p.invulnT = Math.max(p.invulnT, 2);
      this.say(`${FIGHTER_INFO[this.active[side].char].short} bị hạ`, side);
    }
    if (!fromArt) { g.slowmo(0.2, 1.0); g.flash(0.5); g.shake(0.65); audio.boom(); }
    g.banner = { text: downs.every(Boolean) ? 'K.O. KÉP' : 'HẠ GỤC!', sub: 'Đồng đội sắp ra sân', t: g.realTime };
    this.relink();
  }
  private enterNext(side: 0 | 1) {
    const g = this.g, dead = this.active[side].p, foe = this.active[other(side)].p;
    const next = this.teams[side].find(x => x.role === 'bench' && x.p.alive);
    if (!next) return;
    dead.invulnT = 0;
    if (dead.root.visible) { g.fx.smoke(dead.pos.clone().setY(0.5), 8, 0xe8e0d0, 1.6, 0.8); dead.setVisible(false); }
    const n = next.p;
    const dir = dead.pos.clone().sub(foe.pos).setY(0); if (dir.lengthSq() < 0.01) dir.set(0, 0, 1); dir.normalize();
    const at = foe.pos.clone().addScaledVector(dir, 11); this.clampIn(at);
    n.frozen = false; n.state = 'move'; n.move = null; n.vel.set(0, 0, 0); n.grounded = true; n.invulnT = 1.2;
    n.pos.copy(at).setY(0); n.yaw = Math.atan2(foe.pos.x - at.x, foe.pos.z - at.z); n.root.rotation.y = n.yaw; n.setVisible(true); n.applyStyle(1);
    next.role = 'active'; this.active[side] = next; next.prevHp = n.hp;
    this.bindControls(next);
    if (side === 0) g.player = n; else g.bot = n;
    this.relink();
    if (g.duel) { g.duel.human = this.human.char; g.duel.foe = this.foe.char; }
    g.fx.pillar(at.clone(), n.theme.main, 0.8, 1.2, 12); g.fx.ring(at, 3, n.theme.accent, 0.5); audio.gong();
    g.banner = { text: FIGHTER_INFO[n.char].name.toUpperCase(), sub: 'XUẤT TRẬN', t: g.realTime };
    g.say2(n, n.introQuote);
    this.storm[side] = Math.min(this.STORM_MAX, this.storm[side] + 50);
  }
  private finishMatch(winnerSide: Side | null, text: string, fromArt: boolean) {
    const g = this.g, d = g.duel!;
    g.shot = null;
    this.replacement.fill(-1);
    if (this.director.busy) this.director.abort(true);
    for (const m of this.allMembers()) if (m.role === 'assist') this.recall(m);
    g.clearProjectiles(); g.input.clear();
    d.phase = 'ko'; d.t = 0; d.winner = winnerSide;
    d.wins = [Number(winnerSide === 0), Number(winnerSide === 1)]; d.koText = text;
    g.banner = { text, sub: winnerSide === null ? (text === 'HẾT GIỜ' ? 'Hòa · Cùng tỷ lệ sinh lực' : 'Cả hai đội cùng gục') : winnerSide === g.viewSide ? 'Đội của bạn chiến thắng!' : 'Đội đối thủ chiến thắng', t: g.realTime };
    // A lethal Art already has its own impact; do not stack another flash over it.
    if (!fromArt) { g.slowmo(0.17, 1.65); g.flash(0.5); g.shake(0.7); audio.boom(); }
    g.lastKO = g.realTime;
    if (winnerSide !== null) {
      const winner = this.active[winnerSide].p;
      g.say2(winner, winner.winQuotes[Math.floor(g.combatRandom() * winner.winQuotes.length)] ?? '');
    }
  }

  // ---------------------------------------------------------------- AI brain (side 1)
  private brain(dt: number) {
    const lv = this.setup.level, side = 1 as const, me = this.active[1], p = me.p, foe = this.human;
    this.brainT -= dt; this.brainArtT -= dt; this.brainAssistT -= dt;
    if (this.brainT > 0 || !this.canAct(side) && !(p.state === 'hurt' || p.state === 'down')) return;
    this.brainT = [0.6, 0.4, 0.28, 0.18][lv] ?? 0.3;
    const dist = p.distTo(foe), bench = this.teams[1].filter(m => m.role === 'bench' && m.p.alive);
    const skill = [0.25, 0.5, 0.75, 0.95][lv] ?? 0.5;
    // 1) under pressure: rescue
    if ((p.state === 'hurt' || p.state === 'down') && p.beaten >= 3 && this.storm[1] >= 50 && Math.random() < skill * 0.6) {
      const m = bench.find(b => b.assistCd <= 0); if (m) { this.callAssist(1, m); return; }
    }
    if (!this.canAct(side)) return;
    // 2) rotate out a low fighter for a healthier one
    if (p.hp < p.maxHp * 0.3 && this.swapCd[1] <= 0 && p.state === 'move') {
      const best = bench.slice().sort((a, b) => b.p.hp / b.p.maxHp - a.p.hp / a.p.maxHp)[0];
      if (best && best.p.hp / best.p.maxHp > p.hp / p.maxHp + 0.25 && Math.random() < skill) { this.trySwap(1, best); return; }
    }
    // 3) Ultimate Art when the read is good: foe committed to an attack, staggered, or in range & not evasive
    const foeCommitted = foe.state === 'attack' && !!foe.move && foe.mt > 0.15;
    const foeOpen = foe.state === 'hurt' || foeCommitted;
    if (this.brainArtT <= 0 && this.storm[1] >= 100) {
      const tp = teamArtFor(p.char, bench.map(b => b.p), p);
      const art = tp && this.storm[1] >= 200 ? tp.art : ART_BY_CHAR[p.char];
      const reach = art.trigger.kind === 'field' ? (art.trigger.radius ?? 9) * 0.85 : art.trigger.kind === 'grab' ? art.trigger.range * 0.8 : art.trigger.range * 0.7;
      if (dist < reach && (foeOpen || Math.random() < skill * 0.18) && foe.invulnT <= 0) {
        this.brainArtT = 6 - lv;
        if (this.tryArt(1, !!(tp && this.storm[1] >= 200))) return;
      }
    }
    // 4) combo extension with an assist or a tag-in
    if (foe.state === 'hurt' || foe.state === 'down' || foe.airborne) {
      if (this.brainAssistT <= 0 && dist < 8 && Math.random() < skill * 0.55) { const m = bench.find(b => b.assistCd <= 0 && b.assistKind !== 'guard'); if (m && this.callAssist(1, m)) { this.brainAssistT = 3; return; } }
      if (this.swapCd[1] <= 0 && dist < 6 && Math.random() < skill * 0.2) { const m = bench.find(b => b.p.hp > b.p.maxHp * 0.4); if (m && this.trySwap(1, m)) return; }
    }
    // 5) neutral: close long gaps, or pressure from range with a ranged helper
    if (dist > 13 && p.state === 'move') {
      if (this.dashCd[1] <= 0 && Math.random() < 0.3 + skill * 0.5) { this.chaseDash(1); return; }
      if (this.brainAssistT <= 0 && Math.random() < skill * 0.4) { const m = bench.find(b => b.assistCd <= 0 && (b.assistKind === 'ranged' || b.assistKind === 'ambush')); if (m && this.callAssist(1, m)) { this.brainAssistT = 5; return; } }
    }
    if (this.brainAssistT <= 0 && dist < 9 && Math.random() < skill * 0.12) { const m = bench.find(b => b.assistCd <= 0); if (m && this.callAssist(1, m)) this.brainAssistT = 6; }
  }
}
