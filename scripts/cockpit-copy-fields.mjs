// Shared field model for the cockpit copy tool.
// Every string a painter draws is described here once: where it lives in the
// sources, what it is called in the editor and how many characters the glass
// has room for. `export-cockpit-copy.mjs` reads it to build the editor data,
// `apply-cockpit-copy.mjs` reads it to write an exported patch back.
import { readFileSync } from 'node:fs';

export const CONTENT = 'assets/immersive/portfolio/cockpit_content.json';
export const EXHIBITION = 'assets/immersive/src/exhibition.js';
export const EDITOR = 'tools/cockpit-copy/index.html';

export function readSources() {
  const content = JSON.parse(readFileSync(CONTENT, 'utf8'));
  const src = readFileSync(EXHIBITION, 'utf8');
  const ui = objectLiteral(src, 'const ui = {').value;
  const statuses = objectLiteral(src, 'const statuses = {').value;
  return { content, src, ui, statuses };
}

export function objectLiteral(src, head) {
  const at = src.indexOf(head);
  if (at < 0) throw new Error('missing object literal: ' + head);
  const open = src.indexOf('{', at);
  let depth = 0, i = open;
  for (; i < src.length; i += 1) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}') { depth -= 1; if (!depth) break; }
  }
  const body = src.slice(open, i + 1);
  return { value: new Function(`return ${body}`)(), start: open, end: i + 1, body };
}

const B = (max, hint) => ({ max, hint });

// id, label, budget
const UI_FIELDS = [
  ['d1', 'Tên màn 01', B(22)],
  ['discipline', 'Nhãn lĩnh vực', B(14)],
  ['works', 'Đơn vị “hồ sơ”', B(9)],
  ['featured', 'Đơn vị “tác phẩm”', B(10)],
  ['tail', 'Dòng chân màn 02', B(30)],
  ['keysSelect', 'Chip: đổi tác phẩm', B(22)],
  ['keysQuick', 'Chip: 1–6', B(8)],
  ['keysSwipe', 'Chip: vuốt', B(18)],
  ['keysAll', 'Chip: xem cả ba', B(16)],
  ['keysBack', 'Chip: lùi ra', B(14)],
  ['keysZoom', 'Chip: rê chuột (chỉ trợ năng)', B(22)],
  ['d2', 'Tên màn 02', B(18)],
  ['d3', 'Tên màn 03', B(24)],
  ['contribution', 'Nhãn “tôi đã làm”', B(20)],
  ['outcome', 'Nhãn kết quả', B(10)],
  ['source', 'Nhãn nguồn', B(8)],
  ['related', 'Nhãn cùng lĩnh vực', B(18)],
  ['channels', 'Nhãn kênh cá nhân', B(20)],
  ['navRail', 'NAV · mã', B(14)],
  ['navTitle', 'NAV · nhãn phải', B(18)],
  ['navHeadline', 'NAV · dòng lớn', B(24)],
  ['navReady', 'NAV · trạng thái sẵn sàng', B(34)],
  ['navPrep', 'NAV · trạng thái đang chuẩn bị', B(34)],
  ['navBrowsing', 'NAV · trạng thái xem tự do', B(34)],
  ['destRail', 'Takeover · mã', B(24)],
  ['destRailLabel', 'Takeover · nhãn phải', B(28)],
  ['destOpen', 'Takeover · chip mở', B(8)],
  ['destPlanet', 'Takeover · nhãn hành tinh', B(10)],
  ['destLine1', 'Takeover · dòng 1', B(12)],
  ['destLine2', 'Takeover · dòng 2', B(14)],
  ['destKey', 'Takeover · phím J', B(26)],
  ['destKeyAlt', 'Takeover · dòng phụ', B(32)],
  ['destReady', 'Takeover · thanh nạp', B(14)],
  ['destGate', 'Takeover · góc phải dưới', B(26)],
  ['statFiles', 'Takeover · nhãn số 1', B(10)],
  ['statFields', 'Takeover · nhãn số 2', B(10)],
  ['statScreens', 'Takeover · nhãn số 3', B(12)],
];

const STATUS_FIELDS = [
  ['active_channel', 'Trạng thái: kênh đang chạy', B(24)],
  ['playable_demo', 'Trạng thái: bản chơi được', B(24)],
  ['completed_event', 'Trạng thái: đã diễn ra', B(24)],
  ['release_candidate_not_commercially_verified', 'Trạng thái: bản đang hoàn thiện', B(24)],
  ['completed_course_project', 'Trạng thái: dự án học phần', B(24)],
  ['published_music', 'Trạng thái: đã phát hành', B(24)],
  ['owner_reported_case', 'Trạng thái: tự ghi nhận', B(24)],
];

