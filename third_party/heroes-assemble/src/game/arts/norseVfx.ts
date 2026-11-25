import * as THREE from 'three';
import type { ArtScene, Shot } from './director';

/**
 * Norse Combo VFX kit — custom GLSL for the stylised 3D pixel-art look (quantised UVs, banded ramps, HDR cores for the
 * bloom pass), CPU physics (instanced shard swarm, verlet chains), raymarched volumetric storm and camera rails.
 * Every object is registered through ArtVFX.timed → FX.addTimed, so abort / round reset / hitstop clean up for free.
 */
type V3 = THREE.Vector3;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const col = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
export const easeOut3 = (u: number) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);

export const GLSL = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
float band(float x, float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vn3(p); p=p*2.03+7.1; a*=.5; } return s; }
vec3 rainbow(float h){ h=floor(fract(h)*7.0)/7.0; return 0.5+0.5*cos(6.28318*(h+vec3(0.0,0.33,0.67))); }
`;
const VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const VS_SKY = `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const FRAG_HEAD = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; uniform float uT;\n`;

export function mat(s: ArtScene, fs: string, uniforms: Record<string, THREE.IUniform> = {}, o: { blend?: THREE.Blending; side?: THREE.Side; depthWrite?: boolean; vs?: string; head?: boolean } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: o.vs ?? VS, fragmentShader: (o.head === false ? 'uniform float uT;\n' : FRAG_HEAD) + GLSL + fs,
    uniforms: { uT: s.g.fx.timeU, ...uniforms }, transparent: true, depthWrite: o.depthWrite ?? false,
    blending: o.blend ?? THREE.AdditiveBlending, side: o.side ?? THREE.DoubleSide, fog: false,
  });
}
/** register an object; upd(a, dt) receives progress a∈[0,1] */
export function reg(s: ArtScene, obj: THREE.Object3D, life: number, upd: (a: number, dt: number) => void, delay = 0) {
  s.vfx.attach(obj, life, (k, dt) => upd(1 - k, dt), delay);
  return obj;
}
export const env = (a: number, life: number, fin: number, fout: number) => Math.min(1, (a * life) / fin, ((1 - a) * life) / fout);

// ======================================================================= sky
/** mode 0: Bắc Cực Quang (aurora curtains, stars). mode 1: Ragnarök night (black sun, ember clouds, Bifrost scar). */
export function skyDome(s: ArtScene, mode: 0 | 1, life: number, fin = 0.9, fout = 1.1) {
  const m = mat(s, `varying vec3 vD; uniform float uA, uMode;
    float stars(vec3 d){ vec2 sp=vec2(atan(d.z,d.x)*80.0, d.y*160.0); float h=h21(floor(sp)); return step(0.988,h)*(0.55+0.45*sin(uT*2.5+h*60.0)); }
    void main(){
      vec3 d=normalize(vD); float y=d.y; float u=atan(d.z,d.x); vec3 c;
      if(uMode<0.5){
        c = mix(vec3(0.03,0.07,0.14), vec3(0.0,0.01,0.05), smoothstep(-0.05,0.8,y));
        c += vec3(0.05,0.28,0.30)*pow(max(0.0,1.0-abs(y)*3.0),2.0);
        c += vec3(1.0)*stars(d)*smoothstep(0.02,0.3,y);
        float uq=floor(u*140.0)/140.0;
        for(int i=0;i<3;i++){ float fi=float(i);
          float w=sin(uq*(3.0+fi)+uT*(0.15+0.05*fi)+fbm(vec2(uq*2.0+fi*4.0,uT*0.07))*4.0);
          float yc=0.30+0.12*fi+0.10*w; float yq=floor(y*70.0)/70.0;
          float curtain=exp(-pow((yq-yc)*(5.5-fi),2.0)*2.0);
          float rays=0.45+0.55*fbm(vec2(uq*70.0, uT*0.25+fi*3.0));
          float vert=smoothstep(0.0,0.4,y)*(1.0-smoothstep(0.6,0.95,y));
          float I=band(curtain*rays*vert*1.3,5.0);
          vec3 ac=mix(vec3(0.15,1.0,0.55), vec3(0.55,0.25,1.0), clamp((yq-0.2)*2.2+fi*0.2,0.0,1.0));
          c += ac*I*1.25; }
      } else {
        c = mix(vec3(0.30,0.03,0.02), vec3(0.015,0.0,0.03), smoothstep(-0.05,0.65,y));
        vec2 uv=d.xz/max(0.1,y+0.22); vec2 q=floor(uv*18.0)/18.0;
        float cl=fbm(q*1.2+vec2(uT*0.03,0.0)); float m=smoothstep(0.45,0.7,cl)*smoothstep(0.0,0.2,y);
        float sh=floor(clamp((cl-0.45)*3.5,0.0,1.0)*3.0)/3.0;
        c=mix(c, mix(vec3(0.05,0.0,0.02), vec3(1.0,0.28,0.05), sh*sh), m*0.9);
        vec3 sd=normalize(vec3(0.25,0.5,-0.82)); float sdot=dot(d,sd);
        c += vec3(1.0,0.35,0.1)*pow(max(0.0,sdot),48.0)*1.3; c=mix(c,vec3(0.0),step(0.9975,sdot));
        c += vec3(1.0,0.55,0.2)*step(0.9975,sdot)*step(sdot,0.9987)*2.4;
        vec3 bn=normalize(vec3(0.2,0.1,1.0)); float arc=1.0-smoothstep(0.0,0.05,abs(dot(d,bn)));
        c += rainbow(u*1.5+uT*0.1)*arc*(0.6+0.8*step(0.5,fbm(vec2(u*30.0,uT))))*smoothstep(-0.2,0.1,y);
        c += vec3(1.0)*stars(d)*0.5*smoothstep(0.2,0.6,y);
      }
      gl_FragColor=vec4(c,uA);
      #include <colorspace_fragment>
    }`, { uA: { value: 0 }, uMode: { value: mode } }, { blend: THREE.NormalBlending, side: THREE.BackSide, vs: VS_SKY, head: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), m);
  dome.renderOrder = -9; dome.frustumCulled = false;
  return reg(s, dome, life, (a) => { m.uniforms.uA.value = env(a, life, fin, fout); dome.position.copy(s.g.camera.position); });
}

// ======================================================================= volumetric storm
export interface CloudCtl { c: V3; r: number; e: number; spin: number }
/** Raymarched fbm cloud in a sphere. e = absorbed energy (0..1) lights the core and shifts colours to electric white-blue. */
export function stormCloud(s: ArtScene, ctl: CloudCtl, life: number, c1 = 0x2a3558, c2 = 0x8fd8ff) {
  const m = mat(s, `uniform vec3 uCen; uniform float uR, uE, uSpin; uniform vec3 uC1, uC2;
    void main(){
      vec3 ro=cameraPosition; vec3 rd=normalize(vW-ro); vec3 oc=ro-uCen; float b=dot(oc,rd); float cc=dot(oc,oc)-uR*uR; float h=b*b-cc;
      if(h<0.0) discard; h=sqrt(h); float t0=max(0.0,-b-h), t1=-b+h; if(t1<0.0) discard;
      float dt=(t1-t0)/14.0; float jit=h21(floor(gl_FragCoord.xy/3.0))*dt; vec3 acc=vec3(0.0); float tr=1.0;
      for(int i=0;i<14;i++){
        vec3 p=ro+rd*(t0+jit+dt*float(i)); vec3 lp=(p-uCen)/uR; float rr=length(lp); if(rr>1.0) continue;
        float ang=uSpin*(1.0-rr)*3.0+uT*0.6; float cs=cos(ang), sn=sin(ang); vec3 q=lp*3.0; q.xz=mat2(cs,-sn,sn,cs)*q.xz; q.y-=uT*0.4;
        float d=max(fbm3(q)*1.35-0.36-rr*0.75,0.0)*2.4; if(d<=0.0) continue;
        float core=exp(-rr*3.0)*uE;
        vec3 c=mix(uC1,uC2,clamp(d*0.8+core*1.2,0.0,1.0)); c+=uC2*core*2.0+vec3(1.0)*core*core*1.6;
        c*=0.55+0.9*smoothstep(-0.2,0.8,lp.y);
        float a=1.0-exp(-d*dt*0.9); acc+=c*a*tr; tr*=1.0-a; if(tr<0.03) break;
      }
      float al=1.0-tr; al=floor(al*6.0+0.5)/6.0; if(al<0.01) discard;
      gl_FragColor=vec4(acc/max(al,0.001),al);
    }`, { uCen: { value: ctl.c.clone() }, uR: { value: 1 }, uE: { value: 0 }, uSpin: { value: 0 }, uC1: { value: col(c1) }, uC2: { value: col(c2, 1.5) } }, { blend: THREE.NormalBlending });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), m); mesh.frustumCulled = false;
  return reg(s, mesh, life, () => {
    m.uniforms.uCen.value.copy(ctl.c); m.uniforms.uR.value = Math.max(0.01, ctl.r); m.uniforms.uE.value = ctl.e; m.uniforms.uSpin.value = ctl.spin;
    mesh.position.copy(ctl.c); mesh.scale.setScalar(Math.max(0.01, ctl.r * 1.04)); mesh.visible = ctl.r > 0.05;
  });
}

// ======================================================================= shard physics
/** Instanced tetra shards with gravity, ground bounce, spin and optional homing (CPU physics). */
export function shards(s: ArtScene, at: V3, n: number, o: { c1: number; c2: number; speed?: number; up?: number; size?: number; life?: number; box?: V3; radial?: boolean; homing?: () => V3 | null; bounce?: number; emissive?: number; gravity?: number; dir?: V3 }) {
  n = Math.min(n, 480); const life = o.life ?? 2.4, sp = o.speed ?? 9, g = o.gravity ?? 24, bounce = o.bounce ?? 0.38;
  const geo = new THREE.TetrahedronGeometry(1, 0);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: col(o.c1), emissiveIntensity: o.emissive ?? 0.7, flatShading: true, roughness: 0.25, metalness: 0.35 });
  const im = new THREE.InstancedMesh(geo, m, n); im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const P = new Float32Array(n * 3), Vl = new Float32Array(n * 3), R = new Float32Array(n * 3), W = new Float32Array(n * 3), S = new Float32Array(n), L = new Float32Array(n);
  const c1 = col(o.c1, 1.6), c2 = col(o.c2, 1.2), tmp = new THREE.Color(), box = o.box ?? V(0.6, 0.6, 0.6), d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    P[i * 3] = at.x + rnd(-box.x, box.x); P[i * 3 + 1] = at.y + rnd(-box.y, box.y); P[i * 3 + 2] = at.z + rnd(-box.z, box.z);
    if (o.radial === false && o.dir) d.copy(o.dir).add(V(rnd(-0.4, 0.4), rnd(-0.2, 0.4), rnd(-0.4, 0.4))).normalize();
    else d.set(P[i * 3] - at.x + rnd(-0.3, 0.3), P[i * 3 + 1] - at.y + rnd(-0.1, 0.5), P[i * 3 + 2] - at.z + rnd(-0.3, 0.3)).normalize();
    const v = sp * rnd(0.35, 1); Vl[i * 3] = d.x * v; Vl[i * 3 + 1] = d.y * v + (o.up ?? 4) * rnd(0.3, 1); Vl[i * 3 + 2] = d.z * v;
    W[i * 3] = rnd(-9, 9); W[i * 3 + 1] = rnd(-9, 9); W[i * 3 + 2] = rnd(-9, 9); R[i * 3] = rnd(0, 6); R[i * 3 + 1] = rnd(0, 6);
    S[i] = (o.size ?? 0.22) * rnd(0.45, 1.5); L[i] = life * rnd(0.6, 1);
    im.setColorAt(i, tmp.copy(c1).lerp(c2, Math.random()));
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  let t = 0;
  return reg(s, im, life, (_a, dt) => {
    t += dt; const h = Math.min(dt, 1 / 30), home = o.homing?.() ?? null;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      if (home) { d.set(home.x - P[k], home.y - P[k + 1], home.z - P[k + 2]); const l = d.length() + 0.01; const f = 38 / (l + 2); Vl[k] += d.x / l * f * h; Vl[k + 1] += d.y / l * f * h; Vl[k + 2] += d.z / l * f * h; Vl[k] *= 1 - 1.5 * h; Vl[k + 1] *= 1 - 1.5 * h; Vl[k + 2] *= 1 - 1.5 * h; }
      else Vl[k + 1] -= g * h;
      P[k] += Vl[k] * h; P[k + 1] += Vl[k + 1] * h; P[k + 2] += Vl[k + 2] * h;
      if (P[k + 1] < 0.08 && !home) { P[k + 1] = 0.08; Vl[k + 1] = Math.abs(Vl[k + 1]) * bounce; Vl[k] *= 0.8; Vl[k + 2] *= 0.8; W[k] *= 0.7; W[k + 1] *= 0.7; W[k + 2] *= 0.7; }
      R[k] += W[k] * h; R[k + 1] += W[k + 1] * h; R[k + 2] += W[k + 2] * h;
      const f = t > L[i] * 0.72 ? clamp((L[i] - t) / (L[i] * 0.28), 0, 1) : 1;
      ps.set(P[k], P[k + 1], P[k + 2]); q.setFromEuler(e.set(R[k], R[k + 1], R[k + 2])); sc.setScalar(S[i] * f);
      im.setMatrixAt(i, m4.compose(ps, q, sc));
    }
    im.instanceMatrix.needsUpdate = true;
  });
}

// ======================================================================= mirror cage (Loki)
export interface CageCtl {
  group: THREE.Group; center: V3; faces: number; r: number; h: number; build: number; shattered: boolean;
  energize(i: number, a?: number): void; flashAll(a?: number): void; shatter(emerald?: number): void; facePoint(i: number): V3; faceNormal(i: number): V3;
}
export function mirrorCage(s: ArtScene, at: V3, o: { r: number; h: number; faces?: number; life: number; c1?: number; c2?: number; hot?: number }): CageCtl {
  const n = o.faces ?? 8, c1 = col(o.c1 ?? 0x2ef296, 1.4), c2 = col(o.c2 ?? 0x04301c), hot = col(o.hot ?? 0x9ffcff, 1.6);
  const group = new THREE.Group(); group.position.copy(at);
  const fs = `uniform vec3 uC1,uC2,uHot; uniform float uB,uE,uSeed;
    void main(){ vec2 q=floor(vUv*vec2(16.0,24.0))/vec2(16.0,24.0); float nz=fbm(q*4.0+uSeed*10.0);
      if(nz>uB*1.25) discard;
      vec2 e=abs(vUv-0.5)*2.0; float edge=smoothstep(0.86,1.0,max(e.x,e.y)); float grow=smoothstep(uB*1.25-0.12,uB*1.25,nz);
      float streak=step(0.8,fract((q.x*0.8+q.y*1.6)*3.0+uSeed-uT*0.15));
      float fres=pow(1.0-abs(dot(vN,vV)),2.0);
      float facet=band(h21(floor(q*vec2(3.0,5.0)+uSeed))*0.6+fres*0.5,4.0);
      vec3 c=mix(uC2,uC1,facet)+streak*0.35*uC1+edge*uHot*1.4+uE*uHot*(0.5+0.5*step(0.5,fract(q.y*8.0-uT*6.0)))+grow*uHot*2.0;
      float a=0.07+0.26*facet+edge*0.9+streak*0.25+uE*0.9;
      gl_FragColor=vec4(c*a*1.5,1.0); }`;
  const panels: { m: THREE.Mesh; u: Record<string, THREE.IUniform>; dir: V3; p0: V3; e: number }[] = [];
  const mk = (geo: THREE.BufferGeometry, p0: V3, dir: V3, seed: number, look: V3 | null) => {
    const m = mat(s, fs, { uC1: { value: c1 }, uC2: { value: c2 }, uHot: { value: hot }, uB: { value: 0 }, uE: { value: 0 }, uSeed: { value: seed } });
    const mesh = new THREE.Mesh(geo, m); mesh.position.copy(p0); if (look) mesh.lookAt(look);
    group.add(mesh); panels.push({ m: mesh, u: m.uniforms, dir, p0, e: 0 });
  };
  const apothem = o.r * Math.cos(Math.PI / n), w = 2 * o.r * Math.sin(Math.PI / n) + 0.2;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * Math.PI * 2, dir = V(Math.cos(a), 0, Math.sin(a));
    mk(new THREE.PlaneGeometry(w, o.h, 1, 1), V(dir.x * apothem, o.h / 2, dir.z * apothem), dir, i * 1.7, V(0, o.h / 2, 0));
  }
  // faceted crown
  for (let i = 0; i < n; i++) {
    const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, top = V(0, o.h + o.r * 0.55, 0);
    const g = new THREE.BufferGeometry();
    const pts = [V(Math.cos(a0) * o.r, o.h, Math.sin(a0) * o.r), V(Math.cos(a1) * o.r, o.h, Math.sin(a1) * o.r), top];
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(p => [p.x, p.y, p.z]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
    const nrm = new THREE.Vector3().crossVectors(pts[1].clone().sub(pts[0]), pts[2].clone().sub(pts[0])).normalize();
    g.setAttribute('normal', new THREE.Float32BufferAttribute([...nrm.toArray(), ...nrm.toArray(), ...nrm.toArray()], 3));
    const mid = a0 + Math.PI / n; mk(g, V(0, 0, 0), V(Math.cos(mid), 0.6, Math.sin(mid)), 40 + i * 2.3, null);
  }
  const ctl: CageCtl = {
    group, center: at.clone(), faces: n, r: o.r, h: o.h, build: 0, shattered: false,
    energize: (i, a = 1) => { if (panels[i]) panels[i].e = Math.max(panels[i].e, a); },
    flashAll: (a = 1) => panels.forEach(p => { p.e = Math.max(p.e, a); }),
    facePoint: (i) => panels[i % n].m.position.clone().add(at),
    faceNormal: (i) => panels[i % n].dir.clone().negate(),
    shatter: (em = 1) => {
      if (ctl.shattered) return; ctl.shattered = true;
      panels.forEach((p, i) => {
        const c = p.m.position.clone().add(at).add(i < n ? V(0, 0, 0) : V(0, o.h, 0));
        shards(s, c, Math.round(26 * em), { c1: o.c1 ?? 0x2ef296, c2: 0xd8fff0, speed: 13, up: 6, size: 0.36, box: V(1.2, o.h * 0.35, 1.2), life: 2.6 });
        p.m.visible = false;
      });
    },
  };
  reg(s, group, o.life, (_a, dt) => {
    panels.forEach((p, i) => {
      const bi = clamp(ctl.build * 1.7 - i * 0.07, 0, 1), eo = easeOut3(bi);
      p.e *= Math.exp(-dt * 2.4);
      p.u.uB.value = bi; p.u.uE.value = p.e;
      if (i < n) { p.m.position.copy(p.p0).addScaledVector(p.dir, (1 - eo) * 8); p.m.position.y += (1 - eo) * 2.5; }
      else p.m.position.set(0, (1 - eo) * 5, 0);
      p.m.visible = !ctl.shattered && bi > 0.001;
    });
  });
  return ctl;
}

// ======================================================================= verlet chains (Seiðr)
export interface ChainState { tight: number; carve: number }
export function chains(s: ArtScene, o: { n: number; links?: number; from: (i: number) => V3; to: (i: number) => V3; life: number; c1: number; c2: number; state: ChainState }) {
  const L = o.links ?? 16, total = o.n * L;
  const geo = new THREE.TorusGeometry(0.17, 0.055, 4, 8);
  const m = new THREE.MeshBasicMaterial({ color: col(o.c1, 2), transparent: true, opacity: 0.92, depthWrite: false });
  const im = new THREE.InstancedMesh(geo, m, total); im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const P: V3[][] = [], Q: V3[][] = [];
  for (let i = 0; i < o.n; i++) { P.push(Array.from({ length: L }, (_, j) => o.from(i).clone().lerp(o.to(i), j / (L - 1)))); Q.push(P[i].map(p => p.clone())); }
  const c1 = col(o.c1, 1.9), c2 = col(o.c2, 2.4), m4 = new THREE.Matrix4(), dir = new THREE.Vector3(), u1 = new THREE.Vector3(), u2 = new THREE.Vector3(), mid = new THREE.Vector3(), sc = new THREE.Vector3(), up = V(0, 1, 0);
  return reg(s, im, o.life, (_a, dt) => {
    const h = Math.min(dt, 1 / 30), st = o.state;
    for (let i = 0; i < o.n; i++) {
      const p = P[i], q = Q[i], a = o.from(i), b = o.to(i);
      p[0].copy(a); p[L - 1].copy(b);
      const rest = a.distanceTo(b) / (L - 1) * lerp(1.4, 1.0, st.tight);
      for (let j = 1; j < L - 1; j++) {
        const t = p[j].clone(); p[j].addScaledVector(p[j].clone().sub(q[j]), 0.95); p[j].y -= 9 * h * h * (1 - st.tight * 0.85);
        p[j].x += Math.sin(s.t * 6 + i + j) * 0.002; q[j].copy(t);
      }
      for (let it = 0; it < 7; it++) for (let j = 0; j < L - 1; j++) {
        dir.copy(p[j + 1]).sub(p[j]); const d = dir.length() || 1e-4, diff = (d - rest) / d * 0.5;
        const fa = j === 0 ? 0 : 1, fb = j + 1 === L - 1 ? 0 : 1, tot = fa + fb || 1;
        p[j].addScaledVector(dir, diff * 2 * fa / tot); p[j + 1].addScaledVector(dir, -diff * 2 * fb / tot);
      }
      for (let j = 0; j < L - 1; j++) {
        dir.copy(p[j + 1]).sub(p[j]); const len = dir.length() || 1e-4; dir.divideScalar(len); mid.copy(p[j]).add(p[j + 1]).multiplyScalar(0.5);
        u1.crossVectors(dir, up); if (u1.lengthSq() < 1e-4) u1.set(1, 0, 0); u1.normalize(); u2.crossVectors(dir, u1);
        const nrm = j % 2 ? u2 : u1; m4.makeBasis(dir, new THREE.Vector3().crossVectors(nrm, dir), nrm); m4.setPosition(mid);
        sc.set(clamp(len / 0.3, 0.8, 2.4), 1, 1); m4.scale(sc);
        im.setMatrixAt(i * L + j, m4);
      }
      im.setMatrixAt(i * L + L - 1, m4.makeScale(0, 0, 0));
    }
    im.instanceMatrix.needsUpdate = true;
    m.color.copy(c1).lerp(c2, st.carve).multiplyScalar(1 + 0.25 * Math.sin(s.t * 14)); m.opacity = 0.7 + 0.3 * st.carve;
  });
}

// ======================================================================= Bifrost
const BIF = `uniform float uLen, uA, uMode, uHueA, uHueB; uniform float uCore;
  void main(){ float f=abs(dot(vN,vV)); float h=vUv.x*uHueA+vUv.y*uHueB-uT*0.9; vec3 c=rainbow(h);
    float lum=0.5+0.5*step(0.5,fract(h*7.0*2.0)); float core=pow(f,3.0);
    float e=smoothstep(0.0,0.08,uA)*(1.0-smoothstep(0.78,1.0,uA));
    c=mix(c,vec3(1.0),core*uCore); gl_FragColor=vec4(c*(0.7+2.0*core)*(0.35+0.65*f)*e*(0.8+0.4*lum),1.0); }`;
export function bifrostBeam(s: ArtScene, from: V3, to: V3, r: number, life: number, delay = 0) {
  const len = from.distanceTo(to), geo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true); geo.translate(0, 0.5, 0);
  const m = mat(s, BIF, { uLen: { value: len }, uA: { value: 0 }, uMode: { value: 0 }, uHueA: { value: 3 }, uHueB: { value: Math.max(1, len * 0.25) }, uCore: { value: 0.9 } });
  const mesh = new THREE.Mesh(geo, m); mesh.position.copy(from); mesh.quaternion.setFromUnitVectors(V(0, 1, 0), to.clone().sub(from).normalize());
  return reg(s, mesh, life, (a) => { m.uniforms.uA.value = a; const w = r * (1 + Math.sin(a * 70) * 0.05) * (a > 0.8 ? 1 - (a - 0.8) * 4 : 1); mesh.scale.set(Math.max(0.01, w), len * Math.min(1, a * life / 0.12), Math.max(0.01, w)); }, delay);
}
/** counter-rotating rainbow rings around a point — the Bifrost whirlpool */
export function bifrostVortex(s: ArtScene, at: V3, r: number, life: number, ctl: { spin: number } = { spin: 1 }) {
  const grp = new THREE.Group(); grp.position.copy(at);
  for (let i = 0; i < 4; i++) {
    const m = mat(s, BIF, { uLen: { value: 1 }, uA: { value: 0.5 }, uMode: { value: 1 }, uHueA: { value: 6 + i * 2 }, uHueB: { value: 0 }, uCore: { value: 0.3 } });
    const t = new THREE.Mesh(new THREE.TorusGeometry(r * (0.55 + i * 0.22), 0.34 + i * 0.1, 8, 64), m);
    t.rotation.set(Math.PI / 2 + (i - 1.5) * 0.45, 0, i * 0.8); grp.add(t);
  }
  return reg(s, grp, life, (a, dt) => {
    const e = env(a, life, 0.5, 0.8);
    grp.children.forEach((c, i) => { c.rotation.z += dt * ctl.spin * (i % 2 ? -1.6 : 1.3); c.scale.setScalar(Math.max(0.01, e)); });
  });
}

// ======================================================================= portals / water / abyss / singularity
export function portal(s: ArtScene, at: V3, facing: V3, r: number, life: number, c1 = 0x2ef296, c2 = 0x063c28, delay = 0) {
  const m = mat(s, `uniform vec3 uC1,uC2; uniform float uO;
    void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p); float ang=atan(p.y,p.x); if(r>uO) discard; float rr=r/max(uO,0.01);
      float sw=fbm(vec2(ang*2.0+rr*4.0-uT*2.2, rr*3.0)); float ring=smoothstep(0.76,0.86,rr)*(1.0-smoothstep(0.95,1.0,rr));
      float teeth=step(0.55,fract(ang*5.0/6.28318+uT*0.6));
      vec3 inner=mix(vec3(0.0,0.02,0.015),uC2*1.4,band(sw*(1.0-rr)*1.5,3.0))+uC1*step(0.97,h21(floor(vec2(ang*8.0,rr*10.0)+floor(uT*6.0))))*1.5;
      vec3 c=inner*step(rr,0.8)+uC1*ring*(1.8+teeth*1.2); float a=step(rr,0.8)*0.92+ring;
      gl_FragColor=vec4(c,min(a,1.0)); }`, { uC1: { value: col(c1, 1.7) }, uC2: { value: col(c2) }, uO: { value: 0 } }, { blend: THREE.NormalBlending });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.position.copy(at); mesh.lookAt(at.clone().add(facing));
  mesh.scale.setScalar(r);
  return reg(s, mesh, life, (a) => { m.uniforms.uO.value = easeOut3(a * life / 0.3) * (1 - clamp((a * life - (life - 0.3)) / 0.3, 0, 1)); }, delay);
}
/** Giếng Mimir — ground turned into black water: ripples, star/aurora reflections, rune rim. */
export function mimirWater(s: ArtScene, at: V3, r: number, life: number) {
  const m = mat(s, `uniform float uO;
    void main(){ vec2 p=(vUv-0.5)*2.0; float rr=length(p); if(rr>uO) discard; float rn=rr/max(uO,0.01);
      float rip=0.0; for(int i=0;i<3;i++){ float fi=float(i); vec2 c=vec2(sin(fi*2.1+uT*0.3),cos(fi*1.7))*0.35; rip+=sin(length(p-c)*34.0-uT*3.2+fi); }
      float rq=floor((rip/3.0*0.5+0.5)*4.0)/3.0;
      float refl=step(0.5,fbm(floor(vW.xz*3.0)/3.0*vec2(0.5,2.0)+vec2(0.0,uT*0.2)));
      vec3 c=mix(vec3(0.0,0.01,0.03),vec3(0.02,0.10,0.22),rq*0.6)+vec3(0.1,0.9,0.7)*refl*0.12*(1.0-rn)+vec3(1.0,0.9,0.5)*step(0.996,h21(floor(vW.xz*7.0+floor(uT*2.0))))*1.4;
      float rim=smoothstep(0.88,0.97,rn)*(1.0-smoothstep(0.985,1.0,rn)); c+=vec3(1.0,0.82,0.35)*rim*(1.5+step(0.5,fract(atan(p.y,p.x)*4.0/3.14159+uT)))*1.4;
      gl_FragColor=vec4(c,(0.9-0.25*rn)*smoothstep(0.0,0.06,1.0-rn)+rim); }`, { uO: { value: 0 } }, { blend: THREE.NormalBlending });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 64), m); mesh.rotation.x = -Math.PI / 2; mesh.position.copy(at).setY(0.09); mesh.renderOrder = 2;
  return reg(s, mesh, life, (a) => { m.uniforms.uO.value = easeOut3(a * life / 0.8) * (1 - clamp((a * life - (life - 0.7)) / 0.7, 0, 1)); });
}
/** Seiðr abyss: log-polar spiral tunnel on the ground with a black well centre */
export function abyss(s: ArtScene, at: V3, r: number, life: number, c1 = 0x2ef296, c2 = 0x1a0a40) {
  const m = mat(s, `uniform vec3 uC1,uC2; uniform float uO;
    void main(){ vec2 p=(vUv-0.5)*2.0; float rr0=length(p); float ang=atan(p.y,p.x); float rr=rr0/max(uO,0.01); if(rr>1.0) discard;
      float tun=fract(log(rr+0.03)*2.6-uT*0.8+ang/6.28318*3.0); float sp=band(tun,4.0); float n=fbm(vec2(ang*3.0+uT*0.4,rr*6.0));
      float body=step(0.3,n+rr*0.5)*smoothstep(0.02,0.35,rr); vec3 c=mix(vec3(0.0),mix(uC2,uC1,sp)*1.1,body);
      float rim=smoothstep(0.8,1.0,rr); c+=uC1*rim*(1.6+0.8*step(0.5,fbm(vec2(ang*10.0-uT*3.0,rr*4.0))))+vec3(0.8,0.2,0.2)*step(0.985,h21(floor(vec2(ang*30.0,rr*12.0)+floor(uT*4.0))))*rim;
      gl_FragColor=vec4(c,smoothstep(0.0,0.1,1.0-rr)*(0.96-0.1*rr)); }`, { uC1: { value: col(c1, 1.6) }, uC2: { value: col(c2, 1.2) }, uO: { value: 0 } }, { blend: THREE.NormalBlending });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 72), m); mesh.rotation.x = -Math.PI / 2; mesh.position.copy(at).setY(0.1); mesh.renderOrder = 3;
  return reg(s, mesh, life, (a) => { m.uniforms.uO.value = easeOut3(a * life / 0.7) * (1 - clamp((a * life - (life - 0.6)) / 0.6, 0, 1)); });
}
export interface SingCtl { c: V3; r: number; e: number }
/** Void singularity: black sphere, banded emerald/violet rim and spinning accretion disc, plus screen-space pinch warp. */
export function singularity(s: ArtScene, ctl: SingCtl, life: number, c1 = 0x2ef296, c2 = 0xa04cff) {
  const grp = new THREE.Group();
  const sphereM = mat(s, `uniform vec3 uC1,uC2; uniform float uE;
    void main(){ float f=pow(1.0-abs(dot(vN,vV)),2.2); vec2 q=floor(vUv*vec2(48.0,24.0))/vec2(48.0,24.0); float n=fbm(vec2(q.x*12.0-uT*1.5,q.y*8.0));
      float b=band(f*0.9+n*0.35,4.0); vec3 c=mix(uC2,uC1,b)*(0.4+2.6*b*f)*(0.6+uE); gl_FragColor=vec4(c*step(0.15,f+n*0.2),1.0-(1.0-f)*0.97); }`,
    { uC1: { value: col(c1, 1.8) }, uC2: { value: col(c2, 1.4) }, uE: { value: 0 } }, { blend: THREE.NormalBlending });
  const sph = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), sphereM); grp.add(sph);
  const discM = mat(s, `uniform vec3 uC1,uC2;
    void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p); float ang=atan(p.y,p.x); if(r<0.45||r>1.0) discard;
      float sw=fbm(vec2(ang*3.0+r*5.0-uT*3.0, r*4.0)); float b=band(sw*(1.2-r*0.5),4.0); vec3 c=mix(uC2,uC1,b)*(0.6+2.4*b)*(1.0-smoothstep(0.8,1.0,r));
      gl_FragColor=vec4(c,1.0); }`, { uC1: { value: col(c1, 1.8) }, uC2: { value: col(c2, 1.4) } });
  const disc = new THREE.Mesh(new THREE.RingGeometry(0.0, 1.0, 64, 1), discM); disc.rotation.x = -Math.PI / 2 + 0.35; grp.add(disc);
  return reg(s, grp, life, (_a, dt) => {
    grp.position.copy(ctl.c); sph.scale.setScalar(Math.max(0.01, ctl.r)); disc.scale.setScalar(Math.max(0.01, ctl.r * 2.8)); disc.rotation.z += dt * 2.2;
    sphereM.uniforms.uE.value = ctl.e; grp.visible = ctl.r > 0.05;
    if (ctl.r > 0.3) s.g.post.warpKey('norse-sing', ctl.c, 2, ctl.r * 3.2, clamp(0.45 + ctl.e * 0.4, 0, 0.9));
  });
}

// ======================================================================= camera rails
export interface Key { t: number; pos: V3 | (() => V3); look: V3 | (() => V3); fov?: number }
const ev = (v: V3 | (() => V3)) => (typeof v === 'function' ? v() : v);
function cr(p0: V3, p1: V3, p2: V3, p3: V3, u: number, out = V()) {
  const u2 = u * u, u3 = u2 * u;
  const f = (k: 'x' | 'y' | 'z') => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);
  return out.set(f('x'), f('y'), f('z'));
}
/** Catmull-Rom dolly through keyed (time, position, look-at, fov) points. Times are absolute scene time. */
export function rail(s: ArtScene, keys: Key[], blend = 0.12) {
  const seg = () => {
    const t = clamp(s.t, keys[0].t, keys[keys.length - 1].t); let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1].t) i++;
    return { i, u: clamp((t - keys[i].t) / Math.max(1e-4, keys[i + 1].t - keys[i].t), 0, 1) };
  };
  const sample = (pick: (k: Key) => V3 | (() => V3)) => {
    const { i, u } = seg(), g = (j: number) => ev(pick(keys[clamp(j, 0, keys.length - 1)]));
    return cr(g(i - 1), g(i), g(i + 1), g(i + 2), u);
  };
  const shot: Shot = {
    pos: () => sample(k => k.pos), look: () => sample(k => k.look), blend,
    get fov() { const { i, u } = seg(); return lerp(keys[i].fov ?? 50, keys[i + 1].fov ?? 50, u); },
  };
  s.cam(shot);
}

/** jagged lightning between two points */
export function arc(s: ArtScene, a: V3, b: V3, c = 0x7fd8ff, life = 0.3, w = 0.07, jag = 0.6) { s.g.fx.bolt(a, b, c, life, jag, w, false); }
