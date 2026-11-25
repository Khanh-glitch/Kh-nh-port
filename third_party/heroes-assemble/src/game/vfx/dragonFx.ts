import * as THREE from 'three';
import type { FX } from '../fx';
import { P_EMBER, P_STREAK } from '../fx';

/**
 * Thanh Long "long ảnh": a segmented voxel dragon whose head is driven by a trajectory function and whose body
 * follows the exact path the head has travelled (follow-the-leader on a polyline). Because the head path is
 * always taken from a blade swing / projectile / dive, the dragon *is* the motion of the weapon, not a decal.
 */
const GEO = new THREE.BoxGeometry(1, 1, 1);
const additive = (col: number, hdr: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(hdr), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _o = new THREE.Vector3();

export interface DragonOpts {
  life: number; fn: (t: number, out: THREE.Vector3) => void;
  n?: number; scale?: number; spacing?: number; col?: number; core?: number; trail?: number;
  clearScales?: boolean; // extended hero shot, not the short flashes on ordinary swings
}
export class Dragon {
  group = new THREE.Group();
  alive = true; age = 0; head = new THREE.Vector3(); heading = new THREE.Vector3(0, 0, 1);
  private segs: THREE.Mesh[] = [];
  private headG = new THREE.Group();
  private pts: THREE.Vector3[] = [];
  private bodyM: THREE.MeshBasicMaterial; private coreM: THREE.MeshBasicMaterial; private whiteM: THREE.MeshBasicMaterial;
  private n: number; private spacing: number; private scale: number; private col: number;
  constructor(private fx: FX, private o: DragonOpts) {
    this.n = o.n ?? 24; this.scale = o.scale ?? 1; this.spacing = (o.spacing ?? 0.34) * this.scale; this.col = o.col ?? 0x2dffb0;
    this.bodyM = additive(this.col, o.clearScales ? 1.05 : 1.5);
    this.coreM = additive(o.core ?? 0xd8fff0, o.clearScales ? .88 : 1.9);
    this.whiteM = additive(0xffffff, o.clearScales ? 1.65 : 2.4);
    const s = this.scale;
    for (let i = 0; i < this.n; i++) {
      const k = i / this.n, w = s * (0.34 * Math.pow(1 - k, 0.75) + 0.05);
      const seg = new THREE.Mesh(GEO, this.bodyM); seg.scale.set(w, w * 0.92, this.spacing * 1.3); seg.renderOrder = 7;
      const core = new THREE.Mesh(GEO, this.coreM); core.scale.set(0.5, 0.5, 1.02); seg.add(core);
      this.group.add(seg); this.segs.push(seg);
      if (i % 2 === 1 && i < this.n - 3) { const fin = new THREE.Mesh(GEO, this.bodyM); fin.scale.set(0.18, 0.55, 0.9); fin.position.y = 0.72; fin.renderOrder = 7; seg.add(fin); }
    }
    // head: skull, snout, jaw, horns, eyes, whiskers
    const hg = this.headG, part = (m: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const me = new THREE.Mesh(GEO, m); me.scale.set(sx * s, sy * s, sz * s); me.position.set(x * s, y * s, z * s); me.rotation.set(rx, ry, rz); me.renderOrder = 8; hg.add(me); return me;
    };
    part(this.bodyM, 0.5, 0.42, 0.62, 0, 0, 0); part(this.coreM, 0.34, 0.26, 0.5, 0, 0.03, 0.02);
    part(this.bodyM, 0.38, 0.26, 0.5, 0, -0.04, 0.5); part(this.bodyM, 0.34, 0.12, 0.46, 0, -0.2, 0.46, 0.12);
    for (const sx of [-1, 1]) {
      part(this.whiteM, 0.09, 0.09, 0.12, sx * 0.2, 0.1, 0.22);
      part(this.bodyM, 0.06, 0.06, 0.62, sx * 0.14, 0.34, -0.24, -0.6, 0, sx * 0.3);
      part(this.coreM, 0.03, 0.03, 0.42, sx * 0.14, 0.38, -0.3, -0.6, 0, sx * 0.3);
      part(this.bodyM, 0.03, 0.03, 0.9, sx * 0.3, -0.04, 0.0, 0.1, sx * -0.5, 0);
      part(this.whiteM, 0.04, 0.12, 0.04, sx * 0.1, -0.3, 0.62);
    }
    this.group.add(hg);
    fx.scene.add(this.group);
    o.fn(0, this.head); this.pts.push(this.head.clone());
    this.place(0);
  }
  private place(op: number) {
    this.bodyM.opacity = 0.62 * op; this.coreM.opacity = 0.85 * op; this.whiteM.opacity = op;
    const pts = this.pts; const head = pts[0];
    if (pts.length > 1) { _d.copy(pts[0]).sub(pts[Math.min(pts.length - 1, 3)]); if (_d.lengthSq() > 1e-6) this.heading.lerp(_d.normalize(), 0.5).normalize(); }
    this.headG.position.copy(head);
    const origin = _o.set(0, 0, 0);
    if (this.o.clearScales) _m.lookAt(this.heading, origin, _u); // snout (+Z) leads the dive
    else _m.lookAt(origin, this.heading, _u);
    this.headG.quaternion.setFromRotationMatrix(_m);
    let acc = 0, idx = 0, prev = head, nextPt = pts[1] ?? head; const cur = _p;
    for (let seg = 0; seg < this.n; seg++) {
      const target = (seg + 1) * this.spacing;
      while (idx < pts.length - 1 && acc + prev.distanceTo(nextPt) < target) { acc += prev.distanceTo(nextPt); prev = nextPt; idx++; nextPt = pts[idx + 1] ?? prev; }
      const segLen = prev.distanceTo(nextPt);
      const f = segLen > 1e-5 ? Math.min(1, Math.max(0, (target - acc) / segLen)) : 0;
      cur.copy(prev).lerp(nextPt, f);
      const me = this.segs[seg];
      me.position.copy(cur);
      _d.copy(prev).sub(nextPt);
      if (_d.lengthSq() < 1e-8) _d.copy(this.heading); else _d.normalize();
      _m.lookAt(_o.set(0, 0, 0), _d, _u); me.quaternion.setFromRotationMatrix(_m);
    }
  }
  get duelAppearance() {
    return { n: this.n, size: this.scale, spacing: this.o.spacing ?? 0.34, color: this.col, core: this.o.core ?? 0xd8fff0, opacity: this.whiteM.opacity };
  }
  /** Only draws a path between confirmed head samples; no client-side projectile step. */
  paintHead(p: THREE.Vector3, opacity: number, heading?: THREE.Vector3) {
    this.head.copy(p);
    const last = this.pts[0];
    if (!last || last.distanceTo(this.head) > 0.05 * this.scale) { this.pts.unshift(this.head.clone()); if (this.pts.length > 220) this.pts.length = 220; }
    else last.copy(this.head);
    if (heading) this.heading.copy(heading);
    this.place(opacity);
  }
  update(dt: number) {
    if (!this.alive) return;
    const t = this.age += dt, life = this.o.life;
    this.o.fn(t, this.head);
    const op = Math.min(1, t / 0.1) * Math.min(1, Math.max(0, (life - t) / 0.35));
    this.paintHead(this.head, op);
    // scale glints and breath along the body, driven by actual segment positions
    const fx = this.fx;
    if (Math.random() < 0.9) {
      const seg = this.segs[Math.floor(Math.random() * this.n)];
      fx.glow.spawn(seg.position.x, seg.position.y, seg.position.z, (Math.random() - 0.5) * 1.4, Math.random() * 1.2, (Math.random() - 0.5) * 1.4, 0.4 + Math.random() * 0.3, 0.045 * this.scale + 0.02, Math.random() < 0.4 ? 0xe8fff4 : this.col, -0.6, 1.2, { kind: P_EMBER, hdr: 2.2 });
    }
    if (Math.random() < 0.7) fx.glow.spawn(this.head.x, this.head.y, this.head.z, -this.heading.x * 3, -this.heading.y * 3, -this.heading.z * 3, 0.16, 0.06 * this.scale, this.col, 0, 3, { kind: P_STREAK, hdr: 2.6 });
    if (t >= life) this.kill();
  }
  kill() {
    if (!this.alive) return;
    this.alive = false;
    const fx = this.fx;
    for (let i = 0; i < 16; i++) { const seg = this.segs[Math.floor(Math.random() * this.n)]; fx.glow.spawn(seg.position.x, seg.position.y, seg.position.z, (Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 3, 0.5 + Math.random() * 0.4, 0.06 * this.scale + 0.02, this.col, -1, 1.5, { kind: P_EMBER, hdr: 2.3 }); }
    this.group.removeFromParent();
    this.bodyM.dispose(); this.coreM.dispose(); this.whiteM.dispose();
  }
}

/** keeps a fighter's dragons alive/ticking; cleared on reset */
export class DragonSet {
  list: Dragon[] = [];
  constructor(private fx: FX) {}
  spawn(o: DragonOpts) { const d = new Dragon(this.fx, o); this.list.push(d); return d; }
  update(dt: number) { for (let i = this.list.length - 1; i >= 0; i--) { this.list[i].update(dt); if (!this.list[i].alive) this.list.splice(i, 1); } }
  clear() { for (const d of this.list) d.kill(); this.list.length = 0; }
  get count() { return this.list.length; }
}

/** trajectory helpers (all return `fn` closures for DragonOpts) */
export const paths = {
  /** quadratic Bezier between two world points with a sideways swell — mirrors a blade sweep */
  sweep(a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, dur: number) {
    const A = a.clone(), C = c.clone(), B = b.clone();
    return (t: number, out: THREE.Vector3) => { const k = Math.min(1, t / dur), e = 1 - Math.pow(1 - k, 2.2), i = 1 - e; out.set(i * i * A.x + 2 * i * e * C.x + e * e * B.x, i * i * A.y + 2 * i * e * C.y + e * e * B.y, i * i * A.z + 2 * i * e * C.z + e * e * B.z); };
  },
  /** straight flight with a serpentine wobble (the dragon swims through the air) */
  swim(from: THREE.Vector3, dir: THREE.Vector3, speed: number, amp = 0.7, freq = 6) {
    const F = from.clone(), D = dir.clone().normalize(), R = new THREE.Vector3(-D.z, 0, D.x);
    return (t: number, out: THREE.Vector3) => { const w = Math.sin(t * freq) * amp * Math.min(1, t * 3); out.copy(F).addScaledVector(D, speed * t).addScaledVector(R, w); out.y += Math.cos(t * freq * 0.8) * amp * 0.45 * Math.min(1, t * 3); };
  },
  /** rises from the floor in a tightening helix */
  helix(center: THREE.Vector3, r0: number, height: number, turns: number, dur: number, phase = 0) {
    const C = center.clone();
    return (t: number, out: THREE.Vector3) => { const k = Math.min(1, t / dur), a = phase + k * turns * Math.PI * 2, r = r0 * (1 - 0.55 * k); out.set(C.x + Math.cos(a) * r, C.y + 0.2 + height * (1 - Math.pow(1 - k, 1.6)), C.z + Math.sin(a) * r); };
  },
  /** circles a moving anchor — the guardian dragon of the Thanh Long stance */
  orbit(anchor: () => THREE.Vector3, r: number, speed: number, phase = 0, y = 1.0) {
    return (t: number, out: THREE.Vector3) => { const c = anchor(), a = phase + t * speed; out.set(c.x + Math.cos(a) * r, c.y + y + Math.sin(a * 1.7) * 0.55 + 0.3, c.z + Math.sin(a) * r); };
  },
  /** swoops down from the sky onto a point with an S-curve */
  dive(to: THREE.Vector3, height: number, dur: number, yawOff = 0) {
    const T = to.clone();
    return (t: number, out: THREE.Vector3) => { const k = Math.min(1, t / dur), e = k * k * (3 - 2 * k) * 0.35 + k * 0.65, h = height * (1 - Math.pow(e, 1.4)), s = Math.sin(k * 7 + yawOff) * (1 - k) * height * 0.28; out.set(T.x + Math.cos(yawOff) * s, T.y + h, T.z + Math.sin(yawOff) * s); };
  },
};
