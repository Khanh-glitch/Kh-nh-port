import * as THREE from 'three';
import { NOISE, VS_STD, timeUniform } from '../../vfx/comboShaders';

/**
 * LIÊN HỢP · THÁI CỰC LỤC ĐẠO — custom shader kit (Noruta × Saseke).
 * Every shader is a pure function of the shared FX clock + a few uniforms, so hit-stop / slow-mo stay coherent
 * and nothing allocates per frame. Stylised "3D pixel" look: world-space pixel snapping, 3–4 step colour bands,
 * flat (derivative) normals and chunky voronoi cracks.
 *   groundMat    Đại Đồ Hình Thái Cực Lục Đạo (yin-yang, rune rings, reveal wipe, tear-open pit)
 *   rockMat      instanced faceted rocks, toon-lit, Dương/Âm rim, white-hot seam when the Moon is cleaved
 *   fillerMat    dark cracked hemisphere that makes the Moon solid; capMat its glowing cut face
 *   eclipseMat   thiên thực sky dome whose black sun always sits behind the Moon
 *   coreMat/discMat   gravity core (black sphere) + accretion disc
 *   runeRingMat  Lục Đạo glyph rings
 *   fireMat      gold fire cards (Dương) — the violet-black twin is the stock Amaterasu material
 *   bladeMat/plasmaMat/windMat   Rasenshuriken fans, core and wind rings
 *   crystalMat   Susanoo crystal (faceted, translucent)
 *   novaMat      bi-colour supernova body / dome
 */
export const YANG = 0xffa21f, YANG_HOT = 0xfff0a0, YANG_RED = 0xff4a10, YIN = 0x8a4dff, YIN_HOT = 0xe6d2ff, INK = 0x07030d;
const C = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const T = () => timeUniform();
const premult = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation } as const;

const GLYPH = /* glsl */`
float glyph(vec2 uv, float id){
  float h = h21(vec2(id, 3.7)), h2 = h21(vec2(id, 9.1)), v = 0.0;
  v += step(abs(uv.x-0.5), 0.10) * step(0.10, uv.y) * step(uv.y, 0.90) * step(0.30, h);
  v += step(abs(uv.y-mix(0.28,0.72,h2)), 0.09) * step(0.14, uv.x) * step(uv.x, 0.86) * step(0.45, h2);
  v += step(length(uv-vec2(0.5, 0.2+0.6*h2)), 0.15) * step(0.62, h);
  float sl = h > 0.5 ? 1.0 : -1.0;
  v += step(abs((uv.x-0.5)-(uv.y-0.5)*sl), 0.10) * step(0.22, abs(uv.y-0.5)) * step(0.70, h2*0.5+h*0.6);
  return clamp(v, 0.0, 1.0);
}`;
const VOR = /* glsl */`
float vor(vec2 p, out float edge){
  vec2 n = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 g = vec2(float(i),float(j)); vec2 o = vec2(h21(n+g), h21(n+g+57.3)); vec2 r = g+o-f; float d = dot(r,r);
    if(d<d1){ d2=d1; d1=d; } else if(d<d2){ d2=d; }
  }
  edge = sqrt(d2)-sqrt(d1); return sqrt(d1);
}`;

