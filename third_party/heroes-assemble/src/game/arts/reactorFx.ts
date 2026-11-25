import * as THREE from 'three';
import type { Game } from '../game';
import type { ArtVFX } from './vfx';
import { P_EMBER, P_STREAK } from '../vfx/primitives';

/* =====================================================================================
 *  REACTOR FX — the visual vocabulary of Zenku's "LÒ PHẢN ỨNG Ω" (3v3 · R).
 *  Every layer has one job and a physical-looking formula behind it:
 *    formula()   floating, pixel-typeset equations         → "he is calculating"
 *    lattice()   hex reaction lattice + inscribed triangle  → the geometry of the trap
 *    pool()      bubbling luminescent liquid (colour cycles green→cyan→amber→violet)
 *    arc()       fractal high-voltage arcs (midpoint displacement + branching, re-rolled live)
 *    molecule()  ball-and-stick nitroglycerin that shatters at detonation
 *    emRing()    segmented electromagnetic rings (coil stages, shock fronts, atomic orbits)
 *    fireball()  cel-banded chemical fireball (violet rim → neon green → amber → white-hot)
 *    smoke()     banded toxic smoke: mushroom stem, rolling cap, ground skirt
 *    stream()    luminous liquid thrown along parabolas
 *  All are procedural, share static geometry, route through ArtVFX.timed so K.O./round
 *  resets (vfx.release / fx.clearTransient) wipe them, and cost a handful of draw calls.
 * ===================================================================================== */

