#!/usr/bin/env node
// Renders docs/HX9_COPY_DECK_20261118.md from the same field model the copy
// editor uses, so the deck can never drift from the painted screens.
//   node scripts/build-copy-deck.mjs
import { writeFileSync } from 'node:fs';
import { buildFields, readSources } from './cockpit-copy-fields.mjs';

const OUT = 'docs/HX9_COPY_DECK_20261118.md';
const HEADINGS = {
  '01': 'Màn 01 · Hồ sơ phi công',
  '02': 'Màn 02 · Tác phẩm',
  '03': 'Màn 03 · Một việc đã làm',
  '04': 'Takeover · Điểm đến',
  '05': 'Nav rail',
};
const REMOVED = [
  'Chuỗi tự khai: “do tôi tự ghi nhận”, “kết quả chương trình không phải thành tích của riêng tôi”, “(dự kiến theo CV)”, “Có mã nguồn và tài liệu kiểm thử…”',
  'Nhãn `NGUỒN` trên hàng nút link → `MỞ RA XEM`',
  'Dải đếm `HỒ SƠ 19 · LĨNH VỰC 06 · MÀN HÌNH 03` ở màn điểm đến',
  'Tên đảo: ORBITA → MENNIVERSE (tên sự kiện `ORBITA_SPACE_*` giữ nguyên)',
  '`XEM · NGHE · CHƠI · SỬ DỤNG` ở chân màn 02 — khẩu hiệu lặp lại lưới tác phẩm ngay trên nó',
  'Chip phím `1–6` và chip trợ năng `RÊ CHUỐT ĐỂ GHÉ MẮT` — thao tác tự lộ ra khi dùng, không cần nhắc',
  '`SẴN SÀNG 100%` ở màn điểm đến — thanh tiến trình và dòng `ĐÃ SẴN SÀNG` đã nói đúng việc đó',
  '`KHÓA ĐIỂM ĐẾN MENNIVERSE` và `TUYẾN XEM · NGHE · CHƠI ĐÃ SẴN SÀNG` — trùng dòng lớn và trạng thái ngay dưới',
  'Chip `ĐÃ MỞ` và dòng `MENNIVERSE · CỔNG ĐÃ MỞ` ở màn điểm đến — cùng một chuyện với dòng lớn và thanh đầy',
  'Ba chữ viết cứng ở lớp trợ năng (`KHÁM PHÁ MENNIVERSE…`, `Đảo đã sẵn sàng`, `Đang mở đảo MENNIVERSE`) — nay dùng chung ô chữ với nút và nav',
  '`FLIGHT CONTROL` trên nav rail — nhãn tiếng Anh không thêm thông tin so với mã `HX—9 / NAV`',
  'Ba ô đếm `stat*` còn sót trong bảng `ui` sau khi bỏ dải đếm — không còn chỗ nào vẽ',
];

const fields = buildFields(readSources());
const byGroup = new Map();
for (const field of fields) {
  if (!byGroup.has(field.group)) byGroup.set(field.group, []);
  byGroup.get(field.group).push(field);
}

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|');
const lines = [
  '# HX-9 · Bộ chữ đang chạy (copy deck 2026-11-18)',
  '',
  'Sinh từ đúng mô hình ô chữ mà bàn sửa dùng — `scripts/cockpit-copy-fields.mjs` đọc `assets/immersive/portfolio/cockpit_content.json` và bảng `ui` trong `assets/immersive/src/exhibition.js`. Đây là **bộ chữ đã áp vào kính**, không phải đề xuất.',
  '',
  'Sinh lại: `node scripts/build-copy-deck.mjs`. Sửa chữ: `tools/cockpit-copy/index.html` → xuất JSON → `node scripts/apply-cockpit-copy.mjs <file>`.',
  '',
  `Tổng: **${fields.length} ô**, tất cả song ngữ VI/EN.`,
  '',
];

for (const group of ['01', '02', '03', '04', '05']) {
  const rows = byGroup.get(group);
  if (!rows?.length) continue;
  lines.push(`## ${HEADINGS[group]}`, '', '| Ô | VI | EN | Ký tự |', '|---|---|---|---|');
  for (const f of rows) lines.push(`| ${cell(f.label)} | ${cell(f.vi)} | ${cell(f.en)} | ${String(f.vi ?? '').length}/${f.max} |`);
  lines.push('');
}

// The 82 fields above model one work at a time, so the other eighteen one-line
// tellings were missing from the deck the owner reads. Every one of them is
// listed here, in dossier order, with its length: this is the page to check the
// voice against his own sentences.
const content = readSources().content;
lines.push('## Cả 19 câu một dòng (mọi hồ sơ)', '');
lines.push('| # | Tác phẩm | Câu VI | Câu EN | Ký tự |', '|---|---|---|---|---|');
for (const [i, work] of content.works.entries()) {
  lines.push(`| ${i + 1} | ${cell(work.title.vi)} | ${cell(work.headline.vi)} | ${cell(work.headline.en)} | ${work.headline.vi.length}/104 |`);
}
lines.push('');
lines.push('Đây là danh sách để soi giọng, không phải ô sửa: sửa vẫn qua `cockpit_content.json` hoặc bàn sửa.', '');
lines.push('## Đã xoá trong đợt này', '');
for (const item of REMOVED) lines.push(`- ${item}`);
lines.push('');

writeFileSync(OUT, lines.join('\n'));
console.log(`HX9_COPY_DECK_WRITTEN: ${fields.length} fields → ${OUT}`);
