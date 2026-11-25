import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
// No browser globals or timers: the same generated module ships to the host.
const code=readFileSync('assets/immersive/src/lite-viewport.js','utf8')
const {createTextureViewport}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const calls=[],ctx={save(){},restore(){},setTransform(){},clearRect(){},beginPath(){},rect(){},clip(){},translate(x,y){calls.push(['translate',x,y])}}
const canvas={width:400,height:200,getContext:()=>ctx},visibility=[],events=[]
const sections=['hero','music','event'].map((id,i)=>({id,height:300,paint(_c,y){calls.push(['paint',id,y])},visibility(v){visibility.push([id,v])},pointer(type,x,y){events.push([id,type,x,y]);return type==='down'&&id==='hero'&&x<40}}))
const view=createTextureViewport(canvas,sections,true)
view.paint();assert.deepEqual(visibility,[['hero',true]])
assert.equal(view.down(20,100),true);view.move(20,40);view.up(20,40)
assert.equal(view.getState().scroll,0);assert.deepEqual(events.slice(0,3).map(e=>e[1]),['down','move','up'])
view.down(100,150);view.move(100,50);view.up(100,50);assert.equal(view.getState().scroll,100);assert.equal(events.at(-1)[1],'cancel')
view.wheel(150);view.paint();assert.equal(view.getState().scroll,250);assert(visibility.some(([s,v])=>s==='music'&&v))
assert.equal(view.go('music',50,true),true);assert.equal(view.getState().scroll,350);assert.equal(view.go('music',999,true),true);assert.equal(view.getState().scroll,400);
assert.equal(view.go('event'),true);assert.equal(view.getState().scroll,600);view.paint();assert(visibility.some(([s,v])=>s==='hero'&&!v));assert(visibility.some(([s,v])=>s==='event'&&v))
assert.equal(view.go('missing'),false);view.wheel(99999);assert.equal(view.getState().scroll,700);view.wheel(-99999);assert.equal(view.getState().scroll,0)
view.resize(500,300);assert.deepEqual([canvas.width,canvas.height],[500,300]);view.go('event');assert.equal(view.getState().scroll,600)
view.dispose();view.dispose();assert(visibility.some(([s,v])=>s==='event'&&!v));const old=view.getState().scroll;view.wheel(-100);assert.equal(view.getState().scroll,old)
const smooth=createTextureViewport({width:400,height:200,getContext:()=>ctx},sections,false);smooth.wheel(200);assert(smooth.tick(.016));assert(smooth.getState().scroll>0&&smooth.getState().scroll<200);for(let i=0;i<100;i++)smooth.tick(.016);assert.equal(smooth.getState().scroll,200);smooth.dispose()
console.log('LITE_TEXTURE_VIEWPORT_SCROLL_TOUCH_CAPTURE_LIFECYCLE_PASS')
