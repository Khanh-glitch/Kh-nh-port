import * as THREE from 'three';
import type { Player, Target } from './player';
import type { CharId } from './roster';
import type { ArenaSight } from './arenaSight';
import type { Naruto } from './naruto';
import type { MissileFighter } from './missile';
import type { CuongNham } from './cuongnham';
import type { ThienCo } from './thienco';
import { NARUTO_ULT } from './narutoUltimateTiming';
import { QUAN_VU } from './quanVuUltimate';
import { StageFrame, stageAxisOrigin, isFixedStage, type StageAnchors, type StageCue, type StageShot, type StageView } from './ultimateStaging';

type ShotEvent = 'beam' | 'magma' | 'missile' | 'cross';

// A close shot protects the features that carry that beat, not every limb.
type Composition = 'pair' | 'palms' | 'palms-and-target' | 'release';
const palmAim: Record<Composition, number> = { pair: 0, palms: .56, 'palms-and-target': .47, release: 0 };

/** Beats are on the attack's simulation clock, not the presentation clock. A freeze or
 * a slow-motion impact doesn't spend the rest of its camera shot in real time. */
type Beat = Readonly<{
  at: number; label: string; angle: number; pitch: number; distance: number;
  fov: number; target: number; rise: number; drift: number; cut: boolean; composition: Composition; blendOver: number; stage?: StageShot;
  reverse?: boolean; // authored flank, subject to line-of-sight checks
  travel?: number; // duration of a continuous horizontal move
  when?: ShotEvent; // latch on the actual focal event, not each wave
  veil?: number; // non-staged lens, e.g. two independently tracked discs
}>;
const beat = (at: number, label: string, angle: number, pitch: number, distance: number,
  fov: number, target: number, rise = 0, drift = 0, cut = false, composition: Composition = 'pair', blendOver = .25): Beat =>
  ({ at, label, angle, pitch, distance, fov, target, rise, drift, cut, composition, blendOver });

type StageOptions = { blend?: number; cut?: boolean; aim?: number; veil?: number; live?: boolean; drift?: number; reverse?: boolean; travel?: number; when?: ShotEvent };
const stage = (at: number, label: string, [angle, pitch, distance, fov, target]: readonly [number, number, number, number, number],
  view: StageView, cue: StageCue, opts: StageOptions = {}): Beat => ({
  // A cue can change focus or framing without being an edit. Hard cuts
  // inside the take are deliberate, e.g. to reveal a new form or teleport.
  ...beat(at, label, angle, pitch, distance, fov, target, 0, opts.drift ?? 0, opts.cut ?? (at === 0), 'pair', opts.blend ?? .42),
  reverse: opts.reverse, travel: opts.travel, when: opts.when,
  stage: { view, cue, attention: opts.aim ?? .24, veil: opts.veil ?? .68, live: opts.live ?? false },
});

// These takes already tell their action well. They use the real legacy camera,
// including its FX and movement; no Director overlay is imposed on them.
export const LEGACY_ULTIMATES = ['mihawk', 'sasuke', 'garou', 'bangvuc', 'quangtoc', 'linhhau', 'nuvuong'] as const satisfies readonly CharId[];

