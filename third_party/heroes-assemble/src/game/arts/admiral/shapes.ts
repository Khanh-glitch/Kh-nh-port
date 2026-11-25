import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seeded, V } from './gfx';

/**
 * Hình khối thủ tục cho bộ ba Đô Đốc. Mọi mesh chỉ giữ thuộc tính `position` (pháp tuyến phẳng do shader suy ra từ đạo hàm màn hình),
 * nên phong cách "low-poly facet" nhất quán và gộp được thành một draw call.
 */
type Rng = () => number;
const posOnly = (g: THREE.BufferGeometry) => {
  const o = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(o.attributes)) if (k !== 'position') o.deleteAttribute(k);
  return o;
};
export const merge = (list: THREE.BufferGeometry[]) => { const m = mergeGeometries(list.map(posOnly), false)!; list.forEach(g => g.dispose()); return m; };
const place = (g: THREE.BufferGeometry, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], sc: [number, number, number] | number = 1) => {
  const m = new THREE.Matrix4().compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), typeof sc === 'number' ? V(sc, sc, sc) : V(...sc));
  return g.applyMatrix4(m);
};
export function jitter(g: THREE.BufferGeometry, amt: number, rng: Rng) {
  // jitter shared (indexed) vertices once so facets stay watertight
  const p = g.attributes.position as THREE.BufferAttribute;
  const seen = new Map<string, [number, number, number]>();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let d = seen.get(k);
    if (!d) { d = [(rng() - .5) * amt, (rng() - .5) * amt, (rng() - .5) * amt]; seen.set(k, d); }
    p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]);
  }
  return g;
}
/** irregular rock / crystal lump */
export function lump(r: number, sc: [number, number, number], rng: Rng, detail = 1, rough = .28) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  jitter(g, r * rough, rng);
  return g.scale(...sc);
}

/** hex-ish spire: base y=0, tip y=1 (unit height, radius .5) */
export function spire(sides: number, rng: Rng, shoulder = .72, tipOff = 0, flat = 1) {
  const ring = (y: number, r: number) => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2 + .3, k = r * (1 + (rng() - .5) * .18);
    return V(Math.cos(a) * k, y, Math.sin(a) * k * flat);
  });
  const base = ring(0, .5), mid = ring(shoulder, .45), tip = V(tipOff * .3, 1, tipOff * .2);
  const out: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; tri(base[i], base[j], mid[j]); tri(base[i], mid[j], mid[i]); tri(mid[i], mid[j], tip); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); return g;
}

/** precision hexagonal prism pillar with a faceted pyramid cap (prism-lens column) */
export function hexPillar(r: number, h: number, capK = .9) {
  const body = new THREE.CylinderGeometry(r * .94, r, h, 6, 1, false).translate(0, h / 2, 0);
  const cap = new THREE.ConeGeometry(r * .94, r * capK * 1.8, 6, 1, true).translate(0, h + r * capK * .9, 0);
  const collar = new THREE.CylinderGeometry(r * 1.1, r * 1.18, r * .35, 6, 1, false).translate(0, r * .17, 0);
  return merge([body, cap, collar]);
}

/** Per-piece attributes for GPU debris: aCell (pivot) + aRnd (direction, delay) */
export function withCells(geo: THREE.BufferGeometry, tris: number, rng: Rng) {
  const p = geo.attributes.position as THREE.BufferAttribute;
  const n = p.count, aCell = new Float32Array(n * 3), aRnd = new Float32Array(n * 4);
  const step = tris * 3;
  for (let i = 0; i < n; i += step) {
    const c = V(); let k = 0;
    for (let j = i; j < Math.min(n, i + step); j++) { c.x += p.getX(j); c.y += p.getY(j); c.z += p.getZ(j); k++; }
    c.multiplyScalar(1 / k);
    const r = [rng(), rng(), rng(), rng()];
    for (let j = i; j < Math.min(n, i + step); j++) { aCell.set([c.x, c.y, c.z], j * 3); aRnd.set(r, j * 4); }
  }
  geo.setAttribute('aCell', new THREE.BufferAttribute(aCell, 3)); geo.setAttribute('aRnd', new THREE.BufferAttribute(aRnd, 4));
  return geo;
}

