import { FIGHTER_INFO } from '../roster';
import { chapterProgress } from '../chapterProgress';
import type { ZoneId } from './map';

export const DC_TITLE = 'Chiến Dịch Washington';
export const DC_FINAL = { name: FIGHTER_INFO.missile.name, title: FIGHTER_INFO.missile.title, alias: FIGHTER_INFO.missile.alias } as const;
export const DC_CHAPTERS = [
  { roman: 'I', name: 'Đại Hội Vận Động', zone: 'rally' as ZoneId, sub: 'Phá 3 tháp loa vận động · hạ Đặc Vụ Trưởng Kane' },
  { roman: 'II', name: 'Đại Lộ Phong Tỏa', zone: 'avenue' as ZoneId, sub: 'Vượt hàng rào an ninh · phá vỡ đoàn xe tổng thống · Tướng Bulldog' },
  { roman: 'III', name: 'Căn Cứ Liberty', zone: 'base' as ZoneId, sub: 'Chiếm 3 vị trí quân sự · diệt phòng không · Chỉ huy Aegis' },
  { roman: 'IV', name: 'Tổ Hợp Tên Lửa Ngầm', zone: 'bunker' as ZoneId, sub: 'Phá trạm điều khiển · ngăn phóng ICBM · Người Điều Hành' },
  { roman: 'V', name: 'Quyết Chiến Nhà Trắng', zone: 'house' as ZoneId, sub: `Đối đầu ${DC_FINAL.name} · ${DC_FINAL.title}`, boss: 'missile' },
] as const;
export const PRES_PHASES = ['Bài Phát Biểu Chiến Thắng', 'Phòng Thủ Chiến Lược', 'Mã Hạt Nhân', 'Không Bao Giờ Đầu Hàng'] as const;
export const { read: readDCUnlock, unlock: unlockDC, playable: playableDCChapter } = chapterProgress('heroes-assemble:dc:unlock:v1', DC_CHAPTERS.length);
