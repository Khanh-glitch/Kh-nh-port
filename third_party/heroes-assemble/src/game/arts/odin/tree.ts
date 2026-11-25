import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE, PAL, V3, bodyMat, glow, C, rnd, clamp } from './kit';

/** TubeGeometry with a linear radius taper; uv.x runs along the length so shaders can grow it. */
export function taperedTube(curve: THREE.Curve<V3>, ts: number, rs: number, r0: number, r1: number) {
  const g = new THREE.TubeGeometry(curve, ts, 1, rs, false), pos = g.attributes.position as THREE.BufferAttribute, c = new V3(), v = new V3();
  for (let i = 0; i <= ts; i++) {
    curve.getPointAt(i / ts, c); const k = r0 + (r1 - r0) * (i / ts);
    for (let j = 0; j <= rs; j++) { const idx = i * (rs + 1) + j; v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(k).add(c); pos.setXYZ(idx, v.x, v.y, v.z); }
  }
  return g;
}

export const REALMS = [
  { n: 'Asgard', c: 0xffd36b }, { n: 'Vanaheim', c: 0x6ee86f }, { n: 'Álfheim', c: 0xf2fbff }, { n: 'Midgard', c: 0x4aa3ff }, { n: 'Jötunheim', c: 0x9ad8ff },
  { n: 'Svartálfaheimr', c: 0xb36bff }, { n: 'Múspellsheimr', c: 0xff5a20 }, { n: 'Niflheim', c: 0x7fe8ff }, { n: 'Helheim', c: 0x8fffd0 },
];