// ------------------------------------------------------------------ Đại Đồ Hình Thái Cực Lục Đạo
export function groundMat(radius: number, yang: THREE.Vector2) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uT: T(), uR: { value: radius }, uAx: { value: yang.clone().normalize() }, uReveal: { value: 0 }, uSpin: { value: 0 }, uA: { value: 1 }, uTear: { value: 0 }, uHeat: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: NOISE + GLYPH + VOR + /* glsl */`
      uniform float uT, uR, uReveal, uSpin, uA, uTear, uHeat; uniform vec2 uAx; varying vec3 vP;
      void main(){
        float R = uR, px = 0.36;
        vec2 pp = (floor(vP.xz/px)+0.5)*px;
        float r = length(pp);
        float rv = uReveal * R * 1.42;
        if (r > rv || r > R*1.40) discard;
        float cs = cos(uSpin), sn = sin(uSpin);
        vec2 w = vec2(cs*pp.x - sn*pp.y, sn*pp.x + cs*pp.y);
        vec2 e1 = uAx, e2 = vec2(-uAx.y, uAx.x);
        vec2 q = vec2(-dot(w, e1), dot(w, e2));           // q.x < 0  ->  Dương side (towards Noruta)
        float up = length(q - vec2(0.0, R*0.5)), dn = length(q + vec2(0.0, R*0.5));
        float yang = step(q.x, 0.0);
        yang = mix(yang, 1.0, step(up, R*0.5)); yang = mix(yang, 0.0, step(dn, R*0.5));
        float dotUp = step(up, R*0.12), dotDn = step(dn, R*0.12);
        yang = mix(yang, 0.0, dotUp); yang = mix(yang, 1.0, dotDn);
        float inD = step(r, R);
        float bUp = (q.y > 0.0 && q.x > 0.0) ? abs(up - R*0.5) : 99.0;
        float bDn = (q.y < 0.0 && q.x < 0.0) ? abs(dn - R*0.5) : 99.0;
        float bd = min(bUp, bDn);
        // Dương Độn : banded rising fire
        float nf = fbm(pp*0.30 + vec2(0.0, -uT*1.1)), nf2 = fbm(pp*0.7 + vec2(uT*0.6, -uT*2.0));
        float lf = band(nf*0.85 + 0.22*sin(r*0.55 - uT*2.6) + nf2*0.25 + uHeat*0.12, 4.0);
        vec3 fire = lf < 0.2 ? vec3(0.62,0.12,0.02) : lf < 0.5 ? vec3(1.0,0.40,0.04) : lf < 0.8 ? vec3(1.0,0.70,0.16) : vec3(1.0,0.95,0.62);
        // Âm Độn : black violet flame + Rinnegan lightning
        float ni = fbm(pp*0.42 + vec2(uT*0.8, uT*0.3)), ni2 = fbm(pp*0.9 - vec2(uT*1.4, 0.0));
        float li = band(ni*0.9 + ni2*0.25, 4.0);
        vec3 ink = li < 0.2 ? vec3(0.012,0.0,0.028) : li < 0.5 ? vec3(0.07,0.02,0.15) : li < 0.8 ? vec3(0.20,0.08,0.42) : vec3(0.48,0.26,0.98);
        float tick = floor(uT*13.0);
        float arc = step(abs(vn(pp*0.85 + tick*7.7) - 0.5), 0.016) * step(0.5, vn(pp*0.18 + floor(uT*2.5)));
        ink += vec3(1.1,0.9,1.9) * arc * (1.0-yang);
        vec3 col = mix(ink, fire, yang);
        col += mix(vec3(1.0,0.8,0.4), vec3(0.8,0.5,2.0), 1.0-yang) * (dotUp+dotDn) * 0.35;
        float edge = 1.0 - smoothstep(0.0, 0.62, bd);
        col = mix(col, vec3(2.2,1.9,2.4), edge*0.85*inD);
        // rune rings (Lục Đạo): glyph band + tick ring + six path nodes
        float ang = atan(q.y, q.x), ta = ang/6.2831853 + 0.5;
        float glyphBand = step(R*1.04, r) * step(r, R*1.15);
        vec2 gc = vec2(ta*72.0, (r-R*1.04)/(R*0.11)); float gid = floor(gc.x);
        float gl = glyph(fract(gc), gid) * glyphBand;
        float tickBand = step(R*1.21, r) * step(r, R*1.27) * step(fract(ta*48.0 + uT*0.05), 0.22);
        float rl = clamp(step(abs(r-R), 0.20) + step(abs(r-R*1.17), 0.12) + step(abs(r-R*1.30), 0.18), 0.0, 1.0);
        vec3 runeC = mix(vec3(1.9,1.4,0.5), vec3(1.2,0.8,2.6), step(0.0, q.x));
        float node = 0.0;
        for(int k=0;k<6;k++){ float a = float(k)*1.0471976 + uT*0.12; vec2 c = vec2(cos(a), sin(a))*R*1.17; node += step(length(q - c), R*0.045); }
        float ringMask = clamp(gl + tickBand + rl, 0.0, 1.0);
        col = mix(col, runeC*(0.9+0.4*sin(uT*3.0+r)), ringMask * (1.0 - inD) + rl*inD*0.5);
        col += runeC * node * 1.3;
        float alpha = inD > 0.5 ? 0.96 : clamp(ringMask + node, 0.0, 1.0) * 0.9;
        if (r > R*1.01 && r < R*1.30 && alpha < 0.05) alpha = 0.0;
        // reveal front
        float front = smoothstep(2.4, 0.0, rv - r);
        col += mix(vec3(2.0,1.6,0.8), vec3(1.4,0.9,2.6), 1.0-yang) * front * 1.2;
        alpha = max(alpha, front*0.9);
        // tear: the ground bursts open into a dark pit with glowing fault lines
        float tr = uTear * R * 1.12;
        float ve; float vd = vor(pp*0.27, ve);
        float fault = 1.0 - smoothstep(0.0, 0.085, ve);
        vec3 glowC = mix(vec3(0.7,0.25,1.6), vec3(2.2,0.95,0.2), clamp(0.5 + 0.5*sin(vd*9.0 - uT*4.0), 0.0, 1.0));
        float pit = smoothstep(tr+1.2, tr-1.2, r) * step(0.001, uTear);
        vec3 pitC = vec3(0.012,0.006,0.02) + glowC * fault * (0.9 + 0.5*sin(uT*7.0 + vd*20.0));
        col = mix(col, pitC, pit*0.94);
        float lead = step(0.001,uTear) * step(r, tr + 3.5) * step(tr - 1.0, r) * fault;
        col += glowC*lead*1.3;
        alpha = max(alpha, pit * 0.98);
        gl_FragColor = vec4(col * uA, alpha * uA);
      }`,
  });
}

