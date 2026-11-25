import * as THREE from 'three';
import type { FX } from '../fx';
import { hdr, rnd, NOISE, UV_VS, P_STREAK, P_EMBER } from './primitives';

// =====================================================================================
//  NORSE PANTHEON VFX ENGINE — Odin (Wisdom & Fate), Thor (Thunder & Might), Loki (Illusion & Trickery)
//  Shared mythological foundation: Elder Futhark Runic Geometry & Yggdrasil Astral Gold,
//  diverging into three unmistakable visual domains:
//   • ODIN: Celestial Rune Cyan (0x5fd4ff), Sovereign Gold (0xffd86b), Raven Obsidian (0x0a1020)
//   • THOR: High-Voltage Storm Blue (0x38b6ff), Arc White (0xffffff), Thunder Amber (0xffc84a)
//   • LOKI: Emerald Seiðr Green (0x2ef296), Trickster Gold (0xffd24a), Mirror Abyss (0x051810)
// =====================================================================================

export const COL_ODIN_MAIN = 0x5fd4ff;
export const COL_ODIN_GOLD = 0xffd86b;
export const COL_ODIN_DARK = 0x0b1224;

export const COL_THOR_MAIN = 0x38b6ff;
export const COL_THOR_GOLD = 0xffc84a;
export const COL_THOR_CORE = 0xe8f8ff;

export const COL_LOKI_MAIN = 0x2ef296;
export const COL_LOKI_GOLD = 0xffd24a;
export const COL_LOKI_DARK = 0x061a12;