// ---------------------------------------------------------------------------------------------
// Yggdrasil — the World Tree, rising out of the mist as a spectral, vein-lit colossus
// ---------------------------------------------------------------------------------------------
export class Yggdrasil {
  readonly group = new THREE.Group(); readonly mats: THREE.ShaderMaterial[] = [];
  readonly orbs: { mesh: THREE.Mesh; ring: THREE.Mesh; home: V3; col: number }[] = [];
  readonly branchMats: THREE.ShaderMaterial[] = []; leaves: THREE.InstancedMesh; readonly tips: V3[] = []; trunkTop = 44;
  private leafBase: THREE.Matrix4[] = [];
  constructor(time: THREE.IUniform) {
    const bark = () => { const m = bodyMat(time, { base: 0x2c2420, rim: PAL.aur, rimPow: 2.8, vein: PAL.aur, veinFreq: 7, rise: true }); this.mats.push(m); return m; };
    const trunkG = new THREE.CylinderGeometry(3.4, 6.4, 44, 11, 24, true); trunkG.translate(0, 22, 0);
    const tp = trunkG.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tp.count; i++) {
      let x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i); const a = Math.atan2(z, x), r = Math.hypot(x, z);
      const k = (1 + 0.15 * Math.sin(a * 5 + y * 0.17) + 0.09 * Math.sin(a * 9 - y * 0.3)) * (1 + 0.95 * Math.exp(-y / 3.6));
      const tw = y * 0.018; const nx = Math.cos(a + tw) * r * k, nz = Math.sin(a + tw) * r * k; x = nx; z = nz; tp.setXYZ(i, x, y, z);
    }
    this.group.add(new THREE.Mesh(trunkG, bark()));
    // buttress roots flaring into the black water
    const rootParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + 0.2, p = (r: number, y: number, da = 0) => new V3(Math.cos(a + da) * r, y, Math.sin(a + da) * r);
      rootParts.push(taperedTube(new THREE.CatmullRomCurve3([p(4.2, 5), p(8, 2.2, 0.12), p(13, 0.9, 0.3), p(18, 0.2, 0.25), p(23, -0.7, 0.45)]), 26, 6, 1.9, 0.25));
    }
    this.group.add(new THREE.Mesh(mergeGeometries(rootParts)!, bark()));
    rootParts.forEach(p => p.dispose());
    // nine great boughs — one per realm — with sub-branches and a ghost canopy
    const leafG = new THREE.IcosahedronGeometry(1, 0);
    const leafMat = bodyMat(time, { base: 0x38e8a8, rim: PAL.ice, rimPow: 2.2, ghost: true, alpha: 0.72, side: THREE.DoubleSide, rise: true }); this.mats.push(leafMat);
    const leafPos: { p: V3; s: number; c: THREE.Color }[] = [];
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * Math.PI * 2 + 0.35, y0 = 26 + (k % 3) * 5, R = (r: number) => new V3(Math.cos(a) * r, 0, Math.sin(a) * r);
      const pts = [R(2.5).setY(y0), R(9).setY(y0 + 9), R(19).setY(y0 + 15 + (k % 2) * 5), R(30).setY(y0 + 13 + (k % 3) * 2), R(37).setY(y0 + 6 + (k % 2) * 4)];
      const curve = new THREE.CatmullRomCurve3(pts), bm = bodyMat(time, { base: 0x2c2420, rim: PAL.aur, rimPow: 2.8, vein: PAL.aur, veinFreq: 9, rise: true, tube: true });
      this.mats.push(bm); this.branchMats.push(bm);
      this.group.add(new THREE.Mesh(taperedTube(curve, 40, 5, 1.5, 0.22), bm)); this.tips.push(pts[4].clone());
      for (const u of [0.42, 0.72]) {
        const o = curve.getPointAt(u), d = curve.getTangentAt(u).clone(); d.applyAxisAngle(new V3(0, 1, 0), (u < 0.5 ? 0.7 : -0.7)); d.y += 0.3; d.normalize();
        const sub = new THREE.CatmullRomCurve3([o, o.clone().addScaledVector(d, 5).add(new V3(0, 2, 0)), o.clone().addScaledVector(d, 11).add(new V3(0, 1, 0)), o.clone().addScaledVector(d, 16).add(new V3(0, -2, 0))]);
        const sm = bodyMat(time, { base: 0x2c2420, rim: PAL.aur, rimPow: 2.8, vein: PAL.aur, veinFreq: 6, rise: true, tube: true }); this.mats.push(sm); this.branchMats.push(sm);
        this.group.add(new THREE.Mesh(taperedTube(sub, 22, 5, 0.7, 0.12), sm));
        for (let q = 0; q < 6; q++) leafPos.push({ p: sub.getPointAt(0.35 + q * 0.12).add(new V3(rnd(-2, 2), rnd(-0.5, 2.5), rnd(-2, 2))), s: rnd(1.5, 3.3), c: new THREE.Color().setHSL(rnd(0.38, 0.5), 0.8, rnd(0.45, 0.65)) });
      }
      for (let q = 0; q < 10; q++) leafPos.push({ p: curve.getPointAt(0.45 + q * 0.055).add(new V3(rnd(-3, 3), rnd(0, 3), rnd(-3, 3))), s: rnd(1.8, 3.8), c: new THREE.Color().setHSL(rnd(0.36, 0.52), 0.8, rnd(0.45, 0.65)) });
      // the realm itself, hung at the bough tip
      const realm = REALMS[k], orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), glow(realm.c, 1.8));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.07, 4, 24), glow(realm.c, 1.4, true)); orb.position.copy(pts[4]).add(new V3(0, -2.5, 0)); ring.position.copy(orb.position);
      this.group.add(orb, ring); this.orbs.push({ mesh: orb, ring, home: orb.position.clone(), col: realm.c });
    }
    this.leaves = new THREE.InstancedMesh(leafG, leafMat, leafPos.length); this.leaves.frustumCulled = false;
    const m = new THREE.Matrix4();
    leafPos.forEach((l, i) => { m.compose(l.p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6))), new V3(l.s, l.s * 0.7, l.s)); this.leaves.setMatrixAt(i, m); this.leaves.setColorAt(i, l.c); this.leafBase.push(m.clone()); });
    this.group.add(this.leaves);
  }
  setRise(h: number) { for (const m of this.mats) m.uniforms.uRise.value = h; }
  setGrow(g: number) { this.branchMats.forEach((m, i) => { m.uniforms.uGrow.value = clamp(g * 1.4 - (i % 9) * 0.03, 0, 1); }); }
  setAlpha(a: number) { for (const m of this.mats) m.uniforms.uAlpha.value = a; }
}

