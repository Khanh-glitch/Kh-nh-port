import * as THREE from 'three';
import type { Game } from '../game';
import type { Player, Target } from '../player';
import { FIGHTER_INFO, type CharId } from '../roster';
import { audio } from '../audio';
import { WarCampaign } from '../war/campaign';
import { CORE_POS, WAR_R } from '../war/battlefield';
import type { WarFX } from '../war/warFx';
import { Alien, SPECIES, type SDef, type Species } from '../war/aliens';
import { AllyAI, FighterRef, Turret } from '../war/allies';
import { removeWarObject } from '../war/voxel';
import { MarinefordField, MF_BOARDING, MF_BOARDING_RADIUS, MF_HQ, MF_SCAFFOLD, MF_WARSHIPS } from './field';
import { MARINE_SPECIES, PACIFISTA_DEF } from './marines';
import { FighterBoss, MF_BOSSES, type MfBossId } from './bosses';
import { MF_CHAPTERS, readMfUnlock, unlockMfChapter, mfAllies } from './chapters';

const V = (x: number, z: number) => new THREE.Vector3(x, 0, z);
const HQ_RADIO = '#9fc8ff', PIRATE = '#ffd27a', ALERT = '#ff8a8a';
const SPAWNS = { gate: V(0, -50), bkW: V(-54, -4), bkE: V(54, -4), hqW: V(-22, -42), hqE: V(22, -42), dockW: V(-68, 28), dockE: V(68, 28) };
const START: Record<number, THREE.Vector3> = { 1: V(0, 38), 2: V(0, 30), 3: V(0, 34), 4: V(0, 0), 5: V(0, 10), 6: V(0, -22), 7: V(0, -16) };

export class MarinefordCampaign extends WarCampaign {
  override readonly kind = 'marineford' as const;
  fbosses: FighterBoss[] = [];
  diff = 0.9; techRate = 1;
  execution = { t: 0, max: 0, active: false };
  pacifistas = new Map<Alien, number>();
  bombardT = 8; bombardRate = 0;
  batteryT = new Map<number, number>();
  rising: { t: number } | null = null;
  private foeCache: Target[] = [];
  private foeT = -1;
  private foeEnemies: Target[] | null = null;
  private foeCount = -1;
  private readonly bossFoe: Target[];
  private garbJoined = false;
  get boardingPoint() { return this.mf.boardingRing.visible ? MF_BOARDING : null; }

  constructor(g: Game, islandArt: THREE.Object3D[], fighter: (id: CharId, mirror?: boolean) => Player) {
    super(g, islandArt, fighter);
    this.bossFoe = [g.player];
  }
  get mf() { return this.bf as MarinefordField; }
  get chapterInfo() { return MF_CHAPTERS[this.chapter - 1]; }
  protected makeField(scene: THREE.Scene, wfx: WarFX) { return new MarinefordField(scene, wfx); }
  speciesDef(sp: Species): SDef { return MARINE_SPECIES[sp] ?? SPECIES[sp as Exclude<Species, 'general'>]; }

  // ------------------------------------------------------------------ fighter-boss plumbing
  foesOf(p: Player): Target[] | null {
    if (p.bossActor) return this.g.player.alive ? this.bossFoe : [];
    if (!this.fbosses.length) return null;
    const { time, enemies } = this.g;
    // Read on demand, before the human, a projectile, or an ally acts. Boss
    // and ordinary enemy spawns can change the list within the same tick.
    if (this.foeT !== time || this.foeEnemies !== enemies || this.foeCount !== enemies.length) {
      this.foeT = time; this.foeEnemies = enemies; this.foeCount = enemies.length;
      this.foeCache = [...enemies, ...this.fbosses.filter(b => !b.dead && b.p.alive && b.p.root.visible).map(b => b.p)];
    }
    return this.foeCache;
  }
  onFighterDown(p: Player) { const b = this.fbosses.find(x => x.p === p); if (b) this.bossDefeated(b); }
  onPoiseBreak(p: Player) {
    const b = this.fbosses.find(x => x.p === p);
    if (!b || b.clone) return;
    this.g.callout('PHÁ THẾ!', `${b.name} mất thăng bằng — dồn đòn ngay!`, 'break');
    this.g.slowmo(0.4, 0.4); this.wfx.dome(p.pos, 5, 0xffffff, 0.4); audio.clang();
    this.g.player.haki = Math.min(100, this.g.player.haki + 12);
  }
  get mainBoss() { return this.fbosses.find(b => !b.clone && !b.dead) ?? null; }

  // ------------------------------------------------------------------ environment
  protected enterEnv() {
    super.enterEnv();
    const { world, scene } = this.g;
    const fog = scene.fog as THREE.Fog;
    world.fogColor.set(0xa8bccb); fog.color.copy(world.fogColor); fog.near = 70; fog.far = 290;
    world.hemi.color.set(0xe4ecff); world.hemi.groundColor.set(0x6a5e50); world.hemi.intensity = 1.2;
    world.sun.color.set(0xfff0d6); world.sun.intensity = 2.7;
    world.captureLighting();
  }
  private mood(m: number) {
    const { world, scene } = this.g; const fog = scene.fog as THREE.Fog;
    this.mf.setMood(m);
    world.fogColor.set(0xa8bccb).lerp(new THREE.Color(0x6a3a30), m); fog.color.copy(world.fogColor);
    world.sun.color.set(0xfff0d6).lerp(new THREE.Color(0xff9a5a), m);
    world.hemi.color.set(0xe4ecff).lerp(new THREE.Color(0xd09a8a), m);
    world.captureLighting();
  }

  start(chapter = 1) {
    this.enterEnv();
    this.wfx.quality = this.g.post.cinematic ? 1 : 0.5;
    this.resetDefenders();
    this.startChapter(Math.max(1, Math.min(chapter, readMfUnlock())));
  }

  protected resetDefenders() {
    this.soldiers.clear();
    for (let i = 0; i < 20; i++) this.soldiers.add(V(-26 + (i % 10) * 5.6 + Math.random() * 2, 36 + Math.floor(i / 10) * 3));
    if (!this.turrets.length) for (const x of [-30, -10, 10, 30]) this.turrets.push(new Turret(V(x, 41), this.bf.root));
    for (const t of this.turrets) t.reset();
  }

  private clearBosses() {
    for (const b of this.fbosses) b.release();
    this.fbosses.length = 0; this.garbJoined = false;
    this.g.player.opp = null;
    this.foeT = -1; this.foeEnemies = null; this.foeCache = [];
  }

  dispose() { this.clearBosses(); super.dispose(); }

  retry() { this.clearBosses(); this.pacifistas.clear(); super.retry(); }

