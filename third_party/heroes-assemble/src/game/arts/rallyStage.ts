import * as THREE from 'three';
import type { ArtScene } from './director';

/**
 * Act I / II props for the Missile President's "Campaign Rally" Ultimate.
 * Every prop is built from separate rigid parts so the final blast can turn the stage into
 * real tumbling debris. All objects are timed FX objects: round resets and aborts remove them.
 */
export const RED = 0xc4182a, BLUE = 0x2a58c8, NAVY = 0x14284e, WHITE = 0xf4f1ea, GOLD = 0xf0c040;
const UP = new THREE.Vector3(0, 1, 0);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hdr = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);
const ease = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** register a timed FX object with the scene so aborts and round resets remove it */
export function put(s: ArtScene, obj: THREE.Object3D, life: number, upd?: (k: number, dt: number) => void, delay = 0) {
  return s.vfx.attach(obj, life, upd, delay);
}
export function drive(s: ArtScene, life: number, fn: (dt: number) => void) { return put(s, new THREE.Object3D(), life, (_k, dt) => fn(dt)); }

const lit = (c: number, e = 0.25) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, flatShading: true, roughness: 0.6, metalness: 0.1 });
const glowMat = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: hdr(c, k) });

function pixelTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!; g.imageSmoothingEnabled = false; draw(g);
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const flagTexture = () => pixelTexture(65, 34, g => {
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f4f1ea' : '#c4182a'; g.fillRect(0, Math.floor(i * 34 / 13), 65, Math.ceil(34 / 13)); }
  g.fillStyle = '#1b2f78'; g.fillRect(0, 0, 27, 18);
  g.fillStyle = '#ffffff'; for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) g.fillRect(2 + c * 4 + (r % 2) * 2 - 1, 2 + r * 3, 1, 1);
});
const bannerTexture = () => pixelTexture(192, 56, g => {
  g.fillStyle = '#14284e'; g.fillRect(0, 0, 192, 56);
  g.fillStyle = '#c4182a'; g.fillRect(0, 0, 192, 4); g.fillRect(0, 52, 192, 4);
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 4, 192, 2); g.fillRect(0, 50, 192, 2);
  g.textAlign = 'center'; g.font = 'italic 900 21px "Barlow Condensed", Impact, sans-serif'; g.fillStyle = '#f0c040';
  g.fillText('TỔNG THỐNG TÊN LỬA', 96, 25); g.font = 'italic 900 15px "Barlow Condensed", Impact, sans-serif'; g.fillStyle = '#ffffff'; g.fillText('★ VĨ ĐẠI TRỞ LẠI · 2028 ★', 96, 44);
});

type Riser = { o: THREE.Object3D; y: number; t0: number };
type Body = { m: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; rest: boolean; bounce: number };

export class RallyStage {
  readonly root = new THREE.Group();
  readonly debris = new THREE.Group();
  readonly lectern = new THREE.Group();
  readonly deckTop = 0.5;
  private risers: Riser[] = [];
  private flags: { geo: THREE.PlaneGeometry; base: Float32Array; ph: number }[] = [];
  private beams: { head: THREE.Object3D; cone: THREE.Mesh; mat: THREE.ShaderMaterial; col: number; ph: number }[] = [];
  private bodies: Body[] = [];
  private spotAim = V(0, 1.6, 0.4);
  private banner!: THREE.Mesh;
  private t = 0; private blasted = false; private beamMode: 'sweep' | 'solo' | 'off' = 'sweep'; private beatT = 0;
  private fade = 1;
  readonly S: THREE.Vector3; readonly yaw: number;