/* ============================================================================ VORONOI FRACTURE */
type Poly = THREE.Vector3[];
function clipFaces(faces: Poly[], n: THREE.Vector3, d: number): Poly[] {
  const out: Poly[] = [], cap: THREE.Vector3[] = [];
  for (const f of faces) {
    const keep: THREE.Vector3[] = [];
    for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[(i + 1) % f.length], da = n.dot(a) - d, db = n.dot(b) - d;
      if (da <= 0) keep.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const p = a.clone().lerp(b, da / (da - db)); keep.push(p); cap.push(p); }
      else if (da === 0) cap.push(a);
    }
    if (keep.length >= 3) out.push(keep);
  }
  if (cap.length >= 3) {
    const c = V(); cap.forEach(p => c.add(p)); c.multiplyScalar(1 / cap.length);
    const u = Math.abs(n.y) < .9 ? V(0, 1, 0).cross(n).normalize() : V(1, 0, 0).cross(n).normalize(), v = n.clone().cross(u);
    const uniq: THREE.Vector3[] = [];
    for (const p of cap) if (!uniq.some(q => q.distanceToSquared(p) < 1e-6)) uniq.push(p);
    if (uniq.length >= 3) {
      uniq.sort((p, q) => Math.atan2(p.clone().sub(c).dot(v), p.clone().sub(c).dot(u)) - Math.atan2(q.clone().sub(c).dot(v), q.clone().sub(c).dot(u)));
      out.push(uniq);
    }
  }
  return out;
}
const voronoiCache = new Map<string, THREE.BufferGeometry>();
/**
 * Real Voronoi fragmentation of a convex crystal: random sites inside an ellipsoid, each cell = the block clipped
 * by perpendicular-bisector planes of every other site. One merged geometry; pieces fly on the GPU (see iceMaterial COLLAPSE).
 */
