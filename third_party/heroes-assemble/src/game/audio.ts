import { combatSfx, SFX_METHODS } from './combatSfx';
import type { CharId } from './roster';
/** Dedicated local preview must never fall back to synthesized game audio. */
export function referencePreview() {
  return typeof location !== 'undefined' && (location.port === '4177' || location.hostname.startsWith('4177-') || new URLSearchParams(location.search).get('kizaruAudio') === '1');
}
/** Named sample-based combat SFX plus the existing procedural background music. */
export class Audio {
  ctx: AudioContext | null = null;
  master!: GainNode;
  sfxBus!: GainNode;
  musicBus!: GainNode;
  noiseBuf!: AudioBuffer;
  /** Explicit local reference-only mode: block synthesis at source, not just bus gain. */
  referenceOnly = false;
  musicOn = true;
  muted = false;
  private nextBeat = 0;
  private beat = 0;

  init() {
    if (this.ctx) { void this.ctx.resume().catch(() => {}); combatSfx.attach(this.ctx, this.sfxBus, () => !this.muted && !this.referenceOnly && !referencePreview()); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.muted || referencePreview() ? 0 : 0.7;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp); comp.connect(this.ctx.destination);
    this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
    this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.32; this.musicBus.connect(this.master);
    const len = this.ctx.sampleRate * 1.5;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.nextBeat = this.ctx.currentTime + 0.1;
    combatSfx.attach(this.ctx, this.sfxBus, () => !this.muted && !this.referenceOnly && !referencePreview());
  }
  setMuted(m: boolean) { this.muted = m; if (m) combatSfx.stop(); if (this.master) this.master.gain.value = m || referencePreview() ? 0 : 0.7; }
  get t() { return this.ctx!.currentTime; }

