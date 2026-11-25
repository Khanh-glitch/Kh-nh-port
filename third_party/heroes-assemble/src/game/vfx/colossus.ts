import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE, VS_STD, GOLD, amaterasuMat, flameCards, chidoriMat, taijiSphereMat, timeUniform } from './comboShaders';

/**
 * KURAMA × SUSANOO colossus (≈ 28 m).
 * Technical notes
 *  · Whole body = 10 bones, each bone = 1 merged flesh mesh + 1 merged armour mesh, nine tails = 1 mesh → ~28 draw calls total.
 *  · Armour plates carry (aCenter, aRand) attributes. The vertex shader flies every plate in from a random direction with
 *    a per-plate delay — the whole "lắp ghép từng mảng giáp" sequence is a single uniform (uAsm) and costs no CPU.
 *  · Flesh uses a Fresnel/fbm chakra shader with a noise dissolve (rise from the earth / burn away at the end).
 *  · Everything is owned here and disposed in dispose(); nothing is shared with the arena.
 */
const S = 28;
const U = { uReveal: { value: 0 }, uBaseY: { value: 0 }, uAsm: { value: 0 }, uDis: { value: 0 }, uPulse: { value: 0 }, uHeight: { value: S } };
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

type Item = { g: THREE.BufferGeometry; p?: [number, number, number]; r?: [number, number, number]; s?: [number, number, number]; plate?: boolean };
let plateId = 0;
function bake(items: Item[]) {
  const out: THREE.BufferGeometry[] = [];
  const q = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4();
  for (const it of items) {
    const g = it.g.index ? it.g.toNonIndexed() : it.g.clone();
    it.g.dispose();
    const p = it.p ?? [0, 0, 0];
    e.set(...(it.r ?? [0, 0, 0])); q.setFromEuler(e);
    m.compose(new THREE.Vector3(...p), q, new THREE.Vector3(...(it.s ?? [1, 1, 1])));
    g.applyMatrix4(m); g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count, c = new Float32Array(n * 3), r = new Float32Array(n);
    const rnd = it.plate ? hash(++plateId) : 0;
    for (let i = 0; i < n; i++) { c[i * 3] = p[0]; c[i * 3 + 1] = p[1]; c[i * 3 + 2] = p[2]; r[i] = rnd; }
    g.setAttribute('aCenter', new THREE.BufferAttribute(c, 3)); g.setAttribute('aRand', new THREE.BufferAttribute(r, 1));
    out.push(g);
  }
  const merged = mergeGeometries(out, false)!;
  out.forEach(g => g.dispose());
  return merged;
}
const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const CONE = (r: number, h: number, seg = 4) => new THREE.ConeGeometry(r, h, seg);
const DOME = (r: number) => new THREE.SphereGeometry(r, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2);

