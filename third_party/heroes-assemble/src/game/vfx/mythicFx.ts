import * as THREE from 'three';
import { P_EMBER, P_STREAK, type FX } from '../fx';
import { box, toon } from '../rig';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const hdr = (col: number, k: number) => new THREE.Color(col).multiplyScalar(k);
const ADD = (color: number, opacity = 1, k = 2.0) =>
  new THREE.MeshBasicMaterial({
    color: hdr(color, k),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

const NOISE_GLSL = `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1.,0.)), f.x), mix(h21(i+vec2(0.,1.)), h21(i+vec2(1.,1.)), f.x), f.y);
}
float fbm(vec2 p){
  float s = 0., a = 0.55;
  for(int i=0;i<3;i++){ s += a * vnoise(p); p *= 2.13; a *= 0.5; }
  return s;
}`;

const UV_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

// ---- 1. Dragon Crescent Blade-Qi Wave Shader (Vân Trường) ----
const BLADE_WAVE_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol; uniform vec3 uAcc;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  float x = vUv.x;
  float y = abs(vUv.y - 0.5) * 2.;
  float curve = x - y * y * 0.48;
  float edge = smoothstep(0.18, 0.72, curve) * (1. - smoothstep(0.86, 1.0, curve));
  float n = fbm(vec2(x * 8. - uTime * 9., y * 6. + uTime * 3.));
  float q = floor((edge + n * 0.25) * 5.) / 5.;
  vec3 c = mix(uCol * 1.4, uAcc * 2.5, smoothstep(0.45, 0.9, q));
  float core = smoothstep(0.76, 0.96, curve);
  c += vec3(2.8, 3.2, 2.2) * core;
  float a = smoothstep(0.08, 0.35, edge) * (1. - smoothstep(0.75, 1.0, y)) * uA;
  if(a < 0.04) discard;
  gl_FragColor = vec4(c * a, a);
}`;

// ---- 2. Whirlwind Glaive Vortex Ribbon Shader (Vân Trường) ----
const VORTEX_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol; uniform vec3 uAcc;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  float s = sin(vUv.x * 18. - uTime * 14.) * 0.5 + 0.5;
  float n = vnoise(vec2(vUv.x * 12. - uTime * 10., vUv.y * 5.));
  float band = smoothstep(0.15, 0.75, s * 0.7 + n * 0.4) * (1. - abs(vUv.y - 0.5) * 1.85);
  float qb = floor(band * 4.) / 4.;
  vec3 c = mix(uCol * 1.6, uAcc * 2.4, qb);
  float a = clamp(band * 1.3, 0., 1.) * uA;
  if(a < 0.04) discard;
  gl_FragColor = vec4(c * a, a);
}`;

// ---- 3. Mythic Golden Cloud / Staff Ring Shader (Linh Hầu) ----
const MYTHIC_CLOUD_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol; uniform vec3 uAcc;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  vec2 p = (vUv - 0.5) * 2.;
  float r = length(p);
  if(r > 1.) discard;
  float sw = fbm(vec2(atan(p.y, p.x) * 2.5 + uTime * 3.5, r * 5. - uTime * 4.));
  float ring = smoothstep(0.32, 0.72, r) * (1. - smoothstep(0.78, 1.0, r));
  float q = floor((ring + sw * 0.35) * 5.) / 5.;
  vec3 c = mix(uCol * 1.7, uAcc * 2.8, smoothstep(0.4, 0.9, q));
  float a = smoothstep(0.1, 0.45, ring + (1. - r) * 0.25) * uA;
  if(a < 0.04) discard;
  gl_FragColor = vec4(c * a, a);
}`;

export class MythicFX {
  private fx: FX;
  private scene: THREE.Scene;
  private items: { obj: THREE.Object3D; t: number; dur: number; tick: (dt: number, k: number) => void }[] = [];

  constructor(fx: FX) {
    this.fx = fx;
    this.scene = fx.scene;
  }

  private addItem(obj: THREE.Object3D, dur: number, tick: (dt: number, k: number) => void) {
    this.scene.add(obj);
    this.items.push({ obj, t: 0, dur, tick });
  }

  update(dt: number) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.t += dt;
      const k = Math.min(1, it.t / Math.max(0.001, it.dur));
      it.tick(dt, k);
      if (it.t >= it.dur) {
        this.scene.remove(it.obj);
        it.obj.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry && m.userData.ownGeo) m.geometry.dispose();
          if (m.material) {
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mt) => mt.dispose());
          }
        });
        this.items.splice(i, 1);
      }
    }
  }

  clear() {
    for (const it of this.items) this.scene.remove(it.obj);
    this.items.length = 0;
  }

  /** Creates a glowing HDR Dragon Blade-Qi crescent projectile mesh for Vân Trường */
  makeBladeWave(scale = 1.3, tilt = 0.15, col = 0x26e89a, acc = 0xffd24a): THREE.Group {
    const grp = new THREE.Group();
    const uni = {
      uTime: { value: 0 },
      uA: { value: 1 },
      uCol: { value: new THREE.Color(col) },
      uAcc: { value: new THREE.Color(acc) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: uni,
      vertexShader: UV_VS,
      fragmentShader: BLADE_WAVE_FS,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const geo = new THREE.PlaneGeometry(2.8 * scale, 1.5 * scale);
    const m1 = new THREE.Mesh(geo, mat);
    m1.rotation.order = 'YXZ';
    m1.rotation.y = Math.PI / 2;
    m1.rotation.x = tilt;
    m1.userData.ownGeo = true;
    grp.add(m1);

    const coreMat = ADD(acc, 0.9, 2.6);
    const coreGeo = new THREE.RingGeometry(0.95 * scale, 1.28 * scale, 18, 1, -Math.PI * 0.45, Math.PI * 0.9);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.rotation.y = Math.PI / 2;
    core.rotation.z = tilt;
    core.userData.ownGeo = true;
    grp.add(core);
    grp.userData.uni = uni;
    this.scene.add(grp);
    return grp;
  }

  /** Swirling emerald-gold wind vortex around Vân Trường */
  spawnVortex(pos: THREE.Vector3, radius = 2.6, height = 2.3, dur = 0.5, col = 0x26e89a, acc = 0xffd24a) {
    const grp = new THREE.Group();
    grp.position.copy(pos);
    const uni = {
      uTime: { value: 0 },
      uA: { value: 1 },
      uCol: { value: new THREE.Color(col) },
      uAcc: { value: new THREE.Color(acc) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: uni,
      vertexShader: UV_VS,
      fragmentShader: VORTEX_FS,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cylGeo = new THREE.CylinderGeometry(radius * 1.15, radius * 0.48, height, 20, 1, true);
    const mesh = new THREE.Mesh(cylGeo, mat);
    mesh.position.y = height * 0.5;
    mesh.userData.ownGeo = true;
    grp.add(mesh);

    const ringGeo = new THREE.RingGeometry(radius * 0.65, radius * 1.05, 24);
    const ring = new THREE.Mesh(ringGeo, ADD(acc, 0.75, 2.2));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    ring.userData.ownGeo = true;
    grp.add(ring);

    this.addItem(grp, dur, (dt, k) => {
      uni.uTime.value += dt;
      uni.uA.value = (1 - k) * (k < 0.15 ? k / 0.15 : 1);
      grp.rotation.y += dt * 14;
      const sc = 0.8 + k * 0.45;
      grp.scale.set(sc, 1 + k * 0.25, sc);
      (ring.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.7;
    });
  }

  /** Flying pixel-art rock / earth debris chunks on heavy glaive or giant pillar impact */
  spawnDebris(pos: THREE.Vector3, count = 10, power = 1, col = 0x4e463e, glowCol = 0x26e89a) {
    const grp = new THREE.Group();
    grp.position.copy(pos);
    const chunks: { m: THREE.Mesh; vx: number; vy: number; vz: number; rx: number; ry: number }[] = [];
    for (let i = 0; i < count; i++) {
      const s = rnd(0.14, 0.34) * Math.min(1.6, power);
      const geo = new THREE.BoxGeometry(s, s * rnd(0.6, 1.3), s);
      const mat = new THREE.MeshToonMaterial({ color: i % 4 === 0 ? glowCol : col, emissive: i % 4 === 0 ? glowCol : 0x000000, emissiveIntensity: i % 4 === 0 ? 0.6 : 0 });
      const m = new THREE.Mesh(geo, mat);
      m.userData.ownGeo = true;
      const a = Math.random() * Math.PI * 2;
      const sp = rnd(3.2, 8.5) * power;
      m.position.set(Math.cos(a) * rnd(0.3, 1.1), 0.15, Math.sin(a) * rnd(0.3, 1.1));
      grp.add(m);
      chunks.push({ m, vx: Math.cos(a) * sp, vy: rnd(5.0, 10.5) * power, vz: Math.sin(a) * sp, rx: rnd(-9, 9), ry: rnd(-9, 9) });
    }
    this.addItem(grp, 0.85, (dt, k) => {
      for (const c of chunks) {
        c.vy -= 24 * dt;
        c.m.position.x += c.vx * dt;
        c.m.position.y = Math.max(0.05, c.m.position.y + c.vy * dt);
        c.m.position.z += c.vz * dt;
        c.m.rotation.x += c.rx * dt;
        c.m.rotation.y += c.ry * dt;
        c.m.scale.setScalar(Math.max(0.01, 1 - Math.max(0, k - 0.55) / 0.45));
      }
    });
  }

  /** Glowing dimensional cut slash scar across arena space + ground fissure */
  spawnSpaceRift(pos: THREE.Vector3, yaw: number, length = 7, roll = 0, col = 0x26e89a, acc = 0xffd24a, dur = 0.85) {
    const grp = new THREE.Group();
    grp.position.copy(pos);
    grp.rotation.y = yaw;
    const slashGeo = new THREE.PlaneGeometry(0.36, length);
    const slashMat = ADD(acc, 1, 3.2);
    const m1 = new THREE.Mesh(slashGeo, slashMat);
    m1.position.y = 1.4;
    m1.rotation.z = roll;
    m1.rotation.y = Math.PI / 2;
    m1.userData.ownGeo = true;
    grp.add(m1);

    const haloGeo = new THREE.PlaneGeometry(1.1, length * 1.12);
    const haloMat = ADD(col, 0.75, 2.0);
    const m2 = new THREE.Mesh(haloGeo, haloMat);
    m2.position.y = 1.4;
    m2.rotation.z = roll;
    m2.rotation.y = Math.PI / 2;
    m2.userData.ownGeo = true;
    grp.add(m2);

    const scarGeo = new THREE.PlaneGeometry(0.55, length);
    const scarMat = ADD(col, 0.85, 2.2);
    const scar = new THREE.Mesh(scarGeo, scarMat);
    scar.rotation.x = -Math.PI / 2;
    scar.position.set(0, 0.04, length * 0.28);
    scar.userData.ownGeo = true;
    grp.add(scar);

    this.addItem(grp, dur, (_dt, k) => {
      const f = Math.max(0, 1 - k);
      slashMat.opacity = f;
      haloMat.opacity = f * 0.7;
      scarMat.opacity = f * 0.85;
      m1.scale.x = 1 + k * 0.6;
      m2.scale.x = 1 + k * 1.5;
    });
  }

  /** Golden concentric morph ring when Linh Hầu extends/shrinks his Như Ý staff */
  spawnStaffRing(pos: THREE.Vector3, dir: THREE.Vector3, radius = 0.65, col = 0xffcb3b, dur = 0.34) {
    const grp = new THREE.Group();
    grp.position.copy(pos);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    grp.quaternion.copy(q);

    const rGeo = new THREE.RingGeometry(radius * 0.55, radius, 16);
    const rMat = ADD(col, 0.95, 2.6);
    const mesh = new THREE.Mesh(rGeo, rMat);
    mesh.userData.ownGeo = true;
    grp.add(mesh);

    this.addItem(grp, dur, (_dt, k) => {
      const s = 0.7 + k * 1.75;
      grp.scale.setScalar(s);
      rMat.opacity = (1 - k) * 0.95;
    });
  }

  /** Voxel Cân Đẩu Vân (Somersault Cloud) platform mesh */
  makeCloud(scale = 1): THREE.Group {
    const grp = new THREE.Group();
    const C1 = toon(0xfff5d6, 0xffc83b);
    const C2 = toon(0xffdfa0, 0xffa61a);
    const puffs: [number, number, number, number, number, number][] = [
      [0, 0, 0, 1.1, 0.34, 1.3],
      [0.55, -0.04, 0.15, 0.72, 0.28, 0.85],
      [-0.55, -0.04, -0.1, 0.72, 0.28, 0.85],
      [0.2, 0.14, -0.38, 0.65, 0.25, 0.72],
      [-0.22, 0.12, 0.38, 0.65, 0.25, 0.72],
    ];
    for (let i = 0; i < puffs.length; i++) {
      const [x, y, z, w, h, d] = puffs[i];
      const m = box(grp, w * scale, h * scale, d * scale, i % 2 === 0 ? C1 : C2, x * scale, y * scale, z * scale);
      m.castShadow = false;
    }
    const auraGeo = new THREE.PlaneGeometry(2.6 * scale, 2.6 * scale);
    const auraMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uA: { value: 0.75 },
        uCol: { value: new THREE.Color(0xffcb3b) },
        uAcc: { value: new THREE.Color(0xfff6cf) },
      },
      vertexShader: UV_VS,
      fragmentShader: MYTHIC_CLOUD_FS,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const aura = new THREE.Mesh(auraGeo, auraMat);
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = -0.12 * scale;
    grp.add(aura);
    grp.userData.auraMat = auraMat;
    return grp;
  }

  /** Golden spirit-hair mist burst for clone spawn / vanish / trickster swap */
  spawnClonePoof(pos: THREE.Vector3, scale = 1, col = 0xffcb3b) {
    const grp = new THREE.Group();
    grp.position.copy(pos).setY(pos.y + 0.95);
    const uni = {
      uTime: { value: 0 },
      uA: { value: 1 },
      uCol: { value: new THREE.Color(col) },
      uAcc: { value: new THREE.Color(0xffffff) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: uni,
      vertexShader: UV_VS,
      fragmentShader: MYTHIC_CLOUD_FS,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const pGeo = new THREE.PlaneGeometry(2.4 * scale, 2.4 * scale);
    const p1 = new THREE.Mesh(pGeo, mat);
    const p2 = new THREE.Mesh(pGeo, mat);
    p2.rotation.y = Math.PI / 2;
    p1.userData.ownGeo = true;
    p2.userData.ownGeo = true;
    grp.add(p1, p2);

    this.fx.dustPuff(pos, 14 * scale, 0xffe090);
    for (let i = 0; i < 12; i++) {
      this.fx.glow.spawn(
        pos.x + rnd(-0.4, 0.4), pos.y + rnd(0.2, 1.5), pos.z + rnd(-0.4, 0.4),
        rnd(-4.5, 4.5), rnd(1.5, 5.5), rnd(-4.5, 4.5),
        rnd(0.28, 0.55), rnd(0.08, 0.14), i % 2 === 0 ? col : 0x58e8ff, -2, 2,
        { kind: P_EMBER, hdr: 2.5 },
      );
    }

    this.addItem(grp, 0.42, (dt, k) => {
      uni.uTime.value += dt;
      uni.uA.value = 1 - k;
      grp.scale.setScalar(0.65 + k * 1.25);
      grp.rotation.y += dt * 7;
    });
  }

  /** Voxel golden-stone trickster decoy statue left when Linh Hầu shape-shifts */
  spawnDecoyStatue(pos: THREE.Vector3, yaw: number, dur = 0.9) {
    const grp = new THREE.Group();
    grp.position.copy(pos);
    grp.rotation.y = yaw;
    const STONE = toon(0xc29f58, 0x3b2a08);
    const GOLD = toon(0xffcf40, 0x7a4e00);
    box(grp, 0.48, 0.95, 0.32, STONE, 0, 0.55, 0);
    box(grp, 0.34, 0.36, 0.32, STONE, 0, 1.25, 0);
    box(grp, 0.38, 0.08, 0.36, GOLD, 0, 1.38, 0);
    box(grp, 0.68, 0.16, 0.22, STONE, 0, 0.95, 0.08);
    grp.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).userData.ownGeo = true; });

    this.addItem(grp, dur, (_dt, k) => {
      if (k > 0.72) {
        const s = Math.max(0.01, 1 - (k - 0.72) / 0.28);
        grp.scale.setScalar(s);
      }
      if (k > 0.95) this.spawnClonePoof(pos, 0.85);
    });
  }

  /** Giant Pillar cosmic impact burst (sky beam + shock rings + debris) */
  spawnPillarCrash(pos: THREE.Vector3, radius = 4.5, col = 0xffcb3b) {
    this.fx.ring(pos, radius * 1.4, col, 0.55);
    this.fx.ring(pos, radius * 0.85, 0xffffff, 0.38);
    this.fx.pillar(pos.clone(), col, radius * 0.45, 0.65, 14);
    this.spawnDebris(pos, 16, 1.4, 0x5c4b37, col);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      this.fx.glow.spawn(
        pos.x + Math.cos(a) * 0.8, pos.y + 0.35, pos.z + Math.sin(a) * 0.8,
        Math.cos(a) * rnd(6, 14), rnd(2, 7), Math.sin(a) * rnd(6, 14),
        0.4, 0.14, i % 2 === 0 ? col : 0x58e8ff, -1, 2.5,
        { kind: P_STREAK, hdr: 2.8 },
      );
    }
  }
}
