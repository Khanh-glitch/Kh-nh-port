import * as THREE from 'three';
import { box, toon } from './rig';
import { ArenaSight } from './arenaSight';

export interface Collider { x: number; z: number; r: number; y?: number; height?: number }
export const ARENA_R = 23;

export class World {
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  colliders: Collider[] = [];
  readonly cameraSight = new ArenaSight();
  limit = ARENA_R;
  /** Optional impact listener for the destructible battlefield. */
  onBlast?: (pos: THREE.Vector3, range: number, power: number) => void;
  onDeform?: (x: number, z: number, radius: number, amount: number, life: number, mode: 'dent' | 'ring') => void;
  onTint?: (x: number, z: number, radius: number, color: number, amount: number, recovery: number) => void;
  timeU = { value: 0 };
  petals!: THREE.InstancedMesh;
  petalData: { p: THREE.Vector3; v: THREE.Vector3; r: number; s: number; k?: THREE.Vector3 }[] = [];
  lanternLights: THREE.PointLight[] = [];
  fogColor = new THREE.Color(0xd9876e);
  // ---- live terrain: every ground tile can sink, ripple and be scorched ----
  tileMesh: THREE.InstancedMesh | null = null;
  tileInfo: { x: number; z: number; h: number; depth: number; col: THREE.Color }[] = [];
  tileKey = new Map<number, number>();
  private off = new Float32Array(0); private tintA = new Float32Array(0); private tintC: THREE.Color[] = [];
  private dirty = new Set<number>(); private tintLive = new Set<number>();
  deforms: { idx: number[]; dist: number[]; r: number; amp: number; t: number; life: number; mode: 'dent' | 'ring' }[] = [];

  towerMode = false;
  hemi: THREE.HemisphereLight;
  mood = { dim: 0, tint: new THREE.Color(0xffffff), amt: 0 };
  private moodCur = { dim: 0, amt: 0 };
  private hemiBase = new THREE.Color(); private sunBase = new THREE.Color();
  private hemiIntensity = 1.25; private sunIntensity = 2.6;

  constructor(scene: THREE.Scene, towerMode = false, private readonly headless = false, private readonly duelDetail = false) {
    this.towerMode = towerMode;
    this.scene = scene;
    scene.fog = new THREE.Fog(this.fogColor, 70, 260);
    scene.background = this.fogColor;

    const hemi = new THREE.HemisphereLight(0xffd2b0, 0x3a3456, 1.25);
    this.hemi = hemi;
    scene.add(hemi);
    this.sun = new THREE.DirectionalLight(0xffc48a, 2.6);
    this.sun.position.set(-30, 26, -22);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 120;
    this.sun.shadow.bias = -0.0008;
    scene.add(this.sun);
    scene.add(this.sun.target);
    const rim = new THREE.DirectionalLight(0x8fa8ff, 0.7);
    rim.position.set(20, 14, 25);
    scene.add(rim);

    if(towerMode) { hemi.color.setHex(0xf1e3ff); hemi.groundColor.setHex(0x68618e); this.sun.color.setHex(0xe4d7ff); this.sun.position.set(-15,35,10); this.sun.intensity = 2.4; this.hemi = hemi; this.sun.castShadow = true; const tc = this.sun.shadow.camera; tc.left = -38; tc.right = 38; tc.top = 38; tc.bottom = -38; tc.near = 1; tc.far = 190; tc.updateProjectionMatrix(); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.025;this.sun.shadow.intensity=.82; this.captureLighting(); return; }
    this.captureLighting();
    // Keep the exact Classic collision cylinders; rendering does not affect the duel floor.
    if (headless) { this.buildProps(); return; }
    this.buildSky();
    this.buildOcean();
    this.buildIsland();
    this.buildProps();
    this.buildPetals();
  }

