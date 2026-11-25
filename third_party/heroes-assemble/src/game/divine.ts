import * as THREE from 'three';
import { ADD, hdr, rnd, type StageVeil } from './fx';
import { add as addMove, type HitDef, type MoveDef, type React as Reaction, type SlashFx } from './moves';
import type { ArcDef, Pose, Rig } from './rig';
import { box, toon } from './rig';
import { buildSword, type Sword } from './models';

/**
 * Shared building blocks for the Trimurti (Shiva · Vishnu · Brahma). Only *tools* live here — procedural geometry
 * (flame ring, chakra, lotus, Veda glyphs, nebula, beams) and a move builder. Every motion, mechanic and AI lives in
 * the three fighter files and is not shared.
 */

// ------------------------------------------------------------------ timed scene layer (owns its meshes)
interface LItem { obj: THREE.Object3D; age: number; life: number; fn?: (k: number, dt: number, age: number) => void; veil?: readonly StageVeil[] }
export class Layer {
  items: LItem[] = [];
  constructor(readonly scene: THREE.Object3D) {}
  /** k runs 0→1 over life. life = Infinity keeps it until kill(). */
  add<T extends THREE.Object3D>(obj: T, life: number, fn?: LItem['fn'], veil?: readonly StageVeil[]): T {
    this.scene.add(obj);
    this.items.push({ obj, age: 0, life, fn, veil });
    fn?.(0, 0, 0);
    return obj;
  }
  kill(obj: THREE.Object3D) { const it = this.items.find((i) => i.obj === obj); if (it) it.life = 0; }
  update(dt: number) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;
      if (it.age >= it.life) { this.drop(it); this.items.splice(i, 1); continue; }
      it.fn?.(Number.isFinite(it.life) ? it.age / it.life : 0, dt, it.age);
    }
  }
  private drop(it: LItem) {
    it.obj.removeFromParent();
    it.obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && m.userData.ownGeo) m.geometry.dispose();
      const mat = m.material as THREE.Material | undefined;
      if (mat && m.userData.ownMat) mat.dispose();
    });
  }
  clear() { for (const it of this.items) this.drop(it); this.items.length = 0; }
}

const own = <T extends THREE.Mesh>(m: T): T => { m.userData.ownGeo = true; m.userData.ownMat = true; return m; };
const addMat = (col: number, op = 1, k = 1.8) => ADD(col, op, k);

