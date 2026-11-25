import * as THREE from 'three';
import type { ArtVFX } from '../vfx';
import { GLSL_NOISE, PAL } from './shaders';

/**
 * Layered ground / sky VFX for Madora's R. Each function is one *role* in the shot list:
 *   mangekyo   — the eye-seal at his feet (cast / "kết ấn")
 *   pillar     — chakra column that tears the sky open (summon)
 *   fissure    — radial earth cracks at an impact (hit)
 *   rift       — a single long scar along the blade's line (slash)
 *   chunks     — real tumbling slabs of earth (physics: gravity, bounce, friction, settle)
 */
const hdr = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const FLAT = (w = 2, h = 2) => { const g = new THREE.PlaneGeometry(w, h); g.rotateX(-Math.PI / 2); return g; };
const GV = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const mk = (fs: string, u: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: GV, fragmentShader: GLSL_NOISE + fs, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });

/** Mangekyō + Rinnegan seal: nested counter-rotating rings, runic belt and a three-bladed pinwheel, pixel-snapped. */
export function mangekyo(vfx: ArtVFX, at: THREE.Vector3, r: number, life: number, time: THREE.IUniform<number>, c1 = PAL.cyan, c2 = PAL.lilac) {
  const m = mk(`uniform float uTime,uA,uSpin; uniform vec3 uC1,uC2; varying vec2 vUv;
    void main(){
      vec2 p=(floor(vUv*144.)/144.-.5)*2.0; float r=length(p); if(r>1.0) discard; float th=atan(p.y,p.x); float T=6.2832;
      float line=0.0, fill=0.0;
      line += step(.955,r) + step(.885,r)*step(r,.9);
      line += step(.79,r)*step(r,.85)*step(.5,fract((th-uSpin*.6)*28./T));            // runic belt (turns the other way)
      for(int i=0;i<4;i++){ float ri=.34+float(i)*.12; float dir=mod(float(i),2.0)<.5?1.0:-1.0;
        float rg=step(abs(r-ri),.011); float dash=step(.3,fract((th+uSpin*dir*.7)*(5.0+float(i)*3.0)/T)); line+=rg*dash; }
      float w=sin(3.0*(th-r*3.4)-uSpin*2.2);                                              // three-bladed pinwheel (Eternal Mangekyō)
      float inner=step(.075,r)*step(r,.3);
      fill += step(.12,w)*inner; line += step(abs(w-.12),.09)*inner*.9;
      line += step(abs(r-.06),.012) + step(r,.028);
      float tri = step(.85, fract((th+uSpin*.2)*3.0/T*2.0))*step(.6,r)*step(r,.78)*.5;   // wide teeth between rinnegan rings
      float base = band((1.0-r)*.55 + .1, 3.0)*.35;
      vec3 col = line*uC1*2.4 + (fill*.75+tri)*uC2*1.3 + base*uC2*.5;
      gl_FragColor = vec4(col*uA, 1.0); }`,
  { uTime: time, uA: { value: 0 }, uSpin: { value: 0 }, uC1: { value: hdr(c1) }, uC2: { value: hdr(c2) } });
  const mesh = new THREE.Mesh(FLAT(), m); mesh.position.copy(at); mesh.position.y = Math.max(0.1, at.y + 0.1); mesh.frustumCulled = false;
  vfx.attach(mesh, life, (k) => {
    const e = (1 - k) * life, grow = Math.min(1, e / 0.45), out = Math.min(1, k * life / 0.6);
    const s = r * (1 - Math.pow(1 - grow, 4)) * (1 + Math.sin(e * 7) * 0.012);
    mesh.scale.set(Math.max(0.01, s), 1, Math.max(0.01, s));
    m.uniforms.uSpin.value = e * 1.4 + (1 - grow) * 6; m.uniforms.uA.value = Math.min(1, grow * 1.6) * out;
  });
  return mesh;
}