  // =========================================================================== chapters
  protected startChapter(n: number) {
    const g = this.g, ch = MF_CHAPTERS[n - 1];
    this.clearChapter(); this.clearAllies(); this.clearBosses();
    this.pacifistas.clear(); this.batteryT.clear(); this.rising = null;
    this.grade = { col: 0xffffff, amount: 0 }; this.slotT = this.lightT = 0;
    const pl = g.player, s = START[n];
    pl.maxHp = Math.round(FIGHTER_INFO[this.hero].hp * 1.15);
    pl.reset(s.x, s.z, Math.PI); pl.setVisible(true); pl.haki = n >= 5 ? 50 : 25;
    this.playerRef = new FighterRef(pl, true);
    g.resetWarCombat(); g.world.resetMood();
    g.camYaw = Math.PI; g.camPitch = 0.48; g.camFocus.copy(pl.pos).setY(1.1);
    this.chapterStats = { ...g.stats };
    this.chapter = n; this.ct = 0; this.flags = {}; this.chapterKills = 0; this.objectives = [];
    this.recentKills = []; this.radio = [];
    this.trk = { far: 0, spam: 0, air: 0, dodges: 0, hitsT: [], dodgeT: [] };
    this.tactic = 'swarm'; this.tacticT = 8;
    this.advance = n >= 5; this.supportOn = true; this.supportCd = 6;
    this.capture.active = false; this.core.active = false;
    this.execution = { t: 0, max: 0, active: false };
    this.bombardT = 6; this.bombardRate = n === 1 ? 1 : n === 3 ? 1.2 : n === 4 ? 0.8 : n >= 6 ? 0.9 : 0.5;
    this.techRate = 1; this.heroic = n === 7 ? 1 : 0;
    // persistent battlefield state across chapters
    this.mf.setFrozen(n >= 3);
    this.mf.setWalls(n < 3 ? 'down' : n === 3 ? 'down' : 'breached');
    if (n === 1) this.mf.mother.visible = false;
    if (n > 1) for (const b of this.mf.batteryStructs) this.silentRuin(b);
    this.mf.prisoner.visible = n <= 5;
    this.mf.boardingRing.visible = false;
    this.mf.coreMesh.position.copy(CORE_POS).setY(-.4);
    this.mf.coreShield.visible = n === 6;
    this.mood(n >= 7 ? 0.95 : n >= 6 ? 0.75 : n >= 4 ? 0.35 : 0);
    this.bf.farIntensity = n >= 5 ? 1.6 : 1.1;
    if (this.soldiers.aliveCount < 10) for (let i = 0; i < 12; i++) this.soldiers.add(s.clone().add(V(-15 + (i % 6) * 6, 4 + Math.floor(i / 6) * 3)));
    g.banner = { text: `CHƯƠNG ${ch.roman} — ${ch.name.toUpperCase()}`, sub: ch.sub, t: g.realTime };
    audio.gong();
    unlockMfChapter(n);
    this.joinAllies([2, 2, 3, 3, 4, 4, 5][n - 1], n === 1);
    const S = this.schedule.bind(this);
    switch (n) {
      case 1: {
        this.cinematic(5.4, t => { const k = t / 5.4; return { pos: V(Math.sin(k * 1.4 - 0.7) * 50, 0).setY(40 - k * 28).setZ(110 - k * 60), look: V(0, -40 + k * 70).setY(8 - k * 6), fov: 52 }; });
        audio.siren();
        S(0.5, () => this.say('THUYỀN TRƯỞNG LIÊN MINH', 'Toàn hạm đội — ĐỔ BỘ! Hải Quân Thành ở ngay trước mặt!', PIRATE));
        S(3, () => this.say('TỔNG BỘ HẢI QUÂN', 'Pháo duyên hải — khai hỏa! Không để một tên hải tặc nào đặt chân lên quảng trường!', HQ_RADIO));
        S(5.8, () => {
          this.objectives = [{ id: 'bat', text: 'Phá hủy pháo duyên hải', cur: 0, max: 4, kind: 'count' }, { id: 'crew', text: 'Giữ quân liên minh', cur: this.soldiers.aliveCount, max: this.soldiers.aliveCount, kind: 'bar', optional: true }];
          g.say(pl.introQuote);
        });
        S(7, () => { this.wave(['drone', 'drone', 'drone', 'lancer', 'drone'], SPAWNS.bkW); this.wave(['drone', 'drone', 'lancer', 'drone'], SPAWNS.bkE); });
        S(24, () => { this.wave(['drone', 'bulwark', 'lancer', 'drone', 'drone'], SPAWNS.gate); this.say('TRINH SÁT', 'Thuẫn Binh! Phá khiên bằng đòn nặng hoặc đánh từ sau lưng!', PIRATE); });
        S(42, () => { this.spawnElite('brute', V(0, -20), 'Phó Đô Đốc Momonga'); });
        for (let k = 0; k < 8; k++) S(60 + k * 22, () => { if (this.obj('bat') && !this.obj('bat')!.done) this.wave(k % 2 ? ['drone', 'drone', 'lancer', 'bulwark'] : ['drone', 'lancer', 'drone', 'herald'], k % 2 ? SPAWNS.bkW : SPAWNS.bkE); });
        break;
      }
      case 2: {
        this.objectives = [{ id: 'boss', text: 'Đánh bại Đại Tướng Kuzin', cur: 0, max: 1, kind: 'flag' }];
        this.kuzinFreeze();
        for (let k = 0; k < 10; k++) S(26 + k * 24, () => this.wave(['drone', 'drone', k % 3 === 2 ? 'bulwark' : 'lancer', 'drone'], [SPAWNS.dockW, SPAWNS.dockE, SPAWNS.bkW][k % 3], true));
        break;
      }
      case 3: {
        this.objectives = [{ id: 'gate', text: 'Phá cổng thép Tường Bao Vây', cur: 0, max: 3, kind: 'count' }, { id: 'pac', text: 'Hạ gục Pacifista', cur: 0, max: 3, kind: 'count', optional: true }];
        S(1, () => this.raiseWalls());
        S(7, () => this.spawnPacifista(V(-18, 26)));
        S(10, () => { this.wave(['lancer', 'lancer', 'bulwark', 'drone', 'drone'], V(-40, 22), true); this.wave(['lancer', 'drone', 'bulwark', 'drone'], V(40, 22), true); });
        S(34, () => { this.spawnPacifista(V(22, 26)); this.say('TỔNG BỘ HẢI QUÂN', 'Đội Pacifista — tiến lên! Nghiền nát chúng dưới chân tường!', HQ_RADIO); });
        S(60, () => { this.spawnPacifista(V(0, 30)); this.spawnElite('brute', V(-10, 20), 'Phó Đô Đốc Doberman'); });
        for (let k = 0; k < 8; k++) S(48 + k * 20, () => this.wave(['drone', 'lancer', 'drone', k % 2 ? 'herald' : 'bulwark'], V(k % 2 ? -46 : 46, 22), true));
        break;
      }
      case 4: {
        this.objectives = [{ id: 'boss', text: 'Đánh bại Garb Thiết Quyền', cur: 0, max: 1, kind: 'flag' }];
        this.garbEntrance();
        for (let k = 0; k < 10; k++) S(28 + k * 22, () => this.wave(['drone', 'drone', 'lancer', k % 3 ? 'drone' : 'bulwark'], [SPAWNS.bkE, SPAWNS.hqE, SPAWNS.dockE][k % 3]));
        break;
      }
      case 5: {
        this.execution = { t: 240, max: 240, active: true };
        this.objectives = [{ id: 'boss', text: 'Đánh bại Đại Tướng Borsolino', cur: 0, max: 1, kind: 'flag' }, { id: 'exec', text: 'Đồng hồ hành quyết', cur: 240, max: 240, kind: 'timer' }];
        S(0.6, () => { this.say('TỔNG BỘ HẢI QUÂN', 'Đồng hồ hành quyết đã khởi động. Bốn phút nữa — lưỡi đao sẽ hạ xuống.', HQ_RADIO); audio.doom(); });
        S(2.5, () => this.borsolinoEntrance());
        for (let k = 0; k < 10; k++) S(24 + k * 20, () => this.wave(['drone', 'lancer', 'drone', k % 2 ? 'bulwark' : 'lancer'], [SPAWNS.hqW, SPAWNS.hqE, SPAWNS.gate][k % 3]));
        break;
      }
      case 6: {
        this.core.active = true; this.core.maxHp = this.core.hp = 2600;
        this.objectives = [{ id: 'core', text: 'Bảo vệ kỳ hạm Bạch Long', cur: this.core.hp, max: this.core.maxHp, kind: 'bar' }, { id: 'boss', text: 'Đánh bại Đại Tướng Akaikai', cur: 0, max: 1, kind: 'flag' }];
        S(0.6, () => this.say('THUYỀN TRƯỞNG LIÊN MINH', 'Đồng đội đã được giải cứu! Rút về kỳ hạm — NGAY!', PIRATE));
        S(2.2, () => this.akaikaiEntrance());
        for (let k = 0; k < 10; k++) S(22 + k * 20, () => this.wave(['drone', 'drone', 'lancer', k % 3 === 1 ? 'herald' : 'bulwark'], [SPAWNS.bkW, SPAWNS.bkE, SPAWNS.dockW, SPAWNS.dockE][k % 4], k % 2 === 1));
        break;
      }
      case 7: {
        this.objectives = [{ id: 'boss', text: 'Đánh bại Đại Thống Soái Senguko', cur: 0, max: 1, kind: 'flag' }];
        S(1, () => this.sengukoEntrance());
        for (let k = 0; k < 12; k++) S(26 + k * 20, () => this.wave(['drone', 'lancer', 'bulwark', 'drone', k % 3 === 2 ? 'herald' : 'drone'], [SPAWNS.hqW, SPAWNS.hqE, SPAWNS.bkW, SPAWNS.bkE][k % 4]));
        break;
      }
    }
  }

