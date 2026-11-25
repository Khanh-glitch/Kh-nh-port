import * as THREE from 'three';
import { toonGrad } from '../rig';
import type { Rig } from '../rig';

// =====================================================================================
//  KASTEL · JUDGE! JURY! EXECUTIONER! — authored 3D props.
//  Plain Three geometry in the game's stylised toon look (hard 3-band shading, boxy silhouettes). Every prop is owned
//  by one `PunisherProps`: dispose() removes the van, mines, wire, wall, harness, guns, pods, missiles and the crater
//  decal in one call. Nothing here touches combat state — hits and HP stay in the art script.
// =====================================================================================

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
const ease = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const hdr = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

function canvasTexture(draw: (x: CanvasRenderingContext2D, S: number) => void, S = 128, smooth = false) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d')!; x.imageSmoothingEnabled = smooth; draw(x, S);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (!smooth) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  return t;
}
/** The Punisher skull, hand-pixelled: cranium, hollow sockets, nose, a clenched row of teeth and the hanging jaw. */
const SKULL_PX = [
  '....##########....', '..##############..', '.################.', '##################', '##################', '###...######...###', '##.....####.....##', '##.....####.....##',
  '###...######...###', '##################', '.######.##.######.', '..#####....#####..', '...####.##.####...', '....#.#.##.#.#....', '....#.#.##.#.#....', '.....#########....',
];
function skullTexture() {
  return canvasTexture((x, S) => {
    const p = S / 18; x.fillStyle = '#f4f1e6';
    SKULL_PX.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') x.fillRect(Math.floor(i * p), Math.floor((j + 1) * p), Math.ceil(p), Math.ceil(p)); }));
  }, 144);
}

