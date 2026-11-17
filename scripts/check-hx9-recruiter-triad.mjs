// Strict HX-9 source, build and model-untouched verification.
// The 3 optical screens remain native DOM projected to original GLB UVs.
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const read=p=>readFileSync(resolve(p),'utf8');
const argv=process.argv;
const built=argv.includes('--built');
const base=built?'dist-pages/assets/immersive/':'assets/immersive/';
const html=read(base+'index.html');
const exhibition=read('assets/immersive/src/exhibition.js');
const css=read('assets/immersive/src/cockpit.css');
const content=JSON.parse(read('assets/immersive/portfolio/cockpit_content.json'));
const data=read('assets/immersive/src/portfolioData.js');
assert.equal(content.person.name,'LÊ QUỐC KHÁNH');
assert.equal(content.works.length,19);
assert.equal(content.sections.length,6);
assert.equal(content.home_order.length,6);
assert.deepEqual(new Set(content.works.map(w=>w.id)).size,19);
const ids=new Set(content.works.map(w=>w.id));
for(const id of content.home_order)assert(ids.has(id),'unknown featured work '+id);
for(const section of content.sections)for(const id of section.work_ids)assert(ids.has(id),'invalid discipline work '+id);
for(const w of content.works)assert(w.title?.vi && w.role?.vi,'missing source-backed title/role '+w.id);
for(const original of ['seat','dashboard','controls','structure','shell','glass'])
 assert(existsSync(resolve('assets/immersive/model/'+original+'.glb')),'missing GLB '+original);
for(const old of ['Lâm Anh Khoa','ORBITA Studio','TicketFlow','Wayfinder AR','Pulse Poll'])
 assert(!exhibition.includes(old),'fabricated identity escaped into cockpit '+old);
assert(!data.includes('tiktok:\'https://www.tiktok.com/@menisrealforeverbae\''),'false override of project channel');
for(const token of ['ex-screen-acquired','ex-capabilities','ex-filters','ex-proof-links','ex-detail-actions','ex-socials','ex-display-id','HX—9 / DISPLAY 01','HX—9 / DISPLAY 02','HX—9 / DISPLAY 03','orbita-screen-focus-request','orbita-exhibition-command','orbita-reading-state'])
 assert(exhibition.includes(token)||css.includes(token),'missing exhibition behavior '+token);
const match=html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
assert(match,'physical HX-9 HTML must contain original import map');
const map=JSON.parse(match[1]).imports;
for(const key of ['ship/exhibition','ship/portfolioData','ship/content','ship/readingView','ship/displays','ship/components/SpaceScene'])
 assert(map[key]?.startsWith('data:text/javascript;base64,'),'missing shipped module '+key);
const embedded=Buffer.from(map['ship/exhibition'].split(',')[1],'base64').toString('utf8');
const embeddedData=Buffer.from(map['ship/portfolioData'].split(',')[1],'base64').toString('utf8');
assert.equal(embedded,exhibition,'ship deployed exhibition is stale');
assert.equal(embeddedData,data,'ship deployed content bindings are stale');
assert(/src\/cockpit\.css\?v=/.test(html),'ship cockpit CSS missing cache busting');
if(built) {
 const root=read('dist-pages/index.html');
 assert(root.includes('orbita-embedded-map'),'island standalone overwritten');
 assert(existsSync(resolve('dist-pages/assets/immersive/src/cockpit.css')));
}
console.log('HX9_TRIAD_SOURCE_AND_STANDALONE_PASS '+(built?'built':'source'));
