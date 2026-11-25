import * as THREE from 'three';
import { toonGrad } from '../rig';
import type { Collider } from '../world';
import { B, BM, mergeBoxes, glowMat, removeWarObject, type VB } from './voxel';
import type { WarFX } from './warFx';
import { rnd } from '../fx';

export const WAR_R = 84;
export const CORE_POS = new THREE.Vector3(0, 0, 54);
export const PLAYER_START = new THREE.Vector3(0, 0, 38);
export const COMMS_POS = new THREE.Vector3(44, 0, 20);
export const AA_POS = new THREE.Vector3(-44, 0, 24);
export const CRATER = new THREE.Vector3(0, 0, -16);
export const ANCHORS = [new THREE.Vector3(-58, 0, -12), new THREE.Vector3(58, 0, -16), new THREE.Vector3(0, 0, -66)];
export const LZ = [new THREE.Vector3(-28, 0, -34), new THREE.Vector3(28, 0, -36), new THREE.Vector3(0, 0, -50), new THREE.Vector3(-52, 0, -40), new THREE.Vector3(52, 0, -38), new THREE.Vector3(-40, 0, 2), new THREE.Vector3(40, 0, -2)];
export const PADS = [new THREE.Vector3(-22, 0, 16), new THREE.Vector3(22, 0, 16), new THREE.Vector3(-56, 0, 10), new THREE.Vector3(56, 0, 6), new THREE.Vector3(-22, 0, -44), new THREE.Vector3(22, 0, -46)];
export const MOTHER = new THREE.Vector3(0, 92, -175);

export type SKind = 'tower' | 'building' | 'wall' | 'fuel' | 'container' | 'hangar' | 'barrier';
export interface Structure {
  id: string; kind: SKind; pos: THREE.Vector3; r: number; yaw: number; height: number; hp: number; maxHp: number; alive: boolean;
  grp: THREE.Group; mesh: THREE.Mesh; rubble: THREE.Mesh | null; boxes: VB[]; colliders: Collider[]; cols: number[];
  topple: { t: number; dir: THREE.Vector3; axis: THREE.Vector3 } | null; explosive: boolean; shake: number; burning: boolean;
}
export interface BattleHooks { explode(p: THREE.Vector3, size: number): void; crush(a: THREE.Vector3, b: THREE.Vector3, w: number, s: Structure): void; collapsed(s: Structure): void }

const smat = () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad(), color: 0xffffff });

export class Battlefield {
  scene: THREE.Scene;
  wfx: WarFX;
  root = new THREE.Group();
  colliders: Collider[] = [];
  protected initialColliders: Collider[];
  structures: Structure[] = [];
  hooks: BattleHooks | null = null;
  skyMat!: THREE.ShaderMaterial;
  mother = new THREE.Group();
  motherGlow: THREE.Mesh[] = [];
  padMeshes: THREE.Mesh[] = [];
  farAlly!: THREE.InstancedMesh; farFoe!: THREE.InstancedMesh;
  far: { p: THREE.Vector3; home: THREE.Vector3; foe: boolean; ph: number; dead: number }[] = [];
  farIntensity = 1;
  lightning = 0;
  coreMesh = new THREE.Group();
  coreShield!: THREE.Mesh;
  protected mat = smat();
  protected _m = new THREE.Matrix4(); protected _q = new THREE.Quaternion(); protected _s = new THREE.Vector3(1, 1, 1); protected _v = new THREE.Vector3();

  constructor(scene: THREE.Scene, wfx: WarFX) {
    this.scene = scene; this.wfx = wfx;
    scene.add(this.root);
    this.root.visible = false;
    this.buildSky();
    this.buildGround();
    this.buildMothership();
    this.buildSkyline();
    this.buildDecor();
    this.buildStructures();
    this.buildPads();
    this.buildCore();
    this.buildFarBattle();
    this.initialColliders = [...this.colliders];
    this.wfx.rememberInitialFires();
  }

  reset() {
    this.colliders.splice(0, this.colliders.length, ...this.initialColliders);
    this.mother.visible = true; this.lightning = 0;
    this.coreShield.scale.setScalar(1);
    for (const u of this.far) { u.dead = 0; u.p.copy(u.home); }
    for (const s of this.structures) {
      s.hp = s.maxHp; s.alive = true; s.shake = 0; s.burning = false; s.topple = null;
      s.grp.rotation.set(0, s.yaw, 0); s.grp.visible = true; s.mesh.position.x = 0;
      if (s.rubble) {
        s.rubble.visible = false; s.rubble.position.copy(s.pos);
        s.rubble.scale.setScalar(1); s.rubble.rotation.set(0, 0, 0);
      }
    }
  }

  dispose() { removeWarObject(this.root); }

