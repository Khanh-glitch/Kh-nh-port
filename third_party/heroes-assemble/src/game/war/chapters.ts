import { FIGHTERS, FIGHTER_INFO, type CharId } from '../roster';

export const WAR_FINAL_BOSS = { name: FIGHTER_INFO.kagetsu.name, title: 'Nguyệt Ảnh Vô Cực', seal: 'Nguyệt Thực Chi Ấn' } as const;

export const CHAPTERS = [
  { roman: 'I', name: 'Tro Tàn', sub: 'Đẩy lùi đợt đổ bộ đầu tiên' },
  { roman: 'II', name: 'Phá Neo', sub: 'Phá hủy Neo Không Gian · Cự Thú thức giấc' },
  { roman: 'III', name: 'Huyết Nguyệt', sub: 'Tướng quân Kael giáng lâm' },
  { roman: 'IV', name: 'Lá Chắn Cuối', sub: 'Bảo vệ Lõi Lá Chắn trước cuộc tổng tấn công' },
  { roman: 'V', name: 'Hội Tụ', sub: 'Khi tất cả tưởng chừng đã mất' },
  { roman: 'VI', name: 'Vô Cực', sub: `Quyết chiến với ${WAR_FINAL_BOSS.name} · ${WAR_FINAL_BOSS.title}` },
] as const;

const UNLOCK_KEY = 'sanken_war_unlock';
const ROTATION_KEY = 'heroes-assemble:war:allies:v1';
let sessionUnlock = 1, sessionRotation = 0;

function bounded(value: number, min: number, max: number) {
  return Number.isInteger(value) ? Math.max(min, Math.min(max, value)) : min;
}

export function readWarUnlock() {
  try { return bounded(Number(localStorage.getItem(UNLOCK_KEY) ?? 1), 1, CHAPTERS.length); }
  catch { return sessionUnlock; }
}

export function unlockWarChapter(chapter: number) {
  sessionUnlock = Math.max(readWarUnlock(), bounded(chapter, 1, CHAPTERS.length));
  try { localStorage.setItem(UNLOCK_KEY, String(sessionUnlock)); } catch { /* Keep this session playable without storage. */ }
}

export function playableWarChapter(chapter: number) {
  return bounded(chapter, 1, readWarUnlock());
}

/** Five seats, filled from the canonical roster. Draw once per run, not per retry. */
export function rotateWarAllies(hero: CharId): CharId[] {
  const pool = FIGHTERS.filter(id => id !== hero);
  let offset = sessionRotation;
  try { offset = bounded(Number(localStorage.getItem(ROTATION_KEY)), 0, pool.length - 1); } catch { /* Use session rotation. */ }
  const count = 5;
  const lineup = Array.from({ length: count }, (_, i) => pool[(offset + i) % pool.length]);
  sessionRotation = (offset + count) % pool.length;
  try { localStorage.setItem(ROTATION_KEY, String(sessionRotation)); } catch { /* Use session rotation. */ }
  return lineup;
}
