import * as THREE from 'three';
import { FX, THEMES, hdr, rnd, randSphere, NOISE, P_STREAK, P_EMBER } from '../fx';

// =====================================================================================
//  VOID FX — the visual language of Hư Vương.
//  Everything here is built around ONE idea that no other fighter uses: *black matter*.
//  Rifts, discs, tendrils and spikes are drawn as opaque/normal-blended darkness with a thin
//  magenta-white rim of light, so the arena literally gets holes cut into it. Energy does not
//  explode outward — it falls INTO the wound (implosions, inward-streaking motes).
// =====================================================================================

const MAG = THEMES.imu.main, GOLD = THEMES.imu.accent, HOT = THEMES.imu.core;

const SLIT = `
uniform float uOpen; uniform float uSeed; uniform float uTime; varying vec2 vUv;
${NOISE}
float slit(vec2 q){
  float y = q.y;
  float prof = pow(max(0., 1. - y*y), 0.75);
  float wob = 0.55 + 0.45*vnoise(vec2(y*5. + uSeed, uTime*1.5));
  float jag = (vnoise(vec2(y*9. - uSeed, 3.)) - 0.5) * 0.28;
  float w = uOpen * prof * wob * 0.9;
  return w - abs(q.x + jag * uOpen);
}`;
const RIFT_FILL_FS = `${SLIT}
void main(){
  vec2 q = (vUv - 0.5) * 2.;
  float ins = slit(q);
  if (ins < 0.) discard;
  float st = step(0.984, h21(floor(q*vec2(26.,44.) + uSeed)));
  vec3 c = vec3(0.012, 0.0, 0.035) + vec3(0.7, 0.35, 1.0) * st * 0.55;
  gl_FragColor = vec4(c, 0.98);
}`;
const RIFT_GLOW_FS = `${SLIT}
uniform vec3 uCol; uniform vec3 uHot;
void main(){
  vec2 q = (vUv - 0.5) * 2.;
  float ins = slit(q);
  float rim = smoothstep(-0.16, 0., ins) * (1. - smoothstep(0., 0.07, ins));
  float flick = 0.8 + 0.2*sin(uTime*42. + uSeed);
  vec3 c = uHot * rim * 3.4 + uCol * rim * 2.2;
  gl_FragColor = vec4(c * flick * smoothstep(0., 0.2, uOpen), 1.);
}`;
const DISC_FS = `
uniform float uA; uniform float uTime; uniform float uSeed; varying vec2 vUv;
${NOISE}
void main(){
  vec2 q = (vUv - .5) * 2.; float d = length(q); float a = atan(q.y, q.x);
  float edge = 0.9 + 0.06 * vnoise(vec2(a*4. + uSeed, uTime*.5));
  if (d > edge) discard;
  float sw = vnoise(vec2(a*3. + d*7. - uTime*1.3, d*5.));
  vec3 c = vec3(0.015, 0., 0.04) + vec3(0.32, 0.03, 0.22) * sw * (1. - d) * 0.9;
  float rim = smoothstep(edge - 0.05, edge, d);
  gl_FragColor = vec4(c + vec3(1., 0.2, 0.65) * rim * 1.6, uA * (0.84 + 0.14 * sw));
}`;
const WALL_FS = `
uniform float uA; uniform float uTime; uniform float uSeed; varying vec2 vUv;
${NOISE}
void main(){
  float v = vUv.y;
  float streak = smoothstep(0.55, 0.9, vnoise(vec2(vUv.x*60. + uSeed, v*2.4 - uTime*1.8)));
  float fade = pow(1. - v, 1.4);
  vec3 c = mix(vec3(0.01, 0., 0.03), vec3(1., 0.25, 0.7) * 1.8, streak * (0.4 + 0.6*fade));
  gl_FragColor = vec4(c, fade * (0.5 + 0.5*streak) * uA);
}`;
const VRING_FS = `
uniform vec3 uCol; uniform float uA; uniform float uSeed; uniform float uTime; varying vec2 vUv;
${NOISE}
void main(){
  vec2 q = vUv - .5; float d = length(q) * 2.; float ang = atan(q.y, q.x);
  float rim = smoothstep(.84, .97, d) * (1. - smoothstep(.97, 1., d));
  float body = smoothstep(.4, .95, d) * (1. - rim) * (0.6 + 0.4*vnoise(vec2(ang*4. + uSeed, uTime*3.)));
  float a = (rim + body * .75) * uA;
  if (a < .02) discard;
  gl_FragColor = vec4(mix(vec3(.012, 0., .035), uCol * 2.4, rim), min(1., a));
}`;
const ACCR_FS = `
uniform vec3 uCol; uniform float uA; uniform float uTime; varying vec2 vUv;
${NOISE}
void main(){
  vec2 q = vUv - .5; float d = length(q) * 2.; float ang = atan(q.y, q.x);
  if (d > 1. || d < .35) discard;
  float spiral = vnoise(vec2(ang*2.2 + d*9. - uTime*7., d*3.));
  float fade = smoothstep(.35, .55, d) * (1. - smoothstep(.75, 1., d));
  vec3 c = uCol * (0.6 + spiral*2.4) * fade + vec3(1.) * pow(spiral, 5.) * fade;
  gl_FragColor = vec4(c * uA, 1.);
}`;

