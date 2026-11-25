import * as THREE from 'three';
import type { Remaster, HitCtx, SwingCtx, UltRun } from './remaster';
import { G } from './glyph';
import { P_CUBE, P_EMBER, P_STREAK, rnd } from '../primitives';

/**
 * Per-fighter VFX signatures (31 kits). Every entry is authored for that fighter's
 * power fantasy: what the contact looks like, what the blade/limb leaves behind, and how the ultimate
 * builds, sustains and fades. Shapes are NOT recoloured copies: each fighter uses a different glyph
 * mode, particle behaviour (fall, rise, converge, ricochet, drift) and screen-space tool.
 */
export interface UltSig { start?(r: Remaster, u: UltRun): void; tick(r: Remaster, u: UltRun, dt: number): void; end?(r: Remaster, u: UltRun): void }
export interface Sig { hit(r: Remaster, c: HitCtx): void; swing?: (r: Remaster, c: SwingCtx) => void; ult?: UltSig }

/** Variant looks (rage / blood / avatar forms) share their base fighter's signature, flagged via `c.alt`. */
const BASE: Record<string, string> = {
  kagetsuBlood: 'kagetsu', bathienCollapse: 'bathien', thietquyenIron: 'thietquyen', kimquangAvatar: 'kimquang',
  garouEvo: 'garou', thorRage: 'thor', lokiIllusion: 'loki',
};
export const baseOf = (id: string) => Object.hasOwn(BASE, id) ? BASE[id] : id;

const TAU = Math.PI * 2, PI = Math.PI;
const UPV = new THREE.Vector3(0, 1, 0);
const gnd = (p: THREE.Vector3) => new THREE.Vector3(p.x, 0, p.z);
const jit = (p: THREE.Vector3, s: number) => p.clone().add(new THREE.Vector3(rnd(-s, s), rnd(-s * 0.5, s * 0.5), rnd(-s, s)));
type Hit = (r: Remaster, c: HitCtx) => void;

// =====================================================================================================
//  SWING (blade / limb edge detail). Factory = distinct emitter behaviour per fighter.
// =====================================================================================================
interface SwOpts { cols: number[]; n?: number; speed?: [number, number]; grav?: number; drag?: number; kind?: number; hdr?: number; up?: number; chips?: number[]; chipN?: number; volt?: number; size?: number; life?: [number, number] }
const swing = (o: SwOpts) => (r: Remaster, c: SwingCtx) => {
  const p = new THREE.Vector3(), tn = new THREE.Vector3(), [s0, s1] = o.speed ?? [2, 6], [l0, l1] = o.life ?? [0.2, 0.5];
  for (let i = 0, m = r.n(Math.round((o.n ?? 6) * (0.5 + c.P * 0.7))); i < m; i++) {
    c.pt(rnd(0.25, 1), p, tn);
    const s = rnd(s0, s1);
    r.fx.glow.spawn(p.x, p.y, p.z, tn.x * s + rnd(-1, 1), tn.y * s + (o.up ?? 0) + rnd(0, 1.5), tn.z * s + rnd(-1, 1), rnd(l0, l1), (o.size ?? 0.06) * rnd(0.7, 1.3), o.cols[i % o.cols.length], o.grav ?? 4, o.drag ?? 2, { kind: o.kind ?? P_STREAK, hdr: o.hdr ?? 2.4, heat: 0.7 });
  }
  if (o.chips && c.P >= 0.45) for (let i = 0, m = r.n(o.chipN ?? 4); i < m; i++) {
    c.pt(rnd(0.4, 1), p, tn);
    r.fx.dust.spawn(p.x, p.y, p.z, tn.x * 4 + rnd(-1, 1), tn.y * 4 + rnd(0, 2), tn.z * 4 + rnd(-1, 1), rnd(0.35, 0.7), rnd(0.05, 0.1), o.chips[i % o.chips.length], 12, 2);
  }
  if (o.volt && c.P >= 0.5) for (let b = 0; b < o.volt; b++) {
    const s = rnd(0.3, 0.7);
    r.fx.bolt(c.pt(s, new THREE.Vector3()), c.pt(Math.min(1, s + 0.25), new THREE.Vector3()), c.th.main, 0.1, 0.3, 0.03, false);
  }
};

// =====================================================================================================
//  ULTIMATE MOTIFS — small per-frame emitters composed per fighter.
// =====================================================================================================
type U = (r: Remaster, u: UltRun, dt: number) => void;
let uid = 0; const K = () => 'm' + uid++;
const chest = (u: UltRun, h = 1.2) => new THREE.Vector3(u.f.pos.x, u.f.pos.y + h, u.f.pos.z);
const ramp = (u: UltRun, t: number) => Math.min(1, u.t / t);

