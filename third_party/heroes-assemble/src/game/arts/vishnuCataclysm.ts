import * as THREE from 'three';
import { P, type ArtDef, type ArtScene } from './director';
import { V, lerp, ease, easeIn, easeOut } from './kit';
import { petalGeo } from '../divine';
import { P_EMBER, type FX } from '../fx';

/**
 * VISHNU · R — PHÁP LUÂN BẢO TỒN TỐI THƯỢNG (Sudarshana Chakra Cataclysm)
 *
 * Technical-art notes
 *  • Every disc, mandala, halo, corona, flare, petal and the supernova is ONE procedural shader (polar-coordinate
 *    mandala painter, quantised to a chunky pixel grid and colour-banded so it keeps the stylised 3D pixel-art look,
 *    HDR cores > 1.0 so the existing bloom only blooms the hot centre). No textures, no external assets.
 *  • The Sudarshana Chakra is a real 3D object: an extruded hooked-tooth steel blade (lit, metallic, flat shaded) with a
 *    counter-rotating shader mandala on both faces and a solar-flare corona of spiral silk arms around it.
 *  • Everything is registered through ArtVFX.put → FX.addTimed, so hitstop, round reset, K.O. abort and the outro
 *    camera hand-back clean every object up. Hitbox / damage budget is unchanged: trigger shot(28, 34), 106 dmg,
 *    6.8 s, with orbit contacts, three passes, the nova hit and the launch finisher.
 *
 * Shot list (seconds)
 *  0.00  Triệu Thỉnh   – caster hero shot, floor + back mandalas, four-armed pháp tướng, eight lesser chakras ring up
 *  0.90  Bát Luân      – the eight chakras fly to the foe and orbit-cut (9 ticks)
 *  1.70  Quy Nhất      – they spiral back into Vishnu's palm; symmetric hero shot of the halo
 *  2.40  Đại Luân      – the Great Chakra is born with spring inertia, lotus blooms, rings unfold toward the foe
 *  2.90  Cắt Xuyên     – three curved passes through the foe (CatmullRom orbit, fire-silk ribbons)
 *  4.60  Thăng / Giáng – the wheel climbs a pillar of light, grows, plunges flat onto the foe
 *  5.30  Siêu Tân Tinh – supernova, galaxy shock, lotus burst, twelve discs sweep the battlefield, big floor mandala
 */

const GOLD = 0xffc43a, SOLAR = 0xff7a18, DIAM = 0xfff6e0, GALAXY = 0x2f62ff, AZURE = 0x58c8ff, JADE = 0x2ee6b4;
const TAU = Math.PI * 2;
const Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const spring = (u: number) => (u <= 0 ? 0 : 1 - Math.exp(-6 * u) * Math.cos(8 * u));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

// ------------------------------------------------------------------ shaders
const VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;

const FS = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
uniform float uT,uMode,uRot,uA,uPix,uTeeth,uFlare,uK;
uniform vec3 uC1,uC2,uC3,uC4;
const float PI=3.14159265359, TAU=6.28318530718;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=.5; } return s; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float polyD(vec2 p,float n,float R){ float an=TAU/n; float a=atan(p.x,p.y)+PI; float f=floor(.5+a/an)*an-a; return cos(f)*length(p)-R*cos(an*.5); }
float L(float r,float r0,float w){ return step(abs(r-r0),w); }
float bandf(float x,float n){ return floor(clamp(x,0.,.999)*n)/(n-1.); }

// ---- 0 · Sudarshana face: hooked razor rim, engraved windows, interlocked lotus tiers, spokes, white-hot star core
vec3 chakra(vec2 p){
  float r=length(p), a=atan(p.y,p.x);
  float a1=a+uRot, a2=a-uRot*1.6, a3=a+uRot*2.5;
  vec3 c=vec3(0.);
  float saw=fract(a1*uTeeth/TAU);
  float edge=.80+.20*pow(1.-saw,1.7);
  if(r<edge && r>.66){
    float t=(r-.66)/(edge-.66);
    c=mix(uC1*1.15,uC4*2.0,pow(t,1.4));
    float win=step(.69,r)*step(r,.77)*step(.5,fract(a2*uTeeth*.5/TAU+.25));
    c*=1.-.7*win;
    c+=uC4*1.8*smoothstep(edge-.04,edge,r);
  }
  c+=uC4*1.7*L(r,.625,.008)+uC3*1.8*L(r,.585,.007)+uC1*1.6*L(r,.552,.006);
  // outer lotus tier – 16 scalloped petals, jade → galaxy blue with a gold edge
  float pa=abs(cos(a2*8.));
  float pr=.30+.25*pow(pa,.65);
  if(r>.30 && r<pr && r<.55){
    float t=(r-.30)/(pr-.30);
    vec3 pc=mix(uC3,uC2,t)*(.65+.9*t);
    pc=mix(pc,uC1*2.1,step(pr-.02,r));
    c=pc;
  }
  // twelve fine spokes – the wheel of time
  float sp=step(.972,abs(cos(a2*6.)));
  c+=uC4*1.5*sp*step(.30,r)*step(r,.60);
  // inner lotus tier – 8 interlocked petals, gold → diamond
  float pb=abs(cos(a3*4.));
  float qr=.12+.22*pow(pb,.8);
  if(r>.12 && r<qr){
    float t=(r-.12)/(qr-.12);
    c=mix(uC1*1.5,uC4*2.2,t*t);
    c=mix(c,uC2*1.2,step(qr-.018,r)*.8);
  }
  float star=.075+.06*pow(abs(cos(a3*4.)),5.);
  if(r<star) c=uC4*3.4;
  else if(r<.115) c=mix(c,uC1*2.4,.8);
  c+=uC4*1.8*L(r,.128,.005);
  return c;
}

