// Actual Player/Products navigation. Remote destination contents are not certified.
const{chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args.filter(a=>a!=='--disable-web-security'),'--no-sandbox','--enable-unsafe-swiftshader']});try{
 const p=await b.newPage({viewport:{width:1000,height:700}}),errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const html=fs.readFileSync('dist-pages/index.html','utf8'),map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]),imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 await p.context().route('https://mathpath.mencan308.workers.dev/**',r=>r.fulfill({contentType:'text/html',body:'<title>Navigation destination fixture</title><p>External navigation target reached</p>'}));
 await p.route('**/product-input-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>html,body,#root{width:100%;height:100%;margin:0}</style><div id="root"></div><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import {jsx,jsxs} from 'react/jsx-runtime';import {createRoot} from 'react-dom/client';import {Canvas} from '@react-three/fiber';import {Products} from 'orbita/scene/Products';import {Player} from 'orbita/scene/Player';import {useStore} from 'orbita/store';import {getTargets,getInteractive,player} from 'orbita/world';import * as THREE from 'three';
 window.store=useStore;useStore.setState({phase:'playing',paused:false,freeMouse:true,muted:true});
 window.aim=()=>{const o=getTargets().find(o=>getInteractive(o)?.id==='product-3');if(!o)return false;o.updateWorldMatrix(true,false);const c=o.getWorldPosition(new THREE.Vector3()),n=new THREE.Vector3(0,0,1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));player.pos.copy(c).addScaledVector(n,4);const d=c.sub(player.pos).normalize();player.yaw=Math.atan2(-d.x,-d.z);player.pitch=Math.asin(d.y);return true};
 createRoot(document.getElementById('root')).render(jsx(Canvas,{children:jsxs('group',{children:[jsx('ambientLight',{intensity:2}),jsx(Player,{}),jsx(Products,{})]})}));
 </script>`}));
 await p.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4189/')+'product-input-review.html#skip');
 await p.waitForFunction(()=>window.aim?.(),null,{timeout:60000});
 assert.equal(await p.locator('iframe').count(),0,'No game loads before selection');
 await p.waitForFunction(()=>store.getState().hover?.label?.includes('MathPath'),null,{timeout:30000});
 const outcomes=[];
 for(const via of ['keyboard','pointer']){
  const next=p.context().waitForEvent('page');
  if(via==='keyboard')await p.keyboard.press('e');else await p.mouse.click(500,350);
  const tab=await next;await tab.waitForLoadState('domcontentloaded');
  assert.equal(tab.url(),'https://mathpath.mencan308.workers.dev/');
  assert.equal(await tab.evaluate(()=>window.opener),null,'External tab must have no opener');
  assert.equal(await p.locator('iframe').count(),0,'MathPath must never mount its failing iframe');
  assert.equal(await p.evaluate(()=>store.getState().liveApp),null,'Do not enter another app input lifecycle');
  outcomes.push({via,url:tab.url(),opener:null,iframes:0,liveApp:null});await tab.close();await p.bringToFront();
 }
 const result={scope:'Actual delivered Player + Products; native keyboard and pointer navigate only MathPath externally. Destination intercepted for network-independent URL/opener checks, not MathPath content certification.',outcomes,errors};
 fs.mkdirSync('docs/verification/mathpath-external',{recursive:true});fs.writeFileSync('docs/verification/mathpath-external/browser.json',JSON.stringify(result,null,2));assert.deepEqual(errors,[]);console.log('MATHPATH_EXTERNAL_NAVIGATION_PASS');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
