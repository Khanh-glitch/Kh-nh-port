import * as THREE from 'three';
import type { Game } from '../../game';
import { NOISE } from '../vfx';
import { FireVolume } from '../lienHop/fx';
import { buildBlade, type BladeKind } from './geo';

/**
 * LIÊN HỢP · CỬU KIẾM MINH GIỚI — render parts. Every class owns its geometry/materials and is idempotently
 * disposable, so abort / KO / rematch / leave all end with an empty scene graph.
 */
const C = (c: number) => new THREE.Color(c);
export const PAL = {
  violet: 0xb070ff, violetHot: 0xe6d2ff, black: 0x07000f, red: 0xff2a40, redHot: 0xffb0a0, green: 0x39ffa0, greenHot: 0xc8ffe4, steel: 0x0a0a12,
};

abstract class Part {
  protected geos: THREE.BufferGeometry[] = []; protected mats: THREE.Material[] = [];
  protected disposed = false; readonly group = new THREE.Group();
  constructor(protected g: Game) { g.scene.add(this.group); }
  dispose() {
    if (this.disposed) return; this.disposed = true;
    this.group.removeFromParent();
    for (const m of this.mats) m.dispose(); for (const x of this.geos) x.dispose();
    this.extra();
  }
  protected extra() { /* hook */ }
}

/* =================================================================================== BLADE SHADERS */
const BLADE_VS = /* glsl */`
attribute float aT; attribute float aU; attribute float aPart; attribute float aRnd;
uniform float uBreak;
varying vec3 vW; varying float vT; varying float vU; varying float vPart; varying float vR;
void main(){
  vec3 p = position;
  vec3 dn = normalize(vec3(p.xy, .001) + vec3((aRnd-.5)*.9, (fract(aRnd*7.)-.5)*.9, aRnd*.7));
  p += dn * uBreak * (2. + aRnd*16.) * (.3 + aT);
  p *= 1. - uBreak*.35;
  vec4 w = modelMatrix * vec4(p,1.); vW = w.xyz; vT = aT; vU = aU; vPart = aPart; vR = aRnd;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BLADE_FS = /* glsl */`
