import * as THREE from 'three';
import { rockMat, fillerMat, capMat } from './shaders';

/** Deterministic PRNG — keeps cosmetic randomness out of Math.random so the match RNG stream is untouched. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const cl = THREE.MathUtils.clamp;
const sm = (t: number, a: number, b: number) => { const u = cl((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

/** faceted, jittered polyhedron (flat shaded in the fragment shader) */
function rockGeometry(rnd: () => number, detail: number, stretch: [number, number, number]) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const cache = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let k = cache.get(key); if (k === undefined) { k = 0.74 + rnd() * 0.52; cache.set(key, k); }
    pos.setXYZ(i, x * k * stretch[0], y * k * stretch[1], z * k * stretch[2]);
  }
  g.computeBoundingSphere();
  return g;
}

export interface RockEnv {
  t: number; dt: number; moon: THREE.Vector3; moonAng: number;
  /** gravitational pull strength 0..1 and swirl 0..1 */
  pull: number; swirl: number; slotW: number;
  victim: THREE.Vector3 | null; victimR: number;
}

/**
 * Địa Bộc Thiên Tinh — a few hundred rocks torn out of the arena floor.
 * Real (small) physics: central gravity with a soft core, tangential swirl about the vertical axis through the core,
 * drag, a victim collision sphere, a spring toward each rock's slot on the Moon shell and, after the cleave,
 * ballistic flight with floor bounces. One draw call per rock family.
 */
export class RockField {
  readonly group = new THREE.Group();
  readonly mat = rockMat();
  private meshes: THREE.InstancedMesh[] = [];
  readonly n: number;
  private p: Float32Array; private v: Float32Array; private rot: Float32Array; private w: Float32Array; private sc: Float32Array;
  private slot: Float32Array; private slotR: Float32Array; private launch: Float32Array; private burst: Uint8Array; private rest: Float32Array;
  private home: Float32Array;
  private dummy = new THREE.Object3D();
  shrink = 1; hits = 0; lastHit = 0; settled = 0;

