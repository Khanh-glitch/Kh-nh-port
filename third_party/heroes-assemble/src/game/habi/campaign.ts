import * as THREE from 'three';
import type { Game } from '../game';
import type { Player, Target } from '../player';
import { DuelAI } from '../ai';
import { Lubao } from '../lubao';
import { bindStoryBoss, releaseStoryBoss, setStoryBossSize } from '../storyBoss';
import { HB_CHAPTERS, LU_PHASES, playableHBChapter, unlockHB } from './chapters';
import { LEVELS, type Level } from '../duelLevels';
import { FIGHTERS, FIGHTER_INFO, type CharId } from '../roster';
import { audio } from '../audio';
import { toonGrad } from '../rig';
import { WarCampaign, TACTIC_INFO } from '../war/campaign';
import type { Battlefield } from '../war/battlefield';
import type { WarFX } from '../war/warFx';
import { Alien, type Species } from '../war/aliens';
import { General } from '../war/bosses';
import { AllyAI, FighterRef } from '../war/allies';
import { B, BM, mergeBoxes, removeWarObject } from '../war/voxel';
import type { Friendly } from '../war/types';
import { Fortress, CITY_R, PLAZA_R, HB_START, OUTER_GATE, INNER_GATE, RIVER_BREACH, SALLY, BML_POS } from './fortress';
import { TROOPS, BRAIN_SKIN, LU, type Troop } from './troops';
import { makeHBBoss, type HBBoss } from './generals';

const LU_HP = 1650, LU_SCALE = 1.3;
const LV_RED: Level = { name: 'Huyền Thoại · Xích Thố', react: 0.9, aggr: 0.98, think: 0.15, dodge: 0.86, adapt: 1, mistake: 0.005 };
const LV_GOD: Level = { name: 'Huyền Thoại · Chiến Thần', react: 0.95, aggr: 1, think: 0.12, dodge: 0.92, adapt: 1, mistake: 0 };
const C_CAO = '#7fb0ff', C_GUO = '#9fe8ff', C_XUN = '#b8f0c8', C_SCOUT = '#ffd27a', C_LU = '#ff6a2a';

const HB_TACTIC: typeof TACTIC_INFO = {
  swarm: { col: TACTIC_INFO.swarm.col, vi: 'VÂY ĐÁNH', radio: 'Quân Lữ Bố ùa ra từ mọi ngả — giữ đội hình!' },
  pincer: { col: TACTIC_INFO.pincer.col, vi: 'GỌNG KÌM', radio: 'Chúng đánh hai cánh — coi chừng bị bao vây!' },
  siege: { col: TACTIC_INFO.siege.col, vi: 'TÊN NỎ', radio: 'Cung nỏ trên thành đang bắn xuống — áp sát cung thủ!' },
  raid: { col: TACTIC_INFO.raid.col, vi: 'KỴ BINH ĐỘT KÍCH', radio: 'Thiết kỵ Tịnh Châu đang đánh vào hậu tuyến!' },
  protect: { col: TACTIC_INFO.protect.col, vi: 'HỘ TƯỚNG', radio: 'Trọng giáp đang che chắn chỉ huy — đánh sườn!' },
  regroup: { col: TACTIC_INFO.regroup.col, vi: 'LUI GIỮ', radio: 'Địch rút về tái lập trận — dồn ép ngay!' },
  allIn: { col: TACTIC_INFO.allIn.col, vi: 'TỔNG PHẢN CÔNG', radio: 'Toàn quân Lữ Bố đang dốc sức phản công!' },
};

/** Xung Xa — the siege ram the army must escort to each gate. */
class Ram implements Friendly {
  fk = 'objective' as const; radius = 2; weight = 1.6; name = 'Xung Xa';
  pos: THREE.Vector3; hp = 1100; maxHp = 1100; grp = new THREE.Group(); log = new THREE.Group(); hitT = 1; swing = 0;
  constructor(pos: THREE.Vector3, public target: THREE.Vector3, public gate: string, parent: THREE.Object3D) {
    this.pos = pos.clone();
    const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad() });
    const W = 0x6a4a2c, W2 = 0x4e3420, HIDE = 0x8a6a48, IRON = 0x4a4a52;
    const body = new THREE.Mesh(mergeBoxes([B(3, 0.4, 5.4, 0, 0.8, 0, W2), ...BM(0.3, 1.2, 1.2, 1.6, 0.6, 1.8, 0x3a2a1a), ...BM(0.3, 1.2, 1.2, 1.6, 0.6, -1.8, 0x3a2a1a), ...BM(0.25, 2.8, 0.25, 1.3, 2.2, 2.3, W), ...BM(0.25, 2.8, 0.25, 1.3, 2.2, -2.3, W), B(3.4, 0.25, 6, 0, 3.7, 0, HIDE, false, 0, 0, 0), ...BM(1.9, 0.25, 6, 0.85, 3.3, 0, HIDE, false, 0, 0, 0.5), B(0.6, 0.6, 0.6, 0, 4.1, 2.6, 0xa8241c)]), mat);
    body.castShadow = true;
    this.log.add(new THREE.Mesh(mergeBoxes([B(0.7, 0.7, 6.4, 0, 0, 0.4, W), B(0.95, 0.95, 0.9, 0, 0, 3.6, IRON), B(0.2, 1.4, 0.2, 0, 0.8, -1.2, 0x3a2a1a), B(0.2, 1.4, 0.2, 0, 0.8, 1.6, 0x3a2a1a)]), mat));
    this.log.position.y = 1.9;
    this.grp.add(body, this.log); this.grp.position.copy(this.pos); this.grp.rotation.y = Math.PI;
    parent.add(this.grp);
  }
  get alive() { return this.hp > 0; }
  hurt(dmg: number) { if (this.hp <= 0) return false; this.hp -= dmg * 0.55; this.grp.position.x = this.pos.x + (Math.random() - 0.5) * 0.15; return true; }
}

interface Hazard { pos: THREE.Vector3; r: number; until: number; tick: number; src: Alien | null }

export class HaBiCampaign extends WarCampaign {
  override readonly kind = 'habi' as const;
  protected override readonly pads = [];
  protected override readonly tactics = HB_TACTIC;
  protected override extraFriendlies() { return this.rams; }
  declare bf: Fortress;
  rams: Ram[] = [];
  hazards: Hazard[] = [];
  flood = { level: -1, target: -1, breaches: [] as THREE.Vector3[], plaza: false };
  sluice = [0, 0];
  lu: Player | null = null; luPhase = 1; luMax = LU_HP;
  rain: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>; rainOn = false;
  spectators: THREE.InstancedMesh;
  private sweepT = 0; private drownT = 0; private towerT = 0; private debrisT = 0; private chiT = 0;