const converge = (o: { cols: number[]; rate?: number; R?: number; h?: number; swirl?: number; life?: number; size?: number; kind?: number; hdr?: number }): U => {
  const k = K();
  return (r, u, dt) => {
    const f = u.f.pos, R = o.R ?? 3.4, life = o.life ?? 0.5, h = o.h ?? 1.2, sw = o.swirl ?? 4;
    for (let i = 0, n = r.rate(u, k, (o.rate ?? 40) * (0.4 + ramp(u, 1) * 0.6), dt); i < n; i++) {
      const a = rnd(0, TAU), R0 = R * rnd(0.6, 1), y0 = h + rnd(-0.9, 0.9), s = R0 / life;
      r.fx.glow.spawn(f.x + Math.cos(a) * R0, f.y + y0, f.z + Math.sin(a) * R0, -Math.cos(a) * s - Math.sin(a) * sw, (h - y0) / life, -Math.sin(a) * s + Math.cos(a) * sw, life, o.size ?? 0.07, o.cols[i % o.cols.length], 0, 0, { kind: o.kind ?? P_STREAK, hdr: o.hdr ?? 2.4, heat: 0.6 });
    }
  };
};
const column = (o: { cols: number[]; rate?: number; rad?: number; speed?: [number, number]; life?: [number, number]; size?: number; grav?: number; kind?: number; hdr?: number; dust?: number[] }): U => {
  const k = K();
  return (r, u, dt) => {
    const f = u.f.pos, [s0, s1] = o.speed ?? [3, 7], [l0, l1] = o.life ?? [0.6, 1.1];
    for (let i = 0, n = r.rate(u, k, o.rate ?? 40, dt); i < n; i++) {
      const a = rnd(0, TAU), rr = rnd(0.2, o.rad ?? 0.9);
      if (o.dust && i % 3 === 0) r.fx.dust.spawn(f.x + Math.cos(a) * rr, f.y + 0.2, f.z + Math.sin(a) * rr, rnd(-0.5, 0.5), rnd(s0, s1) * 0.6, rnd(-0.5, 0.5), rnd(l0, l1), rnd(0.12, 0.22), o.dust[i % o.dust.length], -0.6, 0.6);
      else r.fx.glow.spawn(f.x + Math.cos(a) * rr, f.y + rnd(0, 0.4), f.z + Math.sin(a) * rr, rnd(-0.5, 0.5), rnd(s0, s1), rnd(-0.5, 0.5), rnd(l0, l1), (o.size ?? 0.09) * rnd(0.8, 1.3), o.cols[i % o.cols.length], o.grav ?? -1.5, 0.25, { kind: o.kind ?? P_EMBER, hdr: o.hdr ?? 2.2, heat: 0.6 });
    }
  };
};
const pulse = (o: { mode: number; size: number; period: number; life?: number; col: number; acc?: number; n?: number; spin?: number; jag?: number; ground?: boolean; ink?: boolean; h?: number; spinRot?: number; sx?: number; sy?: number; hi?: boolean }): U => {
  const k = K();
  return (r, u, dt) => {
    if (!r.every(u, k, o.period, dt)) return;
    const f = u.f.pos, g = o.ground ?? false;
    r.glyph({ mode: o.mode, pos: g ? new THREE.Vector3(f.x, f.y, f.z) : chest(u, o.h ?? 1.2), size: o.size, sx: o.sx, sy: o.sy, life: o.life ?? o.period * 1.6, col: o.col, acc: o.acc ?? o.col, n: o.n, spin: o.spin, jag: o.jag, ground: g, ink: o.ink, y: g ? 0.07 : 0, rot: o.spinRot ? u.t * o.spinRot : (g ? rnd(0, TAU) : 0), hi: o.hi });
  };
};
const orbit = (o: { n: number; R: number; h: number; cols: number[]; speed: number; size?: number; tilt?: number; life?: number }): U => {
  const key = K();
  return (r, u, dt) => {
    // Same two/one samples per lane as Xhigh at 60 Hz. Wide timing steps
    // fill the trail without either starving at 30 Hz or doubling at 120.
    const accumulator = (u.acc[key] ?? 0) + u.visualDt * 60;
    const batches = Math.floor(accumulator + 1e-7);
    u.acc[key] = accumulator - batches;
    const f = u.f.pos, cnt = r.n(2), dir = Math.sign(o.speed) || 1;
    for (let b = 0; b < batches; b++) for (let k = 0; k < o.n; k++) for (let j = 0; j < cnt; j++) {
      const a = (u.t - dt * (batches - b - 1) / batches) * o.speed + (k * TAU) / o.n - j * 0.07 * dir;
      r.fx.glow.spawn(f.x + Math.cos(a) * o.R, f.y + o.h + Math.sin(a * 2 + k) * (o.tilt ?? 0), f.z + Math.sin(a) * o.R, -Math.sin(a) * dir * 1.6, rnd(-0.2, 0.4), Math.cos(a) * dir * 1.6, o.life ?? 0.28, o.size ?? 0.1, o.cols[k % o.cols.length], 0, 1.2, { kind: P_STREAK, hdr: 2.8, heat: 0.8 });
    }
  };
};
const sky = (o: { rate: number; R: number; col: number; big?: boolean }): U => {
  const k = K();
  return (r, u, dt) => {
    const f = u.f.pos;
    for (let i = 0, n = r.rate(u, k, o.rate, dt); i < n; i++) {
      const a = rnd(0, TAU), rr = rnd(1, o.R), x = f.x + Math.cos(a) * rr, z = f.z + Math.sin(a) * rr;
      const bot = new THREE.Vector3(x, f.y + 0.1, z);
      r.fx.bolt(new THREE.Vector3(x + rnd(-1, 1), f.y + 13, z + rnd(-1, 1)), bot, o.col, 0.2, 0.7, o.big ? 0.1 : 0.07, true, 0);
      r.light(bot, o.col, 12, 0.15, 8);
      r.glyph({ mode: G.RING, pos: bot, size: 2.4, life: 0.3, col: o.col, acc: 0xffffff, ground: true, hi: true });
    }
  };
};
const lift = (o: { cols: number[]; rate: number; rad: number; speed?: [number, number] }): U => {
  const k = K();
  return (r, u, dt) => {
    const f = u.f.pos;
    for (let i = 0, n = r.rate(u, k, o.rate, dt); i < n; i++) {
      const a = rnd(0, TAU), rr = rnd(0.6, o.rad);
      r.fx.dust.spawn(f.x + Math.cos(a) * rr, f.y + 0.1, f.z + Math.sin(a) * rr, rnd(-0.6, 0.6), rnd(o.speed?.[0] ?? 2, o.speed?.[1] ?? 5), rnd(-0.6, 0.6), rnd(0.7, 1.4), rnd(0.07, 0.16), o.cols[i % o.cols.length], -1.2, 0.5);
    }
  };
};
const warpU = (type: number, rad: number, str: number): U => (r, u) => r.warp(u.key + 'w', chest(u), type, rad, str * ramp(u, 0.8));
const slashes = (o: { period: number; cols: number[]; sx: number; sy?: number; ink?: boolean; cut?: boolean; R?: number }): U => {
  const k = K();
  return (r, u, dt) => {
    if (!r.every(u, k, o.period, dt)) return;
    const at = jit(chest(u), o.R ?? 1.6), rot = rnd(0, PI);
    r.glyph({ mode: G.LINE, pos: at, sx: o.sx, sy: o.sy ?? 0.55, rot, life: 0.3, col: o.cols[0], acc: o.cols[1] ?? 0xffffff });
    if (o.ink) r.glyph({ mode: G.LINE, pos: at, sx: o.sx * 1.05, sy: (o.sy ?? 0.55) * 1.4, rot, life: 0.36, col: o.cols[0], ink: true });
    if (o.cut) r.cut(at, rot, o.sx * 0.9, 0.3);
  };
};
const seq = (...fs: U[]): UltSig['tick'] => (r, u, dt) => { for (const f of fs) f(r, u, dt); };

/** Afterglow: oversized ground release, a bloom of rays, rising embers and a persistent scar. */
const finale = (o: { mode?: number; n?: number; size?: number; cols: number[]; decal?: 'scorch' | 'crack' | 'none'; ink?: boolean; rays?: number; second?: number }): UltSig['end'] => (r, u) => {
  const f = u.f.pos, g = gnd(f), th = u.th, c = chest(u, 1.1);
  r.glyph({ mode: o.mode ?? G.RING, pos: g, size: o.size ?? 9, life: 0.75, col: o.cols[0], acc: o.cols[1] ?? th.accent, n: o.n ?? 0, jag: 1, spin: 2, ground: true, ink: o.ink, y: 0.07 });
  r.glyph({ mode: G.RAYS, pos: c, size: 6.5, life: 0.5, col: o.cols[1] ?? th.accent, acc: 0xffffff, n: o.rays ?? 12, hi: true });
  r.after(0.16, () => r.glyph({ mode: o.second ?? G.RING, pos: g, size: (o.size ?? 9) * 0.7, life: 0.6, col: o.cols[0], acc: o.cols[1] ?? th.accent, n: o.n ?? 0, jag: 1, ground: true, hi: true }));
  r.nova(c, 36, { speed: [2, 7], life: [0.7, 1.4], size: 0.08, cols: o.cols, grav: -1.5, drag: 1, kind: P_EMBER, hdr: 2.2 });
  r.after(0.3, () => r.nova(chest(u, 1.4), 18, { speed: [1, 4], life: [0.9, 1.6], size: 0.07, cols: o.cols, grav: -1, drag: 1.2, kind: P_EMBER, hdr: 2 }));
  if (o.decal === 'scorch') r.fx.scorch(g, 2.4, o.cols[0]);
  else if (o.decal === 'crack') r.fx.crack(g, 3.2, o.cols[1] ?? o.cols[0]);
  r.light(c, o.cols[0], 16, 0.45, 11);
};

const ult = (tick: UltSig['tick'], end?: UltSig['end']): UltSig => ({ tick, end });