  constructor(count: number, seed: number, center: THREE.Vector3, groundR: number, moonR: number, yangDir: THREE.Vector3, tLift: number, lag: number) {
    const rnd = mulberry32(seed);
    this.n = count;
    const per = Math.ceil(count / 2);
    const geos = [rockGeometry(rnd, 0, [1.0, 0.8, 1.15]), rockGeometry(rnd, 1, [1.15, 0.7, 0.95])];
    this.p = new Float32Array(count * 3); this.v = new Float32Array(count * 3); this.rot = new Float32Array(count * 3); this.w = new Float32Array(count * 3);
    this.sc = new Float32Array(count * 3); this.slot = new Float32Array(count * 3); this.slotR = new Float32Array(count); this.launch = new Float32Array(count);
    this.burst = new Uint8Array(count); this.rest = new Float32Array(count); this.home = new Float32Array(count * 3);
    const palette = [0x5b4636, 0x6e5a48, 0x3f3a44, 0x7a6a58, 0x4a3c36, 0x58505e].map(c => new THREE.Color(c));
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let m = 0; m < 2; m++) {
      const mesh = new THREE.InstancedMesh(geos[m], this.mat, per);
      mesh.frustumCulled = false; mesh.renderOrder = 5;
      const info = new Float32Array(per * 2);
      for (let k = 0; k < per; k++) {
        const i = m * per + k; if (i >= count) { mesh.count = k; break; }
        // ground position: annulus, denser near the centre
        const a = rnd() * Math.PI * 2, r = 2.4 + Math.pow(rnd(), 0.8) * (groundR * 1.25 - 2.4);
        const x = center.x + Math.cos(a) * r, z = center.z + Math.sin(a) * r;
        const big = rnd() < 0.28, size = (big ? 1.7 + rnd() * 1.1 : 0.8 + rnd() * 0.95);
        this.p.set([x, 0.15, z], i * 3); this.home.set([x, 0.15, z], i * 3);
        this.sc.set([size * (0.8 + rnd() * 0.5), size * (0.65 + rnd() * 0.5), size * (0.8 + rnd() * 0.5)], i * 3);
        this.rot.set([rnd() * 6.28, rnd() * 6.28, rnd() * 6.28], i * 3);
        this.w.set([(rnd() - 0.5) * 5, (rnd() - 0.5) * 5, (rnd() - 0.5) * 5], i * 3);
        this.launch[i] = tLift + (r / (groundR * 1.25)) * lag + rnd() * 0.35;
        // slot on the Moon: 58% crust, rest in inner layers (Fibonacci sphere for even coverage)
        const f = (i + 0.5) / count, y = 1 - 2 * f, rr = Math.sqrt(1 - y * y), th = i * golden;
        const crust = rnd() < 0.58;
        this.slot.set([Math.cos(th) * rr, y, Math.sin(th) * rr], i * 3);
        this.slotR[i] = crust ? moonR * (0.93 + rnd() * 0.1) : moonR * (0.55 + rnd() * 0.32);
        const side = (Math.cos(a) * yangDir.x + Math.sin(a) * yangDir.z) > 0 ? 0 : 1;
        info[k * 2] = side; info[k * 2 + 1] = rnd();
        const col = palette[Math.floor(rnd() * palette.length)].clone().multiplyScalar(0.8 + rnd() * 0.5);
        mesh.setColorAt(k, col);
      }
      mesh.geometry.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 2));
      this.group.add(mesh); this.meshes.push(mesh);
    }
    this.group.name = 'taiji-rocks';
    this.writeMatrices(0);
  }

  /** fraction of rocks that are currently hanging on the Moon shell */
  step(e: RockEnv) {
    const { dt, t } = e, sub = dt > 1 / 45 ? 2 : 1, h = dt / sub, M = e.moon;
    const cosA = Math.cos(e.moonAng), sinA = Math.sin(e.moonAng);
    const p = this.p, v = this.v;
    for (let s = 0; s < sub; s++) for (let i = 0; i < this.n; i++) {
      if (t < this.launch[i]) continue;
      const k = i * 3;
      if (this.burst[i]) {
        if (this.rest[i] > 0) continue;
        v[k + 1] -= 17 * h; v[k] *= Math.exp(-0.12 * h); v[k + 2] *= Math.exp(-0.12 * h);
        p[k] += v[k] * h; p[k + 1] += v[k + 1] * h; p[k + 2] += v[k + 2] * h;
        this.rot[k] += this.w[k] * h; this.rot[k + 1] += this.w[k + 1] * h; this.rot[k + 2] += this.w[k + 2] * h;
        const floor = this.sc[k + 1] * 0.55;
        if (p[k + 1] < floor) {
          p[k + 1] = floor;
          if (v[k + 1] < -2.5) { v[k + 1] *= -0.32; v[k] *= 0.62; v[k + 2] *= 0.62; this.w[k] *= 0.55; this.w[k + 1] *= 0.55; this.w[k + 2] *= 0.55; }
          else { v[k] *= 0.8; v[k + 1] = 0; v[k + 2] *= 0.8; if (Math.hypot(v[k], v[k + 2]) < 0.4) { this.rest[i] = 1; this.settled++; } }
        }
        continue;
      }
      const dx = M.x - p[k], dy = M.y - p[k + 1], dz = M.z - p[k + 2], d = Math.hypot(dx, dy, dz) + 1e-4;
      const G = (14 + 36 * e.pull) * (d / (d + 6));
      let ax = dx / d * G, ay = dy / d * G, az = dz / d * G;
      // swirl about the vertical axis through the core (spiral) + gentle inward squeeze
      const hx = p[k] - M.x, hz = p[k + 2] - M.z, hr = Math.hypot(hx, hz) + 1e-3, sw = e.swirl * Math.min(1, hr / 3);
      ax += (-hz / hr) * 15 * sw - (hx / hr) * 5 * e.swirl; az += (hx / hr) * 15 * sw - (hz / hr) * 5 * e.swirl;
      ay += 8 * e.swirl * (1 - e.slotW);                                  // updraft in the vortex
      // spring toward the slot on the rotating Moon shell
      const w = e.slotW;
      if (w > 0) {
        const ux = this.slot[k] * this.slotR[i], uy = this.slot[k + 1] * this.slotR[i], uz = this.slot[k + 2] * this.slotR[i];
        const tx = M.x + ux * cosA + uz * sinA, ty = M.y + uy, tz = M.z - ux * sinA + uz * cosA;
        const K = 70 * w;
        ax += (tx - p[k]) * K; ay += (ty - p[k + 1]) * K; az += (tz - p[k + 2]) * K;
      }
      v[k] += ax * h; v[k + 1] += ay * h; v[k + 2] += az * h;
      const damp = Math.exp(-(0.35 + w * 7.5) * h);
      v[k] *= damp; v[k + 1] *= damp; v[k + 2] *= damp;
      // victim collision sphere: rocks crash into the target and are pushed around it
      if (e.victim && w < 0.9) {
        const vx = p[k] - e.victim.x, vy = p[k + 1] - e.victim.y, vz = p[k + 2] - e.victim.z, vd = Math.hypot(vx, vy, vz) + 1e-4, rad = e.victimR + this.sc[k] * 0.5;
        if (vd < rad) {
          const nx = vx / vd, ny = vy / vd, nz = vz / vd, vn = v[k] * nx + v[k + 1] * ny + v[k + 2] * nz;
          if (vn < 0) { v[k] -= 1.5 * vn * nx; v[k + 1] -= 1.5 * vn * ny; v[k + 2] -= 1.5 * vn * nz; if (vn < -6 && t - this.lastHit > 0.07) { this.hits++; this.lastHit = t; } }
          p[k] = e.victim.x + nx * rad; p[k + 1] = e.victim.y + ny * rad; p[k + 2] = e.victim.z + nz * rad;
        }
      }
      p[k] += v[k] * h; p[k + 1] += v[k + 1] * h; p[k + 2] += v[k + 2] * h;
      if (p[k + 1] < 0.1 && w < 0.3) { p[k + 1] = 0.1; if (v[k + 1] < 0) v[k + 1] = 0; }
      const spin = 1 - w;
      this.rot[k] += this.w[k] * h * spin; this.rot[k + 1] += (this.w[k + 1] * spin + 0.9 * w) * h; this.rot[k + 2] += this.w[k + 2] * h * spin;
    }
    this.writeMatrices(t);
  }

  /** The cleave: every rock is flung away from the split plane, outward from the core and upward. */
  explode(axis: THREE.Vector3, M: THREE.Vector3, seed: number) {
    const rnd = mulberry32(seed);
    for (let i = 0; i < this.n; i++) {
      const k = i * 3, ox = this.p[k] - M.x, oy = this.p[k + 1] - M.y, oz = this.p[k + 2] - M.z, d = Math.hypot(ox, oy, oz) + 1e-3;
      const s = ox * axis.x + oy * axis.y + oz * axis.z >= 0 ? 1 : -1;
      const sp = 6 + rnd() * 12, ax = 9 + rnd() * 11;
      this.v[k] = ox / d * sp + axis.x * s * ax + (rnd() - 0.5) * 5;
      this.v[k + 1] = oy / d * sp + axis.y * s * ax + 4 + rnd() * 9;
      this.v[k + 2] = oz / d * sp + axis.z * s * ax + (rnd() - 0.5) * 5;
      this.w[k] = (rnd() - 0.5) * 12; this.w[k + 1] = (rnd() - 0.5) * 12; this.w[k + 2] = (rnd() - 0.5) * 12;
      this.burst[i] = 1; this.rest[i] = 0; this.launch[i] = -1;
    }
  }

  /** mean distance of the hanging rocks to their slot — 0 means the Moon is complete */
  completion(M: THREE.Vector3, ang: number) {
    let near = 0;
    const c = Math.cos(ang), s = Math.sin(ang);
    for (let i = 0; i < this.n; i++) {
      const k = i * 3, ux = this.slot[k] * this.slotR[i], uy = this.slot[k + 1] * this.slotR[i], uz = this.slot[k + 2] * this.slotR[i];
      const d = Math.hypot(this.p[k] - (M.x + ux * c + uz * s), this.p[k + 1] - (M.y + uy), this.p[k + 2] - (M.z - ux * s + uz * c));
      if (d < 1.5) near++;
    }
    return near / this.n;
  }

  private writeMatrices(t: number) {
    const per = Math.ceil(this.n / 2), d = this.dummy;
    for (let m = 0; m < this.meshes.length; m++) {
      const mesh = this.meshes[m];
      for (let k = 0; k < mesh.count; k++) {
        const i = m * per + k, j = i * 3;
        const emerge = this.burst[i] ? 1 : sm(t, this.launch[i] - 0.45, this.launch[i] - 0.02);
        const s = emerge * this.shrink;
        if (s <= 0.001) { d.position.set(0, -50, 0); d.scale.setScalar(0.0001); }
        else {
          const rise = this.burst[i] ? 0 : (1 - emerge) * -0.6;
          const jit = (!this.burst[i] && t < this.launch[i]) ? Math.sin(t * 61 + i) * 0.06 : 0;
          d.position.set(this.p[j] + jit, this.p[j + 1] + rise, this.p[j + 2] - jit);
          d.scale.set(this.sc[j] * s, this.sc[j + 1] * s, this.sc[j + 2] * s);
        }
        d.rotation.set(this.rot[j], this.rot[j + 1], this.rot[j + 2]);
        d.updateMatrix(); mesh.setMatrixAt(k, d.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    this.group.removeFromParent();
    for (const m of this.meshes) { m.geometry.dispose(); m.dispose(); }
    this.mat.dispose();
  }
}

/** The solid heart of the Moon: two cracked hemispheres with glowing cut faces that part when the Moon is cleaved. */
export class MoonCore {
  readonly group = new THREE.Group();
  readonly halves: THREE.Group[] = [];
  readonly mats: THREE.ShaderMaterial[] = [];
  private caps: THREE.ShaderMaterial[] = [];
  private geo: THREE.SphereGeometry; private capGeo: THREE.CircleGeometry;
  constructor(readonly radius: number, readonly axis: THREE.Vector3) {
    this.geo = new THREE.SphereGeometry(radius, 28, 18); this.capGeo = new THREE.CircleGeometry(radius * 1.0, 40);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
    for (const side of [-1, 1]) {
      const g = new THREE.Group(), mat = fillerMat(side, axis), cap = capMat(side);
      const sphere = new THREE.Mesh(this.geo, mat); sphere.frustumCulled = false; sphere.renderOrder = 4;
      const disc = new THREE.Mesh(this.capGeo, cap); disc.quaternion.copy(q); disc.renderOrder = 6; disc.frustumCulled = false;
      g.add(sphere, disc); this.group.add(g); this.halves.push(g); this.mats.push(mat); this.caps.push(cap);
    }
    this.group.name = 'taiji-moon-core';
  }
  update(center: THREE.Vector3, off: number, glow: number, seam: number, cap: number, fade: number, scale = 1) {
    this.halves.forEach((h, i) => {
      const side = i === 0 ? -1 : 1;
      h.position.copy(center).addScaledVector(this.axis, side * off); h.scale.setScalar(scale);
      this.mats[i].uniforms.uGlow.value = glow; this.mats[i].uniforms.uSeamA.value = seam; this.mats[i].uniforms.uFade.value = fade;
      this.caps[i].uniforms.uA.value = cap * fade;
    });
  }
  dispose() {
    this.group.removeFromParent(); this.geo.dispose(); this.capGeo.dispose();
    this.mats.forEach(m => m.dispose()); this.caps.forEach(m => m.dispose());
  }
}