  constructor(g: Game, islandArt: THREE.Object3D[], fighter: (id: CharId) => Player) {
    super(g, islandArt, fighter);
    // rain streaks (storm during the water attack and the final duel)
    const N = 900, pos = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * 60, y = Math.random() * 30, z = (Math.random() - 0.5) * 60; pos.set([x, y, z, x - 0.15, y - 1.1, z], i * 6); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xa8c4d8, transparent: true, opacity: 0.45, depthWrite: false }));
    this.rain.frustumCulled = false; this.rain.visible = false; g.scene.add(this.rain);
    // Tào army encircling the Bạch Môn Lâu plaza for the last duel
    const sGeo = mergeBoxes([B(0.5, 0.7, 0.35, 0, 1.15, 0, LU.BLUE), B(0.32, 0.32, 0.32, 0, 1.7, 0, 0x3a3a44), B(0.08, 0.12, 0.08, 0, 1.92, 0, 0xc0302a), B(0.4, 0.8, 0.3, 0, 0.4, 0, 0x22283a), B(0.05, 2.4, 0.05, 0.28, 1.4, 0.1, 0x6a4a2c), B(0.07, 0.3, 0.07, 0.28, 2.7, 0.1, 0xc8ccd4)]);
    this.spectators = new THREE.InstancedMesh(sGeo, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad() }), 150);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < 150; i++) {
      const a = Math.PI * 0.3 + (i / 150) * Math.PI * 1.4 + (Math.random() - 0.5) * 0.02, r = 20.6 + (i % 3) * 0.9;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-Math.cos(a), -Math.sin(a)));
      m.compose(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), q, new THREE.Vector3(1, 1, 1));
      this.spectators.setMatrixAt(i, m);
    }
    this.spectators.visible = false; this.bf.root.add(this.spectators);
  }

  protected makeField(scene: THREE.Scene, wfx: WarFX): Battlefield { return new Fortress(scene, wfx); }
  protected crowdStyle(): 'modern' | 'han' { return 'han'; }

  protected enterEnv() {
    super.enterEnv();
    const { world, scene } = this.g, fog = scene.fog as THREE.Fog;
    world.fogColor.set(0x5a4a44); fog.color.copy(world.fogColor); fog.near = 55; fog.far = 240;
    world.hemi.color.set(0xd8c0a8); world.hemi.groundColor.set(0x3a3428); world.hemi.intensity = 1.1;
    world.sun.color.set(0xffc890); world.sun.intensity = 2.2;
    world.captureLighting();
  }

  dispose() {
    this.endFinale();
    this.clearRams();
    this.rain.removeFromParent();
    this.rain.geometry.dispose(); this.rain.material.dispose();
    super.dispose();
  }

  start(chapter = 1) {
    this.enterEnv();
    this.wfx.quality = this.g.post.cinematic ? 1 : 0.5;
    this.resetDefenders();
    this.startChapter(playableHBChapter(chapter));
  }
  protected resetDefenders() { this.soldiers.clear(); }
  foesOf(p: Player): Target[] | null {
    const lu = this.lu;
    if (!lu) return null;
    if (p === lu) return this.g.player.alive ? [this.g.player] : [];
    return lu.alive && !this.ended && !this.locksInput ? [lu] : [];
  }
  override onPlayerDead() {
    if (!this.lu) super.onPlayerDead();
    else this.lose('Chiến Thần Lữ Bố đã đánh bại bạn tại Bạch Môn Lâu.');
  }

  // =========================================================================== radio & speech
  say(who: string, text: string, col = C_GUO) { super.say(who === 'CHỈ HUY ARES' ? 'QUÁCH GIA' : who, text, col === '#9fe8ff' ? C_GUO : col); }

  // =========================================================================== spawning: Lữ Bố's army
  troop(t: Troop, pos: THREE.Vector3, tag?: string) {
    const T = TROOPS[t];
    const p = pos.clone().setY(0); this.g.world.collide(p, T.def.radius);
    const a = new Alien(T.brain, this, p, T.def);
    a.pos.y = 0; a.state = 'chase'; if (tag) a.tag = tag;
    a.yaw = Math.atan2(this.g.player.pos.x - p.x, this.g.player.pos.z - p.z);
    this.g.addEnemy(a);
    return a;
  }
  spawn(sp: Species, pos: THREE.Vector3) {
    const skins = BRAIN_SKIN[sp as Exclude<Species, 'general'>] ?? ['blade'];
    return this.troop(skins[Math.floor(Math.random() * skins.length)], pos);
  }
  /** reinforcements jog in from the nearest gate/barracks — no portals in Hạ Bì */
  summon(pos: THREE.Vector3, n: number, sp: Species[]) {
    audio.warHorn();
    for (let i = 0; i < n; i++) this.schedule(0.2 + i * 0.22, () => {
      if (!this.canSpawn(1)) return;
      const p = pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4));
      const a = this.spawn(sp[i % sp.length], p);
      this.g.fx.dustPuff(a.pos, 6);
    });
  }
  squad(center: THREE.Vector3, list: Troop[], tag?: string, yaw?: number) {
    const fw = yaw === undefined ? this.g.player.pos.clone().sub(center).setY(0).normalize() : new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const side = new THREE.Vector3(fw.z, 0, -fw.x);
    list.forEach((t, i) => {
      const row = Math.floor(i / 4), col = (i % 4) - 1.5;
      const front = t === 'heavy' || t === 'guard' || t === 'hamtran' ? 1.5 : t === 'archer' ? -2.5 : 0;
      const p = center.clone().addScaledVector(side, col * 2.2).addScaledVector(fw, front - row * 2.2);
      const a = this.troop(t, p, tag);
      this.g.fx.dustPuff(a.pos, 4);
    });
  }
  formationAt(pos: THREE.Vector3, yaw: number, list: Troop[]) {
    if (!this.canSpawn(list.length)) return;
    this.g.callout('LẬP TRẬN!', 'Quân Lữ Bố khép phương trận', 'normal', 'b');
    this.squad(pos, list, 'f', yaw);
  }
  sortie(from: THREE.Vector3, list: Troop[], title: string, sub: string, tag = 'sortie') {
    if (this.ended) return;
    audio.warHorn();
    this.g.callout(title, sub, 'break');
    list.forEach((t, i) => this.schedule(i * 0.25, () => { if (this.canSpawn(1)) { const a = this.troop(t, from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 5)), tag); this.g.fx.dustPuff(a.pos, 8); } }));
  }
  backgroundWave() {
    if (!this.canSpawn(5) || this.ended) return;
    const pl = this.g.player.pos;
    const pts = SALLY.filter((p) => p.distanceTo(pl) > 14 && p.distanceTo(pl) < 44);
    const at = pts.length ? pts[Math.floor(Math.random() * pts.length)] : SALLY[6];
    const heavy: Troop = Math.random() < 0.4 ? 'heavy' : Math.random() < 0.5 ? 'cav' : 'archer';
    this.sortie(at, ['blade', 'spear', heavy, 'spear', 'archer'], 'QUÂN TIẾP VIỆN', 'Lữ quân tràn ra từ ngõ hẻm', 'bg');
  }

  // =========================================================================== movement & ordnance reskins
  dashTo(a: Alien, to: THREE.Vector3) {
    const g = this.g, from = a.pos.clone();
    this.wfx.smokePuff(from, 6, 0.9, 0x8a7a6a, 1.4);
    a.pos.x = to.x; a.pos.z = to.z;
    const lim = g.world.limit - 2, d = Math.hypot(a.pos.x, a.pos.z);
    if (d > lim) { a.pos.x *= lim / d; a.pos.z *= lim / d; }
    g.world.collide(a.pos, a.radius);
    g.fx.dashLine(from, a.pos, this.theme((a as General).color ?? 0xffe0b0));
    g.fx.dustPuff(a.pos, 8); audio.dash();
  }
  blinkTo(a: Alien, to: THREE.Vector3) { this.dashTo(a, to); }
  roar(a: Alien) {
    for (const s of this.soldiers.list) if (s.alive && s.pos.distanceTo(a.pos) < 16) s.panicT = 2.5;
    for (const e of this.aliens) if (e.alive && e.pos.distanceTo(a.pos) < 24) e.buff = 1.6;
    this.wfx.dome(a.pos, 14, 0xff4a2a, 0.8); this.shakeAt(a.pos, 1);
    this.g.callout('CHIẾN CỔ!', 'Trống trận Hãm Trận vang dội — quân địch hăng máu', 'break');
  }
  fireBolt(from: THREE.Vector3, dir: THREE.Vector3, src: Alien | null, dmg: number, speed: number, kind: Parameters<WarCampaign['fireBolt']>[5], target?: Friendly, size = 1, tint?: number) {
    super.fireBolt(from, dir, src, dmg, speed, kind, target, size, tint ?? (kind === 'bolt' ? 0xe8d8b0 : kind === 'orb' ? 0xff7a2a : undefined));
    if (kind === 'bolt' || kind === 'javelin') {
      // swap the glowing bolt for a real arrow / crossbow quarrel
      const p = this.projs[this.projs.length - 1];
      const heavy = kind === 'javelin';
      const arrow = new THREE.Mesh(mergeBoxes([B(0.06, 0.06, heavy ? 1.4 : 1.0, 0, 0, 0, 0x6a4a2c), B(0.12, 0.12, 0.2, 0, 0, heavy ? 0.75 : 0.55, 0xc8ccd4), B(0.02, 0.18, 0.22, 0, 0, heavy ? -0.6 : -0.45, heavy ? 0xff8a3a : 0xe8e0c8)]), new THREE.MeshBasicMaterial({ vertexColors: true }));
      p.dir.copy(dir).normalize();
      arrow.position.copy(p.mesh.position);
      arrow.rotation.set(-Math.asin(p.dir.y), Math.atan2(p.dir.x, p.dir.z), 0, 'YXZ');
      removeWarObject(p.mesh); this.wfx.group.add(arrow); p.mesh = arrow;
    }
  }
  fireShell(from: THREE.Vector3, to: THREE.Vector3, src: Alien | null, dmg: number, flight: number, r: number, kind: Parameters<WarCampaign['fireShell']>[6] = 'shell', friendly = false) {
    super.fireShell(from, to, src, dmg, flight, r, kind, friendly);
    const s = this.shells[this.shells.length - 1];
    const mesh = s?.mesh as THREE.Mesh | null;
    if (mesh && kind === 'spear') { (mesh.material as THREE.MeshBasicMaterial).color.set(0xffc080); mesh.scale.set(0.5, 0.6, 0.5); }
    if (mesh && kind === 'shell') { (mesh.material as THREE.MeshBasicMaterial).color.set(friendly ? 0xffe0a0 : 0x8a7a6a); mesh.scale.setScalar(2.2); }
  }
  /** Tào catapults — the G support call becomes a trebuchet barrage */
  callSupport() {
    const g = this.g, pl = g.player;
    if (!this.supportOn || this.supportCd > 0 || g.mode !== 'play' || this.locksInput || !pl.alive || this.lu) return;
    this.supportCd = 28;
    const target = pl.target?.alive ? pl.target.pos.clone() : pl.pos.clone().addScaledVector(pl.facing(), 12);
    for (let i = 0; i < 7; i++) this.schedule(i * 0.22, () => {
      const p = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 9, 0, (Math.random() - 0.5) * 9));
      this.fireShell(new THREE.Vector3(p.x * 0.3, 30, 70), p, null, 60, 1.6, 3.2, 'shell', true);
    });
    this.say('TÀO THÁO', 'Máy bắn đá — phóng!', C_CAO);
    g.callout('MÁY BẮN ĐÁ TÀO QUÂN', 'Đá tảng trút xuống mục tiêu', 'normal');
    audio.warHorn();
  }

  fireTrap(p: THREE.Vector3, r: number, delay: number, src: Alien | null) {
    this.wfx.telegraph(p, r, delay, 0xff6a2a);
    this.schedule(delay, () => {
      if (this.ended) return;
      if (this.depthAt(p) > 0.3) { this.wfx.smokePuff(p, 14, 1.4, 0xe0e8ec, 2.4); if (Math.random() < 0.5) this.g.damageNumber(p.clone().setY(1.5), 0, 'info', 'NƯỚC DẬP LỬA'); audio.wind?.(); return; }
      this.wfx.explosion(p.clone().setY(0.4), 1.3, 0xff6a2a, { fire: 6 });
      this.aoe(p, r, 16, src, true);
      this.alienAoe(p, r, 20);
      this.hazards.push({ pos: p.clone(), r, until: this.ct + 6, tick: 0.5, src });
      audio.explode(1);
    });
  }
  /** Bát Bách Kỵ: telegraphed lanes, then ghost riders thunder through */
  cavalryLanes(center: THREE.Vector3, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const off = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar((i - (n - 1) / 2) * 5 + (Math.random() - 0.5) * 2);
      const from = center.clone().add(off).addScaledVector(dir, -20).setY(0);
      this.schedule(i * 0.35, () => {
        this.wfx.lineTele(from, dir, 40, 3, 1.25, 0xff6a2a);
        this.schedule(1.25, () => {
          if (this.ended) return;
          this.line(from, dir, 40, 3, 20, null, true);
          for (let k = 0; k <= 8; k++) this.g.fx.dustPuff(from.clone().addScaledVector(dir, k * 5), 4);
          this.g.fx.dashLine(from.clone().setY(1.2), from.clone().addScaledVector(dir, 40).setY(1.2), this.theme(0xff6a2a));
          this.shakeAt(from.clone().addScaledVector(dir, 20), 0.5); audio.stomp?.();
          if (this.canSpawn(1) && Math.random() < 0.6) this.troop('cav', from.clone().addScaledVector(dir, 38));
        });
      });
    }
  }

  // =========================================================================== bosses
  private enterGeneral(id: HBBoss, pos: THREE.Vector3, quick = false) {
    const g = this.g;
    const b = makeHBBoss(id, this, pos.clone().setY(0));
    b.cine = !quick; b.pos.y = 0;
    g.addEnemy(b); this.bosses.push(b);
    this.wfx.explosion(pos.clone().setY(0.4), 1.6, b.color, { fire: 0 });
    g.fx.dustPuff(pos, 24); this.shakeAt(pos, 1); audio.warHorn(); audio.gong();
    const lines: Record<HBBoss, string> = {
      gaoshun: 'Hãm Trận Doanh chưa từng lùi một bước. Hôm nay cũng vậy!',
      zhangliao: 'Trương Văn Viễn ở đây — kỵ binh Tịnh Châu, xung phong!',
      chengong: 'Tào Tháo... ngươi tưởng nước sông dìm chết được mưu kế của Trần Cung sao?',
      chenglian: 'Trên tường thành này, mỗi mũi tên đều đã khắc tên ngươi.',
    };
    g.banner = { text: b.label, sub: `— ${b.title} —`, t: g.realTime };
    this.bossSay(b, lines[id]);
    if (!quick) {
      this.cinematic(2.6, (t) => ({ pos: pos.clone().add(new THREE.Vector3(2.5, 1.8 + t * 0.4, 6 - t)), look: pos.clone().setY(b.height * 0.7), fov: 40 }));
      g.enemyFreeze = true;
      this.schedule(2.6, () => { g.enemyFreeze = false; b.cine = false; });
    }
    return b;
  }
  bossPhase(b: General, ph: number) {
    const g = this.g;
    g.shotAt('kill', b.pos); this.wfx.dome(b.pos, 10, b.color, 0.8);
    if (b.bid === 'gaoshun') { this.bossSay(b, 'Thiết Bích — BẤT ĐỘNG! Hãm Trận, theo ta!'); this.formationAt(b.pos.clone().addScaledVector(b.fw(), -3), b.yaw, ['hamtran', 'heavy', 'heavy']); }
    else if (b.bid === 'zhangliao') { b.speedMul = ph >= 3 ? 1.35 : 1.18; this.bossSay(b, ph >= 3 ? 'Uy chấn Tiêu Dao! Không ai cản được ta!' : 'Kỵ binh — vòng sườn!'); if (ph >= 3) this.setGrade(0xdfe8ff, 0.2); this.sortie(b.pos.clone().add(new THREE.Vector3(6, 0, 4)), ['cav', 'cav', 'cav'], 'THIẾT KỴ TĂNG VIỆN', 'Kỵ binh Tịnh Châu xông vào trận'); }
    else if (b.bid === 'chengong') { b.barrier = 700; this.bossSay(b, 'Bát Trận Đồ — khởi! Nước và lửa đều là binh của ta.'); this.setFlood(Math.max(this.flood.target, 0.85)); }
    else if (b.bid === 'chenglian') { this.bossSay(b, 'Tất cả nỏ thủ — bắn theo hiệu lệnh của ta!'); this.formationAt(b.pos.clone(), b.yaw, ['archer', 'archer', 'archer', 'guard']); }
  }
  onBossDown(b: General) {
    const g = this.g;
    this.bosses = this.bosses.filter((x) => x !== b);
    g.slowmo(0.15, 2); g.flash(0.8); g.shotAt('kill', b.pos);
    g.callout(`${b.label} BẠI TRẬN`, b.title, 'ult');
    this.wfx.explosion(b.center(), 2, b.color, { fire: 10 });
    const lines: Record<string, string> = { gaoshun: 'Hãm Trận... không lùi... chỉ ngã xuống.', zhangliao: 'Ta... tâm phục khẩu phục.', chengong: 'Tiếc thay... chủ công không nghe kế của ta...', chenglian: 'Nỏ đã gãy... dây đã đứt...' };
    this.bossSay(b, lines[b.bid] ?? '...');
    const o = this.obj('boss'); if (o) { o.cur = 1; o.done = true; }
    for (const a of this.aliens) if (a.alive && !a.isBoss && a.pos.distanceTo(b.pos) < 24) { a.state = 'stagger'; a.st = 0; a.stunT = 1.6; a.retreatT = 3; }
  }
  onKilled(e: Parameters<WarCampaign['onKilled']>[0]) {
    if (!(e instanceof Alien)) return;
    const g = this.g;
    this.chapterKills++; this.recentKills.push(this.ct);
    if (Math.random() < (e.def.kind === 'boss' ? 1 : 0.12)) this.dropOrb(e.pos);
    if (e.sp === 'herald') {
      g.callout('ĐÔ ÚY GỤC NGÃ!', 'Đội hình địch rối loạn', 'ult');
      for (const b of this.aliens) if (b.alive && !b.isBoss && b.def.kind !== 'boss' && b.pos.distanceTo(e.pos) < 20) { b.state = 'stagger'; b.st = 0; b.stunT = 1.4; b.retreatT = 2; }
      const o = this.obj('captains'); if (o && !o.done) { o.cur++; if (o.cur >= o.max) o.done = true; }
    }
    if (e instanceof General) this.onBossDown(e);
    else if (e.def.kind === 'boss') { g.slowmo(0.3, 0.5); g.shotAt('kill', e.pos); }
    g.player.haki = Math.min(100, g.player.haki + (e.isBoss ? 40 : e.def.kind === 'boss' ? 12 : 3));
    const k = this.obj('kills'); if (k && !k.done) { k.cur = Math.min(k.max, k.cur + 1); if (k.cur >= k.max) k.done = true; }
  }

  // =========================================================================== allies: Tào Tháo's generals (roster heroes)
  rallyAllies(n: number) {
    const g = this.g;
    const pool = FIGHTERS.filter((id) => id !== this.hero && id !== 'chienthan');
    if (!this.lineup) {
      const lineup: CharId[] = pool.includes('quanvu') ? ['quanvu'] : [];
      const rest = pool.filter(id => id !== 'quanvu');
      while (lineup.length < n && rest.length) lineup.push(...rest.splice(Math.floor(Math.random() * rest.length), 1));
      this.lineup = lineup;
    }
    this.lineup.forEach((id, i) => this.schedule(0.6 + i * 0.7, () => {
      const p = this.fighter(id);
      const a = Math.PI + (i - (n - 1) / 2) * 0.6;
      const pos = g.player.pos.clone().add(new THREE.Vector3(Math.sin(a) * 6, 0, Math.cos(a) * 6 + 3)).setY(0);
      g.world.collide(pos, 0.5);
      p.maxHp = FIGHTER_INFO[id].hp; p.reset(pos.x, pos.z, a); p.opp = null; p.ai = new AllyAI(p, this); p.setVisible(true);
      this.allies.push(p); this.heroRefs.push(new FighterRef(p, false));
      g.fx.dustPuff(pos, 20); g.fx.ring(pos, 4, 0x7fb0ff, 0.5); this.alienAoe(pos, 5, 25, true);
      audio.warHorn();
      this.say(p.displayName, id === 'quanvu' ? 'Quan Vân Trường đến trợ trận! Lữ Bố, mau ra nhận đao!' : p.introQuote, FIGHTER_INFO[id].color);
    }));
  }
  deploy(at: THREE.Vector3, n: number) {
    for (let i = 0; i < n; i++) this.soldiers.add(new THREE.Vector3(at.x - 14 + (i % 10) * 3 + Math.random(), 0, at.z + 3 + Math.floor(i / 10) * 2.5));
  }
  private orderSoldiers(to: THREE.Vector3, spread = 12) {
    this.soldiers.list.forEach((s, i) => { s.home.set(to.x + ((i % 8) - 3.5) * (spread / 8) + (Math.random() - 0.5), 0, to.z + 3 + Math.floor(i / 8) * 2.2); });
  }

  // =========================================================================== structures helpers
  wreck(id: string) {
    const s = this.bf.structure(id); if (!s || !s.alive) return;
    s.alive = false;
    for (const c of s.colliders) { const i = this.bf.colliders.indexOf(c); if (i >= 0) this.bf.colliders.splice(i, 1); }
    s.grp.visible = false; if (s.rubble) s.rubble.visible = true;
  }
  structAlive(id: string) { return !!this.bf.structure(id)?.alive; }
  clearRams() { for (const r of this.rams) removeWarObject(r.grp); this.rams.length = 0; }
  spawnRam(from: THREE.Vector3, gate: string, target: THREE.Vector3) { const r = new Ram(from, target, gate, this.bf.root); this.rams.push(r); return r; }

  // =========================================================================== flood
  depthAt(p: THREE.Vector3) {
    if (this.flood.level <= -0.3) return 0;
    const d = Math.hypot(p.x, p.z);
    if (d > CITY_R - 1.5) return 0;
    if (d < 25 && !this.flood.plaza) return 0;
    return Math.max(0, this.flood.level);
  }
  setFlood(level: number, instant = false) {
    this.flood.target = level;
    if (instant) { this.flood.level = level; this.bf.setWater(level); }
  }
  breach(i: number) {
    const g = this.g, p = RIVER_BREACH[i];
    this.flood.breaches.push(p.clone());
    this.wfx.explosion(p.clone().setY(2), 3, 0x9fd8ff, { fire: 0 });
    this.wfx.shatter(p.clone().setY(3), new THREE.Vector3(6, 6, 3), [0x6e6a62, 0x5a5650, 0x7d786e], 50, 10, 9);
    this.wfx.smokePuff(p, 30, 2.4, 0xe0eef4, 3);
    this.shakeAt(p, 1.6); audio.collapse(2); audio.thunder();
    for (const a of this.aliens) if (a.alive && !a.isBoss && a.pos.distanceTo(p) < 12) { a.hp = 0; a.die(a.pos.clone().sub(p).setY(0).normalize(), g); }
    g.callout(i === 0 ? 'SÔNG NGHI VỠ ĐÊ!' : 'SÔNG TỨ TRÀN VÀO THÀNH!', 'Nước lũ cuồn cuộn đổ vào Hạ Bì', 'ult');
  }
  private tickFlood(dt: number) {
    const g = this.g, f = this.flood;
    f.level += (f.target - f.level) * Math.min(1, dt * 0.35);
    if (Math.abs(f.target - f.level) < 0.005) f.level = f.target;
    this.bf.setWater(f.level);
    const pl = g.player;
    const wade = (p: Player) => { const dpt = this.depthAt(p.pos); p.wadeMul = dpt > 0.1 ? Math.max(0.62, 1 - dpt * 0.42) : 1; return dpt; };
    const pd = wade(pl);
    for (const a of this.allies) wade(a);
    if (this.lu) wade(this.lu);
    if (f.level <= -0.3) return;
    // spray & splashes
    if (pd > 0.1 && pl.vel.lengthSq() > 4 && Math.random() < dt * 8) this.wfx.smokePuff(pl.pos, 2, 0.5, 0xd8eef6, 1.2);
    for (const b of f.breaches) if (Math.random() < dt * 6) this.wfx.smokePuff(b.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4)), 3, 1.6, 0xe6f2f8, 2.5);
    // current: push away from breaches, toward the south of the city
    const flow = (p: THREE.Vector3, out: THREE.Vector3) => {
      out.set(0, 0, 0);
      for (const b of f.breaches) { const d = p.distanceTo(b); if (d < 40) out.add(p.clone().sub(b).setY(0).normalize().multiplyScalar((1 - d / 40) * 2.6)); }
      return out.multiplyScalar(Math.max(0, f.level));
    };
    const v = new THREE.Vector3();
    this.drownT -= dt; const drown = this.drownT <= 0; if (drown) this.drownT = 0.5;
    for (const a of this.aliens) {
      if (!a.alive) continue;
      const dpt = this.depthAt(a.pos);
      a.speedMul = dpt > 0.1 ? (a.isBoss ? Math.max(0.78, 1 - dpt * 0.25) : Math.max(0.42, 1 - dpt * (a.quad ? 0.8 : 0.5))) : 1;
      if (dpt <= 0.1 || a.isBoss || a.pinned) continue;
      flow(a.pos, v);
      a.pos.addScaledVector(v, dt);
      if (drown && dpt > 0.5 && v.length() > 0.7) { a.chip(4, g); if (Math.random() < 0.3) this.wfx.smokePuff(a.pos, 3, 0.7, 0xd8eef6, 1.4); }
    }
    if (pd > 0.1 && !this.locksInput) { flow(pl.pos, v); pl.pos.addScaledVector(v, dt * 0.35); }
    for (const s of this.soldiers.list) if (s.alive && this.depthAt(s.pos) > 0.1) { flow(s.pos, v); s.pos.addScaledVector(v, dt * 0.6); }
    // obstacles swept away, then houses undermined
    this.sweepT -= dt;
    if (this.sweepT <= 0 && f.breaches.length) {
      this.sweepT = 0.7;
      if (f.level > 0.25) {
        const s = this.bf.structures.find((x) => x.alive && (x.kind === 'barrier' || x.kind === 'container') && this.depthAt(x.pos) > 0.2);
        if (s) { const dir = flow(s.pos, v).clone(); this.bf.destroy(s, dir.lengthSq() > 0.01 ? dir : undefined); if (Math.random() < 0.4) g.callout('CUỐN TRÔI!', 'Nước lũ cuốn phăng chướng ngại vật', 'normal'); }
      }
      if (f.level > 0.55 && (this.flags.housesDown ?? 0) < 10) {
        const s = this.bf.structures.find((x) => x.alive && x.kind === 'building' && f.breaches.some((b) => b.distanceTo(x.pos) < 18));
        if (s) { this.flags.housesDown = (this.flags.housesDown ?? 0) + 1; this.bf.destroy(s, flow(s.pos, v).clone()); }
      }
    }
  }

  // =========================================================================== per-frame extras
  update(dt: number, rd: number) {
    super.update(dt, rd);
    if (dt <= 0 || this.g.mode !== 'play' || (this.ended && !this.won)) return;
    const g = this.g;
    this.tickFlood(dt);
    // rams
    for (const r of this.rams) {
      if (!r.alive) continue;
      r.swing = Math.max(0, r.swing - dt * 2.5);
      r.log.position.z = Math.sin(r.swing * Math.PI) * 1.4;
      const gate = this.bf.structure(r.gate);
      const d = r.pos.distanceTo(r.target);
      if (d > 0.5 && !this.locksInput) {
        let escort = g.player.alive && g.player.pos.distanceTo(r.pos) < 11;
        if (!escort) escort = this.soldiers.list.some((s) => s.alive && s.pos.distanceTo(r.pos) < 8) || this.allies.some((a) => a.alive && a.pos.distanceTo(r.pos) < 10);
        const blocked = this.aliens.some((a) => a.alive && a.pos.distanceTo(r.pos) < 3.5);
        if (escort && !blocked) {
          const step = Math.min(d, dt * 1.9 * (this.depthAt(r.pos) > 0.2 ? 0.55 : 1));
          r.pos.addScaledVector(r.target.clone().sub(r.pos).normalize(), step);
          r.grp.position.copy(r.pos);
          if (Math.random() < dt * 3) g.fx.dustPuff(r.pos, 2);
        }
      } else if (d <= 0.5 && gate?.alive && !this.locksInput) {
        r.hitT -= dt;
        if (r.hitT <= 0) {
          r.hitT = 2.3; r.swing = 1;
          this.schedule(0.25, () => { if (!gate.alive) return; this.bf.damage(gate, 95, new THREE.Vector3(0, 0, -1)); this.shakeAt(gate.pos, 0.7); g.fx.dustPuff(gate.pos.clone().setY(1), 12); this.wfx.shatter(gate.pos.clone().setY(2), new THREE.Vector3(3, 2, 1), [0x4e3420, 0x3a3a3a], 8, 4, 4); audio.boom(); });
        }
      }
      if (this.soldiers.list.length && Math.floor(this.ct * 2) % 4 === 0) this.orderSoldiers(r.pos.clone().add(new THREE.Vector3(0, 0, 2)), 14);
    }
    // fire hazards burn friend and foe alike
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (this.ct > h.until || this.depthAt(h.pos) > 0.3) { if (this.depthAt(h.pos) > 0.3) this.wfx.smokePuff(h.pos, 8, 1.2, 0xe0e8ec, 2); this.hazards.splice(i, 1); continue; }
      h.tick -= dt;
      if (h.tick <= 0) { h.tick = 0.5; this.aoe(h.pos, h.r, 4, h.src, false); this.alienAoe(h.pos, h.r, 6); }
      if (Math.random() < dt * 10) g.fx.sparks(h.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * h.r, 0.3, (Math.random() - 0.5) * h.r)), 2, 0xff8a3a, 3);
    }
    // archer towers on the outer wall
    this.towerT -= dt;
    if (this.towerT <= 0 && this.chapter <= 2 && !this.ended && !this.locksInput) {
      this.towerT = 1.5;
      for (const s of this.bf.structures) {
        if (!s.alive || !s.id.startsWith('tower')) continue;
        let best: Friendly | null = null, bd = 30;
        for (const f of this.friendlies) { if (!f.alive) continue; const d = f.pos.distanceTo(s.pos); if (d < bd) { bd = d; best = f; } }
        if (best) { const from = s.pos.clone().setY(11); const dir = best.pos.clone().add(new THREE.Vector3(0, 1, 0)).sub(from).normalize(); this.fireBolt(from, dir, null, 8, 26, 'bolt', best); }
      }
    }
    // rain follows the camera
    this.rain.visible = this.rainOn;
    if (this.rainOn) {
      this.rain.position.set(g.camera.position.x, 0, g.camera.position.z);
      const a = this.rain.geometry.attributes.position as THREE.BufferAttribute, arr = a.array as Float32Array;
      for (let i = 0; i < arr.length; i += 6) { arr[i + 1] -= dt * 38; arr[i + 4] -= dt * 38; if (arr[i + 4] < 0) { const y = 26 + Math.random() * 6; arr[i + 1] = y; arr[i + 4] = y - 1.1; } }
      a.needsUpdate = true;
      if (Math.random() < dt * 0.25) { this.bf.lightning = 1; this.schedule(0.3, () => audio.thunder()); }
    }
    if (this.lu) this.tickFinale(dt);
  }

  // =========================================================================== chapters
  protected startChapter(n: number) {
    const g = this.g, ch = HB_CHAPTERS[n - 1];
    this.endFinale();
    this.clearChapter(); this.clearAllies(); this.clearRams();
    this.hazards.length = 0;
    this.bf.reset(); this.wfx.reset(); this.soldiers.clear();
    this.ended = this.won = false; this.defeat = ''; this.defeatDelay = null;
    this.sweepT = this.drownT = this.towerT = this.debrisT = this.chiT = 0;
    this.flood = { level: -1, target: -1, breaches: [], plaza: false }; this.bf.setWater(-1);
    this.sluice = [0, 0];
    g.world.limit = 84;
    const pl = g.player;
    pl.maxHp = FIGHTER_INFO[this.hero].hp; pl.wadeMul = 1;
    const start = [HB_START, new THREE.Vector3(0, 0, 45), new THREE.Vector3(0, 0, 40), new THREE.Vector3(0, 0, 43), new THREE.Vector3(0, 0, 14)][n - 1];
    pl.reset(start.x, start.z, Math.PI); pl.setVisible(true); pl.haki = n >= 4 ? 50 : 25;
    this.playerRef = new FighterRef(pl, true);
    g.resetWarCombat(); g.world.resetMood();
    g.camYaw = Math.PI; g.camPitch = 0.48; g.camFocus.copy(pl.pos).setY(1.1);
    this.chapter = n; this.ct = 0; this.flags = {}; this.chapterKills = 0; this.objectives = [];
    this.chapterStats = { ...g.stats };
    this.recentKills = []; this.radio = []; this.prevDodge = false;
    this.trk = { far: 0, spam: 0, air: 0, dodges: 0, hitsT: [], dodgeT: [] };
    this.tactic = 'swarm'; this.tacticT = 8; this.slotT = this.lightT = 0;
    this.advance = false; this.supportOn = n <= 4; this.supportCd = 6;
    this.capture.active = false; this.core.active = false;
    this.rainOn = n >= 3;
    (this.bf.skyMat.uniforms.uStorm as { value: number }).value = n >= 3 ? 1 : 0.3;
    this.bf.farIntensity = n >= 4 ? 1.8 : 1.2;
    this.heroic = n === 5 ? 1 : 0;
    this.setGrade(n >= 3 ? 0x9ab0c0 : 0xffd8a8, n >= 3 ? 0.18 : 0.08);
    // the siege leaves scars that persist chapter to chapter
    if (n >= 2) { this.wreck('outerGate'); this.wreck('tower0'); this.wreck('tower1'); }
    if (n >= 4) { this.setFlood(0.8, true); this.flood.breaches = RIVER_BREACH.map((p) => p.clone()); for (const s of this.bf.structures) if ((s.kind === 'barrier' || s.kind === 'container') && Math.hypot(s.pos.x, s.pos.z) > 25) this.wreck(s.id); this.bf.structures.filter((s) => s.kind === 'building' && RIVER_BREACH.some((b) => b.distanceTo(s.pos) < 16)).forEach((s) => this.wreck(s.id)); }
    if (n >= 5) this.wreck('innerGate');
    if (n <= 4) this.deploy(start, n === 1 ? 26 : 20);
    g.banner = { text: `CHƯƠNG ${ch.roman} — ${ch.name.toUpperCase()}`, sub: ch.sub, t: g.realTime };
    audio.gong();
    const S = this.schedule.bind(this);
    switch (n) {
      case 1: {
        this.cinematic(6, (t) => { const k = t / 6; return { pos: new THREE.Vector3(Math.sin(k * 1.4 - 0.7) * 50, 46 - k * 34, 96 - k * 22), look: new THREE.Vector3(0, 8 - k * 6, -10 + k * 66), fov: 52 }; });
        audio.warHorn();
        S(0.6, () => this.say('TÀO THÁO', 'Lữ Bố cố thủ Hạ Bì. Phá Nam Môn — đại quân ta sẽ tràn vào thành!', C_CAO));
        S(3.4, () => this.say('QUÁCH GIA', 'Tường thành dày, nỏ thủ đông. Hãy hộ tống Xung Xa áp sát cổng!', C_GUO));
        S(6.2, () => {
          this.spawnRam(new THREE.Vector3(0, 0, 70), 'outerGate', OUTER_GATE.clone().add(new THREE.Vector3(0, 0, 4.2)));
          this.objectives = [
            { id: 'ram', text: 'Hộ tống Xung Xa tới Nam Môn', cur: 1, max: 1, kind: 'bar' },
            { id: 'gate', text: 'Công phá Nam Môn', cur: 2600, max: 2600, kind: 'bar' },
            { id: 'towers', text: 'Phá tháp nỏ trên thành', cur: 0, max: 2, kind: 'count', optional: true },
          ];
          this.g.say(pl.introQuote);
        });
        S(8, () => { this.squad(new THREE.Vector3(-11, 0, 58), ['spear', 'spear', 'blade', 'blade', 'archer', 'archer'], 'w'); this.squad(new THREE.Vector3(11, 0, 58), ['blade', 'spear', 'spear', 'blade', 'archer', 'archer'], 'w'); this.say('TRINH SÁT', 'Quân Lữ Bố dàn trận trước cầu đá!', C_SCOUT); });
        S(30, () => this.sortie(new THREE.Vector3(-56, 0, 46), ['cav', 'cav', 'cav', 'cav'], 'KỴ BINH XUẤT THÀNH!', 'Thiết kỵ Tịnh Châu đánh vào sườn tây'));
        S(52, () => { this.squad(new THREE.Vector3(0, 0, 60), ['captain', 'heavy', 'heavy', 'spear', 'spear', 'archer'], 'w'); this.say('TRINH SÁT', 'Một Đô Úy dẫn trọng giáp giữ cầu! Hạ hắn, trận địch sẽ loạn!', C_SCOUT); });
        S(76, () => this.sortie(new THREE.Vector3(56, 0, 46), ['cav', 'cav', 'cav', 'spear', 'spear'], 'PHẢN CÔNG SƯỜN ĐÔNG!', 'Kỵ binh địch nhắm vào Xung Xa'));
        for (let k = 0; k < 8; k++) S(98 + k * 22, () => { if (!this.flags.gate) this.squad(new THREE.Vector3((Math.random() - 0.5) * 30, 0, 58), ['blade', 'spear', 'archer', Math.random() < 0.5 ? 'heavy' : 'cav'], 'w'); });
        break;
      }
      case 2: {
        this.objectives = [
          { id: 'captains', text: 'Hạ 3 Đô Úy chỉ huy phương trận', cur: 0, max: 3, kind: 'count' },
          { id: 'barracks', text: 'Phá doanh trại (chặn tiếp viện)', cur: 0, max: 3, kind: 'count', optional: true },
        ];
        S(0.5, () => this.say('TÀO THÁO', 'Vào được ngoại thành rồi! Nhưng Hãm Trận Doanh của Cao Thuận vẫn đứng vững...', C_CAO));
        S(2, () => { this.squad(new THREE.Vector3(-20, 0, 31), ['captain', 'heavy', 'heavy', 'spear', 'spear', 'archer'], 'f1'); this.squad(new THREE.Vector3(21, 0, 30), ['captain', 'heavy', 'heavy', 'blade', 'blade', 'archer'], 'f2'); this.squad(new THREE.Vector3(0, 0, 33), ['captain', 'guard', 'guard', 'spear', 'archer', 'archer'], 'f3'); });
        S(5, () => this.say('QUÁCH GIA', 'Phương trận được trọng giáp che chắn phía trước. Đánh vào sườn, hoặc dùng đòn nặng phá khiên!', C_GUO));
        S(40, () => this.sortie(new THREE.Vector3(-36, 0, 14), ['cav', 'cav', 'cav', 'blade', 'blade'], 'PHẢN CÔNG BẤT NGỜ!', 'Quân từ sân luyện quân lao ra'));
        S(70, () => this.sortie(new THREE.Vector3(36, 0, 14), ['hamtran', 'spear', 'spear', 'archer'], 'HÃM TRẬN XUẤT KÍCH', 'Tinh binh Hãm Trận Doanh tham chiến'));
        for (let k = 0; k < 10; k++) S(16 + k * 15, () => { for (const id of ['barracks0', 'barracks1', 'barracks2']) { const s = this.bf.structure(id); if (s?.alive && this.canSpawn(2) && !this.flags.boss) this.squad(s.pos.clone().add(new THREE.Vector3(0, 0, 4)), ['blade', 'spear'], 'bar'); } });
        break;
      }
      case 3: {
        this.objectives = [
          { id: 'sluice0', text: 'Phá Thủy Môn Tây (sông Nghi)', cur: 0, max: 1, kind: 'bar' },
          { id: 'sluice1', text: 'Phá Thủy Môn Đông (sông Tứ)', cur: 0, max: 1, kind: 'bar' },
        ];
        this.cinematic(5, (t) => { const k = t / 5; return { pos: new THREE.Vector3(-30 + k * 60, 40 - k * 10, -10 - k * 10), look: new THREE.Vector3(-30 + k * 60, 0, -50), fov: 50 }; });
        S(0.4, () => this.say('TUÂN DU', 'Lữ Bố dũng mà vô mưu. Thành Hạ Bì thấp hơn hai dòng sông Nghi, Tứ...', C_XUN));
        S(2.8, () => this.say('QUÁCH GIA', 'Phá hai Thủy Môn phía bắc — để nước sông nhấn chìm cả tòa thành!', C_GUO));
        S(5.2, () => { RIVER_BREACH.forEach((p, i) => this.squad(p.clone().add(new THREE.Vector3(i ? -4 : 4, 0, 5)), ['captain', 'guard', 'heavy', 'spear', 'archer', 'archer'], 'sl' + i)); this.g.callout('MỤC TIÊU', 'Đứng trong vùng Thủy Môn khi không còn địch để phá đê', 'normal'); });
        for (let k = 0; k < 10; k++) S(24 + k * 16, () => this.backgroundWave());
        break;
      }
      case 4: {
        this.objectives = [
          { id: 'ram', text: 'Hộ tống Xung Xa qua phố ngập', cur: 1, max: 1, kind: 'bar' },
          { id: 'gate', text: 'Công phá Nội Môn', cur: 2200, max: 2200, kind: 'bar' },
        ];
        S(0.5, () => this.say('TÀO THÁO', 'Nước đã ngập ngoại thành! Hạ Bì chỉ còn nội thành — tiến lên!', C_CAO));
        S(1.6, () => { this.rallyAllies(4); this.heroic = 1; g.banner = { text: 'HỘI QUÂN!', sub: 'Các đại tướng của Tào Tháo đã tới', t: g.realTime }; audio.heroicChord(); });
        S(4, () => this.spawnRam(new THREE.Vector3(0, 0, 47), 'innerGate', INNER_GATE.clone().add(new THREE.Vector3(0, 0, 4))));
        S(6, () => { this.enterGeneral('chenglian', new THREE.Vector3(0, 0, 30)); this.squad(new THREE.Vector3(0, 0, 32), ['heavy', 'heavy', 'guard', 'archer', 'archer', 'archer'], 'tl'); this.objectives.push({ id: 'boss', text: 'Đánh bại Thành Liêm', cur: 0, max: 1, kind: 'flag' }); });
        S(46, () => { this.say('LỮ BỐ', 'Lũ chuột nhắt nhà Tào! Kẻ nào dám bước lên Bạch Môn Lâu?!', C_LU); audio.doom(); this.cavalryLanes(g.player.pos.clone(), 3); this.g.callout('LỮ BỐ XUẤT KÍCH!', 'Xích Thố lao qua phố ngập — tránh khỏi vệt bụi!', 'break'); });
        for (let k = 0; k < 9; k++) S(22 + k * 17, () => this.backgroundWave());
        break;
      }
      case 5: this.startFinale(); break;
    }
  }

  protected chapterLogic(dt: number) {
    const g = this.g, f = this.flags;
    if (this.ended) return;
    const ram = this.rams[0];
    switch (this.chapter) {
      case 1: {
        const o = this.obj('ram'), gate = this.bf.structure('outerGate'), go = this.obj('gate'), to = this.obj('towers');
        if (o && ram) { o.cur = Math.max(0, ram.hp / ram.maxHp); if (ram.pos.distanceTo(ram.target) < 0.6) o.done = true; }
        if (go && gate) go.cur = Math.max(0, gate.hp);
        if (to) { to.cur = ['tower0', 'tower1'].filter((id) => !this.structAlive(id)).length; to.done = to.cur >= 2; }
        if (ram && !ram.alive && !f.gate) { this.lose('Xung Xa đã bị quân Lữ Bố phá hủy.'); break; }
        if (gate && !gate.alive && !f.gate) {
          f.gate = 1; if (go) { go.cur = 0; go.done = true; }
          g.slowmo(0.3, 1.2); this.shakeAt(gate.pos, 1.6); g.flash(0.4);
          g.banner = { text: 'NAM MÔN ĐÃ VỠ!', sub: 'Đại quân Tào tràn vào ngoại thành', t: g.realTime };
          this.cinematic(2.6, (t) => ({ pos: new THREE.Vector3(10 - t * 2, 6, 64), look: new THREE.Vector3(0, 2, 48), fov: 44 }), false);
          this.orderSoldiers(new THREE.Vector3(0, 0, 44), 16);
          this.schedule(3, () => {
            this.enterGeneral('zhangliao', new THREE.Vector3(0, 0, 43));
            this.sortie(new THREE.Vector3(-8, 0, 40), ['cav', 'cav', 'cav'], 'TRƯƠNG LIÊU PHẢN KÍCH', 'Kỵ binh tinh nhuệ lao qua cổng vỡ');
            this.objectives.push({ id: 'boss', text: 'Đánh bại Trương Liêu', cur: 0, max: 1, kind: 'flag' });
          });
        }
        if (f.gate && this.obj('boss')?.done && !f.done) { f.done = 1; g.banner = { text: 'NGOẠI THÀNH THẤT THỦ', sub: 'Trương Liêu bị bắt sống', t: g.realTime }; this.say('TÀO THÁO', 'Văn Viễn quả là hổ tướng... Tiến vào thành!', C_CAO); this.advanceTo(2); }
        break;
      }
      case 2: {
        const b = this.obj('barracks'); if (b) { b.cur = ['barracks0', 'barracks1', 'barracks2'].filter((id) => !this.structAlive(id)).length; b.done = b.cur >= 3; }
        if (this.obj('captains')?.done && !f.boss) {
          f.boss = 1;
          this.say('TRINH SÁT', 'Cao Thuận đích thân dẫn Hãm Trận Doanh trấn giữ Nội Môn!', C_SCOUT);
          this.schedule(2, () => { this.enterGeneral('gaoshun', new THREE.Vector3(0, 0, 30)); this.formationAt(new THREE.Vector3(0, 0, 32), 0, ['hamtran', 'heavy', 'heavy', 'spear']); this.objectives.push({ id: 'boss', text: 'Đánh bại Cao Thuận', cur: 0, max: 1, kind: 'flag' }); });
        }
        if (f.boss && this.obj('boss')?.done && !f.done) { f.done = 1; g.banner = { text: 'HÃM TRẬN DOANH TAN VỠ', sub: 'Nhưng nội thành vẫn kiên cố như bàn thạch...', t: g.realTime }; this.advanceTo(3); }
        break;
      }
      case 3: {
        const pl = g.player;
        RIVER_BREACH.forEach((p, i) => {
          const o = this.obj('sluice' + i); if (!o || o.done) return;
          const d = Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z);
          let foes = 0; for (const e of this.aliens) if (e.alive && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 8) foes++;
          if (d < 5.5 && pl.alive && pl.grounded && !this.locksInput) { if (foes === 0) this.sluice[i] += dt / 6; else if (Math.random() < dt) g.damageNumber(p.clone().setY(3), 0, 'info', 'CÒN QUÂN GIỮ ĐÊ'); }
          else this.sluice[i] = Math.max(0, this.sluice[i] - dt * 0.04);
          o.cur = Math.min(1, this.sluice[i]);
          if (Math.random() < dt * 3) g.fx.ring(p, 5.5, this.sluice[i] > 0 ? 0x9fd8ff : 0xffd27a, 0.5);
          if (this.sluice[i] >= 1) {
            o.done = true; this.breach(i);
            const both = this.objectives.filter((x) => x.id.startsWith('sluice') && x.done).length;
            this.setFlood(both >= 2 ? 0.62 : 0.3);
            this.cinematic(2.8, (t) => ({ pos: p.clone().add(new THREE.Vector3(p.x > 0 ? -12 : 12, 9 - t, 16)), look: p.clone().setY(1), fov: 46 }), false);
            if (both >= 2) {
              this.say('QUÁCH GIA', 'Cả hai dòng sông đã tràn vào! Trụ vững — Trần Cung sẽ dốc toàn lực phản công!', C_GUO);
              this.objectives.push({ id: 'hold', text: 'Trụ vững trước cuộc phản công', cur: 45, max: 45, kind: 'timer' });
              f.holdStart = this.ct;
              for (let k = 0; k < 4; k++) this.schedule(2 + k * 10, () => { this.backgroundWave(); if (k % 2) this.sortie(SALLY[4 + (k % 2)], ['guard', 'heavy', 'archer', 'spear'], 'TRẦN CUNG PHẢN CÔNG', 'Cận vệ tràn ra từ phía bắc'); for (let j = 0; j < 3; j++) this.fireTrap(g.player.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 14, 0, (Math.random() - 0.5) * 14)), 3, 1.4 + j * 0.3, null); });
              this.bossSayRaw('TRẦN CUNG', 'Nước lũ ư? Vậy thì lửa của ta sẽ cháy trên những mái nhà!');
            } else this.say('TUÂN DU', 'Một Thủy Môn đã vỡ! Mau tới cửa còn lại!', C_XUN);
          }
        });
        const hold = this.obj('hold');
        if (hold && !hold.done) { hold.cur = Math.max(0, 45 - (this.ct - f.holdStart)); if (hold.cur <= 0) { hold.done = true; this.enterGeneral('chengong', new THREE.Vector3(0, 0, -36)); this.squad(new THREE.Vector3(0, 0, -32), ['guard', 'guard', 'archer', 'archer'], 'tc'); this.objectives.push({ id: 'boss', text: 'Đánh bại Trần Cung', cur: 0, max: 1, kind: 'flag' }); } }
        if (hold?.done && this.obj('boss')?.done && !f.done) { f.done = 1; this.setFlood(0.8); g.banner = { text: 'HẠ BÌ CHÌM TRONG BIỂN NƯỚC', sub: 'Mưu sĩ Trần Cung đã bị bắt', t: g.realTime }; this.advanceTo(4); }
        break;
      }
      case 4: {
        const o = this.obj('ram'), go = this.obj('gate'), gate = this.bf.structure('innerGate');
        if (o && ram) { o.cur = Math.max(0, ram.hp / ram.maxHp); if (ram.pos.distanceTo(ram.target) < 0.6) o.done = true; }
        if (go && gate) { go.cur = Math.max(0, gate.hp); if (!gate.alive && !go.done) { go.done = true; go.cur = 0; g.banner = { text: 'NỘI MÔN ĐÃ VỠ!', sub: 'Con đường tới Bạch Môn Lâu đã mở', t: g.realTime }; this.shakeAt(gate.pos, 1.5); audio.collapse(2); } }
        if (ram && !ram.alive && gate?.alive) { this.lose('Xung Xa đã chìm giữa dòng nước lũ.'); break; }
        if (go?.done && this.obj('boss')?.done && !f.done) {
          f.done = 1;
          g.banner = { text: 'NỘI THÀNH THẤT THỦ', sub: 'Lữ Bố rút lên Bạch Môn Lâu', t: g.realTime };
          this.say('TÀO THÁO', 'Lữ Bố đã cùng đường! Bao vây Bạch Môn Lâu!', C_CAO);
          this.advanceTo(5);
        }
        break;
      }
    }
  }

  private advanceTo(chapter: number) {
    unlockHB(chapter);
    this.schedule(5, () => this.startChapter(chapter));
  }

  // =========================================================================== FINALE — Lữ Bố (roster fighter, Legendary DuelAI)
  private startFinale() {
    const g = this.g;
    this.soldiers.clear();
    g.world.limit = PLAZA_R;
    this.spectators.visible = true;
    this.supportOn = false;
    this.rainOn = true;
    (this.bf.skyMat.uniforms.uStorm as { value: number }).value = 0.85;
    this.setGrade(0xffb070, 0.18);
    const lu = this.fighter('chienthan');
    this.lu = lu; this.luPhase = 1; this.luMax = LU_HP;
    lu.maxHp = LU_HP; lu.reset(0, -9, 0);
    lu.setVisible(true); lu.ai = new DuelAI(g, lu, g.player, 3);
    this.applyLuStats();
    bindStoryBoss(g, lu);
    lu.invulnT = 6.4;
    this.objectives = [{ id: 'lu', text: 'Đánh bại Chiến Thần Lữ Bố', cur: LU_HP, max: LU_HP, kind: 'bar' }];
    this.cinematic(6.4, (t) => {
      const k = THREE.MathUtils.smoothstep(t, 0, 6);
      const look = new THREE.Vector3(0, 2.4 + (1 - k) * 12, -9 - (1 - k) * 14);
      return { pos: new THREE.Vector3(Math.sin(k * 1.6 - 0.8) * (16 - k * 8), 18 - k * 14, -6 + k * 13), look: k < 0.5 ? BML_POS.clone().setY(18 - k * 20).lerp(look, k * 2) : look, fov: 46 - k * 6 };
    });
    audio.doom(); audio.gong();
    this.schedule(0.4, () => this.say('TÀO THÁO', 'Lữ Phụng Tiên! Hạ Bì đã mất, sao còn chưa hàng?', C_CAO));
    this.schedule(2.6, () => this.bossSayRaw('LỮ BỐ', 'Hàng ư? Người có Lữ Bố — ngựa có Xích Thố! Thiên hạ ai dám đối đầu với Phương Thiên Họa Kích?!'));
    this.schedule(4.6, () => {
      g.banner = { text: 'LỮ BỐ', sub: '— CHIẾN THẦN VÔ SONG · BOT HUYỀN THOẠI —', t: g.realTime };
      g.fx.ring(lu.pos, 10, 0xff6a2a, 0.9); this.wfx.dome(lu.pos, 8, 0xff6a2a, 0.9); this.shakeAt(lu.pos, 1.4); audio.thunder();
    });
    this.schedule(6.4, () => { g.callout('QUYẾT CHIẾN!', 'Giai đoạn I · Phương Thiên Họa Kích', 'ult'); audio.draw(); });
  }
  private applyLuStats() {
    const lu = this.lu; if (!lu) return;
    setStoryBossSize(lu, LU_SCALE);
    lu.reachMul = 1.22; lu.dmgOut = [1.15, 1.3, 1.5][this.luPhase - 1]; lu.armorMul = [0.95, 0.88, 0.8][this.luPhase - 1];
    if (lu instanceof Lubao) lu.horse.mul = LU_SCALE;
    const ai = lu.ai; if (ai instanceof DuelAI) ai.lv = this.luPhase === 1 ? LEVELS[3] : this.luPhase === 2 ? LV_RED : LV_GOD;
  }
  endFinale() {
    const lu = this.lu; if (!lu) return;
    if (lu instanceof Lubao) lu.horse.mul = 1;
    releaseStoryBoss(this.g, lu);
    this.lu = null; this.spectators.visible = false; this.g.world.limit = 84;
  }
  private luTransition(ph: number) {
    const g = this.g, lu = this.lu!, pl = g.player;
    this.luPhase = ph; this.applyLuStats();
    lu.invulnT = 3.6; lu.haki = 100;
    g.slowmo(0.25, 1.4); g.flash(0.7);
    pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * (ph === 2 ? 0.25 : 0.3)); pl.invulnT = 3.6;
    this.cinematic(3.4, (t) => { const a = t * 0.9 + 0.4; return { pos: lu.pos.clone().add(new THREE.Vector3(Math.sin(a) * 7, 2.6 + t * 0.4, Math.cos(a) * 7)), look: lu.pos.clone().setY(2.2), fov: 42 }; });
    this.wfx.dome(lu.pos, 12, 0xff6a2a, 1); g.fx.ring(lu.pos, 14, 0xffd060, 1); this.shakeAt(lu.pos, 1.6); audio.thunder(); audio.boom();
    g.callout(`GIAI ĐOẠN ${ph === 2 ? 'II' : 'III'}`, LU_PHASES[ph - 1], 'ult');
    g.banner = { text: LU_PHASES[ph - 1].toUpperCase(), sub: ph === 2 ? 'Lữ Bố gọi Xích Thố — nước lũ tràn vào Bạch Môn Lâu' : 'Chiến Ý bùng cháy — Bạch Môn Lâu đang sụp đổ', t: g.realTime };
    this.say('TÀO QUÂN', ph === 2 ? 'Tướng quân! Giữ vững — toàn quân hò reo trợ uy!' : 'Hắn vẫn chưa ngã... nhưng hắn cũng đã kiệt sức rồi!', C_CAO);
    if (ph === 2) {
      this.bossSayRaw('LỮ BỐ', 'Xích Thố! Theo ta phá tan vòng vây này!');
      this.flood.plaza = true; this.flood.breaches = [BML_POS.clone().add(new THREE.Vector3(-12, 0, 6)), BML_POS.clone().add(new THREE.Vector3(12, 0, 6))]; this.setFlood(0.34);
      for (const b of this.flood.breaches) { this.wfx.explosion(b.clone().setY(2), 2.4, 0x9fd8ff, { fire: 0 }); this.wfx.smokePuff(b, 24, 2, 0xe0eef4, 3); }
      ['plaza0', 'plaza1'].forEach((id, i) => this.schedule(0.8 + i * 0.6, () => { const s = this.bf.structure(id); if (s?.alive) this.bf.destroy(s, new THREE.Vector3(i ? -1 : 1, 0, 0.6)); }));
      this.setGrade(0xff8a4a, 0.22);
    } else {
      this.bossSayRaw('LỮ BỐ', 'Thiên hạ vô song... chỉ có Lữ Bố ta!!');
      this.heroic = 1; this.setGrade(0xff3a2a, 0.3);
      ['plaza2', 'plaza3'].forEach((id, i) => this.schedule(0.6 + i * 0.6, () => { const s = this.bf.structure(id); if (s?.alive) this.bf.destroy(s, new THREE.Vector3(i ? -1 : 1, 0, -0.6)); }));
      this.debrisT = 5; this.chiT = 16;
    }
  }
  private tickFinale(dt: number) {
    const g = this.g, lu = this.lu!;
    const o = this.obj('lu'); if (o) o.cur = Math.max(0, lu.hp);
    if (this.ended || lu.state === 'dead' || this.locksInput || g.player.state === 'ult' || lu.state === 'ult') return;
    if (this.luPhase === 1 && lu.hp <= this.luMax * 0.66) this.luTransition(2);
    else if (this.luPhase === 2 && lu.hp <= this.luMax * 0.33) this.luTransition(3);
    if (this.locksInput) return;
    // embers & war-god aura scale with the phase
    if (Math.random() < dt * (this.luPhase * 6)) g.fx.sparks(lu.pos.clone().setY(1 + Math.random() * 2.5), 2, this.luPhase >= 3 ? 0xff3a2a : 0xff8a3a, 4);
    if (this.luPhase >= 3) {
      // Bạch Môn Lâu crumbles: falling masonry that hurts whoever stands beneath — including Lữ Bố
      this.debrisT -= dt;
      if (this.debrisT <= 0) {
        this.debrisT = 6 + Math.random() * 3;
        const pl = g.player;
        for (let i = 0; i < 3; i++) {
          const p = (i === 0 ? pl.pos.clone() : pl.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 12, 0, (Math.random() - 0.5) * 12))).setY(0);
          p.clampLength(0, PLAZA_R - 2);
          this.wfx.telegraph(p, 2.8, 1.5, 0xffa040);
          this.schedule(1.5, () => {
            if (this.ended || !this.lu) return;
            this.wfx.shatter(p.clone().setY(6), new THREE.Vector3(2.5, 2, 2.5), [0xd8d2c4, 0x34343e, 0x8a2a20], 18, 4, 2);
            this.wfx.smokePuff(p, 10, 1.4, 0xb8b0a4, 2); this.shakeAt(p, 0.7); audio.collapse(1);
            if (pl.alive && pl.pos.distanceTo(p) < 3.2) pl.takeHit(16, pl.pos.clone().sub(p).setY(0).normalize(), true);
            if (this.lu.alive && this.lu.pos.distanceTo(p) < 3.4) { this.lu.takeHit(40, this.lu.pos.clone().sub(p).setY(0).normalize(), true); g.callout('ĐÁ ĐỔ TRÚNG LỮ BỐ!', 'Dụ hắn vào vùng sụp đổ', 'break'); }
          });
        }
      }
      this.chiT -= dt;
      if (this.chiT <= 0) { this.chiT = 18; lu.haki = Math.min(100, lu.haki + 55); g.fx.ring(lu.pos, 5, 0xff3a2a, 0.5); g.damageNumber(lu.pos.clone().setY(3.4), 0, 'info', 'CHIẾN Ý BÙNG CHÁY'); }
    }
  }
  override onFighterDown(p: Player) {
    if (p !== this.lu || this.ended) return;
    if (this.luPhase < 3) {
      // a burst finished a phase early: Lữ Bố rises again into the next phase
      const lu = this.lu, keep = lu.pos.clone();
      lu.reset(keep.x, keep.z, lu.yaw); lu.maxHp = this.luMax;
      lu.hp = Math.round(this.luMax * (this.luPhase === 1 ? 0.6 : 0.3));
      this.luTransition(this.luPhase + 1);
      return;
    }
    this.victory();
  }
  private victory() {
    const g = this.g, lu = this.lu!;
    if (this.ended) return;
    this.ended = true; this.won = true;
    this.events.length = 0;
    this.objectives.forEach((o) => { o.cur = 0; o.done = true; });
    g.slowmo(0.15, 3); g.flash(1); g.shotAt('kill', lu.pos);
    this.wfx.dome(lu.pos, 14, 0xffd060, 1.2); g.fx.pillar(lu.pos.clone(), 0xff6a2a, 1.6, 2.2, 22);
    this.bossSayRaw('LỮ BỐ', 'Phương Thiên Họa Kích... cũng có ngày gãy sao...');
    this.cinematic(5.5, (t) => ({ pos: lu.pos.clone().add(new THREE.Vector3(Math.sin(t * 0.4) * 6, 2 + t * 0.6, 6 + t)), look: lu.pos.clone().setY(1), fov: 40 }), false);
    this.schedule(2.5, () => { g.banner = { text: 'CHIẾN THẮNG', sub: 'Lữ Bố bị bắt tại Bạch Môn Lâu — Hạ Bì thất thủ', t: g.realTime }; audio.heroicChord(); this.say('TÀO THÁO', 'Chiến Thần đã ngã. Từ nay Từ Châu thuộc về ta!', C_CAO); this.setFlood(0.1); this.rainOn = false; });
    this.schedule(8.5, () => { g.setMode('victory'); g.input.exitLock(); });
  }
}
