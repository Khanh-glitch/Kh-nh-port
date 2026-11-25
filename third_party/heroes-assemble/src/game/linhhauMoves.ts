import { add } from './moves';
import { merge, torso, L_STANCE, L_LUNGE, L_WIDE, L_CROUCH, L_TUCK, L_AIR, L_STAND, L_KICKBACK } from './poses';
import type { Pose } from './rig';

// ---- Agile Monkey-Sage Stances & Acrobatic Poses ----
const S_SHOULDER_R: Pose = { armR: [-1.15, -0.4, -0.85], elbowR: [-1.35, 0, 0], handR: [0.3, 0.2, 0] };
const S_TAUNT_L: Pose = { armL: [-0.95, 0.55, 0.45], elbowL: [-1.25, 0, 0], handL: [-0.4, 0, 0] };
const S_READY_R: Pose = { armR: [-0.6, 0.4, -0.45], elbowR: [-0.95, 0, 0], handR: [0.45, 0, 0] };
const S_READY_L: Pose = { armL: [-0.55, -0.35, 0.4], elbowL: [-0.85, 0, 0], handL: [0.3, 0, 0] };
const S_POKE_R: Pose = { armR: [-1.45, 0.15, -0.1], elbowR: [-0.12, 0, 0], handR: [1.45, 0, 0] };
const S_POKE_L: Pose = { armL: [-1.3, -0.35, 0.2], elbowL: [-0.35, 0, 0], handL: [1.1, 0, 0] };
const S_SWING_R: Pose = { armR: [-1.1, 0.95, -0.35], elbowR: [-0.35, 0, 0], handR: [0.7, 0.2, -0.3] };
const S_HIGH_R: Pose = { armR: [-2.75, 0.2, -0.25], elbowR: [-0.35, 0, 0], handR: [0.4, 0, 0] };
const S_HIGH_L: Pose = { armL: [-2.6, -0.2, 0.25], elbowL: [-0.45, 0, 0], handL: [0.4, 0, 0] };
const S_SLAM_R: Pose = { armR: [-0.35, 0.2, -0.2], elbowR: [-0.2, 0, 0], handR: [1.3, 0, 0] };
const S_SLAM_L: Pose = { armL: [-0.45, -0.2, 0.2], elbowL: [-0.3, 0, 0], handL: [1.1, 0, 0] };
const S_VAULT_KICK: Pose = {
  hips: [0.25, 0.15, 0],
  thighL: [-1.25, 0, 0.12], kneeL: [0.35, 0, 0], footL: [0.2, 0, 0],
  thighR: [-1.45, 0, -0.12], kneeR: [0.18, 0, 0], footR: [0.25, 0, 0],
};
const S_FLIP: Pose = {
  hips: [-1.8, 0, 0],
  thighL: [-1.1, 0, 0.2], kneeL: [1.7, 0, 0],
  thighR: [-1.1, 0, -0.2], kneeR: [1.7, 0, 0],
};
const S_BLOW_L: Pose = { armL: [-1.55, 0.65, 0.25], elbowL: [-1.45, 0, 0], handL: [-0.2, 0, 0] };

export const LH_ST: Record<number, Pose> = {
  0: merge(torso(-0.15, 0.18), L_STAND, S_SHOULDER_R, S_TAUNT_L),
  1: merge(torso(-0.22, 0.28), L_CROUCH, S_READY_R, S_READY_L),
  2: merge(torso(-0.28, 0.32), L_STANCE, S_READY_R, S_READY_L),
  3: merge(torso(-0.2, 0.25), L_WIDE, S_READY_R, S_READY_L),
};

