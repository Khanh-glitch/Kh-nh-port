import * as THREE from 'three';
import type { FX, FxTheme } from '../../fx';
import { P_STREAK, hdr, rnd } from '../primitives';
import { fxRandom, withFxRandom } from '../fxRandom';
import { CONTACT_MAGMA_ORB, CONTACT_ULT, DEFAULT_VFX_LOOK, type VfxLook } from './look';
import { MagmaDebris } from './magmaDebris';
import { GLYPH_FS, G } from './glyph';
import { SIGS, baseOf, type Sig } from './signatures';

/** Xhigh's complete visual pass, applied to the existing engine's cues.
 * Only the integrated look substitutes the rock accent for Dung Nham Cầu.
 * No runtime instance is constructed by the headless duel worker. */
export type Tier = 0 | 1 | 2;
type V3 = THREE.Vector3;

export interface RmFighter { pos: V3; yaw: number; state: string; alive: boolean; theme: FxTheme; root: THREE.Object3D }
export interface HitCtx { pos: V3; d: V3; P: number; th: FxTheme; sv: number; ang: number; ult: boolean; alt: boolean; replaceChips: boolean }
export interface SwingCtx { th: FxTheme; P: number; col: number; pt: (s: number, out: V3, tan?: V3) => V3; sv: number }
export interface UltRun { f: RmFighter; t: number; visualDt: number; th: FxTheme; id: string; last: V3; acc: Record<string, number>; ghost: number; key: string }

export interface GlyphOpts {
  mode: number; pos: V3; size?: number; sx?: number; sy?: number; life?: number;
  col: number; acc?: number; core?: number; n?: number; spin?: number; jag?: number; rot?: number; delay?: number;
  ground?: boolean; ink?: boolean; sv?: number; a?: number; y?: number; hi?: boolean; quant?: number;
}
export interface FanOpts { spread?: number; speed?: [number, number]; life?: [number, number]; size?: number; cols: number[]; grav?: number; drag?: number; kind?: number; hdr?: number; heat?: number; lift?: number }
export interface ChipOpts { speed?: [number, number]; size?: [number, number]; life?: [number, number]; grav?: number; drag?: number; lift?: number }

const sph = (o: V3) => { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u); return o.set(Math.cos(a) * s, u, Math.sin(a) * s); };

export class Remaster {
  private mode: VfxLook = DEFAULT_VFX_LOOK;
  private quality: Tier = 2;
  /** Xhigh's existing pressure gate for new glyphs, not a global FX cap. */
  readonly maxItems = 150;
  stats = { glyphs: 0, hits: 0 };
  readonly v1 = new THREE.Vector3(); readonly v2 = new THREE.Vector3(); readonly v3 = new THREE.Vector3();
  private queue: { t: number; fn: () => void }[] = [];
  private runs = new Map<RmFighter, UltRun>();
  private climaxCd = 0;
  private serial = 0;
  private ZERO = new THREE.Vector3();

  private magma?: MagmaDebris;
  private readonly magmaAllocations = fxRandom(0xc3501a35);

  constructor(readonly fx: FX) {}

  get look() { return this.mode; }
  get tier() { return this.quality; }
  get on() { return this.mode !== 'legacy' && this.quality > 0; }
  setLook(look: VfxLook) {
    if (look === this.mode) return;
    this.reset(); this.fx.clearRemaster(); this.mode = look;
  }
  setTier(tier: Tier) {
    if (tier === this.quality) return;
    this.queue.length = 0; this.magma?.clear(); this.fx.clearRemaster();
    this.quality = tier;
    if (tier === 0) this.reset();
  }
  magmaOrb(pos: V3, velocity: V3, size: number) {
    if (!this.on || this.mode !== 'integrated') return;
    this.magma ??= withFxRandom(this.magmaAllocations, () => new MagmaDebris(this.fx.scene));
    this.magma.spawn(pos, velocity, size, this.n(17));
    this.magma.update(0); // The online event can arrive after this frame's FX step.
  }
  /** Particle-count scaler for the active tier. */
  n(x: number) { return Math.max(1, Math.round(x * (this.tier >= 2 ? 1 : 0.45))); }
  sig(id: string): Sig | undefined { const key = baseOf(id); return Object.hasOwn(SIGS, key) ? SIGS[key] : undefined; }