export function voronoiBlock(radii: [number, number, number], cells: number, seed = 11): THREE.BufferGeometry {
  const key = `${radii.join(',')}|${cells}|${seed}`;
  const hit = voronoiCache.get(key); if (hit) return hit.clone();
  const R = seeded(seed);
  const shape = new THREE.IcosahedronGeometry(1, 1);
  const sp = shape.attributes.position as THREE.BufferAttribute;
  const base: Poly[] = [];
  for (let i = 0; i < sp.count; i += 3) base.push([0, 1, 2].map(k => V(sp.getX(i + k) * radii[0], sp.getY(i + k) * radii[1], sp.getZ(i + k) * radii[2])));
  const sites: THREE.Vector3[] = [];
  while (sites.length < cells) {
    const p = V((R() * 2 - 1) * radii[0], (R() * 2 - 1) * radii[1], (R() * 2 - 1) * radii[2]);
    if ((p.x / radii[0]) ** 2 + (p.y / radii[1]) ** 2 + (p.z / radii[2]) ** 2 < 1.05) sites.push(p);
  }
  const pos: number[] = [], cell: number[] = [], rnd: number[] = [];
  sites.forEach((s, i) => {
    let faces = base.map(f => f.map(p => p.clone()));
    for (let j = 0; j < sites.length && faces.length; j++) {
      if (i === j) continue;
      const n = sites[j].clone().sub(s), mid = s.clone().add(sites[j]).multiplyScalar(.5);
      faces = clipFaces(faces, n.normalize(), n.dot(mid));
    }
    if (!faces.length) return;
    const c = V(); let k = 0;
    faces.forEach(f => f.forEach(p => { c.add(p); k++; })); c.multiplyScalar(1 / Math.max(1, k));
    const r = [R(), R(), R(), R()];
    for (const f of faces) for (let t = 1; t < f.length - 1; t++) for (const p of [f[0], f[t], f[t + 1]]) {
      pos.push(p.x, p.y, p.z); cell.push(c.x, c.y, c.z); rnd.push(...r);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCell', new THREE.Float32BufferAttribute(cell, 3));
  g.setAttribute('aRnd', new THREE.Float32BufferAttribute(rnd, 4));
  voronoiCache.set(key, g);
  return g.clone();
}

/** Giant faceted crystal core with crystal buds: the block that entombs the target. */
export function iceCore(rng: Rng, w = 2.3, h = 3.5) {
  const parts: THREE.BufferGeometry[] = [lump(1, [w, h, w], rng, 1, .22).translate(0, h * .95, 0)];
  for (let i = 0; i < 10; i++) {
    const a = rng() * Math.PI * 2, tilt = .25 + rng() * .7, hh = 1.2 + rng() * 2.4;
    const s = spire(6, rng, .7, rng() - .5).scale(.9 + rng() * .8, hh, .9 + rng() * .8);
    parts.push(place(s, [Math.cos(a) * w * .8, .2 + rng() * h * 1.5, Math.sin(a) * w * .8], [Math.sin(a) * tilt, 0, -Math.cos(a) * tilt]));
  }
  for (let i = 0; i < 6; i++) parts.push(place(spire(6, rng).scale(1.1, 1.8, 1.1), [(rng() - .5) * w * 1.6, 0, (rng() - .5) * w * 1.6], [(rng() - .5) * .5, rng() * 3, (rng() - .5) * .5]));
  return merge(parts);
}

/* ============================================================================== ICE TSUNAMI WAVE */
/**
 * Curling ice wave wall. Local frame: the wall runs along +z, rises from x=0 and its crest curls toward -x.
 * Built from per-plate quads (each with its own pivot) so it can crash into debris; `aFoam` carries foam caps.
 */
export function tsunami(length: number, H: number, seed = 5): THREE.BufferGeometry {
  const R = seeded(seed);
  const NZ = 34, NP = 22, pos: number[] = [], cell: number[] = [], rnd: number[] = [], foam: number[] = [];
  const noise = (z: number) => .5 + .5 * Math.sin(z * .23 + seed) * Math.sin(z * .061 + 2);
  const prof = (s: number, k: number, hz: number) => {
    const th = 3.2 * (1 - s) + .5;       // wall thickness tapers to the lip
    const Rr = .3 * hz - k * th * .45, cy = .62 * hz;
    const a = -k * th * .5;
    if (s < .5) { const u = s / .5; return V(a + .1 * hz * u * u * (k ? .6 : 1) * 0, cy * (1 - Math.pow(1 - u, 1.4)) * 0 + cy * u, 0); }
    const phi = ((s - .5) / .5) * Math.PI * 1.18;
    return V(a + Rr - Math.cos(phi) * Rr, cy + Math.sin(phi) * Rr, 0);
  };
  const surf = (k: number) => {
    const grid: THREE.Vector3[][] = [], fg: number[][] = [];
    for (let i = 0; i <= NZ; i++) {
      const z = (i / NZ - .5) * length;
      const hz = H * (.82 + .3 * noise(z) + (R() - .5) * .06);
      const row: THREE.Vector3[] = [], fr: number[] = [];
      for (let j = 0; j <= NP; j++) {
        const s = j / NP; const p = prof(s, k, hz);
        p.z = z + (R() - .5) * .5; p.x += (R() - .5) * .4; p.y += (R() - .5) * .3;
        row.push(p); fr.push(Math.max(0, (s - .62) / .38) * (.7 + .3 * R()) + (R() < .08 ? .6 : 0));
      }
      grid.push(row); fg.push(fr);
    }
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NP; j++) {
      const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
      const cc = a.clone().add(b).add(c).add(d).multiplyScalar(.25), r = [R(), R(), R(), R()];
      for (const [p, f] of [[a, fg[i][j]], [b, fg[i + 1][j]], [c, fg[i + 1][j + 1]], [a, fg[i][j]], [c, fg[i + 1][j + 1]], [d, fg[i][j + 1]]] as [THREE.Vector3, number][]) {
        pos.push(p.x, p.y, p.z); cell.push(cc.x, cc.y, cc.z); rnd.push(...r); foam.push(f);
      }
    }
  };
  surf(0); surf(1);
  // razor ice spikes along the face and lip
  for (let n = 0; n < 70; n++) {
    const z = (R() - .5) * length, hz = H * (.82 + .3 * noise(z)), s = .08 + R() * .88;
    const p = prof(s, 0, hz); p.z = z;
    const sz = 1.6 + R() * 3.4 * (s > .6 ? 1.3 : 1);
    const sg = spire(5, R, .6, R() - .5).scale(.7 + R() * .8, sz, .7 + R() * .8);
    const out = s < .5 ? V(1.1, .35, 0) : V(Math.cos(Math.PI * 1.18 * ((s - .5) / .5) - 1.57) * 1.0 + .2, Math.sin(Math.PI * 1.18 * ((s - .5) / .5)) * .9 + .1, 0);
    sg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), out.normalize()));
    sg.translate(p.x, p.y, p.z);
    const sp = sg.attributes.position as THREE.BufferAttribute, cc = V(p.x, p.y, p.z), r = [R(), R(), R(), R()];
    for (let i = 0; i < sp.count; i++) { pos.push(sp.getX(i), sp.getY(i), sp.getZ(i)); cell.push(cc.x, cc.y, cc.z); rnd.push(...r); foam.push(.75 * (i % 3 === 2 ? 1 : .4)); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCell', new THREE.Float32BufferAttribute(cell, 3));
  g.setAttribute('aRnd', new THREE.Float32BufferAttribute(rnd, 4));
  g.setAttribute('aFoam', new THREE.Float32BufferAttribute(foam, 1));
  return g;
}

/* ============================================================================ COMMA-SHAPED MAGATAMA */
export function magatama(r = 1) {
  const curve = new THREE.CatmullRomCurve3([V(1, 0, 0), V(.6, .8, 0), V(-.2, 1, 0), V(-.75, .45, 0), V(-.55, -.25, 0), V(-.05, -.35, 0)].map(p => p.multiplyScalar(r)));
  const g = new THREE.TubeGeometry(curve, 18, r * .3, 10, false);
  const p = g.attributes.position as THREE.BufferAttribute, ringN = 11;
  for (let i = 0; i < p.count; i++) {
    const seg = Math.floor(i / ringN), u = seg / 18, k = THREE.MathUtils.lerp(1.5, .08, Math.pow(u, 1.2));
    const c = curve.getPointAt(Math.min(1, u));
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k);
  }
  const hole = new THREE.TorusGeometry(r * .13, r * .035, 5, 10).translate(r * .55, r * .38, 0);
  return merge([g, hole]);
}

