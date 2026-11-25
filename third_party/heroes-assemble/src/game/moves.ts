import type { ArcDef, Pose } from './rig';
import {
  merge, torso, STANCE, L_STANCE, L_LUNGE, L_LUNGE_R, L_WIDE, L_CROUCH, L_TUCK, L_AIR, L_KICKBACK,
  A_SHEATH_L, A_HIGH_R, A_HIGH_L, A_THRUST_PREP_R, A_THRUST_R, A_THRUST_L, A_THRUST_PREP_L, A_CROSS, A_OUT, A_LOW_R, A_LOW_L, A_BACK_R, A_BACK_L,
  POSE_SHEATHE,
} from './poses';

export type React = 'light' | 'heavy' | 'launch' | 'knock' | 'spin' | 'slam';

export interface SlashFx { roll: number; a0: number; a1: number; yaw?: number; pitch?: number; r?: number; col?: number; w?: number; y?: number; thrust?: boolean }
export type ProjKind =
  | 'wave' | 'swallow' | 'giant' | 'hawk' | 'hawkBig'
  | 'shuriken' | 'fireball' | 'dragonFire' | 'senbon' | 'yasaka'
  | 'airBlade' | 'fistWave' | 'crossFangWave';

export interface HitDef {
  t: number; range: number; arc: number; dmg: number; kb: number; up?: number; react: React;
  stop?: number; shake?: number; radial?: boolean; fx?: SlashFx | SlashFx[]; sfx?: 'light' | 'heavy' | 'huge';
  /** character-specific hit visual (shield bash, piston punch, palm cannon …) — interpreted by the fighter's hitFx() */
  vfx?: string;
  /** vertical offset of the hit visual origin */
  y?: number;
}
export interface DashDef { t0: number; t1: number; extra: number; max: number; dmg: number; react: React; kb: number; up?: number; delayed?: number; angle?: number }
export interface ProjDef { t: number; kind: ProjKind; count?: number; spread?: number; dmg: number; speed: number; range: number; react: React }

export interface MoveDef {
  id: string; name?: string; vi?: string;
  style: 0 | 1 | 2 | 3; dur: number; cancel: number;
  keys: [number, Pose][];
  arcs?: ArcDef[];
  hits?: HitDef[];
  motion?: [number, number, number][];
  strafe?: [number, number, number];
  approach?: number; reach?: number;
  hop?: [number, number, number];
  spin?: [number, number, number];
  dash?: DashDef[];
  proj?: ProjDef[];
  air?: boolean; hover?: boolean; vy?: [number, number];
  armor?: boolean; invuln?: [number, number];
  /** engine specials — fighters may define their own string specials handled in moveStarted()/moveTick() */
  special?: 'dive' | 'tornado' | 'iai' | 'counter' | 'launchFollow' | 'parry' | (string & {});
  big?: boolean;
  /** true = martial arts strike (uses martial swing/hit audio & shockwave vectors instead of sword slash) */
  martial?: boolean;
  /** active limbs for Garou/martial ribbon trails */
  limbs?: ('R' | 'L' | 'FR' | 'FL' | 'G')[];
  slowmo?: [number, number, number];
  styleAt?: [number, 0 | 1 | 2 | 3][];
  finisher?: boolean; skill?: boolean; cd?: number; cine?: boolean;
  rate?: number; spiritOrbit?: [number, number];
  flash?: number; ring?: number;
  /** earliest time a dodge may cancel this move (defaults to just after the first hit) */
  dodgeCancel?: number;
  /** resource cost (Thiên Cơ core energy) */
  energy?: number;
  /** requires the shield to be in hand (Trấn Sơn) */
  needShield?: boolean;
  /** camera shot id override for cine moves */
  shot?: string;
}

const D = (n: number) => n; // degrees marker for readability
const RL = (a: ArcDef): ArcDef => ({ ...a, hand: 'L', roll: Math.PI - a.roll, yaw: -(a.yaw || 0) });

