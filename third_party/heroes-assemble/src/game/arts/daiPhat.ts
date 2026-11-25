import * as THREE from 'three';
import { P, type ArtScene } from './director';
import { V, lerp, ease, easeIn, easeOut, hush } from './kit';

/* ==========================================================================================
 *  ĐẠI PHẬT KIM THÂN · CHƯỞNG LỰC   (Senguko — 3v3 R)
 *
 *  Layers, each with one job:
 *   1  Divine pillar      – gold column that detonates when the avatar is summoned
 *   2  Kim thân           – solid polished-gold Great Buddha (custom metallic shader, rigged right arm)
 *   3  Pháp luân halo     – counter-rotating wheel + blades + mandala disc behind the back
 *   4  Volumetric cone    – streaked light volume poured from the halo across the arena
 *   5  Palm pressure      – converging rings + orb + imploding motes at the palm (the wind-up)
 *   6  Compression waves  – cylindrical air rings travelling along the push axis + hemispheric domes
 *   7  Ground             – trench sweep, rolling ring ripples, mandala sigil, rubble
 *   8  Phật Thủ           – a second, house-sized palm that stamps the foe down (finisher)
 *
 *  Everything is built per cast, registered through ArtVFX.attach (so round resets, K.O. and
 *  hit-stop clean it up) and disposed when its timeline ends.
 * ========================================================================================== */

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
`;
const VS = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vO;
void main(){
  vUv = uv; vO = position;
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = M * instanceMatrix;
  #endif
  vec4 w = M * vec4(position, 1.0); vW = w.xyz;
  vN = normalize(mat3(transpose(inverse(M))) * normal);
  vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const col3 = (c: number, k = 1) => { const t = new THREE.Color(c); return new THREE.Vector3(t.r * k, t.g * k, t.b * k); };

/** uniforms shared by every solid part so the whole statue dissolves / flashes as one body */
interface Shared { uReveal: THREE.IUniform; uFade: THREE.IUniform; uFlash: THREE.IUniform; uBase: THREE.IUniform; uH: THREE.IUniform; uT: THREE.IUniform }
type Kind = 'gold' | 'bronze' | 'glow' | 'dark' | 'amber';
const KIND: Record<Kind, { a: number; b: number; k: number }> = {
  gold: { a: 0xffbe3a, b: 0x2a1102, k: 0 },     // vàng ròng
  bronze: { a: 0xa86a22, b: 0x1c0c02, k: 1 },   // vàng đồng cổ
  amber: { a: 0xff9a2a, b: 0x5a2000, k: 0 },    // hổ phách
  glow: { a: 0xfff1c0, b: 0xffc060, k: 2 },     // trắng thần thánh
  dark: { a: 0x1a0c04, b: 0x050200, k: 3 },
};

/**
 * Polished-metal shader for the 3D-pixel-art look: banded diffuse, a *procedural environment*
 * (dark amber horizon → bright sky) sampled along the reflection vector so surfaces read as
 * mirror gold, hard-thresholded sun glints, fresnel rim, antique patina in the crevices and a
 * white-hot dissolve edge for materialisation / dispersal.
 */
function goldMat(sh: Shared, kind: Kind) {
  const d = KIND[kind];
  return new THREE.ShaderMaterial({
    vertexShader: VS, fog: false, side: THREE.DoubleSide,
    uniforms: { uA: { value: col3(d.a) }, uB: { value: col3(d.b) }, uKind: { value: d.k }, ...sh },
    fragmentShader: NOISE + /* glsl */`
      uniform vec3 uA; uniform vec3 uB; uniform float uKind; uniform float uReveal, uFade, uFlash, uBase, uH, uT;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vO;
      void main(){
        float n = fbm(vW.xz*0.8 + vW.y*0.5);
        float rv = uBase + uReveal*(uH+2.5) - vW.y + (n-0.5)*1.8;
        if (rv < 0.0) discard;
        float ff = 1.0;
        if (uFade > 0.0) { float f = fbm(vW.xz*1.6 + vW.y*0.9 + 3.0); float th = uFade*1.15 - 0.08; if (f < th) discard; ff = smoothstep(th, th+0.09, f); }
        vec3 N = normalize(vN); vec3 V = normalize(vV); if (dot(N,V) < 0.0) N = -N;
        float ndv = clamp(dot(N,V), 0.0, 1.0);
        vec3 col;
        if (uKind > 1.5 && uKind < 2.5) {
          col = uA * (1.7 + 0.5*sin(uT*4.0 + vW.y*0.7)) * (1.0 + uFlash*0.8);
          col = mix(col, uB*1.6, pow(1.0-ndv, 2.0));
        } else if (uKind > 2.5) {
          col = uA * (0.6 + 0.8*step(0.6, pow(1.0-ndv, 3.0)));
        } else {
          vec3 L = normalize(vec3(-0.35, 0.8, 0.5));
          float diff = floor((dot(N,L)*0.5+0.5)*4.0)/3.0;
          vec3 R = reflect(-V, N);
          float hz = R.y;
          // procedural studio environment: horizon band, sky, floor bounce
          float env = smoothstep(-0.25, 0.0, hz)*0.45 + smoothstep(0.05, 0.85, hz)*0.55;
          env = floor(env*5.0 + 0.5)/5.0;
          float bounce = smoothstep(0.1, -0.7, hz) * 0.75;
          float sun  = step(0.945, dot(R, normalize(vec3(-0.4, 0.85, 0.35))));
          float sun2 = step(0.985, dot(R, normalize(vec3(0.7, 0.35, -0.6)))) * 0.7;
          float rim = step(0.5, pow(1.0-ndv, 3.0));
          vec3 hi = vec3(1.0, 0.94, 0.66);
          float tt = clamp(env*0.7 + diff*0.6 - 0.22, 0.0, 1.0);
          col = mix(uB, uA, tt*tt*1.25);
          col = mix(col, hi, clamp(env*diff*env*0.9, 0.0, 1.0));
          col += uA * bounce * 0.55 + hi * bounce * bounce * 0.25;
          col += hi * (sun*1.6 + sun2) + vec3(1.0,0.8,0.4) * rim * 0.45;
          // antique patina: darker worn bronze pooling in noisy pockets
          float pat = smoothstep(0.56, 0.78, fbm(vO.xy*0.9 + vO.zz*0.6));
          col = mix(col, uB*1.4 + uA*0.12, pat * (uKind < 0.5 ? 0.35 : 0.6));
          col *= 1.0 + uFlash*0.7;
        }
        float eg = 1.0 - smoothstep(0.0, 0.55, rv);
        col = mix(col, vec3(2.6, 2.1, 1.2), eg);
        if (uFade > 0.0) col = mix(vec3(2.6,2.0,1.1), col, ff);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

/** additive light material (rings, cones, pillar…); k drives fade (1→0) */
function addMat(fs: string, uniforms: Record<string, THREE.IUniform>, tUniform: THREE.IUniform) {
  return new THREE.ShaderMaterial({
    vertexShader: VS, fog: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uA: { value: 1 }, uT: tUniform, ...uniforms }, fragmentShader: NOISE + fs,
  });
}