uniform float uT, uKind, uGlow, uBreak, uAppear; uniform vec3 uA, uB, uC;
varying vec3 vW; varying float vT; varying float vU; varying float vPart; varying float vR;
void main(){
  float nz = fbm(vec2(vT*9., vU*5.) + vR*3.);
  if (uAppear < 1. && vT + nz*.3 > uAppear*1.3) discard;
  if (uBreak > .02 && vR < (uBreak-.5)*2.1) discard;
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); vec3 V = normalize(cameraPosition - vW); if (dot(N,V) < 0.) N = -N;
  vec3 L = normalize(vec3(.35,.8,.45));
  float dif = band(clamp(dot(N,L)*.5+.5, 0., 1.), 4.);
  float fres = pow(1. - clamp(dot(N,V), 0., 1.), 2.2);
  vec3 col;
  if (uKind < .5) {                                  // ---- Susanoo crystal
    vec3 base = mix(vec3(.05,.01,.16), uA*.34, dif);
    float vein = smoothstep(.6, .7, fbm(vec2(vT*16. + uT*.4, vU*7.) + vR*5.));
    float facet = step(.88, fract(sin(vR*91.7)*437.5)) * (.5 + .5*sin(uT*6. + vR*30.));
    col = base + uA*vein*(1.1 + uGlow)*1.5 + uB*fres*1.4 + vec3(1.,.85,1.)*facet*.9;
    col += uA*pow(vT, 3.)*uGlow*1.3;
  } else {                                           // ---- Diêm Vương black steel + Haki
    vec3 base = mix(vec3(.01,.01,.02), vec3(.10,.10,.14), dif);
    float spec = pow(max(dot(reflect(-L,N), V), 0.), 24.); base += vec3(.5,.55,.7)*spec*.5;
    float d = min(vU, 1. - vU);
    float hamon = (1. - smoothstep(.05, .13, d)) * (.6 + .4*vn(vec2(vT*30., uT)));
    float hk = fbm(vec2(vT*6. - uT*1.6, vU*3.) + vR);
    vec3 hc = mix(uA, uB, smoothstep(.4, .6, vn(vec2(vT*4. + uT*.3, floor(vU*6.)*1.7))));
    col = base + hc*smoothstep(.55, .75, hk)*(1. + uGlow)*1.7 + hc*fres*1.3 + vec3(.9)*hamon*.5 + hc*pow(vT,3.)*uGlow;
  }
  if (vPart > .5) { col = col*.35 + vec3(.02) + uC*step(.88, fract(vT*70.))*.9 + uA*fres*.5; }   // hilt: dark with trim
  col *= 1. - uBreak*.4;
  gl_FragColor = vec4(col, 1.);
}`;
const FLAME_VS = /* glsl */`
attribute float aT; attribute float aU; attribute float aRnd;
uniform float uT, uFlame, uBreak;
varying vec3 vW; varying float vT; varying float vU; varying float vR;
void main(){
  vec3 p = position;
  vec3 r = vec3(p.xy, 0.); float rl = length(r) + .0001;
  float amp = uFlame * (.18 + .9*aT) * (.6 + .4*sin(uT*7. + aT*18. + aU*9. + aRnd*6.));
  p += r/rl * amp * .55; p.z -= amp * 1.7 * aT;
  p += vec3(0., 0., 0.) ;
  vec4 w = modelMatrix * vec4(p,1.); vW = w.xyz; vT = aT; vU = aU; vR = aRnd;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FLAME_FS = /* glsl */`
uniform float uT, uFlame, uBreak; uniform vec3 uDark, uRim, uRim2;
varying vec3 vW; varying float vT; varying float vU; varying float vR;
void main(){
  if (uBreak > .1) discard;
  float n = fbm(vec2(vU*6. + vR*2., vT*10. - uT*3.2));
  float body = smoothstep(.36, .6, n + .28 - vT*.12);
  if (body < .02) discard;
  float edge = smoothstep(0., .18, body) * (1. - smoothstep(.18, .5, body));
  vec3 rim = mix(uRim, uRim2, smoothstep(.45, .55, vn(vec2(vT*5. + uT*.4, vR*8.))));
  vec3 col = uDark + rim * edge * 2.8;
  gl_FragColor = vec4(col, body*.92*min(1., uFlame*1.4));
}`;

interface BladeMat { body: THREE.ShaderMaterial; flame: THREE.ShaderMaterial; u: Record<string, THREE.IUniform> }
function bladeMat(g: Game, kind: BladeKind, a: number, b: number, c: number, dark: number, rim: number, rim2: number): BladeMat {
  const u = {
    uT: g.fx.timeU, uKind: { value: kind === 'crystal' ? 0 : 1 }, uGlow: { value: .3 }, uBreak: { value: 0 }, uAppear: { value: 1 },
    uA: { value: C(a) }, uB: { value: C(b) }, uC: { value: C(c) },
  };
  const body = new THREE.ShaderMaterial({ vertexShader: BLADE_VS, fragmentShader: NOISE + BLADE_FS, uniforms: u, side: THREE.DoubleSide, fog: false });
  const flame = new THREE.ShaderMaterial({
    vertexShader: FLAME_VS, fragmentShader: NOISE + FLAME_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uT: g.fx.timeU, uFlame: { value: 0 }, uBreak: u.uBreak, uDark: { value: C(dark) }, uRim: { value: C(rim) }, uRim2: { value: C(rim2) } },
  });
  return { body, flame, u };
}
const Z = new THREE.Vector3(0, 0, 1);
function orient(m: THREE.Object3D, hilt: THREE.Vector3, dir: THREE.Vector3, tangent: THREE.Vector3) {
  const z = dir.clone().normalize(), x = tangent.clone().addScaledVector(z, -tangent.dot(z)).normalize(), y = new THREE.Vector3().crossVectors(z, x);
  m.position.copy(hilt); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/* =========================================================================== NINE GIANT BLADES */
/** Đại Pháp Luân: nine colossal blades — crystal Susanoo (Saseke) alternating with black steel (Zoru). */
export class Giants extends Part {
  readonly n = 9; readonly L: number;
  readonly meshes: THREE.Mesh[] = []; readonly flames: THREE.Mesh[] = [];
  private cm: BladeMat; private sm: BladeMat;
  constructor(g: Game, L = 22, W = 1.15) {
    super(g); this.L = L;
    this.cm = bladeMat(g, 'crystal', PAL.violet, PAL.violetHot, 0xff8030, PAL.black, 0xa060ff, 0xe0c0ff);
    this.sm = bladeMat(g, 'steel', PAL.red, PAL.green, PAL.red, 0x080004, PAL.red, PAL.green);
    const gc = buildBlade('crystal', L, W), gs = buildBlade('steel', L, W);
    this.geos.push(gc, gs); this.mats.push(this.cm.body, this.cm.flame, this.sm.body, this.sm.flame);
    for (let i = 0; i < this.n; i++) {
      const crystal = i % 2 === 0, bm = crystal ? this.cm : this.sm, geo = crystal ? gc : gs;
      const m = new THREE.Mesh(geo, bm.body); m.frustumCulled = false; m.renderOrder = 3;
      const f = new THREE.Mesh(geo, bm.flame); f.frustumCulled = false; f.renderOrder = 4; f.visible = false;
      m.add(f); m.visible = false; this.meshes.push(m); this.flames.push(f); this.group.add(m);
    }
  }
  pose(i: number, hilt: THREE.Vector3, dir: THREE.Vector3, tangent: THREE.Vector3, grow: number) {
    const m = this.meshes[i]; m.visible = grow > .001;
    orient(m, hilt, dir, tangent); m.scale.set(.55 + .45 * grow, .55 + .45 * grow, Math.max(.001, grow));
  }
  tip(i: number) { return this.meshes[i].position.clone().addScaledVector(Z.clone().applyQuaternion(this.meshes[i].quaternion), this.L * this.meshes[i].scale.z); }
  setFx(o: { glow?: number; flame?: number; brk?: number; appear?: number }) {
    for (const bm of [this.cm, this.sm]) {
      if (o.glow !== undefined) bm.u.uGlow.value = o.glow;
      if (o.brk !== undefined) bm.u.uBreak.value = o.brk;
      if (o.appear !== undefined) bm.u.uAppear.value = o.appear;
      if (o.flame !== undefined) bm.flame.uniforms.uFlame.value = o.flame;
    }
    if (o.flame !== undefined) for (const f of this.flames) f.visible = o.flame > .02;
  }
}

/* ================================================================== KUSANAGI / ENMA SWORD RAIN */
export class SwordRain extends Part {
  readonly meshes: THREE.Mesh[] = []; readonly L: number;
  private km: BladeMat; private em: BladeMat;
  constructor(g: Game, readonly n = 24, L = 4.6, W = .3) {
    super(g); this.L = L;
    this.km = bladeMat(g, 'crystal', 0xd8b8ff, 0xffffff, 0xffffff, 0x10001e, 0xc8a0ff, 0xffffff);   // Kusanagi: white-violet light blade
    this.em = bladeMat(g, 'steel', PAL.red, PAL.green, PAL.red, 0x080004, PAL.red, PAL.green);      // Enma: haki-wrapped steel
    const gk = buildBlade('crystal', L, W), ge = buildBlade('steel', L, W);
    this.geos.push(gk, ge); this.mats.push(this.km.body, this.km.flame, this.em.body, this.em.flame);
    this.km.u.uGlow.value = 1; this.em.u.uGlow.value = 1;
    for (let i = 0; i < n; i++) {
      const k = i % 2 === 0, m = new THREE.Mesh(k ? gk : ge, (k ? this.km : this.em).body); m.frustumCulled = false; m.visible = false; m.renderOrder = 3;
      const f = new THREE.Mesh(k ? gk : ge, (k ? this.km : this.em).flame); f.frustumCulled = false; f.renderOrder = 4; m.add(f);
      this.meshes.push(m); this.group.add(m);
    }
    this.km.flame.uniforms.uFlame.value = .35; this.em.flame.uniforms.uFlame.value = .55;
  }
  setBreak(b: number) { this.km.u.uBreak.value = b; this.em.u.uBreak.value = b; }
  /** tip planted at `tip` (world), blade leaning by `lean` toward `inward` */
  place(i: number, tip: THREE.Vector3, inward: THREE.Vector3, lean: number, lift: number) {
    const m = this.meshes[i];
    const dir = new THREE.Vector3(0, -1, 0).multiplyScalar(Math.cos(lean)).addScaledVector(inward, Math.sin(lean)).normalize();
    const t = tip.clone().setY(tip.y + lift), hilt = t.clone().addScaledVector(dir, -this.L);
    orient(m, hilt, dir, new THREE.Vector3(-inward.z, 0, inward.x)); m.visible = true;
  }
}

/* =============================================================================== SHEET SHADERS */
const FLOOR_FS = /* glsl */`
uniform float uT, uReveal, uWheel, uPulse, uFlood, uSpin, uFade; uniform vec2 uO; varying vec3 vW;
const float PI = 3.14159265, TAU = 6.2831853;
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p-a, ba = b-a; float h = clamp(dot(pa,ba)/dot(ba,ba), 0., 1.); return length(pa - ba*h); }
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }
float tomoe(vec2 p){
  float head = length(p) - .055;
  float c1 = length(p - vec2(.040,.070)) - .088, c2 = length(p - vec2(.082,.082)) - .080;
  float tail = max(c1, -c2); tail = max(tail, -p.y - .01);
  return min(head, tail);
}
void main(){
  vec2 p = vW.xz - uO; float rr = length(p);
  float reveal = (1. - smoothstep(uReveal - 4., uReveal, rr));
  if (reveal < .002 || uFade < .002) discard;
  vec3 V = normalize(cameraPosition - vW); float fr = pow(1. - clamp(V.y, 0., 1.), 3.);
  vec2 q = floor(p*3.)/3.; float R = 18.; vec2 n = q/R; float rho = length(n); float ang = atan(n.y, n.x);
  // ---- obsidian mirror: deep glass + grazing-angle sky reflection + the wheel's reflected glow
  vec3 col = vec3(.010,.006,.026) + vec3(.06,.02,.15)*fr*.9;
  col += vec3(.03,.012,.07) * fbm(p*.06 + uT*.015) * (.4 + fr);
  col += vec3(.55,.2,.95) * exp(-rr*rr/338.) * uWheel * (.12 + .3*fr);
  float edge = 1. - smoothstep(0., 6., abs(rr - uReveal + 2.));
  vec3 VI = vec3(.62,.28,1.), RE = vec3(1.,.12,.2), GR = vec3(.2,1.,.55);
  vec3 pc = vec3(0.);
  // ---- Rinnegan: six concentric rings, iris glow, void pupil, six violet tomoe
  float rs[6] = float[6](.18,.29,.40,.52,.64,.74);
  float rings = 0.; for (int i = 0; i < 6; i++) rings += step(abs(rho - rs[i]), .0075);
  pc += VI * rings;
  pc += VI * (1. - smoothstep(.1, .76, rho)) * .13;
  col *= 1. - (1. - smoothstep(.06, .1, rho)) * .8;
  pc += VI * step(abs(rho - .105), .006) * 1.5;
  for (int i = 0; i < 6; i++) {
    float ak = uSpin + float(i)*TAU/6.;
    vec2 lp = rot(n - .475*vec2(cos(ak), sin(ak)), -(ak + PI*.5));
    float d = tomoe(lp); pc += vec3(.8,.45,1.) * step(d, 0.) * 1.4;
  }
  // ---- Cửu Kiếm Minh Giới: nine swords pointing inward + {9/4} star
  float sec = TAU/9., aa = ang + PI - uSpin*.6; float a2 = mod(aa, sec) - sec*.5; float idx = floor(aa/sec);
  vec2 sp = rho*vec2(cos(a2), sin(a2)); float by = abs(sp.y), bx = sp.x;
  float w = .021*smoothstep(.80,.90,bx) + step(.93,bx)*step(bx,.945)*.045 + step(.945,bx)*.008;
  float inB = step(.80,bx)*step(bx,.985)*step(by,w);
  vec3 sc = mod(idx, 2.) < .5 ? VI*1.15 : mix(RE, GR, step(.5, fract(sin(idx*12.9)*43758.)));
  pc += sc * inB * 1.5;
  float ln = 1.; for (int j = 0; j < 9; j++) {
    float a0 = float(j)*TAU/9. + uSpin*.4, a1 = a0 + 4.*TAU/9.;
    ln = min(ln, sdSeg(n, .76*vec2(cos(a0), sin(a0)), .76*vec2(cos(a1), sin(a1))));
  }
  pc += mix(RE, GR, step(.5, fract(ang*9./TAU))) * step(ln, .0058) * step(rho, .775) * 1.1;
  pc += VI * (step(abs(rho - .995), .007) + step(abs(rho - .78), .006)) * 1.2;
  float flick = .75 + .25*step(.5, h21(q*7. + floor(uT*7.)));
  col += pc * flick * (1.5 + uPulse*1.6) * (.55 + edge*1.1);
  // ---- Amaterasu flood (finale): black fire front over the glass, hellfire sparks behind it
  if (uFlood > 0.) {
    float fn = fbm(p*.22 + vec2(0., -uT*1.1)); float fm = (1. - smoothstep(uFlood - 1., uFlood + 1.5, rr));
    float body = smoothstep(.30, .58, fn + fm*.55 - .25);
    col = mix(col, vec3(.004,0.,.012), body*.92*fm);
    col += vec3(.55,.2,1.) * exp(-abs(rr - uFlood)*.55) * (.6 + fn) * 1.3;
    col += vec3(.15,1.,.5) * step(.86, fbm(p*.9 + uT)) * fm * body * 1.5;
  }
  gl_FragColor = vec4(col, reveal*uFade);
}`;
const DOME_FS = /* glsl */`
uniform float uT, uFade; uniform vec3 uMoon; varying vec3 vW;
void main(){
  vec3 d = normalize(vW - cameraPosition); float h = clamp(d.y, 0., 1.);
  vec3 col = mix(vec3(.05,0.,.09), vec3(.002,0.,.01), pow(h, .45));
  vec2 uv = d.xz/(abs(d.y) + .35);
  float nb = fbm(uv*1.6 + uT*.015); col += vec3(.12,.02,.22)*nb*nb*1.6*(1. - h*.5);
  col += vec3(.55,.02,.06)*exp(-h*14.)*.45;
  col += vec3(.9,.8,1.) * step(.9975, h21(floor(d.xz/(abs(d.y)+.2)*160.))) * step(.05, d.y) * .9;
  float ad = acos(clamp(dot(d, uMoon), -1., 1.)); float rs = .11;
  col = mix(col, vec3(.25,.17,.38), (1. - smoothstep(rs - .01, rs, ad))*.55);
  for (int i = 1; i <= 6; i++) col += vec3(.7,.35,1.) * (1. - smoothstep(0., .006, abs(ad - rs*float(i)/6.5))) * 1.3;
  col += vec3(.5,.2,1.) * exp(-ad*ad*180.) * .35;
  gl_FragColor = vec4(col*uFade, 1.);
}`;
const SHEET_VS = `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const MANDALA_FS = /* glsl */`
uniform float uT, uA, uSpin; varying vec2 vUv;
const float PI = 3.14159265, TAU = 6.2831853;
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p-a, ba = b-a; float h = clamp(dot(pa,ba)/dot(ba,ba), 0., 1.); return length(pa - ba*h); }
void main(){
  vec2 n = (vUv - .5)*2.; float rho = length(n); if (rho > 1.) discard; float ang = atan(n.y, n.x);
  vec3 VI = vec3(.62,.28,1.), RE = vec3(1.,.12,.2), GR = vec3(.2,1.,.55);
  vec3 c = VI * (1. - smoothstep(.2, 1., rho)) * .16;
  float ring = 0.; for (int i = 0; i < 6; i++) ring += step(abs(rho - (.22 + float(i)*.14)), .007);
  c += VI * ring * 1.3;
  float sec = TAU/9., aa = ang + PI + uSpin; float a2 = mod(aa, sec) - sec*.5; float idx = floor(aa/sec);
  vec2 sp = rho*vec2(cos(a2), sin(a2));
  float w = .03*smoothstep(.64,.74,sp.x) + step(.80,sp.x)*step(sp.x,.82)*.05;
  float inB = step(.64, sp.x)*step(sp.x, .90)*step(abs(sp.y), w);
  c += (mod(idx,2.) < .5 ? VI*1.2 : mix(RE, GR, step(.5, fract(sin(idx*12.9)*43758.)))) * inB * 1.6;
  float ln = 1.; for (int j = 0; j < 9; j++) { float a0 = float(j)*TAU/9. - uSpin*.7, a1 = a0 + 4.*TAU/9.; ln = min(ln, sdSeg(n, .6*vec2(cos(a0), sin(a0)), .6*vec2(cos(a1), sin(a1)))); }
  c += mix(RE, GR, step(.5, fract(ang*9./TAU))) * step(ln, .009) * 1.2;
  float tk = step(.5, fract((ang - uSpin*1.3)*60./TAU)) * step(.9, rho) * step(rho, .955);
  c += VI * tk * .9 + VI * (step(abs(rho - .985), .008)) * 1.3;
  c *= .8 + .2*sin(uT*3. + rho*20.);
  gl_FragColor = vec4(c*uA*1.8, min(1., (c.r + c.g + c.b)*uA));
}`;

/* ============================================================================ STAGE: MINH GIỚI */
export class MinhGioi extends Part {
  private floorU: Record<string, THREE.IUniform>; private domeU: Record<string, THREE.IUniform>; private manU: Record<string, THREE.IUniform>;
  readonly mandala: THREE.Mesh;
  readonly fires: { f: FireVolume; kind: 0 | 1; base: THREE.Vector3; ph: number }[] = [];
  readonly big: { f: FireVolume; base: THREE.Vector3; sc: THREE.Vector3 }[] = [];
  private arenaWas = true; private arenaHidden = false;
  constructor(g: Game, readonly O: THREE.Vector3, private full: boolean, wheelY: number) {
    super(g);
    const T = g.fx.timeU;
    const dm = new THREE.ShaderMaterial({ vertexShader: SHEET_VS, fragmentShader: NOISE + DOME_FS, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uT: T, uFade: { value: 0 }, uMoon: { value: new THREE.Vector3(.35, .32, -.88).normalize() } } });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(110, 40, 20), dm); dome.renderOrder = -6; dome.frustumCulled = false;
    this.domeU = dm.uniforms;
    const fm = new THREE.ShaderMaterial({ vertexShader: SHEET_VS, fragmentShader: NOISE + FLOOR_FS, transparent: true, depthWrite: false, fog: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uT: T, uReveal: { value: 0 }, uWheel: { value: 0 }, uPulse: { value: 0 }, uFlood: { value: 0 }, uSpin: { value: 0 }, uFade: { value: 1 }, uO: { value: new THREE.Vector2(O.x, O.z) } } });
    this.floorU = fm.uniforms;
    const fg = new THREE.CircleGeometry(80, 96); fg.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(fg, fm); floor.position.y = .02; floor.renderOrder = -5; floor.frustumCulled = false;
    const mm = new THREE.ShaderMaterial({ vertexShader: SHEET_VS, fragmentShader: NOISE + MANDALA_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uT: T, uA: { value: 0 }, uSpin: { value: 0 } } });
    this.manU = mm.uniforms;
    const mg = new THREE.PlaneGeometry(2, 2); mg.rotateX(-Math.PI / 2);
    this.mandala = new THREE.Mesh(mg, mm); this.mandala.position.set(O.x, wheelY, O.z); this.mandala.scale.setScalar(19); this.mandala.renderOrder = 2; this.mandala.frustumCulled = false; this.mandala.visible = false;
    this.group.add(dome, floor, this.mandala);
    this.geos.push(dome.geometry, fg, mg); this.mats.push(dm, fm, mm);
    // volumetric rim: Amaterasu black fire alternating with emerald Địa Ngục hellfire
    const N = full ? 8 : 4;
    for (let i = 0; i < N; i++) {
      const kind = (i % 2) as 0 | 1, a = i / N * Math.PI * 2 + .2, r = 15 + (i % 2) * 2;
      const sc = new THREE.Vector3(3, 7.5, 3);
      const f = new FireVolume(g, kind === 0
        ? { mode: 0, scale: sc, mid: 0x1a0030, hot: 0x6a30d0, soot: 2.6, intensity: 0 }
        : { mode: 0, scale: sc, mid: 0x0fb060, hot: 0xc8ffe0, soot: .8, intensity: 0 });
      const base = new THREE.Vector3(O.x + Math.cos(a) * r, sc.y / 2, O.z + Math.sin(a) * r);
      f.mesh.position.copy(base); this.group.add(f.mesh); this.geos.push(f.mesh.geometry); this.mats.push(f.mat);
      this.fires.push({ f, kind, base, ph: i * 1.7 });
    }
    // finale flood columns (created now so shaders compile off the hot path; invisible until needed)
    const bigN = full ? 3 : 2;
    for (let i = 0; i < bigN; i++) {
      const sc = new THREE.Vector3(11, 17, 11), a = i / bigN * Math.PI * 2 + .6, r = 6;
      const f = new FireVolume(g, { mode: 0, scale: sc, mid: i === 1 ? 0x0fb060 : 0x2a0058, hot: i === 1 ? 0xc8ffe0 : 0xb070ff, soot: i === 1 ? .9 : 2.8, intensity: 0 });
      const base = new THREE.Vector3(O.x + Math.cos(a) * r, 0, O.z + Math.sin(a) * r); f.mesh.position.copy(base).setY(sc.y / 2);
      this.group.add(f.mesh); this.geos.push(f.mesh.geometry); this.mats.push(f.mat); this.big.push({ f, base, sc });
    }
  }
  hideArena(on: boolean) {
    const a = this.g.combatArena?.group; if (!a) return;
    if (on && !this.arenaHidden) { this.arenaWas = a.visible; a.visible = false; this.arenaHidden = true; }
    else if (!on && this.arenaHidden) { a.visible = this.arenaWas; this.arenaHidden = false; }
  }
  floor(o: { reveal?: number; wheel?: number; pulse?: number; flood?: number; spin?: number; fade?: number }) {
    const u = this.floorU;
    if (o.reveal !== undefined) u.uReveal.value = o.reveal; if (o.wheel !== undefined) u.uWheel.value = o.wheel;
    if (o.pulse !== undefined) u.uPulse.value = o.pulse; if (o.flood !== undefined) u.uFlood.value = o.flood;
    if (o.spin !== undefined) u.uSpin.value = o.spin; if (o.fade !== undefined) u.uFade.value = o.fade;
  }
  sky(fade: number) { this.domeU.uFade.value = fade; }
  halo(alpha: number, spin: number) { this.mandala.visible = alpha > .01; this.manU.uA.value = alpha; this.manU.uSpin.value = spin; }
  rimFire(k: number, t: number) {
    for (const r of this.fires) { r.f.intensity = k * (.8 + .2 * Math.sin(t * 5 + r.ph)); r.f.mesh.position.y = r.base.y + (1 - Math.min(1, k * 1.5)) * -3; }
  }
  flood(k: number) { this.big.forEach((b, i) => { const kk = Math.min(1, Math.max(0, k * 1.2 - i * .08)); b.f.intensity = kk; b.f.setScale(b.sc.x * (.4 + .9 * kk), b.sc.y * (.3 + .8 * kk), b.sc.z * (.4 + .9 * kk)); b.f.mesh.position.y = b.f.mesh.scale.y / 2; }); }
  protected extra() { this.hideArena(false); }
}

/* ======================================================================= CHIDORI-NET / THREAD CAGE */
const THREAD_VS = /* glsl */`
attribute vec3 aB; attribute float aS; attribute float aSide; attribute float aSeed; attribute vec3 aCol; attribute float aW;
uniform float uGrow, uT; varying float vS; varying float vSide; varying vec3 vCol;
void main(){
  float head = clamp(uGrow, 0., 1.), s = aS;
  vec3 A = position, B = aB; vec3 p = mix(A, B, min(s, head)); vec3 dir = normalize(B - A);
  vec3 up = normalize(cross(dir, vec3(0.,1.,.001)));
  p += up * sin(uT*32. + aSeed*10. + s*44.) * .035;
  vec3 toCam = normalize(cameraPosition - p); vec3 side = normalize(cross(dir, toCam));
  p += side * aSide * aW * (.35 + .65*sin(min(1., s/max(head,.001))*3.14159));
  vS = s; vSide = aSide; vCol = aCol;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const THREAD_FS = /* glsl */`
uniform float uFade, uT; varying float vS; varying float vSide; varying vec3 vCol;
void main(){
  float core = exp(-vSide*vSide*3.), glow = exp(-abs(vSide)*2.5);
  float flick = .8 + .2*sin(uT*50. + vS*60.);
  vec3 c = vCol*glow*1.5 + vec3(1.)*core*1.7;
  gl_FragColor = vec4(c*flick, glow*uFade);
}`;
/** Nine sword-threads (tip → far floor knot) plus nine ring chords: a polyhedral cage of razor ribbons. */
export class ThreadCage extends Part {
  private mat: THREE.ShaderMaterial; readonly threads: { a: THREE.Vector3; b: THREE.Vector3 }[];
  constructor(g: Game, threads: { a: THREE.Vector3; b: THREE.Vector3; col: number; w: number }[]) {
    super(g);
    const S = 28, pos: number[] = [], bb: number[] = [], as: number[] = [], side: number[] = [], seed: number[] = [], col: number[] = [], w: number[] = [], idx: number[] = [];
    threads.forEach((th, ti) => {
      const c = C(th.col);
      for (let s = 0; s <= S; s++) for (const sd of [-1, 1]) {
        pos.push(th.a.x, th.a.y, th.a.z); bb.push(th.b.x, th.b.y, th.b.z); as.push(s / S); side.push(sd); seed.push(ti * .37); col.push(c.r, c.g, c.b); w.push(th.w);
      }
      const o = ti * (S + 1) * 2;
      for (let s = 0; s < S; s++) { const a = o + s * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aB', new THREE.Float32BufferAttribute(bb, 3));
    geo.setAttribute('aS', new THREE.Float32BufferAttribute(as, 1)); geo.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
    geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1)); geo.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1)); geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({ vertexShader: THREAD_VS, fragmentShader: THREAD_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uT: g.fx.timeU, uGrow: { value: 0 }, uFade: { value: 1 } } });
    const mesh = new THREE.Mesh(geo, this.mat); mesh.frustumCulled = false; mesh.renderOrder = 7; this.group.add(mesh);
    this.geos.push(geo); this.mats.push(this.mat); this.threads = threads.map(t => ({ a: t.a, b: t.b }));
  }
  set(grow: number, fade: number) { this.mat.uniforms.uGrow.value = grow; this.mat.uniforms.uFade.value = fade; this.group.visible = fade > .01 && grow > .001; }
}