  private silentRuin(s: MarinefordField['batteryStructs'][number]) {
    if (!s.alive) return;
    s.alive = false; s.hp = 0; s.grp.visible = false; if (s.rubble) s.rubble.visible = true;
    for (const c of s.colliders) { const i = this.bf.colliders.indexOf(c); if (i >= 0) this.bf.colliders.splice(i, 1); }
  }

  private joinAllies(count: number, fromShips: boolean) {
    const g = this.g;
    mfAllies(this.hero, count).forEach((id, i) => {
      const arrive = () => {
        const p = this.fighter(id);
        const a = Math.PI + (i - (count - 1) / 2) * 0.6;
        const pos = g.player.pos.clone().add(V(Math.sin(a) * 6, Math.cos(a) * 6)).setY(0);
        g.world.collide(pos, 0.5);
        p.maxHp = FIGHTER_INFO[id].hp; p.reset(pos.x, pos.z, a);
        p.opp = null; p.ai = new AllyAI(p, this); p.setVisible(true);
        this.allies.push(p); this.heroRefs.push(new FighterRef(p, false));
        this.wfx.dome(pos, 4, 0xffd27a, 0.5); g.fx.landing(pos, 0.8);
      };
      if (fromShips) this.schedule(6 + i * 0.6, () => { arrive(); this.radio.push({ who: FIGHTER_INFO[id].name, text: 'Ta tới đây! Cùng nhau xông lên!', t: g.realTime, col: FIGHTER_INFO[id].color }); if (this.radio.length > 4) this.radio.shift(); });
      else arrive();
    });
  }