export interface SlashOpts {
  id: string; name?: string; vi?: string; style: 0 | 1 | 2 | 3; hand: 'R' | 'L' | 'RL';
  roll: number; a0: number; a1: number; pitch?: number; yaw?: number;
  t0?: number; t: number; dur: number; cancel: number;
  body0: Pose; body1: Pose; end?: Pose;
  dmg: number; kb: number; up?: number; react?: React; range?: number; arc?: number;
  stop?: number; shake?: number; lOff?: number; col?: number; r?: number; sfx?: 'light' | 'heavy' | 'huge';
  extra?: Partial<MoveDef>;
}
export function slash(o: SlashOpts): MoveDef {
  const t0 = o.t0 ?? Math.max(0.05, o.t - 0.07);
  const arcs: ArcDef[] = [];
  const base: ArcDef = { hand: 'R', t0, t1: o.t + 0.02, a0: o.a0, a1: o.a1, roll: o.roll, pitch: o.pitch ?? 0.1, yaw: o.yaw ?? 0, hold: Math.max(0.07, (o.dur - o.t) * 0.55) };
  const fx: SlashFx[] = [];
  if (o.hand === 'R' || o.hand === 'RL') { arcs.push(base); fx.push({ roll: base.roll, a0: o.a0, a1: o.a1, pitch: base.pitch, yaw: base.yaw, col: o.col, r: o.r }); }
  if (o.hand === 'L') { const l = { ...base, hand: 'L' as const }; arcs.push(l); fx.push({ roll: l.roll, a0: o.a0, a1: o.a1, pitch: l.pitch, yaw: l.yaw, col: o.col, r: o.r }); }
  if (o.hand === 'RL') {
    const off = o.lOff ?? 0.03;
    const l = RL({ ...base, t0: t0 + off, t1: base.t1 + off });
    arcs.push(l);
    fx.push({ roll: l.roll, a0: o.a0, a1: o.a1, pitch: l.pitch, yaw: l.yaw, col: o.col, r: o.r });
  }
  return {
    id: o.id, name: o.name, vi: o.vi, style: o.style, dur: o.dur, cancel: o.cancel,
    keys: [[0, o.body0], [o.t, o.body1], [o.dur, o.end ?? STANCE[o.style]]],
    arcs,
    hits: [{ t: o.t, range: o.range ?? 2.6, arc: o.arc ?? 80, dmg: o.dmg, kb: o.kb, up: o.up, react: o.react ?? 'light', stop: o.stop, shake: o.shake, fx, sfx: o.sfx }],
    motion: [[0, o.t + 0.02, 5]],
    approach: 1.7,
    ...o.extra,
  };
}

const S1 = A_SHEATH_L;
export const MOVES: Record<string, MoveDef> = {};
export const add = (m: MoveDef) => {
  if (MOVES[m.id]) throw new Error(`Duplicate move id: ${m.id}`);
  MOVES[m.id] = m;
};

// ======================= BASE CHAIN (neutral) =======================
add(slash({ id: 'kazekiri', name: 'Ichi no Kata: Kazekiri', vi: 'Chém Gió', style: 1, hand: 'R', roll: 0.12, a0: D(-115), a1: D(70), t: 0.1, dur: 0.42, cancel: 0.2,
  body0: merge(torso(-0.8, 0.15), L_STANCE, S1), body1: merge(torso(0.75, 0.25), L_LUNGE, S1), dmg: 7, kb: 2.5 }));
add(slash({ id: 'tsubame', name: 'Ni no Kata: Tsubame Gaeshi', vi: 'Én Lượn Hồi', style: 1, hand: 'R', roll: -0.75, a0: D(85), a1: D(-120), t: 0.11, dur: 0.46, cancel: 0.22,
  body0: merge(torso(0.7, 0.25), L_LUNGE, S1), body1: merge(torso(-0.6, 0.0), L_LUNGE_R, S1), dmg: 8, kb: 1.5, up: 4 }));
add(slash({ id: 'juji', name: 'San no Kata: Jūji Raikō', vi: 'Thập Tự Lôi Quang', style: 2, hand: 'RL', roll: -0.8, a0: D(-120), a1: D(65), t: 0.12, dur: 0.52, cancel: 0.27,
  body0: merge(torso(0, -0.1), L_STANCE, A_HIGH_R, A_HIGH_L), body1: merge(torso(0, 0.4), L_LUNGE), dmg: 6, kb: 3, react: 'heavy', sfx: 'heavy',
  extra: { hits: [
    { t: 0.12, range: 2.7, arc: 80, dmg: 6, kb: 1, react: 'light', fx: { roll: -0.8, a0: -120, a1: 65, pitch: 0.1 } },
    { t: 0.16, range: 2.7, arc: 80, dmg: 7, kb: 3.5, react: 'heavy', sfx: 'heavy', fx: { roll: Math.PI + 0.8, a0: -120, a1: 65, pitch: 0.1 } },
  ] } }));
