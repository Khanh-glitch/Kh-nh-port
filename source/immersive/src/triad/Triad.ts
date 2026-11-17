import * as THREE from 'three';
import { patchScreenMaterial, type ScreenFx } from '../cockpit/screenFx';
import { ensureFonts } from './fonts';
import { type Region, makeBackdrop, blurred, C } from './draw';
import { media, portfolio, works, sections, social, type Lang, type L10n } from './data';
import { paintIdentity, paintWorks, paintEvidence, paintNav, paintLogo, paintTagline } from './painters';

export interface TriadState {
  lang: Lang;
  selected: string;
  prev: string;
  transition: number; // 0 → 1 cross-fade after a selection change
  discipline: string | null;
  hover: string | null; // `${surface}:${region id}`
  focused: number | 'all' | 'dock';
  embedded: boolean;
  islandReady: boolean;
  islandProgress: number;
}

export interface Paint {
  c: CanvasRenderingContext2D;
  w: number;
  h: number;
  regions: Region[];
  s: TriadState;
  index: number;
  backdrop: HTMLCanvasElement;
  hot: (id: string) => boolean;
  tx: (l: L10n | undefined) => string;
  img: (id: string) => HTMLImageElement | null;
  soft: (id: string, w: number, h: number) => HTMLCanvasElement | null;
}

interface Surface {
  index: number;
  w: number;
  h: number;
  canvas: HTMLCanvasElement;
  c: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  backdrop: HTMLCanvasElement;
  regions: Region[];
  dirty: boolean;
  paint: (p: Paint) => void;
  fx: ScreenFx | null;
}

const SIZES: Record<number, [number, number]> = {
  0: [1536, 730], // centre · selected works
  2: [1024, 758], // left · identity
  3: [1024, 758], // right · evidence
  5: [1024, 448], // canopy · destination
  1: [256, 256], // K logo
  6: [512, 512], // ORBITA tag
};
const INTERACTIVE = new Set([0, 2, 3, 5]);
const IDLE_BEFORE_AUTOPLAY = 11;
const AUTOPLAY_EVERY = 7.5;

const IS_EMBEDDED = typeof window !== 'undefined' && window.parent !== window;

/**
 * One triad for the whole experience. Every display is a single static
 * canvas texture that is repainted only when its state changes; interaction is
 * resolved from the ray-cast UV, so there is no DOM projection or layout work.
 */
export class Triad {
  state: TriadState = {
    lang: 'vi',
    selected: portfolio.home_order[0],
    prev: portfolio.home_order[0],
    transition: 1,
    discipline: null,
    hover: null,
    focused: 'dock',
    embedded: IS_EMBEDDED,
    islandReady: !IS_EMBEDDED,
    islandProgress: IS_EMBEDDED ? 0 : 100,
  };
  onChange?: () => void;
  onLaunch?: () => void;
  private surfaces = new Map<number, Surface>();
  private images = new Map<string, HTMLImageElement>();
  private soft = new Map<string, HTMLCanvasElement>();
  private lastInput = performance.now() / 1000;
  private lastAuto = 0;
  private fontsReady = false;