// ------------------------------------------------------------------ materials
function fleshMat(sway: boolean) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false,
    uniforms: { ...U, uT: timeUniform(), uSway: { value: sway ? 1 : 0 }, uC: { value: new THREE.Color(0xff9a1e) }, uRim: { value: new THREE.Color(0xfff0b0).multiplyScalar(1.7) } },
    vertexShader: /* glsl */`
      attribute vec3 aCenter; attribute float aRand; uniform float uT; uniform float uSway;
      varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vP;
      void main(){ vec3 p = position; vP = position;
        if (uSway > 0.5) { float s = uv.x; p.x += sin(uT*2.0 + aRand*6.28 + s*4.0)*0.04*s; p.y += cos(uT*1.7 + aRand*5.0 + s*3.0)*0.025*s; p.z += sin(uT*1.3 + aRand*9.0)*0.02*s; }
        vec4 w = modelMatrix*vec4(p,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uReveal, uBaseY, uHeight, uT; uniform vec3 uC, uRim; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vP;
      void main(){
        float h = (vW.y - uBaseY) / uHeight;
        float n = fbm(vW.xz*0.30 + vec2(vW.y*0.22, -uT*1.1));
        float thr = uReveal*1.6 - n*0.4 - 0.05;
        if (h > thr) discard;
        float edge = 1.0 - smoothstep(0.0, 0.07, thr - h);
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
        float fl = fbm(vP.xy*9.0 + vec2(vP.z*6.0, -uT*1.7));
        float b = band(0.35 + 0.65*fl + f*0.5, 5.0);
        vec3 c = uC*(0.35 + 0.95*b) + uRim*f*1.5 + vec3(3.0,2.2,0.8)*edge*1.4;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}
function armorMat() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false,
    uniforms: { ...U, uT: timeUniform() },
    vertexShader: /* glsl */`
      attribute vec3 aCenter; attribute float aRand; uniform float uAsm;
      varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vP; varying float vD;
      void main(){
        float d = clamp(uAsm*1.8 - aRand*0.8, 0.0, 1.0); vD = d; float e = 1.0 - d; e = e*e;
        vec3 dir = normalize(aCenter*3.0 + vec3(sin(aRand*40.0), 0.6 + aRand, cos(aRand*55.0)));
        vec3 p = position - aCenter;
        float ang = e*(aRand-0.5)*10.0; float cs = cos(ang), sn = sin(ang);
        p.xz = mat2(cs,-sn,sn,cs)*p.xz; p.xy = mat2(cs,-sn,sn,cs)*p.xy;
        p = p*(0.35 + 0.65*d) + aCenter + dir*e*1.5;
        vP = position; vec4 w = modelMatrix*vec4(p,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz);
        gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uDis, uPulse, uT; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vP; varying float vD;
      void main(){
        if (vD < 0.02) discard;
        float n = fbm(vW.xz*0.35 + vW.y*0.3);
        if (n < uDis) discard;
        vec3 N = normalize(vN); float ndl = dot(N, normalize(vec3(0.4,0.8,0.5)))*0.5 + 0.5;
        float f = pow(1.0 - abs(dot(N, normalize(vV))), 2.0);
        float b = band(ndl*0.85 + f*0.35, 4.0);
        vec3 base = mix(vec3(0.09,0.03,0.2), vec3(0.46,0.22,0.92), b);
        float rib = step(0.9, fract(vP.y*34.0));
        vec3 c = base + vec3(0.9,0.45,2.7)*f*(1.0+uPulse*1.5) + vec3(1.4,0.8,3.0)*rib*0.3;
        c += vec3(2.2,1.8,3.2)*(1.0-vD)*1.6;
        c += vec3(2.0,1.0,3.0)*(1.0 - smoothstep(uDis, uDis+0.07, n))*step(0.001,uDis);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}
function rasenMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    uniforms: { uT: timeUniform(), uA: { value: 1 } }, vertexShader: VS_STD,
    fragmentShader: /* glsl */`
      uniform float uT, uA; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ float f = pow(1.0-abs(dot(normalize(vN),normalize(vV))), 1.4);
        float a = atan(vP.z, vP.x); float sp = 0.5 + 0.5*sin(a*4.0 + vP.y*28.0 - uT*22.0);
        vec3 c = mix(vec3(2.6,1.7,0.45), vec3(3.8,3.4,2.8), sp) * (0.45 + f*1.7);
        gl_FragColor = vec4(c*uA, 1.0); }`,
  });
}
function orbMat() {
  return new THREE.ShaderMaterial({
    fog: false, uniforms: { uT: timeUniform() }, vertexShader: VS_STD,
    fragmentShader: `uniform float uT; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.0-abs(dot(normalize(vN),normalize(vV))), 2.6); gl_FragColor = vec4(vec3(0.006,0.0,0.014) + vec3(1.5,0.5,3.2)*f, 1.0); }`,
  });
}

