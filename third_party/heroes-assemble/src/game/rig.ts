import * as THREE from 'three';

export const JOINTS = [
  'hips', 'spine', 'chest', 'neck', 'head',
  'armL', 'elbowL', 'handL', 'armR', 'elbowR', 'handR',
  'thighL', 'kneeL', 'footL', 'thighR', 'kneeR', 'footR',
] as const;
export type Joint = (typeof JOINTS)[number];
export type V3 = [number, number, number];
export type Pose = { [K in Joint]?: V3 } & { P?: V3 };
export const JI: Record<Joint, number> = Object.fromEntries(JOINTS.map((j, i) => [j, i])) as Record<Joint, number>;

const _e = new THREE.Euler();
export function eulerQ(v: V3 | undefined, out: THREE.Quaternion) {
  if (!v) return out.identity();
  _e.set(v[0], v[1], v[2], 'XYZ');
  return out.setFromEuler(_e);
}

// ---------- quaternion pose cache ----------
export interface QPose { q: THREE.Quaternion[]; p: THREE.Vector3 }
const qcache = new WeakMap<Pose, QPose>();
export function qpose(p: Pose): QPose {
  let c = qcache.get(p);
  if (!c) {
    c = { q: JOINTS.map((j) => eulerQ(p[j], new THREE.Quaternion())), p: new THREE.Vector3(...(p.P || [0, 0, 0])) };
    qcache.set(p, c);
  }
  return c;
}

export type Ease = (t: number) => number;
export const ease = {
  lin: (t: number) => t,
  out: (t: number) => 1 - (1 - t) * (1 - t),
  out3: (t: number) => 1 - Math.pow(1 - t, 3),
  inOut: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  in: (t: number) => t * t,
};

/** Sample keyframed poses at time t into target arrays */
export function samplePose(keys: [number, Pose][], t: number, outQ: THREE.Quaternion[], outP: THREE.Vector3) {
  if (t <= keys[0][0] || keys.length === 1) {
    const a = qpose(keys[0][1]);
    for (let i = 0; i < outQ.length; i++) outQ[i].copy(a.q[i]);
    outP.copy(a.p);
    return;
  }
  for (let k = 0; k < keys.length - 1; k++) {
    const [t0, p0] = keys[k];
    const [t1, p1] = keys[k + 1];
    if (t <= t1) {
      const f = ease.out3(Math.min(1, (t - t0) / Math.max(0.0001, t1 - t0)));
      const a = qpose(p0), b = qpose(p1);
      for (let i = 0; i < outQ.length; i++) outQ[i].slerpQuaternions(a.q[i], b.q[i], f);
      outP.lerpVectors(a.p, b.p, f);
      return;
    }
  }
  const z = qpose(keys[keys.length - 1][1]);
  for (let i = 0; i < outQ.length; i++) outQ[i].copy(z.q[i]);
  outP.copy(z.p);
}

// ---------- materials ----------
let gradTex: THREE.DataTexture | null = null;
export function toonGrad() {
  if (!gradTex) {
    const d = new Uint8Array([70, 70, 70, 255, 165, 165, 165, 255, 255, 255, 255, 255]);
    gradTex = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
    gradTex.minFilter = THREE.NearestFilter;
    gradTex.magFilter = THREE.NearestFilter;
    gradTex.needsUpdate = true;
  }
  return gradTex;
}
const matCache = new Map<string, THREE.MeshToonMaterial>();
export function toon(color: number, emissive = 0, unique = false): THREE.MeshToonMaterial {
  const key = color + '_' + emissive;
  if (!unique && matCache.has(key)) return matCache.get(key)!;
  const m = new THREE.MeshToonMaterial({ color, gradientMap: toonGrad(), emissive });
  if (!unique) matCache.set(key, m);
  return m;
}

