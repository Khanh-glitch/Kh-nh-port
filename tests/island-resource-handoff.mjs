import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {createHash} from 'node:crypto'
const read=p=>readFileSync(p,'utf8')
const html=read('index.html')
const root=JSON.parse(html.match(/<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/)[1])
const get=k=>Buffer.from(root['orbita/'+k].split(',')[1],'base64').toString('utf8')
const early=html.match(/<script id="orbita-early-entry-runtime">([\s\S]*?)<\/script>/)[1]
assert.doesNotMatch(early,/location\.replace|signalLaunchReady|launchIsland/)
assert.match(html,/#orbita-fallback\{display:none;/)
assert.match(get('App'),/spacePresented\s*&&/)
assert.match(get('ui/Overlay'),/shipRendered\s*&&\s*islandRendered/)
assert.match(get('ui/Overlay'),/requestAnimationFrame\(\(\) => requestAnimationFrame/)
assert.match(get('ui/Overlay'),/early\?\.remove\(\)/)
assert.match(get('ui/Overlay'),/document\.body\.classList\.add\('orbita-basic-portfolio'\)/)
const exp=get('scene/Experience')
assert.match(exp,/frameloop: phase === 'intro' \? 'never'/)
assert.match(exp,/exhibitsReady && skyReady && realityReady &&/)
assert.match(exp,/if \(!node\.visible\)\s+continue/)
assert.match(get('scene/ShowcaseWarmup'),/waitForLandingPreflight/)
assert.match(get('scene/VngGallery'),/loading \|\|/,'Secondary carousel has one image request in flight')
assert.match(get('scene/VngGallery'),/imgCache\.size\s*>\s*5/,'Bound main photo decoding while native VNG clips remain unresolved')
const hashes=JSON.parse(read('tests/integration-original-modules.json'))
for(const key of ['App','ui/Overlay','scene/Experience','scene/Exhibits','scene/ShowcaseWarmup','scene/VngGallery']){
  assert.equal(createHash('sha256').update(root['orbita/'+key]).digest('hex'),hashes['orbita/'+key])
}
const ship=JSON.parse(read('assets/immersive/index.html').match(/<script type="importmap">([\s\S]*?)<\/script>/)[1])
assert.equal(Buffer.from(ship.imports['ship/App'].split(',')[1],'base64').toString('utf8'),read('assets/immersive/src/App.js'))
// Execute the real early document handshake in an isolated DOM shim.
const listeners=new Map(),posts=[]
let starts=0,removed=false
const frame={contentWindow:{postMessage:(...a)=>posts.push(a)},src:''}
const shell={dataset:{},remove:()=>{removed=true}}
const window={addEventListener:(t,f)=>listeners.set(t,f),removeEventListener:t=>listeners.delete(t)}
const document={getElementById:k=>k==='orbita-early-entry'?shell:k==='orbita-early-frame'?frame:null}
vm.runInNewContext(early,{window,document,location:{search:'',origin:'https://example.test'},URLSearchParams,navigator:{},setTimeout:()=>1,clearTimeout:()=>{}})
window.__orbitaEarlyShip.startRoot(()=>starts++)
assert.equal(starts,0)
const emit=(type,source=frame.contentWindow)=>listeners.get('message')?.({origin:'https://example.test',source,data:{type}})
emit('ORBITA_SPACE_FRAME_READY',{})
assert.equal(starts,0)
emit('ORBITA_SPACE_FIRST_FRAME')
assert.equal(shell.dataset.painted,'true')
assert.equal(starts,0)
emit('ORBITA_SPACE_FRAME_READY')
emit('ORBITA_SPACE_FRAME_READY')
assert.equal(starts,1)
emit('ORBITA_SPACE_WARP_COMPLETE')
assert.equal(removed,false)
assert.equal(posts.length,0)
window.__orbitaEarlyShip.remove()
assert.equal(removed,true)
console.log('island resource handoff contracts passed')