/* ============================================================================= INUGAMI GUREN HEAD */
/** Mastiff head carved from molten stone: skull, wrinkled snout, open jaw, fangs, ears, brow, flame mane and an arm stalk behind. Faces +z. */
export function mastiffHead(stone: THREE.Material, lava: THREE.Material, glow: THREE.Material, fang: THREE.Material, seed = 3) {
  const R = seeded(seed), g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = g) => { const mesh = new THREE.Mesh(posOnly(geo), m); parent.add(mesh); return mesh; };
  add(lump(1.25, [1.05, .95, 1.2], R, 2, .2).translate(0, .15, -.25), stone);                         // skull
  add(lump(.7, [1.0, .62, 1.35], R, 1, .22).translate(0, -.12, 1.05), stone);                          // snout
  add(lump(.32, [1, .75, .8], R, 1, .15).translate(0, .22, 1.95), lava);                               // nose
  for (const s of [-1, 1]) {
    add(place(spire(5, R).scale(.32, 1.7, .32), [s * .5, -.35, 1.7], [Math.PI, 0, s * .12]), fang);   // upper fangs
    add(place(spire(5, R).scale(.2, .9, .2), [s * .72, -.3, 1.25], [Math.PI, 0, s * .1]), fang);
    add(place(spire(5, R).scale(.55, 1.5, .55), [s * 1.0, .85, -.6], [-.9, 0, -s * .55]), stone);     // ears
    add(place(new THREE.BoxGeometry(.95, .22, .6), [s * .55, .62, .55], [0, s * .22, -s * .25]), stone); // brow ridge
    add(lump(.17, [1.2, .7, 1], R, 1, .1).translate(s * .56, .42, .78), glow);                          // eyes
    for (let i = 0; i < 3; i++) add(place(new THREE.BoxGeometry(.55, .1, .14), [s * (.5 + i * .02), .08 + i * .12, 1.75 - i * .22], [0, 0, s * .12]), stone); // snout wrinkles
  }
  const jaw = new THREE.Group(); jaw.position.set(0, -.55, .1); jaw.rotation.x = .75; g.add(jaw);
  add(lump(.5, [1.0, .38, 1.4], R, 1, .2).translate(0, -.1, .95), stone, jaw);                         // lower jaw
  for (const s of [-1, 1]) add(place(spire(5, R).scale(.26, 1.1, .26), [s * .45, .18, 1.75], [0, 0, s * .06]), fang, jaw);
  add(lump(.55, [1.0, .25, 1.1], R, 1, .1).translate(0, .12, .85), glow, jaw);                         // glowing throat/tongue
  for (let i = 0; i < 11; i++) {                                                                       // flame mane
    const a = (i / 11) * Math.PI * 2, rr = 1.25;
    add(place(spire(4, R, .5, 0).scale(.55, 2.1 + R() * 1.4, .55), [Math.cos(a) * rr, Math.sin(a) * rr * .9, -.9], [Math.sin(a) * 1.0 + 1.57, 0, -Math.cos(a) * 1.0].map((v, k) => k === 0 ? Math.PI / 2 + Math.sin(a) * .6 : v) as [number, number, number]), lava);
  }
  const arm = new THREE.CylinderGeometry(.7, 1.15, 5.5, 7, 1).rotateX(Math.PI / 2).translate(0, 0, -4.1);
  add(jitter(arm, .3, R), stone);                                                                      // the arm the head is punched from
  for (let i = 0; i < 6; i++) add(place(spire(4, R).scale(.6, 1.4, .6), [Math.cos(i) * .85, Math.sin(i) * .85, -2.3 - i * .7], [Math.sin(i), 0, -Math.cos(i)]), lava);
  g.traverse(o => { (o as THREE.Mesh).frustumCulled = false; });
  return { group: g, jaw };
}

