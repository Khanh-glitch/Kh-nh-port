import * as THREE from 'three';
import { toonGrad } from '../rig';
import { Battlefield, type Structure } from '../war/battlefield';
import { B, BM, mergeBoxes, glowMat, type VB } from '../war/voxel';
import { rnd } from '../fx';

/**
 * THÀNH HẠ BÌ — the whole campaign map.
 *  z < 0 is north. The player arrives with Tào quân from the south camps and pushes north:
 *  Doanh trại Tào (z 60..84) → cầu đá + hào → Ngoại thành (r 50, Nam Môn) → khu dân cư / sân luyện quân
 *  → Nội thành (r 24, Nội Môn) → Quảng trường Bạch Môn Lâu (origin) — the final duel arena.
 *  Sông Nghi (NW) and sông Tứ (NE) run outside the north wall; their sluices are the flood objectives.
 */
export const CITY_R = 50;
export const CITADEL_R = 24;
export const PLAZA_R = 19;
export const HB_START = new THREE.Vector3(0, 0, 76);
export const OUTER_GATE = new THREE.Vector3(0, 0, CITY_R);
export const INNER_GATE = new THREE.Vector3(0, 0, CITADEL_R);
export const BML_POS = new THREE.Vector3(0, 0, -27);
export const SLUICES = [new THREE.Vector3(-46, 0, -46), new THREE.Vector3(46, 0, -46)];
export const RIVER_BREACH = [new THREE.Vector3(-35, 0, -35), new THREE.Vector3(35, 0, -35)];
export const TRAINING = new THREE.Vector3(-34, 0, 4);
export const GRANARY = new THREE.Vector3(34, 0, 2);
/** where Lữ Bố's sorties and reinforcements pour out (inside gates / barracks) */
export const SALLY = [new THREE.Vector3(-16, 0, 40), new THREE.Vector3(16, 0, 40), new THREE.Vector3(-36, 0, 14), new THREE.Vector3(36, 0, 14), new THREE.Vector3(-20, 0, -36), new THREE.Vector3(20, 0, -36), new THREE.Vector3(0, 0, 32)];
export const CAMP_FLANKS = [new THREE.Vector3(-46, 0, 66), new THREE.Vector3(46, 0, 66), new THREE.Vector3(-64, 0, 30), new THREE.Vector3(64, 0, 30)];

const STONE = 0x6e6a62, STONE2 = 0x5a5650, STONE3 = 0x7d786e, BRICK = 0x6a5244, ROOF = 0x34343e, ROOF2 = 0x2a2a33, PILLAR = 0x8a2a20, WOOD = 0x6a4a2c, WOOD2 = 0x4e3420, GOLD = 0xd8a640, LURED = 0xa8241c, LUBLK = 0x1c1418, CAOBLUE = 0x2c4a86, CLOTH = 0xd8ceb4, THATCH = 0x9a8452;
const smat = () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad(), color: 0xffffff });

export class Fortress extends Battlefield {
  // NB: fields used during the base constructor's build calls must be declared, not initialised.
  declare flood: THREE.Mesh;
  declare floodGeo: THREE.PlaneGeometry;
  declare floodBase: Float32Array;
  declare rivers: THREE.Mesh[];
  declare moat: THREE.Mesh;
  declare banners: THREE.Object3D[];
  declare waterLevel: number;
  declare flowT: number;
  declare bml: THREE.Group;
  declare private groundTexture: THREE.CanvasTexture;

  override dispose() {
    this.groundTexture.dispose();
    super.dispose();
  }

