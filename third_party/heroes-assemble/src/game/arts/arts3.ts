import type { ArtDef } from './director';
import { DRIVE_ARTS } from './driveArts';
import { rallyScript, RALLY_END } from './missileRally';
import { nuvuong } from './nuvuongArt';
import { odinUltimate, ODIN_R_DUR } from './odin/script';
import { thor } from './thor';
import { vishnuCataclysm } from './vishnuCataclysm';
import { brahmaScript, paintBrahma } from './brahmaLotus';

const missile: ArtDef = {
  id: 'missile', name: 'LỆNH HÀNH PHÁP TỐI CAO', vi: 'Chiến dịch vận động · Siêu Thiết Bị Đặc Biệt', style: 'tech',
  trigger: { kind: 'field', range: 11, radius: 11, time: .6 }, dmg: 100, dur: RALLY_END,
  col: [0xff6a2a, 0xffffff, 0x200800],
  motif: { notes: [0, 4, 7, 12, 7, 12], base: 262, type: 'square' },
  authoredResolution: true, script: rallyScript,
};

const odin: ArtDef = {
  id: 'odin', name: 'CỬU GIỚI SỤP ĐỔ · CUỘC SĂN HOANG DÃ', vi: 'Yggdrasil, mười tám cổ tự và cuộc săn của Gungnir', style: 'weapon',
  trigger: { kind: 'shot', range: 30, speed: 40 }, dmg: 105, dur: ODIN_R_DUR,
  col: [0x37f5a8, 0xffc23a, 0x080b14],
  motif: { notes: [0, 3, 7, 10, 12], base: 98, type: 'triangle' },
  authoredResolution: true, script: odinUltimate,
};

const brahma: ArtDef = {
  id: 'brahma', name: 'SÁNG THẾ TỨ DIỆN', vi: 'Bốn trụ Veda · Liên hoa, hạt mầm và trục sáng thế', style: 'magic',
  trigger: { kind: 'field', range: 11, radius: 11, time: .6 }, dmg: 104, dur: 7,
  col: [0xffc84a, 0xff8ac8, 0x1a1000],
  motif: { notes: [0, 4, 7, 12, 16, 19], base: 392, type: 'sine' },
  authoredResolution: true, script: brahmaScript, paint: paintBrahma,
};

export const ARTS_3: ArtDef[] = [missile, DRIVE_ARTS.chienthan, nuvuong, odin, DRIVE_ARTS.loki, thor, DRIVE_ARTS.shiva, vishnuCataclysm, brahma];
