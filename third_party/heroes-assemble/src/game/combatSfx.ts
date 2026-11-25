import { SWORD_SCORE, isSwordFighter, type SwordPhase } from './swordSoundPlan';
import manifest from '../../public/audio/combat/manifest.json';
import type { CharId } from './roster';

export type Cue = keyof typeof manifest.cues;
export const FIGHTER_SOUND: Record<CharId, Cue> = {
  kaito:'katana-air', mihawk:'greatblade-air', transon:'shield-resonance', thienco:'machine-servo',
  sasuke:'electric-arc', garou:'body-punch', huyenvan:'void-pressure', cuongnham:'fire-eruption',
  imu:'rift-tear', naruto:'water-surge', bangvuc:'ice-shatter', quangtoc:'energy-beam',
  kagetsu:'fire-stream', bathien:'void-pressure', thietquyen:'heavy-slam', kimquang:'bell-aura',
  vocuc:'rift-tear', tramvuong:'blade-sweep', linhhau:'heavy-slam', hoaluc:'rifle-crack',
  thachhoc:'science-reactor', quanvu:'blade-clash', missile:'missile-ignition', chienthan:'heavy-slam',
  nuvuong:'stone-fracture', odin:'cosmic-choir', loki:'rift-tear', thor:'thunder-crash',
  shiva:'fire-stream', vishnu:'shield-resonance', brahma:'bell-aura',
};
/** Exhaustive public SFX API routing. No catch-all "energy beep" or synthesized fallback. */
export const SFX_METHODS: Record<string, Cue> = {};
const assign = (cue: Cue, methods: string) => methods.split(' ').forEach(m => { SFX_METHODS[m] = cue; });
assign('body-light','swing martialSwing');
assign('body-punch','hit hurt martialHit');
assign('blade-sweep','draw sheathe thrust shuriken rasenshurikenThrow slash carve');
assign('blade-clash','clang');
assign('rush-air','dash jump wind coldWind shunshin blink whoosh sonic whiz whistle');
assign('footfall','land step');
assign('heavy-slam','stomp collapse implode rasenganHit');
assign('explosion-debris','boom explode artillery plasmaBig battleGunfire');
assign('thunder-crash','thunder');
assign('shield-resonance','shieldHit shieldCatch guardPerfect perfect shieldWhirr');
assign('energy-charge','charge lightCharge rasenganCharge activate riser');
assign('energy-impact','lightBurst plasma photon zap');
assign('energy-beam','laser beamFire beam shot');
assign('ice-shatter','freeze crackle shatter ice');
assign('electric-arc','tesla chidori');
assign('fire-eruption','katon amaterasu');
assign('fire-stream','fire steam overheat');
assign('water-surge','waterStream drip fizz');
assign('void-pressure','voidDrone doom voidHum rumble ambience');
assign('rift-tear','portalOpen riftOpen rinnegan clonePoof');
assign('cosmic-choir','heroicChord warHorn beastRoar kuramaRoar roar horn choir whisper evolve caw crowd');
assign('rifle-crack','pistolShot rifleShot shotgunShot gun');
assign('missile-ignition','missileLaunch missile jet');
assign('machine-servo','servo pump reload ratchet');
assign('metal-lock','casing pinPull lockOn click');
assign('science-reactor','scan eureka radio siren');
assign('ui-click','ui beep');
assign('bell-aura','gong ping motif chord shimmer bell heart');
assign('hoof-gallop','hoof gallop drum');
assign('stone-fracture','stone crack rend');
assign('sword-bind','clang');
const KIRIN: Record<string, Cue> = {
 eye:'electric-arc',guard:'void-pressure',leader:'electric-arc',coil:'energy-charge',drop:'rush-air',
 strike:'thunder-crash',embers:'electric-arc',draw:'blade-sweep',precut:'rush-air',cleave:'blade-clash',
 ground:'stone-fracture',drain:'void-pressure',land:'heavy-slam',seal:'bell-aura',gather:'energy-charge',
 send:'energy-beam',ignite:'fire-eruption',burn:'fire-stream',return:'rush-air',restrike:'thunder-crash',settle:'void-pressure',
};
const SUSTAIN = new Set(['wind','coldWind','fire','beam','voidHum','voidDrone','rumble','jet','lightCharge','rasenganCharge','riser','shimmer','choir']);
const PHRASE = [.82, .94, .86, 1];
type Voice = { source: AudioBufferSourceNode; gain: GainNode; pan?: StereoPannerNode; owner?: object; priority: number };