// =====================================================================================================
//  SIGNATURES
// =====================================================================================================
export const SIGS: Record<string, Sig> = {
  // ---- Zoru · Tam Kiếm Lưu: three blades cross the wound, storm sparks fall off the edges
  kaito: {
    hit: (r, c) => {
      const { pos: p, P, th, ang, sv } = c;
      [-1, 0, 1].forEach((i, k) => r.glyph({ mode: G.LINE, pos: p, sx: 2.8 + P * 2.2, sy: 0.55, rot: ang + PI / 2 + i * 0.42, life: 0.26, col: i ? th.main : th.accent, acc: th.core, delay: k * 0.03, sv }));
      r.glyph({ mode: G.CRACKLE, pos: p, size: 2.2 + P * 1.6, life: 0.24, col: th.main, acc: th.accent, n: 9, sv });
      r.fan(p, c.d, 10 + P * 14, { spread: 0.55, speed: [8, 16], cols: [th.accent, th.spark, th.main], hdr: 2.6 });
    },
    swing: swing({ cols: [0xffe066, 0x58d8ff, 0xfff2b8], n: 7, grav: 9, volt: 1 }),
    ult: ult(seq(orbit({ n: 3, R: 1.9, h: 1.3, cols: [0xffe066, 0x58d8ff, 0xffffff], speed: 7, tilt: 0.4 }), pulse({ mode: G.CRACKLE, size: 3, period: 0.3, col: 0x58d8ff, acc: 0xffe066, n: 8 }), converge({ cols: [0xffe066, 0x9fe8ff], rate: 36 })),
      finale({ cols: [0x58d8ff, 0xffe066], mode: G.RING, rays: 6 })),
  },
  // ---- Leehawk · Yoru: a single clean black cut — the world slips along it
  mihawk: {
    hit: (r, c) => {
      const { pos: p, P, th, ang, sv } = c, rot = ang + PI / 2 - 0.5;
      r.glyph({ mode: G.LINE, pos: p, sx: 4.2 + P * 2.8, sy: 1.2, rot, life: 0.42, col: th.main, ink: true, sv });
      r.glyph({ mode: G.LINE, pos: p, sx: 4 + P * 2.6, sy: 0.85, rot, life: 0.36, col: th.main, acc: th.core, sv });
      if (P >= 0.45) r.cut(p, rot, 2.4 + P * 2.2, 0.4);
      r.chips(p, c.d, 6 + P * 8, [0x14040a, 0x5a0a1a], { lift: 3 });
      r.fan(p, c.d, 6 + P * 6, { spread: 0.7, speed: [2, 5], life: [0.5, 0.9], size: 0.07, cols: [th.main, th.accent], grav: 6, drag: 1.2, kind: P_EMBER });
    },
    swing: swing({ cols: [0xff2448, 0xffc030], n: 4, grav: 5, chips: [0x14040a, 0x5a0a1a], chipN: 5 }),
    ult: ult(seq(orbit({ n: 1, R: 2.5, h: 1.3, cols: [0xff2448], speed: 3.2, size: 0.18, tilt: 0.5 }), pulse({ mode: G.RING, size: 6, period: 0.45, col: 0xff2448, ground: true, ink: true, jag: 1 }), column({ cols: [0xff2448], rate: 18, dust: [0x14040a, 0x5a0a1a] }), slashes({ period: 0.5, cols: [0xff2448, 0xffe6ea], sx: 5, ink: true, cut: true })),
      finale({ cols: [0xff2448, 0xffc030], ink: true, decal: 'crack', rays: 4 })),
  },
  // ---- Captain War · shield: clang, hex-plate ripple through the ground
  transon: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c, g = gnd(p);
      r.glyph({ mode: G.HEX, pos: g, size: 3.2 + P * 2.4, life: 0.45, col: th.main, acc: 0xffffff, n: 5, ground: true, sv });
      r.glyph({ mode: G.RING, pos: p, size: 2.2 + P * 2, life: 0.28, col: th.accent, acc: th.core, sv });
      r.glyph({ mode: G.FLARE, pos: p, size: 2 + P * 1.5, life: 0.2, col: th.main, acc: th.core, rot: 0, sv });
      r.fan(p, c.d, 12 + P * 12, { spread: 0.35, speed: [10, 18], cols: [0xffffff, th.main, th.accent], hdr: 2.8, grav: 8 });
    },
    swing: swing({ cols: [0xffffff, 0x6bd9f9, 0xffc24a], n: 8, speed: [5, 11], grav: 10 }),
    ult: ult(seq(pulse({ mode: G.HEX, size: 6, period: 0.4, col: 0x5fe6b4, acc: 0xffffff, n: 5, ground: true }), orbit({ n: 6, R: 2.3, h: 1.2, cols: [0x5fe6b4, 0xffffff], speed: 2.4, tilt: 0.3 }), converge({ cols: [0xa8ffe0, 0xffffff], rate: 28 })),
      finale({ cols: [0x5fe6b4, 0xffc24a], mode: G.HEX, n: 5, rays: 10 })),
  },
  // ---- Ironotic · repulsor tech: scan-lattice, ring of plasma beads
  thienco: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.HEX, pos: p, size: 2.4 + P * 2, life: 0.35, col: th.accent, acc: th.main, n: 6, sv });
      r.glyph({ mode: G.RING, pos: p, size: 1.6 + P * 1.8, life: 0.22, col: th.main, acc: th.accent, n: 6, spin: 3, sv });
      r.fan(p, c.d, 8 + P * 10, { spread: 0.8, speed: [3, 8], life: [0.4, 0.8], size: 0.07, cols: [th.main, th.accent], grav: 2, drag: 1.5, kind: P_EMBER });
      r.fx.bolt(p, p.clone().add(new THREE.Vector3(rnd(-1.2, 1.2), rnd(-0.6, 1), rnd(-1.2, 1.2))), th.accent, 0.1, 0.3, 0.025, false);
    },
    swing: swing({ cols: [0xb06cff, 0x5ff2ff], n: 6, kind: P_EMBER, grav: 1, volt: 1 }),
    ult: ult(seq(pulse({ mode: G.HEX, size: 3.2, period: 0.22, col: 0x5ff2ff, acc: 0xb06cff, n: 6, h: 1.3, spinRot: 1.5 }), converge({ cols: [0x5ff2ff, 0xe8d4ff], rate: 60, R: 4.2, swirl: 7, life: 0.4 }), pulse({ mode: G.SPIRAL, size: 5, period: 0.3, col: 0xb06cff, acc: 0x5ff2ff, n: 3, spin: 3, ground: true })),
      finale({ cols: [0x5ff2ff, 0xb06cff], mode: G.HEX, n: 6, rays: 8 })),
  },
  // ---- Saseke · Chidori forks + Amaterasu's black flame
  sasuke: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.CRACKLE, pos: p, size: 3 + P * 2, life: 0.3, col: th.main, acc: th.core, n: 11, sv });
      r.glyph({ mode: G.CRACKLE, pos: p, size: 2, life: 0.26, col: th.accent, acc: th.main, n: 7, delay: 0.05, sv });
      if (P >= 0.5) r.glyph({ mode: G.SPIRAL, pos: p, size: 2.4, life: 0.45, col: 0xff2a9a, n: 3, spin: 2, ink: true, sv });
      r.chips(p, UPV, 5 + P * 5, [0x08020f, 0x2a0a4a], { speed: [1, 3], lift: 3, grav: -0.5, life: [0.6, 1.1] });
    },
    swing: swing({ cols: [0x7bc8ff, 0xffffff, 0xb458ff], n: 5, volt: 2, chips: [0x08020f], chipN: 3 }),
    ult: ult(seq(sky({ rate: 3.2, R: 5.5, col: 0x7bc8ff }), pulse({ mode: G.CRACKLE, size: 7, period: 0.28, col: 0x7bc8ff, acc: 0xb458ff, n: 12, ground: true }), column({ cols: [0xb458ff, 0xff2a9a], rate: 20, dust: [0x08020f, 0x2a0a4a] })),
      finale({ cols: [0x7bc8ff, 0xb458ff], mode: G.CRACKLE, n: 12, decal: 'scorch' })),
  },
  // ---- Garuo · flowing water: a crown of droplets and a shear spiral
  garou: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.RING, pos: p, size: 2.6 + P * 2, life: 0.3, col: th.main, acc: th.accent, sv });
      r.glyph({ mode: G.SPIRAL, pos: p, size: 2.6 + P * 1.6, life: 0.36, col: th.main, acc: 0xffffff, n: 3, spin: 3, sv });
      r.glyph({ mode: G.RING, pos: gnd(p), size: 3.4 + P * 2.2, life: 0.45, col: th.accent, acc: th.main, jag: 1, ground: true, sv });
      r.fan(p, UPV, 12 + P * 14, { spread: 0.85, speed: [4, 8], life: [0.5, 0.9], size: 0.07, cols: [th.main, 0xffffff, th.accent], grav: 22, drag: 0.4, kind: P_CUBE, hdr: 1.9, heat: 0.4 });
    },
    swing: swing({ cols: [0x2ce8ff, 0xffffff, 0x80ffdf], n: 8, speed: [3, 7], grav: 18, drag: 0.5, kind: P_CUBE, size: 0.06, hdr: 1.9, life: [0.3, 0.7] }),
    ult: ult(seq(orbit({ n: 2, R: 2.2, h: 1.1, cols: [0x2ce8ff, 0xffffff], speed: 5.5, tilt: 0.9 }), pulse({ mode: G.SPIRAL, size: 6, period: 0.35, col: 0x2ce8ff, acc: 0x80ffdf, n: 3, spin: 3, ground: true }), converge({ cols: [0x2ce8ff, 0xffffff], rate: 34, kind: P_CUBE, size: 0.06, hdr: 1.9 })),
      finale({ cols: [0x2ce8ff, 0x80ffdf], mode: G.SPIRAL, n: 3 })),
  },
  // ---- Tatzumaki · psychic force: ripples without flame, stone hangs in the air
  huyenvan: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.RING, pos: gnd(p), size: 3 + P * 2.6, life: 0.5, col: th.main, acc: th.accent, ground: true, sv });
      r.glyph({ mode: G.RING, pos: p, size: 2 + P * 2, life: 0.36, col: th.accent, acc: th.main, delay: 0.06, sv });
      r.chips(p, c.d, 6 + P * 8, [0x8a7590, 0x4d4257, 0xb8a8c8], { speed: [2, 5], lift: 4, grav: 5, life: [0.6, 1.1] });
      r.fan(p, UPV, 8 + P * 8, { spread: 0.9, speed: [1, 3], life: [0.6, 1.1], size: 0.07, cols: [th.main, th.accent], grav: -2, drag: 1, kind: P_EMBER });
      r.warp('rm-hv', p, 0, 2 + P * 1.5, 0.6 * P, 0.2);
    },
    swing: swing({ cols: [0xff62b8, 0x8ffff0], n: 5, speed: [1, 3], grav: -1, kind: P_EMBER, chips: [0x8a7590], chipN: 3 }),
    ult: ult(seq(lift({ cols: [0x8a7590, 0x4d4257, 0xb8a8c8], rate: 22, rad: 3.4 }), warpU(0, 4.2, 0.7), pulse({ mode: G.RING, size: 8, period: 0.5, col: 0xff62b8, acc: 0x8ffff0, ground: true }), converge({ cols: [0xff62b8, 0x8ffff0], rate: 26, kind: P_EMBER, life: 0.7 })),
      finale({ cols: [0xff62b8, 0x8ffff0], mode: G.RING })),
  },
  // ---- Akaikai · magma: molten fracture in the floor, heat haze, hanging droplets
  cuongnham: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.SHARDS, pos: gnd(p), size: 4 + P * 2.4, life: 0.6, col: 0x1a0804, ink: true, n: 10, ground: true, sv });
      r.glyph({ mode: G.SHARDS, pos: gnd(p), size: 3.8 + P * 2.4, life: 0.6, col: 0xffd070, acc: 0xffffff, n: 10, ground: true, sv });
      r.glyph({ mode: G.SHARDS, pos: p, size: 3.2 + P * 1.8, life: 0.5, col: 0xffd070, acc: 0xffffff, n: 8, sv });
      r.glyph({ mode: G.RAYS, pos: p, size: 3 + P * 2, life: 0.32, col: 0xffe0a0, acc: 0xffffff, n: 7, sv });
      r.fan(p, c.d, 10 + P * 10, { spread: 0.5, speed: [4, 9], life: [0.5, 1], size: 0.1, cols: [th.main, th.accent, 0xff3a0a], grav: 14, drag: 0.5, kind: P_EMBER, hdr: 2.2 });
      if (!c.replaceChips) r.chips(p, UPV, 4 + P * 4, [0x2a2224, 0x4a3a34], { speed: [1, 3], size: [0.16, 0.28], lift: 3, grav: -0.6, life: [0.9, 1.5] });
      r.warp('rm-heat', p, 1, 2.2 + P, 0.5, 0.25);
    },
    swing: swing({ cols: [0xff6a1a, 0xffc23a, 0xff3a0a], n: 7, kind: P_EMBER, grav: 6, speed: [1, 4], life: [0.4, 0.9], size: 0.09 }),
    ult: ult(seq(column({ cols: [0xff6a1a, 0xffc23a, 0xff3a0a], rate: 60, rad: 1.4, speed: [4, 9], dust: [0x2a2224, 0x4a3a34] }), warpU(1, 4.2, 0.6), pulse({ mode: G.SHARDS, size: 8, period: 0.4, col: 0xff6a1a, acc: 0xffc23a, n: 10, ground: true })),
      finale({ cols: [0xff6a1a, 0xffc23a], mode: G.SHARDS, n: 12, decal: 'crack' })),
  },
  // ---- Umi · void: a vertical rift slit opens in the wound, matter falls into it
  imu: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.LINE, pos: p, sx: 2.6 + P * 2, sy: 0.9, rot: PI / 2 + rnd(-0.12, 0.12), life: 0.5, col: th.main, ink: true, sv });
      r.glyph({ mode: G.LINE, pos: p, sx: 2.4 + P * 1.8, sy: 0.4, rot: PI / 2, life: 0.4, col: th.main, acc: th.accent, sv });
      r.glyph({ mode: G.RING, pos: p, size: 2.8 + P * 2, life: 0.45, col: th.main, ink: true, jag: 1, sv });
      r.suck(p, 10 + P * 14, 1.6 + P, 0.22, 0.06, [th.main, th.accent]);
      r.warp('rm-void', p, 2, 2.2 + P, 0.5 * P, 0.25);
    },
    swing: swing({ cols: [0xff3bb0, 0xffe28a], n: 4, grav: -1, chips: [0x05020a], chipN: 5 }),
    ult: ult(seq(pulse({ mode: G.RING, size: 8, period: 0.4, col: 0xff3bb0, ground: true, ink: true, jag: 1 }), converge({ cols: [0xff3bb0, 0xffe28a], rate: 44, R: 4.2, swirl: 2, life: 0.45 }), warpU(2, 4.5, 0.7), slashes({ period: 0.45, cols: [0xff3bb0, 0xffe28a], sx: 3.4, sy: 0.9, ink: true, R: 2.2 })),
      finale({ cols: [0xff3bb0, 0xffe28a], ink: true, rays: 6 })),
  },
  // ---- Noruta · chakra: rasengan spirals + leaf-wind
  naruto: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.SPIRAL, pos: p, size: 3 + P * 2.2, life: 0.36, col: th.main, acc: th.accent, n: 3, spin: 3, sv });
      r.glyph({ mode: G.RAYS, pos: p, size: 3 + P, life: 0.28, col: th.spark, acc: th.main, n: 10, sv });
      r.fan(p, c.d, 10 + P * 10, { spread: 0.9, speed: [4, 9], life: [0.5, 0.9], size: 0.09, cols: [0xffe875, 0xff8c1a, 0x45d8ff], grav: 3, drag: 2, kind: P_CUBE, hdr: 1.7, heat: 0.5 });
    },
    swing: swing({ cols: [0xff8c1a, 0xffe875, 0x45d8ff], n: 6, volt: 1 }),
    ult: ult(seq(pulse({ mode: G.SPIRAL, size: 7, period: 0.3, col: 0xff8c1a, acc: 0x45d8ff, n: 3, spin: 3, ground: true }), orbit({ n: 9, R: 2.7, h: 1.2, cols: [0xff8c1a, 0xffe875], speed: 3.4, tilt: 0.7 }), converge({ cols: [0xff8c1a, 0x45d8ff, 0xffe875], rate: 48, R: 4 })),
      finale({ cols: [0xff8c1a, 0x45d8ff], mode: G.SPIRAL, n: 3, rays: 14 })),
  },
  // ---- Kuzin · ice: shard fan + frost mist
  bangvuc: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.SHARDS, pos: p, size: 3.2 + P * 2.6, life: 0.42, col: th.main, acc: 0xffffff, n: 11, sv });
      r.glyph({ mode: G.SHARDS, pos: gnd(p), size: 3.6 + P * 2.5, life: 0.6, col: 0xbfe8ff, acc: th.main, n: 14, ground: true, sv });
      r.glyph({ mode: G.FLARE, pos: p, size: 2 + P, life: 0.16, col: 0xffffff, acc: th.main, sv });
      r.fan(p, UPV, 12 + P * 12, { spread: 0.9, speed: [2, 6], life: [0.6, 1.1], size: 0.06, cols: [0xffffff, 0xc8f4ff], grav: -1, drag: 1.2, kind: P_CUBE, hdr: 1.8, heat: 0.3 });
    },
    swing: swing({ cols: [0xffffff, 0x9eeaff, 0x6fdcff], n: 8, speed: [1, 4], grav: -1, drag: 1.4, kind: P_CUBE, hdr: 1.8, life: [0.4, 0.9] }),
    ult: ult(seq(pulse({ mode: G.SHARDS, size: 9, period: 0.35, col: 0x6fdcff, acc: 0xffffff, n: 14, ground: true }), column({ cols: [0xffffff, 0xc8f4ff], rate: 40, rad: 2.4, speed: [0.5, 2], kind: P_CUBE, size: 0.07, hdr: 1.8, grav: -0.5 }), lift({ cols: [0xbfe8ff, 0x9eeaff], rate: 18, rad: 3 })),
      finale({ cols: [0x6fdcff, 0xffffff], mode: G.SHARDS, n: 16, rays: 16 })),
  },
  // ---- Borsolino · light: pellets at light speed, anamorphic flares, prism rays
  quangtoc: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.FLARE, pos: p, size: 3.4 + P * 2.4, life: 0.22, col: th.main, acc: th.core, rot: 0, sv });
      r.glyph({ mode: G.FLARE, pos: p, size: 2.4 + P * 1.6, life: 0.18, col: th.accent, acc: th.core, rot: PI / 2.6, sv });
      r.glyph({ mode: G.RAYS, pos: p, size: 4 + P * 2, life: 0.22, col: th.main, acc: th.core, n: 6, sv });
      r.fan(p, c.d, 8 + P * 10, { spread: 0.25, speed: [18, 30], life: [0.1, 0.2], size: 0.06, cols: [th.core, th.main], grav: 0, drag: 0, hdr: 3 });
    },
    swing: swing({ cols: [0xffffff, 0xffd23a], n: 6, speed: [8, 14], grav: 0, drag: 0.5, life: [0.12, 0.25], hdr: 3 }),
    ult: ult(seq(pulse({ mode: G.FLARE, size: 5, period: 0.18, col: 0xffd23a, acc: 0xffffff, h: 1.3 }), orbit({ n: 4, R: 2, h: 1.2, cols: [0xffffff, 0xffd23a], speed: 9, tilt: 0.5 }), converge({ cols: [0xffffff, 0xfff6c8], rate: 70, R: 4.5, swirl: 1, life: 0.3 }), pulse({ mode: G.RAYS, size: 8, period: 0.4, col: 0xffd23a, acc: 0xffffff, n: 12, ground: true })),
      finale({ cols: [0xffd23a, 0xffffff], mode: G.RING, rays: 16 })),
  },
  // ---- Madora · lunar: moon-lens cuts, violet echo rings
  kagetsu: {
    hit: (r, c) => {
      const { pos: p, P, th, ang, sv } = c;
      r.glyph({ mode: G.PETALS, pos: p, size: 2.8 + P * 1.4, life: 0.36, col: th.main, acc: th.core, n: 2, rot: ang + PI / 2, a: 0.7, sv });
      r.glyph({ mode: G.RING, pos: p, size: 2.4 + P * 2, life: 0.32, col: th.accent, acc: th.main, sv });
      r.glyph({ mode: G.RING, pos: p, size: 3.4 + P * 2.4, life: 0.4, col: th.main, acc: th.accent, delay: 0.1, a: 0.8, sv });
      r.chips(p, c.d, 5 + P * 6, [0x0b0516, 0x4a2a7a], { lift: 3 });
      r.fan(p, c.d, 8 + P * 8, { spread: 0.6, speed: [3, 8], cols: [th.main, th.spark], grav: 4 });
    },
    swing: swing({ cols: [0xb36bff, 0xe4c8ff], n: 5, grav: 2, chips: [0x0b0516], chipN: 4 }),
    ult: ult(seq(orbit({ n: 2, R: 2.5, h: 1.4, cols: [0xb36bff, 0xff7a3a], speed: 4, tilt: 0.8 }), pulse({ mode: G.RING, size: 8, period: 0.4, col: 0xb36bff, ground: true, ink: true, jag: 1 }), converge({ cols: [0xb36bff, 0xe4c8ff], rate: 34 }), pulse({ mode: G.PETALS, size: 5, period: 0.5, col: 0xb36bff, acc: 0xffffff, n: 2, spinRot: 1.2, h: 1.3 })),
      finale({ cols: [0xb36bff, 0xff7a3a], ink: true, rays: 10 })),
  },
  // ---- Thonos · gravity: matter sucked in, black well, released outward
  bathien: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.suck(p, 12 + P * 16, 2.2 + P, 0.3, 0.07, [0x5f7cff, 0xffb347]);
      r.glyph({ mode: G.RING, pos: p, size: 3 + P * 2, life: 0.5, col: th.main, ink: true, jag: 0.5, sv });
      r.glyph({ mode: G.RING, pos: p, size: 4 + P * 2.4, life: 0.4, col: th.accent, acc: th.main, delay: 0.22, sv });
      r.chips(p, UPV, 6 + P * 6, [0x3a3f58, 0x5f7cff], { speed: [1, 3], lift: 5, grav: -4, life: [0.6, 1.1] });
      r.warp('rm-grav', p, 2, 2.4 + P * 1.4, 0.7, 0.3);
    },
    swing: swing({ cols: [0x5f7cff, 0xffb347], n: 5, grav: -2, speed: [1, 4] }),
    ult: ult(seq(warpU(2, 5, 0.8), lift({ cols: [0x3a3f58, 0x5f7cff, 0xffb347], rate: 30, rad: 4 }), converge({ cols: [0x5f7cff, 0xffb347], rate: 50, R: 5, swirl: 3, life: 0.55 }), pulse({ mode: G.RING, size: 9, period: 0.45, col: 0x5f7cff, ground: true, ink: true, jag: 1 })),
      finale({ cols: [0xffb347, 0x5f7cff], decal: 'crack', rays: 8 })),
  },
  // ---- Garb · iron fist: concussion ring, rubble, anamorphic clang
  thietquyen: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c, g = gnd(p);
      r.glyph({ mode: G.RING, pos: g, size: 4.4 + P * 3, life: 0.4, col: th.main, acc: th.accent, jag: 0.6, ground: true, a: 0.75, sv });
      r.glyph({ mode: G.RING, pos: p, size: 2.8 + P * 2, life: 0.22, col: th.accent, acc: th.main, a: 0.8, sv });
      r.glyph({ mode: G.FLARE, pos: p, size: 3 + P, life: 0.18, col: th.main, acc: th.core, rot: 0, a: 0.8, sv });
      r.chips(p, c.d, 8 + P * 12, [0x8a8f9a, 0x5b606b, 0xcbb89a], { speed: [4, 10], lift: 3 });
      if (P >= 0.8 && p.y < 2.8) r.fx.crack(g, 1.2 + P * 1.5, th.accent);
    },
    swing: swing({ cols: [0xffffff, 0xa8d4ff], n: 5, speed: [5, 10], chips: [0x8a8f9a], chipN: 5 }),
    ult: ult(seq(converge({ cols: [0xcbb89a, 0xffffff], rate: 40, kind: P_CUBE, hdr: 1.8, size: 0.09 }), pulse({ mode: G.RING, size: 7, period: 0.3, col: 0x6fb8ff, acc: 0xffffff, jag: 0.6, ground: true }), column({ cols: [0x6fb8ff], rate: 12, dust: [0x8a8f9a, 0x5b606b, 0xcbb89a], speed: [1, 3] })),
      finale({ cols: [0x6fb8ff, 0xffffff], decal: 'crack', rays: 8 })),
  },
  // ---- Senguko · golden Buddha: lotus bloom, halo, rising gold
  kimquang: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.PETALS, pos: p, size: 3.4 + P * 2.4, life: 0.5, col: th.main, acc: th.accent, n: 8, sv });
      r.glyph({ mode: G.RING, pos: p, size: 2.4 + P, life: 0.35, col: th.core, acc: th.main, sv });
      r.glyph({ mode: G.RAYS, pos: p, size: 4, life: 0.3, col: th.accent, acc: th.core, n: 12, hi: true, sv });
      r.fan(p, UPV, 8 + P * 10, { spread: 0.8, speed: [1.5, 4], life: [0.8, 1.4], size: 0.07, cols: [th.main, th.accent, th.core], grav: -3, drag: 1, kind: P_EMBER, lift: 2 });
    },
    swing: swing({ cols: [0xffc53a, 0xfff2b0], n: 6, grav: -2, speed: [1, 4], kind: P_EMBER, life: [0.5, 1] }),
    ult: ult(seq(pulse({ mode: G.PETALS, size: 9, period: 0.45, col: 0xffc53a, acc: 0xfff2b0, n: 8, ground: true, spinRot: 0.5 }), column({ cols: [0xffc53a, 0xfff2b0, 0xffffff], rate: 44, rad: 1.8, speed: [2, 5], life: [0.9, 1.5] }), pulse({ mode: G.RAYS, size: 7, period: 0.35, col: 0xfff2b0, acc: 0xffffff, n: 14, h: 1.6, hi: true })),
      finale({ cols: [0xffc53a, 0xfff2b0], mode: G.PETALS, n: 8, second: G.PETALS, rays: 16 })),
  },
  // ---- Gojatoru · infinity: lensing, converge→diverge, split chroma
  vocuc: {
    hit: (r, c) => {
      const { pos: p, P, th, ang, sv } = c;
      r.suck(p, 10, 1.8, 0.12, 0.05, [th.main, th.accent]);
      r.after(0.12, () => {
        r.nova(p, 12 + Math.round(P * 10), { speed: [8, 14], life: [0.14, 0.26], size: 0.06, cols: [th.main, th.accent, 0xffffff], grav: 0, drag: 3, hdr: 2.8 });
        r.glyph({ mode: G.RING, pos: p, size: 2.6 + P * 2, life: 0.32, col: th.main, acc: th.accent, sv });
        r.glyph({ mode: G.FLARE, pos: p, size: 3 + P, life: 0.2, col: th.accent, acc: th.core, rot: ang, sv });
        r.fx.post?.punch(0.45 + P * 0.3);
      });
      r.glyph({ mode: G.RING, pos: p, size: 3.2 + P * 2.2, life: 0.4, col: th.accent, acc: th.main, delay: 0.2, sv });
      r.warp('rm-inf', p, 0, 2 + P, 0.45, 0.25);
    },
    swing: swing({ cols: [0x38e8ff, 0xb85cff], n: 5, grav: 0, speed: [4, 9], hdr: 2.8 }),
    ult: ult(seq(warpU(0, 4.5, 0.6), orbit({ n: 2, R: 2.3, h: 1.3, cols: [0x38e8ff, 0xb85cff], speed: 5, tilt: 1 }), converge({ cols: [0x38e8ff, 0xb85cff, 0xffffff], rate: 56, R: 4.5, swirl: 5 }), pulse({ mode: G.HEX, size: 8, period: 0.4, col: 0x38e8ff, acc: 0xb85cff, n: 6, ground: true })),
      finale({ cols: [0x38e8ff, 0xb85cff], mode: G.RING, rays: 12 })),
  },
  // ---- Sukana · invisible cuts: criss-cross lines, the screen itself tears
  tramvuong: {
    hit: (r, c) => {
      const { pos: p, P, th, ang, sv } = c;
      for (let i = 0; i < 3; i++) {
        const rot = ang + PI / 2 + rnd(-0.9, 0.9);
        r.glyph({ mode: G.LINE, pos: p, sx: 3.4 + P * 2.4, sy: 1, rot, life: 0.34, col: th.ink, ink: true, delay: i * 0.04, sv });
        r.glyph({ mode: G.LINE, pos: p, sx: 3.2 + P * 2.2, sy: 0.75, rot, life: 0.32, col: 0xff6a4a, acc: 0xffffff, delay: i * 0.04, sv });
        if (i < 2 && P >= 0.4) r.after(i * 0.04, () => r.cut(p, rot, 2.4 + P * 2, 0.32));
      }
      r.fan(p, c.d, 8 + P * 8, { spread: 0.8, speed: [3, 8], life: [0.4, 0.8], size: 0.07, cols: [th.main, th.accent], grav: 6, drag: 1.2, kind: P_EMBER });
      r.chips(p, c.d, 4 + P * 5, [0x0a0204, 0x5a1010], { lift: 3 });
    },
    swing: swing({ cols: [0xff3b22, 0xffa24a], n: 5, kind: P_EMBER, grav: 6, chips: [0x0a0204], chipN: 3 }),
    ult: ult(seq(slashes({ period: 0.16, cols: [0xff3b22, 0xfff0e6], sx: 5.5, sy: 0.5, cut: true, R: 2.4 }), column({ cols: [0xff3b22, 0xffa24a], rate: 26, rad: 1.2, dust: [0x0a0204] }), pulse({ mode: G.RING, size: 7, period: 0.5, col: 0xff3b22, ground: true, ink: true, jag: 1 })),
      finale({ cols: [0xff3b22, 0xffa24a], ink: true, decal: 'crack', rays: 6 })),
  },
  // ---- Sonkong · trickster monkey king: star ricochets and cloud puffs
  linhhau: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      for (let i = 0; i < 3; i++) r.fx.star(jit(p, 0.7 + P * 0.5), i % 2 ? 0xffffff : th.main, 0.9 + P * 1.1, 0.16 + i * 0.03, 4, th.core, undefined, sv);
      r.glyph({ mode: G.RING, pos: p, size: 2.4 + P * 2, life: 0.3, col: th.main, acc: th.accent, sv });
      r.chips(p, c.d, 6 + P * 6, [0xfff0c0, 0xffe9a8, 0xffffff], { speed: [1, 3], size: [0.14, 0.26], life: [0.5, 0.9], grav: -1, drag: 2, lift: 1.5 });
      r.fan(p, c.d, 8 + P * 8, { spread: 0.9, speed: [6, 11], life: [0.4, 0.8], size: 0.1, cols: [th.main, th.accent, 0xffffff], grav: 18, drag: 0.6, kind: P_CUBE, hdr: 2 });
    },
    swing: swing({ cols: [0xffcb3b, 0x2ee6a8, 0xfff0a0], n: 6, grav: 8, kind: P_CUBE, hdr: 2, size: 0.08 }),
    ult: ult(seq(orbit({ n: 5, R: 2.3, h: 1.2, cols: [0xffcb3b, 0x2ee6a8], speed: 4.5, tilt: 0.8 }), column({ cols: [0xffcb3b], rate: 14, rad: 2.2, speed: [0.5, 2], dust: [0xfff0c0, 0xffffff, 0xffe9a8] }), pulse({ mode: G.SPIRAL, size: 7, period: 0.35, col: 0x2ee6a8, acc: 0xffcb3b, n: 4, spin: 3, ground: true })),
      finale({ cols: [0xffcb3b, 0x2ee6a8], mode: G.SPIRAL, n: 4, rays: 14 })),
  },
  // ---- Kastel · gunner: muzzle-flash contact, ricochet, brass and powder smoke
  hoaluc: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.FLARE, pos: p, size: 1.8 + P * 1.4, life: 0.12, col: th.core, acc: th.main, rot: Math.random() * PI, sv });
      r.glyph({ mode: G.RAYS, pos: p, size: 2.4 + P, life: 0.14, col: th.main, acc: th.core, n: 5, sv });
      r.fan(p, c.d, 8 + P * 10, { spread: 0.25, speed: [14, 26], life: [0.12, 0.24], size: 0.05, cols: [th.core, th.spark, th.main], grav: 2, drag: 1, hdr: 3 });
      r.chips(p, c.d, 3 + P * 4, [0xffd98a, 0xb88a3a], { speed: [3, 7], size: [0.05, 0.09], lift: 3 });
      r.chips(p, UPV, 2 + P * 3, [0x6a6a72, 0x8a8a92], { speed: [0.5, 1.5], size: [0.14, 0.22], life: [0.7, 1.2], grav: -1, drag: 2, lift: 1 });
    },
    swing: swing({ cols: [0xffd98a, 0xffb02e], n: 4, speed: [6, 12], grav: 6 }),
    ult: ult(seq(converge({ cols: [0xffd98a, 0xffb02e, 0xffffff], rate: 30 }), pulse({ mode: G.FLARE, size: 3.4, period: 0.11, col: 0xffb02e, acc: 0xfff4dc, h: 1.4 }), pulse({ mode: G.HEX, size: 6, period: 0.4, col: 0xffb02e, acc: 0xffffff, n: 6, ground: true }), column({ cols: [0xffd98a], rate: 20, rad: 2, speed: [2, 4], grav: 8, kind: P_CUBE, hdr: 1.8, size: 0.05 })),
      finale({ cols: [0xffb02e, 0xffd98a], mode: G.HEX, n: 6, rays: 8, decal: 'scorch' })),
  },
  // ---- Zenku · inventor: reaction lattice, bubbling sparks
  thachhoc: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.HEX, pos: p, size: 2.2 + P * 1.8, life: 0.35, col: th.main, acc: th.accent, n: 6, sv });
      r.glyph({ mode: G.CRACKLE, pos: p, size: 2.4 + P, life: 0.26, col: th.impact, acc: th.core, n: 8, sv });
      r.fan(p, UPV, 8 + P * 10, { spread: 0.9, speed: [2, 5], life: [0.6, 1], size: 0.1, cols: [th.main, th.spark, th.accent], grav: -3, drag: 1.5, kind: P_CUBE, hdr: 1.8 });
      if (P >= 0.75 && p.y < 2.8) r.fx.scorch(gnd(p), 0.7 + P, th.main);
    },
    swing: swing({ cols: [0x3fe0c0, 0xffb35a, 0xbafff0], n: 5, volt: 1, kind: P_CUBE, hdr: 1.9 }),
    ult: ult(seq(pulse({ mode: G.HEX, size: 8, period: 0.35, col: 0x3fe0c0, acc: 0xffb35a, n: 6, ground: true }), sky({ rate: 1.6, R: 4, col: 0x7ff5dc }), converge({ cols: [0x3fe0c0, 0xffb35a], rate: 36 }), column({ cols: [0xbafff0, 0x3fe0c0], rate: 22, rad: 1.6, speed: [1, 3], kind: P_CUBE, hdr: 1.8, size: 0.08 })),
      finale({ cols: [0x3fe0c0, 0xffb35a], mode: G.HEX, n: 6, decal: 'scorch' })),
  },
  // ---- Quan Vũ · Green Dragon Glaive: heavy crescent cut, dragon mist
  quanvu: {
    hit: (r, c) => {
      const { pos: p, P, th, ang, sv } = c, rot = ang + PI / 2 - 0.6;
      r.glyph({ mode: G.LINE, pos: p, sx: 4.2 + P * 2.4, sy: 1.2, rot, life: 0.4, col: th.ink, ink: true, sv });
      r.glyph({ mode: G.LINE, pos: p, sx: 4 + P * 2.2, sy: 0.8, rot, life: 0.34, col: th.main, acc: th.core, sv });
      r.glyph({ mode: G.LINE, pos: p, sx: 3 + P * 1.6, sy: 0.4, rot: rot + 0.8, life: 0.3, col: th.accent, acc: th.core, delay: 0.04, sv });
      r.glyph({ mode: G.RING, pos: gnd(p), size: 4 + P * 2.6, life: 0.45, col: th.main, acc: th.accent, jag: 1, ground: true, sv });
      r.chips(p, UPV, 5 + P * 6, [0xc8ffe8, 0x6dffc8], { speed: [1, 3], size: [0.16, 0.3], life: [0.7, 1.2], grav: -1, drag: 2, lift: 1.5 });
    },
    swing: swing({ cols: [0x2dffb0, 0xe8ffe8], n: 7, speed: [3, 8], chips: [0xc8ffe8], chipN: 4 }),
    ult: ult(seq(orbit({ n: 6, R: 2.4, h: 1.2, cols: [0x2dffb0, 0xeafff6], speed: 3.6, tilt: 1.1 }), pulse({ mode: G.SPIRAL, size: 8, period: 0.35, col: 0x2dffb0, acc: 0xeafff6, n: 2, spin: 2.5, ground: true }), column({ cols: [0x2dffb0], rate: 18, rad: 1.8, dust: [0xc8ffe8, 0x6dffc8], speed: [1, 3] })),
      finale({ cols: [0x2dffb0, 0xeafff6], decal: 'crack', rays: 8 })),
  },
  // ---- Missile President: ordnance — fireball bloom, shrapnel, smoke columns
  missile: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.RAYS, pos: p, size: 3.2 + P * 2, life: 0.3, col: th.spark, acc: th.main, n: 9, sv });
      r.glyph({ mode: G.RING, pos: gnd(p), size: 4.4 + P * 2.6, life: 0.45, col: th.main, acc: th.accent, jag: 1, ground: true, sv });
      r.fan(p, c.d, 8 + P * 10, { spread: 0.9, speed: [5, 11], life: [0.4, 0.8], size: 0.12, cols: [th.main, th.accent, th.core], grav: 12, drag: 0.8, kind: P_EMBER, hdr: 2.2 });
      r.fan(p, c.d, 8 + P * 8, { spread: 0.4, speed: [14, 24], life: [0.15, 0.3], size: 0.05, cols: [th.core, th.spark], grav: 4, drag: 1 });
      r.chips(p, UPV, 4 + P * 5, [0x2a2a30, 0x4a4a52], { speed: [1, 3], size: [0.2, 0.34], life: [0.8, 1.4], grav: -1, drag: 1.6, lift: 2 });
    },
    swing: swing({ cols: [0xff6a2a, 0xffd36a], n: 4, grav: 8 }),
    ult: ult(seq(column({ cols: [0xff6a2a, 0xffd36a, 0xfff4d6], rate: 50, rad: 1.8, speed: [4, 9], dust: [0x2a2a30, 0x4a4a52] }), converge({ cols: [0xff6a2a, 0xffd36a], rate: 30 }), pulse({ mode: G.RING, size: 8, period: 0.35, col: 0xff6a2a, acc: 0xffd36a, jag: 1, ground: true })),
      finale({ cols: [0xff6a2a, 0xffd36a], decal: 'scorch', rays: 10 })),
  },
  // ---- Lubo · halberd war god: fiery cleave, floor fire-cracks
  chienthan: {
    hit: (r, c) => {
      const { pos: p, P, th, ang, sv } = c, rot = ang + PI / 2 + 0.5;
      r.glyph({ mode: G.LINE, pos: p, sx: 5.2 + P * 2.4, sy: 1.9, rot, life: 0.46, col: 0x1a0602, ink: true, sv });
      r.glyph({ mode: G.LINE, pos: p, sx: 5 + P * 2.2, sy: 1.3, rot, life: 0.44, col: 0xffd060, acc: 0xffffff, sv });
      r.glyph({ mode: G.RAYS, pos: p, size: 3.4 + P * 1.6, life: 0.32, col: 0xffe0a0, acc: 0xffffff, n: 7, sv });
      r.glyph({ mode: G.SHARDS, pos: gnd(p), size: 3.8 + P * 2, life: 0.55, col: 0x1a0602, ink: true, n: 8, ground: true, sv });
      r.glyph({ mode: G.SHARDS, pos: gnd(p), size: 3.6 + P * 2, life: 0.55, col: 0xffd060, acc: 0xffffff, n: 8, ground: true, sv });
      r.fan(p, c.d, 10 + P * 12, { spread: 0.6, speed: [5, 11], life: [0.4, 0.9], size: 0.09, cols: [th.main, th.accent, th.core], grav: 8, drag: 0.8, kind: P_EMBER });
    },
    swing: swing({ cols: [0xff5a1a, 0xffd060], n: 8, kind: P_EMBER, grav: 5, life: [0.3, 0.7], size: 0.09 }),
    ult: ult(seq(column({ cols: [0xff5a1a, 0xffd060], rate: 50, rad: 1.6, speed: [4, 8] }), orbit({ n: 1, R: 2.4, h: 1.2, cols: [0xff5a1a, 0xffd060], speed: 5, size: 0.2, tilt: 0.7 }), pulse({ mode: G.SHARDS, size: 8, period: 0.4, col: 0xff5a1a, acc: 0xffd060, n: 9, ground: true }), converge({ cols: [0xff5a1a, 0xffd060], rate: 30 })),
      finale({ cols: [0xff5a1a, 0xffd060], mode: G.SHARDS, n: 10, decal: 'crack' })),
  },
  // ---- Hanquin · petrification: heart pops, stone shards crawl out of the wound
  nuvuong: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.HEART, pos: p, size: 1.5 + P * 1.1, life: 0.55, col: th.main, acc: th.core, y: 0.6, sv });
      r.glyph({ mode: G.SHARDS, pos: gnd(p), size: 3 + P * 2, life: 0.6, col: 0x9a9aa2, acc: th.spark, n: 7, ground: true, sv });
      r.glyph({ mode: G.RING, pos: gnd(p), size: 3 + P * 2, life: 0.45, col: th.main, acc: th.accent, ground: true, sv });
      r.chips(p, c.d, 6 + P * 8, [0x8a8a92, 0x6a6a72, 0xb0b0b8], { speed: [2, 6], lift: 2.5 });
      r.fan(p, UPV, 8 + P * 8, { spread: 0.9, speed: [1, 3], life: [0.7, 1.2], size: 0.07, cols: [th.impact, th.accent, 0xffffff], grav: -2, drag: 1, kind: P_EMBER });
    },
    swing: swing({ cols: [0xff8cc8, 0xffd86a], n: 6, grav: -1, speed: [1, 3], kind: P_EMBER, life: [0.5, 1] }),
    ult: ult(seq(pulse({ mode: G.HEART, size: 2.6, period: 0.3, col: 0xff5fb0, acc: 0xfff0f8, h: 2.2 }), pulse({ mode: G.PETALS, size: 8, period: 0.5, col: 0xff5fb0, acc: 0xffd86a, n: 6, ground: true }), converge({ cols: [0xff8cc8, 0xffd86a], rate: 30, kind: P_EMBER, life: 0.6 }), lift({ cols: [0x8a8a92, 0x6a6a72], rate: 10, rad: 3 })),
      finale({ cols: [0xff5fb0, 0xffd86a], mode: G.PETALS, n: 6, second: G.RING, rays: 8 })),
  },
  // ---- Odin · Allfather: rune ring, spear flash of cyan-gold
  odin: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.RING, pos: gnd(p), size: 3.6 + P * 2.4, life: 0.55, col: th.accent, acc: th.main, n: 8, spin: 2, ground: true, sv });
      r.glyph({ mode: G.LINE, pos: p, sx: 3.8 + P * 2, sy: 0.5, rot: PI / 2, life: 0.3, col: th.main, acc: 0xffffff, sv });
      r.glyph({ mode: G.RAYS, pos: p, size: 3.2, life: 0.26, col: th.accent, acc: th.core, n: 6, sv });
      r.fan(p, c.d, 8 + P * 10, { spread: 0.6, speed: [4, 10], cols: [th.accent, th.main, th.core], grav: 6 });
    },
    swing: swing({ cols: [0x5fd4ff, 0xffd86b], n: 6, speed: [3, 8] }),
    ult: ult(seq(pulse({ mode: G.RING, size: 8, period: 0.4, col: 0xffd86b, acc: 0x5fd4ff, n: 8, spin: 2, ground: true }), converge({ cols: [0x5fd4ff, 0xffd86b], rate: 40 }), slashes({ period: 0.3, cols: [0x5fd4ff, 0xffffff], sx: 4.5, sy: 0.4, R: 1.2 }), column({ cols: [0xffd86b], rate: 16, rad: 1.5 })),
      finale({ cols: [0xffd86b, 0x5fd4ff], n: 8, rays: 12 })),
  },
  // ---- Loki · trickster: the hit is echoed by illusions a heartbeat later
  loki: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.FLARE, pos: p, size: 2.6 + P * 1.8, life: 0.2, col: th.main, acc: th.core, rot: rnd(0, PI), sv });
      for (let i = 1; i <= 2; i++) r.after(i * 0.09, () => {
        const q = jit(p, 0.9 + P * 0.5);
        r.glyph({ mode: G.RAYS, pos: q, size: 2 + P, life: 0.22, col: th.main, acc: th.accent, n: 6, a: 0.8 / i, sv });
        r.fan(q, c.d, 5 + P * 5, { spread: 0.8, speed: [3, 8], cols: [th.main, th.accent], grav: 6 });
      });
      for (let i = 0; i < 2; i++) r.glyph({ mode: G.LINE, pos: p, sx: 2.2, sy: 0.35, rot: rnd(0, PI), life: 0.24, col: th.accent, acc: 0xffffff, sv });
      r.fan(p, c.d, 8 + P * 10, { spread: 0.6, speed: [4, 10], cols: [th.main, th.accent, th.core], grav: 6 });
    },
    swing: swing({ cols: [0x2ef296, 0xffd24a], n: 5, speed: [3, 8] }),
    ult: ult(seq(orbit({ n: 2, R: 2.2, h: 1.2, cols: [0x2ef296, 0xffd24a], speed: 6, tilt: 0.6 }), pulse({ mode: G.SHARDS, size: 8, period: 0.35, col: 0x2ef296, acc: 0xffd24a, n: 10, ground: true }), converge({ cols: [0x2ef296, 0xffd24a, 0xffffff], rate: 34 })),
      finale({ cols: [0x2ef296, 0xffd24a], mode: G.SHARDS, n: 10 })),
  },
  // ---- Thor · lightning: a sky bolt answers the hit, the floor crackles
  thor: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c, g = gnd(p);
      r.glyph({ mode: G.CRACKLE, pos: p, size: 3.2 + P * 1.6, life: 0.34, col: th.main, acc: th.accent, n: 13, sv });
      r.glyph({ mode: G.CRACKLE, pos: g, size: 4 + P * 1.6, life: 0.42, col: th.accent, acc: th.main, n: 10, ground: true, sv });
      r.glyph({ mode: G.RING, pos: g, size: 3.4 + P * 2.4, life: 0.4, col: th.main, acc: th.core, jag: 1, ground: true, sv });
      if (P >= 0.6) r.fx.lightning(p, 13, th.main, sv);
      r.fan(p, c.d, 12 + P * 14, { spread: 0.7, speed: [10, 20], cols: [th.core, th.main, th.accent], grav: 6, hdr: 2.8 });
    },
    swing: swing({ cols: [0x38b6ff, 0xffd860, 0xffffff], n: 6, volt: 2, speed: [5, 12] }),
    ult: ult(seq(sky({ rate: 5, R: 6, col: 0x70d6ff, big: true }), pulse({ mode: G.CRACKLE, size: 9, period: 0.22, col: 0x38b6ff, acc: 0xffd860, n: 14, ground: true }), converge({ cols: [0x70d6ff, 0xffd860, 0xffffff], rate: 60 }), warpU(0, 4.5, 0.5)),
      finale({ cols: [0x70d6ff, 0xffd860], mode: G.CRACKLE, n: 14, decal: 'scorch' })),
  },
  // ---- Shiva · Nataraja: ring of fire that beats with the drum
  shiva: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.RING, pos: gnd(p), size: 4 + P * 2.6, life: 0.55, col: th.main, acc: th.accent, n: 12, spin: 3, ground: true, sv });
      r.glyph({ mode: G.RAYS, pos: p, size: 3.2 + P * 1.4, life: 0.28, col: th.accent, acc: th.core, n: 8, sv });
      r.glyph({ mode: G.RING, pos: p, size: 2.4 + P * 1.6, life: 0.26, col: th.core, acc: th.main, sv });
      r.fan(p, c.d, 10 + P * 12, { spread: 0.7, speed: [4, 9], life: [0.5, 1], size: 0.09, cols: [th.main, th.accent, th.core], grav: 6, drag: 0.7, kind: P_EMBER });
      r.chips(p, UPV, 4 + P * 5, [0x2a2224, 0x4a3a34], { speed: [1, 3], size: [0.14, 0.24], lift: 2.5, grav: -0.6, life: [0.9, 1.5] });
    },
    swing: swing({ cols: [0xff6a1a, 0xffd060], n: 8, kind: P_EMBER, grav: 4, size: 0.09, life: [0.3, 0.8] }),
    ult: ult(seq(orbit({ n: 8, R: 2.8, h: 1.2, cols: [0xff6a1a, 0xffd060], speed: 5, tilt: 0.4 }), pulse({ mode: G.RING, size: 9, period: 0.5, col: 0xff6a1a, acc: 0xffd060, n: 12, spin: 3, ground: true }), column({ cols: [0xff6a1a, 0xffd060], rate: 44, rad: 1.6, dust: [0x2a2224] }), warpU(1, 4.5, 0.5)),
      finale({ cols: [0xff6a1a, 0xffd060], n: 12, decal: 'scorch', rays: 14 })),
  },
  // ---- Vishnu · Sudarshana: a toothed chakra disc spins out of the contact
  vishnu: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.RING, pos: p, size: 3 + P * 2, life: 0.4, col: th.main, acc: th.accent, n: 10, spin: 4, sv });
      r.glyph({ mode: G.SPIRAL, pos: p, size: 2.6 + P * 1.6, life: 0.34, col: th.accent, acc: th.core, n: 2, spin: 3, sv });
      r.glyph({ mode: G.RAYS, pos: p, size: 4 + P, life: 0.25, col: th.spark, acc: th.core, n: 16, sv });
      r.fan(p, c.d, 8 + P * 10, { spread: 0.6, speed: [5, 11], cols: [th.main, th.accent, th.spark], grav: 4 });
    },
    swing: swing({ cols: [0xffc43a, 0x6aa0ff, 0xfff2b0], n: 6, speed: [3, 8] }),
    ult: ult(seq(orbit({ n: 6, R: 2.6, h: 1.3, cols: [0xffc43a, 0x6aa0ff], speed: 4.5, tilt: 0.5 }), pulse({ mode: G.RING, size: 8, period: 0.4, col: 0xffc43a, acc: 0x6aa0ff, n: 10, spin: 4, ground: true }), converge({ cols: [0xffc43a, 0x6aa0ff, 0xfff2b0], rate: 40 })),
      finale({ cols: [0xffc43a, 0x6aa0ff], n: 10, rays: 16 })),
  },
  // ---- Brahma · creation: four faces, four directions, a lotus of gold and rose
  brahma: {
    hit: (r, c) => {
      const { pos: p, P, th, sv } = c;
      r.glyph({ mode: G.PETALS, pos: p, size: 3 + P * 1.8, life: 0.5, col: th.main, acc: th.accent, n: 4, a: 0.85, sv });
      r.glyph({ mode: G.PETALS, pos: gnd(p), size: 4 + P * 2.4, life: 0.6, col: th.accent, acc: th.main, n: 8, ground: true, sv });
      for (let i = 0; i < 4; i++) r.glyph({ mode: G.LINE, pos: p, sx: 3 + P * 1.4, sy: 0.3, rot: (i * PI) / 4 + c.ang, life: 0.3, col: th.spark, acc: th.core, delay: i * 0.015, sv });
      r.fan(p, UPV, 8 + P * 10, { spread: 0.8, speed: [1.5, 4], life: [0.8, 1.4], size: 0.07, cols: [th.main, th.accent, th.core], grav: -3, drag: 1, kind: P_EMBER, lift: 2 });
    },
    swing: swing({ cols: [0xffc84a, 0xf08cc0, 0xfff0b8], n: 6, grav: -1, speed: [1, 4], kind: P_EMBER, life: [0.5, 1] }),
    ult: ult(seq(pulse({ mode: G.PETALS, size: 9, period: 0.45, col: 0xffc84a, acc: 0xf08cc0, n: 8, ground: true, spinRot: 0.4 }), pulse({ mode: G.PETALS, size: 5, period: 0.35, col: 0xf08cc0, acc: 0xffc84a, n: 4, spinRot: 1, h: 1.4 }), column({ cols: [0xffc84a, 0xf08cc0, 0xfff0b8], rate: 42, rad: 1.8, speed: [2, 5], life: [0.9, 1.5] })),
      finale({ cols: [0xffc84a, 0xf08cc0], mode: G.PETALS, n: 8, second: G.PETALS, rays: 4 })),
  },
};
