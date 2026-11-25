import * as THREE from 'three';
import { toonGrad } from '../rig';
import type { Collider } from '../world';
import { B, BM, glowMat, mergeBoxes, removeWarObject, type VB } from '../war/voxel';

/* =====================================================================================
 * WASHINGTON D.C. — voxel battlefield for "Chiến Dịch Washington".
 * South → north (+z → -z): Rally Plaza · Pennsylvania Avenue · White House lawn.
 * West: Military base. East: underground strategic missile complex.
 * ===================================================================================== */

export const DC_R = 150;
export const ZONES = {
  rally: { name: 'Quảng Trường Vận Động', c: new THREE.Vector3(0, 0, 104), r: 26 },
  avenue: { name: 'Đại Lộ Pennsylvania', c: new THREE.Vector3(0, 0, 42), r: 30 },
  base: { name: 'Căn Cứ Quân Sự', c: new THREE.Vector3(-84, 0, 8), r: 30 },
  bunker: { name: 'Tổ Hợp Tên Lửa Ngầm', c: new THREE.Vector3(86, 0, -20), r: 28 },
  house: { name: 'Nhà Trắng', c: new THREE.Vector3(0, 0, -30), r: 24 },
} as const;
export type ZoneId = keyof typeof ZONES;

const COL = {
  GRASS: '#3f6a34', GRASS2: '#4a7a3c', LAWN: '#5a8f45', ASPH: '#2c2d33', ASPH2: '#35363d', LINE: '#e8d27a', WHITE: '#d8d8dc', CONC: '#8d8b88', CONC2: '#a3a19c',
  DIRT: '#6b5a3f', METAL: '#3d434c', METAL2: '#4b525c', STRIPE: '#e0b020', RED: '#b0202a', STAGE: '#20232c',
};
const GROUND = { x0: -150, z0: -110, size: 300 };

interface Prop { obj: THREE.Object3D; pos: THREE.Vector3; r: number; hp: number; maxHp: number; explosive: boolean; cols: number[]; colliders: Collider[]; cover: THREE.Vector3[]; h: number }
interface Flag { mesh: THREE.Mesh; base: Float32Array; ph: number }
export interface Spot { mesh: THREE.Mesh; ph: number; speed: number }

function toon() { return new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad(), color: 0xffffff }); }

/** Pixel-art Missile President and LED ticker shared by the giant screens. */
export class LedBoard {
  canvas = document.createElement('canvas'); ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture;
  mode: 'rally' | 'speech' | 'alert' | 'news' | 'fired' | 'victory' | 'off' = 'rally';
  text = 'MAKE ARENA GREAT AGAIN'; sub = 'WASHINGTON · MISSILE PRESIDENT'; count = 0; t = 0; acc = 0; talk = 0;
  constructor() {
    this.canvas.width = 160; this.canvas.height = 90;
    this.ctx = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.magFilter = THREE.NearestFilter; this.tex.minFilter = THREE.NearestFilter; this.tex.colorSpace = THREE.SRGBColorSpace;
    this.draw();
  }
  set(mode: LedBoard['mode'], text?: string, sub?: string) { this.mode = mode; if (text !== undefined) this.text = text; if (sub !== undefined) this.sub = sub; this.talk = mode === 'speech' ? 3.5 : 0; this.draw(); }
  update(dt: number) { this.t += dt; this.acc += dt; this.talk = Math.max(0, this.talk - dt); if (this.acc > 0.1) { this.acc = 0; this.draw(); } }
  private face(x: number, y: number, s: number, mouth: boolean, angry = false) {
    const c = this.ctx, px = (ix: number, iy: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x + ix * s, y + iy * s, w * s, h * s); };
    // suit + shirt + red tie
    px(-1, 22, 26, 10, '#151a2a'); px(9, 22, 6, 10, '#f2f2f2'); px(11, 23, 2, 9, '#d01c2c'); px(10, 22, 4, 2, '#b01020'); px(4, 24, 2, 2, '#c8a030');
    // neck + face (warm tan)
    px(8, 18, 8, 5, '#e09060'); px(4, 6, 16, 14, '#eaa070'); px(3, 9, 1, 6, '#d88a5a'); px(20, 9, 1, 6, '#d88a5a');
    // brows + squint eyes
    px(6, 10, 4, 1, '#e8c060'); px(14, 10, 4, 1, '#e8c060'); px(7, 12, 3, 1, angry ? '#601010' : '#2a2a40'); px(14, 12, 3, 1, angry ? '#601010' : '#2a2a40');
    px(11, 12, 2, 4, '#d88a5a');
    // pursed / open mouth
    if (mouth) { px(9, 16, 6, 3, '#6a1a1a'); px(10, 16, 4, 1, '#f0e0e0'); } else { px(9, 17, 6, 1, '#a04040'); px(10, 16, 4, 1, '#c86060'); }
    // signature golden swoop hair
    px(3, 2, 18, 5, '#f2c75a'); px(1, 4, 4, 5, '#f2c75a'); px(18, 3, 4, 6, '#e8b848'); px(5, 1, 14, 2, '#f8d878'); px(19, 6, 2, 4, '#d8a838'); px(2, 7, 2, 3, '#e8b848');
  }
  draw() {
    const c = this.ctx, W = 160, H = 90, t = this.t;
    c.fillStyle = '#05060c'; c.fillRect(0, 0, W, H);
    if (this.mode === 'off') { this.tex.needsUpdate = true; return; }
    const blink = Math.floor(t * 4) % 2 === 0;
    if (this.mode === 'alert') {
      c.fillStyle = blink ? '#5a0008' : '#2a0004'; c.fillRect(0, 0, W, H);
      for (let i = -2; i < 12; i++) { c.fillStyle = '#f0b020'; c.beginPath(); c.moveTo(i * 16 + ((t * 30) % 16), 0); c.lineTo(i * 16 + 8 + ((t * 30) % 16), 0); c.lineTo(i * 16 + ((t * 30) % 16), 10); c.lineTo(i * 16 - 8 + ((t * 30) % 16), 10); c.fill(); }
      c.fillStyle = '#fff'; c.font = 'bold 12px monospace'; c.textAlign = 'center'; c.fillText(this.text, W / 2, 30);
      c.fillStyle = '#ff4040'; c.font = 'bold 28px monospace'; c.fillText(this.count > 0 ? `${Math.floor(this.count / 60)}:${String(Math.ceil(this.count) % 60).padStart(2, '0')}` : '!!!', W / 2, 62);
      c.fillStyle = '#ffd040'; c.font = 'bold 9px monospace'; c.fillText(this.sub, W / 2, 80);
    } else if (this.mode === 'fired') {
      c.fillStyle = '#7a0010'; c.fillRect(0, 0, W, H); this.face(4, 8, 2.6, blink, true);
      c.fillStyle = '#fff'; c.font = 'bold 16px monospace'; c.textAlign = 'center'; c.fillText("YOU'RE", 118, 38); c.fillText('FIRED!', 118, 58);
    } else if (this.mode === 'news') {
      c.fillStyle = '#0a1a40'; c.fillRect(0, 0, W, H); this.face(100, 6, 2.2, this.talk > 0 && blink);
      c.fillStyle = '#d01c2c'; c.fillRect(0, 6, 96, 16); c.fillStyle = '#fff'; c.font = 'bold 11px monospace'; c.textAlign = 'left'; c.fillText('BREAKING NEWS', 4, 18);
      c.font = 'bold 9px monospace'; c.fillStyle = '#ffd040'; this.wrap(this.text, 4, 36, 92, 10);
      c.fillStyle = '#d01c2c'; c.fillRect(0, 76, W, 14); c.fillStyle = '#fff'; c.font = '9px monospace';
      const tick = `  ${this.sub}  ★  ${this.sub}  ★  `; c.fillText(tick, W - ((t * 40) % (tick.length * 5.6)), 86);
    } else if (this.mode === 'victory') {
      c.fillStyle = '#081a10'; c.fillRect(0, 0, W, H); c.fillStyle = '#50ff8a'; c.font = 'bold 13px monospace'; c.textAlign = 'center'; c.fillText('PHÁT SÓNG KẾT THÚC', W / 2, 40); c.font = '9px monospace'; c.fillText(this.text, W / 2, 60);
    } else {
      // rally / speech: stars-and-stripes backdrop, portrait, ticker
      for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? '#f0f0f0' : '#c01a28'; c.fillRect(0, i * 10, W, 10); }
      c.fillStyle = '#1a2a6a'; c.fillRect(0, 0, 64, 40);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j + Math.floor(t * 2)) % 3 ? '#fff' : '#ffd040'; c.fillRect(6 + i * 12, 6 + j * 12, 3, 3); }
      c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(62, 0, 98, 70);
      const bob = Math.sin(t * (this.mode === 'speech' ? 9 : 3)) * 1.2;
      this.face(80, 4 + bob, 2.6, (this.mode === 'speech' || this.talk > 0) && blink);
      // pointing hand gesture
      if (this.mode === 'speech' && Math.floor(t * 1.5) % 2 === 0) { c.fillStyle = '#eaa070'; c.fillRect(140, 30 + bob, 10, 6); c.fillRect(148, 26 + bob, 3, 6); }
      c.fillStyle = '#0a0a14'; c.fillRect(0, 70, W, 20);
      c.fillStyle = '#ffd040'; c.font = 'bold 10px monospace'; c.textAlign = 'center'; c.fillText(this.text, W / 2, 82);
      c.fillStyle = '#ff5050'; c.font = '7px monospace'; c.fillText(this.sub, W / 2, 89);
    }
    this.tex.needsUpdate = true;
  }
  private wrap(text: string, x: number, y: number, w: number, lh: number) {
    const c = this.ctx, words = text.split(' '); let line = '';
    for (const word of words) { const test = line ? line + ' ' + word : word; if (c.measureText(test).width > w && line) { c.fillText(line, x, y); line = word; y += lh; } else line = test; }
    if (line) c.fillText(line, x, y);
  }
}

