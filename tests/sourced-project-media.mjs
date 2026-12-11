import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {makeCatalog} from '../assets/immersive/src/recruiter-catalog.js';
const read=p=>readFileSync(p,'utf8');
const sources=JSON.parse(read('docs/verification/cockpit-media/sources.json'));
const works=makeCatalog(JSON.parse(read('assets/immersive/portfolio/cockpit_content.json')),{},new URLSearchParams());
assert.equal(works.length,26);assert.equal(sources.assets.length,6);
for(const asset of sources.assets){
 const bytes=readFileSync('assets/immersive/portfolio/'+asset.file);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.sha256,asset.file+' provenance');
 for(const id of asset.projects){if(asset.usage==='additional-gallery-photo'){assert(works.find(w=>w.id===id));assert(read('assets/immersive/src/stage-experiences.js').includes("file('"+asset.file+"')"));}else assert.equal(works.find(w=>w.id===id)?.image,asset.file,id);}
}
const stage=read('assets/immersive/src/stage-experiences.js');assert.match(stage,/Opening-ceremony context: Hoàng Triều \/ NLĐ/);assert.match(stage,/không phải ảnh tiết mục/);assert.match(stage,/Photography: Youth UEH/);
assert(read('assets/immersive/src/recruiter-catalog.js').includes('project-dossiers.js?v=optical-media1'));
const css=read('assets/immersive/src/spatial-deck.css');assert.match(css,/sx-theatre\.has-photo \.sx-theatre-meta\{padding-right:156px/);
assert(read('assets/immersive/src/spatial-deck.js').includes('spatial-deck.css?v=orientation6'));
for(const id of sources.unfilled)assert(!works.find(w=>w.id===id)?.image,'Do not silently invent imagery: '+id);
console.log('SOURCED_PROJECT_MEDIA_PASS: six genuine assets, six projects, checked provenance, truthful context credit, cache versions, no invented covers');