/** All replacement effects share the game's mute/music mix and limiter, not a second unlocked output. */
export class CombatSfx {
  private ctx: AudioContext | null = null;
  private canPlay: (() => boolean) | undefined;
  private moveOverride?: string;
  scopeMove<T>(id: string, fn: () => T): T { const old=this.moveOverride; this.moveOverride=id; try{return fn();}finally{this.moveOverride=old;} }
  private bus: AudioNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private voices = new Set<Voice>();
  private counters = new Map<string, number>();
  private recent = new Map<string, number>();
  private ownerRecent = new WeakMap<object, Map<string, number>>();
  private loading: Promise<void> | null = null;
  private epoch = 0;
  private scopedOwner?: object;
  private scopedFighter?: CharId;
  private listeners: AbortController | null = null;
  failures: string[] = [];
  scope<T>(owner: object, fighter: CharId, fn: () => T): T {
    const prevOwner = this.scopedOwner, prevFighter = this.scopedFighter;
    this.scopedOwner = owner; this.scopedFighter = fighter;
    try { return fn(); } finally { this.scopedOwner = prevOwner; this.scopedFighter = prevFighter; }
  }
  get activeCount() { return this.voices.size; }
  get decodedCount() { return this.buffers.size; }
  attach(ctx: AudioContext, bus: AudioNode, canPlay?: () => boolean) {
    this.canPlay = canPlay;
    if (this.ctx !== ctx) { this.stop(); this.epoch++; this.buffers.clear(); this.loading = null; }
    this.ctx = ctx; this.bus = bus;
    if (typeof window !== 'undefined') {
      if (!this.listeners) {
        this.listeners = new AbortController();
        window.addEventListener('pagehide',()=>this.stop(),{signal:this.listeners.signal});
        document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stop();},{signal:this.listeners.signal});
      }
      void this.preload();
    }
  }
  /** Six parallel decoders, no awaited dependency in game start or controls. */
  preload(): Promise<void> {
    if (this.loading) return this.loading;
    if (!this.ctx) return Promise.resolve();
    const ctx = this.ctx, epoch = this.epoch;
    const queue = Object.values(manifest.cues).flat().map(v => v.file).filter(f => !this.buffers.has(f));
    this.failures = [];
    this.loading = Promise.all(Array.from({length:6}, async () => {
      while (queue.length && epoch === this.epoch) {
        const file = queue.shift()!;
        try {
          const r = await fetch(new URL(`./audio/combat/${file}`, import.meta.url).href);
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          const b = await ctx.decodeAudioData(await r.arrayBuffer());
          if (epoch === this.epoch) this.buffers.set(file,b);
        } catch { if (epoch === this.epoch) this.failures.push(file); }
      }
    })).then(() => { if (epoch === this.epoch) this.loading = null; });
    return this.loading;
  }
  dispose() {
    this.epoch++; this.loading = null; this.stop(); this.buffers.clear();
    this.listeners?.abort(); this.listeners = null; this.ctx = null; this.bus = null;
  }
  private release(v: Voice) {
    if (!this.voices.delete(v)) return;
    v.source.onended = null;
    try { v.source.stop(); } catch { /* already ended */ }
    v.source.disconnect(); v.gain.disconnect(); v.pan?.disconnect();
  }
  stop(owner?: object) {
    for (const v of [...this.voices]) if (!owner || v.owner === owner) this.release(v);
    if (!owner) { this.recent.clear(); this.ownerRecent = new WeakMap(); }
    else this.ownerRecent.delete(owner);
  }
  private emit(cue: Cue, gain: number, duration: number | undefined, owner?: object, delay = 0, priority = 1) {
    const ctx = this.ctx;
    if (this.canPlay && !this.canPlay()) return;
    if (!ctx || !this.bus || ctx.state !== 'running' || (typeof document !== 'undefined' && document.hidden)) return;
    const index = this.counters.get(cue) ?? 0; this.counters.set(cue,index+1);
    const takes = manifest.cues[cue]; const file = takes[index % takes.length].file;
    const buffer = this.buffers.get(file); if (!buffer) return; // never reintroduce stock fallback
    if (this.voices.size >= 24) {
      const victim = [...this.voices].find(v => v.priority <= priority);
      if (!victim) return;
      this.release(victim);
    }
    const source = ctx.createBufferSource(), g = ctx.createGain(); source.buffer = buffer;
    const pan = ctx.createStereoPanner?.();
    if (pan) { pan.pan.value = ((index % 3)-1)*.12; source.connect(pan); pan.connect(g); } else source.connect(g);
    g.connect(this.bus);
    const now = ctx.currentTime + Math.min(2,Math.max(0,delay));
    const life = Math.max(.035,Math.min(8,duration ?? buffer.duration));
    // Natural-rate recordings; only baked named variants vary. No random detuned laser squeaks.
    source.loop = !!duration && duration > buffer.duration && SUSTAIN_CUES.has(cue);
    const end = now + (source.loop ? life : Math.min(life,buffer.duration));
    const amp = Math.max(.001,Math.min(.72,gain*PHRASE[index%4]));
    g.gain.setValueAtTime(0,now); g.gain.linearRampToValueAtTime(amp,now+.006);
    g.gain.setValueAtTime(amp,Math.max(now+.006,end-.035));g.gain.linearRampToValueAtTime(0,end);
    const voice: Voice = {source,gain:g,pan,owner,priority}; this.voices.add(voice);
    source.onended = () => this.release(voice);
    source.start(now);source.stop(end+.005);
  }
  /** Explicit move-event score. A miss emits air only; contacts are invoked only after damage is accepted. */
  swordEvent(fighter: string, owner: object, moveId: string, phase: SwordPhase, index=0): boolean {
    if (!isSwordFighter(fighter)) return false;
    moveId=this.moveOverride ?? moveId;
    const score=SWORD_SCORE[moveId];
    const heavy=fighter==='mihawk', weight=score?.weight ?? (heavy?1.1:.85);
    const air: Cue=heavy?'greatblade-air':'katana-air';
    const flesh: Cue=heavy?'greatblade-flesh':'blade-flesh';
    const wave: Cue=heavy?'greatblade-wave':'katana-wave';
    const tail=score?.tail ?? (heavy?.3:.18);
    if(phase==='ready') {
      if(score && ['charged','draw-cut','wave'].includes(score.phrase)) this.emit('sword-pressure',.13*weight,.24,owner);
      return true;
    }
    if(phase==='bind'){this.emit('sword-bind',.36,.12,owner);return true;}
    if(phase==='seat'){this.emit('sword-seat',.34,.08,owner);return true;}
    if(phase==='dash'){this.emit(air,.24,heavy?.25:.14,owner);return true;}
    if(phase==='contact') {
      this.emit(flesh,.47*weight,heavy?.29:.16,owner,0,2);
      if(weight>1.1)this.emit(wave,.13*weight,tail,owner,.022,1);
      return true;
    }
    if(phase==='launch'){
      this.emit(air,.34*weight,heavy?.3:.17,owner);
      this.emit(wave,.39*weight,tail+(heavy?.22:.12),owner,.018,2);return true;
    }
    this.emit(air,.45*weight,heavy?.34:.18,owner,0,1);
    if(score?.phrase==='cross')this.emit(air,.25*weight,.13,owner,.026+(index%2)*.009,1);
    if(score && ['charged','drop','draw-cut'].includes(score.phrase))this.emit(wave,.16*weight,tail,owner,.02,1);
    return true;
  }
  private swordLegacy(method:string,args:unknown[],owner:object|undefined,fighter:CharId):boolean {
    if(!isSwordFighter(fighter))return false;
    const actor=owner ?? this;
    // Cinematics already call these at authored crossings. Never put metal on a free swing or flesh hit.
    if(['slash','swing','whoosh','martialSwing','carve'].includes(method))return this.swordEvent(fighter,actor,'art','swing');
    if(['hit','martialHit'].includes(method)) {
      const power=typeof args[0]==='number'?args[0]:args[0]==='huge'?1.3:1;
      this.emit(fighter==='mihawk'?'greatblade-flesh':'blade-flesh',Math.min(.55,.36*power),power<.4?.08:.24,actor);return true;
    }
    if(['clang','perfect','guardPerfect','shieldCatch'].includes(method))return this.swordEvent(fighter,actor,'art','bind');
    if(['draw','sheathe','click'].includes(method)){this.emit(method==='draw'?'sword-draw':'sword-seat',.3,.12,actor);return true;}
    if(['motif','chord','bell','gong','shimmer','drum','choir','zap'].includes(method))return true; // deliberate space, not pot/jingle filler
    if(['riser','charge','activate','voidHum'].includes(method)){this.emit('sword-pressure',.17,.48,actor);return true;}
    if(method==='boom'){this.emit(fighter==='mihawk'?'greatblade-wave':'katana-wave',.42,.65,actor);return true;}
    if(method==='thunder'){this.emit('sword-pressure',.21,.4,actor,.018);return true;}
    if(['crack','rend'].includes(method)){this.emit(fighter==='mihawk'?'greatblade-flesh':'blade-flesh',.24,.18,actor);return true;}
    if(['beam','shot','sonic'].includes(method))return this.swordEvent(fighter,actor,'art','launch');
    return false;
  }
  play(method: string, args: unknown[] = [], owner?: object, fighter?: CharId): boolean {
    owner ??= this.scopedOwner; fighter ??= this.scopedFighter;
    if (method === 'silence' || fighter === 'quangtoc') return true;
    if (fighter && this.swordLegacy(method,args,owner,fighter)) return true;
    let cue = method === 'kirin' ? KIRIN[String(args[0])] : SFX_METHODS[method];
    if (!cue) return false;
    const ctx = this.ctx; if (!ctx) return true;
    const key = method === 'kirin' ? `kirin:${args[0]}` : method;
    let recent = this.recent;
    if (owner) { recent = this.ownerRecent.get(owner) ?? new Map(); this.ownerRecent.set(owner,recent); }
    if (ctx.currentTime - (recent.get(key) ?? -Infinity) < (method === 'ambience' ? .7 : .035)) return true;
    recent.set(key,ctx.currentTime);
    const profile = fighter ? FIGHTER_SOUND[fighter] : undefined;
    if (profile && ['swing','whoosh','slash','motif','chord'].includes(method)) cue = profile;
    const numeric = typeof args[0] === 'number' ? args[0] : 1;
    let gain = method === 'ambience' ? .07 : method === 'ui' || method === 'step' ? .22 : .43;
    const heavy = args[0] === 'huge' || args[0] === 'heavy' || (typeof args[0] === 'number' && args[0] > 1.4 && ['hit','boom','thunder','martialHit','explode'].includes(method));
    if (['hit','martialHit'].includes(method)) cue = heavy ? 'heavy-slam' : 'body-punch';
    if (heavy) gain = .58;
    const length = method === 'choir' && typeof args[1] === 'number' ? args[1] : numeric;
    const duration = SUSTAIN.has(method) ? Math.max(.08,Math.min(8,length)) : undefined;
    const count = ['gun','drum','gallop'].includes(method) ? Math.max(1,Math.min(12,Math.floor(numeric))) : 1;
    const gap = typeof args[1] === 'number' ? Math.max(.045,Math.min(.5,args[1])) : .1;
    for (let i=0;i<count;i++) this.emit(cue,gain*(i%4===3?1:.88),duration,owner,i*gap,heavy?2:1);
    // A signature tail on large impacts, not identical two-layer stamping on every hit.
    if (heavy && profile && profile !== cue) this.emit(profile,.2, .65,owner,.018,1);
    return true;
  }
}
const SUSTAIN_CUES = new Set<Cue>(['energy-charge','energy-beam','void-pressure','fire-stream','rush-air','cosmic-choir']);
export const combatSfx = new CombatSfx();

// Fast Refresh must not retain the previous player's sources/listeners/load generation.
if (typeof window !== 'undefined') {
  const host = window as unknown as { __combatSfxCleanup?: () => void };
  host.__combatSfxCleanup?.();
  host.__combatSfxCleanup = () => combatSfx.dispose();
}
