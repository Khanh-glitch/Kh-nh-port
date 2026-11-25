// User-provided R cuts, ported from the Drive batch. The same definitions drive
// the offline match, online authority/playback, HUD and codex. No local overrides.
import type { ArtDef } from './director';
import { artHalo } from './artHalo';
import { DRIVE_HALOS } from './driveHalos';
import { captainWarR } from './captainWarR';
import { yoruScript } from './yoruArt';
import { thienco } from './ironoticArt';
import { huyenvanCataclysm as huyenvan } from './tatzumaki';
import { umiAbyss } from './umiAbyss';
import { R_DUR, remasterStartup, remasterTravel, remasterScript } from './magma/akaikaiR';
import { narutoRasenScript } from './narutoRasen';
import { bangvuc } from './kuzinArt';
import quangtoc from './quangtocArt';
import { madoraScript, MADORA_DUR } from './madora/ultimate';
import { thonosInfinityScript } from './thonosR';
import { daiPhatScript } from './daiPhat';
import { hollowPurple } from './hollowPurple';
import { sukanaScript, SUKANA_DUR } from './sukanaUlt';
import { sonkongScript } from './sonkongR';
import { hoalucExecution as hoaluc } from './kastelExecution';
import { thachhoc } from './zenkuReactor';
import { quanvuScript } from './quanvuArt';
import { luboRScript, LUBO_R_DURATION } from './luboRealmScript';
import { HuLaoRealm } from './luboRealm';
import { lokiArt as loki } from './lokiArt';
import { shivaTandava as shiva } from './shivaTandava';

const transon: ArtDef = {
  id: 'transon',
  name: 'NGŨ MANG TINH THUẪN',
  vi: 'Phán quyết của ngôi sao tự do',
  style: 'weapon',
  trigger: { kind: 'shot', range: 26, speed: 30 },
  dmg: 96,
  dur: 6.0,
  col: [0x6bd9f9, 0xff4a4a, 0x0a1a3a],
  motif: { notes: [0, 4, 7, 12], base: 392, type: 'square' },
  startup: captainWarR.startup,
  shotProp: captainWarR.travel,
  script: captainWarR.script,
};

const mihawk: ArtDef = {
  id: 'mihawk',
  name: 'HẮC ĐAO · KHAI THIÊN',
  vi: 'Một nhát xẻ đôi trời đất',
  style: 'weapon',
  trigger: { kind: 'shot', range: 30, speed: 34 },
  dmg: 108,
  dur: 5.8,
  col: [0x14e08a, 0x5a22b8, 0x050309],
  motif: { notes: [0, -5, -12], base: 220, type: 'sawtooth' },
  script: yoruScript,
};

const imu: ArtDef = {
  id: 'imu',
  name: 'HƯ KHÔNG NHÃN',
  vi: 'Phán Quyết Vực Thẳm · Ngọn Lửa Mẹ giáng xuống',
  style: 'space',
  trigger: { kind: 'field', range: 11, radius: 11, time: 0.6 },
  dmg: 106,
  dur: 6.6,
  col: [0xd8123e, 0xff7ab8, 0x08000e],
  motif: { notes: [0, 1, 6, 0], base: 110, type: 'sine' },
  script: umiAbyss,
};

const cuongnham: ArtDef = {
  id: 'cuongnham',
  name: 'ĐẠI PHÚN HỎA',
  vi: 'Vương miện núi lửa giáng thế',
  style: 'power',
  trigger: { kind: 'rush', range: 18, speed: 36 },
  dmg: 108,
  col: [0xff865e, 0xffd060, 0x2a0800],
  motif: { notes: [0, -2, -5, -7], base: 147, type: 'sawtooth' },
  dur: R_DUR,
  startup: remasterStartup,
  travelFx: remasterTravel,
  script: remasterScript,
};

const naruto: ArtDef = {
  id: 'naruto',
  name: 'ĐA ẢNH · TINH HOÀN XOÁY',
  vi: 'Ngàn bóng hội tụ một tinh cầu',
  style: 'magic',
  trigger: { kind: 'rush', range: 20, speed: 40 },
  dmg: 100,
  motif: { notes: [0, 4, 7, 11, 12], base: 392, type: 'triangle' },
  col: [0xffac58, 0x6ad8ff, 0x2a1000],
  dur: 7.4,
  script: narutoRasenScript,
};

const kagetsu: ArtDef = {
  id: 'kagetsu',
  name: 'NGUYỆT THẦN · SONG TINH LẠC',
  vi: 'Hai thiên thạch, một định mệnh',
  style: 'space',
  trigger: { kind: 'mark', range: 30, radius: 3.8, time: 1.2 },
  dmg: 110,
  col: [0xc58bff, 0xe8e0ff, 0x120624],
  motif: { notes: [0, 3, 7, 10, 15], base: 196, type: 'sawtooth' },
  startup(s, k) { if (k > 0.1 && !s.vars.moon) { s.vars.moon = 1; s.vfx.glyph(s.origin.clone().setY(36).add(s.fwd.clone().multiplyScalar(40)), 18, 0xe8e0ff, 'moon', 9, { vertical: true, face: s.fwd.clone().negate(), spin: 0 }); } },
  dur: MADORA_DUR,
  script: madoraScript,
};