  // ------------------------------------------------------------------ scheduling
  after(delay: number, fn: () => void) { this.queue.push({ t: delay, fn }); }
  update(dt: number) {
    if (dt <= 0 || !this.on) return;
    this.magma?.update(dt);
    if (this.climaxCd > 0) this.climaxCd -= dt;
    if (!this.queue.length) return;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i]; q.t -= dt;
      if (q.t <= 0) { this.queue.splice(i, 1); this.fx.emitRemaster(q.fn); }
    }
  }
  reset() {
    this.queue.length = 0; this.runs.clear(); this.climaxCd = 0; this.serial = 0;
    this.magma?.clear();
  }
  dispose() { this.reset(); this.fx.clearRemaster(); this.magma?.dispose(); this.magma = undefined; }

  // ------------------------------------------------------------------ glyph billboard
  glyph(o: GlyphOpts) {
    const fx = this.fx;
    if (!this.on || (o.hi && this.tier < 2) || fx.items.length > this.maxItems) return;
    this.stats.glyphs++;
    const mat = fx.mkMat(GLYPH_FS, {
      uStage: fx.stageClarity, uVeil: { value: o.sv ?? 0 },
      uCol: { value: hdr(o.col, 1) }, uAcc: { value: hdr(o.acc ?? o.col, 1) }, uCore: { value: new THREE.Color(o.core ?? 0xffffff) },
      uMode: { value: o.mode }, uAge: { value: 0 }, uA: { value: o.a ?? 1 }, uSeed: { value: Math.random() * 9 },
      uN: { value: o.n ?? 8 }, uSpin: { value: o.spin ?? 1 }, uJag: { value: o.jag ?? 0 }, uInk: { value: o.ink ? 1 : 0 }, uQ: { value: o.quant ?? 0.6 },
    }, o.ink ? THREE.NormalBlending : THREE.AdditiveBlending);
    const mesh = new THREE.Mesh(fx.planeGeo, mat);
    mesh.renderOrder = o.ink ? 3 : 5;
    mesh.scale.set(o.sx ?? o.size ?? 2, o.sy ?? o.size ?? 2, 1);
    mesh.rotation.z = o.rot ?? 0;
    const life = o.life ?? 0.3;
    let obj: THREE.Object3D = mesh;
    if (o.ground) {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(o.pos.x, o.pos.y + (o.y ?? 0.07), o.pos.z);
    } else {
      const grp = new THREE.Group();
      grp.position.set(o.pos.x, o.pos.y + (o.y ?? 0), o.pos.z);
      grp.add(mesh); obj = grp;
    }
    fx.addTimed(obj, life, (k) => { mat.uniforms.uAge.value = 1 - k; }, o.delay ?? 0, !o.ground);
  }

  // ------------------------------------------------------------------ particles
  fan(p: V3, d: V3, n: number, o: FanOpts) {
    if (!this.on) return;
    const { spread = 0.5, speed = [6, 12], life = [0.15, 0.3], size = 0.07, cols, grav = 10, drag = 3, kind = P_STREAK, hdr: h = 2.4, heat = 0.8, lift = 0 } = o;
    const v = this.v3;
    for (let i = 0, m = this.n(n); i < m; i++) {
      sph(v).multiplyScalar(spread).add(d).normalize();
      const s = rnd(speed[0], speed[1]);
      this.fx.glow.spawn(p.x, p.y, p.z, v.x * s, v.y * s + lift, v.z * s, rnd(life[0], life[1]), size * rnd(0.8, 1.25), cols[i % cols.length], grav, drag, { kind, hdr: h, heat });
    }
  }
  nova(p: V3, n: number, o: FanOpts) { this.fan(p, this.ZERO, n, { ...o, spread: 1 }); }
  /** Lit, solid fragments: debris, ink, stone, ash. */
  chips(p: V3, d: V3, n: number, cols: number[], o: ChipOpts = {}) {
    if (!this.on) return;
    const { speed = [3, 7], size = [0.07, 0.14], life = [0.4, 0.8], grav = 14, drag = 1.4, lift = 2 } = o;
    const v = this.v3;
    for (let i = 0, m = this.n(n); i < m; i++) {
      sph(v).add(d).normalize();
      const s = rnd(speed[0], speed[1]);
      this.fx.dust.spawn(p.x, p.y, p.z, v.x * s, Math.abs(v.y) * s * 0.7 + lift, v.z * s, rnd(life[0], life[1]), rnd(size[0], size[1]), cols[i % cols.length], grav, drag);
    }
  }
  /** Matter dragged *into* a point. */
  suck(p: V3, n: number, R: number, life: number, size: number, cols: number[], kind = P_STREAK, h = 2.6) {
    if (!this.on) return;
    const v = this.v3;
    for (let i = 0, m = this.n(n); i < m; i++) {
      sph(v); const Rr = R * rnd(0.6, 1), s = Rr / life;
      this.fx.glow.spawn(p.x + v.x * Rr, p.y + v.y * Rr, p.z + v.z * Rr, -v.x * s, -v.y * s, -v.z * s, life * rnd(0.85, 1), size * rnd(0.8, 1.2), cols[i % cols.length], 0, 0, { kind, hdr: h, heat: 0.5 });
    }
  }
  /** Direction on screen (radians) -> world vector facing the camera plane. */
  screenDir(ang: number, out: V3) {
    const q = this.fx.camera?.quaternion;
    out.set(Math.cos(ang), Math.sin(ang), 0);
    if (q) out.applyQuaternion(q);
    return out;
  }
  /** Screen-space tear along a line through `pos` (PostFX cut line). */
  cut(pos: V3, ang: number, len: number, life = 0.4, gap = 0.03) {
    const post = this.fx.post; if (!post || !this.on) return;
    const d = this.screenDir(ang, this.v1).multiplyScalar(len * 0.5);
    post.cutLine(pos.clone().sub(d), pos.clone().add(d), life, gap);
  }
  warp(key: string, pos: V3, type: number, r: number, str: number, hold = 0.14) { this.fx.post?.warpKey(key, pos, type, r, str, hold); }
  light(pos: V3, col: number, peak: number, life = 0.2, dist = 9, sv = 0) { this.fx.light(pos, col, peak, life, dist, sv); }
  ground(p: V3) { return this.v2.set(p.x, 0, p.z); }
  /** Emission accumulator for per-frame effects. */
  rate(run: UltRun, key: string, perSec: number, dt: number) {
    const a = (run.acc[key] ?? 0) + perSec * dt * (this.tier >= 2 ? 1 : 0.5);
    const n = Math.floor(a); run.acc[key] = a - n; return n;
  }
  /** True once per `period` seconds of the ultimate run. */
  every(run: UltRun, key: string, period: number, dt: number) {
    const a = (run.acc[key] ?? period) + dt;
    if (a >= period) { run.acc[key] = a - period; return true; }
    run.acc[key] = a; return false;
  }

  // ------------------------------------------------------------------ events
  hit(pos: V3, dir: V3, power: number, th: FxTheme, sv = 0, contact = 0) {
    if (!this.on) return;
    const sig = this.sig(th.id); if (!sig) return;
    this.fx.emitRemaster(() => {
      const d = dir.clone().setY(0);
      if (d.lengthSq() < 1e-4) d.set(Math.random() - 0.5, 0, Math.random() - 0.5);
      d.normalize(); d.y = 0.18; d.normalize();
      const P = Math.min(1.4, Math.max(0.2, power));
      const c: HitCtx = { pos: pos.clone(), d, P, th, sv, ang: this.fx.screenAngle(pos, d),
        ult: !!(contact & CONTACT_ULT), alt: th.id !== baseOf(th.id),
        replaceChips: this.mode === 'integrated' && !!(contact & CONTACT_MAGMA_ORB) };
      this.stats.hits++;
      sig.hit(this, c);
      if (c.ult) this.climax(c);
    });
  }

  /** Keep Xhigh's cooldown-limited accent on Ultimate contacts. */
  private climax(c: HitCtx) {
    if (this.climaxCd > 0) return;
    this.climaxCd = 0.5;
    const { pos, th, sv } = c, post = this.fx.post;
    this.glyph({ mode: G.RING, pos, size: 6.5 + c.P * 2.5, life: 0.55, col: th.main, acc: th.accent, jag: 1, sv });
    this.glyph({ mode: G.RAYS, pos, size: 8, life: 0.42, col: th.accent, acc: th.core, n: 14, sv, hi: true });
    this.glyph({ mode: G.RING, pos: this.ground(pos), size: 9, life: 0.6, col: th.main, acc: th.accent, ground: true, jag: 1, hi: true, sv });
    if (post) {
      post.shockAt(pos, 0.85, 0.9, 0.6);
      post.punch(0.7, 0.4, pos, this.fx.camera ?? undefined);
      post.impactFrame(0.06, th.impact);
    }
    this.light(pos, th.main, 26, 0.4, 13, sv);
  }

  swing(th: FxTheme, P: number, col: number, pt: SwingCtx['pt'], sv = 0) {
    if (!this.on) return;
    const swing = this.sig(th.id)?.swing;
    if (swing) this.fx.emitRemaster(() => swing(this, { th, P, col, pt, sv }));
  }

  /** Keep the original composition for the two displayed fighters, driven by
   * sim time and the displayed pose, not the client frame delivery rate. */
  watch(list: ReadonlyArray<RmFighter | null>, dt: number, visualDt = dt) {
    if (!this.on || dt <= 0) return;
    for (const f of this.runs.keys()) if (!list.includes(f)) this.runs.delete(f);
    for (const f of list) {
      if (!f) continue;
      const run = this.runs.get(f);
      if (!f.root.visible || !f.alive) { this.runs.delete(f); continue; }
      if (f.state !== 'ult' && !run) continue;
      this.fx.emitRemaster(() => this.watchFighter(f, dt, visualDt, run));
    }
  }

  private watchFighter(f: RmFighter, dt: number, visualDt: number, run?: UltRun) {
    if (f.state === 'ult') {
      const id = baseOf(f.theme.id), sig = this.sig(id);
      if (!run) {
        run = { f, t: 0, visualDt, th: f.theme, id, last: f.pos.clone(), acc: {}, ghost: 0, key: 'u' + this.serial++ };
        this.runs.set(f, run);
        sig?.ult?.start?.(this, run);
      }
      run.t += dt; run.visualDt = visualDt; run.th = f.theme;
      sig?.ult?.tick(this, run, dt);
      const sp = f.pos.distanceTo(run.last) / dt;
      run.last.copy(f.pos);
      if (sp > 9 && (run.ghost -= dt) <= 0) { run.ghost = 0.055; this.fx.ghost(f.root, run.th.main, 0.32, 0.5); }
    } else if (run) {
      this.runs.delete(f);
      // Do not manufacture a release when the caster is knocked out of a cast.
      if (f.state !== 'dead' && f.state !== 'down' && f.state !== 'hurt' && f.state !== 'hit' && f.state !== 'stagger') this.sig(run.id)?.ult?.end?.(this, run);
    }
  }
}