add({
  id: 'tenrai', name: 'Hiken: Tenrai Otoshi', vi: 'Thiên Lôi Giáng', style: 3, dur: 0.85, cancel: 0.58, finisher: true,
  keys: [[0, merge(torso(0, -0.2), L_CROUCH, A_HIGH_R, A_HIGH_L)], [0.16, merge(torso(0, -0.35), L_TUCK, A_HIGH_R, A_HIGH_L)], [0.32, merge(torso(0, 0.8), L_LUNGE, A_LOW_R, A_LOW_L)], [0.85, STANCE[3]]],
  arcs: [
    { hand: 'R', t0: 0.2, t1: 0.31, a0: 120, a1: -55, roll: Math.PI / 2, yaw: -0.15, hold: 0.1 },
    { hand: 'L', t0: 0.21, t1: 0.32, a0: 120, a1: -55, roll: Math.PI / 2, yaw: 0.15, hold: 0.1 },
  ],
  hop: [0.06, 0.31, 1.4],
  motion: [[0.04, 0.3, 6]], approach: 1.8,
  hits: [{ t: 0.31, range: 3.4, arc: 75, dmg: 18, kb: 7, react: 'knock', stop: 0.13, shake: 0.6, sfx: 'huge',
    fx: [{ roll: Math.PI / 2, a0: 125, a1: -60, yaw: -0.15, r: 2.2, w: 1.3 }, { roll: Math.PI / 2, a0: 125, a1: -60, yaw: 0.15, r: 2.2, w: 1.3 }, { roll: Math.PI / 2, a0: 125, a1: -60, r: 2.6, col: 0x7fe6ff, w: 1.6 }] }],
  ring: 0.31, spiritOrbit: [0.18, 0.32],
});

// ======================= RUSH CHAIN (forward) =======================
add({
  id: 'hayabusa', name: 'Hayabusa Tsuki', vi: 'Cắt Lao Đâm', style: 1, dur: 0.44, cancel: 0.24,
  keys: [[0, merge(torso(-0.6, 0.2), L_STANCE, A_THRUST_PREP_R, S1)], [0.1, merge(torso(0.15, 0.45), L_LUNGE, A_THRUST_R, S1)], [0.44, STANCE[1]]],
  hits: [{ t: 0.1, range: 3.0, arc: 40, dmg: 8, kb: 3, react: 'light', fx: { thrust: true, roll: 0, a0: 0, a1: 0 } }],
  approach: 1.9, reach: 40, motion: [[0, 0.1, 4]],
});
add({
  id: 'kaiten', name: 'Kaiten Nidan', vi: 'Hồi Toàn Nhị Đoạn', style: 2, dur: 0.56, cancel: 0.32,
  keys: [[0, merge(torso(-0.6, 0.15), L_WIDE, A_OUT)], [0.3, merge(torso(0.3, 0.2), L_WIDE, A_OUT)], [0.56, STANCE[2]]],
  spin: [0.04, 0.34, -1],
  hits: [
    { t: 0.13, range: 2.7, arc: 180, radial: true, dmg: 6, kb: 1.5, react: 'light', fx: { roll: 0.05, a0: 180, a1: -180, r: 1.9 } },
    { t: 0.28, range: 2.7, arc: 180, radial: true, dmg: 6, kb: 2.5, react: 'heavy', fx: { roll: -0.05, a0: 180, a1: -180, r: 2.0 } },
  ],
  motion: [[0, 0.3, 4]], approach: 1.5,
});
add({
  id: 'ranbu', name: 'Sanken Ranbu', vi: 'Tam Kiếm Loạn Vũ', style: 3, dur: 0.74, cancel: 0.5,
  keys: [[0, merge(torso(-0.5, 0.3), L_LUNGE)], [0.15, merge(torso(0.5, 0.35), L_LUNGE)], [0.3, merge(torso(-0.5, 0.35), L_LUNGE)], [0.42, merge(torso(0.3, 0.4), L_LUNGE)], [0.74, STANCE[3]]],
  arcs: [
    { hand: 'R', t0: 0.02, t1: 0.09, a0: -100, a1: 60, roll: 0.35 },
    { hand: 'L', t0: 0.09, t1: 0.16, a0: -100, a1: 60, roll: Math.PI - 0.35 },
    { hand: 'R', t0: 0.17, t1: 0.24, a0: 80, a1: -100, roll: -0.5 },
    { hand: 'L', t0: 0.24, t1: 0.31, a0: 80, a1: -100, roll: Math.PI + 0.5 },
    { hand: 'R', t0: 0.32, t1: 0.4, a0: -110, a1: 70, roll: 0.05, hold: 0.1 },
  ],
  hits: [
    { t: 0.08, range: 2.6, arc: 75, dmg: 4, kb: 0.6, react: 'light', stop: 0.03, fx: { roll: 0.35, a0: -100, a1: 60 } },
    { t: 0.15, range: 2.6, arc: 75, dmg: 4, kb: 0.6, react: 'light', stop: 0.03, fx: { roll: Math.PI - 0.35, a0: -100, a1: 60 } },
    { t: 0.23, range: 2.6, arc: 75, dmg: 4, kb: 0.6, react: 'light', stop: 0.03, fx: { roll: -0.5, a0: 80, a1: -100 } },
    { t: 0.3, range: 2.6, arc: 75, dmg: 4, kb: 0.6, react: 'light', stop: 0.03, fx: { roll: Math.PI + 0.5, a0: 80, a1: -100 } },
    { t: 0.39, range: 2.8, arc: 85, dmg: 7, kb: 3, react: 'heavy', stop: 0.07, sfx: 'heavy', fx: [{ roll: 0.05, a0: -110, a1: 70, r: 1.9 }, { roll: 0.0, a0: -120, a1: 80, r: 2.3, col: 0x7fe6ff }] },
  ],
  motion: [[0, 0.4, 2.5]], approach: 1.6, spiritOrbit: [0.3, 0.45],
});
add({
  id: 'goshin', name: 'Hiken: Gōshin Tsuki', vi: 'Cuồng Thần Đột', style: 3, dur: 0.78, cancel: 0.5, finisher: true,
  keys: [[0, merge(torso(-0.2, 0.1), L_CROUCH, A_THRUST_PREP_R, A_THRUST_PREP_L)], [0.22, merge(torso(-0.2, 0.15), L_CROUCH, A_THRUST_PREP_R, A_THRUST_PREP_L)], [0.32, merge(torso(0, 0.55), L_LUNGE, A_THRUST_R, A_THRUST_L)], [0.78, STANCE[3]]],
  motion: [[0.2, 0.34, 18]], approach: 2.2, armor: true,
  hits: [{ t: 0.32, range: 3.2, arc: 45, dmg: 16, kb: 13, up: 2, react: 'knock', stop: 0.13, shake: 0.6, sfx: 'huge', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 2.4 } }],
  flash: 0.32,
});