// ---- 1 · Flat mandala (floor, back-plate, expanding rings): multi-tier, counter-rotating, geometric
vec3 mandala(vec2 p){
  float r=length(p), a=atan(p.y,p.x);
  float ra=uRot, rb=-uRot*1.35, rc=uRot*.8, rd=-uRot*2.0;
  vec3 c=vec3(0.);
  c+=uC1*2.1*L(r,.965,.012)+uC4*1.7*L(r,.925,.005);
  c+=uC1*1.5*step(.5,fract((a+ra)*96./TAU))*step(.875,r)*step(r,.912);
  // twelve-petal lotus outline
  float pa=abs(cos((a+rb)*6.));
  float pr=.60+.26*pow(pa,.7);
  c+=uC2*2.3*step(abs(r-pr),.011)*step(.6,r);
  c+=uC2*.20*step(r,pr)*step(.6,r);
  c+=uC3*1.8*L(r,.60,.006);
  // hexagram of two interlocked triangles
  vec2 q=rot(rc)*p;
  float h1=polyD(q,3.,.56), h2=polyD(vec2(q.x,-q.y),3.,.56);
  c+=uC1*2.0*(step(abs(h1),.009)+step(abs(h2),.009))*step(r,.66);
  // rune dots
  float dots=step(.7,fract((a-rc)*24./TAU))*step(.965,1.-abs(fract((a-rc)*24./TAU)-.5)*0.0)*L(r,.495,.012);
  c+=uC4*1.8*dots;
  c+=uC3*1.9*L(r,.40,.01);
  // eight inner petals
  float pb=abs(cos((a+rd)*4.));
  float qr=.12+.24*pow(pb,.9);
  if(r<qr && r>.12) c+=mix(uC1,uC4,(r-.12)/.26)*.55;
  c+=uC4*1.5*step(abs(r-qr),.008)*step(r,.4);
  c+=uC4*2.4*step(r,.07);
  return c;
}

// ---- 2 · Prabhamandala halo: 24 flame spikes, dotted rings, radiating needles
vec3 halo(vec2 p){
  float r=length(p), a=atan(p.y,p.x);
  vec3 c=vec3(0.);
  float sp=pow(abs(cos((a+uRot*.3)*12.)),2.5);
  float er=.74+.26*sp;
  if(r>.68 && r<er){
    float t=(r-.68)/(er-.68);
    c=mix(uC4*2.3,uC1*1.5,t)*(1.-t*.55);
  }
  c+=uC2*2.0*L(r,.64,.008)+uC4*1.4*L(r,.60,.004);
  c+=uC4*1.6*step(.5,fract((a-uRot)*48./TAU))*L(r,.56,.01);
  c+=uC1*.9*step(.96,abs(cos((a-uRot)*20.)))*step(.2,r)*step(r,.53);
  c+=uC2*.16*smoothstep(.6,.0,r);
  return c;
}

// ---- 3 · Solar corona: spiral silk arms and licking flame, banded for pixel-art
vec3 corona(vec2 p){
  float r=length(p); if(r>1.) discard;
  float a=atan(p.y,p.x);
  float k=smoothstep(1.,.38,r);
  float fl=fbm(vec2(a*5.+uT*1.5,r*10.-uT*5.));
  float arms=.5+.5*sin((a*3.+r*7.-uT*7.*uK)*2.+fbm(vec2(a*3.,r*4.-uT*3.))*5.);
  float Lm=k*(.15+.75*arms*(.5+fl));
  float b=bandf(Lm,5.);
  if(b<.01) discard;
  vec3 col=mix(mix(uC2,uC1,smoothstep(.0,.6,b)),uC4,smoothstep(.7,1.,b));
  return col*(.4+2.4*b);
}

// ---- 4 · Star flare (camera-facing): 4/8/16 needle rays + expanding ring
vec3 flare(vec2 p){
  float r=length(p), a=atan(p.y,p.x);
  float ray=pow(abs(cos(a*4.+uRot)),30.)+.55*pow(abs(cos(a*6.-uRot*1.3)),60.)+.35*pow(abs(cos(a*12.+uRot*.5)),90.);
  float f=ray*smoothstep(1.,.05,r)*1.4+exp(-r*7.)*2.2+smoothstep(.05,.0,abs(r-uK))*1.2;
  if(f<.06) discard;
  float b=bandf(f/2.,6.);
  return mix(uC1,uC4,smoothstep(.3,.9,b))*(.5+2.8*b);
}

// ---- 5 · Supernova shell: turbulent plasma, white core → gold → ember → galaxy blue rim, eroding as it fades
vec3 nova(){
  float f=abs(dot(normalize(vN),normalize(vV)));
  float n=fbm(vW.xz*.55+vW.y*.4+uT*1.1)*.6+fbm(vW.zy*.8-uT*1.7)*.4;
  float heat=f*.85+n*.7-uK*.35;
  if(heat<.12) discard;
  float b=bandf(heat,6.);
  vec3 col=b>.85?uC4*3.2:b>.6?mix(uC4,uC1,.5)*2.4:b>.35?uC1*1.9:b>.15?mix(uC1,vec3(1.,.35,.05),.6)*1.3:uC2*1.1;
  return col;
}

// ---- 6 · Lotus petal: jade/gold/azure base → diamond tip, edge glow, midrib
vec3 petal(){
  float v=vUv.y; float w=sin(PI*pow(v,.72))*.95+.05;
  float e=abs(vUv.x-.5)*2./max(w,.06);
  float edge=smoothstep(.78,.96,e);
  float rib=step(abs(vUv.x-.5)*2.,.045/max(w,.2));
  vec3 base=mix(uC1,uC2,pow(v,1.3))*(1.+.9*v);
  base=mix(base,uC3*2.2,edge);
  base+=uC4*1.4*rib*(1.-v*.4);
  base+=uC4*pow(v,6.)*1.2;
  return floor(base*5.)/5.*.62;
}