  constructor(s: ArtScene, S: THREE.Vector3) {
    this.S = S.clone(); this.yaw = Math.atan2(s.fwd.x, s.fwd.z);
    this.root.position.copy(S); this.root.rotation.y = this.yaw;
    this.build(s);
    // Both roots may share materials after the stage breaks apart.
    const set = new THREE.Group(); set.name = 'art-missile-rally'; set.add(this.root, this.debris);
    put(s, set, s.def.dur + 2, (_k, dt) => this.tick(dt));
  }
  /** stage-local (+z toward the audience/victim, +x = right of s.fwd mirrored) to world */
  world(x: number, y: number, z: number, out = V()) { return out.set(x, y, z).applyAxisAngle(UP, this.yaw).add(this.S); }
  private add(o: THREE.Object3D, x: number, y: number, z: number, riseAt = 0.5, parent: THREE.Object3D = this.root) {
    o.position.set(x, y, z); parent.add(o); o.userData.part = true; if (parent === this.root) this.risers.push({ o, y, t0: riseAt }); return o;
  }
  private box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, riseAt = 0.5, parent?: THREE.Object3D) {
    const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.castShadow = true; return this.add(me, x, y, z, riseAt, parent);
  }

  private build(s: ArtScene) {
    const red = lit(RED), white = lit(WHITE, 0.35), navy = lit(NAVY), gold = lit(GOLD, 0.5), dark = lit(0x181a22, 0.1);
    for (let i = 0; i < 8; i++) this.box(1.1, 0.5, 6.2, i % 2 ? white : red, (i - 3.5) * 1.1, 0.25, 0, 0.04 * i);
    this.box(9.2, 0.14, 0.2, gold, 0, 0.5, 3.08, 0.36); this.box(9.2, 0.14, 0.2, gold, 0, 0.5, -3.08, 0.36);
    for (const sx of [-1, 1]) this.box(0.2, 0.14, 6.2, gold, sx * 4.5, 0.5, 0, 0.36);
    this.box(9.0, 0.5, 0.2, navy, 0, 0.0, 3.2, 0.3);
    this.box(3.4, 0.3, 0.9, white, 0, 0.1, 3.7, 0.42); this.box(3.4, 0.2, 0.8, red, 0, 0.05, 4.4, 0.46);
    // lectern with presidential seal and twin microphones
    const L = this.lectern; this.root.add(L); L.position.set(0, 0.5, 0.75); this.risers.push({ o: L, y: 0.5, t0: 0.62 });
    const part = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = true; L.add(me); me.userData.part = true; return me; };
    part(1.15, 0.95, 0.62, navy, 0, 0.48, 0); part(1.25, 0.08, 0.72, gold, 0, 0.99, 0); part(1.15, 0.06, 0.06, red, 0, 0.2, 0.33); part(1.15, 0.06, 0.06, white, 0, 0.27, 0.33);
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 14), glowMat(GOLD, 1.7)); seal.rotation.x = Math.PI / 2; seal.position.set(0, 0.6, 0.33); L.add(seal); seal.userData.part = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.025, 4, 14), dark); ring.position.set(0, 0.6, 0.35); L.add(ring); ring.userData.part = true;
    part(0.05, 0.5, 0.05, dark, 0, 1.28, 0.1);
    for (const sx of [-1, 1]) { const m = part(0.09, 0.09, 0.2, dark, sx * 0.12, 1.55, 0.18); m.rotation.y = sx * -0.3; part(0.05, 0.05, 0.05, glowMat(0xff3a2a, 1.6), sx * 0.12, 1.55, 0.3); }
    // flags on tall poles (waving cloth is animated on the CPU)
    const ft = flagTexture(), bt = bannerTexture();
    s.onExit(() => { ft.dispose(); bt.dispose(); });
    for (const sx of [-1, 1]) {
      this.box(0.12, 8.2, 0.12, lit(0xcfd2d8, 0.3), sx * 4.1, 4.5, -2.4, 0.3 + (sx > 0 ? 0.08 : 0));
      this.box(0.3, 0.3, 0.3, gold, sx * 4.1, 8.7, -2.4, 0.36);
      const geo = new THREE.PlaneGeometry(3.4, 1.8, 14, 6), cloth = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: ft, side: THREE.DoubleSide }));
      this.add(cloth, sx * 4.1 - sx * 1.75, 7.6, -2.4, 0.5);
      this.flags.push({ geo, base: new Float32Array(geo.attributes.position.array as Float32Array), ph: sx });
    }
    // backdrop banner (the bullet will pierce it)
    this.banner = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 2.15), new THREE.MeshBasicMaterial({ map: bt, side: THREE.DoubleSide }));
    this.add(this.banner, 0, 3.55, -2.5, 0.55);
    this.box(7.7, 0.12, 0.1, gold, 0, 4.7, -2.52, 0.55); this.box(7.7, 0.12, 0.1, gold, 0, 2.42, -2.52, 0.55);
    // bunting along the front of the deck
    for (let i = 0; i < 17; i++) { const c = [RED, WHITE, BLUE][i % 3]; const tri = this.box(0.34, 0.4, 0.05, lit(c, 0.5), (i - 8) * 0.52, 3.2 - 0.012 * (64 - (i - 8) * (i - 8)) * 0.3, 3.15, 0.7 + i * 0.01); tri.rotation.z = Math.PI / 4; }
    // light rigs on the four corners with volumetric beams
    const cols = [BLUE, RED, WHITE, BLUE];
    [[-4.7, -3.0], [4.7, -3.0], [-4.7, 3.0], [4.7, 3.0]].forEach(([x, z], i) => {
      this.box(0.22, 9.0, 0.22, dark, x, 4.5, z, 0.2 + i * 0.05);
      const head = this.box(0.7, 0.6, 0.9, dark, x, 9.2, z, 0.3 + i * 0.05);
      const h = 12, geo = new THREE.ConeGeometry(2.4, h, 20, 1, true); geo.translate(0, -h / 2, 0);
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: { uC: { value: hdr(cols[i], 1.5) }, uA: { value: 0 }, uT: { value: 0 } },
        vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `uniform vec3 uC; uniform float uA,uT; varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vW;
          float h(vec3 p){ p=fract(p*0.3183+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
          float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
          void main(){ float f = pow(abs(dot(normalize(vN),normalize(vV))), 1.3);
            float dust = n3(floor(vW*3.0)/3.0*0.8 + vec3(0.0,-uT*0.5,uT*0.2));
            float x = f*(0.35+0.9*dust)*(0.25+0.75*vUv.y); float b = floor(clamp(x,0.0,0.999)*4.0)/3.0;
            gl_FragColor = vec4(uC*b*uA, 1.0); }`,
      });
      const cone = new THREE.Mesh(geo, mat); cone.frustumCulled = false; cone.renderOrder = 4; this.root.add(cone);
      this.beams.push({ head, cone, mat, col: cols[i], ph: i * 1.7 });
    });
    this.tickRisers(0);
  }

  // ------------------------------------------------------------ control
  beam(mode: 'sweep' | 'solo' | 'off') { this.beamMode = mode; }
  aim(p: THREE.Vector3) { this.spotAim.copy(p); }
  beat() { this.beatT = 0.18; }
  /** a bullet hole in the banner (stage-local point) */
  hole(x: number, y: number) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.16, 7), new THREE.MeshBasicMaterial({ color: 0x050308, side: THREE.DoubleSide })); m.position.set(x, y, -2.47);
    this.root.add(m); m.userData.part = true;
  }
  /** Hand the stage over to physics: every rigid part becomes debris thrown away from the blast. */
  blast(C: THREE.Vector3, power = 1) {
    if (this.blasted) return; this.blasted = true;
    this.root.updateMatrixWorld(true);
    const parts: THREE.Object3D[] = [];
    this.root.traverse(o => { if (o.userData.part && (o.parent === this.root || o.parent === this.lectern)) parts.push(o); });
    for (const p of parts) {
      this.debris.attach(p);
      const wp = p.getWorldPosition(V()), d = wp.clone().sub(C); const dist = Math.max(1.5, Math.hypot(d.x, d.z));
      const sp = (12 + 80 / dist) * power * rnd(0.7, 1.25);
      const dir = d.clone().setY(0); if (dir.lengthSq() < 1e-4) dir.set(rnd(-1, 1), 0, rnd(-1, 1)); dir.normalize();
      this.bodies.push({ m: p, v: dir.multiplyScalar(sp).setY(rnd(9, 24) * power), w: V(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)), rest: false, bounce: rnd(0.25, 0.45) });
    }
    for (const b of this.beams) b.cone.visible = false;
  }
  fadeOut(k: number) { this.fade = k; }
  get count() { return this.bodies.length; }

  // ------------------------------------------------------------ per frame
  private tickRisers(t: number) {
    for (const r of this.risers) {
      const u = ease(clamp01((t - r.t0) / 0.45));
      r.o.position.y = r.y - (1 - u) * (r.y + 5); r.o.visible = u > 0.001;
    }
  }
  private tick(dt: number) {
    if (dt <= 0) return;
    this.t += dt; const t = this.t;
    if (!this.blasted) this.tickRisers(t); else this.tickDebris(dt);
    for (const f of this.flags) {
      const p = f.geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = f.base[i * 3], y = f.base[i * 3 + 1], u = (x + 1.7) / 3.4, amp = (f.ph > 0 ? u : 1 - u) * 0.45;
        p.setZ(i, Math.sin(u * 7 - t * 6 + y * 1.3 + f.ph) * amp); p.setY(i, y + Math.sin(u * 5 - t * 4 + f.ph) * 0.12 * amp);
      }
      p.needsUpdate = true;
    }
    this.beatT = Math.max(0, this.beatT - dt);
    if (this.blasted) return;
    const tgt = this.world(this.spotAim.x, this.spotAim.y, this.spotAim.z);
    for (const b of this.beams) {
      const head = b.head.getWorldPosition(V());
      const sway = this.beamMode === 'sweep' ? 1 : 0.12;
      const aim = tgt.clone().add(V(Math.sin(t * 1.3 + b.ph) * 3.4 * sway, Math.sin(t * 0.9 + b.ph * 2) * 0.6 * sway, Math.cos(t * 1.1 + b.ph) * 3.0 * sway));
      const dir = aim.sub(head).normalize();
      b.cone.position.copy(head); b.cone.quaternion.setFromUnitVectors(V(0, -1, 0), dir);
      const base = this.beamMode === 'off' ? 0 : this.beamMode === 'solo' ? (b.col === WHITE ? 1.5 : 0.0) : 1;
      const a = base * (this.beatT > 0 ? 1.9 : 1) * this.fade * clamp01((t - 0.55) / 0.4);
      b.mat.uniforms.uA.value += (a - b.mat.uniforms.uA.value) * Math.min(1, dt * 10); b.mat.uniforms.uT.value = t;
    }
  }
  private tickDebris(dt: number) {
    for (const b of this.bodies) {
      if (!b.rest) {
        b.v.y -= 26 * dt; b.m.position.addScaledVector(b.v, dt);
        b.m.rotation.x += b.w.x * dt; b.m.rotation.y += b.w.y * dt; b.m.rotation.z += b.w.z * dt;
        if (b.m.position.y < 0.2) {
          b.m.position.y = 0.2;
          if (Math.abs(b.v.y) > 4) { b.v.y *= -b.bounce; b.v.x *= 0.7; b.v.z *= 0.7; b.w.multiplyScalar(0.6); } else { b.v.set(0, 0, 0); b.rest = true; }
        }
      }
      if (this.fade < 1) b.m.scale.setScalar(Math.max(0.001, this.fade));
    }
  }
}

