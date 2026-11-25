import * as THREE from 'three';
import type { ArtScene } from './director';
import { GLSL, V, reg, env, easeOut3 } from './norseVfx';

/** Norse props & creatures: voxel weapons, Yggdrasil (roots / burning canopy), Huginn-Muninn, Valhalla host, Sleipnir. */
type V3 = THREE.Vector3;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const col = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
type M = THREE.Material;
const box = (w: number, h: number, d: number, m: M, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };

// ------------------------------------------------------------------ weapons (local +Z = business end)
export const weapons = {
  /** head across X, handle trailing on −Z */
  mjolnir(m: THREE.MeshStandardMaterial, gl: THREE.MeshBasicMaterial, k = 1) {
    const g = new THREE.Group();
    g.add(box(1.15 * k, 0.62 * k, 0.66 * k, m)); g.add(box(1.2 * k, 0.08 * k, 0.7 * k, gl, 0, 0.28 * k, 0)); g.add(box(1.2 * k, 0.08 * k, 0.7 * k, gl, 0, -0.28 * k, 0));
    g.add(box(0.34 * k, 0.34 * k, 0.7 * k, gl, 0, 0, 0)); g.add(box(0.14 * k, 0.14 * k, 1.5 * k, m, 0, 0, -1.05 * k));
    for (let i = 0; i < 4; i++) g.add(box(0.19 * k, 0.19 * k, 0.07 * k, gl, 0, 0, (-0.6 - i * 0.28) * k));
    g.add(box(0.26 * k, 0.26 * k, 0.16 * k, m, 0, 0, -1.85 * k));
    return g;
  },
  stormbreaker(m: THREE.MeshStandardMaterial, gl: THREE.MeshBasicMaterial, k = 1) {
    const g = new THREE.Group();
    g.add(box(0.12 * k, 0.12 * k, 2.4 * k, m, 0, 0, 0)); for (let i = 0; i < 5; i++) g.add(box(0.17 * k, 0.17 * k, 0.07 * k, gl, 0, 0, (-0.8 + i * 0.28) * k));
    g.add(box(0.4 * k, 0.4 * k, 0.5 * k, m, 0, 0, 1.0 * k));
    for (const sx of [-1, 1]) {
      g.add(box(0.7 * k, 0.1 * k, 0.55 * k, m, sx * 0.55 * k, 0, 1.0 * k)); g.add(box(0.42 * k, 0.12 * k, 0.95 * k, m, sx * 1.0 * k, 0, 1.0 * k));
      g.add(box(0.34 * k, 0.12 * k, 1.35 * k, m, sx * 1.3 * k, 0, 1.02 * k)); g.add(box(0.07 * k, 0.15 * k, 1.5 * k, gl, sx * 1.5 * k, 0, 1.02 * k));
      g.add(box(0.5 * k, 0.04 * k, 0.12 * k, gl, sx * 0.9 * k, 0.07 * k, 1.0 * k));
    }
    g.add(box(0.16 * k, 0.16 * k, 0.7 * k, m, 0, 0, 1.55 * k)); g.add(box(0.1 * k, 0.1 * k, 0.3 * k, gl, 0, 0, 1.95 * k)); g.add(box(0.22 * k, 0.22 * k, 0.3 * k, m, 0, 0, -1.3 * k));
    return g;
  },
  gungnir(m: THREE.MeshStandardMaterial, gl: THREE.MeshBasicMaterial, k = 1) {
    const g = new THREE.Group();
    g.add(box(0.1 * k, 0.1 * k, 4.2 * k, m));
    for (let i = 0; i < 9; i++) g.add(box(0.15 * k, 0.15 * k, 0.07 * k, gl, 0, 0, (-1.8 + i * 0.3) * k));
    g.add(box(0.2 * k, 0.2 * k, 0.12 * k, gl, 0, 0, 0.9 * k));
    g.add(box(0.34 * k, 0.07 * k, 1.0 * k, m, 0, 0, 2.5 * k)); g.add(box(0.07 * k, 0.34 * k, 1.0 * k, m, 0, 0, 2.5 * k));
    g.add(box(0.12 * k, 0.12 * k, 0.9 * k, gl, 0, 0, 2.55 * k)); g.add(box(0.14 * k, 0.14 * k, 0.4 * k, gl, 0, 0, 3.15 * k));
    return g;
  },
  scepter(m: THREE.MeshStandardMaterial, gl: THREE.MeshBasicMaterial, k = 1) {
    const g = new THREE.Group();
    g.add(box(0.1 * k, 0.1 * k, 2.4 * k, m)); g.add(box(0.2 * k, 0.2 * k, 0.5 * k, m, 0, 0, 1.2 * k));
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * k, 0), gl); c.scale.set(0.8, 0.8, 1.6); c.position.z = 1.75 * k; g.add(c);
    for (const sx of [-1, 1]) { g.add(box(0.07 * k, 0.07 * k, 0.8 * k, m, sx * 0.2 * k, 0, 1.55 * k)); g.add(box(0.07 * k, 0.07 * k, 0.5 * k, m, sx * 0.3 * k, 0.1 * k, 1.9 * k)); }
    return g;
  },
};