/* ============================================================================== CROSS-FLARE FLASH */
const FLARE_VS = `varying vec2 vUv; uniform float uS; void main(){ vUv = uv;
  vec3 c = (modelMatrix*vec4(0.,0.,0.,1.)).xyz; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  gl_Position = projectionMatrix*viewMatrix*vec4(c + (r*position.x + u*position.y)*uS, 1.); }`;
const FLARE_FS = /* glsl */`
uniform float uA, uK; uniform vec3 uC; varying vec2 vUv;
void main(){
  vec2 p = vUv*2. - 1.; float l = length(p);
  float spike = exp(-abs(p.x)*38.)*exp(-abs(p.y)*2.4) + exp(-abs(p.y)*38.)*exp(-abs(p.x)*2.4);
  vec2 d = vec2(p.x + p.y, p.x - p.y)*.7071; float dg = (exp(-abs(d.x)*60.)*exp(-abs(d.y)*5.) + exp(-abs(d.y)*60.)*exp(-abs(d.x)*5.))*.35;
  float core = exp(-l*9.), ring = exp(-abs(l - .55*uK)*30.)*.5*(1. - uK*.4);
  vec3 c = (vec3(1.)*(spike + core*1.6) + uC*(ring + spike*.7 + dg))*uA;
  gl_FragColor = vec4(c, min(1., (spike + core + ring + dg)*uA));
}`;
export class Flare extends Part {
  private mat: THREE.ShaderMaterial; private mesh: THREE.Mesh;
  constructor(g: Game, col: number) {
    super(g);
    this.mat = new THREE.ShaderMaterial({ vertexShader: FLARE_VS, fragmentShader: FLARE_FS, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uA: { value: 0 }, uK: { value: 0 }, uS: { value: 1 }, uC: { value: C(col) } } });
    const geo = new THREE.PlaneGeometry(2, 2); this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.renderOrder = 20; this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.group.add(this.mesh); this.geos.push(geo); this.mats.push(this.mat);
  }
  show(at: THREE.Vector3, size: number, a: number, k: number) {
    this.mesh.position.copy(at); this.mesh.visible = a > .01; this.mat.uniforms.uA.value = a; this.mat.uniforms.uK.value = k; this.mat.uniforms.uS.value = size;
  }
}