const ADD = (color: number, opacity = 1, k = 2.0) =>
  new THREE.MeshBasicMaterial({
    color: hdr(color, k),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

const UV_NRM_VS = `
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.);
  vW = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

// ---- 1. Odin All-Seeing Eye of Mimir & Elder Futhark Prophecy Shader ----
const MIMIR_EYE_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol; uniform vec3 uGold;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 p = (vUv - 0.5) * 2.;
  float r = length(p);
  if (r > 1.) discard;
  // Almond eye contour + outer geometric rune compass
  float eyeH = 0.52 * (1. - p.x * p.x * 0.88);
  float eyeMask = smoothstep(eyeH + 0.08, eyeH - 0.02, abs(p.y)) * step(abs(p.x), 0.92);
  float lidRim = smoothstep(0.06, 0.008, abs(abs(p.y) - eyeH)) * step(abs(p.x), 0.9);
  float irisR = length(p * vec2(1.15, 1.35));
  float iris = smoothstep(0.48, 0.42, irisR) * (1. - smoothstep(0.16, 0.10, irisR));
  // Vertical slitted pupil of foresight
  float pupil = smoothstep(0.09, 0.02, abs(p.x)) * smoothstep(0.32, 0.12, abs(p.y));
  float ang = atan(p.y, p.x);
  float rays = pow(abs(cos(ang * 12. + uTime * 2.5)), 8.);
  float outerRing = smoothstep(0.04, 0.006, abs(r - 0.88)) + smoothstep(0.03, 0.005, abs(r - 0.72));
  float runeTicks = step(0.55, sin(ang * 16. - uTime * 3.)) * smoothstep(0.08, 0.01, abs(r - 0.80));
  vec3 c = uCol * (iris * (1.4 + rays * 1.2) + outerRing * 1.8 + eyeMask * 0.25)
         + uGold * (lidRim * 2.8 + pupil * 3.6 + runeTicks * 2.4 + iris * rays * 1.3);
  float a = clamp((eyeMask * 0.65 + lidRim + iris + pupil + outerRing * 0.9 + runeTicks * 0.8) * uA, 0., 0.96);
  if (a < 0.03) discard;
  gl_FragColor = vec4(c, a);
}`;

// ---- 2. Odin Spatial-Bending Rune Field Shader ----
const ODIN_SPACE_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol; uniform vec3 uGold;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 q = (vUv - 0.5) * 2.;
  float r = length(q);
  if (r > 1.) discard;
  float a = atan(q.y, q.x);
  // Octagonal / non-Euclidean spatial fold + Elder Futhark radial ticks
  float oct = cos(3.14159 / 8.) / cos(mod(a + uTime * 0.45, 3.14159 / 4.) - 3.14159 / 8.);
  float rOct = r * mix(1., oct, 0.45);
  float ring1 = smoothstep(0.045, 0.006, abs(r - 0.94));
  float ring2 = smoothstep(0.04, 0.006, abs(rOct - 0.68));
  float ring3 = smoothstep(0.035, 0.006, abs(r - 0.36));
  float spokes = smoothstep(0.03, 0.004, abs(sin(a * 4. + uTime * 0.3))) * step(0.36, r) * step(r, 0.94);
  float runes = step(0.45, cos(a * 24. - uTime * 4.)) * smoothstep(0.05, 0.01, abs(r - 0.82));
  float warp = vnoise(vec2(r * 8. - uTime * 3.5, a * 3.));
  vec3 c = uCol * (ring1 * 2.2 + spokes * 1.3 + warp * 0.55 * (1. - r))
         + uGold * (ring2 * 2.6 + ring3 * 2.2 + runes * 2.8);
  float alpha = clamp((ring1 + ring2 + ring3 + spokes * 0.6 + runes * 0.9 + (1. - r) * 0.22) * uA, 0., 0.92);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(c, alpha);
}`;

// ---- 3. Thor Electromagnetic Storm Field Dome Shader ----
const STORM_FIELD_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol; uniform vec3 uGold;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
${NOISE}
void main(){
  float fres = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.55);
  float n1 = vnoise(vec2(vUv.x * 14. + uTime * 9., vUv.y * 10. - uTime * 12.));
  float n2 = vnoise(vec2(vUv.x * 26. - uTime * 15., vUv.y * 18. + uTime * 8.));
  float arc = smoothstep(0.76, 0.95, n1 * 0.6 + n2 * 0.55);
  float pulse = 0.7 + 0.3 * sin(uTime * 22. + vW.y * 6.);
  vec3 c = uCol * (fres * 2.1 + arc * 2.8) * pulse
         + uGold * (pow(arc, 2.) * 2.2)
         + vec3(2.8, 3.2, 3.8) * pow(arc, 3.) * 1.8;
  float alpha = clamp((fres * 0.52 + arc * 0.75) * uA, 0., 0.9);
  if (alpha < 0.03) discard;
  gl_FragColor = vec4(c, alpha);
}`;

// ---- 4. Loki Refractive Illusion Mirror & Labyrinth Wall Shader ----
const MIRROR_WALL_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol; uniform vec3 uGold;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 q = vUv;
  float borderX = smoothstep(0.08, 0.01, min(q.x, 1. - q.x));
  float borderY = smoothstep(0.06, 0.01, min(q.y, 1. - q.y));
  float frame = max(borderX, borderY);
  // Diagonal refractive glass facets + glitch scanlines
  float diag = abs(fract((q.x * 2. + q.y * 3.) - uTime * 0.6) - 0.5);
  float facet = smoothstep(0.08, 0.008, diag);
  float scan = step(0.86, sin(q.y * 64. - uTime * 18.));
  // Phantom silhouette inside the mirror
  vec2 sp = vec2(q.x - 0.5 + sin(uTime * 3.) * 0.04, q.y - 0.48);
  float sil = smoothstep(0.22, 0.08, length(sp * vec2(2.2, 1.1)));
  vec3 darkGlass = vec3(0.02, 0.09, 0.06);
  vec3 c = mix(darkGlass, uCol * (1.5 + scan * 0.8), facet * 0.65 + sil * 0.5)
         + uGold * frame * 2.4
         + uCol * scan * 0.45;
  float alpha = clamp((0.38 + frame * 0.55 + facet * 0.35 + sil * 0.25) * uA, 0., 0.92);
  if (alpha < 0.03) discard;
  gl_FragColor = vec4(c, alpha);
}`;

function buildElderFutharkTex(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const x = c.getContext('2d')!;
  x.clearRect(0, 0, S, S);
  x.strokeStyle = '#ffffff';
  x.fillStyle = '#ffffff';
  x.imageSmoothingEnabled = false;
  const C = S / 2;

  // Outer & inner Norse rings
  [60, 52, 36, 18].forEach((r, i) => {
    x.lineWidth = i % 2 === 0 ? 2 : 1;
    x.beginPath();
    x.arc(C, C, r, 0, Math.PI * 2);
    x.stroke();
  });

  // 8-point Vegvísir / Yggdrasil compass staves
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    x.save();
    x.translate(C, C);
    x.rotate(a);
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(0, 18);
    x.lineTo(0, 52);
    x.stroke();
    // Elder Futhark branch strokes at the tip
    x.beginPath();
    x.moveTo(-5, 42);
    x.lineTo(0, 48);
    x.lineTo(5, 42);
    x.moveTo(-4, 34);
    x.lineTo(4, 38);
    x.stroke();
    x.restore();
  }

  // 16 perimeter Elder Futhark glyphs
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.19;
    x.save();
    x.translate(C + Math.cos(a) * 56, C + Math.sin(a) * 56);
    x.rotate(a + Math.PI / 2);
    x.fillRect(-1, -3, 2, 6);
    if (i % 2 === 0) x.fillRect(1, -2, 2, 2);
    else x.fillRect(-3, 0, 2, 2);
    x.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

export class NorseFX {
  fx: FX;
  scene: THREE.Scene;
  runeTex: THREE.Texture;
  private sphGeo = new THREE.IcosahedronGeometry(1, 2);
  private octGeo = new THREE.OctahedronGeometry(1, 0);
  private shardGeo = new THREE.ConeGeometry(0.28, 0.75, 3);
  private boxGeo = new THREE.BoxGeometry(1, 1, 1);

  constructor(fx: FX, headless = false) {
    this.fx = fx;
    this.scene = fx.scene;
    this.runeTex = headless ? new THREE.Texture() : buildElderFutharkTex();
    [this.sphGeo, this.octGeo, this.shardGeo, this.boxGeo].forEach((g) => fx.shared.add(g));
  }

  // =========================================================================
  //  SHARED ASGARDIAN RUNIC MOTIF
  // =========================================================================

  /** Asgardian Elder Futhark Seal that visually links Odin, Thor, and Loki */
  asgardRuneCircle(pos: THREE.Vector3, radius: number, life: number, mainCol: number, goldCol = COL_ODIN_GOLD) {
    const grp = new THREE.Group();
    const matOuter = new THREE.MeshBasicMaterial({
      map: this.runeTex,
      color: hdr(mainCol, 2.1),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const matInner = new THREE.MeshBasicMaterial({
      map: this.runeTex,
      color: hdr(goldCol, 2.4),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m1 = new THREE.Mesh(this.fx.planeGeo, matOuter);
    const m2 = new THREE.Mesh(this.fx.planeGeo, matInner);
    m1.rotation.x = m2.rotation.x = -Math.PI / 2;
    m1.scale.setScalar(radius * 2);
    m2.scale.setScalar(radius * 1.28);
    m2.position.y = 0.01;
    grp.add(m1, m2);
    grp.position.set(pos.x, pos.y + 0.05, pos.z);
    grp.renderOrder = 3;

    this.fx.addTimed(grp, life, (k, dt) => {
      const age = (1 - k) * life;
      const a = Math.min(1, age * 6) * Math.min(1, k * 3.5);
      matOuter.opacity = a * 0.92;
      matInner.opacity = a * 0.85;
      m1.rotation.z += dt * 1.1;
      m2.rotation.z -= dt * 1.9;
    });
  }

  // =========================================================================
  //  ODIN — ALL-SEEING EYE, RUNE ZONES, SPATIAL WARP & RAVEN FEATHERS
  // =========================================================================

  /** Con Mắt Tiên Tri (Eye of Mimir) billboard sigil above Odin when reading fate */
  allSeeingEye(pos: THREE.Vector3, size = 2.2, life = 0.55) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: UV_VS,
      fragmentShader: MIMIR_EYE_FS,
      uniforms: {
        uTime: this.fx.timeU,
        uA: { value: 1 },
        uCol: { value: hdr(COL_ODIN_MAIN, 1.3) },
        uGold: { value: hdr(COL_ODIN_GOLD, 1.5) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.fx.planeGeo, mat);
    mesh.position.copy(pos);
    mesh.renderOrder = 8;
    this.fx.addTimed(mesh, life, (k) => {
      const age = 1 - k;
      const sc = size * (0.55 + Math.min(0.65, age * 2.2));
      mesh.scale.set(sc, sc, 1);
      mat.uniforms.uA.value = Math.min(1, k * 1.8);
    }, 0, true);
    this.fx.light(pos, COL_ODIN_GOLD, 26, life * 0.8, 10);
  }

  /** Persistent or timed Spatial-Bending Elder Futhark Rune Zone on the battlefield */
  makeRuneZoneMesh(radius: number): { grp: THREE.Group; mat: THREE.ShaderMaterial; rim: THREE.MeshBasicMaterial } {
    const grp = new THREE.Group();
    const mat = new THREE.ShaderMaterial({
      vertexShader: UV_VS,
      fragmentShader: ODIN_SPACE_FS,
      uniforms: {
        uTime: this.fx.timeU,
        uA: { value: 0.9 },
        uCol: { value: hdr(COL_ODIN_MAIN, 1.2) },
        uGold: { value: hdr(COL_ODIN_GOLD, 1.4) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const disc = new THREE.Mesh(this.fx.planeGeo, mat);
    disc.rotation.x = -Math.PI / 2;
    disc.scale.setScalar(radius * 2);
    disc.renderOrder = 3;
    grp.add(disc);

    // Floating vertical rune ring
    const rim = ADD(COL_ODIN_GOLD, 0.7, 2.2);
    const ring = new THREE.Mesh(this.fx.ringGeo, rim);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.18;
    ring.scale.setScalar(radius * 0.92);
    grp.add(ring);
    grp.userData.noGhost = true;
    return { grp, mat, rim };
  }

  /** Foresight Fate Thread & Target Prediction Reticle between Odin and opponent's predicted spot */
  fatePredictionThread(from: THREE.Vector3, predictedPos: THREE.Vector3, life = 0.45) {
    const a = from.clone().setY(from.y + 1.5);
    const b = predictedPos.clone().setY(predictedPos.y + 1.0);
    const pts = [a, a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y) + 0.35), b];
    const grp = new THREE.Group();
    const core = ADD(COL_ODIN_GOLD, 0.95, 2.8);
    const glow = ADD(COL_ODIN_MAIN, 0.65, 2.0);
    grp.add(new THREE.Mesh(this.fx.ribbon(pts, 0.05), core));
    grp.add(new THREE.Mesh(this.fx.ribbon(pts, 0.18), glow));

    // Target fate reticle at predicted position
    const ret = new THREE.Mesh(this.fx.ringGeo, core);
    ret.rotation.x = -Math.PI / 2;
    ret.position.set(predictedPos.x, predictedPos.y + 0.08, predictedPos.z);
    ret.scale.setScalar(1.3);
    grp.add(ret);

    this.fx.addTimed(grp, life, (k, dt) => {
      core.opacity = k * 0.95;
      glow.opacity = k * 0.6;
      ret.rotation.z += dt * 4;
      ret.scale.setScalar(0.9 + k * 0.5);
    });
  }

  /** Gungnir Astral Spear Beam & Spatial Rings along thrust/throw trajectory */
  gungnirLanceFx(origin: THREE.Vector3, dir: THREE.Vector3, len = 6.5, power = 1.0) {
    const d = dir.clone().normalize();
    const end = origin.clone().addScaledVector(d, len);
    const pts = [origin.clone(), origin.clone().lerp(end, 0.5), end];
    const grp = new THREE.Group();
    const core = ADD(0xffffff, 1, 3.6);
    const gold = ADD(COL_ODIN_GOLD, 0.85, 2.6);
    const cyan = ADD(COL_ODIN_MAIN, 0.6, 2.0);
    grp.add(
      new THREE.Mesh(this.fx.ribbon(pts, 0.08 * power), core),
      new THREE.Mesh(this.fx.ribbon(pts, 0.24 * power), gold),
      new THREE.Mesh(this.fx.ribbon(pts, 0.48 * power), cyan),
    );
    // 3 concentric runic rings pierced along the lance
    for (let i = 1; i <= 3; i++) {
      const p = origin.clone().lerp(end, i / 3.4);
      this.fx.ring(p, (0.9 + i * 0.35) * power, i % 2 ? COL_ODIN_GOLD : COL_ODIN_MAIN, 0.28, 0, true);
    }
    this.fx.star(end, COL_ODIN_GOLD, 2.6 * power, 0.2, 6, 0xffffff);
    this.fx.addTimed(grp, 0.28, (k) => {
      core.opacity = k;
      gold.opacity = k * 0.85;
      cyan.opacity = k * 0.55;
    });
    if (power >= 0.9) this.fx.post?.warpKey('odin_lance_' + Math.floor(Math.random() * 50), end, 1, 2.6, 0.55, 0.18);
  }

  /** Raven Feather & Astral Rune Burst when Huginn & Muninn strike */
  ravenBurst(pos: THREE.Vector3, count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rnd(2.5, 8.5);
      // Dark obsidian feathers
      this.fx.dust.spawn(
        pos.x + rnd(-0.4, 0.4), pos.y + rnd(0.2, 1.4), pos.z + rnd(-0.4, 0.4),
        Math.cos(a) * sp, rnd(1.5, 5.5), Math.sin(a) * sp,
        rnd(0.45, 0.85), rnd(0.08, 0.15), i % 3 === 0 ? 0x1b2848 : 0x090d18, 5, 1.8,
      );
      // Astral cyan/gold rune sparks
      this.fx.glow.spawn(
        pos.x, pos.y + 0.8, pos.z,
        Math.cos(a) * sp * 1.1, rnd(1, 4), Math.sin(a) * sp * 1.1,
        rnd(0.2, 0.42), 0.07, i % 2 ? COL_ODIN_MAIN : COL_ODIN_GOLD, 2, 2.5,
        { kind: P_STREAK, hdr: 2.5 },
      );
    }
  }

  // =========================================================================
  //  THOR — MULTI-BRANCHED SKY THUNDER, LORENTZ DOME & TECTONIC CRATERS
  // =========================================================================

  /** Massive Multi-Branched Sky-to-Ground Thunderbolt with Anvil Cloud Ring */
  skyThunderbolt(pos: THREE.Vector3, height = 16, power = 1.0, goldTint = false) {
    const sky = new THREE.Vector3(pos.x + rnd(-1.2, 1.2), pos.y + height, pos.z + rnd(-1.2, 1.2));
    const ground = new THREE.Vector3(pos.x, pos.y + 0.05, pos.z);
    const mainCol = goldTint ? COL_THOR_GOLD : COL_THOR_MAIN;

    // Upper thundercloud ring
    this.fx.ring(sky, 3.8 * power, mainCol, 0.42);
    // Primary trunk + secondary jagged forks
    const trunks = Math.round(2 + power * 2);
    for (let i = 0; i < trunks; i++) {
      const off = new THREE.Vector3(rnd(-0.8, 0.8) * power, 0, rnd(-0.8, 0.8) * power);
      this.fx.bolt(
        sky.clone().add(off),
        ground.clone().addScaledVector(off, 0.2),
        i === 0 ? 0xffffff : i === 1 ? mainCol : COL_THOR_GOLD,
        0.28 + power * 0.1,
        1.15 * power,
        (i === 0 ? 0.14 : 0.075) * power,
        true,
      );
    }
    // Crawling ground lightning arcs radiating from impact
    const groundArcs = Math.round(4 + power * 4);
    for (let i = 0; i < groundArcs; i++) {
      const a = (i / groundArcs) * Math.PI * 2 + rnd(-0.2, 0.2);
      const r = (2.4 + power * 2.2) * rnd(0.7, 1.15);
      const dst = new THREE.Vector3(pos.x + Math.cos(a) * r, pos.y + rnd(0.05, 0.6), pos.z + Math.sin(a) * r);
      this.fx.bolt(ground.clone().setY(pos.y + 0.25), dst, i % 3 === 0 ? COL_THOR_GOLD : COL_THOR_MAIN, 0.24, 0.45, 0.05, false);
    }

    this.fx.pillar(ground.clone(), mainCol, 0.48 + power * 0.2, 1.1 * power, height * 0.85);
    this.fx.ring(ground, 4.2 * power, 0xffffff, 0.38);
    this.fx.ring(ground, 6.2 * power, mainCol, 0.48);
    this.fx.star(ground.clone().setY(pos.y + 0.5), mainCol, 3.4 * power, 0.18, 6, 0xffffff);
    this.fx.sparks(ground.clone().setY(pos.y + 0.4), Math.round(22 * power), mainCol, 13 * power);
    this.fx.crack(ground, 2.8 * power, mainCol);
    this.fx.light(ground.clone().setY(pos.y + 2.5), mainCol, 48 * power, 0.4, 18);
    this.fx.post?.shockAt(ground.clone().setY(pos.y + 0.8), 0.95 * power, 1.45, 0.52);
  }

  /** Electromagnetic Shockwave Dome (Xung Kích Điện Từ) */
  stormDome(pos: THREE.Vector3, radius = 4.6, life = 0.45, gold = false) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: UV_NRM_VS,
      fragmentShader: STORM_FIELD_FS,
      uniforms: {
        uTime: this.fx.timeU,
        uA: { value: 1 },
        uCol: { value: hdr(COL_THOR_MAIN, 1.2) },
        uGold: { value: hdr(gold ? COL_THOR_GOLD : 0xffffff, 1.3) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.sphGeo, mat);
    mesh.position.set(pos.x, pos.y + 0.9, pos.z);
    mesh.renderOrder = 5;
    this.fx.addTimed(mesh, life, (k) => {
      const p = 1 - k;
      const sc = radius * (0.25 + Math.pow(p, 0.65) * 0.85);
      mesh.scale.set(sc, sc * 0.82, sc);
      mat.uniforms.uA.value = Math.pow(k, 0.85);
    });
    this.asgardRuneCircle(pos, radius * 0.9, life * 1.1, COL_THOR_MAIN, COL_THOR_GOLD);
  }

  /** Physical + Tectonic Hammer Slam with 3D rock uplift and optional lightning eruption */
  mjolnirCrater(pos: THREE.Vector3, radius = 3.8, electrified = false) {
    const grp = new THREE.Group();
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x5c534a });
    const n = 10;
    const rocks: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.14, 0.14);
      const r = radius * rnd(0.55, 0.95);
      const m = new THREE.Mesh(this.boxGeo, rockMat);
      m.scale.set(rnd(0.45, 0.85), rnd(0.32, 0.68), rnd(0.45, 0.8));
      m.position.set(Math.cos(a) * r, -0.15, Math.sin(a) * r);
      m.rotation.set(rnd(-0.5, -0.2), -a, rnd(-0.2, 0.2));
      grp.add(m);
      rocks.push(m);
    }
    grp.position.set(pos.x, pos.y, pos.z);
    this.fx.addTimed(grp, 0.8, (k) => {
      const lift = k > 0.72 ? (1 - k) / 0.28 : k / 0.72;
      rocks.forEach((rk) => {
        rk.position.y = -0.2 + lift * 0.48;
      });
    });

    const col = electrified ? COL_THOR_MAIN : COL_THOR_GOLD;
    this.fx.crack(pos, radius, col);
    this.fx.debris(pos, 22);
    this.fx.dustPuff(pos, 12, 0xb8a892, 1.6);
    this.fx.ring(pos, radius * 1.3, col, 0.42);
    if (electrified) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rnd(-0.2, 0.2);
        const dst = new THREE.Vector3(pos.x + Math.cos(a) * radius * 1.1, pos.y + rnd(0.1, 1.3), pos.z + Math.sin(a) * radius * 1.1);
        this.fx.bolt(pos.clone().setY(pos.y + 0.2), dst, i % 2 ? COL_THOR_MAIN : COL_THOR_GOLD, 0.24, 0.5, 0.055, true);
      }
    }
  }

  // =========================================================================
  //  LOKI — MIRROR SHATTER, SPATIAL SWAP PRISMS & ILLUSION LABYRINTH
  // =========================================================================

  /** 3D Emerald Mirror Shard Burst when a Loki illusion shatters or swaps */
  mirrorShatter(pos: THREE.Vector3, count = 16, scale = 1.0) {
    const grp = new THREE.Group();
    const matGreen = ADD(COL_LOKI_MAIN, 0.9, 2.4);
    const matGold = ADD(COL_LOKI_GOLD, 0.85, 2.2);
    const shards: { m: THREE.Mesh; v: THREE.Vector3; rv: THREE.Vector3 }[] = [];

    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.shardGeo, i % 3 === 0 ? matGold : matGreen);
      const a = (i / count) * Math.PI * 2 + rnd(-0.2, 0.2);
      const sp = rnd(3.5, 9.5) * scale;
      m.position.set(Math.cos(a) * 0.35, rnd(0.4, 1.8), Math.sin(a) * 0.35);
      m.scale.set(rnd(0.6, 1.3) * scale, rnd(0.6, 1.4) * scale, 0.18);
      m.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6));
      grp.add(m);
      shards.push({
        m,
        v: new THREE.Vector3(Math.cos(a) * sp, rnd(1.5, 6.5), Math.sin(a) * sp),
        rv: new THREE.Vector3(rnd(-12, 12), rnd(-12, 12), rnd(-12, 12)),
      });
    }
    grp.position.copy(pos);
    this.fx.addTimed(grp, 0.52, (k, dt) => {
      matGreen.opacity = k * 0.9;
      matGold.opacity = k * 0.85;
      for (const s of shards) {
        s.m.position.addScaledVector(s.v, dt);
        s.v.y -= 12 * dt;
        s.m.rotation.x += s.rv.x * dt;
        s.m.rotation.y += s.rv.y * dt;
        s.m.rotation.z += s.rv.z * dt;
      }
    });
    this.fx.ring(pos.clone().setY(pos.y + 1.0), 2.4 * scale, COL_LOKI_MAIN, 0.32, 0, true);
    this.fx.star(pos.clone().setY(pos.y + 1.1), COL_LOKI_MAIN, 2.4 * scale, 0.16, 4, COL_LOKI_GOLD);
    this.fx.light(pos.clone().setY(pos.y + 1.2), COL_LOKI_MAIN, 24 * scale, 0.28, 10);
  }

  /** Spatial Position Swap Prisms & Warp Thread between Loki and his Clone */
  spatialSwapFx(posA: THREE.Vector3, posB: THREE.Vector3) {
    for (const p of [posA, posB]) {
      this.mirrorShatter(p, 12, 0.9);
      this.asgardRuneCircle(p, 2.1, 0.65, COL_LOKI_MAIN, COL_LOKI_GOLD);
      this.fx.pillar(p.clone(), COL_LOKI_MAIN, 0.38, 0.65, 5.5);
    }
    const a = posA.clone().setY(posA.y + 1.1);
    const b = posB.clone().setY(posB.y + 1.1);
    const mid = a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y) + 1.2);
    const pts = [a, mid, b];
    const grp = new THREE.Group();
    const core = ADD(COL_LOKI_GOLD, 0.95, 2.8);
    const green = ADD(COL_LOKI_MAIN, 0.75, 2.2);
    grp.add(
      new THREE.Mesh(this.fx.ribbon(pts, 0.07), core),
      new THREE.Mesh(this.fx.ribbon(pts, 0.26), green),
    );
    this.fx.addTimed(grp, 0.36, (k) => {
      core.opacity = k;
      green.opacity = k * 0.75;
    });
    this.fx.post?.warpKey('loki_swap', posB.clone().setY(posB.y + 1.1), 2, 2.4, 0.65, 0.22);
  }

  /** Towering 8-Panel Emerald Mirror Labyrinth for Loki's Ultimate */
  spawnMirrorLabyrinth(center: THREE.Vector3, radius = 8.2, life = 3.2) {
    const grp = new THREE.Group();
    const panels = 8;
    const mats: THREE.ShaderMaterial[] = [];

    for (let i = 0; i < panels; i++) {
      const a = (i / panels) * Math.PI * 2;
      const mat = new THREE.ShaderMaterial({
        vertexShader: UV_VS,
        fragmentShader: MIRROR_WALL_FS,
        uniforms: {
          uTime: this.fx.timeU,
          uA: { value: 1 },
          uCol: { value: hdr(COL_LOKI_MAIN, 1.2) },
          uGold: { value: hdr(COL_LOKI_GOLD, 1.4) },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      mats.push(mat);
      const wall = new THREE.Mesh(this.fx.planeGeo, mat);
      wall.scale.set(3.4, 5.2, 1);
      wall.position.set(Math.cos(a) * radius, 2.6, Math.sin(a) * radius);
      wall.rotation.y = -a + Math.PI / 2;
      wall.renderOrder = 3;
      grp.add(wall);
    }
    grp.position.set(center.x, center.y, center.z);
    this.asgardRuneCircle(center, radius * 1.05, life, COL_LOKI_MAIN, COL_LOKI_GOLD);

    this.fx.addTimed(grp, life, (k, dt) => {
      const age = (1 - k) * life;
      const fade = Math.min(1, age * 5) * Math.min(1, k * 4);
      grp.rotation.y += dt * 0.28;
      mats.forEach((m) => {
        m.uniforms.uA.value = fade;
      });
    });
  }
}