// ------------------------------------------------------------------------------ geometry helpers
const ell = (m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0, seg = 18) => {
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, seg, Math.max(8, seg * 0.7 | 0)), m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); return o;
};
const bx = (m: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o;
};
const lathe = (m: THREE.Material, pts: [number, number][], sz = 1, seg = 28) => {
  const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), m); o.scale.z = sz; return o;
};

// ------------------------------------------------------------------------------ the hand
/** open palm: slab + 4 fingers + thumb + glowing dharma-wheel mark. +z = fingers, −y = palm face. */
function buildHand(sh: Shared, glowU: { value: number }, size = 1) {
  const gold = goldMat(sh, 'gold'), bronze = goldMat(sh, 'bronze'), glow = goldMat(sh, 'glow');
  const g = new THREE.Group(), s = size;
  g.add(bx(gold, 2.5 * s, 0.62 * s, 2.3 * s, 0, 0, 1.15 * s));
  g.add(bx(bronze, 2.6 * s, 0.2 * s, 0.5 * s, 0, 0.05 * s, 0.1 * s));                       // wrist cuff
  const len = [2.0, 2.45, 2.3, 1.75];
  for (let i = 0; i < 4; i++) {
    const x = (-0.88 + i * 0.585) * s;
    g.add(bx(gold, 0.5 * s, 0.5 * s, len[i] * s, x, 0, (2.3 + len[i] / 2 - 0.1) * s));
    g.add(bx(bronze, 0.53 * s, 0.1 * s, 0.14 * s, x, 0, (2.3 + len[i] * 0.45) * s));       // knuckle line
    g.add(bx(glow, 0.3 * s, 0.1 * s, 0.22 * s, x, -0.22 * s, (2.2 + len[i] - 0.15) * s));  // fingertip light
  }
  const thumb = bx(gold, 0.58 * s, 0.5 * s, 1.55 * s, 1.55 * s, 0, 1.0 * s, 0, -0.55, 0); g.add(thumb);
  // dharma wheel on the palm face
  const wheel = new THREE.Group(); wheel.position.set(0, -0.34 * s, 1.25 * s); wheel.rotation.x = Math.PI / 2; g.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.82 * s, 0.07 * s, 6, 28), glow));
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.3 * s, 0.07 * s, 6, 16), glow));
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; wheel.add(bx(glow, 0.09 * s, 0.55 * s, 0.07 * s, Math.cos(a) * 0.55 * s, Math.sin(a) * 0.55 * s, 0, 0, 0, a - Math.PI / 2)); }
  // soft light bloom painted on the palm (charge indicator)
  const bloom = new THREE.Mesh(new THREE.CircleGeometry(1.7 * s, 28), new THREE.ShaderMaterial({
    vertexShader: VS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uG: glowU, uT: sh.uT }, fragmentShader: NOISE + `uniform float uG; uniform float uT; varying vec2 vUv;
      void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p); float ang=atan(p.y,p.x); float b=floor((1.0-r)*4.0)/3.0; float ray=0.6+0.4*step(0.5,fract(ang*8.0/6.2832+uT*0.5));
        float a=max(0.0,b)*ray*uG; gl_FragColor=vec4(vec3(1.0,0.82,0.4)*a*2.2,1.0); }`,
  }));
  bloom.rotation.x = Math.PI / 2; bloom.position.set(0, -0.62 * s, 1.25 * s); g.add(bloom);
  return g;
}

// ------------------------------------------------------------------------------ the arm (2-bone IK)
class Arm {
  readonly shoulder = new THREE.Group(); readonly elbow = new THREE.Group(); readonly wrist = new THREE.Group();
  constructor(readonly l1: number, readonly l2: number, sh: Shared, hand: THREE.Object3D, gold: THREE.Material, bronze: THREE.Material, side: number) {
    this.shoulder.rotation.order = 'YXZ';
    this.shoulder.add(ell(gold, 1.9, 1.9, 1.9, 0, 0, 0, 14));
    const up = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.15, l1, 14), gold); up.rotation.x = Math.PI / 2; up.position.z = l1 / 2; this.shoulder.add(up);
    const sleeve = new THREE.Mesh(new THREE.ConeGeometry(1.9, l1 * 0.62, 10, 1, true), bronze); sleeve.rotation.x = Math.PI / 2; sleeve.position.z = l1 * 0.76; this.shoulder.add(sleeve);
    this.elbow.position.z = l1; this.shoulder.add(this.elbow);
    this.elbow.add(ell(gold, 1.25, 1.25, 1.25, 0, 0, 0, 12));
    const fo = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.92, l2, 14), gold); fo.rotation.x = Math.PI / 2; fo.position.z = l2 / 2; this.elbow.add(fo);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.18, 1.1, 14), bronze); cuff.rotation.x = Math.PI / 2; cuff.position.z = l2 - 0.4; this.elbow.add(cuff);
    this.wrist.position.z = l2; this.elbow.add(this.wrist); this.wrist.add(hand);
    void sh; void side;
  }
  /** reach a point given in the shoulder's parent frame. */
  reach(local: THREE.Vector3, elbowUp: boolean, wristX: number, wristZ = 0) {
    const t = local.clone().sub(this.shoulder.position);
    const dh = Math.hypot(t.x, t.z), yaw = Math.atan2(t.x, t.z);
    const maxR = this.l1 + this.l2 - 0.05, minR = Math.abs(this.l1 - this.l2) + 0.4;
    const r = THREE.MathUtils.clamp(Math.hypot(dh, t.y), minR, maxR);
    const phi = Math.atan2(-t.y, dh);                                    // + = pointing down
    const al = Math.acos(THREE.MathUtils.clamp((this.l1 * this.l1 + r * r - this.l2 * this.l2) / (2 * this.l1 * r), -1, 1));
    const be = Math.PI - Math.acos(THREE.MathUtils.clamp((this.l1 * this.l1 + this.l2 * this.l2 - r * r) / (2 * this.l1 * this.l2), -1, 1));
    this.shoulder.rotation.set(elbowUp ? phi - al : phi + al, yaw, 0);
    this.elbow.rotation.set(elbowUp ? be : -be, 0, 0);
    this.wrist.rotation.set(wristX, 0, wristZ);
  }
}

// ------------------------------------------------------------------------------ the statue
interface Buddha {
  root: THREE.Group; body: THREE.Group; torso: THREE.Group; arm: Arm; armL: Arm; head: THREE.Group;
  halo: THREE.Group; haloA: THREE.Group; haloB: THREE.Group; haloDisc: THREE.Mesh; cone: THREE.Mesh; handR: THREE.Group;
  glow: { value: number }; sh: Shared; chestGem: THREE.Mesh; urna: THREE.Mesh;
  haloCenter(out: THREE.Vector3): THREE.Vector3; palm(out: THREE.Vector3): THREE.Vector3;
}
const SHOULDER_Y = 6.4;      // above the torso pivot
const SHOULDER_X = 4.45;