// ------------------------------------------------------------------ rocks
export function rockMat() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false,
    uniforms: {
      uT: T(), uSun: { value: new THREE.Vector3(-0.4, 0.8, -0.45).normalize() }, uGlow: { value: 0.5 }, uCore: { value: new THREE.Vector3() }, uCoreGlow: { value: 0 }, uMoonR: { value: 9 },
      uSeamP: { value: new THREE.Vector3() }, uSeamN: { value: new THREE.Vector3(1, 0, 0) }, uSeamW: { value: 0.0001 }, uSeamA: { value: 0 }, uFade: { value: 1 },
    },
    vertexShader: /* glsl */`
      attribute vec2 aInfo; varying vec3 vW; varying vec3 vC; varying vec2 vI;
      void main(){
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = wp.xyz; vI = aInfo;
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #else
          vC = vec3(0.4);
        #endif
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uGlow, uCoreGlow, uMoonR, uSeamW, uSeamA, uFade; uniform vec3 uSun, uCore, uSeamP, uSeamN;
      varying vec3 vW; varying vec3 vC; varying vec2 vI;
      void main(){
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); vec3 V = normalize(cameraPosition - vW);
        if (dot(n, V) < 0.0) n = -n;
        float ndl = dot(n, uSun)*0.5 + 0.5;
        float lv = floor(ndl*3.0 + vI.y*0.7)/3.0;
        vec3 base = vC * (0.30 + 0.80*lv);
        float fres = pow(1.0 - max(dot(n, V), 0.0), 2.2);
        vec3 side = mix(vec3(1.0,0.52,0.10), vec3(0.62,0.30,1.0), vI.x);
        float vein = step(0.84, vn(vW.xy*1.1 + vW.z*0.8 + vI.y*9.0));
        vec3 col = base + side * (fres*1.25 + vein*0.8) * uGlow;
        float cd = length(vW - uCore);
        col += side * uCoreGlow * smoothstep(uMoonR*1.5, uMoonR*0.3, cd) * 0.55;
        float sd = abs(dot(vW - uSeamP, uSeamN));
        col += vec3(3.2,2.8,2.4) * smoothstep(uSeamW, 0.0, sd) * uSeamA;
        gl_FragColor = vec4(col * uFade, 1.0);
      }`,
  });
}
export function fillerMat(side: number, axis: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false,
    uniforms: { uT: T(), uSide: { value: side }, uAxis: { value: axis.clone() }, uGlow: { value: 0.4 }, uSeamA: { value: 0 }, uFade: { value: 1 } },
    vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vP = position; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + VOR + /* glsl */`
      uniform float uT, uSide, uGlow, uSeamA, uFade; uniform vec3 uAxis; varying vec3 vP; varying vec3 vN; varying vec3 vW;
      void main(){
        float sd = dot(vP, uAxis) * uSide;
        if (sd < 0.0) discard;
        float e; vec2 uv = vP.xy*0.5 + vP.zx*0.31; float vd = vor(floor(uv*3.0)/3.0, e);
        float fault = 1.0 - smoothstep(0.0, 0.10, e);
        vec3 gc = mix(vec3(0.8,0.3,1.7), vec3(2.2,0.95,0.2), 0.5 + 0.5*sin(vd*7.0 - uT*2.0));
        vec3 rock = vec3(0.09,0.07,0.11) + vec3(0.05)*floor(fbm(uv)*3.0)/3.0;
        vec3 col = rock + gc * fault * uGlow * 1.4;
        float cap = step(abs(sd), 0.10*(1.0+uSeamA));
        col = mix(col, vec3(3.0,2.6,2.2), clamp(cap*uSeamA, 0.0, 1.0));
        gl_FragColor = vec4(col * uFade, 1.0);
      }`,
  });
}
/** glowing cut face of each Moon half */
export function capMat(side: number) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: T(), uA: { value: 0 }, uC: { value: C(side > 0 ? YIN : YANG, 1.6) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA; uniform vec3 uC; varying vec2 vUv;
      void main(){
        vec2 p = (vUv-0.5)*2.0; float r = length(p); if (r > 1.0) discard;
        float n = fbm(floor(p*14.0)/14.0*3.0 + uT*1.5);
        float hot = smoothstep(0.9, 0.0, r);
        vec3 c = mix(uC, vec3(3.2,2.9,2.6), hot*hot + n*0.3) * (0.5 + n);
        gl_FragColor = vec4(c * uA, 1.0);
      }`,
  });
}

// ------------------------------------------------------------------ eclipse sky
export function eclipseMat() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    uniforms: { uT: T(), uSun: { value: new THREE.Vector3(0, 1, 0) }, uAx: { value: new THREE.Vector3(1, 0, 0) }, uA: { value: 0 }, uDisc: { value: 0.30 }, uPulse: { value: 0 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA, uDisc, uPulse; uniform vec3 uSun, uAx; varying vec3 vW;
      void main(){
        vec3 d = normalize(vW - cameraPosition);
        if (d.y < -0.02) discard;
        float hz = smoothstep(-0.02, 0.10, d.y);
        float cs = dot(d, uSun), ang = acos(clamp(cs, -1.0, 1.0));
        float yq = floor(clamp(d.y, 0.0, 1.0)*14.0)/14.0;
        vec3 sky = mix(vec3(0.20,0.05,0.10), vec3(0.025,0.01,0.07), smoothstep(0.0, 0.5, yq));
        sky = mix(sky, vec3(0.005,0.0,0.015), smoothstep(0.35, 0.9, yq));
        float st = h21(floor(d.xz/(abs(d.y)+0.2)*90.0));
        sky += vec3(0.9,0.8,1.0) * step(0.9965, st) * smoothstep(0.1, 0.5, d.y);
        vec3 t1 = normalize(cross(uSun, vec3(0.0,1.0,0.001))), t2 = cross(uSun, t1);
        vec3 pr = d - uSun*cs; float pa = atan(dot(pr, t2), dot(pr, t1));
        float streak = fbm(vec2(pa*3.0, ang*8.0 - uT*0.6));
        float k = (ang - uDisc) / 0.55;
        float corona = smoothstep(1.0, 0.0, k) * step(0.0, k) * (0.55 + streak*0.9);
        float ring = smoothstep(0.035, 0.0, abs(ang - uDisc - 0.012)) * 1.6;
        float cb = floor((corona + ring) * 4.0) / 4.0;
        float ySide = smoothstep(-0.12, 0.12, dot(pr, uAx) + (fbm(vec2(pa*2.0, uT*0.2))-0.5)*0.05);
        vec3 cc = mix(vec3(0.75,0.35,1.7), vec3(2.2,1.2,0.3), ySide);
        vec3 col = sky + cc * cb * (1.0 + uPulse*1.5);
        float discEdge = smoothstep(uDisc, uDisc+0.01, ang);
        col = mix(vec3(0.0), col, discEdge);
        gl_FragColor = vec4(col, uA * hz);
      }`,
  });
}

