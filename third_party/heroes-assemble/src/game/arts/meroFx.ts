import * as THREE from 'three';
import type { Game } from '../game';
import type { Player } from '../player';
import type { ArtVFX } from './vfx';

/**
 * MERO MERO — VFX toolkit for Hanquin's 3v3 Ultimate Art.
 *
 * Every layer has one job and its own material:
 *   CrystalHeart  – faceted, iridescent extruded heart (core + halo + hot inner core). Never a flat sprite.
 *   Silk          – camera-facing procedural ribbon (history trails, drawn curves, heart outlines, arcs).
 *   SlaveArrow    – heart-tipped crystal arrow with curved, very fast flight and a silk trail; stays pinned.
 *   Statue        – petrification shader: quartz-grey stone climbing from the feet with a glowing crystal front,
 *                   voronoi cracks that grow as Haki-coated kicks land.
 *   Shatter       – instanced rigid-body shards (gravity, bounce, spin, friction) in grey-pink stone + crystal.
 *   HakiBolt      – black + red lightning (black body, red HDR edge, branches, crackling re-roll).
 *   Aura / Mist   – perfume aura column and low royal killing-intent mist.
 *   HeartSigil    – signed-distance heart outlines on the floor (sigil rings and expanding heart shock-waves).
 * Palette: magenta, powder-pink glow, violet, diamond white, quartz grey, Haki black-red.
 * All objects are registered through ArtVFX.timed so round resets, hitstop (dt = 0) and K.O. clean-up apply.
 */
