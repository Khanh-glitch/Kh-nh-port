import {voice} from './voice'
import * as THREE from 'three'
import { useStore } from './store'

const pianoFiles: Record<string,string> = Object.fromEntries(
  [2,3,4,5,6].flatMap(o=>['C','Gb'].map(n=>[`${n}${o}`,`./assets/audio/piano/${n}${o}.mp3`]))
)
const NOTE_OFFSET: Record<string,number> = { C:0, Gb:6 }

export interface Bus {
  id: string
  input: GainNode
  filter: BiquadFilterNode
  panner: PannerNode
  out: GainNode
  pos: THREE.Vector3
  maxDist: number
  dist: number
}

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

class AudioEngine {
  ctx!: AudioContext
  prepared = false
  started = false
  master!: GainNode
  sfx!: GainNode
  reverb!: ConvolverNode
  reverbSend!: GainNode
  noise!: AudioBuffer
  buses = new Map<string, Bus>()
  samples: { midi: number; buf: AudioBuffer }[] = []
  pianoReady = false
  private bank = new Map<string,Promise<AudioBuffer>>()
  private loops = new Set<string>()
  private readyBank: Promise<unknown> = Promise.resolve()
  kicks: number[] = []
  get bpm() {
    return this.beat.bpm
  }
  private ambientStarted = false

  // ---- beat / score ----
  private beat = { on: false, bus: null as Bus | null, step: 0, next: 0, bpm: 124, scene: 0, timer: 0 }
  private score = { on: false, bus: null as Bus | null, timer: 0, chord: 0, nextChord: 0, step: 0, nextStep: 0 }

  prepare() {
    if (this.prepared) return
    this.prepared = true
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new AC({ latencyHint: 'interactive' })
    const ctx = this.ctx

    this.master = ctx.createGain()
    this.master.gain.value = 0.9
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.knee.value = 18
    comp.ratio.value = 4
    comp.attack.value = 0.01
    comp.release.value = 0.25
    this.master.connect(comp).connect(ctx.destination)

    this.sfx = ctx.createGain()
    this.sfx.gain.value = 0.8
    this.sfx.connect(this.master)

    this.reverb = ctx.createConvolver()
    this.prepareIRCooperatively(3.8, 2.4)
    const rg = ctx.createGain()
    rg.gain.value = 0.6
    this.reverb.connect(rg).connect(this.master)
    this.reverbSend = ctx.createGain()
    this.reverbSend.gain.value = 1
    this.reverbSend.connect(this.reverb)
    this.sfx.connect(this.reverbSend)

    // A silent placeholder is never played: all beds wait for decoded recordings.
    this.noise = ctx.createBuffer(1, 1, ctx.sampleRate)
    this.readyBank = Promise.all(['ui-click','ui-open','ui-confirm','ambience','ping','zap','whoosh','progress','movement','orb-hum','rain'].map(id=>this.getSample(id).catch(()=>null)))
    void this.getSample('rain').then(buffer=>{this.noise=buffer}).catch(()=>{})

    void this.loadPiano()
  }

  private prepareIRCooperatively(seconds: number, decay: number) {
    // Same full-length, stereo decay formula as the original impulse response;
    // prepare it across frames rather than blocking HX-9's first WebGL paint.
    const ctx = this.ctx
    const len = Math.floor(ctx.sampleRate * seconds)
    const buf = ctx.createBuffer(2, len, ctx.sampleRate)
    let ch = 0, i = 0, lp = 0
    const fill = () => {
      let quota = 8192
      while (ch < 2 && quota-- > 0) {
        const data = buf.getChannelData(ch)
        const t = i / len
        const k = 0.06 + 0.9 * Math.pow(1 - t, 2)
        lp += ((Math.random() * 2 - 1) - lp) * k
        data[i] = lp * Math.pow(1 - t, decay) * (i < 400 ? i / 400 : 1)
        if (++i >= len) { ch++; i = 0; lp = 0 }
      }
      if (ch < 2) requestAnimationFrame(fill)
      else this.reverb.buffer = buf
    }
    requestAnimationFrame(fill)
  }

