// Audit the built root module, not only TypeScript source. Exit nonzero when
// the visibility guards in Sky.tsx have not made it into the delivered map.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const html=readFileSync('dist-pages/index.html','utf8')
const match=html.match(/<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/)
assert(match,'Missing production embedded module map')
const map=JSON.parse(match[1]), url=map['orbita/scene/Sky']
assert(url?.startsWith('data:text/javascript;base64,'),'Missing embedded Sky module')
const embedded=Buffer.from(url.slice(url.indexOf(',')+1),'base64').toString()
const source=readFileSync('source/src/scene/Sky.tsx','utf8')
assert.match(source,/if \(disposed \|\| document\.hidden\) return/,'source guard missing')
assert.match(embedded,/if\s*\(disposed\s*\|\|\s*document\.hidden\)/,'built Sky is missing source visibility guard')
assert.match(embedded,/removeEventListener\(['"]visibilitychange['"]/, 'built Sky is missing visibility cleanup')
console.log('EMBEDDED_SKY_VISIBILITY_PASS')
