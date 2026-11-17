import content from '../data/content.json';
import portrait from '../assets/img/portrait.webp';
import queQuaQuao from '../assets/img/que-qua-quao.webp';
import mcyt from '../assets/img/mot-chut-yeu-thuong-3.webp';
import neuNgayMai from '../assets/img/neu-ngay-mai.webp';
import chinaTown from '../assets/img/china-town.webp';
import mathpath from '../assets/img/mathpath.webp';
import apex from '../assets/img/apex-chaos.webp';
import livePerformance from '../assets/img/live-performance.webp';

export type Lang = 'vi' | 'en';
export type L10n = { vi: string; en: string };

export interface Work {
  id: string;
  title: L10n;
  section: string;
  tier: string;
  status: string;
  year?: number | null;
  role: L10n;
  tagline?: L10n;
  headline?: L10n;
  summary?: L10n;
  detail?: L10n;
  contributions?: L10n[];
  outcome?: { text: L10n; basis: string } | null;
  links?: { label: string; url: string; kind: string }[];
}
export interface Section { id: string; label: L10n; intro: L10n; work_ids: string[] }

export const portfolio = content as unknown as {
  person: { name: string; role: L10n; lead: L10n; intro: L10n; education: L10n };
  home_order: string[];
  sections: Section[];
  works: Work[];
};

export const works = new Map(portfolio.works.map((w) => [w.id, w]));
export const sections = new Map(portfolio.sections.map((s) => [s.id, s]));

/** Original owner-supplied artwork / photography (re-encoded to WebP, never altered). */
export const media: Record<string, { src: string; color: string; focus?: [number, number] }> = {
  portrait: { src: portrait, color: '#27333c' },
  'que-qua-quao': { src: queQuaQuao, color: '#e9ddd6' },
  'mot-chut-yeu-thuong-3': { src: mcyt, color: '#463d66', focus: [0.5, 0.42] },
  'neu-ngay-mai': { src: neuNgayMai, color: '#465c51' },
  'china-town': { src: chinaTown, color: '#a74b37', focus: [0.5, 0.45] },
  mathpath: { src: mathpath, color: '#24554b' },
  'apex-chaos': { src: apex, color: '#8b5e32', focus: [0.3, 0.5] },
  'live-performance': { src: livePerformance, color: '#474250', focus: [0.5, 0.35] },
};