// Each sequence has its own point of view: start on the promise of the move,
// carry a spatial cue across it, then hold the action long enough to pay it off.
const TAKES = {
  // The last thunder answers the small motion of the swords going home.
  kaito: [stage(0, 'Ba lưỡi kiếm chưa rút', [28, 3, 3.65, 38, 0], 'portrait', 'face', { aim: .15, veil: 1, drift: 14 }),
    stage(.47, 'Lướt dưới vòng kiếm đang tụ sét', [41, 17, 5.6, 42, 0], 'portrait', 'bladeRing', { blend: .49, aim: .47, veil: .78 }),
    stage(.97, 'Mở ra đón đường lướt qua đối thủ', [110, 19, 8.3, 46, .64], 'duet', 'raid', { blend: .53, drift: 8, aim: .28, veil: .78 }),
    stage(2.52, 'Hạ mắt xuống tiếng tra kiếm', [144, 5, 5.8, 41, .43], 'duet', 'hands', { blend: .26, aim: .24, veil: .87 }),
    stage(2.83, 'Tra kiếm · sét đáp xuống đúng chỗ', [118, 28, 10.5, 48, .62], 'duet', 'ground', { blend: .47, aim: .26, veil: .91 })],
  // Lead with the shield rim. Stay with the same object across the exchange
  // and finish with the catch and descent, not an invented landing strike.
  transon: [stage(0, 'Ép sát vành khiên · hạ trụ chân', [57, 4, 3.7, 38, 0], 'portrait', 'guard', { aim: .53, veil: .92, drift: -13 }),
    stage(.75, 'Vòng qua vai, lộ đích ném', [123, 11, 7.6, 45, .54], 'duet', 'shield', { blend: .61, aim: .26, veil: .86 }),
    stage(1.4, 'Giữ đối thủ ở cuối đường khiên', [93, 23, 8.3, 45, .61], 'duet', 'shield', { blend: .92, aim: .31, veil: .91 }),
    stage(2.60, 'Cùng lên cao đón khiên quay lại', [72, 4, 6.7, 44, .43], 'duet', 'shield', { blend: .57, aim: .37, veil: .90 }),
    stage(3.39, 'Khiên về tay · máy hạ cùng người', [99, 8, 6, 42, .44], 'duet', 'shield', { blend: .62, aim: .32, veil: .88 })],
  // Read the formation from a steady flank, including the dive. The lens
  // changes once when the chest actually lights for the beam.
  thienco: [stage(0, 'Lõi giáp rung trước lúc mở cánh', [29, 3, 3.55, 38, 0], 'portrait', 'core', { aim: .54, veil: 1, drift: 18, reverse: true }),
    stage(.64, 'Vòng ngang · giáp bay, tên lửa và đích', [74, 16, 12.8, 48, .55], 'field', 'ironAirspace', { blend: .70, drift: 35, travel: 2.7, veil: .86 }),
    stage(3.29, 'Cắt sang lõi ngực vừa khai hỏa', [51, 11, 5.3, 42, .33], 'contact', 'beamLine', { cut: true, when: 'beam', aim: .18, veil: 1 }),
    stage(3.88, 'Giữ trục tia khi mục tiêu bị hất', [87, 17, 8.6, 47, .61], 'duet', 'ground', { blend: .64, aim: .22, veil: .92 })],
  // The raised hand introduces the vertical axis. Reveal what it is lifting,
  // keep that body through the turn, and descend with it into the impact.
  huyenvan: [stage(0, 'Ánh mắt trước khi sàn nhấc lên', [19, 3, 3.55, 38, 0], 'portrait', 'face', { veil: .95, drift: 10, reverse: true }),
    stage(.47, 'Bàn tay dẫn mắt qua nền sân đang nứt', [113, 10, 7.9, 45, .46], 'duet', 'grip', { blend: .86, aim: .21, veil: .77 }),
    stage(1.35, 'Giữ đối thủ khi sức nâng kéo lên', [128, 19, 8.1, 45, .58], 'duet', 'grip', { blend: 1.20, aim: .30, veil: .86 }),
    stage(2.59, 'Vòng xuống đón tay quật', [87, 8, 8.8, 46, .61], 'duet', 'quash', { blend: .49, aim: .37, veil: .96 }),
    stage(3.13, 'Rơi cùng người, không bỏ điểm chạm', [91, 20, 9.0, 48, .69], 'duet', 'quash', { blend: .65, aim: .28, veil: .99 }),
    stage(3.81, 'Mở không gian cho mặt đất bật lại', [115, 25, 9.9, 46, .62], 'duet', 'ground', { blend: .59, aim: .21, veil: .93 })],
  // Six fists read as one rain pattern. The giant fist gets one intentional
  // cut as it enters the readable height band, not a zoom linked to its drop.
  cuongnham: [stage(0, 'Lửa tụ trên cánh tay dung nham', [66, 4, 3.8, 38, 0], 'portrait', 'hands', { aim: .47, veil: .96, drift: -15, reverse: true }),
    stage(.96, 'Vòng ngang qua vùng mưa quyền', [67, 17, 13.3, 48, .58], 'field', 'lavaAirspace', { blend: .76, drift: 26, travel: 2.3, veil: .88 }),
    stage(3.13, 'Quyền khổng lồ vào khung · cùng thấy vòng đích', [107, 8, 14.2, 51, 1], 'fall', 'lavaDrop', { cut: true, when: 'magma', drift: 4, travel: .75, veil: 1 }),
    stage(3.91, 'Giữ đích qua sóng dung nham lan', [112, 20, 11.2, 50, .70], 'duet', 'ground', { blend: .81, aim: .26, veil: .94 })],
  // The fingers call a rift; what it does to the other body is the through-line.
  imu: [stage(0, 'Bàn tay tĩnh, khe tối đang mở', [46, 3, 3.65, 38, 0], 'portrait', 'hands', { aim: .33, veil: .96, reverse: true }),
    stage(.46, 'Từ ngón tay tới vòng gai', [118, 14, 8.6, 46, .68], 'duet', 'rift', { blend: .88, aim: .27, veil: .79 }),
    stage(1.61, 'Xoay cùng những sợi kéo người lên', [91, 23, 10.4, 48, .77], 'duet', 'rift', { blend: 1.12, aim: .26, veil: .87 }),
    stage(2.79, 'Vòng treo trên đầu · thấy người gọi ở rìa', [65, 8, 9.3, 46, .78], 'duet', 'rift', { blend: .79, aim: .33, veil: .92 }),
    stage(3.79, 'Quay dọc đường rơi vào lõi vực', [96, 13, 10.2, 48, .71], 'duet', 'collapse', { blend: .59, aim: .28, veil: .95 }),
    stage(4.55, 'Ngưng vòng khi vực khép lại', [109, 23, 11.2, 48, .64], 'duet', 'collapse', { blend: .56, aim: .20, veil: .92 })],
  // Keep the two-disc performance, but turn the charge into a rise past the
  // shoulder, show the full blue-to-gold vortex, then frame the launch early.
  naruto: [{ ...beat(0, 'Gương mặt giữa hai lõi Rasenshuriken', 51, 1, 3.55, 37, 0, .02, -10, true, 'palms'), veil: .89 },
    { ...beat(.38, 'Lên cùng Noruta, vòng qua sau vai', 143, 8, 6.3, 43, .44, .34, 0, false, 'palms-and-target', .77), veil: .95 },
    { ...beat(NARUTO_ULT.release, 'Bám đường ném xuống giữa phân thân', 138, 18, 7.3, 44, .64, .45, 0, false, 'release', .25), veil: .98 },
    { ...beat(NARUTO_ULT.impact, 'Lướt ngang mặt xoáy · lam sang vàng', 94, 20, 8.6, 45, .66, .53, 0, false, 'pair', .98), veil: .98 },
    { ...beat(2.43, 'Nâng qua vòng vàng · theo người bật lên', 107, 32, 10.4, 48, .73, 1.60, 0, false, 'pair', .60), veil: .91 }],
  // The mirrors establish space; the cut on action is a true two-shot of
  // the fighter and the armor (not the victim or the surrounding light wall).
  kagetsu: [stage(0, 'Lưỡi kiếm dưới huyết nguyệt', [66, 3, 4.2, 39, 0], 'portrait', 'sword', { aim: .33, veil: .77, drift: -18 }),
    stage(.94, 'Nhấc máy lộ ba phía vây', [102, 32, 10.3, 48, .72], 'duet', 'mirrors', { blend: .53, aim: .39, veil: .85 }),
    stage(1.53, 'Quay quanh nạn nhân, không đuổi từng ảnh', [83, 29, 9.8, 48, .78], 'duet', 'mirrors', { blend: 1.20, aim: .31, veil: .86 }),
    stage(2.83, 'Lưỡi lớn tiếp đường của tam ảnh', [71, 13, 9.8, 47, .62], 'duet', 'armor', { blend: .66, aim: .38, veil: .90 }),
    stage(3.58, 'Thần Giáp nhấc đao · Madora vào thế', [68, 12, 9.3, 47, .43], 'duet', 'armor', { blend: .48, aim: .28, veil: .98 }),
    stage(4.20, 'Cận đôi · Madora và Thần Giáp chém chéo cùng nhịp', [16, 5, 9.4, 45, 0], 'portrait', 'crossPair', { cut: true, when: 'cross', drift: 6, travel: .60, veil: 1 }),
    stage(4.61, 'Mở lại đường chém và cú hất', [107, 18, 9.8, 48, .58], 'duet', 'ground', { blend: .57, aim: .18, veil: .95 })],
  // Read the hand leading the rocks, reverse that vertical rise at the punch,
  // then see the held victim actually descend to the place we just showed.
  bathien: [stage(0, 'Bàn tay khép dần, sàn bắt đầu động', [24, 3, 3.85, 39, 0], 'portrait', 'hands', { aim: .41, veil: .85, drift: 20 }),
    stage(.47, 'Vòng qua đất vỡ, tìm người bị nhấc', [112, 12, 8.2, 45, .59], 'duet', 'rocks', { blend: .77, aim: .26, veil: .83 }),
    stage(1.32, 'Đất đá siết, hai người vẫn cùng khung', [95, 24, 9.9, 47, .68], 'duet', 'rocks', { blend: .65, aim: .31, veil: .88 }),
    stage(2.10, 'Vòng thấp, chừa cung nhảy của Thonos', [96, 5, 6.4, 43, .52], 'duet', 'hammer', { blend: .54, aim: .28, veil: .96 }),
    stage(2.71, 'Quyền và đối thủ cùng đổ qua trục', [130, 9, 6.1, 44, .65], 'duet', 'hammer', { blend: .34, aim: .28, veil: 1 }),
    stage(3.05, 'Gợn chấn động mở hết mặt sàn', [119, 23, 10.4, 48, .61], 'duet', 'ground', { blend: .52, aim: .21, veil: .94 })],
  // Make the wait visible before the one step; the camera crosses the same
  // distance with him, then widens to let the pressure wave have scale.
  thietquyen: [stage(0, 'Nắm quyền trĩu sát mặt đất', [60, 3, 3.65, 38, 0], 'portrait', 'fist', { aim: .51, veil: .80, drift: 11 }),
    stage(.73, 'Nghiêng qua vai cho thấy khoảng cách', [124, 7, 6.7, 43, .51], 'duet', 'fist', { blend: .56, aim: .25, veil: .84 }),
    stage(1.30, 'Bắt một bước lẫn đường quyền', [99, 5, 6.3, 42, .57], 'contact', 'fist', { blend: .27, aim: .20, veil: 1 }),
    stage(1.60, 'Nắm quyền dừng · sóng đi tiếp', [91, 18, 9.3, 47, .65], 'duet', 'ground', { blend: .56, aim: .25, veil: .97 }),
    stage(2.29, 'Đóng cảnh khi bụi đã vượt qua người', [111, 21, 9.1, 45, .61], 'duet', 'ground', { blend: .72, aim: .17, veil: .91 })],
  // Reveal the height of the giant from below; keep its palms and the small
  // target as distinct scales instead of starting on an overhead face.
  kimquang: [stage(0, 'Ánh mắt Senguko trước khi hiện kim thân', [28, 3, 3.85, 39, 0], 'portrait', 'face', { aim: .21, veil: .96, reverse: true }),
    stage(.37, 'Lùi thấp cho thấy kim thân lớn dần', [56, 7, 7.8, 45, .30], 'duet', 'avatar', { blend: .87, aim: .46, veil: .80 }),
    stage(1.31, 'Vòng vào khoảng hẹp giữa hai chưởng', [74, 10, 9.3, 46, .51], 'duet', 'clap', { blend: .62, aim: .48, veil: .92 }),
    stage(2.04, 'Dịch ngang khi thiên chưởng còn đang giơ', [97, 12, 8.9, 46, .58], 'duet', 'palm', { blend: .71, aim: .38, veil: .95 }),
    stage(2.88, 'Đón chưởng trên một đường với đối thủ', [103, 24, 10.9, 49, .67], 'duet', 'ground', { blend: .58, aim: .22, veil: .93 })],
  // Small gesture, two colours, a single path. Open the space before the
  // colours meet, not after the detonation has already hidden it.
  vocuc: [stage(0, 'Một ánh nhìn, hai ngón tay', [24, 3, 3.55, 38, 0], 'portrait', 'hands', { aim: .39, veil: .91, drift: 14 }),
    stage(.91, 'Bắt đầu thấy khoảng trống giữa hai cực', [56, 6, 5.8, 43, 0], 'portrait', 'fusion', { blend: .42, aim: .50, veil: .92 }),
    stage(1.39, 'Quay qua xanh và đỏ để lộ đích', [142, 13, 7.8, 44, .48], 'duet', 'fusion', { blend: .58, aim: .40, veil: .97 }),
    stage(2.02, 'Giữ trục khi hai cực nhập thành một', [151, 16, 8.6, 46, .52], 'duet', 'fusion', { blend: .35, aim: .32, veil: 1 }),
    stage(2.40, 'Từ lõi nhỏ tới vết vỡ không gian', [107, 21, 10.0, 48, .69], 'duet', 'ground', { blend: .61, aim: .24, veil: .95 })],
  // The seal closes a room. Only when that room splits does the camera open
  // along its seam. Don't point the camera at every individual slash.
  tramvuong: [stage(0, 'Khóa ấn giữa khoảng lặng đỏ', [34, 5, 3.7, 38, 0], 'portrait', 'hands', { aim: .36, veil: .95, drift: 12, reverse: true }),
    stage(.27, 'Lộ đối thủ bên kia vòng ấn', [112, 18, 8.8, 46, .57], 'duet', 'hands', { blend: .68, aim: .23, veil: .83 }),
    stage(.98, 'Xoay qua màn cắt đang khép', [87, 28, 9.6, 48, .65], 'duet', 'ground', { blend: .87, aim: .23, veil: .86 }),
    stage(1.92, 'Dọc vết sẽ xé đôi sân', [133, 9, 10.0, 47, .59], 'duet', 'fissure', { blend: .43, aim: .28, veil: 1 }),
    stage(2.43, 'Thấy hai đầu đường rạch sau nhát cắt', [120, 24, 12.1, 49, .67], 'duet', 'fissure', { blend: .61, aim: .29, veil: .95 })],
  // Start with the flare as a promise. Tie the barrels to the other side of
  // that lane and return to the same place for the last round from above.
  hoaluc: [stage(0, 'Kastel hướng nòng lên, đợi pháo sáng', [55, 4, 3.8, 38, 0], 'portrait', 'flare', { aim: .35, veil: .94, drift: 14 }),
    stage(.56, 'Hạ từ pháo sáng xuống đường bắn', [124, 11, 8.4, 45, .57], 'duet', 'muzzle', { blend: .61, aim: .21, veil: .92 }),
    stage(1.22, 'Dịch qua vai để thấy đạn sang đích', [104, 12, 8.0, 44, .58], 'duet', 'muzzle', { blend: .82, aim: .23, veil: .89 }),
    stage(2.29, 'Thấp ngang nòng, giữ ba nhịp giật', [89, 6, 7.1, 42, .57], 'contact', 'muzzle', { blend: .39, aim: .19, veil: .96 }),
    stage(3.17, 'Lùi cho tiếng gọi pháo mở rộng sân', [109, 27, 10.8, 48, .66], 'duet', 'ground', { blend: .69, aim: .25, veil: .80 }),
    stage(4.86, 'Theo vệt pháo cuối xuống đúng người', [95, 14, 10.2, 48, 1], 'fall', 'shells', { blend: .42, aim: .59, veil: .96 })],
  // Geometry is the tell: eyes → four coils → lens → a single column.
  thachhoc: [stage(0, 'Zenku nhìn qua dấu khóa đầu tiên', [30, 3, 4.0, 39, 0], 'portrait', 'face', { veil: .89, drift: 17 }),
    stage(.64, 'Qua vai nhìn vị trí bốn trụ', [131, 13, 10.8, 46, .67], 'duet', 'reactor', { blend: .65, aim: .29, veil: .83 }),
    stage(1.32, 'Nâng máy qua các trụ đang cao dần', [113, 29, 12.2, 48, .74], 'duet', 'reactor', { blend: 1.12, aim: .41, veil: .86 }),
    stage(2.83, 'Điện hội tụ · đi dọc cạnh thấu kính', [73, 20, 11.9, 46, .73], 'duet', 'reactor', { blend: .84, aim: .47, veil: .94 }),
    stage(3.86, 'Nhìn theo cột sáng chạm tâm khóa', [104, 15, 12.5, 49, .76], 'duet', 'reactor', { blend: .61, aim: .40, veil: .99 })],
  // The liked legacy opening and sword run play untouched. Blend off that eye
  // late in the last exchange, so the whole flight and landing are in view.
  quanvu: [stage(QUAN_VU.handoff, 'Nối cú máy cũ · chừa khoảng cho cú nhảy', [104, 14, 9.1, 46, .74], 'duet', 'dragonCourse', { cut: false, blend: .27, aim: .12, veil: .73 }),
    stage(3.57, 'Nâng theo thân rồng, giữ đích ở dưới', [88, 9, 10.5, 48, .66], 'duet', 'dragonCourse', { blend: .79, aim: .15, veil: .90 }),
    stage(4.48, 'Giữ cả đao và rồng trước khi bổ', [100, 13, 10.6, 48, .65], 'duet', 'dragonCourse', { blend: .64, aim: .19, veil: .96 }),
    stage(5.14, 'Cùng hạ theo đường bổ xuống', [116, 13, 10.3, 46, .69], 'duet', 'dragonCourse', { blend: .42, aim: .18, veil: .97 }),
    stage(5.62, 'Hạ cánh · sóng trả về phía máy', [120, 22, 10.4, 48, .60], 'duet', 'ground', { blend: .55, aim: .17, veil: .92 })],
  // Three waves share one geographic axis, including the lateral airstrike.
  // Reframe once for the Presidential missile as it enters the aerial lane.
  missile: [stage(0, 'Cận tay ra lệnh, chừa khoảng trời phía sau', [38, 3, 3.75, 38, 0], 'portrait', 'hands', { aim: .39, veil: .98, drift: 16, reverse: true }),
    stage(.92, 'Một vòng ngang qua ba tầng không kích', [67, 17, 17.7, 49, .69], 'field', 'missileAirspace', { blend: .91, drift: 45, travel: 7.2, veil: .90 }),
    stage(7.98, 'Tên lửa Tổng Thống vừa ló vào đường rơi', [122, 7, 13.9, 51, 1], 'fall', 'missileDrop', { cut: true, when: 'missile', drift: 5, travel: 1.0, veil: 1 }),
    stage(9.10, 'Pháo hoa mở ngang · trở lại người chỉ huy', [129, 20, 13.8, 49, .67], 'duet', 'ground', { blend: .95, aim: .24, veil: .93 })],
  // Keep the fixed centre of the four passes. Start low beside the horse and
  // end over the path of the weapon, not on a separate landing cutaway.
  chienthan: [stage(0, 'Cận mặt Xích Thố · chờ ghìm cương', [34, 5, 3.85, 38, 0], 'portrait', 'reins', { aim: .61, veil: 1, drift: -8, reverse: true }),
    stage(.48, 'Rời cương theo hướng mũi kích chỉ', [63, 7, 7.0, 44, 0], 'portrait', 'horse', { blend: .33, aim: .38, veil: .96 }),
    stage(.84, 'Trượt ngang, lộ dấu xung đầu tiên', [78, 12, 9.6, 46, 1], 'field', 'chargeLane', { blend: .55, veil: .93 }),
    stage(1.41, 'Nâng qua cả bốn lượt xung, giữ nguyên tâm', [123, 39, 10.9, 48, 1], 'field', 'chargeLane', { blend: 1.52, veil: .91 }),
    stage(2.96, 'Vòng theo Lubo rời ngựa', [139, 13, 8.2, 46, .52], 'duet', 'crest', { blend: .51, aim: .38, veil: 1 }),
    stage(3.50, 'Giữ trọng lượng chiến kích khi bổ', [134, 5, 7.1, 44, .59], 'duet', 'crest', { blend: .40, aim: .41, veil: 1 }),
    stage(3.93, 'Vòng lửa lao về phía máy · giữ cú hất', [117, 19, 9.1, 47, .65], 'duet', 'ground', { blend: .52, aim: .27, veil: .92 })],
  // The Norse trial kits have different combat beats, not recolors of one take.
  odin: [stage(0, 'Mắt tiên tri sau cán Gungnir', [43, 5, 4.4, 39, 0], 'portrait', 'sword', { drift: 15, veil: .97 }),
    stage(.77, 'Mở vòng sáu đường thương cắt ngang', [104, 26, 13.8, 47, .7], 'field', 'spearCourt', { blend: .70, drift: 23, travel: 2.2, veil: .90 }),
    stage(2.95, 'Cùng ngẩng lên theo đại thương', [125, 9, 11.8, 48, .60], 'duet', 'gungnir', { blend: .57, aim: .30, veil: .96 }),
    stage(3.75, 'Trả đường thương xuống vòng ấn', [134, 19, 11.8, 49, .77], 'duet', 'ground', { blend: .48, veil: .99 })],
  loki: [stage(0, 'Cú cúi chào sau song dao', [35, 7, 3.6, 39, 0], 'portrait', 'sword', { drift: -16, veil: .86 }),
    stage(.70, 'Trượt ngang qua năm đường phục kích', [70, 29, 13.8, 48, .80], 'field', 'mirrorCourt', { blend: .60, drift: 50, travel: 2.25, veil: .93 }),
    stage(2.95, 'Cắt theo Loki thật bước ra phía sau', [146, 6, 5.6, 42, .49], 'contact', 'sword', { cut: true, drift: -12, veil: .99, aim: .28 }),
    stage(3.83, 'Mảnh gương vỡ · theo cú hất qua vai', [130, 18, 8.4, 47, .63], 'duet', 'ground', { blend: .65, veil: .98 })],
  thor: [stage(0, 'Ngước sát cán Mjölnir', [35, 1, 4.2, 40, 0], 'portrait', 'sword', { drift: 15, veil: .98 }),
    stage(.43, 'Bốn đường búa cắt cả bầu trời', [106, 16, 14.7, 48, .66], 'field', 'stormCourt', { blend: .43, drift: -20, travel: 1.4, veil: .90 }),
    stage(1.80, 'Cắt xuống ngang miệng hố khi búa giáng', [77, 8, 8.5, 47, .59], 'contact', 'ground', { cut: true, aim: .29, veil: 1 }),
    stage(2.21, 'Nhấc máy cùng vòng sấm trả ra', [86, 25, 10.6, 49, .62], 'duet', 'ground', { blend: .58, veil: .98 })],
  shiva: [stage(0, 'Nhãn thứ ba và thế mở vũ điệu', [35, 7, 4.2, 39, 0], 'portrait', 'face', { drift: 21, veil: .95 }),
    stage(1.02, 'Toàn thân Shiva trong vòng lửa Nataraja', [61, 12, 10.8, 47, .39], 'duet', 'tandava', { blend: .84, drift: 48, travel: 3.54, veil: .93 }),
    stage(4.56, 'Nâng theo mắt lửa lên khỏi vòng tròn', [116, 4, 10.6, 46, .51], 'duet', 'thirdEye', { blend: .75, aim: .41, veil: .97 }),
    stage(5.56, 'Đường mắt chiếu xuống tâm Pralaya', [130, 19, 11.9, 48, .66], 'duet', 'thirdEye', { blend: .39, aim: .28, veil: 1 }),
    stage(6.22, 'Hạ thấp để thấy sàn tái lập', [111, 15, 10.3, 47, .58], 'duet', 'ground', { blend: .65, veil: .94 })],
  vishnu: [stage(0, 'Lòng bàn tay mở trước khi thần khí hiện', [42, 4, 4.0, 39, 0], 'portrait', 'hands', { veil: .93 }),
    stage(.34, 'Mở đủ bốn thần khí quanh Vishnu', [65, 16, 10.4, 46, .26], 'duet', 'relics', { blend: .86, drift: 22, travel: 1.40, veil: .91, aim: .14 }),
    stage(1.77, 'Đi ngang qua thần luân, chùy, ốc và sen', [91, 18, 11.7, 47, .55], 'duet', 'relics', { blend: .63, drift: 31, travel: 3.16, veil: .96, aim: .10 }),
    stage(4.97, 'Nâng theo đại trận đang thu các vòng lại', [131, 26, 12.1, 49, .74], 'duet', 'wheelCourt', { blend: .70, aim: .29, veil: .96 }),
    stage(6.28, 'Phán quyết đi xuống · vẫn thấy người thi triển', [134, 13, 11.8, 48, .65], 'duet', 'wheelCourt', { blend: .63, aim: .22, veil: 1 })],
  brahma: [stage(0, 'Bốn gương mặt quanh hạt giống vũ trụ', [47, 8, 4.3, 40, 0], 'portrait', 'face', { drift: -23, veil: .96 }),
    stage(.53, 'Từ bàn tay ra trứng vàng trên đài sen', [81, 14, 8.4, 44, .37], 'duet', 'egg', { blend: .90, drift: 20, aim: .42, veil: .95 }),
    stage(1.89, 'Bốn cột đánh dấu bốn phương', [101, 31, 13.7, 49, .67], 'duet', 'egg', { blend: .62, drift: 25, travel: 2.7, aim: .31, veil: .92 }),
    stage(4.60, 'Hạ góc vào khe nứt trên trứng vàng', [130, 11, 9.9, 46, .58], 'duet', 'egg', { blend: .61, aim: .54, veil: 1 }),
    stage(5.80, 'Mở cùng tinh vân và vòng hoa sen', [135, 24, 12.8, 49, .67], 'duet', 'wheelCourt', { blend: .68, aim: .26, veil: .99 })],
} satisfies Record<Exclude<CharId, typeof LEGACY_ULTIMATES[number]>, readonly Beat[]>;

