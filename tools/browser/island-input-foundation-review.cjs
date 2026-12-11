const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args,'--no-sandbox','--enable-unsafe-swiftshader']});try{
 const page=await b.newPage({viewport:{width:800,height:600}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const html=fs.readFileSync('dist-pages/index.html','utf8'),map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]);const imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 await page.route('**/input-foundation-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>html,body,#root{margin:0;width:100%;height:100%;background:#02070b}</style><div id="root"></div><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import {jsx,jsxs} from 'react/jsx-runtime';import {createRoot} from 'react-dom/client';import {Canvas} from '@react-three/fiber';import {Player} from 'orbita/scene/Player';import {FohStation} from 'orbita/scene/FohStation';import {Hit} from 'orbita/scene/Hit';import {useStore} from 'orbita/store';import {player} from 'orbita/world';
 window.events=[];window.store=useStore;useStore.setState({phase:'playing',paused:false,freeMouse:true,muted:true});
 const live={scene:0,beatOn:false,kick:0,press:[0,0,0,0,0,0]};
 const direction=(x,y,z)=>{player.pos.set(x,y,z);const dx=-1.18-x,dy=1.15-y,dz=12.34-z;player.yaw=Math.atan2(-dx,-dz);player.pitch=Math.asin(dy/Math.hypot(dx,dy,dz))};direction(-1.18,1.7,15);
 createRoot(document.getElementById('root')).render(jsx(Canvas,{camera:{position:[-1.18,1.7,15]},children:jsxs('group',{children:[jsx('ambientLight',{intensity:2}),jsx(Player,{}),jsx(FohStation,{scenes:['NEON','SUNSET','STROBE','AURORA'].map(name=>({name,colors:['#fff','#38bdf8']})),liveState:live,onSelectScene:i=>events.push('cue-'+i),onToggleBeat:()=>events.push('play'),onFire:()=>events.push('fire')}),jsx(Hit,{id:'broad-dossier-overlap',label:'broad dossier',panel:'stage',maxDist:20,size:[8,5,.1],position:[0,1.5,13.8]})]})}));
 </script>`}));
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4189/')+'input-foundation-review.html#skip');
 await page.waitForFunction(()=>store?.getState().hover?.label?.includes('PLAY'),null,{timeout:60000});
 console.log('BEFORE_KEY',await page.evaluate(()=>({state:store.getState(),active:document.activeElement?.outerHTML.slice(0,100)})),errors);
 await page.keyboard.press('e');console.log('AFTER_KEY',await page.evaluate(()=>({panel:store.getState().panel,paused:store.getState().paused,events})),errors);await page.waitForFunction(()=>events.includes('play'));
 assert.equal(await page.evaluate(()=>store.getState().panel),null,'Action+panel must run the actual action, not intercept it with the dossier');
 const before=await page.evaluate(()=>events.length);
 await page.mouse.click(400,300);await page.waitForFunction(n=>events.length>n,before);
 const result={scope:'Real delivered Player + Hit + original FohStation geometry/callbacks; overlapping broad dossier volume. Native keyboard and pointer events, not direct callback invocation.',events:await page.evaluate(()=>events),panel:await page.evaluate(()=>store.getState().panel),errors};
 fs.mkdirSync('docs/verification/experience-foundation',{recursive:true});fs.writeFileSync('docs/verification/experience-foundation/island-input.json',JSON.stringify(result,null,2));assert.deepEqual(errors,[]);console.log('ISLAND_INPUT_FOUNDATION_PASS',JSON.stringify(result));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