  // ================================================================== sky
  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uT: { value: 0 }, uFlash: { value: 0 } },
      vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vP; uniform float uT; uniform float uFlash;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){
          float y = vP.y;
          float q = floor(clamp(y,0.,1.)*24.)/24.;
          vec3 hor = vec3(0.62,0.24,0.16), mid = vec3(0.26,0.1,0.2), top = vec3(0.06,0.04,0.1);
          vec3 c = mix(hor, mid, smoothstep(0.0,0.22,q));
          c = mix(c, top, smoothstep(0.18,0.7,q));
          vec2 uv = vP.xz/(abs(y)+0.35)*2.2;
          float cl = n(uv*1.3 + vec2(uT*0.04,0.)) * 0.6 + n(uv*3.1 - vec2(uT*0.07, uT*0.02))*0.4;
          cl = floor(cl*6.)/6.;
          c = mix(c, vec3(0.16,0.08,0.11), smoothstep(0.45,0.8,cl)*smoothstep(0.02,0.25,y)*0.85);
          c += vec3(0.9,0.35,0.15) * smoothstep(0.6,0.95,cl) * smoothstep(0.25,0.0,y) * 0.4;
          // violet glow under the mothership (north)
          float m = max(0., dot(vP, normalize(vec3(0., 0.45, -1.))));
          c += vec3(0.5,0.18,0.7) * pow(m, 18.) * 0.9;
          c += vec3(0.75,0.7,1.0) * uFlash * smoothstep(0.0,0.6,cl) * 0.8;
          if (y < 0.) c = vec3(0.18,0.09,0.09);
          gl_FragColor = vec4(pow(c, vec3(2.2)), 1.);
        }`,
    });
    this.root.add(new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), this.skyMat));
  }

  // ================================================================== ground
  craters: { x: number; z: number; r: number }[] = [
    { x: CRATER.x, z: CRATER.z, r: 13 }, { x: -30, z: 10, r: 5 }, { x: 26, z: -6, r: 6 }, { x: -12, z: 30, r: 3.5 }, { x: 16, z: 34, r: 3 }, { x: -46, z: -26, r: 6 }, { x: 44, z: -48, r: 7 },
    { x: 8, z: -40, r: 4 }, { x: -64, z: 24, r: 5 }, { x: 62, z: 30, r: 4.5 }, { x: -20, z: -62, r: 6 }, { x: 34, z: 50, r: 4 },
  ];
  buildGround() {
    const R = 104;
    const block = new THREE.BoxGeometry(1, 1, 1).translate(0, -0.5, 0);
    const tile = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    type Tile = { x: number; z: number; c: number; h: number; dp: number };
    const sectors = new Map<string, Tile[]>();
    const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vn = (x: number, z: number) => { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz; const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1); const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz); return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz; };
    const DIRT = [0x5a4a3e, 0x524438, 0x5f5042, 0x4b3f35], BURN = [0x3d3a2c, 0x46442f, 0x34302a], CONC = [0x78746e, 0x6e6a65, 0x828079, 0x6a6660], ASPH = [0x35333a, 0x3b3940, 0x302e35];
    for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) {
      const d = Math.hypot(x, z);
      if (d > R) continue;
      const h1 = hash(x, z);
      let c = DIRT[Math.floor(h1 * 4)];
      const nz = vn(x * 0.08, z * 0.08);
      if (nz > 0.62) c = BURN[Math.floor(h1 * 3)];
      // base compound concrete
      const inBase = Math.abs(x) < 34 && z > -34 && z < 26;
      if (inBase && vn(x * 0.3 + 9, z * 0.3) > 0.22) c = CONC[Math.floor(h1 * 4)];
      if (inBase && (Math.abs(x % 8) < 0.5 || Math.abs(z % 8) < 0.5)) c = 0x5e5a55;
      // roads
      if (Math.abs(x) < 2.2 && z > -34) c = ASPH[Math.floor(h1 * 3)];
      if (Math.abs(x) < 0.3 && z > -34 && ((z + 200) % 4) < 2) c = 0xc9a43a;
      if (Math.abs(d - 46) < 2) c = ASPH[Math.floor(h1 * 3)];
      if (Math.abs(d - 46) < 0.25 && Math.floor(Math.atan2(z, x) * 30) % 2 === 0) c = 0xc9a43a;
      // line alpha trench strip
      if (Math.abs(z - 31) < 1.2 && Math.abs(x) < 30) c = 0x3e342c;
      let h = 0, dp = 1;
      for (const cr of this.craters) {
        const cd = Math.hypot(x - cr.x, z - cr.z);
        if (cd < cr.r * 0.85) { c = hash(x + 3, z) < 0.5 ? 0x2a2220 : 0x33282a; if (cd < cr.r * 0.3) c = 0x1e1816; }
        else if (cd < cr.r * 1.15) c = hash(x, z + 7) < 0.5 ? 0x6a5a4c : 0x7a6a58;
      }
      if (d > WAR_R + 1) { h = (vn(x * 0.15, z * 0.15) - 0.3) * 1.6 * Math.min(1, (d - WAR_R) / 10); c = nz > 0.5 ? 0x3a302a : 0x463a30; dp = 4; }
      if (h1 > 0.985) c = 0x8a7a6a;
      // The playable floor is flat, so only draw tile tops there. Sector bounds let
      // Three discard terrain behind the camera; keep the rocky blocks at the edge.
      const key = `${Math.floor(x / 24)},${Math.floor(z / 24)},${dp}`;
      let sector = sectors.get(key);
      if (!sector) sectors.set(key, sector = []);
      sector.push({ x, z, c, h: Math.max(0, h), dp });
    }
    const mat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGrad() });
    const col = new THREE.Color();
    for (const pts of sectors.values()) {
      const mesh = new THREE.InstancedMesh(pts[0].dp === 1 ? tile : block, mat, pts.length);
      pts.forEach((p, i) => { this._m.makeScale(1, p.dp, 1); this._m.setPosition(p.x, p.h, p.z); mesh.setMatrixAt(i, this._m); mesh.setColorAt(i, col.set(p.c)); });
      mesh.receiveShadow = true;
      this.root.add(mesh);
    }
    const far = new THREE.Mesh(new THREE.CircleGeometry(430, 40), new THREE.MeshBasicMaterial({ color: 0x2a1e1c }));
    far.rotation.x = -Math.PI / 2; far.position.y = -0.3;
    this.root.add(far);
  }

  // ================================================================== mothership
  buildMothership() {
    const body: VB[] = [], glow: VB[] = [];
    const H = 0x1f1a2c, H2 = 0x2c2440, H3 = 0x15111f;
    body.push(B(220, 16, 70, 0, 0, 0, H), B(180, 10, 110, 0, -6, 0, H2), B(120, 22, 40, 0, 12, -10, H3), B(60, 30, 26, 0, 22, -14, H), B(250, 6, 30, 0, -2, 40, H3));
    for (let i = -5; i <= 5; i++) { body.push(B(10, 18, 14, i * 20, -14, 30 + (i % 2) * 6, H2)); glow.push(B(6, 2, 8, i * 20, -23.5, 30 + (i % 2) * 6, 0xb36bff, true)); }
    for (let i = -3; i <= 3; i++) { body.push(B(8, 40, 8, i * 30, 16, -30, H3, false, 0.3)); glow.push(B(2, 30, 2, i * 30, 18, -26, 0x9dff3a, true, 0.3)); }
    glow.push(B(160, 1.5, 2, 0, -10.9, 55, 0xff3ad9, true), B(160, 1.5, 2, 0, -10.9, -55, 0xff3ad9, true), B(30, 2, 30, 0, -11.5, 10, 0x9dff3a, true));
    body.push(...BM(60, 4, 30, 140, 0, 10, H2, false, 0, 0, 0.15), ...BM(30, 3, 20, 175, 4, 10, H, false, 0, 0, 0.3));
    const bm = new THREE.Mesh(mergeBoxes(body), smat());
    const gm = new THREE.Mesh(mergeBoxes(glow), glowMat(2.6));
    this.mother.add(bm, gm);
    this.motherGlow.push(gm);
    // tractor beams falling far behind the field
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(3, 6, 95, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb36bff).multiplyScalar(1.4), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      b.position.set((i - 1) * 60, -50, 30);
      this.mother.add(b);
    }
    this.mother.position.copy(MOTHER);
    this.mother.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { (m.material as THREE.Material & { fog?: boolean }).fog = false; } });
    this.root.add(this.mother);
  }
  mkShip(kind: 'drop' | 'gun' | 'vtol'): THREE.Group {
    const g = new THREE.Group();
    const body: VB[] = [], glow: VB[] = [];
    if (kind === 'drop') {
      body.push(B(4, 2.2, 9, 0, 0, 0, 0x2a2140), B(5.5, 1, 6, 0, -1, -0.5, 0x3d2f5c), B(2.6, 1.6, 3, 0, 1.4, 2, 0x1a1428), ...BM(5, 0.5, 3.2, 4.2, 0.2, -1, 0x2a2140, false, 0, 0, 0.2), ...BM(1.2, 1.2, 2.4, 6.4, 0.6, -1.5, 0x3d2f5c));
      glow.push(...BM(0.9, 0.9, 0.4, 6.4, 0.6, -2.8, 0x9dff3a, true), B(2, 0.3, 4, 0, -1.6, 0, 0xb36bff, true), B(1.8, 0.4, 0.2, 0, 1.6, 3.55, 0x9dff3a, true));
    } else if (kind === 'gun') {
      body.push(B(1.6, 1, 5, 0, 0, 0, 0x2a2140), ...BM(3.4, 0.25, 1.8, 2.1, 0, -0.8, 0x3d2f5c, false, 0, 0, -0.15), B(0.8, 0.8, 1.6, 0, 0.6, 1.2, 0x1a1428));
      glow.push(...BM(0.4, 0.4, 0.3, 1.2, 0, -2.6, 0xff3ad9, true), B(0.6, 0.2, 0.1, 0, 0.6, 2.02, 0x9dff3a, true));
    } else {
      body.push(B(1.8, 1.4, 6, 0, 0, 0, 0x5a6670), B(1.4, 0.8, 2, 0, 0.9, 1.6, 0x3a4650), ...BM(4, 0.3, 2, 2.6, 0.2, -0.6, 0x6a7680), ...BM(1, 1, 1.6, 4.4, 0.3, -0.6, 0x4a5660), B(0.3, 1.4, 1.4, 0, 1.2, -2.6, 0x5a6670));
      glow.push(...BM(0.7, 0.7, 0.3, 4.4, 0.3, -1.45, 0x7fe6ff, true), B(1.2, 0.3, 0.1, 0, 0.95, 2.62, 0x7fe6ff, true));
    }
    g.add(new THREE.Mesh(mergeBoxes(body), smat()), new THREE.Mesh(mergeBoxes(glow), glowMat(2.6)));
    g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true; });
    return g;
  }

  // ================================================================== skyline (outside the playable ring)
  buildSkyline() {
    const body: VB[] = [];
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * Math.PI * 2 + rnd(-0.03, 0.03);
      const d = rnd(118, 200);
      const w = rnd(6, 16), h = rnd(10, 46), dd = rnd(6, 14);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const tone = [0x2b2228, 0x332a30, 0x241d22][i % 3];
      body.push(B(w, h, dd, x, h / 2 - 1, z, tone, false, 0, a, rnd(-0.08, 0.08)));
      if (i % 3 === 0) body.push(B(w * 0.6, h * 0.3, dd * 0.6, x + rnd(-2, 2), h + h * 0.1, z, tone, false, rnd(-0.3, 0.3), a, rnd(-0.4, 0.4)));
      if (i % 4 === 1) this.wfx.addFire(new THREE.Vector3(x, h, z), 3.5);
    }
    const m = new THREE.Mesh(mergeBoxes(body), smat());
    this.root.add(m);
  }

  // ================================================================== decor (static, merged)
  buildDecor() {
    const body: VB[] = [], glow: VB[] = [];
    const rubbleCols = [0x6a625a, 0x5a524c, 0x7a7068, 0x4a423e, 0x8a3a2a];
    // HQ wreck in the crater: broken tower segments + twisted girders
    const cx = CRATER.x, cz = CRATER.z;
    body.push(B(9, 5, 9, cx - 2, 1.5, cz + 1, 0x5a5a62, false, 0.2, 0.4, 0.15), B(6, 14, 6, cx + 4, 3, cz - 3, 0x6a6a72, false, 1.2, 0.3, 0.2), B(5, 10, 5, cx - 6, 2, cz - 4, 0x4a4a52, false, 0.9, -0.8, 0.4));
    body.push(B(3, 0.6, 3, cx + 4, 6, cz - 9, 0x2a2a30, false, 1.2, 0.3, 0.2), B(10, 0.8, 1, cx, 4.5, cz + 2, 0x3a3a40, false, 0.4, 1.2, 0.6));
    glow.push(B(0.8, 0.8, 0.8, cx - 1, 4.4, cz + 1, 0x7fe6ff, true), B(5, 0.25, 0.25, cx + 2, 3.2, cz - 1, 0x7fe6ff, true, 0.3, 0.6, 0.2));
    for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), r = rnd(2, 11); body.push(B(rnd(0.2, 0.4), rnd(3, 9), rnd(0.2, 0.4), cx + Math.cos(a) * r, rnd(0.5, 2), cz + Math.sin(a) * r, 0x3a3436, false, rnd(-1.2, 1.2), rnd(0, 3), rnd(-1.2, 1.2))); }
    for (let i = 0; i < 6; i++) this.wfx.addFire(new THREE.Vector3(cx + rnd(-8, 8), rnd(0.5, 3), cz + rnd(-8, 8)), rnd(1, 2.2));
    this.colliders.push({ x: cx, z: cz, r: 9.5 });
    // scattered rubble & girders
    for (let i = 0; i < 260; i++) {
      const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * (WAR_R - 2);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.hypot(x - PLAYER_START.x, z - PLAYER_START.z) < 6 || Math.hypot(x - CORE_POS.x, z - CORE_POS.z) < 8) continue;
      const s = rnd(0.25, 0.9);
      body.push(B(s, s * rnd(0.4, 0.9), s * rnd(0.6, 1.3), x, s * 0.3, z, rubbleCols[i % 5], false, rnd(-0.4, 0.4), rnd(0, 3), rnd(-0.4, 0.4)));
      if (i % 9 === 0) body.push(B(0.18, rnd(2, 4), 0.18, x + 0.4, 0.6, z, 0x3a3436, false, rnd(0.6, 1.3), rnd(0, 3), rnd(-0.5, 0.5)));
    }
    // line alpha: sandbags + tank traps
    for (let x = -28; x <= 28; x += 1.2) {
      if (Math.abs(x) < 3 || Math.abs(Math.abs(x) - 14) < 1.5) continue;
      body.push(B(1.1, 0.45, 0.6, x, 0.22, 29.6, 0x8a7a58), B(1.0, 0.4, 0.55, x + 0.5, 0.62, 29.6, 0x7a6c4e));
    }
    this.colliders.push(...[-24, -18, -8, 8, 18, 24].map((x) => ({ x, z: 29.6, r: 1.6 })));
    for (let i = 0; i < 14; i++) { const x = -26 + i * 4 + rnd(-1, 1), z = 25 + rnd(-1, 1); body.push(B(0.18, 1.3, 0.18, x, 0.5, z, 0x2a2a2e, false, 0.6, 0, 0.6), B(0.18, 1.3, 0.18, x, 0.5, z, 0x2a2a2e, false, -0.6, 0, 0.6), B(0.18, 1.3, 0.18, x, 0.5, z, 0x2a2a2e, false, 0, 0, -0.8)); }
    // burnt vehicles (tanks / jets) with colliders
    const wrecks: [number, number, number, number][] = [[-14, 18, 0.4, 0], [12, 12, -0.6, 0], [-34, 34, 1.2, 1], [30, 38, -0.4, 0], [-6, -38, 0.3, 1], [46, 4, 0.9, 0], [-50, -4, -0.2, 1], [18, -58, 0.6, 0]];
    for (const [x, z, yaw, jet] of wrecks) {
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const P = (lx: number, lz: number): [number, number] => [x + lx * cy + lz * sy, z - lx * sy + lz * cy];
      if (!jet) {
        let [a, b] = P(0, 0); body.push(B(2.4, 0.9, 3.6, a, 0.55, b, 0x3e4430, false, 0, yaw, 0.08));
        [a, b] = P(0, -0.2); body.push(B(1.5, 0.7, 1.6, a, 1.3, b, 0x343a28, false, 0, yaw + 0.5, 0));
        [a, b] = P(0.3, 1.2); body.push(B(0.2, 0.2, 2.4, a, 1.35, b, 0x22251c, false, -0.3, yaw + 0.5, 0));
        this.colliders.push({ x, z, r: 1.9 });
      } else {
        let [a, b] = P(0, 0); body.push(B(1.4, 1.1, 7, a, 0.6, b, 0x5a6066, false, 0.1, yaw, 0.3));
        [a, b] = P(2.5, -0.6); body.push(B(4, 0.2, 2.2, a, 0.3, b, 0x4a5056, false, 0, yaw, 0.4));
        [a, b] = P(-2.2, -0.4); body.push(B(3, 0.2, 2, a, 0.9, b, 0x3a4046, false, 0.2, yaw, -0.6));
        this.colliders.push({ x, z, r: 2.2 });
      }
      this.wfx.addFire(new THREE.Vector3(x, 0.8, z), rnd(0.6, 1.1));
    }
    const m = new THREE.Mesh(mergeBoxes(body), this.mat); m.castShadow = true; m.receiveShadow = true;
    this.root.add(m, new THREE.Mesh(mergeBoxes(glow), glowMat(2.4)));
    for (let i = 0; i < 18; i++) { const a = rnd(0, 6.28), r = rnd(10, WAR_R - 6); this.wfx.addFire(new THREE.Vector3(Math.cos(a) * r, 0.2, Math.sin(a) * r), rnd(0.5, 1.4)); }
  }

  // ================================================================== destructible structures
  protected addS(id: string, kind: SKind, x: number, z: number, yaw: number, boxes: VB[], hp: number, cr: number | [number, number, number][], opts: { explosive?: boolean } = {}) {
    const grp = new THREE.Group();
    grp.position.set(x, 0, z); grp.rotation.y = yaw;
    const mesh = new THREE.Mesh(mergeBoxes(boxes), this.mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    grp.add(mesh);
    this.root.add(grp);
    let height = 0; for (const b of boxes) height = Math.max(height, b.y + b.h / 2);
    const colliders: Collider[] = typeof cr === 'number' ? [{ x, z, r: cr }] : cr.map(([lx, lz, r]) => ({ x: x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z: z - lx * Math.sin(yaw) + lz * Math.cos(yaw), r }));
    this.colliders.push(...colliders);
    const cols = [...new Set(boxes.map((b) => b.c))].slice(0, 5);
    let maxR = 0; for (const c of colliders) maxR = Math.max(maxR, Math.hypot(c.x - x, c.z - z) + c.r);
    // rubble pile prepared in advance
    const rb: VB[] = [];
    const n = Math.min(24, 6 + Math.round(maxR * 3));
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * maxR * 0.9; const s = rnd(0.4, 1.3); rb.push(B(s, s * rnd(0.4, 0.9), s * rnd(0.7, 1.2), Math.cos(a) * r, s * 0.25, Math.sin(a) * r, cols[i % cols.length], false, rnd(-0.3, 0.3), rnd(0, 3), rnd(-0.3, 0.3))); }
    const rubble = new THREE.Mesh(mergeBoxes(rb), this.mat); rubble.visible = false; rubble.receiveShadow = true; rubble.position.set(x, 0, z);
    this.root.add(rubble);
    const s: Structure = { id, kind, pos: new THREE.Vector3(x, 0, z), r: maxR, yaw, height, hp, maxHp: hp, alive: true, grp, mesh, rubble, boxes, colliders, cols, topple: null, explosive: !!opts.explosive, shake: 0, burning: false };
    this.structures.push(s);
    return s;
  }
  buildStructures() {
    const CON = 0x7a766e, CON2 = 0x625e58, MET = 0x4a4e56, MET2 = 0x3a3e46, RUST = 0x7a4a32, WIN = 0x2a3440, RED = 0xa83a2a;
    // hangars (big, partially collapsed shells)
    const hangar = (): VB[] => [B(14, 0.8, 18, 0, 6.6, 0, MET, false, 0, 0, 0.06), ...BM(0.8, 6.4, 18, 7, 3.2, 0, CON2), B(14, 6, 0.6, 0, 3, -9, CON), B(5, 6, 0.6, -4.5, 3, 9, CON), B(3, 2, 0.6, 4, 5, 9, CON), B(6, 0.5, 0.5, 2, 6, 6, RUST, false, 0.3, 0, 0.6), B(12, 0.5, 0.5, 0, 6.2, -3, MET2)];
    this.addS('hangarW', 'hangar', -36, -6, 0.2, hangar(), 900, [[-6, 0, 2.6], [6, 0, 2.6], [0, -8, 2.5], [-4, 8, 2], [0, 0, 3.5], [-6, -6, 2.4], [6, -6, 2.4], [6, 6, 2], [-6, 6, 2]]);
    this.addS('hangarE', 'hangar', 36, -14, -0.3, hangar(), 900, [[-6, 0, 2.6], [6, 0, 2.6], [0, -8, 2.5], [-4, 8, 2], [0, 0, 3.5], [-6, -6, 2.4], [6, -6, 2.4], [6, 6, 2], [-6, 6, 2]]);
    // comms tower (lattice) — topples
    const comm: VB[] = [B(3, 0.6, 3, 0, 0.3, 0, CON2)];
    for (let i = 0; i < 4; i++) { const sx = i % 2 ? 1 : -1, sz = i < 2 ? 1 : -1; comm.push(B(0.25, 16, 0.25, sx * 0.9, 8.3, sz * 0.9, MET, false, -sz * 0.05, 0, sx * 0.05)); }
    for (let y = 2; y < 16; y += 2.2) comm.push(B(2, 0.15, 0.15, 0, y, 0.9, MET2), B(2, 0.15, 0.15, 0, y, -0.9, MET2), B(0.15, 0.15, 2, 0.9, y, 0, MET2), B(0.15, 0.15, 2, -0.9, y, 0, MET2));
    comm.push(B(2.6, 0.4, 2.6, 0, 16.4, 0, MET), B(0.2, 3, 0.2, 0, 18, 0, MET), B(3, 1.6, 0.3, 0, 17, 0.6, 0x8a8a92, false, -0.4), B(0.5, 0.5, 0.5, 0, 19.6, 0, RED));
    this.addS('comms', 'tower', COMMS_POS.x + 4, COMMS_POS.z - 3, 0, comm, 380, 1.6);
    // watch towers
    const watch = (): VB[] => [...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => B(0.3, 8, 0.3, sx * 1.1, 4, sz * 1.1, MET2))), B(3.2, 0.4, 3.2, 0, 8.2, 0, CON2), B(3.2, 1.2, 0.2, 0, 9, 1.5, MET), B(3.2, 1.2, 0.2, 0, 9, -1.5, MET), B(3.6, 0.3, 3.6, 0, 10.6, 0, RUST), B(0.6, 0.4, 0.8, 1, 9.2, 1.2, 0x222222)];
    [[-30, 40], [30, 42], [-62, -30], [64, -24], [-12, -52], [40, 60]].forEach(([x, z], i) => this.addS('watch' + i, 'tower', x, z, rnd(0, 3), watch(), 220, 1.5));
    // office blocks (ruined)
    const block = (w: number, h: number, d: number): VB[] => {
      const r: VB[] = [B(w, h, d, 0, h / 2, 0, CON)];
      for (let y = 1.5; y < h - 0.5; y += 2.2) { r.push(B(w + 0.05, 0.7, d * 0.8, 0, y, 0, WIN), B(w * 0.8, 0.7, d + 0.05, 0, y, 0, WIN)); }
      r.push(B(w * 0.6, 1.2, d * 0.5, w * 0.15, h + 0.4, d * 0.1, CON2, false, 0.2, 0, 0.3), B(w + 0.3, 0.3, d + 0.3, 0, h, 0, CON2));
      return r;
    };
    this.addS('blockA', 'building', -18, -30, 0.1, block(6, 9, 6), 520, 3.4);
    this.addS('blockB', 'building', 18, -28, -0.2, block(7, 7, 5), 480, 3.4);
    this.addS('blockC', 'building', -54, 36, 0.5, block(8, 6, 6), 460, 4.2);
    this.addS('blockD', 'building', 56, 36, -0.4, block(6, 10, 6), 540, 3.6);
    this.addS('blockE', 'building', -62, -48, 0.3, block(7, 8, 7), 500, 4);
    this.addS('blockF', 'building', 60, -54, -0.6, block(8, 7, 6), 500, 4.2);
    // AA battery emplacement
    this.addS('aa', 'building', AA_POS.x - 3, AA_POS.z - 3, 0.6, [B(5, 1, 5, 0, 0.5, 0, CON2), B(2.4, 1.4, 2.4, 0, 1.7, 0, MET), ...BM(0.3, 0.3, 3.4, 0.5, 2.4, 1.4, MET2, false, -0.5), B(1, 1, 1, 0, 2.7, -0.6, RED)], 400, 2.8);
    // fuel tanks (explosive)
    const tank = (): VB[] => [B(2.2, 3.2, 2.2, 0, 1.6, 0, 0xb8b2a4), B(2.3, 0.3, 2.3, 0, 2.4, 0, RED), B(2.3, 0.3, 2.3, 0, 0.8, 0, RED), B(0.6, 0.6, 0.6, 0, 3.4, 0, MET)];
    [[-20, 8], [-23, 10], [22, 2], [25, 4], [-48, -28], [50, -32], [-8, 46], [10, 46], [-66, 8], [66, 12]].forEach(([x, z], i) => this.addS('fuel' + i, 'fuel', x, z, 0, tank(), 70, 1.3, { explosive: true }));
    // containers
    const cont = (c: number): VB[] => [B(2.4, 2.5, 6, 0, 1.25, 0, c), B(2.45, 0.2, 6.05, 0, 2.4, 0, 0x2a2a2a), ...[-2, 0, 2].map((z) => B(2.46, 2.2, 0.15, 0, 1.2, z, 0x2a2a2a))];
    [[-8, 4, 0.3, 0x2a5a8a], [10, -2, 1.2, 0x8a3a2a], [-44, 14, 0.8, 0x3a6a3a], [42, 12, -0.5, 0x8a6a2a], [-30, -50, 1.4, 0x5a2a6a], [30, -52, 0.2, 0x2a5a8a], [-70, -10, 0.6, 0x8a3a2a], [70, -6, -0.9, 0x3a6a3a]].forEach(([x, z, y, c], i) => this.addS('cont' + i, 'container', x, z, y, cont(c), 160, [[0, -2, 1.5], [0, 0, 1.5], [0, 2, 1.5]]));
    // concrete barriers along the defense line (destructible cover)
    [[-14, 28], [14, 28], [0, 27], [-38, 30], [38, 30]].forEach(([x, z], i) => this.addS('bar' + i, 'barrier', x, z, 0, [B(4, 1.4, 0.8, 0, 0.7, 0, CON), B(3.6, 0.3, 0.9, 0, 1.45, 0, CON2), B(0.8, 0.4, 0.82, -1.2, 1.0, 0, 0xc9a43a)], 140, [[-1.4, 0, 0.9], [0, 0, 0.9], [1.4, 0, 0.9]]));
  }

  // ================================================================== jump pads & shield core
  buildPads() {
    for (const p of PADS) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(mergeBoxes([B(3, 0.25, 3, 0, 0.12, 0, 0x3a3e46), B(3.4, 0.15, 0.4, 0, 0.1, 1.6, 0xc9a43a), B(3.4, 0.15, 0.4, 0, 0.1, -1.6, 0xc9a43a)]), this.mat);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.25, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7fe6ff).multiplyScalar(2.4), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.27;
      g.add(base, ring); g.position.copy(p);
      this.root.add(g);
      this.padMeshes.push(ring);
    }
  }
  buildCore() {
    const g = this.coreMesh;
    g.add(new THREE.Mesh(mergeBoxes([B(6, 0.6, 6, 0, 0.3, 0, 0x4a4e56), B(4, 1.2, 4, 0, 1.2, 0, 0x5a5e66), B(1.6, 3, 1.6, 0, 3, 0, 0x6a6e76), ...[0, 1, 2, 3].map((i) => B(0.5, 4, 0.5, Math.cos(i * 1.57 + 0.78) * 2.6, 2, Math.sin(i * 1.57 + 0.78) * 2.6, 0x3a3e46))]), this.mat));
    g.add(new THREE.Mesh(mergeBoxes([B(1, 1, 1, 0, 4.9, 0, 0x7fe6ff, true), ...[0, 1, 2, 3].map((i) => B(0.3, 0.3, 0.3, Math.cos(i * 1.57 + 0.78) * 2.6, 4.2, Math.sin(i * 1.57 + 0.78) * 2.6, 0x7fe6ff, true))]), glowMat(2.8)));
    this.coreShield = new THREE.Mesh(new THREE.IcosahedronGeometry(7.5, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7fe6ff).multiplyScalar(1.3), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true }));
    this.coreShield.position.y = 1;
    g.add(this.coreShield);
    g.position.copy(CORE_POS);
    this.root.add(g);
    this.colliders.push({ x: CORE_POS.x, z: CORE_POS.z, r: 3.2 });
  }

  // ================================================================== far-field crowd battle (pure spectacle)
  buildFarBattle() {
    const ally = mergeBoxes([B(0.5, 0.7, 0.35, 0, 1.15, 0, 0x4a6a8a), B(0.32, 0.32, 0.32, 0, 1.7, 0, 0x3a4a5a), B(0.4, 0.8, 0.3, 0, 0.4, 0, 0x2a3440), B(0.08, 0.1, 0.7, 0.2, 1.2, 0.35, 0x222222)])!;
    const foe = mergeBoxes([B(0.55, 0.65, 0.4, 0, 1.15, 0, 0x3d2f5c), B(0.3, 0.3, 0.45, 0, 1.65, 0.08, 0x2a2140), B(0.4, 0.8, 0.3, 0, 0.4, 0, 0x2a2140), B(0.1, 0.06, 0.04, 0, 1.68, 0.32, 0x9dff3a)])!;
    const N = 240;
    this.farAlly = new THREE.InstancedMesh(ally, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad() }), N);
    this.farFoe = new THREE.InstancedMesh(foe, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad() }), N);
    this.farAlly.frustumCulled = this.farFoe.frustumCulled = false;
    for (let i = 0; i < N * 2; i++) {
      const foeU = i >= N;
      const cl = (i % N) % 12;
      const a = (cl / 12) * Math.PI * 2 + rnd(-0.12, 0.12) + 0.2;
      const r = 94 + (foeU ? 9 : 0) + rnd(-4, 4) + (cl % 3) * 10;
      const home = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      this.far.push({ p: home.clone(), home, foe: foeU, ph: Math.random() * 10, dead: 0 });
    }
    this.root.add(this.farAlly, this.farFoe);
  }

  // ================================================================== damage & destruction
  damage(s: Structure, dmg: number, dir?: THREE.Vector3) {
    if (!s.alive) return;
    s.hp -= dmg; s.shake = Math.min(0.4, s.shake + dmg * 0.01);
    if (s.hp <= s.maxHp * 0.5 && !s.burning && s.kind !== 'barrier' && s.kind !== 'container') { s.burning = true; this.wfx.addFire(s.pos.clone().setY(Math.min(4, s.height * 0.6)), 1.2); }
    if (s.hp <= 0) this.destroy(s, dir);
  }
  destroy(s: Structure, dir?: THREE.Vector3) {
    if (!s.alive) return;
    s.alive = false;
    for (const c of s.colliders) { const i = this.colliders.indexOf(c); if (i >= 0) this.colliders.splice(i, 1); }
    const d = (dir ? dir.clone().setY(0) : new THREE.Vector3(rnd(-1, 1), 0, rnd(-1, 1)));
    if (d.lengthSq() < 0.01) d.set(1, 0, 0);
    d.normalize();
    if (s.kind === 'tower') { s.topple = { t: 0, dir: d, axis: new THREE.Vector3(d.z, 0, -d.x) }; this.wfx.smokePuff(s.pos, 10, 1.4, 0x6a5e56, 1.5); return; }
    this.breakApart(s, d);
  }
  protected breakApart(s: Structure, _d: THREE.Vector3) {
    const wfx = this.wfx;
    s.grp.visible = false;
    if (s.rubble) s.rubble.visible = true;
    const ext = new THREE.Vector3(s.r * 1.4, Math.max(1.5, s.height), s.r * 1.4);
    const center = s.pos.clone().setY(ext.y * 0.5);
    const n = Math.min(70, Math.round(12 + s.r * s.height * 1.6));
    wfx.shatter(center, ext, s.cols, n, s.explosive ? 12 : 6, s.explosive ? 12 : 5);
    wfx.smokePuff(s.pos, 18, Math.max(1.2, s.r * 0.6), 0x7a6e64, 2);
    wfx.smokePuff(s.pos, 8, Math.max(1.2, s.r * 0.5), 0x2a2224, 3);
    if (s.kind !== 'barrier' && s.kind !== 'container') wfx.addFire(s.pos.clone().setY(0.4), Math.min(2.2, 0.8 + s.r * 0.3), 60 + Math.random() * 60);
    if (s.explosive) { wfx.explosion(s.pos.clone().setY(1.5), 2.4, 0xff7a2a, { fire: 30 }); this.hooks?.explode(s.pos.clone(), 2.4); }
    this.hooks?.collapsed(s);
  }

  // ================================================================== per-frame
  update(dt: number, t: number, cam: THREE.Vector3) {
    this.skyMat.uniforms.uT.value = t;
    this.lightning = Math.max(0, this.lightning - dt * 2.5);
    if (Math.random() < dt * 0.12) this.lightning = 1;
    this.skyMat.uniforms.uFlash.value = this.lightning * (0.6 + Math.random() * 0.4);
    this.mother.position.y = MOTHER.y + Math.sin(t * 0.2) * 1.5;
    for (const g of this.motherGlow) g.scale.y = 1 + Math.sin(t * 2) * 0.03;
    for (let i = 0; i < this.padMeshes.length; i++) { const r = this.padMeshes[i]; r.rotation.z = t * 2 + i; r.scale.setScalar(1 + Math.sin(t * 6 + i) * 0.08); }
    this.coreShield.rotation.y = t * 0.3; this.coreShield.rotation.x = Math.sin(t * 0.4) * 0.1;
    // structures: shake & topple
    for (const s of this.structures) {
      if (s.shake > 0 && s.alive) { s.shake = Math.max(0, s.shake - dt * 1.5); s.mesh.position.x = Math.sin(t * 60) * s.shake * 0.2; }
      if (!s.topple) continue;
      const tp = s.topple;
      tp.t += dt;
      const ang = Math.min(Math.PI / 2, tp.t * tp.t * 1.6);
      s.grp.quaternion.setFromAxisAngle(tp.axis, ang).multiply(this._q.setFromAxisAngle(this._v.set(0, 1, 0), s.yaw));
      if (Math.random() < 0.4) this.wfx.smokePuff(s.pos, 1, 1, 0x6a5e56, 1);
      if (ang >= Math.PI / 2) {
        s.topple = null;
        const end = s.pos.clone().addScaledVector(tp.dir, s.height);
        // shatter along the fallen length
        const steps = Math.max(2, Math.round(s.height / 2.5));
        for (let k = 0; k <= steps; k++) {
          const p = s.pos.clone().lerp(end, k / steps).setY(0.8);
          this.wfx.shatter(p, new THREE.Vector3(2.2, 1.4, 2.2), s.cols, 6, 4, 4);
          this.wfx.smokePuff(p, 4, 1.4, 0x7a6e64, 1.6);
        }
        s.grp.visible = false;
        if (s.rubble) { s.rubble.visible = true; s.rubble.position.copy(s.pos).lerp(end, 0.5); s.rubble.scale.set(1, 1, Math.max(1, s.height / (s.r * 2))); s.rubble.rotation.y = Math.atan2(tp.dir.x, tp.dir.z); }
        this.wfx.addFire(s.pos.clone().lerp(end, 0.6).setY(0.3), 1.4, 50);
        this.hooks?.crush(s.pos.clone(), end, 2.6, s);
        this.hooks?.collapsed(s);
      }
    }
    // far battle animation (every frame, cheap)
    const N = this.far.length / 2;
    for (let i = 0; i < this.far.length; i++) {
      const u = this.far[i];
      u.ph += dt;
      if (u.dead > 0) { u.dead -= dt; if (u.dead <= 0) u.p.copy(u.home); }
      const surge = Math.sin(u.ph * 0.35 + (i % 12)) * 3 * this.farIntensity;
      const toC = this._v.copy(u.home).normalize();
      const px = u.home.x - toC.x * (u.foe ? surge : -surge * 0.5), pz = u.home.z - toC.z * (u.foe ? surge : -surge * 0.5);
      const bob = Math.abs(Math.sin(u.ph * 6)) * 0.12;
      const yaw = Math.atan2(-toC.x, -toC.z) + (u.foe ? 0 : Math.PI);
      this._q.setFromAxisAngle(this._s.set(0, 1, 0), yaw);
      if (u.dead > 0) this._q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.5));
      this._m.compose(this._v.set(px, u.dead > 0 ? 0.2 : bob, pz), this._q, this._s.set(1.15, 1.15, 1.15));
      (u.foe ? this.farFoe : this.farAlly).setMatrixAt(u.foe ? i - N : i, this._m);
      if (u.dead <= 0 && Math.random() < dt * 0.02 * this.farIntensity) u.dead = 3 + Math.random() * 4;
    }
    this.farAlly.instanceMatrix.needsUpdate = true; this.farFoe.instanceMatrix.needsUpdate = true;
    // far tracers & blasts near the camera's view
    if (Math.random() < dt * 9 * this.farIntensity) {
      const a = this.far[Math.floor(Math.random() * N)], b = this.far[N + Math.floor(Math.random() * N)];
      if (a.home.distanceTo(b.home) < 30 && Math.hypot(a.home.x - cam.x, a.home.z - cam.z) < 130) this.wfx.tracer(a.p.clone().setY(1.2), b.p.clone().setY(1.2), Math.random() < 0.5 ? 0xffd27a : 0x9dff3a);
    }
    if (Math.random() < dt * 0.7 * this.farIntensity) {
      const u = this.far[Math.floor(Math.random() * this.far.length)];
      this.wfx.explosion(u.p.clone().setY(0.5), rnd(0.8, 1.6), 0xff7a2a, { scorch: false, debris: false });
    }
  }
}
