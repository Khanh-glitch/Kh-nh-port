#!/usr/bin/env node
/**
 * The page a visitor sees before — and instead of — the 3D island.
 *
 * A portfolio that greets a stranger with "Không thể khởi động 3D" is not a
 * portfolio. The island is the good version of this site; it cannot be the only
 * version. So the real content is written into the page as plain HTML, visible
 * from the first frame, and the 3D replaces it only once a canvas has actually
 * painted. If the island never starts, the reader gets the work, not an error.
 *
 * The copy is not written here: it is read from `source/src/content.ts`, the
 * same file the island panels read, so the two cannot drift into different
 * claims. Run it after editing that file.
 *
 *   node scripts/build-fallback.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(resolve(root, 'source/package.json'))
const ts = require('typescript')

const sourcePath = resolve(root, 'source/src/content.ts')
const js = ts.transpileModule(readFileSync(sourcePath, 'utf8'), {
  fileName: sourcePath,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText
const { STUDIO, PANELS } = await import(
  'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
)

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** One card per panel; a work with a link becomes a link, a work without stays text. */
const card = (panel) => {
  const items = panel.items
    .map((item) => {
      const meta = item.meta ? ` <span class="of-meta">${esc(item.meta)}</span>` : ''
      const label = esc(item.name)
      const body = item.url
        ? `<a href="${esc(item.url)}" target="_blank" rel="noreferrer">${label}</a>`
        : label
      return `<li>${body}${meta}</li>`
    })
    .join('')
  return `<article class="of-card">
      <p class="of-kicker">${esc(panel.kicker)}</p>
      <h2>${esc(panel.title)}</h2>
      ${items ? `<ul>${items}</ul>` : ''}
    </article>`
}

const stats = (PANELS.about.stats ?? [])
  .map((s) => `<li><b>${esc(s.v)}</b><span>${esc(s.k)}</span></li>`)
  .join('')

const section = `<!-- orbita-fallback:begin -->
<section id="orbita-fallback" aria-label="Hồ sơ" tabindex="-1">
  <div class="of-wrap">
    <button type="button" class="of-retry" onclick="location.reload()">THỬ LẠI BẢN 3D</button>
    <header>
      <p class="of-kicker">${esc(PANELS.about.kicker)}</p>
      <h1>${esc(STUDIO.name)}</h1>
      <p class="of-role">${esc(STUDIO.role)}</p>
      <p class="of-contact">
        <a href="mailto:${esc(STUDIO.email)}">${esc(STUDIO.email)}</a>
        <span>·</span>
        <a href="tel:${esc(STUDIO.phone.replace(/\s/g, ''))}">${esc(STUDIO.phone)}</a>
        <span>·</span>
        <span>${esc(STUDIO.city)}</span>
      </p>
      ${stats ? `<ul class="of-stats">${stats}</ul>` : ''}
    </header>
    <div class="of-grid">${Object.values(PANELS).filter((p) => p.id !== 'about').map(card).join('')}</div>
  </div>
</section>
<!-- orbita-fallback:end -->`

const style = `<style id="orbita-fallback-style">
#orbita-fallback{display:none;position:fixed;inset:0;z-index:70;overflow:auto;background:radial-gradient(ellipse at 50% 0%,#15102a,#02040a 60%);color:#efeaff;font:500 14px/1.6 'Be Vietnam Pro',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
/* Never on the way in: the island is the first thing a visitor should meet.
   The content appears only on an explicit recovery choice, or when there is
   no JavaScript at all (the noscript rule further down). */
/* Recovery content is opt-in, never an automatic boot/error splash. */
body.orbita-ready #orbita-fallback{display:none}
body.orbita-basic-portfolio #orbita-fallback{display:block}
#orbita-fallback .of-retry{border:1px solid #a285ceaa;background:#6e4bab47;padding:9px 14px;color:#fff;border-radius:7px;cursor:pointer;font:600 12px system-ui,sans-serif;margin-bottom:20px}
#orbita-fallback .of-wrap{max-width:1040px;margin:0 auto;padding:clamp(28px,6vw,80px) clamp(18px,4vw,40px) 96px}
#orbita-fallback header{border-bottom:1px solid #ffffff1f;padding-bottom:22px;margin-bottom:26px}
#orbita-fallback .of-kicker{margin:0 0 8px;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#9d93c4}
#orbita-fallback h1{margin:0;font:700 clamp(30px,6vw,52px)/1.05 'Space Grotesk',system-ui,sans-serif;letter-spacing:-.03em;background:linear-gradient(90deg,#80edff,#d2b7ff,#ff90d2);background-clip:text;-webkit-background-clip:text;color:transparent}
#orbita-fallback .of-role{margin:12px 0 0;color:#cfc7ea;font-size:15px}
#orbita-fallback .of-contact{margin:14px 0 0;display:flex;flex-wrap:wrap;gap:10px;color:#b3aacd;font-size:13px}
#orbita-fallback .of-contact a{color:#a9e6ff;text-decoration:none}
#orbita-fallback .of-contact a:hover{text-decoration:underline}
#orbita-fallback .of-stats{list-style:none;display:flex;flex-wrap:wrap;gap:28px;margin:22px 0 0;padding:0}
#orbita-fallback .of-stats li{display:flex;flex-direction:column;gap:2px}
#orbita-fallback .of-stats b{font:700 22px/1 'Space Grotesk',system-ui,sans-serif;color:#fff}
#orbita-fallback .of-stats span{font-size:11.5px;color:#9d93c4}
#orbita-fallback .of-grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
#orbita-fallback .of-card{background:#ffffff08;border:1px solid #ffffff14;border-radius:14px;padding:18px 20px}
#orbita-fallback .of-card h2{margin:4px 0 12px;font:600 19px/1.25 'Space Grotesk',system-ui,sans-serif;color:#fff;letter-spacing:-.01em}
#orbita-fallback .of-card ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:9px}
#orbita-fallback .of-card li{font-size:13.5px;color:#e6e0f7}
#orbita-fallback .of-card a{color:#c9b6ff;text-decoration:none;border-bottom:1px solid #c9b6ff55}
#orbita-fallback .of-card a:hover{color:#fff;border-color:#fff}
#orbita-fallback .of-meta{display:block;font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:#8d84b3;margin-top:2px}
#orbita-fallback-note{position:fixed;left:0;right:0;bottom:0;z-index:95;padding:10px 16px;background:#1a1330f2;border-top:1px solid #9174c366;color:#e9e3ff;font:500 12.5px/1.5 'Be Vietnam Pro',system-ui,sans-serif;display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:center}
#orbita-fallback-note[hidden]{display:none}
#orbita-fallback-note details{width:100%;max-width:1040px;margin:0 auto}
#orbita-fallback-note summary{cursor:pointer;color:#b2a6da;font-size:11.5px;letter-spacing:.02em}
#orbita-fallback-note pre{max-height:110px;overflow:auto;white-space:pre-wrap;word-break:break-word;color:#c9bfe6;font:11px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace;margin:8px 0 0}
#orbita-fallback-note button{border:1px solid #a285ceaa;background:#6e4bab47;padding:6px 12px;color:#fff;border-radius:7px;cursor:pointer;font:600 11.5px 'Be Vietnam Pro',system-ui,sans-serif;margin-top:8px}
</style>`