/** Springy, forward-leaning mischievous agile run with dynamic staff balance */
export function lhLocomotion(phase: number, sp01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  const amp = 0.38 + sp01 * 0.62;
  const bounce = Math.abs(c) * 0.09 * (0.4 + sp01 * 0.6);
  const lean = 0.22 + sp01 * 0.38;
  return {
    P: [0, bounce - 0.08 * sp01, 0],
    hips: [0.1, s * 0.16, c * 0.05],
    spine: [lean * 0.55, -s * 0.16, 0],
    chest: [lean * 0.65, -s * 0.16, 0],
    head: [-lean * 0.9, s * 0.12, 0],
    armR: [-0.55 - s * 0.25, 0.25, -0.5],
    elbowR: [-0.95, 0, 0],
    handR: [0.4, 0, 0],
    armL: [0.45 + s * 0.7 * amp, 0, 0.42],
    elbowL: [-0.9, 0, 0],
    handL: [0, 0, 0],
    thighL: [s * amp - 0.15, 0, 0.08],
    kneeL: [Math.max(0.15, -c * 1.15 * amp + 0.35), 0, 0],
    footL: [-Math.max(0, -c * 0.35), 0, 0],
    thighR: [-s * amp - 0.15, 0, -0.08],
    kneeR: [Math.max(0.15, c * 1.15 * amp + 0.35), 0, 0],
    footR: [-Math.max(0, c * 0.35), 0, 0],
  };
}

/**
 * Dynamic Staff Morph Profile per move:
 * len0 -> len1 (meters), rad0 -> rad1 (radius mult), bias (-1..+1), rx, ry, rz, spin (rad/s)
 */
export interface StaffMorphCfg {
  len0: number;
  len1: number;
  rad0?: number;
  rad1?: number;
  bias?: number;
  rx: number;
  ry: number;
  rz: number;
  spin: number;
  peakT?: number;
}
export const LH_STAFF_MORPH: Record<string, StaffMorphCfg> = {
  _idle0: { len0: 1.9, len1: 1.9, bias: 0.0, rx: 1.35, ry: 0.2, rz: -0.95, spin: 0 },
  _idle1: { len0: 2.2, len1: 2.2, bias: 0.0, rx: 1.15, ry: 0.2, rz: 0.45, spin: 0 },
  _run: { len0: 2.1, len1: 2.1, bias: 0.0, rx: 1.3, ry: 0.3, rz: 0.6, spin: 0 },
  lh_xoay1: { len0: 1.6, len1: 2.6, bias: 0.15, rx: 1.5, ry: 0, rz: 0.2, spin: 22 },
  lh_thich: { len0: 1.8, len1: 5.0, bias: 0.85, rx: 1.57, ry: 0, rz: 0, spin: 0, peakT: 0.17 },
  lh_quet: { len0: 2.2, len1: 3.4, bias: 0.25, rx: 1.55, ry: 0, rz: 1.2, spin: 18 },
  lh_dap: { len0: 2.2, len1: 5.4, rad0: 1.0, rad1: 1.85, bias: 0.8, rx: 1.5, ry: 0, rz: 0, spin: 0, peakT: 0.32 },
  lh_chong: { len0: 2.2, len1: 4.5, bias: -0.75, rx: 0.15, ry: 0, rz: 0, spin: 0, peakT: 0.14 },
  lh_lienhoan: { len0: 2.0, len1: 3.6, bias: 0.45, rx: 1.55, ry: 0, rz: 0.3, spin: 28 },
  lh_songanh: { len0: 2.4, len1: 3.8, bias: 0.2, rx: 1.45, ry: 0, rz: 0.8, spin: 16 },
  lh_vuon: { len0: 2.0, len1: 7.4, rad0: 1.0, rad1: 1.45, bias: 0.92, rx: 1.57, ry: 0, rz: 0, spin: 0, peakT: 0.26 },
  lh_lat: { len0: 2.2, len1: 3.5, bias: 0.1, rx: 1.4, ry: 0, rz: 1.4, spin: 20 },
  lh_doitay: { len0: 1.5, len1: 3.2, bias: 0.3, rx: 1.45, ry: 0, rz: -0.5, spin: -22 },
  lh_phong: { len0: 2.6, len1: 4.4, bias: 0, rx: 1.57, ry: 0, rz: 1.57, spin: 30 },
  lh_pha: { len0: 2.4, len1: 5.4, rad0: 1.0, rad1: 1.5, bias: 0.75, rx: 1.55, ry: 0, rz: 0.15, spin: 0, peakT: 0.28 },
  lh_air1: { len0: 2.1, len1: 3.3, bias: 0, rx: 1.5, ry: 0, rz: 1.1, spin: 26 },
  lh_air2: { len0: 1.6, len1: 2.4, bias: 0, rx: 1.2, ry: 0, rz: 0.5, spin: 18 },
  lh_air3: { len0: 2.0, len1: 5.2, bias: 0.85, rx: 2.9, ry: 0, rz: 0, spin: 0, peakT: 0.18 },
  lh_airslam: { len0: 2.4, len1: 6.2, rad0: 1.1, rad1: 2.2, bias: 0.82, rx: 1.55, ry: 0, rz: 0, spin: 0, peakT: 0.24 },
  lh_phanthans: { len0: 1.8, len1: 2.2, bias: 0, rx: 1.2, ry: 0.3, rz: 0.5, spin: 12 },
  lh_vuondai: { len0: 1.8, len1: 9.2, rad0: 1.0, rad1: 1.75, bias: 0.94, rx: 1.57, ry: 0, rz: 0, spin: 0, peakT: 0.22 },
  lh_bienhoa: { len0: 2.0, len1: 3.8, bias: 0.5, rx: 1.45, ry: 0, rz: 0.4, spin: 16 },
  lh_nemcon: { len0: 2.4, len1: 3.2, bias: 0, rx: 1.57, ry: 0, rz: 1.57, spin: 34 },
  lh_candau: { len0: 2.2, len1: 4.8, rad0: 1.0, rad1: 1.6, bias: 0.72, rx: 1.45, ry: 0, rz: 0.2, spin: 22 },
  lh_trutroi: { len0: 2.4, len1: 10.8, rad0: 1.2, rad1: 3.6, bias: 0.88, rx: 1.55, ry: 0, rz: 0, spin: 0, peakT: 0.42 },
};