// ======================= SIDE CHAIN =======================
add(slash({ id: 'ryusui', name: 'Ryūsui', vi: 'Lưu Thủy', style: 1, hand: 'R', roll: 0.2, a0: D(-120), a1: D(75), t: 0.14, dur: 0.48, cancel: 0.24,
  body0: merge(torso(-0.9, 0.2), L_WIDE, S1), body1: merge(torso(0.8, 0.25), L_STANCE, S1), dmg: 7, kb: 2, arc: 95,
  extra: { strafe: [0, 0.2, 9], approach: 1.8 } }));
add(slash({ id: 'gyakuryu', name: 'Gyakuryū', vi: 'Nghịch Long', style: 2, hand: 'RL', roll: Math.PI - 0.15, a0: D(-110), a1: D(70), t: 0.13, dur: 0.5, cancel: 0.26, lOff: -0.03,
  body0: merge(torso(0.8, 0.2), L_WIDE, A_OUT), body1: merge(torso(-0.7, 0.25), L_STANCE), dmg: 7, kb: 2.5, arc: 95,
  extra: { strafe: [0, 0.2, -9], approach: 1.8 } }));
add({
  id: 'uzumaki', name: 'Hiken: Uzumaki Sanken', vi: 'Tam Kiếm Lốc Xoáy', style: 3, dur: 0.8, cancel: 0.56, finisher: true,
  keys: [[0, merge(torso(0.7, 0.2), L_CROUCH, A_OUT)], [0.45, merge(torso(0, 0.2), L_WIDE, A_OUT)], [0.8, STANCE[3]]],
  spin: [0.05, 0.48, 2], spiritOrbit: [0.05, 0.5],
  hits: [
    { t: 0.14, range: 3.0, arc: 180, radial: true, dmg: 6, kb: 0.5, up: 3, react: 'light', fx: { roll: 0, a0: -180, a1: 180, r: 2.0 } },
    { t: 0.28, range: 3.0, arc: 180, radial: true, dmg: 6, kb: 0.5, up: 3, react: 'light', fx: { roll: 0.15, a0: -180, a1: 180, r: 2.2 } },
    { t: 0.44, range: 3.2, arc: 180, radial: true, dmg: 10, kb: 9, up: 3, react: 'knock', stop: 0.12, shake: 0.5, sfx: 'huge', fx: [{ roll: -0.1, a0: -180, a1: 180, r: 2.6, col: 0x7fe6ff, w: 1.4 }] },
  ],
  ring: 0.44, approach: 1.4,
});

