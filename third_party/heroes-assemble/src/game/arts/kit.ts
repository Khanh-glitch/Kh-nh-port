import * as THREE from 'three';
import type { ArtScene } from './director';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const lerp = THREE.MathUtils.lerp;
export const ease = (u: number) => u * u * (3 - 2 * u);
export const easeIn = (u: number) => u * u * u;
export const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
export function bezier(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, u: number, out = new THREE.Vector3()) {
  const i = 1 - u; return out.set(i * i * a.x + 2 * i * u * b.x + u * u * c.x, i * i * a.y + 2 * i * u * b.y + u * u * c.y, i * i * a.z + 2 * i * u * b.z + u * u * c.z);
}
export function helix(center: THREE.Vector3, r: number, h0: number, h1: number, turns: number, u: number, phase = 0) {
  const a = phase + u * turns * Math.PI * 2; return V(center.x + Math.cos(a) * r, lerp(h0, h1, u), center.z + Math.sin(a) * r);
}
type M = THREE.Material;
const box = (w: number, h: number, d: number, m: M, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };

export const build = {
  fist(m: M, glow: M, s = 1) {
    const g = new THREE.Group();
    g.add(box(1.6 * s, 1.3 * s, 1.5 * s, m));
    for (let i = 0; i < 4; i++) g.add(box(0.36 * s, 0.4 * s, 0.5 * s, m, (-0.57 + i * 0.38) * s, 0.45 * s, 0.85 * s));
    g.add(box(0.45 * s, 0.4 * s, 0.9 * s, m, 0.9 * s, -0.1 * s, 0.3 * s));
    g.add(box(1.0 * s, 1.0 * s, 2.4 * s, m, 0, 0, -1.8 * s));
    const core = box(1.75 * s, 0.18 * s, 1.6 * s, glow, 0, -0.2 * s, 0); g.add(core);
    return g;
  },
  palm(m: M, glow: M, s = 1) {
    const g = new THREE.Group();
    g.add(box(3 * s, 0.6 * s, 3.2 * s, m));
    for (let i = 0; i < 4; i++) g.add(box(0.6 * s, 0.5 * s, 2.4 * s, m, (-1.1 + i * 0.73) * s, 0, 2.7 * s));
    g.add(box(0.7 * s, 0.5 * s, 1.8 * s, m, 1.9 * s, 0, 0.6 * s));
    g.add(box(3.2 * s, 0.12 * s, 3.4 * s, glow, 0, -0.36 * s, 0));
    const wheel = new THREE.Mesh(new THREE.RingGeometry(0.4 * s, 0.9 * s, 8), glow); wheel.rotation.x = Math.PI / 2; wheel.position.y = -0.45 * s; g.add(wheel);
    return g;
  },
  rock(m: M, r = 1, detail = 1) {
    const geo = new THREE.IcosahedronGeometry(r, detail); const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const k = 0.78 + Math.random() * 0.4; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    geo.computeVertexNormals(); return new THREE.Mesh(geo, m);
  },
  spear(m: M, glow: M, len = 3.2) {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 6), m); shaft.rotation.x = Math.PI / 2; g.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.8, 4), glow); tip.rotation.x = Math.PI / 2; tip.position.z = len / 2 + 0.35; g.add(tip);
    for (let i = 0; i < 3; i++) g.add(box(0.14, 0.14, 0.06, glow, 0, 0, len * 0.3 - i * 0.2));
    return g;
  },
  hammer(m: M, glow: M, s = 1) {
    const g = new THREE.Group();
    g.add(box(0.9 * s, 0.6 * s, 0.6 * s, m));
    g.add(box(0.95 * s, 0.1 * s, 0.65 * s, glow, 0, 0.25 * s, 0));
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.07 * s, 1.1 * s, 6), m); h.position.y = -0.8 * s; g.add(h);
    return g;
  },
  disc(m: M, glow: M, r = 1, teeth = 12) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.12, 4, 24), m); g.add(ring);
    for (let i = 0; i < teeth; i++) { const a = (i / teeth) * Math.PI * 2; const t = new THREE.Mesh(new THREE.ConeGeometry(r * 0.12, r * 0.38, 3), glow); t.position.set(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15, 0); t.rotation.z = a - Math.PI / 2 - 0.4; g.add(t); }
    const hub = new THREE.Mesh(new THREE.CircleGeometry(r * 0.35, 8), glow); g.add(hub);
    return g;
  },
  missile(m: M, glow: M, s = 1) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.22 * s, 2 * s, 8), m); body.rotation.x = Math.PI / 2; g.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.22 * s, 0.6 * s, 8), m); nose.rotation.x = Math.PI / 2; nose.position.z = 1.3 * s; g.add(nose);
    for (let i = 0; i < 4; i++) { const f = box(0.04 * s, 0.5 * s, 0.4 * s, m, 0, 0, -0.85 * s); f.rotation.z = i * Math.PI / 2; f.position.x = Math.cos(i * Math.PI / 2) * 0.22 * s; f.position.y = Math.sin(i * Math.PI / 2) * 0.22 * s; g.add(f); }
    g.add(box(0.46 * s, 0.08 * s, 0.3 * s, glow, 0, 0, 0.5 * s));
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.2 * s, 0.9 * s, 6), glow); fl.rotation.x = -Math.PI / 2; fl.position.z = -1.4 * s; g.add(fl);
    return g;
  },
  horse(m: M, glow: M) {
    const g = new THREE.Group();
    g.add(box(0.9, 0.9, 2.2, m, 0, 1.3, 0));
    const neck = box(0.5, 1.1, 0.6, m, 0, 2.0, 0.95); neck.rotation.x = -0.5; g.add(neck);
    g.add(box(0.45, 0.45, 0.95, m, 0, 2.5, 1.45));
    for (const [x, z] of [[0.3, 0.8], [-0.3, 0.8], [0.3, -0.8], [-0.3, -0.8]]) g.add(box(0.22, 1.0, 0.22, m, x, 0.5, z));
    for (let i = 0; i < 6; i++) { const f = box(0.12, 0.5, 0.12, glow, 0, 2.3 + i * 0.05, 0.9 - i * 0.22); f.rotation.x = 0.6; g.add(f); }
    const tail = box(0.15, 0.9, 0.15, glow, 0, 1.4, -1.3); tail.rotation.x = -0.7; g.add(tail);
    return g;
  },
  tower(m: M, glow: M, h = 5) {
    const g = new THREE.Group();
    for (let i = 0; i < 5; i++) { const w = 1.2 - i * 0.16; g.add(box(w, h / 5 - 0.06, w, m, 0, (i + 0.5) * h / 5, 0)); g.add(box(w + 0.1, 0.08, w + 0.1, glow, 0, (i + 1) * h / 5 - 0.03, 0)); }
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.16, 6, 16), glow); coil.rotation.x = Math.PI / 2; coil.position.y = h + 0.3; g.add(coil);
    return g;
  },
  staff(m: M, glow: M) {
    const g = new THREE.Group();
    const s = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10), m); g.add(s);
    for (const y of [-0.5, 0.5]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.06, 10), glow); b.position.y = y * 0.98; g.add(b); }
    return g;
  },
  petal(m: M) { const p = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), m); p.scale.set(0.9, 0.25, 2.2); return p; },
  raven(m: M, glow: M) {
    const g = new THREE.Group(); g.add(box(0.3, 0.25, 0.7, m));
    const wl = box(0.9, 0.05, 0.4, m, 0.55, 0.05, 0); const wr = box(0.9, 0.05, 0.4, m, -0.55, 0.05, 0); g.add(wl, wr);
    g.add(box(0.08, 0.06, 0.06, glow, 0.08, 0.08, 0.36), box(0.08, 0.06, 0.06, glow, -0.08, 0.08, 0.36));
    g.userData.wings = [wl, wr]; return g;
  },
  gate(m: M, glow: M) {
    const g = new THREE.Group();
    g.add(box(0.6, 7, 0.6, m, -3.2, 3.5, 0), box(0.6, 7, 0.6, m, 3.2, 3.5, 0), box(9, 0.6, 0.9, m, 0, 7.1, 0), box(7.6, 0.4, 0.6, m, 0, 6.1, 0));
    g.add(box(1.2, 1.2, 0.2, glow, 0, 6.6, 0.35));
    return g;
  },
};

/** small shared beats so each script reads like a shot list */
export function hush(s: ArtScene, col: number, amt = 0.55) { s.grade(col, amt); s.g.post.bloomBoost = Math.max(s.g.post.bloomBoost, 0.3); }
export function lift(s: ArtScene, h: number, u: number) { s.v.pos.y = lerp(s.v.pos.y, h, Math.min(1, u)); }