// ======================= BASE 4-HIT MORPHING STAFF COMBO =======================
add({
  id: 'lh_xoay1', name: 'Toàn Côn Khai Bộ', vi: 'Xoay côn linh hoạt áp sát đánh chéo cực nhanh',
  style: 1, dur: 0.42, cancel: 0.2, martial: true, approach: 2.4,
  keys: [
    [0, merge(torso(-0.5, 0.25), L_CROUCH, S_READY_R, S_READY_L)],
    [0.14, merge(torso(0.65, 0.3), L_LUNGE, S_SWING_R, S_READY_L)],
    [0.42, LH_ST[1]],
  ],
  motion: [[0, 0.16, 7.5]],
  hits: [{ t: 0.14, range: 2.8, arc: 115, dmg: 9, kb: 2.2, react: 'light', stop: 0.035, vfx: 'staffWhirl' }],
});

add({
  id: 'lh_thich', name: 'Thân Côn Đột Kích', vi: 'Đổi tay bất ngờ kéo dài trường côn đâm xuyên từ xa',
  style: 2, dur: 0.46, cancel: 0.23, martial: true, approach: 2.6, reach: 5.0,
  keys: [
    [0, merge(torso(-0.4, 0.25), L_STANCE, S_READY_R, S_POKE_L)],
    [0.17, merge(torso(0.35, 0.38), L_LUNGE, S_POKE_R, S_POKE_L)],
    [0.46, LH_ST[2]],
  ],
  motion: [[0.02, 0.18, 6.5]],
  hits: [{ t: 0.17, range: 4.8, arc: 55, dmg: 12, kb: 4.5, react: 'heavy', stop: 0.055, shake: 0.28, sfx: 'heavy', vfx: 'staffExtend' }],
});

add({
  id: 'lh_quet', name: 'Sonkong Tảo Vĩ', vi: 'Lộn người quét thấp kết hợp cước xoay tinh quái',
  style: 2, dur: 0.5, cancel: 0.26, martial: true,
  keys: [
    [0, merge(torso(-0.7, 0.35), L_CROUCH, S_READY_R, S_READY_L)],
    [0.19, merge(torso(0.95, 0.4), L_WIDE, S_SWING_R, S_READY_L)],
    [0.5, LH_ST[2]],
  ],
  spin: [0.04, 0.32, 2 * Math.PI],
  hits: [{ t: 0.19, range: 3.4, arc: 240, dmg: 11, kb: 2.5, up: 4.2, react: 'launch', radial: true, stop: 0.05, shake: 0.3, vfx: 'staffWhirl' }],
});