  constructor() {
    for (const [id, m] of Object.entries(media)) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => this.dirtyAll();
      img.src = m.src;
      this.images.set(id, img);
    }
    void ensureFonts().then(() => {
      this.fontsReady = true;
      this.dirtyAll();
    });
  }

  interactive(index: number) { return INTERACTIVE.has(index); }

  attach(index: number, mesh: THREE.Mesh): ScreenFx | null {
    const size = SIZES[index];
    if (!size || this.surfaces.has(index)) return null;
    const [w, h] = size;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const c = canvas.getContext('2d', { alpha: false })!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    const accent = index === 0 ? C.amber : index === 2 ? C.cyan : index === 3 ? C.amber : C.amber;
    const paint = index === 0 ? paintWorks : index === 2 ? paintIdentity : index === 3 ? paintEvidence
      : index === 5 ? paintNav : index === 1 ? paintLogo : paintTagline;
    const backdrop = makeBackdrop(w, h, accent, index === 2 ? 'left' : index === 3 ? 'right' : 'center');
    const material = mesh.material as THREE.MeshBasicMaterial;
    material.map = texture;
    material.color.setRGB(1, 1, 1);
    material.toneMapped = false;
    // Quantised geometry can sit a hair behind its bezel plate; bias the glass forward.
    material.polygonOffset = true;
    material.polygonOffsetFactor = -4;
    material.polygonOffsetUnits = -4;
    if (index === 5) { material.opacity = 1; material.transparent = false; material.depthWrite = false; }
    if ('emissive' in material) (material as any).emissive?.setRGB(0, 0, 0);
    const fx = patchScreenMaterial(material, (index * 0.173) % 1);
    this.surfaces.set(index, { index, w, h, canvas, c, texture, backdrop, regions: [], dirty: true, paint, fx });
    return fx;
  }

  // ── painting ────────────────────────────────────────────────────────────
  private dirtyAll() { for (const s of this.surfaces.values()) s.dirty = true; }
  private mark(...indexes: number[]) { for (const i of indexes) { const s = this.surfaces.get(i); if (s) s.dirty = true; } }

  private tx = (l: L10n | undefined) => (l ? l[this.state.lang] : '');

  flush() {
    if (!this.fontsReady) return;
    for (const s of this.surfaces.values()) {
      if (!s.dirty) continue;
      s.dirty = false;
      s.regions = [];
      const st = this.state;
      const p: Paint = {
        c: s.c, w: s.w, h: s.h, regions: s.regions, s: st, index: s.index, backdrop: s.backdrop,
        hot: (id) => st.hover === `${s.index}:${id}`,
        tx: this.tx,
        img: (id) => { const i = this.images.get(id); return i && i.complete && i.naturalWidth ? i : null; },
        soft: (id, w, h) => {
          const key = `${id}:${w}x${h}`;
          let cached = this.soft.get(key);
          if (!cached) {
            const i = this.images.get(id);
            if (!i || !i.complete || !i.naturalWidth) return null;
            cached = blurred(i, w, h);
            this.soft.set(key, cached);
          }
          return cached;
        },
      };
      s.c.save();
      s.paint(p);
      s.c.restore();
      s.texture.needsUpdate = true;
    }
  }

  // ── interaction ─────────────────────────────────────────────────────────
  private touch() { this.lastInput = performance.now() / 1000; }

  private regionAt(index: number, u: number, v: number): Region | null {
    const s = this.surfaces.get(index);
    if (!s) return null;
    const x = u * s.w, y = (1 - v) * s.h;
    for (let i = s.regions.length - 1; i >= 0; i--) {
      const r = s.regions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
    }
    return null;
  }

  private setHover(key: string | null) {
    if (key === this.state.hover) return;
    const old = this.state.hover;
    this.state.hover = key;
    for (const k of [old, key]) if (k) this.mark(Number(k.split(':')[0]));
  }

  pointer(index: number, u: number, v: number, focused: boolean): { cursor: 'pointer' | 'default' } {
    this.touch();
    const r = this.regionAt(index, u, v);
    this.setHover(r ? `${index}:${r.id}` : null);
    return { cursor: r?.cursor === 'pointer' || (!focused && !r) ? 'pointer' : 'default' };
  }

  leave() { this.setHover(null); }

  select(id: string, quiet = false) {
    if (!works.has(id) || id === this.state.selected) return;
    this.state.prev = this.state.selected;
    this.state.selected = id;
    this.state.transition = 0;
    if (!quiet) this.touch();
    this.mark(0, 3);
    this.onChange?.();
  }

  click(index: number, u: number, v: number, focused: boolean): 'focus' | 'consumed' | 'none' {
    this.touch();
    const r = this.regionAt(index, u, v);
    if (!r) return focused ? 'none' : 'focus';
    switch (r.kind) {
      case 'work':
        this.select(r.data!);
        return 'consumed';
      case 'lang':
        this.state.lang = this.state.lang === 'vi' ? 'en' : 'vi';
        this.dirtyAll();
        this.onChange?.();
        return 'consumed';
      case 'discipline': {
        const id = r.data!;
        this.state.discipline = this.state.discipline === id ? null : id;
        const first = sections.get(id)?.work_ids.find((w) => portfolio.home_order.includes(w)) ?? sections.get(id)?.work_ids[0];
        if (this.state.discipline && first) this.select(first);
        this.mark(2, 3);
        return 'consumed';
      }
      case 'link':
      case 'channel':
        if (!focused) return 'focus';
        if (r.data) window.open(r.data, '_blank', 'noopener,noreferrer');
        return 'consumed';
      case 'launch':
        if (this.state.islandReady && this.onLaunch) {
          this.onLaunch();
          return 'consumed';
        }
        return 'none';
      default:
        return 'consumed';
    }
  }

  setIslandGate(ready: boolean, progress: number) {
    const pct = ready ? 100 : Math.max(0, Math.min(99, Math.round(progress)));
    if (this.state.islandReady === ready && this.state.islandProgress === pct) return;
    this.state.islandReady = ready;
    this.state.islandProgress = pct;
    this.mark(5);
  }

  key(code: string): boolean {
    this.touch();
    const order = portfolio.home_order;
    const at = order.indexOf(this.state.selected);
    if (code === 'ArrowRight' || code === 'ArrowDown') { this.select(order[(at + 1 + order.length) % order.length]); return true; }
    if (code === 'ArrowLeft' || code === 'ArrowUp') { this.select(order[(at - 1 + order.length) % order.length]); return true; }
    const m = /^(?:Digit|Numpad)([1-6])$/.exec(code);
    if (m) { this.select(order[Number(m[1]) - 1]); return true; }
    if (code === 'KeyL') { this.state.lang = this.state.lang === 'vi' ? 'en' : 'vi'; this.dirtyAll(); this.onChange?.(); return true; }
    return false;
  }

  setFocus(f: TriadState['focused']) { this.state.focused = f; this.mark(0); }

  tick(_t: number, dt: number) {
    const st = this.state;
    if (st.transition < 1) {
      st.transition = Math.min(1, st.transition + dt / 0.6);
      this.mark(0, 3);
    }
    const now = performance.now() / 1000;
    if (st.focused !== 'dock' && st.focused !== 'all') { this.lastAuto = now; return; }
    if (now - this.lastInput > IDLE_BEFORE_AUTOPLAY && now - this.lastAuto > AUTOPLAY_EVERY) {
      this.lastAuto = now;
      const order = portfolio.home_order;
      const at = order.indexOf(st.selected);
      this.select(order[(at + 1) % order.length], true);
    }
  }
}

export { social };