  buildSky() {
    const sunDir = new THREE.Vector3(-30, 9, -22).normalize();
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uSun: { value: sunDir } },
      vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vP; uniform vec3 uSun;
        void main(){
          float y = vP.y;
          float q = floor(clamp(y,0.,1.)*22.)/22.;
          vec3 top = vec3(0.16,0.13,0.36), mid = vec3(0.62,0.33,0.52), hor = vec3(1.0,0.62,0.42);
          vec3 c = mix(hor, mid, smoothstep(0.0,0.25,q));
          c = mix(c, top, smoothstep(0.2,0.75,q));
          if(y<0.) c = vec3(0.85,0.53,0.43);
          float s = dot(vP, uSun);
          c += vec3(1.,0.75,0.45) * step(0.9975, s) * 1.2;
          c += vec3(1.,0.55,0.3) * pow(max(s,0.),48.) * 0.55;
          float st = fract(sin(dot(floor(vP*180.), vec3(12.9898,78.233,37.719)))*43758.5453);
          c += step(0.9985, st) * smoothstep(0.35,0.8,y) * 0.8;
          gl_FragColor = vec4(pow(c, vec3(2.2)),1.);
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), m);
    this.scene.add(sky);
    // pixel clouds
    const cm = new THREE.MeshBasicMaterial({ color: 0xf2a68a, fog: false });
    const cm2 = new THREE.MeshBasicMaterial({ color: 0xc07a86, fog: false });
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 260 + Math.random() * 60;
      const g = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const mm = new THREE.Mesh(new THREE.BoxGeometry(18 + Math.random() * 25, 3 + Math.random() * 3, 6), k % 2 ? cm : cm2);
        mm.position.set((Math.random() - 0.5) * 30, k * 2.5, (Math.random() - 0.5) * 4);
        g.add(mm);
      }
      g.position.set(Math.cos(a) * d, 30 + Math.random() * 60, Math.sin(a) * d);
      g.lookAt(0, g.position.y, 0);
      this.scene.add(g);
    }
  }

  buildOcean() {
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: this.timeU, uFog: { value: this.fogColor } },
      vertexShader: `varying vec3 vW; uniform float uTime; void main(){ vec4 w = modelMatrix*vec4(position,1.); w.y += sin(w.x*0.2+uTime)*0.15+cos(w.z*0.17+uTime*0.8)*0.15; vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vW; uniform float uTime; uniform vec3 uFog;
        void main(){
          float d = length(vW.xz);
          float w = sin(vW.x*0.15+uTime*0.8)*0.5+sin(vW.z*0.21-uTime*0.6+vW.x*0.05)*0.5;
          vec3 shallow = vec3(0.22,0.52,0.62), deep = vec3(0.12,0.2,0.42);
          vec3 c = mix(shallow, deep, smoothstep(26., 70., d));
          float foam = step(0.9, fract(d*0.22 - uTime*0.18 + w*0.15)) * smoothstep(48.,27.,d);
          c = mix(c, vec3(0.95,0.92,0.9), foam*0.8);
          float edge = smoothstep(29., 26.5, d);
          c = mix(c, vec3(1.), edge*step(0.4, fract(uTime*0.5+d)));
          vec2 sd = normalize(vec2(-30.,-22.));
          float along = dot(normalize(vW.xz), sd);
          float g = step(0.75, fract(sin(floor(vW.x*0.8)*12.3+floor(vW.z*0.8)*7.1+floor(uTime*3.))*437.5));
          c += vec3(1.,0.7,0.4) * g * smoothstep(0.85,1.,along) * 0.6;
          c = floor(c*14.)/14.;
          c = pow(c, vec3(2.2));
          c = mix(c, uFog, smoothstep(90., 330., d));
          gl_FragColor = vec4(c,1.);
        }`,
    });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(800, 800, this.duelDetail ? 28 : 80, this.duelDetail ? 28 : 80), m);
    o.rotation.x = -Math.PI / 2;
    o.position.y = -2.2;
    this.scene.add(o);
    // distant islands
    const im = toon(0x5a4c6e), im2 = toon(0x7a5f7a);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.4;
      const d = 110 + (i % 3) * 40;
      const h = 14 + Math.random() * 24;
      const c = new THREE.Mesh(new THREE.ConeGeometry(12 + Math.random() * 14, h, 6), i % 2 ? im : im2);
      c.position.set(Math.cos(a) * d, h / 2 - 3, Math.sin(a) * d);
      this.scene.add(c);
    }
    // distant junk ship
    const ship = new THREE.Group();
    box(ship, 7, 1.6, 2.2, toon(0x5a3a22), 0, 0, 0);
    box(ship, 2, 1, 2.2, toon(0x4a2e1a), 3.2, 1, 0);
    box(ship, 0.25, 7, 0.25, toon(0x3a2a1a), 0, 4, 0);
    box(ship, 0.1, 4.5, 3.2, toon(0xe8d4b0), 0.3, 4.6, 0, 0, Math.PI / 2, 0);
    box(ship, 0.2, 5, 0.2, toon(0x3a2a1a), -2.3, 3, 0);
    box(ship, 0.1, 3, 2.2, toon(0xc85a4a), -2.1, 3.6, 0, 0, Math.PI / 2, 0);
    ship.position.set(55, -1.4, 70);
    ship.rotation.y = 0.6;
    ship.scale.setScalar(1.6);
    ship.userData.ship = true;
    this.scene.add(ship);
    this.ship = ship;
  }
  ship!: THREE.Group;

  buildIsland() {
    const R = 27;
    const tiles: { x: number; z: number; h: number; c: number }[] = [];
    const grass = [0x6f9a4a, 0x78a650, 0x67904a, 0x82ad55];
    for (let x = -R; x <= R; x++) {
      for (let z = -R; z <= R; z++) {
        const d = Math.hypot(x, z);
        const jag = Math.sin(x * 0.7) * 0.8 + Math.cos(z * 0.6) * 0.8;
        if (d > R - 1 + jag) continue;
        let c = grass[(Math.abs(x * 7 + z * 13)) % 4];
        let h = 0;
        const edge = d > R - 3 + jag;
        const path = (Math.abs(x) <= 1 && z < -4) || (Math.abs(d - 9) < 0.7);
        if (path) c = (x + z) % 2 ? 0xa9a196 : 0x958d84;
        if (edge) { c = (x * 3 + z) % 3 ? 0x8a7a68 : 0x9a8874; h = 0; }
        if (!path && !edge && Math.random() < 0.05) c = 0x9ab860;
        tiles.push({ x, z, h, c });
      }
    }
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, -0.5, 0);
    const mesh = new THREE.InstancedMesh(geo, toon(0xffffff), tiles.length);
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    tiles.forEach((t, i) => {
      const d = Math.hypot(t.x, t.z);
      const depth = d > R - 4 ? 5 : 1;
      m.makeScale(1, depth, 1);
      m.setPosition(t.x, t.h, t.z);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, col.set(t.c));
    });
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.tileMesh = mesh;
    tiles.forEach((t, i) => {
      const d = Math.hypot(t.x, t.z);
      this.tileInfo.push({ x: t.x, z: t.z, h: t.h, depth: d > R - 4 ? 5 : 1, col: new THREE.Color(t.c) });
      this.tileKey.set((t.x + 64) * 256 + (t.z + 64), i);
    });
    this.off = new Float32Array(tiles.length); this.tintA = new Float32Array(tiles.length);
    this.tintC = tiles.map(() => new THREE.Color());
    // cliff rocks around edge
    const firstRock = this.scene.children.length;
    const rockM = [toon(0x7a6a5a), toon(0x8c7c6a), toon(0x5f5246)];
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * Math.PI * 2 + Math.random() * 0.05;
      const d = R - 0.5 + Math.random() * 2.5;
      const s = 1 + Math.random() * 2.2;
      box(this.scene, s, s * (0.8 + Math.random()), s, rockM[i % 3], Math.cos(a) * d, -2 + Math.random() * 1.5, Math.sin(a) * d, 0, Math.random(), 0);
    }
    if (this.duelDetail) this.batchProps(this.scene.children.slice(firstRock));
    // grass tufts with sway
    const tg = new THREE.ConeGeometry(0.07, 0.38, 3);
    tg.translate(0, 0.19, 0);
    const tm = toon(0x8bbd57).clone();
    tm.customProgramCacheKey = () => 'island-grass-v1';
    tm.onBeforeCompile = (s) => {
      s.uniforms.uTime = this.timeU;
      s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp = instanceMatrix * vec4(0.,0.,0.,1.);
        float hh = max(position.y, 0.);
        transformed.x += sin(uTime*2.2 + wp.x*0.6 + wp.z*0.4) * 0.12 * hh * 2.6;
        transformed.z += cos(uTime*1.7 + wp.x*0.3) * 0.06 * hh * 2.6;`);
    };
    const N = this.duelDetail ? 480 : 1600;
    const tufts = new THREE.InstancedMesh(tg, tm, N);
    let k = 0;
    while (k < N) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * (R - 3.5);
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(d - 9) < 1 || (Math.abs(x) < 1.6 && z < -4)) continue;
      m.makeRotationY(Math.random() * 3);
      const s = 0.7 + Math.random() * 0.9;
      m.scale(new THREE.Vector3(s, s * (0.8 + Math.random() * 0.6), s));
      m.setPosition(x, 0, z);
      tufts.setMatrixAt(k, m);
      tufts.setColorAt(k, col.set(Math.random() < 0.15 ? 0xb3d46a : Math.random() < 0.5 ? 0x7fb04e : 0x6c9c44));
      k++;
    }
    this.scene.add(tufts);
    // flowers
    const fl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), toon(0xffffff), 160);
    for (let i = 0; i < 160; i++) {
      const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * (R - 7);
      m.makeTranslation(Math.cos(a) * d, 0.12, Math.sin(a) * d);
      fl.setMatrixAt(i, m);
      fl.setColorAt(i, col.set([0xffe7f0, 0xffd34d, 0xff8fb0, 0xe0e8ff][i % 4]));
    }
    this.scene.add(fl);
  }

  buildProps() {
    const S = this.scene, first = S.children.length;
    // Torii gate (north)
    const torii = new THREE.Group();
    const RED = toon(0xd2392c), BLK = toon(0x1c1a1a);
    box(torii, 0.45, 5, 0.45, RED, -2.4, 2.5, 0);
    box(torii, 0.45, 5, 0.45, RED, 2.4, 2.5, 0);
    box(torii, 6.6, 0.4, 0.6, BLK, 0, 5.2, 0);
    box(torii, 7.2, 0.25, 0.7, BLK, 0, 5.5, 0);
    box(torii, 5.6, 0.3, 0.4, RED, 0, 4.3, 0);
    box(torii, 0.5, 0.9, 0.2, toon(0x2a2a2a), 0, 4.75, 0.2);
    box(torii, 0.6, 0.3, 0.6, BLK, -2.4, 0.15, 0);
    box(torii, 0.6, 0.3, 0.6, BLK, 2.4, 0.15, 0);
    torii.position.set(0, 0, -19);
    S.add(torii);
    this.colliders.push({ x: -2.4, z: -19, r: 0.5 }, { x: 2.4, z: -19, r: 0.5 });
    // small shrine
    const sh = new THREE.Group();
    box(sh, 5, 0.6, 4, toon(0x8a8076), 0, 0.3, 0);
    box(sh, 4, 2.4, 3, toon(0x7a4a2a), 0, 1.8, 0);
    box(sh, 5.4, 0.4, 4.4, toon(0x2d2a3a), 0, 3.2, 0);
    box(sh, 4.4, 0.5, 3.4, toon(0x2d2a3a), 0, 3.6, 0);
    box(sh, 2.4, 0.4, 1.6, toon(0x2d2a3a), 0, 4.0, 0);
    box(sh, 1.2, 1.6, 0.1, toon(0xe8dcc0), 0, 1.4, 1.52);
    box(sh, 0.3, 0.3, 0.3, toon(0xffd34d, 0x664400), 0, 2.7, 1.6);
    sh.position.set(0, 0, -24.2);
    S.add(sh);
    // stone lanterns
    const ST = toon(0x9a958c), STD = toon(0x77726a);
    const lanternPos: [number, number][] = [[-3.6, -15], [3.6, -15], [-12, 4], [12, 4], [-7, 14], [7, 14], [-15, -8], [15, -8]];
    lanternPos.forEach(([x, z]) => {
      const g = new THREE.Group();
      box(g, 0.8, 0.3, 0.8, STD, 0, 0.15, 0);
      box(g, 0.3, 0.9, 0.3, ST, 0, 0.75, 0);
      box(g, 0.7, 0.2, 0.7, STD, 0, 1.25, 0);
      box(g, 0.55, 0.5, 0.55, ST, 0, 1.6, 0);
      box(g, 0.35, 0.3, 0.6, toon(0xffd27a, 0xffaa33), 0, 1.6, 0);
      box(g, 0.95, 0.25, 0.95, STD, 0, 1.97, 0);
      box(g, 0.3, 0.25, 0.3, ST, 0, 2.2, 0);
      g.position.set(x, 0, z);
      g.lookAt(0, 0, 0);
      S.add(g);
      this.colliders.push({ x, z, r: 0.55 });
      const L = new THREE.PointLight(0xffaa55, 4, 7, 2);
      L.position.set(x, 1.7, z);
      S.add(L);
      this.lanternLights.push(L);
    });
    // sakura trees
    const trunk = toon(0x5a3a2a), pinks = [toon(0xffb7cf), toon(0xf59ab8), toon(0xffd0e0), toon(0xe78aa8)];
    const treePos: [number, number, number][] = [[-17, -14, 1.2], [17, -13, 1.1], [-19, 9, 1.0], [19, 10, 1.3], [-8, 20, 0.9], [9, 19.5, 1.05], [-21, -2, 0.9], [21, -2, 0.85]];
    treePos.forEach(([x, z, s]) => {
      const g = new THREE.Group();
      box(g, 0.6, 3, 0.6, trunk, 0, 1.5, 0);
      box(g, 0.4, 1.6, 0.4, trunk, 0.5, 3.2, 0, 0, 0, -0.6);
      box(g, 0.4, 1.4, 0.4, trunk, -0.5, 3.1, 0.2, 0.3, 0, 0.6);
      for (let i = 0; i < 14; i++) {
        const sz = 1.2 + Math.random() * 1.4;
        box(g, sz, sz * 0.75, sz, pinks[i % 4], (Math.random() - 0.5) * 3.6, 3.6 + Math.random() * 1.8, (Math.random() - 0.5) * 3.6, 0, Math.random(), 0);
      }
      g.position.set(x, 0, z);
      g.scale.setScalar(s);
      S.add(g);
      this.colliders.push({ x, z, r: 0.6 * s });
    });
    // boulders
    const RK = [toon(0x8a8478), toon(0x6e695f)];
    [[-10, -10], [11, -6], [-4, 12], [14, 15], [-14, 15]].forEach(([x, z], i) => {
      const g = new THREE.Group();
      box(g, 1.6, 1.1, 1.4, RK[0], 0, 0.55, 0, 0, 0.3, 0);
      box(g, 1.0, 0.8, 1.0, RK[1], 0.6, 0.4, 0.5, 0, 0.8, 0);
      box(g, 0.7, 0.5, 0.8, RK[0], -0.6, 0.25, -0.4);
      g.position.set(x, 0, z);
      g.rotation.y = i;
      S.add(g);
      this.colliders.push({ x, z, r: 1.0 });
    });
    // training posts
    [[-5, -6], [5, -6]].forEach(([x, z]) => {
      const g = new THREE.Group();
      box(g, 0.35, 1.8, 0.35, toon(0x9a7a4a), 0, 0.9, 0);
      box(g, 0.45, 0.6, 0.45, toon(0xd8c890), 0, 1.3, 0);
      g.position.set(x, 0, z);
      S.add(g);
      this.colliders.push({ x, z, r: 0.35 });
    });
    if (!this.headless) {
      const props = S.children.slice(first);
      for (const prop of props) this.cameraSight.add(prop);
      if (this.duelDetail) this.batchProps(props);
    }
  }

  /** All static props are boxes. Batch the same meshes by material in netplay
   * to preserve the arena and its colliders without hundreds of draw calls. */
  private batchProps(props: THREE.Object3D[]) {
    const batches = new Map<THREE.Material, THREE.Matrix4[]>();
    for (const root of props) {
      const meshes: THREE.Mesh<THREE.BoxGeometry, THREE.Material>[] = [];
      let supported = true;
      root.traverse(o => {
        if (o instanceof THREE.Group) return;
        if (o instanceof THREE.Mesh && o.geometry instanceof THREE.BoxGeometry && !Array.isArray(o.material)) meshes.push(o);
        else supported = false;
      });
      if (!supported || !meshes.length) continue;
      root.updateMatrixWorld(true);
      for (const o of meshes) {
        const { width, height, depth } = o.geometry.parameters;
        const matrix = o.matrixWorld.clone().scale(new THREE.Vector3(width, height, depth));
        if (!batches.has(o.material)) batches.set(o.material, []);
        batches.get(o.material)!.push(matrix);
        o.geometry.dispose();
      }
      root.removeFromParent();
    }
    if (!batches.size) return;
    const unit = new THREE.BoxGeometry(1, 1, 1);
    for (const [material, instances] of batches) {
      const batch = new THREE.InstancedMesh(unit, material, instances.length);
      instances.forEach((m, i) => batch.setMatrixAt(i, m));
      this.scene.add(batch);
    }
  }

  buildPetals() {
    const N = this.duelDetail ? 90 : 260;
    const g = new THREE.PlaneGeometry(0.12, 0.09);
    const m = new THREE.MeshBasicMaterial({ color: 0xffc4d8, side: THREE.DoubleSide });
    this.petals = new THREE.InstancedMesh(g, m, N);
    this.petals.frustumCulled = false;
    for (let i = 0; i < N; i++) {
      this.petalData.push({ p: new THREE.Vector3((Math.random() - 0.5) * 50, Math.random() * 10, (Math.random() - 0.5) * 50), v: new THREE.Vector3(0.6 + Math.random(), -0.5 - Math.random() * 0.5, 0.3 + Math.random() * 0.4), r: Math.random() * 6, s: 0.6 + Math.random() * 0.8 });
    }
    this.scene.add(this.petals);
  }

  private _m = new THREE.Matrix4(); private _q = new THREE.Quaternion(); private _e = new THREE.Euler(); private _s = new THREE.Vector3();
  /** shockwave: fling nearby petals outward & upward */
  blast(pos: THREE.Vector3, R: number, power: number) {
    if (this.towerMode) return;
    if (this.onBlast) { this.onBlast(pos, R, power); return; }
    for (const d of this.petalData) {
      const dx = d.p.x - pos.x, dy = d.p.y - pos.y, dz = d.p.z - pos.z;
      const l = Math.hypot(dx, dy, dz);
      if (l > R || l < 0.01) continue;
      const f = power * (1 - l / R) / l;
      if (!d.k) d.k = new THREE.Vector3();
      d.k.x += dx * f; d.k.y += Math.abs(dy) * f * 0.4 + power * 0.25 * (1 - l / R); d.k.z += dz * f;
    }
  }
  update(dt: number, t: number) {
    if (this.headless) return;
    if (this.towerMode) return;
    this.timeU.value = t;
    this.updateTerrain(dt);
    this.petalData.forEach((d, i) => {
      d.p.addScaledVector(d.v, dt);
      if (d.k) { d.p.addScaledVector(d.k, dt); d.k.multiplyScalar(Math.max(0, 1 - dt * 2.2)); d.r += d.k.length() * dt * 2; }
      d.p.x += Math.sin(t * 1.3 + i) * dt * 0.6;
      d.r += dt * 3;
      if (d.p.y < 0.05) { d.p.set((Math.random() - 0.5) * 50 - 8, 6 + Math.random() * 6, (Math.random() - 0.5) * 50 - 5); }
      this._e.set(d.r, d.r * 0.7, 0);
      this._q.setFromEuler(this._e);
      this._s.setScalar(d.s);
      this._m.compose(d.p, this._q, this._s);
      this.petals.setMatrixAt(i, this._m);
    });
    this.petals.instanceMatrix.needsUpdate = true;
    this.lanternLights.forEach((l, i) => { l.intensity = 3.5 + Math.sin(t * 9 + i * 3) * 0.4 + Math.sin(t * 23 + i) * 0.3; });
    if (this.ship) { this.ship.position.y = -1.4 + Math.sin(t * 0.8) * 0.3; this.ship.rotation.z = Math.sin(t * 0.6) * 0.04; }
  }

  private tilesIn(x: number, z: number, r: number) {
    const idx: number[] = [], dist: number[] = [];
    for (let ix = Math.floor(x - r - 1); ix <= Math.ceil(x + r + 1); ix++) for (let iz = Math.floor(z - r - 1); iz <= Math.ceil(z + r + 1); iz++) {
      const i = this.tileKey.get((ix + 64) * 256 + (iz + 64));
      if (i === undefined) continue;
      const d = Math.hypot(ix - x, iz - z);
      if (d <= r + 0.5) { idx.push(i); dist.push(d); }
    }
    return { idx, dist };
  }
  /** 'dent' sinks the ground into a crater then lets it recover; 'ring' sends a travelling ground ripple outward */
  deform(x: number, z: number, r: number, amp: number, life: number, mode: 'dent' | 'ring' = 'dent') {
    if (this.onDeform) { this.onDeform(x, z, r, amp, life, mode); return; }
    if (!this.tileMesh) return;
    const { idx, dist } = this.tilesIn(x, z, r);
    if (this.deforms.length >= 14) this.deforms.shift();
    this.deforms.push({ idx, dist, r, amp, t: 0, life, mode });
  }
  /** scorch / discolour the ground; amt 0..1 fades back at `recover` per second (0 = permanent until reset) */
  tint(x: number, z: number, r: number, col: number, amt = 1, recover = 0.05) {
    if (this.onTint) { this.onTint(x, z, r, col, amt, recover); return; }
    if (!this.tileMesh) return;
    const c = new THREE.Color(col);
    const { idx, dist } = this.tilesIn(x, z, r);
    for (let k = 0; k < idx.length; k++) {
      const i = idx[k], f = Math.max(0, 1 - dist[k] / (r + 0.5));
      const a = Math.min(1, amt * (0.35 + 0.65 * Math.sqrt(f)));
      if (a > this.tintA[i]) { this.tintA[i] = a; this.tintC[i].copy(c); }
      this.tintLive.add(i);
    }
    (this as unknown as { tintRate: number }).tintRate = recover;
  }
  resetTerrain() {
    this.deforms = [];
    for (const i of this.tintLive) this.tintA[i] = 0;
    for (const i of this.dirty) this.off[i] = 0;
    const all = new Set<number>([...this.dirty, ...this.tintLive]);
    this.dirty.clear(); this.tintLive.clear();
    this.writeTiles(all);
  }
  private _tm = new THREE.Matrix4(); private _tc = new THREE.Color();
  private writeTiles(set: Iterable<number>) {
    const mesh = this.tileMesh; if (!mesh) return;
    for (const i of set) {
      const t = this.tileInfo[i];
      this._tm.makeScale(1, t.depth, 1); this._tm.setPosition(t.x, t.h + this.off[i], t.z);
      mesh.setMatrixAt(i, this._tm);
      mesh.setColorAt(i, this._tc.copy(t.col).lerp(this.tintC[i], this.tintA[i]));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  private updateTerrain(dt: number) {
    if (!this.tileMesh || (!this.deforms.length && !this.tintLive.size && !this.dirty.size)) return;
    const prev = this.dirty; for (const i of prev) this.off[i] = 0;
    const touched = new Set<number>();
    for (let e = this.deforms.length - 1; e >= 0; e--) {
      const ev = this.deforms[e];
      ev.t += dt;
      const k = ev.t / ev.life;
      if (k >= 1) { this.deforms.splice(e, 1); continue; }
      for (let j = 0; j < ev.idx.length; j++) {
        const d = ev.dist[j]; let v = 0;
        if (ev.mode === 'dent') {
          const s = Math.max(0, 1 - d / ev.r), sh = s * s * (3 - 2 * s);
          const env = k < 0.08 ? k / 0.08 : 1 - (k - 0.08) / 0.92;
          v = -ev.amp * sh * env;
        } else {
          const front = ev.r * Math.min(1, k * 1.5), w = 0.8 + ev.r * 0.1;
          v = ev.amp * Math.exp(-Math.pow((d - front) / w, 2)) * (1 - k);
        }
        this.off[ev.idx[j]] += v; touched.add(ev.idx[j]);
      }
    }
    const rate = (this as unknown as { tintRate?: number }).tintRate ?? 0.05;
    for (const i of this.tintLive) {
      if (rate > 0) { this.tintA[i] -= dt * rate; if (this.tintA[i] <= 0) { this.tintA[i] = 0; this.tintLive.delete(i); } }
      touched.add(i);
    }
    const all = new Set<number>([...prev, ...touched]);
    this.dirty = new Set<number>([...touched].filter((i) => this.off[i] !== 0));
    this.writeTiles(all);
  }

  /** Sample the region palette before a fighter's lighting effect is applied. */
  captureLighting() {
    this.hemiBase.copy(this.hemi.color); this.sunBase.copy(this.sun.color);
    this.hemiIntensity = this.hemi.intensity; this.sunIntensity = this.sun.intensity;
  }

  resetMood() {
    this.mood.dim = this.mood.amt = this.moodCur.dim = this.moodCur.amt = 0;
    this.applyMood(0);
  }

  /** arena lighting mood driven by powers (void domain dims & tints, chakra cloak warms). dim 0..1, amt 0..1 tint mix */
  applyMood(rd: number) {
    const k = 1 - Math.exp(-rd * 3);
    this.moodCur.dim += (this.mood.dim - this.moodCur.dim) * k;
    this.moodCur.amt += (this.mood.amt - this.moodCur.amt) * k;
    this.hemi.intensity = this.hemiIntensity * (1 - this.moodCur.dim * (this.towerMode ? 0.34 : 0.62));
    this.sun.intensity = this.sunIntensity * (1 - this.moodCur.dim * (this.towerMode ? 0.48 : 0.8));
    this.hemi.color.copy(this.hemiBase).lerp(this.mood.tint, this.moodCur.amt);
    this.sun.color.copy(this.sunBase).lerp(this.mood.tint, this.moodCur.amt * 0.6);
  }

  /** martial airflow / chakra vortex: pull nearby petals into a rising spiral around fighter */
  swirl(pos: THREE.Vector3, R: number, power: number, dt: number) {
    for (const d of this.petalData) {
      const dx = d.p.x - pos.x, dz = d.p.z - pos.z;
      const l = Math.hypot(dx, dz);
      if (l > R || l < 0.15 || d.p.y > 5.5) continue;
      const k = (1 - l / R) * power * dt;
      if (!d.k) d.k = new THREE.Vector3();
      const nx = dx / l, nz = dz / l;
      // Tangential spin + gentle inward suction + upward draft
      d.k.x += (-nz * 1.3 - nx * 0.45) * k;
      d.k.z += (nx * 1.3 - nz * 0.45) * k;
      d.k.y += 0.55 * k;
    }
  }
  collide(p: THREE.Vector3, r: number) {
    for (const c of this.colliders) {
      // Tower only uses these cylinders for temporary combat barriers. The actual
      // terrain is resolved independently by TowerRun.
      if (this.towerMode && (c.y === undefined || p.y < c.y - 0.6 || p.y > c.y + (c.height ?? 2))) continue;
      const dx = p.x - c.x, dz = p.z - c.z;
      const d = Math.hypot(dx, dz), m = c.r + r;
      if (d < m && d > 0.0001) { p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m; }
    }
    if (this.towerMode) return;
    const d = Math.hypot(p.x, p.z);
    if (d > this.limit) { p.x *= this.limit / d; p.z *= this.limit / d; }
  }
}