function buildBuddha(sh: Shared, lite: boolean): Buddha {
  const gold = goldMat(sh, 'gold'), bronze = goldMat(sh, 'bronze'), amber = goldMat(sh, 'amber'), glow = goldMat(sh, 'glow'), dark = goldMat(sh, 'dark');
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);

  // ---- 1. lotus throne: two layered rings of petals on a drum base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(8.3, 8.9, 1.0, 40), bronze); base.position.y = 0.5; body.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.22, 6, 48), glow); rim.rotation.x = Math.PI / 2; rim.position.y = 1.0; body.add(rim);
  for (let ring = 0; ring < 3; ring++) {
    const n = 14 - ring * 2, R = 7.2 - ring * 1.2, tilt = 0.5 - ring * 0.12;
    for (let i = 0; i < n; i++) {
      const a = (i + ring * 0.5) / n * Math.PI * 2;
      const holder = new THREE.Group(); holder.position.set(Math.cos(a) * R, 1.0 + ring * 0.5, Math.sin(a) * R);
      holder.rotation.y = Math.PI / 2 - a;
      const tiltG = new THREE.Group(); tiltG.rotation.x = tilt; holder.add(tiltG);
      const petal = ell(ring === 1 ? amber : gold, 1.55 - ring * 0.12, 2.1 - ring * 0.25, 0.42, 0, 1.5, 0, 12);
      tiltG.add(petal);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.6 - ring * 0.05, 1.2, 6), ring === 1 ? gold : amber); tip.scale.z = 0.4; tip.position.y = 3.35 - ring * 0.35; tiltG.add(tip);
      body.add(holder);
    }
  }
  // ---- 2. crossed legs + robe folds
  body.add(ell(gold, 7.6, 2.3, 4.9, 0, 3.4, 0.9, 24));
  body.add(ell(gold, 2.6, 1.7, 3.0, 5.7, 3.1, 2.9), ell(gold, 2.6, 1.7, 3.0, -5.7, 3.1, 2.9));
  body.add(ell(bronze, 1.7, 0.9, 2.3, 2.9, 4.6, 4.7), ell(bronze, 1.7, 0.9, 2.3, -2.9, 4.6, 4.7));        // soles up
  for (let i = 0; i < 9; i++) {
    const x = -6.4 + i * 1.6, y = 4.65 - Math.abs(x) * 0.17;
    body.add(bx(i % 2 ? bronze : amber, 0.34, 0.2, 5.6 - Math.abs(x) * 0.28, x, y, 1.9, 0.12, 0, x * 0.03));
  }
  // ---- 3. torso pivot (leans forward from the hips)
  const torso = new THREE.Group(); torso.position.set(0, 4.5, 0); body.add(torso);
  torso.add(lathe(gold, [[0.01, 0], [3.5, 0], [3.3, 1.4], [3.2, 2.7], [3.7, 4.2], [4.4, 5.9], [4.7, 6.8], [4.0, 7.5], [1.5, 7.9], [1.4, 8.2], [0.01, 8.2]], 0.74));
  // kasaya: a broad bronze band hugging the torso surface, from left shoulder to right hip
  const prof: [number, number][] = [[3.5, 0], [3.3, 1.4], [3.2, 2.7], [3.7, 4.2], [4.4, 5.9], [4.7, 6.8], [4.0, 7.5]];
  const radAt = (y: number) => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][1]) { const k = (y - prof[i - 1][1]) / (prof[i][1] - prof[i - 1][1]); return lerp(prof[i - 1][0], prof[i][0], k); } return 4; };
  for (let i = 0; i < 24; i++) {
    const t = i / 23, x = lerp(-3.4, 2.7, t), y = lerp(7.0, 1.4, t), r = radAt(y), q = Math.max(0.08, 1 - (x / r) * (x / r));
    const z = 0.74 * r * Math.sqrt(q) + 0.1;
    torso.add(bx(i % 6 === 3 ? amber : bronze, 0.8, 2.3, 0.3, x, y, z, 0, -Math.asin(Math.min(0.9, x / r)) * 0.75, -0.78));
  }
  torso.add(bx(bronze, 7.0, 0.4, 0.3, 0, 1.6, 2.5));                                                        // waist belt
  const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), glow); chestGem.scale.set(0.8, 1.1, 0.6); chestGem.position.set(0, 5.6, 3.05); torso.add(chestGem);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.35, 6, 24), bronze); collar.rotation.x = Math.PI / 2; collar.position.y = 7.7; collar.scale.y = 0.8; torso.add(collar);
  // ---- 4. head
  const head = new THREE.Group(); head.position.set(0, 8.9, 0.1); torso.add(head);
  head.add(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.4, 12), gold));
  const skull = ell(gold, 1.95, 2.35, 2.05, 0, 2.0, 0, 22); head.add(skull);
  head.add(ell(bronze, 1.15, 1.0, 1.15, 0, 4.4, -0.15, 14));                                                // ushnisha
  head.add(ell(glow, 0.32, 0.32, 0.32, 0, 5.3, -0.15, 8));                                                  // crown jewel
  const urna = ell(glow, 0.28, 0.28, 0.2, 0, 2.7, 2.0, 10); head.add(urna);                                 // third eye
  head.add(bx(dark, 0.7, 0.1, 0.18, 0.78, 2.28, 2.0, 0, -0.22, -0.12), bx(dark, 0.7, 0.1, 0.18, -0.78, 2.28, 2.0, 0, 0.22, 0.12));
  head.add(bx(bronze, 0.9, 0.12, 0.2, 0.8, 2.55, 1.98, 0, -0.2, -0.18), bx(bronze, 0.9, 0.12, 0.2, -0.8, 2.55, 1.98, 0, 0.2, 0.18));
  head.add(bx(gold, 0.42, 1.0, 0.55, 0, 1.75, 2.12, -0.12));
  head.add(bx(amber, 1.0, 0.1, 0.16, 0, 0.95, 1.95));                                                       // serene smile
  for (const sx of [1, -1]) head.add(ell(gold, 0.3, 1.6, 0.55, sx * 2.1, 1.3, 0, 8));                      // long ears
  // snail-shell curls (instanced)
  const curlN = lite ? 70 : 130, curls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 6, 5), dark, curlN), m4 = new THREE.Matrix4(), rnd = (i: number) => { const x = Math.sin(i * 91.7) * 43758.5; return x - Math.floor(x); };
  let placed = 0;
  for (let i = 0; placed < curlN && i < 900; i++) {
    const th = Math.acos(1 - rnd(i) * 0.95), ph = rnd(i + 300) * Math.PI * 2;      // upper hemisphere
    const x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph);
    if (z > 0.12 && y < 0.72) continue;                                              // keep the face clear
    m4.makeTranslation(x * 2.0, 2.0 + y * 2.4, z * 2.1); curls.setMatrixAt(placed++, m4);
  }
  curls.count = placed; head.add(curls);
  // ---- 5. halo (pháp luân), anchored behind the shoulders
  const halo = new THREE.Group(); halo.position.set(0, 6.6, -3.1); torso.add(halo);
  const haloA = new THREE.Group(), haloB = new THREE.Group(); halo.add(haloA, haloB);
  const tor = (r: number, t: number, m: THREE.Material) => new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 72), m);
  haloA.add(tor(8.6, 0.26, gold), tor(7.7, 0.1, glow));
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * Math.PI * 2, blade = new THREE.Mesh(new THREE.ConeGeometry(0.5, i % 2 ? 1.7 : 2.8, 4), i % 2 ? amber : gold);
    blade.position.set(Math.cos(a) * (9.2 + (i % 2 ? 0 : 0.6)), Math.sin(a) * (9.2 + (i % 2 ? 0 : 0.6)), 0); blade.rotation.z = a - Math.PI / 2; blade.scale.z = 0.4; haloA.add(blade);
  }
  haloB.add(tor(6.4, 0.16, bronze), tor(4.2, 0.14, gold), tor(2.0, 0.2, glow));
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; haloB.add(bx(gold, 0.34, 4.5, 0.22, Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0, 0, 0, a - Math.PI / 2)); }
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, petal = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.2, 5), i % 2 ? bronze : amber);
    petal.position.set(Math.cos(a) * 5.3, Math.sin(a) * 5.3, 0); petal.rotation.z = a - Math.PI / 2; petal.scale.z = 0.35; haloB.add(petal);
  }
  const haloDisc = new THREE.Mesh(new THREE.CircleGeometry(8.4, 56), addMat(/* glsl */`
    uniform float uA; uniform float uT; varying vec2 vUv;
    void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p); if(r>1.0) discard; float ang=atan(p.y,p.x);
      float ringsB = step(0.62, fract(r*7.0 - uT*0.35)); float spokes = step(0.55, fract(ang*18.0/6.2832 + uT*0.15)) * smoothstep(0.2,0.45,r);
      float base = pow(1.0-r, 1.4); float petal = step(0.5, abs(sin(ang*8.0))) * smoothstep(0.35,0.5,r) * (1.0-smoothstep(0.6,0.7,r));
      float v = floor((base*0.8 + ringsB*0.18*(1.0-r) + spokes*0.2*(1.0-r) + petal*0.25)*5.0)/5.0;
      vec3 c = mix(vec3(1.0,0.5,0.1), vec3(1.0,0.92,0.6), v);
      gl_FragColor = vec4(c*v*1.7*uA, 1.0); }`, {}, sh.uT));
  haloDisc.position.z = -0.35; halo.add(haloDisc);
  // ---- 6. volumetric light cone poured forward from the halo over the arena
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(15, 1.6, 36, 56, 1, true), addMat(/* glsl */`
    uniform float uA; uniform float uT; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 0.7);
      float s = vn(vec2(vUv.x*34.0, vUv.y*3.0 - uT*0.8)); float s2 = vn(vec2(vUv.x*11.0 + 4.0, vUv.y*2.0 + uT*0.3));
      float streak = smoothstep(0.38, 0.9, s*0.65 + s2*0.5);
      float fall = pow(1.0 - vUv.y, 1.5);
      float v = floor(streak*fall*f*4.0)/3.0;
      gl_FragColor = vec4(vec3(1.0,0.78,0.34)*v*0.2*uA, 1.0); }`, {}, sh.uT));
  cone.rotation.x = Math.PI / 2; cone.position.z = 18 - 1.2; halo.add(cone);
  // ---- 7. arms. Right arm is animated; left rests in the lap, palm up.
  const glowU = { value: 0 };
  const handR = buildHand(sh, glowU, 1.0);
  const arm = new Arm(6.4, 5.8, sh, handR, gold, bronze, 1);
  arm.shoulder.position.set(SHOULDER_X, SHOULDER_Y, 0); torso.add(arm.shoulder);
  const handL = buildHand(sh, { value: 0 }, 1.0);
  const armL = new Arm(6.4, 5.8, sh, handL, gold, bronze, -1);
  armL.shoulder.position.set(-SHOULDER_X, SHOULDER_Y, 0); torso.add(armL.shoulder);
  armL.reach(new THREE.Vector3(-1.2, -0.4, 4.9), false, Math.PI * 0.98, 0);          // palm-up in the lap
  root.userData.noGhost = true;

  const hc = new THREE.Vector3();
  return {
    root, body, torso, arm, armL, head, halo, haloA, haloB, haloDisc, cone, handR, glow: glowU, sh, chestGem, urna,
    haloCenter: (o) => halo.getWorldPosition(o),
    palm: (o) => { hc.set(0, -0.3, 1.25); return handR.localToWorld(o.copy(hc)); },
  };
}

