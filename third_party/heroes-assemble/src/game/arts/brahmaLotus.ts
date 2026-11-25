import * as THREE from 'three';
import { P, type ArtScene } from './director';
import { V, lerp, ease, easeOut } from './kit';
import { audio } from '../audio';
import type { BrahmaModel } from '../brahmaModel';

/**
 * BRAHMA · R — SÁNG THẾ TỨ DIỆN · "Khai Thiên Lập Địa" (Lotus of Cosmic Creation).
 *
 * Layers, each with one job:
 *   1. Pháp tướng   — aureole of 8 directions behind the four-faced Brahma; four horizon mandalas looking in from the four quarters.
 *   2. Mặt đất      — two counter-rotating Sanskrit rune rings (Gayatri + seven lokas) and a divine-geometry disc (petal ring, yantra, Om).
 *   3. Kiến trúc    — four fluted hexagonal Vedic pillars rise in Rig → Yajur → Sama → Atharva order; a light-line cage joins them.
 *   4. Chân ngôn    — three helical ribbons of golden verse spiral around the foe, then fold into the seed of creation.
 *   5. Liên hoa     — instanced, vertex-bent petals in four layers (outer → inner) with pod seeds and stamens, banded 3D-pixel shading.
 *   6. Khai thiên   — nested axis-mundi prisms + eight creation columns burst from the lotus heart, followed by physically
 *                     decelerating spherical shockwaves, petal shards and drifting pearl motes.
 * Damage budget, trigger, duration and finish beat are untouched (arts3.ts): only presentation lives here.
 */
const GOLD = 0xffc84a, PEARL = 0xfff3dc, ROSE = 0xf0689f, AMBER = 0xff9a1e, DEEP = 0x8a4a06;
const FONT = '"Noto Sans Devanagari","Nirmala UI","Mangal","Kohinoor Devanagari",serif';
const GAYATRI = 'ॐ भूर्भुवः स्वः तत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि धियो यो नः प्रचोदयात्';
const LOKAS = 'ॐ भूः ॐ भुवः ॐ स्वः ॐ महः ॐ जनः ॐ तपः ॐ सत्यम्';
const SCROLL = ['ॐ', 'ब्र', 'ह्म', 'सृ', 'ष्टि', 'ऋक्', 'यजुः', 'साम', 'अथर्व', 'सत्य'];

const col = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const sstep = THREE.MathUtils.smoothstep;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const BAND = /* glsl */`float band(float x,float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float bayer(vec2 p){ vec2 q=floor(mod(p,4.0)); return fract((q.x*0.25+q.y*0.5+q.x*q.y*0.0625)*1.7+0.07); }`;