add({
  id: 'lh_dap', name: 'Thiên Côn Giáng Đỉnh', vi: 'Nhào lộn giữa không trung phóng đại trường côn nện xuống',
  style: 3, dur: 0.72, cancel: 0.48, finisher: true, big: true, martial: true,
  keys: [
    [0, merge(torso(0, -0.35), L_TUCK, S_HIGH_R, S_HIGH_L)],
    [0.18, merge(S_FLIP, S_HIGH_R, S_HIGH_L)],
    [0.33, merge(torso(0.15, 0.75), L_LUNGE, S_SLAM_R, S_SLAM_L)],
    [0.72, LH_ST[3]],
  ],
  hop: [0.04, 0.32, 2.5],
  motion: [[0.04, 0.32, 7.0]],
  hits: [{ t: 0.33, range: 5.0, arc: 120, dmg: 20, kb: 6.5, up: 4.8, react: 'slam', radial: true, stop: 0.1, shake: 0.65, sfx: 'huge', vfx: 'staffSlam' }],
});

// ======================= RUSH CHAIN (Vaults & Clone Ambush) =======================
add({
  id: 'lh_chong', name: 'Chống Côn Phi Thân', vi: 'Chống côn xuống đất bật người lao lên tung song phi cước',
  style: 2, dur: 0.56, cancel: 0.32, martial: true, approach: 3.8,
  keys: [
    [0, merge(torso(0.1, 0.3), L_CROUCH, S_POKE_R, S_READY_L)],
    [0.18, merge(S_VAULT_KICK, S_READY_R, S_READY_L)],
    [0.56, LH_ST[2]],
  ],
  hop: [0.04, 0.42, 2.4],
  motion: [[0.04, 0.3, 12.5]],
  hits: [{ t: 0.2, range: 2.8, arc: 90, dmg: 12, kb: 5.5, up: 3.8, react: 'knock', stop: 0.05, shake: 0.3, sfx: 'heavy', vfx: 'vaultBurst' }],
});

add({
  id: 'lh_lienhoan', name: 'Bách Kích Liên Hoàn', vi: 'Xoay côn cực nhanh tung liên hoàn đâm đa điểm',
  style: 2, dur: 0.56, cancel: 0.35, martial: true, approach: 2.2,
  keys: [
    [0, merge(torso(-0.3, 0.25), L_STANCE, S_READY_R, S_POKE_L)],
    [0.18, merge(torso(0.4, 0.32), L_LUNGE, S_POKE_R, S_READY_L)],
    [0.36, merge(torso(-0.4, 0.35), L_LUNGE, S_SWING_R, S_POKE_L)],
    [0.56, LH_ST[2]],
  ],
  motion: [[0.04, 0.36, 7.5]],
  hits: [
    { t: 0.14, range: 3.3, arc: 90, dmg: 6, kb: 1.0, react: 'light', stop: 0.02, vfx: 'staffWhirl' },
    { t: 0.26, range: 3.5, arc: 90, dmg: 6, kb: 1.0, react: 'light', stop: 0.02, vfx: 'staffWhirl' },
    { t: 0.38, range: 3.8, arc: 100, dmg: 8, kb: 3.5, react: 'heavy', stop: 0.05, shake: 0.25, sfx: 'heavy', vfx: 'staffExtend' },
  ],
});

add({
  id: 'lh_songanh', name: 'Song Ảnh Hiệp Kích', vi: 'Triệu hồi phân thân đánh bọc hậu đồng thời từ phía đối diện',
  style: 3, dur: 0.62, cancel: 0.38, martial: true, special: 'spawnFlankClone',
  keys: [
    [0, merge(torso(-0.5, 0.2), L_WIDE, S_READY_R, S_BLOW_L)],
    [0.24, merge(torso(0.85, 0.35), L_LUNGE, S_SWING_R, S_READY_L)],
    [0.62, LH_ST[3]],
  ],
  motion: [[0.06, 0.24, 6.0]],
  hits: [{ t: 0.24, range: 3.6, arc: 130, dmg: 13, kb: 4.5, react: 'spin', stop: 0.06, shake: 0.35, sfx: 'heavy', vfx: 'staffWhirl' }],
});