const note = `<!-- orbita-fallback-note:begin -->
<noscript><style>#orbita-fallback{display:block!important}</style></noscript>
<div id="orbita-fallback-note" hidden>
  <span>Không khởi tạo được không gian 3D. Bạn có thể thử lại.</span>
  <button id="orbita-fallback-basic" type="button">Xem hồ sơ cơ bản</button>
  <details>
    <summary>Chi tiết kỹ thuật</summary>
    <pre id="orbita-fallback-error"></pre>
    <button id="orbita-fallback-copy" type="button">Sao chép lỗi</button>
    <button id="orbita-fallback-retry" type="button">Thử lại</button>
  </details>
</div>
<!-- orbita-fallback-note:end -->`

const htmlPath = resolve(root, 'index.html')
let html = readFileSync(htmlPath, 'utf8')

const replaceBlock = (begin, end, text) => {
  const from = html.indexOf(begin)
  const to = html.indexOf(end)
  if (from >= 0 && to > from) {
    html = html.slice(0, from) + text + html.slice(to + end.length)
    return
  }
  throw new Error(`marker pair not found: ${begin} … ${end}`)
}

// The style block is rebuilt in place; both markers are seeded by this script's
// first run and by the page itself from then on.
const styleBegin = '<style id="orbita-fallback-style">'
const styleEnd = '</style>'
const styleAt = html.indexOf(styleBegin)
if (styleAt >= 0) {
  const styleEndAt = html.indexOf(styleEnd, styleAt) + styleEnd.length
  html = html.slice(0, styleAt) + style + html.slice(styleEndAt)
} else {
  const anchor = '<style id="orbita-no-legacy-loader">'
  const at = html.indexOf(anchor)
  if (at < 0) throw new Error('no style anchor to place the fallback styles next to')
  html = html.slice(0, at) + style + '\n' + html.slice(at)
}

const sectionBegin = '<!-- orbita-fallback:begin -->'
const sectionEnd = '<!-- orbita-fallback:end -->'
if (html.indexOf(sectionBegin) < 0) {
  const anchor = '<div id="root"></div>'
  const at = html.indexOf(anchor)
  if (at < 0) throw new Error('page has no #root to place the fallback after')
  html = html.slice(0, at + anchor.length) + '\n' + section + html.slice(at + anchor.length)
  html = html.replace('</body>', note + '\n</body>')
} else {
  replaceBlock(sectionBegin, sectionEnd, section)

const noteBegin = '<!-- orbita-fallback-note:begin -->'
const noteEnd = '<!-- orbita-fallback-note:end -->'
if (html.includes(noteBegin)) {
  replaceBlock(noteBegin, noteEnd, note)
} else if (html.includes('id="orbita-fallback-note"')) {
  // A page built before the note had markers: cut the old block once.
  const at = html.indexOf('<div id="orbita-fallback-note"')
  const close = html.indexOf('</div>\n</body>', at)
  if (close < 0) throw new Error('cannot find the end of the old failure note')
  html = html.slice(0, at) + note + html.slice(close + '</div>'.length)
} else {
  html = html.replace('</body>', note + '\n</body>')
}
}

writeFileSync(htmlPath, html)
const cards = Object.values(PANELS).length - 1
const links = Object.values(PANELS).flatMap((p) => p.items).filter((i) => i.url).length
console.log(`HX9_FALLBACK_WRITTEN: ${cards} hồ sơ, ${links} liên kết, ${(section.length / 1024).toFixed(1)} kB HTML`)