  private noise(dur: number, f0: number, f1: number, q: number, vol: number, type: BiquadFilterType = 'bandpass', delay = 0, bus?: AudioNode) {
    if (!this.ctx || this.muted || this.referenceOnly || referencePreview()) return;
    if (!bus || bus === this.sfxBus) return; // Original SFX synthesis retired; music bus only.
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || this.sfxBus);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  private tone(freq: number, dur: number, vol: number, type: OscillatorType = 'sine', f1?: number, delay = 0, bus?: AudioNode, attack = 0.005) {
    if (!this.ctx || this.muted || this.referenceOnly || referencePreview()) return;
    if (!bus || bus === this.sfxBus) return; // Original SFX synthesis retired; music bus only.
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  swing(power = 1) { const p = 0.85 + Math.random() * 0.3; this.noise(0.16 + power * 0.06, 900 * p, 3800 * p, 1.4, 0.25 * power); this.noise(0.12, 5000, 2000, 2, 0.08); }
  hit(kind: 'light' | 'heavy' | 'huge' = 'light') {
    const v = kind === 'light' ? 0.5 : kind === 'heavy' ? 0.7 : 0.9;
    this.noise(0.09, 3000, 800, 0.8, v * 0.6, 'bandpass');
    this.tone(kind === 'light' ? 160 : 110, kind === 'huge' ? 0.35 : 0.18, v * 0.8, 'sine', 40);
    this.tone(1800 + Math.random() * 600, 0.08, 0.06, 'square', 900);
    if (kind !== 'light') this.noise(0.4, 600, 80, 0.7, v * 0.5, 'lowpass');
    if (kind === 'huge') { this.tone(60, 0.6, 0.8, 'sine', 30); this.noise(0.8, 2000, 100, 0.5, 0.4, 'lowpass', 0.02); }
  }
  clang() { [1320, 1870, 2650, 3400].forEach((f, i) => this.tone(f * (0.97 + Math.random() * 0.06), 0.5 - i * 0.08, 0.12, 'sine')); this.noise(0.05, 6000, 3000, 1, 0.3); }
  sheathe() { this.tone(2400, 0.12, 0.15, 'square', 1800); this.tone(3600, 0.25, 0.08, 'sine'); this.noise(0.05, 4000, 2000, 2, 0.25); }
  draw() { this.noise(0.25, 2500, 7000, 3, 0.18); this.tone(3000, 0.3, 0.04, 'sine', 4200); }
  dash() { this.noise(0.22, 400, 2400, 0.8, 0.3); }
  jump() { this.noise(0.12, 300, 900, 1, 0.2); }
  land() { this.tone(90, 0.12, 0.25, 'sine', 50); this.noise(0.1, 500, 200, 1, 0.15, 'lowpass'); }
  boom() { this.tone(55, 0.9, 0.9, 'sine', 25); this.noise(1.0, 1200, 60, 0.6, 0.6, 'lowpass'); }
  thunder() { this.noise(1.2, 3000, 100, 0.4, 0.5, 'lowpass'); this.tone(48, 1.0, 0.6, 'sawtooth', 30); this.noise(0.08, 8000, 4000, 1, 0.4); }
  perfect() { [880, 1320, 1760].forEach((f, i) => this.tone(f, 0.9, 0.12, 'sine', undefined, i * 0.04)); this.noise(0.5, 8000, 2000, 2, 0.12, 'highpass'); }
  charge() { this.tone(200, 0.5, 0.12, 'sawtooth', 800); }
  wind(dur = 1) { this.noise(dur, 300, 1200, 0.7, 0.35, 'bandpass'); this.noise(dur, 1500, 400, 1.2, 0.15, 'bandpass', 0.1); }
  hurt() { this.tone(220, 0.2, 0.3, 'square', 90); this.noise(0.15, 1500, 400, 1, 0.3); }
  shot() { this.noise(0.18, 3000, 300, 0.5, 0.6, 'lowpass'); this.tone(140, 0.12, 0.4, 'square', 60); }
  laser() { this.tone(900, 0.6, 0.12, 'sawtooth', 200); this.tone(450, 0.6, 0.12, 'square', 120); }
  ui() { this.tone(1200, 0.06, 0.08, 'square'); }
  gong() { [110, 165, 220, 331].forEach((f, i) => this.tone(f, 2.2 - i * 0.3, 0.25 / (i + 1), 'sine', f * 0.98)); }

  // ---------------- Trấn Sơn: bronze shield ----------------
  /** heavy shield impact: metallic bang + low thud */
  shieldHit(power = 1) {
    this.noise(0.08, 2600, 600, 0.9, 0.5 * power, 'bandpass');
    [620, 940, 1560].forEach((f, i) => this.tone(f * (0.98 + Math.random() * 0.04), 0.35 - i * 0.08, 0.14 * power, 'sine'));
    this.tone(95, 0.3, 0.7 * power, 'sine', 38);
    if (power > 1) this.noise(0.6, 900, 70, 0.6, 0.45, 'lowpass', 0.02);
  }
  // ---- Băng Vực: crystallisation, glassy shatter, sub-zero wind ----
  freeze() { [2637, 3520, 4186].forEach((f, i) => this.tone(f * (0.98 + Math.random() * 0.04), 0.35 - i * 0.06, 0.06, 'triangle', f * 1.4, i * 0.025)); this.noise(0.28, 7000, 3000, 3, 0.16, 'highpass'); }
  crackle() { for (let i = 0; i < 4; i++) this.noise(0.03, 5000 + Math.random() * 3000, 2500, 2, 0.14, 'bandpass', i * 0.035); this.tone(1900, 0.1, 0.05, 'square', 900); }
  shatter(size = 1) { for (let i = 0; i < 7; i++) this.tone(1800 + Math.random() * 3200, 0.18 + Math.random() * 0.25, 0.07 * size, 'triangle', 900 + Math.random() * 600, i * 0.018); this.noise(0.4 * size, 9000, 1500, 1.2, 0.4 * size, 'highpass'); this.tone(80, 0.3, 0.3 * size, 'sine', 40); }
  coldWind(dur = 1) { this.noise(dur, 2400, 900, 2.5, 0.22, 'bandpass'); this.noise(dur * 0.8, 600, 300, 1, 0.18, 'lowpass', 0.05); }
  // ---- Quang Tốc: photon zip, light charge, light burst ----
  photon() { this.tone(3200, 0.09, 0.09, 'sine', 9000); this.noise(0.08, 9000, 4000, 1.5, 0.18, 'highpass'); }
  lightCharge(dur = 0.6) { this.tone(400, dur, 0.1, 'sine', 2400, 0, undefined, 0.05); this.tone(800, dur, 0.06, 'triangle', 4800, 0.05, undefined, 0.05); }
  lightBurst(size = 1) { this.tone(2400, 0.4, 0.14 * size, 'sine', 600); this.tone(120, 0.6, 0.5 * size, 'sine', 40); this.noise(0.6 * size, 8000, 300, 0.7, 0.4 * size, 'lowpass'); }

  /** ricochet ping */
  ping() { this.tone(2400 + Math.random() * 500, 0.22, 0.14, 'triangle', 1700); this.tone(3900, 0.12, 0.05, 'sine', 2600); this.noise(0.04, 7000, 3500, 1.5, 0.22); }
  /** spinning shield in flight */
  shieldWhirr(dur = 0.6) { this.noise(dur, 700, 1400, 2.2, 0.22, 'bandpass'); this.tone(180, dur, 0.08, 'sawtooth', 240, 0, undefined, 0.05); }
  /** shield snapping back onto the forearm */
  shieldCatch() { this.tone(520, 0.1, 0.25, 'square', 330); this.tone(1300, 0.18, 0.12, 'sine'); this.noise(0.05, 3000, 1200, 1, 0.3); }
  /** perfect block */
  guardPerfect() { [1046, 1568, 2093].forEach((f, i) => this.tone(f, 0.7, 0.14, 'sine', undefined, i * 0.03)); this.noise(0.08, 5000, 2000, 1, 0.35); this.tone(140, 0.25, 0.5, 'sine', 60); }
  stomp() { this.tone(70, 0.35, 0.9, 'sine', 30); this.noise(0.3, 700, 90, 0.8, 0.5, 'lowpass'); }

  // ---------------- Thiên Cơ: Mk.Ø armour ----------------
  /** thruster burst / sustained roar */
  thrust(dur = 0.3, vol = 0.3) { this.noise(dur, 350, 900, 0.6, vol, 'bandpass'); this.noise(dur * 0.8, 1800, 600, 0.9, vol * 0.5, 'lowpass', 0.01); this.tone(70, dur, vol * 0.5, 'sawtooth', 55, 0, undefined, 0.03); }
  /** palm plasma bolt */
  zap() { this.tone(1500 + Math.random() * 300, 0.14, 0.2, 'square', 300); this.tone(3000, 0.07, 0.08, 'sawtooth', 900); this.noise(0.06, 4000, 1500, 1.2, 0.2); }
  /** charged plasma orb release */
  plasmaBig() { this.tone(400, 0.5, 0.35, 'sawtooth', 90); this.tone(1200, 0.3, 0.15, 'square', 200); this.noise(0.35, 2500, 300, 0.8, 0.4, 'lowpass'); }
  missileLaunch() { this.noise(0.28, 900, 3500, 0.8, 0.3, 'bandpass'); this.tone(240, 0.3, 0.12, 'sawtooth', 700); }
  explode(size = 1) {
    this.tone(60, 0.5 * size, 0.8 * Math.min(1.2, size), 'sine', 28);
    this.noise(0.5 * size, 1400, 80, 0.7, 0.55 * Math.min(1.2, size), 'lowpass');
    this.noise(0.08, 5000, 1500, 1, 0.3);
    if (size > 1.2) this.noise(1.0, 600, 40, 0.5, 0.4, 'lowpass', 0.05);
  }
  servo() { this.tone(900 + Math.random() * 400, 0.07, 0.05, 'square', 1500); }
  beamFire(dur = 0.9) { this.tone(160, dur, 0.3, 'sawtooth', 120, 0, undefined, 0.04); this.tone(2200, dur, 0.08, 'square', 1800, 0, undefined, 0.04); this.noise(dur, 1500, 2600, 1.2, 0.25, 'bandpass'); }
  lockOn() { this.tone(1800, 0.05, 0.1, 'square'); this.tone(2400, 0.07, 0.1, 'square', undefined, 0.07); }
  overheat() { this.noise(0.9, 2000, 600, 0.5, 0.3, 'bandpass'); this.tone(300, 0.6, 0.12, 'sawtooth', 120); }

  private distT = 0;
  siren() { if (!this.ctx) return; for (let i = 0; i < 3; i++) { this.tone(520, 0.7, 0.07, 'sawtooth', 880, i * 1.1); this.tone(880, 0.6, 0.06, 'sawtooth', 520, i * 1.1 + 0.55); } }
  warHorn() { this.tone(65, 2.6, 0.32, 'sawtooth', 61, 0, undefined, 0.25); this.tone(98, 2.4, 0.16, 'sawtooth', 92, 0.05, undefined, 0.3); this.tone(49, 2.8, 0.25, 'square', 46, 0, undefined, 0.35); this.noise(2.2, 300, 120, 0.5, 0.15, 'lowpass'); }
  collapse(size = 1) { this.noise(1.6 * size, 900, 50, 0.5, 0.55, 'lowpass'); this.tone(42, 1.4 * size, 0.6, 'sine', 24); for (let i = 0; i < 6; i++) this.noise(0.12, 2500 + Math.random() * 2000, 600, 1, 0.18, 'bandpass', 0.1 + i * 0.13 + Math.random() * 0.1); }
  portalOpen() { [392, 523.3, 659.3, 784, 1046.5].forEach((f, i) => this.tone(f, 2.2, 0.07, 'sine', f * 1.01, i * 0.07, undefined, 0.2)); this.noise(1.6, 400, 6000, 0.8, 0.2, 'bandpass'); this.tone(98, 1.8, 0.3, 'sine', 196); }
  heroicChord() { [130.8, 196, 261.6, 329.6, 392, 523.3].forEach((f, i) => { this.tone(f, 3.6, 0.09, 'sawtooth', f, i * 0.04, this.musicBus ?? undefined, 0.4); this.tone(f * 2, 3.2, 0.03, 'sine', f * 2, i * 0.05, undefined, 0.5); }); this.tone(65.4, 4, 0.35, 'sine', 65, 0, undefined, 0.3); }
  doom() { [55, 58.3, 82.4].forEach((f, i) => this.tone(f, 4.2, 0.28, 'sawtooth', f * 0.97, i * 0.05, undefined, 0.6)); this.noise(3.5, 200, 60, 0.6, 0.35, 'lowpass'); }
  radio() { this.noise(0.12, 2600, 1800, 4, 0.12, 'bandpass'); this.tone(1400, 0.05, 0.05, 'square', 1200, 0.1); }
  plasma() { this.tone(1200 + Math.random() * 400, 0.16, 0.12, 'sawtooth', 240); this.noise(0.1, 3000, 900, 1.5, 0.15, 'bandpass'); }
  artillery() { this.tone(1800, 1.1, 0.06, 'sine', 300); }
  // ---- firearms & field-lab foley (Kastel / Zenku) ----
  pistolShot() { this.noise(0.11, 5200, 500, 0.7, 0.55, 'bandpass'); this.tone(210, 0.09, 0.4, 'square', 70); this.noise(0.3, 1400, 200, 0.5, 0.12, 'lowpass', 0.03); }
  rifleShot() { this.noise(0.14, 4200, 260, 0.6, 0.65, 'bandpass'); this.tone(150, 0.12, 0.5, 'sawtooth', 52); this.noise(0.45, 900, 120, 0.5, 0.18, 'lowpass', 0.04); }
  shotgunShot() { this.noise(0.28, 3000, 120, 0.5, 0.95, 'lowpass'); this.tone(95, 0.3, 0.8, 'sawtooth', 32); this.noise(0.7, 700, 60, 0.5, 0.35, 'lowpass', 0.05); this.tone(2200, 0.05, 0.1, 'square', 900); }
  pump() { this.tone(900, 0.04, 0.16, 'square', 500); this.tone(520, 0.06, 0.16, 'square', 300, 0.09); this.noise(0.05, 3000, 1500, 2, 0.12, 'bandpass', 0.02); }
  reload() { this.tone(1500, 0.03, 0.1, 'square', 900); this.noise(0.05, 2500, 900, 2, 0.14, 'bandpass', 0.06); this.tone(700, 0.05, 0.12, 'square', 420, 0.14); }
  casing() { this.tone(3200 + Math.random() * 1200, 0.07, 0.035, 'triangle', 2300); this.tone(5200, 0.04, 0.02, 'sine', 4000, 0.04); }
  pinPull() { this.tone(2600, 0.05, 0.12, 'square', 1800); this.tone(1800, 0.1, 0.08, 'triangle', 900, 0.05); }
  beep(hi = false) { this.tone(hi ? 2600 : 1700, 0.07, 0.1, 'square'); }
  whistle() { this.tone(2400, 0.9, 0.07, 'sine', 700); this.noise(0.8, 3500, 1200, 3, 0.04, 'bandpass'); }
  tesla() { for (let i = 0; i < 5; i++) this.noise(0.04, 6000, 2000, 2, 0.16, 'bandpass', i * 0.025); this.tone(110, 0.3, 0.14, 'sawtooth', 70); }
  fizz(dur = 0.6) { this.noise(dur, 6500, 3000, 1.5, 0.14, 'highpass'); }
  steam() { this.noise(0.6, 2400, 800, 0.8, 0.28, 'bandpass'); this.noise(0.5, 6000, 2000, 1, 0.1, 'highpass'); }
  ratchet(n = 6) { for (let i = 0; i < n; i++) this.tone(1400 + i * 60, 0.025, 0.07, 'square', 900, i * 0.045); }
  scan() { this.tone(500, 0.5, 0.07, 'sine', 2200); this.tone(1000, 0.5, 0.04, 'triangle', 3000, 0.05); }
  eureka() { [660, 880, 1320, 1760].forEach((f, i) => this.tone(f, 0.5, 0.08, 'triangle', undefined, i * 0.06)); }
  /** far-away battle bed: rumbles, crackles of gunfire */
  ambience(dt: number, level: number) {
    if (!this.ctx || this.muted || this.referenceOnly || referencePreview()) return;
    this.distT -= dt;
    if (this.distT > 0) return;
    this.distT = 0.12 + Math.random() * (0.9 - level * 0.6);
    const r = Math.random();
    if (r < 0.45) { const n = 2 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) this.noise(0.05, 1800 + Math.random() * 1500, 500, 1.2, 0.035 + level * 0.03, 'bandpass', i * (0.06 + Math.random() * 0.05)); }
    else if (r < 0.75) { this.noise(1.2 + Math.random(), 260, 40, 0.6, 0.08 + level * 0.1, 'lowpass'); this.tone(38 + Math.random() * 10, 1, 0.08 + level * 0.08, 'sine', 25); }
    else if (r < 0.88) this.tone(700 + Math.random() * 500, 0.25, 0.015, 'sawtooth', 300);
    else this.noise(0.6, 600, 2400, 0.9, 0.03, 'bandpass');
  }
  private warMusic(intensity: number, heroic: number) {
    const c = this.ctx!;
    const bpm = 84 + intensity * 44;
    const step = 60 / bpm / 2;
    // D minor / phrygian flavour, brass stabs and taiko ostinato
    const roots = [73.4, 73.4, 77.8, 65.4, 73.4, 58.3, 65.4, 69.3];
    while (this.nextBeat < c.currentTime + 0.15) {
      const d = this.nextBeat - c.currentTime;
      const b = this.beat % 16;
      const bar = Math.floor(this.beat / 16) % roots.length;
      const root = roots[bar];
      // war drums
      if (b === 0 || b === 3 || b === 8 || (intensity > 0.35 && (b === 11 || b === 14))) this.tone(62, 0.55, 0.85, 'sine', 34, d, this.musicBus);
      if (intensity > 0.25 && (b === 4 || b === 12)) { this.noise(0.12, 1800, 700, 1.5, 0.3, 'bandpass', d, this.musicBus); this.tone(180, 0.1, 0.2, 'triangle', 90, d, this.musicBus); }
      if (intensity > 0.55 && b % 2 === 1) this.noise(0.04, 6000, 4000, 3, 0.09, 'highpass', d, this.musicBus);
      if (intensity > 0.75 && (b === 6 || b === 7)) this.tone(55, 0.2, 0.5, 'sine', 40, d, this.musicBus);
      // low string ostinato
      if (b % 2 === 0) this.tone(root * (b % 4 === 0 ? 1 : 1.5), step * 1.8, 0.07 + intensity * 0.04, 'sawtooth', undefined, d, this.musicBus, 0.01);
      // brass stabs on strong beats
      if ((b === 0 || (intensity > 0.5 && b === 10)) && Math.random() < 0.9) {
        [1, 1.19, 1.5].forEach((m) => this.tone(root * 2 * m, 0.7, 0.05 + intensity * 0.03, 'sawtooth', root * 2 * m * 0.99, d, this.musicBus, 0.03));
      }
      // heroic choir pad
      if (heroic > 0.05 && b === 0) {
        [2, 2.52, 3, 4].forEach((m, i) => this.tone(root * m * (bar % 2 ? 1.122 : 1), step * 15, 0.03 * heroic, i % 2 ? 'triangle' : 'sine', undefined, d, this.musicBus, 0.5));
      }
      // tension high strings
      if (intensity > 0.6 && b === 8 && Math.random() < 0.7) this.tone(root * 8, step * 7, 0.018, 'triangle', root * 8.2, d, this.musicBus, 0.3);
      this.beat++;
      this.nextBeat += step;
    }
  }