// ------------------------------------------------------------------ gravity core + accretion
export function coreMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.FrontSide, ...premult,
    uniforms: { uT: T(), uA: { value: 1 }, uHot: { value: 0 }, uViolet: { value: 1 } },
    vertexShader: VS_STD,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA, uHot, uViolet; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        float sw = fbm(vec2(atan(vP.z, vP.x)*2.0 + vP.y*3.0 + uT*3.0, vP.y*4.0 - uT));
        float b = band(f*0.8 + sw*0.35, 4.0);
        vec3 rim = mix(vec3(2.4,1.3,0.3), vec3(1.3,0.6,3.0), uViolet*step(0.0, sin(atan(vP.z, vP.x) + uT*2.0)));
        vec3 c = mix(vec3(0.0,0.0,0.01), rim * (0.6 + b*1.5 + uHot*1.5), smoothstep(0.35, 1.0, f));
        gl_FragColor = vec4(c * uA, uA);
      }`,
  });
}
export function discMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uT: T(), uA: { value: 1 } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA; varying vec3 vP;
      void main(){
        float r = length(vP.xy), a = atan(vP.y, vP.x);
        float rr = clamp((r - 1.0)/3.4, 0.0, 1.0);
        float sp = a + log(r+0.3)*3.2 - uT*(6.0 - rr*4.0);
        float n = fbm(vec2(sp*2.2, r*2.0));
        float bandv = floor((0.55*(1.0-rr) + n*0.7)*4.0)/3.0;
        float side = 0.5 + 0.5*sin(a + uT*1.5);
        vec3 c = mix(vec3(2.4,1.2,0.25), vec3(1.2,0.55,3.0), step(0.5, side));
        c = mix(c, vec3(3.2,3.0,2.8), (1.0-rr)*(1.0-rr)*0.8);
        float alpha = smoothstep(0.0, 0.15, rr) * (1.0 - smoothstep(0.7, 1.0, rr)) * clamp(bandv, 0.0, 1.0);
        gl_FragColor = vec4(c * alpha * uA, 1.0);
      }`,
  });
}

