import type { CharId } from '../roster';
import type { HaloScore } from './artHalo';

// Scene seconds after confirm: [rise, crest, release, gone, weight].
// Leave a gap as energy moves from the fighter into the weapon/prop. This is
// a render score, not a replacement for the match's Hồi Viêm or Haki meter.
export const DRIVE_HALOS = {
  // Shield skips around the star before the gold climbs back to Captain.
  transon: { style: 'corona', ink: [0x2fcfa4, 0xffdb78], fit: [1.02, 1.92], rate: 1.55,
    pulses: [[.07, .24, .47, .82, .78], [2.52, 2.93, 3.25, 3.53, .95], [4.5, 4.87, 5.19, 5.76, .54]] },
  // Quiet draw, then converging scraps fall dark when Yoru lets go.
  mihawk: { style: 'void', ink: [0x159957, 0x80ffbe], fit: [1.14, 1.86], rate: 1.22,
    pulses: [[.32, .68, 1.48, 2.25, 1], [4.29, 4.6, 4.82, 5.43, .45]] },
  thienco: { style: 'current', ink: [0x25bcec, 0xaeedff], fit: [1.01, 2.09], rate: 1.47,
    pulses: [[.09, .22, .3, .59, .91], [.78, 1.07, 1.83, 2.37, 1], [4.37, 4.82, 4.94, 5.27, .68]] },
  huyenvan: { style: 'void', ink: [0x237f63, 0x9effca], fit: [1.27, 1.72], rate: .92,
    pulses: [[.34, .72, 1.29, 1.95, .88], [2.59, 2.92, 3.43, 4.14, 1.05], [5.25, 5.52, 5.71, 6.01, .59]] },
  // A low, sparse pull on either flank. Never veil the eyes in the oath shot.
  imu: { style: 'void', ink: [0x921043, 0xff6398], fit: [1.3, 1.72], rate: .81,
    pulses: [[.24, .59, 1.28, 1.8, .82], [2.43, 2.8, 3.23, 3.74, .96], [5.51, 5.86, 6.04, 6.51, .63]] },
  cuongnham: { style: 'embers', ink: [0xb93118, 0xffa344], fit: [1.26, 1.93], rate: .78,
    pulses: [[.39, .69, 1.58, 2.25, .99], [3.15, 3.49, 4.4, 4.87, .77], [5.92, 6.27, 6.63, 7.2, .52]] },
  // Gyre below the original Naruto; leave the copies and the sphere clear.
  naruto: { style: 'tide', ink: [0x529fd7, 0xffc66e], fit: [1.03, 1.86], rate: 1.63,
    pulses: [[.19, .55, 1.31, 1.97, .87], [2.17, 2.66, 3.09, 3.65, .98], [6.37, 6.64, 6.86, 7.26, .53]] },
  bangvuc: { style: 'tide', ink: [0x369aca, 0xc1f2ff], fit: [1.31, 1.66], rate: .69,
    pulses: [[.05, .46, .62, 1.12, .96], [3.74, 4.14, 4.51, 4.87, .8], [5.23, 5.5, 5.79, 6.24, .56]] },
  quangtoc: { style: 'corona', ink: [0xde8520, 0xffec9e], fit: [.89, 1.73], rate: 2.06,
    pulses: [[.03, .19, .45, .62, 1], [1.09, 1.31, 1.61, 1.96, .8], [3.42, 3.61, 3.9, 4.11, .94]] },
  kagetsu: { style: 'void', ink: [0x6589d8, 0xd6bcff], fit: [1.38, 1.94], rate: .67,
    pulses: [[.22, .64, 1.93, 2.39, 1.07], [4.27, 4.55, 5.05, 5.56, .7], [6.88, 7.06, 7.2, 7.49, .58]] },
  bathien: { style: 'void', ink: [0x6831a8, 0xefae61], fit: [1.32, 2.38], rate: 1.18,
    pulses: [[.19, .74, 1.45, 1.92, .87], [3.19, 3.48, 3.74, 4.08, 1.12], [5.3, 5.65, 5.86, 6.27, .54]] },
  kimquang: { style: 'corona', ink: [0xcd7d24, 0xffdc85], fit: [1.14, 1.94], rate: .64,
    pulses: [[.17, .47, 1.07, 1.62, .91], [2.34, 2.66, 3.16, 3.51, .68], [5.14, 5.5, 5.91, 6.29, .64]] },
  vocuc: { style: 'void', ink: [0x3628e2, 0xff548d], fit: [1.22, 1.87], rate: 1.37,
    pulses: [[.25, .6, 1.28, 1.67, .93], [2.22, 2.64, 3.03, 3.27, 1.08], [3.85, 4.09, 4.29, 4.53, .81]] },
  tramvuong: { style: 'embers', ink: [0xa31b21, 0xec6850], fit: [.94, 1.76], rate: 1.28,
    pulses: [[.25, .62, 1.18, 1.77, .76], [1.97, 2.19, 2.75, 3.05, .67], [5.66, 6.17, 6.6, 6.95, 1.03]] },
  linhhau: { style: 'corona', ink: [0xdb4b1b, 0xffcd52], fit: [1.13, 1.77], rate: 1.84,
    pulses: [[.2, .52, .94, 1.34, .99], [1.84, 2.26, 2.73, 3.19, .76], [4.86, 5.14, 5.51, 6.12, .68]] },
  // Short muzzle-coloured envelopes around weapon exchanges; not a muzzle flash.
  hoaluc: { style: 'embers', ink: [0xb53018, 0xffa85c], fit: [.92, 1.82], rate: 1.84,
    pulses: [[.07, .33, .59, .89, .92], [1.87, 2.1, 2.78, 3.02, .97], [3.85, 4.04, 4.21, 4.61, .67]] },
  thachhoc: { style: 'current', ink: [0x37d884, 0x8cebff], fit: [1.04, 1.98], rate: 1.19,
    pulses: [[.31, .67, 1.05, 1.4, .95], [1.88, 2.14, 2.85, 3.28, .77], [3.41, 3.64, 3.82, 4.14, 1.06]] },
  quanvu: { style: 'tide', ink: [0x138d64, 0x7ff5c4], fit: [1.46, 1.85], rate: .88,
    pulses: [[.14, .46, .94, 1.55, 1], [2.21, 2.58, 3.11, 3.54, .92], [4.48, 4.83, 5.51, 6.2, .69]] },
  chienthan: { style: 'embers', ink: [0xb32e16, 0xffbb56], fit: [1.17, 1.98], rate: 1.39,
    pulses: [[.1, .46, .74, 1.09, .92], [2.69, 2.92, 3.44, 3.86, 1.07], [4.81, 5.13, 5.52, 6.05, .64]] },
  loki: { style: 'void', ink: [0x16865f, 0xffdb78], fit: [1.19, 1.96], rate: 1.53,
    pulses: [[.16, .44, .84, 1.06, 1.04], [5.47, 5.61, 5.8, 6.01, 1.04], [6.18, 6.43, 6.8, 7.15, .64]] },
  shiva: { style: 'corona', ink: [0xc74118, 0xffae52], fit: [1.12, 2.11], rate: .74,
    pulses: [[.38, .71, 1.08, 1.21, .83], [2.74, 3.12, 4.28, 4.69, .95], [7.09, 7.43, 7.76, 8.14, .66]] },
} satisfies Partial<Record<CharId, HaloScore>>;