// ======================= LAUNCHER (back) =======================
add({
  id: 'tenku', name: 'Tenkū Kiri', vi: 'Thiên Không Trảm', style: 2, dur: 0.6, cancel: 0.36, special: 'launchFollow',
  keys: [[0, merge(torso(0, 0.45), L_CROUCH, A_LOW_R, A_LOW_L)], [0.14, merge(torso(0, -0.4), L_STANCE, A_HIGH_R, A_HIGH_L)], [0.6, STANCE[2]]],
  arcs: [
    { hand: 'R', t0: 0.04, t1: 0.14, a0: -75, a1: 125, roll: Math.PI / 2, yaw: -0.2, hold: 0.1 },
    { hand: 'L', t0: 0.05, t1: 0.15, a0: -75, a1: 125, roll: Math.PI / 2, yaw: 0.2, hold: 0.1 },
  ],
  hits: [{ t: 0.13, range: 2.7, arc: 75, dmg: 9, kb: 0.6, up: 14, react: 'launch', stop: 0.08, shake: 0.3, sfx: 'heavy', fx: [{ roll: Math.PI / 2, a0: -75, a1: 130, r: 1.8 }, { roll: Math.PI / 2, a0: -75, a1: 130, r: 2.1, yaw: 0.1, col: 0x7fe6ff }] }],
  motion: [[0, 0.06, -3]], approach: 1.6,
});

// ======================= AIR CHAIN =======================
add(slash({ id: 'kuzan1', name: 'Kūzan: Ichi', vi: 'Không Trảm I', style: 2, hand: 'R', roll: 0.1, a0: D(-110), a1: D(70), t: 0.09, dur: 0.38, cancel: 0.19,
  body0: merge(torso(-0.7, 0.1), L_AIR, A_GUARD_LP()), body1: merge(torso(0.6, 0.2), L_AIR), dmg: 6, kb: 1, up: 5.5, extra: { air: true, hover: true, approach: 1.6 } }));
add(slash({ id: 'kuzan2', name: 'Kūzan: Ni', vi: 'Không Trảm II', style: 2, hand: 'L', roll: Math.PI - 0.6, a0: D(-110), a1: D(70), t: 0.09, dur: 0.38, cancel: 0.19,
  body0: merge(torso(0.7, 0.1), L_TUCK), body1: merge(torso(-0.6, 0.2), L_AIR), dmg: 6, kb: 1, up: 5.5, extra: { air: true, hover: true, approach: 1.6 } }));
add({
  id: 'kuzan3', name: 'Kūzan: San', vi: 'Không Trảm III', style: 3, dur: 0.46, cancel: 0.26, air: true, hover: true,
  keys: [[0, merge(torso(0.4, 0.1), L_TUCK, A_OUT)], [0.3, merge(torso(0, 0.1), L_TUCK, A_OUT)], [0.46, merge(STANCE[3], L_AIR)]],
  spin: [0.03, 0.3, 1], spiritOrbit: [0.03, 0.3],
  hits: [
    { t: 0.12, range: 2.7, arc: 180, radial: true, dmg: 5, kb: 0.5, up: 5.5, react: 'light', fx: { roll: 0.2, a0: -180, a1: 180, r: 1.9 } },
    { t: 0.24, range: 2.7, arc: 180, radial: true, dmg: 5, kb: 0.5, up: 6, react: 'light', fx: { roll: -0.2, a0: -180, a1: 180, r: 2.0 } },
  ],
});
add({
  id: 'tsuiraku', name: 'Kūzan: Tsuiraku', vi: 'Truy Lạc Trảm', style: 3, dur: 0.7, cancel: 0.5, air: true, special: 'dive', finisher: true,
  keys: [[0, merge(torso(0, -0.3), L_TUCK, A_HIGH_R, A_HIGH_L)], [0.14, merge(torso(0, 0.9), L_AIR, A_LOW_R, A_LOW_L)], [0.7, STANCE[3]]],
  arcs: [
    { hand: 'R', t0: 0.06, t1: 0.15, a0: 120, a1: -60, roll: Math.PI / 2, yaw: -0.15, hold: 0.2 },
    { hand: 'L', t0: 0.07, t1: 0.16, a0: 120, a1: -60, roll: Math.PI / 2, yaw: 0.15, hold: 0.2 },
  ],
  hits: [{ t: 0.14, range: 2.8, arc: 80, dmg: 9, kb: 2, up: -18, react: 'slam', stop: 0.08, sfx: 'heavy', fx: [{ roll: Math.PI / 2, a0: 120, a1: -60, r: 1.9 }, { roll: Math.PI / 2, a0: 120, a1: -60, r: 2.2, col: 0x7fe6ff }] }],
  vy: [0.12, -26],
});