/** Chakra column: banded vertical flame streaks (outer lilac, inner cyan-white) that grows to full height. */
export function pillar(vfx: ArtVFX, at: THREE.Vector3, rad: number, h: number, life: number, time: THREE.IUniform<number>, c1 = PAL.cyan, c2 = PAL.lilac, delay = 0) {
  const grp = new THREE.Group(); grp.position.copy(at);
  const mats: THREE.ShaderMaterial[] = [];
  for (const [rk, col1, col2, spd, a] of [[1, c2, PAL.deep, 1.6, 0.7], [0.5, PAL.ice, c1, 2.6, 0.95]] as const) {
    const m = mk(`uniform float uTime,uA,uSpd; uniform vec3 uC1,uC2; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float y=vUv.y; float n=fbm(vec2(vUv.x*9.0, y*2.2-uTime*uSpd)); float n2=vn(vec2(vUv.x*24.0, y*8.0-uTime*uSpd*1.7));
        float rim=pow(1.0-abs(dot(normalize(vN),normalize(vV))),.5); float m=n*1.1+n2*.35+rim*.3-.66-y*.4; if(m<0.0) discard;
        float b=band(m*1.7,4.0); vec3 c=mix(uC2,uC1,b)*(1.0+(1.0-y)*1.4);
        gl_FragColor=vec4(c*smoothstep(1.0,.72,y)*uA,1.0); }`,
    { uTime: time, uA: { value: a }, uSpd: { value: spd }, uC1: { value: hdr(col1, 2.2) }, uC2: { value: hdr(col2, 1.1) } });
    const g = new THREE.CylinderGeometry(rad * rk * 0.7, rad * rk, h, 20, 1, true); g.translate(0, h / 2, 0);
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; grp.add(mesh); mats.push(m);
  }
  const baseRing = mk(`uniform float uA; varying vec2 vUv; void main(){ vec2 p=(vUv-.5)*2.0; float r=length(p); if(r>1.0) discard; float b=step(.82,r)+step(.5,r)*step(r,.56)*.7; gl_FragColor=vec4(vec3(.7,.95,1.4)*b*uA*2.0,1.0); }`, { uA: { value: 1 } });
  const ring = new THREE.Mesh(FLAT(), baseRing); ring.scale.set(rad * 2.2, 1, rad * 2.2); ring.position.y = 0.15; grp.add(ring);
  vfx.attach(grp, life, (k) => {
    const e = (1 - k) * life, up = 1 - Math.pow(1 - Math.min(1, e / 0.5), 3), out = Math.min(1, k * life / 0.7);
    grp.scale.set(1 - (1 - out) * 0.7, Math.max(0.01, up), 1 - (1 - out) * 0.7);
    for (const m of mats) m.uniforms.uA.value = (m === mats[0] ? 0.9 : 1) * out;
    baseRing.uniforms.uA.value = out;
  }, delay);
  return grp;
}

/** Radial earth cracks that crawl outward from an impact point, hottest at the tip of the crack. */
export function fissure(vfx: ArtVFX, at: THREE.Vector3, reach: number, life: number, hot = PAL.magma, edge = PAL.lava, branches = 11) {
  const m = mk(`uniform float uProg,uA,uSeed,uN; uniform vec3 uHot,uEdge; varying vec2 vUv;
    void main(){ vec2 p=(floor(vUv*176.)/176.-.5)*2.0; float r=length(p); if(r>1.0) discard; float th=atan(p.y,p.x)/6.2832;
      float warp=(fbm(vec2(r*5.0,uSeed))-.5)*1.0+sin(r*15.0+uSeed*3.0)*.07;
      float d=abs(fract(th*uN+warp)-.5); float width=mix(.052,.009,r);
      float c1=step(d,width)*step(r,uProg);
      float d2=abs(fract(th*uN*2.3+warp*1.7+3.0)-.5); float c2=step(d2,width*.8)*step(r,uProg*.64)*step(.22,r);
      float crack=max(c1,c2); float core=step(d,width*.3)*step(r,uProg)+step(d2,width*.3)*step(r,uProg*.64)*step(.22,r);
      float tip=step(abs(r-uProg),.022)*step(d,width*1.4);
      float glowSoft=band(max(0.0,1.0-d/(width*4.0))*step(r,uProg)*(1.0-r),3.0)*.18;
      vec3 col=crack*uEdge*1.05 + core*uHot*1.7 + tip*uHot*2.2 + glowSoft*uEdge;
      gl_FragColor=vec4(col*uA*(1.0-smoothstep(.82,1.0,r)),1.0); }`,
  { uProg: { value: 0 }, uA: { value: 1 }, uSeed: { value: Math.random() * 30 }, uN: { value: branches }, uHot: { value: hdr(hot) }, uEdge: { value: hdr(edge) } });
  const mesh = new THREE.Mesh(FLAT(), m); mesh.position.set(at.x, 0.09, at.z); mesh.scale.set(reach, 1, reach); mesh.frustumCulled = false;
  vfx.attach(mesh, life, (k) => {
    const e = (1 - k) * life; m.uniforms.uProg.value = 1 - Math.pow(1 - Math.min(1, e / (life * 0.28)), 3);
    m.uniforms.uA.value = Math.min(1, k * life / (life * 0.55));
  });
  return mesh;
}

