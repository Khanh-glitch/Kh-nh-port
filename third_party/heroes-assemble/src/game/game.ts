import { DuelArts } from './duelArts';
import { relayFaceExposure } from './arts/relayExposure';
import { renderRelaySplit } from './arts/relaySplit';
import { combatSfx } from './combatSfx';
import { CAMPAIGN_FLOOR, CAMPAIGN_NATIVE, campaignRasterHeight } from './campaignRaster';
import * as THREE from 'three';
import type { TowerRun } from './tower';
import type { WarCampaign } from './war/campaign';
import type { DCCampaign } from './dc/campaign';
import { ExpeditionOrbit, trackSun, type RenderPreset } from './orbit';
import { World, ARENA_R } from './world';
import { FX, THEMES } from './fx';
import { CONTACT_ULT } from './vfx/remaster/look';
import { PostFX } from './vfx/post';
import { UltimateCamera } from './ultimateCamera';
import { UltimateMotion } from './ultimateMotion';
import { Player, angDiff, type Target } from './player';
import { createFighter } from './fighterFactory';
import { FIGHTERS, FIGHTER_INFO, RIVALS, type CharId, type Party } from './roster';
import { HuVuong } from './hu';
import { Naruto } from './naruto';
import { BangVuc } from './bangvuc';
import { VoCuc } from './vocuc';
import { DuelAI } from './ai';
import { Enemy, type EKind } from './enemy';
import { Input, type DuelControls, type TeamControls } from './input';
import { audio } from './audio';
import { MOVES, type ProjDef, type React } from './moves';
import { TeamBattle } from './team/teamBattle';
import { enterTeamRenderQuality, teamRaster } from './team/renderQuality';
import { validTeamSetup, type TeamSetup } from './team/setup';
import { StormArena } from './arena/stormArena';
import type { KirinEnding } from './arts/kirinScore';

export type Mode = 'title' | 'play' | 'paused' | 'over' | 'victory' | 'interlude' | 'duelEnd';
export interface Callout { id: number; name: string; vi: string; tier: string; t: number; by: 'p' | 'b' }
export type Fighter = CharId;
export { FIGHTERS, FIGHTER_INFO };
export interface Duel { human: Fighter; foe: Fighter; level: number; wins: [number, number]; round: number; phase: 'intro' | 'fight' | 'ko' | 'result'; t: number; timer: number; maxTime: number; winner: 0 | 1 | null; koText: string; fightShown: boolean }
export const DUEL_R = 16;
export const DUEL_NAMES = Object.fromEntries(FIGHTERS.map(id => [id, FIGHTER_INFO[id].name.toUpperCase()])) as Record<Fighter, string>;
export const RANKS = [
  { min: 0, r: 'D', n: 'Dull' }, { min: 40, r: 'C', n: 'Cool' }, { min: 100, r: 'B', n: 'Bravo' }, { min: 180, r: 'A', n: 'Arashi!' },
  { min: 280, r: 'S', n: 'Sanken!' }, { min: 400, r: 'SS', n: 'Shura!!' }, { min: 550, r: 'SSS', n: 'Tenrai!!!' },
];
export const HUD_SKILLS = [
  { id: 'arashi', key: 'K' }, { id: 'mikazuki', key: '→K' }, { id: 'kojin', key: 'Lướt+K' }, { id: 'hien', key: '←K' }, { id: 'rakurai', key: 'Không+K' }, { id: 'senko', key: 'Giữ K' },
];

interface Proj { shooter?: Player; cuttable?: boolean; lc?: number; mesh: THREE.Object3D; pos: THREE.Vector3; dir: THREE.Vector3; speed: number; dist: number; range: number; owner: 'player' | 'enemy'; dmg: number; react: React; hit: Set<Target>; kind: string; radius: number; src?: Enemy }
type ProjectileOwner = Pick<Proj, 'shooter' | 'owner'>;
interface DmgNum { el: HTMLDivElement; pos: THREE.Vector3; t: number; life: number; active: boolean }
interface Shot { t: number; dur: number; id: string; anchor: THREE.Vector3; yaw: number; who: Player }

type DamageKind = 'hit' | 'crit' | 'player' | 'info';
interface DuelAuthority {
  headless: true;
  createFx: (scene: THREE.Scene) => FX;
  createPost?: () => PostFX;
  feedback?: (kind: 'shake' | 'flash' | 'speed', strength: number) => void;
  damage: (pos: THREE.Vector3, damage: number, kind: DamageKind, text?: string) => void;
}

export class Game {
  container!: HTMLElement;
  overlay!: HTMLElement;
  renderer!: THREE.WebGLRenderer;
  readonly headless: boolean;
  readonly manualView: boolean;
  readonly steppedFull: boolean;
  /** Presentation perspective only. Never swaps the engine's canonical seats. */
  viewSide: 0 | 1 = 0;
  get viewPlayer() { return this.viewSide === 1 && this.bot ? this.bot : this.player; }
  get viewOpponent() { return this.viewSide === 1 ? this.player : this.bot; }
  get onlineTeam() { return this.team?.online === true; }
  /** Random decisions that affect combat are independent of render, audio and GPU quality. */
  combatRandom: () => number = () => Math.random();
  combatRange(min: number, max: number) { return min + (max - min) * this.combatRandom(); }
  private readonly authority?: DuelAuthority;
  onlineDuel = false;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  post: PostFX;
  postMat: THREE.ShaderMaterial;
  lastKO = -10;
  world: World;
  tower: TowerRun | null = null;
  war: WarCampaign | DCCampaign | null = null;
  allyActing: Player | null = null;
  /** Offline training setup only. Online authority and playback both use the default. */
  kirinRehearsal?: KirinEnding;
  private islandArt: THREE.Object3D[];
  private matchRequest = 0;
  orbit = new ExpeditionOrbit(); preset: RenderPreset = 'auto'; targetPixels = 520; fps = 60;
  private campaignRaster = false;
  private campaignPixels = CAMPAIGN_NATIVE;
  private cost = 16.7; private lastBudget = 0; private slowFrames=0; private fastFrames=0;
  setPreset(p:RenderPreset){this.preset=p;this.targetPixels=p==='balanced'?360:520;this.resize();}
  private budget(ms:number){
    if ((!this.tower && !this.campaignRaster) || this.mode !== 'play' || document.hidden || ms <= 0 || ms > 500) return;
    this.cost += (ms - this.cost) * .055;
    this.fps = Math.min(240, 1000 / this.cost);
    if (this.preset !== 'auto') return;
    this.slowFrames = this.cost > 26 ? this.slowFrames + 1 : 0;
    this.fastFrames = this.cost < 15.7 ? this.fastFrames + 1 : 0;
    // Reallocate rarely and outside authored cutaways. Campaigns only fall
    // back within the *added* resolution headroom; shadows and FX stay on.
    if (this.realTime - this.lastBudget < 4 || (this.campaignRaster && (this.ultimateCamera.caster || this.war?.bars))) return;
    const pixels = this.tower ? this.targetPixels : this.campaignPixels;
    const min = this.tower ? 320 : CAMPAIGN_FLOOR;
    const max = this.tower ? 600 : CAMPAIGN_NATIVE;
    const next = this.slowFrames > 50 ? Math.max(min, pixels - 64) : this.fastFrames > 200 ? Math.min(max, pixels + 48) : pixels;
    if (next !== pixels) {
      if (this.tower) this.targetPixels = next; else this.campaignPixels = next;
      this.lastBudget = this.realTime; this.slowFrames = this.fastFrames = 0; this.resize();
    }
  }
  fx: FX;
  input: Input;
  player: Player;
  private envGrade = { col: 0xffffff, amt: 0 };
  gradeEnvironment(col: number, amount: number) {
    if (this.allyActing) return;
    if (amount >= this.envGrade.amt) this.envGrade.col = col;
    this.envGrade.amt = Math.max(this.envGrade.amt, amount);
  }
  private actors = new Map<CharId, Player>();
  private mirrors = new Map<CharId, Player>();
  private campaignChar: CharId = 'kaito';
  private baseColliders = 0;
  get kaito() { return this.actor('kaito'); }
  get mihawk() { return this.actor('mihawk'); }
  private actor(id: CharId, mirror = false) {
    const actors = mirror ? this.mirrors : this.actors;
    let actor = actors.get(id);
    if (!actor) {
      actor = createFighter(this, id); actors.set(id, actor);
      if (!this.headless) this.post.prepareVictimInk(actor.root);
    }
    return actor;
  }
  private allActors() { return [...this.actors.values(), ...this.mirrors.values()]; }

  bot: Player | null = null;
  duel: Duel | null = null;
  /** Offline practice/team rules never participate in netplay. */
  team: TeamBattle | null = null;
  private stormArena?: StormArena;
  duelArts: DuelArts | null = null;
  get artDirector() { return this.team?.director ?? this.duelArts?.director; }
  get combatArena() { return this.team?.arena; }
  private teamQuality?: ReturnType<typeof enterTeamRenderQuality>;
  clashT = -10;
  camOff = 0;
  duelRing!: THREE.Mesh;
  enemies: Enemy[] = [];
  projs: Proj[] = [];
  private projectileSoundMove = new WeakMap<Proj,string>();
  mode: Mode = 'title';
  time = 0;
  realTime = 0;
  realDt = 0;
  timeScale = 1;
  slowT = 0; slowScale = 1;
  hitstopT = 0;
  trauma = 0;
  flashA = 0; speedA = 0; tintA = 0; hurtA = 0; darkA = 0; redA = 0;
  camYaw = Math.PI;
  /** A spectating client can aim from both fighters’ confirmed positions. */
  duelBearing: number | null = null;
  camPitch = 0.48;
  camDist = 10;
  camFocus = new THREE.Vector3(0, 1, 0);
  fovKick = 0;
  camKick = new THREE.Vector3();
  shot: Shot | null = null;
  readonly ultimateCamera = new UltimateCamera();
  private ultimateMotion?: UltimateMotion;
  private campaignCameraWeight = 0;
  /** The Ultimate screening room can compare against the original camera. */
  cinematicUltimates = true;
  enemyFreeze = false;
  godMode = false;
  voiceOn = true;
  // combat bookkeeping
  combo = 0; comboT = 0; stylePts = 0; rankIdx = 0;
  recent: string[] = [];
  wave = 0; queue: EKind[] = []; spawnT = 0; interT = 0;
  stats = { maxCombo: 0, kills: 0, time: 0, damage: 0, perfect: 0 };
  callouts: Callout[] = [];
  banner: { text: string; sub: string; t: number } | null = null;
  speech: { text: string; t: number; who?: string } | null = null;
  skillFailT = 0;
  calloutId = 0;
  marker: THREE.Mesh;
  dmgPool: DmgNum[] = [];
  raf = 0;
  last = performance.now();
  pixelScale = 3;
  onModeChange?: (m: Mode) => void;
  private disposed = false;
  private borrowedRenderer = false;
  cinematicPreparation?: import('./cinematicPreflight').CinematicPreparation;
  private swapOrder = false;

