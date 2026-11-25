import * as THREE from 'three';
import { P_EMBER, P_STREAK, type FX } from './fx';
import type { ProjKind } from './moves';

const ZV = new THREE.Vector3(0, 0, 1);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const hdr = (col: number | THREE.Color, k: number) => new THREE.Color(col as THREE.ColorRepresentation).multiplyScalar(k);
const ADD = (color: number, opacity = 1, k = 1.8) =>
  new THREE.MeshBasicMaterial({ color: hdr(color, k), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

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

const UV_NRM_VS = `
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const UV_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

// ---- 1. Sasuke Katon Volumetric Fire Shader (roiling white-yellow core -> orange -> crimson smoke) ----
const KATON_FS = `
uniform float uTime; uniform float uSeed; uniform float uA;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
${NOISE_GLSL}
void main(){
  float fres = 1. - abs(dot(normalize(vN), normalize(vV)));
  float n = fbm(vec2(vUv.x * 7. + uSeed, vUv.y * 5. - uTime * 7.5));
  float n2 = vnoise(vec2(vUv.x * 15. - uTime * 4., vUv.y * 12. - uTime * 11. + uSeed));
  float heat = clamp((1. - fres * 0.85) * 0.85 + n * 0.55 + n2 * 0.25 - 0.25, 0., 1.);
  // pixel-stepped heat bands for crisp 3D pixel-art feel
  float qh = floor(heat * 5.) / 5.;
  vec3 smoke = vec3(0.16, 0.03, 0.02);
  vec3 red = vec3(1.4, 0.18, 0.04);
  vec3 org = vec3(2.6, 0.95, 0.12);
  vec3 hot = vec3(4.2, 3.6, 1.8);
  vec3 c = mix(smoke, red, smoothstep(0.05, 0.35, qh));
  c = mix(c, org, smoothstep(0.35, 0.7, qh));
  c = mix(c, hot, smoothstep(0.7, 0.95, heat));
  float alpha = smoothstep(0.06, 0.28, heat + (1. - fres) * 0.3) * uA;
  if (alpha < 0.04) discard;
  gl_FragColor = vec4(c * uA, alpha);
}`;

// ---- 2. Sasuke Amaterasu Void-Black Flame Shader (pitch-black core + HDR crimson-violet rim) ----
const AMATERASU_FS = `
uniform float uTime; uniform float uSeed; uniform float uA;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  vec2 q = vUv;
  float x = abs(q.x - 0.5) * 2.;
  float y = q.y;
  float turb = fbm(vec2(q.x * 6. + uSeed, y * 4.5 - uTime * 6.5));
  float tongue = (1. - y) * (0.95 - x * (0.65 + y * 0.65)) + (turb - 0.45) * 0.52;
  float outer = step(0.18, tongue);
  float inner = step(0.33, tongue);
  if (outer < 0.5) discard;
  float rim = outer - inner;
  vec3 rimCol = mix(vec3(2.4, 0.12, 0.55), vec3(1.5, 0.22, 2.9), vnoise(vec2(y * 8. - uTime * 9., uSeed)));
  // Void black interior devours background light; rim glows HDR violet-crimson
  vec3 col = inner > 0.5 ? vec3(0.015, 0.005, 0.025) : rimCol * (1.2 + turb);
  float a = (inner > 0.5 ? 0.94 : 0.88) * uA * smoothstep(0., 0.08, y);
  gl_FragColor = vec4(col, a);
}`;

// ---- 3. Rinnegan Spatial Rift Shader (Amenotejikara space-time portal) ----
const RIFT_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  vec2 p = (vUv - 0.5) * 2.;
  float r = length(p);
  if (r > 1.) discard;
  float a = atan(p.y, p.x) + uTime * 3.2 + (1. - r) * 3.5;
  // Concentric Rinnegan ripple rings
  float rings = abs(sin(r * 19. - uTime * 10.));
  float ringLine = smoothstep(0.78, 0.96, rings) * (1. - r * 0.5);
  float swirl = vnoise(vec2(a * 3., r * 8. - uTime * 6.));
  float edge = smoothstep(0.7, 0.96, r) * (1. - smoothstep(0.96, 1.0, r));
  float voidCore = smoothstep(0.55, 0.08, r);
  vec3 c = mix(uCol * (0.6 + swirl * 1.4), vec3(0.02, 0.0, 0.05), voidCore * 0.88);
  c += uCol * ringLine * 2.1 + vec3(2.8, 2.2, 3.5) * edge * 2.2;
  float alpha = (1. - smoothstep(0.88, 1.0, r)) * uA;
  gl_FragColor = vec4(c, alpha);
}`;

// ---- 4. Susanoo Crystalline Chakra Construct Shader ----
const SUSANOO_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
${NOISE_GLSL}
void main(){
  float fres = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.6);
  float flame = fbm(vec2(vUv.x * 6., vUv.y * 5. - uTime * 5.5));
  vec3 c = uCol * (0.45 + fres * 2.4 + flame * 0.9) + vec3(1.8, 1.4, 2.6) * pow(fres, 3.) * 1.4;
  gl_FragColor = vec4(c * uA, 1.);
}`;

// ---- 5. Garou Water Stream / Whirlwind Multi-Strand Ribbon Shader ----
const FLOW_RIBBON_FS = `
uniform vec3 uCol; uniform vec3 uAcc; uniform float uA; uniform float uTime; uniform float uMode;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  float age = vUv.x;
  float v = vUv.y;
  float fade = pow(max(0., 1. - age), 1.45);
  if (uMode < 0.5) {
    // Water Stream: sinusoidal triple flowing rapids + white foam crests
    float wave1 = abs(v - (0.5 + sin(age * 13. - uTime * 18.) * 0.24));
    float wave2 = abs(v - (0.5 - sin(age * 10. - uTime * 14. + 1.4) * 0.26));
    float s1 = smoothstep(0.18, 0.015, wave1);
    float s2 = smoothstep(0.15, 0.01, wave2);
    float body = smoothstep(0.48, 0.0, abs(v - 0.5)) * 0.45;
    float foam = smoothstep(0.68, 0.93, vnoise(vec2(age * 20. - uTime * 16., v * 6.)));
    vec3 c = uCol * (body + s1 * 1.5) + uAcc * (s2 * 1.4) + vec3(2.8) * (s1 * s2 + foam * s1 * 0.8);
    gl_FragColor = vec4(c * fade * uA, 1.);
  } else {
    // Whirlwind / Monster Razor: ultra-sharp geometric wind-slicing filaments
    float line1 = smoothstep(0.09, 0.005, abs(v - 0.72));
    float line2 = smoothstep(0.07, 0.004, abs(v - 0.34));
    float streak = smoothstep(0.55, 0.9, vnoise(vec2(age * 28. - uTime * 24., v * 9.)));
    vec3 c = vec3(3.2) * line1 + uCol * (line2 * 2.2 + streak * 1.3) + uAcc * (1. - abs(v - 0.5) * 2.) * 0.8;
    gl_FragColor = vec4(c * fade * uA, 1.);
  }
}`;

// ---- 6. Garou Supersonic Mach Shockcone Shader ----
const SHOCKCONE_FS = `
uniform vec3 uCol; uniform float uA; uniform float uTime;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  // vUv.y: 0 at apex (fist), 1 at wide trailing rim
  float y = vUv.y;
  float n = vnoise(vec2(vUv.x * 14. + uTime * 8., y * 6. - uTime * 14.));
  float front = smoothstep(0.35, 0.02, y);
  float tail = 1. - smoothstep(0.35, 1.0, y);
  float streaks = smoothstep(0.52, 0.88, vnoise(vec2(vUv.x * 26., y * 8. - uTime * 18.)));
  vec3 c = vec3(2.6) * front * 1.4 + uCol * ((0.35 + 0.85 * n) * tail + streaks * 1.4);
  gl_FragColor = vec4(c * uA * (1. - y * 0.65), 1.);
}`;

function cr(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/**
 * 3D World-Space Martial Limb Ribbon Tracker (attaches to Garou's wrists & ankles)
 */
export class LimbRibbon {
  n = 12; sub = 3; m: number;
  mesh: THREE.Mesh;
  pos: Float32Array;
  ptsA: THREE.Vector3[] = [];
  ptsB: THREE.Vector3[] = [];
  sb: THREE.Vector3[] = [];
  st: THREE.Vector3[] = [];
  mat: THREE.ShaderMaterial;
  alpha = 0;
  width: number;

  constructor(scene: THREE.Scene, col: number, acc: number, timeU: { value: number }, width = 0.24) {
    this.width = width;
    this.m = (this.n - 1) * this.sub + 1;
    for (let i = 0; i < this.n; i++) { this.ptsA.push(new THREE.Vector3()); this.ptsB.push(new THREE.Vector3()); }
    for (let i = 0; i < this.m; i++) { this.sb.push(new THREE.Vector3()); this.st.push(new THREE.Vector3()); }
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.m * 2 * 3);
    const uv = new Float32Array(this.m * 2 * 2);
    for (let i = 0; i < this.m; i++) { const a = i / (this.m - 1); uv.set([a, 0, a, 1], i * 4); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const idx: number[] = [];
    for (let i = 0; i < this.m - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: UV_VS, fragmentShader: FLOW_RIBBON_FS,
      uniforms: {
        uCol: { value: new THREE.Color(col) },
        uAcc: { value: new THREE.Color(acc) },
        uA: { value: 0 },
        uTime: timeU,
        uMode: { value: 0 },
      },
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
  }

  setStyle(col: number, acc: number, razorMode: boolean) {
    (this.mat.uniforms.uCol.value as THREE.Color).setHex(col);
    (this.mat.uniforms.uAcc.value as THREE.Color).setHex(acc);
    this.mat.uniforms.uMode.value = razorMode ? 1 : 0;
  }

  push(jointCenter: THREE.Vector3, offsetAxis: THREE.Vector3, active: boolean) {
    for (let i = this.n - 1; i > 0; i--) { this.ptsA[i].copy(this.ptsA[i - 1]); this.ptsB[i].copy(this.ptsB[i - 1]); }
    if (active) {
      this.ptsA[0].copy(jointCenter).addScaledVector(offsetAxis, -this.width * 0.5);
      this.ptsB[0].copy(jointCenter).addScaledVector(offsetAxis, this.width * 0.5);
    } else {
      this.ptsA[0].copy(this.ptsA[1]); this.ptsB[0].copy(this.ptsB[1]);
      for (let i = 1; i < this.n; i++) { this.ptsA[i].lerp(this.ptsA[0], 0.38); this.ptsB[i].lerp(this.ptsB[0], 0.38); }
    }
    this.alpha += ((active ? 1 : 0) - this.alpha) * (active ? 0.65 : 0.25);
    const n = this.n, S = this.sub;
    let o = 0;
    for (let i = 0; i < n - 1; i++) {
      const i0 = Math.max(0, i - 1), i2 = i + 1, i3 = Math.min(n - 1, i + 2);
      for (let s = 0; s < S; s++) {
        const tt = s / S;
        const A = this.ptsA, B = this.ptsB;
        this.sb[o].set(cr(A[i0].x, A[i].x, A[i2].x, A[i3].x, tt), cr(A[i0].y, A[i].y, A[i2].y, A[i3].y, tt), cr(A[i0].z, A[i].z, A[i2].z, A[i3].z, tt));
        this.st[o].set(cr(B[i0].x, B[i].x, B[i2].x, B[i3].x, tt), cr(B[i0].y, B[i].y, B[i2].y, B[i3].y, tt), cr(B[i0].z, B[i].z, B[i2].z, B[i3].z, tt));
        o++;
      }
    }
    this.sb[o].copy(this.ptsA[n - 1]); this.st[o].copy(this.ptsB[n - 1]);
    for (let i = 0; i < this.m; i++) {
      const a = this.sb[i], b = this.st[i];
      this.pos[i * 6] = a.x; this.pos[i * 6 + 1] = a.y; this.pos[i * 6 + 2] = a.z;
      this.pos[i * 6 + 3] = b.x; this.pos[i * 6 + 4] = b.y; this.pos[i * 6 + 5] = b.z;
    }
    this.mat.uniforms.uA.value = this.alpha;
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}

function buildDojutsuTex(rinnegan: boolean): THREE.CanvasTexture {
  const S = 64, c = document.createElement('canvas');
  c.width = S; c.height = S;
  const x = c.getContext('2d')!;
  x.clearRect(0, 0, S, S);
  x.imageSmoothingEnabled = false;
  const C = S / 2;
  if (rinnegan) {
    // Crisp pixel-art Six-Tomoe Rinnegan concentric rings
    x.strokeStyle = '#ffffff';
    [28, 21, 14, 7].forEach((r, idx) => {
      x.lineWidth = idx === 0 ? 2 : 1.5;
      x.beginPath(); x.arc(C, C, r, 0, Math.PI * 2); x.stroke();
    });
    x.fillStyle = '#ffffff';
    x.fillRect(C - 2, C - 2, 4, 4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = i % 2 === 0 ? 14 : 21;
      x.fillRect(Math.round(C + Math.cos(a) * r) - 2, Math.round(C + Math.sin(a) * r) - 2, 4, 4);
    }
  } else {
    // Crisp pixel-art 6-point Mangekyō Sharingan star-pinwheel
    x.strokeStyle = '#ffffff'; x.lineWidth = 2;
    x.beginPath(); x.arc(C, C, 27, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      x.save(); x.translate(C, C); x.rotate(a);
      x.beginPath();
      x.moveTo(0, -4); x.quadraticCurveTo(10, -14, 0, -26); x.quadraticCurveTo(-6, -14, 0, -4);
      x.fill();
      x.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

export class CharVFX {
  fx: FX;
  scene: THREE.Scene;
  private coneGeo = new THREE.CylinderGeometry(0.14, 1.35, 1.9, 18, 1, true);
  private sphereGeo = new THREE.IcosahedronGeometry(1, 2);
  private flamePlane = new THREE.PlaneGeometry(1, 1.6);
  private sharinganTex: THREE.Texture;
  private rinneganTex: THREE.Texture;

  constructor(fx: FX, headless = false) {
    this.sharinganTex = headless ? new THREE.Texture() : buildDojutsuTex(false);
    this.rinneganTex = headless ? new THREE.Texture() : buildDojutsuTex(true);
    this.fx = fx;
    this.scene = fx.scene;
    this.coneGeo.rotateX(Math.PI / 2); // +Z = apex direction
    fx.shared.add(this.coneGeo);
    fx.shared.add(this.sphereGeo);
    fx.shared.add(this.flamePlane);
  }

  private addTimed(obj: THREE.Object3D, life: number, upd?: (k: number, dt: number) => void, bill = false) {
    this.scene.add(obj);
    if (bill && this.fx.camera) obj.quaternion.copy(this.fx.camera.quaternion);
    this.fx.items.push({ obj, life, max: life, delay: 0, upd, dispose: true, bill });
    upd?.(1, 0);
  }

  // =========================================================================
  //  SASUKE UCHIHA — SHINOBI / RAITON / KATON / AMATERASU / RINNEGAN / SUSANOO
  // =========================================================================

  /** Pixel-art Mangekyō Sharingan / Six-Tomoe Rinnegan Dōjutsu activation sigil */
  dojutsuFlash(pos: THREE.Vector3, rinnegan = false, size = 1.9) {
    const col = rinnegan ? 0xc068ff : 0xff1838;
    const mat = new THREE.MeshBasicMaterial({
      map: rinnegan ? this.rinneganTex : this.sharinganTex,
      color: hdr(col, 2.5),
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.fx.planeGeo, mat);
    mesh.position.copy(pos);
    mesh.renderOrder = 8;
    this.addTimed(mesh, 0.38, (k, dt) => {
      const age = 1 - k;
      const sc = size * (0.45 + age * 0.95);
      mesh.scale.set(sc, sc, 1);
      mesh.rotation.z += dt * (rinnegan ? -2.5 : 5.5);
      mat.opacity = Math.min(1, k * 1.6);
    }, true);
  }

  /** Garou Foot-Pivot Ground Crescent: dust + chi skid arc showing martial weight shift */
  pivotStep(pos: THREE.Vector3, yaw: number, side = 1, col = 0x2ce8ff) {
    this.fx.slash(pos, yaw, { roll: 0, pitch: Math.PI / 2 - 0.05, a0: -75 * side, a1: 75 * side, r: 1.15, w: 0.45, col }, 0.06, 1, { power: 0.45 });
    this.fx.dustPuff(pos, 5, 0xcbb89a, 0.9);
  }

  /** Chidori Sharp Spear (Chidori Eisō): 5.8m condensed lightning lance + branching forks */
  chidoriSpear(origin: THREE.Vector3, yaw: number, len = 5.6) {
    const fw = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const end = origin.clone().addScaledVector(fw, len);
    for (let i = 0; i < 3; i++) {
      this.fx.bolt(origin, end, i === 0 ? 0xffffff : i === 1 ? 0x4db8ff : 0x9b6bff, 0.26, i === 0 ? 0.14 : 0.36, i === 0 ? 0.09 : 0.055, true);
    }
    this.fx.star(origin, 0x58c8ff, 2.4, 0.2, 6, 0xffffff);
    this.fx.star(end, 0x58c8ff, 2.8, 0.22, 4, 0xffffff);
    this.fx.ring(end, 2.2, 0x58c8ff, 0.25, 0, true);
    this.fx.sparks(end, 18, 0x80dcff, 12);
    this.fx.light(origin.clone().lerp(end, 0.5), 0x4db8ff, 32, 0.26, 12);
  }

  /** Chidori Nagashi: omnidirectional electric current dome + crawling ground arcs */
  chidoriNagashi(pos: THREE.Vector3, r = 4.2) {
    const c = pos.clone().setY(pos.y + 1.05);
    this.fx.ring(pos, r * 1.15, 0x4db8ff, 0.42);
    this.fx.ring(c, r * 0.85, 0xffffff, 0.3, 0, true);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + rnd(-0.2, 0.2);
      const dst = new THREE.Vector3(pos.x + Math.cos(a) * r, pos.y + rnd(0.08, 1.5), pos.z + Math.sin(a) * r);
      this.fx.bolt(c, dst, i % 3 === 0 ? 0xb468ff : 0x58c8ff, 0.28, 0.55, 0.055, true);
    }
    this.fx.sparks(c, 26, 0x7fe6ff, 11);
    this.fx.crack(pos, r * 0.65, 0x4db8ff);
    this.fx.light(c, 0x58c8ff, 38, 0.32, 14);
    this.fx.post?.shockAt(c, 0.75, 1.3, 0.45);
  }

  /** Ground lightning plow furrow while Sasuke sprints with Chidori */
  chidoriGroundPlow(pos: THREE.Vector3, fw: THREE.Vector3) {
    const hand = pos.clone().addScaledVector(fw, -0.2).setY(pos.y + 0.35);
    const ground = pos.clone().addScaledVector(fw, -0.6).setY(0.04);
    this.fx.bolt(hand, ground, 0x58c8ff, 0.14, 0.25, 0.045, false);
    this.fx.sparks(ground, 4, 0x9fe8ff, 7, 0.06);
    if (Math.random() < 0.45) this.fx.dust.spawn(ground.x, 0.1, ground.z, -fw.x * 4 + rnd(-1.5, 1.5), rnd(1.5, 3.5), -fw.z * 4 + rnd(-1.5, 1.5), 0.35, 0.11, 0x3b3546, 8, 2);
  }

  /** Amaterasu Black Flame burst + lingering inextinguishable dark flame tongues */
  amaterasuIgnite(pos: THREE.Vector3, scale = 1.0, life = 2.1, follow?: () => THREE.Vector3 | null) {
    const grp = new THREE.Group();
    const mats: THREE.ShaderMaterial[] = [];
    const count = Math.round(5 + scale * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const rad = (i === 0 ? 0 : 0.28 + Math.random() * 0.55) * scale;
      const mat = new THREE.ShaderMaterial({
        vertexShader: UV_VS, fragmentShader: AMATERASU_FS,
        uniforms: { uTime: this.fx.timeU, uSeed: { value: Math.random() * 50 }, uA: { value: 1 } },
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(this.flamePlane, mat);
      const h = (i === 0 ? 1.55 : rnd(0.85, 1.35)) * scale;
      m.scale.set((i === 0 ? 1.15 : rnd(0.6, 0.95)) * scale, h, 1);
      m.position.set(Math.cos(a) * rad, h * 0.48, Math.sin(a) * rad);
      m.rotation.y = a + Math.PI * 0.5;
      m.renderOrder = 6;
      grp.add(m);
      mats.push(mat);
    }
    // Scorched dark sigil under the flames
    const scar = new THREE.Mesh(
      this.fx.planeGeo,
      new THREE.MeshBasicMaterial({ color: 0x050208, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }),
    );
    scar.rotation.x = -Math.PI / 2;
    scar.position.y = 0.03;
    scar.scale.setScalar(1.8 * scale);
    grp.add(scar);
    grp.position.copy(pos);

    this.fx.inkBurst(pos.clone().setY(pos.y + 0.9), 2.4 * scale, 0x05010a, 0.35);
    this.fx.star(pos.clone().setY(pos.y + 1.0), 0xd928ff, 2.6 * scale, 0.18, 6, 0xff2050);
    this.fx.ring(pos, 2.5 * scale, 0xb438ff, 0.38);
    this.fx.light(pos.clone().setY(pos.y + 1.1), 0xc028ff, 24 * scale, 0.45, 9);

    this.addTimed(grp, life, (k, dt) => {
      const fp = follow?.();
      if (fp) grp.position.set(fp.x, fp.y, fp.z);
      const a = Math.min(1, (1 - k) * life * 6) * Math.min(1, k * 2.5);
      for (const m of mats) m.uniforms.uA.value = a;
      (scar.material as THREE.MeshBasicMaterial).opacity = 0.8 * a;
      if (this.fx.camera) {
        grp.children.forEach((ch, idx) => {
          if (idx < count) ch.lookAt(this.fx.camera!.position.x, ch.getWorldPosition(new THREE.Vector3()).y, this.fx.camera!.position.z);
        });
      }
      if (dt > 0 && Math.random() < 0.55) {
        const p = grp.position;
        this.fx.dust.spawn(p.x + rnd(-0.6, 0.6) * scale, p.y + rnd(0.2, 1.3) * scale, p.z + rnd(-0.6, 0.6) * scale, rnd(-0.5, 0.5), rnd(1.5, 3.4), rnd(-0.5, 0.5), rnd(0.35, 0.6), rnd(0.08, 0.15), Math.random() < 0.7 ? 0x07020c : 0x7a1298, -1.2, 1.5);
        this.fx.glow.spawn(p.x + rnd(-0.5, 0.5) * scale, p.y + rnd(0.2, 1.2) * scale, p.z + rnd(-0.5, 0.5) * scale, rnd(-0.8, 0.8), rnd(1.8, 4.0), rnd(-0.8, 0.8), rnd(0.22, 0.4), 0.06, Math.random() < 0.5 ? 0xd928ff : 0xff1e48, -1, 1.5, { kind: P_EMBER, hdr: 2.2 });
      }
    });
  }

  /** Amenotejikara: Rinnegan Space-Time Dimensional Portal & Distortion */
  amenotejikaraRift(pos: THREE.Vector3, col = 0xb458ff, scale = 1.0) {
    const c = pos.clone().setY(pos.y + 1.05);
    const mat = new THREE.ShaderMaterial({
      vertexShader: UV_VS, fragmentShader: RIFT_FS,
      uniforms: { uTime: this.fx.timeU, uA: { value: 1 }, uCol: { value: new THREE.Color(col) } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const portal = new THREE.Mesh(this.fx.planeGeo, mat);
    portal.position.copy(c);
    portal.renderOrder = 7;
    this.addTimed(portal, 0.46, (k) => {
      const age = 1 - k;
      const sc = (age < 0.2 ? (age / 0.2) * 2.5 : 2.5 * Math.max(0.05, k)) * scale;
      portal.scale.set(sc, sc * 1.25, 1);
      mat.uniforms.uA.value = Math.min(1, k * 1.6);
    }, true);

    this.fx.ring(pos, 3.2 * scale, col, 0.38);
    this.fx.star(c, col, 3.0 * scale, 0.18, 6, 0xffffff);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      this.fx.glow.spawn(c.x + Math.cos(a) * 1.5, c.y + rnd(-0.7, 0.7), c.z + Math.sin(a) * 1.5, -Math.cos(a) * 7, rnd(-1, 1), -Math.sin(a) * 7, 0.26, 0.06, i % 2 ? col : 0xffffff, 0, 2, { kind: P_STREAK, hdr: 2.4 });
    }
    this.fx.light(c, col, 28, 0.3, 10);
    this.fx.post?.shockAt(c, 1.15, 1.5, 0.48);
    this.fx.post?.punch(0.85, 0.45, c, this.fx.camera ?? undefined);
  }

  /** Manifest Susanoo Violet Chakra Ribcage & Giant Kagutsuchi Sword Arm */
  susanooSlash(pos: THREE.Vector3, yaw: number, withFlame = true) {
    const grp = new THREE.Group();
    const mat = new THREE.ShaderMaterial({
      vertexShader: UV_NRM_VS, fragmentShader: SUSANOO_FS,
      uniforms: { uTime: this.fx.timeU, uA: { value: 1 }, uCol: { value: new THREE.Color(0x8c38ff) } },
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    // Ribcage arcs around Sasuke
    for (let side of [-1, 1]) {
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.35), mat);
        rib.position.set(side * 0.85, 0.65 + r * 0.45, 0.1);
        rib.rotation.y = side * 0.45;
        grp.add(rib);
      }
    }
    // Giant spectral chakra arm + greatsword cleaving forward
    const arm = new THREE.Group();
    arm.position.set(-0.9, 1.85, 0.2);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 2.2), mat);
    forearm.position.z = 1.1;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 3.6), ADD(0xb458ff, 0.9, 2.5));
    blade.position.z = 3.5;
    arm.add(forearm, blade);
    grp.add(arm);

    grp.position.copy(pos);
    grp.rotation.y = yaw;
    const fw = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const impactPt = pos.clone().addScaledVector(fw, 3.6);

    this.addTimed(grp, 0.55, (k) => {
      const p = 1 - k;
      const swing = Math.min(1, p / 0.32);
      arm.rotation.x = -1.25 + swing * 1.75;
      arm.rotation.y = 0.35 - swing * 0.55;
      mat.uniforms.uA.value = Math.min(1, k * 1.8);
      (blade.material as THREE.MeshBasicMaterial).opacity = Math.min(1, k * 1.8);
    });

    if (withFlame) {
      this.amaterasuIgnite(impactPt, 1.15, 1.9);
      this.fx.crack(impactPt, 3.0, 0xb438ff);
    }
  }

  /** Kirin — Sky-Shattering Lightning Dragon descending from stormclouds */
  kirinStrike(targetPos: THREE.Vector3) {
    const sky = targetPos.clone().setY(16.5);
    // Dark stormcloud halo + blue lightning ring high above
    const cloudGrp = new THREE.Group();
    cloudGrp.position.copy(sky);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const blk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 2.6), new THREE.MeshBasicMaterial({ color: 0x090c1c, transparent: true, opacity: 0.88, depthWrite: false }));
      blk.position.set(Math.cos(a) * 2.8, rnd(-0.4, 0.4), Math.sin(a) * 2.8);
      blk.rotation.y = a;
      cloudGrp.add(blk);
    }
    this.fx.ring(sky, 7.5, 0x58c8ff, 0.65);

    // Descending Voxel/HDR Lightning Dragon Head + Coiling Spine
    const dragon = new THREE.Group();
    const dCore = ADD(0xffffff, 1, 3.5);
    const dBlue = ADD(0x4db8ff, 0.85, 2.4);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 1.7), dCore);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.35, 1.3), dBlue);
    jaw.position.set(0, -0.45, 0.15); jaw.rotation.x = 0.35;
    const hornL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 1.6), dCore);
    hornL.position.set(0.45, 0.55, -0.6); hornL.rotation.set(0.55, 0.3, 0);
    const hornR = hornL.clone(); hornR.position.x = -0.45; hornR.rotation.y = -0.3;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.2), ADD(0xffe066, 1, 4));
    eyeL.position.set(0.42, 0.15, 0.5);
    const eyeR = eyeL.clone(); eyeR.position.x = -0.42;
    dragon.add(snout, jaw, hornL, hornR, eyeL, eyeR);
    dragon.rotation.x = Math.PI / 2; // nose pointing straight down!
    dragon.position.copy(sky);

    this.addTimed(cloudGrp, 0.9, (k, dt) => { cloudGrp.rotation.y += dt * 2.5; cloudGrp.children.forEach((c) => ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.88 * Math.min(1, k * 2)); });
    this.addTimed(dragon, 0.42, (k) => {
      const p = 1 - k;
      const fall = Math.min(1, p / 0.24);
      dragon.position.set(targetPos.x, 16.5 * (1 - fall) + 0.8, targetPos.z);
      const fade = k < 0.35 ? k / 0.35 : 1;
      dCore.opacity = fade; dBlue.opacity = fade * 0.85;
    });

    // Massive multi-forked sky-to-earth thunderbolts + pillar + shockwave
    for (let i = 0; i < 5; i++) {
      const off = new THREE.Vector3(rnd(-1.6, 1.6), 0, rnd(-1.6, 1.6));
      this.fx.bolt(sky.clone().add(off), targetPos.clone().addScaledVector(off, 0.25), i === 0 ? 0xffffff : 0x58c8ff, 0.45, 1.6, i === 0 ? 0.18 : 0.09, true);
    }
    this.fx.pillar(targetPos.clone(), 0x4db8ff, 0.85, 2.1, 18);
    this.fx.ring(targetPos, 8.5, 0xffffff, 0.6);
    this.fx.ring(targetPos, 5.5, 0x4db8ff, 0.5);
    this.fx.crack(targetPos, 4.5, 0x58c8ff);
    this.fx.debris(targetPos, 24);
    this.fx.sparks(targetPos.clone().setY(0.8), 36, 0x9fe8ff, 15);
    this.fx.light(targetPos.clone().setY(3), 0x58c8ff, 65, 0.55, 24);
    this.fx.post?.shockAt(targetPos.clone().setY(1), 1.35, 1.8, 0.7);
    this.fx.post?.impactFrame(0.09, 0x80dcff);
  }

  // =========================================================================
  //  GAROU — WATER STREAM / WHIRLWIND IRON CUTTING / MACH SHOCKCONES / TREMORS
  // =========================================================================

  /** Directional Supersonic Mach Vapor Cone & Concentric Air-Pressure Rings along punch/kick vector */
  machStrike(origin: THREE.Vector3, dir: THREE.Vector3, power = 1.0, col = 0x38ecff, acc = 0xffffff) {
    const d = dir.clone();
    if (d.lengthSq() < 1e-4) d.set(0, 0, 1);
    d.normalize();
    const grp = new THREE.Group();
    const mat = new THREE.ShaderMaterial({
      vertexShader: UV_VS, fragmentShader: SHOCKCONE_FS,
      uniforms: { uCol: { value: new THREE.Color(col) }, uA: { value: 1 }, uTime: this.fx.timeU },
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(this.coneGeo, mat);
    cone.scale.set(0.65 * power, 0.65 * power, 1.15 * power);
    grp.add(cone);

    // 2 concentric air-compression rings perpendicular to punch vector
    const rMat = ADD(acc, 0.9, 2.4);
    const ring1 = new THREE.Mesh(this.fx.ringGeo, rMat);
    ring1.position.z = 0.45 * power;
    const ring2 = new THREE.Mesh(this.fx.ringGeo, ADD(col, 0.75, 2.0));
    ring2.position.z = -0.35 * power;
    grp.add(ring1, ring2);

    grp.position.copy(origin);
    grp.quaternion.setFromUnitVectors(ZV, d);

    this.addTimed(grp, 0.24 + power * 0.08, (k) => {
      const p = 1 - k;
      const expand = 0.7 + p * 1.15;
      cone.scale.set(0.65 * power * expand, 0.65 * power * expand, (1.1 + p * 0.8) * power);
      cone.position.z = p * 1.4 * power;
      ring1.scale.setScalar((0.5 + p * 1.8) * power);
      ring1.position.z = (0.4 + p * 2.1) * power;
      ring2.scale.setScalar((0.7 + p * 2.2) * power);
      mat.uniforms.uA.value = Math.pow(k, 1.1);
      rMat.opacity = k * 0.9;
      (ring2.material as THREE.MeshBasicMaterial).opacity = k * 0.7;
    });

    // High-speed wind slipstream streaks blown forward along the blow's force line
    for (let i = 0; i < Math.round(10 + power * 14); i++) {
      const sp = rnd(10, 18 + power * 10);
      this.fx.glow.spawn(
        origin.x + rnd(-0.35, 0.35), origin.y + rnd(-0.35, 0.35), origin.z + rnd(-0.35, 0.35),
        d.x * sp + rnd(-2, 2), d.y * sp + rnd(-1.5, 2), d.z * sp + rnd(-2, 2),
        rnd(0.12, 0.25), rnd(0.05, 0.09), i % 2 ? col : acc, 0, 3.5, { kind: P_STREAK, hdr: 2.5 },
      );
    }
    if (power >= 0.85) this.fx.post?.shockAt(origin.clone().addScaledVector(d, 0.8), 0.55 * power, 1.25, 0.38);
  }

  /** Exit-Blow Shockwave behind an impacted opponent (One Punch Man signature rear air-cannon blowout!) */
  exitBlowout(victimCenter: THREE.Vector3, dir: THREE.Vector3, power = 1.0, col = 0x38ecff) {
    const d = dir.clone().setY(0.08).normalize();
    const back = victimCenter.clone().addScaledVector(d, 0.95);
    this.machStrike(back, d, power * 1.15, col, 0xffffff);
    for (let i = 0; i < 16; i++) {
      const sp = rnd(14, 28) * power;
      this.fx.glow.spawn(back.x, back.y, back.z, d.x * sp + rnd(-4, 4), rnd(-2, 4), d.z * sp + rnd(-4, 4), rnd(0.15, 0.3), 0.08, i % 3 ? col : 0xffffff, 0, 2.5, { kind: P_STREAK, hdr: 2.6 });
    }
  }

  /** Flowing Water Stream Figure-8 Deflection Vortex around Garou's hands & torso */
  waterStreamSpiral(getPos: () => THREE.Vector3, life = 0.48, col = 0x2ce8ff, acc = 0xb8ffff) {
    const grp = new THREE.Group();
    const strands: THREE.Mesh[] = [];
    for (let s = 0; s < 2; s++) {
      const pts: THREE.Vector3[] = [];
      const N = 28;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2.4 + s * Math.PI;
        const r = 1.15 + Math.sin(a * 2) * 0.25;
        pts.push(new THREE.Vector3(Math.cos(a) * r, 0.85 + Math.sin(a) * 0.45 * (s ? -1 : 1), Math.sin(a) * r));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 32, 0.055, 5, false);
      const m = ADD(s === 0 ? col : acc, 0.9, 2.4);
      const mesh = new THREE.Mesh(geo, m);
      grp.add(mesh);
      strands.push(mesh);
    }
    this.addTimed(grp, life, (k, dt) => {
      const p = getPos();
      grp.position.copy(p);
      grp.rotation.y += dt * 13;
      strands.forEach((st, idx) => {
        st.rotation.z += dt * (idx ? -5 : 5);
        (st.material as THREE.MeshBasicMaterial).opacity = Math.min(1, (1 - k) * 8) * k * 0.95;
      });
      if (dt > 0 && Math.random() < 0.8) {
        const a = Math.random() * Math.PI * 2;
        this.fx.glow.spawn(p.x + Math.cos(a) * 1.2, p.y + rnd(0.5, 1.5), p.z + Math.sin(a) * 1.2, -Math.sin(a) * 9, rnd(0.5, 2.5), Math.cos(a) * 9, 0.22, 0.06, col, 0, 2, { kind: P_STREAK, hdr: 2.3 });
      }
    });
  }

  /** Whirlwind Iron Cutting Fist: Razor-sharp intersecting vacuum air-blades */
  whirlwindCuts(center: THREE.Vector3, radius = 2.6, count = 6, col = 0x80ffdf) {
    for (let i = 0; i < count; i++) {
      const yaw = Math.random() * Math.PI * 2;
      const roll = rnd(-1.3, 1.3);
      this.fx.slash(
        center.clone().add(new THREE.Vector3(rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-0.5, 0.5))),
        yaw,
        { roll, a0: -95, a1: 95, r: radius * rnd(0.75, 1.15), w: 0.38, col: i % 2 ? col : 0xffffff },
        0, 1,
        { power: 0.72, delay: i * 0.025 },
      );
    }
    this.fx.ring(center, radius * 1.05, col, 0.28, 0, true);
    this.fx.sparks(center, 16, col, 11, 0.06);
  }

  /** Tectonic Stone Uplift & Shockwave Crater when Garou stomps / slams */
  tectonicSlam(pos: THREE.Vector3, radius = 3.6, col = 0x38ecff) {
    const grp = new THREE.Group();
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x6b6156 });
    const n = 9;
    const rocks: THREE.Mesh[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.15, 0.15);
      const r = radius * rnd(0.55, 0.95);
      const m = new THREE.Mesh(new THREE.BoxGeometry(rnd(0.45, 0.8), rnd(0.28, 0.55), rnd(0.45, 0.75)), rockMat);
      m.position.set(Math.cos(a) * r, -0.1, Math.sin(a) * r);
      m.rotation.set(rnd(-0.45, -0.2), -a, rnd(-0.2, 0.2));
      grp.add(m);
      rocks.push(m);
    }
    grp.position.set(pos.x, 0, pos.z);
    this.addTimed(grp, 0.75, (k) => {
      const lift = k > 0.75 ? (1 - k) / 0.25 : k / 0.75;
      rocks.forEach((rk) => { rk.position.y = -0.18 + lift * 0.42; });
    });
    this.fx.crack(pos, radius * 0.95, col);
    this.fx.ring(pos, radius * 1.35, col, 0.45);
    this.fx.ring(pos, radius * 0.9, 0xffffff, 0.32);
    this.fx.debris(pos, 18);
    this.fx.post?.shockAt(pos.clone().setY(0.5), 0.95, 1.35, 0.5);
  }

  // =========================================================================
  //  CUSTOM PROJECTILES (SASUKE & GAROU)
  // =========================================================================
  buildProjMesh(kind: ProjKind): THREE.Group | null {
    const grp = new THREE.Group();
    if (kind === 'shuriken') {
      // Giant Fūma Shuriken wreathed in Raiton blue lightning!
      const spin = new THREE.Group();
      const metal = new THREE.MeshBasicMaterial({ color: 0xdbe6f5 });
      const dark = new THREE.MeshBasicMaterial({ color: 0x1a2030 });
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.78), metal);
        blade.rotation.y = (i * Math.PI) / 2;
        blade.position.set(Math.sin((i * Math.PI) / 2) * 0.36, 0, Math.cos((i * Math.PI) / 2) * 0.36);
        spin.add(blade);
      }
      const hub = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.22, 12), dark);
      hub.rotation.x = -Math.PI / 2;
      const elecRing = new THREE.Mesh(this.fx.ringGeo, ADD(0x4db8ff, 0.85, 2.6));
      elecRing.rotation.x = -Math.PI / 2;
      elecRing.scale.setScalar(0.85);
      spin.add(hub, elecRing);
      spin.userData.spinRate = 28;
      grp.add(spin);
      this.scene.add(grp);
      return grp;
    }
    if (kind === 'senbon') {
      // Needle of pure white-cyan Chidori lightning
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.35), ADD(0xffffff, 1, 3.8));
      const halo = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.5), ADD(0x4db8ff, 0.7, 2.2));
      grp.add(core, halo);
      this.scene.add(grp);
      return grp;
    }
    if (kind === 'fireball' || kind === 'dragonFire') {
      // Katon: Gokakyu / Goryuka Volumetric Fireball!
      const isDragon = kind === 'dragonFire';
      const r = isDragon ? 1.55 : 1.25;
      const mat = new THREE.ShaderMaterial({
        vertexShader: UV_NRM_VS, fragmentShader: KATON_FS,
        uniforms: { uTime: this.fx.timeU, uSeed: { value: Math.random() * 40 }, uA: { value: 1 } },
        transparent: true, depthWrite: false,
      });
      const ball = new THREE.Mesh(this.sphereGeo, mat);
      ball.scale.set(r, r * (isDragon ? 0.9 : 1), r * (isDragon ? 1.55 : 1.15));
      ball.renderOrder = 5;
      grp.add(ball);
      const glow = new THREE.Mesh(this.sphereGeo, ADD(0xff6818, 0.42, 2.2));
      glow.scale.setScalar(r * 1.28);
      grp.add(glow);
      if (isDragon) {
        // Blazing dragon horns & eyes
        for (const sx of [-1, 1]) {
          const horn = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.2), ADD(0xffe066, 0.95, 3));
          horn.position.set(sx * 0.65, 0.65, -0.4);
          horn.rotation.set(0.45, sx * 0.25, 0);
          const eye = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.22), ADD(0xffffff, 1, 4));
          eye.position.set(sx * 0.52, 0.22, 1.15);
          grp.add(horn, eye);
        }
      }
      this.scene.add(grp);
      return grp;
    }
    if (kind === 'yasaka') {
      // Enton: Yasaka Magatama — spinning violet-black Amaterasu curved comma-blades
      const spin = new THREE.Group();
      const mVio = ADD(0xc040ff, 0.95, 2.8);
      const mBlk = new THREE.MeshBasicMaterial({ color: 0x06020c });
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const bead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.65), mVio);
        const core = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.45), mBlk);
        bead.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
        bead.rotation.y = -a + 0.5;
        core.position.copy(bead.position);
        core.rotation.copy(bead.rotation);
        spin.add(bead, core);
      }
      spin.userData.spinRate = 20;
      grp.add(spin);
      this.scene.add(grp);
      return grp;
    }
    if (kind === 'airBlade') {
      // Garou Whirlwind Iron Cutting Vacuum Blade
      const c1 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.045, 6, 20, Math.PI * 0.85), ADD(0xffffff, 1, 3.2));
      const c2 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.11, 6, 20, Math.PI * 0.9), ADD(0x68ffda, 0.65, 2.0));
      c1.rotation.set(0.35, Math.PI / 2, 0);
      c2.rotation.copy(c1.rotation);
      grp.add(c1, c2);
      this.scene.add(grp);
      return grp;
    }
    if (kind === 'fistWave' || kind === 'crossFangWave') {
      // Garou Supersonic Fist Shock-Cannon / Cross-Fang Twin Dragon Wave
      const cross = kind === 'crossFangWave';
      const col = cross ? 0xff3058 : 0x38ecff;
      const mat = new THREE.ShaderMaterial({
        vertexShader: UV_VS, fragmentShader: SHOCKCONE_FS,
        uniforms: { uCol: { value: new THREE.Color(col) }, uA: { value: 1 }, uTime: this.fx.timeU },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(this.coneGeo, mat);
      cone.scale.set(cross ? 1.35 : 0.95, cross ? 1.35 : 0.95, cross ? 1.9 : 1.35);
      grp.add(cone);
      const ring = new THREE.Mesh(this.fx.ringGeo, ADD(cross ? 0x38ecff : 0xffffff, 0.9, 2.8));
      ring.scale.setScalar(cross ? 1.7 : 1.15);
      ring.position.z = 0.4;
      grp.add(ring);
      if (cross) {
        const cone2 = new THREE.Mesh(this.coneGeo, ADD(0x38ecff, 0.65, 2.2));
        cone2.scale.set(1.1, 1.1, 1.7);
        cone2.rotation.z = Math.PI / 4;
        grp.add(cone2);
      }
      this.scene.add(grp);
      return grp;
    }
    return null;
  }

  emitProjTrail(mesh: THREE.Object3D, pos: THREE.Vector3, dir: THREE.Vector3, kind: string, dt: number) {
    // Spin sub-groups (shuriken / yasaka)
    mesh.children.forEach((ch) => {
      if (ch.userData.spinRate) ch.rotation.y += ch.userData.spinRate * dt;
    });
    if (kind === 'shuriken' || kind === 'senbon') {
      this.fx.glow.spawn(pos.x + rnd(-0.25, 0.25), pos.y + rnd(-0.15, 0.15), pos.z + rnd(-0.25, 0.25), -dir.x * 5, rnd(-1, 1), -dir.z * 5, 0.16, 0.055, Math.random() < 0.5 ? 0x58c8ff : 0xffffff, 0, 3, { kind: P_STREAK, hdr: 2.5 });
      return true;
    }
    if (kind === 'fireball' || kind === 'dragonFire') {
      for (let i = 0; i < 3; i++) {
        this.fx.glow.spawn(pos.x + rnd(-0.7, 0.7), pos.y + rnd(-0.5, 0.7), pos.z + rnd(-0.7, 0.7), -dir.x * rnd(3, 7), rnd(1.5, 4.5), -dir.z * rnd(3, 7), rnd(0.22, 0.42), rnd(0.1, 0.18), i === 0 ? 0xffe066 : 0xff5a18, -1.5, 2, { kind: P_EMBER, hdr: 2.5 });
      }
      if (Math.random() < 0.7) {
        this.fx.dust.spawn(pos.x + rnd(-0.6, 0.6), pos.y + rnd(0.2, 0.9), pos.z + rnd(-0.6, 0.6), rnd(-1, 1), rnd(1.5, 3.2), rnd(-1, 1), rnd(0.4, 0.7), rnd(0.16, 0.28), 0x261818, -1, 2);
      }
      return true;
    }
    if (kind === 'yasaka') {
      this.fx.glow.spawn(pos.x + rnd(-0.4, 0.4), pos.y + rnd(-0.2, 0.3), pos.z + rnd(-0.4, 0.4), -dir.x * 4, rnd(0.5, 2), -dir.z * 4, 0.22, 0.07, 0xd928ff, 0, 2, { kind: P_EMBER, hdr: 2.4 });
      this.fx.dust.spawn(pos.x + rnd(-0.3, 0.3), pos.y, pos.z + rnd(-0.3, 0.3), 0, rnd(0.8, 2), 0, 0.3, 0.1, 0x07020c, -0.8, 2);
      return true;
    }
    if (kind === 'airBlade' || kind === 'fistWave' || kind === 'crossFangWave') {
      const col = kind === 'crossFangWave' ? (Math.random() < 0.5 ? 0xff3058 : 0x38ecff) : kind === 'airBlade' ? 0x80ffdf : 0x38ecff;
      this.fx.glow.spawn(pos.x + rnd(-0.5, 0.5), pos.y + rnd(-0.4, 0.4), pos.z + rnd(-0.5, 0.5), -dir.x * 7, rnd(-0.5, 1.5), -dir.z * 7, 0.18, 0.07, col, 0, 2.5, { kind: P_STREAK, hdr: 2.3 });
      if (pos.y < 1.6 && Math.random() < 0.5) this.fx.dustPuff(new THREE.Vector3(pos.x, 0, pos.z), 1, 0xcbb89a, 0.7);
      return true;
    }
    return false;
  }

  dissipateProj(pos: THREE.Vector3, kind: string): boolean {
    if (kind === 'fireball' || kind === 'dragonFire') {
      const big = kind === 'dragonFire';
      this.fx.ring(new THREE.Vector3(pos.x, 0, pos.z), big ? 5.5 : 4.0, 0xff6a18, 0.45);
      this.fx.star(pos, 0xff9028, big ? 4.2 : 3.2, 0.2, 8, 0xfff0a0);
      this.fx.sparks(pos, big ? 32 : 22, 0xffaa30, 13);
      this.fx.crack(new THREE.Vector3(pos.x, 0, pos.z), big ? 3.2 : 2.2, 0xff5a18);
      this.fx.light(pos, 0xff7020, big ? 48 : 34, 0.38, 15);
      this.fx.post?.shockAt(pos, big ? 0.95 : 0.7, 1.3, 0.45);
      return true;
    }
    if (kind === 'yasaka') {
      this.amaterasuIgnite(new THREE.Vector3(pos.x, 0, pos.z), 0.9, 1.5);
      return true;
    }
    if (kind === 'shuriken' || kind === 'senbon') {
      this.fx.sparks(pos, 12, 0x58c8ff, 9);
      this.fx.star(pos, 0x58c8ff, 1.8, 0.12, 4);
      return true;
    }
    if (kind === 'airBlade' || kind === 'fistWave' || kind === 'crossFangWave') {
      const col = kind === 'crossFangWave' ? 0xff3860 : 0x38ecff;
      this.fx.ring(pos, 2.8, col, 0.28, 0, true);
      this.fx.sparks(pos, 16, col, 10);
      return true;
    }
    return false;
  }
}