/** One long jagged scar between two ground points (the cut line of the blade). */
export function rift(vfx: ArtVFX, from: THREE.Vector3, to: THREE.Vector3, width: number, life: number, hot = PAL.ice, edge = PAL.cyan) {
  const m = mk(`uniform float uProg,uA,uSeed; uniform vec3 uHot,uEdge; varying vec2 vUv;
    void main(){ float lat=(vUv.y-.5)*2.0; float s=vUv.x; float jag=(fbm(vec2(s*16.0,uSeed))-.5)*.55;
      float d=abs(lat-jag); float w=(1.0-s*.55)*.17*smoothstep(.0,.04,s)*smoothstep(1.0,.9,s+.0);
      float live=step(s,uProg); float core=step(d,w*.4)*live; float rim=step(d,w)*live; float soft=band(max(0.0,1.0-d/(w*4.5)),3.0)*.4*live;
      float tip=step(abs(s-uProg),.012)*step(d,w*2.0);
      vec3 col=rim*uEdge*1.4+core*uHot*2.4+soft*uEdge+tip*uHot*2.6;
      gl_FragColor=vec4(col*uA,1.0); }`,
  { uProg: { value: 0 }, uA: { value: 1 }, uSeed: { value: Math.random() * 30 }, uHot: { value: hdr(hot) }, uEdge: { value: hdr(edge) } });
  const len = from.distanceTo(to);
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, m); mesh.position.copy(from).lerp(to, 0.5); mesh.position.y = 0.1;
  mesh.rotation.y = Math.atan2(to.x - from.x, to.z - from.z) + Math.PI / 2; mesh.scale.set(len, 1, width); mesh.frustumCulled = false;
  vfx.attach(mesh, life, (k) => { const e = (1 - k) * life; m.uniforms.uProg.value = Math.min(1, e / (life * 0.14)); m.uniforms.uA.value = Math.min(1, k * life / (life * 0.6)); });
  return mesh;
}

/** Slabs of earth thrown by an impact: gravity, spin, bounce with energy loss, friction, sinking when settled. */
export function chunks(vfx: ArtVFX, at: THREE.Vector3, o: { n: number; speed: number; size: number; life: number; lava?: boolean; up?: number; dir?: THREE.Vector3; spread?: number }) {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const matA = new THREE.MeshStandardMaterial({ color: 0x3b2c3f, emissive: o.lava ? 0xff4a10 : PAL.indigo, emissiveIntensity: o.lava ? 1.4 : 0.5, flatShading: true, roughness: 0.8 });
  const items: { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; rest: boolean; s: number; floor: number }[] = [];
  for (let i = 0; i < o.n; i++) {
    const m = new THREE.Mesh(geo, matA); const s = o.size * (0.35 + Math.random() * Math.random() * 1.2);
    m.scale.set(s, s * (0.5 + Math.random() * 0.5), s * (0.7 + Math.random() * 0.5)); m.castShadow = true;
    const a = Math.random() * Math.PI * 2, sp = o.speed * (0.35 + Math.random() * 0.65);
    m.position.copy(at).add(new THREE.Vector3(Math.cos(a) * (o.spread ?? 1.5) * Math.random(), 0.2, Math.sin(a) * (o.spread ?? 1.5) * Math.random()));
    const v = new THREE.Vector3(Math.cos(a) * sp, sp * (o.up ?? 0.9) * (0.45 + Math.random() * 0.8), Math.sin(a) * sp);
    if (o.dir) v.addScaledVector(o.dir, sp * 0.5);
    items.push({ m, v, w: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), rest: false, s, floor: s * 0.4 }); g.add(m);
  }
  vfx.attach(g, o.life, (k, dt) => {
    const e = (1 - k) * o.life; matA.emissiveIntensity = (o.lava ? 1.4 : 0.5) * Math.max(0, 1 - e / 2.2);   // lava cools
    for (const it of items) {
      if (!it.rest) {
        it.v.y -= 24 * dt; it.m.position.addScaledVector(it.v, dt);
        it.m.rotation.x += it.w.x * dt; it.m.rotation.y += it.w.y * dt; it.m.rotation.z += it.w.z * dt;
        if (it.m.position.y < it.floor) {
          it.m.position.y = it.floor;
          if (Math.abs(it.v.y) > 3.5) { it.v.y *= -0.34; it.v.x *= 0.62; it.v.z *= 0.62; it.w.multiplyScalar(0.6); }
          else { it.v.set(0, 0, 0); it.w.set(0, 0, 0); it.rest = true; }
        }
      }
      if (k < 0.3) it.m.position.y -= dt * 0.9 * it.s;   // sink back into the ground
    }
  });
  return g;
}