// ------------------------------------------------------------------ rune ring
export function runeRingMat(color: number) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uT: T(), uA: { value: 0 }, uC: { value: C(color, 1.8) }, uIn: { value: 1 }, uOut: { value: 2 }, uCells: { value: 64 } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: NOISE + GLYPH + /* glsl */`
      uniform float uT, uA, uIn, uOut, uCells; uniform vec3 uC; varying vec3 vP;
      void main(){
        float r = length(vP.xy), a = atan(vP.y, vP.x), k = (r-uIn)/(uOut-uIn);
        float ta = a/6.2831853 + 0.5;
        float gx = ta*uCells; float id = floor(gx);
        float g = glyph(vec2(fract(gx), clamp(k, 0.0, 1.0)), id) * step(0.14, k) * step(k, 0.86);
        float edge = step(k, 0.07) + step(0.93, k);
        float tick = step(fract(ta*uCells*2.0), 0.12) * step(0.86, k);
        float pulse = 0.7 + 0.3*sin(uT*4.0 + ta*30.0);
        gl_FragColor = vec4(uC * (g + edge*0.9 + tick) * pulse * uA, 1.0);
      }`,
  });
}

// ------------------------------------------------------------------ Dương fire cards (gold twin of Amaterasu)
export function fireMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, ...premult,
    uniforms: { uT: T(), uGrow: { value: 1 }, uFade: { value: 1 } },
    vertexShader: /* glsl */`
      attribute float aSeed; uniform float uT; uniform float uGrow; varying vec2 vUv; varying float vSeed;
      void main(){ vUv = uv; vSeed = aSeed; vec3 p = position;
        float grow = clamp(uGrow*1.6 - aSeed*0.6, 0.0, 1.0); p.y *= grow; p.xz *= mix(0.4, 1.0, grow);
        p.x += sin(uT*6.0 + aSeed*31.0)*0.05*position.y;
        gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(p, 1.0); }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uFade; varying vec2 vUv; varying float vSeed;
      void main(){
        float y = vUv.y, w = pow(max(0.0, 1.0-y), 0.6)*0.5;
        float n = fbm(vec2(vUv.x*3.0 + vSeed*9.0, y*2.6 - uT*2.6 + vSeed*5.0));
        float e = abs(vUv.x-0.5)/max(w, 0.02);
        float flame = smoothstep(1.05, 0.4, e + (n-0.5)*1.1 + y*0.6);
        float b = band(flame*0.9 + (1.0-y)*0.25, 4.0);
        vec3 c = b < 0.3 ? vec3(0.9,0.18,0.02) : b < 0.6 ? vec3(1.0,0.5,0.06) : b < 0.9 ? vec3(1.0,0.82,0.3) : vec3(1.0,0.98,0.75);
        float a = flame * uFade * smoothstep(0.0, 0.05, y);
        gl_FragColor = vec4(c * a * 1.4, a);
      }`,
  });
}