  private async loadPiano() {
    const entries = Object.entries(pianoFiles)
    let done = 0
    const store = useStore.getState()
    await Promise.all(
      entries.map(async ([path, url]) => {
        try {
          const m = path.match(/^([A-Za-z]+)(\d)$/)
          if (!m) return
          const midi = 12 * (parseInt(m[2]) + 1) + NOTE_OFFSET[m[1]]
          const res = await fetch(url)
          const arr = await res.arrayBuffer()
          const buf = await this.ctx.decodeAudioData(arr)
          this.samples.push({ midi, buf })
        } catch (e) {
          console.warn('piano sample failed', path, e)
        } finally {
          done++
          store.setLoading(done / entries.length)
        }
      }),
    )
    this.samples.sort((a, b) => a.midi - b.midi)
    this.pianoReady = this.samples.length > 0
    useStore.getState().setReady()
  }

  async start() {
    this.prepare()
    if (this.ctx.state !== 'running') {
      try {
        await this.ctx.resume()
      } catch {
        /* ignore */
      }
    }
    await this.readyBank
    if (this.started) return
    this.started = true
    this.startAmbient()
  }

  setMuted(m: boolean) {
    voice.setMuted(m)
    if (!this.prepared) return
    this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.08)
  }

  // ---------- Nguồn âm không gian ----------
  createBus(id: string, pos: THREE.Vector3, opts: { ref?: number; rolloff?: number; maxDist?: number; reverb?: number; gain?: number } = {}) {
    this.prepare()
    const existing = this.buses.get(id)
    if (existing) {
      existing.pos.copy(pos)
      this.applyPos(existing)
      return existing
    }
    const ctx = this.ctx
    const input = ctx.createGain()
    input.gain.value = opts.gain ?? 1
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 18000
    filter.Q.value = 0.3
    const panner = ctx.createPanner()
    panner.panningModel = 'HRTF'
    panner.distanceModel = 'inverse'
    panner.refDistance = opts.ref ?? 5
    panner.rolloffFactor = opts.rolloff ?? 1.15
    panner.maxDistance = 10000
    const out = ctx.createGain()
    input.connect(filter).connect(panner).connect(out).connect(this.master)
    const send = ctx.createGain()
    send.gain.value = opts.reverb ?? 0.35
    panner.connect(send).connect(this.reverbSend)
    const bus: Bus = { id, input, filter, panner, out, pos: pos.clone(), maxDist: opts.maxDist ?? 140, dist: 999 }
    this.applyPos(bus)
    this.buses.set(id, bus)
    return bus
  }

  private applyPos(bus: Bus) {
    const p = bus.panner
    if (p.positionX) {
      p.positionX.value = bus.pos.x
      p.positionY.value = bus.pos.y
      p.positionZ.value = bus.pos.z
    } else {
      ;(p as unknown as { setPosition: (x: number, y: number, z: number) => void }).setPosition(bus.pos.x, bus.pos.y, bus.pos.z)
    }
  }

  private fwd = new THREE.Vector3()
  update(camera: THREE.Camera) {
    if (!this.started) return
    const l = this.ctx.listener
    const p = camera.position
    camera.getWorldDirection(this.fwd)
    if (l.positionX) {
      l.positionX.value = p.x
      l.positionY.value = p.y
      l.positionZ.value = p.z
      l.forwardX.value = this.fwd.x
      l.forwardY.value = this.fwd.y
      l.forwardZ.value = this.fwd.z
      l.upX.value = 0
      l.upY.value = 1
      l.upZ.value = 0
    } else {
      const ll = l as unknown as {
        setPosition: (x: number, y: number, z: number) => void
        setOrientation: (a: number, b: number, c: number, d: number, e: number, f: number) => void
      }
      ll.setPosition(p.x, p.y, p.z)
      ll.setOrientation(this.fwd.x, this.fwd.y, this.fwd.z, 0, 1, 0)
    }
    const now = this.ctx.currentTime
    this.buses.forEach((b) => {
      b.dist = b.pos.distanceTo(p)
      const f = THREE.MathUtils.clamp(20000 * Math.exp(-b.dist / 60), 900, 20000)
      b.filter.frequency.setTargetAtTime(f, now, 0.12)
      const fade = 1 - THREE.MathUtils.smoothstep(b.dist, b.maxDist * 0.65, b.maxDist)
      b.out.gain.setTargetAtTime(fade, now, 0.15)
    })
  }

  // ---------- Primitive tạo âm ----------
  tone(dest: AudioNode, _type: OscillatorType, f0: number, f1: number, dur: number, vol: number, when = this.ctx.currentTime, attack = 0.005) {
    if (!this.samples.length) return
    const midi=69+12*Math.log2(Math.max(1,f0)/440)
    const best=this.samples.reduce((a,b)=>Math.abs(a.midi-midi)<Math.abs(b.midi-midi)?a:b)
    const source=this.ctx.createBufferSource(),gain=this.ctx.createGain()
    source.buffer=best.buf;source.playbackRate.value=Math.pow(2,(midi-best.midi)/12)
    const at=Math.max(this.ctx.currentTime,when)
    source.playbackRate.setValueAtTime(Math.pow(2,(midi-best.midi)/12),at)
    if(f1!==f0)source.playbackRate.exponentialRampToValueAtTime(Math.max(.01,Math.pow(2,(midi-best.midi)/12)*f1/f0),at+dur)
    gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(Math.max(.0002,vol),at+Math.max(.005,attack))
    gain.gain.setTargetAtTime(.0001,at+Math.max(.015,dur),.07)
    source.connect(gain).connect(dest);source.start(at);source.stop(at+dur+.65)
    source.onended=()=>{source.disconnect();gain.disconnect()}

  }

  noiseBurst(dest: AudioNode, dur: number, _ftype: BiquadFilterType, freq: number, _q: number, vol: number, when = this.ctx.currentTime, _freqEnd?: number) {
    this.sample(freq>4000?'ui-click':'movement',dest,vol,when,Math.min(1.5,Math.max(.04,dur)))
  }

  getSample(id:string):Promise<AudioBuffer> {
    this.prepare()
    if(!this.bank.has(id))this.bank.set(id,fetch(`./assets/audio/sfx/${id}.ogg`).then(response=>{if(!response.ok)throw Error(`Sound ${id}: ${response.status}`);return response.arrayBuffer()}).then(bytes=>this.ctx.decodeAudioData(bytes)).catch(error=>{this.bank.delete(id);throw error}))
    return this.bank.get(id)!
  }
  sample(id:string,destination:AudioNode,volume=.2,when=this.ctx.currentTime,duration?:number,rate=1){
    const requested=this.ctx.currentTime
    void this.getSample(id).then(buffer=>{
      if(this.ctx.currentTime-requested>1&&when<=requested)return
      const source=this.ctx.createBufferSource(),gain=this.ctx.createGain(),at=Math.max(this.ctx.currentTime,when)
      source.buffer=buffer;source.playbackRate.value=rate
      const length=Math.min(duration??buffer.duration/rate,buffer.duration/rate)
      gain.gain.setValueAtTime(volume,at);gain.gain.setTargetAtTime(.0001,at+Math.max(.005,length-.035),.012)
      source.connect(gain).connect(destination);source.start(at);source.stop(at+length+.05)
      source.onended=()=>{source.disconnect();gain.disconnect()}
    }).catch(()=>{})
  }
  private loopSample(id:string,destination:AudioNode,volume:number,key:string){
    if(this.loops.has(key))return;this.loops.add(key)
    void this.getSample(id).then(buffer=>{
      const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();source.buffer=buffer;source.loop=true
      gain.gain.setValueAtTime(0,this.ctx.currentTime);gain.gain.setTargetAtTime(volume,this.ctx.currentTime,1.8)
      source.connect(gain).connect(destination);source.start()
    }).catch(()=>this.loops.delete(key))
  }

  // ---------- Piano ----------
  playPiano(bus: Bus, midi: number, vel: number, when: number, dur: number) {
    if (!this.started) return
    if (!this.pianoReady) return // Local recorded bank is still decoding; never fake a piano.
    const frequency=mtof(midi)
    this.tone(bus.input,'sine',frequency,frequency,dur,Math.pow(THREE.MathUtils.clamp(vel,.05,1),1.4)*1.3,when)

  }

  // ---------- Ambient vũ trụ ----------
  private startAmbient() {
    if(this.ambientStarted)return
    this.ambientStarted=true
    this.loopSample('ambience',this.master,.12,'island-ambience')
  }

  // ---------- SFX ----------
  step() {
    if (!this.started) return
    this.sample('movement',this.sfx,.045,undefined,.09,.84)
  }
  uiClick() {
    if (!this.started) return
    this.sample('ui-click',this.sfx,.16)
  }
  uiOpen() {
    if (!this.started) return
    this.sample('ui-open',this.sfx,.19)
  }
  jump() {
    if (!this.started) return
    this.sample('whoosh',this.sfx,.08,undefined,.36,1.2)
  }
  land() {
    if (!this.started) return
    this.sample('movement',this.sfx,.13,undefined,.2,.7)
  }
  cubeClick(bus: Bus, pitch = 1) {
    if (!this.started) return
    this.sample('ui-click',bus.input,.3,undefined,.12,pitch)
  }
  cubeWin(bus: Bus) {
    if (!this.started) return
    this.sample('ui-confirm',bus.input,.38)
  }
  orbCharge(bus: Bus) {
    if (!this.started) return
    this.sample('progress',bus.input,.3)
  }
  zap(bus: Bus, when = this.ctx.currentTime) {
    if (!this.started) return
    this.sample('zap',bus.input,.14,when)
  }
  orbHum(bus: Bus) {
    if(this.started)this.loopSample('orb-hum',bus.input,.18,'orb-'+bus.id)
  }
  servo(bus: Bus, dur = 0.8) {
    if (!this.started) return
    this.sample('movement',bus.input,.22,undefined,dur)
  }
  robotBoom(bus: Bus) {
    if (!this.started) return
    this.sample('zap',bus.input,.4,undefined,1.8,.65)
  }
  laserSweep(bus: Bus, dur = 2.0) {
    if (!this.started) return
    this.sample('whoosh',bus.input,.32,undefined,dur)
  }
  materializeChime(bus: Bus, pitch = 1) {
    if (!this.started) return
    this.sample('ping',bus.input,.3,undefined,undefined,pitch)
  }
  retractSweep(bus: Bus) {
    if (!this.started) return
    this.sample('whoosh',bus.input,.22,undefined,1,.75)
  }
  newbotDash(bus: Bus) {
    if (!this.started) return
    this.sample('whoosh',bus.input,.3)
  }
  newbotShield(bus: Bus) {
    if (!this.started) return
    this.sample('ui-open',bus.input,.3)
  }
  pixelSlash(bus: Bus) {
    if (!this.started) return
    this.sample('zap',bus.input,.18,undefined,.3,1.2)
  }
  pixelLoot(bus: Bus) {
    if (!this.started) return
    this.sample('ui-confirm',bus.input,.25)
  }
  pixelBoss(bus: Bus) {
    if (!this.started) return
    this.sample('zap',bus.input,.35,undefined,1,.55)
  }
  ping(bus: Bus) {
    if (!this.started) return
    this.sample('ping',bus.input,.3)
  }
  confetti(bus: Bus) {
    if (!this.started) return
    this.sample('ui-confirm',bus.input,.3)
  }
  stageHit(bus: Bus) {
    if (!this.started) return
    this.sample('movement',bus.input,.4,undefined,.5,.6)
  }

  speak(_text: string) { voice.request('welcome-island') }

  // ---------- Beat sân khấu ----------
  isBeatOn() {
    return this.beat.on
  }
  startBeat(bus: Bus, scene: number) {
    if (!this.started) return
    const b = this.beat
    b.scene = scene
    b.bus = bus
    if (b.on) return
    b.on = true
    b.step = 0
    b.next = this.ctx.currentTime + 0.1
    b.timer = window.setInterval(() => this.beatTick(), 25)
  }
  setBeatScene(scene: number) {
    this.beat.scene = scene
    this.beat.bpm = [124, 112, 138, 100][scene] ?? 124
  }
  stopBeat() {
    this.beat.on = false
    window.clearInterval(this.beat.timer)
  }
  private beatTick() {
    const b = this.beat
    if (!b.on || !b.bus) return
    while (b.next < this.ctx.currentTime + 0.12) {
      this.beatStep(b.step, b.next, b.bus, b.scene)
      b.next += 60 / b.bpm / 4
      b.step = (b.step + 1) % 16
    }
  }
  private beatStep(s: number, t: number, bus: Bus, scene: number) {
    const dest = bus.input
    if (s % 4 === 0) {
      this.kicks.push(t)
      if (this.kicks.length > 6) this.kicks.shift()
      this.tone(dest, 'sine', 160, 42, 0.32, 0.9, t, 0.002)
      this.noiseBurst(dest, 0.02, 'lowpass', 3000, 0.5, 0.35, t)
    }
    if (s % 4 === 2) this.noiseBurst(dest, 0.06, 'highpass', 7500, 0.6, 0.22, t)
    if (s % 2 === 1) this.noiseBurst(dest, 0.025, 'highpass', 9000, 0.6, 0.08, t)
    if (s === 4 || s === 12) this.noiseBurst(dest, 0.16, 'bandpass', 1500, 0.9, 0.5, t)
    const root = [55, 61.74, 49, 65.41][scene] ?? 55
    const bassPat = [0, -1, 12, -1, 7, 0, -1, 10, 0, -1, 12, -1, 5, 0, 7, -1]
    const n = bassPat[s]
    if (n >= 0 && s % 4 !== 0) {
      const f = root * Math.pow(2, n / 12)
      this.tone(dest, 'sawtooth', f, f, 0.2, 0.28, t, 0.004)
    }
    const arp = [0, 3, 7, 10, 12, 10, 7, 3]
    if (s % 2 === 0) {
      const f = root * 4 * Math.pow(2, arp[(s / 2) % 8] / 12)
      this.tone(dest, 'square', f, f, 0.12, 0.07, t, 0.003)
    }
  }

  // ---------- Nhạc phim rạp ----------
  startScore(bus: Bus) {
    if (!this.started || this.score.on) return
    const sc = this.score
    sc.on = true
    sc.bus = bus
    sc.nextChord = this.ctx.currentTime + 0.2
    sc.nextStep = this.ctx.currentTime + 0.2
    sc.timer = window.setInterval(() => this.scoreTick(), 50)
  }
  private scoreTick() {
    const sc = this.score
    if (!sc.on || !sc.bus) return
    const chords = [
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [48, 55, 60, 64],
      [55, 59, 62, 66],
    ]
    const now = this.ctx.currentTime
    const dest = sc.bus.input
    while (sc.nextChord < now + 0.3) {
      const c = chords[sc.chord % chords.length]
      c.forEach((m) => {
        const f = mtof(m)
        const t = sc.nextChord
        this.tone(dest,'sine',f,f,7.5,.07,t,2)
      })
      sc.chord++
      sc.nextChord += 6
    }
    while (sc.nextStep < now + 0.3) {
      const c = chords[Math.max(0, sc.chord - 1) % chords.length]
      const m = c[sc.step % c.length] + 24
      this.tone(dest, 'triangle', mtof(m), mtof(m), 0.8, 0.12, sc.nextStep, 0.01)
      sc.step++
      sc.nextStep += 0.75
    }
  }
}


export const audio = new AudioEngine()
