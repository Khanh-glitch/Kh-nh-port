// Strict source, embedded-build, provenance and original-model invariants.
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const read=p=>readFileSync(resolve(p),'utf8');
const built=process.argv.includes('--built');
const base=built?'dist-pages/assets/immersive/':'assets/immersive/';
const html=read(base+'index.html');
const exhibition=read('assets/immersive/src/exhibition.js');
const displays=read('assets/immersive/src/displays.js');
const app=read('assets/immersive/src/App.js');
const css=read('assets/immersive/src/cockpit.css');
const content=JSON.parse(read('assets/immersive/portfolio/cockpit_content.json'));
const data=read('assets/immersive/src/portfolioData.js');
const overlaySource=read('source/src/ui/Overlay.tsx');
const realitySource=read('source/src/ui/RealityHud.tsx');
const sheets=read('source/src/reality/Sheets.tsx');
const islandContent=read('source/src/content.ts');

// The in-browser copy editor must still describe exactly what ships.
const copySync=execFileSync(process.execPath,['scripts/export-cockpit-copy.mjs','--check'],{encoding:'utf8'});
assert(copySync.includes('HX9_COPY_EDITOR_IN_SYNC'),copySync);
assert.equal(content.person.name.vi,'LÊ QUỐC KHÁNH');
assert.equal(content.person.name.en,'MEN LEE');
assert.equal(content.person.role.vi,'Sản xuất nội dung & trải nghiệm số · UX Creator');
assert.equal(content.person.education.vi,'UEH · Quản trị dịch vụ sự kiện & giải trí · 2023–2026');
assert.equal(content.person.education.en,'UEH · Event & Entertainment Services Management · 2023–2026');
assert.equal(content.works.length,19);
assert(islandContent.includes("title:'Performance Gallery'"),'the live performance exhibit must use its source-backed gallery title');
assert(islandContent.includes("v:'8'")&&islandContent.includes("v:'28'"),'performance photo counts must match the owner-curated 8/28 source');
assert(!islandContent.includes('480+')&&!islandContent.includes('POW RGB')&&!islandContent.includes('Singularity Orb'),'legacy unverified metrics or invented exhibit branding remain in the source');
assert.equal(content.sections.length,6);
assert.equal(content.home_order.length,6);
assert.equal(new Set(content.works.map(w=>w.id)).size,19);
const ids=new Set(content.works.map(w=>w.id));
for(const id of content.home_order)assert(ids.has(id),'unknown featured work '+id);
for(const section of content.sections)for(const id of section.work_ids)assert(ids.has(id),'invalid discipline work '+id);
for(const work of content.works)assert(work.title?.vi&&work.role?.vi,'missing sourced work title/role '+work.id);

// Personal channels and project channels are separate, not mutually overwritten.
assert.equal(content.social.tiktok,'https://www.tiktok.com/@menisrealforeverbae');
assert.equal(content.works.find(w=>w.id==='que-qua-quao').links.find(l=>l.kind==='profile').url,'https://www.tiktok.com/@quequaquao');
for(const url of [
 'https://www.linkedin.com/in/quockhanh-le/',
 'https://www.facebook.com/menisrealforeverbae',
 'https://www.instagram.com/menisrealforeverbae/',
 'https://www.tiktok.com/@menisrealforeverbae'
])assert(data.includes(url),'owner-supplied profile missing '+url);
assert(data.includes('discord:null'));

// The first paint is the real ship; no screen-space React loader/actions.
assert(app.includes('data-space-painted'));
assert(app.includes("window.addEventListener('orbita-hx9-enter'"));
assert(app.includes("e.code!=='Enter'"));
assert(app.includes('window.__orbitaHx9?.complete!==true'));
assert(app.includes('!gate'));
assert(displays.includes('createExhibition'),'displays must be the Triad adapter');
assert(!displays.includes('CanvasTexture'),'displays must not paint a second set of boot plates');
assert(app.includes('hx9-sr-only'));
assert(!app.includes('className:\'hx9-status\''));
assert(!app.includes('className:\'hx9-actions\''));
assert(!app.includes('Hành trình đang hình thành'));
assert(!app.includes('BƯỚC VÀO ORBITA'));
// The six physical screens are CanvasTextures painted by the Triad painters,
// with the CRT/MFD pass chained onto the untouched fabrication shader.
for(const painter of ['paintIdentity','paintWorks','paintEvidence','paintNav'])
 assert(exhibition.includes(painter),'missing triad painter '+painter);
assert(exhibition.includes('new THREE.CanvasTexture'));
assert(exhibition.includes('uTriadPower'));
assert(exhibition.includes('previous.call(this, shader, renderer)'));
for(const key of ['ui.d1.vi','ui.d2.vi','ui.d3.vi','ui.a11yEnter'])
 assert(exhibition.includes(key),'a11y screen labels must read the copy model: '+key);