// ================================================================================ procedural textures (cached)
type Textures = Map<string, THREE.Texture>;
const clusters = (t: string): string[] => {
  const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: object) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter;
  return Seg ? Array.from(new Seg('hi', { granularity: 'grapheme' }).segment(t), x => x.segment) : Array.from(t);
};
function canvasTex(texCache: Textures, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false): THREE.Texture {
  const hit = texCache.get(key); if (hit) return hit;
  let tex: THREE.Texture;
  if (typeof document === 'undefined') tex = new THREE.Texture();
  else {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d')!; draw(ctx);
    tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  }
  texCache.set(key, tex); return tex;
}
const glow = (c: CanvasRenderingContext2D, color: string, blur: number) => { c.shadowColor = color; c.shadowBlur = blur; };
function ringText(c: CanvasRenderingContext2D, text: string, cx: number, cy: number, r: number, size: number, repeat = 1, weight = 700) {
  const cs = clusters(text), n = cs.length * repeat;
  c.font = `${weight} ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    c.save(); c.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.rotate(a + Math.PI / 2); c.fillText(cs[i % cs.length], 0, 0); c.restore();
  }
}
const circle = (c: CanvasRenderingContext2D, cx: number, cy: number, r: number, w: number) => { c.lineWidth = w; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke(); };
function petal(c: CanvasRenderingContext2D, cx: number, cy: number, a: number, r0: number, r1: number, w: number) {
  c.save(); c.translate(cx, cy); c.rotate(a); c.beginPath(); c.moveTo(r0, 0);
  c.bezierCurveTo(r0 + (r1 - r0) * 0.3, -w, r0 + (r1 - r0) * 0.78, -w * 0.78, r1, 0);
  c.bezierCurveTo(r0 + (r1 - r0) * 0.78, w * 0.78, r0 + (r1 - r0) * 0.3, w, r0, 0); c.stroke(); c.restore();
}
function polygon(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, n: number, rot: number) {
  c.beginPath(); for (let i = 0; i <= n; i++) { const a = rot + (i / n) * Math.PI * 2; c[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } c.stroke();
}
/** ring of Sanskrit text: Gayatri mantra, seven lokas, bija seeds */
const texRunes = (tex: Textures) => canvasTex(tex, 'runes', 1024, 1024, c => {
  const O = 512; c.clearRect(0, 0, 1024, 1024);
  c.fillStyle = '#ffd36e'; c.strokeStyle = '#ffd36e'; glow(c, '#ff9a1e', 10);
  ringText(c, GAYATRI, O, O, 462, 40, 2); ringText(c, LOKAS, O, O, 396, 34, 2, 500);
  ringText(c, 'ह्रीं श्रीं क्लीं ऐं सौः ॐ ब्रह्मणे नमः', O, O, 322, 34, 1);
  c.fillStyle = '#fff3dc'; glow(c, '#ffd36e', 8);
  for (const [r, w] of [[505, 3], [494, 1.5], [430, 2.5], [362, 2], [348, 1.2], [290, 3]] as const) circle(c, O, O, r, w);
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; c.beginPath(); c.arc(O + Math.cos(a) * 430, O + Math.sin(a) * 430, i % 4 ? 2.2 : 5, 0, 7); c.fill(); }
});
/** divine geometry: lotus petal rings, yantra triangles, gates, Om */
const texGeometry = (tex: Textures) => canvasTex(tex, 'geometry', 1024, 1024, c => {
  const O = 512; c.clearRect(0, 0, 1024, 1024);
  c.strokeStyle = '#ffd36e'; glow(c, '#ff9a1e', 9); circle(c, O, O, 498, 4); circle(c, O, O, 486, 1.5);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; c.lineWidth = 2; c.beginPath(); c.moveTo(O + Math.cos(a) * 470, O + Math.sin(a) * 470); c.lineTo(O + Math.cos(a) * 486, O + Math.sin(a) * 486); c.stroke(); }
  c.strokeStyle = '#ff9bc4'; glow(c, '#f0689f', 10); c.lineWidth = 3;
  for (let i = 0; i < 16; i++) petal(c, O, O, (i / 16) * Math.PI * 2, 300, 466, 58);
  c.strokeStyle = '#fff3dc'; glow(c, '#ffd36e', 8); c.lineWidth = 2;
  for (let i = 0; i < 8; i++) petal(c, O, O, ((i + 0.5) / 8) * Math.PI * 2, 190, 330, 64);
  c.strokeStyle = '#ffd36e'; glow(c, '#ff9a1e', 8); circle(c, O, O, 296, 3);
  c.lineWidth = 3; polygon(c, O, O, 282, 3, -Math.PI / 2); polygon(c, O, O, 282, 3, Math.PI / 2); polygon(c, O, O, 196, 3, -Math.PI / 2 + 0.52); polygon(c, O, O, 196, 3, Math.PI / 2 + 0.52);
  c.lineWidth = 2; polygon(c, O, O, 140, 4, Math.PI / 4); polygon(c, O, O, 110, 8, Math.PI / 8); circle(c, O, O, 120, 3); circle(c, O, O, 86, 2);
  c.fillStyle = '#fff3dc'; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 - Math.PI / 2; c.beginPath(); c.arc(O + Math.cos(a) * 282, O + Math.sin(a) * 282, 11, 0, 7); c.fill(); }
  c.fillStyle = '#ffe9a8'; glow(c, '#ff9a1e', 18); c.font = `700 150px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ॐ', O, O + 8);
});
const texScroll = (tex: Textures) => canvasTex(tex, 'scroll', 128, 640, c => {
  c.clearRect(0, 0, 128, 640); c.textAlign = 'center'; c.textBaseline = 'middle';
  SCROLL.forEach((t, i) => {
    const y = i * 64 + 32; c.fillStyle = '#ffe6a0'; glow(c, '#ffb030', 8); c.font = `700 ${t.length > 3 ? 30 : 40}px ${FONT}`; c.fillText(t, 64, y + 3);
    c.strokeStyle = '#fff3dc'; c.lineWidth = 2; c.beginPath(); c.moveTo(34, i * 64 + 62); c.lineTo(94, i * 64 + 62); c.stroke();
  });
}, true);
const texVerse = (tex: Textures) => canvasTex(tex, 'verse', 2048, 128, c => {
  c.clearRect(0, 0, 2048, 128); c.font = `700 74px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
  const t = GAYATRI + ' ॥ '; const w = c.measureText(t).width; c.save(); c.scale(Math.min(1, 2000 / w), 1);
  c.fillStyle = '#ffdc82'; glow(c, '#ffa020', 10); c.fillText(t, 20, 68); c.restore();
  c.fillStyle = '#fff3dc'; glow(c, '#ffd36e', 4); c.fillRect(0, 6, 2048, 3); c.fillRect(0, 119, 2048, 3);
}, true);
const texAureole = (tex: Textures) => canvasTex(tex, 'aureole', 512, 512, c => {
  const O = 256; c.clearRect(0, 0, 512, 512); glow(c, '#ffa020', 10);
  c.strokeStyle = '#ffd36e'; circle(c, O, O, 238, 4); circle(c, O, O, 150, 3); c.strokeStyle = '#fff3dc'; circle(c, O, O, 160, 1.5);
  c.fillStyle = '#fff3dc'; for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; c.beginPath(); c.arc(O + Math.cos(a) * 224, O + Math.sin(a) * 224, i % 4 ? 1.8 : 3.6, 0, 7); c.fill(); }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, long = i % 2 === 0, r0 = 164, r1 = long ? 252 : 214, w = long ? 22 : 15;
    c.save(); c.translate(O, O); c.rotate(a); const g = c.createLinearGradient(r0, 0, r1, 0);
    g.addColorStop(0, '#fff3dc'); g.addColorStop(0.55, '#ffc84a'); g.addColorStop(1, 'rgba(255,150,40,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(r0, -w); c.lineTo(r1, 0); c.lineTo(r0, w); c.closePath(); c.fill(); c.restore();
  }
  c.strokeStyle = '#ff9bc4'; c.lineWidth = 2.5; for (let i = 0; i < 8; i++) petal(c, O, O, ((i + 0.5) / 8) * Math.PI * 2, 100, 150, 20);
});
const texSeeds = (tex: Textures) => canvasTex(tex, 'seeds', 256, 256, c => {
  const g = c.createRadialGradient(128, 128, 4, 128, 128, 128); g.addColorStop(0, '#d89a28'); g.addColorStop(1, '#6a3604'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 150; i++) {
    const r = 118 * Math.sqrt(i / 150), a = i * 2.39996, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, s = 5 + (i / 150) * 4;
    const gg = c.createRadialGradient(x - 1, y - 1, 0, x, y, s); gg.addColorStop(0, '#fff3dc'); gg.addColorStop(0.5, '#ffc84a'); gg.addColorStop(1, '#9a5a08');
    c.fillStyle = gg; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill();
  }
});

// ================================================================================ materials
const VS_FACET = /* glsl */`varying vec2 vUv; varying vec3 vW; varying vec3 vV;
void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`;
/** Fluted hexagonal Vedic shaft: crisp lit edges, inset rune scroll climbing the faces, banded fresnel depth. */
function shaftMat(tex: Textures, c1: number, c2: number, h: number, scroll: number, intensity = 1) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, fog: false, vertexShader: VS_FACET,
    uniforms: { uC: { value: col(c1, 1.15) }, uC2: { value: col(c2, 0.7) }, uH: { value: h }, uT: { value: 0 }, uA: { value: 1 }, uScroll: { value: scroll }, uI: { value: intensity }, uTex: { value: texScroll(tex) } },
    fragmentShader: BAND + /* glsl */`varying vec2 vUv; varying vec3 vW; varying vec3 vV; uniform vec3 uC; uniform vec3 uC2; uniform float uH,uT,uA,uScroll,uI; uniform sampler2D uTex;
    void main(){
      float f = fract(vUv.x*6.0), y = vUv.y;
      vec3 fn = normalize(cross(dFdx(vW), dFdy(vW)));
      float fres = pow(1.0-abs(dot(fn, normalize(vV))), 1.5);
      float edge = max(smoothstep(0.075,0.0,f), smoothstep(0.925,1.0,f));
      float flute = smoothstep(0.1,0.9, abs(fract(f*4.0)-0.5)*2.0);
      float inset = step(0.16,f)*step(f,0.84);
      vec2 pu = vec2((f-0.16)/0.68, fract(y*uH*0.2*uScroll - uT*0.32));
      float txt = texture2D(uTex, pu).a * inset;
      float frame = inset * (1.0 - smoothstep(0.0,0.02,abs(f-0.16)));
      float v = smoothstep(0.0,0.035,y) * (1.0-smoothstep(0.88,1.0,y));
      float b = band(0.18 + flute*0.22 + fres*0.38 + txt*0.85 + edge*0.9 + frame*0.3, 5.0);
      vec3 c = mix(uC2, uC, b) * (0.45 + 1.0*b);
      c = mix(c, vec3(1.0,0.95,0.84)*1.25, edge*0.75);
      float a = (0.12 + 0.88*max(edge, txt) + 0.3*fres + 0.1*flute) * uA * v * uI;
      gl_FragColor = vec4(c*a, 1.0);
    }`,
  });
}
/** Instanced, vertex-bent petal. open = 0 (closed bud) → 1 (flat bloom), overshoot with easeOutBack, per-petal stagger. */
function petalMat(len: number, wid: number, base: number, tilt: number, curl: number, tone: [number, number, number]) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false,
    uniforms: { uOpen: { value: 0 }, uLen: { value: len }, uWid: { value: wid }, uBase: { value: base }, uTilt: { value: tilt }, uCurl: { value: curl }, uTime: { value: 0 }, uA: { value: 1 }, uGlow: { value: 0 },
      uC0: { value: col(tone[0]) }, uC1: { value: col(tone[1]) }, uC2: { value: col(tone[2]) } },
    vertexShader: /* glsl */`attribute float aAng; attribute float aPh; uniform float uOpen,uLen,uWid,uBase,uTilt,uCurl,uTime;
    varying vec2 vP; varying vec3 vN; varying vec3 vWp;
    float eob(float x){ float c1=1.70158, c3=c1+1.0; return 1.0 + c3*pow(x-1.0,3.0) + c1*pow(x-1.0,2.0); }
    void main(){
      float u = position.y+0.5, v = position.x*2.0;
      float t = clamp((uOpen-aPh)/0.55, 0.0, 1.0); float o = clamp(eob(t), 0.0, 1.07); float oc = clamp(o,0.0,1.0);
      float w = sin(3.14159*pow(u,0.62))*0.9 + 0.1*(1.0-u);
      float a0 = mix(1.52, uTilt, o), K = mix(-0.22, uCurl, o); K = abs(K)<0.05 ? -0.05 : K;
      float L = uLen*(0.5+0.5*oc);
      float ang = a0 + K*u;
      float r = uBase*(0.45+0.55*oc) + L/K*(sin(ang)-sin(a0));
      float y = L/K*(cos(a0)-cos(ang));
      vec2 nrm = vec2(-sin(ang), cos(ang));
      vec2 p = vec2(r,y) + nrm*(v*v*uWid*0.15*w);
      p.y += sin(uTime*1.6 + aAng*3.0)*0.035*oc*u;
      float side = v*w*uWid*0.5*(0.45+0.55*oc);
      float ca=cos(aAng), sa=sin(aAng);
      vec3 pw = vec3(p.x*ca + side*sa, p.y, -p.x*sa + side*ca);
      vN = normalize(vec3(nrm.x*ca, nrm.y, -nrm.x*sa) + vec3(side*sa, 0.0, side*ca)*0.12);
      vP = vec2(v, u); vec4 wp = modelMatrix*vec4(pw,1.0); vWp = wp.xyz;
      gl_Position = projectionMatrix*viewMatrix*wp;
    }`,
    fragmentShader: BAND + /* glsl */`varying vec2 vP; varying vec3 vN; varying vec3 vWp; uniform vec3 uC0,uC1,uC2; uniform float uTime,uA,uGlow;
    void main(){
      if (uA < 0.995 && bayer(gl_FragCoord.xy) > uA) discard;
      float u = vP.y, v = vP.x; float edge = smoothstep(0.80,0.95,abs(v));
      float veins = pow(abs(cos(v*(3.0+u*2.0)*1.6)), 16.0)*(1.0-u*0.35);
      float rib = exp(-v*v*26.0)*(1.0-u*0.55);
      float diff = clamp(dot(normalize(vN), normalize(vec3(0.35,0.9,0.25)))*0.5+0.5, 0.0, 1.0);
      vec3 c = mix(uC0, uC1, smoothstep(0.0,0.75,u)); c = mix(c, uC2, smoothstep(0.42,1.0,u));
      float l = band(diff*0.62 + veins*0.22 + rib*0.2 + edge*0.3, 5.0);
      c *= 0.5 + 0.72*l;
      c = mix(c, vec3(1.0,0.95,0.86)*1.08, edge*0.8*(0.5+0.5*u));
      float sweep = smoothstep(0.1,0.0,abs(fract(u*0.7 - uTime*0.28 + h21(vec2(floor(vWp.x*0.1),floor(vWp.z*0.1)))) - 0.5));
      c += vec3(1.0,0.78,0.38)*uGlow*(veins*0.5 + rib*0.45 + sweep*0.25 + smoothstep(0.86,1.0,u)*0.35);
      gl_FragColor = vec4(c, 1.0);
    }`,
  });
}
/** decelerating spherical shell: meridians, latitude bands and Sanskrit-noise runes. */
function sphereMat(c1: number, c2: number) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uA: { value: 0 }, uT: { value: 0 }, uC: { value: col(c1, 1.25) }, uC2: { value: col(c2, 0.55) } },
    vertexShader: /* glsl */`varying vec3 vL; varying vec3 vN; varying vec3 vV; void main(){ vL = normalize(position); vec4 w = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: BAND + /* glsl */`varying vec3 vL; varying vec3 vN; varying vec3 vV; uniform float uA,uT; uniform vec3 uC,uC2;
    void main(){
      float fres = pow(1.0-abs(dot(normalize(vN),normalize(vV))), 2.4);
      float az = atan(vL.z,vL.x), lat = asin(clamp(vL.y,-1.0,1.0));
      float mer = smoothstep(0.93,1.0, abs(cos(az*12.0)));
      float bands = smoothstep(0.94,1.0, abs(cos(lat*10.0 - uT*0.6)));
      float rune = step(0.82, h21(floor(vec2(az*22.0, lat*14.0 - uT*2.0)))) * step(0.5, fract(lat*14.0));
      float b = band(fres*0.75 + mer*0.35 + bands*0.45 + rune*0.5, 4.0);
      float a = (1.0-uA); a = a*a;
      gl_FragColor = vec4(mix(uC2,uC,b)*(0.35+1.1*b)*a*(0.25+0.75*max(b,fres)), 1.0);
    }`,
  });
}
const basic = (c: number, k = 1.2, additive = true) => new THREE.MeshBasicMaterial({ color: col(c, k), transparent: additive, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !additive, fog: false });
const stone = (c = 0xd9a22a, e = 0x7a4a00) => new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: 0.6, metalness: 0.55, roughness: 0.34, flatShading: true });