add({
  id: 'lh_vuon', name: 'Như Ý Phá Không', vi: 'Kéo dài côn bất thần xuyên qua toàn bộ khoảng cách cận trung',
  style: 3, dur: 0.66, cancel: 0.44, finisher: true, big: true, martial: true, reach: 7.0,
  keys: [
    [0, merge(torso(-0.55, 0.25), L_CROUCH, S_READY_R, S_READY_L)],
    [0.26, merge(torso(0.45, 0.45), L_LUNGE, S_POKE_R, S_POKE_L)],
    [0.66, LH_ST[3]],
  ],
  motion: [[0.04, 0.26, 6.5]],
  hits: [{ t: 0.26, range: 7.2, arc: 55, dmg: 21, kb: 9.0, up: 3.0, react: 'knock', stop: 0.1, shake: 0.68, sfx: 'huge', vfx: 'staffExtend' }],
});

// ======================= SIDE CHAIN (Acrobatic Flips & Swaps) =======================
add({
  id: 'lh_lat', name: 'Đằng Không Lộn Vòng', vi: 'Nhào lộn ngang đổi góc tiếp cận và quét côn',
  style: 1, dur: 0.5, cancel: 0.28, martial: true, strafe: [0, 0.26, 7.8],
  keys: [
    [0, merge(torso(-0.5, 0.2), L_TUCK, S_READY_R, S_READY_L)],
    [0.2, merge(torso(0.8, 0.35), L_WIDE, S_SWING_R, S_READY_L)],
    [0.5, LH_ST[1]],
  ],
  hits: [{ t: 0.2, range: 3.4, arc: 150, dmg: 11, kb: 3.5, react: 'spin', stop: 0.045, vfx: 'staffWhirl' }],
});

add({
  id: 'lh_doitay', name: 'Hoán Thủ Đoạn Phong', vi: 'Chuyển côn sau lưng đánh ngược hướng cực hiểm',
  style: 2, dur: 0.48, cancel: 0.26, martial: true, strafe: [0, 0.22, -7.2],
  keys: [
    [0, merge(torso(0.7, 0.25), L_STANCE, S_SWING_R, S_READY_L)],
    [0.2, merge(torso(-0.85, 0.2), L_LUNGE, S_READY_R, S_POKE_L)],
    [0.48, LH_ST[2]],
  ],
  hits: [{ t: 0.2, range: 3.3, arc: 140, dmg: 12, kb: 4.5, react: 'heavy', stop: 0.05, shake: 0.3, sfx: 'heavy', vfx: 'staffWhirl' }],
});

add({
  id: 'lh_phong', name: 'Cân Đẩu Toàn Phong', vi: 'Xoay tít trường côn trên không cuốn phăng kẻ địch quanh thân',
  style: 2, dur: 0.6, cancel: 0.38, martial: true,
  keys: [
    [0, merge(torso(0, 0.15), L_TUCK, S_HIGH_R, S_HIGH_L)],
    [0.3, merge(torso(0, 0.3), L_WIDE, S_SWING_R, S_READY_L)],
    [0.6, LH_ST[2]],
  ],
  spin: [0.04, 0.44, 4 * Math.PI],
  hop: [0.04, 0.42, 1.3],
  hits: [
    { t: 0.18, range: 4.0, arc: 360, dmg: 8, kb: 1.5, react: 'spin', radial: true, vfx: 'staffWhirl' },
    { t: 0.34, range: 4.2, arc: 360, dmg: 11, kb: 5.5, react: 'knock', radial: true, stop: 0.06, shake: 0.4, sfx: 'heavy', vfx: 'staffWhirl' },
  ],
});

add({
  id: 'lh_pha', name: 'Kim Côn Chấn Địa', vi: 'Kéo dài côn quét một vòng cung rộng quật ngã mục tiêu',
  style: 3, dur: 0.68, cancel: 0.45, finisher: true, big: true, martial: true,
  keys: [
    [0, merge(torso(-0.9, 0.25), L_WIDE, S_READY_R, S_READY_L)],
    [0.28, merge(torso(0.95, 0.4), L_LUNGE, S_SWING_R, S_READY_L)],
    [0.68, LH_ST[3]],
  ],
  hits: [{ t: 0.28, range: 5.2, arc: 180, dmg: 19, kb: 8.5, up: 3.5, react: 'knock', radial: true, stop: 0.09, shake: 0.6, sfx: 'huge', vfx: 'staffExtend' }],
});

