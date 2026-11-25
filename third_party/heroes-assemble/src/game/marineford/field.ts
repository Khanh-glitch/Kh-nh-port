import * as THREE from 'three';
import { toonGrad } from '../rig';
import type { Collider } from '../world';
import { Battlefield, CORE_POS, PADS, type Structure } from '../war/battlefield';
import { B, BM, mergeBoxes, glowMat, type VB } from '../war/voxel';
import { rnd } from '../fx';

/**
 * Hải Quân Thành — a sea fortress. North: the Tổng Bộ (HQ) and the execution scaffold.
 * Centre: the great Oris-style plaza. South: the crescent bay, liquid until Kuzin freezes it.
 * Flanks: harbour docks, watchtowers, coastal batteries and barracks. The siege wall rises in chapter III.
 */
export const MF_HQ = new THREE.Vector3(0, 0, -66);
export const MF_SCAFFOLD = new THREE.Vector3(0, 0, -36);
export const MF_COAST_Z = 44;
export const MF_BATTERIES = [new THREE.Vector3(-58, 0, 22), new THREE.Vector3(58, 0, 22), new THREE.Vector3(-36, 0, -10), new THREE.Vector3(36, 0, -10)];
export const MF_GATES = [new THREE.Vector3(-30, 0, 8), new THREE.Vector3(0, 0, 4), new THREE.Vector3(30, 0, 8)];
/** Gangway on the plaza side, clear of the hull's blocking volumes. */
export const MF_BOARDING = new THREE.Vector3(CORE_POS.x, 0, CORE_POS.z - 11.5);
export const MF_BOARDING_RADIUS = 3.6;

export const MF_WARSHIPS = [
  new THREE.Vector3(-96, 0, 40), new THREE.Vector3(-70, 0, 86), new THREE.Vector3(-30, 0, 104), new THREE.Vector3(30, 0, 106),
  new THREE.Vector3(72, 0, 84), new THREE.Vector3(98, 0, 38), new THREE.Vector3(104, 0, -20), new THREE.Vector3(-104, 0, -22),
];

const smat = () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad(), color: 0xffffff });
export const STONE = [0xb9b2a4, 0xaea798, 0xc4bdae, 0xa39c8e], STONE_D = 0x8a8476, SLATE = 0x5a6070, WOOD = 0x7a5232, WOOD2 = 0x5c3c24,
  WALL = 0xd8d4c8, WALL2 = 0xb4b0a4, NAVY = 0x1f3f8a, TILE_R = 0x3a4a6a, IRON = 0x3c4048, IRON2 = 0x2a2d33, RED = 0xb8322a;

export class MarinefordField extends Battlefield {
  declare water: THREE.Mesh; declare waterMat: THREE.ShaderMaterial; declare ice: THREE.Group;
  declare coastColliders: Collider[]; declare wallStructs: Structure[]; declare gateStructs: Structure[];
  declare batteryStructs: Structure[]; declare warships: THREE.Group[]; declare scaffold: THREE.Group; declare prisoner: THREE.Group;
  declare frozen: boolean;
  readonly boardingRing = new THREE.Mesh(new THREE.RingGeometry(MF_BOARDING_RADIUS - .2, MF_BOARDING_RADIUS, 48),
    new THREE.MeshBasicMaterial({ color: 0x7fe6ff, side: THREE.DoubleSide, transparent: true, opacity: .9, depthWrite: false }));

  constructor(scene: THREE.Scene, wfx: ConstructorParameters<typeof Battlefield>[1]) {
    super(scene, wfx);
    this.boardingRing.position.copy(MF_BOARDING).setY(.12);
    this.boardingRing.rotation.x = -Math.PI / 2;
    this.boardingRing.visible = false;
    this.root.add(this.boardingRing);
  }