/** Confetti with real flutter physics: cannon bursts, a balloon-drop rain, settling on the deck and floor, then blown away. */
export class Confetti {
  private n = 520; private mesh: THREE.InstancedMesh;
  private p: Float32Array; private v: Float32Array; private ph: Float32Array; private fr: Float32Array; private st: Uint8Array; private age: Float32Array;
  private ptr = 0; private t = 0; private dummy = new THREE.Object3D(); private col = new THREE.Color(); private fade = 1; private cols = [RED, WHITE, BLUE, GOLD, 0xff5a7a, 0x8fd0ff];
  constructor(s: ArtScene) {
    const n = this.n = s.full ? 420 : 190;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.ph = new Float32Array(n); this.fr = new Float32Array(n); this.st = new Uint8Array(n); this.age = new Float32Array(n);
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.12), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: 0xffffff }), n);
    this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) { this.mesh.setColorAt(i, this.col.set(this.cols[i % this.cols.length]).multiplyScalar(1.15)); this.ph[i] = Math.random() * 6.28; this.fr[i] = rnd(4, 11); this.dummy.scale.setScalar(0); this.dummy.updateMatrix(); this.mesh.setMatrixAt(i, this.dummy.matrix); }
    put(s, this.mesh, s.def.dur + 2);
    drive(s, s.def.dur + 2, dt => this.tick(dt));
  }
  private spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number) {
    const i = this.ptr++ % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.st[i] = 1; this.age[i] = 0;
    this.mesh.setColorAt(i, this.col.set(this.cols[Math.floor(Math.random() * this.cols.length)]).multiplyScalar(1.15)); if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  burst(at: THREE.Vector3, dir: THREE.Vector3, count: number, spread = 0.55, speed = 15) {
    for (let k = 0; k < count; k++) {
      const d = dir.clone().add(V(rnd(-spread, spread), rnd(-spread * 0.4, spread * 0.6), rnd(-spread, spread))).normalize().multiplyScalar(speed * rnd(0.45, 1.1));
      this.spawn(at.x + rnd(-0.2, 0.2), at.y, at.z + rnd(-0.2, 0.2), d.x, d.y, d.z);
    }
  }
  rain(c: THREE.Vector3, r: number, y: number, count: number) { for (let k = 0; k < count; k++) { const a = Math.random() * 6.28, rr = Math.sqrt(Math.random()) * r; this.spawn(c.x + Math.cos(a) * rr, y + rnd(0, 3), c.z + Math.sin(a) * rr, rnd(-0.6, 0.6), rnd(-1, 0), rnd(-0.6, 0.6)); } }
  /** shockwave: everything alive is flung outward and set alight */
  blast(C: THREE.Vector3) {
    for (let i = 0; i < this.n; i++) {
      if (!this.st[i]) continue;
      const dx = this.p[i * 3] - C.x, dz = this.p[i * 3 + 2] - C.z, d = Math.max(1, Math.hypot(dx, dz)), sp = 20 + 160 / d;
      this.v[i * 3] = dx / d * sp * rnd(0.6, 1.2); this.v[i * 3 + 2] = dz / d * sp * rnd(0.6, 1.2); this.v[i * 3 + 1] = rnd(6, 30); this.st[i] = 3; this.age[i] = 0;
      this.mesh.setColorAt(i, this.col.set(Math.random() < 0.5 ? 0xffb040 : 0xff5a1a).multiplyScalar(2.2));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  fadeOut(k: number) { this.fade = k; }
  private tick(dt: number) {
    if (dt <= 0) return; this.t += dt;
    const d = this.dummy;
    for (let i = 0; i < this.n; i++) {
      const s = this.st[i]; if (!s) continue;
      const o = i * 3; this.age[i] += dt;
      if (s === 1 || s === 3) {
        const drag = s === 1 ? 2.1 : 0.45, grav = s === 1 ? 4.2 : 16;
        const k = Math.exp(-drag * dt); this.v[o] *= k; this.v[o + 1] = this.v[o + 1] * k - grav * dt; this.v[o + 2] *= k;
        if (s === 1) { this.v[o] += Math.sin(this.t * this.fr[i] * 0.35 + this.ph[i]) * 3.2 * dt; this.v[o + 2] += Math.cos(this.t * this.fr[i] * 0.3 + this.ph[i] * 1.7) * 3.2 * dt; }
        this.p[o] += this.v[o] * dt; this.p[o + 1] += this.v[o + 1] * dt; this.p[o + 2] += this.v[o + 2] * dt;
        if (this.p[o + 1] < 0.04) { if (s === 3) { this.st[i] = 0; d.scale.setScalar(0); d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix); continue; } this.p[o + 1] = 0.04 + Math.random() * 0.02; this.st[i] = 2; }
      }
      const spin = this.t * this.fr[i] + this.ph[i], flat = this.st[i] === 2;
      d.position.set(this.p[o], this.p[o + 1], this.p[o + 2]);
      d.rotation.set(flat ? -Math.PI / 2 : spin, flat ? this.ph[i] : spin * 0.6, flat ? 0 : spin * 0.37);
      const life = this.st[i] === 3 ? Math.max(0, 1 - this.age[i] / 1.4) : 1;
      d.scale.setScalar(Math.min(1, this.age[i] * 6 + 0.2) * life * this.fade); d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix);
      if (life <= 0) this.st[i] = 0;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Phone-light / glow-stick crowd surrounding the victim: pixel silhouettes with bobbing lights. */
export class Crowd {
  private bodies: THREE.InstancedMesh; private sticks: THREE.InstancedMesh; private n = 60; private t = 0; private d = new THREE.Object3D(); private pos: THREE.Vector3[] = []; private ph: number[] = []; private k = 0; private fade = 1;
  constructor(s: ArtScene, S: THREE.Vector3, yaw: number) {
    this.n = s.full ? 54 : 29;
    this.bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 1.3, 0.45), new THREE.MeshBasicMaterial({ color: 0x1a2340 }), this.n);
    this.sticks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.55, 0.1), new THREE.MeshBasicMaterial({ color: 0xffffff }), this.n);
    const c = new THREE.Color();
    for (let i = 0; i < this.n; i++) {
      const a = yaw + rnd(-0.85, 0.85), r = rnd(14.5, 25);
      this.pos.push(V(S.x + Math.sin(a) * r, 0, S.z + Math.cos(a) * r)); this.ph.push(Math.random() * 6.28);
      this.sticks.setColorAt(i, c.set([RED, WHITE, BLUE, GOLD][i % 4]).multiplyScalar(2.6));
    }
    for (const m of [this.bodies, this.sticks]) { m.frustumCulled = false; put(s, m, s.def.dur + 2); }
    drive(s, s.def.dur + 2, dt => this.tick(dt));
  }
  cheer(k: number) { this.k = k; }
  fadeOut(k: number) { this.fade = k; }
  private tick(dt: number) {
    this.t += dt; const d = this.d;
    for (let i = 0; i < this.n; i++) {
      const p = this.pos[i], up = clamp01((this.t - 0.7 - i * 0.012) * 3) * this.fade, bob = Math.abs(Math.sin(this.t * (4 + this.k * 3) + this.ph[i])) * (0.2 + this.k * 0.5);
      d.rotation.set(0, 0, 0); d.position.set(p.x, 0.65 * up + bob * 0.3, p.z); d.scale.set(up, up, up); d.updateMatrix(); this.bodies.setMatrixAt(i, d.matrix);
      d.position.set(p.x + 0.35, 1.9 * up + bob * 1.2, p.z); d.rotation.z = Math.sin(this.t * 5 + this.ph[i]) * 0.35; d.updateMatrix(); this.sticks.setMatrixAt(i, d.matrix);
    }
    this.bodies.instanceMatrix.needsUpdate = true; this.sticks.instanceMatrix.needsUpdate = true;
  }
}