const bathien: ArtDef = {
  id: 'bathien',
  name: 'TINH HÀ SỤP ĐỔ',
  vi: 'Găng Tay Vô Cực — sáu nguyên thạch bẻ cong không-thời gian',
  style: 'power',
  trigger: { kind: 'grab', range: 8, speed: 26 },
  dmg: 112,
  dur: 6.4,
  col: [0x8fa4ff, 0xffd060, 0x0a0a24],
  motif: { notes: [0, -1, -5, -12], base: 98, type: 'sawtooth' },
  script: thonosInfinityScript,
};

const kimquang: ArtDef = {
  id: 'kimquang',
  name: 'ĐẠI PHẬT KIM THÂN',
  vi: 'Chấn thiên chưởng của pháp tướng vàng',
  style: 'magic',
  trigger: { kind: 'field', range: 10, radius: 10, time: 0.6 },
  dmg: 106,
  dur: 6.4,
  col: [0xffcf5a, 0xffffff, 0x2a1a00],
  motif: { notes: [0, 5, 7, 12], base: 130, type: 'triangle' },
  script: daiPhatScript,
};

const vocuc: ArtDef = {
  id: 'vocuc',
  name: 'VÔ CỰC · HƯ THỨC TỬ',
  vi: 'Thương hút · Hách đẩy · giao nhau thành Tử',
  style: 'space',
  trigger: { kind: 'field', range: 12, radius: 12, time: 0.6 },
  dmg: 108,
  dur: 7.7,
  col: [0x38e8ff, 0xb05aff, 0x020a14],
  motif: { notes: [0, 7, 11, 14, 18], base: 523, type: 'sine' },
  authoredFinish: true,
  script: hollowPurple,
};

const tramvuong: ArtDef = {
  id: 'tramvuong',
  name: 'PHỤC MA ĐOẠN GIỚI',
  vi: 'Lãnh địa trảm vạn vật · Liệt hỏa tiễn',
  style: 'space',
  trigger: { kind: 'field', range: 11, radius: 11, time: 0.55 },
  dmg: 110,
  col: [0xff3b22, 0xff9a30, 0x140202],
  motif: { notes: [0, 1, 0, -6], base: 147, type: 'sawtooth' },
  dur: SUKANA_DUR,
  authoredFinish: true,
  script: sukanaScript,
};

const linhhau: ArtDef = {
  id: 'linhhau',
  name: 'NHƯ Ý · TỀ THIÊN PHÁ THIÊN',
  vi: 'Gậy như ý hóa trụ chống trời',
  style: 'weapon',
  trigger: { kind: 'dive', range: 22, radius: 3.4, time: 0.9 },
  dmg: 100,
  dur: 6.4,
  col: [0xffcb3b, 0xff3a2a, 0x2a1000],
  motif: { notes: [0, 2, 4, 7, 9], base: 440, type: 'square' },
  script: sonkongScript,
};

const quanvu: ArtDef = {
  id: 'quanvu',
  name: 'THANH LONG YỂN NGUYỆT',
  vi: 'Long thăng thiên hạ — một đao định càn khôn',
  style: 'weapon',
  trigger: { kind: 'rush', range: 24, speed: 40 },
  dmg: 106,
  dur: 6.6,
  col: [0x2dffb0, 0xffd060, 0x02180e],
  motif: { notes: [0, 2, 7, 9, 12], base: 196, type: 'sawtooth' },
  script: quanvuScript,
};

const chienthan: ArtDef = {
  id: 'chienthan',
  name: 'XÍCH THỐ THIÊN LÝ',
  vi: 'Phương Thiên Họa Kích diệt thế',
  style: 'power',
  trigger: { kind: 'rush', range: 30, speed: 46 },
  dmg: 110,
  dur: LUBO_R_DURATION,
  col: [0xff6a2a, 0xffd060, 0x1a0602],
  motif: { notes: [0, 3, 5, 7, 10, 12], base: 165, type: 'sawtooth' },
  startup: (s, k) => { if (k > 0.05 && !s.vars.hulaoWarm) { s.vars.hulaoWarm = 1; HuLaoRealm.prewarm(s.g); } },
  script: luboRScript,
};

type DriveId = keyof typeof DRIVE_HALOS;
const defs = {
  transon, mihawk, thienco, huyenvan, imu, cuongnham, naruto, bangvuc, quangtoc, kagetsu, bathien,
  kimquang, vocuc, tramvuong, linhhau, hoaluc, thachhoc, quanvu, chienthan, loki, shiva,
} satisfies Record<DriveId, ArtDef>;

// Same combat/KO handoff as 10039. Each painter only runs on the render side.
export const DRIVE_ARTS = Object.fromEntries((Object.keys(defs) as DriveId[]).map(id => [id, {
  ...defs[id], authoredResolution: true, koEcho: .38, paint: artHalo(DRIVE_HALOS[id]),
}])) as Record<DriveId, ArtDef>;