// ======================= CONTEXT MOVES =======================
add({
  id: 'kagero', name: 'Kagerō Nuki', vi: 'Dương Viêm Xuyên', style: 2, dur: 0.55, cancel: 0.32, invuln: [0, 0.2],
  keys: [[0, merge(torso(-0.3, 0.5), L_LUNGE, A_BACK_R, A_BACK_L)], [0.18, merge(torso(0.6, 0.4), L_LUNGE, A_OUT)], [0.55, STANCE[2]]],
  dash: [{ t0: 0.03, t1: 0.17, extra: 2.6, max: 10, dmg: 11, react: 'heavy', kb: 3 }],
  rate: 24,
});
add({
  id: 'utsusemi', name: 'Utsusemi Gaeshi', vi: 'Ve Sầu Phản Kích', style: 3, dur: 0.85, cancel: 0.58, special: 'counter', invuln: [0, 0.5], cine: true,
  keys: [[0, merge(torso(-0.9, 0.3), L_CROUCH, A_HIGH_R, A_BACK_L)], [0.22, merge(torso(0.8, 0.45), L_LUNGE, A_LOW_R, A_OUT)], [0.85, STANCE[3]]],
  arcs: [
    { hand: 'R', t0: 0.12, t1: 0.22, a0: 110, a1: -80, roll: -0.9, hold: 0.1 },
    { hand: 'L', t0: 0.14, t1: 0.24, a0: -120, a1: 70, roll: Math.PI - 0.1, hold: 0.1 },
  ],
  hits: [{ t: 0.22, range: 3.2, arc: 90, dmg: 22, kb: 1, up: 12, react: 'launch', stop: 0.16, shake: 0.7, sfx: 'huge', fx: [{ roll: -0.9, a0: 115, a1: -85, r: 2.2, w: 1.4 }, { roll: Math.PI - 0.1, a0: -120, a1: 75, r: 2.1 }, { roll: Math.PI / 2, a0: -80, a1: 130, r: 2.6, col: 0x7fe6ff, w: 1.6 }] }],
  slowmo: [0.22, 0.5, 0.25], spiritOrbit: [0.1, 0.3],
});
add({
  id: 'sanren', name: 'Sanren Kagerō', vi: 'Tam Liên Dương Viêm', style: 3, dur: 0.95, cancel: 0.68, invuln: [0, 0.6],
  keys: [[0, merge(torso(-0.4, 0.5), L_LUNGE, A_BACK_R, A_BACK_L)], [0.2, merge(torso(0.5, 0.4), L_LUNGE, A_OUT)], [0.4, merge(torso(-0.5, 0.4), L_LUNGE_R, A_OUT)], [0.6, merge(torso(0.4, 0.4), L_LUNGE, A_OUT)], [0.95, STANCE[3]]],
  dash: [
    { t0: 0.04, t1: 0.14, extra: 2.4, max: 9, dmg: 7, react: 'heavy', kb: 1, angle: 0.6 },
    { t0: 0.26, t1: 0.36, extra: 2.4, max: 9, dmg: 7, react: 'heavy', kb: 1, angle: -0.6 },
    { t0: 0.48, t1: 0.58, extra: 2.4, max: 9, dmg: 12, react: 'knock', kb: 8, up: 4 },
  ],
  rate: 24, finisher: true,
});
add({
  id: 'tenchi', name: 'Hiken: Tenchi Wari', vi: 'Thiên Địa Phân Liệt', style: 3, dur: 0.95, cancel: 0.62, armor: true,
  keys: [[0, merge(torso(0, -0.25), L_STANCE, A_HIGH_R, A_HIGH_L)], [0.28, merge(torso(0, -0.35), L_STANCE, A_HIGH_R, A_HIGH_L)], [0.36, merge(torso(0, 0.85), L_LUNGE, A_LOW_R, A_LOW_L)], [0.95, STANCE[3]]],
  arcs: [
    { hand: 'R', t0: 0.27, t1: 0.36, a0: 125, a1: -55, roll: Math.PI / 2, yaw: -0.1, hold: 0.15 },
    { hand: 'L', t0: 0.27, t1: 0.36, a0: 125, a1: -55, roll: Math.PI / 2, yaw: 0.1, hold: 0.15 },
  ],
  proj: [{ t: 0.35, kind: 'giant', dmg: 30, speed: 26, range: 26, react: 'knock' }],
  hits: [{ t: 0.35, range: 3, arc: 60, dmg: 10, kb: 4, react: 'heavy', shake: 0.8, sfx: 'huge', fx: { roll: Math.PI / 2, a0: 125, a1: -60, r: 2.4, w: 1.5, col: 0x7fe6ff } }],
  flash: 0.35, ring: 0.36,
});