assert(exhibition.includes('KHÁM PHÁ MENIVERSE')===false,'the launch button no longer carries its own sentence')
assert(exhibition.includes('home_order'));
assert(exhibition.includes('portfolio.sections'));
for(const label of ['HX—9 / 01','HX—9 / 02','HX—9 / 03'])
 assert(exhibition.includes(label),'missing recruiter display '+label);
assert(exhibition.includes('tx(person.education)'));
assert(exhibition.includes('orbita-screen-focus-request'));
assert(exhibition.includes('orbita-hx9-enter'));
assert(!exhibition.includes('matrix3d'));
assert(css.includes('prefers-reduced-motion'));
for(const stale of ['.hx9-status','.hx9-actions','.hx9-enter'])assert(!css.includes(stale),'obsolete cockpit React HUD CSS remains: '+stale);

// No fixed screen-corner brand/keyboard HUD; interactive objects remain in 3D.
assert(!overlaySource.includes("import { STUDIO }"));
assert(!overlaySource.includes('STUDIO.name'));
assert(!overlaySource.includes('quality.toUpperCase'));
assert(!overlaySource.includes("muted ? 'bật tiếng'"));
assert(overlaySource.includes('Minimap'));
assert(realitySource.includes('sr-only'));
assert(!realitySource.includes('absolute inset-0'));
assert(!realitySource.includes('text-4xl'));
assert(sheets.includes('BẢN MINH HỌA · HIGHLIGHT'));

for(const model of ['seat','dashboard','controls','structure','shell','glass'])
 assert(existsSync(resolve('assets/immersive/model',model+'.glb')),'missing original GLB '+model);

const match=html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
assert(match,'physical HX-9 import map missing');
const ship=JSON.parse(match[1]).imports;
const decode=(entry,label)=>{
 assert(entry?.startsWith('data:text/javascript;base64,'),'missing embedded module '+label);
 return Buffer.from(entry.split(',')[1],'base64').toString('utf8');
};
assert.equal(decode(ship['ship/App'],'ship/App'),app,'embedded ship App is stale');
assert.equal(decode(ship['ship/displays'],'ship/displays'),displays,'embedded boot screens are stale');
assert.equal(decode(ship['ship/portfolioData'],'ship/portfolioData'),data,'embedded portfolio bindings are stale');
assert.equal(decode(ship['ship/exhibition'],'ship/exhibition'),exhibition,'embedded final display content is stale');
assert.equal(decode(ship['ship/content'],'ship/content'),'export default '+JSON.stringify(content)+';','embedded cockpit data is stale');
assert(/src\/cockpit\.css\?v=/.test(html),'ship cockpit CSS cache key missing');
assert(html.includes('id="orbita-space-first-hud"'),'real first-paint visibility gate missing');
assert(html.includes('.hx9-sr-only'),'screen-reader-only status style missing');
assert(!html.includes('.hx9-status')&&!html.includes('.hx9-actions')&&!html.includes('.hx9-enter'),
 'stale React status/action overlay styles remain in standalone ship');

if(built){
 const root=read('dist-pages/index.html');
 assert(root.includes('orbita-embedded-map'),'root island standalone map missing');
 const rootMatch=root.match(/<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/);
 assert(rootMatch,'root island module map missing');
 const rootMap=JSON.parse(rootMatch[1]);
 const overlay=decode(rootMap['orbita/ui/Overlay'],'orbita/ui/Overlay');
 const rootContent=decode(rootMap['orbita/content'],'orbita/content');
 assert(rootContent.includes('Performance Gallery')&&!rootContent.includes('480+')&&!rootContent.includes('POW RGB')&&!rootContent.includes('Singularity Orb'),
  'stale performance-gimmick copy is still embedded in the root standalone');
 const reality=decode(rootMap['orbita/ui/RealityHud'],'orbita/ui/RealityHud');
 assert(!overlay.includes('STUDIO.name')&&!overlay.includes('quality.toUpperCase'),
  'fixed React corner branding or keyboard HUD is still deployed');
 assert(reality.includes('sr-only')&&!reality.includes('absolute inset-0'),
  'music experience still deploys a screen-space React HUD');
 assert(existsSync(resolve('dist-pages/assets/immersive/src/cockpit.css')));
 const builtShip=read('dist-pages/assets/immersive/index.html');
 assert(!builtShip.includes('.hx9-status')&&!builtShip.includes('.hx9-actions'),
  'built ship still contains the old React loader/action CSS');
}
console.log('HX9_SOURCE_PROVENANCE_STANDALONE_AND_MODEL_INVARIANTS_PASS '+(built?'built':'source'));