// ---------------------------------------------------------------------------------------------
// Roots of Yggdrasil that burst from the black water and spiral up the captive
// ---------------------------------------------------------------------------------------------
export class Binding {
  readonly group = new THREE.Group(); readonly roots: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; delay: number; speed: number }[] = [];
  constructor(time: THREE.IUniform, center: V3, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + rnd(-0.2, 0.2), R0 = rnd(9, 13), turns = rnd(1.4, 2.0), dir = i % 2 ? 1 : -1, pts: V3[] = [];
      pts.push(new V3(Math.cos(a) * R0, -0.4, Math.sin(a) * R0), new V3(Math.cos(a + 0.35 * dir) * (R0 * 0.62), 0.6 + rnd(0, 0.6), Math.sin(a + 0.35 * dir) * (R0 * 0.62)));
      const N = 14;
      for (let k = 0; k <= N; k++) { const u = k / N, ang = a + 0.8 * dir + u * turns * Math.PI * 2 * dir, r = 2.6 - u * 1.7 + Math.sin(u * 9 + i) * 0.12, y = 0.3 + u * (3.6 + (i % 3) * 0.5); pts.push(new V3(Math.cos(ang) * r, y, Math.sin(ang) * r)); }
      const mat = bodyMat(time, { base: 0x2a211c, rim: PAL.aur, rimPow: 2.4, vein: PAL.aur, veinFreq: 10, tube: true }); mat.uniforms.uGrow.value = 0;
      const mesh = new THREE.Mesh(taperedTube(new THREE.CatmullRomCurve3(pts.map(p => p.add(new V3(0, 0, 0)))), 90, 6, 0.42, 0.09), mat);
      mesh.position.copy(center).setY(0); this.group.add(mesh); this.roots.push({ mesh, mat, delay: i * 0.07, speed: rnd(0.9, 1.2) });
    }
  }
  grow(k: number) { for (const r of this.roots) r.mat.uniforms.uGrow.value = clamp((k - r.delay) * r.speed * 1.5, 0, 1); }
  /** clench: roots pull tighter (scale about the axis) */
  clench(k: number) { for (const r of this.roots) { r.mesh.scale.set(1 - 0.12 * k, 1, 1 - 0.12 * k); } }
}

// ---------------------------------------------------------------------------------------------
// The eighteen charms of the Hávamál (Ljóðatal), cut as Elder Futhark runes: blood-and-fire grooves, carved stroke by stroke
// ---------------------------------------------------------------------------------------------
const P = (...xy: number[]) => { const o: [number, number][] = []; for (let i = 0; i < xy.length; i += 2) o.push([xy[i], xy[i + 1]]); return o; };
export const RUNES: { name: string; strokes: [number, number][][] }[] = [
  { name: 'ᚠ Fehu', strokes: [P(0, -1, 0, 1), P(0, 0.35, 0.5, 0.9), P(0, -0.2, 0.5, 0.35)] },
  { name: 'ᚢ Uruz', strokes: [P(-0.45, -1, -0.45, 1, 0.45, 0.2, 0.45, -1)] },
  { name: 'ᚦ Thurisaz', strokes: [P(-0.3, -1, -0.3, 1), P(-0.3, 0.6, 0.42, 0.1, -0.3, -0.4)] },
  { name: 'ᚨ Ansuz', strokes: [P(-0.3, -1, -0.3, 1, 0.42, 0.5), P(-0.3, 0.3, 0.42, -0.2)] },
  { name: 'ᚱ Raidho', strokes: [P(-0.35, -1, -0.35, 1, 0.35, 0.55, -0.35, 0.05, 0.4, -1)] },
  { name: 'ᚲ Kenaz', strokes: [P(0.4, 0.65, -0.3, 0, 0.4, -0.65)] },
  { name: 'ᚷ Gebo', strokes: [P(-0.45, 1, 0.45, -1), P(0.45, 1, -0.45, -1)] },
  { name: 'ᚹ Wunjo', strokes: [P(-0.3, -1, -0.3, 1, 0.4, 0.5, -0.3, 0)] },
  { name: 'ᚺ Hagalaz', strokes: [P(-0.35, -1, -0.35, 1), P(0.35, -1, 0.35, 1), P(-0.35, 0.3, 0.35, -0.3)] },
  { name: 'ᚾ Nauthiz', strokes: [P(0, -1, 0, 1), P(-0.4, 0.4, 0.4, -0.2)] },
  { name: 'ᛁ Isa', strokes: [P(0, -1, 0, 1)] },
  { name: 'ᛃ Jera', strokes: [P(0.05, 1, -0.45, 0.4, 0.05, -0.2), P(-0.05, 0.2, 0.45, -0.4, -0.05, -1)] },
  { name: 'ᛇ Eihwaz', strokes: [P(0.4, 0.7, 0, 1, 0, -1, -0.4, -0.7)] },
  { name: 'ᛈ Perthro', strokes: [P(-0.4, 0.9, 0.35, 0.5, -0.4, 0.1), P(-0.4, 0.1, 0.35, -0.5, -0.4, -0.9)] },
  { name: 'ᛉ Algiz', strokes: [P(0, -1, 0, 1), P(-0.45, 0.9, 0, 0.1), P(0.45, 0.9, 0, 0.1)] },
  { name: 'ᛊ Sowilo', strokes: [P(0.3, 1, -0.3, 0.35, 0.3, -0.3, -0.3, -1)] },
  { name: 'ᛏ Tiwaz', strokes: [P(0, -1, 0, 1), P(-0.4, 0.5, 0, 1, 0.4, 0.5)] },
  { name: 'ᛒ Berkano', strokes: [P(-0.3, -1, -0.3, 1, 0.35, 0.5, -0.3, 0.05, 0.4, -0.5, -0.3, -1)] },
];

