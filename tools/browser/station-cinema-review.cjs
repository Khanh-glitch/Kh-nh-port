// Real delivered Station + island geometry + Cinema. Isolates these structures
// from the entry sequence; Drive is a protocol fixture, not an access test.
const {chromium:p}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
const {readFileSync}=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await p.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await b.newPage({viewport:{width:1024,height:720}}),errors=[];page.on('pageerror',e=>{errors.push(String(e));console.log('PAGE_ERROR',String(e))});
 const html=readFileSync('dist-pages/index.html','utf8'),map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]);
 const imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 await page.route('https://drive.google.com/**',r=>r.fulfill({contentType:'text/html',body:'<body style="background:#111;color:white"><button>Drive player protocol fixture</button>'}));
 await page.route('**/station-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>html,body,#root{margin:0;width:100%;height:100%;background:#02070b}</style><div id="root"></div><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import {jsx,jsxs} from 'react/jsx-runtime';import {Suspense,useEffect} from 'react';import {createRoot} from 'react-dom/client';import {Canvas,useThree} from '@react-three/fiber';import * as THREE from 'three';
 import {EditorialDossier} from 'orbita/scene/EditorialDossier';import {Platform} from 'orbita/scene/Platform';import {Station} from 'orbita/scene/Station';import {Cinema,seatSit,useSeat,PROJECT_FILMS} from 'orbita/scene/Cinema';import {EXHIBITS} from 'orbita/layout';import {useStore} from 'orbita/store';import {getTargets,getInteractive} from 'orbita/world';
 useStore.setState({phase:'playing',muted:true});
 function Probe(){const {scene,camera,gl}=useThree();useEffect(()=>{window.store=useStore;window.scene=scene;window.camera=camera;window.gl=gl;camera.lookAt(0,1.48,0);window.reviewReady=true;window.pose=(position,target)=>{camera.position.set(...position);camera.lookAt(...target);camera.updateMatrixWorld()};window.inspectText=()=>{const out=[];scene.traverse(o=>{if(o.name==='station-panel-copy'&&o.textRenderInfo){const b=o.textRenderInfo.blockBounds;out.push({text:o.text,width:b[2]-b[0],height:b[3]-b[1],limitW:o.userData.panelWidth,limitH:o.userData.panelHeight})}});return out};window.pickFilm=i=>{seatSit(5);window.dispatchEvent(new CustomEvent('orbita-seat-pick',{detail:i}))};window.cinemaPose=()=>{const e=EXHIBITS.cinema,c=Math.cos(e.rotY),s=Math.sin(e.rotY);const p=(x,y,z)=>[e.x+x*c+z*s,y,e.z-x*s+z*c];window.pose(p(0,2.5,4),p(0,2.95,-5.8))};window.action=id=>{const o=getTargets().find(o=>getInteractive(o)?.id===id);getInteractive(o)?.onClick?.({object:o})}},[]);return null}
 createRoot(document.getElementById('root')).render(jsx(Canvas,{camera:{position:[0,3.4,4.5],fov:55,near:.05,far:300},children:jsxs(Suspense,{fallback:null,children:[jsx('ambientLight',{intensity:1.8}),jsx('directionalLight',{position:[8,20,10],intensity:3}),jsxs('group',{name:'menniverse-island-source',children:[${process.env.CINEMA_ONLY?'':'jsx(Platform,{}),jsx(Station,{}),'}jsx(Cinema,{})]}),jsx(EditorialDossier,{}),jsx(Probe,{})]})}));
 </script>`}));
 const base=process.env.ORBITA_TEST_URL||'http://127.0.0.1:4183/';await page.goto(base+'station-review.html?stationQA=1');
 await page.waitForFunction(()=>window.reviewReady,null,{timeout:120000});
 if(!process.env.CINEMA_ONLY){
 await page.waitForFunction(()=>window.reviewReady&&window.__orbitaMiniature?.meshes>100,null,{timeout:120000});
 await page.waitForFunction(()=>{const a=window.inspectText();return a.length>=20&&a.every(t=>t.width<=t.limitW*1.01&&t.height<=t.limitH*1.01)},null,{timeout:60000});
 const mini=await page.evaluate(()=>window.__orbitaMiniature);assert.equal(mini.sharedGeometry,true);assert.equal(mini.sharedMaterials,true);assert.equal(mini.recursive,false);console.log('MINIATURE',JSON.stringify(mini));console.log('FITTED_STATION_TEXT',JSON.stringify(await page.evaluate(()=>window.inspectText())));
 await page.screenshot({path:'.cache/station-miniature-review.png',timeout:120000});
 await page.evaluate(()=>window.pose([0,4.9,2.8],[0,1.45,0]));await page.waitForTimeout(1200);await page.screenshot({path:'.cache/station-miniature-top.png',timeout:120000});
 }
 if(process.env.STATION_ONLY){await page.evaluate(()=>window.store.getState().openPanel('cinema'));await page.waitForFunction(()=>window.scene.getObjectByName('editorial-dossier'));await page.waitForFunction(()=>{const t=window.inspectText();return t.length>40&&t.every(t=>t.width<=t.limitW*1.01&&t.height<=t.limitH*1.01)},null,{timeout:60000});await page.screenshot({path:'.cache/context-editorial-dossier.png',timeout:120000});assert.deepEqual(errors,[]);console.log('STATION_EDITORIAL_REVIEW_PASS: bounded text, shared stage-style glass and editorial dossier, source miniature without outer belt');return;}
 await page.evaluate(()=>window.cinemaPose());await page.waitForTimeout(800);
 // Drive selection exposes the actual provider control, with no intermediary.
 await page.evaluate(()=>window.pickFilm(0));
 await page.waitForFunction(()=>document.querySelector('iframe')?.src.includes('/preview'),null,{timeout:30000});
 assert.equal(await page.locator('.cinema-click-to-play').count(),0);
 await page.frameLocator('iframe').getByRole('button',{name:'Drive player protocol fixture'}).click();
 assert.equal(await page.locator('iframe').count(),1);
 await page.screenshot({path:'.cache/cinema-provider-play.png',timeout:120000});
 await page.evaluate(()=>window.action('cinema-programme'));await page.waitForFunction(()=>!document.querySelector('iframe'));
 // A native choice must use the same action, and cannot start on selection.
 await page.evaluate(()=>window.pickFilm(2));await page.locator('.cinema-click-to-play').waitFor({state:'visible'});
 const play=await page.locator('.cinema-click-to-play').textContent();assert.match(play,/CLICK TO PLAY/);await page.locator('.cinema-click-to-play').click();
 await page.waitForFunction(()=>!document.querySelector('.cinema-click-to-play'),null,{timeout:30000,polling:100});
 await page.waitForTimeout(1500);assert.deepEqual(errors,[]);console.log(process.env.CINEMA_ONLY?'CINEMA_PLAY_ACTION_PASS: direct provider Play for Drive, explicit Play for native':'STATION_CINEMA_REVIEW_PASS: original shared miniature, bounded text, direct provider Play for Drive, explicit Play for native');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
