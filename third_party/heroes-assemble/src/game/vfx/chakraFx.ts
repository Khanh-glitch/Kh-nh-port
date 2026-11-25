import * as THREE from 'three';
import { FX, THEMES, ADD, hdr, rnd, randSphere, NOISE, UV_VS, P_STREAK, P_EMBER, ZV, UP, type FxTheme } from '../fx';
import { audio } from '../audio';

// =====================================================================================
//  CHAKRA FX — Visual language for Naruto Uzumaki.
//  High-speed spiraling wind-chakra spheres (Rasengan), 4-bladed supersonic wind discs
//  (Rasenshuriken), expanding cellular vortex domes, ninja summon smoke clouds,
//  Yellow-Flash Shunshin streaks, and blazing golden Kurama chakra constructs.
// =====================================================================================

const N_VS = `varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

const RASENGAN_FS = `
uniform vec3 uCol; uniform vec3 uHot; uniform float uTime; uniform float uSeed;
varying vec2 vUv; varying vec3 vN;
${NOISE}
void main(){
  float fres = pow(1.0 - abs(vN.z), 1.45);
  float core = pow(max(0.0, abs(vN.z)), 2.2);
  float s1 = sin((vUv.y * 18.0 + vUv.x * 12.0) - uTime * 34.0 + uSeed);
  float s2 = sin((vUv.y * 22.0 - vUv.x * 16.0) + uTime * 28.0);
  float n = vnoise(vUv * vec2(10.0, 14.0) - vec2(uTime * 12.0, uTime * 18.0));
  float bands = smoothstep(0.2, 0.9, s1 * 0.5 + s2 * 0.5 + n * 0.6);
  vec3 c = uHot * (core * 2.8 + bands * 1.6) + uCol * (fres * 2.6 + bands * 1.9 + 0.5);
  float a = clamp(0.55 + fres * 0.45 + bands * 0.3, 0.0, 1.0);
  gl_FragColor = vec4(c * a, 1.0);
}`;

const SHURIKEN_FS = `
uniform vec3 uCol; uniform vec3 uHot; uniform float uTime;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 q = (vUv - 0.5) * 2.0;
  float r = length(q);
  if (r > 1.0 || r < 0.14) discard;
  float a = atan(q.y, q.x) - uTime * 28.0 + r * 3.4;
  float blade = pow(max(0.0, cos(a * 2.0)), 3.2);
  float edge = smoothstep(0.98, 0.35 + blade * 0.58, r) * smoothstep(0.14, 0.26, r);
  float streak = vnoise(vec2(r * 14.0, a * 4.0 - uTime * 20.0));
  float rim = smoothstep(0.12, 0.0, abs(r - (0.38 + blade * 0.54))) * 1.8;
  vec3 c = uHot * (rim + blade * 1.4 * edge) + uCol * (edge * (0.9 + streak * 1.5));
  float alpha = edge * (0.65 + blade * 0.35);
  if (alpha < 0.04) discard;
  gl_FragColor = vec4(c * alpha, 1.0);
}`;

const VORTEX_DOME_FS = `
uniform vec3 uCol; uniform vec3 uHot; uniform float uT; uniform float uTime; uniform float uReadability;
varying vec2 vUv; varying vec3 vN;
${NOISE}
void main(){
  float fres = pow(1.0 - abs(vN.z), 1.3);
  float spiral = sin(vUv.y * 28.0 + vUv.x * 18.0 - uTime * 36.0);
  float n = vnoise(vUv * vec2(16.0, 10.0) - vec2(uTime * 16.0, uTime * 10.0));
  float erode = smoothstep(uT * 1.2 - 0.25, uT * 1.2 + 0.05, n * 0.7 + spiral * 0.3 + 0.3);
  vec3 c = uHot * (pow(max(0.0, spiral), 3.0) * 2.5 + (1.0 - uT) * 1.5) + uCol * (fres * 2.6 + n * 1.8);
  float a = erode * (1.0 - uT * uT) * (0.45 + fres * 0.55);
  // Keep a hot rim around a readable interior. Both the caster and the
  // reaction behind the vortex get a silhouette, without shrinking the spell.
  float coreVeil = 1.0 - uReadability * mix(.63, .15, fres);
  gl_FragColor = vec4(c * a * coreVeil, 1.0);
}`;

export class ChakraFX {
  fx: FX;
  th: FxTheme = THEMES.naruto;

  constructor(fx: FX) {
    this.fx = fx;
  }

  /** Builds a multi-layered spiraling Rasengan sphere that can be mounted to a hand or launched */
  makeRasengan(variant: 'blue' | 'gold' | 'lava' = 'blue') {
    const col = variant === 'blue' ? 0x45d8ff : variant === 'gold' ? 0xff9a1f : 0xff3b1f;
    const hot = variant === 'blue' ? 0xffffff : 0xfff2a8;
    const grp = new THREE.Group();

    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), ADD(hot, 1, 3.6));
    const shellMat = new THREE.ShaderMaterial({
      vertexShader: N_VS,
      fragmentShader: RASENGAN_FS,
      uniforms: {
        uCol: { value: hdr(col, 1.35) },
        uHot: { value: hdr(hot, 1.25) },
        uTime: this.fx.timeU,
        uSeed: { value: Math.random() * 10 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 2), shellMat);
    const ring1 = new THREE.Mesh(this.fx.ringGeo, ADD(col, 0.85, 2.4));
    ring1.scale.setScalar(0.75);
    const ring2 = new THREE.Mesh(this.fx.ringGeo, ADD(hot, 0.75, 2.2));
    ring2.scale.setScalar(0.68);
    ring2.rotation.x = Math.PI / 2;

    grp.add(core, shell, ring1, ring2);
    grp.children.forEach((c) => (c.renderOrder = 6));
    grp.userData = { shell, ring1, ring2, shellMat, noGhost: true };
    return grp;
  }

  /** Builds a 4-bladed spinning Rasenshuriken projectile mesh */
  makeRasenshuriken(variant: 'wind' | 'kurama' = 'wind') {
    const col = variant === 'wind' ? 0x58e4ff : 0xff8c1a;
    const hot = variant === 'wind' ? 0xffffff : 0xffe875;
    const grp = new THREE.Group();
    const core = this.makeRasengan(variant === 'wind' ? 'blue' : 'gold');
    core.scale.setScalar(0.95);

    const discMat = new THREE.ShaderMaterial({
      vertexShader: UV_VS,
      fragmentShader: SHURIKEN_FS,
      uniforms: {
        uCol: { value: hdr(col, 1.4) },
        uHot: { value: hdr(hot, 1.3) },
        uTime: this.fx.timeU,
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const disc = new THREE.Mesh(this.fx.planeGeo, discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.scale.setScalar(2.7);
    disc.renderOrder = 5;

    const ring = new THREE.Mesh(this.fx.ringGeo, ADD(col, 0.8, 2.2));
    ring.rotation.x = -Math.PI / 2;
    ring.scale.setScalar(2.2);
    ring.renderOrder = 5;

    grp.add(core, disc, ring);
    grp.userData = { core, disc, ring, noGhost: true };
    this.fx.scene.add(grp);
    return grp;
  }

  /** Classic ninja summon / substitution smoke puff (POOF!) */
  cloneSmoke(pos: THREE.Vector3, golden = false) {
    const fx = this.fx;
    const c = pos.clone().setY(pos.y + 0.9);
    const smokeCol = golden ? 0xffe08a : 0xebeef5;
    const accentCol = golden ? 0xff8c1a : 0x45d8ff;
    fx.smoke(c, 10, smokeCol, 2.2, 0.45);
    fx.dustPuff(pos, 8, smokeCol, 1.3);
    fx.ring(pos, 1.9, accentCol, 0.26);
    fx.star(c, accentCol, 2.0, 0.12, 4, 0xffffff);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      fx.glow.spawn(
        c.x, c.y, c.z,
        Math.cos(a) * 5, rnd(1, 4), Math.sin(a) * 5,
        rnd(0.18, 0.34), rnd(0.05, 0.08),
        i % 2 ? accentCol : 0xffffff,
        0, 3, { kind: P_STREAK, hdr: 2.4 },
      );
    }
    fx.light(c, accentCol, 18, 0.2, 7);
    audio.clonePoof();
  }

  /** High-speed Yellow-Flash Shunshin teleport streak */
  shunshinStreak(from: THREE.Vector3, to: THREE.Vector3, golden = true) {
    const fx = this.fx;
    const col = golden ? 0xffb830 : 0x45d8ff;
    fx.dashLine(from, to, this.th, 1.25);
    fx.bolt(from.clone().setY(from.y + 1.0), to.clone().setY(to.y + 1.0), col, 0.16, 0.38, 0.05, true);
    fx.ring(from, 1.6, col, 0.22);
    fx.ring(to, 2.0, col, 0.25);
    fx.star(to.clone().setY(to.y + 1.1), col, 2.4, 0.12, 4, 0xffffff);
    audio.shunshin();
  }

  /** Spiraling wind-drill impact for Rasengan strikes */
  rasenganImpact(pos: THREE.Vector3, dir: THREE.Vector3, variant: 'blue' | 'gold' | 'giant' = 'blue') {
    const fx = this.fx;
    const col = variant === 'blue' ? 0x45d8ff : 0xff8c1a;
    const acc = variant === 'blue' ? 0xffffff : 0xffe875;
    const scale = variant === 'giant' ? 1.65 : 1.0;
    const c = pos.clone().setY(pos.y + 1.0);

    fx.sphereBurst(c, 2.4 * scale, col, 0.28, 2.0);
    fx.star(c, col, 3.4 * scale, 0.16, 6, acc, 0.5);
    fx.ring(c, 3.0 * scale, col, 0.32, 0, true);
    fx.ring(pos, 3.4 * scale, acc, 0.35);
    fx.pressureLines(c, dir, 14, col, 1.3 * scale);
    fx.crack(pos, 2.4 * scale, col);

    for (let i = 0; i < Math.round(18 * scale); i++) {
      const a = (i / 18) * Math.PI * 2;
      const vx = Math.cos(a) * 9 + dir.x * 6;
      const vz = Math.sin(a) * 9 + dir.z * 6;
      fx.glow.spawn(
        c.x, c.y, c.z,
        vx, rnd(-2, 6), vz,
        rnd(0.2, 0.42), rnd(0.05, 0.09),
        i % 2 ? col : acc,
        0, 3, { kind: P_STREAK, hdr: 2.6 },
      );
    }
    fx.post?.shockAt(c, 0.7 * scale, 1.3, 0.48);
    if (variant === 'giant') fx.post?.punch(0.75, 0.55, c, fx.camera ?? undefined);
    fx.light(c, col, 32 * scale, 0.28, 11);
    audio.rasenganHit(variant === 'giant');
  }

  /** Colossal expanding cellular wind-blade vortex dome for Rasenshuriken detonation */
  vortexExplosion(pos: THREE.Vector3, variant: 'wind' | 'kurama' = 'wind', size = 1.0, directed = false) {
    const fx = this.fx;
    const col = variant === 'wind' ? 0x45d8ff : 0xff8c1a;
    const hot = variant === 'wind' ? 0xffffff : 0xffe875;
    const c = pos.clone().setY(Math.max(1.1, pos.y));
    const p0 = new THREE.Vector3(pos.x, pos.y, pos.z);

    const mat = new THREE.ShaderMaterial({
      vertexShader: N_VS,
      fragmentShader: VORTEX_DOME_FS,
      uniforms: {
        uCol: { value: hdr(col, 1.45) },
        uHot: { value: hdr(hot, 1.35) },
        uT: { value: 0 },
        uTime: fx.timeU,
        uReadability: directed ? fx.stageClarity : { value: 0 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), mat);
    dome.position.copy(c);
    dome.renderOrder = 5;
    const life = 0.65 + size * 0.15;
    fx.addTimed(dome, life, (k) => {
      const age = 1 - k;
      mat.uniforms.uT.value = age;
      const s = (2.8 + size * 1.6) * (0.25 + 0.75 * (1 - Math.pow(1 - age, 3)));
      dome.scale.setScalar(s);
      dome.rotation.y += 0.22;
    });

    fx.ring(p0, 4.8 * size, col, 0.45);
    fx.ring(p0, 3.2 * size, hot, 0.35, 0.08);
    fx.scorch(p0, 2.2 * size, col);
    fx.crack(p0, 3.2 * size, col);
    fx.debris(p0, Math.round(12 * size));
    fx.star(c, col, 4.5 * size, 0.2, 6, hot, 0.5);

    const sv = new THREE.Vector3();
    for (let i = 0; i < Math.round(28 * size); i++) {
      randSphere(sv);
      fx.glow.spawn(
        c.x, c.y, c.z,
        sv.x * 13 * size, Math.abs(sv.y) * 10 + 2, sv.z * 13 * size,
        rnd(0.28, 0.55), rnd(0.05, 0.1),
        i % 2 ? col : hot,
        2, 2.5, { kind: P_STREAK, hdr: 2.8 },
      );
    }
    fx.post?.shockAt(c, 0.95 * size, 1.4, 0.6);
    fx.post?.punch(0.8 * size, 0.65 * size, c, fx.camera ?? undefined);
    fx.blast(p0, 12 * size, 12 * size);
    fx.light(c, col, 45 * size, 0.4, 15);
    audio.rasenganHit(true);
    audio.boom();
  }

  /** Extends a giant golden Nine-Tails Chakra Claw that rakes across the ground */
  kuramaClawBurst(pos: THREE.Vector3, yaw: number, power = 1.0) {
    const fx = this.fx;
    const fw = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const at = pos.clone().addScaledVector(fw, 2.6);
    const grp = new THREE.Group();
    grp.position.set(pos.x, pos.y + 1.0, pos.z);
    grp.rotation.y = yaw;

    const clawMat = ADD(0xff8c1a, 0.9, 2.6);
    const coreMat = ADD(0xffe875, 0.95, 3.0);
    // Giant Chakra Arm + 4 Claws
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 3.4), clawMat);
    arm.position.set(0, 0.1, 1.7);
    grp.add(arm);
    for (let c = -1.5; c <= 1.5; c += 1) {
      const talon = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.1, 4), coreMat);
      talon.rotation.x = Math.PI / 2 + 0.35;
      talon.position.set(c * 0.22, 0.05, 3.6);
      grp.add(talon);
    }
    grp.children.forEach((m) => (m.renderOrder = 5));

    fx.addTimed(grp, 0.36, (k) => {
      const ext = Math.min(1, (1 - k) * 6);
      grp.scale.set(Math.min(1, k * 2.5), Math.min(1, k * 2.5), ext);
    });

    fx.slash(pos, yaw, { roll: -0.35, a0: -115, a1: 95, r: 3.2, w: 1.5, col: 0xff8c1a }, 1.2, 1, { power, theme: this.th });
    fx.ring(at, 3.4, 0xff8c1a, 0.32);
    fx.crack(at, 2.6, 0xff8c1a);
    fx.sparks(at.clone().setY(0.8), 14, 0xffe875, 10, 0.07);
    fx.light(at.clone().setY(1.2), 0xff8c1a, 28, 0.25, 10);
    audio.kuramaRoar();
  }

  /** Wind-infused Kunai projectile mesh */
  kunaiMesh(golden = false) {
    const grp = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.46, 4), new THREE.MeshLambertMaterial({ color: 0xe6e9f0 }));
    blade.rotation.x = Math.PI / 2;
    blade.position.z = 0.15;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.2), new THREE.MeshLambertMaterial({ color: 0xc0392b }));
    handle.position.z = -0.15;
    const wind = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), ADD(golden ? 0xff9a1f : 0x45d8ff, 0.75, 2.4));
    wind.scale.set(0.14, 0.14, 0.65);
    grp.add(blade, handle, wind);
    grp.children.forEach((c) => (c.renderOrder = 5));
    this.fx.scene.add(grp);
    return grp;
  }

  kunaiTrail(pos: THREE.Vector3, dir: THREE.Vector3, golden = false) {
    this.fx.glow.spawn(
      pos.x, pos.y, pos.z,
      -dir.x * 3 + rnd(-0.5, 0.5), rnd(-0.3, 0.5), -dir.z * 3 + rnd(-0.5, 0.5),
      rnd(0.1, 0.2), 0.045,
      golden ? 0xffb830 : 0x45d8ff,
      0, 3, { kind: P_STREAK, hdr: 2.3 },
    );
  }
}

export { ZV, UP, P_EMBER };