  // ================================================================== sky: smoke-streaked noon over the sea
  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uT: { value: 0 }, uFlash: { value: 0 }, uMood: { value: 0 } },
      vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vP; uniform float uT; uniform float uFlash; uniform float uMood;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){
          float y = vP.y;
          float q = floor(clamp(y,0.,1.)*22.)/22.;
          vec3 hor = mix(vec3(0.86,0.74,0.58), vec3(0.95,0.42,0.2), uMood), mid = mix(vec3(0.42,0.62,0.86), vec3(0.45,0.22,0.24), uMood), top = mix(vec3(0.16,0.32,0.62), vec3(0.12,0.06,0.12), uMood);
          vec3 c = mix(hor, mid, smoothstep(0.0,0.2,q));
          c = mix(c, top, smoothstep(0.2,0.75,q));
          vec2 uv = vP.xz/(abs(y)+0.3)*2.0;
          float cl = n(uv*1.2 + vec2(uT*0.03,0.)) * 0.6 + n(uv*2.8 - vec2(uT*0.05, uT*0.02))*0.4;
          cl = floor(cl*6.)/6.;
          c = mix(c, mix(vec3(0.95,0.95,0.96), vec3(0.3,0.2,0.2), uMood*0.8), smoothstep(0.5,0.85,cl)*smoothstep(0.03,0.3,y)*0.75);
          // war smoke columns rising off the fortress
          float sm = n(vec2(atan(vP.x, vP.z)*6., y*3. - uT*0.1));
          c = mix(c, vec3(0.22,0.2,0.22), smoothstep(0.62,0.9,sm)*smoothstep(0.35,0.02,y)*0.7);
          float sun = max(0., dot(vP, normalize(vec3(0.4, 0.55, -0.7))));
          c += vec3(1.0,0.85,0.55) * pow(sun, 40.) * 1.2;
          c += vec3(0.9,0.9,1.0) * uFlash * smoothstep(0.0,0.6,cl) * 0.6;
          if (y < 0.) c = vec3(0.08,0.2,0.32);
          gl_FragColor = vec4(pow(c, vec3(2.2)), 1.);
        }`,
    });
    this.root.add(new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), this.skyMat));
  }

  // ================================================================== island plaza + sea + ice
  buildGround() {
    // Sea: pixel-quantised waves, darkening when the bay freezes.
    this.waterMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uFrost: { value: 0 } },
      vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec2 vW; uniform float uT; uniform float uFrost;
        void main(){
          vec2 p = floor(vW*1.0)/1.0;
          float w = sin(p.x*0.21 + uT*1.3)*0.5 + sin(p.y*0.17 - uT*1.1)*0.5 + sin((p.x+p.y)*0.09 + uT*0.7);
          float s = step(1.15, w);
          vec3 deep = vec3(0.05,0.22,0.36), lite = vec3(0.12,0.42,0.58);
          vec3 c = mix(deep, lite, clamp(w*0.25+0.5,0.,1.)) + s*vec3(0.5,0.6,0.6);
          c = mix(c, vec3(0.62,0.84,0.95), uFrost*0.75);
          gl_FragColor = vec4(pow(c, vec3(2.2)), 1.);
        }`,
    });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), this.waterMat);
    this.water.position.y = -0.7;
    this.root.add(this.water);

    // Island slab: one instanced batch of 2×2 stone tiles (plaza) / slate (fortress) / planks (docks).
    const tiles: { x: number; z: number; c: number; h: number }[] = [];
    const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
    for (let x = -92; x <= 92; x += 2) for (let z = -92; z <= MF_COAST_Z - 2; z += 2) {
      const d = Math.hypot(x, z * 1.05);
      if (d > 94) continue;
      const r = hash(x, z);
      let c = STONE[Math.floor(r * 4)];
      const plaza = Math.abs(x) < 48 && z > -46 && z < 38;
      if (plaza && ((Math.abs(x) + Math.abs(z - 2)) % 16 < 2)) c = STONE_D;
      if (plaza && Math.hypot(x, z - 2) < 9 && Math.hypot(x, z - 2) > 7) c = TILE_R;
      if (z < -48) c = r < 0.5 ? SLATE : 0x646a78;
      if (Math.abs(x) > 64 && z > 10) c = r < 0.5 ? WOOD : WOOD2;
      if (d > 88) c = 0x6a6458;
      tiles.push({ x, z, c, h: d > 88 ? 1.8 : 1.2 + (r < 0.05 ? 0.06 : 0) });
    }
    const geo = new THREE.BoxGeometry(2, 1, 2).translate(0, -0.5, 0);
    const im = new THREE.InstancedMesh(geo, new THREE.MeshToonMaterial({ gradientMap: toonGrad() }), tiles.length);
    const m = new THREE.Matrix4(), col = new THREE.Color();
    tiles.forEach((t, i) => { m.makeScale(0.98, t.h, 0.98).setPosition(t.x, 0, t.z); im.setMatrixAt(i, m); im.setColorAt(i, col.set(t.c)); });
    im.receiveShadow = true;
    this.root.add(im);
    // seawall lip along the coast
    const lip: VB[] = [];
    for (let x = -86; x <= 86; x += 4) lip.push(B(4, 0.9, 1.2, x, -0.25, MF_COAST_Z - 0.4, x % 8 === 0 ? WALL2 : WALL));
    const lipMesh = new THREE.Mesh(mergeBoxes(lip), this.mat); lipMesh.receiveShadow = true; this.root.add(lipMesh);
    // coastline barrier while the bay is water
    this.coastColliders = [];
    for (let x = -90; x <= 90; x += 3) this.coastColliders.push({ x, z: MF_COAST_Z + 1.6, r: 1.9 });
    this.colliders.push(...this.coastColliders);
    this.frozen = false;

    // Frozen bay (hidden until Kuzin's Ice Age): jagged pale floes + pressure ridges
    this.ice = new THREE.Group();
    const floes: VB[] = [];
    for (let x = -100; x <= 100; x += 4) for (let z = MF_COAST_Z; z <= 120; z += 4) {
      if (Math.hypot(x, z) > 128) continue;
      const r = hash(x + 3, z + 7);
      floes.push(B(4.02, 0.4 + r * 0.25, 4.02, x, -0.2 + r * 0.12, z + 2, r < 0.3 ? 0xcfeaf6 : r < 0.7 ? 0xb8def0 : 0xe6f6fc));
    }
    for (let i = 0; i < 26; i++) { const x = rnd(-90, 90), z = rnd(56, 110); const s = rnd(1, 3); floes.push(B(s, s * 2.2, s * 0.8, x, s * 0.9, z, 0xe8fbff, false, rnd(-0.4, 0.4), rnd(0, 3), rnd(-0.4, 0.4))); }
    const iceMesh = new THREE.Mesh(mergeBoxes(floes), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad(), emissive: 0x16303a }));
    iceMesh.receiveShadow = true;
    this.ice.add(iceMesh);
    this.ice.visible = false;
    this.root.add(this.ice);
  }

  /** Kuzin's Ice Age: the bay hardens into a second battlefield. */
  setFrozen(on: boolean) {
    this.frozen = on;
    this.ice.visible = on;
    this.waterMat.uniforms.uFrost.value = on ? 1 : 0;
    for (const c of this.coastColliders) { const i = this.colliders.indexOf(c); if (i >= 0) this.colliders.splice(i, 1); }
    if (!on) this.colliders.push(...this.coastColliders);
  }

  // ================================================================== no mothership — the fleet is the sky threat
  buildMothership() { this.mother.visible = false; this.root.add(this.mother); }

  mkShip(kind: 'drop' | 'gun' | 'vtol'): THREE.Group {
    // drop = marine landing galleon, gun = bombardment frigate, vtol = pirate cutter
    const g = new THREE.Group();
    const body: VB[] = [], glow: VB[] = [];
    const hull = kind === 'vtol' ? 0x3a2a22 : 0x6a4a30, hull2 = kind === 'vtol' ? 0x2a1c16 : 0x4a3222, sail = kind === 'vtol' ? 0x2a2a2a : 0xf2f0ea;
    const L = kind === 'gun' ? 7 : 9;
    body.push(B(3.2, 1.6, L, 0, 0, 0, hull), B(2.6, 0.6, L - 1, 0, -0.9, 0, hull2), B(3.4, 0.3, L + 0.2, 0, 0.85, 0, kind === 'vtol' ? 0x1a1a1a : 0xf2f0ea), B(2.4, 1, 2, 0, 1.3, -L / 2 + 1.2, hull2));
    body.push(B(0.3, 7, 0.3, 0, 4.2, 0.5, WOOD2), B(4.6, 3.2, 0.15, 0, 4.8, 0.5, sail), B(3.4, 2, 0.15, 0, 7.4, 0.5, sail));
    if (kind !== 'vtol') body.push(B(1.2, 0.9, 0.16, 0, 4.8, 0.6, NAVY), B(0.12, 1.4, 0.16, 0, 4.8, 0.62, NAVY));
    else body.push(B(1.2, 1.2, 0.16, 0, 4.8, 0.6, 0xf2f0ea), B(0.6, 0.5, 0.17, 0, 4.9, 0.62, 0x1a1a1a));
    for (let i = -1; i <= 1; i++) body.push(...BM(0.3, 0.3, 0.6, 1.7, 0.2, i * 2, IRON2));
    glow.push(B(0.2, 0.2, 0.2, 0, 8.6, 0.5, kind === 'vtol' ? 0xffd27a : 0x7fd0ff, true));
    g.add(new THREE.Mesh(mergeBoxes(body), smat()), new THREE.Mesh(mergeBoxes(glow), glowMat(2.6)));
    g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true; });
    return g;
  }

  // ================================================================== far ring: crescent cliffs + fleet
  buildSkyline() {
    const cliff: VB[] = [];
    for (let a = -Math.PI * 0.92; a < -Math.PI * 0.08; a += 0.05) {
      const r = 132 + Math.sin(a * 7) * 6, h = 18 + Math.abs(Math.sin(a * 5)) * 22;
      cliff.push(B(9, h, 9, Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r, Math.random() < 0.5 ? 0x5a5448 : 0x4a463c));
    }
    // the ring of battlements over the cliffs
    for (let a = -Math.PI * 0.86; a < -Math.PI * 0.14; a += 0.09) cliff.push(B(6, 4, 2, Math.cos(a) * 124, 22, Math.sin(a) * 124, WALL2, false, 0, -a + Math.PI / 2, 0));
    const cm = new THREE.Mesh(mergeBoxes(cliff), this.mat); cm.receiveShadow = true;
    this.root.add(cm);
    // anchored warships ringing the bay (bombardment origins)
    this.warships = [];
    for (const p of MF_WARSHIPS) {
      const s = this.mkShip('gun'); s.scale.setScalar(2.4);
      s.position.copy(p).setY(-0.3); s.rotation.y = Math.atan2(-p.x, -p.z) + Math.PI / 2;
      this.root.add(s); this.warships.push(s);
    }
    // the allied pirate fleet behind the player's beachhead
    for (let i = 0; i < 6; i++) {
      const s = this.mkShip('vtol'); s.scale.setScalar(2.2 + (i % 2) * 0.4);
      s.position.set(-50 + i * 20 + rnd(-4, 4), -0.3, 122 + (i % 2) * 14); s.rotation.y = Math.PI + rnd(-0.3, 0.3);
      this.root.add(s);
    }
  }

  // ================================================================== HQ, execution scaffold, docks, plaza dressing
  buildDecor() {
    const hq: VB[] = [], gl: VB[] = [];
    const { x: hx, z: hz } = MF_HQ;
    // tiered fortress keep
    hq.push(B(56, 12, 18, hx, 6, hz - 4, WALL), B(44, 10, 14, hx, 17, hz - 6, WALL2), B(28, 9, 10, hx, 26.5, hz - 8, WALL), B(12, 8, 8, hx, 35, hz - 9, WALL2));
    hq.push(B(58, 1.2, 20, hx, 12.6, hz - 4, TILE_R), B(46, 1.2, 16, hx, 22.6, hz - 6, TILE_R), B(30, 1.2, 12, hx, 31.6, hz - 8, TILE_R), B(14, 1.4, 10, hx, 39.6, hz - 9, TILE_R));
    for (let i = -6; i <= 6; i++) { hq.push(B(1.6, 2.4, 0.3, hx + i * 4, 6, hz + 5.1, 0x2a3440)); hq.push(B(1.4, 2, 0.3, hx + i * 3.2, 17, hz + 1.1, 0x2a3440)); }
    hq.push(B(10, 6, 0.4, hx, 3, hz + 5.2, IRON2)); // gate
    hq.push(B(14, 3, 0.4, hx, 30, hz - 2.8, 0xf2f0ea), B(11, 1.2, 0.42, hx, 30.4, hz - 2.75, NAVY), B(1.5, 1.5, 0.43, hx - 4, 30, hz - 2.7, NAVY), B(1.5, 1.5, 0.43, hx + 4, 30, hz - 2.7, NAVY));
    // giant "JUSTICE" banner bars
    hq.push(B(5, 14, 0.2, hx - 18, 13, hz + 5.3, 0xf2f0ea), B(5, 14, 0.2, hx + 18, 13, hz + 5.3, 0xf2f0ea), B(3, 3, 0.22, hx - 18, 16, hz + 5.32, NAVY), B(3, 3, 0.22, hx + 18, 16, hz + 5.32, NAVY));
    gl.push(B(2, 0.6, 0.2, hx, 36, hz - 4.9, 0xffd27a, true));
    // grand stair from plaza to HQ
    for (let s = 0; s < 6; s++) hq.push(B(26 - s, 0.5, 2, hx, 0.25 + s * 0.5, hz + 9 + (5 - s) * 1.6, STONE_D));
    // execution scaffold
    const sc = new THREE.Group();
    const scB: VB[] = [B(10, 0.8, 6, 0, 9, 0, WOOD), ...BM(0.8, 9, 0.8, 4.4, 4.5, 2.4, WOOD2), ...BM(0.8, 9, 0.8, 4.4, 4.5, -2.4, WOOD2), B(10.4, 0.4, 0.4, 0, 6, 2.4, WOOD2), B(10.4, 0.4, 0.4, 0, 6, -2.4, WOOD2), B(0.5, 4, 0.5, 0, 11.4, -1, WOOD2), B(4, 0.5, 0.5, 0, 13.2, -1, WOOD2)];
    for (let s = 0; s < 10; s++) scB.push(B(3, 0.3, 0.9, 6.8, 0.15 + s * 0.9, 3.6 - s * 0.8, WOOD2));
    sc.add(new THREE.Mesh(mergeBoxes(scB), this.mat));
    this.prisoner = new THREE.Group();
    const pr: VB[] = [B(0.6, 0.8, 0.4, 0, 0.5, 0, 0xe8d090), B(0.4, 0.4, 0.4, 0, 1.2, 0, 0xe8b48a), B(0.5, 0.15, 0.5, 0, 1.45, 0, 0x2a2a2a), B(0.62, 0.3, 0.42, 0, -0.1, 0, 0x3a5a9a), ...BM(0.2, 0.4, 0.2, 0.15, -0.5, 0, 0x3a5a9a), B(0.9, 0.12, 0.12, 0, 0.6, -0.25, 0x6a6a6a)];
    this.prisoner.add(new THREE.Mesh(mergeBoxes(pr), this.mat));
    this.prisoner.position.set(0, 9.6, -0.6); this.prisoner.scale.setScalar(1.3);
    sc.add(this.prisoner);
    sc.position.copy(MF_SCAFFOLD);
    this.scaffold = sc;
    this.root.add(sc);
    this.colliders.push({ x: MF_SCAFFOLD.x - 4.4, z: MF_SCAFFOLD.z, r: 1.4 }, { x: MF_SCAFFOLD.x + 4.4, z: MF_SCAFFOLD.z, r: 1.4 });
    // docks & bollards on both flanks
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 3; k++) hq.push(B(6, 0.5, 16, sx * (70 + k * 2), 0.05, 26 + k * 4, WOOD), ...[0, 1, 2, 3].map(i => B(0.6, 1.2, 0.6, sx * (72 + k * 2), 0.4, 20 + i * 4 + k * 4, WOOD2)));
      for (let i = 0; i < 6; i++) hq.push(B(1.2, 1.4, 1.2, sx * (62 + rnd(0, 8)), 0.7, rnd(14, 38), WOOD2), B(1.3, 0.2, 1.3, sx * 66, 1.45, 18 + i * 3, IRON));
    }
    // plaza lamps & flags
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, r = 44;
      const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8 + 2;
      if (z > 36 || z < -44) continue;
      hq.push(B(0.3, 6, 0.3, x, 3, z, IRON2), B(2.2, 1.6, 0.08, x + 1.1, 5, z, 0xf2f0ea), B(0.8, 0.8, 0.1, x + 1.1, 5, z, NAVY));
    }
    const hm = new THREE.Mesh(mergeBoxes(hq), this.mat); hm.castShadow = true; hm.receiveShadow = true;
    this.root.add(hm, new THREE.Mesh(mergeBoxes(gl), glowMat(2.6)));
    for (let x = -26; x <= 26; x += 4) this.colliders.push({ x: hx + x, z: hz + 2, r: 3 });
    for (const x of [-27, -24, 24, 27]) this.colliders.push({ x: hx + x, z: hz - 2, r: 3 });
  }

  // ================================================================== destructibles
  buildStructures() {
    this.wallStructs = []; this.gateStructs = []; this.batteryStructs = [];
    const tower = (): VB[] => [B(3.4, 14, 3.4, 0, 7, 0, WALL), B(4.4, 1, 4.4, 0, 14.5, 0, WALL2), ...[0, 1, 2, 3].map(i => B(1, 1.2, 1, Math.cos(i * 1.57) * 1.8, 15.6, Math.sin(i * 1.57) * 1.8, WALL)), B(1, 1.6, 0.2, 0, 10, 1.75, 0x2a3440), B(0.2, 4, 0.2, 0, 18, 0, IRON2), B(2, 1.3, 0.1, 1, 19, 0, NAVY)];
    [[-48, -30], [48, -30], [-66, 4], [66, 4], [-30, -52], [30, -52]].forEach(([x, z], i) => this.addS('wt' + i, 'tower', x, z, 0, tower(), 520, 2.2));
    // coastal batteries: sandbag ring + heavy cannon (explosive powder store)
    const battery = (): VB[] => [B(7, 1.4, 7, 0, 0.7, 0, 0x8a7a5a), B(5.6, 1.6, 5.6, 0, 1.6, 0, 0x9a8a68), B(1.6, 1.6, 4.6, 0, 2.6, 0.8, IRON), B(1.1, 1.1, 2.4, 0, 2.9, 3.6, IRON2), B(2.6, 1, 1.8, 0, 2.4, -1.6, WOOD), ...BM(0.6, 0.6, 0.6, 2, 2.6, -2, 0x2a2a2a)];
    MF_BATTERIES.forEach((p, i) => { const s = this.addS('bat' + i, 'fuel', p.x, p.z, Math.atan2(-p.x, MF_COAST_Z + 40 - p.z), battery(), 900, 3.4, { explosive: true }); this.batteryStructs.push(s); });
    // barracks / armouries
    const barracks = (w: number, d: number): VB[] => [B(w, 6, d, 0, 3, 0, WALL), B(w + 0.6, 0.8, d + 0.6, 0, 6.4, 0, TILE_R), B(w - 1, 1.6, d - 1, 0, 7.4, 0, TILE_R), ...[-1, 0, 1].map(i => B(1.2, 1.6, 0.2, i * (w / 3.2), 3.4, d / 2 + 0.05, 0x2a3440)), B(1.6, 2.6, 0.2, 0, 1.3, -d / 2 - 0.05, WOOD2)];
    [[-54, -12, 0.2, 12, 8], [54, -12, -0.2, 12, 8], [-70, -36, 0.6, 10, 7], [70, -36, -0.6, 10, 7], [-20, -50, 0, 10, 6], [20, -50, 0, 10, 6]].forEach(([x, z, y, w, d], i) =>
      this.addS('bk' + i, 'building', x, z, y, barracks(w, d), 700, [[-w / 3, 0, d / 2.2], [0, 0, d / 2.2], [w / 3, 0, d / 2.2]]));
    // supply crates & powder kegs scattered as cover
    const crate = (c: number): VB[] => [B(2.4, 2.2, 2.4, 0, 1.1, 0, c), B(2.45, 0.2, 2.45, 0, 2.2, 0, WOOD2), B(2.46, 0.2, 0.2, 0, 1.1, 1.2, WOOD2)];
    [[-14, 20, WOOD], [16, 22, WOOD], [-40, 10, WOOD2], [42, 12, WOOD], [-8, -20, WOOD2], [10, -24, WOOD], [-44, -40, WOOD], [46, -44, WOOD2]].forEach(([x, z, c], i) => this.addS('cr' + i, 'container', x, z, rnd(0, 1.5), crate(c), 160, 1.6, { explosive: i % 3 === 0 }));
    // Bao Vây Tường — siege wall segments with three gates (raised in chapter III)
    const seg = (): VB[] => [B(12, 9, 2.4, 0, 4.5, 0, IRON), B(12.4, 1, 2.8, 0, 9.4, 0, IRON2), ...[-4, 0, 4].map(x => B(1, 6, 0.2, x, 4.5, 1.25, 0x5a606a)), B(3, 1, 0.22, 0, 7.6, 1.26, NAVY)];
    const gate = (): VB[] => [B(10, 10, 3, 0, 5, 0, 0x4a4e58), B(10.6, 1.4, 3.4, 0, 10.4, 0, IRON2), B(6, 7, 0.3, 0, 3.5, 1.6, 0x2a2d33), ...[-2, 0, 2].map(x => B(0.4, 7, 0.34, x, 3.5, 1.62, 0x6a6e78)), B(1.4, 1.4, 0.36, 0, 8.4, 1.64, 0xffc845)];
    const segXs = [-58, -46, -16, 14, 44, 56];
    segXs.forEach((x, i) => { const z = 6 + Math.abs(x) * 0.06; this.wallStructs.push(this.addS('wall' + i, 'wall', x, z, 0, seg(), 99999, [[-4.5, 0, 1.6], [-1.5, 0, 1.6], [1.5, 0, 1.6], [4.5, 0, 1.6]])); });
    MF_GATES.forEach((p, i) => this.gateStructs.push(this.addS('gate' + i, 'wall', p.x, p.z, 0, gate(), 1500, [[-3.5, 0, 1.8], [0, 0, 1.8], [3.5, 0, 1.8]])));
  }

  /** Siege walls: lowered (no colliders) / raised (blocking) / gates opened. */
  setWalls(state: 'down' | 'up' | 'breached') {
    for (const s of [...this.wallStructs, ...this.gateStructs]) {
      const gateOpen = state === 'breached' && this.gateStructs.includes(s);
      const visible = state !== 'down' && !gateOpen;
      s.grp.visible = visible; s.grp.position.y = 0;
      if (s.rubble) s.rubble.visible = gateOpen;
      s.alive = visible; s.topple = null; s.burning = false;
      s.hp = visible ? s.maxHp : 0;
      for (const c of s.colliders) { const i = this.colliders.indexOf(c); if (i >= 0) this.colliders.splice(i, 1); }
      if (visible) this.colliders.push(...s.colliders);
    }
  }

  buildPads() {
    // pirate launch springs (keep shared jump pad positions)
    for (const p of PADS) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(mergeBoxes([B(3, 0.3, 3, 0, 0.15, 0, WOOD), B(3.2, 0.2, 0.4, 0, 0.3, 1.4, RED), B(3.2, 0.2, 0.4, 0, 0.3, -1.4, RED)]), this.mat);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.25, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(2.4), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.42;
      g.add(base, ring); g.position.copy(p);
      this.root.add(g); this.padMeshes.push(ring);
    }
  }

  buildCore() {
    // The allied flagship "Bạch Long", rammed onto the seawall — the escape route to protect.
    const g = this.coreMesh;
    const hull: VB[] = [B(9, 4, 22, 0, 1, 0, 0xf2f0ea), B(8, 2, 20, 0, -1.5, 0, 0xd8d4c8), B(9.4, 0.5, 22.4, 0, 3.2, 0, 0x8a6a4a), B(6, 3, 6, 0, 4.6, -7, 0xf2f0ea), B(4, 2.2, 3, 0, 3.6, 11.5, 0xe8e4d8),
      B(0.6, 16, 0.6, 0, 11, 0, WOOD2), B(0.5, 12, 0.5, 0, 9, -6, WOOD2), B(10, 6, 0.2, 0, 12, 0, 0xf6f4ee), B(8, 4, 0.2, 0, 17, 0, 0xf6f4ee), B(3, 3, 0.25, 0, 12.4, 0.1, 0x1a1a1a), B(1.6, 0.8, 0.26, 0, 12, 0.12, 0xf2f0ea),
      ...BM(0.6, 0.6, 1.2, 4.6, 1.8, -4, IRON2), ...BM(0.6, 0.6, 1.2, 4.6, 1.8, 2, IRON2), ...BM(0.6, 0.6, 1.2, 4.6, 1.8, 8, IRON2)];
    g.add(new THREE.Mesh(mergeBoxes(hull), this.mat));
    g.add(new THREE.Mesh(mergeBoxes([B(0.4, 0.4, 0.4, 0, 19.4, 0, 0xffd27a, true)]), glowMat(2.8)));
    this.coreShield = new THREE.Mesh(new THREE.IcosahedronGeometry(9, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(1.2), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true }));
    this.coreShield.position.y = 3;
    g.add(this.coreShield);
    g.position.copy(CORE_POS).setY(-0.4); g.rotation.y = 0.35;
    g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true; });
    this.root.add(g);
    this.colliders.push({ x: CORE_POS.x, z: CORE_POS.z - 6, r: 4 }, { x: CORE_POS.x + 2, z: CORE_POS.z + 3, r: 4 });
  }

  buildFarBattle() {
    // pirates (varied colours) clash with marine lines on the far ice / outer quays
    const ally = mergeBoxes([B(0.5, 0.7, 0.35, 0, 1.15, 0, 0x7a3a2a), B(0.32, 0.32, 0.32, 0, 1.7, 0, 0xe8b48a), B(0.4, 0.8, 0.3, 0, 0.4, 0, 0x3a3a4a), B(0.06, 0.06, 0.8, 0.22, 1.2, 0.35, 0xc8ccd4), B(0.36, 0.1, 0.36, 0, 1.9, 0, 0xd8342a)])!;
    const foe = mergeBoxes([B(0.55, 0.65, 0.4, 0, 1.15, 0, 0xeceff4), B(0.3, 0.3, 0.3, 0, 1.65, 0.02, 0xe8b48a), B(0.4, 0.8, 0.3, 0, 0.4, 0, 0x1f3f8a), B(0.34, 0.1, 0.34, 0, 1.84, 0, 0xffffff), B(0.06, 0.08, 0.7, 0.22, 1.2, 0.35, 0x4a3a2a)])!;
    const N = 240;
    this.farAlly = new THREE.InstancedMesh(ally, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad() }), N);
    this.farFoe = new THREE.InstancedMesh(foe, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad() }), N);
    this.farAlly.frustumCulled = this.farFoe.frustumCulled = false;
    for (let i = 0; i < N * 2; i++) {
      const foeU = i >= N;
      const cl = (i % N) % 12;
      const a = (cl / 12) * Math.PI * 2 + rnd(-0.12, 0.12) + 0.2;
      const r = 94 + (foeU ? 9 : 0) + rnd(-4, 4) + (cl % 3) * 8;
      const home = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      this.far.push({ p: home.clone(), home, foe: foeU, ph: Math.random() * 10, dead: 0 });
    }
    this.root.add(this.farAlly, this.farFoe);
  }

  /** Sky mood: 0 = noon, 1 = burning dusk (late chapters). */
  setMood(m: number) { (this.skyMat.uniforms.uMood as { value: number }).value = m; }

  update(dt: number, t: number, cam: THREE.Vector3) {
    super.update(dt, t, cam);
    this.waterMat.uniforms.uT.value = t;
    for (let i = 0; i < this.warships.length; i++) { const s = this.warships[i]; s.position.y = -0.3 + Math.sin(t * 0.8 + i) * 0.25; s.rotation.z = Math.sin(t * 0.6 + i * 2) * 0.03; }
    this.prisoner.rotation.y = Math.sin(t * 0.5) * 0.15;
  }
}