export const ULTIMATE_SHOTS: Readonly<Partial<Record<CharId, readonly Beat[]>>> = TAKES;
export const ultimateTake = (id: CharId) => id === 'quanvu' ? 'hybrid' : ULTIMATE_SHOTS[id] ? 'directed' : 'legacy';

const UP = new THREE.Vector3(0, 1, 0);
const ease = (x: number) => { const t = THREE.MathUtils.clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const rad = THREE.MathUtils.degToRad;
const lerp = THREE.MathUtils.lerp;
// Nearby moves, never a reverse angle. Prefer a small rise over swinging
// around the whole cast when a canopy or gate fills the foreground.
const CLEARANCE = [[0, 7], [-10, 4], [10, 4], [0, 14], [-19, 8], [19, 8],
  [0, 22], [-28, 14], [28, 14], [0, 32], [-34, 23], [34, 23], [0, 44]] as const;

function fallingProp(a: Player, event: ShotEvent | undefined) {
  // Match the launched meshes, not the earlier script enqueue or telegraph.
  if (event === 'magma') {
    const p = (a as CuongNham).fists.find(f => f.big && f.sky && f.pos.y - f.tgt.y < 17.5);
    return p && { landing: p.tgt, height: p.pos.y - p.tgt.y };
  }
  if (event === 'missile') {
    const p = (a as MissileFighter).sys.list.find(m => m.kind === 'sky' && m.size >= 4 && !m.done && m.land && m.pos.y - m.land.y < 15.5);
    return p?.land && { landing: p.land, height: p.pos.y - p.land.y };
  }
  return undefined;
}

function eventReady(a: Player, event: ShotEvent) {
  switch (event) {
    case 'beam': return Boolean((a as ThienCo).beam);
    case 'cross': return a.fired.has('fin');
    default: return Boolean(fallingProp(a, event));
  }
}

/** Presentation only. Reads the animated rigs; does not move either fighter or camYaw. */
export class UltimateCamera {
  caster: Player | null = null;
  opponent: Target | null = null;
  beat: Beat | null = null;
  weight = 0;
  private previous: Beat | null = null;
  private entering = 0;
  private leaving = 0;
  private lastMotion = 0;
  private beatAt = 0;
  private enteredCuts = new Map<Beat, number>();
  private anchors: StageAnchors = {
    source: new THREE.Vector3(), landing: new THREE.Vector3(), fallLanding: new THREE.Vector3(), fallHeight: 0,
  };
  private forward = new THREE.Vector3();
  private lateral = new THREE.Vector3();
  private ray = new THREE.Vector3();
  private right = new THREE.Vector3();
  private up = new THREE.Vector3();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private palmL = new THREE.Vector3();
  private palmR = new THREE.Vector3();
  private delta = new THREE.Vector3();
  private pos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private fov = 46;
  private distance = 0;
  private fromStage = new StageFrame();
  private toStage = new StageFrame();
  private stageForward = new THREE.Vector3();
  private stageSide = new THREE.Vector3();
  private stageAxis = new THREE.Vector3();
  private sightEye = new THREE.Vector3();
  private settledAim = new THREE.Vector3();
  private stageSidePlanned = false;
  private avoidYaw = 0;
  private avoidLift = 0;
  private avoidHold = 0;

  // Passing an archived track is useful for matched before/after replays.
  constructor(private readonly tracks: Readonly<Partial<Record<CharId, readonly Beat[]>>> = ULTIMATE_SHOTS) {}

  directs(active: Player) {
    const opening = this.tracks[active.char]?.[0];
    return !!opening && active.ultT >= opening.at;
  }

  get stagedCaster() {
    return !this.leaving && this.beat && this.caster?.state === 'ult' ? this.caster : null;
  }

  get stageStrength() {
    const shot = this.beat;
    if (!shot) return 0;
    const veil = shot.stage?.veil ?? shot.veil ?? 0;
    return this.weight * lerp(this.previous?.stage?.veil ?? this.previous?.veil ?? veil, veil, this.shotBlend);
  }

  get targetInk() {
    const s = this.beat?.stage;
    if (!s) return this.beat ? lerp(Number(this.previous?.composition !== 'palms'), Number(this.beat.composition !== 'palms'), this.shotBlend) : 0;
    return lerp(Number(this.previous?.stage?.view !== 'portrait'), Number(s.view !== 'portrait'), this.shotBlend);
  }

  /** Portrait inserts are not failed two-subject shots. */
  get framesTarget() {
    const b = this.beat;
    if (!b) return false;
    if (b.stage) return b.stage.view !== 'portrait' && (this.previous?.stage?.view !== 'portrait' || this.shotBlend >= .91);
    return b.composition !== 'palms' && (b.composition !== 'palms-and-target' || this.shotBlend >= .99);
  }

  reset() {
    this.caster = null; this.opponent = null; this.beat = this.previous = null;
    this.entering = this.leaving = this.lastMotion = this.beatAt = this.weight = this.distance = 0;
    this.stageSidePlanned = false;
    this.enteredCuts.clear();
    this.anchors.fallHeight = 0;
    this.avoidYaw = this.avoidLift = this.avoidHold = 0;
  }

  get shotBlend() {
    if (!this.beat) return 0;
    return this.beat.cut ? 1 : ease((this.lastMotion - this.beatAt) / this.beat.blendOver);
  }

  private entryWeight(caster: Player) {
    // Authored opening cuts begin on the summon beat, rather than travelling
    // through a close-up prop from the gameplay camera.
    return this.tracks[caster.char]?.[0]?.cut ? 1 : ease(this.entering / .27);
  }

  sync(active: Player | null, baseCamera: THREE.Vector3, rd: number) {
    if (active && !this.directs(active)) active = null;
    if (!active) {
      if (!this.caster) return;
      this.leaving += rd;
      this.weight = this.entryWeight(this.caster) * (1 - ease(this.leaving / .38));
      if (this.leaving >= .38) this.reset();
      return;
    }
    if (active !== this.caster || this.leaving || active.ultT < this.lastMotion - .2) {
      this.reset();
      this.caster = active;
      this.opponent = active.opp ?? active.ultTargets.find(e => e.alive && e.root.visible) ?? active.cinematicTarget();
      this.forward.copy(this.opponent?.pos ?? active.pos).sub(active.pos).setY(0);
      if (this.forward.lengthSq() < .04) active.facing(this.forward);
      this.forward.normalize();
      this.lateral.set(-this.forward.z, 0, this.forward.x);
      if (this.delta.copy(baseCamera).sub(active.pos).dot(this.lateral) < -.75) this.lateral.negate();
      if (this.tracks[active.char]?.[0]?.reverse) this.lateral.negate();
      this.anchors.source.copy(active.pos).setY(active.ultBaseY);
      if (this.opponent) this.anchors.landing.copy(this.opponent.pos);
      else this.anchors.landing.copy(active.pos).addScaledVector(this.forward, 4);
      this.anchors.landing.setY(active.floorAt?.(this.anchors.landing) ?? active.ultBaseY);
    }
    this.lastMotion = active.ultT;
    const beats = this.tracks[active.char]!;
    // Zoru's late cues follow the length of the existing raid in PvE. Duel
    // always has six slots; retain the 1v1 timings shown by the screening room.
    const offset = active.char === 'kaito' && active.g && !active.g.duel ? .13 * (Math.max(1, active.ultTargets.length) - 6) : 0;
    const at = (b: Beat) => b.at + (b.stage && b.at >= 2.52 ? offset : 0);
    let i = beats.length - 1;
    while (i > 0) {
      const b = beats[i];
      if (active.ultT >= at(b) && (!b.when || this.enteredCuts.has(b) || eventReady(active, b.when))) break;
      i--;
    }
    const next = beats[i];
    if (this.beat !== next) {
      if (next.cut) {
        this.distance = 0;
        this.avoidYaw = this.avoidLift = this.avoidHold = 0;
      }
      if (next.when && !this.enteredCuts.has(next)) {
        this.enteredCuts.set(next, active.ultT);
        const falling = fallingProp(active, next.when);
        if (falling) {
          this.anchors.fallLanding.copy(falling.landing);
          this.anchors.fallHeight = Math.max(.01, falling.height);
        }
      }
      this.beatAt = this.enteredCuts.get(next) ?? at(next);
    }
    this.beat = next;
    // A cast without a target can skip a prop reveal. Blend from the last
    // shot we could actually see, not a phantom cut to a missing prop.
    let previous = Math.max(0, i - 1);
    while (previous && beats[previous].when && !this.enteredCuts.has(beats[previous])) previous--;
    this.previous = beats[previous];
    this.entering += rd;
    this.weight = this.entryWeight(active);
  }

  private lensAngle(s: Beat, narrow: number, sep: number) {
    const drift = s.drift * ease((this.lastMotion - (this.enteredCuts.get(s) ?? s.at)) / (s.travel ?? 1.3));
    if (s.stage?.view === 'portrait' || s.stage?.view === 'fall' || (s.stage && isFixedStage(s.stage.cue)) || (s.stage && ['chargeLane', 'raid', 'dragonCourse'].includes(s.stage.cue))) return s.angle + drift;
    // A slight diagonal in tall views keeps space for the path of the hit.
    return s.angle + drift + THREE.MathUtils.clamp((s.angle - 90) / 13, -1, 1) * narrow * 31 * ease((sep - 4) / 9);
  }

  private stageRay(angle: number, pitch: number) {
    const az = rad(THREE.MathUtils.clamp(angle, 14, 166)), el = rad(Math.min(62, pitch));
    this.ray.copy(this.stageForward).multiplyScalar(Math.cos(az) * Math.cos(el))
      .addScaledVector(this.stageSide, Math.sin(az) * Math.cos(el)).addScaledVector(UP, Math.sin(el));
    this.right.crossVectors(UP, this.ray).normalize();
    this.up.crossVectors(this.ray, this.right);
  }

  private fitStage(frame: StageFrame, distance: number, w: number, h: number) {
    for (let i = 0; i < frame.count; i++) {
      const mark = frame.points[i], d = this.delta.copy(mark.p).sub(this.look);
      distance = Math.max(distance, d.dot(this.ray) + Math.max((Math.abs(d.dot(this.right)) + mark.x) / w, (Math.abs(d.dot(this.up)) + mark.y) / h));
    }
    return distance;
  }

  private blockedStage(sight: ArenaSight, frame: StageFrame) {
    let weight = 0;
    for (let i = 0; i < frame.count; i++) {
      const mark = frame.points[i];
      if (mark.sight && sight.blocked(this.sightEye, mark.p, true)) weight += mark.sight;
    }
    return weight;
  }

  /** The opening cut is the time to choose a side. Preview the authored
   * pullback with today's poses on both flanks, then hold the chosen axis
   * through the cast. Don't orbit through the tree to discover the blockage. */
  private planStageSide(caster: Player, b: Target, aspect: number, narrow: number, sep: number, sight: ArenaSight) {
    const beats = this.tracks[caster.char]!;
    const wide = beats.findIndex(shot => shot.stage && shot.stage.view !== 'portrait');
    if (wide < 1 || this.beat !== beats[0] || !beats[0].cut) return;
    this.stageForward.copy(this.forward);
    let nearRisk = 0, farRisk = 0;
    for (let i = 0; i <= wide; i++) {
      const shot = beats[i], prev = beats[i - 1] ?? shot;
      if (!shot.stage || !prev.stage) continue;
      this.fromStage.fill(prev.stage, caster, b, prev.target, this.anchors);
      this.toStage.fill(shot.stage, caster, b, shot.target, this.anchors);
      const a = this.lensAngle(prev, narrow, sep), z = this.lensAngle(shot, narrow, sep);
      const risk = (flank: number) => {
        this.stageSide.copy(this.lateral).multiplyScalar(flank);
        let peak = 0, total = 0, count = 0;
        for (let j = shot.cut ? 5 : 1; j <= 5; j++) {
          const t = j / 5, fov = lerp(prev.fov, shot.fov, t) + 4 * narrow;
          const h = Math.tan(rad(fov * .5)), w = h * Math.max(.33, aspect) * .87;
          this.look.copy(this.fromStage.aim).lerp(this.toStage.aim, t);
          this.stageRay(lerp(a, z, t), lerp(prev.pitch, shot.pitch, t));
          const d = lerp(this.fitStage(this.fromStage, prev.distance, w, h * .79), this.fitStage(this.toStage, shot.distance, w, h * .79), t);
          this.sightEye.copy(this.look).addScaledVector(this.ray, d);
          const risk = lerp(this.blockedStage(sight, this.fromStage), this.blockedStage(sight, this.toStage), t);
          peak = Math.max(peak, risk); total += risk; count++;
        }
        return peak + .45 * total / count;
      };
      nearRisk = Math.max(nearRisk, risk(1));
      farRisk = Math.max(farRisk, risk(-1));
    }
    if (nearRisk > .65 && farRisk + .55 < nearRisk) this.lateral.negate();
  }

  private composeStage(caster: Player, shot: Beat, stage: StageShot, prev: Beat, aspect: number, rd: number, sight?: ArenaSight) {
    const blend = this.shotBlend, earlier = prev.stage ?? stage;
    const b = this.opponent?.root.visible ? this.opponent : null;
    const mix = (k: 'pitch' | 'fov') => lerp(prev[k], shot[k], blend);
    const narrow = THREE.MathUtils.clamp((1.42 - aspect) / .84, 0, 1);
    const sep = b ? Math.hypot(b.pos.x - caster.pos.x, b.pos.z - caster.pos.z) : 0;
    if (!this.stageSidePlanned) {
      this.stageSidePlanned = true;
      if (b && sight) this.planStageSide(caster, b, aspect, narrow, sep, sight);
    }
    const angleFrom = this.lensAngle(prev, narrow, sep), angleTo = this.lensAngle(shot, narrow, sep);
    const live = lerp(Number(earlier.live), Number(stage.live), blend);
    this.stageForward.copy(this.forward);
    this.stageSide.copy(this.lateral);
    const paired = lerp(Number(earlier.cue === 'crossPair'), Number(stage.cue === 'crossPair'), blend);
    if (paired > 0) {
      // The mirror raid ends on a different axis. Only this deliberate cut
      // adopts it; winding up the armor does not steer the preceding take.
      caster.facing(this.stageAxis);
      this.stageForward.lerp(this.stageAxis, paired).normalize();
      this.stageSide.set(-this.stageForward.z, 0, this.stageForward.x);
      if (this.stageSide.dot(this.lateral) < 0) this.stageSide.negate();
    }
    if (live > 0 && b) {
      const from = stageAxisOrigin(caster, earlier.cue), to = stageAxisOrigin(caster, stage.cue);
      this.stageAxis.copy(from).lerp(to, blend).negate().add(b.pos).setY(0);
      if (this.stageAxis.lengthSq() > .2) {
        this.stageAxis.normalize();
        // Cross through the old axis gently around a perpendicular teleport;
        // a sudden sign flip here would cut during contact.
        const alignment = this.stageAxis.dot(this.forward);
        if (alignment < 0) this.stageAxis.negate();
        this.stageForward.lerp(this.stageAxis, live * ease(Math.abs(alignment) / .55)).normalize();
        this.stageSide.set(-this.stageForward.z, 0, this.stageForward.x);
        if (this.stageSide.dot(this.lateral) < 0) this.stageSide.negate();
      }
    }
    this.toStage.fill(stage, caster, b, shot.target, this.anchors);
    const blending = blend < 1 && shot !== prev;
    if (blending) this.fromStage.fill(earlier, caster, b, prev.target, this.anchors);
    this.fov = mix('fov') + narrow * lerp(earlier.view === 'portrait' ? 3 : 5, stage.view === 'portrait' ? 3 : 5, blend);
    const tangent = Math.tan(rad(this.fov * .5));
    const w = tangent * Math.max(.33, aspect) * .87, h = tangent * .79;
    // Ease moving landmarks, not the authored rotation. A prop appearing or
    // a character changing pose doesn't turn a continuous orbit into a whip.
    const fixedLane = stage.cue === 'chargeLane' && (!blending || prev.stage?.cue === 'chargeLane');
    const keepAim = this.distance && !fixedLane ? Math.exp(-rd / .072) : 0;
    const frame = (side: number, lift: number, progress = blend) => {
      const angle = lerp(angleFrom, angleTo, progress), pitch = lerp(prev.pitch, shot.pitch, progress);
      this.look.copy(blending ? this.fromStage.aim : this.toStage.aim).lerp(this.toStage.aim, progress).lerp(this.settledAim, keepAim);
      this.stageRay(angle + side, pitch + lift);
      const d = this.fitStage(this.toStage, shot.distance, w, h);
      const required = blending ? lerp(this.fitStage(this.fromStage, prev.distance, w, h), d, progress) : d;
      // Absorb short changes in fit using a little of the framing padding.
      // A genuinely larger subject still needs to fit, even on a fast launch.
      if (!this.distance) return required;
      const eased = lerp(this.distance, required, 1 - Math.exp(-rd * (required > this.distance ? 12 : 6.5)));
      return Math.max(required * .962, eased);
    };
    let distance = frame(0, 0);
    if (sight) {
      // Look down the authored dolly before entering the canopy, rather than
      // chasing a clear angle after both performers have disappeared.
      const ahead = blending ? ease((this.lastMotion - this.beatAt + .21) / shot.blendOver) : blend;
      const blocked = (d: number, progress: number) => {
        this.sightEye.copy(this.look).addScaledVector(this.ray, d);
        const to = this.blockedStage(sight, this.toStage);
        return blending ? lerp(this.blockedStage(sight, this.fromStage), to, progress) : to;
      };
      const risk = (d: number, side: number, lift: number) => {
        const here = blocked(d, blend);
        if (ahead - blend < .025) return here;
        const upcoming = blocked(frame(side, lift, ahead), ahead);
        return Math.max(here, upcoming * .92);
      };
      let side = 0, lift = 0;
      const obstruction = risk(distance, 0, 0);
      const dt = Math.min(rd, 1 / 30);
      if (obstruction > .05) {
        this.avoidHold = .16;
        let cost = obstruction;
        for (const [yaw, rise] of CLEARANCE) {
          const d = frame(yaw, rise);
          const next = risk(d, yaw, rise) + Math.abs(yaw) * .011 + rise * .008 + Math.max(0, d - distance) * .016
            + (Math.abs(yaw - this.avoidYaw) + Math.abs(rise - this.avoidLift)) * .007;
          if (next < cost) { cost = next; side = yaw; lift = rise; }
        }
      } else if (this.avoidHold > 0) {
        this.avoidHold -= dt;
        side = this.avoidYaw; lift = this.avoidLift;
      }
      // An intentional cut can start already clear. In a moving take, stay
      // on the same side and ease in/out without a new camera jump.
      const approach = (offset: number, target: number, rate: number) => {
        if (!this.distance) return target;
        const gain = 1 - Math.exp(-dt * (obstruction > .05 ? 14 : 5.5));
        return offset + THREE.MathUtils.clamp((target - offset) * gain, -dt * rate, dt * rate);
      };
      this.avoidYaw = approach(this.avoidYaw, side, 82);
      this.avoidLift = approach(this.avoidLift, lift, 76);
      distance = frame(this.avoidYaw, this.avoidLift);
    }
    this.distance = distance;
    this.settledAim.copy(this.look);
    this.pos.copy(this.look).addScaledVector(this.ray, distance);
  }

  /** Stage the authored shot, using its pose landmarks to keep the action in
   * frame as spacing changes. Dolly out immediately to fit; ease back in. */
  apply(pos: THREE.Vector3, look: THREE.Vector3, fov: number, aspect: number, rd: number, sight?: ArenaSight): number {
    const caster = this.caster, shot = this.beat, prev = this.previous;
    if (!caster || !shot || !prev || this.weight <= 0) return fov;
    if (this.leaving === 0 && shot.stage) {
      this.composeStage(caster, shot, shot.stage, prev, aspect, rd, sight);
    } else if (this.leaving === 0) {
      const age = this.lastMotion - shot.at;
      const blend = this.shotBlend;
      const value = (n: 'angle' | 'pitch' | 'distance' | 'fov' | 'target' | 'rise') => lerp(prev[n], shot[n], blend);
      let angle = value('angle') + lerp(prev.drift * ease((this.lastMotion - prev.at) / 1.8), shot.drift * ease(age / 1.8), blend);
      const opponent = this.opponent?.root.visible ? this.opponent : null;
      caster.rig.j.chest.getWorldPosition(this.a);
      if (opponent) opponent.rig.j.chest.getWorldPosition(this.b); else this.b.copy(this.a);
      const separation = this.a.distanceTo(this.b);
      const fullBody = lerp(Number(prev.composition === 'pair'), Number(shot.composition === 'pair'), blend);
      // Blend the subjects as well as the lens. Fitting the whole victim on
      // the first frame of the pullback would turn that move into a jump cut.
      const targetFit = lerp(Number(prev.composition !== 'palms'), Number(shot.composition !== 'palms'), blend);
      const handFit = lerp(Number(palmAim[prev.composition] > 0), Number(palmAim[shot.composition] > 0), blend);
      const narrow = THREE.MathUtils.clamp((1.42 - aspect) / .84, 0, 1);
      angle += targetFit * THREE.MathUtils.clamp((angle - 90) / 24, -1, 1) * narrow * 22 * ease((separation - 3) / 5);
      const az = rad(angle), el = rad(value('pitch'));
      this.ray.copy(this.forward).multiplyScalar(Math.cos(az) * Math.cos(el))
        .addScaledVector(this.lateral, Math.sin(az) * Math.cos(el)).addScaledVector(UP, Math.sin(el));
      this.right.crossVectors(UP, this.ray).normalize();
      this.up.crossVectors(this.ray, this.right);
      const bias = caster.root.visible ? lerp(value('target'), .5, targetFit * ease((separation - 8) / 10) * .85) : targetFit;
      this.look.copy(this.a);
      const headAim = .28 * lerp(Number(prev.composition === 'release'), Number(shot.composition === 'release'), blend);
      if (headAim > 0) this.look.lerp(caster.rig.j.head.getWorldPosition(this.pos), headAim);
      if (handFit > 0) {
        // Track the actual discs, including when they leave the hands.
        const naruto = caster.char === 'naruto' ? caster as Naruto : null;
        (naruto?.palmLShuriken ?? caster.rig.j.handL).getWorldPosition(this.palmL);
        (naruto?.palmShuriken ?? caster.rig.j.handR).getWorldPosition(this.palmR);
        this.look.lerp(this.pos.copy(this.palmL).lerp(this.palmR, .5), lerp(palmAim[prev.composition], palmAim[shot.composition], blend));
      }
      if (opponent && targetFit > 0) this.look.lerp(this.b, bias);
      this.look.y += value('rise') * .28;
      this.fov = value('fov') + narrow * 5;
      const vTan = Math.tan(rad(this.fov * .5));
      const hSafe = vTan * Math.max(.33, aspect) * lerp(.91, .84, fullBody);
      const vSafe = vTan * lerp(.83, .73, fullBody);
      let distance = value('distance');
      const fit = (point: THREE.Vector3, marginX: number, marginY = marginX) => {
        const d = this.delta.copy(point).sub(this.look);
        distance = Math.max(distance, d.dot(this.ray) + Math.max((Math.abs(d.dot(this.right)) + marginX) / hSafe,
          (Math.abs(d.dot(this.up)) + marginY) / vSafe));
      };
      const fitRig = (actor: Target, center: THREE.Vector3) => {
        const joints = actor.rig.j;
        fit(center, Math.max(.66, actor.radius * .8));
        fit(joints.head.getWorldPosition(this.pos), .43);
        fit(joints.footL.getWorldPosition(this.pos), .28);
        fit(joints.footR.getWorldPosition(this.pos), .28);
      };
      if (caster.root.visible) {
        fit(this.a, lerp(.55, Math.max(.66, caster.radius * .8), fullBody), lerp(.25, .66, fullBody));
        fit(caster.rig.j.head.getWorldPosition(this.pos), lerp(.32, .43, fullBody));
        if (handFit > 0) {
          // Keep the cores readable. The spinning rims may fill the frame.
          const base = distance, margin = lerp(.40, .70, targetFit);
          fit(this.palmL, margin, .38);
          fit(this.palmR, margin, .38);
          distance = lerp(base, distance, handFit);
        }
        if (fullBody > 0) {
          const base = distance;
          fit(caster.rig.j.footL.getWorldPosition(this.pos), .28);
          fit(caster.rig.j.footR.getWorldPosition(this.pos), .28);
          distance = lerp(base, distance, fullBody);
        }
      }
      if (opponent && targetFit > 0) {
        const base = distance;
        fitRig(opponent, this.b);
        distance = lerp(base, distance, targetFit);
      }
      if (fullBody > 0 && value('rise') > .15) {
        const base = distance;
        this.pos.copy(this.b).lerp(this.a, .24).y += value('rise');
        fit(this.pos, .25);
        distance = lerp(base, distance, fullBody);
      }
      this.distance = distance > this.distance ? distance : lerp(this.distance, distance, 1 - Math.exp(-rd * 10));
      this.pos.copy(this.look).addScaledVector(this.ray, this.distance);
    }
    pos.lerp(this.pos, this.weight);
    look.lerp(this.look, this.weight);
    return lerp(fov, this.fov, this.weight);
  }
}
