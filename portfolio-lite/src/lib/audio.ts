// Tiny procedural synth + 16-step sequencer (lookahead scheduler pattern,
// after Chris Wilson's "A Tale of Two Clocks").
export type Pattern = { kick: number[]; snare: number[]; hat: number[]; bass: number[] };
export type Song = {
  bpm: number;
  root: number; // midi
  scale: number[];
  wave: OscillatorType;
  cutoff: number;
  swing: number;
  pad: number[]; // chord degrees
  pattern: Pattern;
};

type Listener = (step: number, hits: Record<string, boolean>) => void;

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class Engine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  analyser!: AnalyserNode;
  noiseBuf!: AudioBuffer;
  song: Song | null = null;
  playing = false;
  step = 0;
  nextTime = 0;
  timer = 0;
  listeners = new Set<Listener>();
  stateListeners = new Set<(p: boolean) => void>();
  queue: { step: number; time: number; hits: Record<string, boolean> }[] = [];
  raf = 0;

  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.78;
    this.master.connect(comp).connect(this.analyser).connect(ctx.destination);
    const len = ctx.sampleRate;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  on(l: Listener) { this.listeners.add(l); return () => { this.listeners.delete(l); }; }
  onState(l: (p: boolean) => void) { this.stateListeners.add(l); return () => { this.stateListeners.delete(l); }; }

  load(song: Song) { this.song = song; }

  play() {
    recordingPlayer.pause();
    const ctx = this.ensure();
    ctx.resume();
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(0.55, ctx.currentTime, 0.015);
    if (this.playing) return;
    this.playing = true;
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.06;
    this.tick();
    this.drawLoop();
    this.stateListeners.forEach((l) => l(true));
  }
  stop() {
    if (this.ctx && this.master) { this.master.gain.cancelScheduledValues(this.ctx.currentTime); this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015); }
    this.playing = false;
    clearTimeout(this.timer);
    cancelAnimationFrame(this.raf);
    this.queue = [];
    this.stateListeners.forEach((l) => l(false));
  }

  private tick = () => {
    if (!this.playing || !this.ctx || !this.song) return;
    const s = this.song;
    const sixteenth = 60 / s.bpm / 4;
    while (this.nextTime < this.ctx.currentTime + 0.12) {
      const st = this.step % 16;
      const swingOff = st % 2 === 1 ? sixteenth * s.swing : 0;
      const t = this.nextTime + swingOff;
      const hits = {
        kick: !!s.pattern.kick[st],
        snare: !!s.pattern.snare[st],
        hat: !!s.pattern.hat[st],
        bass: !!s.pattern.bass[st],
      };
      if (hits.kick) this.kick(t);
      if (hits.snare) this.snare(t);
      if (hits.hat) this.hat(t, st % 4 === 2 ? 0.16 : 0.08);
      if (hits.bass) this.bass(t, s.root - 12 + s.scale[s.pattern.bass[st] - 1 || 0], sixteenth * 1.8);
      if (st === 0 && this.step % 32 === 0) this.pad(t, sixteenth * 30);
      // arpeggio sparkle
      if (st % 3 === 0) this.pluck(t, s.root + 12 + s.scale[(this.step * 5) % s.scale.length], sixteenth);
      this.queue.push({ step: st, time: t, hits });
      this.nextTime += sixteenth;
      this.step++;
    }
    this.timer = window.setTimeout(this.tick, 25);
  };

  private drawLoop = () => {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    while (this.queue.length && this.queue[0].time <= now) {
      const q = this.queue.shift()!;
      this.listeners.forEach((l) => l(q.step, q.hits));
    }
    if (this.playing) this.raf = requestAnimationFrame(this.drawLoop);
  };

  private env(g: GainNode, t: number, a: number, peak: number, d: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  kick(t: number) {
    const c = this.ctx!; const o = c.createOscillator(); const g = c.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    this.env(g, t, 0.002, 1, 0.38); o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.45);
  }
  snare(t: number) {
    const c = this.ctx!; const n = c.createBufferSource(); n.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = 0.8;
    const g = c.createGain(); this.env(g, t, 0.002, 0.5, 0.2);
    n.connect(f).connect(g).connect(this.master); n.start(t); n.stop(t + 0.25);
    const o = c.createOscillator(); const g2 = c.createGain(); o.frequency.value = 190;
    this.env(g2, t, 0.002, 0.3, 0.08); o.connect(g2).connect(this.master); o.start(t); o.stop(t + 0.1);
  }
  hat(t: number, v: number) {
    const c = this.ctx!; const n = c.createBufferSource(); n.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 7500;
    const g = c.createGain(); this.env(g, t, 0.001, v, 0.05);
    n.connect(f).connect(g).connect(this.master); n.start(t, Math.random() * 0.5); n.stop(t + 0.08);
  }
  bass(t: number, m: number, dur: number) {
    const c = this.ctx!; const s = this.song!;
    const o = c.createOscillator(); o.type = s.wave; o.frequency.value = mtof(m);
    const f = c.createBiquadFilter(); f.type = "lowpass"; f.Q.value = 8;
    f.frequency.setValueAtTime(s.cutoff * 3, t); f.frequency.exponentialRampToValueAtTime(s.cutoff * 0.5, t + dur);
    const g = c.createGain(); this.env(g, t, 0.005, 0.32, dur);
    o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  pluck(t: number, m: number, dur: number) {
    const c = this.ctx!; const o = c.createOscillator(); o.type = "triangle"; o.frequency.value = mtof(m);
    const g = c.createGain(); this.env(g, t, 0.003, 0.07, dur * 2.5);
    const d = c.createDelay(); d.delayTime.value = (60 / this.song!.bpm) * 0.75; const fb = c.createGain(); fb.gain.value = 0.3;
    o.connect(g); g.connect(this.master); g.connect(d); d.connect(fb).connect(d); d.connect(this.master);
    o.start(t); o.stop(t + dur * 3);
  }
  pad(t: number, dur: number) {
    const c = this.ctx!; const s = this.song!;
    s.pad.forEach((deg, i) => {
      const o = c.createOscillator(); o.type = "sawtooth";
      o.frequency.value = mtof(s.root + s.scale[deg % s.scale.length] + (deg >= s.scale.length ? 12 : 0));
      o.detune.value = (i - 1) * 7;
      const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 900;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.035, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.1);
    });
  }
  blip(freq = 880, v = 0.05) {
    const c = this.ensure(); c.resume(); const t = c.currentTime;
    this.master.gain.cancelScheduledValues(t); this.master.gain.setTargetAtTime(0.55, t, 0.015);
    const o = c.createOscillator(); o.type = "square"; o.frequency.value = freq;
    const g = c.createGain(); this.env(g, t, 0.002, v, 0.06);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.1);
  }
}

