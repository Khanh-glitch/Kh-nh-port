import { chapterProgress } from '../chapterProgress';

export const HB_TITLE = 'Vây Hãm Hạ Bì';
export const HB_CHAPTERS = [
  { roman: 'I', name: 'Vây Thành', sub: 'Hộ tống Xung Xa · Phá Nam Môn · Trương Liêu phản kích' },
  { roman: 'II', name: 'Hãm Trận Doanh', sub: 'Đập tan phương trận · Đánh bại Cao Thuận' },
  { roman: 'III', name: 'Thủy Yêm Hạ Bì', sub: 'Khơi sông Nghi, sông Tứ · Trần Cung phản công' },
  { roman: 'IV', name: 'Nội Môn Tử Thủ', sub: 'Vượt thành ngập nước · Thần nỏ Thành Liêm' },
  { roman: 'V', name: 'Bạch Môn Lâu', sub: 'Quyết chiến Chiến Thần Lữ Bố', boss: 'chienthan' },
] as const;
export const LU_PHASES = ['Phương Thiên Họa Kích', 'Xích Thố Phá Trận', 'Chiến Thần Vô Song'] as const;
export const { read: readHBUnlock, unlock: unlockHB, playable: playableHBChapter } = chapterProgress('habi_unlock_v1', HB_CHAPTERS.length);
