import * as THREE from 'three';
import type { Game } from '../game';
import type { Player, Target } from '../player';
import { bindStoryBoss, releaseStoryBoss, setStoryBossSize } from '../storyBoss';
import { DC_CHAPTERS, DC_FINAL, PRES_PHASES, playableDCChapter, unlockDC } from './chapters';
import type { Enemy } from '../enemy';
import { FIGHTER_INFO, type CharId } from '../roster';
import { audio } from '../audio';
import { DuelAI } from '../ai';
import { WarFX, type Tele } from '../war/warFx';
import { B, glowMat, mergeBoxes, removeWarObject } from '../war/voxel';
import { DCMap, DC_R, ZONES, type ZoneId, type Prop } from './map';
import { Trooper, Squad, UNITS, type UType } from './units';
import { DCSfx } from './sfx';

const QUOTES = ["WE'RE GONNA WIN SO MUCH", 'NOBODY FIGHTS BETTER THAN ME', 'FAKE NEWS! TOTALLY FAKE!', 'LOW ENERGY HERO. SAD!', 'BIGGEST ARMY EVER. TREMENDOUS!', 'I HAVE THE BEST MISSILES', 'BUILD THE WALL — OF MISSILES', 'COVFEFE PROTOCOL ONLINE', 'MAKE ARENA GREAT AGAIN'];
const VI_QUOTES = ['Ta có những quả tên lửa tuyệt vời nhất. Đẹp lắm. Ai cũng nói vậy.', 'Ngươi à? Năng lượng thấp. Buồn thật.', 'Chưa ai từng thấy đội quân lớn như thế này. Chưa từng!', 'Tin giả! Tất cả đều là tin giả!', 'Chúng ta sẽ thắng nhiều đến mức phát chán vì chiến thắng.', 'Ta biết đánh nhau hơn bất kỳ ai. Hơn cả các tướng.', 'Một thỏa thuận tuyệt vời: ngươi đầu hàng, ta thắng.'];

export interface Obj { id: string; text: string; cur: number; max: number; kind: 'count' | 'bar' | 'timer' | 'flag'; done?: boolean; optional?: boolean; pos?: THREE.Vector3 }
export interface Radio { who: string; text: string; t: number; col: string }
type ShellKind = 'shell' | 'missile' | 'grenade' | 'flak' | 'icbm';
interface Shell { mesh: THREE.Object3D | null; from: THREE.Vector3; to: THREE.Vector3; t: number; flight: number; dmg: number; r: number; src: Enemy | null; kind: ShellKind; tele: Tele | null; arc: number }
interface Homing { mesh: THREE.Mesh; pos: THREE.Vector3; vel: THREE.Vector3; t: number; dmg: number; src: Enemy | null }
interface Craft { grp: THREE.Group; kind: 'heli' | 'jet' | 'gunship' | 'friendly'; t: number; dur: number; from: THREE.Vector3; to: THREE.Vector3; cargo: UType[]; squad: Squad | null; dropped: number; fired: number }
interface Pickup { mesh: THREE.Group; pos: THREE.Vector3; t: number }
interface Capture { pos: THREE.Vector3; prog: number; done: boolean; ring: THREE.Mesh; name: string }
interface Launch { grp: THREE.Group; t: number; y: number }
interface Cine { t: number; dur: number; fn: (t: number) => { pos: THREE.Vector3; look: THREE.Vector3; fov?: number } }