  beastRoar() {
    this.tone(68, 0.55, 0.75, 'sawtooth', 34, 0, undefined, 0.02);
    this.tone(102, 0.5, 0.4, 'square', 48, 0.02, undefined, 0.02);
    this.noise(0.5, 900, 140, 1.1, 0.45, 'lowpass');
  }
  battleGunfire(turret = false) {
    this.noise(turret ? 0.06 : 0.05, turret ? 3000 : 2500, turret ? 600 : 800, 1, turret ? 0.06 : 0.05);
  }

  /** Taiko + koto in the arenas; brass and war drums on the battlefield. */
  updateMusic(intensity: number, heroic: number | null = null) {
    if (!this.ctx || !this.musicOn || this.muted) return;
    // Don't queue all the music that would have played while paused or muted.
    if (this.nextBeat < this.ctx.currentTime - 0.25) this.nextBeat = this.ctx.currentTime;
    if (heroic !== null) { this.warMusic(intensity, heroic); return; }
    const bpm = 96 + intensity * 30;
    const step = 60 / bpm / 2;
    const scale = [146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392, 440];
    while (this.nextBeat < this.ctx.currentTime + 0.15) {
      const d = this.nextBeat - this.ctx.currentTime;
      const b = this.beat % 16;
      if (b === 0 || b === 6 || b === 10 || (intensity > 0.5 && b === 13)) this.tone(80, 0.45, 0.7, 'sine', 42, d, this.musicBus);
      if (intensity > 0.2 && (b === 4 || b === 12)) this.noise(0.08, 2500, 1500, 3, 0.25, 'bandpass', d, this.musicBus);
      if (intensity > 0.6 && b % 2 === 1) this.noise(0.03, 7000, 5000, 4, 0.08, 'highpass', d, this.musicBus);
      if ([0, 3, 6, 8, 11, 14].includes(b) && Math.random() < 0.75) {
        const n = scale[Math.floor(Math.random() * (intensity > 0.4 ? 9 : 6))];
        this.tone(n, 0.9, 0.12, 'triangle', n * 0.995, d, this.musicBus, 0.002);
        this.tone(n * 2, 0.4, 0.03, 'sine', undefined, d, this.musicBus, 0.002);
      }
      if (b === 0 && this.beat % 64 === 0) this.tone(73.4, 3.5, 0.12, 'sawtooth', 73, d, this.musicBus, 0.6);
      this.beat++;
      this.nextBeat += step;
    }
  }