export const RX = { neon: 0x5dff3a, cyan: 0x35e8ff, amber: 0xffb020, violet: 0xa24bff, white: 0xffffff, deep: 0x02140e, acid: 0xc8ff3c };
const STOPS = [RX.neon, RX.cyan, RX.amber, RX.violet].map(c => new THREE.Color(c));
/** cyclic chemical palette: 0 neon green → 0.25 cyan → 0.5 amber → 0.75 violet → 1 neon green */
export function reactorColor(t: number, out = new THREE.Color()) {
  const x = ((t % 1) + 1) % 1 * 4, i = Math.floor(x) % 4, f = x - Math.floor(x);
  return out.copy(STOPS[i]).lerp(STOPS[(i + 1) % 4], f);
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hdr = (c: number | THREE.Color, k: number) => new THREE.Color(c as THREE.ColorRepresentation).multiplyScalar(k);
const easeOut = (u: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);

const NOISE3 = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm3(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*n3(p); p=p*2.03+7.1; a*=0.5; } return s; }
float vn2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm2(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn2(p); p=p*2.07+11.3; a*=0.5; } return s; }
`;
const PALETTE_GLSL = /* glsl */`
uniform vec3 uP0; uniform vec3 uP1; uniform vec3 uP2; uniform vec3 uP3;
vec3 pal(float x){ x = fract(x)*4.0; return x<1.0 ? mix(uP0,uP1,x) : x<2.0 ? mix(uP1,uP2,x-1.0) : x<3.0 ? mix(uP2,uP3,x-2.0) : mix(uP3,uP0,x-3.0); }
`;
const palUniforms = () => ({ uP0: { value: new THREE.Color(RX.neon) }, uP1: { value: new THREE.Color(RX.cyan) }, uP2: { value: new THREE.Color(RX.amber) }, uP3: { value: new THREE.Color(RX.violet) } });

const SPHERE = new THREE.SphereGeometry(1, 8, 6);
const BOX = new THREE.BoxGeometry(1, 1, 1);

export class ReactorFx {
  private tex = new Map<string, THREE.Texture>();
  constructor(private v: ArtVFX, private g: Game) {}
  dispose() { for (const t of this.tex.values()) t.dispose(); this.tex.clear(); }
  private mat(vs: string, fs: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending, depthWrite = false, side: THREE.Side = THREE.DoubleSide) {
    const HEAD = 'uniform float uT; uniform float uA;\n';
    return new THREE.ShaderMaterial({ vertexShader: HEAD + vs, fragmentShader: HEAD + fs, uniforms: { uT: this.g.fx.timeU, uA: { value: 0 }, ...uniforms }, transparent: blending !== THREE.NormalBlending || !depthWrite, depthWrite, blending, side, fog: false });
  }

  // ------------------------------------------------------------------ formulas
  /** pixel-typeset equation; digits after an element/bracket become subscripts, ^n is a superscript */
  private formulaTex(text: string, color: number) {
    const key = text + color, hit = this.tex.get(key); if (hit) return hit;
    if (this.g.headless || typeof document === 'undefined') { const t = new THREE.Texture(); this.tex.set(key, t); return t; }
    const PX = 15, c = document.createElement('canvas'), x = c.getContext('2d')!;
    const segs: { ch: string; dy: number; sz: number }[] = [];
    let prev = '', sup = false, sb = false;
    for (const ch of text) {
      if (ch === '^') { sup = true; continue; }
      if (ch === '_') { sb = true; continue; }
      const sub = sb || (!sup && /\d/.test(ch) && /[A-Za-z)]/.test(prev));
      segs.push({ ch, dy: sup ? -5 : sub ? 4 : 0, sz: sup || sub ? PX - 5 : PX }); sup = false; sb = false; prev = ch;
    }
    const font = (sz: number) => `bold ${sz}px "Courier New", monospace`;
    let w = 0; for (const s of segs) { x.font = font(s.sz); w += Math.ceil(x.measureText(s.ch).width); }
    c.width = Math.max(16, w + 8); c.height = 26;
    x.font = font(PX); x.textBaseline = 'middle'; x.imageSmoothingEnabled = false;
    const col = new THREE.Color(color), css = `rgb(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0})`;
    const draw = (ox: number, oy: number, fill: string) => { let px = 4; x.fillStyle = fill; for (const s of segs) { x.font = font(s.sz); x.fillText(s.ch, px + ox, 13 + s.dy + oy); px += Math.ceil(x.measureText(s.ch).width); } };
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1]]) draw(ox, oy, '#021410');
    draw(0, 0, css);
    // pixel scan-line: a darker row every 4 px sells the "terminal" look and keeps the type crisp at low res
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = 2; y < c.height; y += 4) x.fillRect(0, y, c.width, 1); x.globalCompositeOperation = 'source-over';
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
    this.tex.set(key, t); return t;
  }
  formula(at: THREE.Vector3 | (() => THREE.Vector3), text: string, color: number, life: number, o: { size?: number; rise?: number; delay?: number; drift?: THREE.Vector3 } = {}) {
    const tex = this.formulaTex(text, color), img = tex.image as { width?: number; height?: number } | undefined;
    const aspect = (img?.width ?? 128) / (img?.height ?? 26), size = o.size ?? 0.5;
    const m = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: tex }, uA: { value: 0 }, uH: { value: 1.7 } }, transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform sampler2D uMap; uniform float uA; uniform float uH; varying vec2 vUv; void main(){ vec4 t=texture2D(uMap,vUv); if(t.a<0.05) discard; gl_FragColor=vec4(t.rgb*uH, t.a*uA); }',
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(aspect, 1), m);
    const get = typeof at === 'function' ? at : () => at, base = get().clone(); mesh.renderOrder = 20;
    const d = o.drift ?? V(0, o.rise ?? 0.5, 0);
    this.v.attach(mesh, life, (k) => {
      const a = 1 - k, t = a * life, p = typeof at === 'function' ? get() : base;
      mesh.position.copy(p).addScaledVector(d, t);
      const pop = 0.55 + 0.45 * easeOut(t / 0.16); mesh.scale.setScalar(size * pop);
      m.uniforms.uA.value = Math.min(1, t / 0.08) * Math.min(1, k * life / 0.3);
      m.uniforms.uH.value = 1.4 + 0.5 * Math.sin(t * 22);
    }, o.delay ?? 0);
    this.g.fx.items[this.g.fx.items.length - 1].bill = true;
    return mesh;
  }

  // ------------------------------------------------------------------ fractal arcs
  /** high-voltage arc: midpoint-style displacement, live re-roll, branch forks, colour shifting through the chemical palette */
  arc(a: THREE.Vector3 | (() => THREE.Vector3), b: THREE.Vector3 | (() => THREE.Vector3), o: { col?: number; shift?: number; life?: number; w?: number; seg?: number; jag?: number; branches?: number; delay?: number; rate?: number } = {}) {
    const S = o.seg ?? 14, B = o.branches ?? 2, BS = 5, nSeg = S + B * BS, life = o.life ?? 0.2, w = o.w ?? 0.07, jag = o.jag ?? 0.8, rate = o.rate ?? 0.04;
    const pos = new Float32Array(nSeg * 16 * 3), core = new Float32Array(nSeg * 16), idx: number[] = [];
    for (let i = 0; i < nSeg; i++) for (let q = 0; q < 4; q++) {
      const v0 = i * 16 + q * 4; idx.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
      for (let j = 0; j < 4; j++) core[v0 + j] = q >= 2 ? 1 : 0;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aCore', new THREE.BufferAttribute(core, 1)); geo.setIndex(idx);
    const m = this.mat('attribute float aCore; varying float vCore; void main(){ vCore=aCore; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      'uniform vec3 uC; uniform float uAl; varying float vCore; void main(){ vec3 c = mix(uC*1.7, vec3(2.8), vCore); float a = mix(0.42, 1.0, vCore)*uAl; gl_FragColor = vec4(c*a, 1.0); }',
      { uC: { value: new THREE.Color(o.col ?? RX.cyan) }, uAl: { value: 1 } }, THREE.AdditiveBlending);
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false;
    const ga = typeof a === 'function' ? a : () => a, gb = typeof b === 'function' ? b : () => b;
    const pts = Array.from({ length: S + 1 }, () => V()), n1 = V(), n2 = V(), d = V(), u1 = V(), u2 = V(), tmp = V(), p0 = V(), p1 = V();
    const seg = (i: number, A: THREE.Vector3, Bv: THREE.Vector3, wg: number, wc: number) => {
      d.copy(Bv).sub(A); n1.crossVectors(d, tmp.set(0, 1, 0)); if (n1.lengthSq() < 1e-6) n1.set(1, 0, 0); n1.normalize(); n2.crossVectors(d, n1).normalize();
      for (let l = 0; l < 2; l++) for (let j = 0; j < 2; j++) {
        const n = j ? n2 : n1, ww = l ? wc : wg, base = (i * 16 + (l * 2 + j) * 4) * 3;
        pos[base] = A.x + n.x * ww; pos[base + 1] = A.y + n.y * ww; pos[base + 2] = A.z + n.z * ww;
        pos[base + 3] = A.x - n.x * ww; pos[base + 4] = A.y - n.y * ww; pos[base + 5] = A.z - n.z * ww;
        pos[base + 6] = Bv.x + n.x * ww; pos[base + 7] = Bv.y + n.y * ww; pos[base + 8] = Bv.z + n.z * ww;
        pos[base + 9] = Bv.x - n.x * ww; pos[base + 10] = Bv.y - n.y * ww; pos[base + 11] = Bv.z - n.z * ww;
      }
    };
    const roll = () => {
      const A = ga(), Z = gb(); d.copy(Z).sub(A); const len = Math.max(0.01, d.length()); d.divideScalar(len);
      u1.crossVectors(d, tmp.set(0, 1, 0)); if (u1.lengthSq() < 1e-6) u1.set(1, 0, 0); u1.normalize(); u2.crossVectors(d, u1).normalize();
      let ox = 0, oy = 0;
      for (let i = 0; i <= S; i++) {
        const t = i / S, env = Math.sin(Math.PI * t) ** 0.7 * jag * Math.min(1.6, 0.5 + len * 0.08);
        ox = ox * 0.35 + rnd(-1, 1) * 0.65; oy = oy * 0.35 + rnd(-1, 1) * 0.65;
        pts[i].copy(A).lerp(Z, t).addScaledVector(u1, ox * env).addScaledVector(u2, oy * env);
      }
      for (let i = 0; i < S; i++) seg(i, pts[i], pts[i + 1], w * 2.6, w * 0.8);
      for (let b = 0; b < B; b++) {
        const at = 2 + Math.floor(Math.random() * (S - 3)); p0.copy(pts[at]);
        tmp.set(rnd(-1, 1), rnd(-0.6, 1), rnd(-1, 1)).normalize().addScaledVector(d, 0.6).normalize();
        const step = rnd(0.25, 0.55) * jag * 1.6;
        for (let i = 0; i < BS; i++) { p1.copy(p0).addScaledVector(tmp, step).add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(0.12 * jag)); seg(S + b * BS + i, p0, p1, w * 1.5 * (1 - i / BS), w * 0.45 * (1 - i / BS)); p0.copy(p1); }
      }
      geo.attributes.position.needsUpdate = true;
    };
    roll(); let acc = 0; const c = new THREE.Color();
    this.v.attach(mesh, life, (k, dt) => {
      acc += dt; if (acc >= rate) { acc = 0; roll(); }
      m.uniforms.uAl.value = Math.min(1, k * life / 0.06) * (0.75 + Math.random() * 0.25);
      if (o.shift != null) m.uniforms.uC.value.copy(reactorColor(o.shift + (1 - k) * life * 1.4, c));
    }, o.delay ?? 0);
    return mesh;
  }

  // ------------------------------------------------------------------ ground: lattice + pool
  /** hex reaction lattice, graduated rings and an inscribed triangle through the three electrodes */
  lattice(at: THREE.Vector3, r: number, life: number, towers: THREE.Vector3[]) {
    const tw = towers.map(t => new THREE.Vector2(t.x - at.x, t.z - at.z));
    const m = this.mat('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      NOISE3 + PALETTE_GLSL + `uniform float uR; uniform float uRev; uniform float uPow; uniform vec2 uTw[3]; varying vec2 vUv;
      vec4 hexc(vec2 p){ vec2 rr=vec2(1.0,1.7320508); vec2 h=rr*0.5; vec2 a=mod(p,rr)-h; vec2 b=mod(p-h,rr)-h; vec2 g = dot(a,a)<dot(b,b)? a : b; return vec4(g, p-g); }
      float hexd(vec2 p){ p=abs(p); return max(dot(p,vec2(0.5,0.8660254)), p.x); }
      float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0); return length(pa-ba*h); }
      void main(){
        vec2 p = (vUv-0.5)*2.0*uR; p = floor(p*5.0)/5.0; float rr = length(p); float ang = atan(p.y,p.x);
        if(rr>uR || rr>uRev) discard;
        vec4 hc = hexc(p*0.62); float e = 0.5 - hexd(hc.xy); float cr = length(hc.zw)/0.62;
        float line = step(e, 0.045);
        float wave = fract(cr*0.17 - uT*0.55 + h21(floor(hc.zw*3.0))*0.12);
        float lit = step(wave, 0.13) * (0.55 + 0.45*step(0.5, h21(floor(hc.zw*7.0))));
        float flash = step(abs(rr - mod(uT*5.0, uR)), 0.25) * 0.7;
        float rings = step(abs(rr-uR*0.31),0.07) + step(abs(rr-uR*0.64),0.07) + step(abs(rr-uR*0.97),0.1);
        float ticks = step(uR*0.86, rr) * step(rr, uR*0.95) * step(0.82, fract(ang*36.0/6.2831853));
        float tri = 0.0; for(int i=0;i<3;i++){ tri = max(tri, step(seg(p, uTw[i], uTw[(i+1)%3]), 0.16)); }
        float nodes = 0.0; for(int i=0;i<3;i++){ nodes = max(nodes, step(length(p-uTw[i]), 0.85 + 0.25*sin(uT*8.0))); }
        float spokes = 0.0; for(int i=0;i<3;i++){ spokes = max(spokes, step(seg(p, vec2(0.0), uTw[i]), 0.08)); }
        float body = max(max(line*0.55, lit), max(max(rings, ticks), max(max(tri, nodes), max(spokes*0.8, flash))));
        if(body < 0.5) discard;
        vec3 c = pal(uT*0.28 + cr*0.07 + (tri+nodes)*0.3);
        float k = 0.9 + 1.9*max(max(tri,nodes), max(lit, flash)) + uPow*1.2;
        gl_FragColor = vec4(c*k*uA, 1.0);
      }`, { ...palUniforms(), uR: { value: r }, uRev: { value: 0 }, uPow: { value: 0 }, uTw: { value: tw } }, THREE.AdditiveBlending);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.rotation.x = -Math.PI / 2; mesh.position.copy(at).setY(0.075);
    this.v.attach(mesh, life, (k) => {
      const a = 1 - k, t = a * life;
      m.uniforms.uRev.value = r * easeOut(t / 0.9); m.uniforms.uA.value = Math.min(1, t / 0.25) * Math.min(1, k * life / 0.5);
    });
    return { mesh, mat: m };
  }
  /** bubbling luminescent chemical pool. `mix(t)` is driven by age so the liquid walks the palette. */
  pool(at: THREE.Vector3, r: number, life: number, o: { delay?: number; grow?: number; hue?: number; follow?: () => number } = {}) {
    const grow = o.grow ?? 0.7;
    const m = this.mat('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      NOISE3 + PALETTE_GLSL + `uniform float uMix; uniform float uBoil; varying vec2 vUv;
      void main(){ vec2 p=(vUv-0.5)*2.0; p = floor(p*28.0)/28.0; float rr=length(p);
        float edge = rr + (fbm2(p*5.0+uT*0.3)-0.5)*0.35; if(edge>1.0) discard;
        float n = fbm2(p*4.0 + vec2(uT*0.5, -uT*0.35));
        // bubbles: one per cell, radius grows then pops as a bright ring
        vec2 g = p*6.0; vec2 id=floor(g); vec2 f=fract(g)-0.5; float ph=fract(uT*(0.5+uBoil*0.6)+h21(id)*3.7); float br=ph*0.42;
        float ring = step(abs(length(f+ (vec2(h21(id+3.1),h21(id+7.7))-0.5)*0.25)-br),0.06) * step(h21(id+1.3), 0.55);
        float foam = step(0.9, edge) * 0.8;
        float band = floor(clamp(n*1.15,0.0,0.999)*4.0)/4.0;
        vec3 c = pal(uMix + band*0.22 + rr*0.12);
        vec3 col = c*(0.45 + 0.85*band) + vec3(1.0)*(ring*0.9 + foam*0.5);
        gl_FragColor = vec4(col*(0.8+uBoil*0.9)*uA, 1.0); }`,
      { ...palUniforms(), uMix: { value: o.hue ?? 0 }, uBoil: { value: 0 } }, THREE.AdditiveBlending);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.rotation.x = -Math.PI / 2; mesh.position.copy(at).setY(0.09);
    this.v.attach(mesh, life, (k) => {
      const a = 1 - k, t = a * life; m.uniforms.uMix.value = (o.hue ?? 0) + t * 0.2; m.uniforms.uBoil.value = o.follow ? o.follow() : Math.min(1, t / 2);
      mesh.scale.setScalar(Math.max(0.01, r * easeOut(t / grow))); m.uniforms.uA.value = Math.min(1, t / 0.2) * Math.min(1, k * life / 0.6);
    }, o.delay ?? 0);
    return { mesh, mat: m };
  }

  // ------------------------------------------------------------------ molecule
  /** ball-and-stick nitroglycerin C3H5(ONO2)3 that spins, then atomises at `breakAt` seconds */
  molecule(at: THREE.Vector3 | (() => THREE.Vector3), scale: number, life: number, breakAt: number, o: { delay?: number } = {}) {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const CW = 0xe9f7ff, OA = 0xff8a2a, NC = 0x35e8ff;
    type Atom = { m: THREE.Mesh; p: THREE.Vector3; vel: THREE.Vector3; r: number };
    const atoms: Atom[] = [], bonds: { m: THREE.Mesh; s: THREE.Vector3 }[] = [];
    const atom = (x: number, y: number, z: number, r: number, c: number) => { const m = new THREE.Mesh(SPHERE, new THREE.MeshBasicMaterial({ color: hdr(c, 1.25), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, y + 1.0, z); m.scale.setScalar(r); body.add(m); const a = { m, p: m.position.clone(), vel: V(), r }; atoms.push(a); return a; };
    const bond = (A: Atom, B: Atom) => { const m = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: hdr(0x9fe8ff, 0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); const d = B.p.clone().sub(A.p), len = d.length(); m.position.copy(A.p).addScaledVector(d, 0.5); m.scale.set(0.12, 0.12, len); m.lookAt(B.p); body.add(m); bonds.push({ m, s: m.scale.clone() }); };
    const cs = [-1.3, 0, 1.3].map((x, i) => atom(x, i === 1 ? 0.35 : 0, 0, 0.3, CW));
    bond(cs[0], cs[1]); bond(cs[1], cs[2]);
    cs.forEach((c) => {
      const x = c.p.x;
      const oe = atom(x, 0, 0, 0.22, OA); oe.p.set(x, c.p.y - 0.95, 0); oe.m.position.copy(oe.p);
      const n = atom(x, 0, 0, 0.3, NC); n.p.set(x, oe.p.y - 0.95, 0); n.m.position.copy(n.p);
      const o1 = atom(x, 0, 0, 0.22, OA), o2 = atom(x, 0, 0, 0.22, OA);
      o1.p.set(x - 0.85, n.p.y - 0.65, 0.35); o1.m.position.copy(o1.p); o2.p.set(x + 0.85, n.p.y - 0.65, -0.35); o2.m.position.copy(o2.p);
      bond(c, oe); bond(oe, n); bond(n, o1); bond(n, o2);
    });
    const get = typeof at === 'function' ? at : () => at; root.scale.setScalar(scale);
    let broke = false;
    this.v.attach(root, life, (k, dt) => {
      const t = (1 - k) * life; root.position.copy(get());
      if (t < breakAt) {
        body.rotation.y = t * 1.8; body.position.y = Math.sin(t * 2.6) * 0.18; const s = scale * easeOut(t / 0.35); root.scale.setScalar(Math.max(0.01, s));
        if (Math.random() < 0.5) { const A = atoms[(Math.random() * atoms.length) | 0], w = A.m.getWorldPosition(V()); this.g.fx.glow.spawn(w.x, w.y, w.z, rnd(-.4, .4), rnd(.2, 1), rnd(-.4, .4), 0.35, 0.05, reactorColor(t * 0.4).getHex(), 0, 1, { kind: P_EMBER, hdr: 2.3 }); }
      } else {
        if (!broke) { broke = true; for (const a of atoms) { a.vel.copy(a.p).sub(V(0, 0.2, 0)).normalize().multiplyScalar(rnd(8, 16)); (a.m.material as THREE.MeshBasicMaterial).color.set(0xffffff).multiplyScalar(3); } for (const b of bonds) b.m.visible = false; }
        const age = t - breakAt;
        for (const a of atoms) { a.vel.multiplyScalar(Math.exp(-2.2 * dt)); a.m.position.addScaledVector(a.vel, dt / scale); a.m.scale.setScalar(Math.max(0.001, a.r * (1 - age / 0.5))); }
      }
    }, o.delay ?? 0);
    return root;
  }

  // ------------------------------------------------------------------ rings
  /** segmented electromagnetic ring facing `dir`; used for coil stages, shock fronts and "electron orbits" */
  emRing(at: THREE.Vector3, dir: THREE.Vector3, r0: number, r1: number, color: number, life: number, o: { delay?: number; dashes?: number; spin?: number; hot?: number; thick?: number } = {}) {
    const m = this.mat('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      `uniform vec3 uC; uniform float uN; uniform float uSpin; uniform float uTh; varying vec2 vUv;
      void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p); float ang=atan(p.y,p.x)/6.2831853;
        float th = uTh; float ring = step(1.0-th, r)*step(r,1.0);
        float inner = step(1.0-th*2.6, r)*step(r,1.0-th*1.6)*step(0.5, fract(ang*uN*0.5 - uT*uSpin*0.6));
        float dash = step(0.35, fract(ang*uN + uT*uSpin));
        float v = max(ring*dash, inner); if(v<0.5) discard;
        gl_FragColor = vec4(mix(uC*1.8, vec3(2.4), ring*0.55)*uA, 1.0); }`,
      { uC: { value: new THREE.Color(color) }, uN: { value: o.dashes ?? 18 }, uSpin: { value: o.spin ?? 2 }, uTh: { value: o.thick ?? 0.14 } }, THREE.AdditiveBlending);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.position.copy(at); mesh.lookAt(at.clone().add(dir));
    this.v.attach(mesh, life, (k) => { const a = 1 - k; m.uniforms.uA.value = Math.min(1, k * 2.2) * (o.hot ?? 1); mesh.scale.setScalar(Math.max(0.01, r0 + (r1 - r0) * easeOut(a))); }, o.delay ?? 0);
    return mesh;
  }

  // ------------------------------------------------------------------ fireball
  /** banded chemical fireball. cols = [white-hot core, amber, neon/green, violet rim] */
  fireball(at: THREE.Vector3, r: number, life: number, cols: [number, number, number, number], o: { delay?: number; disp?: number; rise?: number; grow?: number; seed?: number } = {}) {
    const m = this.mat(NOISE3 + `varying vec3 vN; varying vec3 vV; varying vec3 vL; uniform float uDisp;
      void main(){ vL=position; vec3 p = position*(1.0 + uDisp*(n3(position*2.2+vec3(0.0,uT*1.7,0.0))-0.5)); vec4 w=modelMatrix*vec4(p,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
      NOISE3 + `uniform vec3 uHot; uniform vec3 uMid; uniform vec3 uOut; uniform vec3 uEdge; uniform float uSeed; varying vec3 vN; varying vec3 vV; varying vec3 vL;
      void main(){ float f=abs(dot(normalize(vN),normalize(vV)));
        float n = fbm3(vL*2.7 + vec3(uSeed, -uT*2.6, uSeed*0.7));
        float heat = f*0.42 + n*0.95 + 0.06 - uA*1.2;
        if(heat < 0.16) discard;
        float b = floor(clamp(heat,0.0,0.999)*4.0);
        vec3 c = b<0.5 ? uEdge : b<1.5 ? uOut : b<2.5 ? uMid : uHot;
        gl_FragColor = vec4(c*(0.85+b*0.32), 1.0); }`,
      { uHot: { value: new THREE.Color(cols[0]) }, uMid: { value: new THREE.Color(cols[1]) }, uOut: { value: new THREE.Color(cols[2]) }, uEdge: { value: new THREE.Color(cols[3]) }, uDisp: { value: o.disp ?? 0.55 }, uSeed: { value: o.seed ?? Math.random() * 20 } }, THREE.NormalBlending, true);
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), m); mesh.position.copy(at);
    const grow = o.grow ?? 0.32;
    this.v.attach(mesh, life, (k) => { const a = 1 - k, t = a * life; m.uniforms.uA.value = a; const s = r * easeOut(t / grow) * (1 + a * 0.12); mesh.scale.setScalar(Math.max(0.01, s)); mesh.position.y = at.y + (o.rise ?? 0) * a; mesh.rotation.y += 0.05; }, o.delay ?? 0);
    return mesh;
  }

  // ------------------------------------------------------------------ smoke
  /** banded toxic smoke, CPU-simulated Points (one draw call). mode shapes the mushroom: stem / cap / skirt / puff */
  smoke(o: { at: THREE.Vector3; mode: 'stem' | 'cap' | 'skirt' | 'puff'; n: number; life: number; hot: number; cool: number; size?: number; r?: number; speed?: number; delay?: number; buoy?: number }) {
    const n = o.n, pos = new Float32Array(n * 3), age = new Float32Array(n), siz = new Float32Array(n), seed = new Float32Array(n);
    const vel = Array.from({ length: n }, () => V()), start = new Float32Array(n), plife = new Float32Array(n);
    const sp = o.speed ?? 8, R = o.r ?? 1, buoy = o.buoy ?? 1;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.sqrt(Math.random()), v = vel[i];
      seed[i] = Math.random(); siz[i] = (o.size ?? 2) * rnd(0.6, 1.3); start[i] = o.mode === 'stem' ? (i / n) * 0.45 : Math.random() * 0.12; plife[i] = o.life * rnd(0.7, 1.0);
      switch (o.mode) {
        case 'stem': pos.set([Math.cos(a) * R * 0.4 * u, 0.2 + Math.random() * 0.6, Math.sin(a) * R * 0.4 * u], i * 3); v.set(Math.cos(a) * 1.2, sp * rnd(0.6, 1.1), Math.sin(a) * 1.2); break;
        case 'cap': { const el = rnd(-0.2, 1.0); pos.set([Math.cos(a) * R * 0.3 * u, 0, Math.sin(a) * R * 0.3 * u], i * 3); v.set(Math.cos(a) * Math.cos(el), Math.sin(el) * 0.8, Math.sin(a) * Math.cos(el)).multiplyScalar(sp * rnd(0.5, 1)); break; }
        case 'skirt': pos.set([Math.cos(a) * R * 0.5, 0.35, Math.sin(a) * R * 0.5], i * 3); v.set(Math.cos(a), rnd(0.02, 0.12), Math.sin(a)).multiplyScalar(sp * rnd(0.55, 1)); break;
        default: pos.set([(Math.random() - 0.5) * R, Math.random() * R * 0.5, (Math.random() - 0.5) * R], i * 3); v.set(rnd(-1, 1), rnd(0.1, 1), rnd(-1, 1)).multiplyScalar(sp * rnd(0.3, 1));
      }
      age[i] = -1;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aAge', new THREE.BufferAttribute(age, 1)); geo.setAttribute('aSize', new THREE.BufferAttribute(siz, 1)); geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const m = this.mat(`attribute float aAge; attribute float aSize; attribute float aSeed; varying float vAge; varying float vSeed;
      void main(){ vAge=aAge; vSeed=aSeed; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv;
        gl_PointSize = (aAge<0.0||aAge>=1.0) ? 0.0 : min(240.0, aSize*(0.5+1.0*sqrt(aAge))*320.0/max(0.5,-mv.z)); }`,
      NOISE3 + `uniform vec3 uHot; uniform vec3 uCool; varying float vAge; varying float vSeed;
      void main(){ vec2 q=gl_PointCoord-0.5; float d=length(q)*2.0; vec2 cell=floor(gl_PointCoord*9.0);
        float n=h21(cell+vSeed*31.0); float edge=1.0-d; if(edge < 0.08+n*0.5) discard;
        float fade = 1.0 - smoothstep(0.55,1.0,vAge); if(n > fade*1.15) discard;
        float lit = clamp(0.55 - q.y*0.95 + (n-0.5)*0.3, 0.0, 1.0); float bl = floor(lit*3.0)/2.0;
        vec3 base = mix(uHot, uCool, smoothstep(0.03,0.5,vAge));
        vec3 c = base*(0.5+0.7*bl) + uHot*(1.0-smoothstep(0.0,0.28,vAge))*step(0.5,bl)*1.3;
        gl_FragColor = vec4(c,1.0); }`,
      { uHot: { value: new THREE.Color(o.hot) }, uCool: { value: new THREE.Color(o.cool) } }, THREE.NormalBlending);
    const pts = new THREE.Points(geo, m); pts.position.copy(o.at); pts.frustumCulled = false; pts.renderOrder = 5;
    this.v.attach(pts, o.life + 0.2, (k, dt) => {
      const t = (1 - k) * (o.life + 0.2);
      for (let i = 0; i < n; i++) {
        if (t < start[i]) { age[i] = -1; continue; }
        const a = (t - start[i]) / plife[i]; age[i] = a; const v = vel[i];
        const drag = o.mode === 'skirt' ? 2.2 : o.mode === 'stem' ? 0.9 : 1.6; v.multiplyScalar(Math.exp(-drag * dt));
        v.y += buoy * (o.mode === 'skirt' ? 0.5 : 1.4) * dt - (o.mode === 'cap' && a > 0.5 ? 0.9 * dt : 0);
        pos[i * 3] += v.x * dt; pos[i * 3 + 1] = Math.max(0.15, pos[i * 3 + 1] + v.y * dt); pos[i * 3 + 2] += v.z * dt;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.aAge.needsUpdate = true;
    }, o.delay ?? 0);
    return pts;
  }

  // ------------------------------------------------------------------ liquid
  /** luminous liquid thrown along a parabola from `a` to `b` (pooled glow sprites, no geometry) */
  stream(a: THREE.Vector3 | (() => THREE.Vector3), b: THREE.Vector3, life: number, o: { delay?: number; lift?: number; rate?: number; hue?: number } = {}) {
    const holder = new THREE.Object3D(), get = typeof a === 'function' ? a : () => a, lift = o.lift ?? 2.2, rate = o.rate ?? 5;
    const p = V();
    this.v.attach(holder, life, (k, dt) => {
      const t = (1 - k) * life; const A = get();
      let n = rate * dt * 60; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const u = Math.random(); p.copy(A).lerp(b, u); p.y += Math.sin(u * Math.PI) * lift - u * u * 0.4;
        this.g.fx.glow.spawn(p.x + rnd(-.06, .06), p.y, p.z + rnd(-.06, .06), (b.x - A.x) * 0.5, 0.2, (b.z - A.z) * 0.5, rnd(0.18, 0.32), rnd(0.07, 0.13), reactorColor((o.hue ?? 0) + u * 0.5 + t * 0.4).getHex(), 0, 0.5, { kind: P_EMBER, hdr: 2.4 });
      }
    }, o.delay ?? 0);
    return holder;
  }
  /** splash of acid droplets with gravity (burst) */
  splash(at: THREE.Vector3, n: number, speed: number, hue = 0) {
    const fx = this.g.fx;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * rnd(0.3, 1);
      fx.glow.spawn(at.x, at.y, at.z, Math.cos(a) * s, rnd(0.5, 1.2) * speed * 0.8, Math.sin(a) * s, rnd(0.5, 1.0), rnd(0.07, 0.15), reactorColor(hue + Math.random() * 0.6).getHex(), 18, 0.4, { kind: i % 3 ? P_EMBER : P_STREAK, hdr: 2.4, heat: 0.5 });
    }
  }
  /** thin glint streaks (goggle flare, spark seeds) */
  glint(at: THREE.Vector3, color: number, size: number, life = 0.25) {
    const m = this.mat('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      'uniform vec3 uC; varying vec2 vUv; void main(){ vec2 p=(vUv-0.5)*2.0; float h=exp(-abs(p.y)*28.0)*(1.0-abs(p.x)); float v=exp(-abs(p.x)*28.0)*(1.0-abs(p.y)); float c=exp(-length(p)*9.0); float a=(h+v*0.7+c)*uA; if(a<0.08) discard; gl_FragColor=vec4(uC*(1.0+a*2.0)*a,1.0); }',
      { uC: { value: new THREE.Color(color) } }, THREE.AdditiveBlending);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.position.copy(at);
    this.v.attach(mesh, life, (k) => { const a = 1 - k; m.uniforms.uA.value = Math.sin(Math.min(1, a) * Math.PI) * 1.2; mesh.scale.setScalar(size * (0.6 + a * 0.6)); });
    this.g.fx.items[this.g.fx.items.length - 1].bill = true;
    return mesh;
  }
}
