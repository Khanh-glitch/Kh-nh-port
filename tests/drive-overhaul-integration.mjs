import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read=p=>readFileSync(p,'utf8'),manifest=JSON.parse(read('docs/integration/DRIVE_OVERHAUL_IMPORT.json'))
for(const f of manifest.files){
 const revision=manifest.postImportRevisions?.[f.path];
 assert.equal(createHash('sha256').update(readFileSync(f.path)).digest('hex'),revision?.sha256||f.integratedSha256,'Source changed without import or subsequent revision review: '+f.path)
 if(revision)assert(revision.reason,'Undocumented subsequent revision: '+f.path)
 if(!f.byteIdentical)assert(manifest.integrationExceptions[f.path],'Undocumented divergence: '+f.path)
 else assert.equal(f.incomingSha256,f.integratedSha256)
}
for(const p of ['index.html','assets/immersive/index.html','dist-pages/index.html','dist-pages/assets/immersive/index.html']){
 assert.doesNotMatch(read(p),/rocket-loader|data-cf-settings|__cf_email__|data-cf-modified/,'Do not ship Cloudflare-rewritten snapshot HTML: '+p)
}
const root=read('dist-pages/index.html'),map=JSON.parse(root.match(/<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/)[1])
assert.equal(Object.keys(map).length,100,'96 original modules plus voice, playable cover, local frame input and interaction picker; abandoned Drive player removed')
for(const id of ['scene/playableCover','scene/localFrameInput','scene/interactionPicking'])assert(map['orbita/'+id],'Include reviewed project activation module: '+id)
assert(map['orbita/voice'],'Include the recorded-voice bridge')
const decode=id=>Buffer.from(map['orbita/'+id].split(',')[1],'base64').toString('utf8')
assert.match(decode('scene/Player'),/document\.activeElement\.blur\(\)/)
assert.match(decode('scene/Experience'),/return _jsx\(EditorialDossier/)
assert.match(read('assets/immersive/src/readingView.js'),/sd-stage\[data-mode="media"\]/)
console.log('DRIVE_OVERHAUL_INTEGRATION_PASS: source provenance, documented exceptions, clean rebuilt HTML and one island module graph')
