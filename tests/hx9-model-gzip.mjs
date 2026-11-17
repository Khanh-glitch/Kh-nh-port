import assert from 'node:assert/strict'
import {existsSync,readFileSync,statSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

const names=['seat','dashboard','controls','structure','shell','glass']
const root='dist-pages/assets/immersive'
const html=readFileSync(root+'/index.html','utf8')
const meta=html.match(/<meta name="orbita-glb-gzip" content="([^"]+)">/)
assert(meta,'deployed HX-9 HTML must advertise lossless gzip model sidecars')
const advertised=meta[1].split(',').map(x=>x.trim()).filter(Boolean).sort()
assert.deepEqual(advertised,[...names].sort(),'all six original GLBs should use the published gzip sidecars')

let rawTotal=0,gzipTotal=0
for(const name of names){
  const rawPath=root+'/model/'+name+'.glb'
  const gzipPath=rawPath+'.gz'
  assert(existsSync(rawPath),'original model missing: '+name)
  assert(existsSync(gzipPath),'gzip sidecar missing: '+name)
  const raw=readFileSync(rawPath)
  const gzip=readFileSync(gzipPath)
  const decoded=gunzipSync(gzip)
  assert.deepEqual(decoded,raw,'gzip sidecar must decode byte-for-byte to original '+name+'.glb')
  assert.equal(decoded.subarray(0,4).toString('ascii'),'glTF','decoded model must retain GLB magic: '+name)
  rawTotal+=raw.length
  gzipTotal+=gzip.length
}
const savings=(1-gzipTotal/rawTotal)*100
assert(savings>=8,'lossless gzip should reduce HX-9 transfer by at least 8%')
console.log('HX9_LOSSLESS_GZIP_PASS '+JSON.stringify({
  models:names.length,
  originalMiB:+(rawTotal/1048576).toFixed(2),
  compressedMiB:+(gzipTotal/1048576).toFixed(2),
  savingsPercent:+savings.toFixed(1),
  byteIdentical:true,
}))