/** Owner of geometry / materials so dispose is exact and never touches the game's shared toon cache. */
class Kit {
  geos = new Map<string, THREE.BufferGeometry>(); mats = new Map<string, THREE.Material>(); own: (THREE.Material | THREE.BufferGeometry | THREE.Texture)[] = [];
  mat(color: number, emissive = 0, k = 1) {
    const key = color + '_' + emissive + '_' + k;
    let m = this.mats.get(key); if (!m) { m = new THREE.MeshToonMaterial({ color, gradientMap: toonGrad(), emissive: new THREE.Color(emissive).multiplyScalar(k) }); this.mats.set(key, m); }
    return m;
  }
  unlit(color: number, k = 1, o: THREE.MeshBasicMaterialParameters = {}) { const m = new THREE.MeshBasicMaterial({ color: hdr(color, k), toneMapped: false, ...o }); this.own.push(m); return m; }
  glow(color: number, k = 2, opacity = 1) { return this.unlit(color, k, { transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); }
  box(parent: THREE.Object3D, w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, emissive = 0, k = 1) {
    const key = `b${w}_${h}_${d}`; let g = this.geos.get(key); if (!g) { g = new THREE.BoxGeometry(w, h, d); this.geos.set(key, g); }
    const m = new THREE.Mesh(g, this.mat(color, emissive, k)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
  }
  /** r0 = rear/bottom radius, r1 = front/top radius (axis +Z / +X / +Y) */
  cyl(parent: THREE.Object3D, r0: number, r1: number, len: number, color: number, x = 0, y = 0, z = 0, axis: 'x' | 'y' | 'z' = 'z', seg = 8, mat?: THREE.Material) {
    const key = `c${r0}_${r1}_${len}_${seg}_${axis}`; let g = this.geos.get(key);
    if (!g) { g = new THREE.CylinderGeometry(r1, r0, len, seg); if (axis === 'z') g.rotateX(Math.PI / 2); else if (axis === 'x') g.rotateZ(-Math.PI / 2); this.geos.set(key, g); }
    const m = new THREE.Mesh(g, mat ?? this.mat(color)); m.position.set(x, y, z); parent.add(m); return m;
  }
  sphere(parent: THREE.Object3D, r: number, color: number) {
    const key = `s${r}`; let g = this.geos.get(key); if (!g) { g = new THREE.SphereGeometry(r, 8, 6); this.geos.set(key, g); }
    const m = new THREE.Mesh(g, this.mat(color)); parent.add(m); return m;
  }
  free() { this.geos.forEach(g => g.dispose()); this.mats.forEach(m => m.dispose()); this.own.forEach(o => o.dispose()); }
}

// ------------------------------------------------------------------ volumetric headlight cone
function beamMaterial(kit: Kit, color: number, k: number) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uI: { value: 0 }, uC: { value: hdr(color, k) } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uT; uniform float uI; uniform vec3 uC; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float along=clamp(vP.z/11.0,0.0,1.0); float f=abs(dot(normalize(vN),normalize(vV)));
        float dust=0.55+0.45*n(vec2(vP.x*1.6+vP.z*0.3, vP.y*1.6-uT*0.9+vP.z*0.7));
        float band=floor(f*4.0)/4.0; float a=(pow(f,1.5)*0.7+band*0.25)*pow(1.0-along,1.15)*dust*uI*smoothstep(0.0,0.06,along);
        gl_FragColor=vec4(uC*a,a); }`,
  });
  kit.own.push(m); return m;
}

// ------------------------------------------------------------------ the Battle-Van (local +Z = driving direction, origin = front bumper on the floor)
export class Van {
  readonly group = new THREE.Group();
  readonly cabinet = new THREE.Group();       // hinged side weapon locker (left face, −X)
  readonly wheels: THREE.Object3D[] = [];
  readonly parts: THREE.Object3D[] = [];      // pieces that fly apart when the C4 cooks off
  readonly beams: THREE.Mesh[] = []; private lamps: THREE.Mesh[] = [];
  private c4Mats: THREE.MeshBasicMaterial[] = [];
  private beamMats: THREE.ShaderMaterial[] = []; private time = 0;
  constructor(private kit: Kit, lite: boolean) {
    const k = kit, G = this.group;
    const BLACK = 0x141519, STEEL = 0x3c4048, STEEL_L = 0x6c727c, DARK = 0x0a0b0d, RED = 0xb32418, YEL = 0xf2c230;
    const part = (x: number, y: number, z: number) => { const p = new THREE.Group(); p.position.set(x, y, z); G.add(p); this.parts.push(p); return p; };
    const sk = (w: number) => { const g = new THREE.PlaneGeometry(w, w * 16 / 18); k.own.push(g); return g; };
    const skTex = skullTexture(); if (skTex) k.own.push(skTex);
    const skMat = (bright = false) => { const m = new THREE.MeshBasicMaterial({ map: skTex, transparent: true, alphaTest: 0.4, toneMapped: false, color: hdr(0xffffff, bright ? 1.2 : 1) }); k.own.push(m); return m; };
    // chassis + skirts
    const chassis = part(0, 0.62, -3.3);
    k.box(chassis, 2.3, 0.38, 6.5, DARK); k.box(chassis, 2.42, 0.1, 6.6, STEEL, 0, -0.14, 0);
    // cab
    const cab = part(0, 1.6, -2.1);
    k.box(cab, 2.3, 1.5, 1.9, BLACK); k.box(cab, 2.34, 0.14, 1.94, STEEL, 0, 0.75, 0);
    k.box(cab, 2.0, 0.78, 0.06, 0x16202c, 0, 0.15, 0.96, -0.42, 0, 0, 0x1a3350, 0.5);
    for (const s of [-1, 1]) { k.box(cab, 0.05, 0.6, 1.1, 0x16202c, s * 1.16, 0.22, 0.1, 0, 0, 0, 0x1a3350, 0.4); k.box(cab, 0.07, 0.08, 0.34, STEEL_L, s * 1.18, -0.1, 0.5); }
    for (const s of [-1, 1]) { const d = new THREE.Mesh(sk(1.05), skMat()); d.rotation.y = s * Math.PI / 2; d.position.set(s * 1.171, -0.1, -0.35); cab.add(d); }
    const roofSk = new THREE.Mesh(sk(1.3), skMat()); roofSk.rotation.x = -Math.PI / 2; roofSk.position.set(0, 0.87, 0); cab.add(roofSk);
    // hood with the big front skull
    const hood = part(0, 1.15, -0.65);
    k.box(hood, 2.3, 0.8, 1.1, BLACK); k.box(hood, 2.0, 0.06, 0.8, STEEL, 0, 0.43, -0.05); k.box(hood, 2.36, 0.16, 1.14, STEEL, 0, -0.32, 0);
    for (let i = -4; i <= 4; i++) k.box(hood, 0.04, 0.5, 0.02, DARK, i * 0.22, 0.02, 0.56);
    const front = new THREE.Mesh(sk(1.5), skMat(true)); front.position.set(0, 0, 0.575); hood.add(front);
    const topSk = new THREE.Mesh(sk(1.5), skMat()); topSk.rotation.x = -Math.PI / 2; topSk.position.set(0, 0.47, -0.05); hood.add(topSk);
    // cargo box: main block x −0.9..1.15, left framing strips around an open locker window
    const cargo = part(0, 1.85, -5.1);
    k.box(cargo, 2.05, 2.0, 3.6, BLACK, 0.125, 0, 0); k.box(cargo, 2.09, 0.1, 3.64, STEEL, 0.125, 1.0, 0);
    for (let i = 0; i < 4; i++) k.box(cargo, 2.11, 0.05, 3.66, STEEL, 0.125, -0.7 + i * 0.45, 0);
    k.box(cargo, 0.25, 0.45, 3.6, BLACK, -1.025, 0.775, 0); k.box(cargo, 0.25, 0.45, 3.6, BLACK, -1.025, -0.775, 0);
    for (const z of [-1.45, 1.45]) k.box(cargo, 0.25, 1.1, 0.7, BLACK, -1.025, 0, z);
    k.box(cargo, 0.04, 0.05, 3.62, YEL, -1.16, 0.56, 0); k.box(cargo, 0.04, 0.05, 3.62, YEL, -1.16, -0.56, 0);
    const rs = new THREE.Mesh(sk(1.7), skMat()); rs.rotation.y = Math.PI / 2; rs.position.set(1.16, 0.1, 0); cargo.add(rs);
    const rear = new THREE.Mesh(sk(1.4), skMat()); rear.rotation.y = Math.PI; rear.position.set(0.125, 0.2, -1.82); cargo.add(rear);
    k.box(cargo, 2.0, 0.08, 3.2, STEEL, 0.1, 1.08, 0); for (const z of [-1.4, 0, 1.4]) k.box(cargo, 2.1, 0.12, 0.08, STEEL_L, 0.1, 1.12, z);
    // locker interior: lit liner, red fuel/C4 drums with yellow bands, C4 slabs, blinking LEDs
    const liner = new THREE.Group(); liner.position.set(-0.9, 0, 0); cargo.add(liner);
    k.box(liner, 0.06, 1.1, 2.2, 0x2a0a0a, 0, 0, 0, 0, 0, 0, 0xff1a10, 0.55);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const y = -0.28 + j * 0.0, z = -0.78 + i * 0.52, x = -0.04 - j * 0.08;
      k.cyl(liner, 0.25, 0.25, 0.58, RED, x, y, z, 'y', 8).position.y = j ? 0.3 : -0.3 + 0.02;
      k.cyl(liner, 0.255, 0.255, 0.08, YEL, x, j ? 0.3 : -0.28, z, 'y', 8);
    }
    for (let i = 0; i < 6; i++) k.box(liner, 0.3, 0.1, 0.22, 0xd9d2b0, -0.1, 0.52, -0.7 + Math.floor(i / 3) * 0.55 + (i % 3) * 0.02 + (i % 3) * 0.0, 0, 0, 0).position.y = 0.52 + (i % 3 === 2 ? 0.0 : 0);
    for (let i = 0; i < 5; i++) { const led = new THREE.Mesh(this.ledGeo(), k.unlit(i % 2 ? 0xff2a1a : 0xffb02e, 3)); led.position.set(-0.12, 0.25, -0.8 + i * 0.4); liner.add(led); this.c4Mats.push(led.material as THREE.MeshBasicMaterial); }
    // hinged locker door (bottom hinge) — folds out into a deck
    this.cabinet.position.set(-1.16, -0.55, 0); cargo.add(this.cabinet);
    k.box(this.cabinet, 0.1, 1.1, 2.2, BLACK, 0, 0.55, 0); k.box(this.cabinet, 0.12, 0.06, 2.2, YEL, 0, 0.06, 0);
    for (let i = 0; i < 6; i++) k.box(this.cabinet, 0.12, 0.2, 0.2, YEL, 0, 0.35 + (i % 2) * 0.4, -0.9 + i * 0.36, 0, 0, 0.6);
    const ds = new THREE.Mesh(sk(0.8), skMat()); ds.rotation.y = -Math.PI / 2; ds.position.set(-0.07, 0.55, 0); this.cabinet.add(ds);
    // bull-bar with steel spikes
    const bull = part(0, 0.9, 0.15);
    k.box(bull, 2.4, 0.16, 0.2, STEEL); k.box(bull, 2.4, 0.16, 0.2, STEEL, 0, 0.5, 0); k.box(bull, 2.4, 0.14, 0.2, STEEL, 0, -0.28, 0);
    for (const x of [-1.1, -0.5, 0.5, 1.1]) k.box(bull, 0.14, 1.0, 0.18, STEEL, x, 0.1, 0);
    for (let i = 0; i < 10; i++) k.cyl(bull, 0.07, 0.0, 0.55, STEEL_L, -1.08 + i * 0.24, i % 2 ? 0.0 : 0.2, 0.34, 'z', 5);
    k.box(bull, 0.9, 0.5, 0.06, 0xe9e6dc, 0, -0.02, 0.1);
    // wheels
    const mkWheel = (x: number, z: number) => {
      const w = part(x, 0.52, z); const spin = new THREE.Group(); w.add(spin);
      k.cyl(spin, 0.52, 0.52, 0.42, 0x0b0b0d, 0, 0, 0, 'x', 12); k.cyl(spin, 0.3, 0.3, 0.46, STEEL_L, 0, 0, 0, 'x', 8);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; k.box(spin, 0.5, 0.06, 0.06, 0xb8bdc6, 0, Math.sin(a) * 0.16, Math.cos(a) * 0.16, a, 0, 0); }
      this.wheels.push(spin);
    };
    mkWheel(-1.14, -1.9); mkWheel(1.14, -1.9); mkWheel(-1.14, -5.3); mkWheel(1.14, -5.3);
    // roof light bar + lamps + volumetric beams
    const bar = part(0, 2.55, -2.4); k.box(bar, 2.0, 0.14, 0.3, DARK);
    const lampDef: [number, number, number, number][] = [[-0.8, 1.28, -0.05, 1.7], [0.8, 1.28, -0.05, 1.7], [-0.65, 2.55, -2.23, 1.3], [0.65, 2.55, -2.23, 1.3]];
    lampDef.forEach(([x, y, z, rad], i) => {
      const lamp = new THREE.Mesh(this.discGeo(i < 2 ? 0.2 : 0.14), k.unlit(0xfff4d8, 3.2)); lamp.position.set(x, y, z + 0.02); G.add(lamp); this.lamps.push(lamp);
      if (lite && i > 1) return;
      const geo = new THREE.ConeGeometry(rad, 11, 20, 1, true); geo.translate(0, -5.5, 0); geo.rotateX(-Math.PI / 2); k.own.push(geo);
      const mat = beamMaterial(k, i < 2 ? 0xfff0cc : 0xdde8ff, i < 2 ? 1.5 : 1.1); this.beamMats.push(mat);
      const beam = new THREE.Mesh(geo, mat); beam.position.set(x, y, z + 0.05); beam.rotation.x = i < 2 ? 0.1 : 0.05; beam.frustumCulled = false; beam.renderOrder = 7; G.add(beam); this.beams.push(beam);
    });
    this.setLights(0);
  }
  private ledGeo() { let g = this.kit.geos.get('led'); if (!g) { g = new THREE.BoxGeometry(0.06, 0.08, 0.14); this.kit.geos.set('led', g); } return g; }
  private discGeo(r: number) { const key = 'disc' + r; let g = this.kit.geos.get(key); if (!g) { g = new THREE.CircleGeometry(r, 10); this.kit.geos.set(key, g); } return g; }
  setLights(v: number) { for (const m of this.beamMats) m.uniforms.uI.value = v; for (const l of this.lamps) (l.material as THREE.MeshBasicMaterial).color.copy(hdr(0xfff4d8, 0.4 + v * 2.8)); }
  /** 0 = shut, 1 = deck folded flat and the C4 locker lit */
  open(u: number) { this.cabinet.rotation.z = ease(clamp01(u)) * Math.PI * 0.5 * 0.97; }
  /** C4 stack cooks: LEDs strobe and the body swells before it bursts */
  cook(u: number) { this.group.scale.setScalar(1 + 0.05 * Math.sin(u * 55) * u); for (let i = 0; i < this.c4Mats.length; i++) this.c4Mats[i].color.copy(hdr(0xffffff, Math.sin(u * 70 + i) > 0 ? 4 : 1)); }
  spinWheels(dist: number) { for (const w of this.wheels) w.rotation.x += dist / 0.52; }
  update(dt: number) { this.time += dt; for (const m of this.beamMats) m.uniforms.uT.value = this.time; }
}

// ------------------------------------------------------------------ concrete barrier (local +Z = toward the van, face at z≈−0.575)
function buildWall(kit: Kit, length = 15) {
  const g = new THREE.Group(), n = Math.round(length / 2.5);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 2.5, tone = i % 2 ? 0x7a7d82 : 0x6a6d72;
    kit.box(g, 2.5, 0.9, 1.9, 0x585b60, x, 0.45, 0); kit.box(g, 2.3, 2.3, 1.15, tone, x, 1.9, 0); kit.box(g, 2.5, 0.3, 1.25, 0x8e9196, x, 3.2, 0);
    for (const s of [-1, 1]) kit.box(g, 0.34, 0.2, 0.05, 0xf2c230, x + s * 0.8, 2.6, -0.6);
    kit.box(g, 2.3, 0.14, 0.04, 0xe9e6dc, x, 1.15, -0.58);
    for (let r = 0; r < 3; r++) kit.cyl(g, 0.025, 0.025, 0.5, 0x6b3a22, x - 0.7 + r * 0.7, 3.5, 0, 'y', 4);
  }
  return g;
}

// ------------------------------------------------------------------ Claymore mines, barbed wire, laser net
interface Mine { g: THREE.Group; from: THREE.Vector3; to: THREE.Vector3; t: number; T: number; state: 'idle' | 'fly' | 'armed' | 'dead'; led: THREE.MeshBasicMaterial; onLand?: (m: Mine) => void }
interface Laser { mine: Mine; target: THREE.Vector3; w: number }
export class MineField {
  readonly mines: Mine[] = []; private lasers: Laser[] = []; private beam: THREE.InstancedMesh; private halo: THREE.InstancedMesh;
  private wireSeg: THREE.InstancedMesh; private wireBarb: THREE.InstancedMesh; private wireN = 0; private barbN = 0;
  private lock = 0; time = 0;
  constructor(kit: Kit, parent: THREE.Group, center: THREE.Vector3, F: THREE.Vector3, R: THREE.Vector3, count: number) {
    const unit = new THREE.BoxGeometry(1, 1, 1); kit.own.push(unit);
    const mk = (mat: THREE.Material, n: number) => { const m = new THREE.InstancedMesh(unit, mat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, ZERO); parent.add(m); return m; };
    this.beam = mk(kit.unlit(0xff1a14, 3.4, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), count * 2); this.beam.renderOrder = 9;
    this.halo = mk(kit.unlit(0xff1a14, 1.0, { transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }), count * 2); this.halo.renderOrder = 8;
    this.wireSeg = mk(kit.unlit(0x7a7f88, 1), 760); this.wireBarb = mk(kit.unlit(0xb4bac2, 1), 1300);
    const at = (f: number, r: number) => center.clone().addScaledVector(F, f).addScaledVector(R, r);
    const inLane = (f: number, r: number) => r > -0.9 && r < 3.4 && f < 1.9;
    const slots: [number, number][] = [];
    for (let i = 0; i < count * 5 && slots.length < count; i++) {
      const a = (i / (count * 5)) * Math.PI * 2 * 1.0 + 0.4, rad = (2.4 + (i % 4) * 1.05) * 1.7, f = Math.cos(a) * rad, r = Math.sin(a) * rad * 1.1;
      if (inLane(f, r) || f > 4 || f < -15) continue; slots.push([f, r]);
    }
    slots.forEach(([f, r]) => {
      const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
      kit.box(body, 0.62, 0.34, 0.1, 0x4a5230, 0, 0.2, 0); kit.box(body, 0.7, 0.34, 0.06, 0x4a5230, 0, 0.2, 0.1, 0, 0.35, 0); kit.box(body, 0.7, 0.34, 0.06, 0x4a5230, 0, 0.2, 0.1, 0, -0.35, 0);
      kit.box(body, 0.5, 0.03, 0.02, 0xe9e6dc, 0, 0.3, 0.16); kit.box(body, 0.06, 0.08, 0.06, 0x14161a, -0.2, 0.4, 0); kit.box(body, 0.06, 0.08, 0.06, 0x14161a, 0.2, 0.4, 0);
      for (const s of [-1, 1]) kit.box(body, 0.03, 0.28, 0.03, 0x2a2b2e, s * 0.24, 0.1, -0.1, 0.5, 0, 0);
      const ledMat = kit.unlit(0xff1a14, 3.4); const lg = new THREE.BoxGeometry(0.07, 0.07, 0.07); kit.own.push(lg); const led = new THREE.Mesh(lg, ledMat); led.position.set(0, 0.42, 0); body.add(led);
      const p = at(f, r), face = center.clone().sub(p).setY(0).normalize();
      g.position.copy(p); g.rotation.y = Math.atan2(face.x, face.z); g.visible = false; parent.add(g);
      this.mines.push({ g, from: p.clone(), to: p, t: 0, T: 0.4, state: 'idle', led: ledMat });
    });
    // laser net: each mine reaches two targets at different heights on the prisoner
    const heights = [0.15, 0.55, 0.95, 1.35, 1.75, 1.15];
    this.mines.forEach((mine, i) => {
      for (let j = 0; j < 2; j++) this.lasers.push({ mine, target: center.clone().addScaledVector(F, 1.7).addScaledVector(R, 0.35).add(new THREE.Vector3(rnd(-0.18, 0.18), heights[(i * 2 + j * 3 + (i % 2)) % heights.length], rnd(-0.18, 0.18))), w: 0.011 + j * 0.003 });
    });
    // barbed wire ring: posts, three sagging strands, barbs
    const ring = 9.4, posts = 18, pts: THREE.Vector3[] = [];
    for (let i = 0; i < posts; i++) { const a = (i / posts) * Math.PI * 2 + 0.2; pts.push(at(Math.cos(a) * ring * 0.9, Math.sin(a) * ring)); }
    const lane = (p: THREE.Vector3) => inLane((p.x - center.x) * F.x + (p.z - center.z) * F.z, (p.x - center.x) * R.x + (p.z - center.z) * R.z);
    const post = new THREE.Group(); parent.add(post);
    for (const p of pts) { if (lane(p)) continue; const m = kit.box(post, 0.1, 1.15, 0.1, 0x3a2f26, p.x, 0.55, p.z); m.rotation.z = rnd(-0.1, 0.1); kit.box(post, 0.22, 0.05, 0.05, 0x8a9098, p.x, 1.05, p.z); }
    for (let i = 0; i < posts; i++) {
      const a = pts[i], b = pts[(i + 1) % posts]; if (lane(a) || lane(b)) continue;
      for (let s = 0; s < 3; s++) {
        const y0 = 0.32 + s * 0.3, segs = 8; let prev = new THREE.Vector3(a.x, y0, a.z);
        for (let k = 1; k <= segs; k++) {
          const u = k / segs, p = new THREE.Vector3(a.x + (b.x - a.x) * u, y0 - Math.sin(u * Math.PI) * 0.1 + Math.sin(u * 30 + s) * 0.02, a.z + (b.z - a.z) * u);
          this.putSeg(this.wireSeg, this.wireN++, prev, p, 0.024); prev = p;
          if (this.barbN < 1290) {
            _q.setFromEuler(new THREE.Euler(rnd(0, 3), rnd(0, 3), rnd(0, 3))); _m.compose(p, _q, _s.set(0.11, 0.025, 0.025)); this.wireBarb.setMatrixAt(this.barbN++, _m);
            _m.compose(p, _q.multiply(new THREE.Quaternion().setFromAxisAngle(Y, 1.57)), _s.set(0.11, 0.025, 0.025)); this.wireBarb.setMatrixAt(this.barbN++, _m);
          }
        }
      }
    }
    this.wireSeg.instanceMatrix.needsUpdate = true; this.wireBarb.instanceMatrix.needsUpdate = true;
  }
  private putSeg(mesh: THREE.InstancedMesh, i: number, a: THREE.Vector3, b: THREE.Vector3, w: number) {
    _v.copy(b).sub(a); const L = _v.length(); if (L < 1e-4) return; _q.setFromUnitVectors(Z, _v.divideScalar(L));
    _m.compose(_w.copy(a).addScaledVector(_v, L * 0.5), _q, _s.set(w, w, L)); mesh.setMatrixAt(i, _m);
  }
  throwMine(i: number, from: THREE.Vector3, T = 0.34, onLand?: (m: Mine) => void) {
    const m = this.mines[i]; if (!m || m.state !== 'idle') return; m.from.copy(from); m.t = 0; m.T = T; m.state = 'fly'; m.g.visible = true; m.onLand = onLand;
  }
  /** `u` 0..1 extends the laser net out of every armed mine */
  arm(u: number) { this.lock = u; }
  detonate(i: number) { const m = this.mines[i]; if (m) { m.state = 'dead'; m.g.visible = false; } }
  alive() { return this.mines.map((m, i) => (m.state === 'armed' ? i : -1)).filter(i => i >= 0); }
  update(dt: number) {
    this.time += dt;
    for (const m of this.mines) {
      if (m.state === 'fly') {
        m.t += dt; const u = clamp01(m.t / m.T); m.g.position.lerpVectors(m.from, m.to, u); m.g.position.y += 3.2 * u * (1 - u); m.g.rotation.x = (1 - u) * 9; m.g.rotation.z = (1 - u) * 5;
        if (u >= 1) { m.state = 'armed'; m.g.position.copy(m.to); m.g.rotation.x = m.g.rotation.z = 0; m.onLand?.(m); }
      }
      if (m.state === 'armed') m.led.color.copy(hdr(0xff1a14, Math.sin(this.time * 18 + m.to.x * 3) > 0 ? 3.6 : 0.6));
    }
    let n = 0; const sc = new THREE.Vector3();
    if (this.lock > 0) for (const l of this.lasers) {
      if (l.mine.state !== 'armed') continue;
      const a = _v.copy(l.mine.to).setY(l.mine.to.y + 0.42), b = l.target, flick = this.lock >= 1 ? 0.75 + 0.25 * Math.sin(this.time * 70 + n) : 1;
      const dir = _w.copy(b).sub(a), L = dir.length() * clamp01(this.lock * 1.2); dir.normalize(); _q.setFromUnitVectors(Z, dir);
      const mid = _s.copy(a).addScaledVector(dir, L / 2);
      _m.compose(mid, _q, sc.set(l.w * flick, l.w * flick, L)); this.beam.setMatrixAt(n, _m);
      _m.compose(mid, _q, sc.set(l.w * 3.2, l.w * 3.2, L)); this.halo.setMatrixAt(n, _m); n++;
    }
    for (let i = n; i < this.lasers.length; i++) { this.beam.setMatrixAt(i, ZERO); this.halo.setMatrixAt(i, ZERO); }
    this.beam.instanceMatrix.needsUpdate = true; this.halo.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ the 6-barrel minigun (barrel axis = +Z of `group`; `mount` maps it along the forearm)
export class Gatling {
  readonly group = new THREE.Group(); readonly mount = new THREE.Group(); readonly muzzle = new THREE.Object3D(); readonly eject = new THREE.Object3D(); readonly feed = new THREE.Object3D();
  private cluster = new THREE.Group(); private barrelMat: THREE.MeshStandardMaterial; private haloMat: THREE.MeshBasicMaterial;
  spin = 0; speed = 0; heat = 0; kick = 0;
  constructor(kit: Kit) {
    const k = kit, B = 0x1b1d22, S = 0x3a3f48;
    this.mount.rotation.x = Math.PI / 2; this.mount.add(this.group); this.group.scale.setScalar(1.2);
    this.barrelMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.45, metalness: 0.75, emissive: 0x000000 }); kit.own.push(this.barrelMat);
    this.haloMat = kit.glow(0xff3a0a, 2.2, 0);
    k.box(this.group, 0.24, 0.26, 0.62, S, 0, 0.1, 0.18); k.box(this.group, 0.28, 0.12, 0.5, B, 0, 0.26, 0.2); k.box(this.group, 0.2, 0.2, 0.3, B, 0, 0.1, -0.2);
    k.box(this.group, 0.07, 0.24, 0.09, B, 0, -0.1, 0.04, 0.2, 0, 0); k.box(this.group, 0.07, 0.2, 0.09, B, 0, -0.06, 0.34, 0.15, 0, 0);
    k.cyl(this.group, 0.17, 0.17, 0.3, 0x2e3036, 0, -0.1, 0.18, 'x', 10); k.box(this.group, 0.34, 0.03, 0.34, 0xf2c230, 0, -0.1, 0.18);
    k.box(this.group, 0.3, 0.05, 0.05, 0xe05a1a, 0, 0.18, 0.46);
    this.group.add(this.cluster); this.cluster.position.set(0, 0.1, 0.5);
    const hg = kit.geos.get('hg') ?? new THREE.CylinderGeometry(0.052, 0.052, 1.15, 8).rotateX(Math.PI / 2); kit.geos.set('hg', hg);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, x = Math.cos(a) * 0.075, y = Math.sin(a) * 0.075;
      k.cyl(this.cluster, 0.03, 0.03, 1.15, 0, x, y, 0.57, 'z', 8, this.barrelMat);
      const halo = new THREE.Mesh(hg, this.haloMat); halo.position.set(x, y, 0.57); this.cluster.add(halo);
      k.cyl(this.cluster, 0.045, 0.045, 0.1, 0x0c0d0f, x, y, 1.16, 'z', 6);
      k.box(this.cluster, 0.04, 0.04, 0.05, 0xff5a1a, Math.cos(a) * 0.15, Math.sin(a) * 0.15, 1.17, 0, 0, 0, 0xff3a0a, 0.2);
    }
    k.cyl(this.cluster, 0.12, 0.12, 0.06, S, 0, 0, 0.08, 'z', 12); k.cyl(this.cluster, 0.15, 0.15, 0.07, S, 0, 0, 0.62, 'z', 12); k.cyl(this.cluster, 0.16, 0.16, 0.09, S, 0, 0, 1.12, 'z', 12);
    k.cyl(this.cluster, 0.04, 0.04, 1.2, 0x0c0d0f, 0, 0, 0.6, 'z', 6);
    this.muzzle.position.set(0, 0.1, 1.72); this.group.add(this.muzzle);
    this.eject.position.set(0.15, 0.12, 0.3); this.group.add(this.eject);
    this.feed.position.set(0, -0.1, 0.18); this.group.add(this.feed);
  }
  setHeat(h: number) {
    this.heat = clamp01(h);
    this.barrelMat.color.setRGB(0.1 + this.heat * 0.5, 0.11 + this.heat * 0.07, 0.125 - this.heat * 0.07);
    this.barrelMat.emissive.setRGB(this.heat, this.heat * this.heat * 0.28, 0); this.barrelMat.emissiveIntensity = 0.4 + this.heat * 1.6;
    this.haloMat.opacity = this.heat * this.heat * 0.7;
  }
  update(dt: number) { this.spin += this.speed * dt; this.cluster.rotation.z = this.spin; this.kick *= Math.exp(-14 * dt); this.group.position.z = -0.1 * this.kick; }
}

// ------------------------------------------------------------------ shoulder missile pod
export class Pod {
  readonly group = new THREE.Group(); readonly lid = new THREE.Group(); readonly tubes: THREE.Object3D[] = []; private noses: THREE.Mesh[] = [];
  constructor(kit: Kit, side: 1 | -1) {
    const k = kit, S = 0x3a3f48, O = 0x4c5a3f, B = 0x14161a;
    k.box(this.group, 0.4, 0.34, 0.62, O, 0, 0, 0.1); k.box(this.group, 0.42, 0.05, 0.64, 0xf2c230, 0, 0.1, 0.1); k.box(this.group, 0.34, 0.3, 0.1, S, 0, 0, -0.26);
    k.box(this.group, 0.06, 0.12, 0.46, B, -side * 0.2, -0.1, 0.0); k.box(this.group, 0.46, 0.06, 0.2, B, -side * 0.05, -0.22, -0.05);
    k.box(this.group, 0.5, 0.04, 0.02, 0xe9e6dc, 0, -0.1, 0.42);
    for (let c = 0; c < 2; c++) for (let r = 0; r < 3; r++) {
      const x = (c - 0.5) * 0.17, y = (r - 1) * 0.1; k.box(this.group, 0.145, 0.09, 0.06, 0x050506, x, y, 0.415);
      const tube = new THREE.Object3D(); tube.position.set(x, y, 0.47); this.group.add(tube); this.tubes.push(tube);
      this.noses.push(k.cyl(this.group, 0.04, 0.0, 0.14, 0xd8322a, x, y, 0.44, 'z', 6));
    }
    this.lid.position.set(0, 0.17, 0.4); this.group.add(this.lid); k.box(this.lid, 0.42, 0.04, 0.62, S, 0, 0.02, -0.28); k.box(this.lid, 0.3, 0.045, 0.12, 0xf2c230, 0, 0.03, -0.5);
  }
  open(u: number) { this.lid.rotation.x = -ease(clamp01(u)) * 1.3; this.group.rotation.x = -0.15 - ease(clamp01(u)) * 0.95; }
  hideNose(i: number) { this.noses[i % this.noses.length].visible = false; }
}

// ------------------------------------------------------------------ Exoskeleton harness + the van's two mechanical arms
export class Exo {
  readonly arms: { links: THREE.Mesh[]; joints: THREE.Mesh[]; clamp: THREE.Mesh; pistons: THREE.Mesh[]; socket: THREE.Object3D }[] = [];
  readonly attached = new THREE.Group(); readonly worn: THREE.Group[] = [];
  constructor(private kit: Kit, parent: THREE.Group, rig: Rig) {
    const k = kit, S = 0x3a3f48, B = 0x14161a, J = rig.j;
    k.box(this.attached, 0.52, 0.6, 0.2, B, 0, 0.1, 0); k.box(this.attached, 0.46, 0.08, 0.22, S, 0, 0.4, 0); k.box(this.attached, 0.08, 0.7, 0.16, S, -0.2, 0.08, 0.02); k.box(this.attached, 0.08, 0.7, 0.16, S, 0.2, 0.08, 0.02);
    for (const s of [-1, 1]) { k.cyl(this.attached, 0.035, 0.035, 0.55, 0x9aa0a8, s * 0.12, 0.1, 0.13, 'y', 6); k.box(this.attached, 0.1, 0.1, 0.1, 0xff3a1a, s * 0.12, 0.43, 0.12, 0, 0, 0, 0xff2a10, 0.8); }
    J.chest.add(this.attached); this.attached.position.set(0, 0.08, -0.26); this.worn.push(this.attached);
    const wear = (j: THREE.Object3D, f: (g: THREE.Group) => void) => { const g = new THREE.Group(); j.add(g); f(g); this.worn.push(g); g.visible = false; };
    for (const j of [J.armL, J.armR]) wear(j, g => { k.box(g, 0.27, 0.14, 0.27, S); k.box(g, 0.3, 0.05, 0.3, 0xf2c230, 0, -0.07, 0); });
    for (const j of [J.elbowL, J.elbowR]) wear(j, g => { k.box(g, 0.26, 0.2, 0.26, B, 0, -0.17, 0); k.box(g, 0.28, 0.05, 0.28, S, 0, -0.07, 0); k.box(g, 0.28, 0.05, 0.28, S, 0, -0.26, 0); });
    for (const [j, s] of [[J.thighL, 1], [J.thighR, -1]] as const) wear(j, g => k.box(g, 0.06, 0.4, 0.1, S, s * 0.15, -0.2, 0));
    for (const s of [-1, 1] as const) {
      const sock = new THREE.Object3D(); sock.position.set(s * 0.18, 0.4, -0.04); this.attached.add(sock);
      const links = [0, 1].map(() => this.free(parent, 0.09, 0x3a3f48)), joints = [0, 1, 2].map(i => { const m = k.sphere(parent, i === 1 ? 0.15 : 0.12, S); m.visible = false; return m; });
      const pistons = [0, 1].map(() => this.free(parent, 0.035, 0x9aa0a8));
      const clamp = k.box(parent, 0.22, 0.22, 0.22, 0xf2c230); clamp.visible = false;
      this.arms.push({ links, joints, clamp, pistons, socket: sock });
    }
  }
  setWorn(on: boolean) { for (const w of this.worn) w.visible = on; }
  private free(parent: THREE.Object3D, r: number, color: number) { const m = this.kit.cyl(parent, r, r, 1, color, 0, 0, 0, 'y', 7); m.visible = false; return m; }
  private link(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) { _v.copy(b).sub(a); const L = _v.length(); m.visible = L > 0.01; m.position.copy(a).addScaledVector(_v, 0.5); m.quaternion.setFromUnitVectors(Y, _v.divideScalar(Math.max(L, 1e-4))); m.scale.set(1, L, 1); }
  /** `bases` = van-side hard points (world); far ends clamp onto Kastel's back sockets */
  update(bases: THREE.Vector3[], deployed: number) {
    if (deployed < 0.01) { for (const a of this.arms) { [...a.links, ...a.joints, ...a.pistons, a.clamp].forEach(m => (m.visible = false)); } return; }
    this.arms.forEach((a, i) => {
      const A = bases[i], B = a.socket.getWorldPosition(new THREE.Vector3());
      const out = B.clone().sub(A).setY(0).normalize().multiplyScalar(0.9);
      const tip = A.clone().add(out).add(new THREE.Vector3(0, 0.25, 0)).lerp(B, ease(deployed));
      const d = tip.distanceTo(A), Lseg = Math.max(1.5, d * 0.6), h = Math.sqrt(Math.max(0, Lseg * Lseg - (d / 2) ** 2)) * 0.95;
      const mid = A.clone().lerp(tip, 0.5).add(new THREE.Vector3(0, h + 0.2 * (1 - deployed), 0));
      this.link(a.links[0], A, mid); this.link(a.links[1], mid, tip);
      [A, mid, tip].forEach((p, j) => { a.joints[j].visible = deployed > 0.01; a.joints[j].position.copy(p); });
      this.link(a.pistons[0], A.clone().add(new THREE.Vector3(0, 0.25, 0)), mid.clone().lerp(A, 0.25).add(new THREE.Vector3(0, 0.22, 0)));
      this.link(a.pistons[1], tip.clone().add(new THREE.Vector3(0, 0.1, 0)), mid.clone().lerp(tip, 0.3).add(new THREE.Vector3(0, 0.25, 0)));
      a.clamp.visible = deployed > 0.01; a.clamp.position.copy(tip);
    });
  }
}

// ------------------------------------------------------------------ rocket salvo: cubic-Bezier "up-and-over" flights, cold-launch pop, smooth steering and ribbon trails
/** One flight: P0 tube → P1 (launch axis, fans outward like wings) → P2 (high above the target) → P3 target. Arrival time is exact (T). */
export interface Rocket {
  id: number; p0: THREE.Vector3; p1: THREE.Vector3; p2: THREE.Vector3; p3: THREE.Vector3; t: number; T: number; phase: number; amp: number;
  pos: THREE.Vector3; dir: THREE.Vector3; q: THREE.Quaternion; live: boolean; ignite: number; speed: number; lastPuff: number; done: ((p: THREE.Vector3) => void) | null;
}
interface TrailPt { p: THREE.Vector3; age: number }
/** Camera-facing strip per rocket slot. Points age out on their own, so a trail keeps fading after its rocket has detonated. */
class Ribbon {
  readonly mesh: THREE.Mesh; private pos: Float32Array; private col: Float32Array; private pts: TrailPt[][];
  private side = new THREE.Vector3(); private dir = new THREE.Vector3(); private to = new THREE.Vector3();
  constructor(parent: THREE.Object3D, kit: Kit, private N: number, private L: number, private life: number, private gap: number,
    private width: (a: number) => number, private color: (a: number, out: number[]) => void, additive: boolean) {
    this.pos = new Float32Array(N * L * 6); this.col = new Float32Array(N * L * 8); this.pts = Array.from({ length: N }, () => []);
    const idx: number[] = [];
    for (let s = 0; s < N; s++) for (let k = 0; k < L - 1; k++) { const a = (s * L + k) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    kit.own.push(g, m); this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 9 : 6; parent.add(this.mesh);
  }
  step(h: number, slot: number, at: THREE.Vector3 | null) {
    const list = this.pts[slot];
    for (const q of list) q.age += h;
    while (list.length && list[0].age > this.life) list.shift();
    if (at && (!list.length || list[list.length - 1].p.distanceToSquared(at) > this.gap * this.gap)) { list.push({ p: at.clone(), age: 0 }); if (list.length > this.L) list.shift(); }
  }
  /** keep the head glued to the rocket between sparse samples */
  head(slot: number, at: THREE.Vector3) { const l = this.pts[slot]; if (l.length) { l[l.length - 1].p.copy(at); } }
  clear() { for (const l of this.pts) l.length = 0; }
  update(eye: THREE.Vector3) {
    const rgba = [0, 0, 0, 0];
    for (let s = 0; s < this.N; s++) {
      const list = this.pts[s], n = list.length;
      for (let k = 0; k < this.L; k++) {
        const vi = (s * this.L + k) * 2;
        const j = n - 1 - Math.min(k, Math.max(0, n - 1));            // newest first
        if (n < 2) { for (let c = 0; c < 6; c++) this.pos[vi * 3 + c] = 0; for (let c = 0; c < 8; c++) this.col[vi * 4 + c] = 0; continue; }
        const pt = list[j], a = list[Math.min(n - 1, j + 1)].p, b = list[Math.max(0, j - 1)].p;
        const live = k < n;
        this.dir.copy(a).sub(b); if (this.dir.lengthSq() < 1e-8) this.dir.set(0, 1, 0);
        this.to.copy(eye).sub(pt.p); this.side.copy(this.dir).cross(this.to);
        if (this.side.lengthSq() < 1e-10) this.side.set(1, 0, 0); this.side.normalize();
        const age = live ? pt.age / this.life : 1, w = this.width(Math.min(1, age)) * 0.5;
        this.color(Math.min(1, age), rgba); if (!live) rgba[3] = 0;
        this.pos[vi * 3] = pt.p.x + this.side.x * w; this.pos[vi * 3 + 1] = pt.p.y + this.side.y * w; this.pos[vi * 3 + 2] = pt.p.z + this.side.z * w;
        this.pos[vi * 3 + 3] = pt.p.x - this.side.x * w; this.pos[vi * 3 + 4] = pt.p.y - this.side.y * w; this.pos[vi * 3 + 5] = pt.p.z - this.side.z * w;
        for (let h = 0; h < 2; h++) for (let c = 0; c < 4; c++) this.col[(vi + h) * 4 + c] = rgba[c];
      }
    }
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true; (this.mesh.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
}
const SM = 2.3;                                                       // missile model scale — readable from the crane shots
export class Swarm {
  private body: THREE.InstancedMesh; private nose: THREE.InstancedMesh; private flame: THREE.InstancedMesh; readonly list: Rocket[] = [];
  private slots: Rocket[] = []; private hot: Ribbon; private smoke: Ribbon; private used = 0; private clock = 0; private eye = new THREE.Vector3();
  constructor(kit: Kit, parent: THREE.Group, private N: number, private trail: (p: THREE.Vector3, v: THREE.Vector3) => void, private camera: THREE.Camera | null = null) {
    const bg = new THREE.CylinderGeometry(0.06, 0.06, 0.62, 7).rotateX(Math.PI / 2), ng = new THREE.ConeGeometry(0.06, 0.2, 7).rotateX(Math.PI / 2).translate(0, 0, 0.4), fg = new THREE.ConeGeometry(0.07, 0.8, 7).rotateX(-Math.PI / 2).translate(0, 0, -0.7);
    kit.own.push(bg, ng, fg);
    const mk = (g: THREE.BufferGeometry, mat: THREE.Material) => { const m = new THREE.InstancedMesh(g, mat, N); m.frustumCulled = false; for (let i = 0; i < N; i++) m.setMatrixAt(i, ZERO); parent.add(m); return m; };
    this.body = mk(bg, kit.mat(0xd0d3d8)); this.nose = mk(ng, kit.mat(0xd8322a, 0x401008)); this.flame = mk(fg, kit.glow(0xffa030, 2.8, 0.95));
    this.smoke = new Ribbon(parent, kit, N, 150, 1.5, 0.4, a => 0.07 + 0.45 * Math.sqrt(a), (a, o) => { const h = Math.max(0, 1 - a * 6); o[0] = 0.78 + 0.22 * h; o[1] = 0.74 + 0.04 * h - 0.1 * h * h; o[2] = 0.72 - 0.25 * h; o[3] = 0.42 * Math.pow(1 - a, 1.4) * Math.min(1, a * 40 + 0.15); }, false);
    this.hot = new Ribbon(parent, kit, N, 30, 0.2, 0.18, a => 0.34 * (1 - a) + 0.03, (a, o) => { const k = 1 - a; o[0] = 3.2 * k + 0.3; o[1] = (1.5 * k + 0.1) * k; o[2] = 0.35 * k * k; o[3] = k * k; }, true);
  }
  /** cubic path; `T` is the exact flight time */
  launch(p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, T: number, done: (p: THREE.Vector3) => void, amp = 0.5): Rocket | null {
    if (this.used >= this.N) return null;
    const r: Rocket = { id: this.used++, p0: p0.clone(), p1: p1.clone(), p2: p2.clone(), p3: p3.clone(), t: 0, T, phase: rnd(0, 6.28), amp, pos: p0.clone(), dir: p1.clone().sub(p0).normalize(), q: new THREE.Quaternion().setFromUnitVectors(Z, p1.clone().sub(p0).normalize()), live: true, ignite: 0, speed: 0, lastPuff: -1, done };
    this.slots[r.id] = r; this.list.push(r); return r;
  }
  get count() { return this.list.length; }
  private bez(r: Rocket, u: number, out: THREE.Vector3, d?: THREE.Vector3) {
    const iu = 1 - u, a = iu * iu * iu, b = 3 * iu * iu * u, c = 3 * iu * u * u, e = u * u * u;
    out.set(a * r.p0.x + b * r.p1.x + c * r.p2.x + e * r.p3.x, a * r.p0.y + b * r.p1.y + c * r.p2.y + e * r.p3.y, a * r.p0.z + b * r.p1.z + c * r.p2.z + e * r.p3.z);
    if (d) { const x = 3 * iu * iu, y = 6 * iu * u, z = 3 * u * u; d.set(x * (r.p1.x - r.p0.x) + y * (r.p2.x - r.p1.x) + z * (r.p3.x - r.p2.x), x * (r.p1.y - r.p0.y) + y * (r.p2.y - r.p1.y) + z * (r.p3.y - r.p2.y), x * (r.p1.z - r.p0.z) + y * (r.p2.z - r.p1.z) + z * (r.p3.z - r.p2.z)); }
  }
  /** position the rocket will have at flight fraction `tau` (for camera rigs) */
  at(r: Rocket, tau: number, out = new THREE.Vector3()) { this.bez(r, Math.pow(clamp01(tau), 1.45), out); return out; }
  update(dt: number) {
    const n = Math.max(1, Math.ceil(dt / (1 / 60))), h = dt / n; this.clock += dt;
    const fin: Rocket[] = [], tan = new THREE.Vector3(), nz = new THREE.Vector3(), n1 = new THREE.Vector3(), prev = new THREE.Vector3();
    for (let s = 0; s < n; s++) {
      for (const r of this.list) {
        r.t += h; const tau = clamp01(r.t / r.T), u = Math.pow(tau, 1.45);
        prev.copy(r.pos); this.bez(r, u, r.pos, tan);
        if (tan.lengthSq() > 1e-8) tan.normalize(); else tan.copy(r.dir);
        // gentle sideways weave — low-frequency, fades in/out so the line stays clean
        const wv = r.amp * Math.pow(Math.sin(Math.PI * tau), 2) * Math.sin(r.phase + tau * 11);
        n1.copy(tan).cross(Y); if (n1.lengthSq() < 1e-6) n1.set(1, 0, 0); n1.normalize(); nz.copy(tan).cross(n1);
        r.pos.addScaledVector(n1, wv * Math.cos(r.phase)).addScaledVector(nz, wv * Math.sin(r.phase) * 0.6);
        r.speed = prev.distanceTo(r.pos) / Math.max(h, 1e-5);
        const move = _w.copy(r.pos).sub(prev); if (move.lengthSq() > 1e-10 && r.t > 0.04) tan.copy(move).normalize();
        r.dir.lerp(tan, 1 - Math.exp(-h * 16)).normalize();
        _q.setFromUnitVectors(Z, r.dir); r.q.slerp(_q, 1 - Math.exp(-h * 20));
        r.ignite = THREE.MathUtils.smoothstep(tau, 0.05, 0.14);
        if (r.ignite > 0.3 && r.t - r.lastPuff > 0.07) { r.lastPuff = r.t; this.trail(r.pos, _v.copy(r.dir).multiplyScalar(-1.4)); }
        if (tau >= 1) fin.push(r);
      }
      for (const r of this.list) { this.smoke.step(h, r.id, r.ignite > 0.1 ? r.pos : null); this.hot.step(h, r.id, r.ignite > 0.1 ? r.pos : null); this.smoke.head(r.id, r.pos); this.hot.head(r.id, r.pos); }
      for (const r of this.slots) if (r && !this.list.includes(r)) { this.smoke.step(h, r.id, null); this.hot.step(h, r.id, null); }
      for (const r of fin.splice(0)) { const i = this.list.indexOf(r); if (i >= 0) this.list.splice(i, 1); r.live = false; const p = r.pos.clone(); r.done?.(p); }
    }
    for (let i = 0; i < this.N; i++) {
      const r = this.slots[i];
      if (!r || !r.live) { this.body.setMatrixAt(i, ZERO); this.nose.setMatrixAt(i, ZERO); this.flame.setMatrixAt(i, ZERO); continue; }
      _m.compose(r.pos, r.q, _s.set(SM, SM, SM)); this.body.setMatrixAt(i, _m); this.nose.setMatrixAt(i, _m);
      const fl = 0.85 + 0.15 * Math.sin(this.clock * 70 + i * 2.3), sp = 0.7 + Math.min(1, r.speed / 55) * 0.8;
      _m.compose(r.pos, r.q, _s.set(SM * 1.3 * fl * r.ignite, SM * 1.3 * fl * r.ignite, SM * sp * (1.1 + 0.4 * fl) * r.ignite + 1e-4)); this.flame.setMatrixAt(i, _m);
    }
    for (const m of [this.body, this.nose, this.flame]) m.instanceMatrix.needsUpdate = true;
    if (this.camera) { this.camera.getWorldPosition(this.eye); this.smoke.update(this.eye); this.hot.update(this.eye); }
  }
}

// ------------------------------------------------------------------ skull-shaped bomb crater: scorched dish + pulsing ember skull
export class SkullCrater {
  readonly group = new THREE.Group(); private ember: THREE.Mesh; private t = 0; private age = 0;
  constructor(kit: Kit, size: number) {
    const dark = canvasTexture((x, S) => {
      const g = x.createRadialGradient(S / 2, S / 2, S * 0.05, S / 2, S / 2, S / 2); g.addColorStop(0, 'rgba(6,4,3,0.97)'); g.addColorStop(0.55, 'rgba(10,7,5,0.93)'); g.addColorStop(0.8, 'rgba(22,15,9,0.7)'); g.addColorStop(1, 'rgba(22,15,9,0)');
      x.fillStyle = g; x.fillRect(0, 0, S, S);
      x.strokeStyle = 'rgba(0,0,0,0.9)'; x.lineWidth = 3;
      for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + Math.sin(i * 7.1) * 0.2, r0 = S * (0.3 + 0.05 * Math.sin(i * 3.3)), r1 = S * (0.46 + 0.04 * Math.sin(i * 5.9)); x.beginPath(); x.moveTo(S / 2 + Math.cos(a) * r0, S / 2 + Math.sin(a) * r0); x.lineTo(S / 2 + Math.cos(a + 0.05) * r1, S / 2 + Math.sin(a + 0.05) * r1); x.stroke(); }
    }, 256, true);
    const emb = canvasTexture((x, S) => {
      x.fillStyle = '#000'; x.fillRect(0, 0, S, S);
      const p = S / 22, ox = S * 0.1, oy = S * 0.14;
      SKULL_PX.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '#') return; const e = (i * 7 + j * 13) % 6; x.fillStyle = e === 0 ? '#ffd070' : e < 3 ? '#ff7a1c' : '#ff4a10'; x.fillRect(Math.round(ox + i * p), Math.round(oy + j * p), Math.ceil(p), Math.ceil(p)); }));
      x.strokeStyle = '#ff6a18'; x.lineWidth = 3; x.beginPath(); x.arc(S / 2, S / 2, S * 0.47, 0, 7); x.stroke(); x.lineWidth = 1.5; x.strokeStyle = '#ffb040'; x.beginPath(); x.arc(S / 2, S / 2, S * 0.44, 0, 7); x.stroke();
    }, 256);
    if (dark) kit.own.push(dark); if (emb) kit.own.push(emb);
    const pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); kit.own.push(pg);
    const dm = new THREE.MeshBasicMaterial({ map: dark, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); kit.own.push(dm);
    const em = new THREE.MeshBasicMaterial({ map: emb, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: hdr(0xffffff, 1.2), polygonOffset: true, polygonOffsetFactor: -4 }); kit.own.push(em);
    const scorch = new THREE.Mesh(pg, dm); this.ember = new THREE.Mesh(pg, em); scorch.position.y = 0.035; this.ember.position.y = 0.05; scorch.renderOrder = 2; this.ember.renderOrder = 3;
    scorch.scale.set(size * 1.25, 1, size * 1.25); this.ember.scale.set(size * 0.82, 1, size * 0.82);
    this.group.add(scorch, this.ember); this.group.visible = false;
  }
  show() { this.group.visible = true; this.age = 0; }
  update(dt: number) {
    if (!this.group.visible) return; this.age += dt; this.t += dt;
    this.group.scale.setScalar(0.15 + ease(clamp01(this.age / 0.55)) * 0.85);
    (this.ember.material as THREE.MeshBasicMaterial).opacity = (0.65 + 0.35 * Math.sin(this.t * 3.1) * Math.sin(this.t * 1.7 + 1)) * clamp01(this.age / 0.4);
  }
}

// ------------------------------------------------------------------ assembled set
interface FlyPart { o: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; rest: boolean; r: number }
export class PunisherProps {
  readonly root = new THREE.Group(); readonly stage = new THREE.Group(); readonly kit = new Kit();
  readonly van: Van; readonly wall: THREE.Group; readonly field: MineField; readonly exo: Exo; readonly guns: [Gatling, Gatling]; readonly pods: [Pod, Pod]; readonly swarm: Swarm; readonly crater: SkullCrater;
  private belts: THREE.InstancedMesh[]; private fly: FlyPart[] = []; private hidden: { o: THREE.Object3D; v: boolean }[] = [];
  vanSpeed = 0; vanZ = -40; private beltPhase = 0; private shattered = false;
  constructor(scene: THREE.Scene, readonly O: THREE.Vector3, readonly F: THREE.Vector3, readonly R: THREE.Vector3, rig: Rig, lite: boolean, trail: (p: THREE.Vector3, v: THREE.Vector3) => void, camera: THREE.Camera | null = null) {
    scene.add(this.root);
    this.stage.position.copy(O); this.stage.rotation.y = Math.atan2(F.x, F.z); this.root.add(this.stage);
    this.van = new Van(this.kit, lite); this.van.group.position.set(1.5, 0, this.vanZ); this.stage.add(this.van.group);
    this.wall = buildWall(this.kit); this.wall.position.set(0, 0, 2.75); this.stage.add(this.wall);
    this.field = new MineField(this.kit, this.root, O, F, R, lite ? 10 : 18);
    this.exo = new Exo(this.kit, this.root, rig);
    const gR = new Gatling(this.kit), gL = new Gatling(this.kit); this.guns = [gR, gL];
    rig.gripR.add(gR.mount); rig.gripL.add(gL.mount); gR.mount.visible = gL.mount.visible = false;
    const pR = new Pod(this.kit, -1), pL = new Pod(this.kit, 1); this.pods = [pR, pL];
    pR.group.position.set(-0.4, 0.5, -0.02); pL.group.position.set(0.4, 0.5, -0.02); rig.j.chest.add(pR.group, pL.group); pR.group.visible = pL.group.visible = false; pR.open(0); pL.open(0);
    this.swarm = new Swarm(this.kit, this.root, lite ? 16 : 28, trail, camera);
    this.crater = new SkullCrater(this.kit, 11); this.crater.group.position.copy(O).addScaledVector(F, 1.0); this.crater.group.position.y = O.y; this.crater.group.rotation.y = Math.atan2(F.x, F.z) + Math.PI; this.root.add(this.crater.group);
    const bg = new THREE.BoxGeometry(0.075, 0.05, 0.12); this.kit.own.push(bg);
    const bm = new THREE.MeshStandardMaterial({ color: 0xe0b050, roughness: 0.4, metalness: 0.7, emissive: 0x3a1c06 }); this.kit.own.push(bm);
    this.belts = [0, 1].map(() => { const m = new THREE.InstancedMesh(bg, bm, 18); m.frustumCulled = false; m.visible = false; this.root.add(m); return m; });
  }
  /** van-local → world */
  vanPoint(x: number, y: number, z: number, out = new THREE.Vector3()) { return this.van.group.localToWorld(out.set(x, y, z)); }
  /** hide the stock in-hand/stowed firearms so the harness weapons own the silhouette */
  hideStock(hm: { hand?: Record<string, { group: THREE.Object3D }>; offPistol?: { group: THREE.Object3D }; stow?: Record<string, THREE.Object3D> } | undefined) {
    if (!hm) return; const list: THREE.Object3D[] = [];
    if (hm.hand) for (const g of Object.values(hm.hand)) list.push(g.group);
    if (hm.offPistol) list.push(hm.offPistol.group);
    if (hm.stow) list.push(...Object.values(hm.stow));
    for (const o of list) if (!this.hidden.some(h => h.o === o)) this.hidden.push({ o, v: o.visible });
    for (const h of this.hidden) h.o.visible = false;
  }
  /** hand Kastel's own firearms back (called when the harness is shed) */
  restoreStock() { for (const h of this.hidden) h.o.visible = h.v; this.hidden.length = 0; }
  /** the staged set sinks into the floor under a veil of dust so the arena hands back clean */
  sink(u: number) { this.root.position.y = -ease(clamp01(u)) * 7; }
  equip(on: boolean) { this.guns.forEach(g => (g.mount.visible = on)); this.belts.forEach(b => (b.visible = on)); this.exo.setWorn(on); this.pods.forEach(p => (p.group.visible = on)); }
  /** the C4 truck comes apart: every component keeps momentum and tumbles with gravity */
  shatterVan(power: number) {
    const V = this.van; V.group.scale.setScalar(1); this.shattered = true;
    for (const p of V.parts) {
      const wp = p.getWorldPosition(new THREE.Vector3()); this.root.attach(p);
      const out = wp.clone().sub(this.O).setY(0); if (out.lengthSq() < 0.01) out.copy(this.R); out.normalize();
      this.fly.push({ o: p, v: out.multiplyScalar(rnd(5, 12) * power).add(new THREE.Vector3(rnd(-3, 3), rnd(9, 20) * power, rnd(-3, 3))), w: new THREE.Vector3(rnd(-4, 4), rnd(-3, 3), rnd(-4, 4)), rest: false, r: 0.6 });
    }
    V.beams.forEach(b => (b.visible = false));
  }
  update(dt: number) {
    this.van.update(dt); this.field.update(dt); this.swarm.update(dt); this.crater.update(dt); this.guns.forEach(g => g.update(dt));
    if (!this.shattered) { this.van.group.position.z = this.vanZ; this.van.spinWheels(this.vanSpeed * dt); }
    for (const f of this.fly) {
      if (f.rest) continue; f.v.y -= 24 * dt; f.o.position.addScaledVector(f.v, dt); f.o.rotation.x += f.w.x * dt; f.o.rotation.y += f.w.y * dt; f.o.rotation.z += f.w.z * dt;
      if (f.o.position.y < f.r) { f.o.position.y = f.r; f.v.y *= -0.28; f.v.x *= 0.7; f.v.z *= 0.7; f.w.multiplyScalar(0.55); if (Math.abs(f.v.y) < 1.2) { f.rest = true; f.o.rotation.x *= 0.2; f.o.rotation.z *= 0.2; } }
    }
    this.beltPhase += dt * (this.guns[0].speed * 0.05);
    this.belts.forEach((b, i) => {
      if (!b.visible) return;
      const gun = this.guns[i], a = this.exo.arms[i].socket.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.15, 0)), c = gun.feed.getWorldPosition(new THREE.Vector3());
      const mid = a.clone().lerp(c, 0.5).add(new THREE.Vector3(0, -0.25, 0)).addScaledVector(this.R, i ? 0.2 : -0.2);
      for (let k = 0; k < 18; k++) {
        const u = (k / 18 + this.beltPhase) % 1, iu = 1 - u;
        _v.set(iu * iu * a.x + 2 * iu * u * mid.x + u * u * c.x, iu * iu * a.y + 2 * iu * u * mid.y + u * u * c.y, iu * iu * a.z + 2 * iu * u * mid.z + u * u * c.z);
        _w.set(2 * iu * (mid.x - a.x) + 2 * u * (c.x - mid.x), 2 * iu * (mid.y - a.y) + 2 * u * (c.y - mid.y), 2 * iu * (mid.z - a.z) + 2 * u * (c.z - mid.z)).normalize();
        _q.setFromUnitVectors(Z, _w); _m.compose(_v, _q, _s.set(1, 1, 1)); b.setMatrixAt(k, _m);
      }
      b.instanceMatrix.needsUpdate = true;
    });
  }
  dispose() {
    for (const h of this.hidden) h.o.visible = h.v; this.hidden.length = 0;
    this.guns.forEach(g => g.mount.removeFromParent()); this.pods.forEach(p => p.group.removeFromParent()); this.exo.worn.forEach(w => w.removeFromParent());
    this.root.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); });
    this.root.removeFromParent(); this.kit.free(); this.fly.length = 0;
  }
}