/** An arc of sound radiating from the lectern, banded red / white / blue. */
export function speechWave(s: ArtScene, from: THREE.Vector3, dir: THREE.Vector3, col: number, life = 0.75, r1 = 7) {
  const mat = new THREE.MeshBasicMaterial({ color: hdr(col, 2.2), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 28, 1, Math.PI / 2 - 0.9, 1.8), mat);
  m.position.copy(from); m.quaternion.setFromUnitVectors(V(0, 0, 1), dir.clone().normalize());
  put(s, m, life, k => { const a = 1 - k, e = 1 - Math.pow(1 - a, 2.4); m.scale.setScalar(0.4 + e * r1); mat.opacity = Math.pow(k, 0.8); });
}

/** The bullet: gold slug, mach cone, vapour sparks and a keyed screen-space air tear. */
export class Bullet {
  readonly group = new THREE.Group(); private cone: THREE.Mesh; private pos = V(); private on = false; private t = 0;
  constructor(private s: ArtScene, private a: THREE.Vector3, private b: THREE.Vector3) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8), glowMat(0xffe9a0, 1.6)); body.rotation.x = Math.PI / 2; this.group.add(body);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 8), glowMat(0xffffff, 3)); tip.rotation.x = Math.PI / 2; tip.position.z = 0.37; this.group.add(tip);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 8), glowMat(0xff3a2a, 1.5)); band.rotation.x = Math.PI / 2; band.position.z = -0.12; this.group.add(band);
    const cg = new THREE.ConeGeometry(0.55, 2.8, 14, 1, true); cg.rotateX(-Math.PI / 2); cg.translate(0, 0, -1.4);
    const cm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform float uT; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float f=1.0-abs(dot(normalize(vN),normalize(vV))); float rings = step(0.5, fract(vUv.y*9.0 - uT*6.0)); float a = floor(f*3.0)/3.0*(0.35+0.65*rings)*smoothstep(0.0,0.5,vUv.y); gl_FragColor=vec4(vec3(0.7,0.85,1.0)*a*1.4,1.0); }`,
    });
    this.cone = new THREE.Mesh(cg, cm); this.group.add(this.cone);
    this.group.visible = false;
    put(s, this.group, s.def.dur + 2, (_k, dt) => this.tick(dt));
  }
  fire() { this.on = true; this.t = 0; this.group.visible = true; this.pos.copy(this.a); }
  /** u in [0,1] along the path (driven by script time so slow-motion stays in sync) */
  at(u: number) {
    if (!this.on) return;
    this.pos.lerpVectors(this.a, this.b, clamp01(u));
    this.group.position.copy(this.pos); this.group.lookAt(this.b);
    this.group.visible = u < 1;
  }
  private tick(dt: number) {
    if (!this.on || !this.group.visible || dt <= 0) return; this.t += dt;
    (this.cone.material as THREE.ShaderMaterial).uniforms.uT.value = this.t;
    const g = this.s.g, post = g.post, fx = g.fx;
    post.warpKey('rally-bullet', this.pos, 1, 2.6, 0.75);
    const dir = this.b.clone().sub(this.a).normalize(), back = this.pos.clone().addScaledVector(dir, -3.4);
    if (Math.random() < 0.5) post.cutLine(back, this.pos, 0.2, 0.025);
    const ang = this.t * 40;
    for (let i = 0; i < 2; i++) { const o = this.pos.clone().addScaledVector(dir, -0.4 - i * 0.6); o.x += Math.cos(ang + i * 3) * 0.2; o.y += Math.sin(ang + i * 3) * 0.2; fx.sparks(o, 1, i ? 0xffffff : 0xffe08a, 1.5, 0.03); }
  }
}

/** The red button: a pedestal and a domed key with a pulsing halo, attached to the hand each frame. */
export class RedButton {
  readonly g = new THREE.Group(); private dome: THREE.Mesh; private halo: THREE.Mesh; private press = 0; private t = 0; private k = 0;
  constructor(s: ArtScene, private follow: () => THREE.Vector3) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.34), lit(0x20232c, 0.1)); this.g.add(base);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.05, 12), lit(GOLD, 0.6)); rim.position.y = 0.07; this.g.add(rim);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), glowMat(0xff2418, 2.4)); this.dome.position.y = 0.1; this.g.add(this.dome);
    this.halo = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 20), new THREE.MeshBasicMaterial({ color: hdr(0xff2a1a, 2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0.8 })); this.halo.rotation.x = -Math.PI / 2; this.halo.position.y = 0.12; this.g.add(this.halo);
    this.g.visible = false; put(s, this.g, s.def.dur + 2, (_k, dt) => this.tick(dt));
  }
  show(k: number) { this.k = k; }
  push(v: number) { this.press = v; }
  private tick(dt: number) {
    this.t += dt; this.g.visible = this.k > 0.01;
    this.g.position.copy(this.follow()); this.g.scale.setScalar(this.k * 1.05);
    this.dome.position.y = 0.1 - this.press * 0.045; this.halo.scale.setScalar(1 + (Math.sin(this.t * 9) * 0.5 + 0.5) * 0.35 + this.press * 0.6);
    (this.halo.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.45 * (Math.sin(this.t * 9) * 0.5 + 0.5);
  }
}
