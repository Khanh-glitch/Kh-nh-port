import * as THREE from 'three';
import type { Game } from '../game';
import { Player } from '../player';
import { FIGHTER_INFO, type CharId } from '../roster';
import type { FxTheme } from '../fx';
import type { Enemy } from '../enemy';
import { audio } from '../audio';
import { Battlefield, WAR_R, CORE_POS, PLAYER_START, COMMS_POS, CRATER, ANCHORS, LZ, PADS, MOTHER } from './battlefield';
import { WarFX } from './warFx';
import { Alien, SPECIES, type Species, type SDef } from './aliens';
import type { Target } from '../player';
import { General, makeBoss, AscendedKagetsu, type BossId } from './bosses';
import { CHAPTERS, WAR_FINAL_BOSS, playableWarChapter, rotateWarAllies, unlockWarChapter } from './chapters';
import { removeWarObject, type SoldierStyle } from './voxel';
import { AllyAI, FighterRef, SoldierCrowd, Turret } from './allies';
import type { Friendly, Tracker } from './types';

export type Tactic = 'swarm' | 'pincer' | 'siege' | 'raid' | 'protect' | 'regroup' | 'allIn';
export const TACTIC_INFO: Record<Tactic, { vi: string; radio: string; col: string }> = {
  swarm: { vi: 'VÂY HÃM', radio: 'Chúng đang tràn tới — bao vây từ mọi phía!', col: '#ff6a6a' },
  pincer: { vi: 'GỌNG KÌM', radio: 'Hai cánh địch đang khép lại — coi chừng sườn!', col: '#ffb86a' },
  siege: { vi: 'PHÁO KÍCH', radio: 'Chúng lùi lại và pháo kích — áp sát bọn xạ thủ!', col: '#ffd86a' },
  raid: { vi: 'ĐỘT KÍCH', radio: 'Bầy săn đang đột kích hậu tuyến!', col: '#ff8ad8' },
  protect: { vi: 'HỘ GIÁ', radio: 'Bọn Thuẫn Giáp đang che chắn chỉ huy của chúng!', col: '#b8a6ff' },
  regroup: { vi: 'TÁI TẬP HỢP', radio: 'Địch rút lui để tái tập hợp — dồn ép ngay!', col: '#9fe8ff' },
  allIn: { vi: 'TỔNG CÔNG KÍCH', radio: 'TOÀN BỘ quân địch đang dồn lên!', col: '#ff3a3a' },
};
export interface Obj { id: string; text: string; cur: number; max: number; kind: 'count' | 'bar' | 'timer' | 'flag'; done?: boolean; optional?: boolean }
export interface Radio { who: string; text: string; t: number; col: string }
type PKind = 'bolt' | 'orb' | 'crescent' | 'javelin' | 'rock' | 'wave' | 'blade';
interface WProj { mesh: THREE.Object3D; pos: THREE.Vector3; dir: THREE.Vector3; speed: number; kind: PKind; dmg: number; r: number; src: Alien | null; reflectedBy?: Player; life: number; target?: Friendly; hit: Set<Alien | Friendly | Player>; range: number; dist: number; size: number; back?: boolean }
interface Shell { mesh: THREE.Object3D | null; from: THREE.Vector3; to: THREE.Vector3; t: number; flight: number; dmg: number; r: number; src: Alien | null; kind: 'shell' | 'spear' | 'meteor' | 'orbital'; friendly: boolean }
interface Ship { grp: THREE.Group; kind: 'drop' | 'gun' | 'vtol'; t: number; from: THREE.Vector3; to: THREE.Vector3; cargo: Species[]; dropT: number; state: 'in' | 'hover' | 'out'; tag: string; dir?: THREE.Vector3; bombT?: number; friendly?: boolean }
interface Pickup { mesh: THREE.Mesh; pos: THREE.Vector3; t: number }
interface Cine { t: number; dur: number; fn: (t: number) => { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } }

export class WarCampaign {
  readonly kind: 'war' | 'marineford' | 'habi' = 'war';
  protected readonly pads: readonly THREE.Vector3[] = PADS;
  protected readonly tactics = TACTIC_INFO;
  get tacticInfo() { return this.tactics[this.tactic]; }
  g: Game; bf: Battlefield; wfx: WarFX; soldiers: SoldierCrowd; turrets: Turret[] = [];
  readonly hero: CharId;
  protected lineup: CharId[] | null = null;
  chapter = 1; ct = 0; flags: Record<string, number> = {};
  events: { t: number; fn: () => void }[] = [];
  objectives: Obj[] = [];
  radio: Radio[] = [];
  tactic: Tactic = 'swarm'; tacticT = 6; recentKills: number[] = [];
  projs: WProj[] = []; shells: Shell[] = []; ships: Ship[] = []; pickups: Pickup[] = [];
  bosses: General[] = [];
  allies: Player[] = []; heroRefs: FighterRef[] = []; playerRef!: FighterRef;
  friendlies: Friendly[] = [];
  core = { hp: 2000, maxHp: 2000, active: false };
  coreRef: Friendly;
  orbital = false; orbitalT = 3; meteors = false; meteorT = 2;
  fissures: { a: THREE.Vector3; b: THREE.Vector3; w: number }[] = [];
  cine: Cine | null = null; cineLock = false; bars = false;
  trk: Tracker = { far: 0, spam: 0, air: 0, dodges: 0, hitsT: [], dodgeT: [] };
  advance = false; front = new THREE.Vector3(0, 0, -10);
  capture = { prog: 0, done: false, active: false };
  supportCd = 0; supportOn = false;
  chapterKills = 0;
  protected chapterStats: Game['stats'];
  ended = false; won = false; defeat = '';
  heroic = 0;
  grade = { col: 0xffffff, amount: 0 };
  protected defeatDelay: number | null = null;
  protected lightT = 0; protected slotT = 0; protected prevDodge = false;
  protected restoreIsland: (() => void) | null = null;
  protected readonly allyPost: Game['post'];
  protected themes = new Map<number, FxTheme>();
  protected padCd = new Map<object, number>();
  protected anchorHome = new Map<Alien, THREE.Vector3>();

  constructor(g: Game, protected islandArt: THREE.Object3D[], protected fighter: (id: CharId, mirror?: boolean) => Player) {
    this.g = g;
    this.hero = g.player.char;
    this.wfx = new WarFX(g.scene, g.fx);
    this.bf = this.makeField(g.scene, this.wfx);
    this.soldiers = new SoldierCrowd(g.scene, this.crowdStyle());
    this.chapterStats = { ...g.stats };
    const screenFx = new Set(['impactFrame', 'setGrade', 'punch', 'warpKey', 'shockAt', 'cutLine']);
    const ignore = () => {};
    this.allyPost = new Proxy(g.post, {
      get: (post, key) => typeof key === 'string' && screenFx.has(key) ? ignore : Reflect.get(post, key),
      set: () => true,
    });
    const self = this;
    this.coreRef = { fk: 'objective', pos: CORE_POS.clone(), radius: 3.4, weight: 1.4, name: 'Lõi Lá Chắn', get alive() { return self.core.active && self.core.hp > 0; }, hurt: (d: number) => { if (!self.core.active) return false; self.core.hp -= d * 0.5; self.bf.coreShield.scale.setScalar(1.08); return true; } };
    this.bf.hooks = {
      explode: (p, size) => { this.aoe(p, 3 + size * 2, 30 * size, null, true); this.alienAoe(p, 3 + size * 2.2, 45 * size); this.shakeAt(p, 0.8); audio.explode(size); },
      crush: (a, b, w, s) => { const dir = b.clone().sub(a).normalize(); this.line(a, dir, a.distanceTo(b), w, 26, null, true); this.alienLine(a, dir, a.distanceTo(b), w + 0.5, 140); this.shakeAt(a.clone().lerp(b, 0.5), 1); audio.collapse(1.3); this.g.callout('SỤP ĐỔ!', `${s.kind === 'tower' ? 'Tháp' : 'Công trình'} đổ sập đè lên kẻ địch`, 'normal'); },
      collapsed: (s) => { this.shakeAt(s.pos, 0.6); audio.collapse(s.kind === 'hangar' ? 2 : 1); },
    };
  }

  get locksInput() { return this.cineLock || this.ended; }
  /** Overridable arena factory (Marineford builds its own fortress). */
  protected makeField(scene: THREE.Scene, wfx: WarFX): Battlefield { return new Battlefield(scene, wfx); }
  protected crowdStyle(): SoldierStyle { return 'modern'; }
  protected extraFriendlies(): readonly Friendly[] { return []; }
  /** Optional per-campaign roster skin for the hostile species. */
  speciesDef(sp: Species): SDef { return SPECIES[sp as Exclude<Species, 'general'>]; }
  /** Custom hostile list for a fighter (fighter bosses). null = default enemies list. */
  foesOf(_p: Player): Target[] | null { return null; }
  /** A non-human fighter fell (fighter bosses / allies). */
  onFighterDown(_p: Player) {}
  /** A fighter boss had its poise meter broken. */
  onPoiseBreak(_p: Player) {}
  // Game.enemies stays the single hostile list so all current kits target the invaders.
  get aliens() { return this.g.enemies as Alien[]; }

  // =========================================================================== environment
  protected enterEnv() {
    const { world, scene } = this.g;
    const fog = scene.fog as THREE.Fog;
    const colliders = world.colliders, limit = world.limit, onBlast = world.onBlast;
    const visible = this.islandArt.map(o => o.visible);
    const bg = world.fogColor.clone(), fogColor = fog.color.clone(), near = fog.near, far = fog.far;
    world.resetMood();
    const hemi = world.hemi.color.clone(), ground = world.hemi.groundColor.clone(), hemiPower = world.hemi.intensity;
    const sun = world.sun.color.clone(), sunPower = world.sun.intensity;
    const lanterns = world.lanternLights.map(l => ({ pos: l.position.clone(), color: l.color.clone(), distance: l.distance }));
    this.restoreIsland = () => {
      this.islandArt.forEach((o, i) => { o.visible = visible[i]; });
      world.colliders = colliders; world.limit = limit; world.onBlast = onBlast;
      world.fogColor.copy(bg); fog.color.copy(fogColor); fog.near = near; fog.far = far;
      world.hemi.color.copy(hemi); world.hemi.groundColor.copy(ground); world.hemi.intensity = hemiPower;
      world.sun.color.copy(sun); world.sun.intensity = sunPower;
      world.lanternLights.forEach((l, i) => {
        const saved = lanterns[i]; l.position.copy(saved.pos); l.color.copy(saved.color); l.distance = saved.distance;
      });
      world.captureLighting(); world.resetMood();
    };

    this.islandArt.forEach(o => { o.visible = false; });
    this.bf.root.visible = true;
    world.colliders = this.bf.colliders; world.limit = WAR_R;
    world.onBlast = (pos, range, power) => this.bfBlast(pos, Math.min(9, range * 0.5), power * 4);
    world.fogColor.set(0x3a2228); fog.color.copy(world.fogColor); fog.near = 45; fog.far = 230;
    world.hemi.color.set(0xd09a8a); world.hemi.groundColor.set(0x2a1a2e); world.hemi.intensity = 1.05;
    world.sun.color.set(0xff9a6a); world.sun.intensity = 2.3;
    world.captureLighting();
  }

  dispose() {
    this.clearChapter();
    this.clearAllies();
    this.g.player.reset(); // Release kit-owned field objects while the battlefield colliders are current.
    this.restoreIsland?.(); this.restoreIsland = null;
    this.bf.dispose(); this.wfx.dispose(); removeWarObject(this.soldiers.group);
  }

  protected clearAllies() {
    for (const p of this.allies) { p.ai = null; p.reset(); p.setVisible(false); }
    this.allies.length = this.heroRefs.length = 0;
  }

  protected clearChapter() {
    const g = this.g;
    for (const e of this.aliens) e.dispose(g.scene);
    g.enemies = [];
    this.clearOrdnance();
    for (const p of this.pickups) removeWarObject(p.mesh);
    this.pickups.length = 0;
    this.events.length = this.bosses.length = this.friendlies.length = 0;
    for (const unit of [...this.soldiers.list, ...this.turrets]) { unit.tgt = null; unit.scanT = 0; }
    this.anchorHome.clear(); this.padCd.clear();
    this.orbital = this.meteors = false;
    this.orbitalT = 3; this.meteorT = 2;
    this.cine = null; this.cineLock = this.bars = false;
    g.enemyFreeze = false;
  }

  protected clearOrdnance() {
    for (const p of this.projs) removeWarObject(p.mesh);
    for (const s of this.shells) if (s.mesh) removeWarObject(s.mesh);
    for (const s of this.ships) removeWarObject(s.grp);
    this.projs.length = this.shells.length = this.ships.length = 0;
    this.wfx.clearCombat();
  }