export const engine = new Engine();


// The vinyl and timeline play the owner's actual supplied media. Resolve against the portfolio root
// for both the standalone /lite page and the cockpit's embedded module.
type RecordingState = "idle" | "loading" | "playing" | "paused" | "error";
function recordingUrl(path: string) {
  const base = new URL(document.baseURI);
  const marker = base.pathname.indexOf('/assets/immersive/');
  if (marker >= 0) base.pathname = base.pathname.slice(0, marker + 1);
  else base.pathname = base.pathname.slice(0, base.pathname.lastIndexOf('/') + 1);
  base.search = ''; base.hash = '';
  return new URL(path, base).href;
}
class RecordingPlayer {
  audio: HTMLAudioElement | null = null;
  path: string | null = null;
  status: RecordingState = 'idle';
  listeners = new Set<(s: RecordingState) => void>();
  progressListeners = new Set<(time: number, duration: number) => void>();
  pendingSeek: number | null = null;
  get time() { return this.audio?.currentTime || 0; }
  get duration() { const d = this.audio?.duration || 0; return Number.isFinite(d) ? d : 0; }
  get playing() { return this.status === 'playing' || this.status === 'loading'; }
  private set(s: RecordingState) { this.status = s; this.listeners.forEach(fn => fn(s)); }
  onState(fn: (s: RecordingState) => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  onProgress(fn: (time: number, duration: number) => void) { this.progressListeners.add(fn); return () => { this.progressListeners.delete(fn); }; }
  private progress() { this.progressListeners.forEach(fn => fn(this.time, this.duration)); }
  private applySeek() { if (this.audio && this.pendingSeek !== null && this.duration > 0) { this.audio.currentTime = Math.min(this.duration - .05, Math.max(0, this.duration * this.pendingSeek)); this.pendingSeek = null; this.progress(); } }
  seek(path: string, fraction: number) {
    if (!this.audio || this.path !== path || this.audio.paused) this.play(path);
    this.pendingSeek = Math.max(0, Math.min(.999, fraction));
    this.applySeek();
  }
  play(path: string) {
    engine.stop();
    if (!this.audio || this.path !== path) {
      this.dispose();
      const a = new Audio();
      this.audio = a; this.path = path; a.preload = 'metadata';
      a.addEventListener('playing', () => { if (this.audio === a && !a.paused) this.set('playing'); });
      a.addEventListener('pause', () => { if (this.audio === a && this.status !== 'error') this.set('paused'); });
      a.addEventListener('ended', () => { if (this.audio === a) this.set('paused'); });
      a.addEventListener('error', () => { if (this.audio === a) this.set('error'); });
      a.addEventListener('loadedmetadata', () => { if (this.audio === a) { this.applySeek(); this.progress(); } });
      for (const event of ['timeupdate', 'durationchange', 'seeked']) a.addEventListener(event, () => { if (this.audio === a) this.progress(); });
      a.src = recordingUrl(path);
    }
    const a = this.audio!;
    if (a.ended) a.currentTime = 0;
    this.set('loading');
    void a.play().catch(() => { if (this.audio === a && !a.paused) return; if (this.audio === a && this.status === 'loading') this.set('error'); });
  }
  pause() { if (this.audio) this.audio.pause(); if (this.status === 'loading') this.set('paused'); }
  dispose() { const a = this.audio; this.audio = null; this.path = null; this.pendingSeek = null; if (a) { a.pause(); a.removeAttribute('src'); a.load(); } this.set('idle'); this.progress(); }
}
export const recordingPlayer = new RecordingPlayer();
