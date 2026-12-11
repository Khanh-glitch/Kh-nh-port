import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {EDITING_TRAILERS,driveFilmUrl} from '../assets/immersive/src/editing-program.js';
import {makeCatalog,opening,projectStage} from '../assets/immersive/src/recruiter-catalog.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=JSON.parse(read('assets/immersive/portfolio/cockpit_content.json'));
const list=makeCatalog(source),w=id=>list.find(x=>x.id===id);
assert.deepEqual(new Set(list.map(x=>x.id)),new Set([...source.works.map(x=>x.id),'heroes-assemble','ripple','heroes-assemble-cinematic','scammaze-cinematic','bigbass-splash-ads','thanh-am-cua-hoa-binh']));
assert.equal(list.length,26);
const open=s=>opening(list,new URLSearchParams(s));
assert.equal(open(''),'que-qua-quao');assert.equal(open('for=vng'),'ripple');assert.equal(open('for=video'),'que-qua-quao');
assert.equal(open('for=short'),'ripple');assert.equal(open('for=cinematic'),'heroes-assemble-cinematic');
assert.equal(open('for=vng&project=mathpath'),'mathpath');
assert.equal(w('heroes-assemble').kind,'video');assert.equal(w('ragnarok-the-last-island').kind,'video');
assert.equal(w('ripple').kind,'play');assert.equal(w('apex-chaos').kind,'play');
assert.equal(projectStage(w('eventflow')).action,'','text-only projects must not present an empty media action');
assert.equal(projectStage(w('live-performance')).tag,'ẢNH DỰ ÁN');
assert.equal(projectStage(w('apex-chaos')).action,'Chơi thử ngay →','public route remains unchanged unless explicit release configuration enables the verified duel');
const releaseApex=makeCatalog(source,{apexDuel:true}).find(x=>x.id==='apex-chaos');
assert.equal(releaseApex.target,'https://apex-chaos.pages.dev/?play=portfolio-duel');
assert.equal(projectStage(releaseApex).action,'Start · Newbot vs Hunter');
assert.equal(w('ripple').image,'deck-ripple.webp','center keeps the native playable poster');
assert.equal(w('ripple').cover,'deck-ripple-readme-cover.webp');
const rippleCover=readFileSync(new URL('../assets/immersive/portfolio/'+w('ripple').cover,import.meta.url));
assert.equal(createHash('sha256').update(rippleCover).digest('hex'),'781b86865edd002a2d681fcbed79d7e93453e760d09bb543b282932b7bfa5196','use original public README cover, not a reconstructed or cropped asset');
const bezelUI=read('assets/immersive/src/recruiter-ui.js'), exhibit=read('assets/immersive/src/exhibition.js');
assert.ok(bezelUI.includes('[[2,\'trái\'],[0,\'giữa\'],[3,\'phải\']]'));
assert.ok(bezelUI.includes("open('archive',key)"));
assert.ok(exhibit.includes('bezelKeys=new Map([[2,[.069,.094,.021]],[0,[.18,.134,.0245]],[3,[.069,.094,.021]]])'));
const privateOrigin=/https?:\/\/(?:www\.)?github\.com\/Khanh-glitch\/(?:APEX-CHAOS|Heroes-Assemble|Soul-of-Hero)(?=$|[/?#'"&<>\s])/i;
// The public RAGNAROK README now links this live build; anonymous fetch
// returned its actual title/menu. Permit it ONLY in the phone app registry,
// not in the old cockpit play route or any private GitHub source link.
const oldRPG=/https?:\/\/khanh-glitch\.github\.io\/Soul-of-Hero\//i;
const currentRPG=/https?:\/\/soul-of-hero\.vercel\.app/i;
const phoneMap=JSON.parse(read('index.html').match(/<script id="orbita-embedded-map" type="application\/json">([^<]+)/)[1]);
const allowedPhone=Buffer.from(phoneMap['orbita/scene/Products'].split(',')[1],'base64').toString('utf8');
for(const n of ['index.html','source/public/quick/index.html','assets/immersive/index.html','assets/immersive/portfolio/cockpit_content.json','assets/immersive/src/cockpit-public-content.js','assets/immersive/portfolio/deck/readme-heroes.json','assets/immersive/portfolio/deck/readme-apex.json','assets/immersive/portfolio/deck/readme-ragnarok.json']){
 const text=read(n);
 for(const v of [text,...Array.from(text.matchAll(/data:text\/javascript;base64,([A-Za-z0-9+/=]+)/g),x=>Buffer.from(x[1],'base64').toString('utf8'))]){
  assert.equal(privateOrigin.test(v),false,n);assert.equal(oldRPG.test(v),false,n);
  if(currentRPG.test(v))assert.equal(v,allowedPhone,'Revalidated live RPG build is only authorized on the original phone glass: '+n);
 }
}
assert.equal(w('heroes-assemble').clip,'heroes-gameplay-v2.mp4');
for(const file of [w('heroes-assemble').clip,w('heroes-assemble').image,w('ragnarok-the-last-island').clip,w('ragnarok-the-last-island').image,'deck-heroes-cinematic.mp4','deck-ripple-30s.mp4']){
 const asset=statSync(new URL('../assets/immersive/portfolio/'+file,import.meta.url));
 assert.ok(asset.size>0 && asset.size<25*1024*1024,file);
}
assert.ok(read('assets/immersive/index.html').includes('./src/exhibition.js?deck=1210'));
const readingImport=read('assets/immersive/index.html').match(/"ship\/readingView":"data:text\/javascript;base64,([A-Za-z0-9+/=]+)"/);
assert.ok(readingImport,'active cockpit requires its standalone reading-camera import');
assert.equal(Buffer.from(readingImport[1],'base64').toString('utf8').replace(/\r\n/g,'\n'),read('assets/immersive/src/readingView.js').replace(/\r\n/g,'\n'),'standalone reading camera must ship the current runtime, not stale inline bytes');
assert.ok(read('assets/immersive/index.html').includes('./src/cockpit-public-content.js'));
const editingQuery=new URLSearchParams('for=editing&lang=en');
const editors=makeCatalog(source,{},editingQuery);
assert.equal(editors.length,26,'all audience modes expose the complete interleaved catalogue');
assert.deepEqual(editors.slice(0,2).map(x=>x.id),['heroes-assemble-cinematic','scammaze-cinematic']);
assert.equal(opening(editors,editingQuery),'heroes-assemble-cinematic');
assert.equal(opening(editors,new URLSearchParams('for=editing&project=scammaze-cinematic')),'scammaze-cinematic');
for(const [i,work] of editors.slice(0,2).entries()){
 const film=EDITING_TRAILERS[i];
 assert.equal(work.kind,'trailer');
 assert.equal(work.source,driveFilmUrl(film.driveId));
 assert.equal(work.editing.preview,driveFilmUrl(film.driveId,'preview'));
 assert.equal(work.clip,undefined,'public entry may not ship or point to the local master');
 assert.equal(work.editing.other,EDITING_TRAILERS[1-i].project+'-cinematic');
 assert.ok(statSync('assets/immersive/portfolio/'+film.poster).size<160000);
}
const publicIndex=read('index.html');
const map=JSON.parse(publicIndex.match(/<script id="orbita-embedded-map" type="application\/json">([^<]+)/)[1]);
const standalone=map['orbita/scene/cinema/editing-program'];
assert.equal(Buffer.from(standalone.split(',')[1],'base64').toString('utf8'),read('assets/immersive/src/editing-program.js'));
assert.doesNotMatch(read('assets/immersive/src/editing-program.js'),/127\.0\.0\.1|\/__review\/media\//);
assert.match(read('assets/immersive/src/recruiter-ui.js'),/if\(!v\.videoWidth\)fallback\(\)/);
console.log('MENNIVERSE_RECRUITER_DECK_PASS 26 projects; entry presets; no original source links or protected RPG play links');
