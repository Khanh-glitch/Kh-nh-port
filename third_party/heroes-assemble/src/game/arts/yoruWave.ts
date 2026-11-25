import * as THREE from 'three';
import type { Game } from '../game';
import type { ArtVFX } from './vfx';

/**
 * YORU · KHAI THIÊN — the great sword-wave kit used by Leehawk's 3v3 Ultimate (R).
 *
 * Everything here is authored for the stylised 3D pixel-art look and is deliberately NOT a bloom/particle
 * substitute for form: the wave is a real, solid, procedurally generated crescent mesh with
 *   - a razor leading edge (hard white-mint line, no glow needed to read it),
 *   - a condensed emerald core with a compressed centre line,
 *   - a black-violet pressure shell behind it, banded in pixel steps,
 *   - horn tips that lag, flutter and fray backwards with speed (secondary motion / inertia),
 *   - spiral air streams that wrap the trajectory,
 *   - echo crescents that trail it along the exact flight path,
 *   - thin wind-cutter crescents that tear past it,
 *   - a deep ground trench that stays cut behind it.
 * Every object is registered through ArtVFX.track so hitstop, round reset and release() apply.
 */

export const YORU = {
  edge: 0xe9fff4, mint: 0x5dffb8, emerald: 0x14e08a, jade: 0x0a8f6b, teal: 0x0a3a46,
  violet: 0x5a22b8, plum: 0x1d0a3a, ink: 0x050309,
};
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ shader chunks
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<3;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=0.5; } return s; }
float px(float x, float n){ return floor(x*n)/n; }
`;

const WAVE_VS = /* glsl */`
attribute vec2 aP;
uniform float uAge; uniform float uLag; uniform float uFlutter;
varying vec2 vP; varying vec3 vW;
void main(){
  vec3 p = position; vP = aP;
  float au = abs(aP.x);
  // inertia: the horns drag behind the body, flap and fray with speed
  float flap = 0.5*sin(uAge*17.0 + aP.x*4.0) + 0.5*sin(uAge*9.0 - aP.x*7.0);
  p.z -= pow(au, 2.2) * (0.35 + uLag*1.5) * (0.65 + 0.35*flap) * uFlutter;
  p.y += pow(au, 2.0) * 0.42 * flap * uFlutter * (0.35 + aP.y);
  p.z -= aP.y*aP.y * (0.15 + uLag*0.7) * (0.5 + 0.5*sin(uAge*12.0 + aP.x*9.0)) * uFlutter;
  vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// kind 0: black-violet pressure shell · 1: emerald core + razor edge · 2: echo outline · 3: edge flare (additive, tight)
const WAVE_FS = /* glsl */`
uniform float uA; uniform float uAge; uniform float uKind; uniform float uHot;
varying vec2 vP; varying vec3 vW;
void main(){
  float u = vP.x, v = vP.y;
  float pu = px(u*0.5+0.5, 180.0)*2.0-1.0, pv = px(v, 46.0);
  float t = uAge;
  float st  = fbm(vec2(pu*38.0, pv*2.4 - t*5.5));
  float st2 = fbm(vec2(pu*15.0 + 7.0, pv*1.4 - t*3.4));
  float cutv = v + (st - 0.5) * 0.95 * smooth_(0.22, 1.0, v);
  if (uKind < 0.5) {
    // ---- pressure shell: black mass with violet veins, torn trailing edge
    if (cutv > 0.98) discard;
    float vein = step(0.74, st2) * (1.0 - v);
    float rim = smooth_(0.55, 1.0, v) * (1.0 - smooth_(0.95, 1.0, cutv));
    vec3 c = mix(vec3(0.012,0.004,0.03), vec3(0.09,0.03,0.20), clamp(st*1.2, 0.0, 1.0)*0.7 + vein*0.5);
    c += vec3(0.20,0.07,0.52) * rim * step(0.5, st);
    c += vec3(0.04,0.55,0.38) * step(0.9, fbm(vec2(pu*22.0, pv*3.0 - t*7.0))) * (1.0 - v) * 0.8;
    float a = uA * 0.9 * (1.0 - 0.35*pv);
    gl_FragColor = vec4(c, a);
    return;
  }
  if (uKind > 2.5) {
    // ---- tight edge flare (additive) hugging the razor line
    float f = 1.0 - smooth_(0.0, 0.2, v);
    f = floor(f*3.0)/3.0;
    float tipA = 1.0 - smooth_(0.82, 1.0, abs(u));
    gl_FragColor = vec4(vec3(0.16,1.0,0.62) * f * tipA * uA * 0.55, 1.0);
    return;
  }
  if (uKind > 1.5) {
    // ---- echo: just the outline of the crescent, violet to emerald
    if (cutv > 0.96) discard;
    float edge = 1.0 - smooth_(0.0, 0.07, v);
    float back = smooth_(0.86, 0.96, cutv);
    float o = max(edge, back * 0.8);
    if (o < 0.3) discard;
    vec3 c = mix(vec3(0.35,0.12,0.9), vec3(0.2,1.0,0.65), edge);
    gl_FragColor = vec4(c, uA * 0.8);
    return;
  }
  // ---- core
  if (cutv > 0.965) discard;
  vec3 c;
  float band = cutv;
  if      (band < 0.045) c = vec3(0.93,1.0,0.96);              // razor edge
  else if (band < 0.12)  c = vec3(0.36,1.0,0.72);
  else if (band < 0.34)  c = mix(vec3(0.08,0.86,0.52), vec3(0.42,1.0,0.78), step(0.62, st));
  else if (band < 0.58)  c = mix(vec3(0.03,0.52,0.42), vec3(0.08,0.78,0.52), step(0.7, st2));
  else if (band < 0.80)  c = mix(vec3(0.07,0.14,0.36), vec3(0.04,0.42,0.40), step(0.78, st));
  else                   c = mix(vec3(0.07,0.03,0.17), vec3(0.2,0.08,0.45), step(0.66, st));
  // condensed centre line: a tight bright seam with pulses running along the arc
  float seam = 1.0 - smooth_(0.012, 0.03, abs(v - 0.22));
  float pulse = step(0.55, fract(u*3.2 - t*4.0));
  c = mix(c, vec3(0.8,1.0,0.9), seam * (0.55 + 0.45*pulse));
  // horn tips cool towards violet so they read as thin, cold steel
  c = mix(c, vec3(0.22,0.1,0.5), smooth_(0.78, 1.0, abs(u)) * 0.7);
  c *= 1.0 + uHot * 0.35;
  gl_FragColor = vec4(c, uA);
}`.replace(/smooth_/g, 'smoothstep');

function crescentGeo(o: { W: number; D: number; S: number; T: number; curl?: number; nu?: number; nv?: number; pm?: number }) {
  const nu = o.nu ?? 72, nv = o.nv ?? 9, pm = o.pm ?? 1.22;
  const pos: number[] = [], aP: number[] = [], idx: number[] = [];
  for (let i = 0; i <= nu; i++) {
    const u = (i / nu) * 2 - 1, phi = u * pm, au = Math.abs(u);
    const x = o.W * Math.sin(phi) / Math.sin(pm);
    const zo = -o.D * (1 - Math.cos(phi)) / (1 - Math.cos(pm)) * 0.5 - o.S * au ** 3;
    const T = o.T * Math.pow(Math.max(0, Math.cos(u * Math.PI / 2)), 0.85);
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      pos.push(x, (o.curl ?? 0) * au * au, zo - T * v); aP.push(u, v);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(aP, 2));
  g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -o.D * 0.4), Math.max(o.W, o.D) * 2);
  return g;
}

