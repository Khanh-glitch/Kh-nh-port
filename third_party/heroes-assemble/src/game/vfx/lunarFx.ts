import * as THREE from 'three';
import { FX, THEMES, hdr, rnd, NOISE, P_STREAK, P_EMBER } from '../fx';

// =====================================================================================
//  LUNAR FX — the visual language of Kagetsu, the Moon-Eyed Phantom.
//  Identity: *mirrors and eyes*. Clones are glass-like reflections that shatter into shards,
//  the Moon-Eye is a concentric ring sigil, attack prediction is drawn as chevron lanes on the
//  ground, and the colossus armour assembles out of drifting violet plates.
// =====================================================================================

const VIO = THEMES.kagetsu.main, FIRE = THEMES.kagetsu.accent, BLOOD = THEMES.kagetsuBlood.main, HOT = THEMES.kagetsu.core;

const LANE_FS = `
uniform vec3 uCol; uniform float uA; uniform float uTime; varying vec2 vUv;
${NOISE}
void main(){
  float edge = smoothstep(0., .12, vUv.y) * (1. - smoothstep(.88, 1., vUv.y));
  float ch = abs(fract(vUv.x * 7. - uTime * 3.) - .5) * 2.;
  float chev = 1. - smoothstep(.5, .55, abs(ch - abs(vUv.y - .5) * 1.6));
  float rim = smoothstep(.82, .96, abs(vUv.y - .5) * 2.);
  float fade = 1. - smoothstep(.55, 1., vUv.x);
  vec3 c = uCol * (chev * 1.4 + rim * 1.8 + .12) * edge;
  gl_FragColor = vec4(c * uA * fade, 1.);
}`;

function eyeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!; x.translate(64, 64);
  x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineWidth = 4;
  for (const r of [58, 42, 26]) { x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.stroke(); }
  for (let i = 0; i < 3; i++) { x.save(); x.rotate((i / 3) * Math.PI * 2); x.beginPath(); x.arc(0, -42, 9, 0, Math.PI * 2); x.fill(); x.beginPath(); x.moveTo(0, -42); x.quadraticCurveTo(14, -30, 6, -14); x.lineWidth = 5; x.stroke(); x.restore(); }
  x.beginPath(); x.arc(0, 0, 9, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class LunarFX {
  fx: FX;
  eyeTex = typeof document === 'undefined' ? new THREE.Texture() : eyeTexture();
  private cone = new THREE.ConeGeometry(1, 1, 5, 1, false);
  private cube = new THREE.BoxGeometry(1, 1, 1);
  private lane: THREE.Mesh; private laneMat: THREE.ShaderMaterial;
  private moon: THREE.Mesh; private moonGlow: THREE.Mesh;
  moonK = 0;

  constructor(fx: FX) {
    this.fx = fx; this.cone.translate(0, 0.5, 0);
    fx.shared.add(this.cone); fx.shared.add(this.cube);
    this.laneMat = fx.mkMat(LANE_FS, { uCol: { value: hdr(VIO, 1) }, uA: { value: 0 } });
    this.lane = new THREE.Mesh(fx.planeGeo, this.laneMat); this.lane.rotation.x = -Math.PI / 2; this.lane.renderOrder = 3; this.lane.visible = false; fx.scene.add(this.lane);
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: hdr(0xffe0e8, 1.6), fog: false }));
    this.moonGlow = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: hdr(BLOOD, 1.8), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, fog: false }));
    this.moon.visible = this.moonGlow.visible = false; this.moon.renderOrder = -5; this.moonGlow.renderOrder = -4;
    fx.scene.add(this.moon, this.moonGlow);
  }
  dispose() { [this.lane, this.moon, this.moonGlow].forEach((o) => this.fx.scene.remove(o)); }

  /** the Moon-Eye's prediction lane: a chevron strip on the ground where an incoming blow will travel. */
  readLane(from: THREE.Vector3, yaw: number, len: number, width: number, a: number, red = false) {
    const m = this.lane;
    if (a <= 0.01) { m.visible = false; return; }
    m.visible = true;
    m.position.set(from.x + Math.sin(yaw) * len / 2, from.y + 0.07, from.z + Math.cos(yaw) * len / 2);
    m.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw - Math.PI / 2);
    m.quaternion.premultiply(q);
    m.scale.set(len, width, 1);
    this.laneMat.uniforms.uA.value = a;
    (this.laneMat.uniforms.uCol.value as THREE.Color).copy(hdr(red ? BLOOD : VIO, 1));
  }
  hideLane() { this.lane.visible = false; }

  /** the sigil of the Moon-Eye flaring in front of the face / over the ground. */
  eyeSigil(pos: THREE.Vector3, size = 2.2, life = 0.5, col = VIO, flat = false) {
    const fx = this.fx;
    const mat = new THREE.MeshBasicMaterial({ map: this.eyeTex, color: hdr(col, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(fx.planeGeo, mat); m.position.copy(pos); m.renderOrder = 6;
    if (flat) m.rotation.x = -Math.PI / 2;
    fx.addTimed(m, life, (k, dt) => { const age = 1 - k; const s = size * (0.5 + Math.min(1, age * 5) * 0.5) * (1 + age * 0.3); m.scale.set(s, s, 1); if (flat) m.rotation.z += dt * 3; mat.opacity = Math.min(1, k * 3); }, 0, !flat);
  }

  /** a reflection breaking: glass-like shards, ring, flare. */
  shatter(c: THREE.Vector3, col = VIO, big = 1) {
    const fx = this.fx;
    fx.star(c, col, 3.2 * big, 0.14, 4, 0xffffff); fx.ring(c, 2.4 * big, col, 0.35, 0, true);
    fx.sparks(c, Math.round(22 * big), col, 11, 0.07);
    for (let i = 0; i < 16 * big; i++) fx.dust.spawn(c.x, c.y + rnd(-0.7, 0.7), c.z, rnd(-5, 5), rnd(0, 5), rnd(-5, 5), 0.8, rnd(0.1, 0.2), Math.random() < 0.5 ? 0xd9c4ff : 0x7a46d6, 14, 0.8);
    fx.light(c, col, 14, 0.2, 8);
  }
  /** surface ripple of the mirror dimension where something steps in/out. */
  ripple(pos: THREE.Vector3, r = 2.4, col = VIO) {
    this.fx.ring(pos, r, col, 0.5, 0.06); this.fx.ring(pos, r * 0.6, 0xffffff, 0.35, 0.08);
    this.fx.post?.shockAt(pos.clone().setY(pos.y + 0.8), 0.45, 1.3, 0.45);
  }
  /** crystalline stone thorn bursting from the ground, with a violet rim light. */
  thorn(pos: THREE.Vector3, h = 3, r = 0.5, delay = 0, life = 1.2) {
    const fx = this.fx;
    const grp = new THREE.Group();
    const stone = new THREE.Mesh(this.cone, new THREE.MeshBasicMaterial({ color: 0x2b2438 }));
    const rim = new THREE.Mesh(this.cone, new THREE.MeshBasicMaterial({ color: hdr(VIO, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }));
    rim.scale.set(1.2, 1.04, 1.2); rim.renderOrder = 3; grp.add(stone, rim);
    grp.position.copy(pos); grp.rotation.y = Math.random() * 3; grp.rotation.z = rnd(-0.25, 0.25);
    let fired = false;
    fx.addTimed(grp, life + delay, (k) => {
      const t = k * (life + delay), age = life - t;
      if (age < 0) return;
      if (!fired) { fired = true; fx.dustPuff(pos, 4, 0x6f6784, 0.7); fx.crack(pos, r * 3, VIO); }
      const grow = age < 0.1 ? 1 - Math.pow(1 - age / 0.1, 3) : t < 0.3 ? t / 0.3 : 1;
      grp.scale.set(r * grow + 0.02, h * grow, r * grow + 0.02);
    }, delay);
  }
  /** a lane of thorns racing along a line. */
  thornLine(from: THREE.Vector3, dir: THREE.Vector3, len: number, n = 8, h = 3) {
    for (let i = 0; i < n; i++) { const p = from.clone().addScaledVector(dir, 1.2 + (i / (n - 1)) * len); p.x += rnd(-0.4, 0.4); p.z += rnd(-0.4, 0.4); this.thorn(p, h * rnd(0.7, 1.2), 0.5 + i * 0.03, i * 0.05); }
  }
  /** colossus assembling or dissolving: plates drift along curved paths. */
  plates(c: THREE.Vector3, r: number, n = 20, inward = true, col = VIO) {
    const fx = this.fx;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, rr = r * rnd(0.6, 1.2), y = rnd(0, r * 1.2);
      const sx = Math.cos(a), sz = Math.sin(a), sp = rnd(4, 8) * (inward ? -1 : 1);
      fx.glow.spawn(c.x + (inward ? sx * rr : 0), c.y + y, c.z + (inward ? sz * rr : 0), sx * sp - sz * 2, rnd(-1, 2), sz * sp + sx * 2, 0.7, rnd(0.1, 0.18), col, 0, 0.4, { kind: Math.random() < 0.6 ? P_STREAK : P_EMBER, hdr: 2.4 });
    }
  }
  /** blood moon rising in the arena sky (awakened phase). */
  setMoon(k: number, at: THREE.Vector3) {
    this.moonK += (k - this.moonK) * 0.06;
    const on = this.moonK > 0.02;
    this.moon.visible = this.moonGlow.visible = on;
    if (!on) return;
    this.moon.position.set(at.x - 40, at.y + 52, at.z + 70); this.moonGlow.position.copy(this.moon.position);
    this.moon.scale.setScalar(11 * this.moonK); this.moonGlow.scale.setScalar(16 * this.moonK);
  }
}
void P_STREAK;