// ------------------------------------------------------------------ Devanagari / Veda glyphs
const glyphCache = new Map<string, THREE.Texture | null>();
export const VEDA = ['ॐ', 'अ', 'उ', 'म्', 'ऋ', 'य', 'सा', 'अथ', 'श्री', 'ह्रीं', 'ब्रह्म', 'शिव', 'विष्णु', 'धर्म', 'सत्य', 'ऋत'];
export function glyphTex(ch: string, color = '#ffd98a'): THREE.Texture | null {
  const key = ch + color;
  if (glyphCache.has(key)) return glyphCache.get(key)!;
  let tex: THREE.Texture | null = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    if (x) {
      x.clearRect(0, 0, 128, 128);
      x.font = `700 ${ch.length > 2 ? 52 : 84}px "Noto Sans Devanagari","Nirmala UI","Mangal","Kohinoor Devanagari",serif`;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.shadowColor = color; x.shadowBlur = 14; x.fillStyle = color;
      x.fillText(ch, 64, 70); x.fillText(ch, 64, 70);
      tex = new THREE.CanvasTexture(c);
    }
  }
  glyphCache.set(key, tex);
  return tex;
}
export function glyphSprite(ch: string, size: number, col: number, css: string) {
  const map = glyphTex(ch, css);
  const m = new THREE.SpriteMaterial({ color: hdr(map ? 0xffffff : col, 1.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 1 });
  if (map) m.map = map;
  const s = new THREE.Sprite(m); s.scale.setScalar(size); s.userData.ownMat = true;
  return s;
}
/** a halo of floating Veda syllables orbiting `getPos` */
export function glyphHalo(layer: Layer, getPos: () => THREE.Vector3, life: number, r: number, n: number, col: number, css: string, h = 1.4, speed = 0.9, size = 0.7) {
  const grp = new THREE.Group();
  const sprites = Array.from({ length: n }, (_, i) => { const s = glyphSprite(VEDA[i % VEDA.length], size, col, css); grp.add(s); return s; });
  return layer.add(grp, life, (k, _dt, age) => {
    grp.position.copy(getPos());
    const fade = Number.isFinite(life) ? Math.min(1, k * 8, (1 - k) * 4) : 1;
    sprites.forEach((s, i) => {
      const a = age * speed + (i / n) * Math.PI * 2;
      s.position.set(Math.cos(a) * r, h + Math.sin(age * 1.6 + i) * 0.25 + (i % 3) * 0.18, Math.sin(a) * r);
      (s.material as THREE.SpriteMaterial).opacity = fade * (0.6 + 0.4 * Math.sin(age * 4 + i));
    });
  });
}

// ------------------------------------------------------------------ flame ring (Prabhamandala)
export function flameRing(r: number, n: number, col: number, col2: number, vertical: boolean) {
  const g = new THREE.Group();
  const spin = new THREE.Group(); g.add(spin);
  spin.add(own(new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 6, 64), addMat(col2, 0.9, 2.2))));
  spin.add(own(new THREE.Mesh(new THREE.TorusGeometry(r * 0.94, 0.03, 6, 64), addMat(col, 0.7, 1.8))));
  const flames: THREE.Mesh[] = [];
  const geo = new THREE.ConeGeometry(0.2, 1, 5, 1, true);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const m = new THREE.Mesh(geo, addMat(i % 2 ? col : col2, 0.8, 1.9));
    m.userData.ownMat = true; m.userData.ownGeo = i === 0;
    m.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    m.rotation.z = a - Math.PI / 2;
    m.userData.a = a; spin.add(m); flames.push(m);
  }
  g.rotation.x = vertical ? 0 : -Math.PI / 2;
  const update = (age: number, intensity = 1) => {
    spin.rotation.z = age * 0.5;
    flames.forEach((m, i) => {
      const f = 0.65 + 0.55 * Math.abs(Math.sin(age * 7 + i * 1.7)) + 0.25 * Math.sin(age * 13 + i);
      m.scale.set(0.8 + 0.3 * Math.sin(age * 5 + i), f * (0.7 + 0.7 * intensity) * (r * 0.55 + 0.4), 1);
      const rr = r + f * 0.2;
      m.position.set(Math.cos(m.userData.a) * rr, Math.sin(m.userData.a) * rr, 0);
    });
  };
  const veil: StageVeil[] = flames.map(m => [m.material as THREE.Material, .74]);
  return { group: g, update, veil };
}

// ------------------------------------------------------------------ Sudarshana Chakra disc
export function chakraDisc(r: number, col: number, col2: number, teeth = 16) {
  const g = new THREE.Group();
  const spin = new THREE.Group(); g.add(spin);
  const flat = <T extends THREE.Mesh>(m: T) => { m.rotation.x = -Math.PI / 2; return m; };
  spin.add(flat(own(new THREE.Mesh(new THREE.RingGeometry(r * 0.62, r, 40, 1), addMat(col, 0.85, 1.8)))));
  spin.add(flat(own(new THREE.Mesh(new THREE.RingGeometry(r * 0.22, r * 0.34, 32, 1), addMat(col2, 0.9, 2.2)))));
  spin.add(flat(own(new THREE.Mesh(new THREE.CircleGeometry(r * 0.2, 16), addMat(0xffffff, 0.95, 2.4)))));
  const tg = new THREE.ConeGeometry(r * 0.1, r * 0.28, 3);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const t = new THREE.Mesh(tg, addMat(col2, 0.95, 2.0)); t.userData.ownMat = true; t.userData.ownGeo = i === 0;
    t.position.set(Math.cos(a) * (r + r * 0.1), 0, Math.sin(a) * (r + r * 0.1));
    t.rotation.set(0, -a, -Math.PI / 2); spin.add(t);
  }
  for (let i = 0; i < 6; i++) { // six spokes — the wheel of time
    const sp = own(new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.015, r * 0.05), addMat(0xffffff, 0.55, 1.6)));
    sp.rotation.y = (i / 6) * Math.PI; spin.add(sp);
  }
  g.add(flat(own(new THREE.Mesh(new THREE.RingGeometry(r * 1.05, r * 1.5, 40, 1), addMat(col, 0.25, 1.4)))));
  return { group: g, spin };
}