const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class DCCampaign {
  readonly kind = 'trump' as const;
  g: Game; map: DCMap; wfx: WarFX; sfx = new DCSfx();
  readonly hero: CharId;
  chapter = 1; ct = 0; flags: Record<string, number> = {};
  events: { t: number; fn: () => void }[] = [];
  objectives: Obj[] = []; radio: Radio[] = [];
  readonly allies: Player[] = [];
  bosses: Trooper[] = [];
  heroic = 0; bars = false; grade = { col: 0xffffff, amount: 0 };
  chapterKills = 0; defeat = ''; ended = false; won = false; cineLock = false; cine: Cine | null = null;
  president: Player | null = null; presPhase = 0; presFight = false; presScale = 1.3;
  alert: { text: string; sub: string; t: number } | null = null;
  countdown: { label: string; t: number; max: number } | null = null;
  supportCd = 0; supportOn = false; trk = { far: 0, hitsT: [] as number[] };
  meleeTokens = 0; squads: Squad[] = [];
  shells: Shell[] = []; homings: Homing[] = []; crafts: Craft[] = []; pickups: Pickup[] = []; caps: Capture[] = [];
  travel: ZoneId | null = null; location = ''; quote = QUOTES[0];
  private barrierCols = new Map<Trooper, { x: number; z: number; r: number }[]>();
  private craters: THREE.Object3D[] = [];
  private launches: Launch[] = [];
  private shelter: THREE.Mesh | null = null;
  private defeatDelay: number | null = null;
  private chapterStats: Game['stats'];
  private targets: Target[] = [];
  private targetSize = -1;
  private targetTime = -1;
  private restore: (() => void) | null = null;
  private sunOff = new THREE.Vector3(30, 60, 20);
  private directorT = 25; private squadT = 0; private ambientT = 4; private strikeT = 9; private rainT = 1;

  constructor(g: Game, private islandArt: THREE.Object3D[], private fighter: (id: CharId, mirror?: boolean) => Player) {
    this.g = g; this.hero = g.player.char;
    this.chapterStats = { ...g.stats };
    this.wfx = new WarFX(g.scene, g.fx);
    this.map = new DCMap(g.scene);
  }
  get locksInput() { return this.cineLock || this.ended || (this.won && this.chapter === DC_CHAPTERS.length); }
  foesOf(p: Player): Target[] | null {
    const boss = this.president;
    if (boss && p === boss) return this.presFight && this.g.player.alive ? [this.g.player] : [];
    if (!boss?.alive || !this.presFight) return null;
    const { time, enemies } = this.g;
    if (time !== this.targetTime || enemies.length !== this.targetSize) {
      this.targetTime = time; this.targetSize = enemies.length;
      this.targets = [...enemies, boss];
    }
    return this.targets;
  }
  onPoiseBreak(_p: Player) { /* the President uses guard and duel hitstun, not boss poise */ }
  get cover() { return this.map.cover; }
  units(): Trooper[] { return this.g.enemies.filter((e): e is Trooper => e instanceof Trooper); }
  aliveAliens() { let n = 0; for (const e of this.g.enemies) if (e.alive) n++; return n; }

  // =========================================================================== environment
  private enterEnv() {
    const { world, scene } = this.g;
    const fog = scene.fog as THREE.Fog;
    const colliders = world.colliders, limit = world.limit, onBlast = world.onBlast;
    const visible = this.islandArt.map(o => o.visible);
    const bg = world.fogColor.clone(), fogColor = fog.color.clone(), near = fog.near, far = fog.far;
    world.resetMood();
    const hemi = world.hemi.color.clone(), ground = world.hemi.groundColor.clone(), hemiPower = world.hemi.intensity;
    const sun = world.sun.color.clone(), sunPower = world.sun.intensity;
    const sunPos = world.sun.position.clone(), sunTarget = world.sun.target.position.clone();
    const lanterns = world.lanternLights.map(l => l.position.clone());
    this.sunOff.copy(sunPos).sub(sunTarget);
    const shadowCam = world.sun.shadow.camera as THREE.OrthographicCamera;
    const sc = { l: shadowCam.left, r: shadowCam.right, t: shadowCam.top, b: shadowCam.bottom, f: shadowCam.far };
    this.restore = () => {
      this.islandArt.forEach((o, i) => { o.visible = visible[i]; });
      world.colliders = colliders; world.limit = limit; world.onBlast = onBlast;
      world.fogColor.copy(bg); fog.color.copy(fogColor); fog.near = near; fog.far = far;
      world.hemi.color.copy(hemi); world.hemi.groundColor.copy(ground); world.hemi.intensity = hemiPower;
      world.sun.color.copy(sun); world.sun.intensity = sunPower;
      world.sun.position.copy(sunPos); world.sun.target.position.copy(sunTarget); world.sun.target.updateMatrixWorld();
      Object.assign(shadowCam, { left: sc.l, right: sc.r, top: sc.t, bottom: sc.b, far: sc.f }); shadowCam.updateProjectionMatrix();
      world.lanternLights.forEach((l, i) => l.position.copy(lanterns[i]));
      world.captureLighting(); world.resetMood();
    };
    world.lanternLights.forEach(l => l.position.y = -70);
    this.islandArt.forEach(o => { o.visible = false; });
    world.colliders = this.map.colliders; world.limit = DC_R;
    world.onBlast = (pos, range, power) => this.bfBlast(pos, Math.min(8, range * 0.5), power * 4);
    Object.assign(shadowCam, { left: -38, right: 38, top: 38, bottom: -38, far: 220 }); shadowCam.updateProjectionMatrix();
    this.mood(0);
  }
  private mood(n: number) {
    const { world, scene } = this.g, fog = scene.fog as THREE.Fog;
    const M = [
      { fog: 0x3a2a3a, hemi: 0xe0c0b0, gr: 0x2a2a3a, sun: 0xffb87a, si: 2.4, near: 60, far: 260 },
      { fog: 0x302838, hemi: 0xd0b8b0, gr: 0x262430, sun: 0xffa060, si: 2.2, near: 55, far: 250 },
      { fog: 0x3a3428, hemi: 0xd8c8a0, gr: 0x2a2a20, sun: 0xffc070, si: 2.3, near: 60, far: 260 },
      { fog: 0x1a1418, hemi: 0x9a8a90, gr: 0x1a1a22, sun: 0xff6a4a, si: 1.7, near: 40, far: 210 },
      { fog: 0x2a1218, hemi: 0xc89a8a, gr: 0x22141a, sun: 0xff8a4a, si: 2.2, near: 50, far: 240 },
    ][Math.max(0, Math.min(4, n))];
    world.fogColor.set(M.fog); fog.color.copy(world.fogColor); fog.near = M.near; fog.far = M.far;
    world.hemi.color.set(M.hemi); world.hemi.groundColor.set(M.gr); world.hemi.intensity = 1.05;
    world.sun.color.set(M.sun); world.sun.intensity = M.si;
    world.captureLighting();
  }

  dispose() {
    this.clearChapter();
    this.dropPresident();
    this.g.player.opp = null;
    this.g.player.reset();
    this.restore?.(); this.restore = null;
    this.map.dispose(); this.wfx.dispose();
  }
  private dropPresident() {
    if (this.president) releaseStoryBoss(this.g, this.president);
    this.president = null; this.presFight = false; this.presPhase = 0;
  }
  private clearChapter() {
    const g = this.g;
    for (const e of g.enemies) e.dispose(g.scene);
    g.enemies = [];
    this.clearArtillery();
    for (const p of this.pickups) removeWarObject(p.mesh);
    for (const c of this.caps) removeWarObject(c.ring);
    for (const cols of this.barrierCols.values()) for (const c of cols) { const i = this.map.colliders.indexOf(c); if (i >= 0) this.map.colliders.splice(i, 1); }
    this.barrierCols.clear();
    for (const c of this.craters) removeWarObject(c);
    this.craters = [];
    this.targets = []; this.targetSize = this.targetTime = -1;
    this.defeatDelay = null;
    this.shells = []; this.homings = []; this.crafts = []; this.pickups = []; this.caps = [];
    this.events.length = 0; this.bosses = []; this.squads = []; this.meleeTokens = 0;
    this.cine = null; this.cineLock = false; this.bars = false; this.alert = null; this.countdown = null; this.travel = null;
    this.wfx.reset(); this.map.beacon(null);
    g.enemyFreeze = false;
  }

  // =========================================================================== chapters
  start(chapter = 1) {
    this.enterEnv();
    this.wfx.quality = this.g.post.cinematic ? 1 : 0.5;
    this.beginChapter(playableDCChapter(chapter));
  }
  retry() { this.g.stats = { ...this.chapterStats }; this.beginChapter(this.chapter); }
  beginChapter(n: number) {
    const g = this.g, pl = g.player, ch = DC_CHAPTERS[n - 1];
    this.clearChapter(); this.dropPresident();
    g.resetWarCombat();
    this.chapterStats = { ...g.stats };
    this.chapter = n; this.ct = 0; this.flags = {}; this.objectives = []; this.radio = [];
    this.ended = false; this.won = false; this.defeat = ''; this.chapterKills = 0; this.heroic = n === 5 ? 1 : 0;
    this.supportOn = n >= 2; this.supportCd = 0; this.directorT = 22 + Math.random() * 8; this.strikeT = 9; this.rainT = 1;
    this.trk = { far: 0, hitsT: [] }; this.ambientT = 4; this.squadT = 0; this.quote = QUOTES[0];
    this.grade = { col: 0xffffff, amount: 0 };
    this.mood(n - 1);
    this.location = ZONES[ch.zone].name;
    pl.opp = null;
    pl.maxHp = Math.round(FIGHTER_INFO[this.hero].hp * 1.3);
    pl.setVisible(true);
    const starts: Record<number, [number, number, number]> = { 1: [0, 126, Math.PI], 2: [0, 86, Math.PI], 3: [-22, 19, -Math.PI / 2], 4: [50, -19, Math.PI / 2], 5: [0, 6, Math.PI] };
    const [sx, sz, sy] = starts[n];
    pl.reset(sx, sz, sy); pl.hp = pl.maxHp;
    this.map.reset(n === 1);
    g.camYaw = sy; g.camPitch = 0.48; g.camFocus.copy(pl.pos).setY(1.1);
    g.banner = { text: `CHƯƠNG ${ch.roman} — ${ch.name.toUpperCase()}`, sub: ch.sub, t: g.realTime };
    audio.gong();
    this.map.board.set('rally', 'MAKE ARENA GREAT AGAIN', 'MISSILE PRESIDENT · 4 MORE WARS');
    [this.ch1, this.ch2, this.ch3, this.ch4, this.ch5][n - 1].call(this);
  }
  private chapterWon() {
    if (this.won || this.ended || !this.g.player.alive) return;
    this.won = true;
    const g = this.g, n = this.chapter;
    unlockDC(n + 1);
    if (n >= DC_CHAPTERS.length) {
      this.bars = true; g.player.invulnT = Math.max(8, g.player.invulnT); g.slowmo(0.2, 2.4); g.flash(1); this.map.board.set('victory', 'MISSILE PRESIDENT ĐÃ BỊ HẠ', 'WASHINGTON ĐƯỢC GIẢI PHÓNG');
      for (let i = 0; i < 10; i++) this.later(0.4 + i * 0.35, () => this.firework(new THREE.Vector3(rnd(-30, 30), 0, rnd(-60, -20))));
      this.later(1.2, () => this.say('CHỈ HUY KHÁNG CHIẾN', 'Hắn gục rồi! Washington tự do! Chiến dịch hoàn tất!', '#9fe8ff'));
      this.later(5, () => { this.ended = true; g.setMode('victory'); g.input.exitLock(); });
      return;
    }
    const next = DC_CHAPTERS[n];
    g.banner = { text: `CHƯƠNG ${DC_CHAPTERS[n - 1].roman} HOÀN THÀNH`, sub: `Tiến tới ${ZONES[next.zone].name}`, t: g.realTime };
    audio.heroicChord?.(); g.player.hp = Math.min(g.player.maxHp, g.player.hp + g.player.maxHp * 0.5);
    this.later(2.5, () => {
      this.travel = next.zone;
      const c = ZONES[next.zone].c;
      this.map.beacon(c);
      this.objectives = [{ id: 'travel', text: `Tiến tới ${ZONES[next.zone].name} (chương ${next.roman})`, cur: 0, max: 1, kind: 'flag', pos: c.clone() }];
      this.say('CHỈ HUY KHÁNG CHIẾN', `Làm tốt lắm. Mục tiêu kế tiếp: ${ZONES[next.zone].name}. Theo cột sáng xanh!`, '#9fe8ff');
    });
  }

  // ---------------------------------------------------------------- I. RALLY
  private ch1() {
    const S = this.later.bind(this), m = this.map;
    m.board.set('speech', 'MAKE ARENA GREAT AGAIN', 'MÍT-TINH LỚN NHẤT LỊCH SỬ · CHƯA TỪNG CÓ');
    this.cinematic(6.2, t => { const k = t / 6.2; return { pos: new THREE.Vector3(Math.sin(k * 1.4 - 0.7) * 26, 22 - k * 12, 140 - k * 22), look: new THREE.Vector3(0, 6 - k * 3, 86 + k * 20), fov: 52 }; });
    this.sfx.crowd(1.2); S(0.4, () => this.sfx.chant()); S(1.3, () => this.sfx.speech(10)); S(2.6, () => this.sfx.chant()); S(3.4, () => this.sfx.speech(8));
    S(0.5, () => this.say('CHỈ HUY KHÁNG CHIẾN', 'Đây là mít-tinh của Missile President. Đằng sau sân khấu là cả một cỗ máy chiến tranh.', '#9fe8ff'));
    S(2.6, () => { m.board.set('speech', 'THEY SENT ONE HERO? SAD!', 'TRỰC TIẾP TỪ SÂN KHẤU'); this.presSay('Một người hùng? Chỉ một? Năng lượng thấp. Buồn thật!'); });
    S(4.6, () => { this.firework(new THREE.Vector3(-14, 0, 86)); this.firework(new THREE.Vector3(14, 0, 86)); });
    S(5.4, () => { this.sfx.alarm(); audio.siren(); m.panic = 1; m.board.set('alert', 'AN NINH BÁO ĐỘNG', 'CẬN VỆ · CHẶN KẺ XÂM NHẬP'); this.setAlert('BÁO ĐỘNG AN NINH', 'Đám đông giải tán — lực lượng cận vệ xuất kích'); });
    S(6.3, () => {
      this.objectives = [{ id: 'speakers', text: 'Phá hủy Tháp Loa Vận Động', cur: 0, max: 3, kind: 'count' }];
      for (const p of [[-18, 96], [18, 96], [0, 118]]) this.spawnUnit('speaker', new THREE.Vector3(p[0], 0, p[1]));
      this.squad(['guard', 'guard', 'guard', 'guard'], new THREE.Vector3(0, 0, 100), { tactic: 'assault' });
      this.squad(['guard', 'guard', 'agent'], new THREE.Vector3(-20, 0, 108), { tactic: 'flank' });
      this.squad(['pmc', 'pmc', 'pmc'], new THREE.Vector3(24, 0, 122), { tactic: 'ambush' });
      this.say('TRINH SÁT', 'Tháp loa đang kích động lực lượng của chúng — phá chúng đi!', '#ffd27a');
    });
    for (let k = 0; k < 6; k++) S(22 + k * 17, () => { if (this.flags.kane) return; this.heliDrop(new THREE.Vector3(rnd(-20, 20), 0, rnd(96, 120)), k % 2 ? ['pmc', 'guard', 'guard'] : ['guard', 'agent', 'guard']); });
  }
  private kaneEntrance() {
    this.flags.kane = 1;
    const p = new THREE.Vector3(0, 0, 90);
    this.cinematic(3, t => ({ pos: new THREE.Vector3(Math.sin(t) * 6, 4, 102 - t * 2), look: new THREE.Vector3(0, 2, 90), fov: 46 }), false);
    this.map.board.set('news', 'ĐẶC VỤ TRƯỞNG KANE NHẬN LỆNH TỔNG THỐNG', 'CẬN VỆ TỔNG THỐNG · KHÔNG AI ĐƯỢC QUA');
    this.later(0.6, () => {
      const k = this.spawnUnit('chief', p); this.bossIntro(k);
      this.squad(['guard', 'guard', 'guard', 'guard'], p.clone().add(_v.set(0, 0, 4)), { tactic: 'protect', vip: k });
      this.objectives.push({ id: 'boss', text: 'Hạ Đặc Vụ Trưởng Kane', cur: 0, max: 1, kind: 'flag' });
      this.bossSay(k, 'Mã Đỏ. Kẻ xâm nhập sẽ không chạm được tới Tổng thống.');
    });
  }

  // ---------------------------------------------------------------- II. AVENUE
  private ch2() {
    const S = this.later.bind(this);
    this.cinematic(4.4, t => { const k = t / 4.4; return { pos: new THREE.Vector3(10 - k * 10, 14 - k * 6, 96 - k * 6), look: new THREE.Vector3(0, 2, 60 - k * 10), fov: 50 }; });
    audio.siren();
    S(0.4, () => this.say('CHỈ HUY KHÁNG CHIẾN', 'Đại lộ Pennsylvania đã bị phong tỏa. Phá hàng rào an ninh để tiến lên!', '#9fe8ff'));
    S(2.4, () => this.say('KÊNH ĐỊCH', 'Tất cả các tổ: giữ hàng rào. Đoàn xe Tổng thống sắp đi qua!', '#ff8a8a'));
    S(4.5, () => {
      this.objectives = [{ id: 'barrier', text: 'Vượt hàng rào an ninh (phá rào)', cur: 0, max: 3, kind: 'count' }];
      for (const x of [-8, 0, 8]) this.spawnBarrier(new THREE.Vector3(x, 0, 66));
      this.squad(['agent', 'agent', 'rifle', 'rifle'], new THREE.Vector3(0, 0, 60), { tactic: 'hold' });
      this.squad(['mg'], new THREE.Vector3(0, 0, 54), { tactic: 'hold' });
      this.squad(['rifle', 'rifle', 'rifle'], new THREE.Vector3(-9, 0, 48), { tactic: 'assault' });
      this.squad(['pmc', 'pmc'], new THREE.Vector3(11, 0, 74), { tactic: 'ambush' });
      const l = this.spawnUnit('launcher', new THREE.Vector3(0, 0, 18)); l.alertNow('see');
      this.setAlert('ĐƯỜNG PHỐ BỊ PHONG TỎA', 'Xe phóng tên lửa đang khai hỏa từ cuối đại lộ');
    });
    S(20, () => this.droneSwarm(new THREE.Vector3(0, 0, 60), 3));
    S(36, () => this.jets());
  }
  private convoy() {
    this.flags.convoy = 1;
    this.sfx.alarm(); audio.siren();
    this.setAlert('ĐOÀN XE TỔNG THỐNG!', 'The Beast cùng xe hộ tống tiến vào đại lộ');
    this.map.board.set('news', 'ĐOÀN XE TỔNG THỐNG ĐANG DI CHUYỂN', 'THE BEAST · HỘ TỐNG THIẾT GIÁP · ĐƯỜNG ĐÃ PHONG TỎA');
    this.cinematic(3.2, t => ({ pos: new THREE.Vector3(9, 6, 34 + t * 2), look: new THREE.Vector3(0, 1, 14 + t * 6), fov: 48 }), false);
    const path = [new THREE.Vector3(0, 0, 10), new THREE.Vector3(0, 0, 30), new THREE.Vector3(2, 0, 46)];
    const mk = (ut: UType, z: number) => { const u = this.spawnUnit(ut, new THREE.Vector3(0, 0, z)); u.path = path.map(p => p.clone()); u.yaw = 0; u.alertNow('squad'); return u; };
    mk('apc', -4); const limo = mk('limo', -14); mk('apc', -24);
    const sq = this.squad(['guard', 'guard', 'guard', 'agent'], new THREE.Vector3(0, 0, -6), { tactic: 'protect', vip: limo });
    sq.members.forEach(m => m.alertNow('squad'));
    this.objectives.push({ id: 'convoy', text: 'Phá vỡ đoàn xe hộ tống · The Beast', cur: limo.hp, max: limo.maxHp, kind: 'bar' });
    this.flags.limoHp = limo.maxHp;
    this.later(2, () => this.say('TRINH SÁT', 'Chiếc limousine bọc thép — đánh vào nó, lính cận vệ sẽ tràn ra!', '#ffd27a'));
  }
  private generalEntrance() {
    this.flags.general = 1;
    const p = new THREE.Vector3(0, 0, 8);
    this.cinematic(3, t => ({ pos: new THREE.Vector3(6 - t * 2, 5, 22), look: new THREE.Vector3(0, 2.5, 8), fov: 46 }), false);
    audio.warHorn?.(); this.map.board.set('news', 'TƯỚNG BULLDOG TIẾP QUẢN ĐẠI LỘ', 'THIẾT GIÁP · PHÁO BINH · TÊN LỬA CƠ ĐỘNG');
    this.later(0.5, () => {
      const b = this.spawnUnit('general', p); this.bossIntro(b);
      this.spawnUnit('launcher', new THREE.Vector3(-8, 0, 0)).alertNow('see');
      this.objectives.push({ id: 'boss', text: 'Hạ Tướng Thiết Giáp Bulldog', cur: 0, max: 1, kind: 'flag' });
      this.bossSay(b, 'Một tên lính lạc đường? Pháo binh, dọn đại lộ cho ta!');
    });
  }

  // ---------------------------------------------------------------- III. BASE
  private ch3() {
    const S = this.later.bind(this);
    this.cinematic(4.6, t => { const k = t / 4.6; return { pos: new THREE.Vector3(-40 - k * 30, 26 - k * 12, 50 - k * 20), look: new THREE.Vector3(-84, 0, 8), fov: 52 }; });
    S(0.4, () => this.say('CHỈ HUY KHÁNG CHIẾN', 'Căn cứ Liberty điều phối toàn bộ phòng không của Washington. Chiếm các vị trí và hạ pháo phòng không!', '#9fe8ff'));
    S(4.7, () => {
      this.objectives = [{ id: 'caps', text: 'Chiếm vị trí quân sự', cur: 0, max: 3, kind: 'count' }, { id: 'aa', text: 'Phá hủy pháo phòng không', cur: 0, max: 3, kind: 'count' }];
      const names = ['ALPHA', 'BRAVO', 'CHARLIE'];
      [[-84, 18], [-78, -4], [-96, 8]].forEach((p, i) => this.addCapture(new THREE.Vector3(p[0], 0, p[1]), names[i]));
      for (const p of [[-62, -22], [-116, 10], [-58, 34]]) this.spawnUnit('aa', new THREE.Vector3(p[0], 0, p[1]));
      this.squad(['rifle', 'rifle', 'rifle'], new THREE.Vector3(-84, 0, 18), { tactic: 'hold' });
      this.squad(['rifle', 'mg', 'rifle'], new THREE.Vector3(-78, 0, -4), { tactic: 'hold' });
      this.squad(['agent', 'rifle', 'rifle'], new THREE.Vector3(-96, 0, 8), { tactic: 'hold' });
      this.squad(['pmc', 'pmc', 'pmc'], new THREE.Vector3(-60, 0, -10), { tactic: 'ambush' });
      const apc = this.spawnUnit('apc', new THREE.Vector3(-70, 0, 2));
      apc.path = [new THREE.Vector3(-70, 0, 2), new THREE.Vector3(-88, 0, -16), new THREE.Vector3(-110, 0, 0), new THREE.Vector3(-88, 0, 36)];
    });
    S(28, () => this.gunship());
    S(52, () => this.jets());
    S(70, () => this.droneSwarm(new THREE.Vector3(-84, 0, 8), 4));
  }
  private aegisEntrance() {
    this.flags.aegis = 1;
    const p = new THREE.Vector3(-84, 0, 6);
    this.cinematic(3.2, t => ({ pos: new THREE.Vector3(-74, 7 - t, 20), look: new THREE.Vector3(-84, 2, 6), fov: 48 }), false);
    this.map.board.set('news', 'HỆ THỐNG AEGIS TRỰC TUYẾN', 'LÁ CHẮN TÊN LỬA · ĐÁNH CHẶN TỰ ĐỘNG');
    this.later(0.6, () => {
      const b = this.spawnUnit('aegis', p); this.bossIntro(b);
      this.pylons(p);
      this.objectives.push({ id: 'boss', text: 'Hạ Chỉ Huy Lá Chắn Aegis (phá trụ để xuyên khiên)', cur: 0, max: 1, kind: 'flag' });
      this.bossSay(b, 'Lá chắn Aegis chưa từng bị xuyên thủng. Ngươi cũng vậy thôi.');
    });
  }
  private pylons(c: THREE.Vector3) {
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.4; this.spawnUnit('pylon', new THREE.Vector3(c.x + Math.cos(a) * 11, 0, c.z + Math.sin(a) * 11)); }
    this.say('KỸ SƯ HACKER', 'Ba trụ lá chắn đang cấp năng lượng cho khiên của hắn. Phá trụ trước!', '#b8ff9a');
  }

  // ---------------------------------------------------------------- IV. BUNKER
  private ch4() {
    const S = this.later.bind(this);
    this.cinematic(4.4, t => { const k = t / 4.4; return { pos: new THREE.Vector3(48 + k * 6, 10 - k * 4, -6 - k * 8), look: new THREE.Vector3(70 + k * 10, 1, -20), fov: 50 }; });
    this.sfx.alarm();
    S(0.4, () => this.say('KỸ SƯ HACKER', 'Cửa chống nổ mở rồi. Bên dưới là tổ hợp phóng ICBM — hai hầm đang đếm ngược!', '#b8ff9a'));
    S(4.5, () => {
      this.objectives = [{ id: 'consoles', text: 'Phá hủy trạm điều khiển (tắt khiên hầm phóng)', cur: 0, max: 4, kind: 'count' }, { id: 'silos', text: 'Ngăn chặn phóng tên lửa: phá hầm phóng', cur: 0, max: 2, kind: 'count' }];
      for (const p of [[86, -42], [86, -2], [68, -24], [104, -16]]) this.spawnUnit('console', new THREE.Vector3(p[0], 0, p[1]));
      const a = this.spawnUnit('silo', new THREE.Vector3(74, 0, -36)); a.mech.count = 55;
      const b = this.spawnUnit('silo', new THREE.Vector3(98, 0, -8)); b.mech.count = 80;
      this.squad(['agent', 'agent', 'rifle'], new THREE.Vector3(74, 0, -18), { tactic: 'hold' });
      this.squad(['rifle', 'mg', 'rifle'], new THREE.Vector3(96, 0, -30), { tactic: 'hold' });
      this.squad(['pmc', 'pmc', 'pmc'], new THREE.Vector3(104, 0, 2), { tactic: 'ambush' });
      this.squad(['drone', 'drone'], new THREE.Vector3(86, 0, -12), { tactic: 'assault' });
      this.map.board.set('alert', 'CHUỖI PHÓNG ĐÃ KÍCH HOẠT', 'TỔ HỢP CHIẾN LƯỢC · ĐẾM NGƯỢC');
    });
    for (let k = 0; k < 5; k++) S(30 + k * 24, () => { if (!this.flags.operator) this.reinforceFromDoor(k % 2 ? ['agent', 'rifle', 'rifle'] : ['pmc', 'pmc', 'guard']); });
  }
  private operatorEntrance() {
    this.flags.operator = 1;
    const p = new THREE.Vector3(86, 0, -14);
    this.map.board.set('news', 'NGƯỜI ĐIỀU HÀNH NẮM QUYỀN TỔ HỢP', 'MÃ PHÓNG · LƯỚI TÊN LỬA · ĐẾM NGƯỢC');
    this.wfx.portal(p.clone(), 0, 2, 1.2, 0x50ff8a); audio.zap();
    this.later(0.5, () => {
      const b = this.spawnUnit('operator', p); this.bossIntro(b);
      this.objectives.push({ id: 'boss', text: 'Hạ Người Điều Hành Silo', cur: 0, max: 1, kind: 'flag' });
      this.bossSay(b, 'Ngươi phá hầm phóng? Ta vẫn còn cả bầu trời đầy tên lửa.');
    });
  }

  // ---------------------------------------------------------------- V. WHITE HOUSE — MISSILE PRESIDENT
  private ch5() {
    const S = this.later.bind(this), g = this.g, m = this.map;
    const boss = this.fighter('missile', this.hero === 'missile');
    this.president = boss;
    boss.maxHp = Math.round(FIGHTER_INFO.missile.hp * 4.6);
    boss.reset(0, -44, 0); boss.hp = boss.maxHp; boss.setVisible(true);
    boss.invulnT = 8; boss.update(0);
    this.presScale = 1.3; this.applyPresScale(); boss.dmgOut = 1.15; boss.reachMul = 1.12;
    m.board.set('speech', 'NOBODY FIGHTS BETTER THAN ME', 'TRỰC TIẾP · NHÀ TRẮNG');
    this.sfx.fanfare(); this.sfx.crowd(0.8);
    this.cinematic(7.2, t => {
      const k = t / 7.2;
      if (k < 0.55) return { pos: new THREE.Vector3(Math.sin(k * 3) * 18, 18 - k * 14, 0 - k * 20), look: new THREE.Vector3(0, 6, -50), fov: 50 };
      const q = (k - 0.55) / 0.45;
      return { pos: new THREE.Vector3(3 - q * 2, 3.2, -36 + q * 2), look: new THREE.Vector3(0, 2.4, -44), fov: 40 - q * 6 };
    });
    for (let i = 0; i < 6; i++) S(0.6 + i * 0.5, () => this.firework(new THREE.Vector3(rnd(-24, 24), 0, rnd(-60, -50))));
    S(0.5, () => this.say('CHỈ HUY KHÁNG CHIẾN', 'Nhà Trắng. Hắn đang ở đó — Missile President. Đây là trận cuối cùng.', '#9fe8ff'));
    S(3.0, () => { this.sfx.speech(12); this.presSay('Nhìn xem ai đến kìa. Ta có quân đội lớn nhất, tên lửa đẹp nhất. Còn ngươi? Chẳng có gì!'); });
    S(5.4, () => { this.sfx.chant(); this.presSay('Sắc lệnh Tổng Tư Lệnh: tiêu diệt kẻ xâm nhập. Ngay bây giờ!'); boss.yaw = 0; });
    S(7.3, () => this.beginPresidentFight());
  }
  private beginPresidentFight() {
    const g = this.g, boss = this.president!;
    boss.invulnT = 0; boss.ai = new DuelAI(g, boss, g.player, 3);
    bindStoryBoss(g, boss);
    boss.calmT = 0; this.presFight = true; this.presPhase = 0;
    this.objectives = [{ id: 'president', text: `Đánh bại ${DC_FINAL.name}`, cur: boss.hp, max: boss.maxHp, kind: 'bar' }];
    g.callout(DC_FINAL.name.toUpperCase(), `${DC_FINAL.title} · AI Huyền Thoại`, 'ult');
    this.setAlert(PRES_PHASES[0].toUpperCase(), 'Giai đoạn I · Missile President trực tiếp tham chiến');
    const sq = this.squad(['guard', 'guard', 'guard', 'agent'], new THREE.Vector3(0, 0, -36), { tactic: 'protect', vip: boss });
    sq.members.forEach(u => u.alertNow('squad'));
    audio.warHorn?.();
  }
  private presidentPhase(ph: number) {
    const g = this.g, boss = this.president!, m = this.map;
    this.presPhase = ph;
    this.setAlert(PRES_PHASES[ph].toUpperCase(), `Giai đoạn ${['I', 'II', 'III', 'IV'][ph]} · ${DC_FINAL.title}`);
    g.flash(0.6); g.shake(0.8); audio.doom?.();
    if (ph === 1) {
      boss.dmgOut = 1.3; this.sfx.alarm(); audio.siren();
      m.board.set('news', 'PHÒNG THỦ CHIẾN LƯỢC KÍCH HOẠT', 'TÊN LỬA · PHÒNG KHÔNG · MẬT VỤ TIẾP VIỆN');
      this.presSay('Kích hoạt phòng thủ chiến lược! Bắn hết! Bắn những quả đẹp nhất!');
      for (const x of [-20, 20]) this.spawnUnit('aa', new THREE.Vector3(x, 0, -44)).alertNow('see');
      this.reinforceGate(['agent', 'agent', 'rifle', 'rifle']);
      this.strikeT = 4;
    } else if (ph === 2) {
      boss.dmgOut = 1.45; this.sfx.alarm();
      m.board.set('alert', 'MÃ HẠT NHÂN ĐÃ MỞ', 'PHÁ 2 TRẠM HỦY PHÓNG · HOẶC TRÚ ẨN Ở ĐÀI PHUN NƯỚC'); m.board.count = 40;
      this.presSay('Chiếc vali hạt nhân. Ngươi có biết ta có bao nhiêu nút bấm không? Rất nhiều nút!');
      for (const x of [-16, 16]) this.spawnUnit('console', new THREE.Vector3(x, 0, -24)).alertNow('see');
      this.objectives.push({ id: 'override', text: 'Phá trạm hủy phóng trước khi đếm ngược kết thúc', cur: 0, max: 2, kind: 'count' });
      this.countdown = { label: 'TÊN LỬA HẠT NHÂN', t: 40, max: 40 };
      this.say('KỸ SƯ HACKER', 'Hắn mở vali hạt nhân! Phá 2 trạm hủy phóng — không kịp thì chạy vào vòng an toàn quanh đài phun nước!', '#b8ff9a');
    } else if (ph === 3) {
      boss.dmgOut = 1.6; this.presScale = 1.45; this.applyPresScale(); this.heroic = 1;
      if (!this.countdown && !this.shelter) m.board.set('fired', '');
      this.sfx.speech(10);
      this.presSay('Ta KHÔNG BAO GIỜ đầu hàng. Không bao giờ! Ngươi bị SA THẢI!');
      this.droneSwarm(boss.pos.clone(), 4); this.rainT = 1;
      this.grade = { col: 0xffb030, amount: 0.25 };
    }
  }
  onFighterDown(p: Player) {
    if (p !== this.president || this.ended || this.won) return;
    const g = this.g;
    g.player.opp = null; this.presFight = false;
    const objective = this.obj('president'); if (objective) { objective.cur = 0; objective.done = true; }
    this.countdown = null; this.events.length = 0;
    this.clearArtillery();
    g.callout('MISSILE PRESIDENT GỤC NGÃ', 'Phát sóng kết thúc', 'ult');
    this.presSay('Chuyện này... không công bằng... Ta sẽ kiện...');
    this.wfx.explosion(p.pos.clone().setY(1.5), 2.6, 0xffc040, { fire: 20 });
    for (const e of this.units()) if (e.alive) this.later(Math.random() * 1.5, () => { if (e.alive) e.takeHit({ dmg: 99999, kb: 6, up: 6, react: 'launch', dir: _v.set(e.pos.x - p.pos.x, 0, e.pos.z - p.pos.z).normalize().clone() }, g); });
    this.chapterWon();
  }
  private applyPresScale() {
    const b = this.president; if (!b) return;
    setStoryBossSize(b, this.presScale);
  }
  private updatePresident(dt: number) {
    const b = this.president, g = this.g;
    if (!b) return;
    if (b.root.scale.x !== this.presScale) this.applyPresScale();
    if (!this.presFight) return; // Game updates the boss exactly once through its bot slot.
    const o = this.objectives.find(x => x.id === 'president'); if (o) o.cur = Math.max(0, b.hp);
    const k = b.hp / b.maxHp;
    const want = k < 0.25 ? 3 : k < 0.5 ? 2 : k < 0.75 ? 1 : 0;
    if (want > this.presPhase) for (let p = this.presPhase + 1; p <= want; p++) this.presidentPhase(p);
    // read the player: distance pressure feeds the strategic weapons
    const far = b.distTo(g.player) > 10 ? 1 : 0;
    this.trk.far += (far - this.trk.far) * Math.min(1, dt * 0.3);
    if (this.presPhase >= 1) {
      this.strikeT -= dt;
      if (this.strikeT <= 0) {
        this.strikeT = (this.presPhase >= 3 ? 6 : 9) - this.trk.far * 2;
        const n = 3 + this.presPhase + Math.round(this.trk.far * 2);
        for (let i = 0; i < n; i++) this.later(i * 0.15, () => { const to = this.lead(g.player, 1.6).add(_v.set(rnd(-6, 6), 0, rnd(-6, 6))); this.shell(new THREE.Vector3(to.x + 20, 50, to.z + 30), to, { kind: 'missile', dmg: 16, r: 2.6, flight: 1.6, src: null }); });
        if (Math.random() < 0.4) this.presSay(VI_QUOTES[Math.floor(Math.random() * VI_QUOTES.length)]);
      }
    }
    if (this.presPhase >= 3) {
      this.rainT -= dt;
      if (this.rainT <= 0) { this.rainT = 1.1; const a = Math.random() * Math.PI * 2, r = rnd(14, 22); const to = new THREE.Vector3(b.pos.x + Math.cos(a) * r, 0, b.pos.z + Math.sin(a) * r); this.shell(new THREE.Vector3(to.x, 45, to.z - 20), to, { kind: 'missile', dmg: 18, r: 3, flight: 1.4, src: null }); }
    }
    if (this.countdown) {
      this.countdown.t -= dt; this.map.board.count = this.countdown.t;
      if (this.countdown.t <= 0) { this.countdown = null; this.nuclearStrike(); }
    }
  }
  private nuclearStrike() {
    const g = this.g, safe = new THREE.Vector3(0, 0, -34);
    this.setAlert('TẤN CÔNG HẠT NHÂN CHIẾN LƯỢC', 'Vào vòng an toàn quanh đài phun nước — NGAY!');
    this.objectives = this.objectives.filter(o => o.id !== 'override');
    this.objectives.push({ id: 'shelter', text: 'Trú ẩn trong vòng xanh quanh đài phun nước', cur: 0, max: 1, kind: 'flag', pos: safe });
    this.map.board.set('fired', '');
    this.sfx.alarm(); audio.siren();
    const shelter = new THREE.Mesh(new THREE.RingGeometry(3.8, 6.2, 32), new THREE.MeshBasicMaterial({ color: 0x50ff8a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    shelter.rotation.x = -Math.PI / 2; shelter.position.set(0, 0.08, -34); this.map.root.add(shelter); this.shelter = shelter;
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = 12 + (i % 3) * 6; this.wfx.telegraph(new THREE.Vector3(Math.cos(a) * r, 0.05, -34 + Math.sin(a) * r), 7, 4.2, 0xff2a2a); }
    this.later(4.2, () => {
      removeWarObject(shelter); this.shelter = null;
      this.objectives = this.objectives.filter(o => o.id !== 'shelter');
      this.sfx.nukeRumble(); g.flash(1); g.shake(2); this.g.post.impactFrame(0.2, 0xffffff);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = 10 + Math.random() * 16; const p = new THREE.Vector3(Math.cos(a) * r, 0, -34 + Math.sin(a) * r); this.later(i * 0.05, () => { this.wfx.explosion(p.clone().setY(1), 3.2, 0xff7a2a, { fire: 20, scorch: true }); this.crater(p, 3.5); }); }
      const pl = g.player, d = Math.hypot(pl.pos.x - safe.x, pl.pos.z - safe.z);
      if (d > 6.4 && pl.alive) { pl.invulnT = 0; pl.takeHit(Math.round(pl.maxHp * 0.45), _v.set(pl.pos.x - safe.x, 0, pl.pos.z - safe.z).normalize().clone(), true); this.say('KỸ SƯ HACKER', 'Trúng đòn hạt nhân! Còn sống không?!', '#b8ff9a'); }
      else this.say('KỸ SƯ HACKER', 'Trú ẩn thành công! Phản công đi!', '#b8ff9a');
      this.map.blast(new THREE.Vector3(0, 0, -34), 30, 400, p => this.onPropBreak(p));
      this.map.board.set('fired', '');
    });
  }

  // =========================================================================== spawning
  hpScale(ut: UType) { return UNITS[ut].role === 'boss' ? 1 : UNITS[ut].role === 'static' ? 1 : 1 + (this.chapter - 1) * 0.1; }
  dmgScale() { return 1 + (this.chapter - 1) * 0.09; }
  cdScale() { return 1; }
  maxMelee() { return this.chapter >= 3 ? 4 : 3; }
  bossShield(t: Trooper): number {
    if (t.ut === 'silo') return this.units().some(u => u.ut === 'console' && u.alive) ? 1 : 0;
    if (t.ut === 'aegis') return this.units().some(u => u.ut === 'pylon' && u.alive) ? 0.85 : 0;
    if (t.ut === 'operator') return Math.min(0.5, this.units().filter(u => u.ut === 'console' && u.alive).length * 0.2);
    return 0;
  }
  bossPos() { const b = this.bosses.find(x => x.alive); return b ? b.pos.clone().setY(2) : new THREE.Vector3(); }
  consoleSpots() { return [new THREE.Vector3(86, 0, -42), new THREE.Vector3(86, 0, -2), new THREE.Vector3(68, 0, -24), new THREE.Vector3(104, 0, -16)]; }
  spawnUnit(ut: UType, pos: THREE.Vector3, sq?: Squad) {
    const u = new Trooper(ut, this, pos.clone());
    u.yaw = Math.atan2(this.g.player.pos.x - pos.x, this.g.player.pos.z - pos.z);
    this.g.addEnemy(u);
    if (sq) { u.squad = sq; sq.members.push(u); sq.size0++; u.slot = sq.members.length * 1.3 + sq.id; }
    if (u.isBoss) this.bosses.push(u);
    return u;
  }
  squad(types: UType[], at: THREE.Vector3, o: { tactic?: Squad['tactic']; vip?: Pick<Target, 'pos' | 'alive'> } = {}) {
    const sq = new Squad(at.clone());
    sq.tactic = o.tactic ?? 'hold'; sq.vip = o.vip ?? null;
    this.squads.push(sq);
    types.forEach((t, i) => {
      const a = i / types.length * Math.PI * 2, p = at.clone().add(_v.set(Math.cos(a) * 2, 0, Math.sin(a) * 2));
      this.g.world.collide(p, 0.5);
      const u = this.spawnUnit(t, p, sq);
      if (sq.tactic === 'ambush') u.ambusher = true;
    });
    return sq;
  }
  private spawnBarrier(p: THREE.Vector3) {
    const b = this.spawnUnit('barrier', p); b.yaw = 0;
    const cols = [-3.2, -1.6, 0, 1.6, 3.2].map(dx => ({ x: p.x + dx, z: p.z, r: 0.9 }));
    cols.forEach(c => this.map.colliders.push(c)); this.barrierCols.set(b, cols);
  }
  alertSquad(sq: Squad, by: Trooper, why: 'hit' | 'see' | 'squad') {
    if (sq.alert) return;
    sq.alert = true; sq.alertT = this.ct;
    for (const m of sq.members) { m.alerted = true; m.ambusher = false; }
    if (sq.tactic === 'ambush') { sq.tactic = 'flank'; this.say('TRINH SÁT', 'PHỤC KÍCH! Chúng nấp sẵn — coi chừng sườn!', '#ffd27a'); }
    else if (sq.tactic === 'hold') sq.tactic = 'assault';
    if (why !== 'squad' && Math.random() < 0.6) this.radioBark(by.label, ['Phát hiện mục tiêu!', 'Liên lạc! Khai hỏa!', 'Kẻ xâm nhập ở đây!', 'Bao vây nó!'][Math.floor(Math.random() * 4)]);
  }
  radioBark(who: string, text: string) { if (this.ct - (this.flags.bark ?? -9) < 2.5) return; this.flags.bark = this.ct; this.say(`KÊNH ĐỊCH · ${who}`, text, '#ff8a8a'); }
  pathDone(u: Trooper) { if (u.ut === 'limo') { this.setAlert('ĐOÀN XE BỊ CHẶN', 'The Beast mắc kẹt giữa đại lộ!'); } }
  spillGuards(limo: Trooper) {
    this.radioBark('CẬN VỆ', 'Xe bị trúng đạn! Bảo vệ Tổng thống — xuống xe!');
    const sq = this.squad(['guard', 'guard', 'agent', 'guard'], limo.pos.clone().add(_v.set(2.5, 0, 0)), { tactic: 'protect', vip: limo });
    sq.members.forEach(m => m.alertNow('squad'));
  }
  bossIntro(b: Trooper) {
    this.g.callout(b.label.toUpperCase(), b.title, 'ult');
    this.wfx.explosion(b.pos.clone().setY(0.5), 1.6, 0xffc040, {}); this.shakeAt(b.pos, 0.8); audio.warHorn?.();
    b.alertNow('see');
  }
  bossPhase(b: Trooper, ph: number) {
    const g = this.g;
    g.callout(`${b.label.toUpperCase()}`, ph === 2 ? 'NỔI GIẬN — tốc độ và hỏa lực tăng' : 'Chuyển giai đoạn', 'break');
    if (b.ut === 'chief') { this.bossSay(b, 'MÃ ĐỎ! Tất cả cận vệ — vây nó lại!'); const sq = this.squad(['guard', 'guard', 'guard', 'pmc'], b.pos.clone().add(_v.set(4, 0, 4)), { tactic: 'assault' }); sq.members.forEach(m => m.alertNow('squad')); }
    if (b.ut === 'general') { this.bossSay(b, 'Thiết giáp, tiến lên! Nghiền nát nó!'); this.spawnUnit('apc', b.pos.clone().add(_v.set(-10, 0, -10))).alertNow('see'); }
    if (b.ut === 'aegis') { this.bossSay(b, 'Tái triển khai lá chắn!'); if (!this.units().some(u => u.ut === 'pylon' && u.alive)) this.pylons(b.pos.clone()); }
    if (b.ut === 'operator') { this.bossSay(b, 'Khởi động lại hệ thống điều khiển!'); for (const p of this.consoleSpots().slice(0, 2)) this.spawnUnit('console', p).alertNow('see'); this.droneSwarm(b.pos.clone(), 3); }
  }
  heliDrop(at: THREE.Vector3, cargo: UType[], sq?: Squad) {
    if (this.aliveAliens() > 28) return;
    const grp = this.mkHeli(false), from = at.clone().add(_v.set(rnd(-60, 60), 26, 70));
    grp.position.copy(from); this.map.root.add(grp);
    const squad = sq ?? new Squad(at.clone()); if (!sq) { squad.tactic = 'assault'; this.squads.push(squad); }
    this.crafts.push({ grp, kind: 'heli', t: 0, dur: 9, from, to: at.clone().setY(9), cargo: [...cargo], squad, dropped: 0, fired: 0 });
    this.sfx.rotor();
    this.radioBark('CHỈ HUY', 'Trực thăng chở quân tiếp viện đang tới!');
  }
  private reinforceFromDoor(types: UType[]) {
    const sq = this.squad(types, new THREE.Vector3(56, 0, -19), { tactic: 'assault' });
    sq.members.forEach(m => m.alertNow('squad'));
    this.radioBark('CHỈ HUY', 'Quân tiếp viện qua cửa chống nổ!');
  }
  private reinforceGate(types: UType[]) {
    const sq = this.squad(types, new THREE.Vector3(0, 0, -8), { tactic: 'flank' });
    sq.members.forEach(m => m.alertNow('squad'));
  }
  private droneSwarm(at: THREE.Vector3, n: number) {
    const sq = new Squad(at.clone()); sq.tactic = 'assault'; this.squads.push(sq);
    for (let i = 0; i < n; i++) { const u = this.spawnUnit('drone', at.clone().add(_v.set(rnd(-14, 14), 0, rnd(-14, 14))), sq); u.pos.y = 12; u.alertNow('squad'); }
    this.radioBark('CHỈ HUY', 'Phi đội drone xuất kích!'); audio.zap();
  }
  private jets() {
    const pl = this.g.player.pos, dir = _v.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize().clone();
    const a = pl.clone().addScaledVector(dir, -80).setY(30), b = pl.clone().addScaledVector(dir, 80).setY(30);
    this.setAlert('KHÔNG KÍCH!', 'Chiến đấu cơ ném bom rải thảm — tránh vùng đỏ');
    for (let k = 0; k < 2; k++) {
      const grp = this.mkJet(); const off = _w.set(-dir.z, 0, dir.x).multiplyScalar(k ? 4 : -4);
      const from = a.clone().add(off), to = b.clone().add(off); grp.position.copy(from); this.map.root.add(grp);
      this.crafts.push({ grp, kind: 'jet', t: 0, dur: 3.2, from, to, cargo: [], squad: null, dropped: 0, fired: 0 });
    }
    for (let i = 0; i < 9; i++) { const p = pl.clone().addScaledVector(dir, -14 + i * 3.5).add(_w.set(rnd(-2, 2), 0, rnd(-2, 2))); p.y = 0; this.later(0.3 + i * 0.1, () => this.shell(p.clone().setY(25), p, { kind: 'shell', dmg: 18, r: 3, flight: 1.3, src: null })); }
    this.sfx.jet();
  }
  private gunship() {
    const pl = this.g.player.pos, dir = _v.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize().clone();
    const grp = this.mkHeli(true), from = pl.clone().addScaledVector(dir, -60).setY(12), to = pl.clone().addScaledVector(dir, 60).setY(12);
    grp.position.copy(from); this.map.root.add(grp);
    this.crafts.push({ grp, kind: 'gunship', t: 0, dur: 6, from, to, cargo: [], squad: null, dropped: 0, fired: 0 });
    this.wfx.lineTele(pl.clone().addScaledVector(dir, -18).setY(0.05), dir, 36, 3, 1.6, 0xff3030);
    this.setAlert('TRỰC THĂNG VŨ TRANG', 'Đường càn quét — né khỏi vệt đỏ'); this.sfx.rotor();
  }
  callSupport() {
    const g = this.g;
    if (!this.supportOn || this.supportCd > 0 || g.mode !== 'play' || this.locksInput || !g.player.alive) return;
    let best: Trooper | null = null, bn = 0;
    for (const e of this.units()) {
      if (!e.alive || e.isStatic) continue;
      let n = 0; for (const o of this.units()) if (o.alive && o.pos.distanceTo(e.pos) < 6) n++;
      if (e.pos.distanceTo(g.player.pos) < 40 && n > bn) { bn = n; best = e; }
    }
    if (!best) return;
    this.supportCd = 40;
    const c = best.pos.clone();
    this.say('PHI ĐỘI KHÁNG CHIẾN', 'Đã nhận tọa độ — thả bom ngay!', '#7fe6ff');
    const grp = this.mkJet(true), from = c.clone().add(_v.set(-90, 28, 40)), to = c.clone().add(_v.set(90, 28, -40));
    grp.position.copy(from); this.map.root.add(grp);
    this.crafts.push({ grp, kind: 'friendly', t: 0, dur: 2.6, from, to, cargo: [], squad: null, dropped: 0, fired: 0 });
    this.sfx.jet();
    for (let i = 0; i < 5; i++) {
      const p = c.clone().add(_v.set(rnd(-4, 4), 0, rnd(-4, 4)));
      this.wfx.telegraph(p.clone().setY(0.05), 3.5, 1.3, 0x50c8ff);
      this.later(1.3 + i * 0.08, () => { this.wfx.explosion(p.clone().setY(0.8), 1.8, 0xff8a2a, { scorch: true, fire: 6 }); this.hurtEnemies(p, 4.2, 130); this.map.blast(p, 4, 120, pp => this.onPropBreak(pp)); this.shakeAt(p, 0.6); audio.explode(1.2); });
    }
  }

  // =========================================================================== ordnance
  lead(pl: Player, t: number) { return new THREE.Vector3(pl.pos.x + pl.vel.x * t * 0.55, 0, pl.pos.z + pl.vel.z * t * 0.55); }
  aimAt(from: THREE.Vector3, pl: Player, spread: number) {
    const to = _w.set(pl.pos.x + pl.vel.x * 0.15, pl.pos.y + 1.0, pl.pos.z + pl.vel.z * 0.15);
    const d = to.sub(from).normalize();
    d.x += (Math.random() - 0.5) * spread * 2; d.z += (Math.random() - 0.5) * spread * 2; d.y += (Math.random() - 0.5) * spread;
    return d.normalize().clone();
  }
  bullet(from: THREE.Vector3, dir: THREE.Vector3, dmg: number, speed: number, src: Enemy) {
    const g = this.g;
    g.enemyShot(from, dir.clone(), src);
    const p = g.projs[g.projs.length - 1];
    if (p) { p.dmg = Math.round(dmg * this.dmgScale()); p.speed = speed; p.react = dmg >= 9 ? 'heavy' : 'light'; }
  }
  shell(from: THREE.Vector3, to: THREE.Vector3, o: { kind: ShellKind; dmg: number; r: number; flight: number; src: Enemy | null }) {
    const t = to.clone(); t.y = 0; this.g.world.collide(t, 0);
    const col = o.kind === 'icbm' ? 0xff2020 : o.kind === 'flak' ? 0xffb030 : o.kind === 'grenade' ? 0xffd040 : 0xff3a2a;
    const tele = this.wfx.telegraph(t.clone().setY(0.05), o.r, o.flight, col);
    let mesh: THREE.Object3D | null = null;
    if (o.kind !== 'flak') {
      const list = o.kind === 'missile' || o.kind === 'icbm'
        ? [B(0.22, 0.22, 1.0, 0, 0, 0, 0xe8e8ee), B(0.24, 0.24, 0.2, 0, 0, 0.45, 0xd01c2c), B(0.4, 0.04, 0.2, 0, 0, -0.4, 0x1a2a6a), B(0.16, 0.16, 0.3, 0, 0, -0.62, 0xffa030, true)]
        : o.kind === 'grenade' ? [B(0.2, 0.24, 0.2, 0, 0, 0, 0x3f4830), B(0.08, 0.06, 0.08, 0, 0.14, 0, 0xffd040, true)] : [B(0.18, 0.18, 0.5, 0, 0, 0, 0x2a2c30), B(0.12, 0.12, 0.1, 0, 0, -0.3, 0xffa030, true)];
      const flat = list;
      const grp = new THREE.Group();
      grp.add(new THREE.Mesh(mergeBoxes(flat.filter(b => !b.g)), new THREE.MeshLambertMaterial({ vertexColors: true })));
      grp.add(new THREE.Mesh(mergeBoxes(flat.filter(b => b.g)), glowMat(2.8)));
      if (o.kind === 'icbm') grp.scale.setScalar(3);
      grp.position.copy(from); this.map.root.add(grp); mesh = grp;
    }
    const dist = from.distanceTo(t);
    const arc = o.kind === 'grenade' ? 2 + dist * 0.25 : o.kind === 'shell' ? 2 + dist * 0.15 : o.kind === 'missile' ? 4 + dist * 0.3 : o.kind === 'icbm' ? 26 : 0;
    this.shells.push({ mesh, from: from.clone(), to: t, t: 0, flight: o.flight, dmg: o.dmg, r: o.r, src: o.src, kind: o.kind, tele, arc });
    if (o.kind === 'missile' || o.kind === 'icbm') audio.missileLaunch();
  }
  homing(from: THREE.Vector3, dir: THREE.Vector3, dmg: number, src: Enemy | null) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7ac8ff).multiplyScalar(2.2) }));
    m.position.copy(from); this.map.root.add(m);
    this.homings.push({ mesh: m, pos: from.clone(), vel: dir.clone().multiplyScalar(14), t: 0, dmg, src });
  }
  blastAt(pos: THREE.Vector3, r: number, dmg: number, src: Enemy | null, o: { ring?: number; noProps?: boolean } = {}) {
    const g = this.g, pl = g.player;
    if (o.ring) { g.fx.ring(pos.clone().setY(0.1), r, o.ring, 0.5); this.wfx.dome(pos.clone().setY(0.5), r, o.ring, 0.4); }
    const d = Math.hypot(pl.pos.x - pos.x, pl.pos.z - pos.z);
    if (d < r + pl.radius && pl.pos.y - pos.y < r * 0.6 + 1) pl.takeHit(Math.round(dmg * this.dmgScale()), _v.set(pl.pos.x - pos.x, 0, pl.pos.z - pos.z).normalize().clone(), true, src ?? undefined);
    if (!o.noProps) this.map.blast(pos, r, dmg * 3, p => this.onPropBreak(p));
  }
  private explodeShell(s: Shell) {
    const g = this.g, p = s.to;
    const size = s.kind === 'icbm' ? 3.4 : s.kind === 'flak' ? 0.9 : s.kind === 'grenade' ? 1.0 : 1.4;
    if (s.kind === 'flak') { this.wfx.explosion(p.clone().setY(2.2), 0.9, 0xffb030, {}); g.fx.sparks(p.clone().setY(2), 10, 0xffd27a, 7); }
    else this.wfx.explosion(p.clone().setY(0.6), size, 0xff7a2a, { scorch: true, debris: s.kind !== 'grenade', fire: s.kind === 'icbm' ? 30 : s.kind === 'missile' ? 4 : 0 });
    if (s.kind === 'icbm') { this.crater(p, 6); g.flash(0.6); this.sfx.nukeRumble(); g.post.shockAt(p.clone().setY(1), 1.2, 1.4, 0.5); }
    else if (s.kind !== 'flak' && s.kind !== 'grenade' && Math.random() < 0.4) this.crater(p, s.r * 0.6);
    this.blastAt(p, s.r, s.dmg, s.src);
    this.shakeAt(p, size * 0.5); audio.explode(size);
  }
  hurtEnemies(pos: THREE.Vector3, r: number, dmg: number) {
    const g = this.g;
    for (const e of this.units()) {
      if (!e.alive) continue;
      const d = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z) - e.radius;
      if (d > r) continue;
      const dir = _v.set(e.pos.x - pos.x, 0, e.pos.z - pos.z).normalize().clone();
      e.takeHit({ dmg: Math.round(dmg * (1 - Math.max(0, d) / r * 0.5)), kb: 6, up: 6, react: 'knock', dir }, g);
    }
  }
  onPropBreak(p: Prop) {
    this.wfx.shatter(p.pos.clone().setY(p.h * 0.5), _v.set(p.r * 1.6, p.h, p.r * 1.6), p.cols, 18, 7, 6);
    audio.collapse?.(0.8);
    if (p.explosive) {
      this.later(0.15, () => {
        this.wfx.explosion(p.pos.clone().setY(0.8), 1.8, 0xff7a2a, { fire: 8, scorch: true });
        this.wfx.addFire(p.pos.clone().setY(0.4), 1, 10);
        this.hurtEnemies(p.pos, 4.5, 90);
        this.blastAt(p.pos, 3.2, 10, null, { noProps: false });
        this.shakeAt(p.pos, 0.7); audio.explode(1.4);
      });
    }
  }
  bfBlast(pos: THREE.Vector3, range: number, power: number) { this.map.blast(pos, range, power, p => this.onPropBreak(p)); }
  crater(p: THREE.Vector3, r: number) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 10), new THREE.MeshBasicMaterial({ color: 0x15100e, transparent: true, opacity: 0.85, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(p.x, 0.03 + Math.random() * 0.01, p.z); this.map.root.add(m); this.craters.push(m);
    this.wfx.shatter(p.clone().setY(0.3), _v.set(r, 0.6, r), [0x4a4038, 0x2a2420, 0x6a6a62], 10, 6, 7);
    if (this.craters.length > 40) removeWarObject(this.craters.shift()!);
  }
  wreck(u: Trooper) {
    const cols = this.barrierCols.get(u);
    if (cols) { for (const c of cols) { const i = this.map.colliders.indexOf(c); if (i >= 0) this.map.colliders.splice(i, 1); } this.barrierCols.delete(u); }
    if (u.isVehicle) { this.crater(u.pos, 2.6); this.hurtEnemies(u.pos, 5, 60); }
  }
  private firework(p: THREE.Vector3) {
    const g = this.g, col = [0xff3030, 0xffffff, 0x3a6aff, 0xffd040][Math.floor(Math.random() * 4)];
    const at = p.clone().setY(16 + Math.random() * 8);
    g.fx.sparks(at, 40, col, 12); g.fx.light(at, col, 30, 0.4, 30); g.fx.star(at, col, 3, 0.3, 6);
    this.sfx.firework();
  }

  // =========================================================================== objectives
  private addCapture(pos: THREE.Vector3, name: string) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.2, 40), new THREE.MeshBasicMaterial({ color: 0xff4040, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, 0.07, pos.z); this.map.root.add(ring);
    this.caps.push({ pos: pos.clone(), prog: 0, done: false, ring, name });
  }
  private bump(id: string, n = 1) {
    const o = this.objectives.find(x => x.id === id); if (!o || o.done) return false;
    o.cur = Math.min(o.max, o.cur + n);
    if (o.cur >= o.max) { o.done = true; audio.perfect(); return true; }
    return false;
  }
  private obj(id: string) { return this.objectives.find(x => x.id === id); }
  onKilled(e: Enemy) {
    if (!(e instanceof Trooper) || this.ended || this.won) return;
    const t = e, g = this.g;
    this.chapterKills++;
    this.bosses = this.bosses.filter(b => b.alive);
    if (Math.random() < (t.def?.score >= 3 ? 0.35 : 0.1) && !t.isStatic) this.dropMed(t.pos);
    switch (t.ut) {
      case 'speaker': if (this.bump('speakers')) { this.say('TRINH SÁT', 'Tháp loa cuối cùng đã đổ! Kane đang tới!', '#ffd27a'); this.later(1.5, () => this.kaneEntrance()); } else this.radioBark('CẬN VỆ', 'Mất một tháp loa!'); break;
      case 'barrier': if (this.bump('barrier')) { this.say('CHỈ HUY KHÁNG CHIẾN', 'Hàng rào đã thủng! Khoan — có đoàn xe đang tới!', '#9fe8ff'); this.later(2, () => this.convoy()); } break;
      case 'limo': { const o = this.obj('convoy'); if (o) { o.cur = 0; o.done = true; } g.callout('THE BEAST BỊ PHÁ HỦY', 'Đoàn xe hộ tống tan rã', 'ult'); this.map.board.set('news', 'XE TỔNG THỐNG BỊ PHÁ HỦY · TỔNG THỐNG KHÔNG CÓ TRÊN XE', 'MỒI NHỬ? · NHÀ TRẮNG PHỦ NHẬN'); this.later(2.5, () => this.generalEntrance()); break; }
      case 'aa': if (this.chapter === 3 && this.bump('aa')) this.checkBase(); break;
      case 'console':
        if (this.chapter === 4 && this.bump('consoles')) { this.say('KỸ SƯ HACKER', 'Khiên hầm phóng đã tắt! Phá hủy cả hai hầm ngay!', '#b8ff9a'); this.setAlert('KHIÊN HẦM PHÓNG TẮT', 'Hầm phóng ICBM có thể bị phá hủy'); }
        if (this.chapter === 5 && this.bump('override')) { this.countdown = null; this.map.board.set('news', 'LỆNH PHÓNG BỊ HỦY', 'VALI HẠT NHÂN · LỖI KỸ THUẬT · TIN GIẢ?'); this.say('KỸ SƯ HACKER', 'Hủy phóng thành công! Giờ thì hạ hắn!', '#b8ff9a'); this.presSay('Cái gì? Ai đã chạm vào nút của ta?!'); }
        break;
      case 'silo': if (this.bump('silos')) { this.say('KỸ SƯ HACKER', 'Cả hai hầm phóng đã nổ tung! Nhưng... có tín hiệu lạ ở lõi trung tâm.', '#b8ff9a'); this.countdown = null; this.later(2, () => this.operatorEntrance()); } else this.updateSiloCountdown(); break;
      case 'chief': case 'general': case 'aegis': case 'operator': {
        const o = this.obj('boss'); if (o) { o.cur = 1; o.done = true; }
        g.callout(`${t.label.toUpperCase()} BỊ HẠ`, t.title, 'ult'); g.slowmo(0.25, 1.4); this.shakeAt(t.pos, 1.2);
        for (const u of this.units()) if (u.alive && u !== t && (u.ut === 'pylon')) u.takeHit({ dmg: 9999, kb: 0, up: 0, react: 'heavy', dir: _v.set(0, 0, 1) }, g);
        this.later(2.2, () => this.chapterWon());
        break;
      }
    }
  }
  private checkBase() {
    if (this.obj('caps')?.done && this.obj('aa')?.done && !this.flags.aegis) { this.flags.aegis = 1; this.say('CHỈ HUY KHÁNG CHIẾN', 'Căn cứ gần như đã thuộc về ta... Có thứ gì đang đáp xuống!', '#9fe8ff'); this.later(2, () => this.aegisEntrance()); }
  }
  private updateSiloCountdown() {
    const silos = this.units().filter(u => u.ut === 'silo' && u.alive);
    if (!silos.length) { this.countdown = null; return; }
    const s = silos.reduce((a, b) => (a.mech.count ?? 99) < (b.mech.count ?? 99) ? a : b);
    this.countdown = { label: 'ICBM PHÓNG SAU', t: s.mech.count ?? 0, max: 80 };
    this.map.board.count = this.countdown.t;
  }
  private launchSilo(s: Trooper) {
    const g = this.g;
    this.setAlert('TÊN LỬA CHIẾN LƯỢC ĐÃ PHÓNG!', 'Đầu đạn đang lao xuống vị trí của bạn — chạy khỏi vùng đỏ!');
    this.sfx.alarm(); audio.siren(); g.shake(0.8);
    this.wfx.smokePuff(s.pos.clone().setY(2), 30, 2.4, 0xb0b0b0, 3); this.wfx.explosion(s.pos.clone().setY(1), 1.6, 0xffa040, {});
    const up = this.shellMeshUp(s.pos.clone().setY(6));
    this.launches.push({ grp: up, t: 0, y: up.position.y });
    this.later(2.2, () => { const to = this.lead(g.player, 2.8); this.shell(new THREE.Vector3(to.x, 90, to.z), to, { kind: 'icbm', dmg: 34, r: 7.5, flight: 2.8, src: s }); });
    s.mech.count = 45;
  }
  private shellMeshUp(p: THREE.Vector3) {
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(mergeBoxes([B(0.9, 5, 0.9, 0, 0, 0, 0xe8e8ee), B(0.6, 1, 0.6, 0, 3, 0, 0xd01c2c)]), new THREE.MeshLambertMaterial({ vertexColors: true })));
    grp.add(new THREE.Mesh(mergeBoxes([B(0.7, 2, 0.7, 0, -3.4, 0, 0xffa030, true)]), glowMat(3)));
    grp.position.copy(p); this.map.root.add(grp);
    return grp;
  }
  private dropMed(p: THREE.Vector3) {
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(mergeBoxes([B(0.6, 0.4, 0.45, 0, 0, 0, 0xf2f2f2)]), new THREE.MeshLambertMaterial({ vertexColors: true })));
    grp.add(new THREE.Mesh(mergeBoxes([B(0.36, 0.1, 0.46, 0, 0, 0.01, 0x50ff8a, true), B(0.1, 0.32, 0.46, 0, 0, 0.01, 0x50ff8a, true)]), glowMat(2.6)));
    grp.position.set(p.x, 0.6, p.z); this.map.root.add(grp);
    this.pickups.push({ mesh: grp, pos: new THREE.Vector3(p.x, 0, p.z), t: 0 });
  }

  // =========================================================================== update
  later(dt: number, fn: () => void) { this.events.push({ t: this.ct + dt, fn }); }
  cinematic(dur: number, fn: Cine['fn'], lock = true) { this.cine = { t: 0, dur, fn }; this.cineLock = lock; this.bars = true; }
  say(who: string, text: string, col = '#9fe8ff') { this.radio.push({ who, text, t: this.g.realTime, col }); if (this.radio.length > 4) this.radio.shift(); audio.radio?.(); }
  bossSay(b: Trooper, text: string) { this.g.speech = { text, t: this.g.realTime, who: b.label }; }
  presSay(text: string) { this.g.speech = { text, t: this.g.realTime, who: DC_FINAL.name.toUpperCase() }; this.sfx.speech(6); }
  setAlert(text: string, sub: string) { this.alert = { text, sub, t: this.g.realTime }; }
  shakeAt(p: THREE.Vector3, amt: number) { const d = p.distanceTo(this.g.player.pos); this.g.shake(amt * Math.max(0, 1 - d / 40)); }
  trackHit() { this.trk.hitsT.push(this.ct); if (this.trk.hitsT.length > 30) this.trk.hitsT.shift(); }
  onHitFx(c: THREE.Vector3, power: number) { if (power >= 0.9) this.map.blast(c, 2.5, 60 * power, p => this.onPropBreak(p)); }
  allyCallout(_p: Player, _name: string) { /* no AI allies in this campaign */ }
  withAllyFx<T>(_a: Player, run: () => T): T { return run(); }
  projThreat(pos: THREE.Vector3) {
    let best = Infinity;
    for (const s of this.shells) { if (Math.hypot(pos.x - s.to.x, pos.z - s.to.z) < s.r + 0.8) best = Math.min(best, s.flight - s.t); }
    for (const h of this.homings) { const d = h.pos.distanceTo(_v.set(pos.x, pos.y + 1, pos.z)); if (d < 4) best = Math.min(best, d / 14); }
    return best;
  }
  deflect(by: Player, fw: THREE.Vector3, range: number, arc: number) {
    for (const h of [...this.homings]) {
      const rel = _v.set(h.pos.x - by.pos.x, 0, h.pos.z - by.pos.z), d = rel.length();
      if (d > range + 0.6) continue;
      if (arc < 180 && d > 0.3 && Math.acos(THREE.MathUtils.clamp(rel.normalize().dot(fw), -1, 1)) * 180 / Math.PI > arc) continue;
      this.wfx.explosion(h.pos.clone(), 0.5, 0x7ac8ff, {}); removeWarObject(h.mesh); this.homings.splice(this.homings.indexOf(h), 1);
    }
  }
  onPlayerDead() {
    if (this.ended || (this.won && this.chapter === DC_CHAPTERS.length)) return;
    const g = this.g;
    this.defeat = this.chapter === 5 ? 'Missile President đã thắng trận này' : 'Bạn đã gục ngã giữa chiến trường';
    this.map.board.set('fired', '');
    if (this.chapter === 5 || Math.random() < 0.5) this.presSay(['Ngươi bị SA THẢI!', 'Thua rồi. Buồn thật. Rất buồn.', 'Ta đã nói rồi: ta luôn thắng.'][Math.floor(Math.random() * 3)]);
    this.ended = true; this.won = false; this.events.length = 0;
    this.defeatDelay = 2.6; this.countdown = null; this.travel = null;
    this.map.beacon(null); this.cine = null; this.cineLock = this.bars = false;
    g.enemyFreeze = true; g.slowmo(0.3, 2);
  }
  camOverride(): { pos: THREE.Vector3; look: THREE.Vector3; fov: number; w: number } | null {
    const c = this.cine; if (!c) return null;
    const r = c.fn(Math.min(c.t, c.dur));
    const w = Math.max(0, Math.min(1, c.t / 0.35, (c.dur - c.t) / 0.6));
    return { pos: r.pos, look: r.look, fov: r.fov ?? 50, w };
  }

  update(dt: number, rd: number) {
    const g = this.g, pl = g.player;
    if (this.defeatDelay !== null) {
      this.defeatDelay -= rd;
      if (this.defeatDelay <= 0) { this.defeatDelay = null; g.setMode('over'); g.input.exitLock(); }
      return;
    }
    if (dt <= 0) return;
    this.ct += dt;
    // Like War, run a stable snapshot. A callback may clear the queue or finish a chapter.
    if (this.events.some(ev => ev.t <= this.ct)) {
      const due = this.events.filter(ev => ev.t <= this.ct).sort((a, b) => a.t - b.t);
      this.events = this.events.filter(ev => ev.t > this.ct);
      const won = this.won;
      for (const event of due) {
        event.fn();
        if (this.ended || this.won !== won || g.mode !== 'play') return;
      }
    }
    if (this.cine) { this.cine.t += dt; if (this.cine.t >= this.cine.dur) { this.cine = null; this.cineLock = false; this.bars = false; } }
    this.map.update(rd);
    this.wfx.update(dt, g.camera.position);
    g.world.update(dt, g.time);
    // keep the shadow frustum on the hero across the big map
    const sun = g.world.sun; sun.target.position.set(pl.pos.x, 0, pl.pos.z); sun.position.copy(sun.target.position).add(this.sunOff); sun.target.updateMatrixWorld();
    this.supportCd = Math.max(0, this.supportCd - dt);
    if (this.alert && g.realTime - this.alert.t > 4.5) this.alert = null;
    this.updateLaunches(dt);
    this.updateShells(dt); this.updateHoming(dt); this.updateCrafts(dt); this.updatePickups(dt);
    this.updatePresident(dt);
    if (!this.ended && (!this.won || this.travel)) this.updateObjectives(dt);
    this.squadDirector(dt);
    this.director(dt);
    // ambient battle: far explosions over the skyline
    this.ambientT -= dt;
    if (this.ambientT <= 0) {
      this.ambientT = 3 + Math.random() * 5;
      const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 50, p = new THREE.Vector3(pl.pos.x + Math.cos(a) * r, 0, pl.pos.z + Math.sin(a) * r);
      if (Math.hypot(p.x, p.z - 25) < 160) { this.wfx.explosion(p.setY(1 + Math.random() * 6), 1.6 + Math.random(), 0xff7a2a, { fire: 6 }); if (Math.random() < 0.3) this.wfx.addFire(p.clone().setY(0.5), 1.4, 20); }
    }
    if (Math.random() < dt * 0.15) this.quote = QUOTES[Math.floor(Math.random() * QUOTES.length)];
  }
  private clearArtillery() {
    for (const s of this.shells) { if (s.mesh) removeWarObject(s.mesh); if (s.tele) s.tele.done = true; }
    for (const h of this.homings) removeWarObject(h.mesh);
    for (const c of this.crafts) removeWarObject(c.grp);
    for (const l of this.launches) removeWarObject(l.grp);
    if (this.shelter) removeWarObject(this.shelter);
    this.shells = []; this.homings = []; this.crafts = []; this.launches = []; this.shelter = null;
  }
  private updateLaunches(dt: number) {
    for (let i = this.launches.length - 1; i >= 0; i--) {
      const l = this.launches[i]; l.t += dt;
      l.grp.position.y = l.y + l.t * l.t * 18;
      if (l.t >= 2.2) { removeWarObject(l.grp); this.launches.splice(i, 1); }
      else if (Math.random() < dt * 20) this.wfx.smokePuff(l.grp.position.clone().setY(l.grp.position.y - 3), 2, 1.2, 0xb0b0b0, 1);
    }
  }
  private updateShells(dt: number) {
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.t += dt;
      const k = Math.min(1, s.t / s.flight);
      if (s.mesh) {
        const prev = s.mesh.position.clone();
        s.mesh.position.lerpVectors(s.from, s.to, k); s.mesh.position.y = THREE.MathUtils.lerp(s.from.y, 0.3, k) + Math.sin(k * Math.PI) * s.arc;
        const vel = _v.copy(s.mesh.position).sub(prev);
        if (vel.lengthSq() > 1e-6) s.mesh.lookAt(_w.copy(s.mesh.position).add(vel));
        if ((s.kind === 'missile' || s.kind === 'icbm') && Math.random() < 0.7) this.wfx.smokePuff(s.mesh.position.clone(), 1, s.kind === 'icbm' ? 1.4 : 0.5, 0x9a9aa0, 0.6);
      }
      if (k >= 1) { if (s.mesh) removeWarObject(s.mesh); if (s.tele) s.tele.done = true; this.shells.splice(i, 1); this.explodeShell(s); }
    }
  }
  private updateHoming(dt: number) {
    const pl = this.g.player;
    for (let i = this.homings.length - 1; i >= 0; i--) {
      const h = this.homings[i]; h.t += dt;
      const want = _v.set(pl.pos.x, pl.pos.y + 1, pl.pos.z).sub(h.pos).normalize().multiplyScalar(15);
      h.vel.lerp(want, Math.min(1, dt * (h.t < 0.4 ? 0.5 : 2.2)));
      h.pos.addScaledVector(h.vel, dt); h.mesh.position.copy(h.pos); h.mesh.lookAt(_w.copy(h.pos).add(h.vel));
      if (Math.random() < 0.5) this.wfx.smokePuff(h.pos.clone(), 1, 0.3, 0x9ac8ff, 0.3);
      const hit = h.pos.distanceTo(_w.set(pl.pos.x, pl.pos.y + 1, pl.pos.z)) < 1.0;
      if (hit || h.t > 3.2 || h.pos.y < 0.1) {
        if (hit) pl.takeHit(Math.round(h.dmg * this.dmgScale()), h.vel.clone().setY(0).normalize(), false, h.src ?? undefined);
        this.wfx.explosion(h.pos.clone(), 0.6, 0x7ac8ff, {}); removeWarObject(h.mesh); this.homings.splice(i, 1);
      }
    }
  }
  private updateCrafts(dt: number) {
    for (let i = this.crafts.length - 1; i >= 0; i--) {
      const c = this.crafts[i]; c.t += dt;
      const rotor = c.grp.getObjectByName('rotor'); if (rotor) rotor.rotation.y += dt * 30;
      if (c.kind === 'heli') {
        const inT = 3, hold = 3;
        if (c.t < inT) { c.grp.position.lerpVectors(c.from, c.to, THREE.MathUtils.smoothstep(c.t / inT, 0, 1)); c.grp.lookAt(c.to.x, c.grp.position.y, c.to.z); }
        else if (c.t < inT + hold) {
          c.grp.position.y = c.to.y + Math.sin(c.t * 3) * 0.2;
          if (c.dropped < c.cargo.length && c.t > inT + 0.4 + c.dropped * 0.5) {
            const ut = c.cargo[c.dropped++], p = c.to.clone().add(_v.set(rnd(-1.5, 1.5), 0, rnd(-1.5, 1.5))); p.y = 0; this.g.world.collide(p, 0.5);
            const u = this.spawnUnit(ut, p, c.squad ?? undefined); u.pos.y = 7; u.state = 'spawn'; u.alertNow('squad');
            this.wfx.beam(c.grp.position.clone(), p.clone().setY(0.2), 0.05, 0x222222, 0.6);
          }
        } else { const k = (c.t - inT - hold) / 3; c.grp.position.lerpVectors(c.to, c.from, k); }
        if (Math.random() < dt * 2) this.wfx.smokePuff(c.to.clone().setY(0.2), 2, 1.4, 0x8a7a62, 1);
      } else if (c.kind === 'gunship') {
        const k = c.t / c.dur; c.grp.position.lerpVectors(c.from, c.to, k); c.grp.lookAt(c.to.x, c.grp.position.y, c.to.z);
        if (k > 0.3 && k < 0.7 && Math.random() < dt * 14) {
          const p = c.grp.position.clone(); p.y = 0; p.add(_v.set(rnd(-1.5, 1.5), 0, rnd(-1.5, 1.5)));
          this.wfx.tracer(c.grp.position.clone(), p.clone().setY(0.2), 0xffd27a); this.wfx.explosion(p.clone().setY(0.3), 0.4, 0xffa040, {});
          if (p.distanceTo(this.g.player.pos) < 1.8) this.g.player.takeHit(Math.round(6 * this.dmgScale()), _v.set(0, 0, 1), false);
          if (Math.random() < 0.3) audio.shot();
        }
      } else {
        const k = c.t / c.dur; c.grp.position.lerpVectors(c.from, c.to, k); c.grp.lookAt(c.to.x, c.grp.position.y, c.to.z);
        if (Math.random() < 0.6) this.wfx.smokePuff(c.grp.position.clone(), 1, 0.6, 0xd0d0d0, 0.4);
      }
      if (c.t >= (c.kind === 'heli' ? 9 : c.dur)) { removeWarObject(c.grp); this.crafts.splice(i, 1); }
    }
  }
  private updatePickups(dt: number) {
    const pl = this.g.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i]; p.t += dt;
      p.mesh.rotation.y += dt * 2; p.mesh.position.y = 0.6 + Math.sin(p.t * 3) * 0.15;
      if (Math.hypot(pl.pos.x - p.pos.x, pl.pos.z - p.pos.z) < 1.5 && pl.alive) {
        const heal = Math.round(pl.maxHp * 0.18); pl.hp = Math.min(pl.maxHp, pl.hp + heal);
        this.g.damageNumber(pl.pos.clone().setY(pl.pos.y + 2.4), 0, 'info', `+${heal} HP`); audio.ping?.();
        removeWarObject(p.mesh); this.pickups.splice(i, 1);
      } else if (p.t > 25) { removeWarObject(p.mesh); this.pickups.splice(i, 1); }
    }
  }
  private updateObjectives(dt: number) {
    const g = this.g, pl = g.player;
    if (this.travel) {
      const z = ZONES[this.travel];
      if (Math.hypot(pl.pos.x - z.c.x, pl.pos.z - z.c.z) < z.r * 0.7 && pl.alive && pl.grounded) { const n = this.chapter + 1; this.travel = null; this.won = false; this.beginChapter(n); }
      return;
    }
    // live boss bar for the convoy
    const limo = this.units().find(u => u.ut === 'limo' && u.alive); const co = this.obj('convoy'); if (limo && co && !co.done) co.cur = limo.hp;
    // capture points (chapter III)
    for (const c of this.caps) {
      if (c.done) continue;
      const inside = Math.hypot(pl.pos.x - c.pos.x, pl.pos.z - c.pos.z) < 5.2 && pl.alive && pl.grounded;
      let foes = 0; for (const e of this.units()) if (e.alive && !e.isStatic && Math.hypot(e.pos.x - c.pos.x, e.pos.z - c.pos.z) < 6) foes++;
      if (inside) c.prog = Math.min(1, c.prog + dt / (foes ? 14 : 6));
      else if (foes) c.prog = Math.max(0, c.prog - dt / 20);
      const mat = c.ring.material as THREE.MeshBasicMaterial; mat.color.setRGB(1 - c.prog, 0.3 + c.prog * 0.7, 0.3); mat.opacity = 0.4 + Math.sin(this.ct * 6) * 0.15 * (inside ? 1 : 0.3) + 0.2;
      if (c.prog >= 1) {
        c.done = true; mat.color.set(0x50ff8a);
        this.wfx.dome(c.pos.clone().setY(0.5), 5, 0x50ff8a, 0.6); audio.perfect();
        this.say('CHỈ HUY KHÁNG CHIẾN', `Vị trí ${c.name} đã chiếm! Coi chừng phản công!`, '#9fe8ff');
        if (this.bump('caps')) this.checkBase();
        else { const next = this.caps.find(x => !x.done); if (next) { const sq = this.squad(['rifle', 'rifle', 'pmc', 'agent'], next.pos.clone().add(_v.set(rnd(-6, 6), 0, rnd(-6, 6))), { tactic: 'counter' }); sq.members.forEach(m => m.alertNow('squad')); this.setAlert('PHẢN CÔNG!', `Địch dồn quân tái chiếm quanh ${next.name}`); } }
      }
    }
    // silo countdowns (chapter IV)
    if (this.chapter === 4) {
      for (const s of this.units()) if (s.ut === 'silo' && s.alive && s.mech.count !== undefined) { s.mech.count -= dt; if (s.mech.count <= 0) this.launchSilo(s); }
      if (this.units().some(u => u.ut === 'silo' && u.alive)) this.updateSiloCountdown();
    }
  }
  private squadDirector(dt: number) {
    this.squadT -= dt;
    if (this.squadT > 0) return;
    this.squadT = 0.6;
    const pl = this.g.player;
    for (const sq of this.squads) {
      const alive = sq.alive; if (!sq.alert || alive === 0) continue;
      // encircle: spread ring slots around the hero
      const ms = sq.members.filter(m => m.alive);
      const base = Math.atan2(sq.anchor.z - pl.pos.z, sq.anchor.x - pl.pos.x);
      ms.forEach((m, i) => { if (sq.tactic !== 'flank') m.slot = base + (i - (ms.length - 1) / 2) * (Math.PI * 2 / Math.max(3, ms.length + 1)); });
      if (!sq.backup && sq.size0 >= 3 && alive / sq.size0 <= 0.5 && this.chapter < 5 || (!sq.backup && this.chapter === 5 && alive / sq.size0 <= 0.34)) {
        sq.backup = true; sq.tactic = 'retreat';
        this.radioBark(ms[0]?.label ?? 'TỔ', 'Thương vong nặng — rút lui! Yêu cầu chi viện!');
        const at = sq.anchor.clone();
        this.later(5, () => { if (this.ended || this.won) return; this.heliDrop(at, ['rifle', 'agent', 'pmc'], sq); this.later(8, () => { sq.tactic = 'counter'; this.radioBark('CHỈ HUY', 'Quân tiếp viện đã tới — PHẢN CÔNG!'); }); });
      } else if (sq.tactic === 'assault' || sq.tactic === 'flank' || sq.tactic === 'counter') {
        if (Math.random() < 0.08) sq.tactic = sq.tactic === 'flank' ? 'assault' : 'flank';
      }
    }
  }
  private director(dt: number) {
    if (this.cineLock || this.travel || this.ended || this.won || this.ct < 12) return;
    this.directorT -= dt;
    if (this.directorT > 0) return;
    this.directorT = 24 + Math.random() * 12;
    const n = this.chapter, pl = this.g.player.pos, m = this.map;
    const pick = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];
    const ev = pick(n === 1 ? ['led', 'heli', 'drones', 'fireworks'] : n === 2 ? ['led', 'heli', 'jets', 'drones', 'launcher'] : n === 3 ? ['gunship', 'jets', 'heli', 'drones'] : n === 4 ? ['drones', 'door', 'led'] : ['led', 'heli', 'jets', 'fireworks']);
    const near = pl.clone().add(_v.set(rnd(-14, 14), 0, rnd(-14, 14)));
    switch (ev) {
      case 'led': { const q = QUOTES[Math.floor(Math.random() * QUOTES.length)]; m.board.set('speech', q, 'PHÁT BIỂU TRỰC TIẾP'); this.sfx.speech(9); this.later(1, () => this.sfx.chant()); this.presSay(VI_QUOTES[Math.floor(Math.random() * VI_QUOTES.length)]); break; }
      case 'heli': this.heliDrop(near, pick<UType[]>([['guard', 'guard', 'agent'], ['rifle', 'rifle', 'mg'], ['pmc', 'pmc', 'rifle']])); break;
      case 'drones': this.droneSwarm(near, 3); break;
      case 'jets': if (n < 5 || this.presPhase >= 1) this.jets(); break;
      case 'gunship': this.gunship(); break;
      case 'launcher': { const l = this.spawnUnit('launcher', new THREE.Vector3(rnd(-6, 6), 0, pl.z - 30)); l.alertNow('see'); this.setAlert('XE PHÓNG TÊN LỬA', 'Một bệ phóng cơ động vừa tiến vào chiến trường'); break; }
      case 'door': this.reinforceFromDoor(['agent', 'rifle', 'pmc']); break;
      case 'fireworks': for (let i = 0; i < 5; i++) this.later(i * 0.3, () => this.firework(pl.clone().add(_v.set(rnd(-20, 20), 0, rnd(-30, -10))))); break;
    }
  }

  // =========================================================================== craft models
  private mkHeli(gun: boolean) {
    const grp = new THREE.Group();
    const body = [B(2.2, 2.0, 5.4, 0, 0, 0, gun ? 0x2a2c30 : 0x3f4830), B(1.8, 1.2, 1.8, 0, 0.1, 2.4, 0x2a3a52), B(0.6, 0.6, 5, 0, 0.3, -4.6, gun ? 0x2a2c30 : 0x3f4830), B(0.1, 1.6, 1, 0, 0.9, -6.8, 0x111114), B(0.2, 1.4, 0.2, -1.1, -1.2, 0, 0x111114), B(0.2, 0.2, 4, -1.2, -1.9, 0, 0x111114), B(0.2, 0.2, 4, 1.2, -1.9, 0, 0x111114)];
    if (gun) body.push(B(3.6, 0.2, 0.8, 0, -0.4, 0.4, 0x2a2c30), B(0.3, 0.3, 1.2, -1.8, -0.6, 0.8, 0x111114), B(0.3, 0.3, 1.2, 1.8, -0.6, 0.8, 0x111114));
    grp.add(new THREE.Mesh(mergeBoxes(body), new THREE.MeshLambertMaterial({ vertexColors: true })));
    grp.add(new THREE.Mesh(mergeBoxes([B(0.2, 0.2, 0.2, 0, -1, 2.6, 0xff3030, true), B(0.2, 0.2, 0.2, 0, 1.1, -6.9, 0xff3030, true)]), glowMat(3)));
    const rotor = new THREE.Group(); rotor.name = 'rotor'; rotor.position.y = 1.3;
    rotor.add(new THREE.Mesh(mergeBoxes([B(11, 0.06, 0.4, 0, 0, 0, 0x111114), B(0.4, 0.06, 11, 0, 0, 0, 0x111114), B(0.5, 0.4, 0.5, 0, -0.2, 0, 0x2a2c30)]), new THREE.MeshLambertMaterial({ vertexColors: true })));
    grp.add(rotor);
    return grp;
  }
  private mkJet(friendly = false) {
    const grp = new THREE.Group(), c = friendly ? 0x6a8ab0 : 0x8a929c;
    grp.add(new THREE.Mesh(mergeBoxes([B(1, 0.8, 7, 0, 0, 0, c), B(7, 0.15, 2.2, 0, 0, -0.6, c), B(2.6, 0.12, 1, 0, 0.1, -3.2, c), B(0.12, 1.4, 1.2, 0, 0.7, -3.1, c), B(0.6, 0.4, 1.4, 0, 0.45, 1.6, 0x2a3a52)]), new THREE.MeshLambertMaterial({ vertexColors: true })));
    grp.add(new THREE.Mesh(mergeBoxes([B(0.6, 0.6, 0.6, 0, 0, -3.7, 0xffa040, true), B(0.1, 0.1, 0.1, -3.5, 0, -0.6, friendly ? 0x50c8ff : 0xff3030, true), B(0.1, 0.1, 0.1, 3.5, 0, -0.6, 0x50ff8a, true)]), glowMat(3)));
    return grp;
  }
}
