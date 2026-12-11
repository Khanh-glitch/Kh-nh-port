// Real delivered Cinema/Player/architecture. Cross-origin provider FIXTURE:
// certifies trusted click delivery and input return, not Drive decoding/content.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),args:ch.args.filter(a=>a!=='--disable-web-security')});try{
 const p=await b.newPage({viewport:{width:1100,height:750}}),errors=[],out='docs/verification/cinema-provider-input/';fs.mkdirSync(out,{recursive:true});p.on('pageerror',e=>errors.push(String(e)));
 const html=fs.readFileSync('dist-pages/index.html','utf8'),map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]),imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 await p.route('https://drive.google.com/**',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><style>html,body{height:100%;margin:0;background:#143b30;color:white;display:grid;place-items:center}button{font:24px system-ui;padding:25px}</style><button>Play · provider fixture</button><script>document.querySelector('button').onclick=e=>{document.body.innerHTML='<p>Provider received real Play click</p>';parent.postMessage({type:'qa-provider-play',trusted:e.isTrusted},'*')}</script>`}));
 await p.route('**/cinema-provider-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><style>html,body,#root{margin:0;width:100%;height:100%}</style><div id="root"></div><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import {jsx,jsxs} from 'react/jsx-runtime';import {createRoot} from 'react-dom/client';import {Canvas} from '@react-three/fiber';import {Player} from 'orbita/scene/Player';import {Cinema,useSeat,seatSit,seatBlend} from 'orbita/scene/Cinema';import {useStore} from 'orbita/store';import {player,getTargets} from 'orbita/world';window.targets=getTargets;
 window.store=useStore;window.seats=useSeat;window.blend=seatBlend;window.providerClicks=[];window.addEventListener('message',e=>{if(e.origin==='https://drive.google.com'&&e.data?.type==='qa-provider-play')providerClicks.push(e.data)});
 useStore.setState({phase:'playing',paused:false,freeMouse:false,muted:true});
 window.addEventListener('keydown',e=>{if(e.code==='KeyL'){seatSit();document.querySelector('canvas').requestPointerLock()}});
 createRoot(document.getElementById('root')).render(jsx(Canvas,{dpr:.4,gl:{antialias:false},children:jsxs('group',{children:[jsx('ambientLight',{intensity:2}),jsx(Player,{}),jsx(Cinema,{})]})}));
 </script>`}));
 await p.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4189/')+'cinema-provider-review.html#skip');
 console.log('CINEMA_PAGE_LOADED');await p.waitForFunction(()=>window.targets?.().length>10);console.log('CINEMA_MOUNTED');await p.keyboard.press('l');console.log('CINEMA_SIT_KEY');
 await p.waitForFunction(()=>seats.getState().seated&&blend.t>=1&&store.getState().locked,null,{timeout:60000});
 console.log('CINEMA_SEATED');
 const before=await p.evaluate(()=>({locked:!!document.pointerLockElement,free:store.getState().freeMouse,chooser:seats.getState().chooser}));assert(before.locked);assert.equal(before.free,false);
 // Actual production number-key selection, not a direct component callback.
 await p.keyboard.press('1');console.log('CINEMA_FILM_SELECTED');await p.waitForSelector('iframe[data-cinema-provider]');
 await p.waitForFunction(()=>!document.pointerLockElement&&store.getState().freeMouse);
 const active=await p.evaluate(()=>({locked:!!document.pointerLockElement,free:store.getState().freeMouse,paused:store.getState().paused,chooser:seats.getState().chooser}));assert.equal(active.paused,false);assert.equal(active.chooser,false);
 const frame=await(await p.locator('[data-cinema-provider]').elementHandle()).contentFrame();console.log('PROVIDER_FRAME',frame.url(),await frame.locator('body').innerText().catch(()=>''),errors);await frame.getByRole('button',{name:'Play · provider fixture'}).click({timeout:30000});
 await p.waitForFunction(()=>providerClicks.length===1);assert.equal(await p.evaluate(()=>providerClicks[0].trusted),true,'Provider Play requires a trusted native click');
 await p.screenshot({path:out+'provider-play-clicked.png',timeout:60000});
 await p.getByRole('button',{name:'Trở lại',exact:true}).click();await p.waitForFunction(()=>!document.querySelector('[data-cinema-provider]')&&seats.getState().chooser);
 await p.waitForFunction(()=>!!document.pointerLockElement);
 const returned=await p.evaluate(()=>({locked:!!document.pointerLockElement,free:store.getState().freeMouse,paused:store.getState().paused,seated:seats.getState().seated,chooser:seats.getState().chooser}));assert.equal(returned.free,false);assert.equal(returned.paused,false);assert(returned.seated);assert(returned.chooser);
 assert.deepEqual(errors,[]);fs.writeFileSync(out+'browser.json',JSON.stringify({scope:'Actual Cinema/Player/architecture and native keyboard/DOM clicks. Cross-origin provider fixture proves trusted Play receipt and explicit Back restores locked programme. NOT actual Drive playback/permission/decoding certification.',before,active,clicks:await p.evaluate(()=>providerClicks),returned,errors},null,2));console.log('CINEMA_PROVIDER_INPUT_PASS');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
