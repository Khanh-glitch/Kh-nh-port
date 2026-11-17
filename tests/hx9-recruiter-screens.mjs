import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const content=JSON.parse(readFileSync('assets/immersive/portfolio/cockpit_content.json','utf8'))
const data=readFileSync('assets/immersive/src/portfolioData.js','utf8')
const app=readFileSync('assets/immersive/src/App.js','utf8')
const displays=readFileSync('assets/immersive/src/displays.js','utf8')
const exhibition=readFileSync('assets/immersive/src/exhibition.js','utf8')
const css=readFileSync('assets/immersive/src/cockpit.css','utf8')
const overlay=readFileSync('source/src/ui/Overlay.tsx','utf8')
const realityHud=readFileSync('source/src/ui/RealityHud.tsx','utf8')
const sheets=readFileSync('source/src/reality/Sheets.tsx','utf8')

assert.equal(content.person.name,'LÊ QUỐC KHÁNH')
assert.equal(content.person.role.vi,'Creative Producer · Interactive Creator')
assert.equal(content.works.length,19)
assert.equal(content.sections.length,6)
assert.equal(content.home_order.length,6)
assert.equal(new Set(content.works.map(w=>w.id)).size,19)
assert(content.person.education.vi.includes('2023–2026'))
assert(content.person.education.vi.includes('dự kiến theo CV'))
assert(content.person.education.en.includes('expected per CV'))
const workIds=new Set(content.works.map(w=>w.id))
for(const id of content.home_order)assert(workIds.has(id),'unknown featured work '+id)
for(const section of content.sections)for(const id of section.work_ids)assert(workIds.has(id),'invalid discipline work '+id)
for(const work of content.works)assert(work.title?.vi&&work.role?.vi,'missing source-backed work copy '+work.id)

// Keep the owner's personal profiles distinct from the Que Quá Quao project account.
assert.equal(content.social.tiktok,'https://www.tiktok.com/@quequaquao')
for(const url of [
 'https://www.linkedin.com/in/quockhanh-le/',
 'https://www.facebook.com/menisrealforeverbae',
 'https://www.instagram.com/menisrealforeverbae/',
 'https://www.tiktok.com/@menisrealforeverbae'
])assert(data.includes(url),'owner-supplied profile missing '+url)
assert(data.includes('discord:null'))
assert.equal(content.social.github,'https://github.com/Khanh-glitch')
assert(exhibition.includes("for(const id of ['linkedin','facebook','instagram','tiktok','github'])"))
assert(!exhibition.includes('discord:'))
assert(!exhibition.includes('Chưa xác thực liên kết')&&!exhibition.includes('Link not verified'))
assert(css.includes('grid-template-columns:repeat(5,1fr)'))
assert(!css.includes('.ex-unverified'))

// The entry UI is physical: no fixed React loading card or duplicate button strip.
assert(app.includes('data-space-painted'))
assert(app.includes("window.addEventListener('orbita-hx9-enter'"))
assert(app.includes("e.code!=='Enter'"))
assert(app.includes('window.__orbitaHx9?.complete!==true'))
assert(app.includes('!gate'))
assert(app.includes('hx9-sr-only'))
for(const stale of ['hx9-status','hx9-actions',"className:'hx9-enter'",'Hành trình đang hình thành','BƯỚC VÀO ORBITA'])
 assert(!app.includes(stale),'screen-space React copy remains: '+stale)

// Three original screen planes receive meaningful, content-driven boot plates.
for(const label of ['HỒ SƠ CÁ NHÂN','TÁC PHẨM TIÊU BIỂU','LĨNH VỰC & BẰNG CHỨNG','CHẠM ĐỂ KHỞI HÀNH'])
 assert(displays.includes(label),'missing physical startup screen content: '+label)
assert(displays.includes('portfolio.home_order'))
assert(displays.includes('portfolio.sections'))
assert(displays.includes('journey.ready&&complete'))
assert(displays.includes('new THREE.CanvasTexture'))
for(const label of ['HX—9 / DISPLAY 01','HX—9 / DISPLAY 02','HX—9 / DISPLAY 03'])
 assert(exhibition.includes(label),'missing final display identity '+label)
assert(exhibition.includes('tx(portfolio.person.education)'))
assert(exhibition.includes('ex-screen-acquired'))
assert(exhibition.includes('orbita-screen-focus-request'))
assert(css.includes('RECRUITER TRIAD / 17 NOV'))
assert(css.includes('prefers-reduced-motion'))
for(const stale of ['.hx9-status','.hx9-actions','.hx9-enter'])assert(!css.includes(stale),'obsolete cockpit React HUD CSS remains: '+stale)

// Remove fixed corner branding/keyboard HUD; keep contextual hover and recovery.
assert(!overlay.includes("import { STUDIO }"))
assert(!overlay.includes('STUDIO.name'))
assert(!overlay.includes('quality.toUpperCase'))
assert(!overlay.includes("muted ? 'bật tiếng'"))
assert(overlay.includes('Minimap'))
assert(overlay.includes('role="status" aria-live="polite"'))
assert(realityHud.includes('sr-only'))
assert(!realityHud.includes('absolute inset-0'))
assert(!realityHud.includes('text-4xl'))
assert(sheets.includes('BẢN MINH HỌA · HIGHLIGHT'))

for(const name of ['seat','dashboard','controls','structure','shell','glass'])
 assert(existsSync('assets/immersive/model/'+name+'.glb'),'missing unchanged GLB '+name)
console.log('HX9_RECRUITER_SCREENS_AND_REACT_OVERLAY_CLEANUP_PASS')