// ------------------------------------------------------------------ cosmic lotus
export function petalGeo(len: number, wid: number) {
  const g = new THREE.PlaneGeometry(wid, len, 3, 8);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    // PlaneGeometry is float32: the bottom row can round just below -len/2.
    const v = THREE.MathUtils.clamp((p.getY(i) + len / 2) / len, 0, 1);
    const w = Math.sin(Math.PI * Math.pow(v, 0.72)) * 0.95 + 0.05;
    p.setX(i, p.getX(i) * w);
    p.setY(i, v * len);
    p.setZ(i, -v * v * len * 0.28);
  }
  g.computeVertexNormals();
  return g;
}
/** layered lotus; `open` (0–1) is driven from outside every frame. Petals lie in the XZ plane when open. */
export function lotus(r: number, layers: number, col: number, col2: number) {
  const g = new THREE.Group();
  const petals: { m: THREE.Mesh; layer: number }[] = [];
  for (let l = 0; l < layers; l++) {
    const n = 6 + l * 2, len = r * (1 - l * 0.16), geo = petalGeo(len, len * 0.62);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + l * 0.35;
      const holder = new THREE.Group(); holder.rotation.y = a; g.add(holder);
      const m = new THREE.Mesh(geo, addMat(l % 2 ? col2 : col, 0.55, 1.7));
      m.userData.ownMat = true; m.userData.ownGeo = i === 0;
      m.position.z = 0; holder.add(m); petals.push({ m, layer: l });
    }
  }
  const core = own(new THREE.Mesh(new THREE.SphereGeometry(r * 0.12, 10, 8), addMat(0xffffff, 0.95, 2.2))); g.add(core);
  const setOpen = (open: number, age = 0) => {
    petals.forEach(({ m, layer }) => {
      // plane faces +Z with length along +Y: rotate so length runs outward (+Z in holder space) and tilts up when closed
      const o = Math.min(1, open * (1.1 - layer * 0.12));
      m.rotation.x = -Math.PI / 2 + THREE.MathUtils.lerp(1.35, 0.1, o) + Math.sin(age * 2 + layer) * 0.03;
    });
    core.scale.setScalar(0.4 + open * 1.1);
  };
  setOpen(0);
  const veil: StageVeil[] = [...petals.map(({ m }): StageVeil => [m.material as THREE.Material, .84]), [core.material, .91]];
  return { group: g, setOpen, veil };
}

// ------------------------------------------------------------------ nebula points
export function nebula(n: number, radius: number, colA: number, colB: number, size = 0.14) {
  const pos = new Float32Array(n * 3), colr = new Float32Array(n * 3);
  const A = new THREE.Color(colA), B = new THREE.Color(colB), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const arm = i % 3, rr = Math.pow(Math.random(), 0.7) * radius, a = rr * 0.9 + (arm / 3) * Math.PI * 2 + rnd(-0.35, 0.35);
    pos[i * 3] = Math.cos(a) * rr; pos[i * 3 + 1] = rnd(-0.25, 0.25) * (1 - rr / radius + 0.2); pos[i * 3 + 2] = Math.sin(a) * rr;
    c.copy(A).lerp(B, Math.random()).multiplyScalar(1.6); colr[i * 3] = c.r; colr[i * 3 + 1] = c.g; colr[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  const mat = new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat); pts.userData.ownGeo = pts.userData.ownMat = true;
  return pts;
}

// ------------------------------------------------------------------ beam (third-eye ray, shankha lance …)
export function beamMesh(col: number, core = 0xffffff) {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); geo.rotateX(Math.PI / 2); geo.translate(0, 0, 0.5);
  const a = new THREE.Mesh(geo, addMat(col, 0.55, 1.8)), b = new THREE.Mesh(geo, addMat(core, 0.95, 2.4));
  a.userData.ownGeo = true; // The two cylinders share this geometry.
  a.userData.ownMat = b.userData.ownMat = true;
  g.add(a, b);
  const set = (from: THREE.Vector3, to: THREE.Vector3, w: number) => {
    g.position.copy(from); g.lookAt(to);
    const len = from.distanceTo(to);
    a.scale.set(w, w, len); b.scale.set(w * 0.4, w * 0.4, len);
  };
  return { group: g, set };
}

/** soft expanding ground dome (shock hemisphere) */
export function shockDome(layer: Layer, at: THREE.Vector3, r: number, col: number, life = 0.5, veil = 0) {
  const m = own(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), addMat(col, 0.5, 1.6)));
  m.position.copy(at);
  return layer.add(m, life, (k) => { m.scale.setScalar(Math.max(0.01, r * (1 - Math.pow(1 - k, 3)))); (m.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - k); }, veil ? [[m.material, veil]] : undefined);
}