// ======================= AIR CHAIN (True 3D Aerial Pole-Vault & Acrobatics) =======================
add({
  id: 'lh_air1', name: 'Không Trung Toản Côn', vi: 'Xoay côn liên hoàn trên không trung',
  style: 2, air: true, hover: true, dur: 0.4, cancel: 0.2, martial: true,
  keys: [[0, merge(torso(-0.5, 0.1), L_AIR, S_READY_R, S_READY_L)], [0.16, merge(torso(0.6, 0.25), L_TUCK, S_SWING_R, S_READY_L)], [0.4, merge(L_AIR, S_READY_R, S_READY_L)]],
  vy: [0, 3.8],
  hits: [{ t: 0.16, range: 3.4, arc: 140, dmg: 9, kb: 1.5, up: 3.8, react: 'light', stop: 0.035, vfx: 'staffWhirl' }],
});

add({
  id: 'lh_air2', name: 'Kim Kê Độc Lập Cước', vi: 'Lộn vòng trên không đá xoáy giữ nhịp combo',
  style: 2, air: true, hover: true, dur: 0.42, cancel: 0.22, martial: true,
  keys: [[0, merge(S_FLIP, S_READY_R, S_READY_L)], [0.18, merge(S_VAULT_KICK, S_READY_R, S_READY_L)], [0.42, merge(L_AIR, S_READY_R, S_READY_L)]],
  vy: [0, 4.4],
  hits: [{ t: 0.18, range: 2.8, arc: 110, dmg: 10, kb: 1.5, up: 4.5, react: 'launch', stop: 0.04, vfx: 'vaultBurst' }],
});

add({
  id: 'lh_air3', name: 'Phản Thân Phá Không', vi: 'Kéo dài côn đâm xuống dưới để bật cao lên lại trên không',
  style: 3, air: true, hover: true, dur: 0.46, cancel: 0.26, martial: true,
  keys: [[0, merge(torso(0.2, 0.2), L_TUCK, S_HIGH_R, S_READY_L)], [0.18, merge(torso(0.4, 0.4), L_AIR, S_SLAM_R, S_READY_L)], [0.46, merge(L_AIR, S_READY_R, S_READY_L)]],
  vy: [0.16, 8.2],
  hits: [{ t: 0.18, range: 4.5, arc: 360, dmg: 12, kb: 2.0, react: 'slam', radial: true, stop: 0.05, shake: 0.35, vfx: 'staffExtend' }],
});

add({
  id: 'lh_airslam', name: 'Đại Thánh Giáng Lâm', vi: 'Phóng đại trường côn nện thẳng từ trên trời xuống mặt đất',
  style: 3, air: true, special: 'dive', dur: 0.84, cancel: 0.6, finisher: true, big: true, martial: true,
  keys: [[0, merge(S_FLIP, S_HIGH_R, S_HIGH_L)], [0.24, merge(torso(0.1, 0.8), L_LUNGE, S_SLAM_R, S_SLAM_L)], [0.84, LH_ST[3]]],
  hits: [{ t: 0.24, range: 5.5, arc: 360, dmg: 22, kb: 7.5, up: 4.5, react: 'slam', radial: true, stop: 0.11, shake: 0.8, sfx: 'huge', vfx: 'pillarImpact' }],
});

// ======================= SIGNATURE SKILLS =======================
add({
  id: 'lh_phanthans', name: 'Hầu Mao Phân Thân', vi: 'Thổi một nhúm linh mao hóa thành nhiều phân thân đa chiêu bao vây đối thủ',
  style: 2, skill: true, cd: 3.4, special: 'summonClones', dur: 0.56, cancel: 0.34, martial: true,
  keys: [
    [0, merge(torso(0, 0.15), L_STANCE, S_READY_R, S_BLOW_L)],
    [0.2, merge(torso(0.15, 0.2), L_CROUCH, S_READY_R, S_BLOW_L)],
    [0.56, LH_ST[2]],
  ],
  hop: [0.05, 0.4, 0.9],
  motion: [[0.04, 0.3, -4.5]],
});