// ======================= SKILLS =======================
add({
  id: 'arashi', name: 'Hiken: Arashi Kaiten', vi: 'Bão Tố Hồi Toàn', style: 3, dur: 1.15, cancel: 0.82, armor: true, special: 'tornado', skill: true, cd: 5,
  keys: [[0, merge(torso(0.8, 0.1), L_CROUCH, A_OUT)], [0.9, merge(torso(0, 0.05), L_WIDE, A_OUT)], [1.15, STANCE[3]]],
  spin: [0.08, 0.92, 5], spiritOrbit: [0.05, 0.95],
  hits: [
    ...[0.2, 0.32, 0.44, 0.56, 0.68].map((t): HitDef => ({ t, range: 3.6, arc: 180, radial: true, dmg: 4, kb: -1.5, up: 4.5, react: 'spin', stop: 0.02, fx: { roll: (t * 7) % 0.6 - 0.3, a0: -180, a1: 180, r: 1.9 + (t % 0.3), col: 0xbdf0ff } })),
    { t: 0.86, range: 4, arc: 180, radial: true, dmg: 12, kb: 2, up: 15, react: 'launch', stop: 0.12, shake: 0.7, sfx: 'huge', fx: { roll: 0, a0: -180, a1: 180, r: 2.8, col: 0x7fe6ff, w: 1.5 } },
  ],
});
add({
  id: 'mikazuki', name: 'Hiken: Mikazuki Sanren', vi: 'Tam Liên Nguyệt Nha', style: 3, dur: 0.82, cancel: 0.52, armor: true, skill: true, cd: 3, invuln: [0.2, 0.4],
  keys: [[0, merge(torso(0, 0.25), L_CROUCH, A_CROSS)], [0.22, merge(torso(0, 0.3), L_CROUCH, A_CROSS)], [0.36, merge(torso(0, 0.4), L_LUNGE, A_OUT)], [0.82, STANCE[3]]],
  dash: [{ t0: 0.22, t1: 0.34, extra: 3, max: 11, dmg: 17, react: 'knock', kb: 7, up: 5 }],
  rate: 26, flash: 0.22, spiritOrbit: [0.2, 0.36],
});
add({
  id: 'kojin', name: 'Hiken: Kōjin Issen', vi: 'Quang Trần Nhất Thiểm', style: 1, dur: 1.05, cancel: 0.82, special: 'iai', skill: true, cd: 4, invuln: [0, 0.5], cine: true,
  keys: [[0, merge(torso(-0.7, 0.45), L_CROUCH, { armR: [-0.6, 1.1, -0.1], elbowR: [-1.3, 0, 0], handR: [0.3, 0, 0] }, S1)], [0.26, merge(torso(-0.7, 0.45), L_CROUCH, { armR: [-0.6, 1.1, -0.1], elbowR: [-1.3, 0, 0], handR: [0.3, 0, 0] }, S1)],
    [0.34, merge(torso(0.6, 0.35), L_LUNGE, A_BACK_R, S1)], [0.62, merge(torso(0.6, 0.3), L_LUNGE, A_BACK_R, S1)], [0.8, POSE_SHEATHE], [1.05, STANCE[1]]],
  styleAt: [[0, 0], [0.26, 1], [0.8, 0]],
  dash: [{ t0: 0.26, t1: 0.34, extra: 4, max: 14, dmg: 30, react: 'launch', kb: 2, up: 11, delayed: 0.82 }],
  rate: 30, slowmo: [0.34, 0.45, 0.3],
});
add({
  id: 'hien', name: 'Hiken: Hien Sanjin', vi: 'Phi Yến Tam Nhận', style: 3, dur: 0.72, cancel: 0.45, skill: true, cd: 3,
  keys: [[0, merge(torso(-0.8, 0.0), L_KICKBACK, A_BACK_R, A_HIGH_L)], [0.28, merge(torso(0.5, 0.35), L_LUNGE, A_THRUST_R, A_LOW_L)], [0.72, STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.18, t1: 0.28, a0: -120, a1: 40, roll: 0.15, hold: 0.1 }, { hand: 'L', t0: 0.2, t1: 0.3, a0: -120, a1: 40, roll: Math.PI - 0.15, hold: 0.1 }],
  motion: [[0, 0.18, -8]],
  proj: [{ t: 0.28, kind: 'swallow', count: 3, spread: 0.26, dmg: 10, speed: 22, range: 20, react: 'heavy' }],
});
add({
  id: 'rakurai', name: 'Hiken: Rakurai Otoshi', vi: 'Lạc Lôi Giáng Thế', style: 3, dur: 0.8, cancel: 0.55, air: true, special: 'dive', skill: true, cd: 3, armor: true,
  keys: [[0, merge(torso(0, -0.4), L_TUCK, A_HIGH_R, A_HIGH_L)], [0.2, merge(torso(0, 1.0), L_AIR, A_LOW_R, A_LOW_L)], [0.8, STANCE[3]]],
  arcs: [
    { hand: 'R', t0: 0.12, t1: 0.2, a0: 130, a1: -70, roll: Math.PI / 2, yaw: -0.1, hold: 0.3 },
    { hand: 'L', t0: 0.12, t1: 0.2, a0: 130, a1: -70, roll: Math.PI / 2, yaw: 0.1, hold: 0.3 },
  ],
  vy: [0.16, -34], flash: 0.16,
  hits: [{ t: 0.18, range: 3, arc: 90, dmg: 10, kb: 2, up: -20, react: 'slam', stop: 0.06, sfx: 'heavy', fx: { roll: Math.PI / 2, a0: 130, a1: -70, r: 2.2, col: 0x7fe6ff } }],
});
add({
  id: 'senko', name: 'Ōgi: Senkō Rinne', vi: 'Thiên Quang Luân Hồi', style: 3, dur: 1.35, cancel: 1.05, armor: true, invuln: [0.4, 1.0], cine: true,
  keys: [[0, merge(torso(0.3, 0.1), L_WIDE, A_OUT)], [0.42, merge(torso(-0.3, 0.2), L_CROUCH, A_CROSS)], [0.56, merge(torso(0.5, 0.4), L_LUNGE, A_OUT)], [0.72, merge(torso(-0.5, 0.4), L_LUNGE_R, A_OUT)], [0.9, merge(torso(0.5, 0.4), L_LUNGE, A_OUT)], [1.0, merge(torso(0, -0.3), L_STANCE, A_HIGH_R, A_HIGH_L)], [1.12, merge(torso(0, 0.8), L_LUNGE, A_LOW_R, A_LOW_L)], [1.35, STANCE[3]]],
  spin: [0.0, 0.4, 2], spiritOrbit: [0, 1.1],
  dash: [
    { t0: 0.44, t1: 0.56, extra: 3, max: 12, dmg: 12, react: 'heavy', kb: 1, angle: 0.4 },
    { t0: 0.62, t1: 0.72, extra: 3, max: 12, dmg: 12, react: 'heavy', kb: 1, angle: -0.5 },
    { t0: 0.8, t1: 0.9, extra: 1.5, max: 12, dmg: 12, react: 'heavy', kb: 1, angle: 0.2 },
  ],
  arcs: [
    { hand: 'R', t0: 1.02, t1: 1.11, a0: 125, a1: -55, roll: Math.PI / 2, yaw: -0.1, hold: 0.15 },
    { hand: 'L', t0: 1.02, t1: 1.11, a0: 125, a1: -55, roll: Math.PI / 2, yaw: 0.1, hold: 0.15 },
  ],
  hits: [{ t: 1.1, range: 4.6, arc: 180, radial: true, dmg: 22, kb: 6, up: 12, react: 'launch', stop: 0.16, shake: 1, sfx: 'huge', fx: [{ roll: Math.PI / 2, a0: 125, a1: -60, r: 2.8, w: 1.8, col: 0x7fe6ff }, { roll: 0, a0: -180, a1: 180, r: 3.6, w: 1.2, col: 0xffe066 }] }],
  ring: 1.1, flash: 1.1, rate: 24,
});