  riftOpen(size = 1) { this.tone(140 * size, 0.5, 0.35, 'sawtooth', 34, 0, undefined, 0.02); this.noise(0.35, 6000, 300, 1.4, 0.3, 'bandpass'); this.tone(2600, 0.12, 0.06, 'square', 500); }
  /** dread drone / presence */
  voidDrone(dur = 1.2) { this.tone(55, dur, 0.4, 'sine', 48, 0, undefined, 0.2); this.tone(58.3, dur, 0.3, 'sine', 50, 0, undefined, 0.2); this.noise(dur, 200, 90, 0.7, 0.22, 'lowpass'); }
  /** whispered breath */
  whisper() { this.noise(0.5, 3500, 5200, 6, 0.1, 'bandpass'); this.noise(0.45, 5200, 3000, 5, 0.08, 'bandpass', 0.12); }
  /** blink in/out */
  blink() { this.tone(1800, 0.14, 0.12, 'sine', 90); this.noise(0.12, 5000, 400, 1, 0.22, 'bandpass'); }
  /** implosion thud */
  implode() { this.tone(180, 0.35, 0.5, 'sine', 30); this.noise(0.3, 400, 3000, 0.8, 0.3, 'bandpass'); }

  // ---------------- Naruto Uzumaki: Shinobi & Nine-Tails Chakra ----------------
  /** hand-seal + classic ninja smoke POOF! */
  clonePoof() {
    this.tone(1600, 0.04, 0.14, 'square', 2200);
    this.tone(2100, 0.04, 0.14, 'square', 2800, 0.045);
    this.tone(135, 0.22, 0.55, 'sine', 45, 0.08);
    this.noise(0.24, 1800, 320, 0.9, 0.42, 'bandpass', 0.08);
  }
  /** spiraling wind-chakra turbine charge for Rasengan */
  rasenganCharge(dur = 0.55) {
    this.noise(dur, 600, 3400, 2.8, 0.32, 'bandpass');
    this.tone(240, dur, 0.18, 'sawtooth', 760, 0, undefined, 0.04);
    this.tone(480, dur, 0.12, 'sine', 1520, 0.03, undefined, 0.04);
  }
  /** multi-layered spiraling wind drill impact */
  rasenganHit(big = false) {
    const k = big ? 1.3 : 1.0;
    this.tone(72, 0.55 * k, 0.85, 'sine', 28);
    this.noise(0.45 * k, 2800, 420, 1.8, 0.55, 'bandpass');
    [440, 660, 880, 1320].forEach((f, i) => this.tone(f, 0.28, 0.12 * k, 'sawtooth', f * 1.4, i * 0.03));
  }
  /** high-pitched supersonic cellular wind-blade shriek of Rasenshuriken */
  rasenshurikenThrow() {
    this.noise(0.65, 2200, 6400, 4.0, 0.36, 'bandpass');
    this.tone(880, 0.6, 0.16, 'sawtooth', 1760, 0, undefined, 0.03);
    this.tone(1320, 0.55, 0.12, 'sine', 2640, 0.02, undefined, 0.03);
  }
  /** Yellow-Flash Shunshin high-speed teleport zip */
  shunshin() {
    this.noise(0.14, 1400, 6800, 2.4, 0.3, 'bandpass');
    this.tone(660, 0.12, 0.16, 'triangle', 1980);
  }
  /** Kurama Chakra Mode roar & golden surge */
  kuramaRoar() {
    this.tone(55, 0.8, 0.85, 'sawtooth', 32);
    [220, 330, 440, 660].forEach((f, i) => this.tone(f, 0.7, 0.14, 'triangle', f * 1.05, i * 0.04));
    this.noise(0.75, 1600, 180, 0.8, 0.48, 'lowpass');
  }

