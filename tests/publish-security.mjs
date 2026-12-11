import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {publicSecurityHeaders,privatePublishPath,assertPublicArtifact} from '../scripts/publish-security.mjs'
assert.match(publicSecurityHeaders['Content-Security-Policy'],/object-src 'none'/)
assert.match(publicSecurityHeaders['Content-Security-Policy'],/script-src-attr 'none'/)
assert(!/default-src|frame-src|connect-src|frame-ancestors/.test(publicSecurityHeaders['Content-Security-Policy']),'Do not break media/remote games or embedding previews with untested allowlists')
for(const path of ['.env','.env.local','.git/config','assets/key.pem','js/main.js.map','src/App.tsx','credentials.json'])assert(privatePublishPath(path),path)
for(const path of ['assets/immersive/src/App.js','deck/full-readme-ripple-vi.json','cv.pdf','reader/diagram.svg','portfolio/README.md','hx9-text.LICENSE.txt'])assert(!privatePublishPath(path),path)
const temp=mkdtempSync(join(tmpdir(),'orbita-publish-'))
try{writeFileSync(join(temp,'bad.js.map'),'{}');assert.throws(()=>assertPublicArtifact(temp),/Private\/debug/)}finally{rmSync(temp,{recursive:true,force:true})}
assertPublicArtifact('dist-pages')
const headers=readFileSync('dist-pages/_headers','utf8')
for(const [name,value] of Object.entries(publicSecurityHeaders))assert(headers.includes(name+': '+value))
assert(!/\son(?:click|load|error)\s*=/.test(readFileSync('dist-pages/index.html','utf8')))
assert(readFileSync('dist-pages/index.html','utf8').includes("document.querySelectorAll('.of-retry').forEach(button=>button.addEventListener('click',()=>location.reload()))"))
const lock=JSON.parse(readFileSync('source/package-lock.json','utf8'));assert.equal(lock.packages['node_modules/cross-spawn'].version,'7.1.2')
console.log('PUBLISH_SECURITY_PASS: private/debug artifact guard, scoped CSP/permissions, content retained, event-listener retry, patched cross-spawn')