/** Clenched molten fist (Ryusei Kazan): palm, four curled fingers made of two phalanges, thumb over the fingers, knuckle plates, spiked forearm. Knuckles face +z. */
export function meteorFist(stone: THREE.Material, lava: THREE.Material, seed = 9) {
  const R = seeded(seed), g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const mesh = new THREE.Mesh(posOnly(geo), m); g.add(mesh); return mesh; };
  add(jitter(new THREE.BoxGeometry(2.6, 1.7, 2.1, 2, 2, 2), .35, R).translate(0, 0, 0), stone);       // palm / back of hand
  for (let i = 0; i < 4; i++) {
    const x = -1.0 + i * .66, len = i === 1 || i === 2 ? 1 : .88;
    add(jitter(new THREE.CapsuleGeometry(.34, .8 * len, 3, 7), .12, R).rotateX(Math.PI / 2).translate(x, .35, 1.45), stone);          // proximal phalanx
    add(jitter(new THREE.CapsuleGeometry(.31, .62 * len, 3, 7), .12, R).translate(x, -.25, 2.0), stone);                              // curled middle phalanx
    add(jitter(new THREE.CapsuleGeometry(.27, .4, 3, 6), .1, R).rotateX(Math.PI / 2).translate(x, -.7, 1.55), stone);                  // fingertip folded back
    add(lump(.3, [1, .9, 1], R, 1, .15).translate(x, .85, 1.1), lava);                                                                 // glowing knuckle
  }
  add(place(jitter(new THREE.CapsuleGeometry(.4, 1.2, 3, 7), .12, R), [1.55, -.1, .9], [1.2, 0, 1.0]), stone);                         // thumb over index
  add(lump(.35, [1, .8, 1], R, 1, .15).translate(1.95, .2, 1.6), lava);
  add(place(new THREE.BoxGeometry(2.4, .24, 1.2), [0, .86, -.25], [0, 0, 0]), lava);                                                  // lava strip across the back of the hand
  const arm = new THREE.CylinderGeometry(1.0, 1.45, 5, 7, 1).rotateX(Math.PI / 2).translate(0, 0, -3.4);
  add(jitter(arm, .35, R), stone);
  for (let i = 0; i < 9; i++) add(place(spire(4, R).scale(.55, 1.2 + R(), .55), [Math.cos(i * 2.4) * 1.1, Math.sin(i * 2.4) * 1.1, -1.6 - i * .55], [Math.sin(i * 2.4) * 1.1, 0, -Math.cos(i * 2.4) * 1.1]), lava);
  g.traverse(o => { (o as THREE.Mesh).frustumCulled = false; });
  return g;
}

