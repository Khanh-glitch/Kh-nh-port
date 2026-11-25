import type { CharId } from '../roster';
import { FIGHTERS } from '../roster';
import type { MfBossId } from './bosses';

export const MF_TITLE = 'Đại Chiến Hải Quân Thành';
export const MF_BOSS_IDS: MfBossId[] = ['bangvuc', 'thietquyen', 'quangtoc', 'cuongnham', 'kimquang'];

export interface MfChapter { roman: string; name: string; sub: string; boss?: MfBossId; front: string }
export const MF_CHAPTERS: MfChapter[] = [
  { roman: 'I', name: 'Đổ Bộ', sub: 'Phá 4 khẩu pháo duyên hải dưới làn pháo kích của hạm đội', front: 'Bến cảng & quảng trường nam' },
  { roman: 'II', name: 'Vịnh Băng Vĩnh Cửu', sub: 'Đại Tướng Kuzin đóng băng cả vịnh biển', boss: 'bangvuc', front: 'Vịnh băng phía nam' },
  { roman: 'III', name: 'Tường Bao Vây', sub: 'Phá 3 cổng thép trước khi đội Pacifista nghiền nát liên minh', front: 'Tường Bao Vây giữa quảng trường' },
  { roman: 'IV', name: 'Thiết Quyền', sub: 'Huyền thoại Garb chặn đường tiến quân', boss: 'thietquyen', front: 'Bến cảng phía đông' },
  { roman: 'V', name: 'Đồng Hồ Hành Quyết', sub: 'Hạ Borsolino trước khi đồng hồ hành quyết điểm', boss: 'quangtoc', front: 'Quảng trường trung tâm' },
  { roman: 'VI', name: 'Dung Nham Chính Nghĩa', sub: 'Giữ kỳ hạm Bạch Long, đánh bại Akaikai rồi rút về cầu tàu', boss: 'cuongnham', front: 'Đài hành quyết → Vịnh' },
  { roman: 'VII', name: 'Đại Pháp Tướng', sub: 'Quyết chiến Đại Thống Soái Senguko tại Tổng Bộ', boss: 'kimquang', front: 'Tổng Bộ Hải Quân' },
];

const KEY = 'heroes-assemble:marineford:unlock:v1';
let session = 1;
const clamp = (v: number) => Number.isInteger(v) ? Math.max(1, Math.min(MF_CHAPTERS.length, v)) : 1;
export function readMfUnlock() { try { return clamp(Number(localStorage.getItem(KEY) ?? 1)); } catch { return session; } }
export function unlockMfChapter(n: number) {
  session = Math.max(readMfUnlock(), clamp(n));
  try { localStorage.setItem(KEY, String(session)); } catch { /* session only */ }
}

/** Pirate captains who answer the call — never one of the five marine pillars, never the hero. */
export function mfAllies(hero: CharId, count: number): CharId[] {
  const pool = FIGHTERS.filter(id => id !== hero && !(MF_BOSS_IDS as string[]).includes(id));
  const seed = (hero.charCodeAt(0) + hero.length * 7) % pool.length;
  return Array.from({ length: count }, (_, i) => pool[(seed + i * 3) % pool.length]).filter((v, i, a) => a.indexOf(v) === i);
}
export const isMfBoss = (id: string) => (MF_BOSS_IDS as string[]).includes(id);