void main(){
  vec2 p=(vUv-.5)*2.;
  p=floor(p*uPix+.5)/uPix;
  float r=length(p);
  vec3 c=vec3(0.);
  if(uMode<.5){ if(r>1.02) discard; c=chakra(p); }
  else if(uMode<1.5){ if(r>1.) discard; c=mandala(p); }
  else if(uMode<2.5){ if(r>1.) discard; c=halo(p); }
  else if(uMode<3.5){ c=corona(p); }
  else if(uMode<4.5){ c=flare(p); }
  else if(uMode<5.5){ c=nova(); }
  else { c=petal(); }
  c=mix(c,c+uC4*.9*step(.02,length(c)),uFlare);
  gl_FragColor=vec4(c*uA*.66,1.);
}`;

interface ShOpts { c1?: number; c2?: number; c3?: number; c4?: number; pix?: number; teeth?: number; k?: number }
const col = (c: number) => new THREE.Color(c);
function shMat(fx: FX, mode: number, o: ShOpts = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: {
      uT: fx.timeU, uMode: { value: mode }, uRot: { value: 0 }, uA: { value: 1 }, uPix: { value: o.pix ?? 160 }, uTeeth: { value: o.teeth ?? 36 }, uFlare: { value: 0 }, uK: { value: o.k ?? 1 },
      uC1: { value: col(o.c1 ?? GOLD) }, uC2: { value: col(o.c2 ?? GALAXY) }, uC3: { value: col(o.c3 ?? JADE) }, uC4: { value: col(o.c4 ?? DIAM) },
    },
  });
}
const uni = (m: THREE.Mesh) => (m.material as THREE.ShaderMaterial).uniforms;

// ------------------------------------------------------------------ Sudarshana Chakra (3D blade + mandala faces + corona)
let BLADE: THREE.BufferGeometry | null = null;
function bladeGeometry() {
  if (BLADE) return BLADE;
  const N = 48, dA = TAU / N, sh = new THREE.Shape();
  for (let i = 0; i < N; i++) {
    const a0 = i * dA;
    const pts: [number, number][] = [[1.0, a0], [.862, a0 + dA * .5], [.80, a0 + dA * .985]];
    pts.forEach(([r, a], j) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i === 0 && j === 0) sh.moveTo(x, y); else sh.lineTo(x, y); });
  }
  sh.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 0, .27, 0, TAU, true); sh.holes.push(hole);
  BLADE = new THREE.ExtrudeGeometry(sh, { depth: .09, bevelEnabled: true, bevelThickness: .03, bevelSize: .018, bevelSegments: 1, curveSegments: 1 });
  BLADE.translate(0, 0, -.045);
  return BLADE;
}

export interface Chakra { group: THREE.Group; mats: THREE.ShaderMaterial[]; rot: number; spin(dt: number, rate: number): void; flare(v: number): void }
export function makeChakra(fx: FX, r: number, o: { teeth?: number; corona?: boolean; pix?: number; c1?: number; c4?: number } = {}): Chakra {
  const group = new THREE.Group(), geo = bladeGeometry().clone();
  const blade = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xe0a828, metalness: .85, roughness: .3, emissive: 0x7a4a00, emissiveIntensity: .75, flatShading: true }));
  group.add(blade);
  const mats: THREE.ShaderMaterial[] = [];
  const face = (z: number, flip: boolean) => {
    const m = shMat(fx, 0, { teeth: o.teeth ?? 36, pix: o.pix ?? 128, c1: o.c1, c4: o.c4 });
    const q = new THREE.Mesh(fx.planeGeo, m); q.scale.setScalar(2); q.position.z = z; if (flip) q.rotation.y = Math.PI;
    group.add(q); mats.push(m); return m;
  };
  face(.092, false); const back = face(-.092, true);
  const front = mats[0];
  if (o.corona) {
    const m = shMat(fx, 3, { pix: 128, c1: o.c1 ?? GOLD }); m.uniforms.uA.value = .55;
    const q = new THREE.Mesh(fx.planeGeo, m); q.scale.setScalar(2 * 1.9); group.add(q); mats.push(m);
  }
  group.scale.setScalar(r);
  const ch: Chakra = {
    group, mats, rot: 0,
    spin(dt, rate) { ch.rot += dt * rate; front.uniforms.uRot.value = ch.rot; back.uniforms.uRot.value = -ch.rot; blade.rotation.z = -ch.rot; },
    flare(v) { for (const m of mats) m.uniforms.uFlare.value = v; },
  };
  return ch;
}

// ------------------------------------------------------------------ cosmic lotus (spring-driven petals)
function makeLotus(fx: FX, r: number, layers: number) {
  const g = new THREE.Group(), petals: { m: THREE.Mesh; l: number }[] = [];
  const PAL: [number, number, number][] = [[JADE, DIAM, GOLD], [SOLAR, GOLD, DIAM], [GALAXY, AZURE, DIAM], [JADE, AZURE, DIAM]];
  for (let l = 0; l < layers; l++) {
    const n = 8 + l * 4, len = r * (1 - l * .13), geo = petalGeo(len, len * .55), p = PAL[l % PAL.length];
    const mat = shMat(fx, 6, { c1: p[0], c2: p[1], c3: p[2] });
    for (let i = 0; i < n; i++) {
      const holder = new THREE.Group(); holder.rotation.y = (i / n) * TAU + l * .33; g.add(holder);
      const m = new THREE.Mesh(geo, mat); holder.add(m); petals.push({ m, l });
    }
  }
  const open = (o: number, age = 0) => petals.forEach(({ m, l }) => { m.rotation.x = -Math.PI / 2 + lerp(1.35, .05, o * (1.08 - l * .08)) + Math.sin(age * 2 + l) * .02; });
  open(0);
  return { group: g, open };
}

// ------------------------------------------------------------------ the script
interface Vars { hand0?: THREE.Vector3; curve?: THREE.CatmullRomCurve3; p0?: number; p1?: number; end?: THREE.Vector3; nEnd?: THREE.Vector3;
  cTop?: THREE.Vector3; pos?: THREE.Vector3; last?: THREE.Vector3; vel?: THREE.Vector3; bank?: number; nova?: boolean; O?: THREE.Vector3;
}
const PASS = [[2.9, 3.55], [3.55, 4.15], [4.15, 4.6]] as const;

function script(s: ArtScene) {
  const { c, v, g } = s, fx = g.fx, vars = s.vars as Vars, f = s.fwd, rt = s.right;
  const render = !g.headless;
  const put = <T extends THREE.Object3D>(obj: T, life: number, update: (a: number, dt: number, age: number) => void, delay = 0) =>
    s.vfx.attach(obj, life, (k, dt) => update(1 - k, dt, (1 - k) * life), delay);
  const H = () => c.pos.clone().add(V(0, 3.05, 0)).addScaledVector(f, 0.9);
  const VC = () => s.vpos(1.1);
  const at3 = (a: THREE.Vector3, ff: number, rr: number, uu: number) => a.clone().addScaledVector(f, ff).addScaledVector(rt, rr).add(V(0, uu, 0));
  const flat = (mode: number, r: number, o: ShOpts = {}) => { const q = new THREE.Mesh(fx.planeGeo, shMat(fx, mode, o)); q.scale.setScalar(r * 2); return q; };
  const model = (c as unknown as { vm?: { chakraHold?: THREE.Object3D; lotusHold?: THREE.Object3D } }).vm;
  const hands = () => [model?.chakraHold, model?.lotusHold].filter(Boolean).map((o) => (o as THREE.Object3D).getWorldPosition(new THREE.Vector3()));
  const ember = (p: THREE.Vector3, sp: number, color: number, life = .45, size = .13) => fx.glow.spawn(p.x, p.y, p.z, rnd(-sp, sp), rnd(-sp * .3, sp), rnd(-sp, sp), life, size, color, 0, 1, { kind: P_EMBER, hdr: 2.4 });

  // ============================================================ 0.00 · TRIỆU THỈNH
  s.at(0, () => {
    s.place(c, s.rel(-7.5, 0, 0), s.origin); s.pose(c, P.cast, true); s.pose(v, P.float);
    vars.pos = H(); vars.last = H(); vars.vel = f.clone(); vars.bank = 1;
    // hero shot on Vishnu's raised palms
    s.cam({ pos: () => { const k = clamp01(s.t / 0.9); return s.cpos(1.1).addScaledVector(f, 6.8 - k * 1.0).addScaledVector(rt, 2.2 - k * .8); }, look: () => s.cpos(2.4), fov: 42, blend: 0 });
    s.grade(0x0a1436, .18);
    s.sfx.chord([0, 4, 7, 11], 147, 3, 'triangle', .05); s.sfx.bell(220, 2.4);
    s.say('Trật tự không thể bị phá vỡ. Hãy chứng kiến vòng quay của vũ trụ.');
    if (!render) return;
    // floor mandalas: foe is held inside a 3-tier counter-rotating array, Vishnu stands on a smaller one
    const fl = flat(1, 10.5); put(fl, 6.7, (a, dt, age) => { fl.position.set(s.origin.x, .1, s.origin.z); fl.rotation.set(-Math.PI / 2, 0, 0); const u = uni(fl); u.uRot.value = age * .55; u.uA.value = ease(clamp01(age / .7)) * (a > .92 ? (1 - a) / .08 : 1); fl.scale.setScalar(2 * 10.5 * (.55 + .45 * easeOut(clamp01(age / .8)))); });
    const f2 = flat(1, 6.4, { c1: AZURE, c2: GOLD }); put(f2, 6.7, (a, _d, age) => { f2.position.set(s.origin.x, .11, s.origin.z); f2.rotation.set(-Math.PI / 2, 0, 0); const u = uni(f2); u.uRot.value = -age * .9; u.uA.value = .85 * ease(clamp01(age / .9)) * (a > .92 ? (1 - a) / .08 : 1); });
    const fc = flat(1, 5.6); put(fc, 5.9, (a, _d, age) => { fc.position.set(c.pos.x, .1, c.pos.z); fc.rotation.set(-Math.PI / 2, 0, 0); const u = uni(fc); u.uRot.value = age * .7; u.uA.value = ease(clamp01(age / .5)) * (a > .9 ? (1 - a) / .1 : 1); fc.scale.setScalar(2 * 5.6 * easeOut(clamp01(age / .6))); });
    const fc2 = flat(1, 3.4, { c1: DIAM, c2: AZURE }); put(fc2, 5.9, (a, _d, age) => { fc2.position.set(c.pos.x, .12, c.pos.z); fc2.rotation.set(-Math.PI / 2, 0, 0); const u = uni(fc2); u.uRot.value = -age * 1.3; u.uA.value = .9 * clamp01(age / .5) * (a > .9 ? (1 - a) / .1 : 1); });
    void fl; void f2; void fc; void fc2;
    // Prabhamandala halo + big back-plate mandala behind Vishnu (counter-rotating)
    const halo = flat(2, 4.5); put(halo, 5.4, (a, _d, age) => { halo.position.copy(c.pos).add(V(0, 2.7, 0)).addScaledVector(f, -1.5); halo.lookAt(halo.position.clone().add(f)); const u = uni(halo); u.uRot.value = age * .9; u.uA.value = .8 * ease(clamp01(age / .6)) * (a > .88 ? (1 - a) / .12 : 1) * (1 + .1 * Math.sin(age * 5)); halo.scale.setScalar(2 * 4.5 * (.7 + .3 * easeOut(clamp01(age / .8)))); });
    const back = flat(1, 8.8, { c1: GOLD, c2: GALAXY }); put(back, 5.4, (a, _d, age) => { back.position.copy(c.pos).add(V(0, 5.2, 0)).addScaledVector(f, -3.4); back.lookAt(back.position.clone().add(f)); const u = uni(back); u.uRot.value = -age * .35; u.uA.value = .3 * ease(clamp01(age / .9)) * (a > .88 ? (1 - a) / .12 : 1); });
    void halo; void back;
    // four-armed pháp tướng: blue galaxy body wrapped by a larger gold aura body
    const rep = (color: number, scale: number, back2: number, op: number) => s.vfx.replica(c, color, 5.4, { scale, opacity: op, upd: (r, a, _d) => { r.position.copy(c.pos).addScaledVector(f, -back2); r.position.y = c.pos.y * 0.2; r.scale.setScalar(scale * (1 + .012 * Math.sin(a * 40) )); } });
    rep(0x3a78ff, 5.2, 8.6, .26); rep(GOLD, 5.9, 9.8, .14);
    // lotus beneath the levitating deity
    const lt = makeLotus(fx, 3.7, 3); put(lt.group, 5.4, (a, _d, age) => { lt.group.position.set(c.pos.x, c.pos.y + .06, c.pos.z); lt.open(Math.min(1.1, spring((age - .25) / 1.0)), age); lt.group.rotation.y = age * .25; lt.group.scale.setScalar(a > .9 ? Math.max(.01, (1 - a) / .1) : 1); });
    s.vfx.particles({ at: c.pos.clone().setY(.2), n: 260, spread: 'up', speed: 6, life: 1.8, colors: [AZURE, GOLD], size: .12, drag: .8, gravity: -1.4, radius: 5 });
  });
  s.at(0.35, () => s.pose(c, P.armsWide));
  s.at(0.9, () => { s.pose(c, P.point); s.orbit(VC, 8.6, 2.7, -.7, .55, 54, .35); s.sfx.riser(.8, 300, 2400, 'triangle', .07); });
  s.at(1.7, () => {
    s.pose(c, P.cast);
    s.cam({ pos: () => { const k = clamp01((s.t - 1.7) / 1.4); return s.cpos(2.4).addScaledVector(f, 5.6 - k * .6).addScaledVector(rt, 6.6 - k * 2.2); }, look: () => s.cpos(3.5), fov: 54, blend: .3 });
  });

  // eight lesser chakras (Ashta-Luân): ring up around Vishnu → orbit-cut the foe → spiral back into his palm
  s.at(0.3, () => {
    s.sfx.shimmer(1.4, 1600); s.sfx.whoosh(.5, 2400, .35);
    if (!render) return;
    // Keep all eight distinct blades in both presets; simplify the surrounding light in Nhẹ.
    for (let i = 0; i < 8; i++) {
      const ch = makeChakra(fx, .62, { teeth: 28, pix: 96 });
      const a0 = (i / 8) * TAU, tilt = i * .42;
      const ring = (T: number) => { const k = clamp01((T - .3) / .6), R = lerp(.3, 2.7, easeOut(k)), a = a0 + (T - .3) * 7; return s.cpos(2.3).addScaledVector(rt, Math.cos(a) * R).addScaledVector(f, Math.sin(a) * R).add(V(0, Math.sin(a * 2) * .22, 0)); };
      const orb = (T: number) => {
        const e2 = ease(clamp01((T - 1.7) / .7)), R = lerp(2.55, .25, e2), a = a0 + (T - .9) * lerp(9, 16, e2);
        const ctr = VC().lerp(H(), e2), x = Math.cos(a) * R, y = Math.sin(a) * R;
        return ctr.add(V(Math.cos(tilt) * x, y, Math.sin(tilt) * x));
      };
      const prev = new THREE.Vector3();
      put(ch.group, 2.15, (_a, dt) => {
        const T = s.t; let p: THREE.Vector3;
        if (T < .9) p = ring(T); else if (T < 1.3) p = ring(T).lerp(orb(T), ease((T - .9) / .4)); else p = orb(T);
        ch.group.position.copy(p); ch.group.lookAt(T < .9 ? s.cpos(2.3) : T < 1.7 ? VC() : H());
        ch.spin(dt, 40); const k = clamp01((T - 2.15) / .25); ch.group.scale.setScalar(.62 * (T < .45 ? easeOut(clamp01((T - .3) / .15)) : 1) * (1 - easeIn(k) * .6));
        if (Math.random() < .5) ember(p, 1.2, i % 2 ? GOLD : AZURE, .35, .1);
        prev.copy(p);
      }, 0);
    }
  });
  s.every(0.9, 1.7, 0.1, (i) => {
    s.hit(0.02, { sfx: 'light', power: .35 }); s.sfx.slash(1.4 + (i % 3) * .1);
    s.vfx.crescent(s.vpos(1.1), rnd(0, TAU), rnd(-1.2, 1.2), 2.9, i % 2 ? AZURE : GOLD, DIAM, .28, { width: .22, pitch: rnd(-1.4, 0) });
    s.vfx.particles({ at: s.vpos(1.1), n: 40, speed: 9, life: .45, colors: [DIAM, GOLD], size: .1, drag: 3 });
  });

  // victim hangs in the array; Vishnu levitates on the lotus until the supernova, then lands
  s.span(0.5, 5.34, () => { const hv = lerp(0, 1.6, ease(clamp01((s.t - .5) / 1.8))) + Math.sin(s.t * 2.2) * .12; v.pos.y = lerp(v.pos.y, hv, 1 - Math.exp(-8 * s.dt)); });
  s.span(1.5, 6.4, () => { const hc = s.t < 5.45 ? lerp(0, 1.15, ease(clamp01((s.t - 1.5) / 1.0))) + Math.sin(s.t * 1.7) * .1 : 0; c.pos.y = lerp(c.pos.y, hc, 1 - Math.exp(-(s.t < 5.45 ? 6 : 4) * s.dt)); });
  // glints in the visible hands so the effect is tied to the gestures
  s.span(0.3, 2.9, () => { if (!render) return; for (const p of hands()) { if (Math.random() < .7) ember(p, 1.8, Math.random() < .5 ? GOLD : DIAM, .5, .12); } });

  // ============================================================ 2.40 · ĐẠI LUÂN
  s.at(2.4, () => {
    s.flash(.45); s.shake(.4); s.sfx.bell(440, 2); s.sfx.boom(.9); s.pose(c, P.cast);
    if (!render) return;
    const hp = hands()[0] ?? H(); vars.hand0 = hp.clone();
    const big = makeChakra(fx, 1, { teeth: 48, corona: true, pix: 192 });
    big.group.name = 'art-vishnu-sudarshana'; vars.pos = hp.clone();
    const tmpN = new THREE.Vector3(), tmpU = new THREE.Vector3(), tmpW = new THREE.Vector3();
    const orient = (n: THREE.Vector3) => big.group.quaternion.setFromUnitVectors(Z, n);
    put(big.group, 3.0, (_a, dt) => {
      const T = s.t; if (T > 5.34) { big.group.visible = false; return; }
      let rad = 2.7, rate = 110; const p = vars.pos!;
      if (T < PASS[0][0]) {
        const k = clamp01((T - 2.4) / .5), e = ease(clamp01(k * 1.5));
        p.lerpVectors(vars.hand0!, H(), e); p.y += Math.sin(T * 8) * .04;
        rad = 2.7 * Math.min(1.12, spring(k)) + .02; rate = 18 + k * 90; tmpN.copy(f);
      } else if (T < PASS[2][1]) {
        const n = T < PASS[0][1] ? 0 : T < PASS[1][1] ? 1 : 2, [t0, t1] = PASS[n];
        if (vars.p0 !== t0) {
          vars.p0 = t0; vars.p1 = t1; const C = VC(), p0 = n === 0 ? H() : vars.end!.clone();
          const pts = n === 0 ? [p0, at3(C, -5, 6, 2.2), C, at3(C, 5, -6, -.2), at3(C, 9, -3, 3.5)]
            : n === 1 ? [p0, at3(C, 5, 5.5, 3), C, at3(C, -5, -5, 1), at3(C, -7, 2, 5)]
              : [p0, at3(C, 1.5, 3.5, 9), C, at3(C, -2.5, -3, -1.1), at3(C, -6, -1, 2.5)];
          vars.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); vars.bank = (vars.bank ?? 1) * -1;
        }
        const u = clamp01((T - t0) / (t1 - t0)), uu = lerp(u, ease(u), .35);
        vars.curve!.getPoint(uu, p); vars.end = p.clone(); rad = 2.6 * (1 + .03 * Math.sin(T * 45));
        tmpN.copy(vars.vel!);
        if (n === 2 && u > .7) { /* vertical finish */ }
        const nrm = tmpU.crossVectors(vars.vel!, UP); if (nrm.lengthSq() < 1e-4) nrm.copy(rt); nrm.normalize();
        tmpN.crossVectors(vars.vel!, nrm).normalize().applyAxisAngle(vars.vel!, vars.bank! * 1.0); vars.nEnd = tmpN.clone();
      } else if (T < 5.0) {
        if (!vars.cTop) vars.cTop = VC().add(V(0, 15, 0));
        const k = clamp01((T - 4.6) / .4), e = ease(k);
        p.lerpVectors(vars.end!, vars.cTop, e).addScaledVector(rt, Math.sin(k * Math.PI * 2) * 2.2 * (1 - k));
        rad = lerp(2.6, 6.4, e); rate = 140; tmpN.copy(vars.nEnd ?? f).lerp(UP, e).normalize();
      } else {
        const k = clamp01((T - 5.0) / .34), e = k * k * k, tgt = VC().add(V(0, .2, 0));
        p.lerpVectors(vars.cTop!, tgt, e); rad = 6.4; rate = 170; tmpN.copy(UP);
      }
      // instantaneous velocity (drives the disc's banked orientation and the sparks)
      tmpW.copy(p).sub(vars.last!); if (tmpW.lengthSq() > 1e-6 && dt > 0) vars.vel!.copy(tmpW).normalize(); vars.last!.copy(p);
      big.group.position.copy(p); big.group.scale.setScalar(rad); orient(tmpN); big.spin(dt, rate);
      big.flare(T > 4.6 ? clamp01((T - 4.6) / .7) * .5 : 0);
      if (T >= PASS[0][0]) { // rim sparks + embers: razor edge throwing solar fire
        const u1 = tmpU.crossVectors(tmpN, UP).normalize();
        for (let i = 0; i < 5; i++) { const ph = Math.random() * TAU, q = p.clone().addScaledVector(u1, Math.cos(ph) * rad * .97).addScaledVector(tmpW.crossVectors(tmpN, u1), Math.sin(ph) * rad * .97); ember(q, 2.4, [DIAM, GOLD, SOLAR, AZURE][i & 3], .5, .14); }
      }
    });
    // impulse of birth: the Great Chakra tears open above the palm
    s.vfx.shock(hp, 5.5, AZURE, .6); s.vfx.shock(hp, 3, GOLD, .45);
    s.vfx.particles({ at: hp, n: 300, speed: 12, life: .8, colors: [DIAM, GOLD], size: .14, drag: 2.2 });
    fx.light(hp, GOLD, 22, .8, 12); g.post.shockAt(hp, .9, 1.3, .6);
  });
  // concentric pháp-luân rings unfold from the palm toward the foe
  s.at(2.45, () => {
    if (!render) return;
    for (let i = 0; i < (s.full ? 5 : 3); i++) {
      const q = flat(1, 1, { c1: i % 2 ? AZURE : GOLD, c2: i % 2 ? GOLD : GALAXY });
      put(q, .95, (a, _d, age) => { const k = easeOut(a); q.position.copy(H()).addScaledVector(f, 1.2 + k * 8.5); q.lookAt(q.position.clone().add(f)); q.scale.setScalar(2 * lerp(1.2, 4.8 + i * .3, k)); const u = uni(q); u.uRot.value = (i % 2 ? -1 : 1) * age * 4; u.uA.value = (1 - a) * clamp01(age / .08); }, i * .09);
    }
    s.vfx.glyph(H().addScaledVector(f, -.5), 3.4, GOLD, 'rune', 1.4, { vertical: true, face: f.clone(), spin: 1.5 });
  });
  s.every(2.45, 2.9, 0.15, () => { s.hit(0.02, { sfx: 'light', power: .3 }); s.vfx.shock(s.vpos(1.1), 3.4, AZURE, .35, { flat: true }); });
  s.at(2.85, () => {
    s.pose(c, P.throwFwd);
    s.cam({ pos: () => s.cpos(2.0).addScaledVector(f, 1.0).addScaledVector(rt, 5.2), look: () => s.cpos(2.6).addScaledVector(f, 5), fov: 52, blend: .15 });
    s.sfx.whoosh(.8, 3200, .5); s.sfx.riser(.5, 200, 2600, 'sawtooth', .08);
  });

  // ============================================================ 2.90 · CẮT XUYÊN — three passes
  s.at(2.9, () => {
    s.grade(0x0a1436, .22); s.flash(.3);
    s.cam({ pos: () => at3(VC(), -2, -9.5, 1.6), look: () => VC().add(V(0, .2, 0)), fov: 52, blend: .12 });
    if (!render) return;
    // fire-silk ribbons: gold, diamond and galaxy-blue bands trail the edge
    const get = () => vars.pos!.clone();
    s.vfx.ribbon(get, GOLD, 2.6, 2.5, { len: 36 }); if (s.full) s.vfx.ribbon(get, DIAM, 1.1, 2.5, { len: 30 }); s.vfx.ribbon(get, AZURE, 3.6, 2.5, { len: 42, up: V(1, 0, 0) }); if (s.full) s.vfx.ribbon(get, SOLAR, 2.0, 2.5, { len: 26, up: V(0, 0, 1) });
  });
  s.at(3.55, () => { s.pose(c, P.slashSide); s.cam({ pos: () => at3(VC(), 4, 8.5, 3.2), look: () => VC(), fov: 50, blend: .12 }); });
  s.at(4.15, () => { s.pose(c, P.slashBack); s.low(VC, 8.5, -.5, 50, .12); });
  const passHit = (n: number) => {
    const C = VC(), yaw = Math.atan2(f.x, f.z) + [0.6, -0.7, 1.57][n];
    s.hit(0.1, { sfx: 'heavy', power: .9 }); s.stop(.055); s.shake(.55); s.sfx.slash(1.2 + n * .15); s.sfx.boom(.5);
    s.vfx.crescent(C, yaw, [.7, -.7, 0][n], 5.4, GOLD, DIAM, .4, { width: .3, pitch: [-1.2, -.4, 0][n], arc: Math.PI * 1.35 });
    s.vfx.crescent(C, yaw + .15, [.7, -.7, 0][n], 6.4, AZURE, GALAXY, .45, { width: .24, pitch: [-1.2, -.4, 0][n], arc: Math.PI * 1.2 });
    s.vfx.particles({ at: C, n: 160, speed: 16, life: .7, colors: [DIAM, GOLD], size: .13, drag: 2.5, spread: 'disc' });
    s.vfx.shock(C, 5.2, AZURE, .5, { flat: true }); s.vfx.shock(C, 2.6, DIAM, .3);
    fx.light(C, GOLD, 18, .35, 11); g.post.shockAt(C, .8, 1.3, .5);
  };
  s.at((PASS[0][0] + PASS[0][1]) / 2, () => passHit(0));
  s.at((PASS[1][0] + PASS[1][1]) / 2, () => passHit(1));
  s.at((PASS[2][0] + PASS[2][1]) / 2, () => passHit(2));

  // ============================================================ 4.60 · THĂNG / GIÁNG
  s.at(4.6, () => {
    s.pose(c, P.cast); s.grade(0x050a24, .38);
    s.cam({ pos: () => at3(VC(), -17, 2.5, 1.0), look: () => VC().add(V(0, 8.5, 0)), fov: 60, blend: .2 });
    s.vfx.pillar(s.origin.clone(), 1.0, 30, DIAM, GOLD, .42, 'light'); s.vfx.pillar(s.origin.clone(), 2.4, 30, AZURE, GALAXY, .42, 'spiral');
    s.vfx.shock(s.origin.clone().setY(.2), 12, GOLD, .7, { ground: true }); s.sfx.riser(.7, 120, 3200, 'sawtooth', .12); s.sfx.chord([0, 4, 7, 12], 98, 1.2, 'triangle', .06);
    // victim is locked: the array flares white
    fx.light(VC(), AZURE, 28, .8, 9);
  });
  s.at(5.0, () => {
    s.pose(c, P.slam);
    s.cam({ pos: () => at3(VC(), -12, 5, 4), look: () => VC().add(V(0, 5, 0)), fov: 56, blend: .1 });
    s.sfx.whoosh(.4, 900, .6);
  });

  // ============================================================ 5.30 · SIÊU TÂN TINH
  s.at(5.3, () => {
    const C = VC(), O = s.origin.clone(); vars.O = O;
    s.hit(0.2, { sfx: 'huge', power: 1.3 }); s.flash(1); s.stop(.12); s.shake(1.2); g.post.impactFrame(.14, DIAM);
    s.grade(0xfff0c0, .28); s.pose(c, P.guard);
    s.vfx.crater(O, 7.5, 0x302010); g.world.tint(O.x, O.z, 10, GOLD, .8, .06);
    s.sfx.boom(2.4); s.sfx.bell(880, 2.6); s.sfx.chord([0, 4, 7, 12, 16], 196, 3, 'sine', .08);
    s.cam({ pos: () => O.clone().add(V(Math.sin(Math.atan2(f.x, f.z) + 2.2) * 16, 2.6 + (s.t - 5.3) * 1.4, Math.cos(Math.atan2(f.x, f.z) + 2.2) * 16)), look: () => O.clone().setY(3), fov: 62, blend: .08 });
    if (!render) return;
    // supernova plasma shell + galaxy shock shells
    const nv = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), shMat(fx, 5, { c1: GOLD, c2: GALAXY, c4: DIAM, k: 0 }));
    put(nv, .8, (a) => { nv.position.copy(C); nv.scale.setScalar(lerp(.6, 5.0, easeOut(a))); const u = uni(nv); u.uK.value = a; u.uA.value = Math.pow(1 - a, 2) * .85; nv.rotation.y += .05; });
    const star = flat(4, 12, { c1: GOLD, c4: DIAM });
    put(star, .7, (a, _d, age) => { if (g.camera) star.quaternion.copy(g.camera.quaternion); star.position.copy(C); const u = uni(star); u.uRot.value = age * .9; u.uK.value = easeOut(a) * .9; u.uA.value = (1 - a) * (1 - a) * .8; star.scale.setScalar(2 * 12 * (.6 + .4 * easeOut(clamp01(a * 3)))); });
    s.vfx.shock(C, 15, GALAXY, 1.0); s.vfx.shock(C, 9, DIAM, .7); s.vfx.shock(O.clone().setY(.2), 36, AZURE, 1.4, { ground: true }); s.vfx.shock(O.clone().setY(.25), 24, GOLD, 1.0, { ground: true });
    s.vfx.pillar(O.clone(), 2.2, 46, DIAM, GOLD, .9, 'light'); s.vfx.pillar(O.clone(), 5, 42, AZURE, GALAXY, 1.1, 'spiral');
    // trận đồ vĩ đại: giant floor mandala snaps open and flares white
    const big = flat(1, 26, { c1: GOLD, c2: AZURE });
    put(big, 1.9, (a, _d, age) => { big.position.set(O.x, .12, O.z); big.rotation.set(-Math.PI / 2, 0, 0); big.scale.setScalar(2 * 26 * easeOut(clamp01(age / .45))); const u = uni(big); u.uRot.value = age * 1.2; u.uFlare.value = Math.max(0, 1 - age * 1.4); u.uA.value = a > .6 ? (1 - a) / .4 : 1; });
    const mid = flat(1, 15, { c1: DIAM, c2: GOLD });
    put(mid, 1.9, (a, _d, age) => { mid.position.set(O.x, .13, O.z); mid.rotation.set(-Math.PI / 2, 0, 0); mid.scale.setScalar(2 * 15 * easeOut(clamp01(age / .35))); const u = uni(mid); u.uRot.value = -age * 1.8; u.uA.value = a > .6 ? (1 - a) / .4 : 1; });
    // giant lotus erupts with spring inertia
    const lt = makeLotus(fx, 10.5, 4);
    put(lt.group, 1.9, (a, _d, age) => { lt.group.position.set(O.x, .15, O.z); lt.open(Math.min(1.15, spring((age - .06) / .9)), age); lt.group.rotation.y = age * .6; lt.group.scale.setScalar(a > .65 ? Math.max(.01, (1 - a) / .35) : 1); });
    s.vfx.particles({ at: C, n: 700, speed: 22, life: 1.6, colors: [DIAM, GOLD], size: .14, drag: 1.4 });
    s.vfx.particles({ at: C, n: 500, speed: 16, life: 1.8, colors: [AZURE, GALAXY], size: .16, drag: 1.2, gravity: 2 });
    s.vfx.particles({ at: O.clone().setY(.3), n: 260, speed: 11, life: 1.6, colors: [JADE, DIAM], size: .14, drag: 1, spread: 'disc' });
    s.vfx.shards(C, 60, JADE, 9, 3, { kind: 'petal', emissive: JADE, size: 2.2 }); s.vfx.shards(C, 40, GOLD, 8, 3, { kind: 'petal', emissive: GOLD, size: 2 });
    fx.light(C, DIAM, 34, .9, 16); fx.light(C, GOLD, 26, 1.1, 10); g.post.shockAt(C, 1.8, 1.5, 1.0);
    // twelve chakras sweep the whole battlefield, edge-on, trailing solar silk
    for (let i = 0, N = s.full ? 12 : 6; i < N; i++) {
      const angle = i * TAU / N + .26, dir = V(Math.cos(angle), 0, Math.sin(angle)), ch = makeChakra(fx, 1.0, { teeth: 28, pix: 96 }), pos = new THREE.Vector3();
      put(ch.group, 1.2, (a, dt) => { const k = easeOut(a); pos.copy(O).addScaledVector(dir, 2 + k * 34).setY(.9 + Math.sin(a * 9 + i) * .4); ch.group.position.copy(pos); ch.group.lookAt(pos.clone().add(UP)); ch.group.rotateX(.5 * Math.sin(i)); ch.spin(dt, 70); ch.group.scale.setScalar(Math.max(.01, 1.1 * (1 - a * a))); });
      s.vfx.ribbon(() => pos.clone(), i % 2 ? GOLD : AZURE, 1.0, 1.2, { len: 16 });
    }
  });
  s.at(5.36, () => s.finish({ kb: 9, up: 10, koEchoUntil: 5.76 }));
  s.at(5.85, () => { s.grade(0x2a5cff, .08); s.top(() => vars.O ?? s.origin, 24, 60, .55); s.pose(c, P.cross); });
  s.at(6.35, () => { s.grade(0xffffff, 0); });
}

export const vishnuCataclysm: ArtDef = {
  id: 'vishnu', name: 'PHÁP LUÂN BẢO TỒN TỐI THƯỢNG', vi: 'Sudarshana Chakra Cataclysm — vạn mặt trời xoay, thiết lập lại trật tự', style: 'magic',
  trigger: { kind: 'shot', range: 28, speed: 34 }, dmg: 106, dur: 6.8, col: [0xffc43a, 0x4a8aff, 0x0a0a24],
  motif: { notes: [0, 4, 7, 11, 14], base: 294, type: 'triangle' },
  authoredResolution: true,
  shotProp(s, pos, dir) {
    if (s.g.headless) return null;
    const ch = makeChakra(s.g.fx, .47, { teeth: 28, pix: 96 });
    ch.group.name = 'art-vishnu-chakra-shot';
    return s.vfx.attach(ch.group, 2, (_k, dt) => {
      const p = pos(); ch.group.position.copy(p); ch.group.lookAt(p.clone().add(dir()));
      ch.group.rotateX(.9); ch.spin(dt, 33);
    });
  },
  script,
};