const boxGeoCache = new Map<string, THREE.BoxGeometry>();
export function box(
  parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material,
  x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0,
): THREE.Mesh {
  const k = `${w}_${h}_${d}`;
  let g = boxGeoCache.get(k);
  if (!g) { g = new THREE.BoxGeometry(w, h, d); boxGeoCache.set(k, g); }
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ---------- Rig ----------
export class Rig {
  root = new THREE.Group();
  body = new THREE.Group();
  j = {} as Record<Joint, THREE.Group>;
  list: THREE.Group[] = [];
  tq: THREE.Quaternion[] = JOINTS.map(() => new THREE.Quaternion());
  hipBase = new THREE.Vector3(0, 1.03, 0);
  hipT = new THREE.Vector3();
  gripL = new THREE.Group();
  gripR = new THREE.Group();
  mouth = new THREE.Group();

  constructor() {
    this.root.add(this.body);
    const mk = (name: Joint, parent: THREE.Object3D, x: number, y: number, z: number) => {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(x, y, z);
      parent.add(g);
      this.j[name] = g;
      return g;
    };
    const hips = mk('hips', this.body, 0, 1.03, 0);
    const spine = mk('spine', hips, 0, 0.1, 0);
    const chest = mk('chest', spine, 0, 0.24, 0);
    const neck = mk('neck', chest, 0, 0.32, 0);
    mk('head', neck, 0, 0.07, 0);
    const aL = mk('armL', chest, 0.27, 0.27, 0);
    const eL = mk('elbowL', aL, 0, -0.3, 0);
    const hL = mk('handL', eL, 0, -0.27, 0);
    const aR = mk('armR', chest, -0.27, 0.27, 0);
    const eR = mk('elbowR', aR, 0, -0.3, 0);
    const hR = mk('handR', eR, 0, -0.27, 0);
    const tL = mk('thighL', hips, 0.11, -0.06, 0);
    const kL = mk('kneeL', tL, 0, -0.45, 0);
    mk('footL', kL, 0, -0.43, 0);
    const tR = mk('thighR', hips, -0.11, -0.06, 0);
    const kR = mk('kneeR', tR, 0, -0.45, 0);
    mk('footR', kR, 0, -0.43, 0);
    this.gripL.position.set(0, -0.08, 0);
    this.gripR.position.set(0, -0.08, 0);
    hL.add(this.gripL);
    hR.add(this.gripR);
    this.mouth.position.set(0, 0.07, 0.15);
    this.j.head.add(this.mouth);
    this.list = JOINTS.map((n) => this.j[n]);
  }

  /** Blend joints toward target quaternions */
  update(dt: number, rate: number, skipArms = false) {
    const k = 1 - Math.exp(-rate * dt);
    for (let i = 0; i < this.list.length; i++) {
      if (skipArms && i >= 5 && i <= 10) continue;
      this.list[i].quaternion.slerp(this.tq[i], k);
    }
    const hp = this.j.hips.position;
    hp.x += (this.hipBase.x + this.hipT.x - hp.x) * k;
    hp.y += (this.hipBase.y + this.hipT.y - hp.y) * k;
    hp.z += (this.hipBase.z + this.hipT.z - hp.z) * k;
  }

  setTarget(p: Pose) {
    const q = qpose(p);
    for (let i = 0; i < this.tq.length; i++) this.tq[i].copy(q.q[i]);
    this.hipT.copy(q.p);
  }

  snap() {
    for (let i = 0; i < this.list.length; i++) this.list[i].quaternion.copy(this.tq[i]);
    this.j.hips.position.copy(this.hipBase).add(this.hipT);
  }
}

// ---------- Arc IK for sword slashes ----------
export interface ArcDef {
  hand: 'R' | 'L';
  t0: number; t1: number;
  a0: number; a1: number;   // degrees in plane
  roll: number;             // radians, plane roll about forward axis
  yaw?: number;             // radians, plane yaw
  pitch?: number;           // radians, tilt plane down(+)/up(-)
  hold?: number;
  wrist?: number;
}
const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3();
const _x = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0), _xAxis = new THREE.Vector3(1, 0, 0);

export function arcBasis(roll: number, yaw = 0, pitch = 0, u = new THREE.Vector3(), v = new THREE.Vector3()) {
  u.set(0, 0, 1);
  v.set(Math.cos(roll), Math.sin(roll), 0);
  if (pitch) { u.applyAxisAngle(_xAxis, pitch); v.applyAxisAngle(_xAxis, pitch); }
  if (yaw) { u.applyAxisAngle(_yAxis, yaw); v.applyAxisAngle(_yAxis, yaw); }
  return [u, v] as const;
}

/** Compute arm local quaternion so the arm points along arc direction at angle theta (deg) */
export function arcArmQuat(rig: Rig, arc: ArcDef, thetaDeg: number, out: THREE.Quaternion) {
  arcBasis(arc.roll, arc.yaw || 0, arc.pitch || 0, _u, _v);
  const th = (thetaDeg * Math.PI) / 180;
  const s = Math.sign(arc.a1 - arc.a0) || 1;
  _d.copy(_u).multiplyScalar(Math.cos(th)).addScaledVector(_v, Math.sin(th)).normalize();
  _t.copy(_u).multiplyScalar(-Math.sin(th)).addScaledVector(_v, Math.cos(th)).multiplyScalar(s);
  // arm local -Y = d ; local Z = t (orthogonalized)
  const yA = _d.clone().negate();
  _t.addScaledVector(yA, -_t.dot(yA)).normalize();
  _x.crossVectors(yA, _t).normalize();
  _m.makeBasis(_x, yA, _t);
  _q.setFromRotationMatrix(_m); // in root(body) space
  // convert to chest-local
  rig.j.chest.updateWorldMatrix(true, false);
  rig.j.chest.getWorldQuaternion(_q2);
  const rootQ = rig.root.quaternion;
  out.copy(_q2).invert().multiply(rootQ).multiply(_q);
  return out;
}