export const MC = { magenta: 0xff2f9e, rose: 0xff9ad0, violet: 0x8f4bff, diamond: 0xffffff, quartz: 0x9d98a3, red: 0xff1236, black: 0x07000b, gold: 0xffd9a0 };
const col = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
float band(float x, float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
float voro(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8.0, d2=8.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 o=vec2(h21(i+g), h21(i+g+17.3)); float d=length(g+o-f); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
  return d2-d1; }
`;
const VS_MESH = `varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL;
void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const VARY = 'varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL;';

/** x in [-1,1], y in [-0.95,1.05] heart outline */
export const heartXY = (a: number): [number, number] => [Math.pow(Math.sin(a), 3), (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16];

// ======================================================================== Silk
export interface SilkOpts { dark?: boolean; hot?: number; order?: number }
export class Silk {
  readonly mesh: THREE.Mesh; readonly N: number; readonly P: THREE.Vector3[];
  private pos: Float32Array; private tan: Float32Array; private geo: THREE.BufferGeometry; readonly mat: THREE.ShaderMaterial;
  constructor(timeU: THREE.IUniform, N: number, width: number, cols: [number, number, number], o: SilkOpts = {}) {
    this.N = N; this.P = Array.from({ length: N }, () => V3());
    this.pos = new Float32Array(N * 6); this.tan = new Float32Array(N * 6);
    const side = new Float32Array(N * 2), u = new Float32Array(N * 2), idx: number[] = [];
    for (let i = 0; i < N; i++) { side[i * 2] = 1; side[i * 2 + 1] = -1; u[i * 2] = u[i * 2 + 1] = i / (N - 1); if (i < N - 1) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const geo = this.geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('aTan', new THREE.BufferAttribute(this.tan, 3));
    geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); geo.setAttribute('aU', new THREE.BufferAttribute(u, 1)); geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      blending: o.dark ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: { uT: timeU, uW: { value: width }, uFade: { value: 0 }, uHot: { value: o.hot ?? 1 }, uDark: { value: o.dark ? 1 : 0 }, uTail: { value: col(cols[0]) }, uMid: { value: col(cols[1], 1.5) }, uHead: { value: col(cols[2], 2.2) } },
      vertexShader: `attribute float aSide; attribute float aU; attribute vec3 aTan; uniform float uW; varying float vU; varying float vS;
        void main(){ vec3 wp=(modelMatrix*vec4(position,1.0)).xyz; vec3 t=mat3(modelMatrix)*aTan; float tl=length(t); t = tl>1e-5 ? t/tl : vec3(0.0,1.0,0.0);
          vec3 tc=normalize(cameraPosition-wp); vec3 sd=cross(t,tc); float sl=length(sd); sd = sl>1e-4 ? sd/sl : vec3(0.0,1.0,0.0);
          float w = uW*smoothstep(0.0,0.5,aU)*(1.0-smoothstep(0.94,1.0,aU)*0.85); wp += sd*aSide*w*0.5; vU=aU; vS=aSide;
          gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.0); }`,
      fragmentShader: NOISE + `uniform float uT, uFade, uHot, uDark; uniform vec3 uTail, uMid, uHead; varying float vU; varying float vS;
        void main(){ float e = 1.0-abs(vS); float flow = fbm(vec2(vU*16.0 - uT*5.0, vS*1.6)); float core = smoothstep(0.4,0.92,e);
          float b = band(e*(0.6+0.7*flow), 4.0); float a = smoothstep(0.0,0.18,vU)*(1.0-uFade);
          if(uDark>0.5){ float m = step(0.22, e*(0.65+flow*0.7)); gl_FragColor = vec4(uTail, m*0.93*a); return; }
          vec3 c = mix(uTail, uMid, smoothstep(0.0,0.5,vU)); c = mix(c, uHead, smoothstep(0.5,1.0,vU));
          c = c*(0.35+1.7*b) + vec3(1.0)*core*core*uHot*smoothstep(0.45,1.0,vU)*1.4;
          gl_FragColor = vec4(c*a*step(0.08, b+core), 1.0); }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; if (o.order !== undefined) this.mesh.renderOrder = o.order;
  }
  set fade(v: number) { this.mat.uniforms.uFade.value = v; }
  set width(v: number) { this.mat.uniforms.uW.value = v; }
  /** history mode: newest point at the head */
  push(p: THREE.Vector3) { for (let i = 0; i < this.N - 1; i++) this.P[i].copy(this.P[i + 1]); this.P[this.N - 1].copy(p); this.commit(); }
  reset(p: THREE.Vector3) { for (const q of this.P) q.copy(p); this.commit(); }
  /** curve mode: u = 0 tail → 1 head */
  fill(fn: (u: number, out: THREE.Vector3) => void) { for (let i = 0; i < this.N; i++) fn(i / (this.N - 1), this.P[i]); this.commit(); }
  private commit() {
    const { N, P, pos, tan } = this;
    for (let i = 0; i < N; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)], p = P[i];
      const tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z;
      for (let s = 0; s < 2; s++) { const k = i * 6 + s * 3; pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z; tan[k] = tx; tan[k + 1] = ty; tan[k + 2] = tz; }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aTan.needsUpdate = true;
  }
}

export interface Arrow { root: THREE.Group; landed: boolean; at: THREE.Vector3; dir: THREE.Vector3 }

export class MeroFx {
  private heart?: THREE.BufferGeometry;
  private shaft?: THREE.BufferGeometry; private fletch?: THREE.BufferGeometry;
  private kit?: { head: THREE.ShaderMaterial; shaft: THREE.ShaderMaterial; fletch: THREE.ShaderMaterial };
  private rock?: { sg: THREE.BufferGeometry; cg: THREE.BufferGeometry; sm: THREE.Material; cm: THREE.Material };
  private own: THREE.BufferGeometry[] = [];
  constructor(private g: Game, private vfx: ArtVFX) {}
  private get timeU() { return this.g.fx.timeU; }
  get full() { return this.g.post.cinematic; }
  dispose() {
    this.own.forEach(o => o.dispose()); this.own.length = 0;
    if (this.kit) Object.values(this.kit).forEach(m => m.dispose());
    this.rock?.sm.dispose(); this.rock?.cm.dispose();
    this.heart = this.kit = this.shaft = this.fletch = this.rock = undefined;
  }
  private shared<T extends THREE.BufferGeometry>(geo: T): T { this.own.push(geo); return geo; }
  private track(obj: THREE.Object3D, life: number, upd: (k: number, dt: number) => void, delay = 0, keep = false) { return this.vfx.attach(obj, life, upd, delay, keep); }
  private mat(fs: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending, o: { side?: THREE.Side; depthWrite?: boolean; transparent?: boolean } = {}) {
    return new THREE.ShaderMaterial({ vertexShader: VS_MESH, fragmentShader: 'uniform float uT;' + NOISE + fs, uniforms: { uT: this.timeU, ...uniforms }, transparent: o.transparent ?? true, depthWrite: o.depthWrite ?? false, blending, side: o.side ?? THREE.FrontSide, fog: false });
  }

  // ==================================================================== crystal heart
  heartGeo() {
    if (this.heart) return this.heart;
    const sh = new THREE.Shape(), N = 44;
    for (let i = 0; i <= N; i++) { const [x, y] = heartXY(i / N * Math.PI * 2); const px = x * 0.95, py = y * 0.92; if (i) sh.lineTo(px, py); else sh.moveTo(px, py); }
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.26, bevelSize: 0.16, bevelSegments: 2, curveSegments: 6, steps: 1 });
    geo.center(); geo.computeVertexNormals();
    return this.heart = this.shared(geo);
  }
  private crystalMat(glow = 1) {
    return this.mat(`uniform vec3 uA, uB, uC, uD; uniform float uGlow, uAlpha; ${VARY}
      void main(){ vec3 N=normalize(vN); vec3 V=normalize(vV); float ndv = abs(dot(N,V)); float fr = pow(1.0-ndv, 2.0);
        vec3 fq = floor(N*4.0+0.5); float fh = h21(fq.xy + fq.z*13.0 + 3.1);
        vec3 L = normalize(vec3(0.45,0.8,0.4)); float spec = pow(max(dot(reflect(-V,N),L),0.0), 18.0);
        float spec2 = pow(max(dot(reflect(-V,N),normalize(vec3(-0.6,0.3,-0.7))),0.0), 30.0);
        float irid = 0.5+0.5*sin(ndv*7.0 + vL.y*3.2 + uT*1.1 + fh*6.28);
        vec3 base = mix(uA, uB, band(irid*0.75+fh*0.25, 4.0));
        base = mix(base, uC, band(fr, 4.0)*0.85);
        float core = pow(ndv, 2.2);
        vec3 c = base*(0.55+0.85*core) + uC*1.5*core*uGlow;
        float vein = 1.0 - smoothstep(0.0, 0.05, abs(fbm(vL.xy*3.4 + vL.z*2.0 + uT*0.25)-0.5));
        c += uD*(spec*2.6 + spec2*1.8) + uD*vein*0.55*uGlow + uD*step(0.9,fh)*fr*0.9;
        gl_FragColor = vec4(c*(0.8+0.4*uGlow), uAlpha); }`,
      { uA: { value: col(MC.magenta, 1.2) }, uB: { value: col(MC.violet, 1.1) }, uC: { value: col(MC.rose, 1.7) }, uD: { value: col(MC.diamond, 1.8) }, uGlow: { value: glow }, uAlpha: { value: 1 } }, THREE.NormalBlending, { depthWrite: true });
  }
  private haloMat() {
    return this.mat(`uniform vec3 uC; uniform float uK; ${VARY}
      void main(){ float f = pow(1.0-abs(dot(normalize(vN),normalize(vV))), 1.6); float n = fbm(vW.xy*2.0+vW.z+uT*0.8); float b = band(f*(0.6+0.7*n), 4.0);
        gl_FragColor = vec4(uC*b*uK*(0.7+0.6*sin(uT*9.0)), 1.0); }`, { uC: { value: col(MC.magenta, 2.2) }, uK: { value: 1 } }, THREE.AdditiveBlending, { side: THREE.BackSide });
  }
  private innerMat() {
    return this.mat(`uniform vec3 uC; uniform float uK; ${VARY}
      void main(){ float f = pow(abs(dot(normalize(vN),normalize(vV))), 1.4); float b = band(f, 4.0); gl_FragColor = vec4(uC*b*uK*(1.2+0.5*sin(uT*14.0+vL.y*4.0)), 1.0); }`,
      { uC: { value: col(MC.diamond, 2.6) }, uK: { value: 1 } }, THREE.AdditiveBlending);
  }
  /** group origin at the heart's centre; `size` ≈ half-width in metres. */
  crystalHeart(size = 1) {
    const geo = this.heartGeo().clone(), core = this.crystalMat(), halo = this.haloMat(), inner = this.innerMat();
    const g = new THREE.Group(); g.userData.noGhost = true;
    const a = new THREE.Mesh(geo, core), b = new THREE.Mesh(geo, halo), c = new THREE.Mesh(geo, inner);
    b.scale.setScalar(1.2); c.scale.setScalar(0.62); b.renderOrder = 6; c.renderOrder = 7;
    g.add(a, b, c); g.scale.setScalar(size);
    return {
      group: g,
      glow(v: number) { core.uniforms.uGlow.value = v; halo.uniforms.uK.value = v; inner.uniforms.uK.value = v; },
      fade(v: number) { core.uniforms.uAlpha.value = v; halo.uniforms.uK.value = v; inner.uniforms.uK.value = v; },
    };
  }

  // ==================================================================== silk helpers
  silk(N: number, width: number, cols: [number, number, number], life: number, upd: (silk: Silk, k: number, dt: number) => void, o: SilkOpts = {}) {
    const s = new Silk(this.timeU, N, width, cols, o);
    this.track(s.mesh, life, (k, dt) => { upd(s, k, dt); }, 0);
    return s;
  }
  /** ribbon trailing a moving point; retracts into the head when the point stops */
  trail(get: () => THREE.Vector3, life: number, o: { N?: number; width?: number; cols?: [number, number, number]; dark?: boolean; order?: number; fadeAt?: number } = {}) {
    const s = new Silk(this.timeU, o.N ?? 26, o.width ?? 0.55, o.cols ?? [MC.violet, MC.magenta, MC.rose], { dark: o.dark, order: o.order });
    s.reset(get());
    const fa = o.fadeAt ?? 0.3;
    this.track(s.mesh, life, (k) => { s.push(get()); s.fade = k < fa ? 1 - k / fa : 0; });
    return s;
  }
  /** a crystal sweeping arc (kick trail): drawn from `a0` to `a1` around `center` on a tilted circle, with a lazy sine wobble */
  arc(center: THREE.Vector3, yaw: number, roll: number, radius: number, a0: number, a1: number, life = 0.36, width = 0.7, cols: [number, number, number] = [MC.violet, MC.magenta, MC.diamond]) {
    const side = V3(Math.cos(yaw), 0, -Math.sin(yaw)), fw = V3(Math.sin(yaw), 0, Math.cos(yaw)), up = V3(0, 1, 0);
    const ax = side.clone().multiplyScalar(Math.cos(roll)).addScaledVector(up, Math.sin(roll)), ay = fw.clone();
    return this.silk(34, width, cols, life, (s, k) => {
      const draw = Math.min(1, (1 - k) * 3.2), tail = Math.max(0, (1 - k) * 1.2 - 0.25);
      s.fill((u, out) => {
        const t = tail + (draw - tail) * u, ang = a0 + (a1 - a0) * t, r = radius * (1 + 0.06 * Math.sin(t * 12 + yaw));
        out.copy(center).addScaledVector(ax, Math.cos(ang) * r).addScaledVector(ay, Math.sin(ang) * r * 0.55).addScaledVector(up, Math.sin(t * 9 + roll) * 0.08);
      });
      s.fade = k < 0.35 ? 1 - k / 0.35 : 0;
    });
  }
  /** heart outline drawn in light on an arbitrary plane; `get` is evaluated every frame so it can orbit/follow */
  heartLine(get: () => { c: THREE.Vector3; r: THREE.Vector3; u: THREE.Vector3; s: number }, life: number, draw: (a: number) => number, width = 0.16, cols: [number, number, number] = [MC.violet, MC.rose, MC.diamond], fadeEnd = 0.25) {
    return this.silk(64, width, cols, life, (sk, k) => {
      const f = get(), head = Math.min(1, Math.max(0.02, draw(1 - k)));
      sk.fill((u, out) => { const [x, y] = heartXY(Math.PI + u * head * Math.PI * 2 * 0.999); out.copy(f.c).addScaledVector(f.r, x * f.s).addScaledVector(f.u, (y + 0.05) * f.s); });
      sk.fade = k < fadeEnd ? 1 - k / fadeEnd : 0;
    });
  }

  // ==================================================================== haki lightning (black body, red edge)
  hakiBolt(a: THREE.Vector3, b: THREE.Vector3, o: { life?: number; width?: number; jag?: number; n?: number; branches?: number } = {}) {
    const life = o.life ?? 0.24, width = o.width ?? 0.3, n = o.n ?? 14, jag = o.jag ?? 0.55;
    const A = a.clone(), B = b.clone(), dir = B.clone().sub(A), len = dir.length(); dir.normalize();
    const p1 = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0)).normalize(), p2 = new THREE.Vector3().crossVectors(dir, p1);
    const dark = new Silk(this.timeU, n, width * 2.6, [MC.black, MC.black, MC.black], { dark: true, order: 20 });
    const red = new Silk(this.timeU, n, width, [0x4a0010, MC.red, 0xff7080], { hot: 0.6, order: 21 });
    const root = new THREE.Group(); root.add(dark.mesh, red.mesh);
    const offs = Array.from({ length: n }, () => [0, 0]);
    let acc = 0;
    const reroll = () => { for (let i = 1; i < n - 1; i++) { offs[i][0] = rnd(-1, 1); offs[i][1] = rnd(-1, 1); } };
    reroll();
    const nb = o.branches ?? 2, sub: Silk[] = [];
    for (let j = 0; j < nb; j++) { const s2 = new Silk(this.timeU, 7, width * 0.9, [0x4a0010, MC.red, 0xff7080], { hot: 0.3, order: 21 }); root.add(s2.mesh); sub.push(s2); }
    const place = (s: Silk) => s.fill((u, out) => { const env = Math.sin(u * Math.PI), i = Math.round(u * (n - 1)); out.copy(A).addScaledVector(dir, len * u).addScaledVector(p1, offs[i][0] * jag * env).addScaledVector(p2, offs[i][1] * jag * env); });
    const branchOf = (s2: Silk, j: number) => { const u0 = 0.25 + 0.5 * ((j + 0.5) / nb), at = dark.P[Math.round(u0 * (n - 1))].clone(), bd = dir.clone().applyAxisAngle(p1, (j % 2 ? 1 : -1) * rnd(0.6, 1.2)).multiplyScalar(len * 0.28); s2.fill((u, out) => { out.copy(at).addScaledVector(bd, u).addScaledVector(p2, Math.sin(u * 9 + j) * 0.12 * jag); }); };
    const all = () => { place(dark); place(red); sub.forEach((s2, j) => branchOf(s2, j)); };
    all();
    this.track(root, life, (k, dt) => {
      acc += dt; if (acc > 0.035) { acc = 0; reroll(); all(); }
      const f = k < 0.35 ? 1 - k / 0.35 : 0; dark.fade = f; red.fade = f * 0.8; sub.forEach(s2 => { s2.fade = f; });
    });
    return root;
  }

  // ==================================================================== aura & mist
  auraColumn(follow: () => THREE.Vector3, r: number, h: number, life: number, cols: [number, number, number] = [MC.violet, MC.magenta, MC.rose]) {
    const geo = new THREE.CylinderGeometry(r, r * 0.8, h, 28, 1, true); geo.translate(0, h / 2, 0);
    const m = this.mat(`uniform vec3 uC0, uC1, uC2; uniform float uK; ${VARY}
      void main(){ float y = vL.y/${h.toFixed(2)}; float a = atan(vL.z, vL.x);
        float n = 0.5*(fbm(vec2(cos(a)*3.0 + y*1.5, y*3.5 - uT*1.9)) + fbm(vec2(sin(a)*3.0 + 17.0, y*3.5 - uT*1.9 + 4.0)));
        float f = pow(1.0-abs(dot(normalize(vN),normalize(vV))), 0.8); float v = (1.0-y)*smoothstep(0.0,0.08,y); float b = band(max(0.0, n*v*(0.5+f*1.1)*1.7 - 0.3)*1.5, 4.0);
        vec3 c = mix(uC0, mix(uC1, uC2, step(0.66,b)), step(0.33,b)); gl_FragColor = vec4(c*b*uK*0.8, 1.0); }`,
      { uC0: { value: col(cols[0], 1.2) }, uC1: { value: col(cols[1], 1.4) }, uC2: { value: col(cols[2], 1.6) }, uK: { value: 0 } }, THREE.AdditiveBlending, { side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false;
    this.track(mesh, life, (k) => { const a = 1 - k; mesh.position.copy(follow()); m.uniforms.uK.value = Math.min(1, a * 6) * Math.min(1, k * 4); mesh.scale.set(1 + a * 0.15, 1, 1 + a * 0.15); });
    return mesh;
  }
  /** low royal killing-intent mist: dark violet smoke with a crimson rim, swirling on the floor */
  mist(follow: () => THREE.Vector3, r: number, life: number) {
    const m = this.mat(`uniform float uK; ${VARY}
      void main(){ vec2 p = vL.xy; float d = length(p); float a = atan(p.y,p.x); vec2 q = vec2(cos(a+uT*0.6+d*2.5), sin(a+uT*0.6+d*2.5))*d*2.6;
        float n = fbm(q + uT*0.25); float edge = 1.0 - smoothstep(0.55, 1.0, d); float body = edge*smoothstep(0.15,0.65,n+edge*0.35);
        float rim = smoothstep(0.35,0.7,body)*(1.0-smoothstep(0.7,0.95,body));
        float al = body*uK*0.72; vec3 c = mix(vec3(0.05,0.0,0.09), vec3(1.6,0.08,0.28), rim*0.9); gl_FragColor = vec4(c, al); }`,
      { uK: { value: 0 } }, THREE.NormalBlending, { side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 48), m); mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 3; mesh.frustumCulled = false;
    this.track(mesh, life, (k) => { const a = 1 - k, p = follow(); mesh.position.set(p.x, 0.07, p.z); m.uniforms.uK.value = Math.min(1, a * 5) * Math.min(1, k * 3); mesh.scale.setScalar(r * (0.6 + 0.4 * Math.min(1, a * 4))); });
    return mesh;
  }

  // ==================================================================== heart sigil / heart shock-wave on the floor
  heartSigil(at: THREE.Vector3, r: number, life: number, o: { mode?: 'sigil' | 'shock'; lobes?: THREE.Vector3; delay?: number; cols?: [number, number] } = {}) {
    const mode = o.mode ?? 'sigil';
    const m = this.mat(`uniform vec3 uC0, uC1; uniform float uK, uMode; ${VARY}
      void main(){ vec2 q = vL.xy*1.22; q.y += 0.08; float x=q.x, y=q.y; float f = pow(x*x+y*y-1.0, 3.0) - x*x*y*y*y; float g = sign(f)*pow(abs(f), 0.3333);
        float a = atan(q.y,q.x); float line = 1.0-smoothstep(0.0, 0.055, abs(g)); vec3 c = vec3(0.0); float al = 0.0;
        if(uMode<0.5){
          float r1 = 1.0-smoothstep(0.0,0.04,abs(g+0.30+0.03*sin(uT*3.0))); float r2 = 1.0-smoothstep(0.0,0.035,abs(g+0.62));
          float spokes = step(0.86, fract(a*3.0/3.14159 + uT*0.15)) * step(g,-0.05) * step(-0.62,g);
          float ring = 1.0-smoothstep(0.0,0.03,abs(length(q)-1.12)); float dash = step(0.5, fract(a*6.0 + uT*0.4));
          float ink = max(max(line, r1*0.7), max(r2*0.6, spokes*0.55)); ink = max(ink, ring*dash*0.55);
          float fill = step(g, 0.0)*0.12*(0.6+0.4*fbm(q*3.0+uT*0.5));
          c = mix(uC0, uC1, band(ink, 3.0))*(0.8 + 2.0*ink) + uC0*fill; al = max(ink, fill*2.0) * uK; gl_FragColor = vec4(c*al, 1.0);
        } else {
          float w = 1.0-smoothstep(0.0, 0.16+0.1*(1.0-uK), abs(g)); float tail = step(g, 0.0)*0.18*uK*uK;
          c = mix(uC0, uC1, band(w,3.0))*(0.8+2.4*w); al = (w + tail)*uK*uK; gl_FragColor = vec4(c*al, 1.0);
        } }`,
      { uC0: { value: col(o.cols?.[0] ?? MC.magenta, 1.5) }, uC1: { value: col(o.cols?.[1] ?? MC.diamond, 1.9) }, uK: { value: 0 }, uMode: { value: mode === 'sigil' ? 0 : 1 } }, THREE.AdditiveBlending, { side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.frustumCulled = false;
    const lobes = (o.lobes ?? V3(0, 0, -1)).clone().setY(0).normalize();
    mesh.rotation.order = 'YXZ'; mesh.rotation.x = -Math.PI / 2; mesh.rotation.y = Math.atan2(-lobes.x, -lobes.z);
    mesh.position.set(at.x, Math.max(0.07, at.y + 0.07), at.z);
    this.track(mesh, life, (k) => {
      const a = 1 - k;
      if (mode === 'sigil') { m.uniforms.uK.value = Math.min(1, a * 5) * Math.min(1, k * 4); mesh.scale.setScalar(r * (0.82 + 0.18 * Math.min(1, a * 5))); }
      else { const e = 1 - Math.pow(1 - a, 3); m.uniforms.uK.value = 1 - a; mesh.scale.setScalar(r * (0.12 + 0.88 * e)); }
    }, o.delay ?? 0);
    return mesh;
  }

  // ==================================================================== slave arrow
  private arrowKit() {
    if (this.kit) return this.kit;
    const head = this.crystalMat(1.2);
    const shaft = this.mat(`${VARY} void main(){ float f = pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.2); float s = 0.55+0.45*sin(vL.z*34.0 - uT*20.0); gl_FragColor = vec4(mix(vec3(2.6,0.5,1.4), vec3(3.0,2.4,2.8), f)*s, 1.0); }`, {}, THREE.AdditiveBlending);
    const fletch = this.mat(`${VARY} void main(){ float e = clamp(1.0 - abs(vL.x)*8.0, 0.0, 1.0); float b = band(0.35 + 0.65*(0.5+0.5*sin(vL.z*40.0)), 3.0); vec3 c = mix(vec3(1.4,0.2,1.8), vec3(2.8,0.8,1.6), b); gl_FragColor = vec4(c*(0.5+e), 1.0); }`, {}, THREE.AdditiveBlending, { side: THREE.DoubleSide });
    const sg = new THREE.CylinderGeometry(0.03, 0.045, 1.9, 6); sg.rotateX(Math.PI / 2); sg.translate(0, 0, -1.05); this.shaft = this.shared(sg);
    const fl = new THREE.BufferGeometry(); fl.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -1.55, 0.26, 0, -2.0, 0, 0, -2.0, 0, 0, -1.55, 0, 0, -2.0, -0.26, 0, -2.0]), 3));
    fl.setIndex([0, 1, 2, 3, 4, 5]); fl.computeVertexNormals(); this.fletch = this.shared(fl);
    return this.kit = { head, shaft, fletch };
  }
  /**
   * Heart-tipped Slave Arrow: curved, accelerating flight (extremely fast on the last third), silk trail, then pinned in `to`
   * and quivering. Stays alive for `hold` seconds after landing.
   */
  slaveArrow(from: THREE.Vector3, to: THREE.Vector3, o: { delay?: number; flight?: number; hold?: number; bend?: number; scale?: number; onLand?: (at: THREE.Vector3, dir: THREE.Vector3) => void }): Arrow {
    const kit = this.arrowKit(), sc = o.scale ?? 1;
    const root = new THREE.Group(); root.userData.noGhost = true;
    const head = new THREE.Mesh(this.heartGeo(), kit.head.clone()); head.scale.setScalar(0.13); head.rotation.x = -Math.PI / 2; head.position.z = 0.12;
    const finMat = kit.fletch.clone();
    const sh = new THREE.Mesh(this.shaft!, kit.shaft.clone()), fl = new THREE.Mesh(this.fletch!, finMat), fl2 = new THREE.Mesh(this.fletch!, finMat); fl2.rotation.z = Math.PI / 2;
    for (const mesh of [head, sh, fl]) mesh.material.uniforms.uT = this.timeU;
    root.add(head, sh, fl, fl2); root.scale.setScalar(sc);
    const flight = o.flight ?? 0.3, hold = o.hold ?? 2, mid = from.clone().lerp(to, 0.5);
    const side = new THREE.Vector3().crossVectors(to.clone().sub(from), V3(0, 1, 0)).normalize(); if (!isFinite(side.x) || side.lengthSq() < 0.5) side.set(1, 0, 0);
    const bend = o.bend ?? rnd(-3.5, 3.5), arcUp = rnd(0.5, 2.6), phase = rnd(0, 6.28), wob = rnd(0.5, 1.2);
    const ctrl = mid.clone().addScaledVector(side, bend).add(V3(0, arcUp, 0));
    const P = (u: number, out = V3()) => {
      const i = 1 - u; out.set(i * i * from.x + 2 * i * u * ctrl.x + u * u * to.x, i * i * from.y + 2 * i * u * ctrl.y + u * u * to.y, i * i * from.z + 2 * i * u * ctrl.z + u * u * to.z);
      return out.addScaledVector(side, Math.sin(u * Math.PI * 2.2 + phase) * wob * (1 - u)).add(V3(0, Math.cos(u * Math.PI * 2.2 + phase) * wob * 0.5 * (1 - u), 0));
    };
    const arrow: Arrow = { root, landed: false, at: to.clone(), dir: to.clone().sub(from).normalize() };
    const delay = o.delay ?? 0; let t = -delay; const tmp = V3(), nxt = V3(), dirv = arrow.dir.clone(), cur = from.clone();
    root.visible = false;
    const tr = this.trail(() => cur, delay + flight + 0.3, { N: 18, width: 0.2 * sc, cols: [MC.violet, MC.magenta, MC.diamond], fadeAt: 0.4 });
    tr.mesh.visible = false;
    const upd = (_k: number, dt: number) => {
      t += dt;
      if (t < 0) { tr.mesh.visible = false; return; }
      root.visible = true; tr.mesh.visible = true;
      if (t < flight) {
        const u = Math.min(1, t / flight), e = Math.pow(u, 1.7);
        P(e, tmp); P(Math.min(1, e + 0.03), nxt); dirv.copy(nxt).sub(tmp).normalize();
        root.position.copy(tmp); root.lookAt(tmp.clone().add(dirv)); cur.copy(tmp);
      } else {
        if (!arrow.landed) { arrow.landed = true; arrow.dir.copy(dirv); o.onLand?.(to, dirv); }
        const q = Math.exp(-(t - flight) * 7) * 0.09;
        root.position.copy(to).addScaledVector(dirv, -0.04 - Math.abs(Math.sin((t - flight) * 55)) * q); cur.copy(root.position);
      }
    };
    this.track(root, delay + flight + hold, upd, 0, true);
    return arrow;
  }

  /** flying heart missile for the dodgeable shot; everything lives inside one root so a single expire clears it */
  heartMissile(get: () => THREE.Vector3, life = 3) {
    const root = new THREE.Group(), h = this.crystalHeart(.62); root.name = 'art-nuvuong-heart-shot'; root.add(h.group);
    const cur = get().clone(), prev = cur.clone();
    const mk = (cols: [number, number, number], w: number) => { const s = new Silk(this.timeU, 30, w, cols); s.reset(cur); root.add(s.mesh); return s; };
    const a = mk([MC.violet, MC.magenta, MC.diamond], 0.4), b = mk([MC.violet, MC.rose, MC.diamond], 0.4), core = mk([MC.magenta, MC.rose, MC.diamond], 0.95);
    const dir = V3(0, 0, 1), up = V3(0, 1, 0), side = V3(); let t = 0, sparkT = 0;
    this.track(root, life, (_k, dt) => {
      t += dt; prev.copy(cur); cur.copy(get());
      const d = cur.clone().sub(prev); if (d.lengthSq() > 1e-6) dir.copy(d).normalize();
      side.crossVectors(dir, up).normalize(); const u2 = V3().crossVectors(side, dir);
      h.group.position.copy(cur); h.group.rotation.y += dt * 9; h.group.rotation.z = Math.sin(t * 7) * 0.12; h.group.scale.setScalar(0.62 * (1 + Math.sin(t * 24) * 0.05));
      const ang = t * 20, rr = 0.5 + 0.12 * Math.sin(t * 9);
      a.push(cur.clone().addScaledVector(side, Math.cos(ang) * rr).addScaledVector(u2, Math.sin(ang) * rr));
      b.push(cur.clone().addScaledVector(side, Math.cos(ang + Math.PI) * rr).addScaledVector(u2, Math.sin(ang + Math.PI) * rr));
      core.push(cur);
      sparkT -= dt; if (sparkT <= 0) { sparkT = 0.04; this.g.fx.glow.spawn(cur.x + rnd(-0.2, 0.2), cur.y + rnd(-0.2, 0.2), cur.z + rnd(-0.2, 0.2), -dir.x * 2 + rnd(-1, 1), rnd(-0.5, 1), -dir.z * 2 + rnd(-1, 1), 0.55, 0.09, Math.random() < 0.5 ? MC.magenta : MC.rose, 0, 0.5, { hdr: 2.8 }); }
    });
    return root;
  }

  // ==================================================================== statue (petrification)
  statue(p: Player) {
    p.root.updateMatrixWorld(true);
    const r = p.root.clone(true);
    const m = this.mat(`uniform float uLevel, uBase, uH, uCrack; uniform vec3 uQ1, uQ2, uQ3, uPink, uRed; ${VARY}
      void main(){ float hy = (vW.y-uBase)/uH; float front = uLevel*1.22 - hy + (fbm(vW.xz*2.2+vW.y*1.3)-0.5)*0.22; if(front<0.0) discard;
        vec3 N = normalize(vN); vec3 V = normalize(vV); float lt = 0.5+0.5*max(dot(N, normalize(vec3(0.45,0.8,0.4))),0.0);
        vec3 q = floor(vW*7.0)/7.0; float gr = fbm(q.xz*1.4 + q.y*3.3); float gr2 = h21(floor(vW.xy*14.0)+floor(vW.z*14.0));
        vec3 st = mix(uQ1, uQ2, band(gr,3.0)); st = mix(st, uQ3, step(0.93,gr2)*0.8); st *= lt;
        float rim = 1.0-smoothstep(0.0,0.2,front); float fr = pow(1.0-abs(dot(N,V)),2.5);
        vec3 c = st + uPink*fr*0.55 + uPink*rim*2.6;
        float vor = voro(vW.xy*2.3 + vW.z*1.9 + vW.yz*0.7); float cell = h21(floor(vW.xy*2.3 + vW.z*1.9));
        float w = 0.015 + 0.075*uCrack; float cr = (1.0-smoothstep(0.0,w,vor)) * step(cell, uCrack*1.15) * step(0.02,uCrack);
        float deep = 1.0-smoothstep(0.0,w*0.45,vor);
        c = mix(c, vec3(0.02,0.0,0.03), cr*0.85); c += (uPink*1.2 + uRed*0.7*deep)*cr*(1.6+uCrack*2.0)*(0.7+0.3*sin(uT*10.0+cell*9.0));
        gl_FragColor = vec4(c, 1.0); }`,
      { uLevel: { value: 0 }, uBase: { value: p.pos.y }, uH: { value: Math.max(2, p.height) }, uCrack: { value: 0 }, uQ1: { value: col(0x77727c) }, uQ2: { value: col(0xa49faa) }, uQ3: { value: col(0xd8b8cc) }, uPink: { value: col(MC.magenta, 1.4) }, uRed: { value: col(MC.red, 1.4) } },
      THREE.NormalBlending, { depthWrite: true, transparent: false, side: THREE.DoubleSide });
    const kill: THREE.Object3D[] = [];
    r.traverse(c => { if (c.userData.noGhost || c instanceof THREE.Sprite || c instanceof THREE.Points || c instanceof THREE.InstancedMesh) kill.push(c); const mm = c as THREE.Mesh; if (mm.isMesh || (c as THREE.Line).isLine) { mm.material = m; mm.castShadow = true; } });
    kill.forEach(c => c.parent?.remove(c));
    r.position.copy(p.root.position); r.quaternion.copy(p.root.quaternion); r.scale.setScalar(1.012);
    r.name = 'art-nuvuong-statue';
    this.track(r, 7, () => { /* lives until shatter / release */ }, 0, true);
    return { obj: r, level(v: number) { m.uniforms.uLevel.value = v; }, crack(v: number) { m.uniforms.uCrack.value = v; } };
  }

  // ==================================================================== rigid-body shatter
  shatter(center: THREE.Vector3, o: { stone?: number; crystal?: number; radius?: number; height?: number; y0?: number; speed?: number; dir?: THREE.Vector3; push?: number; life?: number; size?: number } = {}) {
    const full = this.full, life = o.life ?? 3.2;
    const nS = Math.round((o.stone ?? 80) * (full ? 1 : 0.5)), nC = Math.round((o.crystal ?? 44) * (full ? 1 : 0.5));
    if (!this.rock) {
      this.rock = { sg: this.shared(new THREE.IcosahedronGeometry(1, 0)), cg: this.shared(new THREE.OctahedronGeometry(1, 0)), sm: new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.82, metalness: 0.04 }), cm: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }) };
    }
    const { sg, cg, sm, cm } = this.rock;
    const group = new THREE.Group();
    const S = new THREE.InstancedMesh(sg, sm.clone(), nS), Cm = new THREE.InstancedMesh(cg, cm.clone(), nC);
    S.castShadow = true; S.frustumCulled = false; Cm.frustumCulled = false;
    const stoneCols = [col(0x6e6a74), col(0x9893a0), col(0xb9a8b8), col(0xd8c4d4), col(0x4c4852)], tintC = [col(MC.magenta, 2.6), col(MC.rose, 2.4), col(MC.violet, 2.2), col(MC.diamond, 2.8)];
    type B = { p: THREE.Vector3; v: THREE.Vector3; e: THREE.Euler; w: THREE.Vector3; s: THREE.Vector3; rest: boolean };
    const mk = (n: number, mesh: THREE.InstancedMesh, palette: THREE.Color[], size: [number, number], stretch: number): B[] => {
      const out: B[] = [], R = o.radius ?? 0.55, H = o.height ?? 2.2, sp = o.speed ?? 9;
      for (let i = 0; i < n; i++) {
        const a = rnd(0, 6.283), rr = Math.sqrt(Math.random()) * R, y = o.y0 !== undefined ? o.y0 + rnd(0, H) : rnd(0.1, H);
        const p = V3(center.x + Math.cos(a) * rr, y, center.z + Math.sin(a) * rr);
        const v = V3(Math.cos(a), rnd(-0.1, 0.5), Math.sin(a)).multiplyScalar(sp * rnd(0.35, 1)).add(V3(0, sp * rnd(0.25, 0.9), 0));
        if (o.dir) v.addScaledVector(o.dir, (o.push ?? 6) * rnd(0.3, 1));
        const sz = rnd(size[0], size[1]) * (o.size ?? 1);
        out.push({ p, v, e: new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6)), w: V3(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)), s: V3(sz * rnd(0.7, 1.5), sz * rnd(0.5, 1.1), sz * rnd(0.7, 1.5) * stretch), rest: false });
        mesh.setColorAt(i, palette[(Math.random() * palette.length) | 0]);
      }
      return out;
    };
    const bs = mk(nS, S, stoneCols, [0.07, 0.27], 1), bc = mk(nC, Cm, tintC, [0.04, 0.14], 2.2);
    if (S.instanceColor) S.instanceColor.needsUpdate = true;
    if (Cm.instanceColor) Cm.instanceColor.needsUpdate = true;
    group.add(S, Cm);
    const dm = new THREE.Object3D();
    const step = (arr: B[], mesh: THREE.InstancedMesh, dt: number, k: number, shrink: number) => {
      for (let i = 0; i < arr.length; i++) {
        const b = arr[i];
        if (!b.rest) {
          b.v.y -= 25 * dt; b.p.addScaledVector(b.v, dt); b.e.x += b.w.x * dt; b.e.y += b.w.y * dt; b.e.z += b.w.z * dt;
          const floor = 0.04 + b.s.y * 0.45;
          if (b.p.y < floor) { b.p.y = floor; if (Math.abs(b.v.y) > 2.2) { b.v.y *= -0.34; b.v.x *= 0.62; b.v.z *= 0.62; b.w.multiplyScalar(0.6); } else { b.v.set(0, 0, 0); b.rest = true; } }
        }
        const sc = k < shrink ? k / shrink : 1;
        dm.position.copy(b.p); dm.rotation.copy(b.e); dm.scale.copy(b.s).multiplyScalar(sc); dm.updateMatrix(); mesh.setMatrixAt(i, dm.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    this.track(group, life, (k, dt) => {
      step(bs, S, dt, k, 0.22); step(bc, Cm, dt, k, 0.4);
    }, 0, true);
    return group;
  }

  // ==================================================================== small helpers
  sparks(at: THREE.Vector3, n = 40, speed = 10, hot = false) {
    this.vfx.particles({ at, n, speed, life: 0.6, colors: [MC.diamond, hot ? MC.red : MC.magenta], size: 0.12, drag: 3, shape: 1, gravity: 6 });
  }
  petals(at: THREE.Vector3, n = 60, radius = 3, rise = false) {
    this.vfx.particles({ at, n, spread: 'disc', radius, speed: rise ? 2.5 : 5, life: 2.6, gravity: rise ? -0.6 : 1.4, drag: 1.4, swirl: 1.6, turb: 1.2, size: 0.2, colors: [MC.diamond, MC.rose], shape: 1 });
  }
}