add({
  id: 'lh_vuondai', name: 'Như Ý Vươn Dài', vi: 'Phóng trường côn dài vút qua chiến trường đâm trúng từ xa rồi lao theo côn',
  style: 3, skill: true, cd: 3.6, dur: 0.68, cancel: 0.46, martial: true, reach: 9.0,
  keys: [
    [0, merge(torso(-0.5, 0.25), L_CROUCH, S_READY_R, S_READY_L)],
    [0.22, merge(torso(0.35, 0.45), L_LUNGE, S_POKE_R, S_POKE_L)],
    [0.48, merge(torso(0.45, 0.3), L_LUNGE, S_SWING_R, S_READY_L)],
    [0.68, LH_ST[3]],
  ],
  motion: [[0.24, 0.5, 16.5]],
  hits: [
    { t: 0.22, range: 9.2, arc: 48, dmg: 15, kb: 2.0, react: 'heavy', stop: 0.06, shake: 0.45, sfx: 'huge', vfx: 'staffExtend' },
    { t: 0.48, range: 3.6, arc: 130, dmg: 12, kb: 6.5, up: 3.5, react: 'knock', stop: 0.07, shake: 0.45, sfx: 'heavy', vfx: 'staffWhirl' },
  ],
});

add({
  id: 'lh_bienhoa', name: 'Thất Thập Nhị Biến · Thế Thân', vi: 'Hóa tượng đá thế thân đánh lừa đối thủ rồi biến lên không đánh úp',
  style: 2, skill: true, cd: 3.2, special: 'tricksterMorph', dur: 0.66, cancel: 0.44, invuln: [0, 0.42], martial: true,
  keys: [
    [0, merge(torso(0, 0.25), L_CROUCH, S_READY_R, S_READY_L)],
    [0.32, merge(S_FLIP, S_HIGH_R, S_HIGH_L)],
    [0.46, merge(torso(0.15, 0.75), L_LUNGE, S_SLAM_R, S_SLAM_L)],
    [0.66, LH_ST[2]],
  ],
  hits: [{ t: 0.46, range: 4.0, arc: 360, dmg: 17, kb: 6.0, up: 4.0, react: 'slam', radial: true, stop: 0.08, shake: 0.55, sfx: 'huge', vfx: 'staffSlam' }],
});

add({
  id: 'lh_nemcon', name: 'Phi Côn Hồi Toàn', vi: 'Ném trường côn xoay tròn như vòng xoáy vàng cắt xuyên rồi thu hồi về tay',
  style: 2, skill: true, cd: 3.0, special: 'throwStaff', dur: 0.54, cancel: 0.34, martial: true,
  keys: [
    [0, merge(torso(-0.7, 0.2), L_STANCE, S_READY_R, S_READY_L)],
    [0.18, merge(torso(0.85, 0.35), L_LUNGE, S_SWING_R, S_READY_L)],
    [0.54, LH_ST[2]],
  ],
});

add({
  id: 'lh_candau', name: 'Cân Đẩu Vân Không Kích', vi: 'Triệu hồi mây vàng dưới chân lướt cao trên không 3D rồi giáng côn liên hoàn',
  style: 3, skill: true, cd: 4.2, air: true, hover: true, special: 'cloudSurf', dur: 0.84, cancel: 0.6, martial: true,
  keys: [
    [0, merge(torso(0.2, 0.15), L_STANCE, S_READY_R, S_READY_L)],
    [0.32, merge(S_FLIP, S_HIGH_R, S_HIGH_L)],
    [0.6, merge(torso(0.15, 0.7), L_LUNGE, S_SLAM_R, S_SLAM_L)],
    [0.84, LH_ST[3]],
  ],
  vy: [0.02, 5.5],
  motion: [[0.06, 0.44, 15.0]],
  hits: [
    { t: 0.28, range: 3.8, arc: 180, dmg: 10, kb: 1.5, up: 3.5, react: 'spin', radial: true, vfx: 'staffWhirl' },
    { t: 0.58, range: 4.8, arc: 360, dmg: 18, kb: 7.0, react: 'slam', radial: true, stop: 0.1, shake: 0.7, sfx: 'huge', vfx: 'staffSlam' },
  ],
});

