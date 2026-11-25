import * as THREE from 'three';

/**
 * PHONG LÔI SONG TINH — custom shader kit.
 *  · chakraFresnel      Fresnel chakra cloak (clones, auras)
 *  · amaterasu          procedural black-purple fire cards (fbm, premultiplied, bloom-friendly rim)
 *  · chidori            animated lightning blade/arrow sheet
 *  · HelixTrail         GPU double-helix (gold · violet · black) — a single draw call, path/phase solved in the vertex shader
 *  · taiji*             yin-yang ground seal, split-sphere fireball, bicolour shock shell
 *  · clouds / chasm     cloud deck with a punched hole, ground fissure
 * Every mesh is built from a handful of shared geometries and a few materials so the 3v3 frame budget survives.
 */

export const GOLD = 0xffb12e, GOLD_HOT = 0xfff0a8, VIOLET = 0x9a5cff, VIOLET_HOT = 0xe0c4ff, INK = 0x07030d;
let T: THREE.IUniform<number> = { value: 0 };
/** share the game's FX clock so every shader animates with hit-stop / slow-motion */
export const bindTime = (u: THREE.IUniform<number>) => { T = u; };
const C = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);

export const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
float band(float x, float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
`;
export const VS_STD = /* glsl */`
varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vP; varying vec2 vUv;
void main(){ vUv=uv; vP=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;

// ------------------------------------------------------------------ Fresnel chakra cloak
export function chakraFresnel(color = GOLD, rim = GOLD_HOT, opacity = 0.9) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uC: { value: C(color, 0.8) }, uRim: { value: C(rim, 2.4) }, uOp: { value: opacity }, uT: T },
    vertexShader: VS_STD,
    fragmentShader: NOISE + /* glsl */`
      uniform vec3 uC; uniform vec3 uRim; uniform float uOp; uniform float uT; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.8);
        float n = fbm(vW.xz*1.6 + vec2(vW.y*1.1, -uT*2.4));
        float flame = smoothstep(0.28, 0.9, n + f*0.55);
        float scan = step(0.62, fract(vW.y*4.0 - uT*3.0)) * 0.2;
        float b = band(f*0.85 + flame*0.4 + scan, 4.0);
        vec3 c = mix(uC*0.5, uRim, b) * (0.6 + 1.6*f + flame*0.6);
        gl_FragColor = vec4(c*uOp, 1.0);
      }`,
  });
}

// ------------------------------------------------------------------ Amaterasu (procedural black / violet fire)
const AMA_VS = /* glsl */`
attribute float aSeed; uniform float uT; uniform float uGrow; varying vec2 vUv; varying float vSeed;
void main(){ vUv=uv; vSeed=aSeed; vec3 p=position;
  float grow = clamp(uGrow*1.6 - aSeed*0.6, 0.0, 1.0); p.y *= grow; p.xz *= mix(0.4,1.0,grow);
  float sway = sin(uT*5.0 + aSeed*31.0) * 0.12 + sin(uT*9.0 + aSeed*17.0)*0.05;
  p.x += sway * uv.y * position.y; p.z += cos(uT*4.0 + aSeed*13.0) * 0.08 * uv.y * position.y;
  gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.0); }`;
