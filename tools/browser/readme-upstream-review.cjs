// Actual shipped reader modules, CSS and original source images. Component-level,
// followed separately by a real cockpit test; no replacement README/translation fixtures.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),args:ch.args.filter(a=>a!=='--disable-web-security')});try{
const p=await b.newPage({viewport:{width:1000,height:820}}),errors=[],out='docs/verification/readme-upstream/';fs.mkdirSync(out,{recursive:true});p.on('pageerror',e=>errors.push(String(e)));
await p.route('**/readme-upstream-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/assets/immersive/src/spatial-deck.css"><link rel="stylesheet" href="/assets/immersive/src/editorial-instruments.css"><style>body{margin:0;background:#030b12}#reader{left:30px;top:20px;width:672px;height:760px;font-family:'Be Vietnam Pro',sans-serif}@font-face{font-family:'Be Vietnam Pro';src:url('/assets/immersive/fonts/BeVietnamPro-Regular.ttf')}</style><main id="reader" class="hx9-spatial-panel sd-screen-3"></main><script type="module">
import {mountEditorialReadme} from '/assets/immersive/src/editorial-instruments.js';import {mountReadme} from '/assets/immersive/src/readme-reader.js';import {setLocale} from '/assets/immersive/src/deck-locale.js';import {RIPPLE_RETIRED_PATHS} from '/assets/immersive/src/readme-link-policy.js';
window.show=(key,lang)=>{setLocale(lang);mountEditorialReadme(document.getElementById('reader'),{id:key==='heroes'?'heroes-assemble':key==='ragnarok'?'ragnarok-the-last-island':key,name:key.toUpperCase(),readme:key,showcase:'https://github.com/Khanh-glitch/'+({heroes:'HEROES-ASSEMBLE-SHOWCASE',ragnarok:'RAGNAROK-THE-LAST-ISLAND',ripple:'RIPPLE',apex:'APEX-CHAOS-SHOWCASE'})[key]},()=>{});};
window.repairProbe=()=>{const root=document.createElement('div');mountReadme(root,{tree:RIPPLE_RETIRED_PATHS.map(path=>({t:'a',href:'https://github.com/Khanh-glitch/RIPPLE/blob/main/'+path,children:[path]}))});return Array.from(root.querySelectorAll('a'),a=>({href:a.href,rel:a.rel,target:a.target}));};window.ready=true;
</script>`}));
await p.goto('http://127.0.0.1:4190/readme-upstream-review.html');await p.waitForFunction(()=>window.ready);
const records=[];
for(const key of ['ripple','heroes','ragnarok','apex'])for(const lang of ['vi','en']){
await p.evaluate(({key,lang})=>show(key,lang),{key,lang});await p.waitForSelector('.ed-continuous-readme');
await p.waitForFunction(()=>{const i=document.querySelector('.ed-continuous-readme img');return i?.complete&&i.naturalWidth>0});
const state=await p.evaluate(()=>{const a=document.querySelector('.ed-continuous-readme'),body=document.querySelector('.ed-read-body');return {text:a.innerText,alt:a.querySelector('img')?.alt,images:a.querySelectorAll('img').length,pictures:a.querySelectorAll('picture').length,tables:a.querySelectorAll('table').length,details:a.querySelectorAll('details').length,scrollWidth:body.scrollWidth,clientWidth:body.clientWidth,portraitWidths:Array.from(a.querySelectorAll('img[style*="67px"]'),i=>i.getBoundingClientRect().width)}});
assert(state.scrollWidth<=state.clientWidth+1,'Reader must not overflow horizontally: '+key+'/'+lang);
if(key==='ripple'){assert(state.text.includes(lang==='vi'?'20 hồ · 60 sao':'20 ponds · 60 stars'));assert.equal(state.details,4);assert.equal(state.pictures,16);}
if(key==='heroes'){assert(state.text.includes(lang==='vi'?'69 ĐẤU SĨ':'69 FIGHTERS'));assert(state.portraitWidths.length>=60);assert(state.portraitWidths.every(w=>w===67));}
if(key==='ragnarok')assert(state.text.includes(lang==='vi'?'81 địa điểm được thiết kế riêng':'81 authored places'));
if(key==='apex')assert(state.text.includes(lang==='vi'?'Ba lựa chọn game đặt trước bạn':'Three choices the game puts in front of you'));
await p.locator('#reader').screenshot({path:out+key+'-'+lang+'.png'});
if(lang==='vi'&&key==='ripple'){
 const summary=p.locator('summary').first();await summary.scrollIntoViewIfNeeded();await summary.click();assert(await summary.evaluate(n=>n.parentElement.open));
 await p.locator('#reader').screenshot({path:out+'ripple-vi-toybox.png'});
}
records.push({key,lang,...state,text:state.text.slice(0,650)});
}
const repaired=await p.evaluate(()=>repairProbe());assert.equal(repaired.length,6);assert(repaired.every(a=>a.href==='https://github.com/Khanh-glitch/RIPPLE'&&a.rel==='noopener noreferrer'&&a.target==='_blank'));
await p.setViewportSize({width:390,height:844});await p.locator('#reader').evaluate(n=>Object.assign(n.style,{left:'0',top:'0',width:'390px',height:'820px'}));await p.evaluate(()=>show('ripple','vi'));await p.waitForSelector('.ed-continuous-readme');await p.waitForFunction(()=>document.querySelector('.ed-continuous-readme picture img')?.complete);
const mobile=await p.locator('.ed-read-body').evaluate(n=>({clientWidth:n.clientWidth,scrollWidth:n.scrollWidth,source:document.querySelector('.ed-continuous-readme picture img').currentSrc}));assert(mobile.scrollWidth<=mobile.clientWidth+1);await p.locator('#reader').screenshot({path:out+'ripple-vi-mobile.png'});
assert.deepEqual(errors,[]);fs.writeFileSync(out+'browser.json',JSON.stringify({scope:'Actual mounted editorial reader/CSS and original media; EN and VIE current content, dimensions, native details, safe old-link repair and mobile picture. Not a full-island or pixel-identical GitHub-theme certification. External shields.io badges remain upstream URLs and availability is not certified.',records,repaired,mobile,errors},null,2));console.log('README_UPSTREAM_BROWSER_PASS',records.length,'localized reader views');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
