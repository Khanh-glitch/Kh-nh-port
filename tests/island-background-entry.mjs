import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const read=p=>readFileSync(p,'utf8')
const code=read('source/entry/cockpit-shell.js')
function shell(query=''){
 const listeners=new Map(),timers=new Map(),out=[]
 const node={hidden:false,dataset:{},removed:false,remove(){this.removed=true}}
 const frame={contentWindow:{postMessage:(...args)=>out.push(args)}}
 const window={addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type)}}
 const context={window,document:{getElementById:id=>id==='orbita-early-entry'?node:frame},location:{search:query,origin:'https://example.test'},URLSearchParams,
  setTimeout:fn=>{const n=timers.size+1;timers.set(n,fn);return n},clearTimeout:n=>timers.delete(n)}
 vm.runInNewContext(code,context)
 const send=(data,source=frame.contentWindow,origin=context.location.origin)=>listeners.get('message')?.({data,source,origin})
 return {node,frame,window,listeners,timers,out,send}
}
const a=shell('?lang=en&for=editing')
let boots=0
a.window.__orbitaEarlyShip.startRoot(()=>boots++)
assert.equal(boots,0,'No island allocation before the cockpit is genuinely ready')
a.send({type:'ORBITA_SPACE_FRAME_READY'}, {},'https://other.test')
assert.equal(boots,0,'Origin/source checked')
a.send({type:'ORBITA_SPACE_FRAME_PROGRESS',loadedParts:1})
assert.equal(a.node.dataset.painted,undefined,'submission heartbeat cannot reveal an unfinished frame')
a.send({type:'ORBITA_SPACE_FIRST_FRAME',renderedFrames:2,gpuComplete:true})
assert.equal(a.node.dataset.painted,'true')
assert.equal(boots,0,'An assembly heartbeat is not the completed cockpit')
a.send({type:'ORBITA_SPACE_FRAME_READY'})
assert.equal(boots,1,'Completed cockpit automatically starts the island, without a click')
a.send({type:'ORBITA_SPACE_FRAME_READY'})
assert.equal(boots,1,'Never allocate a second island')
assert.equal(a.out.length,0,'Early shell cannot invent ORBITA_SPACE_READY or launch a new document')
assert.match(a.frame.src,/lang=en/)
let prevented=false
a.listeners.get('keydown')({code:'KeyJ',preventDefault(){prevented=true},stopImmediatePropagation(){}})
assert.equal(prevented,true)
assert.equal(a.out[0][0].type,'ORBITA_HX9_ENTER')
a.window.__orbitaEarlyShip.hide()
assert.equal(a.node.hidden,true)
assert.equal(a.listeners.has('keydown'),false,'Cockpit shortcuts must not steal island controls after reveal')
a.window.__orbitaEarlyShip.remove()
assert.equal(a.node.removed,true)
assert.equal(a.listeners.size,0)
assert.equal(a.timers.size,0)
const b=shell();b.send({type:'ORBITA_SPACE_FRAME_READY'});b.window.__orbitaEarlyShip.startRoot(()=>boots++)
assert.equal(boots,2,'Fast cached cockpit cannot race late React bootstrap registration')
const c=shell('?world=island')
assert.equal(c.node.removed,true)
assert.equal(c.window.__orbitaEarlyShip,undefined)
const html=read('index.html')
assert.equal(html.match(/<script id="orbita-early-entry-runtime">\n([\s\S]*?)<\/script>/)[1],code,'Authored shell and deployed inline shell must match')
assert.doesNotMatch(html,/body\.orbita-boot-failed #orbita-fallback\{display:block/,'Never auto-flash the 2D recovery portfolio')
const app=read('source/src/App.tsx'),overlay=read('source/src/ui/Overlay.tsx'),exp=read('source/src/scene/Experience.tsx')
assert.doesNotMatch(app,/location\.replace|function Arrival|<progress/)
assert.match(overlay,/const ready = shipRendered && islandRendered/)
assert.doesNotMatch(code,/location\.replace|launch-ready|ready:true/)
assert.match(exp,/frameloop=\{phase === 'intro' \? 'never' : 'always'\}/)
assert.match(exp,/clientWaitSync\(fence, 0, 0\)/,'Hidden frames have nonblocking GPU backpressure')
assert.match(exp,/if \(!node.visible\) continue/,'Do not compile the entire invisible alternate world on entry')
assert.match(exp,/gpu\.ALREADY_SIGNALED/,'Visible-quality readiness awaits actual GPU completion')
console.log('ISLAND_BACKGROUND_ENTRY_PASS: automatic single-lifetime prep, authenticated signals, no navigation/2D splash, cleanup and bounded GPU queue')
