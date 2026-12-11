// Actual delivered LedVideo and show store; simulated YT API only. This verifies
// our start/reveal/retry timing, NOT YouTube availability, decode or permissions.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),args:ch.args.filter(a=>a!=='--disable-web-security')});try{
 const p=await browser.newPage({viewport:{width:1000,height:750}}),errors=[],out='docs/verification/foh-immediate-footage/';fs.mkdirSync(out,{recursive:true});p.on('pageerror',e=>{errors.push(String(e));console.error('PAGE_ERROR',String(e))});
 const html=fs.readFileSync('dist-pages/index.html','utf8'),map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]),imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 await p.route('**/foh-immediate-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>html,body,#root{margin:0;width:100%;height:100%;background:#081422}button{position:fixed;z-index:10;top:0}</style><div id="root"></div><button>Choose event footage</button><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import {jsx} from 'react/jsx-runtime';import {createRoot} from 'react-dom/client';import {useRef} from 'react';import {Canvas} from '@react-three/fiber';import {LedVideo} from 'orbita/stage/ShowSystem';import {useShow,showElapsed} from 'orbita/stage/showState';import {SHOWS} from 'orbita/stage/shows';import {useStore} from 'orbita/store';
 window.show=useShow;window.elapsed=showElapsed;window.mode='audible';window.calls=[];window.instances=[];
 window.YT={Player:class{constructor(el,opts){this.opts=opts;this.muted=false;instances.push(this);const f=document.createElement('iframe');f.title='YT API timing fixture';el.replaceWith(f);this.frame=f;calls.push({type:'construct',at:performance.now()});setTimeout(()=>opts.events.onReady({target:this}),20)}
 mute(){this.muted=true;calls.push({type:'mute',at:performance.now()})}unMute(){this.muted=false}setVolume(){}playVideo(){calls.push({type:'play',muted:this.muted,at:performance.now()});if(mode==='audible'||this.muted)this.opts.events.onStateChange({data:1});else if(mode==='blocked')this.opts.events.onAutoplayBlocked({target:this})}pauseVideo(){}destroy(){this.frame.remove();calls.push({type:'destroy',at:performance.now()})}}
 };
 useStore.setState({muted:false});function Rig(){const g=useRef();return jsx('group',{ref:g,children:jsx(LedVideo,{stageGroup:g})})}
 createRoot(document.getElementById('root')).render(jsx(Canvas,{dpr:.4,gl:{antialias:false},camera:{position:[0,4,14],fov:55},children:jsx(Rig,{})}));
 document.querySelector('button').onclick=()=>{window.selected=performance.now();useShow.getState().select(SHOWS[0].id)};window.ready=true;
 </script>`}));
 await p.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4190/')+'foh-immediate-review.html');await p.waitForSelector('[data-foh-footage]',{state:'attached'});
 const samples=[];
 for(const mode of ['audible','blocked','legacy']){
  await p.evaluate(mode=>{show.getState().select(null);show.getState().setVideoMuted(false);window.mode=mode;calls.length=0},mode);await p.waitForTimeout(100);
  await p.getByRole('button',{name:'Choose event footage'}).click();await p.waitForFunction(()=>show.getState().video==='playing'&&document.querySelector('[data-foh-footage]').style.visibility==='visible',null,{timeout:10000});
  const sample=await p.evaluate(mode=>({mode,elapsed:elapsed(),muted:show.getState().videoMuted,opacity:document.querySelector('[data-foh-footage]').style.opacity,calls:calls.map(c=>({...c,afterSelectMs:c.at-selected}))}),mode);samples.push(sample);
  assert.equal(sample.opacity,'1');assert.equal(sample.muted,mode!=='audible');assert(sample.elapsed<2.6,'No artificial 2.6 second reveal gate');
  const plays=sample.calls.filter(c=>c.type==='play');assert(plays[0].afterSelectMs<1000,'Attempt playback immediately after provider ready');if(mode==='blocked')assert(plays.find(c=>c.muted).afterSelectMs<1000,'Blocked event triggers immediate muted retry');if(mode==='legacy')assert(plays.find(c=>c.muted).afterSelectMs<2300,'Legacy retry is bounded at 1500ms, not25sec');
 }
 // An outstanding legacy retry must not play a destroyed/stale selection.
 await p.evaluate(()=>{show.getState().select(null);show.getState().setVideoMuted(false);mode='legacy';calls.length=0});await p.waitForTimeout(100);await p.getByRole('button',{name:'Choose event footage'}).click();await p.waitForFunction(()=>calls.some(c=>c.type==='play'));await p.evaluate(()=>show.getState().select(null));await p.waitForTimeout(1800);assert.equal(await p.evaluate(()=>calls.filter(c=>c.type==='play').length),1);
 assert.deepEqual(errors,[]);fs.writeFileSync(out+'browser.json',JSON.stringify({scope:'Delivered LedVideo with simulated YT API: audible immediate start/reveal, autoplay-blocked event retry, legacy ready-time retry, cleanup. Not real YouTube playback certification.',samples,staleRetryCancelled:true,errors},null,2));console.log('FOH_IMMEDIATE_FOOTAGE_PASS',JSON.stringify(samples));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
