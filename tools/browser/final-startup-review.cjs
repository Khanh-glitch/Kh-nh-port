// Real WebGL regression: default framebuffer must survive GPU warmups exactly.
const {chromium}=require('playwright'),pkg=require('@sparticuz/chromium'),ch=pkg.default||pkg,fs=require('node:fs'),cp=require('node:child_process'),assert=require('node:assert/strict');
(async()=>{
 const out='docs/verification/final-performance/';fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:await ch.executablePath(),args:ch.args.filter(a=>a!=='--disable-web-security'&&!a.includes('autoplay-policy'))});
 const page=await browser.newPage({viewport:{width:1100,height:720}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 try{
 const baseline=cp.execFileSync('git',['show','cb96dff:assets/immersive/src/prepareModel.js'],{encoding:'utf8'});
 const html=fs.readFileSync('dist-pages/assets/immersive/index.html','utf8'),imports=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
 for(const [key,value] of Object.entries(imports))if(value.startsWith('../../'))imports[key]='/'+value.slice(6);
 await page.route('**/baseline-prepare.js',r=>r.fulfill({contentType:'text/javascript',body:baseline}));
 await page.route('**/warmup-review.html',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><body><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import * as THREE from 'three';import {uploadPart} from '/assets/immersive/src/prepareModel.js';import {uploadPart as oldUpload} from '/baseline-prepare.js';
 const renderer=new THREE.WebGLRenderer({preserveDrawingBuffer:true,antialias:true});renderer.setSize(160,120);document.body.appendChild(renderer.domElement);
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,4/3,.1,100);camera.position.z=3;
 scene.add(new THREE.HemisphereLight(0xffffff,0x222222,3));
 const part=new THREE.Group();part.add(new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshPhysicalMaterial({color:0xff2222,roughness:.1,transmission:1,thickness:.5})));part.updateMatrixWorld(true);
 const gl=renderer.getContext(),pixels=()=>{const a=new Uint8Array(160*120*4);gl.readPixels(0,0,160,120,gl.RGBA,gl.UNSIGNED_BYTE,a);return a};
 const run=async(upload)=>{renderer.setRenderTarget(null);renderer.setViewport(0,0,160,120);renderer.setScissorTest(false);renderer.setClearColor(0x123aca,1);renderer.clear();const before=pixels();let changed=0,calls=0;
 const original=renderer.render;renderer.render=function(...args){const result=original.apply(this,args);if(renderer.getRenderTarget()===null){const after=pixels();for(let i=0;i<after.length;i++)if(before[i]!==after[i])changed++;}calls++;return result};
 try{await upload(renderer,scene,camera,part,async()=>{},()=>false)}finally{renderer.render=original}
 const after=pixels();let finalChanged=0;for(let i=0;i<after.length;i++)if(before[i]!==after[i])finalChanged++;
 return {changedDuringRender:changed,finalChanged,calls,targetRestored:renderer.getRenderTarget()===null,viewport:renderer.getViewport(new THREE.Vector4()).toArray(),scissorTest:renderer.getScissorTest(),autoClear:renderer.autoClear};};
 const old=await run(oldUpload),current=await run(uploadPart);
 // Also exercise exception restoration with a pre-existing non-default target.
 const target=new THREE.WebGLRenderTarget(32,24);renderer.setRenderTarget(target);renderer.setViewport(2,3,20,15);renderer.setScissor(1,2,10,11);renderer.setScissorTest(true);renderer.autoClear=false;
 const original=renderer.render;renderer.render=()=>{throw Error('intentional test exception')};let threw=false;try{await uploadPart(renderer,scene,camera,part,async()=>{},()=>false)}catch{threw=true}finally{renderer.render=original}
 const exception={threw,target:renderer.getRenderTarget()===target,viewport:renderer.getViewport(new THREE.Vector4()).toArray(),scissor:renderer.getScissor(new THREE.Vector4()).toArray(),scissorTest:renderer.getScissorTest(),autoClear:renderer.autoClear};
 window.result={old,current,exception};renderer.setRenderTarget(null);target.dispose();renderer.dispose();
 </script>`}));
 await page.goto('http://127.0.0.1:4190/warmup-review.html');await page.waitForFunction(()=>window.result,null,{timeout:60000});
 const warmup=await page.evaluate(()=>window.result);assert.equal(warmup.current.finalChanged,0);assert.equal(warmup.current.changedDuringRender,0);assert.equal(warmup.current.targetRestored,true);assert.deepEqual(warmup.current.viewport,[0,0,160,120]);assert.equal(warmup.exception.threw,true);assert.equal(warmup.exception.target,true);assert.deepEqual(warmup.exception.viewport,[2,3,20,15]);assert.deepEqual(warmup.exception.scissor,[1,2,10,11]);assert.equal(warmup.exception.scissorTest,true);assert.equal(warmup.exception.autoClear,false);
 fs.writeFileSync(out+'warmup.json',JSON.stringify({warmup,errors},null,2)+'\n');assert.equal(errors.length,0);console.log('FINAL_WARMUP_FRAMEBUFFER_PASS',JSON.stringify(warmup));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