  // =========================================================================== spawning
  wave(list: Species[], at: THREE.Vector3, leap = false) {
    if (this.ended || !this.canSpawn(list.length)) return;
    list.forEach((sp, i) => this.schedule(i * 0.28, () => {
      if (this.ended || !this.canSpawn(1)) return;
      const p = at.clone().add(V((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5)); this.g.world.collide(p, 0.5);
      const a = this.spawn(sp, p, leap);
      a.tag = 'w';
      if (!leap) this.g.fx.dustPuff(p, 4);
    }));
  }
  spawnElite(sp: Species, at: THREE.Vector3, title: string) {
    const a = this.spawn(sp, at);
    a.label = title; a.title = 'Chỉ huy chiến trường';
    this.wfx.explosion(at.clone().setY(0.4), 1.6, 0xffffff, { fire: 0 }); this.shakeAt(at, 0.8);
    this.g.callout(title.toUpperCase(), 'Chỉ huy chiến trường xuất hiện', 'ult');
    this.say('TRINH SÁT', `${title} đang dẫn đầu một mũi tấn công!`, ALERT);
    return a;
  }
  spawnPacifista(at: THREE.Vector3) {
    if (this.ended) return;
    const a = new Alien('brute', this, at.clone(), PACIFISTA_DEF);
    a.pos.y = 9; a.state = 'spawn'; a.tag = 'pac';
    a.yaw = Math.atan2(this.g.player.pos.x - at.x, this.g.player.pos.z - at.z);
    this.g.enemies.push(a); this.pacifistas.set(a, 3 + Math.random() * 2);
    this.wfx.telegraph(at, 4, 1, 0xffe35a);
    this.schedule(1, () => { this.wfx.explosion(at.clone().setY(0.4), 2.2, 0xffe35a, { scorch: true }); this.shakeAt(at, 1); audio.boom(); });
    this.g.callout('PACIFISTA', 'Binh khí người máy — tia laser từ miệng!', 'ult');
  }

  // =========================================================================== techniques (shared)
  strikeAt(at: THREE.Vector3, r: number, dmg: number, delay: number, col: number, style: 'beam' | 'blast' | 'ice' | 'lava' | 'gold' | 'iron') {
    const p = at.clone().setY(0);
    const d = Math.hypot(p.x, p.z); if (d > WAR_R - 2) p.multiplyScalar((WAR_R - 2) / d);
    this.wfx.telegraph(p, r, delay, col);
    this.schedule(delay, () => {
      if (this.ended) return;
      const g = this.g;
      if (style === 'beam') this.wfx.beam(p.clone().setY(70), p.clone(), 1.2 * (r / 3), col, 0.45);
      if (style === 'gold') { g.fx.pillar(p, col, 0.9, r * 0.6, 24); g.fx.crack(p, r * 0.8, col); }
      if (style === 'ice') { this.wfx.shatter(p.clone().setY(1), V(r, 0).setY(3).setZ(r), [0xe8fbff, 0xb8def0, 0x8fe3ff], 18, 6, 9); g.fx.ring(p, r, 0xbff4ff, 0.6); }
      if (style === 'lava') { this.wfx.addFire(p.clone().setY(0.2), 1.2, 8); g.fx.crack(p, r, 0xff5a18); }
      if (style === 'iron') g.fx.debris(p.clone().setY(0.5), 16, 0x4a4e58);
      this.wfx.explosion(p.clone().setY(0.4), r / 2.2, col, { scorch: true, fire: style === 'lava' ? 20 : 0 });
      this.aoe(p, r, dmg, null, true);
      this.bfBlast(p, r, 60);
      this.shakeAt(p, 0.7); audio.explode(r / 3.5);
    });
  }
  lineStrike(from: THREE.Vector3, dir: THREE.Vector3, len: number, w: number, dmg: number, delay: number, col: number) {
    const a = from.clone().setY(0), d = dir.clone().setY(0).normalize();
    this.wfx.lineTele(a, d, len, w, delay, col);
    this.schedule(delay, () => {
      if (this.ended) return;
      const b = a.clone().addScaledVector(d, len);
      this.wfx.beam(a.clone().setY(1.4), b.clone().setY(1.4), w * 0.7, col, 0.35);
      this.line(a, d, len, w, dmg, null, true);
      for (let s = 0; s < len; s += 6) this.bfBlast(a.clone().addScaledVector(d, s), w, 40);
      this.g.fx.sparks(b.clone().setY(1), 14, col, 9); this.shakeAt(a.clone().lerp(b, 0.5), 0.5); audio.beamFire(0.6);
    });
  }
  private around(c: THREE.Vector3, spread: number) { return c.clone().add(V((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread)).setY(0); }
  private lead(b: FighterBoss, t: number) { const pl = this.g.player; return pl.pos.clone().addScaledVector(pl.vel.clone().setY(0), t * 0.6).setY(0); }

  bombard(n: number) {
    const pl = this.g.player.pos;
    for (let i = 0; i < n; i++) this.schedule(i * 0.35, () => {
      if (this.ended) return;
      const ship = MF_WARSHIPS[Math.floor(Math.random() * MF_WARSHIPS.length)];
      const from = ship.clone().setY(5);
      this.wfx.explosion(from.clone(), 1.2, 0xffd27a, { scorch: false, debris: false }); this.wfx.smokePuff(from, 6, 1.4, 0xd8d4c8, 1.2);
      const target = Math.random() < 0.7 ? this.around(pl, 14) : this.around(this.soldiers.list.find(s => s.alive)?.pos ?? pl, 10);
      this.fireShell(from, target, null, 20, 2.3, 3.2, 'shell');
    });
  }

  /** per-boss signature techniques — scaled by phase */
  bossTechnique(b: FighterBoss) {
    const ph = b.phase, c = b.spec.color, g = this.g, pl = g.player, bp = b.p.pos;
    switch (b.spec.id) {
      case 'bangvuc': {
        if (ph === 0 || Math.random() < 0.5) {
          const n = 3 + ph * 2, base = Math.atan2(pl.pos.x - bp.x, pl.pos.z - bp.z);
          for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.26; this.lineStrike(bp, V(Math.sin(a), Math.cos(a)), 26 + ph * 6, 1.8, 22, 1.0, 0x8fe3ff); }
          this.bossCallout(b, 'Băng Thương · Kỷ Băng Hà');
        } else if (ph === 1) {
          for (let i = 0; i < 4; i++) this.strikeAt(this.around(pl.pos, 9), 3.4, 20, 1.1 + i * 0.25, 0xbff4ff, 'ice');
          this.schedule(1.2, () => { if (pl.pos.distanceTo(bp) < 30) { pl.slowT = Math.max(pl.slowT, 1.6); g.callout('ĐÓNG BĂNG', 'Tốc độ giảm — lướt để phá băng!', 'break'); } });
          this.bossCallout(b, 'Băng Đài Lĩnh Vực');
        } else {
          this.wfx.telegraph(bp.clone(), 18, 2.2, 0x8fe3ff);
          this.bossCallout(b, 'BĂNG THỜI ĐẠI');
          g.callout('BĂNG THỜI ĐẠI', 'Rời khỏi vòng băng hoặc NHẢY lên!', 'break', 'b');
          const at = bp.clone();
          this.schedule(2.2, () => {
            this.wfx.dome(at, 18, 0xbff4ff, 0.9); this.wfx.shatter(at.clone().setY(1), V(16, 16).setY(4), [0xe8fbff, 0x8fe3ff], 50, 10, 12);
            if (pl.alive && Math.hypot(pl.pos.x - at.x, pl.pos.z - at.z) < 18 && !pl.airborne) pl.takeHit(Math.round(pl.maxHp * 0.3), pl.pos.clone().sub(at).setY(0).normalize(), true);
            for (const h of this.heroRefs) if (h.pos.distanceTo(at) < 18) h.hurt(30, h.pos.clone().sub(at).normalize(), true);
            this.shakeAt(at, 1.4); audio.thunder(); g.flash(0.5);
          });
        }
        break;
      }
      case 'thietquyen': {
        if (ph < 2 || Math.random() < 0.55) {
          const n = 3 + ph * 2;
          for (let i = 0; i < n; i++) this.schedule(i * 0.3, () => { const to = this.around(this.lead(b, 1.8), 6 + ph * 3); this.fireShell(b.chest().clone(), to, null, 24 + ph * 4, 1.6, 3 + ph * 0.4, 'meteor'); });
          this.bossCallout(b, ph ? 'Pháo Quyền · Mưa Cầu Sắt' : 'Ném Cầu Sắt');
        } else {
          // hurl an entire warship
          const to = this.lead(b, 2.4);
          const ship = this.bf.mkShip('gun'); ship.scale.setScalar(2.2); ship.position.copy(bp).setY(3); this.bf.root.add(ship);
          const from = bp.clone().setY(3);
          this.wfx.telegraph(to, 9, 2.4, 0xff3a2a);
          g.callout('NÉM CHIẾN HẠM', 'Garb ném cả một chiến hạm — chạy khỏi vùng đỏ!', 'break', 'b');
          g.fx.addTimed(ship, 2.4, k => { const p = from.clone().lerp(to, k); p.y = 3 + Math.sin(k * Math.PI) * 26; ship.position.copy(p); ship.rotation.x = k * 5; ship.rotation.z = k * 2; });
          this.schedule(2.4, () => { removeWarObject(ship); this.wfx.explosion(to.clone().setY(1), 5, 0xff7a2a, { fire: 60, scorch: true }); this.wfx.shatter(to.clone().setY(1), V(6, 6).setY(3), [0x6a4a30, 0xf2f0ea, 0x4a3222], 50, 12, 12); this.aoe(to, 9, 55, null, true); this.alienAoe(to, 9, 120); this.bfBlast(to, 12, 900); this.shakeAt(to, 1.8); audio.collapse(2); g.flash(0.4); });
          this.bossCallout(b, 'QUYỀN LẬT HẠM ĐỘI');
        }
        break;
      }
      case 'quangtoc': {
        if (ph === 2 && Math.random() < 0.6) {
          // Bát Xích sweeping beams
          for (let i = 0; i < 3; i++) this.schedule(i * 0.55, () => { const d = this.lead(b, 0.8).sub(b.p.pos).setY(0); this.lineStrike(b.p.pos, d, 40, 2.2, 26, 0.75, 0xffd94a); });
          this.bossCallout(b, 'Bát Xích Quỳnh Câu Ngọc');
        } else {
          const n = 5 + ph * 3;
          for (let i = 0; i < n; i++) this.strikeAt(this.around(pl.pos, 16), 2.8, 20 + ph * 3, 1.1 + i * 0.12, 0xffd94a, 'beam');
          this.bossCallout(b, 'Thiên Quang Vũ');
        }
        break;
      }
      case 'cuongnham': {
        const n = 4 + ph * 3;
        for (let i = 0; i < n; i++) this.schedule(i * 0.25, () => {
          const tgt = this.core.active && Math.random() < 0.3 ? this.around(CORE_POS, 8) : this.around(this.lead(b, 1.6), 12);
          this.fireShell(tgt.clone().add(V(18, -26)).setY(46), tgt, null, 26 + ph * 4, 1.8, 3.6 + ph * 0.4, 'meteor');
        });
        if (ph >= 1) this.strikeAt(this.lead(b, 1), 5, 30, 1.3, 0xff5a18, 'lava');
        this.bossCallout(b, ph === 2 ? 'Lưu Tinh Hỏa Sơn' : 'Đại Phún Hỏa');
        break;
      }
      case 'kimquang': {
        if (ph === 0) {
          this.wfx.telegraph(bp.clone(), 9, 1.2, 0xffcf5a);
          const at = bp.clone();
          this.schedule(1.2, () => { this.wfx.dome(at, 9, 0xffcf5a, 0.6); g.fx.ring(at, 12, 0xffcf5a, 0.6); this.aoe(at, 9, 28, null, true); this.shakeAt(at, 1); audio.boom(); });
          this.bossCallout(b, 'Kim Quang Chưởng');
        } else if (ph === 1 || Math.random() < 0.45) {
          for (let i = 0; i < 2 + ph; i++) this.strikeAt(i === 0 ? this.lead(b, 1.4) : this.around(pl.pos, 14), 7, 38, 1.4 + i * 0.5, 0xffcf5a, 'gold');
          this.bossCallout(b, 'Phật Chưởng Trấn Địa');
        } else {
          const n = 10, off = Math.random();
          for (let i = 0; i < n; i++) { const a = off + (i / n) * Math.PI * 2; this.lineStrike(bp, V(Math.sin(a), Math.cos(a)), 46, 2.4, 34, 1.5, 0xffcf5a); }
          g.callout('KIM QUANG PHỔ CHIẾU', 'Đứng giữa các tia sáng!', 'break', 'b');
          this.bossCallout(b, 'Kim Quang Phổ Chiếu');
        }
        break;
      }
    }
  }
  /** secondary rhythm: repositioning, reinforcements, field control */
  bossAltTechnique(b: FighterBoss) {
    const g = this.g, pl = g.player, bp = b.p.pos;
    switch (b.spec.id) {
      case 'bangvuc': { const d = b.toPlayer().clone(); for (const s of [-1, 1]) this.lineStrike(pl.pos.clone().add(V(d.z * s * 6, -d.x * s * 6)).addScaledVector(d, -12), d, 24, 2, 16, 1.2, 0xbff4ff); break; }
      case 'thietquyen': { // shockwave rings — jump them
        for (let i = 1; i <= 4; i++) this.schedule(i * 0.32, () => { const r = i * 4.5; g.fx.ring(bp, r, 0x6fb8ff, 0.4); this.wfx.telegraph(bp.clone(), r, 0.01, 0x6fb8ff); const d = Math.hypot(pl.pos.x - bp.x, pl.pos.z - bp.z); if (Math.abs(d - r) < 2.4 && !pl.airborne) pl.takeHit(14 + b.phase * 4, pl.pos.clone().sub(bp).setY(0).normalize(), true); this.shakeAt(bp, 0.4); });
        this.bossCallout(b, 'Chấn Địa Quyền'); break;
      }
      case 'quangtoc': { // light-speed reposition behind the player
        const behind = pl.pos.clone().addScaledVector(pl.facing(), -4).setY(0);
        g.fx.dashLine(bp.clone(), behind, b.p.theme); this.wfx.beam(bp.clone().setY(1), behind.clone().setY(1), 0.6, 0xffd94a, 0.25);
        b.p.pos.copy(behind); b.p.yaw = Math.atan2(pl.pos.x - behind.x, pl.pos.z - behind.z);
        g.fx.star(behind.clone().setY(1.2), 0xffd94a, 3, 0.2, 6); audio.dash();
        this.bossCallout(b, 'Quang Tốc Truy Kích'); break;
      }
      case 'cuongnham': if (b.phase >= 1) { const a = Math.random() * 6.28; const p0 = bp.clone(); this.addFissure(p0.clone().add(V(Math.cos(a) * 3, Math.sin(a) * 3)), p0.clone().add(V(Math.cos(a) * 26, Math.sin(a) * 26)), 1.6); g.callout('DUNG NHAM TRÀO', 'Khe nứt dung nham mới mở ra', 'break'); } break;
      case 'kimquang': this.wave(['drone', 'lancer', 'bulwark', 'drone'], bp.clone().add(V(6, 4)), true); if (b.phase >= 1 && Math.random() < 0.5) this.spawnElite('brute', bp.clone().add(V(-6, 6)), 'Phó Đô Đốc Onigumo'); break;
    }
  }
  private bossCallout(b: FighterBoss, name: string) { this.g.callout(name.toUpperCase(), `${b.name} · ${b.ph.title}`, 'ult', 'b'); }

  // =========================================================================== boss entrances / phases / defeat
  private spawnBoss(id: MfBossId, at: THREE.Vector3, opts: { clone?: boolean; hp?: number } = {}) {
    const p = this.fighter(id, opts.clone || id === this.hero) as Player;
    const b = new FighterBoss(this, MF_BOSSES[id], p, at, opts);
    this.fbosses.push(b);
    this.foeT = -1;
    if (!opts.clone) this.g.player.opp = this.mainBoss?.p ?? null;
    return b;
  }
  private entranceCine(b: FighterBoss, dur: number) {
    const g = this.g;
    b.cine = dur;
    g.enemyFreeze = true;
    this.cinematic(dur, t => { const k = t / dur, p = b.p.pos, s = b.scaleCur; return { pos: p.clone().add(V(4 * s - k * s, 7 * s - k * 2 * s)).setY(p.y + 2.4 * s - k * s * 0.6), look: p.clone().setY(p.y + 1.2 * s), fov: 42 }; });
    this.schedule(dur, () => { g.enemyFreeze = false; });
    this.schedule(0.4, () => { g.banner = { text: b.name.toUpperCase(), sub: `— ${b.spec.rank} · ${b.spec.epithet} —`, t: g.realTime }; this.bossSayRaw(b.name.toUpperCase(), b.spec.intro); audio.warHorn(); });
  }
  private kuzinFreeze() {
    const g = this.g, at = V(0, 70);
    this.cinematic(4.6, t => { const k = t / 4.6; return { pos: V(-26 + k * 10, 26 - k * 8).setY(16 - k * 6), look: V(0, 60 - k * 10).setY(1), fov: 50 }; });
    this.say('TRINH SÁT', 'Có kẻ đang đi bộ... TRÊN MẶT BIỂN?!', ALERT);
    for (let i = 0; i < 6; i++) this.schedule(0.4 + i * 0.35, () => { const p = V(-80 + i * 32, 60 + (i % 2) * 10); this.wfx.dome(p, 12, 0xbff4ff, 0.6); this.wfx.shatter(p.clone().setY(0.5), V(10, 10).setY(2), [0xe8fbff, 0x8fe3ff], 20, 4, 8); });
    this.schedule(2.6, () => {
      this.mf.setFrozen(true);
      this.wfx.dome(at, 60, 0xbff4ff, 1.2); g.flash(0.7); this.shakeAt(g.player.pos, 1.2); audio.thunder();
      g.callout('ĐỊA HÌNH BIẾN ĐỔI', 'VỊNH BIỂN ĐÓNG BĂNG — chiến trường mở rộng về phía nam!', 'break');
      this.say('THUYỀN TRƯỞNG LIÊN MINH', 'Hắn đóng băng cả vịnh! Hạm đội bị kẹt — phải hạ hắn!', PIRATE);
    });
    this.schedule(3.2, () => { const b = this.spawnBoss('bangvuc', V(0, 58)); this.entranceCine(b, 2.4); });
  }
  private raiseWalls() {
    const g = this.g;
    this.mf.setWalls('up');
    this.rising = { t: 0 }; this.flags.raised = 1;
    for (const s of [...this.mf.wallStructs, ...this.mf.gateStructs]) s.grp.position.y = -10;
    this.cinematic(3.2, t => { const k = t / 3.2; return { pos: V(30 - k * 20, 40).setY(10 + k * 4), look: V(0, 6).setY(4), fov: 50 }; });
    audio.siren(); audio.collapse(2);
    g.callout('TƯỜNG BAO VÂY', 'Bức tường thép trồi lên — liên minh bị dồn vào vịnh băng!', 'break');
    this.say('TỔNG BỘ HẢI QUÂN', 'Kích hoạt Tường Bao Vây! Pháo binh — bắn vào khu vực bị bao vây!', HQ_RADIO);
    this.schedule(3.4, () => this.say('THUYỀN TRƯỞNG LIÊN MINH', 'Phá các cổng thép! Đòn nặng, chiêu tầm rộng và pháo hạm đội (G) đều có tác dụng!', PIRATE));
  }
  private garbEntrance() {
    const g = this.g;
    const ship = this.bf.mkShip('drop'); ship.scale.setScalar(2.6); this.bf.root.add(ship);
    const from = V(120, 34).setY(-0.3), to = V(76, 26).setY(-0.3);
    ship.rotation.y = -Math.PI / 2;
    g.fx.addTimed(ship, 3, k => { ship.position.copy(from).lerp(to, Math.min(1, k * 1.3)); });
    this.schedule(3, () => removeWarObject(ship));
    this.cinematic(4.8, t => { const k = t / 4.8; return { pos: V(56 - k * 6, 8 + k * 2).setY(10 - k * 4), look: V(66 - k * 14, 20 - k * 8).setY(2), fov: 46 }; });
    this.say('TRINH SÁT', 'Chiến hạm phía đông! Cờ hiệu đó là... của GARB!', ALERT);
    this.schedule(2.6, () => {
      const at = V(50, 12);
      this.wfx.explosion(at.clone().setY(0.5), 3, 0x6fb8ff, { scorch: true }); this.wfx.dome(at, 10, 0x6fb8ff, 0.6); this.bfBlast(at, 8, 400); this.shakeAt(at, 1.4); audio.boom();
      const b = this.spawnBoss('thietquyen', at); this.entranceCine(b, 2.2);
    });
  }
  private borsolinoEntrance() {
    const g = this.g, at = V(0, -14);
    this.wfx.beam(at.clone().setY(80), at.clone(), 3, 0xffd94a, 1.4); audio.beamFire(1.5);
    this.schedule(0.8, () => { this.wfx.dome(at, 12, 0xffd94a, 0.7); g.flash(0.6); const b = this.spawnBoss('quangtoc', at); this.entranceCine(b, 2.4); });
  }
  private akaikaiEntrance() {
    const g = this.g, at = V(0, 8);
    this.wfx.telegraph(at, 8, 1.4, 0xff5a18); g.callout('MẶT ĐẤT RUNG CHUYỂN', 'Dung nham đang trồi lên!', 'break');
    this.schedule(1.4, () => {
      this.wfx.explosion(at.clone().setY(0.6), 4, 0xff5a18, { fire: 60, scorch: true }); this.bfBlast(at, 10, 500); this.shakeAt(at, 1.6); audio.boom(); audio.thunder();
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; this.addFissure(at.clone().add(V(Math.cos(a) * 4, Math.sin(a) * 4)), at.clone().add(V(Math.cos(a) * 18, Math.sin(a) * 18)), 1.4); }
      const b = this.spawnBoss('cuongnham', at); this.entranceCine(b, 2.6);
    });
  }
  private sengukoEntrance() {
    const g = this.g, at = V(0, -50);
    this.cinematic(4.4, t => { const k = t / 4.4; return { pos: V(10 - k * 6, -24 - k * 8).setY(6 + k * 3), look: MF_HQ.clone().setY(18 - k * 14), fov: 48 }; });
    this.say('TỔNG BỘ HẢI QUÂN', 'Đại Thống Soái đã rời Tổng Bộ... toàn quân — cúi chào!', HQ_RADIO);
    this.schedule(2.2, () => { this.wfx.beam(MF_HQ.clone().setY(40), at.clone(), 3.4, 0xffcf5a, 1.2); this.wfx.dome(at, 16, 0xffcf5a, 0.9); g.flash(0.8); audio.doom(); });
    this.schedule(2.8, () => { const b = this.spawnBoss('kimquang', at); this.entranceCine(b, 2.6); });
    this.schedule(6, () => { for (const p of this.allies) this.radio.push({ who: p.displayName, text: 'Trận cuối rồi — DỒN HẾT SỨC!', t: g.realTime, col: FIGHTER_INFO[p.char].color }); if (this.radio.length > 4) this.radio.splice(0, this.radio.length - 4); });
  }

