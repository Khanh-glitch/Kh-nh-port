import * as THREE from 'three';
import type { ArtScene } from './director';
import { put, drive, GOLD, NAVY, RED, WHITE } from './rallyStage';

/**
 * Act III props: the cloud deck the bomber tears through, the B-2 style flying wing and its ground
 * shadow, the gold "Super Device", and the thermonuclear detonation (fireball, shock shells, dust wall,
 * rolling toroidal mushroom cloud, ground fire, debris).
 */
const UP = new THREE.Vector3(0, 1, 0);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const hdr = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const ease = (u: number) => u * u * (3 - 2 * u);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const lit = (c: number, e = 0.25, m = 0.1, r = 0.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, flatShading: true, roughness: r, metalness: m });

const NOISE3 = /* glsl */`
float h31(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm3(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn3(p); p=p*2.03+7.1; a*=0.5; } return s; }
`;

// ------------------------------------------------------------------ cloud deck
export class CloudDeck {
  readonly mesh: THREE.Mesh; private mat: THREE.ShaderMaterial; private t = 0; private a = 0;
  constructor(s: ArtScene, C: THREE.Vector3, heading: THREE.Vector3, readonly y = 36) {
    const geo = new THREE.PlaneGeometry(300, 300); geo.rotateX(-Math.PI / 2);
    const d = V(heading.x, 0, heading.z).normalize();
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { uT: { value: 0 }, uA: { value: 0 }, uHead: { value: -9999 }, uO: { value: new THREE.Vector2(C.x - d.x * 200, C.z - d.z * 200) }, uD: { value: new THREE.Vector2(d.x, d.z) }, uC: { value: new THREE.Vector2(C.x, C.z) } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: NOISE3 + `uniform float uT,uA,uHead; uniform vec2 uO,uD,uC; varying vec3 vW;
        void main(){
          vec2 q = floor(vW.xz/3.0)*3.0; float n = fbm3(vec3(q*0.028, uT*0.03));
          float dens = smoothstep(0.40, 0.58, n);
          vec2 rel = vW.xz-uO; float s = dot(rel,uD); float dd = abs(rel.x*uD.y-rel.y*uD.x);
          float w = 6.0 + max(0.0,uHead-s)*0.06; float edge = dd + (n-0.5)*9.0;
          float hole = (s < uHead ? 1.0 : 0.0) * (1.0 - smoothstep(w*0.55, w, edge));
          float rim = (s < uHead ? 1.0 : 0.0) * smoothstep(w*0.45, w*0.7, edge) * (1.0 - smoothstep(w*0.7, w*1.05, edge));
          float shade = floor(clamp((n-0.4)*4.0,0.0,0.999)*3.0)/2.0;
          vec3 col = mix(vec3(0.46,0.5,0.62), vec3(0.92,0.9,0.95), shade);
          col = mix(col, vec3(1.6,1.5,1.3), rim*0.8);
          float fade = 1.0 - smoothstep(110.0, 145.0, length(vW.xz-uC));
          float a = dens*(1.0-hole)*fade*uA;
          if (a < 0.08) discard;
          gl_FragColor = vec4(col, 0.94);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.position.y = y; this.mesh.renderOrder = 2; this.mesh.frustumCulled = false;
    put(s, this.mesh, s.def.dur + 2, (_k, dt) => { this.t += dt; this.mat.uniforms.uT.value = this.t; });
  }
  tear(head: number) { this.mat.uniforms.uHead.value = head; }
  alpha(a: number) { this.mat.uniforms.uA.value = a; }
}

// ------------------------------------------------------------------ B-2 style flying wing
export function buildBomber() {
  const g = new THREE.Group();
  const pts: [number, number][] = [[0, 8], [12.5, -2.8], [9.8, -3.9], [8.2, -2.9], [5.6, -4.6], [3.6, -3.4], [0, -5.8]];
  const outline = [...pts, ...pts.slice(1, -1).reverse().map(([x, z]) => [-x, z] as [number, number])];
  const shape = new THREE.Shape(); outline.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  const hull = new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: false }); hull.rotateX(-Math.PI / 2); hull.translate(0, -0.4, 0);
  const body = new THREE.Mesh(hull, lit(0x66707f, 0.42, 0.2, 0.5)); body.castShadow = true; g.add(body);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.set(rx, ry, rz); g.add(me); return me; };
  const cockpit = add(new THREE.SphereGeometry(1, 10, 6), lit(0x1a2a44, 0.6, 0.3, 0.3), 0, 0.45, 3.6); cockpit.scale.set(1.15, 0.5, 2.1);
  add(new THREE.BoxGeometry(1.5, 0.28, 1.6), lit(0x14161c, 0.1), 2.2, 0.35, 0.2); add(new THREE.BoxGeometry(1.5, 0.28, 1.6), lit(0x14161c, 0.1), -2.2, 0.35, 0.2);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(5.2, 0.05, 0.42), lit([RED, WHITE, 0x2a58c8][i], 0.6), sx * 7.1, 0.41, -0.2 - i * 0.62, 0, sx * 0.2, 0);
    add(new THREE.BoxGeometry(1.0, 0.06, 1.0), new THREE.MeshBasicMaterial({ color: hdr(0xff8a3a, 1.8) }), sx * 2.3, 0.4, -4.1);
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(5.2, 0.04, 0.42), new THREE.MeshBasicMaterial({ color: hdr([RED, WHITE, 0x3a6aff][i], 1.1) }), sx * 7.1, -0.41, -0.2 - i * 0.62, 0, sx * 0.2, 0);
    add(new THREE.BoxGeometry(1.2, 0.3, 2.6), lit(0x2a2f3a, 0.3), sx * 3.6, -0.3, 0.2);
  }
  const bay = new THREE.Group(); g.add(bay);
  const bayGlow = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.04, 3.2), new THREE.MeshBasicMaterial({ color: hdr(GOLD, 2.2) })); bayGlow.position.set(0, -0.43, 0.6); bayGlow.visible = false; bay.add(bayGlow);
  const doors = [-1, 1].map(sx => { const piv = new THREE.Group(); piv.position.set(sx * 0.85, -0.4, 0.6); const d = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 3.2), lit(0x15171d, 0.1)); d.position.x = -sx * 0.43; piv.add(d); bay.add(piv); return { piv, sx }; });
  return { group: g, hull, bayGlow, doors };
}

// ------------------------------------------------------------------ the Super Device
export function buildBomb() {
  const g = new THREE.Group();
  const prof = [[0, -2.3], [0.28, -2.2], [0.62, -1.6], [0.9, -0.6], [0.95, 0.4], [0.8, 1.4], [0.5, 2.0], [0.22, 2.35], [0, 2.45]].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(prof, 10); geo.rotateX(Math.PI / 2);
  const gold = new THREE.MeshStandardMaterial({ color: 0xf5bd2e, emissive: 0x8a5a00, emissiveIntensity: 0.9, metalness: 0.55, roughness: 0.32, flatShading: true });
  const body = new THREE.Mesh(geo, gold); body.castShadow = true; g.add(body);
  const ring = (z: number, r: number, c: number, e = 0.6) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 4, 10), lit(c, e)); t.position.z = z; g.add(t); };
  ring(-0.25, 0.95, RED); ring(0.05, 0.97, WHITE, 0.8); ring(0.35, 0.96, NAVY, 0.4);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, st = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.05), new THREE.MeshBasicMaterial({ color: hdr(0xffffff, 1.4) })); st.position.set(Math.cos(a) * 0.985, Math.sin(a) * 0.985, 0.05); st.lookAt(st.position.clone().multiplyScalar(2)); g.add(st); }
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 1.0), lit(NAVY, 0.4)); f.position.set(0, 0.9, -1.85); const pv = new THREE.Group(); pv.rotation.z = i * Math.PI / 2; pv.add(f); g.add(pv); const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.5), lit(RED, 0.6)); tip.position.set(0, 1.4, -2.05); pv.add(tip); }
  // the golden swept tuft on the nose — presidential showmanship
  const tuftM = new THREE.MeshBasicMaterial({ color: hdr(0xffc84a, 1.5) });
  for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.34 - i * 0.05, 0.12, 0.5), tuftM); t.position.set(0.02 * i, 0.3 + i * 0.1, 2.15 - i * 0.12); t.rotation.x = -0.5 - i * 0.1; g.add(t); }
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), new THREE.MeshBasicMaterial({ color: hdr(0xffc060, 0.9), transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(1, 1, 1.9); g.add(halo);
  g.scale.setScalar(1.15);
  return g;
}

/** Everything the bomber does, driven by script time (so bullet-time and hitstop never desync it). */
export const DEVICE_FLIGHT = .85;
export class SkyAct {
  readonly clouds: CloudDeck; readonly plane = new THREE.Group(); readonly bomb: THREE.Group;
  private bomber = buildBomber(); private shadow: THREE.Mesh; private pierced = false; private contrails = false;
  readonly speed = 52; readonly along0 = -22; readonly tf = DEVICE_FLIGHT;
  readonly heading: THREE.Vector3; readonly dropAt: number; private bombDown = false;
  constructor(private s: ArtScene, readonly T: THREE.Vector3, heading: THREE.Vector3, readonly t0: number, dropAt: number) {
    this.heading = V(heading.x, 0, heading.z).normalize(); this.dropAt = dropAt;
    this.clouds = new CloudDeck(s, T, this.heading);
    this.plane.add(this.bomber.group); this.plane.visible = false; put(s, this.plane, s.def.dur + 2);
    this.shadow = new THREE.Mesh(this.bomber.hull.clone(), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.58, depthWrite: false })); this.shadow.scale.set(1.2, 0.001, 1.2); this.shadow.visible = false; this.shadow.renderOrder = 1; put(s, this.shadow, s.def.dur + 2);
    this.bomb = buildBomb(); this.bomb.visible = false; put(s, this.bomb, s.def.dur + 2);
  }
  along(t: number) { return this.along0 + (t - this.dropAt) * this.speed; }
  altitude(t: number) { const u = clamp01((t - this.t0) / 1.1); return 26 + 20 * (1 - ease(u)); }
  planePos(t: number, out = V()) { return out.copy(this.T).addScaledVector(this.heading, this.along(t)).setY(this.altitude(t)); }
  /** horizontal bomb travel after release, constructed to land exactly on T */
  private bombState(t: number, pos: THREE.Vector3, vel: THREE.Vector3) {
    const tb = Math.min(this.tf, t - this.dropAt), k = 0.9, yp = this.altitude(this.dropAt) - 1.3;
    const vh = -this.along0 * k / (1 - Math.exp(-k * this.tf)), hx = this.along0 + vh * (1 - Math.exp(-k * tb)) / k, g = 2 * (yp - 0.9) / (this.tf * this.tf);
    pos.copy(this.T).addScaledVector(this.heading, hx).setY(yp - 0.5 * g * tb * tb);
    vel.copy(this.heading).multiplyScalar(vh * Math.exp(-k * tb)).setY(-g * tb);
  }
  bombPos(t: number, out = V()) { const v = V(); this.bombState(t, out, v); return out; }
  wingtip(side: number, out = V()) { return this.bomber.group.localToWorld(out.set(side * 12.3, 0, -2.9)); }
  update(t: number) {
    const s = this.s, tau = t - this.t0;
    const on = tau >= 0 && this.along(t) < 130;
    this.plane.visible = on && this.bomber.group.visible; this.shadow.visible = on && tau > 0.6;
    this.clouds.alpha(clamp01(tau + 0.8));
    if (!on) return;
    const p = this.planePos(t); this.plane.position.copy(p);
    const ang = Math.atan2(this.heading.x, this.heading.z); this.plane.rotation.set(0, ang, Math.sin(tau * 1.6) * 0.07 - clamp01(1 - tau) * 0.1);
    // pitch down while descending through the clouds
    this.plane.rotateX(-0.28 * (1 - ease(clamp01(tau / 1.1))));
    this.shadow.position.set(p.x + 10, 0.1, p.z - 7); this.shadow.rotation.set(0, ang, 0); const sc = 1.15 + (p.y - 26) * 0.02; this.shadow.scale.set(sc, 0.001, sc);
    // tearing the cloud deck
    const sPlane = 200 + this.along(t);
    this.clouds.tear(p.y < this.clouds.y + 0.4 ? sPlane - 4 : -9999);
    if (!this.pierced && p.y < this.clouds.y + 0.5) {
      this.pierced = true; const at = p.clone().setY(this.clouds.y);
      s.vfx.particles({ at, n: 380, speed: 22, life: 1.5, colors: [0xffffff, 0xa8b4d0], size: 0.9, spread: 'sphere', drag: 1.2, gravity: -1, turb: 1.5 });
      s.vfx.shock(at, 22, 0xe8f0ff, 0.9, { flat: true }); s.sfx.thunder(0.7); s.sfx.whoosh(0.9, 1200, 0.4);
    }
    if (!this.contrails && tau > 0.15) {
      this.contrails = true;
      for (const sd of [-1, 1]) s.vfx.ribbon(() => this.wingtip(sd), 0xffffff, 0.9, 2.6, { len: 46 });
      for (const sd of [-1, 1]) s.vfx.ribbon(() => this.bomber.group.localToWorld(V(sd * 2.3, 0.4, -4.2)), 0xffa860, 0.7, 2.2, { len: 22 });
    }
    // bomb bay and release
    const open = clamp01((t - (this.dropAt - 0.5)) / 0.35) * (t < this.dropAt + 0.9 ? 1 : 1 - clamp01((t - this.dropAt - 0.9) / 0.4));
    for (const d of this.bomber.doors) d.piv.rotation.z = d.sx * open * 1.25; this.bomber.bayGlow.visible = open > 0.05;
    if (t < this.dropAt) {
      this.bomb.visible = t > this.dropAt - 0.5; this.bomb.position.copy(p).add(V(0, -1.45 + (t - this.dropAt) * 0.0, 0).applyQuaternion(this.plane.quaternion).multiplyScalar(1)); this.bomb.position.y = p.y - 1.45;
      this.bomb.rotation.set(0, ang, 0);
    } else if (!this.bombDown) {
      const pos = V(), vel = V(); this.bombState(t, pos, vel); this.bomb.visible = true; this.bomb.position.copy(pos);
      this.bomb.lookAt(pos.clone().add(vel.lengthSq() > 0.001 ? vel : this.heading));
      if (t - this.dropAt >= this.tf) { this.bombDown = true; this.bomb.position.copy(this.T).setY(0.55); this.bomb.rotation.set(0, 0, 0); this.bomb.lookAt(this.T.clone().add(V(this.heading.x * 0.45, -1, this.heading.z * 0.45))); }
    }
  }
  get landed() { return this.bombDown; }
  hideBomb() { this.bomb.visible = false; }
  hidePlane() { this.bomber.group.visible = false; this.shadow.visible = false; }
}

// ------------------------------------------------------------------ detonation
export class Nuke {
  private T = -1; private C: THREE.Vector3; private fire: THREE.Mesh; private flash: THREE.Mesh; private wall: THREE.Mesh; private ground: THREE.Mesh; private puffs: THREE.InstancedMesh; private rubble: THREE.InstancedMesh;
  private fireMat: THREE.ShaderMaterial; private wallMat: THREE.ShaderMaterial; private groundMat: THREE.ShaderMaterial; private puffMat: THREE.ShaderMaterial;
  private N = 560; private seeds: Float32Array; private heat: THREE.InstancedBufferAttribute; private seed: THREE.InstancedBufferAttribute; private kind: Uint8Array;
  private dummy = new THREE.Object3D(); private rv: Float32Array; private rp: Float32Array; private rw: Float32Array; private rn = 110; private fade = 1; private rc = new THREE.Color();
  readonly life = 4.2;
  constructor(private s: ArtScene, C: THREE.Vector3) {
    this.C = C.clone();
    this.N = s.full ? 480 : 248; this.rn = s.full ? 92 : 42;
    const sphere = new THREE.SphereGeometry(1, 28, 18);
    this.fireMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uAge: { value: 0 }, uTurb: { value: 1 } },
      vertexShader: NOISE3 + `uniform float uT, uTurb; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ float n = fbm3(position*2.4 + vec3(0.0,-uT*1.3,0.0)); vec3 p = position*(1.0+(n-0.5)*0.42*uTurb); vP = position; vec4 w = modelMatrix*vec4(p,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: NOISE3 + `uniform float uT, uAge; varying vec3 vP; varying vec3 vN; varying vec3 vV;
        void main(){ float n = fbm3(vP*3.2 + vec3(0.0,-uT*1.8,uT*0.5)); float f = clamp(dot(normalize(vN),normalize(vV)),0.0,1.0);
          if (n < uAge*0.85 - 0.05) discard;
          float heat = f*0.8 + n*0.7 - uAge*1.15;
          vec3 c = heat>1.0 ? vec3(3.6,3.3,2.5) : heat>0.78 ? vec3(2.7,2.0,0.55) : heat>0.52 ? vec3(2.1,0.9,0.18) : heat>0.3 ? vec3(1.05,0.22,0.08) : vec3(0.16,0.11,0.1);
          gl_FragColor = vec4(c,1.0); }`,
    });
    this.fire = new THREE.Mesh(sphere, this.fireMat); this.fire.frustumCulled = false; this.fire.visible = false;
    this.flash = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: hdr(0xfff3d0, 3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 1 })); this.flash.visible = false;
    this.wallMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uCut: { value: 0.2 } },
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: NOISE3 + `uniform float uT,uCut; varying vec2 vUv; varying vec3 vW;
        void main(){ vec2 q = vec2(floor(vUv.x*60.0)/60.0, floor(vUv.y*12.0)/12.0); float n = fbm3(vec3(q.x*26.0, q.y*4.0 - uT*0.9, uT*0.5));
          float v = n*(1.0 - vUv.y*0.85); if (v < uCut) discard;
          float b = floor(clamp((v-uCut)*3.0 + vUv.y*0.4, 0.0, 0.999)*3.0)/2.0;
          vec3 c = mix(vec3(0.3,0.22,0.17), vec3(0.95,0.7,0.42), b); gl_FragColor = vec4(c, 0.95); }`,
    });
    const wg = new THREE.CylinderGeometry(1, 1, 1, 56, 1, true); wg.translate(0, 0.5, 0);
    this.wall = new THREE.Mesh(wg, this.wallMat); this.wall.visible = false; this.wall.frustumCulled = false;
    this.groundMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uA: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: NOISE3 + `uniform float uT,uA; varying vec2 vUv; varying vec3 vW;
        void main(){ float r = length(vUv-0.5)*2.0; vec2 q = floor(vW.xz*1.6)/1.6; float n = fbm3(vec3(q*0.32, uT*1.6)) + fbm3(vec3(q*0.9, -uT*2.4))*0.4;
          float v = n*(1.1 - r*0.75); if (v < 0.4 + (1.0-uA)*0.3) discard; float b = floor(clamp((v-0.4)*2.4,0.0,0.999)*3.0)/2.0;
          vec3 c = mix(vec3(1.0,0.2,0.05), vec3(2.2,1.5,0.4), b); gl_FragColor = vec4(c*uA, 1.0); }`,
    });
    const gg = new THREE.CircleGeometry(1, 48); gg.rotateX(-Math.PI / 2);
    this.ground = new THREE.Mesh(gg, this.groundMat); this.ground.position.y = 0.16; this.ground.visible = false; this.ground.frustumCulled = false; this.ground.renderOrder = 3;
    // toroidal mushroom cloud made of order-independent, hard-edged billboards
    this.puffMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uFade: { value: 1 } },
      vertexShader: `attribute float aHeat; attribute float aSeed; varying vec2 vUv; varying float vHeat; varying float vSeed;
        void main(){ vUv=uv; vHeat=aHeat; vSeed=aSeed; vec4 ip = instanceMatrix*vec4(0.0,0.0,0.0,1.0); float sc = length(instanceMatrix[0].xyz);
          vec3 right = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); vec3 up = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
          vec3 wp = ip.xyz + (right*position.x + up*position.y)*sc; gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.0); }`,
      fragmentShader: NOISE3 + `uniform float uT,uFade; varying vec2 vUv; varying float vHeat; varying float vSeed;
        void main(){ vec2 p = vUv*2.0-1.0; float r = length(p); float n = fbm3(vec3(p*1.7 + vSeed*17.0, uT*0.45 + vSeed*5.0));
          float edge = r + (n-0.5)*0.95; if (edge > mix(0.15,0.96,uFade)) discard;
          vec3 nn = normalize(vec3(p, sqrt(max(0.0,1.0-r*r)))); float l = dot(nn, normalize(vec3(-0.3,0.8,0.5)));
          float shade = floor(clamp(l*0.5+0.55+(n-0.5)*0.55,0.0,0.999)*3.0)/2.0;
          float h = vHeat + (n-0.5)*0.6;
          vec3 smoke = mix(vec3(0.09,0.075,0.07), vec3(0.66,0.54,0.46), shade);
          vec3 c = h>1.15 ? vec3(3.6,3.2,2.3) : h>0.9 ? vec3(2.6,1.9,0.5) : h>0.66 ? vec3(2.0,0.85,0.18) : h>0.44 ? mix(vec3(1.0,0.22,0.08), smoke, 0.25) : mix(smoke, vec3(0.9,0.38,0.12)*shade, clamp(h*0.7,0.0,0.3));
          gl_FragColor = vec4(c,1.0); }`,
    });
    const pg = new THREE.PlaneGeometry(2, 2); this.seeds = new Float32Array(this.N * 4); this.kind = new Uint8Array(this.N);
    this.puffs = new THREE.InstancedMesh(pg, this.puffMat, this.N); this.puffs.frustumCulled = false; this.puffs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.heat = new THREE.InstancedBufferAttribute(new Float32Array(this.N), 1); this.seed = new THREE.InstancedBufferAttribute(new Float32Array(this.N), 1);
    pg.setAttribute('aHeat', this.heat); pg.setAttribute('aSeed', this.seed);
    for (let i = 0; i < this.N; i++) { for (let k = 0; k < 4; k++) this.seeds[i * 4 + k] = Math.random(); this.seed.setX(i, Math.random()); this.kind[i] = i / this.N < .34 ? 0 : i / this.N < .80 ? 1 : i / this.N < .91 ? 2 : 3; this.dummy.scale.setScalar(0); this.dummy.updateMatrix(); this.puffs.setMatrixAt(i, this.dummy.matrix); }
    this.puffs.visible = false;
    // flying rubble
    this.rubble = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), this.rn); this.rubble.frustumCulled = false; this.rubble.visible = false;
    this.rv = new Float32Array(this.rn * 3); this.rp = new Float32Array(this.rn * 3); this.rw = new Float32Array(this.rn * 4);
    for (let i = 0; i < this.rn; i++) { this.rubble.setColorAt(i, this.rc.set(0xff8a30)); this.dummy.scale.setScalar(0); this.dummy.updateMatrix(); this.rubble.setMatrixAt(i, this.dummy.matrix); }
    const root = new THREE.Group(); root.name = 'art-missile-cloud';
    root.add(this.fire, this.flash, this.wall, this.ground, this.puffs, this.rubble);
    put(s, root, s.def.dur + 2, (_k, dt) => this.tick(dt));
  }
  get age() { return this.T; }
  fadeOut(k: number) { this.fade = k; }
  radius() { return this.T < 0 ? 0 : 17 * (1 - Math.exp(-this.T * 3.4)) * (1 + 0.07 * Math.min(this.T, 3)); }
  /** the tip of the mushroom cap (for cameras) */
  top(out = V()) { const T = Math.max(0, this.T); return out.set(this.C.x, 36 * (1 - Math.exp(-T * 0.9)) + 5, this.C.z); }

  detonate() {
    const s = this.s, g = s.g, C = this.C; this.T = 0;
    for (const o of [this.fire, this.flash, this.wall, this.ground, this.puffs, this.rubble]) o.visible = true;
    g.post.bloomBoost = Math.max(g.post.bloomBoost, .21);
    s.vfx.shock(C.clone().setY(0.5), 54, 0xffe8b8, 1.3, { thick: 1 }); s.vfx.shock(C.clone(), 60, 0xffa850, 1.6, { ground: true }); s.vfx.shock(C.clone(), 34, 0xffffff, 0.9, { ground: true }); s.vfx.shock(C.clone().setY(0.3), 26, 0xfff0c8, 0.6, { delay: 0.25 });
    g.post.shockAt(C.clone().setY(2), 1.7, 1.0, 1.5); g.post.shockAt(C.clone().setY(2), 1.2, 0.8, 1.8);
    g.fx.light(C.clone().setY(7), 0xffc070, 46, 2.0, 70); g.fx.dustPuff(C, 30, 0x8a7a60, 6);
    s.vfx.particles({ at: C.clone().setY(1), n: 700, speed: 34, life: 3.2, colors: [0xffe090, 0xff4a10], size: 0.3, spread: 'sphere', gravity: 9, drag: 0.7 });
    s.vfx.particles({ at: C.clone().setY(8), n: 520, speed: 18, life: 4.0, colors: [0xb8ff5a, 0x40e0ff], size: 0.22, spread: 'disc', gravity: 1.5, drag: 0.5, swirl: 0.8, turb: 2 });
    // sea of fire: flat flame carpet plus rising columns
    for (let i = 0; i < (s.full ? 10 : 5); i++) { const a = Math.random() * 6.28, r = rnd(4, 20); s.vfx.pillar(C.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)), rnd(1.6, 3.2), rnd(5, 11), 0xffd060, 0xff3a10, rnd(2.2, 3.4), 'fire', 0.2 + Math.random() * 0.7); }
    for (let i = 0; i < this.rn; i++) {
      const a = Math.random() * 6.28, sp = rnd(10, 42), o = i * 3; this.rp.set([C.x + Math.cos(a) * 2, 0.6, C.z + Math.sin(a) * 2], o);
      this.rv.set([Math.cos(a) * sp, rnd(14, 36), Math.sin(a) * sp], o); this.rw.set([rnd(-8, 8), rnd(-8, 8), rnd(-8, 8), rnd(0.3, 1.1)], i * 4);
    }
  }

  private tick(dt: number) {
    if (this.T < 0 || dt <= 0) return;
    const T = (this.T += dt), C = this.C, s = this.s, d = this.dummy, N = this.N, f = this.fade;
    const R = this.radius(), age = clamp01((T - 0.35) / 3.1);
    // fireball
    this.fire.position.set(C.x, R * 0.42 + 2.0 * T, C.z); this.fire.scale.setScalar(Math.max(0.01, R * f)); this.fire.visible = age < 0.99 && f > 0.01;
    this.fireMat.uniforms.uT.value = T; this.fireMat.uniforms.uAge.value = age; this.fireMat.uniforms.uTurb.value = 1 - age * 0.5;
    const fl = clamp01(1 - T / 0.55); this.flash.visible = fl > 0.01; this.flash.position.set(C.x, R * 0.4, C.z); this.flash.scale.setScalar(Math.max(0.01, R * 1.08)); (this.flash.material as THREE.MeshBasicMaterial).opacity = fl;
    // dust wall
    const wr = 48 * (1 - Math.exp(-T * 2.4)); this.wall.position.set(C.x, 0.05, C.z); this.wall.scale.set(Math.max(0.1, wr), 4 + 7 * Math.exp(-T * 0.9) + T * 0.8, Math.max(0.1, wr));
    this.wallMat.uniforms.uT.value = T; this.wallMat.uniforms.uCut.value = 0.22 + clamp01((T - 0.9) / 2.2) * 0.55; this.wall.visible = T < 3.2 && f > 0.01;
    // ground fire
    const ga = clamp01(T / 0.4) * clamp01((3.9 - T) / 1.4) * f; this.ground.scale.setScalar(Math.max(0.1, 23 * (1 - Math.exp(-T * 1.7)))); this.ground.position.set(C.x, 0.16, C.z); this.groundMat.uniforms.uT.value = T; this.groundMat.uniforms.uA.value = ga; this.ground.visible = ga > 0.02;
    if (T < 3) s.g.post.warpKey('rally-heat', V(C.x, R * 0.9 + 2, C.z), 1, R * 1.6, 0.45 * (1 - T / 3));
    // mushroom cloud
    const Hs = 36 * (1 - Math.exp(-T * 0.9)), Rc = 2 + 12.5 * (1 - Math.exp(-T * 0.8)), rc = 1.2 + 5.4 * (1 - Math.exp(-T * 0.9)), Hc = Hs + rc * 0.25, circ = 1.5, ramp = clamp01(T * 3);
    const end = clamp01((4.4 - T) / 1.5) * f;
    this.puffMat.uniforms.uT.value = T; this.puffMat.uniforms.uFade.value = clamp01(end * 1.2);
    for (let i = 0; i < N; i++) {
      const a = this.seeds[i * 4], b = this.seeds[i * 4 + 1], c = this.seeds[i * 4 + 2], e = this.seeds[i * 4 + 3];
      let x = 0, y = 0, z = 0, sz = 1, h = 0;
      switch (this.kind[i]) {
        case 0: { // stem
          const hh = a * Hs, rs = 1.5 + 3.3 * Math.exp(-hh / 6) + 0.25 * Math.sin(hh * 0.4), ang = b * 6.28 + T * 0.9 * (0.6 + c), rr = rs * Math.sqrt(e);
          x = Math.cos(ang) * rr + 0.7 * Math.sin(hh * 0.3 - T * 2); z = Math.sin(ang) * rr; y = hh; sz = 1.5 + rs * 0.42 + c * 0.6; h = 1.55 - 0.7 * T - 0.8 * (hh / Math.max(1, Hs)); break;
        }
        case 1: { // cap: rolling torus
          const th = b * 6.28 + T * 0.12, rho = 0.3 + 0.7 * Math.sqrt(e), ph = c * 6.28 - circ * T * (0.6 + 0.8 * (1 - rho)), rad = Rc + rc * rho * Math.cos(ph);
          x = Math.cos(th) * rad; z = Math.sin(th) * rad; y = Hc + rc * rho * Math.sin(ph) * 0.78; sz = (0.9 + rc * 0.3) * (0.7 + a * 0.6); h = 1.5 - 0.34 * T - 0.5 * rho; break;
        }
        case 2: { // base skirt of dust
          const rr = Math.sqrt(a) * (3 + 21 * (1 - Math.exp(-T * 1.5))), ang = b * 6.28; x = Math.cos(ang) * rr; z = Math.sin(ang) * rr; y = 0.6 + c * 2.8 * (1 - Math.exp(-T)); sz = (2.2 + e * 1.6) * clamp01((4.2 - T) / 1.2); h = 0.85 - 0.4 * T; break;
        }
        default: { // hot core feeding the cap
          const ang = b * 6.28 + T, rr = Math.sqrt(a) * Rc * 0.55; x = Math.cos(ang) * rr; z = Math.sin(ang) * rr; y = Hc - rc * 0.5 + c * rc * 0.9; sz = 2.0 + Rc * 0.16; h = 1.9 - 0.3 * T; break;
        }
      }
      const k = ramp * end;
      d.position.set(C.x + x, y, C.z + z); d.rotation.set(0, 0, 0); d.scale.setScalar(Math.max(0.0001, sz * k)); d.updateMatrix(); this.puffs.setMatrixAt(i, d.matrix); this.heat.setX(i, h);
    }
    this.puffs.instanceMatrix.needsUpdate = true; this.heat.needsUpdate = true; this.puffs.visible = end > 0.01;
    // rubble: ballistic, cooling from white-hot to charcoal
    for (let i = 0; i < this.rn; i++) {
      const o = i * 3, w = i * 4; this.rv[o + 1] -= 22 * dt;
      for (let k = 0; k < 3; k++) this.rp[o + k] += this.rv[o + k] * dt;
      if (this.rp[o + 1] < 0.3) { this.rp[o + 1] = 0.3; this.rv[o + 1] *= -0.3; this.rv[o] *= 0.6; this.rv[o + 2] *= 0.6; }
      d.position.set(this.rp[o], this.rp[o + 1], this.rp[o + 2]); d.rotation.set(T * this.rw[w], T * this.rw[w + 1], T * this.rw[w + 2]);
      d.scale.setScalar(this.rw[w + 3] * f * clamp01((4.4 - T) / 0.8)); d.updateMatrix(); this.rubble.setMatrixAt(i, d.matrix);
      const hh = clamp01(1 - T / 2.2); this.rc.setRGB(0.12 + hh * 2.1, 0.09 + hh * 0.7, 0.08 + hh * 0.12); this.rubble.setColorAt(i, this.rc);
    }
    this.rubble.instanceMatrix.needsUpdate = true; if (this.rubble.instanceColor) this.rubble.instanceColor.needsUpdate = true;
  }
}

export { UP };