const WORK_FIELDS = [
  ['title', 'Tên tác phẩm', B(26)],
  ['tagline', 'Định dạng · nơi · năm', B(44)],
  ['headline', 'Câu lập luận', B(92)],
  ['role', 'Vai trò', B(58)],
  ['outcome', 'Kết quả (màn 03)', B(112)],
  ['contrib.0', 'Việc đã làm 1', B(62)],
  ['contrib.1', 'Việc đã làm 2', B(62)],
  ['contrib.2', 'Việc đã làm 3', B(62)],
];

export function buildFields({ content, ui, statuses }) {
  const fields = [];
  const push = (field) => { fields.push(field); return field; };
  const two = (vi, en) => ({ vi: vi ?? '', en: en ?? '' });

  push({ id: 'name', kind: 'name', label: 'Tên hiển thị', group: '01', single: true, max: 24, vi: content.person.name, en: content.person.name });

  for (const [key, label, budget] of [
    ['role', 'Chức danh', B(46)],
    ['lead', 'Câu mở (2–3 dòng)', B(118)],
    ['education', 'Học vấn', B(78)],
  ]) {
    push({ id: 'person.' + key, kind: 'person', key, label, group: '01', max: budget.max, hint: budget.hint, ...two(content.person[key]?.vi, content.person[key]?.en) });
  }

  for (const [key, label, budget] of UI_FIELDS) {
    const value = ui[key];
    if (!value) continue;
    push({ id: 'ui.' + key, kind: 'ui', key, label, max: budget.max, group: groupForUi(key), ...two(value.vi, value.en) });
  }

  for (const [key, label, budget] of STATUS_FIELDS) {
    const value = statuses[key];
    if (!value) continue;
    push({ id: 'status.' + key, kind: 'status', key, label, group: '02', max: budget.max, vi: value[0], en: value[1] });
  }

  for (const id of content.home_order) {
    const work = content.works.find((w) => w.id === id);
    if (!work) continue;
    for (const [key, label, budget] of WORK_FIELDS) {
      if (key.startsWith('contrib.')) {
        const index = Number(key.slice(8));
        const item = work.contributions?.[index];
        if (!item) continue;
        push({ id: `work.${id}.${key}`, kind: 'contrib', workId: id, index, label, group: '03', max: budget.max, ...two(item.vi, item.en) });
        continue;
      }
      if (key === 'outcome') {
        const text = work.outcome?.text;
        if (!text) continue;
        push({ id: `work.${id}.outcome`, kind: 'work', workId: id, key: 'outcome', label, group: '03', max: budget.max, ...two(text.vi, text.en) });
        continue;
      }
      const value = work[key];
      if (!value) continue;
      push({ id: `work.${id}.${key}`, kind: 'work', workId: id, key, label, group: key === 'title' || key === 'role' ? '02' : '02', max: budget.max, ...two(value.vi, value.en) });
    }
  }

  return fields;
}

function groupForUi(key) {
  if (key.startsWith('nav')) return '05';
  if (key.startsWith('dest') || key.startsWith('stat')) return '04';
  if (['d3', 'contribution', 'outcome', 'source', 'related', 'channels'].includes(key)) return '03';
  if (['d1', 'discipline', 'works', 'tail', 'keysSelect', 'keysQuick', 'keysSwipe', 'keysAll', 'keysBack', 'keysZoom', 'featured'].includes(key)) return '01';
  return '02';
}

export function buildStatic({ content, ui }) {
  const sections = content.sections.map((section) => ({
    id: section.id,
    label: section.label,
    count: section.work_ids.length,
  }));
  const works = {};
  for (const work of content.works) {
    works[work.id] = {
      id: work.id,
      section: work.section,
      sectionLabel: content.sections.find((s) => s.id === work.section)?.label ?? { vi: '', en: '' },
      year: work.year ?? '',
      status: work.status,
      links: (work.links ?? []).map((l) => l.label),
      related: (work.related ?? [])
        .map((id) => content.works.find((w) => w.id === id))
        .filter(Boolean)
        .slice(0, 4)
        .map((w) => w.title),
    };
  }
  return {
    sections,
    works,
    homeOrder: content.home_order,
    counts: { works: content.works.length, sections: content.sections.length },
    person: content.person.name,
    ui,
  };
}