// ------------------------------------------------------------------------------ pressure ring (cylindrical air compression)
interface RingOpts { dir: THREE.Vector3; from: THREE.Vector3; speed: number; r0: number; r1: number; life: number; thick0?: number; thick1?: number; delay?: number; color?: number; seed?: number; reverse?: boolean }
function pressureRing(s: ArtScene, o: RingOpts) {
  const mat = addMat(/* glsl */`
    uniform vec3 uC; uniform float uA; uniform float uT; uniform float uSeed; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main(){
      float ax = vUv.y;
      float lead = smoothstep(0.5, 1.0, ax);
      float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.2);
      float st = vn(vec2(vUv.x*54.0 + uSeed, ax*2.0 - uT*3.0));
      float tear = step(0.22 + (1.0-uA)*0.6, st*0.7 + lead*0.5 + fres*0.2);
      float v = floor(clamp(lead*0.75 + fres*0.45 + st*0.3, 0.0, 1.0)*4.0)/3.0 * tear;
      vec3 c = mix(uC*0.55, vec3(1.0,0.96,0.78)*1.9, lead*lead);
      gl_FragColor = vec4(c*v*uA*1.5, 1.0); }`, { uC: { value: col3(o.color ?? 0xffc040, 1.4) }, uSeed: { value: o.seed ?? Math.random() * 20 } }, s.g.fx.timeU);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 60, 1, true), mat);
  mesh.quaternion.setFromUnitVectors(V(0, 1, 0), o.dir.clone().normalize());
  const pos = V(), life = o.life, sp = o.speed, th0 = o.thick0 ?? 2.4, th1 = o.thick1 ?? 0.8;
  s.vfx.attach(mesh, life, (k) => {
    const a = 1 - k, e = 1 - Math.pow(1 - a, 3);
    const r = o.reverse ? lerp(o.r0, o.r1, ease(a)) : lerp(o.r0, o.r1, e);
    pos.copy(o.from).addScaledVector(o.dir, o.reverse ? 0 : sp * life * (1 - Math.pow(1 - a, 1.8)));
    mesh.position.copy(pos);
    const th = lerp(th0, th1, a);
    mesh.scale.set(r, th, r);
    mat.uniforms.uA.value = o.reverse ? Math.sin(Math.min(1, a * 1.1) * Math.PI) : Math.pow(1 - a, 0.8);
  }, o.delay ?? 0);
  return mesh;
}

/** rising ribbed column of divine light */
function lightColumn(s: ArtScene, at: THREE.Vector3, r: number, h: number, life: number, gain = 1) {
  const mat = addMat(/* glsl */`
    uniform float uA; uniform float uT; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main(){ float core = pow(abs(dot(normalize(vN), normalize(vV))), 1.3);
      float st = vn(vec2(vUv.x*26.0, vUv.y*7.0 - uT*7.0)); float rib = step(0.5, fract(vUv.y*36.0 - uT*4.0))*0.25;
      float top = pow(1.0-vUv.y, 0.55) * smoothstep(0.0, 0.03, vUv.y);
      float v = floor(clamp(core*0.9 + st*0.4 + rib, 0.0, 1.4)*top*4.0)/3.0;
      vec3 c = mix(vec3(1.0,0.62,0.14), vec3(1.0,0.97,0.8), core*core);
      gl_FragColor = vec4(c*v*uA*1.8, 1.0); }`, {}, s.g.fx.timeU);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, h, 40, 1, true), mat);
  m.position.copy(at).setY(at.y + h / 2);
  s.vfx.attach(m, life, (k) => {
    const a = 1 - k, burst = Math.min(1, a * 9), fade = 1 - Math.pow(Math.max(0, (a - 0.35) / 0.65), 1.4);
    mat.uniforms.uA.value = gain * fade * (0.55 + 0.45 * Math.sin(a * 40));
    m.scale.set(lerp(2.2, 1, burst) * (1 - a * 0.55), 1, lerp(2.2, 1, burst) * (1 - a * 0.55));
  });
}