// ------------------------------------------------------------------ Rasenshuriken
export function bladeMat(hot: number, mid: number, deep: number, seed = 0) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uT: T(), uA: { value: 1 }, uSeed: { value: seed }, uHot: { value: C(hot, 3.2) }, uMid: { value: C(mid, 2.6) }, uDeep: { value: C(deep, 1.8) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA, uSeed; uniform vec3 uHot, uMid, uDeep; varying vec2 vUv;
      void main(){
        float s = vUv.x, a = vUv.y;
        float streak = fbm(vec2(s*6.0 - uT*9.0, a*7.0 + uSeed));
        float lead = smoothstep(0.78, 1.0, a);
        float v = pow(a, 0.9)*0.75 + streak*0.55 + lead*0.7 + (1.0-s)*0.12;
        float b = band(v, 4.0);
        vec3 c = b < 0.3 ? uDeep : b < 0.62 ? uMid : uHot;
        float alpha = smoothstep(0.0, 0.5, a) * (1.0 - s*0.18) * smoothstep(0.0, 0.06, s);
        gl_FragColor = vec4(c * alpha * uA, 1.0);
      }`,
  });
}
export function plasmaMat(hot: number, rim: number) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending,
    uniforms: { uT: T(), uA: { value: 1 }, uHot: { value: C(hot, 2.6) }, uRim: { value: C(rim, 1.7) } },
    vertexShader: VS_STD,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA; uniform vec3 uHot, uRim; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
        float n = fbm(vec2(atan(vP.z, vP.x)*3.0 + uT*10.0, vP.y*4.0 - uT*4.0));
        float b = band(0.35 + f*0.55 + n*0.45, 4.0);
        vec3 c = mix(uRim, uHot, b) * (0.7 + 0.8*f);
        gl_FragColor = vec4(c * uA, 1.0);
      }`,
  });
}
/** wind ring (thin band) with streaking fire */
export function windMat(c0: number, c1: number) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uT: T(), uA: { value: 1 }, uC0: { value: C(c0, 1.8) }, uC1: { value: C(c1, 2.2) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA; uniform vec3 uC0, uC1; varying vec2 vUv;
      void main(){
        float n = fbm(vec2(vUv.x*24.0 - uT*14.0, vUv.y*3.0));
        float v = step(0.5, n) * smoothstep(0.0, 0.25, 1.0 - abs(vUv.y-0.5)*2.0);
        gl_FragColor = vec4(mix(uC0, uC1, n) * v * uA, 1.0);
      }`,
  });
}

// ------------------------------------------------------------------ Susanoo crystal
export function crystalMat(base: number, rim: number) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, ...premult,
    uniforms: { uT: T(), uA: { value: 1 }, uBase: { value: C(base, 1) }, uRim: { value: C(rim, 2.2) }, uSun: { value: new THREE.Vector3(-0.4, 0.8, -0.3).normalize() } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA; uniform vec3 uBase, uRim, uSun; varying vec3 vW;
      void main(){
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); vec3 V = normalize(cameraPosition - vW);
        if (dot(n, V) < 0.0) n = -n;
        float ndl = floor((dot(n, uSun)*0.5 + 0.5)*3.0)/3.0;
        float fres = pow(1.0 - max(dot(n, V), 0.0), 1.6);
        float scan = step(0.78, fract(vW.y*0.9 - uT*0.9)) * 0.35;
        float core = fbm(vW.xz*0.5 + vW.y*0.35 - uT*0.6);
        vec3 c = uBase*(0.35 + ndl*0.9) + uRim*(fres*0.95 + scan) + vec3(0.5,0.25,1.1)*floor(core*3.0)/3.0*0.35;
        float a = clamp(0.38 + fres*0.6 + ndl*0.2, 0.0, 0.95) * uA;
        gl_FragColor = vec4(c * a, a);
      }`,
  });
}

