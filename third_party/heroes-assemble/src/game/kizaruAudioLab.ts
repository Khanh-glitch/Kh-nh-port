import approved from '../../tools/kizaru-picker/resolved-approved.json';
import { audio, audioReferenceHook, referencePreview } from './audio';

/** Approved Borsalino SFX runtime plus an explicit isolated audition mode.
 * Production uses same-origin public assets; dedicated preview fails silent. */
type Family = 'photon' | 'swing' | 'impact' | 'charge' | 'blink' | 'burst' | 'guard';
const BANK: Record<Family, number[]> = {
  photon: [91503, 91504, 91505, 91506, 91507, 91508, 91509, 91510],
  swing: [91500, 91501, 91514, 91518, 91519, 91520],
  impact: [91524, 91525, 91527, 91528, 91529],
  charge: [91512, 91513, 91521, 91522, 91523],
  blink: [91516, 91517, 91526], burst: [91511, 91527], guard: [91502, 91515],
};
class ReferenceAudio {
  enabled = false;
  private buffers = new Map<number, AudioBuffer>();
  private voices = new Set<{ source: AudioBufferSourceNode; gain: GainNode; owner?: object; group?: string }>();
  private activeTravel = new WeakSet<object>();
  private last = new Map<string, number>();
  private bus: GainNode | null = null;
  private context: AudioContext | null = null;
  private voiceBuffers = new Map<number, AudioBuffer>();
  private voiceSource: AudioBufferSourceNode | null = null;
  private voiceGain: GainNode | null = null;
  private voiceOwner: object | null = null;
  private voiceChoice = 15006;
  private voiceOn = false;
  private lastVoice = -Infinity;
  private voiceStatus: HTMLElement | null = null;
  private loading = false;
  private generation = 0;
  private listeners: AbortController | null = null;
  private volume = .65;
  private status: HTMLElement | null = null;
  private previous: { music: boolean; muted: boolean; sfx: number; musicGain: number } | null = null;
  get requested() {
    return typeof window !== 'undefined';
  }
  stop() {
    this.stopVoice();
    for (const v of this.voices) { try { v.source.stop(); } catch {} v.source.disconnect(); v.gain.disconnect(); }
    this.voices.clear(); this.last.clear(); this.activeTravel = new WeakSet();
  }
  disable() {
    ++this.generation; this.loading = false;
    this.enabled = false; audio.referenceOnly = false; audioReferenceHook.event = undefined; this.stop();
    if (this.previous) { audio.sfxBus.gain.value = this.previous.sfx; audio.musicBus.gain.value = this.previous.musicGain; audio.musicOn = this.previous.music; audio.setMuted(this.previous.muted); this.previous = null; }
    this.say(this.requested ? 'ZIP đang tắt · đầu ra game vẫn bị khóa' : 'Âm mặc định');
  }
  private say(text: string) { if (this.status) this.status.textContent = text; }
  /** Must run in a trusted pointer/key event; never await this browser-policy promise. */
  unlockFromGesture() {
    if (!this.requested) return;
    try {
      this.context ??= new AudioContext();
      void this.context.resume().catch(e => console.warn('Reference audio needs another gesture', e));
    } catch (e) { console.warn('Reference audio unavailable', e); }
  }
  unmount() { this.listeners?.abort(); this.listeners = null; this.disable(); }
  async enable() {
    if (!this.requested || this.loading) return;
    const generation = ++this.generation;
    this.loading = true; this.say('Đang tải 30 SFX tham chiếu…');
    try {
      audio.init();
      // ZIP playback owns its own context/destination, entirely outside the game graph.
      const ctx = this.context ?? new AudioContext();
      void ctx.resume().catch(e => console.warn('Reference audio awaits a user gesture', e));
      if (!this.bus || this.context !== ctx) {
        this.stop(); this.bus?.disconnect(); this.buffers.clear(); this.context = ctx;
        this.bus = ctx.createGain(); this.bus.gain.value = this.volume;
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20;
        limiter.attack.value = .003; limiter.release.value = .08;
        this.bus.connect(limiter); limiter.connect(ctx.destination);
        this.voiceGain?.disconnect(); this.voiceGain = ctx.createGain(); this.voiceGain.gain.value = .8; this.voiceGain.connect(limiter);
      }
      await Promise.all([...new Set(Object.values(BANK).flat())].map(async id => {
        if (this.buffers.has(id)) return;
        const res = await fetch(`${referencePreview() ? '/__audio_reference' : new URL('./audio/borsalino', import.meta.url).href.replace(/\/$/, '')}/snd_${id}.ogg`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        this.buffers.set(id, await ctx.decodeAudioData(await res.arrayBuffer()));
      }));
      if (generation !== this.generation) return;
      this.previous ??= { music: audio.musicOn, muted: audio.muted, sfx: audio.sfxBus.gain.value, musicGain: audio.musicBus.gain.value };
      if (referencePreview()) {
      // Hard silence every stock SFX path, including direct ArtSfx nodes and queued tails.
      audio.referenceOnly = true;
      audio.sfxBus.gain.value = 0; audio.musicBus.gain.value = 0;
      audioReferenceHook.event = (name, args) => {
        if (name === 'setMuted' && args[0] === true) this.stop();
        const family = METHODS[name];
        if (family) return true; // Direct actor/ArtScene hooks own all approved cue timing.
        return false;
      };
      audio.musicOn = false; audio.setMuted(false);
      }
      this.enabled = true;
      // Voice trial paused: do not fetch or play dialogue.
      this.say(ctx.state === 'running' ? 'USER-MAP v6 · bảng bạn chọn đã áp dụng · game gốc = 0' : 'USER-MAP v6 · đã tải WAV · bấm vào game để mở khóa âm thanh');
    } catch (e) {
      if (generation !== this.generation) return;
      this.disable(); this.say('LỖI TẢI NGUỒN · chưa bật âm Kizaru, thử lại');
      console.warn('Kizaru reference audio unavailable', e);
    } finally { if (generation === this.generation) this.loading = false; }
  }
  private async loadVoices(generation: number) {
    const ctx = this.context; if (!ctx) return;
    try {
      await Promise.all([15006, 15008, 15010].map(async id => {
        if (this.voiceBuffers.has(id)) return;
        const res = await fetch(`/__voice_reference/snd_${id}.wav`);
        if (!res.ok) throw Error(`voice HTTP ${res.status}`);
        const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
        if (generation === this.generation) this.voiceBuffers.set(id, buffer);
      }));
      if (generation === this.generation && this.voiceStatus) this.voiceStatus.textContent = '3 clip thoại sẵn sàng · mã thử, chưa xác minh nội dung';
    } catch (e) { if (generation === this.generation && this.voiceStatus) this.voiceStatus.textContent = 'Chưa tải được thoại; SFX và thao tác game vẫn hoạt động'; }
  }
  stopVoice(owner?: object) {
    if (owner && owner !== this.voiceOwner) return;
    const source = this.voiceSource; this.voiceSource = null; this.voiceOwner = null;
    try { source?.stop(); } catch {}
    source?.disconnect();
    if (this.bus && this.context) this.bus.gain.setTargetAtTime(this.volume, this.context.currentTime, .04);
  }
  /** Provisional audition, no claim the numbered file is a named attack quote. */
  speak(owner: object, manual = false) {
    const ctx = this.context, buffer = this.voiceBuffers.get(this.voiceChoice);
    if (!this.enabled || !this.voiceOn || !ctx || ctx.state !== 'running' || audio.muted || document.hidden) return;
    if (!buffer || !this.voiceGain) { if (this.voiceStatus) this.voiceStatus.textContent = 'Thoại đang tải — không xếp hàng phát muộn'; return; }
    if (!manual && (this.voiceSource || ctx.currentTime - this.lastVoice < 6)) return;
    this.stopVoice();
    const source = ctx.createBufferSource(); source.buffer = buffer; source.connect(this.voiceGain);
    this.voiceSource = source; this.voiceOwner = owner; this.lastVoice = ctx.currentTime;
    this.bus?.gain.setTargetAtTime(this.volume * .62, ctx.currentTime, .025);
    source.onended = () => { source.disconnect(); if (this.voiceSource === source) { this.voiceSource = null; this.voiceOwner = null; this.bus?.gain.setTargetAtTime(this.volume, ctx.currentTime, .08); } };
    source.start();
    if (this.voiceStatus) this.voiceStatus.textContent = `Đang thử thoại snd_${this.voiceChoice}.wav`;
  }
  /** Direct cue: original samples only, no fallback synthesis or random cycling. */
  cue(owner: object, slot: string, options: { gain?: number; duration?: number; group?: string; loop?: boolean; layers?: number[]; pan?: number; stagger?: number } = {}) {
    if (!this.enabled || !this.context || !this.bus) return false;
    if (audio.muted || document.hidden || this.context.state !== 'running') return true;
    const entry = (approved as Record<string, { samples: string[]; silent: boolean }>)[slot];
    if (!entry || entry.silent) return true;
    const group = options.group;
    const now = this.context.currentTime;
    // Repeated contacts on one frame should not start a full explosion per victim.
    const token = `${slot}:${this.ownerId(owner)}`;
    if (now - (this.last.get(token) ?? -Infinity) < .045) return true;
    this.last.set(token, now);
    if (group) this.stopGroup(owner, group);
    const labels: string[] = [];
    const samples = options.layers ? entry.samples.filter((_name, index) => options.layers!.includes(index)) : entry.samples;
    for (const [layerIndex, name] of samples.entries()) {
      const id = Number(name.replace('snd_', '')), buffer = this.buffers.get(id);
      if (!buffer) continue;
      if (this.voices.size >= 12) {
        const old = [...this.voices].find(v => v.group !== 'travel' && v.group !== 'barrage') ?? this.voices.values().next().value!;
        try { old.source.stop(); } catch {} old.source.disconnect(); old.gain.disconnect(); this.voices.delete(old);
      }
      const source = this.context.createBufferSource(), amp = this.context.createGain();
      source.buffer = buffer; source.loop = !!options.loop;
      source.connect(amp);
      const pan = this.context.createStereoPanner?.();
      if (pan) { pan.pan.value = Math.max(-.6, Math.min(.6, (options.pan ?? 0) + (samples.length > 1 ? (layerIndex ? .14 : -.14) : 0))); amp.connect(pan); pan.connect(this.bus); }
      else amp.connect(this.bus);
      const level = (options.gain ?? .65) / Math.sqrt(samples.length);
      const onset = now + Math.min(.025, Math.max(0, options.stagger ?? 0)) * layerIndex;
      const life = options.duration ?? buffer.duration;
      amp.gain.setValueAtTime(0, onset); amp.gain.linearRampToValueAtTime(level, onset + .004);
      if (!options.loop) {
        amp.gain.setValueAtTime(level, onset + Math.max(.004, life - .025));
        amp.gain.linearRampToValueAtTime(0, onset + life);
      }
      const voice = { source, gain: amp, owner, group }; this.voices.add(voice);
      source.onended = () => { this.voices.delete(voice); source.disconnect(); amp.disconnect(); pan?.disconnect(); };
      source.start(onset); if (!options.loop) source.stop(onset + life);
      labels.push(name);
    }
    this.say(`USER-MAP v6 · game = 0 · ${slot} · ${labels.join(' + ')}`);
    return true;
  }
  private ownerIds = new WeakMap<object, number>(); private nextOwnerId = 0;
  private ownerId(owner: object) { let id = this.ownerIds.get(owner); if (!id) { id = ++this.nextOwnerId; this.ownerIds.set(owner, id); } return id; }
  stopGroup(owner: object, group?: string) {
    if (!group) this.stopVoice(owner);
    for (const v of [...this.voices]) if (v.owner === owner && (!group || v.group === group)) {
      const now = this.context?.currentTime ?? 0;
      v.gain.gain.setTargetAtTime(0, now, .006);
      try { v.source.stop(now + .025); } catch {} this.voices.delete(v);
    }
    if (!group || group === 'travel') this.activeTravel.delete(owner);
  }
  travel(owner: object, active: boolean) {
    if (!active || !this.enabled || audio.muted || document.hidden || this.context?.state !== 'running') { this.stopGroup(owner, 'travel'); return; }
    if (!this.activeTravel.has(owner)) {
      this.cue(owner, 'locomotion:2', { group: 'travel', loop: true, gain: .32 });
      this.activeTravel.add(owner);
    }
  }
  mount() {
    if (!this.requested) return;
    this.listeners?.abort(); this.listeners = new AbortController();
    const signal = this.listeners.signal;
    document.addEventListener('pointerdown', () => this.unlockFromGesture(), { capture: true, signal });
    document.addEventListener('keydown', () => this.unlockFromGesture(), { capture: true, signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); }, { signal });
    window.addEventListener('pagehide', () => this.stop(), { signal });
    if (!referencePreview()) return;
    // Fast Refresh preserves manually appended DOM; never keep callbacks from an old module.
    document.getElementById('kizaru-audio-reference')?.remove();
    const box = document.createElement('aside'); box.id = 'kizaru-audio-reference';
    box.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:10000;max-width:330px;max-height:70vh;overflow:auto;background:#151a12ed;color:#efe9ce;border:1px solid #bba95b;border-radius:10px;padding:12px;font:12px system-ui;box-shadow:0 4px 24px #0008';
    const title = document.createElement('b'); title.textContent = 'KIZARU · USER-MAP v6 · R MIX 3 · SFX';
    const note = document.createElement('p'); note.textContent = 'Vào trận tự bật âm Kizaru, tắt hoàn toàn âm gốc và nhạc. Nguồn riêng chưa xác minh quyền phát hành. Tắt là im lặng, không quay về âm gốc.';
    const button = document.createElement('button'); button.textContent = 'Bật / tắt âm tham chiếu';
    button.onclick = () => { if (this.enabled) this.disable(); else void this.enable(); };
    const slider = document.createElement('input'); slider.type = 'range'; slider.min = '0'; slider.max = '1'; slider.step = '.01'; slider.value = String(this.volume); slider.setAttribute('aria-label', 'Âm lượng SFX tham chiếu');
    slider.oninput = () => { this.volume = Number(slider.value); if (this.bus && this.context) this.bus.gain.setTargetAtTime(this.volume * (this.voiceSource ? .62 : 1), this.context.currentTime, .02); };
    slider.addEventListener('pointerup', () => slider.blur(), { signal });
    this.status = document.createElement('p'); this.status.textContent = 'Chưa bật · không tự tải hay phát âm';
    const rawLabel = document.createElement('p'); rawLabel.textContent = 'Đối chiếu WAV nguyên bản (không qua bộ phối):';
    const rawSelect = document.createElement('select'); rawSelect.setAttribute('aria-label', 'File gốc từ ZIP');
    for (let id = 91500; id <= 91529; id++) { const o = document.createElement('option'); o.value = String(id); o.textContent = `snd_${id}.ogg`; rawSelect.append(o); }
    const rawPlayer = document.createElement('audio'); rawPlayer.controls = true; rawPlayer.preload = 'none'; rawPlayer.volume = .65; rawPlayer.style.width = '100%';
    const setRaw = () => { rawPlayer.pause(); rawPlayer.src = `/__audio_reference/snd_${rawSelect.value}.ogg`; };
    setRaw(); rawSelect.onchange = () => { setRaw(); rawSelect.blur(); };
    rawPlayer.onplay = () => { this.stop(); this.say(`ĐỐI CHIẾU NGUYÊN BẢN · snd_${rawSelect.value}.ogg`); };
    const voiceLabel = document.createElement('p'); voiceLabel.textContent = 'THOẠI THỬ · phát đầu R/F · chưa xác minh nội dung';
    const voiceSelect = document.createElement('select'); voiceSelect.setAttribute('aria-label', 'Chọn clip thoại thử');
    for (const id of [15006, 15008, 15010]) { const o = document.createElement('option'); o.value = String(id); o.textContent = `snd_${id}.wav`; voiceSelect.append(o); }
    voiceSelect.onchange = () => { this.stopVoice(); this.voiceChoice = Number(voiceSelect.value); voiceSelect.blur(); };
    const tryVoice = document.createElement('button'); tryVoice.textContent = '▶ Nghe thoại'; tryVoice.onclick = () => this.speak(this, true);
    const toggleVoice = document.createElement('button'); toggleVoice.textContent = 'Thoại: BẬT'; toggleVoice.onclick = () => { this.voiceOn = !this.voiceOn; if (!this.voiceOn) this.stopVoice(); toggleVoice.textContent = this.voiceOn ? 'Thoại: BẬT' : 'Thoại: TẮT'; };
    this.voiceStatus = document.createElement('p'); this.voiceStatus.textContent = 'Thoại tải riêng sau SFX, không chặn vào trận';
    const picker = document.createElement('a'); picker.href = '/kizaru-picker'; picker.textContent = '→ Bàn chọn âm cho toàn bộ chiêu'; picker.style.cssText = 'display:block;color:#f3d46e;margin-top:10px';
    box.append(title, note, button, slider, this.status, rawLabel, rawSelect, rawPlayer, picker); document.body.append(box);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); }, { signal });
    window.addEventListener('pagehide', () => this.stop(), { signal });
  }
}
export const kizaruReference = new ReferenceAudio();
const METHODS: Record<string, Family> = {
  photon: 'photon', laser: 'photon', zap: 'photon', blink: 'blink',
  martialSwing: 'swing', swing: 'swing', lightCharge: 'charge', lightBurst: 'burst',
  boom: 'burst', explode: 'burst', guardPerfect: 'guard',
  thunder: 'burst', gong: 'charge', chord: 'charge',
  dash: 'blink', shunshin: 'blink', jump: 'swing', land: 'impact',
  hurt: 'impact', stomp: 'impact', clang: 'guard', shieldHit: 'guard',
  perfect: 'guard', shieldCatch: 'guard', ping: 'guard',
  charge: 'charge', draw: 'charge', sheathe: 'swing', wind: 'swing',
  shot: 'photon', beamFire: 'photon', thrust: 'blink',
  ui: 'guard',
  whoosh: 'swing', shimmer: 'charge', riser: 'charge', hit: 'impact', crack: 'impact',
};
function scoped<T extends object>(base: T): T {
  return new Proxy(base, { get(target, key) {
    const value = Reflect.get(target, key, target);
    if (typeof value !== 'function') return value;
    return (...args: unknown[]) => {
      const family = METHODS[String(key)];
      if (family && kizaruReference.enabled) return;
      return value.apply(target, args);
    };
  } });
}
/** Only Quang Toc imports these proxies. Other characters always retain stock audio. */
export const quangtocAudio = scoped(audio);
export const quangtocArtSfx = <T extends object>(base: T): T => scoped(base);
if (typeof window !== 'undefined') {
  const host = window as unknown as { __kizaruReferenceCleanup?: () => void };
  host.__kizaruReferenceCleanup?.();
  host.__kizaruReferenceCleanup = () => kizaruReference.unmount();
  setTimeout(() => kizaruReference.mount(), 0);
}