/** vertical pillar of light (Brahma beams, Shiva fire columns) */
export function lightColumn(layer: Layer, at: THREE.Vector3, r: number, h: number, col: number, life = 0.8, veil = 0) {
  const geo = new THREE.CylinderGeometry(r * 0.7, r, h, 12, 1, true); geo.translate(0, h / 2, 0);
  const m = new THREE.Mesh(geo, addMat(col, 0.7, 1.8)); m.userData.ownGeo = m.userData.ownMat = true; m.position.copy(at);
  return layer.add(m, life, (k) => { const s = Math.sin(Math.PI * Math.min(1, k * 1.2)); m.scale.set(0.3 + s, 1, 0.3 + s); (m.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - k); }, veil ? [[m.material, veil]] : undefined);
}

// ------------------------------------------------------------------ model finishing
export interface ShellOpts { rig: Rig; weapon: Sword; auraCol: number; scale: number; auraH?: number }
/** engine anchors (dummy sword slots, spirit holder, aura) so a bespoke weapon plugs into the shared Player rig */
export function finishModel(o: ShellOpts) {
  const dummyL = buildSword(0, 0, 0, 0.02, 'none'); dummyL.group.visible = false;
  const spiritSword = buildSword(0, 0, 0, 0.02, 'none'); const spirit = new THREE.Group(); spirit.add(spiritSword.group); spirit.visible = false;
  const J = o.rig.j;
  const a0 = new THREE.Group(); a0.position.set(0, 0.3, -0.25); J.chest.add(a0);
  const a1 = new THREE.Group(); a1.position.set(0.2, 0, 0.1); J.hips.add(a1);
  const aura = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 2.6, 8, 1, true), new THREE.MeshBasicMaterial({ color: o.auraCol, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  aura.position.y = o.auraH ?? 1.2; aura.userData.noGhost = true; o.rig.root.add(aura);
  o.rig.root.scale.setScalar(o.scale);
  return { rig: o.rig, swords: [o.weapon, dummyL, spiritSword], sheathAnchors: [a0, a1], spirit, aura, tails: [] as THREE.Group[] };
}
/** empty Sword shell: author the weapon yourself, keep tip/base for trails and arcs */
export function weaponShell(len: number, name: string, baseZ: number, tipZ: number): Sword {
  const sw = buildSword(0, 0, 0, 0.01, name); sw.group.clear();
  const base = new THREE.Object3D(); base.position.set(0, 0, baseZ); sw.group.add(base);
  const tip = new THREE.Object3D(); tip.position.set(0, 0, tipZ); sw.group.add(tip);
  sw.blade = new THREE.Mesh(); sw.base = base; sw.tip = tip; sw.len = len;
  return sw;
}
export { box, toon };

// ------------------------------------------------------------------ move builder
type Passthrough = Omit<Partial<MoveDef>, 'id' | 'name' | 'vi' | 'dur' | 'cancel' | 'keys' | 'hits' | 'arcs' | 'style'>;
export type MvOpts = {
  id: string; name: string; vi: string; style?: 0 | 1 | 2 | 3; dur: number; cancel: number; keys: [number, Pose][];
  t?: number; range?: number; arc?: number; dmg?: number; kb?: number; up?: number; react?: Reaction; sfx?: 'light' | 'heavy' | 'huge';
  stop?: number; shake?: number; radial?: boolean; fx?: SlashFx | SlashFx[]; vfx?: string; hits?: HitDef[]; arcs?: ArcDef[];
  extra?: Partial<MoveDef>;
} & Passthrough;
export function mv(o: MvOpts): MoveDef {
  const { id, name, vi, style, dur, cancel, keys, t, range, arc, dmg, kb, up, react, sfx, stop, shake, radial, fx, vfx, hits: hitsIn, arcs, extra, ...rest } = o;
  const hits: HitDef[] | undefined = hitsIn ?? (t !== undefined && dmg !== undefined
    ? [{ t, range: range ?? 2.6, arc: arc ?? 90, dmg, kb: kb ?? 2, up, react: react ?? 'light', stop, shake, sfx, radial, fx, vfx }]
    : undefined);
  const m: MoveDef = { id, name, vi, style: style ?? 1, dur, cancel, keys, hits, arcs, ...rest, ...extra };
  addMove(m);
  return m;
}
export const DEG = Math.PI / 180;