  onBossPhase(b: FighterBoss, i: number) {
    const g = this.g;
    switch (b.spec.id) {
      case 'bangvuc':
        if (i === 1) { this.setGradeMf(0x8fe3ff, 0.25); this.wave(['drone', 'drone', 'lancer', 'bulwark'], V(-30, 60), true); }
        if (i === 2) { this.setGradeMf(0xbff4ff, 0.35); this.techRate = 1.25; g.callout('KỶ NGUYÊN BĂNG HÀ', 'Kuzin hóa khổng lồ — Băng Thời Đại sắp giáng!', 'break'); }
        break;
      case 'thietquyen':
        if (i === 1) { b.p.piercing = true; this.say('THUYỀN TRƯỞNG LIÊN MINH', 'Bá Khí của lão xuyên thủng mọi phòng thủ — đừng đỡ, hãy NÉ!', PIRATE); }
        if (i === 2) { b.p.piercing = true; this.bombardRate = 1.6; this.say('TỔNG BỘ HẢI QUÂN', 'Hạm đội — yểm trợ Phó Đô Đốc Garb! Bắn phủ đầu!', HQ_RADIO); }
        break;
      case 'quangtoc':
        if (i === 1 && this.hero !== 'quangtoc') { for (let k = 0; k < 1; k++) this.schedule(0.6 + k * 0.5, () => { if (this.ended) return; const at = this.around(g.player.pos, 12); const c = this.spawnBoss('quangtoc', at, { clone: true, hp: 260 }); c.p.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.material && 'opacity' in m.material) { (m.material as THREE.Material).transparent = true; } }); this.wfx.dome(at, 3, 0xffd94a, 0.4); }); g.callout('QUANG ẢNH', 'Phân thân ánh sáng — hạ chúng nhanh!', 'break'); }
        if (i === 2) { this.setGradeMf(0xffd94a, 0.3); this.techRate = 1.3; }
        break;
      case 'cuongnham':
        if (i === 1) { for (let k = 0; k < 5; k++) { const a = k * 1.256 + 0.3, c = b.p.pos.clone(); this.addFissure(c.clone().add(V(Math.cos(a) * 5, Math.sin(a) * 5)), c.clone().add(V(Math.cos(a) * 34, Math.sin(a) * 34)), 1.6); } g.callout('ĐỊA HÌNH BIẾN ĐỔI', 'Quảng trường nứt toác — dung nham tràn lên!', 'break'); this.setGradeMf(0xff5a18, 0.25); }
        if (i === 2) { this.meteors = true; this.techRate = 1.3; this.setGradeMf(0xff3a1a, 0.35); this.say('THUYỀN TRƯỞNG LIÊN MINH', 'Trời đang mưa dung nham! Giữ kỳ hạm — sắp rút được rồi!', PIRATE); }
        break;
      case 'kimquang':
        if (i === 1) { this.setGradeMf(0xffcf5a, 0.25); this.bfBlast(b.p.pos, 14, 600); this.wave(['bulwark', 'bulwark', 'lancer', 'lancer'], b.p.pos.clone().add(V(0, 8)), true); }
        if (i === 2) {
          this.setGradeMf(0xffd27a, 0.4); this.techRate = 1.35; this.bombardRate = 1.2;
          if (!this.garbJoined) {
            this.garbJoined = true;
            this.schedule(2.5, () => {
              if (this.ended) return;
              const at = b.p.pos.clone().add(V(14, 8));
              this.wfx.explosion(at.clone().setY(0.5), 2.6, 0x6fb8ff, { scorch: true }); this.shakeAt(at, 1.2);
              const garb = this.spawnBoss('thietquyen', at, { hp: 1000 });
              garb.phase = 1; garb.p.piercing = true;
              this.bossSayRaw('GARB', 'Senguko! Hai lão già này còn đánh được một trận nữa đấy, bwahaha!');
              this.objectives.push({ id: 'garb2', text: 'Đánh bại Garb (tiếp viện)', cur: 0, max: 1, kind: 'flag', optional: true });
              g.callout('GARB TÁI XUẤT', 'Hai huyền thoại sát cánh!', 'ult', 'b');
            });
          }
        }
        break;
    }
  }
  private setGradeMf(col: number, amount: number) { this.grade = { col, amount }; }

  private bossDefeated(b: FighterBoss) {
    if (b.dead) return;
    b.dead = true;
    this.foeT = -1;
    const g = this.g, p = b.p;
    if (g.player.opp === p) g.player.opp = this.mainBoss?.p ?? null;
    if (b.clone) {
      this.wfx.dome(p.pos, 3, 0xffd94a, 0.4); g.fx.burst(p.center(), [0xffd94a, 0xffffff], 20);
      this.schedule(0.4, () => { b.release(); this.fbosses = this.fbosses.filter(x => x !== b); });
      return;
    }
    if (this.chapter === 7 && b.spec.id === 'thietquyen') {
      const o = this.obj('garb2'); if (o) { o.cur = 1; o.done = true; }
      this.bossSayRaw('GARB', b.spec.defeat); g.callout('GARB GỤC NGÃ', 'Thiết Quyền cuối cùng cũng chịu khuất phục', 'ult');
      this.schedule(2, () => { b.release(); this.fbosses = this.fbosses.filter(x => x !== b); });
      return;
    }
    g.slowmo(0.15, 2.2); g.flash(0.9); g.shotAt('kill', p.pos);
    this.wfx.explosion(b.chest().clone(), 2 + b.scaleCur, b.spec.color, { fire: 30 }); this.wfx.dome(p.pos, 12, b.spec.color, 1);
    g.callout(`${b.name.toUpperCase()} BẠI TRẬN`, `${b.spec.rank} · ${b.spec.epithet}`, 'ult');
    this.bossSayRaw(b.name.toUpperCase(), b.spec.defeat);
    audio.heroicChord();
    // clones and reinforcement bosses fade with their master
    for (const o of this.fbosses) if (o !== b && o.clone) { o.dead = true; this.wfx.dome(o.p.pos, 3, 0xffd94a, 0.4); }
    const ob = this.obj('boss'); if (ob) { ob.cur = ob.kind === 'bar' ? 0 : ob.max; ob.done = true; }
    this.g.player.haki = 100;
    // marines nearby panic
    for (const a of this.aliens) if (a.alive && a.def.kind !== 'boss' && a.pos.distanceTo(p.pos) < 30) { a.state = 'stagger'; a.st = 0; a.stunT = 2; a.retreatT = 3; }
    this.schedule(2.6, () => { for (const o of [...this.fbosses]) if (o.dead) o.release(); this.fbosses = this.fbosses.filter(x => !x.dead); });
  }

  // =========================================================================== kills / support
  onKilled(e: import('../enemy').Enemy) {
    super.onKilled(e);
    if (!(e instanceof Alien)) return;
    if (this.pacifistas.has(e)) {
      this.pacifistas.delete(e);
      const o = this.obj('pac'); if (o) { o.cur++; if (o.cur >= o.max) o.done = true; }
      this.wfx.explosion(e.center(), 2.4, 0xffe35a, { fire: 20 }); this.g.callout('PACIFISTA BỊ PHÁ HỦY', `${o?.cur ?? 0}/${o?.max ?? 3}`, 'ult');
    }
  }
  say(who: string, text: string, col = '#9fe8ff') {
    // retitle inherited war radio (alien-campaign speakers) into the Marineford cast
    const map: Record<string, [string, string]> = { 'CHỈ HUY ARES': ['THUYỀN TRƯỞNG LIÊN MINH', PIRATE], 'KỸ SƯ LYRA': ['HOA TIÊU LIÊN MINH', PIRATE] };
    const m = map[who];
    if (m && /Chỉ huy của chúng|Pháo kích quỹ đạo/.test(text)) text = text.includes('Chỉ huy') ? 'Đội trưởng Hải Quân đã ngã! Đội hình địch rối loạn!' : 'Hạm đội hải tặc khai hỏa — tránh xa vùng đạn!';
    super.say(m?.[0] ?? who, text, m?.[1] ?? col);
  }
  callSupport() {
    const g = this.g, pl = g.player;
    if (!this.supportOn || this.supportCd > 0 || g.mode !== 'play' || this.locksInput || !pl.alive) return;
    this.supportCd = 26;
    const target = (pl.target?.alive ? pl.target.pos.clone() : pl.pos.clone().addScaledVector(pl.facing(), 12)).setY(0);
    const mb = this.mainBoss; if (mb && pl.pos.distanceTo(mb.p.pos) < 24) target.copy(mb.p.pos).setY(0);
    target.clampLength(0, WAR_R - 5);
    for (let i = 0; i < 8; i++) this.schedule(i * 0.2, () => {
      const p = target.clone().add(V((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9));
      this.fireShell(V(p.x * 0.3, 120).setY(8), p, null, 70, 1.4, 3.4, 'shell', true);
      this.schedule(1.4, () => { for (const b of this.fbosses) if (!b.dead && b.p.pos.distanceTo(p) < 4 + b.p.radius) b.p.takeHit(30, b.p.pos.clone().sub(p).setY(0).normalize(), false); });
    });
    super.say('HẠM ĐỘI HẢI TẶC', 'Pháo hạm đội — khai hỏa vào vị trí của ngươi!', PIRATE);
    g.callout('PHÁO KÍCH HẠM ĐỘI', 'Hải tặc yểm trợ', 'normal');
  }

  // =========================================================================== per-frame
  override allyTarget(p: Player): Target | null {
    const marine = super.allyTarget(p);
    const boss = this.mainBoss;
    if (!boss || boss.cine > 0 || boss.p.invulnT > .1 || this.locksInput) return marine;
    const distance = p.pos.distanceTo(boss.p.pos);
    return distance < 23 && (!marine || distance * 1.35 < p.pos.distanceTo(marine.pos)) ? boss.p : marine;
  }

  protected chapterLogic(dt: number) {
    const g = this.g, pl = g.player, f = this.flags;
    if (this.ended) return;
    // fighter bosses (not muted — they own the screen)
    for (const b of this.fbosses) if (!this.locksInput || b.cine > 0) b.update(dt); else if (!b.dead) b.p.update(0);
    const mb = this.mainBoss;
    const ob = this.obj('boss'); if (ob && mb && !ob.done) { ob.kind = 'bar'; ob.max = mb.p.maxHp; ob.cur = Math.max(0, Math.round(mb.p.hp)); }
    if (this.chapter === 6 && !this.core.active && this.obj('board')?.done && this.cine) {
      this.mf.coreMesh.position.z = CORE_POS.z + this.cine.t * 3.1;
    }
    // walls rising animation
    if (this.rising) { this.rising.t += dt; const k = Math.min(1, this.rising.t / 2.4); for (const s of [...this.mf.wallStructs, ...this.mf.gateStructs]) if (s.alive) { s.grp.position.y = -10 * (1 - k * k); if (Math.random() < dt * 6) this.wfx.smokePuff(s.pos, 2, 1.4, 0x8a8478, 1.2); } if (k >= 1) this.rising = null; }
    // fleet bombardment
    if (this.bombardRate > 0 && !this.locksInput) { this.bombardT -= dt * this.bombardRate; if (this.bombardT <= 0) { this.bombardT = 7 + Math.random() * 4; this.bombard(2 + Math.floor(Math.random() * 3)); if (Math.random() < 0.3) g.callout('PHÁO KÍCH HẠM ĐỘI', 'Chiến hạm Hải Quân khai hỏa — tránh vòng đỏ!', 'normal'); } }
    // coastal batteries (chapter I)
    this.mf.batteryStructs.forEach((s, i) => {
      if (!s.alive || this.locksInput) return;
      const t = (this.batteryT.get(i) ?? 2 + i) - dt; this.batteryT.set(i, t);
      if (t > 0) return;
      this.batteryT.set(i, 5 + Math.random() * 2);
      const tgt = Math.random() < 0.72 ? this.around(pl.pos, 10) : this.around(this.soldiers.list.find(x => x.alive)?.pos ?? pl.pos, 8);
      const muzzle = s.pos.clone().setY(3.4); this.wfx.explosion(muzzle, 0.9, 0xffd27a, { scorch: false, debris: false });
      this.fireShell(muzzle, tgt, null, 18, 1.9, 3, 'shell');
    });
    // Pacifista mouth lasers
    for (const [a, t0] of this.pacifistas) {
      if (!a.alive || a.state === 'spawn') continue;
      const t = t0 - dt; this.pacifistas.set(a, t);
      if (t > 0 || this.locksInput) continue;
      this.pacifistas.set(a, 4.5 + Math.random() * 2);
      const head = a.pos.clone(); const d = pl.pos.clone().sub(head).setY(0);
      if (d.length() > 34) continue;
      this.lineStrike(head, d, 30, 1.6, 24, 0.9, 0xffe35a);
      this.schedule(0.9, () => { if (a.alive) this.wfx.beam(a.pos.clone().setY(a.height * 0.9), a.pos.clone().addScaledVector(d.clone().normalize(), 30).setY(1), 0.8, 0xffe35a, 0.35); });
    }
    // player & allies hammering objective structures directly
    const targets = this.chapter === 1 ? this.mf.batteryStructs : this.chapter === 3 ? this.mf.gateStructs : null;
    if (targets) for (const s of targets) {
      if (!s.alive || (this.rising && this.chapter === 3)) continue;
      for (const f2 of [pl, ...this.allies]) {
        if (!f2.alive || f2.state !== 'attack') continue;
        const d = Math.hypot(f2.pos.x - s.pos.x, f2.pos.z - s.pos.z) - s.r;
        if (d > 3.2) continue;
        this.bf.damage(s, dt * (f2 === pl ? 110 : 30), new THREE.Vector3(s.pos.x - f2.pos.x, 0, s.pos.z - f2.pos.z));
        if (Math.random() < dt * 10) g.fx.sparks(s.pos.clone().setY(2), 4, 0xffd27a, 6);
      }
    }
    switch (this.chapter) {
      case 1: {
        const o = this.obj('bat'); if (o) { const n = this.mf.batteryStructs.filter(s => !s.alive).length; if (n > o.cur) { o.cur = n; g.callout('PHÁO DUYÊN HẢI BỊ PHÁ', `${n}/4`, 'ult'); audio.collapse(1.2); } if (n >= 4) o.done = true; }
        const c = this.obj('crew'); if (c) c.cur = this.soldiers.aliveCount;
        if (o?.done && !f.done) { f.done = 1; g.banner = { text: 'BÃI ĐỔ BỘ ĐÃ CHIẾM', sub: 'Nhưng mặt biển phía sau đang... đóng băng?', t: g.realTime }; this.schedule(5, () => this.startChapter(2)); }
        break;
      }
      case 3: {
        const o = this.obj('gate'); if (o && f.raised && !this.rising) { const n = this.mf.gateStructs.filter(s => !s.alive).length; if (n > o.cur) { o.cur = n; g.callout('CỔNG THÉP ĐÃ VỠ', `${n}/3`, 'ult'); this.shakeAt(pl.pos, 1); audio.collapse(2); } if (n >= 3) o.done = true; }
        if (o?.done && !f.done) { f.done = 1; this.mf.setWalls('breached'); g.banner = { text: 'TƯỜNG BAO VÂY THẤT THỦ', sub: 'Một bóng người khổng lồ đứng chờ ở bến cảng phía đông...', t: g.realTime }; this.schedule(5, () => this.startChapter(4)); }
        break;
      }
      case 5: {
        if (this.execution.active) {
          this.execution.t = Math.max(0, this.execution.t - dt);
          const o = this.obj('exec'); if (o) o.cur = Math.ceil(this.execution.t);
          if (Math.floor(this.execution.t) === 60 && !f.warn60) { f.warn60 = 1; this.say('TỔNG BỘ HẢI QUÂN', 'Một phút cuối. Đao phủ — vào vị trí.', HQ_RADIO); audio.siren(); }
          if (this.execution.t <= 0) { this.lose('Lưỡi đao hành quyết đã hạ xuống...', 3); return; }
        }
        break;
      }
      case 6: {
        const o = this.obj('core'); if (o) o.cur = Math.max(0, Math.round(this.core.hp));
        if (this.core.active && this.core.hp <= 0) { this.lose('Kỳ hạm Bạch Long đã chìm trong dung nham.', 3); return; }
        break;
      }
    }
    if (this.chapter === 6 && this.boardingPoint && pl.alive && pl.grounded && !this.locksInput &&
      Math.hypot(pl.pos.x - MF_BOARDING.x, pl.pos.z - MF_BOARDING.z) < MF_BOARDING_RADIUS) {
      this.depart();
      return;
    }
    // The battle ends when the pillar falls, except in VI: reach the ship.

    if (MF_CHAPTERS[this.chapter - 1].boss && ob?.done && !f.done) {
      f.done = 1;
      const n = this.chapter;
      if (n === 5) { const timer = this.obj('exec'); if (timer) timer.done = true; this.execution.active = false; this.mf.prisoner.visible = false; this.wfx.dome(MF_SCAFFOLD.clone().setY(9), 4, 0xffd27a, 0.6); g.banner = { text: 'TÙ NHÂN ĐÃ ĐƯỢC GIẢI CỨU', sub: 'Giờ thì — rút lui!', t: g.realTime }; }
      if (n === 2) g.banner = { text: 'VỊNH BĂNG ĐÃ THÔNG', sub: 'Hải Quân kích hoạt phòng tuyến cuối...', t: g.realTime };
      if (n === 4) g.banner = { text: 'THIẾT QUYỀN ĐÃ LÙI BƯỚC', sub: 'Đồng hồ hành quyết bắt đầu đếm ngược...', t: g.realTime };
      if (n === 6) {
        this.objectives.push({ id: 'board', text: 'Đến vòng sáng xanh ở cầu tàu Bạch Long', cur: 0, max: 1, kind: 'flag' });
        this.mf.boardingRing.visible = true;
        g.banner = { text: 'RÚT VỀ BẠCH LONG', sub: 'Tới điểm hẹn màu lam trên bản đồ trước khi kỳ hạm chìm.', t: g.realTime };
        return;
      }
      if (n < 7) this.schedule(6, () => this.startChapter(n + 1));
      else this.mfFinale();
    }
  }

  private depart() {
    const g = this.g, dur = 4.4;
    this.mf.boardingRing.visible = this.mf.coreShield.visible = false;
    this.core.active = false;
    this.events.length = 0;
    this.fissures.length = 0;
    this.clearOrdnance(); g.resetWarCombat(); g.enemyFreeze = true;
    this.bombardRate = 0;
    for (const id of ['core', 'board']) {
      const o = this.obj(id);
      if (o) { o.done = true; if (id === 'board') o.cur = o.max; }
    }
    this.cinematic(dur, t => ({ pos: V(22 + t * .9, 38 + t * 2.5).setY(8 + t * .5),
      look: V(CORE_POS.x, CORE_POS.z + t * 3.1).setY(4), fov: 46 }));
    g.banner = { text: 'BẠCH LONG RỜI BẾN', sub: 'Đồng đội, tù nhân và kỳ hạm đã thoát khỏi vịnh.', t: g.realTime };
    this.schedule(dur, () => this.startChapter(7));
  }

  private mfFinale() {
    const g = this.g;
    this.ended = true; this.won = true; this.events.length = 0;
    this.core.active = false;
    this.objectives.forEach(o => { o.done = true; o.cur = o.max; });
    this.meteors = false; this.orbital = false;
    this.clearOrdnance(); g.resetWarCombat(); g.enemyFreeze = true;
    this.clearBosses();
    this.say('THUYỀN TRƯỞNG LIÊN MINH', 'Đại Thống Soái... đã gục! Hải Quân đang rút lui!!', PIRATE);
    this.schedule(1.5, () => {
      for (const a of this.aliens) if (a.alive) this.schedule(Math.random() * 2, () => { if (a.alive) { a.hp = 0; a.die(new THREE.Vector3(0, 0, 1), g); } });
      for (let i = 0; i < 12; i++) this.schedule(i * 0.25, () => { const p = MF_WARSHIPS[i % MF_WARSHIPS.length].clone().setY(4); this.wfx.explosion(p, 3, 0xff7a2a, { scorch: false, debris: false }); audio.explode(2); });
      g.banner = { text: 'CHIẾN THẮNG', sub: 'Hải Quân Thành thất thủ — thời đại mới bắt đầu', t: g.realTime };
      audio.heroicChord();
    });
    this.schedule(8, () => { g.setMode('victory'); g.input.exitLock(); });
  }
}