// ------------------------------------------------------------------ poses
export interface GPose { hipsY: number; torso: number[]; head: number[]; shR: number[]; elR: number; shL: number[]; elL: number; thR: number; knR: number; thL: number; knL: number }
const pose = (o: Partial<GPose>): GPose => ({ hipsY: 0, torso: [0, 0, 0], head: [0, 0, 0], shR: [0.1, 0, -0.25], elR: -0.3, shL: [0.1, 0, 0.25], elL: -0.3, thR: -0.08, knR: 0.16, thL: 0.08, knL: 0.1, ...o });
export const POSES = {
  idle: pose({ hipsY: -0.015 }),
  roar: pose({ hipsY: -0.04, torso: [-0.28, 0, 0], head: [-0.65, 0, 0], shR: [0.15, 0, -1.25], shL: [0.15, 0, 1.25], elR: -0.25, elL: -0.25, thR: -0.32, knR: 0.55, thL: -0.32, knL: 0.55 }),
  seal: pose({ hipsY: -0.05, torso: [0.12, 0, 0], head: [0.15, 0, 0], shR: [-0.9, 0.5, -0.2], shL: [-0.9, -0.5, 0.2], elR: -1.3, elL: -1.3, thR: -0.3, knR: 0.5, thL: -0.3, knL: 0.5 }),
  swordUp: pose({ hipsY: -0.05, torso: [-0.2, 0.25, 0], head: [-0.2, 0, 0], shR: [-2.95, 0, -0.12], elR: -0.3, shL: [-0.3, 0, 0.7], elL: -0.8, thR: -0.35, knR: 0.55, thL: 0.15, knL: 0.3 }),
  swordDown: pose({ hipsY: -0.12, torso: [0.5, -0.2, 0], head: [0.1, 0, 0], shR: [-1.02, 0, -0.08], elR: -0.08, shL: [-0.5, 0, 0.55], elL: -0.6, thR: -0.62, knR: 0.8, thL: 0.35, knL: 0.25 }),
  crouch: pose({ hipsY: -0.2, torso: [0.55, 0, 0], head: [-0.2, 0, 0], shR: [0.4, 0, -0.3], shL: [0.4, 0, 0.3], elR: -0.5, elL: -0.5, thR: -1.15, knR: 1.95, thL: -1.15, knL: 1.95 }),
  leap: pose({ hipsY: 0, torso: [0.15, 0, 0], head: [-0.25, 0, 0], shR: [-2.4, 0, -0.5], shL: [-2.4, 0, 0.5], elR: -0.3, elL: -0.3, thR: -1.1, knR: 1.7, thL: -0.5, knL: 1.2 }),
  aim: pose({ hipsY: 0, torso: [0.05, 0, 0], head: [0.05, 0, 0], shR: [-1.5, 0.12, -0.14], elR: -0.06, shL: [-1.52, -0.1, 0.22], elL: -0.05, thR: -0.45, knR: 1.0, thL: 0.12, knL: 0.55 }),
  throw: pose({ hipsY: -0.02, torso: [0.28, 0, 0], head: [0.2, 0, 0], shR: [-1.75, 0, -0.1], elR: -0.02, shL: [-1.7, 0, 0.18], elL: -0.02, thR: -0.2, knR: 0.5, thL: 0.2, knL: 0.4 }),
} satisfies Record<string, GPose>;
export type PoseName = keyof typeof POSES;

const lerpN = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);

export class Colossus {
  readonly root = new THREE.Group();          // feet position + yaw (faces +Z)
  readonly body = new THREE.Group();
  readonly b: Record<string, THREE.Group> = {};
  readonly sword = new THREE.Group(); readonly bow = new THREE.Group(); readonly arrow = new THREE.Group(); readonly rasen = new THREE.Group();
  private geos: THREE.BufferGeometry[] = []; private mats: THREE.Material[] = [];
  private cur: GPose = structuredClone(POSES.idle); private tgt: GPose = structuredClone(POSES.idle); private rate = 6;
  private stringA = new THREE.Mesh(); private stringB = new THREE.Mesh();
  private heart!: THREE.Mesh; private orbs: THREE.Mesh[] = []; private blades!: THREE.Group;
  private flameMats: THREE.ShaderMaterial[] = []; private sheets: THREE.ShaderMaterial[] = [];
  readonly swordTip = new THREE.Object3D(); readonly nock = new THREE.Object3D();
  swordFx = 0; draw = 0; time = 0; arrowOnBow = true; rasenOn = false; rasenR = 0;
  readonly height = S;