interface Tendril { from: () => THREE.Vector3; to: () => THREE.Vector3; t: number; life: number; wob: number; seed: number; w: number; delay: number }

export class VoidFX {
  fx: FX;
  scene: THREE.Scene;
  tendrils: Tendril[] = [];
  private darkI: THREE.InstancedMesh; private glowI: THREE.InstancedMesh;
  private cubeGeo = new THREE.BoxGeometry(1, 1, 1);
  private coneGeo: THREE.ConeGeometry;
  private sphGeo = new THREE.IcosahedronGeometry(1, 1);
  private _m = new THREE.Matrix4(); private _q = new THREE.Quaternion(); private _s = new THREE.Vector3(); private _p = new THREE.Vector3();
  private _a = new THREE.Vector3(); private _d = new THREE.Vector3(); private _n = new THREE.Vector3();
  private time = 0;
  readonly SEG = 14; readonly CAP = 22;

  constructor(fx: FX) {
    this.fx = fx; this.scene = fx.scene;
    this.coneGeo = new THREE.ConeGeometry(1, 1, 4, 1, false); this.coneGeo.translate(0, 0.5, 0);
    [this.cubeGeo, this.coneGeo, this.sphGeo].forEach((g) => fx.shared.add(g));
    const n = this.SEG * this.CAP;
    this.darkI = new THREE.InstancedMesh(this.cubeGeo, new THREE.MeshBasicMaterial({ color: 0x07030d }), n);
    this.glowI = new THREE.InstancedMesh(this.cubeGeo, new THREE.MeshBasicMaterial({ color: hdr(MAG, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }), n);
    for (const m of [this.darkI, this.glowI]) { m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(m); }
    this.glowI.renderOrder = 3;
  }
  dispose() {
    this.scene.remove(this.darkI); this.scene.remove(this.glowI);
    (this.darkI.material as THREE.Material).dispose(); (this.glowI.material as THREE.Material).dispose();
    this.darkI.dispose(); this.glowI.dispose();
  }

  // ------------------------------------------------------------ rift: a slit of black space with a hot rim
  /** vertical (or rolled) tear in space. roll≠0 turns it into a diagonal cut */
  rift(pos: THREE.Vector3, yaw: number, h = 2.8, w = 0.9, life = 0.9, roll = 0) {
    const fx = this.fx, seed = Math.random() * 50;
    const grp = new THREE.Group();
    const fillMat = fx.mkMat(RIFT_FILL_FS, { uOpen: { value: 0 }, uSeed: { value: seed } }, THREE.NormalBlending);
    const glowMat = fx.mkMat(RIFT_GLOW_FS, { uOpen: { value: 0 }, uSeed: { value: seed }, uCol: { value: hdr(MAG, 1) }, uHot: { value: hdr(HOT, 1) } });
    const fill = new THREE.Mesh(fx.planeGeo, fillMat); fill.renderOrder = 2;
    const glow = new THREE.Mesh(fx.planeGeo, glowMat); glow.renderOrder = 3; glow.position.z = 0.01;
    grp.add(fill, glow);
    grp.scale.set(w * 2.2, h, 1);
    grp.position.copy(pos); grp.rotation.y = yaw; grp.rotateZ(roll);
    fx.addTimed(grp, life, (k) => {
      const age = 1 - k;
      const open = age < 0.1 ? age / 0.1 : k < 0.28 ? k / 0.28 : 1;
      fillMat.uniforms.uOpen.value = open; glowMat.uniforms.uOpen.value = open;
    });
    fx.light(pos.clone().setY(pos.y + 1), MAG, 18, Math.min(0.4, life), 10);
  }
  /** instant diagonal "space cut" between two world points */
  cut(a: THREE.Vector3, b: THREE.Vector3, life = 0.5) {
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const d = b.clone().sub(a); const len = d.length();
    const yaw = Math.atan2(d.x, d.z) + Math.PI / 2;
    this.rift(mid, yaw, len, 0.35, life, 0);
    this.fx.star(mid, MAG, 2.4, 0.12, 2, HOT, Math.atan2(d.y, Math.hypot(d.x, d.z)));
  }

  // ------------------------------------------------------------ rings & sigils
  ring(pos: THREE.Vector3, r: number, life = 0.5, y = 0.1, vertical = false) {
    const fx = this.fx;
    const mat = fx.mkMat(VRING_FS, { uCol: { value: hdr(MAG, 1) }, uA: { value: 1 }, uSeed: { value: Math.random() * 9 } }, THREE.NormalBlending);
    const mesh = new THREE.Mesh(fx.ringGeo, mat);
    mesh.position.set(pos.x, pos.y + y, pos.z); if (!vertical) mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 4;
    fx.addTimed(mesh, life, (k) => { const s = r * (1 - k * k) + 0.2; mesh.scale.set(s, s, s); mat.uniforms.uA.value = Math.pow(k, 0.8); }, 0, vertical);
  }
  sigilFloor(pos: THREE.Vector3, r: number, life = 1, col = GOLD, spin = 1.2, y = 0.09) {
    const fx = this.fx;
    const mat = new THREE.MeshBasicMaterial({ map: fx.rune, color: hdr(col, 1.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(fx.planeGeo, mat);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(pos.x, pos.y + y, pos.z); mesh.renderOrder = 3;
    let a = Math.random() * 6;
    fx.addTimed(mesh, life, (k, dt) => { a += dt * spin; mesh.rotation.z = a; const age = 1 - k; const s = r * 2 * (age < 0.2 ? 0.4 + age * 3 : 1); mesh.scale.set(s, s, 1); mat.opacity = Math.min(1, k * 3) * Math.min(1, age * 6); });
  }

  // ------------------------------------------------------------ spikes of solid shadow
  spike(pos: THREE.Vector3, h = 2.6, r = 0.4, delay = 0, life = 0.9) {
    const fx = this.fx;
    const grp = new THREE.Group();
    const dark = new THREE.Mesh(this.coneGeo, new THREE.MeshBasicMaterial({ color: 0x07030d }));
    const glow = new THREE.Mesh(this.coneGeo, new THREE.MeshBasicMaterial({ color: hdr(MAG, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
    glow.scale.set(1.28, 1.06, 1.28); glow.renderOrder = 3;
    grp.add(dark, glow);
    grp.position.set(pos.x, pos.y, pos.z); grp.rotation.y = Math.random() * 3;
    let fired = false;
    fx.addTimed(grp, life + delay, (k) => {
      const t = k * (life + delay); const age = life - t;
      if (age < 0) return;
      if (!fired) { fired = true; fx.dustPuff(pos, 4, 0x2a1a30, 0.8); fx.crack(pos, r * 3, MAG); }
      const grow = age < 0.12 ? 1 - Math.pow(1 - age / 0.12, 3) : t < 0.25 ? t / 0.25 : 1;
      grp.scale.set(r * grow + 0.02, h * grow, r * grow + 0.02);
    }, delay);
  }

  // ------------------------------------------------------------ singularity
  /** a small black sun with an accretion ring that devours light. getK(): 0..1 growth */
  singularity(getPos: () => THREE.Vector3, r: number, life: number, getK: () => number) {
    const fx = this.fx;
    const grp = new THREE.Group();
    const core = new THREE.Mesh(this.sphGeo, new THREE.MeshBasicMaterial({ color: 0x030106 }));
    const halo = new THREE.Mesh(this.sphGeo, new THREE.MeshBasicMaterial({ color: hdr(MAG, 2.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
    halo.scale.setScalar(1.22);
    const accMat = fx.mkMat(ACCR_FS, { uCol: { value: hdr(MAG, 1) }, uA: { value: 1 } });
    const acc = new THREE.Mesh(fx.planeGeo, accMat); acc.scale.setScalar(5.2); acc.rotation.x = -Math.PI / 2 + 0.5; acc.renderOrder = 3;
    grp.add(core, halo, acc);
    fx.addTimed(grp, life, (k, dt) => {
      const p = getPos(); grp.position.set(p.x, p.y + 1.3, p.z);
      const g = getK();
      const s = r * 0.32 * (0.4 + g * 0.6) * Math.min(1, (1 - k) * 8) * Math.min(1, k * 6);
      core.scale.setScalar(s); halo.scale.setScalar(s * 1.22); acc.scale.setScalar(s * 4.6);
      acc.rotation.z += dt * 3; accMat.uniforms.uA.value = Math.min(1, k * 5);
      if (dt > 0) for (let i = 0; i < 2; i++) {
        randSphere(this._a); const R = rnd(r * 0.6, r * 1.1), sp = R / rnd(0.25, 0.4);
        fx.glow.spawn(grp.position.x + this._a.x * R, grp.position.y + this._a.y * R * 0.6, grp.position.z + this._a.z * R, -this._a.x * sp, -this._a.y * sp * 0.6, -this._a.z * sp, 0.3, 0.06, Math.random() < 0.5 ? MAG : GOLD, 0, 0, { kind: P_STREAK, hdr: 2.4 });
      }
    });
  }
  /** collapse blast: everything snaps inward, then a dark ring + white-magenta flash */
  collapse(pos: THREE.Vector3, r: number) {
    const fx = this.fx, c = pos.clone().setY(pos.y + 1.2);
    fx.star(c, MAG, r * 1.6, 0.3, 2, HOT, Math.PI / 2); fx.star(c, GOLD, r * 1.2, 0.26, 8, HOT);
    this.ring(pos, r * 2.4, 0.7, 0.1); this.ring(c, r * 1.6, 0.5, 0, true); this.ring(pos, r * 1.4, 0.45, 0.12);
    for (let i = 0; i < 26; i++) { randSphere(this._a); const s = rnd(6, 14); fx.glow.spawn(c.x, c.y, c.z, this._a.x * s, this._a.y * s, this._a.z * s, rnd(0.3, 0.6), rnd(0.06, 0.1), i % 2 ? MAG : HOT, 0, 2.5, { kind: P_STREAK, hdr: 2.8 }); }
    for (let i = 0; i < 18; i++) { randSphere(this._a); const s = rnd(3, 8); fx.dust.spawn(c.x, c.y, c.z, this._a.x * s, Math.abs(this._a.y) * s + 1, this._a.z * s, rnd(0.6, 1.1), rnd(0.12, 0.26), 0x05020a, 8, 1.4); }
    fx.light(c, MAG, 50, 0.5, 18);
    fx.post?.shockAt(c, 1.2, 1.4, 0.7);
    fx.post?.impactFrame(0.08, MAG);
  }

  // ------------------------------------------------------------ the domain: a black disc, rune lattice, and a curtain of falling dark
  makeField() {
    const fx = this.fx, grp = new THREE.Group();
    const seed = Math.random() * 30;
    const discMat = fx.mkMat(DISC_FS, { uA: { value: 0 }, uSeed: { value: seed } }, THREE.NormalBlending);
    const disc = new THREE.Mesh(fx.planeGeo, discMat); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.06; disc.renderOrder = 1;
    const runeMat = new THREE.MeshBasicMaterial({ map: fx.rune, color: hdr(GOLD, 1.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const rune = new THREE.Mesh(fx.planeGeo, runeMat); rune.rotation.x = -Math.PI / 2; rune.position.y = 0.09; rune.renderOrder = 2;
    const wallMat = fx.mkMat(WALL_FS, { uA: { value: 0 }, uSeed: { value: seed + 4 } }, THREE.NormalBlending);
    const wallGeo = new THREE.CylinderGeometry(1, 1, 1, 56, 1, true); wallGeo.translate(0, 0.5, 0);
    const wall = new THREE.Mesh(wallGeo, wallMat); wall.renderOrder = 2;
    const light = new THREE.PointLight(MAG, 0, 16, 2); light.position.y = 3;
    grp.add(disc, rune, wall, light); grp.visible = false;
    this.scene.add(grp);
    let a = 0;
    return {
      group: grp,
      /** k: 0..1 visibility/growth, r: radius */
      set(pos: THREE.Vector3, r: number, k: number, dt: number) {
        grp.visible = k > 0.01;
        if (!grp.visible) { light.intensity = 0; return; }
        grp.position.set(pos.x, pos.y, pos.z);
        a += dt * 0.5;
        const e = 1 - Math.pow(1 - Math.min(1, k), 3);
        disc.scale.set(r * 2 * e, r * 2 * e, 1); rune.scale.set(r * 1.96 * e, r * 1.96 * e, 1); rune.rotation.z = a;
        wall.scale.set(r * e, 7 * Math.min(1, k * 1.4), r * e);
        discMat.uniforms.uA.value = Math.min(1, k * 2.5); wallMat.uniforms.uA.value = Math.min(1, k * 1.6); runeMat.opacity = Math.min(1, k * 2);
        light.intensity = 14 * Math.min(1, k) * (0.85 + 0.15 * Math.sin(a * 14));
      },
      dispose: () => { this.scene.remove(grp); discMat.dispose(); wallMat.dispose(); runeMat.dispose(); wallGeo.dispose(); },
    };
  }

  // ------------------------------------------------------------ tendrils (voxel chains of living shadow)
  tendril(from: () => THREE.Vector3, to: () => THREE.Vector3, life = 0.6, wob = 0.7, w = 0.2, delay = 0) {
    if (this.tendrils.length >= this.CAP) this.tendrils.shift();
    this.tendrils.push({ from, to, t: 0, life, wob, seed: Math.random() * 10, w, delay });
  }
  update(dt: number) {
    this.time += dt;
    let n = 0;
    const SEG = this.SEG;
    for (let i = this.tendrils.length - 1; i >= 0; i--) {
      const T = this.tendrils[i];
      T.t += dt;
      if (T.t - T.delay >= T.life) { this.tendrils.splice(i, 1); continue; }
    }
    for (const T of this.tendrils) {
      const age = T.t - T.delay; if (age < 0) continue;
      const k = age / T.life;
      const grow = k < 0.25 ? 1 - Math.pow(1 - k / 0.25, 3) : 1;
      const fade = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      const a = T.from(), b = T.to();
      this._d.copy(b).sub(a);
      this._n.set(-this._d.z, 0, this._d.x); if (this._n.lengthSq() < 1e-4) this._n.set(1, 0, 0); this._n.normalize();
      for (let s = 0; s < SEG; s++) {
        const u = s / (SEG - 1), g = u * grow;
        this._p.copy(a).addScaledVector(this._d, g);
        const amp = T.wob * Math.sin(Math.PI * Math.min(1, g * 1.1)) * (0.6 + 0.4 * Math.sin(this.time * 3 + T.seed));
        this._p.addScaledVector(this._n, Math.sin(this.time * 6 + u * 8 + T.seed) * amp);
        this._p.y += Math.cos(this.time * 5 + u * 6 + T.seed) * amp * 0.55 + Math.sin(Math.PI * g) * 0.25;
        const sz = Math.max(0.03, T.w * (1 - u * 0.75) * fade);
        this._q.identity();
        this._s.setScalar(sz); this._m.compose(this._p, this._q, this._s); this.darkI.setMatrixAt(n, this._m);
        this._s.setScalar(sz * 1.75); this._m.compose(this._p, this._q, this._s); this.glowI.setMatrixAt(n, this._m);
        n++;
      }
    }
    this.darkI.count = n; this.glowI.count = n;
    this.darkI.instanceMatrix.needsUpdate = true; this.glowI.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------ small helpers used all over the kit
  /** sparks that are *drawn in* toward a point */
  inflow(pos: THREE.Vector3, n = 12, R = 2.2, life = 0.3) {
    for (let i = 0; i < n; i++) {
      randSphere(this._a); const r = R * rnd(0.6, 1), sp = r / life;
      this.fx.glow.spawn(pos.x + this._a.x * r, pos.y + this._a.y * r, pos.z + this._a.z * r, -this._a.x * sp, -this._a.y * sp, -this._a.z * sp, life, rnd(0.05, 0.09), i % 3 ? MAG : GOLD, 0, 0, { kind: P_STREAK, hdr: 2.6 });
    }
  }
  /** rising embers of dark/pink for ambient menace */
  motes(pos: THREE.Vector3, n = 1, r = 1.2) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, d = Math.random() * r;
      this.fx.glow.spawn(pos.x + Math.cos(a) * d, pos.y + Math.random() * 0.4, pos.z + Math.sin(a) * d, 0, rnd(0.6, 1.6), 0, rnd(0.6, 1.1), rnd(0.04, 0.08), Math.random() < 0.7 ? MAG : GOLD, 0, 0.6, { kind: P_EMBER, hdr: 2.2 });
      if (Math.random() < 0.5) this.fx.dust.spawn(pos.x + Math.cos(a) * d, pos.y + 0.2, pos.z + Math.sin(a) * d, 0, rnd(0.5, 1.2), 0, rnd(0.8, 1.3), rnd(0.06, 0.12), 0x07030d, -0.2, 0.5);
    }
  }
}