// ------------------------------------------------------------------ supernova body / dome
export function novaMat(solid: boolean) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending,
    uniforms: { uT: T(), uA: { value: 1 }, uAxis: { value: new THREE.Vector3(1, 0, 0) }, uCenter: { value: new THREE.Vector3() }, uTear: { value: 0 } },
    vertexShader: VS_STD,
    fragmentShader: NOISE + /* glsl */`
      uniform float uT, uA, uTear; uniform vec3 uAxis, uCenter; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vP;
      void main(){
        vec3 nn = normalize(vN);
        float f = pow(1.0 - abs(dot(nn, normalize(vV))), ${solid ? '1.4' : '1.8'});
        vec3 rd = normalize(vW - uCenter);
        float side = dot(rd, uAxis) + 0.22*(fbm(rd.xz*3.0 + rd.y*2.0 + uT*0.6)-0.5);
        float n = fbm(rd.xz*5.5 + rd.y*4.0 + vec2(uT*1.6, -uT*1.1));
        float n2 = fbm(rd.zy*9.0 - uT*2.2);
        float v = floor((n*0.7 + n2*0.35 + f*0.6)*4.0)/4.0;
        float tear = step(0.18 + uTear*0.7, n + f*0.45);
        vec3 gold = vec3(3.0,1.8,0.45), vio = vec3(1.5,0.55,3.4);
        vec3 c = mix(vio, gold, smoothstep(-0.07, 0.07, side));
        float black = step(side, 0.0) * step(0.62, n2) * (1.0 - f);
        c *= (0.8 + v*1.3 + f*1.0) * (1.0 - black*0.92);
        c += vec3(3.0,2.8,3.2) * smoothstep(0.045, 0.0, abs(side)) * 0.9;
        float al = ${solid ? '1.0' : 'tear'} * uA;
        gl_FragColor = vec4(c * al, 1.0);
      }`,
  });
}