  // =========================================================================== start / chapters
  start(chapter = 1) {
    this.enterEnv();
    this.wfx.quality = this.g.post.cinematic ? 1 : 0.5;
    this.resetDefenders();
    this.startChapter(playableWarChapter(chapter));
  }

  protected resetDefenders() {
    // allied defenders
    this.soldiers.clear();
    for (let i = 0; i < 18; i++) this.soldiers.add(new THREE.Vector3(-24 + (i % 9) * 6 + Math.random() * 2, 0, 32.5 + Math.floor(i / 9) * 2.5));
    if (!this.turrets.length) for (const x of [-20, -6, 6, 20]) this.turrets.push(new Turret(new THREE.Vector3(x, 0, 34), this.bf.root));
    for (const t of this.turrets) t.reset();
  }

  protected startChapter(n: number) {
    const g = this.g, chapter = CHAPTERS[n - 1];
    this.clearChapter();
    this.clearAllies();
    const pl = g.player;
    pl.maxHp = FIGHTER_INFO[this.hero].hp;
    pl.reset(PLAYER_START.x, n === 6 ? 22 : n === 4 ? 40 : PLAYER_START.z - (n === 3 || n === 5 ? 14 : 0), Math.PI);
    pl.setVisible(true); pl.haki = n >= 5 ? 50 : 20;
    this.playerRef = new FighterRef(pl, true);
    g.resetWarCombat();
    g.world.resetMood();
    g.camYaw = Math.PI; g.camPitch = 0.48; g.camFocus.copy(pl.pos).setY(1.1);
    this.chapter = n; this.ct = 0; this.flags = {}; this.chapterKills = 0; this.objectives = [];
    this.chapterStats = { ...g.stats };
    this.recentKills = []; this.radio = []; this.prevDodge = false;
    this.trk = { far: 0, spam: 0, air: 0, dodges: 0, hitsT: [], dodgeT: [] };
    this.tactic = 'swarm'; this.tacticT = 8; this.slotT = this.lightT = 0;
    this.advance = n >= 5; this.supportOn = n >= 5 || this.capture.done; this.supportCd = 0;
    this.capture.active = false;
    this.core.active = false;
    if (n === 6) this.assemble(true);
    if (this.soldiers.aliveCount < 10) for (let i = 0; i < 12; i++) this.soldiers.add(new THREE.Vector3(-18 + (i % 6) * 7 + Math.random() * 2, 0, 30 + Math.floor(i / 6) * 3));
    this.bf.farIntensity = n >= 5 ? 1.6 : 1;
    this.heroic = n === 6 ? 1 : 0;
    this.setGrade(0xffffff, 0);
    g.banner = { text: `CHƯƠNG ${chapter.roman} — ${chapter.name.toUpperCase()}`, sub: chapter.sub, t: g.realTime };
    audio.gong();
    unlockWarChapter(n);
    const S = this.schedule.bind(this);
    switch (n) {
      case 1: {
        this.cinematic(5.2, (t) => { const k = t / 5.2; return { pos: new THREE.Vector3(Math.sin(k * 1.2 - 0.6) * 40, 34 - k * 26, 70 - k * 30), look: new THREE.Vector3(0, 6 - k * 4, -30 + k * 66), fov: 52 }; });
        audio.siren();
        S(0.6, () => this.say('CHỈ HUY ARES', 'Căn cứ Thiên Thuẫn đã thất thủ... Ai còn sống — về Tuyến Alpha!', '#9fe8ff'));
        S(3.2, () => this.say('CHỈ HUY ARES', 'Tàu mẹ của chúng... nó che kín cả bầu trời.', '#9fe8ff'));
        S(5.6, () => { this.objectives = [{ id: 'waves', text: 'Đẩy lùi các đợt đổ bộ', cur: 0, max: 3, kind: 'count' }, { id: 'line', text: 'Giữ Tuyến Alpha (binh sĩ)', cur: this.soldiers.aliveCount, max: this.soldiers.aliveCount, kind: 'bar' }]; this.g.say(pl.introQuote); });
        S(7, () => { this.flags.wave = 1; this.dropship(LZ[5], ['drone', 'drone', 'drone', 'drone', 'lancer', 'drone'], 'w1'); this.dropship(LZ[6], ['drone', 'drone', 'drone', 'lancer', 'drone'], 'w1'); this.say('TRINH SÁT', 'Tàu đổ bộ hướng tây và đông! Chuẩn bị nghênh chiến!', '#ffd27a'); });
        break;
      }
      case 2: {
        this.objectives = [{ id: 'anchor', text: 'Phá hủy Neo Không Gian', cur: 0, max: 3, kind: 'count' }];
        S(1.5, () => { ANCHORS.forEach((p, i) => S(i * 1.2, () => this.spawnAnchor(p))); this.say('CHỈ HUY ARES', 'Chúng đang dựng Neo Không Gian để mở cổng tăng viện! Phá hủy chúng!', '#9fe8ff'); this.shakeAt(pl.pos, 0.6); audio.warHorn(); });
        S(4, () => this.say('CHỈ HUY ARES', 'Neo được che chắn khi có lính canh bên cạnh — dọn sạch lính canh trước!', '#9fe8ff'));
        S(22, () => { this.vtolDrop(pl.pos.clone().add(new THREE.Vector3(6, 0, 6)), 6); this.say('PHI ĐỘI CHIM ƯNG', 'Chim Ưng 2 thả quân tiếp viện — giữ vững nhé!', '#7fe6ff'); });
        break;
      }
      case 3: {
        this.objectives = [{ id: 'boss', text: 'Đánh bại Tướng quân Kael', cur: 0, max: 1, kind: 'flag' }];
        S(1, () => this.bossEntrance('kael', new THREE.Vector3(0, 0, 2)));
        S(30, () => this.backgroundWave());
        break;
      }
      case 4: {
        this.core.active = true; this.core.hp = this.core.maxHp;
        this.objectives = [{ id: 'core', text: 'Bảo vệ Lõi Lá Chắn', cur: this.core.hp, max: this.core.maxHp, kind: 'bar' }, { id: 'hold', text: 'Trụ vững trước tổng tấn công', cur: 150, max: 150, kind: 'timer' }, { id: 'comms', text: 'Chiếm Tháp Liên Lạc (mở pháo kích G)', cur: 0, max: 1, kind: 'flag', optional: true, done: this.capture.done }];
        this.capture.active = !this.capture.done;
        S(1, () => { this.say('CHỈ HUY ARES', 'Lõi Lá Chắn là thứ duy nhất ngăn tàu mẹ khai hỏa vào thành phố. Giữ nó bằng mọi giá!', '#9fe8ff'); audio.siren(); });
        S(6, () => this.say('KỸ SƯ LYRA', 'Nếu chiếm được Tháp Liên Lạc phía đông, tôi có thể gọi pháo kích quỹ đạo cho anh!', '#ffd27a'));
        for (let k = 0; k < 8; k++) S(5 + k * 17, () => this.assault(k));
        S(32, () => { this.spawn('walker', new THREE.Vector3(-50, 0, -30)); this.say('TRINH SÁT', 'Chiến Cơ Tứ Túc xuất hiện! Pháo kích sắp tới!', '#ffd27a'); });
        S(62, () => {
          this.objectives.push({ id: 'vreya', text: 'Đánh bại Nữ Hoàng Vreya', cur: 0, max: 1, kind: 'flag' });
          this.bossEntrance('vreya', new THREE.Vector3(30, 0, 10));
        });
        S(80, () => this.motherStrike(new THREE.Vector3(-36, 0, -6)));
        S(95, () => this.spawn('walker', new THREE.Vector3(52, 0, -28)));
        break;
      }
      case 5: {
        this.objectives = [{ id: 'survive', text: 'Sống sót trước cơn bão', cur: 0, max: 1, kind: 'flag' }];
        S(0.5, () => { this.bossSayRaw(WAR_FINAL_BOSS.name.toUpperCase(), 'Qua gương nguyệt, ta đã thấy con đường của các ngươi. Hãy tiến lên.'); audio.doom(); this.setGrade(0x8a5aa0, 0.35); });
        S(2.5, () => { this.dropship(LZ[0], ['drone', 'drone', 'brute', 'drone', 'lancer'], 'x'); this.dropship(LZ[1], ['drone', 'raider', 'raider', 'drone', 'lancer'], 'x'); this.dropship(LZ[3], ['bulwark', 'drone', 'drone', 'lancer'], 'x'); });
        S(5, () => { this.bossEntrance('gorrak', new THREE.Vector3(-14, 0, 4), true); });
        S(7, () => { this.bossEntrance('morgrath', new THREE.Vector3(14, 0, 0), true); });
        S(9, () => { this.spawnBig('behemoth', new THREE.Vector3(0, 0, -40)); this.tactic = 'allIn'; this.tacticT = 14; this.say('CHỈ HUY ARES', 'Không... quá nhiều... Tuyến phòng thủ đang sụp đổ!', '#9fe8ff'); });
        S(11, () => this.gunshipRun(new THREE.Vector3(-40, 0, 30), new THREE.Vector3(40, 0, 30)));
        break;
      }
      case 6: {
        this.objectives = [{ id: 'boss', text: `Đánh bại ${WAR_FINAL_BOSS.name}`, cur: 0, max: 1, kind: 'flag' }];
        S(1, () => this.kagetsuEntrance());
        for (let k = 0; k < 10; k++) S(24 + k * 24, () => this.backgroundWave(true));
        break;
      }
    }
  }
  protected setGrade(col: number, amount: number) { this.grade = { col, amount }; }
  schedule(dt: number, fn: () => void) { this.events.push({ t: this.ct + dt, fn }); }
  cinematic(dur: number, fn: Cine['fn'], lock = true) { this.cine = { t: 0, dur, fn }; this.cineLock = lock; this.bars = true; }
  say(who: string, text: string, col = '#9fe8ff') { this.radio.push({ who, text, t: this.g.realTime, col }); if (this.radio.length > 4) this.radio.shift(); audio.radio(); }
  bossSay(b: Alien, text: string) { this.g.speech = { text, t: this.g.realTime, who: b.label }; }
  bossSayRaw(who: string, text: string) { this.g.speech = { text, t: this.g.realTime, who }; }
  allyCallout(p: Player, name: string) { if (Math.random() < 0.35 && this.g.realTime - (this.flags.allyCo ?? 0) > 1.4) { this.flags.allyCo = this.g.realTime; this.radio.push({ who: p.displayName, text: name, t: this.g.realTime, col: FIGHTER_INFO[p.char].color }); if (this.radio.length > 4) this.radio.shift(); } }
  obj(id: string) { return this.objectives.find((o) => o.id === id); }
  theme(col: number): FxTheme {
    let t = this.themes.get(col);
    if (!t) { t = { id: 'war', core: 0xffffff, main: col, accent: new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.45).getHex(), ink: 0x0c0207, spark: col, impact: col, electric: false, inky: false, grade: col }; this.themes.set(col, t); }
    return t;
  }

  // =========================================================================== spawning
  hpScale(sp: Species) { return (sp === 'anchor' ? 1 : 0.9 + this.chapter * 0.07); }
  bossHp() { return 1; }
  cdScale() { return this.tactic === 'allIn' ? 0.6 : this.tactic === 'swarm' ? 0.85 : 1; }
  aliveAliens() { let n = 0; for (const e of this.aliens) if (e.alive) n++; return n; }
  canSpawn(n: number) { return this.aliveAliens() + n <= 46; }
  spawn(sp: Species, pos: THREE.Vector3, drop = false) {
    const a = new Alien(sp, this, pos.clone());
    if (drop) { a.pos.y = 7 + Math.random() * 3; a.state = 'spawn'; }
    else if (sp !== 'anchor' && sp !== 'behemoth' && sp !== 'walker') { a.pos.y = 0; a.state = 'chase'; }
    a.yaw = Math.atan2(this.g.player.pos.x - pos.x, this.g.player.pos.z - pos.z);
    this.g.addEnemy(a);
    return a;
  }
  spawnBig(sp: 'behemoth' | 'walker', pos: THREE.Vector3) {
    this.wfx.portal(pos.clone(), Math.atan2(-pos.x, -pos.z), 6, 3.5, 0x9dff3a);
    audio.portalOpen(); audio.warHorn();
    this.schedule(0.8, () => {
      this.spawn(sp, pos);
      this.g.callout(sp === 'behemoth' ? 'CỰ THÚ LEVIATHAN' : 'CHIẾN CƠ TỨ TÚC', sp === 'behemoth' ? 'Sinh vật khổng lồ đã đổ bộ!' : 'Cỗ máy chiến tranh tiến vào chiến trường', 'ult');
      this.wfx.explosion(pos.clone().setY(0.5), 2.4, 0x9dff3a, { fire: 10 });
      this.shakeAt(pos, 1.2);
    });
  }
  summon(pos: THREE.Vector3, n: number, sp: Species[], portal = true) {
    if (portal) { this.wfx.portal(pos.clone(), Math.random() * 6, 1.6, 1.6, 0x9dff3a); audio.riftOpen(0.5); }
    for (let i = 0; i < n; i++) this.schedule(0.35 + i * 0.18, () => { if (!this.canSpawn(1)) return; const p = pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3)); p.y = 0; this.g.world.collide(p, 0.5); this.spawn(sp[i % sp.length], p, !portal); });
  }
  spawnAnchor(p: THREE.Vector3) {
    this.wfx.portal(p.clone(), 0, 4, 2.5, 0x9dff3a);
    this.wfx.explosion(p.clone().setY(1), 2, 0x9dff3a, { scorch: true });
    const a = this.spawn('anchor', p);
    this.anchorHome.set(a, p.clone());
    this.summon(p.clone().add(new THREE.Vector3(3, 0, 3)), 4, ['drone', 'bulwark', 'lancer', 'drone']);
    this.shakeAt(p, 0.8); audio.collapse(1.2);
  }
  dropship(lz: THREE.Vector3, cargo: Species[], tag: string) {
    const grp = this.bf.mkShip('drop');
    const from = new THREE.Vector3(lz.x * 0.4 + (Math.random() - 0.5) * 40, 60, -150);
    grp.position.copy(from);
    this.bf.root.add(grp);
    this.ships.push({ grp, kind: 'drop', t: 0, from, to: lz.clone().setY(9), cargo: [...cargo], dropT: 0, state: 'in', tag });
    this.flags['pending_' + tag] = (this.flags['pending_' + tag] ?? 0) + cargo.length;
  }
  vtolDrop(at: THREE.Vector3, n: number) {
    const grp = this.bf.mkShip('vtol');
    const from = new THREE.Vector3(at.x + 60, 30, at.z + 90);
    grp.position.copy(from); this.bf.root.add(grp);
    this.ships.push({ grp, kind: 'vtol', t: 0, from, to: at.clone().setY(7), cargo: new Array(n).fill('drone'), dropT: 0, state: 'in', tag: 'ally', friendly: true });
  }
  gunshipRun(a: THREE.Vector3, b: THREE.Vector3, friendly = false) {
    const grp = this.bf.mkShip(friendly ? 'vtol' : 'gun');
    const dir = b.clone().sub(a).normalize();
    const from = a.clone().addScaledVector(dir, -60).setY(16);
    grp.position.copy(from); this.bf.root.add(grp);
    this.ships.push({ grp, kind: friendly ? 'vtol' : 'gun', t: 0, from, to: b.clone().addScaledVector(dir, 60).setY(16), cargo: [], dropT: 0, state: 'in', tag: 'run', dir, bombT: 0, friendly });
    if (!friendly) { this.g.callout('KHÔNG KÍCH!', 'Chiến hạm địch oanh tạc — né khỏi vệt bom!', 'break'); audio.siren(); }
  }
  backgroundWave(focusAllies = false) {
    if (!this.canSpawn(6) || this.ended) return;
    const lz = LZ[Math.floor(Math.random() * LZ.length)];
    this.dropship(lz, ['drone', 'drone', Math.random() < 0.5 ? 'raider' : 'lancer', 'drone'], focusAllies ? 'bgA' : 'bg');
  }
  assault(k: number) {
    if (this.ended || !this.core.active) return;
    const dirs = [LZ[5], LZ[6], LZ[2], LZ[3], LZ[4]];
    const a = dirs[k % dirs.length], b = dirs[(k + 2) % dirs.length];
    const heavy: Species = k % 3 === 2 ? 'brute' : k % 3 === 1 ? 'bulwark' : 'raider';
    this.dropship(a, ['drone', 'drone', 'raider', heavy, 'lancer'], 'as');
    if (k % 2 === 1) this.dropship(b, ['drone', 'raider', 'raider', 'lancer', k >= 4 ? 'herald' : 'drone'], 'as');
    if (k === 3) this.gunshipRun(new THREE.Vector3(-30, 0, 46), new THREE.Vector3(30, 0, 52));
    this.say('TRINH SÁT', ['Đợt tấn công từ hướng tây!', 'Chúng đổ bộ cả hai cánh!', 'Bầy săn đang lao thẳng vào Lõi!', 'Không kích! Tất cả ẩn nấp!', 'Thêm tàu đổ bộ — số lượng rất lớn!', 'Chỉ huy địch đang điều phối gọng kìm!', 'Chúng không ngừng lại!', 'Đợt cuối — dồn hết sức!'][k], '#ffd27a');
  }
  bossEntrance(id: BossId, pos: THREE.Vector3, quick = false) {
    const g = this.g;
    const beamFrom = MOTHER.clone().add(new THREE.Vector3(pos.x * 0.3, -14, 60));
    this.wfx.beam(beamFrom, pos.clone(), 2.6, 0xb36bff, quick ? 1.2 : 2.4);
    audio.beamFire(1.5); audio.warHorn();
    const b = makeBoss(id, this, pos.clone().setY(0));
    b.cine = !quick;
    b.pos.y = 0;
    this.g.addEnemy(b); this.bosses.push(b);
    this.wfx.explosion(pos.clone().setY(0.4), 2.2, b.color, { fire: 15 });
    this.shakeAt(pos, 1.2);
    const lines: Record<BossId, string> = {
      kael: 'Ta đã chém rơi chín thế giới. Thế giới của các ngươi sẽ là thứ mười.',
      vreya: 'Bầy của ta đói rồi. Các ngươi sẽ là con mồi tuyệt vời.',
      morgrath: 'Không gian, trọng lực, ý chí... tất cả đều cúi đầu trước ta.',
      gorrak: 'GORRAK ĐẬP NÁT! TƯỜNG THÀNH NÀO CŨNG VỠ!',
      kagetsu: 'Ngay cả ánh trăng cũng có bóng.',
    };
    g.banner = { text: `${b.label}`, sub: `— ${b.title} —`, t: g.realTime };
    this.bossSay(b, lines[id]);
    if (!quick) {
      this.cinematic(2.6, (t) => { const fw = new THREE.Vector3(0, 0, 1); return { pos: pos.clone().addScaledVector(fw, 6 - t).add(new THREE.Vector3(2.5, 1.8 + t * 0.4, 0)), look: pos.clone().setY(b.height * 0.7), fov: 40 }; });
      g.enemyFreeze = true;
      this.schedule(2.6, () => { g.enemyFreeze = false; b.cine = false; });
    }
    if (id === 'kael' || id === 'vreya') { this.summon(pos.clone().add(new THREE.Vector3(4, 0, -3)), 3, ['bulwark', 'drone', 'drone']); }
  }
  protected kagetsuEntrance() {
    const g = this.g;
    const pos = new THREE.Vector3(0, 0, 2);
    const b = new AscendedKagetsu(this, pos.clone());
    this.wfx.beam(MOTHER.clone().add(new THREE.Vector3(0, -14, 60)), pos, 4, b.color, 4.55);
    audio.doom(); audio.beamFire(4);
    b.cine = true; b.pos.y = 22;
    b.yaw = b.root.rotation.y = 0.28;
    g.addEnemy(b); this.bosses.push(b);
    g.enemyFreeze = true;
    this.cinematic(5.4, (t) => {
      const k = THREE.MathUtils.smoothstep(t, 0, 4.5);
      b.pos.y = 22 * (1 - k);
      const distance = Math.max(1, 0.95 / g.camera.aspect);
      return {
        pos: pos.clone().add(new THREE.Vector3((5.2 - k * 2.5) * distance, b.pos.y + b.height * (0.55 - k * 0.14), (13.5 - k * 2.7) * distance)),
        look: b.pos.clone().setY(b.pos.y + b.height * 0.55), fov: 43,
      };
    });
    this.schedule(1.0, () => this.bossSay(b, 'Ta đã thấy mọi đường kiếm của các ngươi trong gương nguyệt.'));
    this.schedule(4.6, () => {
      b.pos.y = 0;
      this.wfx.explosion(pos.clone().setY(0.4), 3.6, b.color, { fire: 25 });
      this.wfx.dome(pos, 18, b.color, 0.9);
      this.shakeAt(pos, 1.6); audio.thunder(); audio.boom();
      g.banner = { text: b.label, sub: `— ${b.title.toLocaleUpperCase('vi')} —`, t: g.realTime };
      this.bossSay(b, 'Thử chém xuyên Vô Cực đi.');
      this.setGrade(b.color, 0.25);
    });
    this.schedule(5.4, () => { g.enemyFreeze = false; b.cine = false; b.atkCd = 0.8; });
  }
  motherStrike(at: THREE.Vector3) {
    const g = this.g;
    this.say('KỸ SƯ LYRA', 'Tàu mẹ đang nạp năng lượng! Tránh xa nhà chứa máy bay phía tây!', '#ffd27a');
    this.wfx.telegraph(at, 12, 3, 0xff3ad9);
    audio.doom();
    this.schedule(3, () => {
      this.wfx.beam(MOTHER.clone().add(new THREE.Vector3(0, -14, 60)), at.clone(), 6, 0xff3ad9, 1.6);
      this.wfx.explosion(at.clone().setY(1), 4.5, 0xff3ad9, { fire: 90 });
      this.aoe(at, 12, 45, null, true); this.alienAoe(at, 12, 200);
      this.bfBlast(at, 16, 2000);
      this.shakeAt(at, 1.6); audio.thunder(); audio.collapse(2.5);
      g.flash(0.7); g.post.impactFrame(0.1, 0xffc0f0);
      // terrain change: fissures radiate out of the impact
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; const b = at.clone().add(new THREE.Vector3(Math.cos(a) * 26, 0, Math.sin(a) * 26)); this.addFissure(at.clone().add(new THREE.Vector3(Math.cos(a) * 4, 0, Math.sin(a) * 4)), b, 1.6); }
      g.callout('ĐỊA HÌNH BIẾN ĐỔI', 'Khe nứt dung nham lan rộng — đừng đứng trên đó!', 'break');
    });
  }
  addFissure(a: THREE.Vector3, b: THREE.Vector3, w: number) {
    this.fissures.push({ a: a.clone(), b: b.clone(), w });
    this.wfx.fissure(a, b, w);
    const d = b.clone().sub(a); const len = d.length(); d.normalize();
    for (let s = 0; s < len; s += 4) this.wfx.addFire(a.clone().addScaledVector(d, s).setY(0.1), 0.7, Infinity, Math.random() < 0.5);
  }
  protected assemble(instant = false) {
    const g = this.g;
    this.lineup ??= rotateWarAllies(this.hero);
    this.lineup.forEach((id, i) => {
      const arrive = () => {
        const p = this.fighter(id);
        const a = Math.PI + (i - 2) * 0.55;
        const pos = g.player.pos.clone().add(new THREE.Vector3(Math.sin(a) * 7, 0, Math.cos(a) * 7)).setY(0);
        g.world.collide(pos, 0.5);
        p.maxHp = FIGHTER_INFO[id].hp;
        p.reset(pos.x, pos.z, a);
        p.opp = null; p.ai = new AllyAI(p, this);
        p.setVisible(true);
        this.allies.push(p); this.heroRefs.push(new FighterRef(p, false));
        if (!instant) {
          this.wfx.portal(pos.clone(), a, 2.4, 3.4, 0x7fe6ff);
          this.wfx.dome(pos, 7, 0x7fe6ff, 0.6);
          this.alienAoe(pos, 6, 30, true);
          g.fx.pillar(pos.clone(), 0x7fe6ff, 1.0, 1.4, 16);
          audio.portalOpen();
          this.say(p.displayName, p.introQuote, FIGHTER_INFO[id].color);
        }
      };
      if (instant) arrive(); else this.schedule(0.9 + i * 0.75, arrive);
    });
  }

  // =========================================================================== tactical director
  pickTarget(a: Alien): Friendly | null {
    let best: Friendly | null = null, bs = Infinity;
    const boss = a.isBoss, sp = a.sp;
    for (const f of this.friendlies) {
      if (!f.alive) continue;
      const d = Math.hypot(f.pos.x - a.pos.x, f.pos.z - a.pos.z);
      let s = d / f.weight;
      if (boss) s *= f.fk === 'player' ? 0.2 : f.fk === 'hero' ? 0.8 : 3;
      else {
        if (f.fk === 'player') s *= this.tactic === 'allIn' ? 0.35 : 0.85;
        if (sp === 'raider' && (f.fk === 'soldier' || f.fk === 'objective')) s *= this.tactic === 'raid' ? 0.4 : 0.7;
        if ((sp === 'behemoth' || sp === 'walker') && (f.fk === 'objective' || f.fk === 'turret')) s *= 0.6;
        if (f.fk === 'objective') s *= this.tactic === 'allIn' ? 0.5 : 0.9;
        let crowd = 0; for (const e of this.aliens) if (e.tgt === f) crowd++;
        if (f.fk !== 'player' && f.fk !== 'objective') s += crowd * 2.2;
      }
      if (s < bs) { bs = s; best = f; }
    }
    return best;
  }
  token(a: Alien, t: Friendly) {
    const max = t.fk === 'player' ? (this.tactic === 'allIn' ? 4 : this.tactic === 'swarm' ? 3 : 2) : t.fk === 'hero' ? 2 : 3;
    let n = 0; for (const x of this.aliens) { if (x.token && x.tgt === t && x !== a) n++; }
    if (n < max) { a.token = true; return true; }
    a.atkCd = 0.4 + Math.random() * 0.6;
    return false;
  }
  release(a: Alien) { a.token = false; }
  rangedSlot(a: Alien) { let n = 0; for (const x of this.aliens) { if (x !== a && x.state === 'aim' && x.tgt === a.tgt) n++; } return n < (this.tactic === 'siege' ? 3 : 2); }
  findVip(a: Alien): Alien | null {
    let best: Alien | null = null, bd = 30 * 30;
    for (const x of this.aliens) { if (x === a || !x.alive || !(x.sp === 'herald' || x.isBoss)) continue; const d = x.pos.distanceToSquared(a.pos); if (d < bd) { bd = d; best = x; } }
    return best;
  }
  rally(a: Alien) { const v = this.findVip(a); return v ? v.pos : new THREE.Vector3(a.pos.x * 0.8, 0, Math.min(a.pos.z, -30)); }
  updateDirector(dt: number) {
    const g = this.g;
    this.tacticT -= dt;
    this.slotT -= dt;
    if (this.slotT <= 0) {
      this.slotT = 0.5;
      const groups = new Map<Friendly, Alien[]>();
      for (const a of this.aliens) { if (!a.alive || !a.tgt || !(a.sp === 'drone' || a.sp === 'bulwark')) continue; let l = groups.get(a.tgt); if (!l) { l = []; groups.set(a.tgt, l); } l.push(a); }
      for (const [t, l] of groups) {
        l.sort((x, y) => Math.atan2(x.pos.z - t.pos.z, x.pos.x - t.pos.x) - Math.atan2(y.pos.z - t.pos.z, y.pos.x - t.pos.x));
        const base = Math.atan2(l[0].pos.z - t.pos.z, l[0].pos.x - t.pos.x);
        l.forEach((a, i) => {
          if (this.tactic === 'pincer') { const side = i % 2 ? 1 : -1; const camA = Math.atan2(g.camera.position.z - t.pos.z, g.camera.position.x - t.pos.x); a.slotA = camA + side * (Math.PI / 2 + (i / l.length) * 0.6); }
          else a.slotA = base + (i / l.length) * Math.PI * 2;
          a.slotR = a.sp === 'bulwark' ? 4.5 : 3.6 + (i % 2) * 0.8;
        });
      }
    }
    if (this.tacticT > 0) return;
    this.tacticT = 7 + Math.random() * 4;
    const al = this.aliens.filter(e => e.alive);
    const cnt = (s: Species) => al.filter((a) => a.sp === s).length;
    const now = this.ct;
    this.recentKills = this.recentKills.filter((t) => now - t < 8);
    const vip = al.find((a) => (a.sp === 'herald' || a.isBoss) && a.hp < a.maxHp * 0.45);
    let next: Tactic = 'swarm';
    if (vip && cnt('bulwark') > 0) next = 'protect';
    else if (this.recentKills.length >= 8 && al.length > 5) next = 'regroup';
    else if (g.player.hp < g.player.maxHp * 0.3 || (this.core.active && this.core.hp < this.core.maxHp * 0.45)) next = 'allIn';
    else if (cnt('lancer') + cnt('walker') * 2 >= 4) next = 'siege';
    else if (cnt('raider') >= 3) next = 'raid';
    else if (cnt('drone') >= 7) next = Math.random() < 0.5 ? 'pincer' : 'swarm';
    if (next !== this.tactic) {
      this.tactic = next;
      if (al.length > 3) this.say('CHỈ HUY ARES', this.tactics[next].radio, '#9fe8ff');
      if (next === 'regroup') { for (const a of al) if (!a.isBoss && a.def.kind !== 'boss') a.retreatT = 3.5; this.tacticT = 4.5; }
    }
  }

  // =========================================================================== damage helpers (alien → friendly)
  protected hurtF(f: Friendly, dmg: number, dir: THREE.Vector3, big: boolean, src: Alien | null, projectile = false) {
    if (this.ended || this.cineLock) return false;
    const scale = f.fk === 'player' ? 0.85 + this.chapter * 0.05 : 1;
    const hit = () => f.hurt(Math.max(1, Math.round(dmg * scale)), dir.clone().setY(0).normalize(), big, src ?? undefined, projectile);
    return f instanceof FighterRef && f.fk === 'hero' ? this.withAllyFx(f.p, hit) : hit();
  }
  meleeHit(a: Alien, range: number, arc: number, dmg: number, big: boolean) {
    let n = 0;
    const fw = a.fw(new THREE.Vector3());
    const cos = Math.cos((arc * Math.PI) / 180);
    for (const f of this.friendlies) {
      if (!f.alive) continue;
      const rx = f.pos.x - a.pos.x, rz = f.pos.z - a.pos.z;
      const d = Math.hypot(rx, rz) - f.radius - a.radius * 0.5;
      if (d > range) continue;
      if (Math.abs(f.pos.y - a.pos.y) > 2.4 + a.height * 0.3) continue;
      const dist = Math.hypot(rx, rz);
      if (dist > 0.8 && (rx * fw.x + rz * fw.z) / dist < cos) continue;
      if (this.hurtF(f, dmg * (1 + a.buff * 0.25), new THREE.Vector3(rx, 0, rz), big, a)) n++;
    }
    return n;
  }
  aoe(c: THREE.Vector3, r: number, dmg: number, src: Alien | null, big: boolean, alsoAliens = false) {
    for (const f of this.friendlies) {
      if (!f.alive) continue;
      const d = Math.hypot(f.pos.x - c.x, f.pos.z - c.z) - f.radius;
      if (d > r || Math.abs(f.pos.y - c.y) > 3.5) continue;
      this.hurtF(f, dmg, new THREE.Vector3(f.pos.x - c.x + 0.01, 0, f.pos.z - c.z), big, src);
    }
    if (alsoAliens) this.alienAoe(c, r, dmg * 1.5, false, src);
  }
  line(from: THREE.Vector3, dir: THREE.Vector3, len: number, w: number, dmg: number, src: Alien | null, big: boolean) {
    for (const f of this.friendlies) {
      if (!f.alive) continue;
      const rx = f.pos.x - from.x, rz = f.pos.z - from.z;
      const along = rx * dir.x + rz * dir.z;
      if (along < -0.5 || along > len) continue;
      const perp = Math.abs(rx * dir.z - rz * dir.x);
      if (perp > w / 2 + f.radius || f.pos.y > 3) continue;
      this.hurtF(f, dmg, new THREE.Vector3(dir.x + (rx * dir.z - rz * dir.x > 0 ? dir.z : -dir.z) * 0.6, 0, dir.z), big, src);
    }
  }
  sweepHit(a: Alien, r: number, dmg: number, big: boolean) {
    for (const f of this.friendlies) {
      if (!f.alive || a.hitSet.has(f)) continue;
      const d = Math.hypot(f.pos.x - a.pos.x, f.pos.z - a.pos.z) - f.radius;
      if (d > r || f.pos.y > a.pos.y + 3) continue;
      a.hitSet.add(f);
      this.hurtF(f, dmg, new THREE.Vector3(f.pos.x - a.pos.x, 0, f.pos.z - a.pos.z), big, a);
    }
  }
  /** friendly-fire damage to aliens (explosions, collapses, hero arrivals, black holes) */
  alienAoe(c: THREE.Vector3, r: number, dmg: number, launch = false, except: Alien | null = null) {
    for (const a of this.aliens) {
      if (!a.alive || a === except) continue;
      const d = Math.hypot(a.pos.x - c.x, a.pos.z - c.z) - a.radius;
      if (d > r) continue;
      const dir = new THREE.Vector3(a.pos.x - c.x, 0, a.pos.z - c.z).normalize();
      if (a.isBoss) { a.takeHit({ dmg: Math.round(dmg * 0.25), kb: 2, up: 0, react: 'heavy', dir }, this.g); continue; }
      a.takeHit({ dmg: Math.round(dmg * (1 - d / (r + 1) * 0.5)), kb: launch ? 10 : 6, up: launch ? 8 : 5, react: launch ? 'launch' : 'knock', dir }, this.g);
    }
  }
  alienLine(from: THREE.Vector3, dir: THREE.Vector3, len: number, w: number, dmg: number) {
    for (const a of this.aliens) {
      if (!a.alive) continue;
      const rx = a.pos.x - from.x, rz = a.pos.z - from.z;
      const along = rx * dir.x + rz * dir.z;
      if (along < 0 || along > len || Math.abs(rx * dir.z - rz * dir.x) > w / 2 + a.radius) continue;
      a.takeHit({ dmg: a.isBoss ? dmg * 0.3 : dmg, kb: 4, up: 3, react: a.isBoss ? 'heavy' : 'slam', dir: new THREE.Vector3(dir.z, 0, -dir.x) }, this.g);
    }
  }
  pull(c: THREE.Vector3, r: number, s: number, dt: number, aliens = false) {
    const pullOne = (p: THREE.Vector3, k = 1) => { const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz); if (d < r && d > 0.6) { const f = s * k * dt * (0.5 + 0.5 * (1 - d / r)); p.x += (dx / d) * f; p.z += (dz / d) * f; } };
    const pl = this.g.player;
    if (!this.locksInput && pl.state !== 'dodge' && pl.state !== 'ult' && pl.alive) pullOne(pl.pos);
    for (const h of this.allies) pullOne(h.pos, 0.7);
    for (const so of this.soldiers.list) if (so.alive) pullOne(so.pos, 1.2);
    if (aliens) for (const a of this.aliens) { if (a.alive && a.def.kind !== 'boss') pullOne(a.pos, 1.3); }
  }
  shakeAt(p: THREE.Vector3, amt: number) { const d = p.distanceTo(this.g.player.pos); this.g.shake(amt * Math.max(0, 1 - d / 45)); }
  bfBlast(p: THREE.Vector3, r: number, power: number) {
    for (const s of this.bf.structures) {
      if (!s.alive) continue;
      const d = Math.hypot(s.pos.x - p.x, s.pos.z - p.z) - s.r;
      if (d > r) continue;
      this.bf.damage(s, power * Math.max(0.3, 1 - Math.max(0, d) / Math.max(0.1, r)), new THREE.Vector3(s.pos.x - p.x, 0, s.pos.z - p.z));
    }
  }
  /** hook: every landed hit */
  onHitFx(c: THREE.Vector3, power: number) {
    if (this.ended || power < 0.5) return;
    for (const s of this.bf.structures) { if (s.alive && Math.hypot(s.pos.x - c.x, s.pos.z - c.z) < s.r + 1.6) this.bf.damage(s, power * 14, new THREE.Vector3(s.pos.x - c.x, 0, s.pos.z - c.z)); }
  }
  blink(a: Alien, dir: THREE.Vector3, dist: number) { const to = a.pos.clone().addScaledVector(dir.setY(0).normalize(), dist); this.blinkTo(a, to); }
  blinkTo(a: Alien, to: THREE.Vector3) {
    const g = this.g;
    g.fx.ghost(a.root, 0xb36bff, 0.35, 0.5);
    g.fx.sparks(a.center(), 10, 0xb36bff, 7);
    a.pos.x = to.x; a.pos.z = to.z;
    const lim = WAR_R - 2, d = Math.hypot(a.pos.x, a.pos.z);
    if (d > lim) { a.pos.x *= lim / d; a.pos.z *= lim / d; }
    g.world.collide(a.pos, a.radius);
    g.fx.sparks(a.center(), 10, 0xb36bff, 7); g.fx.ring(a.pos, 2, 0xb36bff, 0.3);
    audio.dash();
  }
  roar(a: Alien) {
    for (const s of this.soldiers.list) if (s.alive && s.pos.distanceTo(a.pos) < 18) s.panicT = 3;
    for (const e of this.aliens) if (e.alive && e.pos.distanceTo(a.pos) < 26) e.buff = 1.8;
    this.wfx.dome(a.pos, 16, 0x9dff3a, 0.8);
    this.shakeAt(a.pos, 1.0);
    this.g.callout('GẦM THÉT!', 'Binh sĩ hoảng loạn — quân địch cuồng nộ', 'break');
  }
  trackHit() { this.trk.hitsT.push(this.ct); }

  // =========================================================================== projectiles
  fireBolt(from: THREE.Vector3, dir: THREE.Vector3, src: Alien | null, dmg: number, speed: number, kind: PKind, target?: Friendly, size = 1, tint?: number) {
    const col = tint ?? (kind === 'bolt' ? 0x9dff3a : kind === 'orb' ? (src?.isBoss ? 0x5ff0ff : 0xff3ad9) : kind === 'crescent' ? 0xff3a3a : kind === 'javelin' ? 0xb36bff : kind === 'wave' ? 0xff3ad9 : kind === 'blade' ? 0xffc845 : 0x6a5a4c);
    let mesh: THREE.Object3D;
    if (kind === 'rock') { const m = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.8, size), new THREE.MeshToonMaterial({ color: 0x6a5a4c })); m.castShadow = true; mesh = m; }
    else {
      const geo = kind === 'bolt' ? new THREE.BoxGeometry(0.16, 0.16, 0.9) : kind === 'orb' ? new THREE.IcosahedronGeometry(0.35, 0) : kind === 'crescent' ? new THREE.BoxGeometry(2.4, 0.1, 0.35) : kind === 'javelin' ? new THREE.BoxGeometry(0.1, 0.1, 2.2) : kind === 'wave' ? new THREE.BoxGeometry(3.2, 2.2, 0.3) : new THREE.BoxGeometry(2.6, 0.12, 0.3);
      mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.6), toneMapped: false }));
    }
    mesh.position.copy(from);
    this.wfx.group.add(mesh);
    const range = kind === 'blade' ? 18 : kind === 'wave' ? 30 : kind === 'orb' ? 60 : 36;
    this.projs.push({ mesh, pos: from.clone(), dir: dir.clone().setY(0).normalize(), speed, kind, dmg, r: kind === 'wave' ? 1.8 : kind === 'crescent' ? 1.2 : kind === 'rock' ? 0.8 * size + 0.4 : kind === 'blade' ? 1.3 : 0.55, src, life: kind === 'orb' ? 5 : 4, target, hit: new Set(), range, dist: 0, size });
    this.g.fx.sparks(from, 5, col, 5);
  }
  fireShell(from: THREE.Vector3, to: THREE.Vector3, src: Alien | null, dmg: number, flight: number, r: number, kind: Shell['kind'] = 'shell', friendly = false) {
    let mesh: THREE.Object3D | null = null;
    if (kind === 'shell') mesh = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), new THREE.MeshBasicMaterial({ color: new THREE.Color(friendly ? 0x7fe6ff : 0xff8a2a).multiplyScalar(2.6), toneMapped: false }));
    else if (kind === 'spear') mesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb36bff).multiplyScalar(2.6), toneMapped: false }));
    else if (kind === 'meteor') { const m = new THREE.Mesh(new THREE.BoxGeometry(r * 0.35, r * 0.3, r * 0.35), new THREE.MeshToonMaterial({ color: 0x4a3a34, emissive: 0x401000 })); m.castShadow = true; mesh = m; }
    if (mesh) { mesh.position.copy(from); this.wfx.group.add(mesh); }
    this.wfx.telegraph(to, r, flight, friendly ? 0x7fe6ff : kind === 'meteor' ? 0xff5a1a : 0xff3a2a);
    this.shells.push({ mesh, from: from.clone(), to: to.clone().setY(0), t: 0, flight, dmg, r, src, kind, friendly });
  }
  /** Reflected bolts keep the actual fighter as their owner. */
  deflect(by: Player, fw: THREE.Vector3, range: number, arc: number) {
    const pos = by.pos;
    for (const p of this.projs) {
      if (Math.abs(p.pos.y - pos.y - 1) > 2.5 || p.reflectedBy || p.kind === 'rock' || p.kind === 'wave' || p.kind === 'blade') continue;
      const rel = p.pos.clone().sub(pos).setY(0); const d = rel.length();
      if (d > range + 0.8) continue;
      if (arc < 180 && d > 0.5 && rel.normalize().dot(fw) < Math.cos((arc * Math.PI) / 180)) continue;
      p.reflectedBy = by; p.life = Math.max(1, p.life); p.speed *= 1.5; p.dmg = Math.round(p.dmg * 3); p.range = p.dist + 34; p.hit.clear();
      p.dir = p.src && p.src.alive ? p.src.center().sub(p.pos).setY(0).normalize() : p.dir.negate();
      ((p.mesh as THREE.Mesh).material as THREE.MeshBasicMaterial).color?.set(0x7fe6ff).multiplyScalar(2.6);
      this.g.fx.sparks(p.pos, 10, 0x7fe6ff, 8); audio.clang();
      if (by === this.g.player) {
        this.g.damageNumber(p.pos.clone().setY(p.pos.y + 0.6), 0, 'info', 'PHẢN ĐẠN!');
        this.g.stylePts += 20; this.g.hitstop(0.04);
      }
    }
  }
  projThreat(pos: THREE.Vector3) {
    let best = Infinity;
    for (const p of this.projs) {
      if (p.reflectedBy || Math.abs(p.pos.y - pos.y - 1) > 2) continue;
      const rel = pos.clone().sub(p.pos).setY(0); const along = rel.dot(p.dir);
      if (along < 0) continue;
      const perp = rel.clone().addScaledVector(p.dir, -along).length();
      if (perp < Math.max(1.1, p.r)) best = Math.min(best, along / p.speed);
    }
    for (const s of this.shells) if (!s.friendly && pos.y < 3.5 && Math.hypot(pos.x - s.to.x, pos.z - s.to.z) < s.r + 0.5) best = Math.min(best, s.flight - s.t);
    return best;
  }
  protected updateProjs(dt: number) {
    const g = this.g, next = new THREE.Vector3();
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      p.life -= dt;
      if (p.kind === 'orb' && p.target && p.target.alive && !p.reflectedBy) {
        const want = p.target.pos.clone().sub(p.pos).setY(0).normalize();
        p.dir.lerp(want, Math.min(1, dt * 1.6)).normalize();
      }
      if (p.kind === 'blade' && !p.back && p.dist > p.range * 0.5) { p.back = true; p.hit.clear(); }
      if (p.kind === 'blade' && p.back && p.src) { p.dir.copy(p.src.center().sub(p.pos).setY(0).normalize()); if (p.pos.distanceTo(p.src.center()) < 1.5) p.life = 0; }
      const step = p.speed * dt;
      next.copy(p.pos).addScaledVector(p.dir, step);
      if (p.kind === 'wave') next.y = 1.1;
      if (!p.reflectedBy && g.interceptProjectile(p.pos, next, { owner: 'enemy' })) { removeWarObject(p.mesh); this.projs.splice(i, 1); continue; }
      p.pos.copy(next); p.dist += step;
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y = Math.atan2(p.dir.x, p.dir.z);
      if (p.kind === 'blade') p.mesh.rotation.y += p.dist * 2;
      if (p.kind === 'rock') { p.mesh.rotation.x += dt * 6; }
      if (Math.random() < 0.5) g.fx.projTrail(p.pos, p.dir, 'wave', p.kind === 'wave');
      if (p.kind === 'wave' && Math.random() < 0.4) g.fx.crack(p.pos.clone().setY(0), 1.6, 0xff3ad9);
      let dead = p.life <= 0 || (p.kind !== 'blade' && p.dist >= p.range);
      if (!p.reflectedBy) {
        for (const f of this.friendlies) {
          if (!f.alive || p.hit.has(f)) continue;
          const d = Math.hypot(f.pos.x - p.pos.x, f.pos.z - p.pos.z);
          if (d < p.r + f.radius && Math.abs(f.pos.y + 1 - p.pos.y) < (p.kind === 'wave' ? 2.4 : 1.6)) {
            p.hit.add(f);
            const big = p.kind === 'javelin' || p.kind === 'rock' || p.kind === 'wave' || p.kind === 'blade';
            if (this.hurtF(f, p.dmg, p.dir, big, p.src, true) && !(p.kind === 'crescent' || p.kind === 'wave' || p.kind === 'blade')) { dead = true; break; }
          }
        }
      } else {
        for (const a of this.foesOf(p.reflectedBy) ?? this.aliens) {
          if (!(a instanceof Alien || a instanceof Player) || !a.alive || p.hit.has(a)) continue;
          if (Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) < p.r + a.radius && Math.abs(a.pos.y + a.height * 0.5 - p.pos.y) < a.height * 0.6 + 1) {
            p.hit.add(a);
            const by = p.reflectedBy;
            const hit = () => {
              if (a instanceof Player) { by.strike(a, p.dmg, 5, 3, 'knock', p.dir.clone(), 'heavy', 0.05, 0.3, true); return; }
              if (a.takeHit({ dmg: p.dmg, kb: 5, up: 3, react: 'knock', dir: p.dir.clone(), by }, g))
                g.onHit(a, p.dmg, 'heavy', 0.05, 0.3, 'reflect', by, p.dir);
            };
            if (by === g.player) hit(); else this.withAllyFx(by, hit);
            dead = true; break;
          }
        }
      }
      if (dead) {
        if (p.kind === 'javelin' || p.kind === 'rock') { this.wfx.explosion(p.pos.clone(), p.kind === 'rock' ? 0.7 * p.size + 0.4 : 0.9, p.kind === 'rock' ? 0xff9a5a : 0xb36bff, { scorch: true }); if (!p.reflectedBy) this.aoe(p.pos, p.kind === 'rock' ? 1.6 * p.size + 1 : 2.6, p.dmg * 0.5, p.src, true); if (p.kind === 'rock') this.wfx.shatter(p.pos.clone(), new THREE.Vector3(p.size, p.size, p.size), [0x6a5a4c, 0x5a4a40], 8, 5, 4); }
        else g.fx.dissipate(p.pos, 'wave');
        removeWarObject(p.mesh);
        this.projs.splice(i, 1);
      }
    }
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.t += dt;
      const k = Math.min(1, s.t / s.flight);
      if (s.mesh) {
        const p = s.from.clone().lerp(s.to, k);
        if (s.kind === 'shell') p.y += Math.sin(k * Math.PI) * 9;
        s.mesh.position.copy(p);
        if (s.kind === 'meteor') { s.mesh.rotation.x += dt * 4; this.wfx.flame(p, 2, s.r * 0.4); if (Math.random() < 0.5) this.wfx.smokePuff(p, 1, s.r * 0.3, 0x2a2224, 0.5); }
        else if (Math.random() < 0.6) g.fx.sparks(p, 1, s.friendly ? 0x7fe6ff : 0xff8a2a, 2);
      }
      if (k >= 1) {
        if (s.kind === 'orbital') this.wfx.beam(s.to.clone().setY(80), s.to.clone(), 1.4 * (s.r / 3), s.friendly ? 0x7fe6ff : 0xff3ad9, 0.5);
        this.wfx.explosion(s.to.clone().setY(0.4), s.r / 2.2, s.friendly ? 0x7fe6ff : s.kind === 'spear' ? 0xb36bff : 0xff7a2a, { scorch: true, fire: s.kind === 'meteor' ? 25 : 0 });
        if (s.friendly) this.alienAoe(s.to, s.r, s.dmg, true);
        else { this.aoe(s.to, s.r, s.dmg, s.src, true); if (s.kind === 'meteor' || s.kind === 'orbital') this.alienAoe(s.to, s.r * 0.8, s.dmg); }
        this.bfBlast(s.to, s.r, s.kind === 'meteor' || s.kind === 'orbital' ? 120 : 25);
        this.shakeAt(s.to, s.kind === 'spear' ? 0.25 : 0.6);
        audio.explode(s.r / 3);
        if (s.mesh) removeWarObject(s.mesh);
        this.shells.splice(i, 1);
      }
    }
  }

  // =========================================================================== ships
  protected updateShips(dt: number) {
    for (let i = this.ships.length - 1; i >= 0; i--) {
      const s = this.ships[i];
      s.t += dt;
      if (s.kind === 'gun' || (s.kind === 'vtol' && s.tag === 'run')) {
        const k = s.t / 4.5;
        s.grp.position.lerpVectors(s.from, s.to, k);
        s.grp.lookAt(s.to); s.grp.rotation.z = Math.sin(s.t * 3) * 0.1;
        s.bombT = (s.bombT ?? 0) - dt;
        const ground = s.grp.position.clone().setY(0);
        if (k > 0.3 && k < 0.7 && s.bombT <= 0) { s.bombT = 0.22; this.fireShell(s.grp.position.clone(), ground.add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4)), null, 18, 0.7, 3, 'shell', !!s.friendly); }
        if (k >= 1) { removeWarObject(s.grp); this.ships.splice(i, 1); }
        continue;
      }
      if (s.state === 'in') {
        const k = Math.min(1, s.t / 3.2);
        const e = 1 - Math.pow(1 - k, 3);
        s.grp.position.lerpVectors(s.from, s.to, e);
        s.grp.lookAt(s.to.x, s.grp.position.y, s.to.z);
        if (k >= 1) { s.state = 'hover'; s.t = 0; this.wfx.beam(s.grp.position.clone(), s.to.clone().setY(0), 1.2, s.friendly ? 0x7fe6ff : 0x9dff3a, 0.4 + s.cargo.length * 0.32); this.g.fx.dustPuff(s.to.clone().setY(0), 14, 0x8a7a6a, 2); }
      } else if (s.state === 'hover') {
        s.grp.position.y = s.to.y + Math.sin(s.t * 2) * 0.3;
        s.dropT -= dt;
        if (s.dropT <= 0 && s.cargo.length) {
          s.dropT = 0.3;
          const sp = s.cargo.pop()!;
          const p = s.to.clone().setY(0).add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4));
          if (s.friendly) { const so = this.soldiers.add(p.setY(0)); if (so) { so.home.copy(p).setZ(Math.max(p.z, 20)); } }
          else this.dropUnit(s, p, sp);
        }
        if (!s.cargo.length && s.dropT < -0.6) { s.state = 'out'; s.t = 0; s.from.copy(s.grp.position); s.to.set(s.from.x * 1.5, 70, -170); }
      } else {
        const k = Math.min(1, s.t / 3.5);
        s.grp.position.lerpVectors(s.from, s.to, k * k);
        if (k >= 1) { removeWarObject(s.grp); this.ships.splice(i, 1); }
      }
    }
  }
  protected dropUnit(s: Ship, p: THREE.Vector3, species: Species) {
    this.flags['pending_' + s.tag] = Math.max(0, (this.flags['pending_' + s.tag] ?? 0) - 1);
    if (!this.canSpawn(1)) return;
    const a = this.spawn(species, p, true);
    a.tag = s.tag;
  }

  // =========================================================================== hooks from Game
  onKilled(e: Enemy) {
    if (!(e instanceof Alien)) return;
    const a = e;
    this.chapterKills++;
    this.recentKills.push(this.ct);
    const g = this.g;
    if (Math.random() < (a.def.kind === 'boss' ? 1 : 0.13)) this.dropOrb(a.pos);
    if (a.sp === 'herald') {
      g.callout('CHỈ HUY GỤC NGÃ!', 'Quân địch hoảng loạn', 'ult');
      for (const b of this.aliens) { if (b.alive && !b.isBoss && b.def.kind !== 'boss' && b.pos.distanceTo(a.pos) < 22) { b.state = 'stagger'; b.st = 0; b.stunT = 1.6; b.retreatT = 2; } }
      this.say('CHỈ HUY ARES', 'Chỉ huy của chúng đã ngã! Đội hình địch tan rã!', '#9fe8ff');
    }
    if (a.sp === 'anchor') {
      const o = this.obj('anchor'); if (o) o.cur++;
      this.wfx.explosion(a.pos.clone().setY(3), 3.2, 0x9dff3a, { fire: 40 });
      this.wfx.shatter(a.pos.clone().setY(3), new THREE.Vector3(2, 6, 2), [0x2a2140, 0x3d2f5c, 0x9dff3a], 40, 9, 10);
      this.shakeAt(a.pos, 1.2); audio.collapse(1.5); g.slowmo(0.3, 0.8);
      g.callout('NEO KHÔNG GIAN BỊ PHÁ!', `${o?.cur ?? 0}/3`, 'ult');
      if (o && o.cur === 1 && !this.flags.levi) { this.flags.levi = 1; this.schedule(3, () => { this.say('TRINH SÁT', 'CẢNH BÁO! Sinh vật khổng lồ trồi lên từ khe nứt phía bắc!', '#ff8a8a'); this.spawnBig('behemoth', new THREE.Vector3(0, 0, -52)); this.objectives.push({ id: 'levi', text: 'Hạ gục Cự Thú Leviathan', cur: 0, max: 1, kind: 'flag' }); }); }
    }
    if (a.sp === 'behemoth') { const o = this.obj('levi'); if (o) { o.cur = 1; o.done = true; } g.callout('CỰ THÚ GỤC NGÃ!', 'Mặt đất rung chuyển', 'ult'); g.slowmo(0.25, 1.4); }
    if (a instanceof General) this.onBossDown(a);
    else if (a.def.kind === 'boss') { g.slowmo(0.3, 0.6); g.shotAt('kill', a.pos); }
    g.player.haki = Math.min(100, g.player.haki + (a.isBoss ? 40 : a.def.kind === 'boss' ? 12 : 3));
    if (a.sp === 'walker') g.callout('CHIẾN CƠ BỊ PHÁ HỦY', 'Pháo kích địch suy yếu', 'ult');
  }
  onBossDown(b: General) {
    const g = this.g;
    this.bosses = this.bosses.filter((x) => x !== b);
    if (b instanceof AscendedKagetsu) { this.finale(b); return; }
    g.slowmo(0.15, 2); g.flash(0.8); g.shotAt('kill', b.pos);
    g.callout(`${b.label} BẠI TRẬN`, b.title, 'ult');
    this.wfx.explosion(b.center(), 2.6, b.color, { fire: 30 });
    const lines: Record<string, string> = { kael: 'Huyết nguyệt... đã lặn...', vreya: 'Bầy... của ta...', morgrath: 'Không thể... ý chí của ta...', gorrak: 'GORRAK... NGÃ...' };
    this.bossSay(b, lines[b.bid] ?? '...');
    if (this.chapter === 3) { const o = this.obj('boss'); if (o) { o.cur = 1; o.done = true; } }
    if (this.chapter === 4) { const o = this.obj('vreya'); if (o) { o.cur = 1; o.done = true; } }
    if (this.chapter === 5) { const o = this.obj(b.bid); if (o) { o.cur = 1; o.done = true; } }
  }
  bossPhase(b: General, ph: number) {
    const g = this.g;
    if (b.bid !== 'kagetsu') g.shotAt('kill', b.pos);
    else if (ph < 4) this.kagetsuCut(b, false);
    this.wfx.dome(b.pos, 10, b.color, 0.8);
    if (b.bid === 'kael') { this.bossSay(b, 'Huyết Nguyệt — THỨC TỈNH!'); b.speedMul = 1.25; this.setGrade(0xff3a3a, 0.3); this.summon(b.pos.clone().add(new THREE.Vector3(3, 0, 3)), 4, ['drone']); }
    else if (b.bid === 'vreya') { this.bossSay(b, 'Các ngươi đã chọc giận Nữ Hoàng!'); this.summon(b.pos.clone().add(new THREE.Vector3(-3, 0, 3)), 3, ['raider']); }
    else if (b.bid === 'morgrath') { this.bossSay(b, 'Hãy chiêm ngưỡng sức mạnh thật sự của Hư Linh!'); }
    else if (b.bid === 'gorrak') { this.bossSay(b, 'GORRAK NỔI GIẬN!!'); b.enrage = true; b.speedMul = 1.25; }
    else if (b.bid === 'kagetsu') {
      if (ph === 2) { this.bossSay(b, 'Thạch Nguyệt thức tỉnh. Hạm đội — khai hỏa!'); this.orbital = true; this.summon(b.pos.clone().add(new THREE.Vector3(5, 0, -3)), 4, ['bulwark', 'bulwark', 'drone', 'drone']); this.say('KỸ SƯ LYRA', 'Tàu mẹ bắt đầu pháo kích quỹ đạo! Theo dõi các vòng đỏ!', '#ffd27a'); audio.doom(); }
      if (ph === 3) {
        this.bossSay(b, 'Gương vỡ rồi. HUYẾT NGUYỆT — HIỆN THÂN!'); this.meteors = true; this.setGrade(0xff2a4a, 0.3); this.heroic = 1;
        this.wfx.shatter(b.center(), new THREE.Vector3(2, 3, 2), [0xffc845, 0x2a2140, 0x8964ca], 30, 8, 8);
        for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3; this.addFissure(CRATER.clone().add(new THREE.Vector3(Math.cos(a) * 12, 0, Math.sin(a) * 12)), CRATER.clone().add(new THREE.Vector3(Math.cos(a) * 46, 0, Math.sin(a) * 46)), 1.5); }
        g.callout('ĐỊA HÌNH BIẾN ĐỔI', 'Khe nứt Vô Cực xé toạc chiến trường', 'break');
        this.schedule(2, () => { for (const p of this.allies) this.radio.push({ who: p.displayName, text: 'TẤT CẢ — DỒN SỨC VÀO HẮN!', t: g.realTime, col: FIGHTER_INFO[p.char].color }); if (this.radio.length > 4) this.radio.splice(0, this.radio.length - 4); });
      }
      if (ph === 4) this.say('KỸ SƯ LYRA', 'Năng lượng vượt ngưỡng! Phá vỡ Ấn của hắn — NGAY!', '#ff8a8a');
    }
  }
  doomResult(b: General, broken: boolean) {
    const g = this.g;
    if (broken) {
      g.callout('PHÁ ẤN!', `${WAR_FINAL_BOSS.name} mất thăng bằng — ŌGI sẵn sàng!`, 'ult');
      g.player.haki = 100;
      this.wfx.explosion(b.center().setY(b.pos.y + 5), 3, 0xffc845, { scorch: false });
      this.bossSay(b, 'KHÔNG... không thể nào!');
    } else {
      g.callout('NGUYỆT THỰC GIÁNG XUỐNG', 'Toàn chiến trường bị nhấn chìm', 'ult', 'b');
      this.wfx.explosion(b.center(), 5, 0xff3ad9, { fire: 60 });
      this.wfx.dome(b.pos, 40, 0xff3ad9, 1.2);
      g.flash(1); g.post.impactFrame(0.15, 0xffc0f0);
      const pl = g.player;
      pl.takeHit(Math.round(pl.maxHp * 0.42), pl.pos.clone().sub(b.pos).setY(0).normalize(), true, b);
      for (const h of this.heroRefs) this.hurtF(h, 60, h.pos.clone().sub(b.pos), true, b);
      for (const s of this.soldiers.list) if (s.alive && Math.random() < 0.6) s.hurt(99, s.pos.clone().sub(b.pos).normalize());
      this.bfBlast(b.pos, 60, 400);
      this.shakeAt(b.pos, 2);
    }
  }
  /** Find a clear arc once at the start of the cut, rather than orbiting through a hangar or the HQ wreck. */
  protected kagetsuCut(b: General, defeat: boolean) {
    const origin = b.pos.clone(), look = origin.clone().add(new THREE.Vector3(0, b.height * (defeat ? 0.43 : 0.5), 0));
    const dur = defeat ? 4.6 : 1.6, arc = defeat ? 1.35 : 0.32;
    const distance = () => (defeat ? 11 : 12.5) * Math.max(1, 0.85 / this.g.camera.aspect);
    const eye = (angle: number, lift: number, k: number, r: number) => {
      const yaw = angle + k * arc;
      return origin.clone().add(new THREE.Vector3(Math.sin(yaw) * r, b.height * 0.72 + lift + k * 1.2, Math.cos(yaw) * r));
    };
    const blockers = this.bf.structures.filter(s => s.alive || s.topple).map(s => new THREE.Box3().setFromObject(s.mesh).expandByScalar(0.7));
    blockers.push(new THREE.Box3(CRATER.clone().add(new THREE.Vector3(-11, -1, -11)), CRATER.clone().add(new THREE.Vector3(11, 9, 11))));
    const ray = new THREE.Ray(look), closest = new THREE.Vector3();
    const clear = (camera: THREE.Vector3) => {
      const len = camera.distanceTo(look);
      ray.direction.copy(camera).sub(look).normalize();
      return blockers.every(box => !ray.intersectBox(box, closest) || closest.distanceToSquared(look) > len * len);
    };
    const r = distance();
    let start = b.yaw - arc * 0.42, lift = 9;
    search: for (const rise of [0, 4, 9]) {
      for (const offset of [0, 0.65, -0.65, 1.3, -1.3, 2, -2, Math.PI]) {
        const angle = b.yaw - arc * 0.42 + offset;
        if ([0, 0.25, 0.5, 0.75, 1].every(k => clear(eye(angle, rise, k, r)))) { start = angle; lift = rise; break search; }
      }
    }
    this.cinematic(dur, t => ({ pos: eye(start, lift, Math.min(1, t / dur), distance()), look, fov: 44 }), false);
  }

  finale(b: AscendedKagetsu) {
    const g = this.g;
    if (this.ended) return;
    this.ended = true; this.won = true;
    this.events.length = 0;
    g.enemyFreeze = true;
    this.objectives.forEach((o) => { o.done = true; o.cur = o.max; });
    this.schedule(0, () => { g.slowmo(0.15, 3); g.flash(1); });
    this.orbital = false; this.meteors = false;
    this.schedule(0, () => this.clearOrdnance());
    this.bossSay(b, 'Ánh trăng... không soi được hết mọi con đường...');
    this.kagetsuCut(b, true);
    this.schedule(3.2, () => {
      // the mothership dies — chain explosions across the sky
      for (let i = 0; i < 18; i++) this.schedule(i * 0.18, () => { const p = MOTHER.clone().add(new THREE.Vector3((Math.random() - 0.5) * 200, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 60)); this.wfx.explosion(p, 6 + Math.random() * 6, Math.random() < 0.5 ? 0xff7a2a : 0xff3ad9, { scorch: false, debris: false }); audio.explode(3); });
      this.schedule(3.5, () => { this.bf.mother.visible = false; g.flash(1); this.shakeAt(g.player.pos, 1.5); audio.thunder(); audio.boom(); });
      // every alien disintegrates
      for (const a of this.aliens) { if (a.alive && a !== b) this.schedule(Math.random() * 2.5, () => { if (!a.alive) return; g.fx.burst(a.center(), [0x8a7a8a, 0x5a4a5a, 0xffc845], 24); a.hp = 0; a.die(new THREE.Vector3(0, 0, 1), g); }); }
      this.say('CHỈ HUY ARES', 'Tàu mẹ... đang rơi! Chúng ta... chúng ta THẮNG RỒI!', '#9fe8ff');
      g.banner = { text: 'CHIẾN THẮNG', sub: 'Vô Cực đã sụp đổ — Trái Đất đứng vững', t: g.realTime };
      audio.heroicChord();
    });
    this.schedule(9, () => { g.setMode('victory'); g.input.exitLock(); });
  }
  onPlayerDead() { this.lose('Bạn đã gục ngã giữa chiến trường.', 2.4); }

  lose(reason: string, delay = 3) {
    if (this.ended) return;
    this.ended = true; this.defeat = reason; this.defeatDelay = delay;
    this.events.length = 0; this.cine = null; this.cineLock = this.bars = false;
    this.g.enemyFreeze = true;
    this.g.slowmo(0.25, 2); this.g.flash(0.6);
    this.g.banner = { text: 'THẤT THỦ', sub: reason, t: this.g.realTime };
  }

  retry() {
    this.g.stats = { ...this.chapterStats };
    this.ended = this.won = false; this.defeat = ''; this.defeatDelay = null;
    this.capture = { prog: 0, done: false, active: false };
    this.fissures.length = 0; this.bf.reset(); this.wfx.reset(); this.resetDefenders();
    this.startChapter(this.chapter);
  }

  // =========================================================================== allies interface
  /** Run kit logic, including delayed projectiles/defense, without taking over the human camera. */
  withAllyFx<T>(actor: Player, run: () => T): T {
    const g = this.g;
    const prev = g.allyActing, post = g.post, fxPost = g.fx.post, frozen = g.enemyFreeze;
    g.allyActing = actor; g.post = g.fx.post = this.allyPost;
    try { return run(); }
    finally {
      g.allyActing = prev; g.post = post; g.fx.post = fxPost;
      g.enemyFreeze = frozen || this.ended;
    }
  }

  allyTarget(p: Player): Target | null {
    let best: Alien | null = null, bs = Infinity;
    for (const a of this.aliens) {
      if (!a.alive || a.invulnT > 0 || (a.sp === 'anchor' && a.shielded)) continue;
      const d = a.pos.distanceTo(p.pos);
      if (d > 36) continue;
      let s = d;
      if (a.isBoss) s *= this.chapter === 6 ? (this.aliveAliens() > 2 ? 4 : 0.8) : 1.6;
      if (a.tgt && (a.tgt.fk === 'player' || a.tgt.fk === 'soldier' || a.tgt.fk === 'objective')) s *= 0.75;
      let crowd = 0; for (const h of this.allies) if (h !== p && h.ai instanceof AllyAI && h.ai.tgt === a) crowd++;
      s += crowd * 5;
      if (s < bs) { bs = s; best = a; }
    }
    return best;
  }
  safePoint(p: Player) { const pl = this.g.player.pos; return pl.clone().add(new THREE.Vector3(Math.sin(p.yaw) * 3, 0, 6)); }
  dropOrb(at: THREE.Vector3) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6fe07a).multiplyScalar(2.4), toneMapped: false }));
    m.position.copy(at).setY(0.8);
    this.wfx.group.add(m);
    this.pickups.push({ mesh: m, pos: at.clone().setY(0), t: 0 });
  }

  // =========================================================================== per-frame
  update(dt: number, rd: number) {
    const g = this.g;
    if (this.defeatDelay !== null) {
      this.defeatDelay -= rd;
      if (this.defeatDelay <= 0) { this.defeatDelay = null; g.setMode('over'); g.input.exitLock(); }
      return;
    }
    if (dt <= 0) return;
    this.ct += dt;
    // Extract due events before callbacks can schedule more or replace the chapter.
    if (this.events.some(event => event.t <= this.ct)) {
      const chapter = this.chapter;
      const due = this.events.filter(event => event.t <= this.ct).sort((a, b) => a.t - b.t);
      this.events = this.events.filter(event => event.t > this.ct);
      for (const event of due) {
        event.fn();
        if (this.chapter !== chapter || this.defeatDelay !== null || g.mode !== 'play') return;
      }
    }
    // friendlies
    this.friendlies.length = 0;
    this.friendlies.push(this.playerRef);
    for (const h of this.heroRefs) this.friendlies.push(h);
    for (const s of this.soldiers.list) if (s.alive) this.friendlies.push(s);
    for (const t of this.turrets) if (t.alive) this.friendlies.push(t);
    if (this.core.active) { this.friendlies.push(this.coreRef); }
    for (const target of this.extraFriendlies()) if (target.alive) this.friendlies.push(target);
    // tracker
    const pl = g.player;
    const boss = this.bosses[0];
    if (boss) { const far = pl.pos.distanceTo(boss.pos) > 9 ? 1 : 0; this.trk.far += (far - this.trk.far) * Math.min(1, dt * 0.6); }
    this.trk.air += ((pl.airborne ? 1 : 0) - this.trk.air) * Math.min(1, dt * 0.5);
    const dodging = pl.state === 'dodge';
    if (dodging && !this.prevDodge) this.trk.dodgeT.push(this.ct);
    this.prevDodge = dodging;
    this.trk.hitsT = this.trk.hitsT.filter((t) => this.ct - t < 2.5); this.trk.spam = this.trk.hitsT.length;
    this.trk.dodgeT = this.trk.dodgeT.filter((t) => this.ct - t < 4); this.trk.dodges = this.trk.dodgeT.length;
    // anchors stay pinned
    for (const [a, h] of this.anchorHome) { if (a.dead) this.anchorHome.delete(a); else a.pos.copy(h); }
    this.updateDirector(dt);
    // allied heroes (global effects muted while they act)
    for (const p of this.allies) {
      if (!p.root.visible || this.locksInput) continue;
      this.withAllyFx(p, () => { p.ai?.update(dt); p.update(dt); });
      const low = p.hp < p.maxHp * 0.3;
      p.hp = Math.min(p.maxHp, p.hp + dt * (low ? 10 : 2.5));
      p.haki = Math.min(60, p.haki);
      const d = Math.hypot(p.pos.x, p.pos.z); if (d > WAR_R) { p.pos.x *= WAR_R / d; p.pos.z *= WAR_R / d; }
    }
    if (!this.ended) {
      this.soldiers.update(dt, this);
      for (const t of this.turrets) t.update(dt, this);
      this.updateShips(dt);
      this.updateProjs(dt);
    }
    // environmental hazards
    if (this.orbital && !this.ended) { this.orbitalT -= dt; if (this.orbitalT <= 0) { this.orbitalT = 2.6 + Math.random() * 1.6; const p = pl.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 16, 0, (Math.random() - 0.5) * 16)); this.fireShell(p.clone().setY(60), p, null, 24, 1.5, 3.4, 'orbital'); } }
    if (this.meteors && !this.ended) { this.meteorT -= dt; if (this.meteorT <= 0) { this.meteorT = 1.4 + Math.random() * 1.2; const near = Math.random() < 0.5; const p = near ? pl.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 14, 0, (Math.random() - 0.5) * 14)) : new THREE.Vector3((Math.random() - 0.5) * 120, 0, (Math.random() - 0.5) * 120); const from = p.clone().add(new THREE.Vector3(20, 50, -30)); this.fireShell(from, p, null, 26, 1.8, 4.5, 'meteor'); } }
    for (const f of this.fissures) {
      const dir = f.b.clone().sub(f.a); const len = dir.length(); dir.normalize();
      const test = (p: THREE.Vector3) => { const rx = p.x - f.a.x, rz = p.z - f.a.z; const al = rx * dir.x + rz * dir.z; return al > 0 && al < len && Math.abs(rx * dir.z - rz * dir.x) < f.w * 0.5 + 0.2; };
      if (!this.locksInput && !pl.airborne && test(pl.pos) && Math.random() < dt * 3) { pl.takeHit(6, new THREE.Vector3(dir.z, 0, -dir.x), false); }
      if (Math.random() < dt * 2) { const p = f.a.clone().addScaledVector(dir, Math.random() * len); this.wfx.flame(p, 2, 0.8); }
    }
    // pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.t += dt;
      p.mesh.position.y = 0.8 + Math.sin(p.t * 4) * 0.2; p.mesh.rotation.y += dt * 3;
      const d = Math.hypot(pl.pos.x - p.pos.x, pl.pos.z - p.pos.z);
      if (d < 4) { p.pos.lerp(pl.pos, Math.min(1, dt * 6)); p.mesh.position.x = p.pos.x; p.mesh.position.z = p.pos.z; }
      if (d < 1.2 || p.t > 25) {
        if (d < 1.2) { pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.12); g.fx.sparks(pl.center(), 10, 0x6fe07a, 5); g.damageNumber(pl.pos.clone().setY(2.2), Math.round(pl.maxHp * 0.12), 'info', `+${Math.round(pl.maxHp * 0.12)} HP`); audio.ping(); }
        removeWarObject(p.mesh); this.pickups.splice(i, 1);
      }
    }
    // jump pads (player + heroes)
    for (const f of [pl, ...this.allies]) {
      const cd = (this.padCd.get(f) ?? 0) - dt; this.padCd.set(f, cd);
      if (this.locksInput || !f.grounded || cd > 0 || !f.alive) continue;
      for (const pad of this.pads) if (Math.hypot(f.pos.x - pad.x, f.pos.z - pad.z) < 1.5) {
        this.padCd.set(f, 1.2);
        const fw = f.wish.lengthSq() > 0.01 ? f.wish.clone() : f.facing();
        f.vel.set(fw.x * 13, 21, fw.z * 13); f.grounded = false; f.pos.y = 0.05; f.jumps = 1;
        g.fx.ring(pad, 2.4, 0x7fe6ff, 0.4); g.fx.sparks(pad.clone().setY(0.3), 16, 0x7fe6ff, 9); g.fx.windBurst(f.pos, 0x7fe6ff); audio.dash(); audio.jump();
        if (f === pl) g.callout('BỆ PHÓNG', 'Bay vút lên chiến trường', 'normal');
      }
    }
    // capture zone
    if (this.capture.active && !this.capture.done) {
      const d = Math.hypot(pl.pos.x - COMMS_POS.x, pl.pos.z - COMMS_POS.z);
      let foes = 0; for (const e of this.aliens) if (e.alive && Math.hypot(e.pos.x - COMMS_POS.x, e.pos.z - COMMS_POS.z) < 7) foes++;
      if (d < 6 && pl.alive && pl.grounded && !this.locksInput) { if (foes === 0) this.capture.prog += dt / 6; else if (Math.random() < dt) g.damageNumber(COMMS_POS.clone().setY(3), 0, 'info', 'CÒN ĐỊCH TRONG VÙNG'); }
      else this.capture.prog = Math.max(0, this.capture.prog - dt * 0.05);
      if (Math.random() < dt * 3) g.fx.ring(COMMS_POS, 6, this.capture.prog > 0 ? 0x7fe6ff : 0xffd27a, 0.5);
      if (this.capture.prog >= 1) { this.capture.prog = 1; this.capture.done = true; this.supportOn = true; const o = this.obj('comms'); if (o) { o.cur = 1; o.done = true; } g.callout('ĐÃ CHIẾM THÁP LIÊN LẠC', 'Nhấn G để gọi pháo kích quỹ đạo', 'ult'); this.say('KỸ SƯ LYRA', 'Đường truyền thông suốt! Nhấn G — tôi sẽ dội pháo vào bất cứ đâu anh chỉ!', '#ffd27a'); audio.ping(); }
    }
    this.supportCd = Math.max(0, this.supportCd - dt);
    this.chapterLogic(dt);
    // world simulation & lights on fires
    this.bf.update(dt, g.time, pl.pos);
    this.wfx.update(dt, pl.pos);
    this.lightT -= rd;
    if (this.lightT <= 0) {
      this.lightT = 0.4;
      const fires = this.wfx.fires.filter((f) => Math.hypot(f.pos.x - pl.pos.x, f.pos.z - pl.pos.z) < 36).sort((a, b) => a.pos.distanceToSquared(pl.pos) - b.pos.distanceToSquared(pl.pos));
      g.world.lanternLights.forEach((L, i) => { const f = fires[i]; if (f) { L.position.copy(f.pos).setY(f.pos.y + 1.2); L.color.set(0xff7a3a); L.distance = 9 + f.size * 4; } else L.position.set(0, -60, 0); });
    }
    audio.ambience(rd, Math.min(1, this.aliveAliens() / 25 + (this.bosses.length ? 0.3 : 0)));
    if (this.cine) {
      this.cine.t += dt;
      if (this.cine.t >= this.cine.dur) { this.cine = null; this.cineLock = false; this.bars = false; }
    }
  }
  callSupport() {
    const g = this.g, pl = g.player;
    if (!this.supportOn || this.supportCd > 0 || g.mode !== 'play' || this.locksInput || !pl.alive) return;
    this.supportCd = 32;
    const target = pl.target?.alive ? pl.target.pos.clone() : pl.pos.clone().addScaledVector(pl.facing(), 12);
    target.setY(0).clampLength(0, WAR_R - 5);
    for (let i = 0; i < 8; i++) this.schedule(i * 0.18, () => {
      const p = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 9, 0, (Math.random() - 0.5) * 9));
      this.fireShell(p.clone().setY(70), p, null, 70, 1.1, 3.4, 'orbital', true);
    });
    this.say('KỸ SƯ LYRA', 'Pháo kích quỹ đạo — đang trên đường tới!', '#ffd27a');
    g.callout('PHÁO KÍCH QUỸ ĐẠO', 'Thiên Thuẫn khai hỏa', 'normal');
  }

  camOverride(): { pos: THREE.Vector3; look: THREE.Vector3; fov: number; w: number } | null {
    const c = this.cine;
    if (!c) return null;
    const r = c.fn(c.t);
    const w = Math.min(1, c.t / 0.35) * Math.min(1, (c.dur - c.t) / 0.5);
    return { pos: r.pos, look: r.look, fov: r.fov ?? 46, w: Math.max(0, w) };
  }

  // =========================================================================== chapter logic
  protected pending(tag: string) { let n = this.flags['pending_' + tag] ?? 0; for (const e of this.aliens) if (e.alive && e.tag === tag) n++; return n; }
  protected chapterLogic(dt: number) {
    const g = this.g, f = this.flags;
    if (this.ended) return;
    switch (this.chapter) {
      case 1: {
        const line = this.obj('line'); if (line) line.cur = this.soldiers.aliveCount;
        if (f.wave === 1 && this.ct > 9 && this.pending('w1') === 0 && !f.w1done) {
          f.w1done = 1; const o = this.obj('waves'); if (o) o.cur = 1;
          this.say('CHỈ HUY ARES', 'Đợt một bị đẩy lùi! Chưa xong đâu — thêm tàu đang tới!', '#9fe8ff');
          this.schedule(4, () => { f.wave = 2; this.dropship(LZ[0], ['drone', 'drone', 'raider', 'raider', 'lancer', 'drone'], 'w2'); this.dropship(LZ[1], ['drone', 'lancer', 'drone', 'raider', 'drone'], 'w2'); });
          this.schedule(9, () => { this.gunshipRun(new THREE.Vector3(-34, 0, 26), new THREE.Vector3(34, 0, 36)); const w = this.bf.structures.find((s) => s.id === 'watch0'); if (w) this.schedule(2.2, () => this.bf.destroy(w, new THREE.Vector3(1, 0, -0.3))); });
        }
        if (f.wave === 2 && this.pending('w2') === 0 && !f.w2done && this.ct > 16) {
          f.w2done = 1; const o = this.obj('waves'); if (o) o.cur = 2;
          this.say('TRINH SÁT', 'Một Sứ Giả Chỉ Huy đang dẫn quân! Hạ hắn, đội hình địch sẽ vỡ!', '#ffd27a');
          this.schedule(3, () => { f.wave = 3; this.dropship(LZ[2], ['bulwark', 'herald', 'bulwark', 'drone', 'drone'], 'w3'); this.dropship(LZ[3], ['drone', 'drone', 'brute', 'lancer'], 'w3'); this.dropship(LZ[4], ['raider', 'drone', 'lancer', 'drone'], 'w3'); audio.warHorn(); });
        }
        if (f.wave === 3 && this.pending('w3') === 0 && !f.w3done && this.ct > 22) {
          f.w3done = 1; const o = this.obj('waves'); if (o) { o.cur = 3; o.done = true; }
          g.banner = { text: 'TUYẾN ALPHA ĐỨNG VỮNG', sub: 'Đợt đổ bộ đầu tiên bị đánh bật', t: g.realTime };
          this.say('CHỈ HUY ARES', 'Làm tốt lắm! Nhưng nhìn kìa... chúng đang dựng thứ gì đó.', '#9fe8ff');
          this.schedule(5, () => this.startChapter(2));
        }
        if (this.soldiers.aliveCount === 0 && this.ct > 20 && !f.lineLost) { f.lineLost = 1; this.say('CHỈ HUY ARES', 'Tuyến Alpha... mất hết binh sĩ. Anh phải tự mình trụ vững!', '#ff8a8a'); }
        break;
      }
      case 2: {
        const o = this.obj('anchor');
        const levi = this.obj('levi');
        if (o && o.cur >= 3 && !f.allAnchors) { f.allAnchors = 1; o.done = true; this.say('CHỈ HUY ARES', 'Toàn bộ Neo Không Gian đã bị phá hủy!', '#9fe8ff'); }
        if (o?.done && levi?.done && !f.ch2done) { f.ch2done = 1; g.banner = { text: 'CỔNG TĂNG VIỆN ĐÃ ĐÓNG', sub: 'Nhưng một tướng lĩnh đang giáng lâm...', t: g.realTime }; this.schedule(5, () => this.startChapter(3)); }
        break;
      }
      case 3: { const o = this.obj('boss'); if (o?.done && !f.ch3done) { f.ch3done = 1; this.schedule(4, () => this.startChapter(4)); } break; }
      case 4: {
        const core = this.obj('core'); if (core) core.cur = Math.max(0, this.core.hp);
        const hold = this.obj('hold');
        if (hold && !hold.done) { hold.cur = Math.max(0, 150 - this.ct); if (hold.cur <= 0) { hold.done = true; this.say('CHỈ HUY ARES', 'Lá chắn đã nạp đầy! Giờ — hạ Nữ Hoàng của chúng!', '#9fe8ff'); } }
        if (this.core.hp <= 0) { this.lose('Lõi Lá Chắn đã bị phá hủy.'); break; }
        if (Math.random() < dt * 0.6 && this.core.hp < this.core.maxHp) this.bf.coreShield.scale.setScalar(0.95 + Math.random() * 0.1);
        const v = this.obj('vreya');
        if (hold?.done && v?.done && !f.ch4done) { f.ch4done = 1; g.banner = { text: 'LÁ CHẮN TOÀN VẸN', sub: 'Nhưng bầu trời đang tối sầm lại...', t: g.realTime }; this.schedule(5, () => this.startChapter(5)); }
        break;
      }
      case 5: {
        if (!f.assembled && (this.ct > 24 || (this.ct > 12 && g.player.hp < g.player.maxHp * 0.45))) {
          f.assembled = 1;
          g.slowmo(0.25, 2.2); this.setGrade(0x9aa0b0, 0.45);
          this.radio.push({ who: '???', text: '...Ngươi chưa bao giờ đơn độc.', t: g.realTime, col: '#ffffff' });
          audio.radio();
          g.player.hp = Math.max(g.player.hp, g.player.maxHp * 0.5);
          this.schedule(1.2, () => {
            this.assemble(false);
            audio.heroicChord(); this.heroic = 1;
            g.banner = { text: 'HỘI TỤ!', sub: 'Các anh hùng đã đến — PHẢN CÔNG!', t: g.realTime };
            this.setGrade(0x9fe8ff, 0.2);
            this.tactic = 'regroup'; this.tacticT = 6;
            this.wfx.portal(new THREE.Vector3(-16, 0, 40), 0, 4, 5, 0x7fe6ff); this.wfx.portal(new THREE.Vector3(16, 0, 40), 0, 4, 5, 0x7fe6ff);
            for (let i = 0; i < 18; i++) this.schedule(1 + i * 0.12, () => { const so = this.soldiers.add(new THREE.Vector3((i % 2 ? 16 : -16) + (Math.random() - 0.5) * 3, 0, 40)); if (so) so.home.set((Math.random() - 0.5) * 40, 0, 14 + Math.random() * 10); });
            this.schedule(3, () => { this.gunshipRun(new THREE.Vector3(-30, 0, -8), new THREE.Vector3(30, 0, -20), true); this.gunshipRun(new THREE.Vector3(30, 0, -30), new THREE.Vector3(-30, 0, -4), true); this.say('PHI ĐỘI CHIM ƯNG', 'Chim Ưng toàn đội — oanh tạc theo tọa độ!', '#7fe6ff'); });
            this.advance = true; this.bf.farIntensity = 2;
            this.objectives = [{ id: 'survive', text: 'Sống sót trước cơn bão', cur: 1, max: 1, kind: 'flag', done: true }, { id: 'gorrak', text: 'Đánh bại Cự Phá Gorrak', cur: this.bosses.some((b) => b.bid === 'gorrak') ? 0 : 1, max: 1, kind: 'flag', done: !this.bosses.some((b) => b.bid === 'gorrak') }, { id: 'morgrath', text: 'Đánh bại Đại Pháp Sư Morgrath', cur: this.bosses.some((b) => b.bid === 'morgrath') ? 0 : 1, max: 1, kind: 'flag', done: !this.bosses.some((b) => b.bid === 'morgrath') }, { id: 'kills', text: 'Đập tan đạo quân xâm lược', cur: 0, max: 40, kind: 'count' }];
            f.killBase = this.chapterKills;
            for (let k = 0; k < 6; k++) this.schedule(8 + k * 14, () => { if (!this.ended && this.chapter === 5) { this.dropship(LZ[k % LZ.length], ['drone', 'drone', 'lancer', k % 2 ? 'brute' : 'bulwark', 'raider'], 'x'); } });
          });
        }
        const kills = this.obj('kills');
        if (kills) { kills.cur = Math.min(kills.max, this.chapterKills - (f.killBase ?? 0)); if (kills.cur >= kills.max) kills.done = true; }
        // the invasion keeps pouring in until the kill objective is met
        if (f.assembled && kills && !kills.done && this.ct > (f.nextDrop ?? 0) && this.aliveAliens() < 16) {
          f.nextDrop = this.ct + 8;
          const pool: Species[][] = [['drone', 'drone', 'raider', 'lancer', 'drone'], ['bulwark', 'herald', 'drone', 'drone'], ['brute', 'drone', 'lancer', 'raider'], ['raider', 'raider', 'drone', 'lancer', 'drone']];
          this.dropship(LZ[Math.floor(Math.random() * LZ.length)], pool[Math.floor(Math.random() * pool.length)], 'x');
          if (Math.random() < 0.25 && this.canSpawn(1) && !this.aliens.some((e) => e.alive && e.sp === 'walker')) this.spawnBig('walker', new THREE.Vector3((Math.random() - 0.5) * 80, 0, -50));
        }
        if (this.allies.length === this.lineup?.length && this.objectives.length && this.objectives.every((o) => o.done) && !f.ch5done) { f.ch5done = 1; g.banner = { text: 'ĐẠO QUÂN XÂM LƯỢC TAN VỠ', sub: 'Tàu mẹ đang mở cửa khoang chỉ huy...', t: g.realTime }; this.schedule(5, () => this.startChapter(6)); }
        break;
      }
      case 6: break;
    }
  }
}