const AMA_FS = NOISE + /* glsl */`
uniform float uT; uniform float uFade; uniform vec3 uRimC; varying vec2 vUv; varying float vSeed;
void main(){
  float y = vUv.y, w = pow(max(0.0,1.0-y), 0.55)*0.5;
  float n = fbm(vec2(vUv.x*3.0 + vSeed*9.0, y*2.4 - uT*1.9 + vSeed*5.0));
  float n2 = fbm(vec2(vUv.x*7.0 - vSeed*3.0, y*5.0 - uT*3.2));
  float e = abs(vUv.x-0.5)/max(w,0.02);
  float flame = smoothstep(1.05, 0.45, e + (n-0.5)*1.0 + y*0.55 + (n2-0.5)*0.35);
  float rim = smoothstep(0.0, 0.34, flame) * (1.0 - smoothstep(0.34, 0.7, flame));
  vec3 col = mix(vec3(0.004,0.0,0.01), uRimC*(1.7+n2*1.6), rim);
  float a = flame * uFade * smoothstep(0.0,0.06,y);
  gl_FragColor = vec4(col*a, a);
}`;
export function amaterasuMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, fog: false,
    uniforms: { uT: T, uGrow: { value: 1 }, uFade: { value: 1 }, uRimC: { value: C(0x9b3dff, 1.0) } },
    vertexShader: AMA_VS, fragmentShader: AMA_FS,
  });
}
/** crossed flame cards scattered over a disc or along a line (aSeed drives phase, height & growth delay) */
export function flameCards(o: { n: number; disc?: number; line?: THREE.Vector3; h: [number, number]; w: [number, number] }) {
  const pos: number[] = [], uv: number[] = [], seed: number[] = [], idx: number[] = [];
  let v = 0;
  for (let i = 0; i < o.n; i++) {
    const s = Math.random(), a = Math.random() * Math.PI * 2;
    let cx = 0, cy = 0, cz = 0;
    if (o.disc) { const r = Math.sqrt(Math.random()) * o.disc; cx = Math.cos(a) * r; cz = Math.sin(a) * r; }
    if (o.line) { const k = (i + Math.random() * 0.8) / o.n; cx = o.line.x * k; cy = o.line.y * k; cz = o.line.z * k; }
    const h = o.h[0] + Math.random() * (o.h[1] - o.h[0]), w = o.w[0] + Math.random() * (o.w[1] - o.w[0]);
    for (let c = 0; c < 2; c++) {
      const ang = a + c * Math.PI / 2, dx = Math.cos(ang) * w * 0.5, dz = Math.sin(ang) * w * 0.5;
      pos.push(cx - dx, cy, cz - dz, cx + dx, cy, cz + dz, cx + dx, cy + h, cz + dz, cx - dx, cy + h, cz - dz);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1); seed.push(s, s, s, s);
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  g.setIndex(idx);
  return g;
}

// ------------------------------------------------------------------ Chidori lightning sheet (blade / arrow / bolt skin)
export function chidoriMat(color = 0xd8c8ff, core = 0xffffff) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uT: T, uC: { value: C(color, 2.2) }, uCore: { value: C(core, 3.4) }, uFade: { value: 1 }, uLen: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT; uniform vec3 uC; uniform vec3 uCore; uniform float uFade; uniform float uLen; varying vec2 vUv;
      void main(){
        float x = vUv.x*uLen, tick = floor(uT*28.0);
        float arcs = 0.0;
        for(int i=0;i<3;i++){ float fi=float(i);
          float j = (vn(vec2(x*3.2+fi*7.0, tick+fi*3.0)) - 0.5) * 0.9 + (vn(vec2(x*11.0, tick*1.7+fi)) - 0.5)*0.25;
          float d = abs(vUv.y - 0.5 - j*(0.5+0.4*fi));
          arcs += smoothstep(0.05+0.02*fi, 0.0, d) * (1.0 - fi*0.28); }
        float core = smoothstep(0.12, 0.0, abs(vUv.y-0.5));
        float edge = smoothstep(0.0,0.08,vUv.x) * smoothstep(1.0,0.9,vUv.x);
        vec3 c = uC*arcs + uCore*core*0.8;
        gl_FragColor = vec4(c*edge*uFade, 1.0);
      }`,
  });
}

// ------------------------------------------------------------------ DOUBLE-HELIX TRAIL MESH
/**
 * Three tube strands (gold · violet · ink-black) spiralling around a Bezier axis.
 * Geometry is static; the axis, radius envelope, phase, head and tail are uniforms, so a running trail costs one
 * draw call and zero per-frame CPU geometry work.
 */
export class HelixTrail {
  readonly mesh: THREE.Mesh; readonly mat: THREE.ShaderMaterial;
  constructor(o: { segments?: number; radial?: number; tube?: number } = {}) {
    const seg = o.segments ?? 120, rad = o.radial ?? 6, tube = o.tube ?? 0.34;
    const pos: number[] = [], aT: number[] = [], aA: number[] = [], aS: number[] = [], idx: number[] = [];
    for (let s = 0; s < 3; s++) for (let i = 0; i <= seg; i++) for (let r = 0; r <= rad; r++) {
      pos.push(0, 0, 0); aT.push(i / seg); aA.push(r / rad * Math.PI * 2); aS.push(s);
    }
    const ring = rad + 1, strand = (seg + 1) * ring;
    for (let s = 0; s < 3; s++) for (let i = 0; i < seg; i++) for (let r = 0; r < rad; r++) {
      const a = s * strand + i * ring + r, b = a + ring;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 1));
    g.setAttribute('aA', new THREE.Float32BufferAttribute(aA, 1));
    g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uT: T, uP0: { value: new THREE.Vector3() }, uP1: { value: new THREE.Vector3() }, uP2: { value: new THREE.Vector3() },
        uHead: { value: 0 }, uTail: { value: 0.35 }, uTurns: { value: 5 }, uPhase: { value: 0 }, uR0: { value: 4 }, uR1: { value: 1.2 }, uTube: { value: tube },
        uFade: { value: 1 }, uCG: { value: C(GOLD, 1) }, uCV: { value: C(VIOLET, 1) },
      },
      vertexShader: /* glsl */`
        attribute float aT; attribute float aA; attribute float aS;
        uniform vec3 uP0, uP1, uP2; uniform float uHead, uTail, uTurns, uPhase, uR0, uR1, uTube, uT;
        varying float vT; varying float vS; varying float vRim;
        vec3 bez(float t){ float i=1.0-t; return i*i*uP0 + 2.0*i*t*uP1 + t*t*uP2; }
        vec3 dbez(float t){ return normalize(2.0*(1.0-t)*(uP1-uP0) + 2.0*t*(uP2-uP1)); }
        void main(){
          float lead = aS > 1.5 ? 0.035 : 0.0;
          float head = min(1.0, uHead + lead);
          float t = mix(max(0.0, head - uTail), head, aT);
          vec3 c = bez(t), d = dbez(t);
          vec3 up = abs(d.y) > 0.95 ? vec3(1.0,0.0,0.0) : vec3(0.0,1.0,0.0);
          vec3 n = normalize(cross(d, up)), b = cross(d, n);
          float R = mix(uR0, uR1, smoothstep(0.0, 0.45, t));
          float ph = t*uTurns*6.2831853 + uPhase + aS*2.0943951;
          vec3 off = (cos(ph)*n + sin(ph)*b) * R;
          float taper = smoothstep(0.0, 0.12, aT);
          float r = uTube * (0.25 + 0.75*taper) * (0.85 + 0.15*sin(aT*40.0 - uT*20.0));
          vec3 ra = cos(aA)*n + sin(aA)*b;
          vec3 p = c + off + ra * r;
          vT = aT; vS = aS; vRim = 0.5 + 0.5*cos(aA);
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
        }`,
      fragmentShader: NOISE + /* glsl */`
        uniform vec3 uCG, uCV; uniform float uFade, uT; varying float vT; varying float vS; varying float vRim;
        void main(){
          float hot = smoothstep(0.55, 1.0, vT);
          float fl = 0.75 + 0.5*vn(vec2(vT*30.0 - uT*25.0, vS*9.0));
          vec3 c; float a = vT*vT;
          if (vS < 0.5)      c = mix(uCG*1.2, vec3(3.0,2.7,1.8), hot) * fl;
          else if (vS < 1.5) c = mix(uCV*1.3, vec3(2.8,2.0,3.6), hot) * fl;
          else               { c = mix(vec3(0.01,0.0,0.02), uCV*0.9*fl, smoothstep(0.55,1.0,vRim)*0.8 + hot*0.4); a = min(1.0, a*1.4 + 0.15*step(0.01,vT)); }
          a *= uFade * smoothstep(0.0,0.05,vT);
          gl_FragColor = vec4(c*a, a);
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  setPath(a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3) { const u = this.mat.uniforms; u.uP0.value.copy(a); u.uP1.value.copy(c); u.uP2.value.copy(b); }
  /** world position of strand `s` at curve parameter t — keeps projectiles glued to their strand heads */
  at(t: number, s: number, out = new THREE.Vector3()) {
    const u = this.mat.uniforms, p0 = u.uP0.value as THREE.Vector3, p1 = u.uP1.value as THREE.Vector3, p2 = u.uP2.value as THREE.Vector3;
    const i = 1 - t, c = new THREE.Vector3().addScaledVector(p0, i * i).addScaledVector(p1, 2 * i * t).addScaledVector(p2, t * t);
    const d = new THREE.Vector3().addScaledVector(p1.clone().sub(p0), 2 * i).addScaledVector(p2.clone().sub(p1), 2 * t).normalize();
    const up = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const n = new THREE.Vector3().crossVectors(d, up).normalize(), b = new THREE.Vector3().crossVectors(d, n);
    const R = THREE.MathUtils.lerp(u.uR0.value, u.uR1.value, THREE.MathUtils.smoothstep(t, 0, 0.45));
    const ph = t * u.uTurns.value * Math.PI * 2 + u.uPhase.value + s * 2.0943951;
    return out.copy(c).addScaledVector(n, Math.cos(ph) * R).addScaledVector(b, Math.sin(ph) * R);
  }
}

// ------------------------------------------------------------------ Taiji family
/** flat yin-yang seal laid on the ground (uv space, gold/violet, rotating, with bloom-hot rim) */
export function taijiDiscMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uT: T, uA: { value: 1 }, uRot: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA, uRot; varying vec2 vUv;
      void main(){
        vec2 p = (vUv-0.5)*2.0; float cs=cos(uRot), sn=sin(uRot); p = mat2(cs,-sn,sn,cs)*p; float r=length(p);
        if (r>1.0) discard;
        float half_ = step(0.0,p.x);
        float topC = step(length(p-vec2(0.0,0.5)),0.5), botC = step(length(p-vec2(0.0,-0.5)),0.5);
        float v = half_; v = mix(v,1.0,topC); v = mix(v,0.0,botC);
        v = mix(v,0.0,step(length(p-vec2(0.0,0.5)),0.13)); v = mix(v,1.0,step(length(p-vec2(0.0,-0.5)),0.13));
        float ring = smoothstep(0.90,0.94,r)*(1.0-smoothstep(0.97,1.0,r));
        float rune = step(0.5, fract(atan(p.y,p.x)*4.0/6.2831853*6.0 + uT*0.4)) * smoothstep(0.78,0.82,r)*(1.0-smoothstep(0.88,0.9,r));
        vec3 g = vec3(2.4,1.5,0.35), pu = vec3(1.2,0.5,2.8);
        vec3 c = mix(pu, g, v) * (0.55 + 0.45*fbm(p*4.0+uT));
        c += vec3(2.0,1.8,2.4)*ring + rune*vec3(1.4,1.1,1.8);
        float edge = smoothstep(1.0,0.96,r);
        gl_FragColor = vec4(c*edge*uA, 1.0);
      }`,
  });
}
/** hemispherical split sphere with an S-curve boundary: the Yin-Yang fireball */
export function taijiSphereMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uT: T, uA: { value: 1 } },
    vertexShader: VS_STD,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        float f = pow(1.0-abs(dot(normalize(vN),normalize(vV))), 1.6);
        vec3 q = normalize(vP);
        float s = q.x + 0.42*sin(q.y*3.4 + uT*3.0) + 0.18*sin(q.z*5.0 - uT*2.0);
        float n = fbm(q.xy*5.0 + q.z*3.0 + vec2(0.0,-uT*2.0));
        vec3 g = vec3(3.0,1.9,0.5), pu = vec3(1.6,0.6,3.6);
        vec3 c = mix(pu, g, smoothstep(-0.06,0.06,s));
        float seam = 1.0 - smoothstep(0.0,0.10,abs(s));
        c = c*(0.5+0.9*n+f*1.4) + vec3(3.0,2.6,3.2)*seam*0.8;
        gl_FragColor = vec4(c*uA, 1.0);
      }`,
  });
}
/** expanding bicolour shock shell: one side of the blast axis is gold, the other violet, with a torn noisy edge */
export function dualShellMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uT: T, uA: { value: 1 }, uAxis: { value: new THREE.Vector3(1, 0, 0) }, uCenter: { value: new THREE.Vector3() } },
    vertexShader: VS_STD,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA; uniform vec3 uAxis; uniform vec3 uCenter; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){
        float f = pow(1.0-abs(dot(normalize(vN),normalize(vV))), 1.7);
        float side = dot(normalize(vW-uCenter), uAxis) + 0.2*(fbm(vW.xz*0.12+uT)-0.5);
        float n = fbm(vW.xz*0.35 + vW.y*0.2 + vec2(uT*1.5, 0.0));
        float tear = step(0.2 + (1.0-uA)*0.6, n + f*0.5);
        vec3 c = mix(vec3(1.5,0.55,3.2), vec3(3.0,1.8,0.45), smoothstep(-0.08,0.08,side));
        c += vec3(2.0)*smoothstep(0.02,0.0,abs(side))*0.7;
        gl_FragColor = vec4(c*(0.4+2.2*f)*tear*uA, 1.0);
      }`,
  });
}

// ------------------------------------------------------------------ Cloud deck with a hole where the colossus punched through
export function cloudMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uT: T, uA: { value: 0 }, uHole: { value: new THREE.Vector4(0, 0, 0, 0) }, uGlow: { value: C(0xffa850, 1) } },
    vertexShader: VS_STD,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA; uniform vec4 uHole; uniform vec3 uGlow; varying vec3 vW;
      void main(){
        vec2 p = vW.xz*0.018;
        float n = fbm(p + vec2(uT*0.05, 0.0)) * 0.7 + fbm(p*2.3 - vec2(0.0,uT*0.08)) * 0.45;
        float d = length(vW.xz - uHole.xz);
        float hole = smoothstep(uHole.w*0.7, uHole.w*1.5 + n*18.0, d);
        float rimCut = 1.0 - smoothstep(110.0, 150.0, length(vW.xz));
        float a = smoothstep(0.38, 0.85, n) * hole * rimCut * uA;
        vec3 c = mix(vec3(0.62,0.66,0.78), vec3(1.0,0.98,0.95), n) + uGlow*(1.0-hole)*1.6;
        gl_FragColor = vec4(c*a, a);
      }`,
  });
}