// ======================= CHARGED TITAN PILLAR SMASH =======================
add({
  id: 'lh_trutroi', name: 'Pháp Thiên · Kình Thiên Trụ', vi: 'Phóng đại Như Ý Côn thành trụ trời khổng lồ giáng sập chiến trường',
  style: 3, skill: true, cd: 5.0, dur: 0.96, cancel: 0.72, armor: true, big: true, cine: true, martial: true, shot: 'slam', slowmo: [0.22, 0.52, 0.35],
  keys: [
    [0, merge(torso(0, -0.3), L_CROUCH, S_HIGH_R, S_HIGH_L)],
    [0.24, merge(torso(0, -0.45), L_TUCK, S_HIGH_R, S_HIGH_L)],
    [0.46, merge(torso(0.15, 0.85), L_WIDE, S_SLAM_R, S_SLAM_L)],
    [0.96, LH_ST[3]],
  ],
  hop: [0.06, 0.42, 3.0],
  hits: [{ t: 0.46, range: 8.5, arc: 135, dmg: 32, kb: 11.5, up: 6.0, react: 'slam', radial: true, stop: 0.15, shake: 1.05, sfx: 'huge', vfx: 'pillarImpact' }],
});

export const LH_CHAINS = {
  base: ['lh_xoay1', 'lh_thich', 'lh_quet', 'lh_dap'],
  rush: ['lh_chong', 'lh_lienhoan', 'lh_songanh', 'lh_vuon'],
  side: ['lh_lat', 'lh_doitay', 'lh_phong', 'lh_pha'],
  air: ['lh_air1', 'lh_air2', 'lh_air3', 'lh_airslam'],
};

export const LH_HUD_SKILLS = [
  { id: 'lh_phanthans', key: 'K' },
  { id: 'lh_vuondai', key: '→K' },
  { id: 'lh_nemcon', key: 'Lướt+K' },
  { id: 'lh_bienhoa', key: '←K' },
  { id: 'lh_candau', key: 'Không+K' },
  { id: 'lh_trutroi', key: 'Giữ K' },
];

export const LH_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Côn pháp biến hóa cơ bản', items: [
    { input: 'J', id: 'lh_xoay1' }, { input: 'J → J', id: 'lh_thich' }, { input: 'J → J → J', id: 'lh_quet' }, { input: 'J → J → J → J', id: 'lh_dap' },
  ] },
  { group: 'Chống côn & Phân thân áp sát', items: [
    { input: '→ + J', id: 'lh_chong' }, { input: '→ + J · 2', id: 'lh_lienhoan' }, { input: '→ + J · 3', id: 'lh_songanh' }, { input: '→ + J · 4', id: 'lh_vuon' },
  ] },
  { group: 'Nhào lộn đổi hướng & Hoán thủ', items: [
    { input: '↔ + J', id: 'lh_lat' }, { input: '↔ + J · 2', id: 'lh_doitay' }, { input: '↔ + J · 3', id: 'lh_phong' }, { input: '↔ + J · 4', id: 'lh_pha' },
  ] },
  { group: 'Không chiến 3D & Chống côn bật nhảy', items: [
    { input: 'Trên không + J', id: 'lh_air1' }, { input: 'Trên không + J · 2', id: 'lh_air2' }, { input: 'Trên không + J · 3', id: 'lh_air3' }, { input: 'Trên không + J · 4', id: 'lh_airslam' },
  ] },
  { group: 'Thần thông Tề Thiên & Biến hóa', items: [
    { input: 'K', id: 'lh_phanthans' }, { input: '→ + K', id: 'lh_vuondai' }, { input: 'Lướt + K', id: 'lh_nemcon' },
    { input: '← + K', id: 'lh_bienhoa' }, { input: 'Không + K', id: 'lh_candau' }, { input: 'Giữ J / K', id: 'lh_trutroi' },
  ] },
];