/** Pheasant Beak: an ice pheasant with crest, hooked beak, long neck, two feathered wings and a fan of tail blades. Faces +z. */
export function iceBird(ice: THREE.Material, glow: THREE.Material, seed = 21) {
  const R = seeded(seed), g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = g) => { const mesh = new THREE.Mesh(posOnly(geo), m); parent.add(mesh); mesh.frustumCulled = false; return mesh; };
  add(lump(1, [1.05, .95, 2.3], R, 1, .12).translate(0, 0, -.2), ice);                                // body
  add(place(spire(6, R).scale(.75, 3.4, .75), [0, .75, 1.6], [.78, 0, 0]), ice);                      // neck
  add(lump(.62, [.9, .85, 1.1], R, 1, .1).translate(0, 2.65, 2.8), ice);                              // head
  add(place(spire(4, R).scale(.38, 1.5, .38), [0, 2.55, 3.5], [Math.PI / 2 + .25, 0, 0]), ice);       // beak
  add(place(spire(4, R).scale(.3, .8, .3), [0, 2.35, 3.55], [Math.PI / 2 - .5, 0, 0]), ice);          // hooked lower beak
  for (let i = 0; i < 5; i++) add(place(spire(4, R).scale(.16, 1.1 + i * .22, .16), [0, 3.05, 2.55 - i * .24], [-.5 - i * .3, 0, (i - 2) * .12]), ice); // crest
  for (const s of [-1, 1]) add(lump(.09, [1, 1, 1], R, 0, 0).translate(s * .5, 2.82, 3.0), glow);   // eyes
  const wings: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(s * .8, .5, .4); g.add(w); wings.push(w);
    add(place(spire(5, R).scale(.9, 2.6, .5), [s * 1.2, -.2, 0], [0, 0, -s * 1.45]), ice, w);          // wing bone
    for (let i = 0; i < 11; i++) {                                                                    // feather blades fanning from the arm
      const u = i / 10, len = 3.4 + Math.sin(u * Math.PI) * 3.8, ang = 1.45 - u * .75;
      add(place(spire(4, R, .55).scale(.42, len, .16), [s * (1.0 + u * 2.2), -.2 - u * .3, -u * 1.0 + .3], [0, 0, -s * ang]), ice, w);
    }
  }
  for (let i = 0; i < 7; i++) add(place(spire(4, R).scale(.3, 4.5 + (i % 3) * 1.1, .12), [0, .1, -2.0], [-1.45 + (i - 3) * .06, (i - 3) * .17, 0]), ice);    // long tail blades
  for (let i = 0; i < 6; i++) add(place(spire(4, R).scale(.22, 1.4, .22), [(i % 2 ? 1 : -1) * .5, -.9, .4 - i * .3], [Math.PI * .85, 0, (i % 2 ? 1 : -1) * .3]), ice);        // talons
  return { group: g, wings };
}

/** obsidian crater wall: jagged lathe with irregular terraces */
export function craterWall(inner: number, outer: number, H: number, seed = 31) {
  const R = seeded(seed), seg = 56, rows = 7, pos: number[] = [];
  const P: THREE.Vector3[][] = [];
  for (let j = 0; j <= rows; j++) {
    const row: THREE.Vector3[] = [], s = j / rows;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, jag = 1 + (R() - .5) * (.1 + s * .22) + Math.sin(a * 7 + j) * .04;
      const r = (inner + (outer - inner) * Math.pow(s, 1.6)) * jag, y = H * Math.pow(s, .85) * (.9 + R() * .22) + (j % 2 ? .6 : 0);
      row.push(V(Math.cos(a) * r, y - .2, Math.sin(a) * r));
    }
    P.push(row);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const a = P[j][i], b = P[j][i + 1], c = P[j + 1][i + 1], d = P[j + 1][i];
    for (const p of [a, b, c, a, c, d]) pos.push(p.x, p.y, p.z);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
