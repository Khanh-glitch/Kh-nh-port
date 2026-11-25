import * as THREE from 'three';
import type { Game } from '../game';
import type { Player } from '../player';

/**
 * Ultimate Art VFX kit. Every primitive is a custom shader authored for the 3D pixel-art look:
 * quantised UVs / world positions, banded ramps (3–5 steps), Bayer-free hard alpha edges and HDR
 * cores (>1.0) so the existing bloom pass blooms only the hot centre. All objects are registered
 * through FX.addTimed so round resets (clearTransient) and hitstop (dt = 0) apply automatically.
 */
const C = (c: number | THREE.Color) => (c instanceof THREE.Color ? c : new THREE.Color(c));
export const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
float band(float x, float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
`;
const VS_UV = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;

export type Pattern = 'hex' | 'rune' | 'star' | 'grid' | 'petal' | 'flame' | 'void' | 'wave' | 'cut' | 'circuit' | 'moon' | 'tree';
const PATTERN_ID: Record<Pattern, number> = { hex: 0, rune: 1, star: 2, grid: 3, petal: 4, flame: 5, void: 6, wave: 7, cut: 8, circuit: 9, moon: 10, tree: 11 };

type Shard = { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; ground: boolean };

export class ArtVFX {
  private glyphCache = new Map<string, THREE.Texture>();
  private readonly objects = new Set<THREE.Object3D>();
  constructor(private g: Game) {}
  private timed(obj: THREE.Object3D, life: number, update: (k: number, dt: number) => void, delay = 0, sharesGeometry = false) {
    this.objects.add(obj);
    this.fx.addTimed(obj, life, update, delay).dispose = !sharesGeometry;
  }
  /** Own a custom scene effect alongside the standard primitives (abort, reset, dispose). */
  attach<T extends THREE.Object3D>(obj: T, life: number, update: (remaining: number, dt: number) => void = () => {}, delay = 0, sharesGeometry = false): T {
    this.timed(obj, life, update, delay, sharesGeometry);
    return obj;
  }
  private cleanups: Array<() => void> = [];
  onRelease(fn: () => void) { this.cleanups.push(fn); }
  release() {
    const cleanups = this.cleanups; this.cleanups = [];
    for (const fn of cleanups) { try { fn(); } catch (e) { console.warn('art cleanup error', e); } }
    for (const obj of this.objects) this.fx.expireTimed(obj);
    this.objects.clear();
  }
  dispose() {
    this.release();
    for (const tex of this.glyphCache.values()) tex.dispose();
    this.glyphCache.clear();
  }
  private get fx() { return this.g.fx; }
  private mat(fs: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.AdditiveBlending, side: THREE.Side = THREE.DoubleSide) {
    return new THREE.ShaderMaterial({ vertexShader: VS_UV, fragmentShader: NOISE + fs, uniforms: { uA: { value: 0 }, uK: { value: 0 }, uT: this.fx.timeU, ...uniforms }, transparent: true, depthWrite: false, blending, side, forceSinglePass: true, fog: false });
  }

  // ------------------------------------------------------------ GPU particles
  /** Stateless GPU particle burst: motion is integrated in the vertex shader (drag, gravity, swirl, turbulence). */
  particles(o: { at: THREE.Vector3; n?: number; life?: number; speed?: number; spread?: 'sphere' | 'up' | 'disc' | 'cone' | 'ring' | 'line' | 'implode'; dir?: THREE.Vector3; cone?: number; gravity?: number; drag?: number; size?: number; colors?: [number, number]; swirl?: number; radius?: number; stagger?: number; to?: THREE.Vector3; turb?: number; shape?: 0 | 1 | 2 }) {
    const requested = o.n ?? 120;
    const n = this.g.post.cinematic ? Math.min(520, requested) : Math.max(Math.min(requested, 26), Math.min(220, Math.ceil(requested * .46))), life = o.life ?? 1, sp = o.speed ?? 8;
    const off = new Float32Array(n * 3), vel = new Float32Array(n * 3), seed = new Float32Array(n);
    const dir = (o.dir ?? new THREE.Vector3(0, 1, 0)).clone().normalize();
    const basisA = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const basisB = new THREE.Vector3().crossVectors(dir, basisA);
    const R = o.radius ?? 0.2, v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const u = Math.random(), a = Math.random() * Math.PI * 2;
      switch (o.spread ?? 'sphere') {
        case 'up': v.set(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35).normalize(); break;
        case 'disc': v.set(Math.cos(a), (Math.random() - 0.5) * 0.15, Math.sin(a)); break;
        case 'ring': v.set(Math.cos(a), 0.05, Math.sin(a)); off[i * 3] = Math.cos(a) * R; off[i * 3 + 2] = Math.sin(a) * R; break;
        case 'cone': { const c = (o.cone ?? 0.4) * Math.sqrt(u); v.copy(dir).multiplyScalar(Math.cos(c)).addScaledVector(basisA, Math.sin(c) * Math.cos(a)).addScaledVector(basisB, Math.sin(c) * Math.sin(a)); break; }
        case 'line': { const to = o.to ?? o.at; const k = Math.random(); off[i * 3] = (to.x - o.at.x) * k; off[i * 3 + 1] = (to.y - o.at.y) * k; off[i * 3 + 2] = (to.z - o.at.z) * k; v.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize(); break; }
        case 'implode': { const rr = R * (0.7 + Math.random() * 0.6); v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); off[i * 3] = v.x * rr; off[i * 3 + 1] = v.y * rr; off[i * 3 + 2] = v.z * rr; v.multiplyScalar(-rr / life * 1.6); break; }
        default: v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      }
      if (o.spread !== 'implode') v.multiplyScalar(sp * (0.35 + Math.random() * 0.65));
      if (o.spread !== 'ring' && o.spread !== 'line' && o.spread !== 'implode') { off[i * 3] = (Math.random() - 0.5) * R; off[i * 3 + 1] = (Math.random() - 0.5) * R; off[i * 3 + 2] = (Math.random() - 0.5) * R; }
      vel[i * 3] = v.x; vel[i * 3 + 1] = v.y; vel[i * 3 + 2] = v.z; seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(off, 3)); geo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const [c0, c1] = o.colors ?? [0xffffff, 0xffa040];
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uT: { value: 0 }, uLife: { value: life }, uG: { value: o.gravity ?? 0 }, uDrag: { value: o.drag ?? 1.5 }, uSize: { value: o.size ?? 0.14 }, uSwirl: { value: o.swirl ?? 0 }, uStag: { value: o.stagger ?? 0 }, uTurb: { value: o.turb ?? 0 }, uC0: { value: C(c0) }, uC1: { value: C(c1) }, uShape: { value: o.shape ?? 0 } },
      vertexShader: NOISE + `attribute vec3 aVel; attribute float aSeed; uniform float uT, uLife, uG, uDrag, uSize, uSwirl, uStag, uTurb; varying float vAge; varying float vSeed;
        void main(){ float t = max(0.0, uT - aSeed*uStag); float life = uLife*(0.6+0.4*fract(aSeed*7.13)); vAge = t/life; vSeed=aSeed;
          float f = (1.0-exp(-uDrag*t))/max(0.001,uDrag);
          vec3 p = position + aVel*f + vec3(0.0, -0.5*uG*t*t, 0.0);
          float sw = uSwirl*t; float cs=cos(sw), sn=sin(sw); p.xz = mat2(cs,-sn,sn,cs)*p.xz;
          p += uTurb*vec3(vn(vec2(aSeed*40.0,t*2.0))-0.5, vn(vec2(t*2.0,aSeed*30.0))-0.5, vn(vec2(aSeed*9.0+t*2.0,3.0))-0.5)*t;
          vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv;
          gl_PointSize = vAge>1.0 ? 0.0 : uSize*(1.0-vAge*0.6)*(320.0/max(1.0,-mv.z)) * (0.6+0.8*fract(aSeed*3.7)); }`,
      fragmentShader: `uniform vec3 uC0, uC1; uniform float uShape; varying float vAge; varying float vSeed;
        void main(){ vec2 q = gl_PointCoord-0.5; float d = uShape<0.5 ? max(abs(q.x),abs(q.y)) : uShape<1.5 ? abs(q.x)+abs(q.y) : length(q);
          if(d>0.5 || vAge>1.0) discard; float a = 1.0 - floor(vAge*4.0)/4.0; vec3 c = mix(uC0, uC1, floor(vAge*3.0)/2.0);
          gl_FragColor = vec4(c*(1.4 + (0.5-d)*2.0)*a, 1.0); }`,
    });
    const pts = new THREE.Points(geo, mat); pts.position.copy(o.at); pts.frustumCulled = false;
    const total = life + (o.stagger ?? 0);
    this.timed(pts, total, (k) => { mat.uniforms.uT.value = (1 - k) * total;  });
    return pts;
  }

  // ------------------------------------------------------------ shells / rings / domes
  /** fresnel shock shell; noise-torn, banded. */
  shock(at: THREE.Vector3, r1: number, color: number, life = 0.6, o: { r0?: number; flat?: boolean; ground?: boolean; thick?: number; delay?: number; inner?: number } = {}) {
    const geo = o.ground ? new THREE.RingGeometry(0.82, 1, 72, 1) : new THREE.IcosahedronGeometry(1, 4);
    const m = this.mat(`uniform vec3 uC; uniform vec3 uC2; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; uniform float uA; uniform float uFlat;
      void main(){ float f = uFlat>0.5 ? 1.0 - abs(vUv.y-0.5)*2.0 : pow(1.0-abs(dot(vN,vV)), 2.2);
        float n = fbm(vW.xz*1.3 + vW.y + uA*3.0); float tear = step(0.25 + uA*0.7, n + f*0.4);
        float b = band(f*(0.6+0.6*n), 4.0); vec3 c = mix(uC2, uC, b); float a = b * tear * (1.0-uA);
        gl_FragColor = vec4(c*(1.0+2.0*b)*a, 1.0); }`, { uC: { value: C(color).multiplyScalar(1.6) }, uC2: { value: C(color).multiplyScalar(0.4) }, uFlat: { value: o.ground ? 1 : 0 } });
    const mesh = new THREE.Mesh(geo, m); mesh.position.copy(at);
    if (o.ground) { mesh.rotation.x = -Math.PI / 2; mesh.position.y = Math.max(0.06, at.y); }
    const r0 = o.r0 ?? r1 * 0.1;
    this.timed(mesh, life, (k) => { const a = 1 - k, e = 1 - Math.pow(1 - a, 3); m.uniforms.uA.value = a; const r = r0 + (r1 - r0) * e; mesh.scale.set(r, o.ground ? r : r * (o.flat ? 0.35 : 1), r); }, o.delay ?? 0);
    return mesh;
  }
  /** hemispherical domain with one of 12 authored surface patterns (scrolling, banded, HDR veins). */
  dome(at: THREE.Vector3, r: number, c1: number, c2: number, life: number, pattern: Pattern, o: { grow?: number; opacity?: number; inside?: boolean } = {}) {
    const m = this.mat(`uniform vec3 uC; uniform vec3 uC2; uniform float uP; uniform float uOp; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; uniform float uA; uniform float uT;
      float pat(vec2 uv){ int p = int(uP+0.5); vec2 q = floor(uv*vec2(64.0,32.0))/vec2(64.0,32.0);
        if(p==0){ vec2 h=vec2(q.x*24.0, q.y*14.0); vec2 a=mod(h,vec2(1.0,1.732))-vec2(0.5,0.866); vec2 b=mod(h+vec2(0.5,0.866),vec2(1.0,1.732))-vec2(0.5,0.866); return step(0.42, max(length(a),length(b))*0.9) ; }
        if(p==1){ return step(0.8, h21(floor(vec2(q.x*40.0, q.y*20.0 - uT*0.6)))) * step(0.5, fract(q.y*20.0)); }
        if(p==2){ return step(0.985, h21(floor(q*vec2(160.0,80.0)))) + step(0.93, fbm(q*vec2(10.0,5.0) + uT*0.05))*0.5; }
        if(p==3){ return max(step(0.94, fract(q.x*48.0)), step(0.92, fract(q.y*24.0 - uT*0.3))); }
        if(p==4){ float a = q.x*6.28318*8.0; return step(0.6, abs(sin(a + q.y*6.0))) * step(fract(q.y*6.0+uT*0.2), 0.7); }
        if(p==5){ return step(0.55, fbm(vec2(q.x*12.0, q.y*6.0 - uT*1.5)) + (1.0-q.y)*0.25); }
        if(p==6){ return step(0.6, abs(sin(fbm(q*vec2(8.0,4.0)+uT*0.1)*18.0))); }
        if(p==7){ return step(0.85, abs(sin(q.y*40.0 + sin(q.x*30.0+uT*2.0)*1.5 - uT*3.0))); }
        if(p==8){ float l1 = abs(fract(q.x*3.0 + q.y*7.0 + floor(uT*6.0)*0.37)-0.5); float l2 = abs(fract(q.x*5.0 - q.y*4.0 + floor(uT*7.0)*0.61)-0.5); return step(0.485, max(l1,l2)); }
        if(p==9){ vec2 g=fract(q*vec2(36.0,18.0)); float tr = step(0.9,g.x)*step(0.5,h21(floor(q*vec2(36.0,18.0)))) + step(0.9,g.y)*step(0.5,h21(floor(q*vec2(36.0,18.0))+3.0)); return clamp(tr,0.0,1.0) * step(0.3, fract(q.x*2.0 - uT*0.8)); }
        if(p==10){ return step(0.75, abs(sin(length(q-vec2(0.5,0.9))*60.0 - uT*2.0))); }
        return step(0.7, abs(sin(q.x*30.0 + fbm(q*6.0)*8.0))) * step(q.y, 0.9);
      }
      void main(){ float f = pow(1.0-abs(dot(vN,vV)), 1.6); float p = pat(vUv);
        float rise = smoothstep(0.0, 0.12, uA) * (1.0 - smoothstep(0.85, 1.0, uA));
        float b = band(f*0.7 + p*0.6, 4.0); vec3 c = mix(uC2, uC, b);
        gl_FragColor = vec4(c*(0.5+1.8*b)*rise*uOp*(0.35+0.65*b), 1.0); }`,
      { uC: { value: C(c1).multiplyScalar(1.5) }, uC2: { value: C(c2) }, uP: { value: PATTERN_ID[pattern] }, uOp: { value: (o.opacity ?? 1) * (this.g.post.cinematic ? 1 : .54) } });
    const geo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
    const mesh = new THREE.Mesh(geo, m); mesh.position.copy(at).setY(0);
    const grow = o.grow ?? 0.25;
    this.timed(mesh, life, (k) => { const a = 1 - k; m.uniforms.uA.value = a; const s = r * Math.min(1, 1 - Math.pow(1 - Math.min(1, a / Math.max(0.01, grow / life)), 3)); mesh.scale.setScalar(Math.max(0.01, s)); });
    return mesh;
  }

  // ------------------------------------------------------------ beams / pillars / orbs
  beam(from: THREE.Vector3 | (() => THREE.Vector3), to: THREE.Vector3 | (() => THREE.Vector3), r: number, c1: number, c2: number, life: number, o: { style?: 'plasma' | 'spiral' | 'light' | 'fire' | 'void'; grow?: number; delay?: number } = {}) {
    const start = typeof from === 'function' ? from : () => from, end = typeof to === 'function' ? to : () => to;
    const up = new THREE.Vector3(0, 1, 0), delta = new THREE.Vector3();
    const aim = (mesh: THREE.Mesh) => {
      const at = start(); delta.copy(end()).sub(at);
      const length = Math.max(.02, delta.length());
      mesh.position.copy(at); mesh.quaternion.setFromUnitVectors(up, delta.normalize());
      return length;
    };
    const live = typeof from === 'function' || typeof to === 'function';
    const len = Math.max(.02, start().distanceTo(end()));
    const geo = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true); geo.translate(0, 0.5, 0);
    const style = { plasma: 0, spiral: 1, light: 2, fire: 3, void: 4 }[o.style ?? 'plasma'];
    const m = this.mat(`uniform vec3 uC; uniform vec3 uC2; uniform float uS; uniform float uLen; varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uA; uniform float uT;
      void main(){ float f = abs(dot(vN,vV)); vec2 q = floor(vUv*vec2(32.0, uLen*6.0))/vec2(32.0, uLen*6.0);
        float n = uS<0.5 ? fbm(vec2(q.x*8.0, q.y*uLen*0.6 - uT*9.0)) : uS<1.5 ? step(0.5, fract(q.x*3.0 + q.y*uLen*0.5 - uT*4.0)) : uS<2.5 ? 0.7+0.3*sin(q.y*uLen*2.0-uT*30.0) : uS<3.5 ? fbm(vec2(q.x*6.0, q.y*uLen*0.8 - uT*6.0))*1.2 : 1.0-fbm(vec2(q.x*5.0,q.y*uLen*0.4+uT*2.0));
        float core = pow(f, 3.0);
        // fire / void columns erode into tongues at the silhouette instead of reading as a solid tube
        if (uS > 2.5 && n < 0.62 - f*0.55) discard;
        float b = band(core*0.8 + n*0.45, 4.0);
        vec3 c = mix(uC2, uC, b); float env = smoothstep(0.0,0.06,uA)*(1.0-smoothstep(0.75,1.0,uA));
        gl_FragColor = vec4(c*(0.6+2.4*b)*env*(0.15+0.85*f*f), 1.0); }`, { uC: { value: C(c1).multiplyScalar(1.7) }, uC2: { value: C(c2) }, uS: { value: style }, uLen: { value: len } });
    const mesh = new THREE.Mesh(geo, m); aim(mesh);
    const grow = o.grow ?? 0.12;
    this.timed(mesh, life, (k) => { const a = 1 - k; m.uniforms.uA.value = a; const length = live ? aim(mesh) : len; m.uniforms.uLen.value = length; const w = r * (a < 0.75 ? 1 : 1 - (a - 0.75) * 3) * (1 + Math.sin(a * 80) * 0.04); mesh.scale.set(Math.max(0.01, w), length * Math.min(1, a * life / grow), Math.max(0.01, w)); }, o.delay ?? 0);
    // white-hot inner core
    const core = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(2.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    core.position.copy(mesh.position); core.quaternion.copy(mesh.quaternion);
    this.timed(core, life * 0.85, (k) => { const a = 1 - k; core.scale.set(r * 0.35 * k, (live ? aim(core) : len) * Math.min(1, a * life / grow), r * 0.35 * k); }, o.delay ?? 0);
    return mesh;
  }
  pillar(at: THREE.Vector3, r: number, h: number, c1: number, c2: number, life: number, style: 'plasma' | 'spiral' | 'light' | 'fire' | 'void' = 'light', delay = 0) {
    return this.beam(at.clone().setY(Math.min(at.y, 0)), at.clone().setY(h), r, c1, c2, life, { style, delay });
  }
  /** swirling energy orb (rasen-spheres, cores, singularities). follow() repositions every frame. */
  orb(at: THREE.Vector3 | (() => THREE.Vector3), r: number, c1: number, c2: number, life: number, o: { style?: 0 | 1 | 2 | 3; grow?: number; shrink?: boolean } = {}) {
    const m = this.mat(`uniform vec3 uC; uniform vec3 uC2; uniform float uS; varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uA; uniform float uT;
      void main(){ float f = abs(dot(vN,vV)); vec2 q = floor(vUv*vec2(48.0,24.0))/vec2(48.0,24.0);
        float sw = uS<0.5 ? fbm(vec2(q.x*10.0 + q.y*6.0 - uT*6.0, q.y*8.0)) : uS<1.5 ? step(0.55, fract(q.x*6.0 + q.y*3.0 - uT*3.0)) : uS<2.5 ? 1.0-f : fbm(q*12.0+uT);
        float b = band(pow(f,1.5)*0.7 + sw*0.5, 5.0); vec3 c = mix(uC2, uC, b);
        gl_FragColor = vec4(c*(0.6+2.6*b), 1.0); }`, { uC: { value: C(c1).multiplyScalar(1.8) }, uC2: { value: C(c2) }, uS: { value: o.style ?? 0 } });
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), m);
    const get = typeof at === 'function' ? at : () => at;
    mesh.position.copy(get());
    const grow = o.grow ?? 0.3;
    this.timed(mesh, life, (k) => { const a = 1 - k; m.uniforms.uA.value = a; mesh.position.copy(get()); const s = r * Math.min(1, (a * life) / grow) * (o.shrink ? Math.min(1, k * 6) : 1) * (1 + Math.sin(a * 60) * 0.05); mesh.scale.setScalar(Math.max(0.01, s)); mesh.rotation.y += 0.2; });
    return mesh;
  }

  // ------------------------------------------------------------ blades / glyphs / ribbons
  /** crescent blade sweep: ring-sector shader whose leading edge travels over `life`. */
  crescent(at: THREE.Vector3, yaw: number, roll: number, radius: number, c1: number, c2: number, life = 0.35, o: { width?: number; arc?: number; pitch?: number; delay?: number; ink?: boolean } = {}) {
    const arc = o.arc ?? Math.PI * 1.1;
    const geo = new THREE.RingGeometry(1 - (o.width ?? 0.22), 1, 64, 1, -arc / 2, arc);
    const m = this.mat(`uniform vec3 uC; uniform vec3 uC2; uniform float uInk; varying vec2 vUv; varying vec3 vW; uniform float uA;
      void main(){ vec2 p = vUv-0.5; float ang = atan(p.y,p.x); float r = length(p)*2.0;
        float lead = mix(-1.9, 1.9, smoothstep(0.0,0.45,uA)); float tail = lead - 2.4;
        float m = smoothstep(tail, lead, ang) * step(ang, lead);
        float edge = smoothstep(0.6, 1.0, r); float b = band(m*edge, 4.0);
        vec3 c = mix(uC2, uC, b); float fade = 1.0 - smoothstep(0.55, 1.0, uA);
        if(uInk>0.5){ gl_FragColor = vec4(c*b*fade*2.0, 1.0); return; }
        gl_FragColor = vec4(c*(0.5+2.5*b)*m*fade, 1.0); }`, { uC: { value: C(c1).multiplyScalar(1.8) }, uC2: { value: C(c2) }, uInk: { value: o.ink ? 1 : 0 } });
    const mesh = new THREE.Mesh(geo, m); mesh.position.copy(at);
    mesh.rotation.set(o.pitch ?? -Math.PI / 2, 0, 0, 'YXZ'); mesh.rotation.y = yaw; mesh.rotateZ(roll);
    mesh.scale.setScalar(radius);
    this.timed(mesh, life, (k) => { m.uniforms.uA.value = 1 - k; mesh.scale.setScalar(radius * (1 + (1 - k) * 0.12)); }, o.delay ?? 0);
    return mesh;
  }
  /** procedural magic circle: drawn once per (pattern,color) into a pixel canvas, cached. */
  glyph(at: THREE.Vector3, r: number, color: number, pattern: Pattern, life: number, o: { vertical?: boolean; face?: THREE.Vector3; spin?: number; delay?: number; follow?: () => THREE.Vector3 } = {}) {
    const key = pattern + color;
    let tex = this.glyphCache.get(key);
    if (!tex) { tex = this.g.headless ? new THREE.Texture() : drawGlyph(pattern, color); this.glyphCache.set(key, tex); }
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: new THREE.Color(1.8, 1.8, 1.8), fog: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    mesh.position.copy(at);
    if (o.vertical && o.face) mesh.lookAt(at.clone().add(o.face)); else if (!o.vertical) mesh.rotation.x = -Math.PI / 2;
    const spin = o.spin ?? 0.8;
    this.timed(mesh, life, (k) => { const a = 1 - k; if (o.follow) mesh.position.copy(o.follow()); const s = r * Math.min(1, a * life / 0.25); mesh.scale.setScalar(Math.max(0.01, s)); mesh.rotateZ(spin * 0.016); m.opacity = Math.min(1, k * 4); }, o.delay ?? 0);
    // cached texture must survive the item's material disposal
    return mesh;
  }
  /** Swept two-point weapon edge. Samples the real grip and tip after posing,
   * not a stock arc at the target. One small depth-tested strip in either tier. */
  edge(base: () => THREE.Vector3, tip: () => THREE.Vector3, color: number, life: number) {
    const n = 13, p = new Float32Array(n * 6), uv = [], ix = [];
    for (let i = 0; i < n; i++) {
      uv.push(i / (n - 1), 0, i / (n - 1), 1);
      const x = i * 2;
      if (i < n - 1) ix.push(x, x + 1, x + 2, x + 1, x + 3, x + 2);
    }
    const g = new THREE.BufferGeometry(), attr = new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', attr); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 6), 3)); g.setIndex(ix);
    const m = this.mat(`uniform vec3 uInk; uniform float uA; varying vec2 vUv;
      void main(){ float lip = step(.83,vUv.y); float a = vUv.x*vUv.x*(1.0-uA)*(1.0-uA);
        gl_FragColor=vec4(mix(uInk*.62,uInk+vec3(.22),lip), a*(.28+lip*.58)); }`, { uInk: { value: C(color) } });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
    const init = () => { const a = base(), b = tip(); for (let i = 0; i < n; i++) { a.toArray(p, 6 * i); b.toArray(p, 6 * i + 3); } };
    init();
    this.timed(mesh, life, (k, dt) => {
      if (dt <= 0) return;
      const a = base(), b = tip(); a.lerp(b, .18);
      if ((b.x - p[p.length - 3]) ** 2 + (b.y - p[p.length - 2]) ** 2 + (b.z - p[p.length - 1]) ** 2 > 81) init();
      p.copyWithin(0, 6); a.toArray(p, p.length - 6); b.toArray(p, p.length - 3);
      attr.needsUpdate = true; m.uniforms.uA.value = 1 - k;
    });
    return mesh;
  }
  /** motion ribbon trailing a moving point (afterimage / weapon arc / dragon spine). */
  ribbon(get: () => THREE.Vector3, color: number, width: number, life: number, o: { len?: number; up?: THREE.Vector3 } = {}) {
    const N = o.len ?? 24, pts: THREE.Vector3[] = Array.from({ length: N }, () => get().clone());
    const pos = new Float32Array(N * 2 * 3), uv = new Float32Array(N * 2 * 2), idx: number[] = [];
    for (let i = 0; i < N; i++) { uv[i * 4] = i / (N - 1); uv[i * 4 + 1] = 0; uv[i * 4 + 2] = i / (N - 1); uv[i * 4 + 3] = 1; if (i < N - 1) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6).fill(0), 3));
    const m = this.mat(`uniform vec3 uC; varying vec2 vUv; uniform float uA; void main(){ float e = 1.0-abs(vUv.y-0.5)*2.0; float b = band(e*vUv.x, 4.0); gl_FragColor = vec4(uC*(0.4+2.0*b)*b*(1.0-uA*uA), 1.0); }`, { uC: { value: C(color).multiplyScalar(1.6) } });
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false;
    const up = o.up ?? new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), d = new THREE.Vector3();
    this.timed(mesh, life, (k) => {
      m.uniforms.uA.value = 1 - k;
      for (let i = 0; i < N - 1; i++) pts[i].copy(pts[i + 1]);
      pts[N - 1].copy(get());
      for (let i = 0; i < N; i++) {
        d.copy(pts[Math.min(N - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]);
        side.crossVectors(d, up).normalize().multiplyScalar(width * 0.5 * (i / (N - 1)));
        if (!isFinite(side.x)) side.set(0, width * 0.5, 0);
        pos.set([pts[i].x + side.x, pts[i].y + side.y + width * 0.15, pts[i].z + side.z, pts[i].x - side.x, pts[i].y - side.y - width * 0.15, pts[i].z - side.z], i * 6);
      }
      geo.attributes.position.needsUpdate = true;
    });
    return mesh;
  }

  // ------------------------------------------------------------ physical debris & solid summons
  shards(at: THREE.Vector3, n: number, color: number, speed: number, life = 1.6, o: { kind?: 'tetra' | 'box' | 'crystal' | 'petal'; emissive?: number; size?: number; up?: number; dir?: THREE.Vector3 } = {}) {
    const geo = o.kind === 'box' ? new THREE.BoxGeometry(0.3, 0.3, 0.3) : o.kind === 'crystal' ? new THREE.OctahedronGeometry(0.22, 0) : o.kind === 'petal' ? new THREE.PlaneGeometry(0.22, 0.14) : new THREE.TetrahedronGeometry(0.25, 0);
    const mat = new THREE.MeshStandardMaterial({ color, emissive: o.emissive ?? 0, emissiveIntensity: o.emissive ? 1.2 : 0, flatShading: true, roughness: 0.6, side: THREE.DoubleSide });
    const group = new THREE.Group(); const list: Shard[] = [];
    for (let i = 0; i < Math.min(n, 60); i++) {
      const m = new THREE.Mesh(geo, mat); m.position.copy(at); m.scale.setScalar((o.size ?? 1) * (0.5 + Math.random() * 1.2)); m.castShadow = true;
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
      const v = new THREE.Vector3(Math.cos(a) * s, (o.up ?? 0.8) * s * (0.5 + Math.random()), Math.sin(a) * s);
      if (o.dir) v.addScaledVector(o.dir, speed * 0.7);
      list.push({ m, v, w: new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12), ground: false }); group.add(m);
    }
    this.timed(group, life, (k, dt) => {
      for (const s of list) {
        if (!s.ground) { s.v.y -= (o.kind === 'petal' ? 4 : 20) * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt; s.m.rotation.z += s.w.z * dt; if (s.m.position.y < 0.08) { s.m.position.y = 0.08; if (Math.abs(s.v.y) > 3) { s.v.y *= -0.3; s.v.x *= 0.5; s.v.z *= 0.5; } else s.ground = true; } }
        if (k < 0.25) s.m.scale.multiplyScalar(0.94);
      }
    });
    return group;
  }
  /** solid emissive summoned prop (giant fist, palm, meteor, blade, staff...) built from boxes or a supplied geometry. */
  solid(build: (mat: THREE.MeshStandardMaterial, glow: THREE.MeshBasicMaterial) => THREE.Object3D, color: number, glowCol: number, life: number, upd: (o: THREE.Object3D, a: number, dt: number) => void, emissive = 0.4) {
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: emissive, flatShading: true, roughness: 0.55, metalness: 0.15 });
    const glow = new THREE.MeshBasicMaterial({ color: C(glowCol).multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const o = build(mat, glow);
    o.traverse(c => { const m = c as THREE.Mesh; if (m.isMesh && m.material === mat) m.castShadow = true; });
    this.timed(o, life, (k, dt) => upd(o, 1 - k, dt));
    return o;
  }
  /** segmented serpent/dragon: N plates following path(s, a) where s∈[0,1] along body, a = life progress. */
  serpent(path: (s: number, a: number) => THREE.Vector3, color: number, glowCol: number, life: number, o: { n?: number; size?: number; horns?: boolean; fin?: boolean } = {}) {
    const n = o.n ?? 28, size = o.size ?? 1;
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, flatShading: true, roughness: 0.4 });
    const glow = new THREE.MeshBasicMaterial({ color: C(glowCol).multiplyScalar(2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const segs: THREE.Object3D[] = [];
    for (let i = 0; i < n; i++) {
      const s = new THREE.Group(), w = size * (i === 0 ? 1.3 : 1.1 - (i / n) * 0.8);
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(w * 0.6, 0), mat); body.scale.set(1, 0.8, 1.5); s.add(body);
      if (o.fin && i % 2 === 0) { const fin = new THREE.Mesh(new THREE.ConeGeometry(w * 0.22, w * 0.9, 4), glow); fin.position.y = w * 0.55; s.add(fin); }
      if (i === 0) {
        const jaw = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, w * 0.3, w * 1.4), mat); jaw.position.set(0, -w * 0.3, w * 0.9); s.add(jaw);
        const eyeL = new THREE.Mesh(new THREE.BoxGeometry(w * 0.2, w * 0.12, w * 0.12), glow); eyeL.position.set(w * 0.35, w * 0.2, w * 0.6); s.add(eyeL);
        const eyeR = eyeL.clone(); eyeR.position.x = -w * 0.35; s.add(eyeR);
        if (o.horns) for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(w * 0.14, w * 1.4, 4), mat); h.position.set(sx * w * 0.35, w * 0.6, -w * 0.4); h.rotation.x = -0.9; s.add(h); }
      }
      group.add(s); segs.push(s);
    }
    const look = new THREE.Vector3();
    this.timed(group, life, (k) => {
      const a = 1 - k;
      for (let i = 0; i < n; i++) {
        const s = i / (n - 1), p = path(s, a), q = path(Math.max(0, s - 0.02), a);
        segs[i].position.copy(p); look.copy(p).sub(q);
        if (i === 0) look.copy(path(0.0, a)).sub(path(0.03, a));
        if (look.lengthSq() > 1e-6) segs[i].lookAt(p.clone().add(look));
        segs[i].scale.setScalar(Math.min(1, k * 5));
      }
    });
    return group;
  }
  /** translucent glowing replica of a fighter (avatars, clones, afterimages) that keeps its pose. */
  replica(p: Player, color: number, life: number, o: { scale?: number; opacity?: number; solid?: boolean; upd?: (r: THREE.Object3D, a: number, dt: number) => void } = {}) {
    p.root.updateMatrixWorld(true);
    const r = p.root.clone(true);
    const mat = o.solid
      ? new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, flatShading: true, roughness: 0.5 })
      : this.mat(`uniform vec3 uC; varying vec3 vN; varying vec3 vV; varying vec3 vW; uniform float uA; uniform float uOp; uniform float uT;
          void main(){ float f = pow(1.0-abs(dot(vN,vV)),1.4); float scan = step(0.5, fract(vW.y*6.0 - uT*2.0)); float b = band(f*0.8+scan*0.25, 4.0);
            gl_FragColor = vec4(uC*(0.3+2.0*b)*uOp*(1.0-smoothstep(0.8,1.0,uA)), 1.0); }`, { uC: { value: C(color).multiplyScalar(1.4) }, uOp: { value: o.opacity ?? 0.9 } });
    const kill: THREE.Object3D[] = [];
    r.traverse(c => { if (c.userData.noGhost) kill.push(c); const m = c as THREE.Mesh; if (m.isMesh || (c as THREE.Line).isLine) { (m as THREE.Mesh).material = mat; m.castShadow = !!o.solid; } });
    kill.forEach(c => c.parent?.remove(c));
    r.position.copy(p.root.position); r.quaternion.copy(p.root.quaternion); r.scale.setScalar(o.scale ?? 1);
    this.timed(r, life, (k, dt) => { if (!o.solid) (mat as THREE.ShaderMaterial).uniforms.uA.value = 1 - k; o.upd?.(r, 1 - k, dt); }, 0, true);
    return r;
  }

  // ------------------------------------------------------------ composite helpers
  /** generic but parameterised impact: core flash + shell + ground ring + sparks + light + post shock. */
  impact(at: THREE.Vector3, c1: number, c2: number, power = 1) {
    const g = this.g;
    this.shock(at, 2.2 * power, c1, 0.35);
    this.shock(at.clone().setY(0.08), 4.5 * power, c2, 0.6, { ground: true });
    this.particles({ at, n: 60 * power | 0, speed: 14 * power, life: 0.55, colors: [0xffffff, c1], size: 0.12, drag: 3 });
    g.fx.light(at, c1, 18 * power, 0.3, 10 + 6 * power);
    g.post.shockAt(at, 0.6 * power, 1.2, 0.5);
    g.shake(0.4 * power);
  }
  /** ground crater with scar, debris and rising dust, routed through the arena's terrain hooks. */
  crater(at: THREE.Vector3, r: number, scar: number, heat?: number) {
    const g = this.g, arena = g.combatArena, prev = arena?.dentHeat ?? null;
    if (arena && heat !== undefined) arena.dentHeat = heat;
    try { g.world.deform(at.x, at.z, r, Math.min(1.2, r * 0.25), 2.2, 'dent'); }
    finally { if (arena && heat !== undefined) arena.dentHeat = prev; }
    g.world.deform(at.x, at.z, r * 2.4, 0.35, 1.2, 'ring');
    g.world.tint(at.x, at.z, r, scar, 1, 0.025);
    g.world.blast(at, r * 2, r * 3);
    g.fx.debris(at.clone().setY(.2), Math.min(this.g.post.cinematic ? 19 : 8, 6 + r * 3 | 0), 0x6b5a48);
    if (this.g.post.cinematic) g.fx.smoke(at.clone().setY(.3), 4, 0xb8a890, 1.6, r * .32);
  }
}

// ------------------------------------------------------------ glyph painter
function drawGlyph(pattern: Pattern, color: number) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d')!, col = new THREE.Color(color);
  const css = (k = 1, a = 1) => `rgba(${Math.min(255, col.r * 255 * k) | 0},${Math.min(255, col.g * 255 * k) | 0},${Math.min(255, col.b * 255 * k) | 0},${a})`;
  x.imageSmoothingEnabled = false; x.translate(S / 2, S / 2);
  x.strokeStyle = css(1.2); x.fillStyle = css(1.2); x.lineWidth = 2;
  const ring = (r: number, w = 2) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.stroke(); };
  const poly = (n: number, r: number, rot = 0, skip = 1) => { x.beginPath(); for (let i = 0; i <= n; i++) { const a = rot + (i * skip / n) * Math.PI * 2; const px = Math.cos(a) * r, py = Math.sin(a) * r; if (i) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke(); };
  ring(60, 3); ring(54, 1);
  const ticks = (n: number, r0: number, r1: number) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; x.beginPath(); x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); x.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); x.stroke(); } };
  switch (pattern) {
    case 'hex': poly(6, 50); poly(6, 50, Math.PI / 6); ring(30); poly(3, 30, -Math.PI / 2); poly(3, 30, Math.PI / 2); break;
    case 'rune': ticks(24, 46, 54); ring(40); for (let i = 0; i < 8; i++) { x.save(); x.rotate(i / 8 * Math.PI * 2); x.fillRect(-3, -38, 6, 8); x.fillRect(-1, -30, 2, 6); x.restore(); } poly(8, 26, 0, 3); break;
    case 'star': poly(5, 50, -Math.PI / 2, 2); ring(22); ticks(40, 56, 60); break;
    case 'grid': for (let i = -48; i <= 48; i += 12) { x.beginPath(); x.moveTo(i, -50); x.lineTo(i, 50); x.moveTo(-50, i); x.lineTo(50, i); x.stroke(); } ring(36, 3); break;
    case 'petal': for (let i = 0; i < 8; i++) { x.save(); x.rotate(i / 8 * Math.PI * 2); x.beginPath(); x.ellipse(0, -30, 9, 22, 0, 0, Math.PI * 2); x.stroke(); x.restore(); } ring(12); break;
    case 'flame': for (let i = 0; i < 12; i++) { x.save(); x.rotate(i / 12 * Math.PI * 2); x.beginPath(); x.moveTo(-6, -40); x.quadraticCurveTo(0, -60, 6, -40); x.stroke(); x.restore(); } ring(30); poly(3, 28, -Math.PI / 2); break;
    case 'void': for (let r = 10; r < 54; r += 8) { x.beginPath(); x.arc(0, 0, r, r * 0.1, r * 0.1 + Math.PI * 1.3); x.stroke(); } break;
    case 'wave': for (let k = 0; k < 3; k++) { x.beginPath(); for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2, r = 30 + k * 8 + Math.sin(t * 6 + k) * 4; const px = Math.cos(t) * r, py = Math.sin(t) * r; if (a) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke(); } break;
    case 'cut': for (let i = 0; i < 9; i++) { x.save(); x.rotate(i * 0.71); x.beginPath(); x.moveTo(-56, (i % 3 - 1) * 10); x.lineTo(56, (i % 3 - 1) * 10); x.stroke(); x.restore(); } break;
    case 'circuit': for (let i = 0; i < 16; i++) { x.save(); x.rotate(i / 16 * Math.PI * 2); x.beginPath(); x.moveTo(0, -18); x.lineTo(0, -34); x.lineTo(8, -42); x.lineTo(8, -50); x.stroke(); x.fillRect(6, -52, 4, 4); x.restore(); } ring(16, 3); break;
    case 'moon': x.beginPath(); x.arc(0, 0, 34, 0, Math.PI * 2); x.stroke(); x.fillStyle = css(1.2, 0.8); x.beginPath(); x.arc(0, 0, 30, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(12, -6, 28, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over'; ticks(12, 44, 54); break;
    case 'tree': x.beginPath(); x.moveTo(0, 50); x.lineTo(0, -10); x.stroke(); for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.33; x.beginPath(); x.moveTo(0, -6); x.lineTo(Math.cos(a) * 46, Math.sin(a) * 46 - 4); x.stroke(); x.fillRect(Math.cos(a) * 46 - 2, Math.sin(a) * 46 - 6, 4, 4); } for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(0, 30); x.lineTo((i - 2) * 16, 52); x.stroke(); } break;
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  // keep cached glyphs alive when a material is disposed
  (t as unknown as { dispose: () => void }).dispose = () => {};
  return t;
}