// ------------------------------------------------------------------ Yggdrasil
export interface TreeCtl { grow: number; glow: number; fire: number }
function barkMat(s: ArtScene, c1: number, ctl: TreeCtl, delay: number) {
  return new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uT, uGrow, uGlow, uFire; uniform vec3 uC1;\n${GLSL}
      void main(){ if(vUv.x>uGrow) discard; vec2 q=floor(vec2(vUv.x*40.0,vUv.y*10.0))/vec2(40.0,10.0); float n=fbm(q*vec2(1.5,3.0));
        vec3 bark=mix(vec3(0.07,0.04,0.03),vec3(0.24,0.14,0.08),band(n,3.0)); float L=0.35+0.65*max(0.0,dot(vN,normalize(vec3(0.3,0.8,0.4)))); vec3 c=bark*L;
        float rune=step(0.78,h21(floor(vec2(vUv.x*60.0,vUv.y*5.0))))*step(0.5,fract(vUv.x*8.0-uT*0.5)); c+=uC1*rune*uGlow*1.8;
        c+=uC1*smoothstep(uGrow-0.06,uGrow,vUv.x)*step(uGrow,0.999)*2.5;
        c+=vec3(1.0,0.4,0.08)*uFire*step(0.6,fbm(q*vec2(3.0,8.0)+uT*0.5))*1.8+vec3(1.0,0.2,0.0)*uFire*0.25;
        gl_FragColor=vec4(c,1.0); }`,
    uniforms: { uT: s.g.fx.timeU, uGrow: { value: 0 }, uGlow: { value: 1 }, uFire: { value: 0 }, uC1: { value: col(c1, 1.6) } },
  }) as THREE.ShaderMaterial & { _delay: number; _ctl: TreeCtl };
}
function limbGeo(curve: THREE.Curve<V3>, segs: number, radial: number, r0: number, r1: number) {
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, false), pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= segs; i++) {
    const c = curve.getPoint(i / segs), r = lerp(r0, r1, Math.pow(i / segs, 0.8));
    for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; pos.setXYZ(k, c.x + (pos.getX(k) - c.x) * r, c.y + (pos.getY(k) - c.y) * r, c.z + (pos.getZ(k) - c.z) * r); }
  }
  g.computeVertexNormals(); return g;
}
function addLimb(s: ArtScene, grp: THREE.Group, pts: V3[], r0: number, r1: number, c1: number, ctl: TreeCtl, delay: number, mats: (THREE.ShaderMaterial & { _delay: number })[]) {
  const curve = new THREE.CatmullRomCurve3(pts), m = barkMat(s, c1, ctl, delay); m._delay = delay;
  const mesh = new THREE.Mesh(limbGeo(curve, 26, 6, r0, r1), m); mesh.frustumCulled = false; grp.add(mesh); mats.push(m);
  return curve;
}
/** Roots of Yggdrasil erupting around a point and arching over it */
export function rootsRise(s: ArtScene, at: V3, o: { n: number; r: number; h: number; life: number; c1: number }): TreeCtl {
  const ctl: TreeCtl = { grow: 0, glow: 1, fire: 0 }, grp = new THREE.Group(); grp.position.copy(at); const mats: (THREE.ShaderMaterial & { _delay: number })[] = [];
  for (let i = 0; i < o.n; i++) {
    const a = i / o.n * Math.PI * 2 + rnd(-0.2, 0.2), R = o.r * rnd(1.1, 1.7), d = V(Math.cos(a), 0, Math.sin(a));
    const h = o.h * rnd(0.55, 1.05), tw = rnd(-0.6, 0.6), t = V(-d.z, 0, d.x);
    const pts = [d.clone().multiplyScalar(R * 1.2).setY(-0.8), d.clone().multiplyScalar(R).addScaledVector(t, tw).setY(0.6), d.clone().multiplyScalar(R * 0.85).addScaledVector(t, tw * 1.6).setY(h * 0.45), d.clone().multiplyScalar(R * 0.45).addScaledVector(t, -tw).setY(h * 0.85), d.clone().multiplyScalar(o.r * 0.12).setY(h)];
    addLimb(s, grp, pts, 0.55, 0.12, o.c1, ctl, (i / o.n) * 0.4, mats);
  }
  return finishTree(s, grp, ctl, mats, o.life);
}
function finishTree(s: ArtScene, grp: THREE.Group, ctl: TreeCtl, mats: (THREE.ShaderMaterial & { _delay: number })[], life: number, extra?: (dt: number) => void) {
  reg(s, grp, life, (a, dt) => {
    for (const m of mats) { m.uniforms.uGrow.value = clamp((ctl.grow - m._delay) / (1 - m._delay) * 1.1, 0, 1); m.uniforms.uGlow.value = ctl.glow; m.uniforms.uFire.value = ctl.fire; }
    grp.scale.y = Math.max(0.02, Math.min(1, (1 - a) * life * 8)) ; extra?.(dt);
  });
  return ctl;
}
/** Arching world-tree limbs over the arena (optionally burning with embers & leaf-flame). */
export function worldTree(s: ArtScene, at: V3, o: { limbs: number; R: number; h: number; life: number; c1: number; leaf: number; leaf2: number; burning: boolean }): TreeCtl {
  const ctl: TreeCtl = { grow: 0, glow: 1, fire: o.burning ? 0 : 0 }, grp = new THREE.Group(); grp.position.copy(at); const mats: (THREE.ShaderMaterial & { _delay: number })[] = [];
  const tips: V3[] = [], leafPts: V3[] = [];
  for (let i = 0; i < o.limbs; i++) {
    const a = i / o.limbs * Math.PI * 2 + rnd(-0.15, 0.15), d = V(Math.cos(a), 0, Math.sin(a)), t = V(-d.z, 0, d.x), tw = rnd(-0.25, 0.25) * o.R;
    const pts = [d.clone().multiplyScalar(o.R * 1.05).setY(-1), d.clone().multiplyScalar(o.R).setY(o.h * 0.25), d.clone().multiplyScalar(o.R * 0.82).addScaledVector(t, tw).setY(o.h * 0.62), d.clone().multiplyScalar(o.R * 0.4).addScaledVector(t, tw * 0.5).setY(o.h * 0.94), d.clone().multiplyScalar(o.R * 0.04).setY(o.h * 1.02 + rnd(0, 3))];
    const curve = addLimb(s, grp, pts, 2.2, 0.35, o.c1, ctl, (i / o.limbs) * 0.3, mats);
    for (let b = 0; b < 3; b++) {
      const u = 0.35 + b * 0.2 + rnd(0, 0.08), p = curve.getPoint(u), side = (b % 2 ? 1 : -1) * rnd(8, 14);
      const bp = [p, p.clone().addScaledVector(t, side * 0.4).add(V(0, rnd(2, 5), 0)), p.clone().addScaledVector(t, side).addScaledVector(d, -rnd(2, 6)).add(V(0, rnd(3, 9), 0))];
      const bc = addLimb(s, grp, bp, 0.75, 0.1, o.c1, ctl, 0.3 + (i / o.limbs) * 0.2, mats); tips.push(bc.getPoint(1));
      for (let k = 0; k < 5; k++) leafPts.push(bc.getPoint(0.4 + k * 0.15));
    }
    for (let k = 0; k < 6; k++) leafPts.push(curve.getPoint(0.55 + k * 0.08));
  }
  const nl = Math.min(260, leafPts.length * 3), geo = new THREE.OctahedronGeometry(0.6, 0);
  const lm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false });
  const leaves = new THREE.InstancedMesh(geo, lm, nl); leaves.frustumCulled = false; const tc = new THREE.Color(), lp: V3[] = [], ls: number[] = [];
  for (let i = 0; i < nl; i++) { lp.push(leafPts[i % leafPts.length].clone().add(V(rnd(-2, 2), rnd(-1, 2), rnd(-2, 2)))); ls.push(rnd(0.5, 1.6)); leaves.setColorAt(i, tc.copy(col(o.leaf, 1.8)).lerp(col(o.leaf2, 2.2), Math.random())); }
  grp.add(leaves);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(); let emit = 0;
  return finishTree(s, grp, ctl, mats, o.life, (dt) => {
    const gk = clamp((ctl.grow - 0.55) * 2.2, 0, 1);
    for (let i = 0; i < nl; i++) { const f = ls[i] * gk * (0.85 + 0.25 * Math.sin(s.t * 6 + i)); q.setFromAxisAngle(V(0, 1, 0), i + s.t * 0.4); m4.compose(ps.copy(lp[i]).add(V(0, Math.sin(s.t * 2 + i) * 0.2, 0)), q, sc.setScalar(f)); leaves.setMatrixAt(i, m4); }
    leaves.instanceMatrix.needsUpdate = true;
    emit -= dt;
    if (o.burning && ctl.fire > 0.15 && emit <= 0 && tips.length) {
      emit = 0.11; const p = tips[Math.floor(Math.random() * tips.length)].clone().add(at);
      s.vfx.particles({ at: p, n: 46, life: 1.5, speed: 3, spread: 'up', gravity: -3.5, drag: 0.8, size: 0.34, colors: [0xffe080, 0xff3a08], turb: 1.6, radius: 1.4 });
      if (Math.random() < 0.35) s.vfx.particles({ at: p, n: 14, life: 2.6, speed: 5, spread: 'sphere', gravity: 4, drag: 0.4, size: 0.12, colors: [0xffd060, 0xff6020], turb: 2, radius: 1 });
    }
  });
}

// ------------------------------------------------------------------ Huginn & Muninn + ravens
export interface FlockCtl { dive: number; center: V3; spin: number }
function ravenMesh(m: M, eye: M) {
  const g = new THREE.Group(); g.add(box(0.32, 0.26, 0.7, m)); g.add(box(0.22, 0.22, 0.26, m, 0, 0.1, 0.42)); g.add(box(0.07, 0.07, 0.24, eye, 0, 0.05, 0.62)); g.add(box(0.26, 0.05, 0.4, m, 0, 0, -0.55));
  g.add(box(0.05, 0.05, 0.05, eye, 0.08, 0.16, 0.5)); g.add(box(0.05, 0.05, 0.05, eye, -0.08, 0.16, 0.5));
  const wings: THREE.Group[] = [];
  for (const sx of [1, -1]) { const w = new THREE.Group(); w.position.set(sx * 0.14, 0.05, 0.05); w.add(box(0.7, 0.05, 0.46, m, sx * 0.35, 0, 0)); w.add(box(0.55, 0.04, 0.34, m, sx * 0.95, 0, -0.06)); g.add(w); wings.push(w); }
  g.userData.wings = wings; return g;
}
export function ravens(s: ArtScene, n: number, ctl: FlockCtl, o: { life: number; radius: number; height: number; body?: number; eye?: number; named?: number }) {
  const body = new THREE.MeshStandardMaterial({ color: o.body ?? 0x14161e, emissive: 0x202a44, emissiveIntensity: 0.9, flatShading: true, roughness: 0.6 });
  const eye = new THREE.MeshBasicMaterial({ color: col(o.eye ?? 0xffd060, 2.5) });
  const grp = new THREE.Group(), birds: THREE.Group[] = [], prev: V3[] = [];
  for (let i = 0; i < n; i++) { const b = ravenMesh(body, eye); b.scale.setScalar(i < (o.named ?? 0) ? 1.7 : rnd(0.9, 1.25)); grp.add(b); birds.push(b); prev.push(V()); }
  const bird0 = () => birds[0].position.clone(), bird1 = () => birds[1].position.clone();
  for (let i = 0; i < Math.min(2, o.named ?? 0); i++) s.vfx.ribbon(i ? bird1 : bird0, i ? 0xffffff : 0xffd060, 0.3, o.life, { len: 22 });
  return reg(s, grp, o.life, (_a, dt) => {
    birds.forEach((b, i) => {
      const a = i / n * Math.PI * 2 + s.t * ctl.spin * (1 + (i % 3) * 0.12), dv = clamp(ctl.dive, 0, 1), dd = dv * dv;
      const R = lerp(o.radius * (0.8 + (i % 4) * 0.12), 0.5, dd), h = lerp(o.height + Math.sin(s.t * 2 + i) * 1.2 + (i % 3), 1.4, dd);
      b.position.set(ctl.center.x + Math.cos(a) * R, ctl.center.y + h, ctl.center.z + Math.sin(a) * R);
      const dir = b.position.clone().sub(prev[i]); if (dir.lengthSq() > 1e-6) b.lookAt(b.position.clone().add(dir)); prev[i].copy(b.position);
      const wings = b.userData.wings as THREE.Group[]; const fl = Math.sin(s.t * 22 + i * 2) * 0.8; wings[0].rotation.z = fl; wings[1].rotation.z = -fl;
      b.visible = dv < 0.985;
    });
    void dt;
  });
}

// ------------------------------------------------------------------ Valhalla host (spectral einherjar)
export function valhalla(s: ArtScene, n: number, o: { from: (i: number) => V3; to: (i: number) => V3; start: number; stagger: number; run: number; life: number; color: number; onArrive?: (i: number, p: V3) => void }) {
  const m = new THREE.MeshBasicMaterial({ color: col(o.color, 1.6), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  const core = new THREE.MeshBasicMaterial({ color: col(0xffffff, 2), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const grp = new THREE.Group(), figs: { g: THREE.Group; legs: THREE.Mesh[]; arrived: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(), legs: THREE.Mesh[] = [];
    for (const sx of [-1, 1]) { const l = box(0.24, 0.9, 0.24, m, sx * 0.17, 0.45, 0); l.geometry.translate(0, -0.45, 0); l.position.y = 0.9; g.add(l); legs.push(l); }
    g.add(box(0.62, 0.8, 0.34, m, 0, 1.3, 0)); g.add(box(0.36, 0.36, 0.36, core, 0, 1.92, 0));
    g.add(box(0.46, 0.14, 0.46, m, 0, 2.15, 0)); for (const sx of [-1, 1]) g.add(box(0.1, 0.4, 0.1, m, sx * 0.3, 2.3, 0));
    g.add(box(0.14, 0.14, 0.6, m, 0.4, 1.5, 0.3)); g.add(box(0.09, 0.09, 2.2, core, 0.42, 1.5, 0.9)); g.add(box(0.26, 0.14, 0.5, core, 0.42, 1.5, 2.1));
    g.add(box(0.1, 0.5, 0.55, m, -0.45, 1.4, 0.1));
    g.scale.setScalar(1.15); g.visible = false; grp.add(g); figs.push({ g, legs, arrived: false });
  }
  return reg(s, grp, o.life, () => {
    figs.forEach((f, i) => {
      const t0 = o.start + i * o.stagger, u = (s.t - t0) / o.run;
      if (u < 0 || f.arrived) { f.g.visible = false; return; }
      if (u >= 1) { f.arrived = true; f.g.visible = false; o.onArrive?.(i, o.to(i)); return; }
      const a = o.from(i), b = o.to(i), p = a.clone().lerp(b, u * u * (3 - 2 * u * 0.6));
      f.g.visible = true; f.g.position.copy(p); f.g.position.y += Math.abs(Math.sin(s.t * 14 + i)) * 0.25; f.g.lookAt(b.x, p.y, b.z);
      f.legs[0].rotation.x = Math.sin(s.t * 14 + i) * 0.9; f.legs[1].rotation.x = -f.legs[0].rotation.x;
      m.opacity = 0.8;
    });
  });
}

// ------------------------------------------------------------------ Sleipnir
export interface RideCtl { obj: THREE.Group; pos: V3; yaw: number; gait: number; scale: number; saddleY: number }
export function sleipnir(s: ArtScene, life: number, o: { scale?: number; body?: number; glow?: number } = {}): RideCtl {
  const m = new THREE.MeshStandardMaterial({ color: o.body ?? 0x9aa4bb, emissive: o.body ?? 0x9aa4bb, emissiveIntensity: 0.45, flatShading: true, roughness: 0.5 });
  const gl = new THREE.MeshBasicMaterial({ color: col(o.glow ?? 0x7fe8ff, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  inner.add(box(1.15, 1.0, 2.7, m, 0, 2.15, 0)); inner.add(box(1.25, 1.1, 0.9, m, 0, 2.2, 0.9));
  const neck = box(0.6, 1.3, 0.7, m, 0, 2.95, 1.55); neck.rotation.x = -0.55; inner.add(neck);
  inner.add(box(0.52, 0.55, 1.15, m, 0, 3.45, 2.2)); inner.add(box(0.1, 0.1, 0.1, gl, 0.2, 3.62, 2.55)); inner.add(box(0.1, 0.1, 0.1, gl, -0.2, 3.62, 2.55));
  for (const sx of [-1, 1]) inner.add(box(0.12, 0.34, 0.12, m, sx * 0.17, 3.85, 1.8));
  for (let i = 0; i < 7; i++) { const mn = box(0.1, 0.5, 0.2, gl, 0, 3.0 + i * 0.07 + 0.2, 1.9 - i * 0.2); mn.rotation.x = 0.5; inner.add(mn); }
  for (let i = 0; i < 4; i++) { const t = box(0.14, 0.9, 0.14, gl, 0, 2.0 - i * 0.25, -1.55 - i * 0.18); t.rotation.x = -0.6 - i * 0.12; inner.add(t); }
  inner.add(box(0.8, 0.08, 0.9, gl, 0, 2.7, -0.1));
  const legs: { up: THREE.Group; low: THREE.Group; ph: number }[] = [];
  [1.0, 0.35, -0.35, -1.0].forEach((z, row) => [-1, 1].forEach((sx, side) => {
    const up = new THREE.Group(); up.position.set(sx * 0.4, 1.65, z); const u = box(0.22, 0.85, 0.22, m, 0, -0.42, 0); up.add(u);
    const low = new THREE.Group(); low.position.y = -0.85; low.add(box(0.17, 0.8, 0.17, m, 0, -0.4, 0)); low.add(box(0.26, 0.14, 0.3, gl, 0, -0.82, 0.04)); up.add(low); inner.add(up);
    legs.push({ up, low, ph: row * 0.95 + side * Math.PI * 0.55 });
  }));
  const sc = o.scale ?? 1.3; g.scale.setScalar(sc);
  const ctl: RideCtl = { obj: g, pos: V(), yaw: 0, gait: 0, scale: sc, saddleY: 2.7 * sc };
  let ph = 0, spark = 0;
  reg(s, g, life, (_a, dt) => {
    ph += dt * (6 + ctl.gait * 14); g.position.copy(ctl.pos); g.rotation.y = ctl.yaw; g.scale.setScalar(ctl.scale);
    legs.forEach(l => { const w = Math.sin(ph + l.ph); l.up.rotation.x = w * 0.85 * ctl.gait - 0.15; l.low.rotation.x = Math.max(0, -Math.cos(ph + l.ph)) * 1.1 * ctl.gait; });
    inner.position.y = Math.abs(Math.sin(ph * 0.5)) * 0.2 * ctl.gait;
    spark -= dt; if (ctl.gait > 0.3 && spark <= 0) { spark = 0.05; s.g.fx.sparks(ctl.pos.clone().add(V(rnd(-1, 1), 0.2, rnd(-1, 1))), 2, 0x9fe8ff, 4); }
  });
  return ctl;
}
export { easeOut3, env };