  /** small sequencer: taiko + koto pentatonic */

  chidori(dur = 0.65) {
    if (!this.ctx) return;
    // "One thousand chirping birds" + high-voltage arc crackle
    for (let i = 0; i < 9; i++) {
      const d = i * (dur * 0.085) + Math.random() * 0.02;
      const f0 = 2100 + Math.random() * 1900;
      const f1 = f0 * (1.25 + Math.random() * 0.45);
      this.tone(f0, 0.075, 0.09, 'sine', f1, d, undefined, 0.003);
      if (i % 2 === 0) this.tone(f1 * 0.5, 0.06, 0.05, 'sawtooth', f0 * 0.4, d + 0.01, undefined, 0.002);
    }
    this.noise(dur, 5200, 2600, 2.8, 0.22, 'bandpass');
    this.noise(dur * 0.6, 9000, 4500, 1.5, 0.14, 'highpass');
    this.tone(72, dur * 0.8, 0.28, 'sawtooth', 44);
  }
  katon(big = true) {
    const dur = big ? 0.85 : 0.45;
    this.noise(dur, big ? 950 : 1200, 140, 0.65, big ? 0.55 : 0.35, 'lowpass');
    this.noise(dur * 0.7, 2200, 420, 1.1, 0.28, 'bandpass', 0.03);
    this.tone(big ? 95 : 130, dur * 0.75, big ? 0.48 : 0.3, 'sawtooth', 36);
  }
  amaterasu() {
    // Mangekyo eye chime + sinister dark-flame ignition
    this.tone(1960, 0.28, 0.16, 'sine', 1880);
    this.tone(2940, 0.22, 0.1, 'triangle', 2760, 0.02);
    this.noise(0.55, 1600, 180, 0.9, 0.4, 'bandpass', 0.05);
    this.tone(62, 0.5, 0.38, 'sawtooth', 32, 0.05);
  }
  rinnegan() {
    // Spatial inversion warp + six-paths resonance
    this.tone(190, 0.32, 0.42, 'sine', 38);
    [528, 792, 1188].forEach((f, i) => this.tone(f, 0.38 - i * 0.06, 0.1, 'sine', f * 1.04, i * 0.025));
    this.noise(0.2, 3600, 400, 2.2, 0.22, 'bandpass');
  }
  shuriken() {
    this.noise(0.11, 5500, 8200, 4.5, 0.18, 'bandpass');
    this.tone(2800, 0.09, 0.07, 'triangle', 4100);
  }