function textTex(lines: string[], w: number, h: number, bg: string, fg: string, font = 'bold 22px monospace') {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!;
  c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle';
  lines.forEach((l, i) => c.fillText(l, w / 2, (h / (lines.length + 1)) * (i + 1)));
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function flagTex() {
  const cv = document.createElement('canvas'); cv.width = 38; cv.height = 20; const c = cv.getContext('2d')!;
  for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#f2f2f2' : '#c01a28'; c.fillRect(0, Math.floor(i * 20 / 13), 38, Math.ceil(20 / 13)); }
  c.fillStyle = '#1a2a6a'; c.fillRect(0, 0, 16, 11); c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) c.fillRect(2 + i * 4, 2 + j * 3, 1, 1);
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class DCMap {
  root = new THREE.Group();
  colliders: Collider[] = [];
  cover: THREE.Vector3[] = [];
  props: Prop[] = [];
  flags: Flag[] = [];
  spots: Spot[] = [];
  board = new LedBoard();
  crowd: THREE.InstancedMesh | null = null;
  private crowdData: { x: number; z: number; homeX: number; homeZ: number; ph: number; vx: number; vz: number; s: number }[] = [];
  panic = 0;
  beacons: THREE.Mesh[] = [];
  private initialColliders: Collider[];
  private initialCover: THREE.Vector3[];
  private textures = new Set<THREE.Texture>();
  private flagMat: THREE.MeshBasicMaterial;
  private t = 0;
  private dummy = new THREE.Object3D();
  constructor(scene: THREE.Scene) {
    scene.add(this.root);
    const flag = flagTex();
    this.textures.add(flag); this.textures.add(this.board.tex);
    this.flagMat = new THREE.MeshBasicMaterial({ map: flag, side: THREE.DoubleSide });
    this.ground();
    this.rally();
    this.avenue();
    this.whiteHouse();
    this.base();
    this.bunker();
    this.skyline();
    this.initialColliders = [...this.colliders]; this.initialCover = [...this.cover];
  }
  reset(rally: boolean) {
    this.colliders.splice(0, this.colliders.length, ...this.initialColliders);
    this.cover.splice(0, this.cover.length, ...this.initialCover);
    for (const p of this.props) { p.hp = p.maxHp; p.obj.visible = true; }
    this.board.count = 0; this.panic = rally ? 0 : 1;
    if (this.crowd) {
      this.crowd.visible = rally;
      if (rally) {
        this.crowdData.forEach(c => { c.x = c.homeX; c.z = c.homeZ; c.s = 1; c.vx = c.vz = 0; });
        this.updateCrowd(0);
      }
    }
  }

  // ------------------------------------------------------------------ helpers
  private mesh(list: (VB | VB[])[], glowK = 2.4, shadow = true) {
    const flat = list.flat() as VB[];
    const g = new THREE.Group();
    const body = flat.filter(b => !b.g), glow = flat.filter(b => b.g);
    if (body.length) { const m = new THREE.Mesh(mergeBoxes(body), toon()); m.castShadow = shadow; m.receiveShadow = true; g.add(m); }
    if (glow.length) g.add(new THREE.Mesh(mergeBoxes(glow), glowMat(glowK)));
    this.root.add(g);
    return g;
  }
  private block(x: number, z: number, w: number, d: number, r = 0) {
    // approximate a rectangle footprint with circles
    const rr = Math.min(w, d) / 2 + r, n = Math.max(1, Math.round(Math.max(w, d) / (rr * 1.4)));
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0.5 : i / (n - 1);
      const cx = w > d ? x - w / 2 + rr + k * (w - rr * 2) : x, cz = w > d ? z : z - d / 2 + rr + k * (d - rr * 2);
      this.colliders.push({ x: cx, z: cz, r: rr });
    }
  }
  private prop(list: (VB | VB[])[], x: number, z: number, ry: number, r: number, hp: number, explosive: boolean, cols: number[], h = 1.5, collide = true) {
    const flat = list.flat() as VB[];
    const g = new THREE.Group();
    const body = flat.filter(b => !b.g), glow = flat.filter(b => b.g);
    const m = new THREE.Mesh(mergeBoxes(body), toon()); m.castShadow = true; g.add(m);
    if (glow.length) g.add(new THREE.Mesh(mergeBoxes(glow), glowMat(2.4)));
    g.position.set(x, 0, z); g.rotation.y = ry; this.root.add(g);
    const p: Prop = { obj: g, pos: new THREE.Vector3(x, 0, z), r, hp, maxHp: hp, explosive, cols, h, colliders: collide ? [{ x, z, r }] : [], cover: [] };
    this.colliders.push(...p.colliders);
    this.props.push(p);
    return p;
  }
  private car(x: number, z: number, ry: number, col: number) {
    return this.prop([B(1.8, 0.7, 4.0, 0, 0.65, 0, col), B(1.6, 0.6, 2.0, 0, 1.25, -0.2, col), B(1.62, 0.4, 1.8, 0, 1.25, -0.2, 0x2a3a52), ...[-0.85, 0.85].flatMap(sx => [-1.3, 1.3].map(sz => B(0.3, 0.6, 0.6, sx, 0.3, sz, 0x111114))), B(0.3, 0.1, 0.05, -0.6, 0.75, 2.0, 0xffffff, true), B(0.3, 0.1, 0.05, 0.6, 0.75, 2.0, 0xffffff, true), B(0.3, 0.1, 0.05, -0.6, 0.75, -2.0, 0xff3030, true), B(0.3, 0.1, 0.05, 0.6, 0.75, -2.0, 0xff3030, true)],
      x, z, ry, 1.6, 90, true, [col, 0x2a3a52, 0x111114], 1.6);
  }
  private barrels(x: number, z: number) {
    return this.prop([B(0.6, 0.9, 0.6, 0, 0.45, 0, 0xc03020), B(0.62, 0.08, 0.62, 0, 0.7, 0, 0x8a2010), B(0.6, 0.9, 0.6, 0.7, 0.45, 0.2, 0xc03020), B(0.3, 0.3, 0.02, 0, 0.45, 0.31, 0xf0d020)], x, z, Math.random() * 3, 0.8, 30, true, [0xc03020, 0xf0d020], 1);
  }
  private sandbags(x: number, z: number, ry: number, len = 4) {
    const l: VB[] = [];
    for (let i = 0; i < len; i++) for (let j = 0; j < 2; j++) l.push(B(0.95, 0.35, 0.6, -len / 2 + 0.5 + i + (j ? 0.45 : 0), 0.18 + j * 0.34, 0, j ? 0x9a8a62 : 0x8a7a52));
    const p = this.prop(l, x, z, ry, len * 0.32, 120, false, [0x9a8a62, 0x6a5a3a], 0.8, false);
    // circles along the wall
    for (let i = 0; i < len; i += 1.4) { const k = -len / 2 + 0.6 + i; p.colliders.push({ x: x + Math.cos(ry) * k, z: z - Math.sin(ry) * k, r: 0.6 }); }
    this.colliders.push(...p.colliders);
    p.cover.push(new THREE.Vector3(x - Math.sin(ry) * 1.2, 0, z - Math.cos(ry) * 1.2), new THREE.Vector3(x + Math.sin(ry) * 1.2, 0, z + Math.cos(ry) * 1.2));
    this.cover.push(...p.cover);
    return p;
  }
  private flag(x: number, y: number, z: number, ry: number, size = 1) {
    const geo = new THREE.PlaneGeometry(3.8 * size, 2.0 * size, 8, 3); geo.translate(1.9 * size, 0, 0);
    const m = new THREE.Mesh(geo, this.flagMat); m.position.set(x, y, z); m.rotation.y = ry; this.root.add(m);
    this.flags.push({ mesh: m, base: Float32Array.from(geo.attributes.position.array as Float32Array), ph: Math.random() * 6 });
    this.mesh([B(0.12, y + 1, 0.12, x, (y + 1) / 2 - 0.5, z, 0xd8d8dc), B(0.24, 0.24, 0.24, x, y + 1.1, z, 0xf0c040)], 2, false);
  }
  private lamp(x: number, z: number) {
    this.mesh([B(0.2, 5, 0.2, x, 2.5, z, 0x2a2c30), B(1.2, 0.15, 0.2, x + 0.5, 5, z, 0x2a2c30), B(0.5, 0.2, 0.4, x + 1.0, 4.85, z, 0xfff0c0, true)], 2.2, false);
    this.colliders.push({ x, z, r: 0.3 });
  }
  private tree(x: number, z: number, s = 1) {
    this.mesh([B(0.4 * s, 2 * s, 0.4 * s, x, s, z, 0x5a3e28), B(2.4 * s, 1.6 * s, 2.4 * s, x, 2.6 * s, z, 0x2f5a2a), B(1.8 * s, 1.2 * s, 1.8 * s, x, 3.6 * s, z, 0x3a6a32), B(1.0 * s, 0.8 * s, 1.0 * s, x, 4.4 * s, z, 0x467a3a)]);
    this.colliders.push({ x, z, r: 0.5 * s });
  }
  private sign(text: string[], x: number, y: number, z: number, ry: number, w: number, h: number, bg = '#0a1a40', fg = '#ffd040', font?: string) {
    const tex = textTex(text, Math.round(w * 24), Math.round(h * 24), bg, fg, font);
    this.textures.add(tex);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = ry; this.root.add(m);
    return m;
  }

  // ------------------------------------------------------------------ ground
  private ground() {
    const N = 1200, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d')!;
    const k = N / GROUND.size, X = (x: number) => (x - GROUND.x0) * k, Z = (z: number) => (z - GROUND.z0) * k;
    const rect = (x0: number, z0: number, x1: number, z1: number, col: string) => { c.fillStyle = col; c.fillRect(X(Math.min(x0, x1)), Z(Math.min(z0, z1)), Math.abs(x1 - x0) * k, Math.abs(z1 - z0) * k); };
    c.fillStyle = COL.GRASS; c.fillRect(0, 0, N, N);
    for (let i = 0; i < 9000; i++) { c.fillStyle = Math.random() < 0.5 ? COL.GRASS2 : '#365c2c'; c.fillRect(Math.random() * N, Math.random() * N, 2, 2); }
    // sidewalks + avenue
    rect(-16, -16, 16, 88, COL.CONC);
    rect(-12, -14, 12, 86, COL.ASPH);
    for (let z = -12; z < 86; z += 6) { rect(-0.25, z, 0.25, z + 3, COL.LINE); rect(-6.2, z, -5.9, z + 2, COL.WHITE); rect(5.9, z, 6.2, z + 2, COL.WHITE); }
    for (let x = -11; x < 11; x += 1.6) rect(x, 66, x + 0.8, 70, COL.WHITE);
    // west road to base, east road to bunker
    rect(-72, 10, -12, 28, COL.ASPH); for (let x = -70; x < -14; x += 6) rect(x, 18.8, x + 3, 19.2, COL.LINE);
    rect(12, -8, 70, 10, COL.ASPH); for (let x = 14; x < 68; x += 6) rect(x, 0.8, x + 3, 1.2, COL.LINE);
    // rally plaza
    rect(-30, 80, 30, 132, COL.CONC2);
    for (let x = -30; x < 30; x += 4) for (let z = 80; z < 132; z += 4) if (((x + z) / 4) % 2 === 0) rect(x, z, x + 4, z + 4, '#9a9893');
    rect(-12, 84, 12, 94, COL.STAGE); rect(-12, 93.6, 12, 94, COL.RED);
    // White House lawn & drive
    rect(-30, -66, 30, -12, COL.LAWN);
    for (let i = 0; i < 40; i++) rect(-30 + i * 1.5, -66, -29.4 + i * 1.5, -12, i % 2 ? '#62984c' : COL.LAWN);
    c.strokeStyle = COL.CONC2; c.lineWidth = 3.2 * k; c.beginPath(); c.ellipse(X(0), Z(-34), 18 * k, 14 * k, 0, 0, Math.PI * 2); c.stroke();
    rect(-2.5, -48, 2.5, -12, COL.CONC2);
    // base: dirt + helipad + concrete apron
    rect(-116, -26, -56, 40, COL.DIRT);
    for (let i = 0; i < 3000; i++) { c.fillStyle = Math.random() < 0.5 ? '#5e4f36' : '#7a684a'; c.fillRect(X(-116 + Math.random() * 60), Z(-26 + Math.random() * 66), 2, 2); }
    rect(-110, -24, -80, -4, COL.CONC);
    c.strokeStyle = '#e8e8e8'; c.lineWidth = 0.8 * k; c.beginPath(); c.arc(X(-70), Z(28), 6 * k, 0, Math.PI * 2); c.stroke(); c.fillStyle = '#e8e8e8'; c.font = `${Math.round(7 * k)}px monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', X(-70), Z(28));
    // bunker: metal floor + hazard stripes
    rect(62, -50, 114, 10, COL.METAL);
    for (let x = 62; x < 114; x += 4) for (let z = -50; z < 10; z += 4) if (((x + z) / 4) % 2 === 0) rect(x, z, x + 4, z + 4, COL.METAL2);
    for (let x = 62; x < 114; x += 2) rect(x, 8, x + 1, 10, COL.STRIPE);
    for (let i = 0; i < 4; i++) { const [sx, sz] = [[74, -36], [98, -36], [74, -8], [98, -8]][i]; c.fillStyle = '#1a1c20'; c.beginPath(); c.arc(X(sx), Z(sz), 4 * k, 0, Math.PI * 2); c.fill(); c.strokeStyle = COL.STRIPE; c.lineWidth = 0.6 * k; c.stroke(); }
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.add(tex);
    const mat = new THREE.MeshLambertMaterial({ map: tex });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(GROUND.size, GROUND.size), mat);
    g.rotation.x = -Math.PI / 2; g.position.set(GROUND.x0 + GROUND.size / 2, 0.01, GROUND.z0 + GROUND.size / 2); g.receiveShadow = true;
    this.root.add(g);
    // outer apron so the horizon never shows the island
    const outer = new THREE.Mesh(new THREE.RingGeometry(150, 520, 48, 1), new THREE.MeshLambertMaterial({ color: 0x2c3a2a }));
    outer.rotation.x = -Math.PI / 2; outer.position.set(0, -0.02, 25); this.root.add(outer);
  }

  // ------------------------------------------------------------------ rally plaza
  private rally() {
    const l: (VB | VB[])[] = [];
    // stage deck + steps + podium
    l.push(B(24, 0.25, 10, 0, 0.12, 89, 0x20232c), B(24.2, 0.1, 0.4, 0, 0.27, 94, 0xb0202a), B(6, 0.12, 1.2, 0, 0.06, 94.8, 0x30333c));
    l.push(B(1.6, 1.3, 1.0, 0, 0.9, 91.5, 0x14284e), B(1.7, 0.08, 1.1, 0, 1.58, 91.5, 0xf0c040), B(0.7, 0.5, 0.02, 0, 1.0, 92.02, 0xf0c040), B(0.05, 0.4, 0.05, 0.2, 1.8, 91.3, 0x111114));
    // LED screen frame + speaker stacks + truss
    l.push(B(18.4, 11, 0.6, 0, 7.5, 84.4, 0x111114), B(1.2, 14, 1.2, -10, 7, 84.4, 0x2a2c30), B(1.2, 14, 1.2, 10, 7, 84.4, 0x2a2c30), B(22, 0.8, 0.8, 0, 14, 84.4, 0x2a2c30));
    for (const sx of [-13.5, 13.5]) for (let i = 0; i < 4; i++) l.push(B(2.2, 1.4, 1.6, sx, 0.7 + i * 1.45, 88, 0x15151a), ...BM(0.5, 0.5, 0.05, 0.5, 0.7 + i * 1.45, 88.82, 0x3a3a40).map(b => ({ ...b, x: sx + b.x })));
    for (const sx of [-12, 12]) l.push(B(0.4, 9, 0.4, sx, 4.5, 93, 0x6a7078), B(0.4, 9, 0.4, sx, 4.5, 86, 0x6a7078));
    l.push(B(24.4, 0.4, 0.4, 0, 9, 93, 0x6a7078), B(24.4, 0.4, 0.4, 0, 9, 86, 0x6a7078));
    for (let i = 0; i < 8; i++) l.push(B(0.5, 0.6, 0.5, -10.5 + i * 3, 8.6, 93, 0x222222), B(0.4, 0.2, 0.4, -10.5 + i * 3, 8.25, 93, [0xff4040, 0x4080ff, 0xffffff, 0xffd040][i % 4], true));
    // crowd barriers
    for (let x = -26; x <= 26; x += 2.2) if (Math.abs(x) > 3) l.push(B(2, 1.0, 0.15, x, 0.55, 98, 0x8a8a90), B(2, 0.1, 0.4, x, 0.05, 98, 0x6a6a70));
    // bleachers on both sides
    for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) l.push(B(4, 0.5 + i * 0.6, 30, sx * (34 + i * 2), 0.25 + i * 0.3, 106, i % 2 ? 0x3a3f5a : 0x2c3048));
    this.mesh(l, 2.6);
    this.block(0, 84.4, 22, 1.4);
    for (const sx of [-13.5, 13.5]) this.colliders.push({ x: sx, z: 88, r: 1.3 });
    this.colliders.push({ x: 0, z: 91.5, r: 0.9 });
    for (const sx of [-1, 1]) this.block(sx * 38, 106, 10, 30);
    // the giant LED screen + side screens
    const scrMat = new THREE.MeshBasicMaterial({ map: this.board.tex, toneMapped: false });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(17.6, 9.9), scrMat); scr.position.set(0, 7.6, 84.75); this.root.add(scr);
    for (const [x, z, ry] of [[-22, 70, Math.PI / 2], [22, 56, -Math.PI / 2], [0, -12.5, Math.PI], [-60, 30, Math.PI / 2], [64, 12, -Math.PI / 2]] as const) {
      this.mesh([B(0.6, 6.4, 10.4, x - Math.sin(ry) * 0.35, 6.2, z - Math.cos(ry) * 0.35, 0x111114), B(0.8, 4, 0.8, x - Math.sin(ry) * 0.8, 2, z - Math.cos(ry) * 0.8, 0x2a2c30)].map(b => ry === Math.PI || ry === 0 ? { ...b, w: b.d, d: b.w } : b), 2, false);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.4), scrMat); s.position.set(x, 6.2, z); s.rotation.y = ry; this.root.add(s);
    }
    // banners
    this.sign(['MAKE ARENA', 'GREAT AGAIN'], -20, 5, 84.2, 0, 7, 3.5, '#c01a28', '#ffffff', 'bold 30px monospace');
    this.sign(['MISSILE', 'PRESIDENT'], 20, 5, 84.2, 0, 7, 3.5, '#1a2a6a', '#ffd040', 'bold 30px monospace');
    this.sign(['4 MORE WARS!'], 0, 15.2, 84.3, 0, 12, 1.6, '#0a0a14', '#ff4040', 'bold 26px monospace');
    // flags on poles around the plaza
    for (let i = 0; i < 10; i++) this.flag(-27 + i * 6, 6, 80.5, 0, 0.8);
    for (const x of [-28, 28]) for (let z = 100; z <= 128; z += 7) this.flag(x, 5, z, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0.7);
    // stage spotlights: additive cones
    const coneMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const coneGeo = new THREE.ConeGeometry(3, 16, 12, 1, true); coneGeo.translate(0, -8, 0);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(coneGeo, coneMat.clone());
      (m.material as THREE.MeshBasicMaterial).color.set([0xfff2c0, 0xff5050, 0x5080ff][i % 3]);
      m.position.set(-11 + i * 4.4, 9, 93); this.root.add(m); this.spots.push({ mesh: m, ph: i * 1.1, speed: 0.6 + Math.random() * 0.5 });
    }
    coneMat.dispose();
    // crowd (instanced voxels with signs)
    const body = mergeBoxes([B(0.42, 0.7, 0.26, 0, 1.0, 0, 0xffffff), B(0.36, 0.7, 0.24, 0, 0.35, 0, 0x8a8a90), B(0.26, 0.26, 0.26, 0, 1.5, 0, 0xe0aa7e), B(0.28, 0.12, 0.28, 0, 1.68, 0, 0xc01a28), B(0.06, 0.8, 0.06, 0.28, 1.6, 0, 0x6a4a2a), B(0.7, 0.45, 0.04, 0.28, 2.1, 0, 0xffffff)]);
    const cm = new THREE.MeshLambertMaterial({ vertexColors: true });
    const n = 240; this.crowd = new THREE.InstancedMesh(body, cm, n); this.crowd.castShadow = false;
    const shirt = [0xc01a28, 0xf2f2f2, 0x1a2a6a, 0xc01a28, 0xffd040, 0x2a2a2a];
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      let x = 0, z = 0;
      do { x = (Math.random() - 0.5) * 54; z = 100 + Math.random() * 30; } while (Math.abs(x) < 7 && z < 112);
      this.crowdData.push({ x, z, homeX: x, homeZ: z, ph: Math.random() * 6, vx: 0, vz: 0, s: 1 });
      this.crowd.setColorAt(i, col.set(shirt[i % shirt.length]));
    }
    this.root.add(this.crowd); this.updateCrowd(0);
  }

  // ------------------------------------------------------------------ Pennsylvania Avenue
  private avenue() {
    const l: (VB | VB[])[] = [];
    const facade = (x: number, z: number, w: number, d: number, h: number, col: number, trim: number, side: number) => {
      l.push(B(w, h, d, x, h / 2, z, col), B(w + 0.4, 0.6, d + 0.4, x, h + 0.3, z, trim));
      const fx = x - side * (w / 2 + 0.02);
      for (let fz = z - d / 2 + 1.5; fz < z + d / 2 - 1; fz += 2.6) for (let fy = 2.5; fy < h - 1; fy += 3) l.push(B(0.06, 1.4, 1.2, fx, fy, fz, Math.random() < 0.3 ? 0xffe6a0 : 0x2a3a52, Math.random() < 0.3));
      if (h < 16) for (let fz = z - d / 2 + 1; fz < z + d / 2; fz += 2.2) l.push(B(0.7, 6, 0.7, fx - side * 0.5, 3, fz, trim));
    };
    const rows: [number, number, number, number, number][] = [[10, 12, 13, 0xcfc6b0, 0xe8e2d0], [26, 14, 22, 0x9aa4ae, 0xc4cad0], [44, 16, 11, 0xd8cfb8, 0xf0ead8], [62, 12, 18, 0xb8a890, 0xd8ccb4]];
    for (const side of [-1, 1]) for (const [z, d, h, col, trim] of rows) { const x = side * 24; facade(x, z, 14, d, h + (side > 0 ? 2 : 0), col, trim, side); this.block(x, z, 14, d); }
    // Navy-blue federal building with dome (Old Post Office vibe)
    l.push(B(10, 8, 10, 24, 22, 44, 0xd8cfb8), B(6, 6, 6, 24, 29, 44, 0xcfc6b0), B(1.2, 4, 1.2, 24, 34, 44, 0xb8a890));
    this.mesh(l, 2);
    for (let z = -6; z <= 84; z += 12) { this.lamp(-13.5, z); this.lamp(13.5, z + 6); }
    for (let z = 0; z <= 80; z += 16) { this.tree(-15, z + 3, 0.9); this.tree(15, z + 11, 0.9); }
    // parked cars, kiosks, barricades — destructible + cover
    const carCols = [0x9a1a24, 0x1a3a7a, 0xd8d8d8, 0x1a1a1a, 0x2a6a3a, 0xc8a040];
    for (let i = 0; i < 10; i++) {
      const z = 4 + i * 8 + Math.random() * 3;
      const car = this.car(i % 2 ? -9.8 : 9.8, z, Math.random() < 0.1 ? 0.3 : 0, carCols[i % carCols.length]);
      const cover = new THREE.Vector3(i % 2 ? -8 : 8, 0, z);
      car.cover.push(cover); this.cover.push(cover);
    }
    for (let i = 0; i < 4; i++) this.car((Math.random() - 0.5) * 8, 20 + i * 15, Math.random() * Math.PI, carCols[(i + 2) % carCols.length]);
    for (let i = 0; i < 6; i++) this.barrels(i % 2 ? -11 : 11, 12 + i * 11);
    for (let i = 0; i < 4; i++) { const z = 30 + i * 12; this.prop([B(2.2, 2.2, 1.6, 0, 1.1, 0, 0x2a5a8a), B(2.4, 0.3, 1.8, 0, 2.3, 0, 0xc01a28), B(1.6, 0.6, 0.05, 0, 1.6, 0.81, 0xffd040, true)], i % 2 ? -14.5 : 14.5, z, 0, 1.2, 70, false, [0x2a5a8a, 0xc01a28], 2.2); }
    for (const z of [12, 36, 58]) { this.sandbags(-4, z, 0, 3); this.sandbags(4, z + 6, 0, 3); }
    this.sign(['PENNSYLVANIA AVE', 'N.W.'], -13, 3.4, 76, Math.PI / 2, 4, 1.2, '#1a5a2a', '#ffffff', 'bold 18px monospace');
  }

  // ------------------------------------------------------------------ White House
  private whiteHouse() {
    const l: (VB | VB[])[] = [];
    const W = 0xeeeeea, W2 = 0xd8d8d2, R = 0x9aa0a8;
    l.push(B(40, 12, 12, 0, 6, -58, W), B(41, 1.2, 13, 0, 12.6, -58, W2), B(40, 0.6, 12.4, 0, 0.3, -58, W2));
    l.push(B(16, 4, 9, 0, 15.2, -58, R), B(14, 0.6, 9.2, 0, 13.4, -58, W2));
    for (let x = -18; x <= 18; x += 3) if (Math.abs(x) > 8) for (const y of [3.5, 8.5]) l.push(B(1.4, 2.2, 0.1, x, y, -51.95, 0x2a3a52), B(1.8, 0.3, 0.2, x, y + 1.4, -51.9, W2));
    // south portico (curved approximated)
    l.push(B(16, 0.8, 7, 0, 0.4, -48.5, W2), B(16, 1.2, 7, 0, 11.4, -48.5, W2), B(17, 0.5, 7.6, 0, 12.2, -48.5, W));
    for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3, x = Math.sin(a) * 7.2, z = -50.5 + Math.cos(a) * 4.2; l.push(B(0.9, 10.2, 0.9, x, 5.9, z, 0xf6f6f2), B(1.2, 0.4, 1.2, x, 11, z, W2)); }
    l.push(B(5, 3, 0.1, 0, 7.5, -51.9, 0x2a3a52), B(2.4, 4.2, 0.12, 0, 2.1, -51.9, 0x5a3a2a));
    // fountain + flower beds
    l.push(B(7, 0.6, 7, 0, 0.3, -34, W2), B(5.6, 0.62, 5.6, 0, 0.32, -34, 0x4a90c8), B(1, 2.2, 1, 0, 1.1, -34, W), B(0.5, 0.4, 0.5, 0, 2.4, -34, 0x9ad8ff, true));
    for (const sx of [-1, 1]) l.push(B(8, 0.4, 2, sx * 12, 0.2, -46, 0x9a2a3a), B(7.6, 0.5, 1.6, sx * 12, 0.3, -46, 0xd03040));
    // iron fence + gate (security line)
    for (let x = -30; x <= 30; x += 1.5) if (Math.abs(x) > 6) l.push(B(0.12, 2.4, 0.12, x, 1.2, -13, 0x15151a));
    l.push(B(24.4, 0.15, 0.15, -18, 2.2, -13, 0x15151a), B(24.4, 0.15, 0.15, 18, 2.2, -13, 0x15151a));
    for (const sx of [-6.2, 6.2]) l.push(B(1, 3.4, 1, sx, 1.7, -13, W2), B(1.2, 0.5, 1.2, sx, 3.6, -13, 0xf0c040));
    // roof turret guns (decorative AA) + helipad marker
    for (const sx of [-14, 14]) l.push(B(2, 0.8, 2, sx, 13.6, -57, 0x3f4830), B(0.2, 0.2, 2.4, sx - 0.3, 14.3, -56, 0x2a2c30, false, -0.5), B(0.2, 0.2, 2.4, sx + 0.3, 14.3, -56, 0x2a2c30, false, -0.5));
    this.mesh(l, 2.4);
    this.block(0, -58, 40, 12); this.colliders.push({ x: 0, z: -34, r: 3.6 });
    for (let x = -29; x <= 29; x += 3) if (Math.abs(x) > 6.5) this.colliders.push({ x, z: -13, r: 0.5 });
    this.flag(0, 17.4, -58, 0, 1.2);
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) this.tree(sx * (22 + i * 2.2), -24 - i * 7, 1.1);
    for (let i = 0; i < 4; i++) this.cover.push(new THREE.Vector3(-9 + i * 6, 0, -40));
    this.sign(['THE WHITE HOUSE'], 0, 13.4, -44.9, 0, 9, 1, '#e8e8e4', '#1a2a6a', 'bold 20px monospace');
  }

  // ------------------------------------------------------------------ military base
  private base() {
    const l: (VB | VB[])[] = [];
    const hangar = (x: number, z: number) => {
      for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI, y = Math.sin(a) * 7, xx = Math.cos(a) * 8; l.push(B(2.6, 1.2, 16, x + xx, y + 0.6, z, i % 2 ? 0x55603e : 0x4b5536, false, 0, 0, a - Math.PI / 2)); }
      l.push(B(15, 6.6, 0.3, x, 3.3, z - 8, 0x3f4830), B(9, 5.4, 0.2, x, 2.7, z + 8, 0x2a2c30), B(3, 0.8, 0.1, x, 6.6, z + 8.1, 0xf0d020));
      this.block(x, z, 16, 16);
    };
    hangar(-100, 26); hangar(-100, -8);
    // command post + radar
    l.push(B(10, 5, 8, -72, 2.5, -16, 0x6b6b45), B(10.4, 0.5, 8.4, -72, 5.25, -16, 0x4b4b30), B(1.6, 1.0, 0.1, -72, 3.5, -11.95, 0xf0d020), B(0.3, 6, 0.3, -69, 8, -18, 0x6a7078), B(4, 0.3, 2.4, -69, 11.2, -18, 0xd8d8dc, false, 0.6));
    this.block(-72, -16, 10, 8);
    // watchtowers
    for (const [x, z] of [[-60, 40], [-114, 40], [-60, -24], [-114, -24]]) { l.push(B(0.3, 7, 0.3, x - 1, 3.5, z - 1, 0x5a3e28), B(0.3, 7, 0.3, x + 1, 3.5, z - 1, 0x5a3e28), B(0.3, 7, 0.3, x - 1, 3.5, z + 1, 0x5a3e28), B(0.3, 7, 0.3, x + 1, 3.5, z + 1, 0x5a3e28), B(3, 0.3, 3, x, 7, z, 0x6a5040), B(3.2, 1.2, 3.2, x, 8.1, z, 0x55603e), B(0.4, 0.3, 0.4, x, 9, z, 0xffe0a0, true)); this.colliders.push({ x, z, r: 1.4 }); }
    // helicopter on pad
    l.push(B(2, 1.8, 5, -70, 1.4, 28, 0x3f4830), B(0.6, 0.6, 5, -70, 1.6, 32, 0x3f4830), B(9, 0.1, 0.4, -70, 2.6, 28, 0x111114), B(0.4, 0.1, 9, -70, 2.62, 28, 0x111114), B(1.8, 0.7, 1.6, -70, 1.6, 26, 0x2a3a52));
    this.colliders.push({ x: -70, z: 28, r: 2.2 });
    // crates + tents
    for (let i = 0; i < 8; i++) { const x = -88 + (i % 4) * 3, z = 34 + Math.floor(i / 4) * 3; l.push(B(1.6, 1.4, 1.6, x, 0.7, z, 0x6a5a3a), B(1.62, 0.2, 1.62, x, 1.2, z, 0x4a3a2a)); this.colliders.push({ x, z, r: 0.9 }); }
    for (const z of [-20, 0]) { l.push(B(6, 0.1, 5, -60, 3.0, z, 0x55603e, false, 0, 0, 0.5), B(6, 0.1, 5, -60, 3.0, z, 0x4b5536, false, 0, 0, -0.5)); }
    this.mesh(l, 2.2);
    // sandbag rings (capture points)
    for (const [x, z] of [[-84, 18], [-78, -4], [-96, 8]]) for (let a = 0; a < 6; a++) { const ang = a / 6 * Math.PI * 2; this.sandbags(x + Math.cos(ang) * 5, z + Math.sin(ang) * 5, -ang + Math.PI / 2, 3); }
    for (let i = 0; i < 6; i++) this.barrels(-64 - i * 4, 36);
    this.sign(['CĂN CỨ', 'LIBERTY'], -60, 3, 12, Math.PI / 2, 4, 2, '#3f4830', '#f0d020', 'bold 20px monospace');
  }

  // ------------------------------------------------------------------ underground missile complex
  private bunker() {
    const l: (VB | VB[])[] = [];
    const WALL = 0x5a5a60, WALL2 = 0x48484e;
    // perimeter walls (low so the camera keeps sight), blast doors on the west side
    l.push(B(1.2, 4, 60, 114, 2, -20, WALL), B(52, 4, 1.2, 88, 2, -50, WALL), B(52, 4, 1.2, 88, 2, 10, WALL));
    l.push(B(1.2, 4, 22, 62, 2, -39, WALL), B(1.2, 4, 22, 62, 2, 1, WALL), B(1.4, 1.2, 60, 62, 4.6, -20, WALL2));
    l.push(B(0.6, 3.6, 7, 61.0, 1.8, -31.4, 0x8a8a40), B(0.6, 3.6, 7, 61.0, 1.8, -6.6, 0x8a8a40));
    for (let z = -26; z < -14; z += 1) l.push(B(0.62, 0.3, 0.5, 61.4, 3.2, z, z % 2 ? 0x111111 : 0xe0b020));
    // pipes, consoles bays, warning beacons
    for (let z = -46; z < 8; z += 6) l.push(B(0.6, 0.6, 5.8, 113, 3.2, z, 0x8a6a3a), B(0.4, 0.4, 0.4, 113, 3.7, z, 0xff3030, true));
    for (let x = 66; x < 112; x += 6) l.push(B(5.8, 0.6, 0.6, x, 3.2, -49, 0x6a7078), B(0.3, 0.3, 0.3, x, 3.6, -49, 0xffb030, true));
    l.push(B(10, 0.4, 10, 86, 0.2, -22, 0x3a3e46), B(4, 6, 4, 86, 3, -22, 0x2a2c30), B(4.2, 0.6, 4.2, 86, 6.3, -22, 0xff3030, true), B(2.6, 1.2, 0.1, 86, 4, -19.95, 0x50ff8a, true));
    // entrance sign + ramp markings
    this.mesh(l, 2.6);
    this.block(114, -20, 1.2, 60); this.block(88, -50, 52, 1.2); this.block(88, 10, 52, 1.2);
    this.block(62, -39, 1.2, 22); this.block(62, 1, 1.2, 22);
    this.colliders.push({ x: 86, z: -22, r: 2.8 });
    this.sign(['TỔ HỢP CHIẾN LƯỢC', 'CẤM XÂM NHẬP'], 58, 5.5, -20, Math.PI / 2, 6, 2, '#2a0a0a', '#ff4040', 'bold 18px monospace');
    for (const [x, z] of [[70, -44], [104, -44], [70, 4], [104, 4]]) this.cover.push(new THREE.Vector3(x, 0, z));
  }

  // ------------------------------------------------------------------ distant skyline: Washington Monument, Capitol dome, Lincoln-ish columns
  private skyline() {
    const l: (VB | VB[])[] = [];
    l.push(B(5, 52, 5, -34, 26, 196, 0xe8e2d8), B(4, 4, 4, -34, 54, 196, 0xe8e2d8), B(2.6, 3, 2.6, -34, 57.5, 196, 0xd8d0c4), B(1.2, 2, 1.2, -34, 60, 196, 0xd0c8bc), B(0.6, 0.6, 0.6, -34, 26, 193.4, 0xff3030, true));
    l.push(B(70, 14, 24, 210, 7, 10, 0xe8e2d8), B(30, 10, 30, 210, 19, 10, 0xe0dad0), B(22, 8, 22, 210, 28, 10, 0xe8e2d8), B(14, 6, 14, 210, 35, 10, 0xd8d2c8), B(6, 6, 6, 210, 40, 10, 0xe8e2d8), B(2, 4, 2, 210, 45, 10, 0xc8c0b4));
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 190 + Math.random() * 40, h = 10 + Math.random() * 30; if (Math.abs(Math.cos(a)) > 0.92) continue; l.push(B(10 + Math.random() * 8, h, 10 + Math.random() * 8, Math.cos(a) * r, h / 2, 25 + Math.sin(a) * r, [0x6a6e78, 0x7a7e88, 0x5a5e68, 0x8a8478][i % 4])); }
    this.mesh(l, 2, false);
  }

  // ------------------------------------------------------------------ dynamic
  updateCrowd(dt: number) {
    if (!this.crowd) return;
    const d = this.dummy;
    for (let i = 0; i < this.crowdData.length; i++) {
      const c = this.crowdData[i];
      c.ph += dt * (this.panic ? 9 : 3 + (i % 3));
      if (this.panic > 0) {
        if (c.vx === 0 && c.vz === 0) { const a = Math.atan2(c.z - 104, c.x) + (Math.random() - 0.5) * 0.6; c.vx = Math.cos(a) * (5 + Math.random() * 3); c.vz = Math.sin(a) * (5 + Math.random() * 3); }
        c.x += c.vx * dt; c.z += c.vz * dt;
        if (Math.abs(c.x) > 30 || c.z > 131 || c.z < 80) c.s = Math.max(0, c.s - dt * 1.5);
      }
      d.position.set(c.x, Math.max(0, Math.sin(c.ph)) * (this.panic ? 0.15 : 0.35), c.z);
      d.rotation.set(0, this.panic ? Math.atan2(c.vx, c.vz) : Math.atan2(-c.x * 0.1, -(c.z - 86)) + Math.sin(c.ph * 0.3) * 0.2, 0);
      d.scale.setScalar(c.s);
      d.updateMatrix(); this.crowd.setMatrixAt(i, d.matrix);
    }
    this.crowd.instanceMatrix.needsUpdate = true;
    if (this.crowd.instanceColor) this.crowd.instanceColor.needsUpdate = false;
  }
  update(dt: number) {
    this.t += dt;
    this.board.update(dt);
    if (this.crowd && this.crowd.visible) { this.updateCrowd(dt); if (this.crowdData.every(c => c.s <= 0)) this.crowd.visible = false; }
    for (const f of this.flags) {
      const pos = f.mesh.geometry.attributes.position as THREE.BufferAttribute, a = pos.array as Float32Array;
      for (let i = 0; i < pos.count; i++) { const x = f.base[i * 3]; a[i * 3 + 2] = Math.sin(x * 1.6 - this.t * 4 + f.ph) * 0.25 * Math.min(1, x * 0.5); }
      pos.needsUpdate = true;
    }
    for (const s of this.spots) { s.mesh.rotation.z = Math.sin(this.t * s.speed + s.ph) * 0.5; s.mesh.rotation.x = Math.cos(this.t * s.speed * 0.7 + s.ph) * 0.35 - 0.25; }
    for (const b of this.beacons) { b.rotation.y += dt * 2; (b.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(this.t * 5) * 0.2; }
  }
  /** green guide pillar toward the next objective */
  beacon(pos: THREE.Vector3 | null, col = 0x50ff8a) {
    for (const b of this.beacons) removeWarObject(b);
    this.beacons = [];
    if (!pos) return;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 60, 12, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(pos.x, 30, pos.z); this.root.add(m); this.beacons.push(m);
  }
  /** blast damage on scenery; returns explosive props that blew up */
  blast(pos: THREE.Vector3, range: number, power: number, onBreak: (p: Prop) => void) {
    for (const p of this.props) {
      if (p.hp <= 0) continue;
      const d = Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) - p.r;
      if (d > range) continue;
      p.hp -= power * (1 - Math.max(0, d) / Math.max(1, range));
      if (p.hp <= 0) this.breakProp(p, onBreak);
    }
  }
  breakProp(p: Prop, onBreak: (p: Prop) => void) {
    p.hp = 0;
    p.obj.visible = false;
    for (const col of p.colliders) { const i = this.colliders.indexOf(col); if (i >= 0) this.colliders.splice(i, 1); }
    for (const spot of p.cover) { const i = this.cover.indexOf(spot); if (i >= 0) this.cover.splice(i, 1); }
    onBreak(p);
  }
  dispose() {
    this.textures.forEach(t => t.dispose());
    removeWarObject(this.root);
  }
}
export type { Prop };
