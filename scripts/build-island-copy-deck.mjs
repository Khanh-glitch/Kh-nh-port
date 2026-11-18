#!/usr/bin/env node
// Renders docs/MENNIVERSE_PANEL_COPY_20261118.md from source/src/content.ts, so
// the review sheet can never drift from the copy the island actually paints.
//   node scripts/build-island-copy-deck.mjs
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const ts = require('../source/node_modules/typescript')

const OUT = 'docs/MENNIVERSE_PANEL_COPY_20261118.md'
const src = readFileSync(new URL('../source/src/content.ts', import.meta.url), 'utf8')
const js = ts.transpileModule(src, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText
const { PANELS, STUDIO } = await import('data:text/javascript;base64,' + Buffer.from(js, 'utf8').toString('base64'))

const ROOMS = {
  about: 'Trạm thông tin (station)', orb: 'Phòng ảnh biểu diễn (orb)',
  piano: 'Đàn piano (piano)', rubik: 'Khối Rubik (rubik)', robot: 'Colossus (robot)',
  apex: 'Bệ APEX (apex)', ragnarok: 'Bệ Ragnarok (ragnarok)', cinema: 'Rạp chiếu (cinema)',
  stage: 'Sân khấu chính (stage)', products: 'Xưởng sản phẩm (products)',
  beacon: 'Cột tín hiệu (beacon)', vng: 'Khu Prompt To Play (vng)',
}
// A panel that lost its accent paints in whatever colour ran last, and an item
// without a description draws an empty row. Neither throws at runtime.
const REQUIRED = ['id', 'kicker', 'title', 'subtitle', 'accent']
for (const [id, p] of Object.entries(PANELS)) {
  const missing = REQUIRED.filter((k) => !p[k])
  if (missing.length) throw new Error(`panel ${id} is missing ${missing.join(', ')}`)
  for (const [i, item] of p.items.entries()) {
    // A row needs a name, and then either a kind label or a sentence — one of
    // the two must say what the row is. The two film rows carry only a label;
    // the source-code row carries only a sentence.
    if (!item.name || (!item.meta && !item.desc)) throw new Error(`panel ${id} item ${i + 1} is incomplete`)
  }
}
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|')
const lines = [
  '# MENNIVERSE · Bộ chữ trên đảo (2026-11-18)',
  '',
  'Sinh từ `source/src/content.ts` — đúng chuỗi mà bảng nổi trong đảo vẽ ra. Sinh lại: `node scripts/build-island-copy-deck.mjs`.',
  '',
  `Hồ sơ: **${STUDIO.person}** · ${STUDIO.role} · ${STUDIO.email} · ${STUDIO.city}`,
  '',
]
for (const [id, p] of Object.entries(PANELS)) {
  lines.push(`## ${p.title}`, '', `Khu: ${ROOMS[id] ?? id} · kicker: \`${p.kicker}\``, '')
  lines.push(`**Phụ đề** — ${p.subtitle}`, '')
  for (const b of p.body) lines.push(`- ${b}`)
  if (p.body.length) lines.push('')
  if (p.stats.length) {
    lines.push('| Số liệu | Giá trị |', '|---|---|')
    for (const s of p.stats) lines.push(`| ${cell(s.k)} | **${cell(s.v)}** |`)
    lines.push('')
  }
  lines.push(`| Hạng mục | Loại | Mô tả | Link |`, '|---|---|---|---|')
  for (const it of p.items) lines.push(`| ${cell(it.name)} | ${cell(it.meta)} | ${cell(it.desc)} | ${it.url ? cell(it.url) : '—'} |`)
  lines.push('')
  if (p.action) lines.push(`Nút: **${p.action.label}** → ${p.action.url}`, '')
}
writeFileSync(OUT, lines.join('\n'))
console.log(`MENNIVERSE_PANEL_COPY_WRITTEN: ${Object.keys(PANELS).length} panels → ${OUT}`)