  constructor(authority: DuelAuthority);
  constructor(container: HTMLElement, overlay: HTMLElement, towerMode?: boolean, towerHero?: CharId, manual?: boolean | 'full', borrowedRenderer?: THREE.WebGLRenderer);
  constructor(container: HTMLElement | DuelAuthority, overlay?: HTMLElement, towerMode = false, towerHero: CharId = 'kaito', manual: boolean | 'full' = false, borrowedRenderer?: THREE.WebGLRenderer) {
    this.authority = 'headless' in container ? container : undefined;
    this.headless = !!this.authority;
    this.manualView = !!manual; this.steppedFull = manual === 'full';
    if (!('headless' in container) && overlay) {
      this.container = container;
      this.overlay = overlay;
      this.borrowedRenderer = !!borrowedRenderer;
      this.renderer = borrowedRenderer ?? new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = !manual || this.steppedFull;
      this.renderer.shadowMap.type = towerMode ? THREE.PCFShadowMap : THREE.BasicShadowMap;
      if (!borrowedRenderer) container.appendChild(this.renderer.domElement);
      if (!borrowedRenderer) this.renderer.domElement.style.imageRendering = 'pixelated';
      if (manual && !borrowedRenderer) Object.assign(this.renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });
    }
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.3, towerMode ? 2600 : 500);
    this.post = this.authority?.createPost?.() ?? new PostFX();
    if (manual) this.post.cinematic = false;
    if (!this.headless) this.post.hdr = this.renderer.extensions.has('EXT_color_buffer_float');
    this.postMat = this.post.comp;
    if (!this.headless) {
      this.ultimateMotion = new UltimateMotion();
      this.postMat.uniforms.uStageMarks.value = this.ultimateMotion.marks;
      this.postMat.uniforms.uStageInks.value = this.ultimateMotion.inks;
    }
    this.world = new World(this.scene, towerMode, this.headless, this.manualView && !this.steppedFull);
    this.baseColliders = this.world.colliders.length;
    this.islandArt = towerMode ? [] : this.scene.children.filter(o => !(o instanceof THREE.Light) && o !== this.world.sun.target);
    this.fx = this.authority?.createFx(this.scene) ?? new FX(this.scene);
    this.fx.camera = this.camera;
    this.fx.post = this.post;
    this.input = new Input(this.renderer?.domElement);
    this.input.orbitMode=towerMode;
    if (!towerMode) this.input.onLink = () => this.war?.callSupport();
    this.player = this.actor(towerMode ? towerHero : 'kaito');
    this.player.reset();
    this.duelRing = new THREE.Mesh(new THREE.RingGeometry(DUEL_R - 0.35, DUEL_R, 72), new THREE.MeshBasicMaterial({ color: 0xff5a6a, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
    this.duelRing.rotation.x = -Math.PI / 2; this.duelRing.position.y = 0.07; this.duelRing.visible = false;
    this.scene.add(this.duelRing);
    if (!towerMode && !this.headless && !manual) this.layoutTitle();
    this.marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
    this.marker.scale.y = 1.5;
    this.scene.add(this.marker);
    if (this.headless || !overlay) return;
    for (let i = 0; i < 40; i++) {
      const el = document.createElement('div');
      el.className = 'dmgnum';
      el.style.display = 'none';
      overlay.appendChild(el);
      this.dmgPool.push({ el, pos: new THREE.Vector3(), t: 0, life: 0.8, active: false });
    }
    this.resize();
    window.addEventListener('resize', this.resize);
    if (!manual) this.loop();
  }

  private gpuSuspended=false;
  private releaseGeometry(){
    const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
    this.scene.traverse(o=>{const m=o as THREE.Mesh;if(m.geometry)geometries.add(m.geometry);if(m.material)for(const mat of Array.isArray(m.material)?m.material:[m.material])materials.add(mat);if(o instanceof THREE.InstancedMesh)o.dispose();});
    geometries.forEach(v=>v.dispose());materials.forEach(v=>v.dispose());
  }
  suspendGPU(){
    if(this.gpuSuspended||this.disposed)return;this.gpuSuspended=true;
    // Release old-generation disposal listeners while its GL context is lost.
    // CPU buffers, uniforms, gameplay objects, input and the canvas stay alive.
    this.post.dispose();this.releaseGeometry();this.world.sun.shadow.dispose();this.world.sun.shadow.map=null;
    this.renderer.dispose();
  }
  restoreGPU(){
    if(!this.gpuSuspended||this.disposed)return;
    const canvas=this.renderer.domElement;
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(1);this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFShadowMap;
    this.post.hdr=this.renderer.extensions.has('EXT_color_buffer_float');
    this.post.restoreTargets();this.gpuSuspended=false;
    this.resize();this.orbit.reset();this.last=performance.now();this.render();
  }
  dispose() {
    combatSfx.stop();
    if (this.disposed) return;
    this.disposed=true;
    this.leaveTeam();
    this.duelArts?.dispose(); this.duelArts = null;
    this.stormArena?.dispose(); this.stormArena = undefined;
    if (!this.headless) { cancelAnimationFrame(this.raf); window.removeEventListener('resize', this.resize); }
    this.input.dispose();
    if (this.steppedFull && !this.borrowedRenderer) this.renderer.forceContextLoss();
    if (this.war) { this.war.dispose(); this.war = null; this.clearProjectiles(); }
    this.post.dispose();this.tower?.disposeArt();this.fx.disposeTextures();this.fx.ringGeo.dispose();this.fx.planeGeo.dispose();
    this.releaseGeometry();
    if (!this.headless && !this.borrowedRenderer) { if (!this.gpuSuspended) this.renderer.dispose(); this.renderer.domElement.remove(); }
    this.dmgPool.forEach(d=>d.el.remove());
  }

  resize = () => {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    this.pixelScale = Math.max(2, Math.round(h / (this.tower ? 360 : 300)));
    const classic = Math.max(1, Math.floor(h / this.pixelScale));
    const team = this.teamQuality ? teamRaster(w, h) : undefined;
    const lh = team?.sceneH ?? (this.tower ? Math.max(1, Math.min(h, this.targetPixels))
      : this.campaignRaster ? campaignRasterHeight(h, this.campaignPixels) : classic);
    const lw = team?.sceneW ?? Math.max(1, Math.round(w * lh / h));
    // 1v1 keeps its lightweight output raster. 3v3 uses the full Classic composite.
    if (this.borrowedRenderer) { /* loading rehearsal never changes the live canvas */ }
    else if (this.manualView && !this.steppedFull) this.renderer.setSize(lw, lh, false);
    else this.renderer.setSize(w, h, !this.manualView);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // Bloom is intentionally low-frequency. It retains the exact old
    // campaign raster while the color/depth pass gains actual scene detail.
    const bloomW = team?.bloomW ?? (this.campaignRaster ? Math.max(1, Math.round(w * classic / h)) : lw);
    const bloomH = team?.bloomH ?? (this.campaignRaster ? classic : lh);
    this.post.setSize(lw, lh, bloomW, bloomH);
  };

  private setCampaignRaster(enabled: boolean) {
    if (this.headless || this.manualView || this.world.towerMode || enabled === this.campaignRaster) return;
    this.campaignRaster = enabled;
    this.campaignPixels = CAMPAIGN_NATIVE;
    this.cost = 16.7; this.slowFrames = this.fastFrames = 0; this.lastBudget = this.realTime;
    this.resize();
  }

  setMode(m: Mode) { if (m !== 'play' && m !== 'interlude') combatSfx.stop(); this.mode = m; this.onModeChange?.(m); }

  start(heroId: CharId = this.campaignChar) {
    audio.init();
    this.campaignChar = heroId;
    this.resetMatch(true);
    this.setCampaignRaster(true);
    this.player = this.actor(heroId);
    // Preserve the original campaign HP target, while respecting kit durability differences.
    this.player.maxHp = Math.round(120 * FIGHTER_INFO[heroId].hp / 270);
    this.player.reset(); this.player.setVisible(true);
    this.wave = 0; this.queue = [];
    this.camYaw = Math.PI;
    this.setMode('play');
    this.nextWave();
    this.say2(this.player, this.player.introQuote);
  }
  async startWar(heroId: CharId, chapter = 1) {
    if (this.world.towerMode || this.disposed) return;
    audio.init();
    const request = ++this.matchRequest;
    const { WarCampaign } = await import('./war/campaign');
    if (this.disposed || request !== this.matchRequest) return;
    this.resetMatch(true);
    this.setCampaignRaster(true);
    this.player = this.actor(heroId);
    this.war = new WarCampaign(this, this.islandArt, id => this.actor(id));
    this.war.start(chapter);
    this.setMode('play');
  }

  /** Hải Quân Thành shares match lifecycle with War, not its maps or unlocks. */
  async startMarineford(heroId: CharId, chapter = 1) {
    if (this.world.towerMode || this.disposed) return;
    audio.init();
    const request = ++this.matchRequest;
    const [{ MarinefordCampaign }, { isMfBoss }] = await Promise.all([
      import('./marineford/campaign'), import('./marineford/chapters'),
    ]);
    if (this.disposed || request !== this.matchRequest) return;
    this.resetMatch(true);
    this.setCampaignRaster(true);
    this.player = this.actor(isMfBoss(heroId) ? 'kaito' : heroId);
    this.war = new MarinefordCampaign(this, this.islandArt, (id, mirror) => this.actor(id, !!mirror));
    this.war.start(chapter);
    this.setMode('play');
  }

  async startHaBi(heroId: CharId, chapter = 1) {
    if (this.world.towerMode || this.disposed) return;
    audio.init();
    const request = ++this.matchRequest;
    const { HaBiCampaign } = await import('./habi/campaign');
    if (this.disposed || request !== this.matchRequest) return;
    this.resetMatch(true);
    this.setCampaignRaster(true);
    this.player = this.actor(heroId === 'chienthan' ? 'quanvu' : heroId);
    this.war = new HaBiCampaign(this, this.islandArt, id => this.actor(id));
    this.war.start(chapter);
    this.setMode('play');
  }

  async startDC(heroId: CharId, chapter = 1) {
    if (this.world.towerMode || this.disposed) return;
    audio.init();
    const request = ++this.matchRequest;
    const { DCCampaign } = await import('./dc/campaign');
    if (this.disposed || request !== this.matchRequest) return;
    this.resetMatch(true);
    this.setCampaignRaster(true);
    this.player = this.actor(heroId);
    this.war = new DCCampaign(this, this.islandArt, (id, mirror) => this.actor(id, !!mirror));
    this.war.start(chapter);
    this.setMode('play');
  }

  retryWar() {
    if (!this.war) return;
    this.war.retry();
    this.setMode('play');
  }

  /** Reset transient shared combat state at a chapter boundary without switching arenas. */
  resetWarCombat() {
    this.clearProjectiles();
    this.fx.clearTransient();
    this.input.clear();
    this.enemyFreeze = false;
    this.slowT = 0; this.timeScale = 1; this.hitstopT = 0;
    this.combo = 0; this.comboT = 0; this.skillFailT = 0;
    this.speech = null; this.callouts = [];
    this.resetPresentation();
  }

  resetPresentation() {
    this.envGrade.amt = 0;
    this.shot = null;
    this.ultimateCamera.reset();
    this.ultimateMotion?.restore();
    this.ultimateMotion?.clearMarks();
    this.campaignCameraWeight = 0;
    this.fx.pillarClarity.value = this.fx.stageClarity.value = 0;
    if (!this.headless) {
      const u = this.postMat.uniforms;
      u.uStage.value = u.uClarity.value = u.uVictim.value = 0;
    }
    this.post.clearCuts();
    this.camKick.set(0, 0, 0); this.fovKick = 0; this.trauma = 0;
    this.flashA = this.speedA = this.tintA = this.hurtA = this.darkA = this.redA = 0;
    this.post.shocks.length = this.post.warps.length = 0;
    this.post.impact = this.post.impactCd = this.post.chroma = this.post.zoom = this.post.bloomBoost = 0;
    this.post.bars = this.post.barsTarget = this.post.gradeAmt = this.post.gradeTarget = 0;
    for (const n of this.dmgPool) { n.active = false; n.el.style.display = 'none'; }
  }

  inputLocked() { return !['play', 'interlude'].includes(this.mode) || (!!this.duel && this.duel.phase !== 'fight') ||
      !!this.war?.locksInput || !!this.team?.awaitingReplacement || !!this.artDirector?.cinematic; }

  layoutTitle() {
    this.kaito.reset(-2.7, 0, Math.PI / 2);
    this.mihawk.reset(2.7, 0, -Math.PI / 2);
    this.kaito.setVisible(true); this.mihawk.setVisible(true);
  }
  clearProjectiles(shooter?: Player) {
    if (!shooter) {
      for (const p of this.projs) this.removeProjectile(p);
      this.projs = [];
      return;
    }
    for (let i = this.projs.length - 1; i >= 0; i--) if (this.projs[i].shooter === shooter) {
      this.removeProjectile(this.projs[i]); this.projs.splice(i, 1);
    }
  }
  private leaveTeam() {
    if (!this.team) return;
    this.team.dispose();
    this.team = null;
    this.fx.clearTransient();
    if (this.teamQuality) {
      this.teamQuality.dispose();
      this.teamQuality = undefined;
      if (!this.disposed && !this.gpuSuspended) this.resize();
    }
  }
  private removeProjectile(p: Proj) {
    this.fx.removeObj(p.mesh);
  }
  private resetMatch(keepCampaignRaster = false) {
    this.leaveTeam();
    if (this.duelArts) {
      this.duelArts.dispose(); this.duelArts = null;
      this.teamQuality?.dispose(); this.teamQuality = undefined;
      if (!this.headless && !this.disposed) this.resize();
    }
    if (!keepCampaignRaster) this.setCampaignRaster(false);
    this.resetPresentation();
    this.matchRequest++;
    if (this.war) {
      this.war.dispose(); this.war = null;
      this.resetWarCombat();
    }
    this.enemies.forEach((e) => e.dispose(this.scene)); this.enemies = [];
    this.clearProjectiles();
    this.fx.clearTransient();
    this.duel = null; this.bot = null; this.onlineDuel = false;
    for (const p of this.allActors()) { p.ai = null; p.humanInput = null; p.opp = null; p.reset(); p.setVisible(false); }
    this.world.limit = ARENA_R; this.duelRing.visible = false; this.duelBearing = null;
    this.world.resetTerrain(); this.world.colliders.length = this.baseColliders;
    this.input.clear(); this.enemyFreeze = false;
    this.slowT = 0; this.timeScale = 1; this.hitstopT = 0;
    this.combo = 0; this.comboT = 0; this.stylePts = 0; this.rankIdx = 0; this.recent = [];
    this.wave = 0; this.queue = [];
    this.banner = null; this.speech = null; this.callouts = [];
    this.stats = { maxCombo: 0, kills: 0, time: 0, damage: 0, perfect: 0 };
  }
  returnToTitle() {
    this.resetMatch();
    this.player = this.kaito;
    this.layoutTitle();
    this.setMode('title');
    this.input.exitLock();
  }

  configureParty(party: Party) {
    for (const actor of this.allActors()) actor.setVisible(false);
    const hero = this.actor(party.hero), companion = this.actor(party.companion, party.hero === party.companion);
    hero.ai = null; hero.opp = null; companion.opp = null;
    hero.setVisible(true); companion.setVisible(true);
    this.player = hero; this.bot = companion;
    return companion;
  }

  // ---------------- 1v1 duel ----------------
  startDuel(human: Fighter, level: number, foeId: Fighter = RIVALS[human]) {
    audio.init();
    this.configureDuel(human, foeId, level);
  }
  startHumanDuel(human: Fighter, foe: Fighter, inputs: [DuelControls, DuelControls]) {
    this.configureDuel(human, foe, 0, inputs);
  }
  private configureDuel(human: Fighter, foeId: Fighter, level: number, inputs?: [DuelControls, DuelControls]) {
    this.resetMatch();
    this.onlineDuel = !!inputs;
    const hero = this.actor(human), foe = this.actor(foeId, human === foeId);
    this.player = hero; this.bot = foe;
    hero.maxHp = FIGHTER_INFO[human].hp; foe.maxHp = FIGHTER_INFO[foeId].hp;
    hero.setVisible(true); foe.setVisible(true);
    hero.opp = foe; foe.opp = hero;
    hero.humanInput = inputs?.[0] ?? null; foe.humanInput = inputs?.[1] ?? null;
    foe.ai = inputs ? null : new DuelAI(this, foe, hero, level);
    this.duel = { human, foe: foeId, level, wins: [0, 0], round: 1, phase: 'intro', t: 0, timer: 90, maxTime: 90, winner: null, koText: '', fightShown: false };
    this.world.limit = DUEL_R; this.duelRing.visible = true;
    // Shared R only: the original island, duel ring, collisions and lighting stay 1v1.
    if (!inputs) {
      this.duelArts = new DuelArts(this);
      if (!this.headless) { this.teamQuality = enterTeamRenderQuality(this); this.resize(); }
    }
    this.setupRound();
    this.setMode('play');
  }
  restartDuel() {
    if (this.onlineTeam) return;
    if (this.team) this.startTeam(this.team.setup);
    else if (this.duel && !this.onlineDuel) this.startDuel(this.duel.human, this.duel.level, this.duel.foe);
  }
  startTeam(setup: TeamSetup, controls?: [TeamControls, TeamControls]) {
    if (this.disposed || this.onlineDuel || this.world.towerMode || (controls && setup.training) || !validTeamSetup(setup)) throw new Error('Invalid team setup');
    if (!this.headless && !controls) audio.init();
    this.resetMatch();
    this.stormArena ??= new StormArena(this);
    const time = setup.training ? 999 : 180;
    this.duel = { human: setup.human[0], foe: setup.foe[0], level: setup.level, wins: [0, 0], round: 1,
      phase: 'intro', t: 0, timer: time, maxTime: time, winner: null, koText: '', fightShown: false };
    const team = this.team = new TeamBattle(this, { ...setup, human: [...setup.human], foe: [...setup.foe] },
      (id, side) => this.actor(id, side === 1), this.stormArena, this.islandArt, controls);
    this.swapOrder = false;
    team.setupMatch();
    if (!this.headless) {
      this.teamQuality = enterTeamRenderQuality(this);
      this.resize();
    }
    if (controls) { this.clashT = -10; this.camYaw = this.viewSide === 0 ? Math.PI : 0; }
    this.setMode('play');
  }
  setupRound() {
    this.duelArts?.reset();
    this.resetPresentation();
    const d = this.duel!;
    const hero = this.player, foe = this.bot!;
    this.clearProjectiles();
    this.fx.clearTransient();
    this.world.resetTerrain(); this.world.colliders.length = this.baseColliders;
    this.enemyFreeze = false;
    hero.reset(0, 7, Math.PI); foe.reset(0, -7, 0);
    foe.ai?.reset();
    this.camYaw = Math.PI; this.camOff = 0; this.duelBearing = null;
    if (this.onlineDuel) { this.clashT = -10; this.swapOrder = d.round % 2 === 0; }
    d.phase = 'intro'; d.t = 0; d.timer = d.maxTime; d.winner = null; d.fightShown = false;
    this.slowT = 0; this.timeScale = 1; this.hitstopT = 0;
    this.banner = { text: `HIỆP ${d.round}`, sub: `${DUEL_NAMES[d.human]}  VS  ${DUEL_NAMES[d.foe]}`, t: this.realTime };
    audio.gong();
    if (d.round === 1) this.say2(foe, foe.introQuote);
  }
  updateDuel(rd: number, dt: number) {
    const d = this.duel;
    if (!d) return;
    d.t += rd;
    if (d.phase === 'intro') {
      if (d.t > 1.55 && !d.fightShown) { d.fightShown = true; this.banner = { text: 'CHIẾN!', sub: 'Rút kiếm', t: this.realTime }; audio.draw(); this.flash(0.35); }
      if (d.t >= 2.2) {
        d.phase = 'fight';
        for (const p of [this.player, this.bot!]) { p.calmT = 0; p.applyStyle(1); }
      }
    } else if (d.phase === 'fight') {
      if (this.team?.setup.training || this.team?.holdingArtKO || this.duelArts?.director.busy) return;
      d.timer = Math.max(0, d.timer - ((this.onlineDuel || this.onlineTeam) ? rd : dt));
      if (d.timer <= 0) {
        const a = this.player, b = this.bot!;
        if (this.onlineDuel && Math.abs(a.hp / a.maxHp - b.hp / b.maxHp) < 1e-7) {
          d.phase = 'ko'; d.t = 0; d.winner = null; d.koText = 'HÒA HIỆP';
          this.banner = { text: 'HÒA HIỆP', sub: 'Cùng tỷ lệ sinh lực · Chưa ai ghi điểm', t: this.realTime };
          return;
        }
        const loser = a.hp / a.maxHp > b.hp / b.maxHp ? b : a.hp / a.maxHp < b.hp / b.maxHp ? a : b;
        this.onFighterDown(loser, true);
      }
    } else if (d.phase === 'ko') {
      if (d.t > 3.6) {
        if (this.team || d.wins[0] >= 2 || d.wins[1] >= 2) { d.phase = 'result'; this.setMode('duelEnd'); this.input.exitLock(); }
        else { d.round++; this.setupRound(); }
      }
    }
  }
  onFighterDown(p: Player, timeUp = false) {
    if (!timeUp && this.duelArts?.director.busy && this.duelArts.director.scene?.v === p) { this.duelArts.pendingDown = p; return; }
    if (this.team) { this.team.onDown(p, timeUp); return; }
    const d = this.duel;
    if (!d || d.phase === 'ko' || d.phase === 'result') return;
    d.phase = 'ko'; d.t = 0;
    const winner = p === this.player ? this.bot! : this.player;
    const wi = winner === this.player ? 0 : 1;
    d.wins[wi]++; d.winner = wi as 0 | 1;
    d.koText = timeUp ? 'HẾT GIỜ' : 'K.O.!';
    this.slowmo(0.15, 1.9); this.flash(0.9); this.shake(1.1);
    this.banner = { text: d.koText, sub: `${winner.displayName} thắng hiệp ${d.round}`, t: this.realTime };
    this.shotAt('kill', p.pos);
    audio.boom(); audio.thunder();
    const wt = this.themeOf(winner);
    this.fx.ring(p.pos, 8, 0xffffff, 0.8); this.fx.ring(p.pos, 12, wt.main, 1.0);
    this.fx.lightning(p.pos.clone(), 14, wt.main);
    this.fx.pillar(p.pos.clone(), wt.main, 1.4, 1.6, 18);
    this.fx.impact(p.pos.clone().setY(p.pos.y + 1), p.pos.clone().sub(winner.pos), 1.4, wt);
    this.fx.blast(p.pos, 16, 16); this.world.blast(p.pos, 18, 14);
    this.post.impactFrame(0.12, wt.impact);
    this.post.setGrade(wt.grade, 0.55); this.lastKO = this.realTime;
    winner.invulnT = 3; winner.opp = p;
    if (winner.char === 'mihawk') this.say2(winner, ['Ngươi còn quá non để chạm tới ta.', 'Kiếm của ngươi chưa đủ sắc.', 'Một nhát. Đủ rồi.'][Math.floor(Math.random() * 3)]);
    else this.say2(winner, winner.winQuotes[Math.floor(Math.random() * winner.winQuotes.length)]);
  }
  say2(who: Player, text: string) {
    if (this.war && who !== this.player) return;
    this.speech = { text, t: this.realTime, who: FIGHTER_INFO[who.char].short }; }

  // ---------------- clash / parry ----------------
  tryClash(a: Player, b: Player): boolean {
    if (!this.duel || ((this.onlineDuel || this.onlineTeam) && this.duel.phase !== 'fight') || this.time - this.clashT < 0.7) return false;
    if (b.state !== 'attack' || !b.move || b.invulnT > 0 || a.invulnT > 0) return false;
    const recent = this.time - b.lastSwingT < 0.1 && !b.swingHit;
    if (!(recent || b.imminentHit(0.07))) return false;
    this.clashT = this.time;
    const mid = a.pos.clone().add(b.pos).multiplyScalar(0.5).setY(1.4);
    this.fx.clash(mid, this.themeOf(a), this.themeOf(b));
    this.fx.blast(mid, 10, 10); this.world.blast(mid, 10, 8);
    audio.clang(); audio.clang();
    this.hitstop(0.17); this.shake(0.7); this.flash(0.5); this.slowmo(0.3, 0.6);
    this.callout(a.bladed && b.bladed ? 'KIẾM VA!' : 'VA CHẠM!', a.bladed && b.bladed ? 'Hai lưỡi kiếm giao nhau' : 'Hai đòn đánh triệt tiêu nhau', 'perfect', 'p');
    const dir = b.pos.clone().sub(a.pos).setY(0).normalize();
    a.recoil(dir.clone().negate(), 0.4, 8); b.recoil(dir, 0.4, 8);
    a.haki = Math.min(100, a.haki + 6); b.haki = Math.min(100, b.haki + 6);
    return true;
  }
  onParry(who: Player, atk: Target | null) {
    const c = who.pos.clone().setY(who.pos.y + 1.3).addScaledVector(who.facing(), 1.0);
    const th = this.themeOf(who);
    this.fx.clash(c, th, atk instanceof Player ? this.themeOf(atk) : th);
    this.fx.ring(who.pos, 6, th.main, 0.5);
    this.fx.runeCircle(() => who.pos, 0.7, th.main, 2.2);
    audio.clang(); audio.clang();
    this.hitstop(0.15); this.shake(0.7); this.flash(0.45); this.slowmo(0.25, 0.55);
    this.callout('ĐỠ ĐÒN HOÀN HẢO!', 'Yoru phản kích', 'perfect', who === this.player ? 'p' : 'b');
    who.haki = Math.min(100, who.haki + 10);
    if (atk?.alive && Math.abs(atk.pos.y - who.pos.y) < 4 && who.distTo(atk) < 6) {
      const dir = atk.pos.clone().sub(who.pos).setY(0).normalize();
      atk.recoil(dir, 0.7, 9);
      this.damageNumber(atk.pos.clone().setY(atk.pos.y + 2.3), 0, 'info', 'BỊ ĐỠ!');
    }
    who.startMove('m_hangeki');
  }
  cutProjectiles(by: Player, fw: THREE.Vector3, range: number, arc: number) {
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      if (!p.cuttable || !this.hostileProjectile(p, by) || Math.abs(p.pos.y - by.pos.y - 1) > 2.5) continue;
      const rel = p.pos.clone().sub(by.pos).setY(0);
      const d = rel.length();
      if (d > range + 0.6) continue;
      if (arc < 180 && d > 0.5 && rel.normalize().dot(fw) < Math.cos((arc * Math.PI) / 180)) continue;
      this.fx.dissipate(p.pos, p.kind); this.fx.ring(p.pos, 1.8, 0xffffff, 0.2, 0, true);
      this.fx.impact(p.pos, by.facing(), 0.75, this.themeOf(by));
      audio.clang();
      this.damageNumber(p.pos.clone().setY(p.pos.y + 0.8), 0, 'info', 'CHÉM TAN KIẾM KHÍ!');
      by.haki = Math.min(100, by.haki + 6);
      this.hitstop(0.05);
      this.fx.removeObj(p.mesh); this.projs.splice(i, 1);
    }
  }

  private resumeMode: 'play' | 'interlude' = 'play';
  pause(p: boolean) {
    if (p && (this.mode === 'play' || this.mode === 'interlude')) { this.resumeMode = this.mode; this.setMode('paused'); this.input.clear(); this.input.exitLock(); }
    else if (!p && this.mode === 'paused') { this.input.clear(); this.setMode(this.resumeMode); }
  }
  continueEndless() {
    if (this.war || this.tower || this.duel) return;
    this.setMode('play'); this.input.requestLock(); this.nextWave();
  }

  // ---------------- waves ----------------
  nextWave() {
    this.wave++;
    const w = this.wave;
    let g = 5, gun = 0, boss = 0;
    if (w === 2) { g = 7; gun = 2; }
    else if (w === 3) { g = 4; gun = 2; boss = 1; }
    else if (w > 3) { g = 5 + w; gun = 1 + Math.floor(w / 2); boss = w % 3 === 0 ? 1 : 0; }
    const q: EKind[] = [];
    for (let i = 0; i < g; i++) q.push('grunt');
    for (let i = 0; i < gun; i++) q.splice(Math.floor(Math.random() * q.length) + 1, 0, 'gunner');
    if (boss) q.unshift('boss');
    this.queue = q;
    this.spawnT = 1.2;
    this.banner = { text: `ĐỢT ${w}`, sub: boss ? 'Tetsu-Oni — Quỷ Sắt xuất hiện!' : w === 1 ? 'Bọn sơn tặc kéo đến' : 'Kẻ địch tăng viện', t: this.realTime };
    audio.gong();
  }
  spawnEnemy(kind: EKind) {
    let p = new THREE.Vector3();
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * Math.PI * 2, r = 12 + Math.random() * 7;
      p.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      if (p.distanceTo(this.player.pos) > 8) break;
    }
    const e = new Enemy(kind, this.scene, p);
    if (kind === 'boss') { e.pos.y = 16; this.say('Một khối sắt biết đi à? Thú vị.'); }
    e.yaw = Math.atan2(this.player.pos.x - p.x, this.player.pos.z - p.z);
    this.addEnemy(e);
  }
  addEnemy(enemy: Enemy) {
    this.enemies.push(enemy);
    if (!this.headless) this.post.prepareVictimInk(enemy.root);
  }
  requestToken(e: Enemy) {
    const max = this.wave >= 3 ? 3 : 2;
    const n = this.enemies.filter((x) => x.token).length;
    if (n < max && this.player.state !== 'dead') { e.token = true; return true; }
    e.atkCd = 0.5 + Math.random();
    return false;
  }
  countState(s: string) { return this.enemies.filter((e) => e.state === s).length; }

  // ---------------- combat callbacks ----------------
  themeOf(p?: Player | null) { return p?.theme ?? THEMES.kaito; }
  onHit(e: Target, d: number, sfx: 'light' | 'heavy' | 'huge', stop: number, shake: number, moveId: string, by0?: Player, dir?: THREE.Vector3, martial = false, contactFx = 0) {
    const by = by0 ?? this.player;
    const mine = by === this.player;
    if (mine) {
      this.war?.trackHit();
      this.combo++;
      this.comboT = 2.8;
      this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
      this.stats.damage += d;
      const reps = this.recent.filter((r) => r === moveId).length;
      this.stylePts = Math.min(720, this.stylePts + d * (reps === 0 ? 1.7 : reps === 1 ? 1.1 : 0.55) + (e.airborne ? 2 : 0));
      if (this.recent[this.recent.length - 1] !== moveId) { this.recent.push(moveId); if (this.recent.length > 5) this.recent.shift(); }
    }
    by.haki = Math.min(100, by.haki + d * (this.duel ? 0.42 : 0.4) * (1 + (mine && !this.onlineDuel && !this.onlineTeam ? this.rankIdx : 0) * 0.15));
    if (this.artDirector?.hasAuthoredImpact(by, e)) {
      // The staged surface contact owns the freeze, shake, sound and echo.
      // Keep damage reporting and resource accounting without a second flash.
      const anchor = e.center(); anchor.y += 0.8;
      this.damageNumber(anchor, d, e === this.viewPlayer ? 'player' : 'crit');
      return;
    }
    const allyHit = !mine && !!this.war && !by.bossActor;
    // A reserve's projectile can land after its update scope has ended.
    const delayedAssist = !this.post.stageScope && this.team?.isAssist(by);
    const stagedHit = this.post.stageScope || delayedAssist;
    const stagedFinish = this.artDirector?.ownsFinishFx(by, e);
    const authored = stagedFinish || this.artDirector?.ownsHitFx(by, e);
    if (!allyHit) { this.hitstop(stop); this.shake(shake * (delayedAssist ? .33 : 1)); }
    if (!authored && (!allyHit || Math.random() < 0.35)) {
      if (!combatSfx.swordEvent(by.char,by,moveId,'contact')) {
        if (martial || by.char === 'garou') audio.martialHit(sfx); else audio.hit(sfx);
      }
    }
    const c = e.center();
    // power: weight class + damage + airborne juggle bonus → drives size/brightness/post punch of the impact
    const base = sfx === 'huge' ? 0.9 : sfx === 'heavy' ? 0.6 : 0.32;
    const power = Math.min(1.4, base + Math.min(0.4, d / 70) + (e.airborne ? 0.05 : 0) + (this.combo > 0 && this.combo % 10 === 0 ? 0.3 : 0));
    const hdir = dir ? dir.clone() : c.clone().sub(by.pos).setY(0);
    const clearContact = by.state === 'ult' && (
      (by.char === 'kagetsu' && by.fired.has('fin')) || by.char === 'thienco' ||
      ((by.char === 'shiva' || by.char === 'vishnu' || by.char === 'brahma') && by.fired.has('imp'))
    );
    // Stage cues own the large accents; stock/Remaster hits stay local. The
    // .54 ceiling is below the generic shock and Thor's sky-bolt thresholds.
    if (!authored) this.fx.impact(c, hdir, stagedHit ? Math.min(power, .54) : power, this.themeOf(by), clearContact ? .94 : 0, contactFx | (by.state === 'ult' ? CONTACT_ULT : 0));
    if (power >= 0.85) {
      if (!stagedFinish) this.fx.blast(c, 7, 8 * power);
      this.world.blast(c, 8, 6 * power);
    }
    this.war?.onHitFx(c, power);
    if (allyHit) return;
    this.damageNumber(c.setY(c.y + 0.8), d, e === this.viewPlayer ? 'player' : sfx === 'huge' ? 'crit' : 'hit');
    if (sfx === 'huge') this.fovKick = (stagedHit ? .3 : 1) * (4 + power * 2);
    // directional camera kick: shove the frame along the blow
    this.camKick.addScaledVector(hdir.setY(0).normalize(), (stagedHit ? .52 : 1) * (0.12 + power * 0.22));
  }
  onEnemyKilled(e: Enemy) {
    this.stats.kills++;
    if (this.war) { this.war.onKilled(e); return; }
    this.player.haki = Math.min(100, this.player.haki + (e.kind === 'boss' ? 40 : 4));
    const remaining = this.enemies.filter((x) => x.alive).length + this.queue.length;
    const th = this.themeOf(this.player);
    if (e.kind === 'boss') {
      this.slowmo(0.15, 2); this.flash(0.8); this.callout('TETSU-ONI BẠI TRẬN', 'Quỷ Sắt đã gục ngã', 'ult'); this.shotAt('kill', e.pos);
      this.fx.pillar(e.pos.clone(), 0xffa040, 1.6, 2.2, 20); this.fx.lightning(e.pos.clone(), 16, th.main);
      this.post.impactFrame(0.12, 0xffd090); this.fx.blast(e.pos, 20, 18); this.world.blast(e.pos, 20, 14);
    } else if (remaining === 0) {
      this.slowmo(0.2, 1.2); this.flash(0.4); this.shotAt('kill', e.pos);
      this.fx.pillar(e.pos.clone(), th.main, 1.0, 1.2, 14); this.post.impactFrame(0.07, th.impact);
    } else this.fx.ring(e.pos, 2.2, th.main, 0.35);
  }
  onPlayerDamaged(_d: number) {
    this.stylePts *= 0.5;
    this.combo = 0;
    this.hurtA = 0.8;
    if (this.player.hp < 30 && Math.random() < 0.5) this.say('Hừ... vẫn chưa xong đâu.');
  }
  onPlayerDead() {
    if (this.war) { this.war.onPlayerDead(); return; }
    const request = this.matchRequest;
    this.slowmo(0.25, 2);
    this.say('Chưa... đủ mạnh...');
    setTimeout(() => { if (!this.disposed && request === this.matchRequest && this.player.state === 'dead') { this.setMode('over'); this.input.exitLock(); } }, 2200);
  }
  perfectDodge(who: Player = this.player) {
    if (who !== this.player && !this.onlineDuel && !this.onlineTeam) {
      who.counterT = 1.8; who.invulnT = 0.6; who.haki = Math.min(100, who.haki + 12);
      this.damageNumber(who.pos.clone().setY(who.pos.y + 2.4), 0, 'info', 'NÉ HOÀN HẢO');
      audio.perfect();
      return;
    }
    this.stats.perfect++;
    this.slowmo(0.28, 1.4);
    this.tintA = 1;
    who.counterT = 1.8;
    who.invulnT = 0.6;
    who.haki = Math.min(100, who.haki + 12);
    this.stylePts += 30;
    audio.perfect();
    this.callout('PERFECT!', 'Né hoàn hảo — nhấn J để phản đòn', 'perfect', who === this.player ? 'p' : 'b');
    this.fx.perfectDodge(who.pos, this.themeOf(who));
    this.fx.ghost(who.root, 0xff60c0, 0.45, 0.5);
    this.fx.ghost(who.root, 0x60e0ff, 0.6, 0.5);
  }
  flashSkillFail() { if (!this.allyActing) this.skillFailT = 0.4; }

  // ---------------- effects api ----------------
  hitstop(t: number) { if (this.allyActing) return; this.hitstopT = Math.max(this.hitstopT, t); }
  shake(a: number) {
    if (this.post.stageScope === 'assist') a *= .33;
    if (this.allyActing) a *= Math.max(0, 0.25 - this.allyActing.pos.distanceTo(this.player.pos) / 120);
    if (this.authority?.feedback) this.authority.feedback('shake', a);
    else this.trauma = Math.min(1.2, this.trauma + a);
  }
  flash(a: number) {
    if (this.allyActing) return;
    if (this.post.stageScope === 'assist') a = Math.min(a, .16);
    if (this.authority?.feedback) this.authority.feedback('flash', a);
    else this.flashA = Math.max(this.flashA, a);
  }
  speedLines(a: number) {
    if (this.allyActing) return;
    if (this.post.stageScope === 'assist') a = Math.min(a, .13);
    if (this.authority?.feedback) this.authority.feedback('speed', a);
    else this.speedA = Math.max(this.speedA, a);
  }
  slowmo(scale: number, dur: number) { if (this.allyActing) return; this.slowScale = scale; this.slowT = dur; }
  callout(name: string, vi: string, tier: string, by: 'p' | 'b' = 'p') {
    if (this.allyActing) { this.war?.allyCallout(this.allyActing, name); return; }
    this.callouts.push({ id: ++this.calloutId, name, vi, tier, t: this.realTime, by });
    if (this.callouts.length > 4) this.callouts.shift();
  }
  say(text: string) { if (!this.allyActing) this.say2(this.player, text); }
  speakMove(text: string) {
    if (!this.voiceOn || this.allyActing || typeof speechSynthesis === 'undefined') return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/[:—]/g, ' '));
      u.lang = 'ja-JP'; u.rate = 1.15; u.pitch = 0.7; u.volume = 0.9;
      const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith('ja'));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch { /* ignore */ }
  }
  damageNumber(pos: THREE.Vector3, d: number, kind: DamageKind, text?: string) {
    if (this.authority) { this.authority.damage(pos, d, kind, text); return; }
    if (this.allyActing) return;
    const n = this.dmgPool.find((x) => !x.active) || this.dmgPool[0];
    n.active = true; n.t = 0; n.life = kind === 'crit' ? 1.0 : 0.75;
    n.pos.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6));
    n.el.textContent = text ?? String(d);
    n.el.className = 'dmgnum dmg-' + kind;
    n.el.style.display = 'block';
  }
  directsUltimate(who: Player) {
    return !this.headless && this.cinematicUltimates && !this.onlineDuel && !this.tower &&
      who.state === 'ult' && this.ultimateCamera.directs(who);
  }
  cineShot(id: string, who: Player = this.player) {
    if (this.allyActing || (this.war && who !== this.player) || this.team?.isAssist(who)) return;
    // Existing special-move, KO and legacy showcase cuts can still use the old system.
    if (this.directsUltimate(who)) {
      if (this.shot?.id !== 'kill') this.shot = null;
      return;
    }
    const dur: Record<string, number> = { kojin: 1.0, utsusemi: 0.75, senko: 1.35, ult: 1.5, ultEnd: 1.6, m_kokuto: 1.0, m_hangeki: 0.75, m_senmetsu: 1.35, mult: 1.5, multEnd: 1.7, s_amenotejikara: 0.65, s_ameno_counter: 0.78, s_kirin: 1.2, s_ult: 1.45, s_ultEnd: 1.5, g_redirect_strike: 0.78, g_dragon_slayer: 1.3, g_ult: 1.35, g_ultEnd: 1.4, hvUlt: 1.7, hvUltEnd: 1.9, cnUlt: 1.7, cnUltEnd: 2.4, huDomain: 1.5, huUlt: 1.9, huUltEnd: 1.8,
      bvUlt: 2, bvUltEnd: 2.2, qtUlt: 1.6, qtUltEnd: 2, ice_zero: 1, lux_yata: 0.9,
      kg_ult: 1.5, kg_ultEnd: 1.7, b_ult: 1.8, b_ultEnd: 2, b_phanluc: 0.65, b_tinhhach: 1.1,
      tq_ult: 1.5, tq_ultEnd: 1.9, tq_phanquyen: 0.65, tq_daiphao: 1,
      kq_ult: 1.8, kq_ultEnd: 2.2, kq_hopchuong: 1, kq_phanchan: 0.65,
      vc_ult: 1.6, vc_ultEnd: 1.8, vc_counter: 0.65, vc_harmonic: 1.1,
      tv_ult: 1.8, tv_ultEnd: 2, tv_truy: 0.65, tv_vantram: 1.2,
      hl_ult: 1.8, hl_ultEnd: 2.2, hl_truy: 0.66, hl_quet: 1.3, th_ult: 1.6, th_ult2: 1.8, th_ultEnd: 2.2, th_truy: 0.62, th_tia: 1.2,
      gy_ult: 1.8, gy_ultEnd: 2.2, gy_vanthe: 1.4, mp_ult: 2.2, mp_ultEnd: 2.8,
      od_ult: 1.7, od_ultEnd: 1.8, lk_ult: 1.6, lk_ultEnd: 1.8,
      tr_ult: 1.05, tr_ultEnd: 1.6, tr_cuong_phong: 1.08,
      sv_ult: 1.55, sv_ultEnd: 1.75, vs_ult: 1.65, vs_ultEnd: 2.05, br_ult: 1.7, br_ultEnd: 1.85,
      lb_ult: 1.5, lb_ult2: 1.0, lb_ultEnd: 2.0, lb_van: 1.2, nv_ult: 1.8, nv_ult2: 1.5, nv_ultEnd: 2.1, nv_phan: 0.65, nv_fan: 1.2,
    };
    this.shot = { t: 0, dur: dur[id] ?? 1, id, anchor: who.pos.clone(), yaw: who.yaw, who };
  }
  shotAt(id: string, p: THREE.Vector3) { if (this.allyActing) return; this.shot = { t: 0, dur: 1.2, id, anchor: p.clone(), yaw: this.player.yaw, who: this.player }; }

  // ---------------- projectiles ----------------
  spawnProj(kind: ProjDef['kind'], pos: THREE.Vector3, dir: THREE.Vector3, p: ProjDef, by?: Player) {
    const mesh = this.fx.projMesh(kind);
    mesh.position.copy(pos);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    if (kind === 'giant') mesh.scale.set(1.2, 1.3, 1.2);
    const shooter = by ?? this.player;
    const radius =
      kind === 'hawkBig' ? 2.6
      : kind === 'dragonFire' ? 2.1
      : kind === 'giant' || kind === 'crossFangWave' ? 1.9
      : kind === 'fireball' ? 1.65
      : kind === 'hawk' || kind === 'fistWave' ? 1.55
      : kind === 'airBlade' || kind === 'yasaka' ? 1.25
      : kind === 'swallow' || kind === 'shuriken' ? 1.0
      : kind === 'senbon' ? 0.75
      : 1.4;
    const cuttable = kind === 'wave' || kind === 'swallow' || kind === 'shuriken' || kind === 'senbon' || kind === 'airBlade';
    this.projs.push({ mesh, pos: pos.clone(), dir, speed: p.speed, dist: 0, range: p.range, owner: shooter === this.player ? 'player' : 'enemy', shooter, cuttable, dmg: p.dmg, react: p.react, hit: new Set(), kind, radius });
    this.projectileSoundMove.set(this.projs[this.projs.length-1],shooter.move?.id ?? 'ult');
    const th = this.themeOf(shooter);
    const big = kind === 'hawkBig' || kind === 'giant' || kind === 'dragonFire' || kind === 'crossFangWave';
    const fire = kind === 'fireball' || kind === 'dragonFire';
    const pCol = fire ? 0xff6a18 : kind === 'hawk' || kind === 'hawkBig' ? 0xff3050 : th.main;
    this.fx.sparks(pos, big ? 16 : 10, pCol, 9);
    this.fx.ring(pos, big ? 3.8 : 2.0, pCol, 0.32, 0, true);
    if (kind === 'hawk' || kind === 'hawkBig') this.fx.inkBurst(pos, kind === 'hawkBig' ? 4 : 2.6, th.ink, 0.3);
    this.fx.star(pos, pCol, big ? 3.8 : 2.2, 0.16, 4);
    this.fx.light(pos, pCol, big ? 40 : 18, 0.3, 12);
    if (big) this.post.shockAt(pos, 0.9, 1.3, 0.52);
  }
  enemyShot(from: THREE.Vector3, dir: THREE.Vector3, src: Enemy) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.7), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffaa33).multiplyScalar(2.6) }));
    mesh.position.copy(from);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.scene.add(mesh);
    this.projs.push({ mesh, pos: from.clone(), dir, speed: 21, dist: 0, range: 34, owner: 'enemy', dmg: 8, react: 'heavy', hit: new Set(), kind: 'bullet', radius: 0.6, src });
    this.fx.sparks(from, 6, 0xffcc66, 5); this.fx.star(from, 0xffaa33, 1.4, 0.08, 4); this.fx.light(from, 0xffaa33, 12, 0.12, 6);
  }
  /** Both Tower fighters are allies. `shooter` disambiguates arena mirror matches. */
  hostileProjectile(p: ProjectileOwner, who: Player) {
    if (p.shooter) return this.team ? !this.team.sameSide(p.shooter, who) : this.duel ? p.shooter !== who : p.shooter.bossActor !== who.bossActor;
    return p.owner === 'enemy' && !who.bossActor;
  }
  /** Both projectile pools use the same live barriers before applying hits. */
  interceptProjectile(from: THREE.Vector3, to: THREE.Vector3, shot?: ProjectileOwner) {
    const blocks = (who: Player | null) => (who instanceof BangVuc || who instanceof VoCuc) && who.alive &&
      (!shot || this.hostileProjectile(shot, who)) && who.interceptProjectile(from, to);
    return blocks(this.player) || blocks(this.bot) || !!this.war?.allies.some(blocks) ||
      (!!shot && !!this.war?.foesOf(this.player)?.some(e => e instanceof Player && e.bossActor && blocks(e)));
  }
  /** seconds until the nearest hostile projectile reaches `pos` (Infinity if none is on course) */
  bulletThreat(pos: THREE.Vector3, me?: Player) {
    let best = me?.bossActor ? Infinity : this.war?.projThreat(pos) ?? Infinity;
    for (const p of this.projs) {
      if (!this.hostileProjectile(p, me ?? this.player) || Math.abs(pos.y + 1 - p.pos.y) > Math.max(1.7, p.radius)) continue;
      const rel = pos.clone().sub(p.pos).setY(0);
      const along = rel.dot(p.dir);
      if (along < 0) continue;
      const perp = rel.clone().addScaledVector(p.dir, -along).length();
      if (perp < Math.max(1.2, p.radius * 0.95)) best = Math.min(best, along / p.speed);
    }
    return best;
  }
  deflectBullets(by: Player, fw: THREE.Vector3, range: number, arc: number) {
    const pos = by.pos;
    this.war?.deflect(by, fw, range, arc);
    for (const p of this.projs) {
      if (!this.hostileProjectile(p, by) || p.kind !== 'bullet' || Math.abs(p.pos.y - pos.y) > 2.8) continue;
      const rel = p.pos.clone().sub(pos).setY(0);
      const d = rel.length();
      if (d > range) continue;
      if (arc < 180 && d > 0.5 && rel.normalize().dot(fw) < Math.cos((arc * Math.PI) / 180)) continue;
      p.owner = 'player'; p.shooter = by; p.hit.clear();
      p.speed = 34; p.dmg = 22; p.range = p.dist + 30;
      if (p.src && p.src.alive) p.dir = p.src.center().sub(p.pos).setY(0).normalize();
      else p.dir.negate();
      ((p.mesh as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(0x7fe6ff).multiplyScalar(2.6); this.fx.impact(p.pos, p.dir, 0.6, this.themeOf(by));
      audio.clang();
      this.fx.sparks(p.pos, 12, 0x7fe6ff, 8);
      this.damageNumber(p.pos.clone().setY(p.pos.y + 0.6), 0, 'info', 'PHẢN ĐẠN!');
      this.stylePts += 25;
      this.hitstop(0.05);
    }
  }
  updateProjs(dt: number) {
    const next = new THREE.Vector3();
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      const step = p.speed * dt;
      next.copy(p.pos).addScaledVector(p.dir, step);
      if (this.interceptProjectile(p.pos, next, p)) { this.removeProjectile(p); this.projs.splice(i, 1); continue; }
      p.pos.copy(next);
      p.dist += step;
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y = Math.atan2(p.dir.x, p.dir.z);
      const sh = p.shooter;
      const hk = p.kind === 'hawk' || p.kind === 'hawkBig';
      const fire = p.kind === 'fireball' || p.kind === 'dragonFire';
      const big = p.kind === 'giant' || p.kind === 'hawkBig' || p.kind === 'dragonFire' || p.kind === 'crossFangWave';
      if (sh || p.owner === 'player') {
        const targets = this.duel ? (sh?.opp ? [sh.opp] : []) : (sh && this.war?.foesOf(sh)) || this.enemies;
        if (p.kind !== 'bullet') for (let k = 0; k < (big ? 2 : 1); k++) this.fx.projTrail(p.pos, p.dir, p.kind, big, p.mesh, dt);
        if (big && Math.random() < 0.6) this.fx.debris(p.pos.clone(), 1);
        if ((big || fire) && p.dist - (p.lc ?? -9) > 3.2) {
          p.lc = p.dist;
          this.fx.crack(p.pos, big ? 2.6 : 1.7, fire ? 0xff5a18 : hk ? 0xff2448 : p.kind === 'crossFangWave' ? 0xff2e58 : 0x7fe6ff);
        }
        for (const e of targets) {
          if (!e.alive || p.hit.has(e)) continue;
          const dd = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
          const ytol = p.kind === 'hawk' ? 1.35 : big ? 3.5 : 2.5;
          if (dd < p.radius + e.radius && Math.abs(e.pos.y + 1 - p.pos.y - (big && !fire ? 1.5 : 0)) < ytol) {
            p.hit.add(e);
            const kb = p.kind === 'hawkBig' || p.kind === 'dragonFire' ? 11 : p.react === 'knock' ? 9 : big ? 9 : 4.5;
            const up = p.kind === 'hawkBig' || p.kind === 'dragonFire' ? 6 : p.react === 'knock' ? 4 : big ? 6 : 2;
            const hit = () => combatSfx.scopeMove(this.projectileSoundMove.get(p) ?? 'ult', () => (sh ?? this.player).strike(e, p.dmg, kb, up, p.react, p.dir.clone(), big || fire ? 'huge' : 'heavy', 0.06, 0.3, true));
            if (this.war && sh && sh !== this.player && !sh.bossActor) this.war.withAllyFx(sh, hit); else hit();
            if (p.kind === 'bullet' || p.kind === 'shuriken' || p.kind === 'senbon' || p.kind === 'fireball' || p.kind === 'yasaka') p.dist = p.range;
          }
        }
      } else {
        for(const pl of this.tower && this.bot ? [this.player,this.bot] : [this.player]) {
          const dd = Math.hypot(pl.pos.x - p.pos.x, pl.pos.z - p.pos.z);
          if (pl.alive && !p.hit.has(pl) && dd < p.radius && Math.abs(pl.pos.y + 1 - p.pos.y) < 1.3) {
            p.hit.add(pl);
            const connected = pl.takeHit(p.dmg, p.dir.clone(), false, p.src, 0, 0, false, true);
            if (connected || pl.invulnT > 0.26) { p.dist = p.range; break; }
          }
        }
      }
      if (p.dist >= p.range || (!this.tower && Math.hypot(p.pos.x, p.pos.z) > (this.war || this.team ? this.world.limit + 8 : 40))) {
        if (p.kind !== 'bullet') this.fx.dissipate(p.pos, p.kind);
        this.removeProjectile(p);
        this.projs.splice(i, 1);
      }
    }
  }

  // ---------------- main loop ----------------
  loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const elapsed=now-this.last; this.budget(elapsed);
    const rd = Math.min(0.05, elapsed / 1000);
    this.last = now;
    if(this.gpuSuspended||this.mode==='paused'||document.hidden){this.input.endFrame();return;}
    // Bounded simulation steps keep chain integration and collision stable on slower displays.
    const steps=this.tower?Math.max(1,Math.ceil(rd/(1/60))):1;
    for(let i=0;i<steps;i++){this.update(rd/steps);this.input.endFrame();}
    this.render();
  };

  update(rd: number) {
    this.realDt = rd;
    this.realTime += rd;
    const playing = this.mode === 'play' || this.mode === 'interlude';
    // time scale
    if (this.slowT > 0) { this.slowT -= rd; this.timeScale += (this.slowScale - this.timeScale) * Math.min(1, rd * 20); }
    else this.timeScale += (1 - this.timeScale) * Math.min(1, rd * 6);
    let dt = rd * this.timeScale;
    if (this.artDirector) dt = this.artDirector.stepClock(dt);
    if (this.hitstopT > 0) { this.hitstopT -= rd; dt = 0; }
    if (this.mode === 'paused' || this.mode === 'over' || this.mode === 'victory') dt = 0;

    if (this.mode === 'title') {
      this.camYaw += rd * 0.15;
      for (const fighter of this.allActors()) if (fighter.root.visible) fighter.update(rd);
    } else if (dt > 0 || (!this.onlineDuel && !this.onlineTeam && this.hitstopT > 0)) {
      this.time += dt;
      if (playing) this.stats.time += dt;
      this.tower?.update(dt);
      const first = this.swapOrder ? 1 : 0;
      if ((this.onlineDuel || this.onlineTeam) && this.bot) {
        // Avoid a permanent first-update advantage for the seat that created the room.
        if (this.swapOrder) { if (!this.team?.nativeRelayOwns(this.bot)) this.bot.update(dt); if (!this.team?.nativeRelayOwns(this.player)) this.player.update(dt); }
        else { if (!this.team?.nativeRelayOwns(this.player)) this.player.update(dt); if (!this.team?.nativeRelayOwns(this.bot)) this.bot.update(dt); }
        this.swapOrder = !this.swapOrder;
      } else {
        if (!this.team?.nativeRelayOwns(this.player)) this.player.update(dt);
        if (this.bot) { if (!this.bot.frozen && !this.inputLocked()) this.bot.ai?.update(dt); if (!this.team?.nativeRelayOwns(this.bot)) this.bot.update(dt); }
      }
      this.team?.update(dt, rd, first);
      this.duelArts?.update(dt, rd);
      this.tower?.afterActors(dt);
      for (const e of this.enemies) e.update(dt, this);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        if (this.enemies[i].dead) { this.enemies[i].dispose(this.scene); this.enemies.splice(i, 1); }
      }
      // enemy separation
      for (let i = 0; i < this.enemies.length; i++) for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i], b = this.enemies[j];
        if (a.pinned || b.pinned || !a.alive || !b.alive || Math.abs(a.pos.y - b.pos.y) > 2.5) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), m = a.radius + b.radius + 0.1;
        if (d < m && d > 0.001) { const p = (m - d) * 0.5; a.pos.x -= (dx / d) * p; a.pos.z -= (dz / d) * p; b.pos.x += (dx / d) * p; b.pos.z += (dz / d) * p; }
      }
      this.updateProjs(dt);
      this.team?.resolveDowns();
      if (playing && this.war) this.war.update(dt, rd);
      else this.world.update(dt, this.time);
      this.fx.rm?.watch(this.team ? this.team.allMembers().filter(m => m.p.root.visible).map(m => m.p) : [this.player, this.bot], dt, rd);
      this.artDirector?.afterStep(dt);
      this.fx.update(dt);
      // combo & style
      if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
      this.stylePts = Math.max(0, this.stylePts - dt * (6 + this.rankIdx * 4));
      // waves
      if (this.duel && !this.onlineDuel && !this.onlineTeam) this.updateDuel(rd, dt);
      if (this.mode === 'play' && !this.tower && !this.duel && !this.war && this.player.state !== 'dead') {
        this.spawnT -= dt;
        const alive = this.enemies.filter((e) => !e.dead).length;
        if (this.queue.length && this.spawnT <= 0 && alive < 6) { this.spawnEnemy(this.queue.shift()!); this.spawnT = 0.6 + Math.random() * 0.6; }
        if (!this.queue.length && alive === 0) {
          this.setMode('interlude');
          this.interT = 3.2;
          this.banner = { text: `ĐỢT ${this.wave} HOÀN THÀNH`, sub: 'Hồi phục 30 HP', t: this.realTime };
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 30);
          this.say(this.wave === 3 ? 'Kết thúc rồi. Thanh kiếm của ta vẫn chưa thỏa mãn.' : 'Chưa đủ để ta nóng người.');
        }
      }
      if (this.mode === 'interlude') {
        this.interT -= rd;
        if (this.interT <= 0) {
          if (this.wave === 3) { this.setMode('victory'); this.input.exitLock(); }
          else { this.setMode('play'); this.nextWave(); }
        }
      }
    }
    if ((this.onlineDuel || this.onlineTeam) && playing) this.updateDuel(rd, dt);
    if (this.mode !== 'title' && dt === 0 && this.mode !== 'paused') { this.fx.update(0); }
    if (this.mode === 'title') { this.fx.update(rd); this.world.update(rd, this.realTime); }
    // rank
    let ri = 0;
    RANKS.forEach((r, i) => { if (this.stylePts >= r.min) ri = i; });
    this.rankIdx = ri;
    if (!this.headless && !this.onlineTeam) this.present(rd);
  }

  /** Camera/HUD/graphics can advance independently of authoritative combat. */
  present(rd: number) {
    // decays (real time)
    this.flashA = Math.max(0, this.flashA - rd * 3.5);
    this.speedA = Math.max(0, this.speedA - rd * 1.5);
    this.tintA = Math.max(0, this.tintA - rd * 0.8);
    this.hurtA = Math.max(0, this.hurtA - rd * 1.5);
    this.trauma = Math.max(0, this.trauma - rd * 1.8);
    this.fovKick *= Math.max(0, 1 - rd * 5);
    this.skillFailT -= rd;
    const ua = this.player.state === 'ult' ? this.player : !this.war && this.bot?.state === 'ult' ? this.bot : null;
    const previous = this.ultimateCamera.caster;
    const active = previous?.state === 'ult' && (previous === this.player || (!this.war && previous === this.bot)) ? previous : ua;
    const teamScene = this.artDirector?.cinematic;
    this.ultimateCamera.sync(active && !teamScene && this.directsUltimate(active) ? active : null, this.camera.position, rd);
    if (teamScene) this.shot = null;
    const actors = this.bot ? [this.player, this.bot] : [this.player];
    const mood = actors.reduce((a, b) => b.moodDim > a.moodDim ? b : a, this.player);
    this.world.mood.dim = mood.moodDim; this.world.mood.tint.set(mood.moodCol); this.world.mood.amt = mood.moodDim > 0.04 ? mood.moodAmt : 0;
    const weatherDim = this.combatArena?.weatherDim ?? 0;
    if (weatherDim > .002) {
      this.world.mood.dim = Math.max(this.world.mood.dim, weatherDim);
      this.world.mood.tint.setHex(0x91b4ef);
      this.world.mood.amt = Math.max(this.world.mood.amt, weatherDim * .9);
    }
    this.world.applyMood(rd);
    this.combatArena?.applyWeather();
    const fieldDim = Math.max(0, ...actors.map(a => a instanceof HuVuong ? a.fieldK : a instanceof VoCuc ? a.domainK : 0));
    const darkWant = ua instanceof HuVuong ? (ua.ultT < 4.4 ? 0.55 : 0) : ua ? (ua.ultT < ua.ultIntroT ? 0.75 : 0) : fieldDim * 0.3;
    if (actors.some(a => a instanceof Naruto && a.modeTier === 2)) this.post.bloomBoost = Math.max(this.post.bloomBoost, 0.18);
    this.darkA += (darkWant - this.darkA) * Math.min(1, rd * 6);
    this.redA += ((this.mode === 'over' ? 0.8 : 0) - this.redA) * Math.min(1, rd * 2);
    // target marker
    const tg = this.viewPlayer.target;
    this.marker.visible = !!tg && tg.alive && this.mode === 'play' && !this.duel;
    if (tg) { this.marker.position.set(tg.pos.x, tg.pos.y + tg.height + 0.85 + Math.sin(this.realTime * 6) * 0.08, tg.pos.z); this.marker.rotation.y += rd * 4; }
    if (this.duel && this.bot) audio.updateMusic(0.35 + (1 - Math.min(this.player.hp / this.player.maxHp, this.bot.hp / this.bot.maxHp)) * 0.65);
    else if (this.war) audio.updateMusic(Math.min(1, 0.3 + this.war.aliveAliens() / 30 + this.rankIdx / 20 + (this.war.bosses.length || this.war.foesOf(this.player)?.some(e => e instanceof Player && e.alive) ? 0.35 : 0)), this.war.heroic);
    else audio.updateMusic(this.mode === 'title' ? 0 : Math.min(1, this.enemies.filter((e) => e.alive).length / 6 * 0.5 + this.rankIdx / 6 * 0.5 + (this.enemies.some((e) => e.kind === 'boss' && e.alive) ? 0.4 : 0)));
    this.updateCamera(rd);
    this.updateDmgNums(rd);
    // ---- cinematic post state ----
    this.fx.focus.copy(this.viewPlayer.pos);
    this.post.barsTarget = teamScene || this.shot || (this.duel && this.duel.phase === 'intro') ||
      (this.ultimateCamera.caster ? this.ultimateCamera.weight > .16 : ua && ua.ultT < 1.5) || this.war?.bars ? 1 : 0;
    if (ua) this.post.setGrade(this.themeOf(ua).grade, ua.ultT < 1.6 ? 0.45 : 0.2);
    else if (teamScene) { /* The Art timeline owns its colour grade. */ }
    else if (this.war) this.post.setGrade(this.war.grade.col, this.war.grade.amount);
    else if (this.envGrade.amt > 0.01) this.post.setGrade(this.envGrade.col, this.envGrade.amt);
    else if (this.realTime - this.lastKO > 2.5) this.post.setGrade(0xffffff, 0);
    this.envGrade.amt = Math.max(0, this.envGrade.amt - rd * 0.6);
    this.post.update(rd, this.camera);
  }

  updateCamera(rd: number) {
    if(this.tower){
      this.orbit.update(this,rd);trackSun(this.world.sun,this.player.pos);
      // Skill cutaways never override manual orbit in the expedition.
      if(this.shot){this.shot.t+=rd;if(this.shot.t>=this.shot.dur)this.shot=null;}
      return;
    }
    const inp = this.input;
    if (this.mode === 'play' || this.mode === 'interlude') {
      if (!this.duel) {
        this.camYaw -= inp.mouseDX * 0.0026;
        this.camYaw -= inp.camAxis() * rd * 2.4;
      } else this.camOff = THREE.MathUtils.clamp(this.camOff - inp.mouseDX * 0.0026 - inp.camAxis() * rd * 2.4, -1.5, 1.5);
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + inp.mouseDY * 0.0015, this.tower ? -0.28 : 0.2, this.tower ? 1.25 : 0.95);
    }
    const pl = this.viewPlayer;
    const focus = pl.pos.clone().setY(pl.pos.y * 0.6 + 1.1);
    let dist = this.mode === 'title' ? 7.5 : this.war ? 11.5 : 10;
    const tg = pl.target;
    if (!this.tower && !this.duel && tg && tg.alive && this.mode !== 'title') {
      const d = pl.distTo(tg);
      const war = this.war;
      const ascended = war && war.kind !== 'trump' ? war.bosses.find(b => b === tg && b.bid === 'kagetsu') : null;
      if (d < (ascended ? 16 : 12)) {
        focus.lerp(ascended ? ascended.center() : tg.pos.clone().setY(1 + tg.pos.y * 0.5), ascended ? 0.36 : 0.25);
        dist += Math.min(3, d * 0.2);
      }
      if (tg.kind === 'boss') dist += ascended ? 4.4 : 2.5;
    }
    let introFov = 0;
    if (this.mode === 'title') { focus.set(0, 1.25, 0); dist = 8.2; }
    else if (this.duel && this.bot) {
      const A = pl.pos, B = this.viewOpponent!.pos, d = this.duel;
      const sep = Math.hypot(A.x - B.x, A.z - B.z);
      focus.copy(A).lerp(B, this.team && sep > 16 ? Math.max(0.28, 0.5 - (sep - 16) * 0.011) : 0.5); focus.y = 1.05 + (A.y + B.y) * 0.3;
      dist = THREE.MathUtils.clamp(8.0 + sep * (this.team ? 0.55 : 0.62), 9.5, this.team ? 27 : 19);
      const lockYaw = this.duelBearing ?? Math.atan2(B.x - A.x, B.z - A.z);
      const sweep = d.phase === 'intro' ? Math.max(0, 1 - d.t / 2.2) * 1.1 : 0;
      this.camOff *= Math.exp(-rd * 0.45);
      this.camYaw += angDiff(this.camYaw, lockYaw + this.camOff + sweep) * (1 - Math.exp(-rd * (d.phase === 'intro' ? 5 : 3.2)));
      if (d.phase === 'intro') { introFov = -9 * Math.max(0, 1 - d.t / 2.2); dist *= 0.8 + 0.2 * Math.min(1, d.t / 2.2); }
      if (d.phase === 'ko' || d.phase === 'result') this.camYaw += rd * 0.12;
    }
    const k = 1 - Math.exp(-rd * 7);
    this.camFocus.lerp(focus, k);
    this.camDist += (dist - this.camDist) * k;
    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    const pos = new THREE.Vector3(this.camFocus.x - Math.sin(this.camYaw) * cp * this.camDist, this.camFocus.y + sp * this.camDist, this.camFocus.z - Math.cos(this.camYaw) * cp * this.camDist);
    const look = this.camFocus.clone();
    let fov = 46 + this.fovKick + introFov;
    if (this.shot) {
      const s = this.shot;
      s.t += rd;
      const w = Math.min(1, s.t / 0.12) * Math.min(1, (s.dur - s.t) / 0.25);
      const a = s.who.pos.clone();
      const fw = new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw));
      const rt = new THREE.Vector3(-fw.z, 0, fw.x);
      let sp2 = pos, sl = look;
      const sid = ({
        m_kokuto: 'kojin', m_hangeki: 'utsusemi', m_senmetsu: 'senko',
        s_ameno_counter: 'utsusemi', s_amenotejikara: 'utsusemi', s_kirin: 'senko',
        g_redirect_strike: 'utsusemi', g_dragon_slayer: 'senko',
        kg_ult: 'ult', kg_ultEnd: 'ultEnd', k_riposte: 'utsusemi', k_colossus: 'senko',
        b_ult: 'ult', b_ultEnd: 'ultEnd', b_phanluc: 'utsusemi', b_tinhhach: 'senko',
        tq_ult: 'ult', tq_ultEnd: 'ultEnd', tq_phanquyen: 'utsusemi', tq_daiphao: 'senko',
        kq_ult: 'ult', kq_ultEnd: 'ultEnd', kq_phanchan: 'utsusemi', kq_hopchuong: 'senko',
        vc_ult: 'ult', vc_ultEnd: 'ultEnd', vc_counter: 'utsusemi', vc_harmonic: 'senko',
        tv_ult: 'ult', tv_ultEnd: 'ultEnd', tv_truy: 'utsusemi', tv_vantram: 'senko',
        hl_ult: 'ult', hl_ultEnd: 'ultEnd', hl_truy: 'utsusemi', hl_quet: 'senko', th_ult: 'ult', th_ult2: 'ultEnd', th_ultEnd: 'ultEnd', th_truy: 'utsusemi', th_tia: 'senko',
        gy_ult: 'ult', gy_ultEnd: 'ultEnd', gy_vanthe: 'senko', mp_ult: 'ult', mp_ultEnd: 'ultEnd',
        od_ult: 'ult', od_ultEnd: 'ultEnd', lk_ult: 'ult', lk_ultEnd: 'ultEnd',
        tr_ult: 'ult', tr_ultEnd: 'ultEnd', tr_cuong_phong: 'senko',
        sv_ult: 'ult', sv_ultEnd: 'ultEnd', vs_ult: 'ult', vs_ultEnd: 'ultEnd', br_ult: 'ult', br_ultEnd: 'ultEnd',
        lb_ult: 'ult', lb_ult2: 'kojin', lb_ultEnd: 'ultEnd', lb_van: 'senko', nv_ult: 'ult', nv_ult2: 'senko', nv_ultEnd: 'ultEnd', nv_phan: 'utsusemi', nv_fan: 'senko',
      } as Record<string, string>)[s.id] ?? s.id;
      if (s.id === 'mult') { sp2 = a.clone().addScaledVector(fw, 3.0).addScaledVector(rt, 0.7).setY(a.y + 0.9 + s.t * 0.2); sl = a.clone().setY(a.y + 1.75); fov = 38 - s.t * 3; }
      else if (s.id === 'multEnd') { sp2 = a.clone().addScaledVector(fw, -5.5).addScaledVector(rt, 3.5).setY(2.7); sl = a.clone().addScaledVector(fw, 8).setY(1.3); fov = 54; }
      else if (sid === 'ult') { sp2 = a.clone().addScaledVector(fw, 3.4).addScaledVector(rt, 1.0).setY(a.y + 1.0 + s.t * 0.6); sl = a.clone().setY(a.y + 1.5 + s.t * 0.4); fov = 40 - s.t * 4; }
      else if (sid === 'ultEnd') { sp2 = a.clone().addScaledVector(fw, -5).addScaledVector(rt, 3).setY(a.y + 2.4); sl = a.clone().setY(1.2); fov = 50; }
      else if (sid === 'kojin') { sp2 = s.anchor.clone().addScaledVector(rt, 6).addScaledVector(fw, 3).setY(1.3); sl = a.clone().setY(1.1); fov = 52; }
      else if (sid === 'utsusemi') { const an = s.t * 2; sp2 = a.clone().add(new THREE.Vector3(Math.sin(s.yaw + 2 + an) * 4.5, 1.6, Math.cos(s.yaw + 2 + an) * 4.5)); sl = a.clone().setY(1.2); fov = 44; }
      else if (sid === 'senko') { sp2 = s.anchor.clone().add(new THREE.Vector3(Math.sin(s.t * 1.5) * 8, 7, Math.cos(s.t * 1.5) * 8)); sl = a.clone().setY(1); fov = 50; }
      else if (s.id === 's_ult') { sp2 = a.clone().addScaledVector(fw, 6.2).addScaledVector(rt, 2.2).setY(a.y + 1.8 + s.t * 0.5); sl = a.clone().setY(a.y + 3.1); fov = 48 - s.t * 3; }
      else if (s.id === 's_ultEnd') { sp2 = a.clone().addScaledVector(fw, -6.5).addScaledVector(rt, 4.2).setY(3.8); sl = a.clone().addScaledVector(fw, 9).setY(1.8); fov = 56; }
      else if (s.id === 'g_ult') { sp2 = a.clone().addScaledVector(fw, 2.7).addScaledVector(rt, -0.9).setY(a.y + 0.85 + s.t * 0.18); sl = a.clone().setY(a.y + 1.45); fov = 37 - s.t * 3; }
      else if (s.id === 'g_ultEnd') { sp2 = a.clone().addScaledVector(fw, -3.8).addScaledVector(rt, 2.6).setY(1.55); sl = a.clone().addScaledVector(fw, 5.5).setY(1.2); fov = 54; }
      else if (sid === 'hvUlt') { sp2 = a.clone().addScaledVector(fw, 4.2).addScaledVector(rt, 1.4).setY(0.7); sl = a.clone().setY(a.y + 2.4 + s.t * 0.3); fov = 56 - s.t * 3; }
      else if (sid === 'hvUltEnd') { sp2 = a.clone().addScaledVector(fw, -7).addScaledVector(rt, 5).setY(3.6); sl = a.clone().addScaledVector(fw, 5).setY(2.2); fov = 52; }
      else if (sid === 'cnUlt') { sp2 = a.clone().addScaledVector(fw, 4.6).addScaledVector(rt, 1.8).setY(0.5); sl = a.clone().setY(a.y + 2.6 + s.t * 0.4); fov = 58 - s.t * 4; }
      else if (sid === 'cnUltEnd') { sp2 = a.clone().addScaledVector(rt, 9).addScaledVector(fw, -2.5).setY(3.4); sl = a.clone().addScaledVector(fw, 4.5).setY(1.2); fov = 54; }
      else if (sid === 'bvUlt') { sp2 = a.clone().addScaledVector(fw, 4.4).addScaledVector(rt, -1.6).setY(a.y + 0.6 + s.t * 0.25); sl = a.clone().setY(a.y + 1.6); fov = 44 - s.t * 3; }
      else if (sid === 'bvUltEnd') { const oo = s.who.cinematicTarget()?.pos ?? a.clone().addScaledVector(fw, 6); sp2 = a.clone().lerp(oo, 0.5).addScaledVector(rt, 8.5).setY(a.y + 4.2 + s.t * 0.6); sl = a.clone().lerp(oo, 0.6).setY(a.y + 1.8); fov = 52; }
      else if (sid === 'qtUlt') { sp2 = a.clone().addScaledVector(fw, 3.0).addScaledVector(rt, 1.2).setY(a.y + 1.2); sl = a.clone().setY(a.y + 1.6); fov = 40 - s.t * 4; }
      else if (sid === 'qtUltEnd') { const oo = s.who.cinematicTarget()?.pos ?? a; const an = s.t * 1.4; sp2 = oo.clone().add(new THREE.Vector3(Math.sin(s.yaw + an) * 10, 6.5, Math.cos(s.yaw + an) * 10)); sl = oo.clone().setY(oo.y + 1.4); fov = 50; }
      else if (sid === 'ice_zero' || sid === 'lux_yata') { sp2 = a.clone().addScaledVector(rt, 5.2).addScaledVector(fw, 1.2).setY(a.y + 1.3); sl = a.clone().addScaledVector(fw, 2.5).setY(a.y + 1.1); fov = 46; }
      else if (s.id === 'huUlt') { const oo = s.who.opp; const mid = oo ? a.clone().lerp(oo.pos, 0.55) : a.clone(); sp2 = a.clone().addScaledVector(fw, -3.4).addScaledVector(rt, 2.8).setY(0.9 + s.t * 0.3); sl = mid.setY(2.4); fov = 56 - s.t * 2; }
      else if (s.id === 'huUltEnd') { const oo = s.who.opp ? s.who.opp.pos : a; sp2 = oo.clone().addScaledVector(rt, 6.2).addScaledVector(fw, -3).setY(3.4); sl = oo.clone().setY(2.0); fov = 48; }
      else if (s.id === 'huDomain') { sp2 = a.clone().addScaledVector(fw, 3.2).addScaledVector(rt, 0.9).setY(a.y + 0.5 + s.t * 0.5); sl = a.clone().setY(a.y + 2.0); fov = 46 - s.t * 3; }
      else if (s.id === 'kill') { sp2 = s.anchor.clone().addScaledVector(rt, 4).setY(2.2).addScaledVector(fw, -2); sl = s.anchor.clone().setY(1.2); fov = 38; }
      pos.lerp(sp2, w); look.lerp(sl, w);
      if (s.t >= s.dur) this.shot = null;
    }
    // Online steering and Expedition's manual orbit keep their gameplay camera.
    const art = this.team?.camOverride(rd) ?? this.duelArts?.director.camOverride(rd);
    const directing = this.cinematicUltimates && !this.onlineDuel && !art?.w ? this.ultimateCamera.weight : 0;
    if (directing > 0) fov = this.ultimateCamera.apply(pos, look, fov, this.camera.aspect, rd, this.war ? undefined : this.combatArena?.sight ?? this.world.cameraSight);
    const cut = this.war?.camOverride();
    this.campaignCameraWeight = cut?.w ?? 0;
    if (cut) { pos.lerp(cut.pos, cut.w); look.lerp(cut.look, cut.w); fov = THREE.MathUtils.lerp(fov, cut.fov, cut.w); }
    if (art?.w) { pos.lerp(art.pos, art.w); look.lerp(art.look, art.w); fov = THREE.MathUtils.lerp(fov, art.fov, art.w); }
    this.camKick.multiplyScalar(Math.exp(-rd * 14));
    const kick = 1 - .57 * Math.max(directing, art?.w ?? 0);
    pos.addScaledVector(this.camKick, kick); look.addScaledVector(this.camKick, 0.5 * kick);
    const tr = this.trauma * this.trauma * (1 - .73 * Math.max(directing, art?.w ?? 0));
    pos.x += (Math.random() - 0.5) * tr * 0.7; pos.y += (Math.random() - 0.5) * tr * 0.7; pos.z += (Math.random() - 0.5) * tr * 0.7;
    this.camera.position.copy(pos);
    this.camera.lookAt(look);
    if (art?.roll && art.w > 0) this.camera.rotateZ(art.roll * art.w);
    // A fitted rail already eases its own lens with the dolly. A second FOV
    // lag here would crop the marks just after a cut to a wider composition.
    this.camera.fov += (fov - this.camera.fov) * (art?.matchedLens ? 1 : Math.min(1, rd * 10));
    this.camera.updateProjectionMatrix();
    if (directing > 0) this.camera.updateMatrixWorld();
    const sunY = 0;
    this.world.sun.position.set(pl.pos.x - 30, (this.tower ? 58 : 26) + sunY, pl.pos.z - 22);
    this.world.sun.target.position.set(pl.pos.x, sunY, pl.pos.z);
  }

  /** Refit a paused screening-room frame without advancing the cast or input. */
  reframeUltimate() {
    if (!this.manualView || this.onlineDuel || this.tower || !this.cinematicUltimates || !this.ultimateCamera.caster) return;
    const p = this.camera.position.clone(), aim = this.camera.getWorldDirection(new THREE.Vector3()).add(p);
    this.camera.fov = this.ultimateCamera.apply(p, aim, this.camera.fov, this.camera.aspect, .16, this.world.cameraSight);
    this.camera.position.copy(p); this.camera.lookAt(aim);
    this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld();
    this.post.update(0, this.camera);
    this.updateDmgNums(0);
  }

  updateDmgNums(rd: number) {
    const w = this.renderer.domElement.clientWidth, h = this.renderer.domElement.clientHeight;
    const v = new THREE.Vector3();
    for (const n of this.dmgPool) {
      if (!n.active) continue;
      n.t += rd;
      if (n.t >= n.life) { n.active = false; n.el.style.display = 'none'; continue; }
      v.copy(n.pos).setY(n.pos.y + n.t * 1.4);
      v.project(this.camera);
      if (v.z > 1) { n.el.style.display = 'none'; continue; }
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      const s = n.t < 0.08 ? 1.6 - n.t * 7 : 1;
      n.el.style.display = 'block';
      n.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%,-50%) scale(${s.toFixed(2)})`;
      n.el.style.opacity = String(Math.min(1, (n.life - n.t) * 4));
    }
  }

  render() {
    const u = this.postMat.uniforms;
    const clarity = this.cinematicUltimates ? Math.max(this.ultimateCamera.weight, this.artDirector?.cameraWeight ?? 0) : 0;
    const victim = this.ultimateCamera.opponent;
    const model = victim?.root.visible ? (victim instanceof Enemy && victim.spectral ? victim.root : victim.rig.body) : undefined;
    // Tower orbit and Online 1v1 do not use the authored staging. A campaign camera
    // takes priority over the shot, including its per-shot presentation.
    const strength = !this.onlineDuel && !this.tower && this.cinematicUltimates
      ? this.ultimateCamera.stageStrength * (1 - this.campaignCameraWeight) : 0;
    const motion = this.ultimateMotion;
    this.fx.pillarClarity.value = clarity + .47 * strength;
    u.uStage.value = this.fx.stageClarity.value = strength;
    u.uFlash.value = this.flashA * 0.85;
    u.uSpeed.value = this.speedA + (this.player.state === 'ult' && this.player.ultT > 1.5 ? 0.5 : 0);
    u.uTintAmt.value = Math.min(1, this.tintA) * 0.8;
    u.uHurt.value = this.hurtA * 0.5 + (this.viewPlayer.hp < this.viewPlayer.maxHp * 0.25 && this.mode === 'play' ? 0.15 + Math.sin(this.realTime * 6) * 0.08 : 0);
    u.uDark.value = this.darkA * (1 - clarity * .38);
    u.uRed.value = this.redA;
    u.uTime.value = this.realTime;
    const caster = this.ultimateCamera.stagedCaster;
    motion?.clearMarks();
    try {
      if (strength > .005 && this.ultimateCamera.caster) {
        motion?.toneForeground(this.ultimateCamera.caster, this.fx, strength);
        if (caster) motion?.pose(caster, victim, this.camera, strength);
      }
      const paint = () => relayFaceExposure(this, () => this.post.render(this.renderer, this.scene, this.camera, this.manualView && !this.post.cinematic,
        clarity, model, strength > .005 ? this.ultimateCamera.targetInk : 1));
      const team = this.team;
      if (team?.director.scene?.vars.relaySplit) {
        // The three panels cover the frame: do not render and post-process an
        // invisible fourth full-screen view first. Panel quality is unchanged.
        renderRelaySplit(this);
      } else if (team?.assistPerformance && !team.busy && !team.ogiActive && !team.awaitingReplacement && this.duel?.phase === 'fight') {
        team.assistPerformance.draw(this.time, this.world.limit - .85, paint);
      } else paint();
    } finally {
      motion?.restore();
    }
  }

  setVfx(cinematic: boolean) {
    this.fx.rm?.setTier(cinematic ? 2 : 1);
    const changed = this.post.cinematic !== cinematic;
    this.post.cinematic = cinematic;
    const bloomBase = cinematic ? 0.85 : 0.45;
    if (this.teamQuality) this.teamQuality.setBloomBase(bloomBase);
    else this.post.bloomBase = bloomBase;
    if (changed && !this.headless) this.post.update(0, this.camera); // Also flush a frozen comparison frame.
    this.fx.ambientOn = cinematic;
    if (this.manualView && !this.steppedFull) {
      // Full spell compositing, without paying for shadow passes or for every lantern
      // as a per-pixel light. Keep pooled combat flashes in cinematic mode.
      for (const light of this.world.lanternLights) light.visible = false;
      for (const { l } of this.fx.lights) l.visible = cinematic;
    }
    if (this.war) this.war.wfx.quality = cinematic ? 1 : 0.5;
  }
  moveName(id: string) { return MOVES[id]?.name || id; }
}