  constructor(light = false) {
    plateId = 0;
    const flesh = fleshMat(false), tailMat = fleshMat(true), armor = armorMat(), rasen = rasenMat(), orb = orbMat();
    this.mats.push(flesh, tailMat, armor, rasen, orb);
    const own = <T extends THREE.BufferGeometry>(g: T) => { this.geos.push(g); return g; };
    const mesh = (bone: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(own(g), m); o.frustumCulled = false; bone.add(o); return o; };
    const bone = (name: string, parent: THREE.Object3D, x: number, y: number, z: number) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); this.b[name] = g; return g; };
    this.root.add(this.body); this.body.scale.setScalar(S);

    const hips = bone('hips', this.body, 0, 0.5, 0), torso = bone('torso', hips, 0, 0.04, 0), head = bone('head', torso, 0, 0.32, 0.01);
    const shoulder = (sx: number) => bone(sx < 0 ? 'shR' : 'shL', torso, sx * 0.2, 0.27, 0);
    const uR = shoulder(-1), uL = shoulder(1), fR = bone('fR', uR, 0, -0.2, 0), fL = bone('fL', uL, 0, -0.2, 0);
    const thR = bone('thR', hips, -0.075, -0.02, 0), thL = bone('thL', hips, 0.075, -0.02, 0), knR = bone('knR', thR, 0, -0.25, 0), knL = bone('knL', thL, 0, -0.25, 0);

    // ---- flesh (Kurama chakra body)
    mesh(hips, bake([{ g: B(0.22, 0.1, 0.15) }]), flesh);
    mesh(torso, bake([{ g: B(0.19, 0.12, 0.13), p: [0, 0.06, 0] }, { g: B(0.29, 0.17, 0.18), p: [0, 0.21, 0] }, { g: B(0.06, 0.05, 0.06), p: [0, 0.3, 0] }]), flesh);
    const ears = [-1, 1].map(sx => ({ g: CONE(0.045, 0.15), p: [sx * 0.05, 0.17, -0.02] as [number, number, number], r: [-0.1, 0, -sx * 0.28] as [number, number, number] }));
    mesh(head, bake([{ g: B(0.13, 0.12, 0.14), p: [0, 0.06, 0] }, { g: B(0.08, 0.065, 0.12), p: [0, 0.035, 0.12] }, { g: B(0.075, 0.025, 0.1), p: [0, -0.012, 0.1] }, { g: B(0.03, 0.025, 0.02), p: [0, 0.06, 0.185] }, ...ears]), flesh);
    for (const [u, f, sx] of [[uR, fR, -1], [uL, fL, 1]] as [THREE.Object3D, THREE.Object3D, number][]) {
      mesh(u, bake([{ g: B(0.07, 0.2, 0.07), p: [0, -0.1, 0] }]), flesh);
      const claws = [0, 1, 2, 3].map(i => ({ g: CONE(0.013, 0.07, 3), p: [(i - 1.5) * 0.02, -0.34, 0.0] as [number, number, number], r: [Math.PI, 0, 0] as [number, number, number] }));
      mesh(f, bake([{ g: B(0.065, 0.19, 0.065), p: [0, -0.095, 0] }, { g: B(0.085, 0.075, 0.085), p: [0, -0.24, 0] }, ...claws, { g: CONE(0.012, 0.06, 3), p: [sx * 0.05, -0.27, 0.02], r: [Math.PI, 0, sx * 0.4] }]), flesh);
    }
    for (const [t, k] of [[thR, knR], [thL, knL]] as [THREE.Object3D, THREE.Object3D][]) {
      mesh(t, bake([{ g: B(0.09, 0.25, 0.095), p: [0, -0.125, 0] }]), flesh);
      const toes = [-1, 0, 1].map(i => ({ g: CONE(0.014, 0.07, 3), p: [i * 0.027, -0.26, 0.11] as [number, number, number], r: [Math.PI / 2, 0, 0] as [number, number, number] }));
      mesh(k, bake([{ g: B(0.075, 0.24, 0.08), p: [0, -0.12, -0.005] }, { g: B(0.085, 0.045, 0.15), p: [0, -0.255, 0.04] }, ...toes]), flesh);
    }
    // nine tails — one mesh, sway solved in the vertex shader
    const tails: THREE.BufferGeometry[] = [];
    const nT = light ? 5 : 9;
    for (let i = 0; i < nT; i++) {
      const k = nT === 9 ? i : i * 2, phi = (k - 4) * 0.21, e = 0.35 + (1 - Math.abs(k - 4) / 4) * 0.55;
      const pts = [[0, 0, 0], [Math.sin(phi) * 0.16, 0.1 + e * 0.1, -0.18 * Math.cos(phi)], [Math.sin(phi) * 0.4, 0.3 * e + 0.18, -0.36 * Math.cos(phi)], [Math.sin(phi) * 0.62, 0.6 * e + 0.26, -0.42 * Math.cos(phi)], [Math.sin(phi) * 0.78, 0.85 * e + 0.38, -0.3 * Math.cos(phi)]].map(p => new THREE.Vector3(...p));
      const curve = new THREE.CatmullRomCurve3(pts), seg = 14, rad = 5, fr = curve.computeFrenetFrames(seg, false);
      const pos: number[] = [], uv: number[] = [], idx: number[] = [], rnd: number[] = [], cen: number[] = [];
      for (let j = 0; j <= seg; j++) {
        const u = j / seg, c = curve.getPointAt(u), r = 0.05 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.9)), 0.7) * (1 - 0.8 * u);
        for (let a = 0; a <= rad; a++) {
          const ang = a / rad * Math.PI * 2, n = fr.normals[j], bn = fr.binormals[j];
          pos.push(c.x + (Math.cos(ang) * n.x + Math.sin(ang) * bn.x) * r, c.y + (Math.cos(ang) * n.y + Math.sin(ang) * bn.y) * r, c.z + (Math.cos(ang) * n.z + Math.sin(ang) * bn.z) * r);
          uv.push(u, a / rad); rnd.push(i / nT); cen.push(0, 0, 0);
        }
      }
      for (let j = 0; j < seg; j++) for (let a = 0; a < rad; a++) { const p = j * (rad + 1) + a, q = p + rad + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('aRand', new THREE.Float32BufferAttribute(rnd, 1)); g.setAttribute('aCenter', new THREE.Float32BufferAttribute(cen, 3));
      g.setIndex(idx); g.computeVertexNormals(); tails.push(g);
    }
    const tailGeo = mergeGeometries(tails, false)!; tails.forEach(t => t.dispose());
    const tm = mesh(hips, tailGeo, tailMat); tm.position.set(0, 0.02, -0.08);

    // ---- Susanoo armour (plates fly in via uAsm)
    const pl = (g: THREE.BufferGeometry, p: [number, number, number], r?: [number, number, number], s?: [number, number, number]): Item => ({ g, p, r, s, plate: true });
    mesh(hips, bake([pl(B(0.24, 0.035, 0.17), [0, 0.05, 0]), pl(B(0.1, 0.13, 0.02), [0, -0.07, 0.09], [0.08, 0, 0]), pl(B(0.1, 0.13, 0.02), [0, -0.07, -0.09], [-0.08, 0, 0]), pl(B(0.07, 0.11, 0.03), [0.12, -0.05, 0.02]), pl(B(0.07, 0.11, 0.03), [-0.12, -0.05, 0.02])]), armor);
    const ribs: Item[] = [];
    for (let i = 0; i < 5; i++) { ribs.push(pl(B(0.3 - i * 0.012, 0.016, 0.06), [0, 0.1 + i * 0.034, 0.085])); ribs.push(pl(B(0.02, 0.03, 0.2), [0.145 - i * 0.004, 0.1 + i * 0.034, 0], [0, 0, 0.1])); ribs.push(pl(B(0.02, 0.03, 0.2), [-0.145 + i * 0.004, 0.1 + i * 0.034, 0], [0, 0, -0.1])); }
    const fins = [0, 1, 2, 3].map(i => pl(CONE(0.03, 0.12), [0, 0.1 + i * 0.07, -0.11], [-Math.PI / 2 - 0.35, 0, 0]));
    const paulds = [-1, 1].flatMap(sx => [pl(DOME(0.09), [sx * 0.215, 0.31, 0], [0, 0, -sx * 0.25], [1.4, 0.95, 1.4]), pl(CONE(0.025, 0.1), [sx * 0.235, 0.4, 0]), pl(CONE(0.02, 0.08), [sx * 0.29, 0.34, 0], [0, 0, -sx * 1.2])]);
    mesh(torso, bake([pl(B(0.32, 0.18, 0.07), [0, 0.22, 0.1], [-0.08, 0, 0]), pl(B(0.23, 0.035, 0.15), [0, 0.31, 0]), ...ribs, ...fins, ...paulds]), armor);
    const horns = [-1, 1].map(sx => pl(CONE(0.022, 0.15), [sx * 0.085, 0.16, -0.02], [-0.5, 0, -sx * 0.9]));
    mesh(head, bake([pl(DOME(0.088), [0, 0.11, -0.01], undefined, [1.05, 0.85, 1.25]), pl(B(0.014, 0.12, 0.17), [0, 0.19, -0.03]), pl(CONE(0.03, 0.12), [0, 0.2, -0.13], [-1.9, 0, 0]), pl(B(0.12, 0.022, 0.05), [0, 0.115, 0.075]), pl(B(0.02, 0.075, 0.1), [0.077, 0.04, 0.02]), pl(B(0.02, 0.075, 0.1), [-0.077, 0.04, 0.02]), ...horns]), armor);
    const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff4c0).multiplyScalar(3.2) }); this.mats.push(eyeMat);
    mesh(head, bake([{ g: B(0.04, 0.014, 0.012), p: [-0.042, 0.075, 0.073], r: [0, 0, 0.3] }, { g: B(0.04, 0.014, 0.012), p: [0.042, 0.075, 0.073], r: [0, 0, -0.3] }]), eyeMat);
    for (const [u, f, sx] of [[uR, fR, -1], [uL, fL, 1]] as [THREE.Object3D, THREE.Object3D, number][]) {
      mesh(u, bake([pl(B(0.1, 0.1, 0.1), [0, -0.09, 0]), pl(B(0.115, 0.03, 0.115), [0, -0.17, 0])]), armor);
      mesh(f, bake([pl(B(0.09, 0.11, 0.09), [0, -0.08, 0]), pl(B(0.1, 0.035, 0.1), [0, -0.21, 0.005]), pl(CONE(0.025, 0.09), [sx * 0.04, -0.03, 0.01], [0, 0, -sx * 0.8])]), armor);
    }
    for (const [t, k, sx] of [[thR, knR, -1], [thL, knL, 1]] as [THREE.Object3D, THREE.Object3D, number][]) {
      mesh(t, bake([pl(B(0.115, 0.14, 0.115), [0, -0.1, 0]), pl(B(0.04, 0.12, 0.05), [sx * 0.06, -0.12, 0])]), armor);
      mesh(k, bake([pl(CONE(0.035, 0.09), [0, 0.0, 0.07], [Math.PI / 2, 0, 0]), pl(B(0.095, 0.16, 0.095), [0, -0.13, -0.005]), pl(B(0.09, 0.03, 0.17), [0, -0.245, 0.045])]), armor);
    }

    // ---- chest core: the two ninja inside (gold + violet yin-yang light)
    this.heart = new THREE.Mesh(own(new THREE.SphereGeometry(0.05, 10, 8)), taijiSphereMat()); this.mats.push(this.heart.material as THREE.Material);
    this.heart.position.set(0, 0.22, 0.125); this.heart.frustumCulled = false; torso.add(this.heart);

    // ---- grand katana (right hand) — five plates assemble into a blade
    const grip = new THREE.Group(); grip.position.set(0, -0.26, 0); fR.add(grip); grip.add(this.sword);
    const blade: Item[] = [];
    for (let i = 0; i < 5; i++) blade.push(pl(B(0.058 - i * 0.002, 0.152, 0.015), [0, -0.18 - i * 0.152, 0]));
    blade.push(pl(CONE(0.032, 0.1), [0, -0.98, 0], [Math.PI, 0, 0], [1, 1, 0.3]));
    blade.push(pl(B(0.13, 0.014, 0.065), [0, -0.1, 0])); blade.push(pl(B(0.032, 0.17, 0.032), [0, 0.0, 0]));
    mesh(this.sword, bake(blade), armor);
    this.swordTip.position.set(0, -1.02, 0); this.sword.add(this.swordTip);
    const bladeSheet = new THREE.PlaneGeometry(0.2, 0.85); bladeSheet.translate(0, -0.56, 0);
    const bs2 = bladeSheet.clone().rotateY(Math.PI / 2);
    const chi = chidoriMat(0xcdb8ff); (chi.uniforms.uLen as THREE.IUniform).value = 5; this.sheets.push(chi); this.mats.push(chi);
    const sheetGeo = own(mergeGeometries([bladeSheet.rotateZ(Math.PI / 2).rotateZ(-Math.PI / 2), bs2])!);
    mesh(this.sword, sheetGeo, chi);
    const ama = amaterasuMat(); this.flameMats.push(ama); this.mats.push(ama);
    const flame = mesh(this.sword, flameCards({ n: light ? 8 : 16, line: new THREE.Vector3(0, 0, 0.82), h: [0.12, 0.26], w: [0.08, 0.14] }), ama);
    flame.rotation.x = Math.PI / 2; flame.position.set(0, -0.14, 0); flame.renderOrder = 7;
    this.sword.visible = false;

    // ---- Indra bow (left hand)
    const bgrip = new THREE.Group(); bgrip.position.set(0, -0.27, 0); fL.add(bgrip); bgrip.add(this.bow);
    const bp: THREE.Vector3[] = []; for (let i = 0; i <= 12; i++) { const s = i / 6 - 1; bp.push(new THREE.Vector3(0, -(1 - s * s) * 0.17, s * 0.62)); }
    const bowCurve = new THREE.CatmullRomCurve3(bp);
    mesh(this.bow, bake([pl(new THREE.TubeGeometry(bowCurve, 24, 0.016, 5), [0, 0, 0]), pl(B(0.05, 0.06, 0.14), [0, -0.01, 0]), pl(CONE(0.02, 0.1), [0, 0, 0.66], [Math.PI / 2, 0, 0]), pl(CONE(0.02, 0.1), [0, 0, -0.66], [-Math.PI / 2, 0, 0])]), armor);
    const strMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe8d4ff).multiplyScalar(2.6) }); this.mats.push(strMat);
    const strGeo = own(new THREE.BoxGeometry(0.006, 0.006, 1)); strGeo.translate(0, 0, 0.5);
    this.stringA = new THREE.Mesh(strGeo, strMat); this.stringB = new THREE.Mesh(strGeo, strMat);
    for (const s of [this.stringA, this.stringB]) { s.frustumCulled = false; this.bow.add(s); }
    this.bow.add(this.nock); this.bow.visible = false;
    // arrow of Indra: shaft + head + Amaterasu + lightning sheet
    this.bow.add(this.arrow);
    mesh(this.arrow, bake([pl(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 5), [0, -0.45, 0]), pl(CONE(0.045, 0.2, 4), [0, -1.0, 0], [Math.PI, 0, 0]), pl(B(0.1, 0.1, 0.004), [0, -0.04, 0]), pl(B(0.004, 0.1, 0.1), [0, -0.04, 0])]), armor);
    const aSheet = new THREE.PlaneGeometry(0.22, 1.1); aSheet.translate(0, -0.55, 0);
    mesh(this.arrow, mergeGeometries([aSheet, aSheet.clone().rotateY(Math.PI / 2)])!, chi);
    const ama2 = amaterasuMat(); this.flameMats.push(ama2); this.mats.push(ama2);
    const af = mesh(this.arrow, flameCards({ n: light ? 8 : 18, line: new THREE.Vector3(0, 0, 1.0), h: [0.16, 0.34], w: [0.1, 0.18] }), ama2); af.rotation.x = Math.PI / 2; af.position.set(0, -0.08, 0); af.renderOrder = 7;
    this.arrow.visible = false;

    // ---- Rasenshuriken + Truth-seeking orb (right hand)
    const rg = new THREE.Group(); rg.position.set(0, -0.3, 0); fR.add(rg); rg.add(this.rasen); this.rasen.visible = false;
    const R = 0.2;
    const core = new THREE.Mesh(own(new THREE.SphereGeometry(R * 0.82, 14, 10)), rasen); core.frustumCulled = false; this.rasen.add(core);
    const shape = new THREE.Shape(); shape.moveTo(0, 0);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; shape.lineTo(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5); shape.quadraticCurveTo(Math.cos(a + 0.5) * R * 1.9, Math.sin(a + 0.5) * R * 1.9, Math.cos(a + 0.92) * R * 2.0, Math.sin(a + 0.92) * R * 2.0); shape.lineTo(Math.cos(a + 0.1) * R * 0.7, Math.sin(a + 0.1) * R * 0.7); }
    const bladeGeo = own(new THREE.ShapeGeometry(shape, 6)); bladeGeo.rotateX(-Math.PI / 2);
    this.blades = new THREE.Group(); this.rasen.add(this.blades);
    const bm = rasenMat(); this.mats.push(bm);
    for (const t of [0, 1]) { const m = new THREE.Mesh(bladeGeo, bm); m.rotation.x = t * Math.PI / 2; m.frustumCulled = false; this.blades.add(m); }
    const dark = new THREE.Mesh(own(new THREE.SphereGeometry(R * 0.42, 12, 8)), orb); dark.frustumCulled = false; this.rasen.add(dark);
    const orbGeo = own(new THREE.SphereGeometry(R * 0.13, 8, 6));
    for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(orbGeo, orb); o.frustumCulled = false; this.rasen.add(o); this.orbs.push(o); }
    this.rasen.scale.setScalar(0.001);

    this.root.traverse(o => { o.matrixAutoUpdate = true; });
    this.update(0, true);
  }

  // ------------------------------------------------------------ control
  setPose(p: PoseName | GPose, rate = 6) { this.tgt = structuredClone(typeof p === 'string' ? POSES[p] : p); this.rate = rate; }
  /** direct blend between two named poses (script-driven, no smoothing) */
  blend(a: PoseName, b: PoseName, u: number) {
    const A = POSES[a], B2 = POSES[b], k = THREE.MathUtils.clamp(u, 0, 1);
    this.cur = { hipsY: A.hipsY + (B2.hipsY - A.hipsY) * k, torso: lerpN(A.torso, B2.torso, k), head: lerpN(A.head, B2.head, k), shR: lerpN(A.shR, B2.shR, k), elR: A.elR + (B2.elR - A.elR) * k, shL: lerpN(A.shL, B2.shL, k), elL: A.elL + (B2.elL - A.elL) * k, thR: A.thR + (B2.thR - A.thR) * k, knR: A.knR + (B2.knR - A.knR) * k, thL: A.thL + (B2.thL - A.thL) * k, knL: A.knL + (B2.knL - A.knL) * k };
    this.tgt = structuredClone(this.cur); this.apply();
  }
  setReveal(u: number) { U.uReveal.value = u; }
  setAssemble(u: number) { U.uAsm.value = u; }
  setDissolve(u: number) { U.uDis.value = u; }
  setPulse(u: number) { U.uPulse.value = u; }
  setAmaFade(u: number) { for (const m of this.flameMats) m.uniforms.uFade.value = u; }
  setAmaGrow(u: number) { for (const m of this.flameMats) m.uniforms.uGrow.value = u; }
  setSheetFade(u: number) { for (const s of this.sheets) s.uniforms.uFade.value = u; }
  private apply() {
    const c = this.cur, b = this.b;
    b.hips.position.y = 0.5 + c.hipsY;
    b.torso.rotation.set(c.torso[0], c.torso[1], c.torso[2]); b.head.rotation.set(c.head[0], c.head[1], c.head[2]);
    b.shR.rotation.set(c.shR[0], c.shR[1], c.shR[2]); b.fR.rotation.set(c.elR, 0, 0);
    b.shL.rotation.set(c.shL[0], c.shL[1], c.shL[2]); b.fL.rotation.set(c.elL, 0, 0);
    b.thR.rotation.set(c.thR, 0, 0); b.knR.rotation.set(c.knR, 0, 0); b.thL.rotation.set(c.thL, 0, 0); b.knL.rotation.set(c.knL, 0, 0);
  }
  update(dt: number, snap = false) {
    this.time += dt;
    const k = snap ? 1 : 1 - Math.exp(-this.rate * dt), c = this.cur, t = this.tgt;
    c.hipsY += (t.hipsY - c.hipsY) * k; c.elR += (t.elR - c.elR) * k; c.elL += (t.elL - c.elL) * k;
    c.thR += (t.thR - c.thR) * k; c.knR += (t.knR - c.knR) * k; c.thL += (t.thL - c.thL) * k; c.knL += (t.knL - c.knL) * k;
    for (const key of ['torso', 'head', 'shR', 'shL'] as const) for (let i = 0; i < 3; i++) c[key][i] += (t[key][i] - c[key][i]) * k;
    const breathe = Math.sin(this.time * 2.2) * 0.012;
    this.apply(); this.b.torso.rotation.x += breathe; this.b.hips.position.y += breathe * 0.4;
    U.uBaseY.value = this.root.position.y; U.uPulse.value *= 0.94;
    this.heart.rotation.y += dt * 2.5; this.heart.rotation.z += dt * 1.1;
    // bow string follows the draw amount, nock + arrow ride on it
    const pull = this.draw * 0.34;
    this.nock.position.set(0, pull, 0);
    const tipA = new THREE.Vector3(0, 0, 0.62), tipB = new THREE.Vector3(0, 0, -0.62), N = this.nock.position;
    for (const [s, tip] of [[this.stringA, tipA], [this.stringB, tipB]] as [THREE.Mesh, THREE.Vector3][]) {
      const d = N.clone().sub(tip); s.position.copy(tip); s.scale.set(1, 1, d.length()); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
    }
    if (this.arrowOnBow) this.arrow.position.copy(N);
    // rasenshuriken spin
    if (this.rasen.visible) {
      this.blades.rotation.y += dt * 24;
      this.orbs.forEach((o, i) => { const a = this.time * 7 + i * Math.PI / 3; o.position.set(Math.cos(a) * 0.26, Math.sin(a * 1.7) * 0.07, Math.sin(a) * 0.26); });
    }
    this.root.updateMatrixWorld(true);
  }
  /** world-space helpers for the script */
  swordTipWorld(out = new THREE.Vector3()) { this.root.updateMatrixWorld(true); return this.swordTip.getWorldPosition(out); }
  rasenWorld(out = new THREE.Vector3()) { this.root.updateMatrixWorld(true); return this.rasen.getWorldPosition(out); }
  nockWorld(out = new THREE.Vector3()) { this.root.updateMatrixWorld(true); return this.nock.getWorldPosition(out); }
  chestWorld(out = new THREE.Vector3()) { this.root.updateMatrixWorld(true); return this.heart.getWorldPosition(out); }
  headWorld(out = new THREE.Vector3()) { this.root.updateMatrixWorld(true); return this.b.head.getWorldPosition(out).addScaledVector(new THREE.Vector3(0, 0.08 * S, 0), 1); }
  /** release the arrow into world space (keeps its transform) */
  detachArrow(scene: THREE.Object3D) { this.arrowOnBow = false; this.root.updateMatrixWorld(true); scene.attach(this.arrow); }
  dispose() {
    this.root.removeFromParent();
    this.arrow.removeFromParent(); this.rasen.removeFromParent();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.geos.length = this.mats.length = 0;
  }
}
export { GOLD };