// ------------------------------------------------------------------ Ground fissure ("khe vực")
export function chasmMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uT: T, uOpen: { value: 0 }, uFade: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uOpen, uFade; varying vec2 vUv;
      void main(){
        float x = vUv.x*2.0-1.0, len = vUv.y;
        float wob = (fbm(vec2(len*9.0, 1.7))-0.5)*0.55;
        float half_ = uOpen * (0.18 + 0.82*smoothstep(0.0,0.12,len)*smoothstep(1.0,0.82,len));
        float d = abs(x + wob) / max(half_, 0.001);
        float jag = (fbm(vec2(len*40.0, x*6.0))-0.5)*0.35;
        float inside = 1.0 - smoothstep(0.88, 1.0, d + jag);
        float rim = smoothstep(0.55, 0.92, d + jag) * inside;
        vec3 lava = mix(vec3(2.6,1.2,0.25), vec3(1.7,0.5,3.0), 0.5+0.5*sin(len*18.0 - uT*6.0));
        vec3 c = mix(vec3(0.0,0.0,0.01), lava*(0.7+0.6*fbm(vec2(len*14.0,uT*2.0))), rim);
        gl_FragColor = vec4(c*inside*uFade, inside*uFade);
      }`,
  });
}

/** one-line disposal helper for scene objects we own */
export function disposeTree(o: THREE.Object3D, keep: Set<THREE.BufferGeometry> = new Set()) {
  o.removeFromParent();
  o.traverse(c => {
    const m = c as THREE.Mesh;
    if (!m.isMesh && !(c as THREE.Points).isPoints) return;
    if (m.geometry && !keep.has(m.geometry)) m.geometry.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat?.dispose();
  });
}

export const timeUniform = () => T;