// ------------------------------------------------------------------------------ the cast
const LEAN = 0.34;
export function daiPhatScript(s: ArtScene) {
  const { c, col } = s, g = s.g;
  const lite = !g.post.cinematic;
  const yaw = Math.atan2(s.fwd.x, s.fwd.z);
  const BF = -19;                                     // statue base, behind the caster axis
  const at = (f: number, r: number, u: number) => s.rel(f, r, u);
  const vars = s.vars as { b?: Buddha; sh?: Shared; hand?: THREE.Group; palmGlow?: { value: number }; vlock?: THREE.Vector3; fwdPush?: THREE.Vector3 };

  // ---------------------------------------------------------------- 0.00  nhập định · cột sáng hóa hình
  s.at(0, () => {
    s.place(c, s.rel(-6.6, 4.2, 0), s.origin.clone().addScaledVector(s.fwd, -0.5));
    s.pose(c, P.meditate, true); s.pose(s.v, P.bound);
    s.sfx.gong(98); s.sfx.chord([0, 7, 12, 16], 130, 3.4, 'triangle', 0.05); s.sfx.shimmer(1.6, 1500);
    hush(s, 0xffd890, 0.14);
    const sh: Shared = { uReveal: { value: 0 }, uFade: { value: 0 }, uFlash: { value: 0 }, uBase: { value: 0 }, uH: { value: 22 }, uT: g.fx.timeU };
    const b = buildBuddha(sh, lite);
    b.root.position.copy(at(BF, 0, 0)); b.root.rotation.y = yaw; b.root.scale.setScalar(1);
    b.halo.scale.setScalar(0.001); b.cone.visible = false; b.haloDisc.visible = false;
    b.torso.rotation.x = 0;
    b.arm.reach(new THREE.Vector3(SHOULDER_X + 0.4, SHOULDER_Y - 6.1, 4.2), false, Math.PI * 0.98);
    vars.b = b; vars.sh = sh;
    s.vfx.attach(b.root, 7.6, (k) => {
      const a = (1 - k) * 7.6, rt = b.root, T = a;
      // materialise bottom→top; disperse into light at the end
      sh.uReveal.value = easeOut(THREE.MathUtils.clamp((T - 0.55) / 1.45, 0, 1));
      sh.uFade.value = THREE.MathUtils.clamp((T - 5.55) / 1.0, 0, 1);
      sh.uFlash.value = Math.max(0, sh.uFlash.value - 0.05);
      const rise = 1 - easeOut(THREE.MathUtils.clamp((T - 0.55) / 1.6, 0, 1));
      b.body.position.y = -rise * 3.4;
      rt.visible = T > 0.5 && sh.uFade.value < 1;
      // breathing + slow spin of the halo layers
      b.torso.position.y = 4.5 + Math.sin(T * 1.4) * 0.06;
      b.haloA.rotation.z += 0.012 + (T > 2.1 ? 0.012 : 0) ; b.haloB.rotation.z -= 0.02 + (T > 3.1 && T < 4.4 ? 0.05 : 0);
      const hs = THREE.MathUtils.clamp((T - 1.55) / 0.7, 0, 1); const over = 1 + Math.sin(hs * Math.PI) * 0.22;
      const hOut = 1 - THREE.MathUtils.clamp((T - 5.3) / 0.9, 0, 1);
      b.halo.scale.setScalar(Math.max(0.001, easeOut(hs) * over * (0.35 + 0.65 * hOut)));
      b.cone.visible = T > 1.8 && hOut > 0.01; b.haloDisc.visible = T > 1.6 && hOut > 0.01;
      (b.cone.material as THREE.ShaderMaterial).uniforms.uA.value = hOut * (T > 3.15 && T < 3.9 ? 1.5 : 1) * Math.min(1, (T - 1.8) * 2);
      (b.haloDisc.material as THREE.ShaderMaterial).uniforms.uA.value = hOut * (0.75 + Math.sin(T * 5) * 0.12);
      b.chestGem.rotation.y += 0.04; b.urna.scale.setScalar(0.28 * (1 + 0.25 * Math.sin(T * 6)));
    });
    // beam of light that blooms at the lotus when the form is summoned
    const base = at(BF, 0, 0);
    lightColumn(s, base, 3.6, 60, 2.6, 0.8);
    s.vfx.glyph(base.clone().setY(0.08), 11, col[0], 'petal', 6.6, { spin: 0.18 });
    s.vfx.glyph(c.pos.clone().setY(0.09), 3.2, col[0], 'rune', 6.4, { spin: -0.3 });
    s.vfx.shock(base.clone().setY(0.1), 24, col[0], 1.0, { ground: true });
    g.darkA = Math.max(g.darkA, 0.34);
    s.low(() => c.pos, 5.2, Math.PI * 0.82, 46, 0);
  });
  // meditation motes drifting into the commander's palms (qi gathering)
  s.every(0.1, 1.9, 0.07, () => s.vfx.particles({ at: c.pos.clone().setY(c.pos.y + 1.2), n: lite ? 10 : 22, spread: 'implode', radius: 3.4, life: 0.7, colors: [0xffffff, col[0]], size: 0.11 }));
  s.every(0.5, 2.0, 0.09, () => { const base = at(BF, 0, 0); const a = Math.random() * Math.PI * 2; s.vfx.particles({ at: base.clone().add(V(Math.cos(a) * 6, 0.2, Math.sin(a) * 6)), n: lite ? 8 : 16, spread: 'up', speed: 9, life: 1.3, colors: [0xfff0b0, col[0]], size: 0.17, gravity: -2 }); });

  // ---------------------------------------------------------------- 0.70  crane up the statue as it forms
  s.at(0.7, () => {
    const t0 = s.t;
    s.cam({
      pos: () => { const k = ease(THREE.MathUtils.clamp((s.t - t0) / 1.4, 0, 1)); return at(lerp(-1.5, -4.5, k), lerp(8, 12, k), lerp(1.0, 4.5, k)); },
      look: () => { const k = ease(THREE.MathUtils.clamp((s.t - t0) / 1.4, 0, 1)); return at(BF, 0, lerp(1.5, 13, k)); },
      fov: 58, blend: 0.3,
    });
    s.sfx.riser(1.4, 80, 520, 'triangle', 0.12);
    g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.5);
  });
  s.at(1.55, () => { s.flash(0.45); s.sfx.gong(73); g.post.shockAt(at(BF, 0, 12), 0.7, 1.2, 0.7); s.vfx.shock(at(BF, 0, 11), 20, col[0], 0.9); if (vars.sh) vars.sh.uFlash.value = 1.4; });
  s.every(1.6, 2.4, 0.2, i => { const a = i * 2.4; s.vfx.glyph(at(BF + 3, Math.cos(a) * 3, 2 + i), 1.6, col[0], 'rune', 0.9, { vertical: true, face: s.fwd.clone().negate() }); });

  // ---------------------------------------------------------------- 2.05  halo flares — wide reveal
  s.at(2.05, () => {
    // A brief, frontal icon. Cut away from the axis of the palm before it glows white.
    s.cam({ pos: () => at(-4, -40, 15), look: () => at(-15, 0, 10.5), fov: 50, blend: 0.45 });
    s.flash(0.55); s.sfx.bell(520, 3); if (vars.b) { vars.sh!.uFlash.value = 1.2; }
    s.vfx.shock(at(BF, 0, 12), 28, 0xffffff, 0.7);
    for (let i = 0; i < 3; i++) s.vfx.shock(at(BF, 0, 0.12), 30 + i * 6, col[0], 0.9 + i * 0.25, { ground: true, delay: i * 0.18 });
    s.vfx.particles({ at: at(BF, 0, 12), n: lite ? 80 : 220, spread: 'ring', radius: 8, speed: 9, life: 1.5, colors: [0xffffff, col[0]], size: 0.2, swirl: 0.8 });
  });
  s.every(2.05, 5.0, 0.12, i => {   // petals of light drifting off the halo
    const b = vars.b; if (!b) return; const hp = b.haloCenter(V());
    const a = i * 1.7; s.vfx.particles({ at: hp.clone().add(V(Math.cos(a) * 8, Math.sin(a) * 8, 0).applyAxisAngle(V(0, 1, 0), yaw)), n: 6, spread: 'sphere', speed: 3, life: 1.2, colors: [0xffe9a0, col[0]], size: 0.2, gravity: 1.5 });
  });

  // ---------------------------------------------------------------- 2.35  thu tay tụ lực
  s.at(2.35, () => {
    s.pose(c, P.charge); s.sfx.riser(1.0, 120, 900, 'sawtooth', 0.09); s.sfx.drum(4, 0.16, 70);
    const t0 = s.t;
    s.cam({
      pos: () => { const b = vars.b!; const p = b.palm(V()); const k = ease(THREE.MathUtils.clamp((s.t - t0) / 0.9, 0, 1)); return p.clone().addScaledVector(s.right, lerp(19, 15, k)).addScaledVector(s.fwd, lerp(9, 12, k)).setY(p.y + lerp(3, 1.5, k)); },
      look: () => vars.b!.palm(V()).addScaledVector(s.fwd, -2), fov: 46, blend: 0.22,
    });
  });
  // arm choreography on its own clock
  const armLocal = (z: number, y: number, x: number) => new THREE.Vector3(SHOULDER_X + x, SHOULDER_Y + y, z);
  const A_REST = armLocal(4.2, -6.1, 0.4), A_GATHER = armLocal(3.6, -2.2, 0.2), A_PUSH = armLocal(12.2, -2.9, 0.0), A_RAISE = armLocal(1.4, 10.8, 0.2), A_CHOP = armLocal(10.0, -6.6, 0.1);
  const lerpV = (a: THREE.Vector3, b: THREE.Vector3, u: number) => a.clone().lerp(b, u);
  s.span(2.0, 7.0, () => {
    const b = vars.b; if (!b) return; const T = s.t;
    let tgt: THREE.Vector3, up = false, wr = Math.PI * 0.98, lean = 0, gl = 0;
    if (T < 2.35) { tgt = A_REST; }
    else if (T < 3.2) { const u = easeOut((T - 2.35) / 0.85); tgt = lerpV(A_REST, A_GATHER, u); wr = lerp(Math.PI * 0.98, -Math.PI / 2, u); lean = -0.1 * u; gl = u; }
    else if (T < 3.34) { const u = easeOut((T - 3.2) / 0.14); tgt = lerpV(A_GATHER, A_PUSH, u); wr = -Math.PI / 2; lean = lerp(-0.1, 0.18, u); gl = 1; }
    else if (T < 4.1) { const u = ease((T - 3.34) / 0.76); tgt = lerpV(A_PUSH, armLocal(11.4, -2.5, 0), u); wr = -Math.PI / 2; lean = 0.18 - 0.05 * u; gl = 1 - u * 0.6; }
    else if (T < 4.62) { const u = ease((T - 4.1) / 0.52); tgt = lerpV(armLocal(11.4, -2.5, 0), A_RAISE, u); up = u > 0.2; wr = lerp(-Math.PI / 2, 0, u); lean = lerp(0.13, -0.14, u); gl = 0.4 + 0.6 * u; }
    else if (T < 4.8) { const u = easeIn((T - 4.62) / 0.18); tgt = lerpV(A_RAISE, A_CHOP, u); up = u < 0.35; wr = 0; lean = lerp(-0.14, LEAN, u); gl = 1; }
    else { const u = ease((T - 4.8) / 0.9); tgt = lerpV(A_CHOP, armLocal(9.6, -5.6, 0.1), u); wr = lerp(0, 0.2, u); lean = lerp(LEAN, 0.1, u); gl = 1 - u; }
    b.arm.reach(tgt, up, wr);
    b.torso.rotation.x = lean; b.glow.value = gl;
    b.head.rotation.x = lean * -0.5 + (T > 3.2 && T < 4.8 ? 0.06 : 0);
  });
  // converging pressure rings + motes + orb at the palm
  s.every(2.45, 3.18, 0.09, i => {
    const b = vars.b; if (!b) return; const p = b.palm(V()); const dir = s.fwd.clone();
    pressureRing(s, { dir, from: p.clone().addScaledVector(dir, 3.2), speed: -6, r0: 5.6, r1: 0.5, life: 0.45, thick0: 0.5, thick1: 0.18, reverse: true, color: i % 2 ? 0xffe9a0 : 0xffb030 });
    s.vfx.particles({ at: p, n: lite ? 14 : 30, spread: 'implode', radius: 5, life: 0.5, colors: [0xffffff, col[0]], size: 0.14 });
  });
  s.at(2.55, () => { const b = vars.b!; s.vfx.orb(() => b.palm(V()).addScaledVector(s.fwd, 1.2), 1.6, 0xffffff, col[0], 0.7, { style: 0, grow: 0.9 }); g.fx.light(b.palm(V()), col[0], 20, 0.9, 22); });
  s.every(2.4, 3.2, 0.05, () => { g.shake(0.1); });

  // ---------------------------------------------------------------- 3.20  đẩy chưởng
  s.at(3.2, () => {
    const b = vars.b!;
    s.pose(c, P.palm); c.pos.addScaledVector(s.fwd, 0.7);
    s.stop(0.09); s.flash(0.9); s.shake(0.9); s.sfx.boom(1.6); s.sfx.whoosh(0.5, 900, 0.7); s.sfx.gong(60);
    g.post.impactFrame(0.1, col[0]); b.sh.uFlash.value = 1.6;
    const p = b.palm(V()); const dir = s.fwd.clone();
    vars.fwdPush = dir;
    // wave volley: compression rings along the push axis (the visible shock front, then trailing echo rings)
    const heightAxis = Math.max(2.6, p.y - 1.2);
    const origin = p.clone().addScaledVector(dir, 0.6).setY(heightAxis);
    const N = lite ? 5 : 8;
    for (let i = 0; i < N; i++) pressureRing(s, { dir, from: origin, speed: 40 - i * 1.6, r0: 1.4 + i * 0.35, r1: 9 + i * 1.6, life: 0.95 + i * 0.07, thick0: 2.6, thick1: 0.5 + i * 0.12, delay: i * 0.075, seed: i * 7.3, color: i < 2 ? 0xfff0b0 : 0xffb030 });
    // hemispheric dome that pops at the palm and rolls forward
    s.vfx.shock(origin, 7, 0xffffff, 0.45);
    s.vfx.shock(origin.clone().addScaledVector(dir, 5), 12, col[0], 0.7, { flat: true });
    s.vfx.shock(origin.clone().addScaledVector(dir, 10), 16, col[0], 0.9, { flat: true, delay: 0.1 });
    s.vfx.particles({ at: origin, n: lite ? 120 : 400, spread: 'cone', dir, cone: 0.5, speed: 40, life: 0.8, colors: [0xffffff, col[0]], size: 0.18, drag: 1.1 });
    g.fx.light(origin, col[0], 28, 0.7, 30);
    g.post.shockAt(origin, 1.1, 1.6, 0.7);
    // Side relief: palm, monk and target instead of looking into the blast.
    const t0 = s.t;
    s.cam({ pos: () => at(lerp(-8, -2, ease(Math.min(1, (s.t - t0) / 0.9))), -15, 5.5), look: () => at(lerp(-6, -1, ease(Math.min(1, (s.t - t0) / 0.9))), 0, 4.2), fov: 56, blend: 0.1 });
    // ground trench travelling with the front
    const trailing = () => { for (let i = 0; i <= 7; i++) { const f = -4 + i * 1.3; s.g.world.deform(at(f, 0, 0).x, at(f, 0, 0).z, 4.6, 0.55, 1.6, 'dent'); } };
    trailing();
    // mark the lane
    s.vfx.glyph(at(-3, 0, 0.1), 9, col[0], 'wave', 1.4, { spin: 0 });
  });
  // sweep dust + debris along the lane as the front passes
  s.every(3.22, 3.75, 0.035, i => {
    const f = -5 + i * 1.5, p = at(f, Math.sin(i * 2.39) * 3.5, 0.2);
    g.fx.dustPuff(p, 4, 0xd8c08a, 1.6); g.fx.debris(p, 3, 0x7a6038);
    // A stable zigzag keeps the same sweep on the authority and every view.
    g.world.blast(p, 6, 8); g.world.deform(p.x, p.z, 3.4, 0.35, 1.3, 'ring');
  });

  // ---------------------------------------------------------------- 3.38  chạm mục tiêu
  s.at(3.38, () => {
    s.hit(0.14, { sfx: 'huge', power: 1.4 }); s.stop(0.1); s.flash(1); s.shake(1.2); s.sfx.boom(2.2); s.sfx.crack();
    s.pose(s.v, P.hurt);
    const ox = s.v.pos.clone();
    vars.vlock = ox;
    s.vfx.shock(ox.clone().setY(1.2), 8, 0xffffff, 0.4);
    s.vfx.shock(ox.clone().setY(0.12), 18, col[0], 0.9, { ground: true });
    s.vfx.shock(ox.clone().setY(0.12), 30, 0xfff0b0, 1.2, { ground: true, delay: 0.12 });
    s.vfx.dome(ox, 11, col[0], col[2], 0.9, 'wave', { grow: 0.2, opacity: 0.35 });
    s.vfx.crater(ox, 5, 0x806020);
    s.vfx.particles({ at: ox.clone().setY(0.4), n: lite ? 100 : 320, spread: 'disc', speed: 28, life: 1.1, colors: [0xffffff, col[0]], size: 0.16 });
    s.vfx.shards(ox.clone().setY(0.4), lite ? 14 : 30, 0xc9a24a, 11, 1.8, { kind: 'box', emissive: 0.25, size: 1.3, up: 1.1 });
    g.fx.light(ox.clone().setY(2), col[0], 26, 0.5, 24);
    s.wide(() => s.v.pos.clone().setY(1.5), 15, 3.2, 1.9, 54, 0.14);
  });
  // victim is driven back along the lane, then pinned in the air by Phật quang
  s.span(3.38, 3.95, u => {
    const o = vars.vlock; if (!o) return;
    s.place(s.v, o.clone().addScaledVector(s.fwd, easeOut(u) * 4.2)); s.v.pos.y = Math.sin(u * Math.PI) * 1.4 + 0.2;
    s.v.root.rotation.x = 0;
  });
  s.every(3.55, 4.55, 0.35, () => s.hit(0.03, { sfx: 'light', power: 0.5 }));
  s.every(3.45, 4.5, 0.3, i => {
    const p = s.vpos(0.2);
    pressureRing(s, { dir: V(0, 1, 0), from: p.clone().setY(0.15), speed: 7, r0: 1.5, r1: 9 + i, life: 0.6, thick0: 0.8, thick1: 0.3, color: 0xffd060 });
  });
  s.at(3.95, () => { s.pose(s.v, P.float); const b = vars.b; if (b) b.sh.uFlash.value = 0.6; s.sfx.riser(0.8, 160, 1300, 'triangle', 0.1); });
  s.span(3.95, 4.7, u => { s.v.pos.y = lerp(s.v.pos.y, 1.9, Math.min(1, u * 0.2)) + Math.sin(u * 14) * 0.012; });
  // second low camera: the statue looming over the pinned foe
  s.at(4.0, () => {
    const t0 = s.t;
    s.cam({
      pos: () => { const k = ease(THREE.MathUtils.clamp((s.t - t0) / 0.7, 0, 1)); return at(lerp(10, 7, k), lerp(5, 7.5, k), lerp(1.2, 2.2, k)); },
      look: () => at(-9, 0, lerp(5, 11, ease(THREE.MathUtils.clamp((s.t - t0) / 0.7, 0, 1)))), fov: 66, blend: 0.18,
    });
    s.pose(c, P.upper); s.sfx.gong(87);
  });
  // ---------------------------------------------------------------- 4.20  Phật Thủ projected overhead
  s.at(4.2, () => {
    const b = vars.b!; const sh = vars.sh!;
    s.sfx.riser(0.6, 100, 700, 'sawtooth', 0.13);
    const gl = { value: 1 }; const hand = buildHand(sh, gl, 3.6); hand.rotation.set(0, 0, 0);
    const holder = new THREE.Group(); holder.add(hand); hand.position.z = -4.1;                   // palm centre ≈ holder origin
    hand.rotation.x = 0;
    vars.hand = holder;
    const target = s.v.pos.clone();
    const lock = V(target.x, 0, target.z);
    const sky = lock.clone().setY(40);
    // trail of light + hex seal tracking the landing point
    s.vfx.glyph(lock.clone().setY(0.1), 9, col[0], 'hex', 0.6, { follow: () => V(s.v.pos.x, 0.1, s.v.pos.z), spin: 0.6 });
    s.vfx.glyph(lock.clone().setY(0.12), 6.5, 0xffffff, 'star', 0.6, { spin: -0.8 });
    const dropAt = V();
    s.vfx.attach(holder, 2.3, (k) => {
      const T = (1 - k) * 2.3;                                    // 0 … 2.3 relative to 4.2
      const hover = easeOut(THREE.MathUtils.clamp(T / 0.4, 0, 1));
      const dive = easeIn(THREE.MathUtils.clamp((T - 0.4) / 0.2, 0, 1));
      const lift = ease(THREE.MathUtils.clamp((T - 1.1) / 0.8, 0, 1));
      if (T < 0.4) dropAt.set(s.v.pos.x, 0, s.v.pos.z);          // follows the foe until the drop commits
      holder.position.set(lerp(sky.x, dropAt.x, hover), 0, lerp(sky.z, dropAt.z, hover));
      holder.position.y = lerp(lerp(40, 19, hover), 2.3, dive) + lift * 24;
      holder.rotation.y = yaw; hand.rotation.x = lerp(-0.22, 0, dive);
      holder.scale.setScalar(lerp(0.25, 1, easeOut(Math.min(1, T / 0.35))));
      holder.visible = T > 0.02 && T < 1.95;
      const fade = THREE.MathUtils.clamp((T - 1.45) / 0.5, 0, 1);
      gl.value = (1 - fade) * (T < 0.6 ? 0.6 + 0.14 * Math.sin(T * 40) : 0.76);
    });
    // hold in the particle trail of the descending hand
    vars.hand = holder;
    void b;
  });
  s.every(4.25, 4.8, 0.045, () => {
    const h = vars.hand; if (!h || !h.visible) return;
    s.vfx.particles({ at: h.position.clone().add(V((Math.random() - 0.5) * 6, 1.5, (Math.random() - 0.5) * 6)), n: 6, spread: 'sphere', speed: 3, life: 0.8, colors: [0xffffff, col[0]], size: 0.22, gravity: -3 });
  });
  s.at(4.5, () => {
    // final camera: a low wide angle from the far side looking back through the foe into the Buddha
    s.cam({ pos: () => at(13, 7, 3.2), look: () => at(-5, 0, 7), fov: 60, blend: 0.1 });
  });

  // ---------------------------------------------------------------- 4.80  chưởng giáng · hạ kết
  s.at(4.8, () => {
    s.flash(1); s.stop(0.16); s.shake(1.6); s.sfx.boom(2.6); s.sfx.thunder(1.3); s.sfx.gong(49); s.sfx.crack();
    g.post.impactFrame(0.14, 0xfff0c0);
    const p = s.v.pos.clone().setY(0);
    s.hit(0.24, { sfx: 'huge', power: 1.8 });
    // 1  pressure crater and collapsing ground
    s.vfx.crater(p, 9, 0x705010);
    g.world.deform(p.x, p.z, 16, 1.4, 2.6, 'dent'); g.world.deform(p.x, p.z, 34, 0.7, 2.0, 'ring'); g.world.blast(p, 26, 16);
    g.world.tint(p.x, p.z, 11, 0x4a3410, 0.85, 0.03);
    // 2  hemispheric + cylindrical compression, wave after wave with inertia
    for (let i = 0; i < 4; i++) s.vfx.shock(p.clone().setY(0.1), 20 + i * 10, i % 2 ? 0xfff0b0 : col[0], 0.7 + i * 0.28, { ground: true, delay: i * 0.12 });
    s.vfx.shock(p.clone().setY(1.5), 15, 0xffffff, 0.5);
    s.vfx.dome(p, 18, col[0], col[2], 1.4, 'wave', { grow: 0.25, opacity: .24 });
    for (let i = 0; i < (lite ? 3 : 6); i++) pressureRing(s, { dir: V(0, 1, 0), from: p.clone().setY(0.2), speed: 6 + i, r0: 2 + i, r1: 14 + i * 4, life: 0.8 + i * 0.1, thick0: 1.6, thick1: 0.5, delay: i * 0.09, color: 0xffc040 });
    // 3  light + particles + rubble
    // Leave a visible contact silhouette under the gold; the palm still carries the mass.
    lightColumn(s, p, 2.4, 50, .82, .21);
    s.vfx.particles({ at: p.clone().setY(0.5), n: lite ? 160 : 600, spread: 'disc', speed: 34, life: 1.5, colors: [0xffffff, col[0]], size: 0.18, gravity: 2 });
    s.vfx.particles({ at: p.clone().setY(0.5), n: lite ? 100 : 300, spread: 'up', speed: 26, life: 1.8, colors: [0xfff0b0, col[0]], size: 0.2, gravity: 6 });
    s.vfx.shards(p.clone().setY(0.4), lite ? 18 : 48, 0xc9a24a, 14, 2.2, { kind: 'box', emissive: 0.3, size: 1.6, up: 1.3 });
    s.vfx.shards(p.clone().setY(0.4), lite ? 8 : 20, 0xfff0b0, 10, 2.4, { kind: 'petal', emissive: 1, size: 3, up: 1.6 });
    g.fx.light(p.clone().setY(2), col[0], 18, 0.54, 26);
    g.post.shockAt(p.clone().setY(1), 1.6, 1.8, 0.9);
    s.vfx.glyph(p.clone().setY(0.1), 12, col[0], 'petal', 2.2, { spin: 0.5 });
    s.vfx.glyph(p.clone().setY(0.14), 8, 0xffffff, 'rune', 2.2, { spin: -0.6 });
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; g.fx.bolt(p.clone().setY(0.4), p.clone().add(V(Math.cos(a) * 22, 0.4, Math.sin(a) * 22)), i % 2 ? 0xfff0b0 : col[0], 0.3, 1.5, 0.12, false); }
    s.pose(c, P.slashDown);
    s.finish({ kb: 6, up: 6 });
    if (vars.b) vars.b.sh.uFlash.value = .88;
    s.cam({ pos: () => at(-2.5, -17, 5), look: () => at(0, 0, 3.2), fov: 56, blend: 0.1 });
  });
  // aftershocks: the ground keeps settling
  s.every(4.95, 5.7, 0.25, i => {
    const p = s.origin.clone(); s.vfx.shock(p.clone().setY(0.1), 12 + i * 5, 0xffd060, 0.55, { ground: true });
    g.fx.dustPuff(p.clone().add(V((Math.random() - 0.5) * 12, 0.2, (Math.random() - 0.5) * 12)), 5, 0xd8c08a, 2);
    g.shake(0.25);
  });
  // ---------------------------------------------------------------- 5.30  tan thành quang điểm
  s.at(5.3, () => {
    s.pose(c, P.stand); s.sfx.shimmer(1.6, 1600); s.sfx.bell(660, 3);
    const b = vars.b; if (!b) return; const bp = at(BF, 0, 9);
    s.vfx.particles({ at: bp, n: lite ? 120 : 420, spread: 'sphere', speed: 10, life: 2.0, colors: [0xffffff, col[0]], size: 0.22, gravity: -2, drag: 0.8, radius: 9 });
    s.vfx.shock(bp, 26, col[0], 1.1);
    s.wide(() => at(-4, 0, 3), 30, 8, 0.8, 54, 0.3);
  });
  s.every(5.3, 6.2, 0.08, () => {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 7;
    s.vfx.particles({ at: at(BF + Math.cos(a) * r * 0.6, Math.sin(a) * r, 2 + Math.random() * 14), n: 6, spread: 'up', speed: 6, life: 1.4, colors: [0xfff0b0, col[0]], size: 0.22, gravity: -3 });
  });
  void easeIn; void ease;
}