  // ================================================================== sky: stormy dawn over the siege
  buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uT: { value: 0 }, uFlash: { value: 0 }, uStorm: { value: 0.35 } },
      vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vP; uniform float uT; uniform float uFlash; uniform float uStorm;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){
          float y = vP.y; float q = floor(clamp(y,0.,1.)*22.)/22.;
          vec3 hor = mix(vec3(0.78,0.46,0.26), vec3(0.42,0.44,0.48), uStorm);
          vec3 mid = mix(vec3(0.36,0.26,0.30), vec3(0.22,0.24,0.29), uStorm);
          vec3 top = mix(vec3(0.10,0.09,0.16), vec3(0.07,0.08,0.11), uStorm);
          vec3 c = mix(hor, mid, smoothstep(0.0,0.24,q)); c = mix(c, top, smoothstep(0.2,0.75,q));
          vec2 uv = vP.xz/(abs(y)+0.3)*2.0;
          float cl = n(uv*1.2 + vec2(uT*0.03,0.)) * 0.6 + n(uv*2.9 - vec2(uT*0.06, uT*0.02))*0.4;
          cl = floor(cl*6.)/6.;
          c = mix(c, mix(vec3(0.2,0.15,0.16), vec3(0.13,0.14,0.17), uStorm), smoothstep(0.42-uStorm*0.2,0.8,cl)*smoothstep(0.02,0.25,y)*0.9);
          c += vec3(1.0,0.5,0.2) * smoothstep(0.6,0.95,cl) * smoothstep(0.22,0.0,y) * 0.35 * (1.-uStorm);
          // smoke columns from burning villages
          float sm = smoothstep(0.75, 1.0, n(vec2(atan(vP.z, vP.x)*9., 0.))) * smoothstep(0.35, 0.0, y);
          c = mix(c, vec3(0.12,0.1,0.1), sm*0.55);
          c += vec3(0.8,0.82,1.0) * uFlash * smoothstep(0.0,0.6,cl) * 0.8;
          if (y < 0.) c = vec3(0.16,0.13,0.1);
          gl_FragColor = vec4(pow(c, vec3(2.2)), 1.);
        }`,
    });
    this.root.add(new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), this.skyMat));
  }

  // ================================================================== ground: painted pixel map
  buildGround() {
    const S = 416, R = 104;
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vn = (x: number, z: number) => { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz; const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1); const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz); return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz; };
    const segD = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => { const vx = bx - ax, vz = bz - az; const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz))); return Math.hypot(px - ax - vx * t, pz - az - vz * t); };
    const set = (i: number, c: number, k = 1) => { img.data[i] = ((c >> 16) & 255) * k; img.data[i + 1] = ((c >> 8) & 255) * k; img.data[i + 2] = (c & 255) * k; img.data[i + 3] = 255; };
    const GRASS = [0x5d6a3a, 0x56633a, 0x67703f, 0x4f5c35], DIRT = [0x6e5a42, 0x66533d, 0x75614a], PAVE = [0x8a8478, 0x7e786c, 0x938d80], ROAD = [0x7a6648, 0x705e42], WHEAT = [0xb59a4e, 0xa88e46], FIELD = [0x6f7c3a, 0x5e6a32], MUD = [0x4e4232, 0x463a2c];
    for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
      const x = (px / S) * 2 * R - R, z = (py / S) * 2 * R - R, i = (py * S + px) * 4;
      const h1 = hash(Math.floor(x * 2), Math.floor(z * 2)), d = Math.hypot(x, z), nz = vn(x * 0.07, z * 0.07);
      let c = GRASS[Math.floor(h1 * 4)];
      if (nz > 0.64) c = DIRT[Math.floor(h1 * 3)];
      // farm fields east & west of the camps
      if (d > 58 && Math.abs(x) > 28 && z > -30 && z < 60) c = (Math.floor((x + z * 0.3) / 2.2) % 2 ? WHEAT : FIELD)[Math.floor(h1 * 2)];
      // camps: trampled earth
      if (z > 58 && Math.abs(x) < 62) c = (nz > 0.5 ? MUD : DIRT)[Math.floor(h1 * 2) % 2];
      if (d < CITY_R + 2) c = DIRT[Math.floor(h1 * 3)];
      if (d < CITADEL_R + 1.5) c = PAVE[Math.floor(h1 * 3)];
      if (d < PLAZA_R) { const tile = (Math.floor(x / 2) + Math.floor(z / 2)) % 2 === 0; c = tile ? 0x9a9284 : 0x8a8274; if (Math.abs(d - 8) < 0.5 || Math.abs(d - 15) < 0.5) c = 0x6a6258; }
      // roads
      const road = Math.min(segD(x, z, 0, 104, 0, 0), segD(x, z, -104, 22, 104, 22) + (d < CITY_R ? 0 : 99), Math.abs(d - 37) + (z > 46 ? 99 : 0), segD(x, z, -60, 66, 60, 66));
      if (road < 2.2) c = ROAD[Math.floor(h1 * 2)];
      if (road < 2.2 && d < CITY_R) c = PAVE[Math.floor(h1 * 3)];
      // training ground sand
      if (Math.hypot(x - 2 - (-34), z - 4) < 9) c = 0xa08a62;
      // moat bed & river beds
      if (Math.abs(d - 55.5) < 2.4) c = 0x2e3a3a;
      const riv = Math.min(segD(x, z, -104, -70, -46, -46), segD(x, z, 104, -70, 46, -46));
      if (riv < 4.5) c = 0x2e3a3a;
      // scorch
      if (vn(x * 0.21 + 30, z * 0.21) > 0.8 && d > 26) c = 0x3a3428;
      set(i, c, 0.92 + h1 * 0.12);
    }
    ctx.putImageData(img, 0, 0);
    const tex = this.groundTexture = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ map: tex, gradientMap: toonGrad() }));
    ground.receiveShadow = true;
    this.root.add(ground);
    // far plain beyond the map
    const far = new THREE.Mesh(new THREE.RingGeometry(R - 1, 420, 48).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ color: 0x4a5232, gradientMap: toonGrad() }));
    far.position.y = -0.02; this.root.add(far);
    this.buildWater();
  }

  private buildWater() {
    const wmat = (op: number, col = 0x3c6f86) => new THREE.MeshPhongMaterial({ color: col, transparent: true, opacity: op, shininess: 60, specular: 0x9fd8ff, flatShading: true, depthWrite: false });
    this.rivers = [];
    this.moat = new THREE.Mesh(new THREE.RingGeometry(53.2, 57.8, 96, 1).rotateX(-Math.PI / 2), wmat(0.8));
    this.moat.position.y = 0.06; this.root.add(this.moat);
    for (const sx of [-1, 1]) {
      const a = new THREE.Vector3(sx * 104, 0, -70), b = new THREE.Vector3(sx * 46, 0, -46);
      const len = a.distanceTo(b);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(8.5, len, 4, 24).rotateX(-Math.PI / 2), wmat(0.82, 0x3a6a80));
      m.position.copy(a.clone().lerp(b, 0.5)).setY(0.07);
      m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      this.root.add(m); this.rivers.push(m);
    }
    // the flood plane: covers the city interior, starts below ground
    this.floodGeo = new THREE.PlaneGeometry(CITY_R * 2 + 6, CITY_R * 2 + 6, 40, 40).rotateX(-Math.PI / 2);
    this.floodBase = Float32Array.from(this.floodGeo.attributes.position.array as Float32Array);
    this.flood = new THREE.Mesh(this.floodGeo, wmat(0.74, 0x4a7a8a));
    this.flood.position.y = -1; this.flood.visible = false; this.flood.renderOrder = 2;
    this.root.add(this.flood);
    this.waterLevel = -1; this.flowT = 0;
  }

  // ================================================================== no mothership: Tào Tháo's command ridge instead
  buildMothership() {
    const body: VB[] = [];
    // command hill with Cao Cao's great tent far south
    body.push(B(30, 4, 20, 0, 1, 96, 0x4a5232), B(12, 4, 9, 0, 5, 96, CAOBLUE), B(13, 0.6, 10, 0, 7.2, 96, 0x1e2a44), B(1.2, 1.8, 1.2, 0, 8.4, 96, GOLD));
    const m = new THREE.Mesh(mergeBoxes(body), smat());
    m.receiveShadow = true;
    this.mother.add(m);
    this.root.add(this.mother);
  }
  mkShip(): THREE.Group {
    // used only for allied supply runs: a war cart
    const g = new THREE.Group();
    g.add(new THREE.Mesh(mergeBoxes([B(2, 1, 3.4, 0, 1, 0, WOOD), B(2.2, 0.2, 3.6, 0, 1.6, 0, WOOD2), ...BM(0.2, 1, 1, 1.15, 0.5, 1, 0x3a2a1a), ...BM(0.2, 1, 1, 1.15, 0.5, -1, 0x3a2a1a), B(1.8, 0.8, 2.6, 0, 2, 0, CLOTH)]), smat()));
    return g;
  }

  // ================================================================== distant mountains & burning villages
  buildSkyline() {
    const body: VB[] = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2 + rnd(-0.03, 0.03), d = rnd(150, 230);
      const w = rnd(20, 46), h = rnd(14, 52), x = Math.cos(a) * d, z = Math.sin(a) * d;
      const tone = [0x3a4232, 0x343c30, 0x40463a][i % 3];
      body.push(B(w, h, w * 0.7, x, h / 2 - 2, z, tone, false, 0, a, 0), B(w * 0.5, h * 0.4, w * 0.4, x, h + h * 0.1, z, tone, false, 0, a + 0.4, 0.1));
      if (i % 5 === 2) this.wfx.addFire(new THREE.Vector3(Math.cos(a) * 118, 1, Math.sin(a) * 118), 3);
    }
    this.root.add(new THREE.Mesh(mergeBoxes(body), smat()));
  }

  // ================================================================== static walls, camps, banners
  private ring(r: number, h: number, thick: number, gapHalf: number, col: number, out: VB[], colliders: boolean, crenel = true) {
    const segs = Math.round((Math.PI * 2 * r) / 3);
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > 0 && Math.abs(x) < gapHalf) continue;
      const ry = -a - Math.PI / 2, len = (Math.PI * 2 * r) / segs + 0.12;
      out.push(B(len, h, thick, x, h / 2, z, i % 7 === 0 ? STONE2 : col, false, 0, ry, 0));
      out.push(B(len + 0.2, 0.4, thick + 0.5, x, h + 0.2, z, STONE3, false, 0, ry, 0));
      if (crenel && i % 2 === 0) {
        const ox = Math.cos(a) * (thick / 2), oz = Math.sin(a) * (thick / 2);
        out.push(B(len * 0.5, 0.8, 0.4, x + ox, h + 0.8, z + oz, STONE2, false, 0, ry, 0));
      }
      if (colliders) this.colliders.push({ x, z, r: Math.max(1.4, thick * 0.75) });
    }
  }
  buildDecor() {
    const body: VB[] = [], glow: VB[] = [];
    this.banners = [];
    // ---- walls
    this.ring(CITY_R, 7, 2.6, 5.5, STONE, body, true);
    this.ring(CITADEL_R, 6, 2.2, 4.5, BRICK, body, true);
    // corner bastions on the outer wall
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4 + Math.PI / 8, x = Math.cos(a) * CITY_R, z = Math.sin(a) * CITY_R;
      body.push(B(5, 9, 5, x, 4.5, z, STONE2, false, 0, -a), B(6, 0.5, 6, x, 9.2, z, STONE3, false, 0, -a), B(4, 2.2, 4, x, 10.6, z, PILLAR, false, 0, -a), B(5.6, 0.8, 5.6, x, 12.1, z, ROOF, false, 0, -a));
      this.colliders.push({ x, z, r: 3.2 });
      if (k % 2 === 0) this.banner(new THREE.Vector3(x, 12.4, z), LURED, body);
    }
    // gate houses (the gates themselves are structures)
    for (const [r, h] of [[CITY_R, 7], [CITADEL_R, 6]] as const) {
      for (const sx of [-1, 1]) body.push(B(4, h + 4, 5, sx * 6.5, (h + 4) / 2, r, STONE2), B(4.6, 0.6, 5.6, sx * 6.5, h + 4.3, r, STONE3));
      body.push(B(17, 3.2, 5, 0, h + 5.8, r, PILLAR), B(19, 0.8, 7, 0, h + 7.8, r, ROOF), B(15, 0.8, 5.4, 0, h + 8.6, r, ROOF2), B(17, 0.4, 0.4, 0, h + 4.3, r + 2.6, GOLD));
      for (const sx of [-1, 1]) this.colliders.push({ x: sx * 6.5, z: r, r: 2.6 });
    }
    // ---- Bạch Môn Lâu: three-tier white gate tower crowning the north of the citadel
    const bx = BML_POS.x, bz = BML_POS.z, WHITE = 0xd8d2c4, WHITE2 = 0xc4bdb0;
    body.push(B(30, 9, 9, bx, 4.5, bz, WHITE2), B(32, 0.8, 10, bx, 9.4, bz, STONE3), B(8, 6, 1, bx, 3, bz + 4.6, 0x2a1a14));
    for (let t = 0; t < 3; t++) {
      const y = 9.8 + t * 5.6, w = 24 - t * 6, d = 8 - t * 1.4;
      body.push(B(w, 4, d, bx, y + 2, bz, WHITE));
      for (let p = -2; p <= 2; p++) body.push(B(0.6, 4, 0.6, bx + p * (w / 5), y + 2, bz + d / 2 + 0.1, PILLAR));
      body.push(B(w + 4, 0.9, d + 3, bx, y + 4.4, bz, ROOF), B(w + 1, 0.7, d + 1, bx, y + 5.1, bz, ROOF2), ...BM(1.2, 0.8, 0.8, w / 2 + 2.2, y + 4.8, bz + d / 2 + 1.4, ROOF, false, 0, 0, 0.5));
      glow.push(B(w * 0.8, 0.5, 0.1, bx, y + 2.6, bz + d / 2 + 0.05, 0xffb050, true));
    }
    body.push(B(2, 2.4, 2, bx, 28.8, bz, GOLD));
    this.colliders.push({ x: bx - 10, z: bz + 1, r: 4.6 }, { x: bx, z: bz + 1, r: 4.6 }, { x: bx + 10, z: bz + 1, r: 4.6 });
    this.banner(new THREE.Vector3(bx - 12, 10, bz + 4), LURED, body); this.banner(new THREE.Vector3(bx + 12, 10, bz + 4), LURED, body);
    // plaza: brazier ring and the duel dais
    for (let k = 0; k < 10; k++) {
      const a = k * Math.PI / 5, x = Math.cos(a) * 17.5, z = Math.sin(a) * 17.5;
      body.push(B(0.9, 2.2, 0.9, x, 1.1, z, STONE2), B(1.4, 0.4, 1.4, x, 2.3, z, 0x3a3a3a));
      this.wfx.addFire(new THREE.Vector3(x, 2.6, z), 0.6);
    }
    body.push(B(10, 0.3, 10, 0, 0.15, 0, 0x8a8274, false, 0, Math.PI / 4), B(6, 0.25, 6, 0, 0.42, 0, 0x7a7266, false, 0, Math.PI / 4));
    // ---- Tào camps: tents, palisades, siege engines, supply carts
    const tent = (x: number, z: number, s: number, col: number) => body.push(B(3.2 * s, 2 * s, 3.4 * s, x, s, z, col), B(3.6 * s, 0.4 * s, 3.8 * s, x, 2.1 * s, z, CLOTH), B(2 * s, 1.2 * s, 2.4 * s, x, 2.7 * s, z, col), B(0.12, 1.2, 0.12, x, 3.6 * s, z, WOOD2));
    for (let i = 0; i < 26; i++) {
      const x = rnd(-60, 60), z = rnd(64, 86);
      if (Math.abs(x) < 6 || (Math.abs(x) < 12 && z < 72)) continue;
      tent(x, z, rnd(0.8, 1.3), i % 3 ? CLOTH : 0x9aa4b8);
      if (i % 4 === 0) this.banner(new THREE.Vector3(x + 2, 4, z), CAOBLUE, body);
      if (i % 5 === 0) this.wfx.addFire(new THREE.Vector3(x + 2.5, 0.3, z + 2), 0.5);
    }
    // palisade (hào lũy) arcs
    for (let i = -30; i <= 30; i++) {
      if (Math.abs(i) < 3) continue;
      const a = Math.PI / 2 + i * 0.022, r = 62;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      body.push(B(0.35, 2.6, 0.35, x, 1.3, z, WOOD, false, 0.25, 0, 0), B(0.35, 2.4, 0.35, x + 0.6, 1.2, z, WOOD2, false, 0.2, 0, 0));
      if (i % 3 === 0) this.colliders.push({ x, z, r: 0.9 });
    }
    // trebuchets (decor) at the camp edge
    for (const x of [-26, -14, 14, 26]) {
      const z = 66;
      body.push(B(3.4, 1, 4.2, x, 0.5, z, WOOD2), ...BM(0.4, 6, 0.4, 1.3, 3.5, z, WOOD), B(3, 0.5, 0.5, x, 6.5, z, WOOD2), B(0.4, 0.4, 9, x, 6.6, z - 1, WOOD, false, 0.7, 0, 0), B(1.4, 1.4, 1.4, x, 5, z + 2.8, STONE2));
      for (const c of [-1.3, 1.3]) body.push(B(0.4, 6, 0.4, x + c, 3.5, z, WOOD));
      this.colliders.push({ x, z, r: 2 });
    }
    // fields: haystacks; camp supply carts; stone bridge over the moat
    for (let i = 0; i < 18; i++) { const sx = i % 2 ? 1 : -1, x = sx * rnd(62, 82), z = rnd(-20, 54); body.push(B(1.6, 1.4, 1.6, x, 0.7, z, THATCH), B(1.1, 0.6, 1.1, x, 1.7, z, 0xa8925a)); }
    body.push(B(10, 0.6, 7, 0, 0.3, 55.5, STONE3), ...BM(0.6, 1, 7, 5, 0.9, 55.5, STONE2));
    for (let i = 0; i < 60; i++) {
      const a = rnd(0, 6.28), r = rnd(66, 100); const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > 56 && Math.abs(x) < 64) continue;
      body.push(B(0.5, 2, 0.5, x, 1, z, WOOD2), B(2.4, 2.6, 2.4, x, 3.2, z, 0x3e5a2c), B(1.6, 1.4, 1.6, x, 4.9, z, 0x4a6a34));
    }
    // dams / sluice frames on the rivers
    for (const s of SLUICES) body.push(B(10, 3, 2, s.x, 1.5, s.z, STONE2, false, 0, Math.atan2(s.x, s.z) + Math.PI / 2), B(10.6, 0.6, 2.6, s.x, 3.2, s.z, WOOD, false, 0, Math.atan2(s.x, s.z) + Math.PI / 2));
    const m = new THREE.Mesh(mergeBoxes(body), this.mat); m.castShadow = true; m.receiveShadow = true;
    this.root.add(m);
    if (glow.length) this.root.add(new THREE.Mesh(mergeBoxes(glow), glowMat(2.2)));
  }
  private banner(at: THREE.Vector3, col: number, body: VB[]) {
    body.push(B(0.14, 4.2, 0.14, at.x, at.y + 2.1, at.z, WOOD2));
    const flag = new THREE.Mesh(mergeBoxes([B(0.06, 1.8, 1.3, 0, 0, 0.66, col), B(0.07, 0.7, 0.5, 0, 0.1, 0.66, col === CAOBLUE ? 0xe8e0c8 : GOLD), B(0.07, 0.2, 1.3, 0, -0.95, 0.66, LUBLK)]), this.mat);
    flag.position.set(at.x, at.y + 3.2, at.z);
    flag.rotation.y = rnd(0, 6.28);
    this.root.add(flag); this.banners.push(flag);
  }

  // ================================================================== destructible: gates, archer towers, houses, barricades
  buildStructures() {
    const gate = (h: number): VB[] => [B(9, h, 1.4, 0, h / 2, 0, WOOD2), ...[-3, -1, 1, 3].map((x) => B(0.3, h, 1.5, x, h / 2, 0, 0x3a3a3a)), B(9, 0.4, 1.6, 0, h * 0.3, 0, 0x3a3a3a), B(9, 0.4, 1.6, 0, h * 0.75, 0, 0x3a3a3a), ...BM(0.6, 0.6, 1.7, 2, h * 0.5, 0, GOLD)];
    this.addS('outerGate', 'wall', OUTER_GATE.x, OUTER_GATE.z, 0, gate(7), 2600, [[-3.2, 0, 1.7], [0, 0, 1.7], [3.2, 0, 1.7]]);
    this.addS('innerGate', 'wall', INNER_GATE.x, INNER_GATE.z, 0, gate(6), 2200, [[-3, 0, 1.6], [0, 0, 1.6], [3, 0, 1.6]]);
    // archer towers on the outer wall (Thành Liêm's crossbow nests) — topple outward when destroyed
    const atower = (): VB[] => [B(3.6, 10, 3.6, 0, 5, 0, STONE2), B(4.4, 0.5, 4.4, 0, 10.2, 0, STONE3), ...[-1.6, 1.6].flatMap((x) => [-1.6, 1.6].map((z) => B(0.4, 2.6, 0.4, x, 11.7, z, PILLAR))), B(5, 0.7, 5, 0, 13.3, 0, ROOF), B(3, 0.6, 3, 0, 14, 0, ROOF2), B(0.3, 0.3, 4.6, 0, 11, 0, 0x3a3a3a)];
    [[-12, 1.31], [12, 1.83], [-30, 2.21], [30, 0.93]].forEach(([x, a], i) => { const r = CITY_R - 0.5; const ax = i < 2 ? x : Math.cos(a) * r, az = i < 2 ? Math.sqrt(r * r - x * x) : Math.sin(a) * r; this.addS('tower' + i, 'tower', ax, az, 0, atower(), 520, 2.2); });
    // residential district between the walls
    const house = (w: number, d: number, tall: number): VB[] => {
      const h = 2.6 + tall * 1.6;
      const r: VB[] = [B(w, h, d, 0, h / 2, 0, tall ? 0xb8ac94 : 0xa89c84), B(w + 0.8, 0.5, d + 0.8, 0, h + 0.2, 0, ROOF), B(w - 0.6, 0.7, d - 0.4, 0, h + 0.75, 0, ROOF2), B(1.2, 1.8, 0.1, 0, 0.9, d / 2 + 0.05, WOOD2), B(0.9, 0.7, 0.1, -w / 3, h * 0.6, d / 2 + 0.05, 0x2a1a14)];
      if (tall) r.push(B(w * 0.7, 1.6, d * 0.7, 0, h + 1.8, 0, 0xb8ac94), B(w * 0.8 + 0.6, 0.4, d * 0.8 + 0.6, 0, h + 2.7, 0, ROOF));
      return r;
    };
    let hi = 0;
    for (let ring = 0; ring < 2; ring++) {
      const r = 31 + ring * 11, n = 22 + ring * 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.12;
        const x = Math.cos(a) * r + rnd(-1, 1), z = Math.sin(a) * r + rnd(-1, 1);
        if (Math.abs(x) < 7 && z > 0) continue; // the main avenue
        if (Math.hypot(x - TRAINING.x, z - TRAINING.z) < 11 || Math.hypot(x - GRANARY.x, z - GRANARY.z) < 8) continue;
        if (Math.abs(Math.abs(x) - 35) < 6 && z < -26) continue; // flood breach channels
        const w = rnd(3.4, 5), d = rnd(3.2, 4.4), tall = Math.random() < 0.25 ? 1 : 0;
        this.addS('house' + hi++, 'building', x, z, -a + Math.PI / 2, house(w, d, tall), 260 + tall * 120, Math.min(w, d) * 0.62);
      }
    }
    // granary (explosive with lamp oil), barracks and training ground props
    this.addS('granary', 'building', GRANARY.x, GRANARY.z, 0.3, [B(7, 4, 6, 0, 2, 0, WOOD), B(8, 0.6, 7, 0, 4.3, 0, THATCH), B(5, 1.6, 4.4, 0, 5.3, 0, THATCH), ...[-2, 0, 2].map((x) => B(1.4, 1.4, 1.4, x, 0.7, 3.6, 0x8a6a3a))], 420, 3.6, { explosive: true });
    [[-34, -8], [-44, 6], [-24, 12]].forEach(([x, z], i) => this.addS('barracks' + i, 'building', x, z, i * 0.7, [B(8, 3.2, 4, 0, 1.6, 0, 0x8a7a62), B(9, 0.5, 5, 0, 3.4, 0, ROOF), B(8, 0.7, 3.4, 0, 3.9, 0, ROOF2), B(1, 0.1, 1, 2, 3.25, 2.05, LURED)], 340, [[-2.6, 0, 2], [0, 0, 2], [2.6, 0, 2]]));
    // weapon racks & straw dummies in the training ground
    for (let i = 0; i < 6; i++) { const a = i * 1.05, x = TRAINING.x + Math.cos(a) * 5.5, z = TRAINING.z + Math.sin(a) * 5.5; this.addS('dummy' + i, 'barrier', x, z, a, [B(0.2, 1.8, 0.2, 0, 0.9, 0, WOOD2), B(0.7, 0.9, 0.5, 0, 1.6, 0, THATCH), B(1.2, 0.15, 0.15, 0, 1.6, 0, WOOD2)], 40, 0.5); }
    // barricades & supply carts along the avenue (get swept away by the flood)
    [[-4, 44], [4, 41], [-5, 33], [5, 30], [-9, 20.5], [9, 20.5], [-20, 26], [20, 27]].forEach(([x, z], i) => this.addS('barr' + i, 'barrier', x, z, rnd(-0.3, 0.3), [B(3.4, 1.2, 0.8, 0, 0.6, 0, WOOD), ...[-1.2, 0, 1.2].map((ox) => B(0.2, 1.8, 0.2, ox, 0.9, 0.4, WOOD2, false, 0.5)), B(3.2, 0.2, 0.9, 0, 1.25, 0, 0x3a2a1a)], 120, [[-1.2, 0, 0.8], [1.2, 0, 0.8]]));
    [[-13, 36], [14, 34], [-26, -14], [26, -16], [-6, -40], [10, -42]].forEach(([x, z], i) => this.addS('cart' + i, 'container', x, z, rnd(0, 3), [B(1.8, 0.9, 3, 0, 0.9, 0, WOOD), ...BM(0.2, 0.9, 0.9, 1, 0.45, 0.8, 0x3a2a1a), ...BM(0.2, 0.9, 0.9, 1, 0.45, -0.8, 0x3a2a1a), B(1.6, 0.8, 2.4, 0, 1.75, 0, 0xa89060)], 90, [[0, -0.8, 1.1], [0, 0.8, 1.1]]));
    // plaza watch-towers that come down during the final duel
    [[-15, -12], [15, -12], [-15, 12], [15, 12]].forEach(([x, z], i) => this.addS('plaza' + i, 'tower', x, z, 0.785, [B(1.8, 9, 1.8, 0, 4.5, 0, WHITE()), B(2.6, 0.4, 2.6, 0, 9.2, 0, STONE3), B(2.8, 0.8, 2.8, 0, 10.8, 0, ROOF), ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => B(0.25, 1.4, 0.25, sx, 9.9, sz, PILLAR)))], 380, 1.3));
  }

  buildPads() { /* no jump pads in an ancient siege */ }
  buildCore() {
    // The base campaign expects a shield mesh; Hạ Bì keeps an invisible stand-in.
    this.coreShield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial({ visible: false }));
    this.coreMesh.add(this.coreShield); this.root.add(this.coreMesh);
  }
  // far-field armies: Tào blue vs Lữ red, clashing beyond the ring
  buildFarBattle() {
    const ally = mergeBoxes([B(0.5, 0.7, 0.35, 0, 1.15, 0, CAOBLUE), B(0.32, 0.32, 0.32, 0, 1.7, 0, 0x3a3a44), B(0.4, 0.8, 0.3, 0, 0.4, 0, 0x22283a), B(0.05, 0.05, 2.2, 0.2, 1.3, 0.5, WOOD)])!;
    const foe = mergeBoxes([B(0.55, 0.65, 0.4, 0, 1.15, 0, LURED), B(0.3, 0.3, 0.35, 0, 1.65, 0.04, LUBLK), B(0.4, 0.8, 0.3, 0, 0.4, 0, LUBLK), B(0.6, 0.06, 0.06, 0.2, 1.4, 0.3, 0xc8ccd4)])!;
    const N = 240;
    this.farAlly = new THREE.InstancedMesh(ally, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad() }), N);
    this.farFoe = new THREE.InstancedMesh(foe, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad() }), N);
    this.farAlly.frustumCulled = this.farFoe.frustumCulled = false;
    for (let i = 0; i < N * 2; i++) {
      const foeU = i >= N, cl = (i % N) % 12;
      const a = (cl / 12) * Math.PI * 2 + rnd(-0.12, 0.12) + 0.2;
      const r = 94 + (foeU ? 9 : 0) + rnd(-4, 4) + (cl % 3) * 10;
      const home = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      this.far.push({ p: home.clone(), home, foe: foeU, ph: Math.random() * 10, dead: 0 });
    }
    this.root.add(this.farAlly, this.farFoe);
  }

  structure(id: string): Structure | undefined { return this.structures.find((s) => s.id === id); }

  reset() {
    super.reset();
    this.setWater(-1);
  }

  setWater(level: number) {
    this.waterLevel = level;
    this.flood.visible = level > -0.6;
    this.flood.position.y = level;
  }

  update(dt: number, t: number, cam: THREE.Vector3) {
    super.update(dt, t, cam);
    for (let i = 0; i < this.banners.length; i++) { const b = this.banners[i]; b.rotation.z = Math.sin(t * 3 + i) * 0.08; b.rotation.y += Math.sin(t * 0.7 + i * 1.7) * dt * 0.3; }
    // rivers & moat shimmer
    this.flowT += dt;
    (this.moat.material as THREE.MeshPhongMaterial).emissive.setRGB(0.02, 0.04 + Math.sin(t * 2) * 0.01, 0.06);
    if (this.flood.visible) {
      // pixel-y waves on a coarse grid: cheap and readable
      const pos = this.floodGeo.attributes.position as THREE.BufferAttribute, base = this.floodBase;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], z = base[i * 3 + 2];
        const d = Math.hypot(x, z);
        const edge = d > CITY_R ? -2 : 0;
        pos.setY(i, edge + Math.sin(x * 0.35 + t * 2.2) * 0.08 + Math.sin(z * 0.42 - t * 1.7 + x * 0.1) * 0.08 + Math.sin((x + z) * 0.9 + t * 4) * 0.03);
      }
      pos.needsUpdate = true;
      this.floodGeo.computeVertexNormals();
    }
  }
}

function WHITE() { return 0xd8d2c4; }