// ================================================================================ builders
function discQuad(map: THREE.Texture, r: number, color: number, k = 1.4) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map, color: col(color, k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.rotation.x = -Math.PI / 2; m.scale.setScalar(r); return m;
}
const mandala = (tex: Textures, color: number) => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: texAureole(tex), color: col(color, 1.35), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
const unitPrism = (sides = 6) => { const g = new THREE.CylinderGeometry(1, 1, 1, sides, 1, true); g.translate(0, 0.5, 0); return g; };

function buildLotus(tex: Textures, full: boolean) {
  const group = new THREE.Group();
  const spec = [
    { n: 12, len: 6.9, wid: 3.5, base: 2.3, tilt: 0.2, curl: -0.78, tone: [DEEP, PEARL, ROSE] as [number, number, number] },
    { n: 16, len: 6.0, wid: 3.0, base: 1.7, tilt: 0.42, curl: -0.85, tone: [AMBER, PEARL, 0xff8cbc] as [number, number, number] },
    { n: 18, len: 4.9, wid: 2.4, base: 1.2, tilt: 0.72, curl: -0.95, tone: [DEEP, 0xffe9b0, ROSE] as [number, number, number] },
    { n: 12, len: 3.5, wid: 1.9, base: 0.65, tilt: 1.02, curl: -1.0, tone: [AMBER, 0xfff0c8, 0xffa0c8] as [number, number, number] },
  ];
  const layers = spec.map((sp, li) => {
    const plane = new THREE.PlaneGeometry(1, 1, 4, full ? 14 : 9);
    const geo = new THREE.InstancedBufferGeometry(); geo.copy(plane as unknown as THREE.InstancedBufferGeometry); plane.dispose();
    const ang = new Float32Array(sp.n), ph = new Float32Array(sp.n);
    for (let i = 0; i < sp.n; i++) { ang[i] = (i / sp.n) * Math.PI * 2 + li * 0.31; ph[i] = (i % 2) * 0.12 + (((i * 7) % sp.n) / sp.n) * 0.18; }
    geo.setAttribute('aAng', new THREE.InstancedBufferAttribute(ang, 1)); geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1)); geo.instanceCount = sp.n;
    const mat = petalMat(sp.len, sp.wid, sp.base, sp.tilt, sp.curl, sp.tone);
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; group.add(mesh); return { mat };
  });
  const pod = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ map: texSeeds(tex), fog: false })); pod.rotation.x = -Math.PI / 2; pod.position.y = 0.9; group.add(pod);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.2, 0.9, 24, 1, true), stone(0xe8b030, 0x7a4a00)); rim.position.y = 0.45; group.add(rim);
  const NS = full ? 44 : 25;
  const stamens = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 1, 0.05), basic(GOLD, 1.1, false), NS), anthers = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.1, 0), basic(PEARL, 1.5), NS);
  stamens.frustumCulled = anthers.frustumCulled = false; group.add(stamens, anthers);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), q0 = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), e = new THREE.Euler();
  const setBloom = (b: number, t: number, fade: number) => {
    layers.forEach((l, i) => {
      const u = l.mat.uniforms; u.uOpen.value = Math.min(1.4, Math.max(0, b * 1.8 - i * 0.25)); u.uTime.value = t; u.uA.value = fade;
      u.uGlow.value = (0.3 + 0.7 * Math.max(0, Math.sin(t * 2.2 + i))) * clamp01(b);
    });
    const podR = 0.55 + 0.7 * clamp01(b * 1.3); pod.scale.setScalar(podR); rim.scale.set(podR, 1, podR);
    const sg = clamp01((b - 0.55) / 0.45);
    for (let i = 0; i < NS; i++) {
      const a = i * 2.39996, r = (0.4 + 0.85 * ((i % 11) / 11)) * (0.4 + 0.6 * sg), h = (0.25 + 1.5 * sg) * (0.7 + 0.3 * Math.sin(i * 1.7));
      e.set(Math.cos(a) * 0.25 * sg, 0, Math.sin(a) * 0.25 * sg); q.setFromEuler(e); pos.set(Math.cos(a) * r, 0.9 + h * 0.5, Math.sin(a) * r); sc.set(1, Math.max(0.001, h), 1); M.compose(pos, q, sc); stamens.setMatrixAt(i, M);
      pos.set(Math.cos(a) * (r + 0.125 * sg * h), 0.9 + h + Math.sin(t * 3 + i) * 0.05, Math.sin(a) * (r + 0.125 * sg * h)); sc.setScalar(Math.max(0.001, sg) * (0.8 + 0.5 * Math.sin(t * 4 + i))); M.compose(pos, q0, sc); anthers.setMatrixAt(i, M);
    }
    stamens.instanceMatrix.needsUpdate = anthers.instanceMatrix.needsUpdate = true;
  };
  setBloom(0, 0, 1);
  return { group, setBloom };
}
/** architectural Vedic pillar: stepped plinth, fluted shaft with scrolling verse, inverted-lotus capital, floating finial gem */
function buildPillar(tex: Textures, h: number) {
  const g = new THREE.Group(), st = stone();
  const sh = shaftMat(tex, GOLD, AMBER, h, 1.8, 0.95), shaft = new THREE.Mesh(unitPrism(), sh); shaft.scale.set(0.74, h, 0.74); shaft.rotation.y = Math.PI / 6;
  const inner = new THREE.Mesh(unitPrism(), basic(PEARL, 0.4)); inner.scale.set(0.2, h, 0.2);
  const step = (r: number, hh: number, y: number) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, hh, 6), st); m.position.y = y + hh / 2; g.add(m); };
  step(1.7, 0.3, 0); step(1.3, 0.28, 0.3); step(1.05, 0.22, 0.58);
  const cap = new THREE.Group(); const lot = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.62, 0.62, 6), st); lot.position.y = 0.31; cap.add(lot);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, p = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 4), basic(i % 2 ? ROSE : GOLD, 1.0, false)); p.position.set(Math.cos(a) * 1.0, 0.85, Math.sin(a) * 1.0); p.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); cap.add(p); }
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.05, 0.2, 6), st); slab.position.y = 0.72; cap.add(slab);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), basic(PEARL, 1.5)); gem.scale.y = 1.5; gem.position.y = 1.9; cap.add(gem);
  const frame = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), new THREE.MeshBasicMaterial({ color: col(GOLD, 1.3), wireframe: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); frame.scale.y = 1.5; frame.position.y = 1.9; cap.add(frame);
  g.add(shaft, inner, cap); shaft.position.y = 0.8; inner.position.y = 0.8;
  return { group: g, update(grow: number, t: number, a: number) {
    const hh = Math.max(0.02, h * grow); shaft.scale.y = hh; inner.scale.y = hh; cap.position.y = 0.8 + hh; sh.uniforms.uT.value = t; sh.uniforms.uA.value = a;
    cap.visible = grow > 0.05; gem.rotation.y = t * 2; frame.rotation.y = -t * 1.3;
  } };
}
function buildEdge(a: THREE.Vector3, b: THREE.Vector3, r: number, color = PEARL) {
  const geo = new THREE.CylinderGeometry(r, r, 1, 5, 1, true); geo.translate(0, 0.5, 0);
  const m = new THREE.Mesh(geo, basic(color, 1.25)), len = a.distanceTo(b);
  m.position.copy(a); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.scale.set(1, 0.001, 1);
  return { mesh: m, set(g: number) { m.scale.set(1, Math.max(0.001, len * g), 1); m.visible = g > 0.002; } };
}
function verseRibbon(tex: Textures, phase: number, R: number, H: number, turns: number) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uT: { value: 0 }, uR: { value: R }, uH: { value: H }, uTurns: { value: turns }, uPh: { value: phase }, uShrink: { value: 0 }, uW: { value: 1.15 }, uGrow: { value: 0 }, uCore: { value: new THREE.Vector3(0, 3, 0) }, uA: { value: 1 }, uTex: { value: texVerse(tex) }, uC: { value: col(GOLD, 1.25) } },
    vertexShader: /* glsl */`uniform float uT,uR,uH,uTurns,uPh,uShrink,uW; uniform vec3 uCore; varying vec2 vUv; varying float vU;
    void main(){
      float u = position.x+0.5, v = position.y; float th = uPh + u*uTurns*6.28318 + uT*0.7;
      float rad = uR*(0.62+0.38*sin(u*3.14159+0.3)) * (1.0+0.06*sin(uT*2.0+u*9.0));
      float y = 0.4 + u*uH + v*uW + sin(uT*1.3+u*5.0)*0.15;
      vec3 p = vec3(cos(th)*rad, y, sin(th)*rad);
      float k = uShrink*uShrink*(3.0-2.0*uShrink); p = mix(p, uCore + vec3(cos(th),0.0,sin(th))*0.35*(1.0-k), k);
      vUv = vec2(u*5.0 - uT*0.18, v+0.5); vU = u;
      gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.0);
    }`,
    fragmentShader: /* glsl */`varying vec2 vUv; varying float vU; uniform float uGrow,uA; uniform sampler2D uTex; uniform vec3 uC;
    void main(){
      float head = (1.0-smoothstep(uGrow-0.12, uGrow, vU)); float tail = smoothstep(0.0,0.1,vU);
      vec4 t = texture2D(uTex, vUv);
      float edge = smoothstep(0.88,0.98,abs(vUv.y-0.5)*2.0)*0.5;
      vec3 c = mix(uC, vec3(1.0,0.95,0.84)*1.3, t.a*0.55);
      gl_FragColor = vec4(c*(t.a*0.8+edge)*head*tail*uA*0.8, 1.0);
    }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 220, 2), mat); mesh.frustumCulled = false; return { mesh, mat };
}

// ================================================================================ extra-arm choreography
type Arm = [number, number, number, number]; // shoulder xyz + elbow x
const ARMS: [number, Arm][] = [
  [0.0, [-1.0, -0.1, 0.5, -1.5]], [1.2, [-0.5, -0.1, 1.5, -0.3]], [1.8, [-2.5, -0.15, 0.55, -0.35]], [3.0, [-2.2, -0.1, 1.0, -0.3]],
  [4.35, [-2.75, -0.1, 0.2, -0.2]], [4.95, [-1.5, -0.1, 0.6, -0.2]], [5.7, [-0.5, -0.1, 1.5, -0.3]], [6.7, [-0.7, -0.1, 1.05, -1.2]],
];
function armsAt(t: number): Arm {
  let i = 0; while (i < ARMS.length - 2 && t > ARMS[i + 1][0]) i++;
  const [t0, a] = ARMS[i], [t1, b] = ARMS[i + 1], u = ease(clamp01((t - t0) / (t1 - t0)));
  return a.map((x, k) => lerp(x, b[k], u)) as Arm;
}

// ================================================================================ the script
export function brahmaScript(s: ArtScene) {
  const { c, g, vfx } = s, k0 = s.col, clock = g.fx.timeU;
  const render = !g.headless;
  let tex = s.vars.textures as Textures;
  if (render && !tex) {
    tex = new Map(); s.vars.textures = tex;
    s.onExit(() => { tex.forEach(t => t.dispose()); tex.clear(); });
  }
  const stage = <T extends THREE.Object3D>(obj: T, life: number, update: (a: number, dt: number) => void, delay = 0) =>
    vfx.attach(obj, life, (k, dt) => update(1 - k, dt), delay);
  const PH = 8.2;
  const coreY = (t: number) => lerp(7.2, 2.2, ease(clamp01((t - 3.6) / 1.3)));
  const rot = (d: THREE.Vector3, a: number) => V(d.x * Math.cos(a) - d.z * Math.sin(a), 0, d.x * Math.sin(a) + d.z * Math.cos(a));
  const O = () => s.origin;
  const yaw0 = () => Math.atan2(s.fwd.x, s.fwd.z);

  // ---------------------------------------------------------------- 0 · invocation: aureole, four horizons, rune rings, levitation
  s.at(0, () => {
    s.pose(s.v, P.bound); s.pose(c, P.meditate);
    s.sfx.bell(523, 2.4); s.sfx.chord([0, 7, 12], 196, 3, 'sine', .05);
    s.cam({ pos: () => c.pos.clone().addScaledVector(s.fwd, 5.8).addScaledVector(s.right, 1.1).setY(c.pos.y + 1.1), look: () => c.pos.clone().setY(c.pos.y + 2.3), fov: 42, blend: 0.3 });
    if (!render) return;
    const aur = mandala(tex, GOLD);
    stage(aur, 5.9, (a) => {
      const t = a * 5.9, k = easeOut(clamp01(t / 1.0)) * (1 - sstep(t, 5.0, 5.8)), flare = t > 4.85 && t < 5.2 ? 0.5 * (1 - (t - 4.85) / 0.35) : 0;
      aur.position.copy(c.pos).setY(c.pos.y + 2.55).addScaledVector(s.fwd, -0.7);
      aur.quaternion.copy(g.camera.quaternion); aur.rotateZ(t * 0.25); aur.scale.setScalar(Math.max(0.01, 3.9 * k * (1 + 0.06 * Math.sin(t * 6) + flare)));
      (aur.material as THREE.MeshBasicMaterial).opacity = k;
    });
    for (let k = 0; k < 4; k++) {
      const d = rot(s.fwd, k * Math.PI / 2), p = s.origin.clone().addScaledVector(d, 24).setY(7.5), m = mandala(tex, k % 2 ? ROSE : GOLD);
      stage(m, 5.4, (a) => {
        const t = a * 5.4, f = easeOut(clamp01((t - k * 0.14) / 0.7)) * (1 - sstep(t, 4.2, 4.9));
        m.position.copy(p); m.lookAt(s.origin.x, 7.5, s.origin.z); m.rotateZ(-t * 0.3); m.scale.setScalar(Math.max(0.01, 4.6 * f)); (m.material as THREE.MeshBasicMaterial).opacity = f;
      }, 0.1 + k * 0.1);
      vfx.beam(p, s.vpos(1.2), 0.085, 0xffffff, k0[0], 1.3, { style: 'light', delay: 0.25 + k * 0.15 });
    }
    const ringA = discQuad(texRunes(tex), 13, GOLD, 1.5), ringB = discQuad(texGeometry(tex), 10, 0xffffff, 1.4);
    stage(ringA, 6.6, (a) => { const t = a * 6.6, k = easeOut(clamp01((t - 0.15) / 1.7)) * (1 - sstep(t, 5.9, 6.5)); ringA.position.copy(O()).setY(0.1); ringA.scale.setScalar(Math.max(0.01, 2 + 11 * k)); ringA.rotation.z = t * 0.12; (ringA.material as THREE.MeshBasicMaterial).opacity = k; });
    stage(ringB, 6.6, (a) => { const t = a * 6.6, k = easeOut(clamp01((t - 0.55) / 1.7)) * (1 - sstep(t, 5.9, 6.5)); ringB.position.copy(O()).setY(0.13); ringB.scale.setScalar(Math.max(0.01, 1.5 + 8.5 * k)); ringB.rotation.z = -t * 0.18; (ringB.material as THREE.MeshBasicMaterial).opacity = k * (0.8 + 0.2 * Math.sin(t * 3)); });
  });
  s.every(0.3, 1.5, 0.3, () => s.hit(0.035, { sfx: 'light', power: 0.3 }));
  // Only the levitation is simulation state; the extra arms are posed in paintBrahma.
  s.span(0, s.def.dur, () => {
    const t = s.t;
    c.pos.y = easeOut(clamp01((t - 0.3) / 1.2)) * 1.7 * (1 - ease(clamp01((t - 5.0) / 0.9)));
    if (t > 0.3 && t < 4.9 && Math.random() < 0.35) g.fx.sparks(c.pos.clone().setY(c.pos.y + 1.4), 2, GOLD, 4);
  });
  s.at(1.2, () => s.pose(c, P.cast)); s.at(3.0, () => s.pose(c, P.armsWide)); s.at(4.35, () => s.pose(c, P.cast)); s.at(4.95, () => s.pose(c, P.palm)); s.at(5.7, () => s.pose(c, P.meditate));

  // ---------------------------------------------------------------- 1 · chân ngôn: three helical verse ribbons around the foe
  s.at(0.85, () => {
    s.sfx.shimmer(1.2, 2200);
    if (!render) return;
    for (let i = 0; i < 3; i++) {
      const r = verseRibbon(tex, i * 2.094, 3.4 + i * 0.35, 9.5, 2.2 + i * 0.3);
      stage(r.mesh, 4.1, (a) => {
        const t = a * 4.1 + 0.85, u = r.mat.uniforms; r.mesh.position.copy(O());
        u.uT.value = t + i; u.uGrow.value = easeOut(clamp01((t - 0.85 - i * 0.18) / 1.3)) * 1.15; u.uShrink.value = ease(clamp01((t - 4.05) / 0.8));
        u.uCore.value.set(0, coreY(t), 0); u.uA.value = 1 - sstep(a, 0.985, 1);
      });
    }
  });

  // ---------------------------------------------------------------- 2 · kiến trúc: four Vedic pillars (Rig → Yajur → Sama → Atharva) + light-line cage
  const baseAt = (k: number) => s.origin.clone().addScaledVector(rot(s.fwd, Math.PI / 4 + k * Math.PI / 2), 11.2);
  s.at(1.6, () => {
    s.sfx.shimmer(1.4, 2000);
    if (!render) return;
    const tops: THREE.Vector3[] = [];
    for (let k = 0; k < 4; k++) {
      const base = baseAt(k), p = buildPillar(tex, PH), t0 = 1.6 + k * 0.24; tops.push(base.clone().setY(PH + 2.7)); p.group.position.copy(base); p.group.rotation.y = k * 0.3;
      stage(p.group, 4.2, (a) => {
        const t = a * 4.2 + 1.6, rise = clamp01((t - t0) / 0.55), grow = 1 - Math.pow(1 - rise, 3) + Math.sin(rise * Math.PI) * 0.05;
        const sink = 1 - ease(clamp01((t - 5.25) / 0.55)), fade = 1 - sstep(t, 5.5, 5.8);
        p.update(Math.max(0.001, grow * sink), t, Math.min(1, rise * 3) * fade); p.group.visible = rise > 0 && sink > 0.01;
      });
      vfx.shock(base.clone().setY(0.15), 4.2, k % 2 ? ROSE : GOLD, 0.7, { ground: true, delay: k * 0.24 });
    }
    s.vars.tops = tops;
  });
  for (let k = 0; k < 4; k++) s.at(1.65 + k * 0.24, () => {
    const base = baseAt(k); audio.boom(); s.shake(0.28); g.fx.dustPuff(base, 6, 0xd9c8a0, 0.8); g.fx.light(base.clone().setY(3), k % 2 ? ROSE : GOLD, 12, 0.5, 14);
    vfx.particles({ at: base.clone().setY(0.3), n: 90, spread: 'up', speed: 7, life: 1.3, colors: [PEARL, GOLD], size: 0.11, gravity: 2, swirl: 1 });
  });
  s.at(2.55, () => {
    s.sfx.chord([0, 4, 7, 12], 262, 2.2, 'sine', .05);
    const tops = s.vars.tops as THREE.Vector3[] | undefined; if (!tops) return;
    const apex = O().clone().setY(PH + 6.5), edges: ReturnType<typeof buildEdge>[] = [], grp = new THREE.Group();
    const add = (a: THREE.Vector3, b: THREE.Vector3, r = 0.07) => { const e = buildEdge(a, b, r); edges.push(e); grp.add(e.mesh); };
    for (let k = 0; k < 4; k++) { add(tops[k], tops[(k + 1) % 4]); add(tops[k], apex); }
    for (let k = 0; k < 2; k++) add(tops[k], tops[k + 2], 0.04);
    const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), basic(PEARL, 1.5)); grp.add(node);
    stage(grp, 2.5, (a) => {
      const t = a * 2.5 + 2.55, out = 1 - ease(clamp01((t - 4.4) / 0.5));
      edges.forEach((e, i) => e.set(easeOut(clamp01((t - 2.55 - i * 0.05) / 0.45)) * out));
      node.position.copy(apex); node.rotation.y = t * 2; node.scale.set(Math.max(0.01, out), Math.max(0.01, out * 1.4), Math.max(0.01, out));
    });
  });
  s.every(2.8, 4.3, 0.22, () => { const tops = s.vars.tops as THREE.Vector3[] | undefined; if (!tops) return; g.fx.bolt(tops[Math.random() * 4 | 0], tops[Math.random() * 4 | 0], GOLD, 0.1, 0.2, 0.03, false); });

  // ---------------------------------------------------------------- 3 · liên hoa: the lotus opens layer by layer, outermost first
  s.at(1.8, () => {
    if (!render) return;
    const lot = buildLotus(tex, s.full); lot.group.name = 'art-brahma-lotus';
    stage(lot.group, 5.2, (a) => {
      const t = a * 5.2 + 1.8, bud = easeOut(clamp01((t - 1.8) / 1.0)), bloom = ease(clamp01((t - 3.0) / 1.55)), close = 1 - sstep(t, 6.0, 6.85);
      lot.group.position.copy(O()).setY(0.05); lot.group.scale.setScalar(Math.max(0.01, bud * (t > 5.0 ? 1 + (t - 5.0) * 0.04 : 1))); lot.group.rotation.y = t * 0.05;
      lot.setBloom(bloom, clock.value ?? t, close); lot.group.visible = close > 0.01;
    });
  });
  [3.0, 3.35, 3.7, 4.05].forEach((tt, i) => s.at(tt, () => {
    vfx.shock(O().clone().setY(0.2), 9.5 - i * 1.8, i % 2 ? PEARL : ROSE, 0.9, { ground: true });
    vfx.particles({ at: O().clone().setY(0.4), n: 220, spread: 'up', speed: 6 + i, life: 2.2, colors: [PEARL, i % 2 ? GOLD : ROSE], size: 0.1, gravity: -0.6, drag: 1.1, swirl: 1.4, radius: 6 - i });
    g.fx.light(O().clone().setY(2), i % 2 ? GOLD : ROSE, 14, 0.9, 22);
    if (i === 0) s.sfx.chord([0, 4, 7, 12], 262, 2.6, 'sine', 0.06);
  }));

  // ---------------------------------------------------------------- 4 · seed of creation (Hiraṇyagarbha): gyroscope rings fold the verses in
  s.at(3.6, () => {
    if (!render) return;
    const grp = new THREE.Group(), core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), basic(PEARL, 1.5)); grp.add(core);
    const rings = [0, 1, 2].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.5 + i * 0.5, 0.045, 6, 64), basic(i === 1 ? ROSE : GOLD, 1.4)); grp.add(m); return m; });
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), new THREE.MeshBasicMaterial({ color: col(GOLD, 1.4), wireframe: true, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); grp.add(shell);
    stage(grp, 1.4, (a) => {
      const t = a * 1.4 + 3.6, k = easeOut(clamp01((t - 3.6) / 0.9)) * (a > 0.985 ? 0 : 1), pulse = 1 + 0.06 * Math.sin(t * 24);
      grp.position.copy(O()).setY(coreY(t)); grp.scale.setScalar(Math.max(0.01, k * (0.9 + clamp01((t - 4.2) / 0.7) * 0.7) * pulse));
      rings.forEach((r, i) => r.rotation.set(t * (1.6 + i * 0.7), t * (1.1 - i * 0.5), i * 1.05)); shell.rotation.set(t, t * 1.3, 0);
    });
  });
  s.at(4.4, () => {
    vfx.particles({ at: V(O().x, coreY(4.4), O().z), n: 700, spread: 'implode', radius: 11, life: 0.55, colors: [0xffffff, GOLD], size: 0.12 });
    s.slow(0.3, 0.5); s.sfx.riser(0.5, 400, 3000, 'sine', 0.12); g.fx.light(V(O().x, 3, O().z), PEARL, 20, 0.6, 24);
  });

  // ---------------------------------------------------------------- 5 · khai thiên: axis mundi + creation columns + decelerating spherical shockwaves
  s.at(4.9, () => {
    s.flash(.21); s.stop(.12); g.post.impactFrame(.09, k0[0]); s.shake(1.05); audio.boom(); audio.gong();
    vfx.crater(s.origin, 6, 0x403010); s.sfx.boom(1.65); s.sfx.bell(1046, 2.2); s.sfx.bell(784, 3);
    s.finish({ kb: 9, up: 10, koEchoUntil: 5.33 });
    // Cut out of the close seed shot on the impact, not after its hit-stop.

    if (!render) return;
    const AX = 46, mats = [shaftMat(tex, GOLD, ROSE, AX, 0.47, 0.8), shaftMat(tex, PEARL, GOLD, AX, 0.77, 0.85), shaftMat(tex, 0xffffff, PEARL, AX, 1.6, 0.7)], radii = [3.1, 1.9, 0.9], spin = [0.5, -0.9, 1.6];
    const axis = new THREE.Group(), prisms = mats.map((m) => { const p = new THREE.Mesh(unitPrism(), m); p.frustumCulled = false; axis.add(p); return p; });
    stage(axis, 2.4, (a) => {
      const t = a * 2.4, grow = 1 - Math.pow(1 - clamp01(t / 0.3), 3), thin = 1 - ease(clamp01((t - 1.0) / 1.2)), fade = 1 - sstep(t, 1.7, 2.35);
      axis.position.copy(O());
      prisms.forEach((p, i) => { const r = radii[i] * (0.4 + 0.6 * thin) * (1 + 0.04 * Math.sin(t * 30 + i)); p.scale.set(r, AX * grow, r); p.rotation.y = t * spin[i] + i; mats[i].uniforms.uT.value = t * (1.3 + i * 0.5); mats[i].uniforms.uA.value = Math.min(1, t * 8) * fade; });
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2, pos = O().clone().add(V(Math.cos(a) * 7.2, 0, Math.sin(a) * 7.2)), m = shaftMat(tex, i % 2 ? ROSE : GOLD, AMBER, 22, 1.8, 0.8), p = new THREE.Mesh(unitPrism(), m); p.frustumCulled = false;
      stage(p, 1.9, (aa) => {
        const t = aa * 1.9, gr = 1 - Math.pow(1 - clamp01(t / 0.28), 3), th = 0.3 + 0.7 * (1 - ease(clamp01((t - 0.8) / 0.9)));
        p.position.copy(pos); p.rotation.y = a; p.scale.set(0.8 * th, 22 * gr, 0.8 * th); m.uniforms.uT.value = t * 2; m.uniforms.uA.value = (1 - sstep(t, 1.4, 1.88)) * Math.min(1, t * 10);
      }, 0.05 + i * 0.035);
      vfx.shock(pos.clone().setY(0.15), 3.2, i % 2 ? ROSE : GOLD, 0.55, { ground: true, delay: 0.05 + i * 0.035 });
    }
    // Sedov–Taylor-like blast shells: r ∝ τ^0.4, rapid early expansion, long deceleration, 1/r² dimming
    const shell = (rMax: number, life: number, c1: number, c2: number, delay: number) => {
      const m = sphereMat(c1, c2), mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), m); mesh.frustumCulled = false;
      stage(mesh, life, (a) => { mesh.position.copy(O()).setY(1.2); mesh.scale.setScalar(Math.max(0.05, rMax * Math.pow(clamp01(a), 0.4))); m.uniforms.uA.value = a; m.uniforms.uT.value = clock.value ?? a * 4; }, delay);
    };
    shell(17, 1.5, GOLD, DEEP, 0); shell(26, 1.8, PEARL, GOLD, 0.1); shell(34, 2.0, ROSE, 0x7a1a4a, 0.22);
    vfx.shock(O().clone().setY(0.2), 20, GOLD, 1.0, { ground: true }); vfx.shock(O().clone().setY(0.2), 30, ROSE, 1.4, { ground: true, delay: 0.15 }); vfx.shock(O().clone().setY(0.2), 12, 0xffffff, 0.6, { ground: true });
    vfx.shards(V(O().x, 1.5, O().z), 44, ROSE, 11, 3.2, { kind: 'petal', emissive: ROSE, size: 2.4, up: 1.1 });
    vfx.shards(V(O().x, 1.2, O().z), 24, GOLD, 9, 2.6, { kind: 'crystal', emissive: GOLD, size: 1.3, up: 0.9 });
    vfx.particles({ at: V(O().x, 1.2, O().z), n: 900, speed: 24, life: 1.8, colors: [0xffffff, GOLD], size: 0.11, drag: 1.2, gravity: 1 });
    vfx.particles({ at: O().clone().setY(0.5), n: 500, spread: 'up', speed: 14, life: 3.2, colors: [PEARL, ROSE], size: 0.1, gravity: -0.3, drag: 0.8, swirl: 1.6, radius: 9 });
    g.fx.light(V(O().x, 4, O().z), PEARL, 28, 1.2, 30);
  });
  s.every(5.0, 6.2, 0.35, (i) => vfx.particles({ at: O().clone().setY(0.4), n: 90, spread: 'up', speed: 5, life: 2.4, colors: [PEARL, i % 2 ? GOLD : ROSE], size: 0.09, gravity: -0.35, swirl: 1.2, radius: 9 }));
  s.at(5.5, () => s.sfx.chord([0, 4, 7, 12, 16], 262, 2.2, 'sine', 0.05));

  // ---------------------------------------------------------------- 6 · cinematic: four faces → quarters → crane over the bloom → low through the seed → axis → release
  const orb = (r: number, h: number, a0: number, spd: number, look: () => THREE.Vector3, fov: number, t0: number, blend = 0.35) =>
    s.cam({ pos: () => { const l = look(), yaw = yaw0() + a0 + (s.t - t0) * spd; return V(l.x + Math.sin(yaw) * r, h, l.z + Math.cos(yaw) * r); }, look, fov, blend });
  s.at(0.95, () => s.cam({ pos: () => { const yaw = yaw0() + 0.25 + (s.t - 0.95) * 1.5; return c.pos.clone().add(V(Math.sin(yaw) * 6.0, 1.6, Math.cos(yaw) * 6.0)); }, look: () => c.pos.clone().setY(c.pos.y + 2.5), fov: 44, blend: 0.4 }));
  s.at(1.7, () => orb(15.5, 6.0, Math.PI / 2, -0.2, () => O().clone().setY(3.2), 54, 1.7, 0.45));
  s.at(3.0, () => s.cam({ pos: () => { const t = s.t - 3.0, yaw = yaw0() + Math.PI / 2 - t * 0.12, r = 16 - t * 2.4, h = 6.5 + t * 6.5; return O().clone().add(V(Math.sin(yaw) * r, h, Math.cos(yaw) * r)); }, look: () => O().clone().setY(0.8), fov: 56, blend: 0.4 }));
  s.at(4.45, () => s.cam({ pos: () => { const t = s.t - 4.45, yaw = yaw0() + Math.PI / 2, r = Math.max(7, 12.5 - t * 9); return O().clone().add(V(Math.sin(yaw) * r, 2.7, Math.cos(yaw) * r)); }, look: () => V(O().x, coreY(s.t) + 0.6, O().z), fov: 52, blend: 0.3 }));
  s.at(4.93, () => s.cam({ pos: () => { const t = s.t - 4.93, yaw = yaw0() + Math.PI / 2 + 0.25 + t * 0.1, r = 25 + t * 2; return O().clone().add(V(Math.sin(yaw) * r, 3.4 + t * 1.4, Math.cos(yaw) * r)); }, look: () => O().clone().setY(11), fov: 62, blend: 0.08 }));
  s.at(5.75, () => orb(23, 8, Math.PI / 2 + 0.6, 0.2, () => O().clone().setY(3.5), 52, 5.75, 0.6));
}

/** Pose the 3v3-only extra joints after native postUpdate. They are not part of the hit rig. */
export function paintBrahma(s: ArtScene) {
  const m = s.c.m as BrahmaModel;
  const nodes = [m.faceRing, m.extra.shL, m.extra.elL, m.extra.shR, m.extra.elR];
  if (!s.vars.vedaPose) {
    const native = nodes.map(n => n.rotation.clone());
    s.onExit(() => nodes.forEach((n, i) => n.rotation.copy(native[i])));
    s.vars.vedaPose = true;
  }
  const t = s.t, a = armsAt(t);
  const quarter = t / .4, k = Math.min(3, Math.floor(quarter));
  const face = t < 1.6 ? -(k + (k < 3 ? ease(clamp01((quarter - k - .63) / .37)) : 0)) * Math.PI / 2
    : t < 4.9 ? -(1.5 * Math.PI + (t - 1.6) * 2.4 * (1 + (t - 1.6) * .5)) : 0;
  m.faceRing.rotation.y = face;
  m.extra.shL.rotation.set(a[0], a[1], a[2]); m.extra.elL.rotation.set(a[3], 0, 0);
  m.extra.shR.rotation.set(a[0], -a[1], -a[2]); m.extra.elR.rotation.set(a[3], 0, 0);
}