  // ---- Garou martial arts / shockwave SFX ----
  martialSwing(power = 1) {
    const p = 0.9 + Math.random() * 0.25;
    this.noise(0.11 + power * 0.05, 520 * p, 1900 * p, 1.1, 0.3 * power, 'bandpass');
    this.tone(140 * p, 0.07, 0.16 * power, 'sine', 58);
  }
  martialHit(kind: 'light' | 'heavy' | 'huge' = 'light') {
    const v = kind === 'light' ? 0.55 : kind === 'heavy' ? 0.8 : 1.0;
    // Crisp skin/bone snap + deep kinetic sub-punch + supersonic air crack
    this.noise(0.06, 4200, 1100, 1.0, v * 0.65, 'bandpass');
    this.tone(kind === 'light' ? 145 : kind === 'heavy' ? 98 : 72, kind === 'huge' ? 0.42 : 0.2, v * 0.95, 'sine', 28, 0, undefined, 0.002);
    this.tone(kind === 'light' ? 260 : 190, 0.08, v * 0.35, 'triangle', 55, 0, undefined, 0.002);
    if (kind !== 'light') this.noise(0.32, 850, 70, 0.65, v * 0.52, 'lowpass', 0.01);
    if (kind === 'huge') {
      this.tone(52, 0.68, 0.9, 'sine', 22);
      this.noise(0.14, 7000, 1800, 1.4, 0.42, 'highpass');
    }
  }
  waterStream() {
    this.noise(0.36, 650, 2600, 2.4, 0.28, 'bandpass');
    this.noise(0.32, 2400, 780, 2.0, 0.2, 'bandpass', 0.06);
    [440, 660, 880].forEach((f, i) => this.tone(f, 0.24, 0.07, 'sine', f * 1.25, i * 0.03));
  }
  evolve() {
    this.tone(65, 0.95, 0.7, 'sawtooth', 32);
    [220, 330, 440, 660].forEach((f, i) => this.tone(f, 0.75 - i * 0.1, 0.14, 'triangle', f * 1.08, i * 0.04));
    this.noise(0.7, 1800, 120, 0.7, 0.45, 'lowpass');
  }

  /** small sequencer: taiko + koto pentatonic */
}
/** Local audition event interceptor. Undefined in normal gameplay/headless sessions. */
export const audioReferenceHook: { event?: (name: string, args: unknown[]) => boolean } = {};
const stockAudio = new Audio();
export const audio = new Proxy(stockAudio, {
  get(target, key) {
    const value = Reflect.get(target, key, target);
    if (typeof value !== 'function') return value;
    return (...args: unknown[]) => {
      if (audioReferenceHook.event?.(String(key), args)) return;
      if (String(key) in SFX_METHODS) {
        if (!target.muted && !target.referenceOnly && !referencePreview()) combatSfx.play(String(key), args);
        return;
      }
      return value.apply(target, args);
    };
  },
});

/** Character-scoped replacement material without changing any combat scheduling. */
export function characterAudio(fighter: CharId, owner?: object): typeof audio {
  return new Proxy(audio, { get(target, key) {
    if (String(key) in SFX_METHODS) return (...args: unknown[]) => {
      if (audioReferenceHook.event?.(String(key), args)) return;
      if (!target.muted && !target.referenceOnly && !referencePreview()) combatSfx.play(String(key),args,owner,fighter);
    };
    return Reflect.get(target,key);
  } });
}
