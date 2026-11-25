import * as THREE from 'three';

/**
 * Procedural mesh slicing.
 * A convex-ish solid is cut by an arbitrary world-space plane: every triangle is clipped
 * (Sutherland–Hodgman), the cut loop is sorted around its centroid and capped with a fan,
 * and both halves are rebuilt as new geometry with two material groups
 * (0 = rock skin, 1 = glowing cut face). Halves can be sliced again and again.
 */
type Tri = { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; g: number };

const _n = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();

function clipPoly(poly: THREE.Vector3[], dist: number[], keepFront: boolean, ring: THREE.Vector3[]) {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = dist[i], db = dist[(i + 1) % poly.length];
    const ina = keepFront ? da >= 0 : da <= 0, inb = keepFront ? db >= 0 : db <= 0;
    if (ina) out.push(a);
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
      const t = da / (da - db), p = a.clone().lerp(b, t);
      out.push(p);
      if (keepFront) ring.push(p);
    }
  }
  return out;
}

export function sliceTris(tris: Tri[], n: THREE.Vector3, d0: number) {
  const front: Tri[] = [], back: Tri[] = [], ring: THREE.Vector3[] = [];
  for (const t of tris) {
    const v = [t.a, t.b, t.c], d = v.map(p => n.dot(p) - d0);
    if (d[0] >= 0 && d[1] >= 0 && d[2] >= 0) { front.push(t); continue; }
    if (d[0] <= 0 && d[1] <= 0 && d[2] <= 0) { back.push(t); continue; }
    const f = clipPoly(v, d, true, ring), k = clipPoly(v, d, false, []);
    for (let i = 1; i + 1 < f.length; i++) front.push({ a: f[0], b: f[i], c: f[i + 1], g: t.g });
    for (let i = 1; i + 1 < k.length; i++) back.push({ a: k[0], b: k[i], c: k[i + 1], g: t.g });
  }
  // cap the cut loop
  const pts: THREE.Vector3[] = [];
  for (const p of ring) if (!pts.some(q => q.distanceToSquared(p) < 1e-6)) pts.push(p);
  const cap: { front: Tri[]; back: Tri[] } = { front: [], back: [] };
  if (pts.length >= 3) {
    const c = new THREE.Vector3(); pts.forEach(p => c.add(p)); c.multiplyScalar(1 / pts.length);
    _u.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize();
    _w.crossVectors(n, _u);
    const ang = (p: THREE.Vector3) => { _n.copy(p).sub(c); return Math.atan2(_n.dot(_w), _n.dot(_u)); };
    pts.sort((p, q) => ang(p) - ang(q));
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      // counter-clockwise about +n for the back half (cap faces +n), reversed for the front half
      cap.back.push({ a: c, b: p, c: q, g: 1 });
      cap.front.push({ a: c, b: q, c: p, g: 1 });
    }
  }
  return { front: front.concat(cap.front), back: back.concat(cap.back), ring: pts };
}