function waveMat(kind: number, additive = false) {
  return new THREE.ShaderMaterial({
    vertexShader: WAVE_VS, fragmentShader: NOISE + WAVE_FS,
    uniforms: { uA: { value: 1 }, uAge: { value: 0 }, uLag: { value: 0 }, uFlutter: { value: 1 }, uKind: { value: kind }, uHot: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

const FLAT_VS = `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;

export interface WaveOpts {
  from: THREE.Vector3;           // ground point where the wave leaves the blade
  dir: THREE.Vector3;            // unit, horizontal
  S: (age: number) => number;    // distance travelled
  maxS: number;                  // arena wall along the line
  lift?: number;                 // height of the leading edge above the floor
  scale?: number;
  onStep?: (p: THREE.Vector3, s: number, step: number) => void; // called for every ground contact sample
}
export interface WaveHandle { pos: (age: number, out?: THREE.Vector3) => THREE.Vector3; yaw: number; maxAge: number; life: number }

export class YoruFx {
  private tmpA = new THREE.Vector3();
  constructor(private v: ArtVFX, private g: Game) {}

  // ------------------------------------------------------------------ cross-shaped condensed force along the blade
  /** Two crossing sheets hug the blade (a ✚ section) with compression bands rushing to the tip, and a four-point star at the point. */
  bladeCross(getBase: () => THREE.Vector3, getTip: () => THREE.Vector3, life: number, level: (age: number) => number) {
    const grp = new THREE.Group();
    const mats: THREE.ShaderMaterial[] = [];
    const sheet = (rot: number) => {
      const m = new THREE.ShaderMaterial({
        vertexShader: FLAT_VS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: { uK: { value: 0 }, uT: { value: 0 } },
        fragmentShader: NOISE + `uniform float uK; uniform float uT; varying vec2 vUv;
          void main(){ float x = vUv.x*2.0-1.0, y = vUv.y;
            float w = mix(0.08, 0.95, uK) * (0.55 + 0.45*(1.0-y*0.6));
            float body = 1.0 - smoothstep(w*0.55, w, abs(x));
            float core = 1.0 - smoothstep(0.0, 0.1+0.12*uK, abs(x));
            float streak = step(0.66, fbm(vec2(px(x,16.0)*9.0, px(y,40.0)*6.0 - uT*9.0)));
            float rings = step(0.9, fract(y*7.0 - uT*(2.0+uK*6.0))) * (1.0 - smoothstep(w*0.5, w, abs(x)));
            float a = max(core, body*streak*0.8 + rings) * uK * (1.0 - smoothstep(0.92, 1.0, y));
            vec3 c = mix(vec3(0.3,0.1,0.8), vec3(0.2,1.0,0.65), core + streak*0.4);
            c = mix(c, vec3(0.9,1.0,0.95), core*core*uK);
            if (a < 0.08) discard;
            gl_FragColor = vec4(c*a*1.15, 1.0); }`,
      });
      mats.push(m);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0), m); mesh.rotation.y = rot; mesh.frustumCulled = false; return mesh;
    };
    const s1 = sheet(0), s2 = sheet(Math.PI / 2); grp.add(s1, s2);
    const star = this.star(0.9); grp.add(star.mesh);
    this.v.attach(grp, life, (k) => {
      const age = (1 - k) * life, lv = level(age);
      const a = getBase(), b = getTip(), len = a.distanceTo(b) || 1;
      grp.position.copy(a);
      grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.tmpA.copy(b).sub(a).normalize());
      for (const m of mats) { m.uniforms.uK.value = lv; m.uniforms.uT.value = age; }
      s1.scale.set(1.25, len * 1.02, 1); s2.scale.copy(s1.scale);
      star.mesh.position.set(0, len * 1.0, 0);
      star.set(lv * (0.9 + 0.5 * lv), age);
      star.mesh.quaternion.copy(grp.quaternion).invert().multiply(this.g.fx.camera?.quaternion ?? new THREE.Quaternion());
      grp.visible = lv > 0.01;
    });
    return grp;
  }

  /** four-point cross flare (camera-facing); pixel-stepped so it stays a hard shape, not a blur */
  star(size: number) {
    const m = new THREE.ShaderMaterial({
      vertexShader: FLAT_VS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uK: { value: 0 }, uT: { value: 0 } },
      fragmentShader: `uniform float uK; uniform float uT; varying vec2 vUv;
        void main(){ vec2 p = (vUv-0.5)*2.0;
          float h = exp(-abs(p.y)*(26.0 - 10.0*uK)) * (1.0-abs(p.x));
          float vv = exp(-abs(p.x)*(26.0 - 10.0*uK)) * (1.0-abs(p.y)) * 0.8;
          float d = exp(-length(p)*7.0);
          float a = floor(clamp(max(max(h, vv), d), 0.0, 1.0)*4.0)/4.0 * uK;
          if (a < 0.2) discard;
          vec3 c = mix(vec3(0.15,1.0,0.6), vec3(0.95,1.0,0.97), a);
          gl_FragColor = vec4(c*a*1.2, 1.0); }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); mesh.frustumCulled = false;
    return { mesh, set: (k: number, t: number) => { m.uniforms.uK.value = k; m.uniforms.uT.value = t; mesh.scale.setScalar(size * (0.4 + k)); } };
  }

  /** world-space star used for the hawk-eye glint */
  glint(getPos: () => THREE.Vector3, size: number, life: number, peak = 0.35) {
    const st = this.star(size); const grp = new THREE.Group(); grp.add(st.mesh);
    this.v.attach(grp, life, (k) => {
      const age = (1 - k) * life, f = Math.sin(Math.min(1, age / life) * Math.PI);
      grp.position.copy(getPos());
      st.mesh.quaternion.copy(this.g.fx.camera?.quaternion ?? new THREE.Quaternion());
      st.set(f * Math.min(1, age / peak + 0.2), age);
    });
    return grp;
  }

  // ------------------------------------------------------------------ the great wave
  wave(o: WaveOpts): WaveHandle {
    const scale = o.scale ?? 0.88;
    const dir = o.dir.clone().setY(0).normalize(), yaw = Math.atan2(dir.x, dir.z), right = new THREE.Vector3(dir.z, 0, -dir.x);
    const lift = o.lift ?? 0.25, tilt = 0.98;
    // time at which the wave reaches the wall
    let maxAge = 0; while (o.S(maxAge) < o.maxS && maxAge < 4) maxAge += 0.01;
    const life = maxAge + 3.2;   // the trench keeps cooling after the wave is gone
    const at = (age: number, out = new THREE.Vector3()) => out.copy(o.from).addScaledVector(dir, o.S(Math.max(0, Math.min(age, maxAge + 0.1)))).setY(lift);

    // ---- geometry / layers (world-space pieces, each placed along the exact flight path)
    const mk = (geo: THREE.BufferGeometry, mat: THREE.ShaderMaterial, order: number) => {
      const holder = new THREE.Group(), tiltG = new THREE.Group(), mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false; mesh.renderOrder = order; tiltG.rotation.x = tilt; tiltG.add(mesh); holder.add(tiltG); return { holder, mat, mesh };
    };
    const big = { W: 9.4, D: 5.2, S: 2.9, T: 2.5, curl: 0.0 };
    const shell = mk(crescentGeo({ ...big, W: big.W * 1.1, D: big.D * 1.1, S: big.S * 1.15, T: big.T * 1.5 }), waveMat(0), 20);
    shell.mesh.position.set(0, -0.12, -0.25);
    const core = mk(crescentGeo(big), waveMat(1), 22);
    const flare = mk(crescentGeo({ ...big, nv: 6 }), waveMat(3, true), 23);
    const echoes = [0.07, 0.15, 0.25].map((d, i) => { const e = mk(crescentGeo({ ...big, W: big.W * (1.04 + i * 0.05), T: big.T * 0.9 }), waveMat(2), 18 - i); return { ...e, d, i }; });
    const root = new THREE.Group();
    root.add(shell.holder, core.holder, flare.holder); echoes.forEach(e => root.add(e.holder));
    const mats = [shell.mat, core.mat, flare.mat, ...echoes.map(e => e.mat)];

    // ---- spiral air streams
    const N = 44, ribbons = [0, 1, 2, 3, 4].map((i) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((N + 1) * 2 * 3), 3));
      const uv: number[] = []; for (let n = 0; n <= N; n++) { uv.push(n / N, 0, n / N, 1); }
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const idx: number[] = []; for (let n = 0; n < N; n++) { const a = n * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      geo.setIndex(idx);
      const mat = new THREE.ShaderMaterial({
        vertexShader: FLAT_VS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.NormalBlending,
        uniforms: { uA: { value: 1 }, uT: { value: 0 }, uV: { value: i % 2 } },
        fragmentShader: NOISE + `uniform float uA; uniform float uT; uniform float uV; varying vec2 vUv;
          void main(){ float s = vUv.x, w = vUv.y*2.0-1.0;
            float n = fbm(vec2(px(s,60.0)*14.0 - uT*8.0, px(w,6.0)*3.0 + uV*5.0));
            float body = 1.0 - smoothstep(0.55, 1.0, abs(w) + (n-0.5)*0.6);
            float cut = step(s, 0.97) * step(0.12, body + (1.0-s)*0.35 - 0.0);
            float core = 1.0 - smoothstep(0.0, 0.32, abs(w));
            float k = floor(clamp(core*(1.0-s*0.7)*1.2, 0.0, 1.0)*3.0)/3.0;
            vec3 c = uV > 0.5 ? mix(vec3(0.10,0.04,0.26), vec3(0.36,0.14,0.8), k) : mix(vec3(0.03,0.35,0.3), vec3(0.45,1.0,0.8), k);
            if (cut < 0.5 || body < 0.15) discard;
            gl_FragColor = vec4(c, uA * (1.0 - s*s) * (0.55 + 0.45*k)); }`,
      });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 21; root.add(mesh);
      return { geo, mat, mesh, phase: (i / 5) * Math.PI * 2, rate: 1.0 + (i % 3) * 0.28 };
    });

    // ---- ground trench: dark scorch band + a narrow deep cut that burns emerald while fresh
    const length = o.maxS + 6;
    const trench = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
      vertexShader: FLAT_VS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uHead: { value: 0 }, uLen: { value: length }, uWidth: { value: 8 }, uA: { value: 1 }, uT: { value: 0 } },
      fragmentShader: NOISE + `uniform float uHead; uniform float uLen; uniform float uWidth; uniform float uA; uniform float uT; varying vec2 vUv;
        void main(){ float sp = vUv.y*uLen; if (sp > uHead || sp < 0.0) discard;
          float lat = (vUv.x*2.0-1.0)*uWidth*0.5; float heat = clamp(1.0 - (uHead - sp)/16.0, 0.0, 1.0);
          float jag = fbm(vec2(px(sp,3.0)*0.9, px(lat,3.0)*0.9)) - 0.5;
          float edgeN = vn(vec2(px(sp, 2.5)*1.7, 4.0)) - 0.5;
          float scorchW = 3.3 * (0.55 + 0.45*smoothstep(0.0, 6.0, uHead - sp)) + edgeN*1.4;
          float cutW = 0.34 + jag*0.5 + 0.1*heat;
          float lc = abs(lat);
          vec3 c; float a = 0.0;
          if (lc < cutW) { c = mix(vec3(0.01,0.0,0.02), mix(vec3(0.1,0.9,0.55), vec3(0.85,1.0,0.92), step(0.7, heat)*step(lc, cutW*0.45)), step(0.18, heat)); a = 1.0; }
          else if (lc < cutW + 0.35) { c = mix(vec3(0.02,0.01,0.05), vec3(0.08,0.55,0.4), heat); a = 0.95; }
          else if (lc < scorchW + jag) { float bnd = floor((1.0 - lc/scorchW)*3.0)/3.0; c = mix(vec3(0.02,0.012,0.03), vec3(0.06,0.04,0.12), bnd); c += vec3(0.0,0.2,0.14)*heat*step(0.6, fbm(vec2(sp*1.6, lat*2.0))); a = 0.82; }
          else discard;
          gl_FragColor = vec4(c, a * uA); }`,
    }));
    trench.frustumCulled = false;
    trench.position.copy(o.from).addScaledVector(dir, length / 2 - 3).setY(0.05);
    trench.rotation.y = yaw; trench.scale.set(8, 1, length);
    // plane is centred, so the path starts at -3 behind `from`
    const trenchTex = trench.material as THREE.ShaderMaterial;

    const grp = new THREE.Group(); grp.add(root, trench);
    let lastStep = -1;
    const P = new THREE.Vector3(), Q = new THREE.Vector3(), Tg = new THREE.Vector3(), Rr = new THREE.Vector3(), Wd = new THREE.Vector3();
    this.v.attach(grp, life, (k) => {
      const age = (1 - k) * life, s = o.S(Math.min(age, maxAge));
      const alive = 1 - smooth(maxAge - 0.12, maxAge + 0.3, age);
      const grow = 0.3 + 0.7 * smooth(0, 0.22, age);
      const speed = (o.S(age + 0.02) - o.S(age)) / 0.02, lag = Math.min(1, speed / 55);
      for (const m of mats) { m.uniforms.uAge.value = age; m.uniforms.uLag.value = lag; m.uniforms.uA.value = alive; m.uniforms.uHot.value = smooth(0, 0.3, age) * (1 - smooth(maxAge - 0.5, maxAge, age)); }
      // main + echo pieces along the path
      const place = (h: THREE.Group, a: number, sc: number, y = 0) => { at(a, P); h.position.copy(P).setY(P.y + y); h.rotation.y = yaw; h.scale.setScalar(sc * grow * scale); };
      place(shell.holder, age, 1); place(core.holder, age, 1); place(flare.holder, age, 1.0);
      for (const e of echoes) { place(e.holder, age - e.d, 1.0); e.mat.uniforms.uA.value = alive * (0.85 - e.i * 0.22) * smooth(0.04 + e.d * 0.5, 0.2 + e.d, age); }
      // ribbons: helical air streams peeling off the horns and wrapping the trajectory
      for (const r of ribbons) {
        r.mat.uniforms.uA.value = alive * smooth(0.05, 0.3, age); r.mat.uniforms.uT.value = age;
        const pa = r.geo.attributes.position as THREE.BufferAttribute;
        for (let n = 0; n <= N; n++) {
          const f = n / N, back = f * 0.62;
          at(age - back, Q);
          const ang = r.phase + age * 5.2 * r.rate + f * 5.4 * (r.rate);
          const rx = (3.6 + f * 5.2) * grow * scale, ry = (1.0 + f * 2.8) * grow * scale;
          Rr.copy(right).multiplyScalar(Math.cos(ang) * rx); Wd.set(0, Math.max(0.12, 1.6 + Math.sin(ang) * ry), 0);
          P.copy(Q).add(Rr).add(Wd);
          Tg.copy(right).multiplyScalar(-Math.sin(ang) * rx).addScaledVector(Wd.set(0, Math.cos(ang) * ry, 0), 1).normalize();
          const w = 0.55 * Math.pow(1 - f, 0.6) * (0.5 + 0.5 * Math.sin(f * 3.1)) * scale + 0.04;
          pa.setXYZ(n * 2, P.x + Tg.x * w, Math.max(0.1, P.y + Tg.y * w), P.z + Tg.z * w);
          pa.setXYZ(n * 2 + 1, P.x - Tg.x * w, Math.max(0.1, P.y - Tg.y * w), P.z - Tg.z * w);
        }
        pa.needsUpdate = true;
      }
      trenchTex.uniforms.uHead.value = s + 3; trenchTex.uniforms.uA.value = 1 - smooth(life - 1.1, life, age); root.visible = age < maxAge + 0.45; trenchTex.uniforms.uT.value = age;
      // ground contact samples → debris/cracks/dents handled by the caller, exactly under the leading edge
      if (o.onStep && age > 0.02 && s - lastStep >= 1.35) { const n = lastStep < 0 ? 1 : Math.floor((s - lastStep) / 1.35); lastStep = lastStep < 0 ? s : lastStep + n * 1.35; at(age, P).setY(0); o.onStep(P.clone(), s, n); }
    });
    // the tracked group must persist as long as the trench cools: extend via a second, longer-lived trench fade
    return { pos: at, yaw, maxAge, life };
  }

  // ------------------------------------------------------------------ small wind-cutting crescents tearing past the main wave
  cutter(from: THREE.Vector3, dir: THREE.Vector3, speed: number, life: number, size: number, roll: number) {
    const d = dir.clone().setY(0).normalize(), yaw = Math.atan2(d.x, d.z);
    const holder = new THREE.Group(), tiltG = new THREE.Group();
    const m = waveMat(1); const mesh = new THREE.Mesh(crescentGeo({ W: 2.4, D: 1.3, S: 0.9, T: 0.5, nu: 28, nv: 5 }), m); mesh.frustumCulled = false; mesh.renderOrder = 24;
    tiltG.rotation.set(0.5 + Math.random() * 0.8, 0, roll); tiltG.add(mesh); holder.add(tiltG); holder.rotation.y = yaw; holder.scale.setScalar(size);
    this.v.attach(holder, life, (k) => {
      const age = (1 - k) * life;
      holder.position.copy(from).addScaledVector(d, age * speed);
      m.uniforms.uAge.value = age; m.uniforms.uLag.value = 0.8; m.uniforms.uA.value = smooth(0, 0.06, age) * (1 - smooth(0.55, 1, age / life));
      holder.scale.setScalar(size * (0.6 + 0.6 * smooth(0, 0.15, age)));
    });
  }
}

export { crescentGeo as __crescentGeo };