function A_GUARD_LP(): Pose { return { armL: [-0.6, -0.2, 0.5], elbowL: [-0.6, 0, 0], handL: [0.5, 0, 0.3] }; }

// ======================= COMBO GRAPH =======================
export const CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['kazekiri', 'tsubame', 'juji', 'tenrai'],
  rush: ['hayabusa', 'kaiten', 'ranbu', 'goshin'],
  side: ['ryusui', 'gyakuryu', 'uzumaki', 'uzumaki'],
  air: ['kuzan1', 'kuzan2', 'kuzan3', 'tsuiraku'],
};

export const MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Chuỗi cơ bản (J liên tục)', items: CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Chuỗi áp sát (giữ hướng tới + J)', items: CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Chuỗi lượn vòng (giữ hướng ngang + J)', items: CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên không (Space rồi J)', items: CHAINS.air.map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  { group: 'Ngữ cảnh', items: [
    { input: '← J (lùi + J)', id: 'tenku' },
    { input: 'Shift → J (lướt + J)', id: 'kagero' },
    { input: 'Né hoàn hảo → J', id: 'utsusemi' },
    { input: 'Ngừng nhịp giữa combo → J', id: 'sanren' },
    { input: 'Giữ J rồi thả', id: 'tenchi' },
  ] },
  { group: 'Tuyệt kỹ (K)', items: [
    { input: 'K', id: 'arashi' },
    { input: '→ K', id: 'mikazuki' },
    { input: 'Shift → K / chạy + K', id: 'kojin' },
    { input: '← K', id: 'hien' },
    { input: 'Trên không + K', id: 'rakurai' },
    { input: 'Giữ K rồi thả', id: 'senko' },
  ] },
];