function geometryFrom(tris: Tri[]) {
  tris = tris.filter(t => _n.copy(t.b).sub(t.a).cross(_w.copy(t.c).sub(t.a)).lengthSq() > 1e-10);
  if (tris.length < 4) return null;
  const box = new THREE.Box3();
  for (const t of tris) { box.expandByPoint(t.a); box.expandByPoint(t.b); box.expandByPoint(t.c); }
  const ctr = box.getCenter(new THREE.Vector3());
  tris.sort((x, y) => x.g - y.g);
  const pos = new Float32Array(tris.length * 9), nor = new Float32Array(tris.length * 9);
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nn = new THREE.Vector3();
  tris.forEach((t, i) => {
    const o = i * 9;
    for (const [k, p] of [t.a, t.b, t.c].entries()) { pos[o + k * 3] = p.x - ctr.x; pos[o + k * 3 + 1] = p.y - ctr.y; pos[o + k * 3 + 2] = p.z - ctr.z; }
    e1.copy(t.b).sub(t.a); e2.copy(t.c).sub(t.a); nn.crossVectors(e1, e2).normalize();
    for (let k = 0; k < 3; k++) { nor[o + k * 3] = nn.x; nor[o + k * 3 + 1] = nn.y; nor[o + k * 3 + 2] = nn.z; }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const nSkin = tris.filter(t => t.g === 0).length;
  geo.addGroup(0, nSkin * 3, 0); geo.addGroup(nSkin * 3, (tris.length - nSkin) * 3, 1);
  geo.computeBoundingSphere();
  return { geo, center: ctr, radius: geo.boundingSphere!.radius };
}

export interface Piece { mesh: THREE.Mesh; vel: THREE.Vector3; ang: THREE.Vector3; r: number; depth: number; born: number }

/** A cloud of sliceable rocks. Owns its meshes and geometry; materials are owned by the caller. */
export class SliceField {
  pieces: Piece[] = [];
  /** cut-face heat (0..1): jumps on every slice, cools while time passes */
  heat = 0;
  cuts = 0;
  constructor(private scene: THREE.Object3D, private mats: [THREE.Material, THREE.Material], private max = 90) {}

  add(geo: THREE.BufferGeometry, pos: THREE.Vector3, rot?: THREE.Euler) {
    const src = geo.index ? geo.toNonIndexed() : geo;
    if (src !== geo) geo.dispose();
    const mesh = new THREE.Mesh(src, this.mats);
    mesh.position.copy(pos); if (rot) mesh.rotation.copy(rot);
    src.computeBoundingSphere();
    mesh.castShadow = true;
    this.scene.add(mesh);
    const p: Piece = { mesh, vel: new THREE.Vector3(), ang: new THREE.Vector3(), r: src.boundingSphere!.radius, depth: 0, born: 0 };
    this.pieces.push(p);
    return p;
  }

  private worldTris(p: Piece) {
    const g = p.mesh.geometry, pos = g.attributes.position as THREE.BufferAttribute;
    p.mesh.updateMatrixWorld(true);
    const m = p.mesh.matrixWorld, tris: Tri[] = [];
    const groups = g.groups.length ? g.groups : [{ start: 0, count: pos.count, materialIndex: 0 }];
    for (const gr of groups) for (let i = gr.start; i < gr.start + gr.count; i += 3) {
      tris.push({ a: new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m), b: new THREE.Vector3().fromBufferAttribute(pos, i + 1).applyMatrix4(m), c: new THREE.Vector3().fromBufferAttribute(pos, i + 2).applyMatrix4(m), g: gr.materialIndex ?? 0 });
    }
    return tris;
  }

  /** Slice every piece the plane (point, normal) passes through. Returns how many pieces were cut. */
  cut(point: THREE.Vector3, normal: THREE.Vector3, sep = 1.4, t = 0) {
    const n = normal.clone().normalize(), d0 = n.dot(point);
    let cutCount = 0;
    for (const p of [...this.pieces]) {
      if (p.r < 0.28 || this.pieces.length >= this.max) continue;
      const dc = n.dot(p.mesh.position) - d0;
      if (Math.abs(dc) > p.r * 0.85) continue;
      const { front, back } = sliceTris(this.worldTris(p), n, d0);
      const A = geometryFrom(front), B = geometryFrom(back);
      if (!A || !B) { A?.geo.dispose(); B?.geo.dispose(); continue; }
      this.remove(p, false);
      cutCount++;
      for (const [part, sign] of [[A, 1], [B, -1]] as const) {
        const np = this.add(part.geo, part.center);
        np.depth = p.depth + 1; np.born = t;
        np.vel.copy(p.vel).addScaledVector(n, sign * sep * (0.55 + Math.random() * 0.7)).add(_u.set((Math.random() - 0.5) * 0.7, (Math.random() - 0.3) * 0.7, (Math.random() - 0.5) * 0.7));
        np.ang.copy(p.ang).add(_w.set((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6));
      }
    }
    if (cutCount) { this.heat = 1; this.cuts += cutCount; }
    return cutCount;
  }

  /** drift + tumble; `grav` pulls toward `around` (the frozen victim) like a slow orbit */
  update(dt: number, around?: THREE.Vector3, swirl = 0) {
    this.heat = Math.max(0, this.heat - dt * 1.1);
    for (const p of this.pieces) {
      if (around && swirl) {
        _u.copy(p.mesh.position).sub(around); const r = Math.hypot(_u.x, _u.z) + 1e-3;
        p.vel.x += (-_u.z / r) * swirl * dt; p.vel.z += (_u.x / r) * swirl * dt;
        p.vel.addScaledVector(_u, -dt * 0.06 * (r > 6 ? 1 : 0));
      }
      p.vel.multiplyScalar(Math.max(0, 1 - dt * 0.35));
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.ang.x * dt; p.mesh.rotation.y += p.ang.y * dt; p.mesh.rotation.z += p.ang.z * dt;
    }
  }

  /** radial blast outward from a point (climax) */
  blast(from: THREE.Vector3, power: number) {
    for (const p of this.pieces) {
      _u.copy(p.mesh.position).sub(from); const l = Math.max(0.5, _u.length());
      p.vel.addScaledVector(_u.normalize(), power * (0.6 + Math.random() * 0.8) * (6 / (3 + l)) * 2);
      p.vel.y += Math.random() * power * 0.3;
      p.ang.multiplyScalar(2.5);
    }
  }

  setScale(k: number) { for (const p of this.pieces) p.mesh.scale.setScalar(k); }

  remove(p: Piece, keepGeo = false) {
    this.scene.remove(p.mesh);
    if (!keepGeo) p.mesh.geometry.dispose();
    const i = this.pieces.indexOf(p); if (i >= 0) this.pieces.splice(i, 1);
  }

  dispose() { for (const p of [...this.pieces]) this.remove(p); this.pieces.length = 0; }
}