// Owner-supplied personal profiles. The Que Quá Quao account stays on that project only.
export const social: { id: string; label: string; url: string }[] = [
  { id: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/quockhanh-le/' },
  { id: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/menisrealforeverbae' },
  { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/menisrealforeverbae/' },
  { id: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/@menisrealforeverbae' },
  { id: 'github', label: 'GitHub', url: 'https://github.com/Khanh-glitch' },
];

export const statuses: Record<string, [string, string]> = {
  active_channel: ['Kênh đang hoạt động', 'Active channel'],
  playable_demo: ['Demo có thể chơi', 'Playable demo'],
  completed_event: ['Sự kiện đã diễn ra', 'Completed event'],
  release_candidate_not_commercially_verified: ['Bản ứng viên phát hành', 'Release candidate'],
  completed_course_project: ['Dự án học phần', 'Course project'],
  published_music: ['Đã phát hành', 'Published release'],
  active_development: ['Đang phát triển', 'In development'],
  active_rebuild: ['Đang xây dựng lại', 'Active rebuild'],
  published_platform_reel: ['Đã đăng bản reel', 'Published reel'],
  photo_documented: ['Tư liệu ảnh gốc', 'Original photographs'],
  completed_student_experiment: ['Thử nghiệm đã thực hiện', 'Completed experiment'],
  completed_editing_work: ['Tác phẩm biên tập', 'Completed editing work'],
  source_link_available: ['Có bản gốc để nghe', 'Original available'],
  thesis_working_draft: ['Khóa luận đang triển khai', 'Thesis working draft'],
  owner_reported_case: ['Trường hợp do chủ hồ sơ ghi nhận', 'Owner-reported case'],
};

export const basisLabels: Record<string, [string, string]> = {
  owner_reported: ['Chủ hồ sơ ghi nhận', 'Owner-reported'],
  public_artifact: ['Có bản công khai', 'Public artifact'],
  owner_role_and_external_event: ['Vai trò do chủ hồ sơ ghi nhận', 'Owner-reported role'],
  source_and_historical_test: ['Mã nguồn & bản thử lịch sử', 'Source & historical test'],
};

export const sectionColors: Record<string, string> = {
  'live-production': '#b9a4f3',
  'film-content': '#ff8a5c',
  'games-interactive': '#ffc14d',
  'digital-products': '#5fe0b4',
  'music-performance': '#8fe3ff',
  'research-experiments': '#a6b8ff',
};

export const iconPaths: Record<string, string> = {
  'live-production': 'M3 3h18v14H3zM3 7h18M8 3 5 7M15 3l-3 4M3 17l4-5M21 17l-4-5M8 21h8M12 17v4',
  'film-content': 'M5 3h14v18H5zM5 7h14M5 17h14M10 9l5 3-5 3z',
  'games-interactive': 'M7 7h10c3 0 5 11 3 12-2 1-4-4-5-4H9c-1 0-3 5-5 4C2 18 4 7 7 7ZM8 9v5M5.5 11.5h5M16 10h.1M18 13h.1',
  'digital-products': 'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  'music-performance': 'M9 17V5l11-2v12M9 9l11-2M9 17c0 4-7 4-7 1s7-4 7-1ZM20 15c0 4-7 4-7 1s7-4 7-1Z',
  'research-experiments': 'M8 2h8M10 2v7L3 20v2h18v-2L14 9V2M7 15h10M10 18h.1M15 19h.1',
  linkedin: 'M5 8v13M5 4v.1M10 21V8h4v2c2-4 7-2 7 2v9M14 12v9',
  facebook: 'M15 22V12h4l1-4h-5V6c0-2 1-2 5-2V1h-4c-4 0-6 2-6 6v1H6v4h4v10',
  instagram: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5ZM17 7h.01M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  tiktok: 'M14 3v12a5 5 0 1 1-5-5M14 3c0 4 3 6 7 6',
  github: 'M9 21v-4c-4 1-6-1-6-4M15 21v-4c4-1 5-3 5-6 0-2-1-3-2-4l.1-4-4 2a10 10 0 0 0-4 0L6 3v4c-1 1-2 2-2 4 0 3 2 5 5 6',
};

export const ui = {
  d1: { vi: 'HỒ SƠ PHI CÔNG', en: 'PILOT PROFILE' },
  d2: { vi: 'TÁC PHẨM TIÊU BIỂU', en: 'SELECTED WORKS' },
  d3: { vi: 'HỒ SƠ BẰNG CHỨNG', en: 'EVIDENCE FILE' },
  verified: { vi: 'HỒ SƠ ĐÃ ĐỐI CHIẾU', en: 'VERIFIED PORTFOLIO' },
  discipline: { vi: 'LĨNH VỰC', en: 'DISCIPLINES' },
  contribution: { vi: 'ĐÓNG GÓP CỦA TÔI', en: 'MY CONTRIBUTION' },
  overview: { vi: 'TỔNG QUAN', en: 'OVERVIEW' },
  outcome: { vi: 'KẾT QUẢ', en: 'OUTCOME' },
  related: { vi: 'CÙNG LĨNH VỰC', en: 'SAME DISCIPLINE' },
  channels: { vi: 'KÊNH CÁ NHÂN', en: 'CHANNELS' },
  works: { vi: 'HỒ SƠ', en: 'FILES' },
  featured: { vi: 'TÁC PHẨM', en: 'FEATURED' },
  tail: { vi: 'XEM · NGHE · CHƠI · SỬ DỤNG', en: 'WATCH · LISTEN · PLAY · USE' },
  keysSelect: { vi: '‹ › CHỌN', en: '‹ › SELECT' },
  keysQuick: { vi: '1–6 MỞ NHANH', en: '1–6 JUMP' },
  keysAll: { vi: 'E XEM CẢ BA MÀN', en: 'E ALL DISPLAYS' },
  keysBack: { vi: 'ESC TRỞ VỀ', en: 'ESC BACK' },
  pilotCaption: { vi: 'ẢNH TỪ CV', en: 'CV PHOTO' },
} satisfies Record<string, L10n>;