function runeGeometry(strokes: [number, number][][], th: number, depth: number) {
  let total = 0; for (const s of strokes) for (let i = 1; i < s.length; i++) total += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
  const parts: THREE.BufferGeometry[] = []; let acc = 0;
  for (const s of strokes) for (let i = 1; i < s.length; i++) {
    const [x0, y0] = s[i - 1], [x1, y1] = s[i], dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    const g = new THREE.BoxGeometry(th, len + th * 0.7, depth), pos = g.attributes.position, u = new Float32Array(pos.count);
    for (let k = 0; k < pos.count; k++) u[k] = (acc + (clamp(pos.getY(k) / len + 0.5, 0, 1)) * len) / total;
    g.setAttribute('aU', new THREE.BufferAttribute(u, 1));
    g.applyMatrix4(new THREE.Matrix4().compose(new V3((x0 + x1) / 2, (y0 + y1) / 2, 0), new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), Math.atan2(-dx, dy)), new V3(1, 1, 1)));
    parts.push(g); acc += len;
  }
  const geo = mergeGeometries(parts)!; parts.forEach(p => p.dispose()); return { geo, total };
}
const RUNE_VS = `attribute float aU; varying float vU; varying vec3 vW; void main(){ vU=aU; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;

export class Rune {
  readonly group = new THREE.Group(); readonly core: THREE.ShaderMaterial; readonly rim: THREE.ShaderMaterial; carve = 0; flashT = 0;
  readonly pts: { p: [number, number]; u: number }[] = []; vel = new V3(); spin = new V3(); shattered = false; baseScale = 1.9;
  constructor(time: THREE.IUniform, public idx: number) {
    const def = RUNES[idx], ph = Math.random() * 6;
    const core = runeGeometry(def.strokes, 0.17, 0.2), rim = runeGeometry(def.strokes, 0.3, 0.13);
    this.core = new THREE.ShaderMaterial({ vertexShader: RUNE_VS, uniforms: { uT: time, uCarve: { value: 0 }, uGlow: { value: 0 }, uPh: { value: ph } }, fog: false,
      fragmentShader: NOISE + `uniform float uT, uCarve, uGlow, uPh; varying float vU; varying vec3 vW;
        void main(){ if (vU > uCarve) discard;
          float fr = clamp(1.0 - (uCarve - vU)*6.0, 0.0, 1.0);
          float fl = fbm(vec2(vU*16.0 - uT*2.6 + uPh, vW.y*1.5 + uT));
          vec3 blood = vec3(0.9,0.06,0.03), gold = vec3(1.55,0.95,0.18), white = vec3(1.7,1.55,1.15);
          vec3 c = mix(blood, gold, band(clamp(fl*1.2 + uGlow*0.55, 0.0, 1.0), 4.0));
          c = mix(c, white, step(0.5, fr)*fr);
          gl_FragColor = vec4(c*(0.92+0.25*sin(uT*5.0+uPh)), 1.0); }` });
    this.rim = new THREE.ShaderMaterial({ vertexShader: RUNE_VS, uniforms: { uT: time, uCarve: this.core.uniforms.uCarve, uPh: { value: ph } }, fog: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2,
      fragmentShader: NOISE + `uniform float uT, uCarve, uPh; varying float vU; varying vec3 vW;
        void main(){ if (vU > uCarve + 0.015) discard; float fl = fbm(vec2(vU*10.0 + uPh, vW.y*2.0 - uT*0.8));
          gl_FragColor = vec4(vec3(0.02,0.012,0.02) + vec3(0.5,0.03,0.015)*band(fl,3.0)*0.55, 1.0); }` });
    this.group.add(new THREE.Mesh(rim.geo, this.rim), new THREE.Mesh(core.geo, this.core));
    // polyline param → local point (for the spear tip tracing the stroke)
    let total = 0; for (const s of def.strokes) for (let i = 1; i < s.length; i++) total += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    let acc = 0; for (const s of def.strokes) for (let i = 0; i < s.length; i++) { if (i > 0) acc += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); this.pts.push({ p: s[i], u: acc / total }); }
  }
  /** local tip position at carve progress u (0..1) */
  tipLocal(u: number, out: V3) {
    let a = this.pts[0], b = this.pts[this.pts.length - 1];
    for (let i = 1; i < this.pts.length; i++) if (this.pts[i].u >= u) { a = this.pts[i - 1]; b = this.pts[i]; break; }
    const k = b.u - a.u > 1e-5 ? clamp((u - a.u) / (b.u - a.u), 0, 1) : 1;
    return out.set(a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, 0);
  }
  setCarve(u: number) { this.carve = u; this.core.uniforms.uCarve.value = u; }
}
