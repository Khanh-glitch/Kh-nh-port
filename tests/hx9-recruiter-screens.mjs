import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const content=JSON.parse(readFileSync('assets/immersive/portfolio/cockpit_content.json','utf8'))
const data=readFileSync('assets/immersive/src/portfolioData.js','utf8')
const app=readFileSync('assets/immersive/src/App.js','utf8')
const displays=readFileSync('assets/immersive/src/displays.js','utf8')
const exhibition=readFileSync('assets/immersive/src/exhibition.js','utf8')
const css=readFileSync('assets/immersive/src/cockpit.css','utf8')
const overlay=readFileSync('source/src/ui/Overlay.tsx','utf8')
const realityHud=readFileSync('source/src/ui/RealityHud.tsx','utf8')
const sheets=readFileSync('source/src/reality/Sheets.tsx','utf8')

assert.equal(content.person.name.vi,'LÊ QUỐC KHÁNH')
assert.equal(content.person.name.en,'MEN LEE')
assert.equal(content.person.role.vi,'Game Design · Sản xuất sự kiện')
assert.equal(content.works.length,20)
assert.equal(content.sections.length,6)
assert.equal(content.home_order.length,6)
assert.equal(new Set(content.works.map(w=>w.id)).size,20)
assert(content.person.education.vi.includes('Đã tốt nghiệp'))
assert(!content.person.education.vi.includes('dự kiến theo CV'))
assert(!content.person.education.en.includes('expected per CV'))
const workIds=new Set(content.works.map(w=>w.id))
for(const id of content.home_order)assert(workIds.has(id),'unknown featured work '+id)
for(const section of content.sections)for(const id of section.work_ids)assert(workIds.has(id),'invalid discipline work '+id)
for(const work of content.works)assert(work.title?.vi&&work.role?.vi,'missing source-backed work copy '+work.id)

// The personal profiles live in `social`; the Que Quá Quao account is a project link.
assert.equal(content.social.tiktok,'https://www.tiktok.com/@menisrealforeverbae')
assert.equal(content.works.find(w=>w.id==='que-qua-quao').links.find(l=>l.kind==='profile').url,'https://www.tiktok.com/@quequaquao')
for(const url of [
 'https://www.linkedin.com/in/quockhanh-le/',
 'https://www.facebook.com/menisrealforeverbae',
 'https://www.instagram.com/menisrealforeverbae/',
 'https://www.tiktok.com/@menisrealforeverbae'
])assert(data.includes(url),'owner-supplied profile missing '+url)
assert(data.includes('discord:null'))
assert.equal(content.social.github,'https://github.com/Khanh-glitch')
for(const url of ['https://www.linkedin.com/in/quockhanh-le/','https://www.facebook.com/menisrealforeverbae',
 'https://www.instagram.com/menisrealforeverbae/','https://www.tiktok.com/@menisrealforeverbae','https://github.com/Khanh-glitch'])
 assert(exhibition.includes(url),'personal channel missing from the display kit: '+url)
assert(!exhibition.includes('discord:'))
assert(!exhibition.includes('Chưa xác thực liên kết')&&!exhibition.includes('Link not verified'))
// The island reads MENNIVERSE; protocol constants keep their ORBITA_ prefix.
assert(exhibition.includes('MENNIVERSE'),'island wordmark must be MENNIVERSE')
assert(!/ORBITA(?!_)/.test(exhibition),'stale ORBITA display string in the cockpit')
assert(!exhibition.includes("vi: 'NGUỒN'"),'the provenance stamp must stay deleted')

// The entry UI is physical: no fixed React loading card or duplicate button strip.
assert(app.includes('data-space-painted'))
assert(app.includes("window.addEventListener('orbita-hx9-enter'"))
assert(app.includes("e.code!=='Enter'"))
assert(app.includes('window.__orbitaHx9?.complete!==true'))
assert(app.includes('!gate'))
assert(app.includes('hx9-sr-only'))
for(const stale of ['hx9-status','hx9-actions',"className:'hx9-enter'",'Hành trình đang hình thành','BƯỚC VÀO ORBITA'])
 assert(!app.includes(stale),'screen-space React copy remains: '+stale)

// The six original screen planes are painted CanvasTextures (Triad redesign).
// displays.js is only the adapter for the untouched SpaceScene contract.
for(const member of ['prepare:','attach:','update:','project:','park:','dispose:'])
 assert(displays.includes(member),'display contract member missing: '+member)
assert(displays.includes('createExhibition'))
assert(displays.includes("event.data?.type!=='ORBITA_SPACE_READY'"))
assert(displays.includes('exhibition.setIslandGate'))
assert(!displays.includes('clearRect'),'a second boot-plate painter is back in displays.js')

assert(exhibition.includes('new THREE.CanvasTexture'))
// The visitor explicitly requested the actual previous screen artwork, not a
// scene-native approximation. Lock the restored painters against that version.
const artwork=exhibition.slice(exhibition.indexOf('function rail(p, code, label, accent)'), exhibition.indexOf('function patchScreenMaterial(material, phase, index)'))
// The identity surface's "discipline radar" was redrawn. Its radius was the
// number of works filed under each category, so it drew a capability shape out
// of a filing system, and its centre printed a work count as if it were a score.
// It now plots the published skill set (`content.skills`), where every vertex
// names the works that prove it. Only that block changed; the other five
// painters are byte-identical, which is why this baseline moves by one revision
// and not by a rewrite.
assert.equal(createHash('sha256').update(artwork).digest('hex'), '0a135d75f8d5926c317a56fffb204812ff91e4547fc9a8548c0a9a1576c15044', 'the six restored layouts changed')
assert(exhibition.includes('data-language') && exhibition.includes('data-discipline'), 'accessible controls retained')
assert(exhibition.includes('uTriadPower'),'the CRT power ramp must follow the untouched screen power-up')
assert(exhibition.includes('previous.call(this, shader, renderer)'),
 'the CRT pass must chain onto hx.patchFabrication instead of replacing it')
for(const painter of ['paintIdentity','paintWorks','paintEvidence','paintNav','paintLogo','paintTagline'])
 assert(exhibition.includes(painter),'missing triad painter '+painter)
for(const label of ['HX—9 / 01','HX—9 / 02','HX—9 / 03'])
 assert(exhibition.includes(label),'missing recruiter display mirror '+label)
for(const key of ['ui.d1.vi','ui.d2.vi','ui.d3.vi','ui.a11yEnter'])
 assert(exhibition.includes(key),'a11y screen labels must read the copy model: '+key);
assert(exhibition.includes('KHÁM PHÁ MENNIVERSE')===false,'the launch button no longer carries its own sentence')
assert(exhibition.includes('home_order'))
assert(exhibition.includes('portfolio.sections'))
assert(exhibition.includes('tx(person.education)'))
assert(exhibition.includes('orbita-screen-focus-request'))
assert(exhibition.includes('orbita-hx9-enter'))
assert(exhibition.includes('orbita-exhibition-selection'))
assert(exhibition.includes('hx9TriadIndex'),'UV picking needs the screen index on the real mesh')
assert(!exhibition.includes('matrix3d'),'the removed DOM projection must not come back')
assert(css.includes('TRIAD DISPLAY SYSTEM · 17 NOV'))
assert(css.includes('prefers-reduced-motion'))
assert(css.includes('clip-path:inset(50%)'),'the display mirror must stay visually hidden')
assert(!css.includes('matrix3d'))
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
